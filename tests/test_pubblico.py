"""Public access is independent from the DJ. All clients use isolated loopback servers."""
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path
import json
import os
import re
import sys
import threading
import unittest
from urllib.request import urlopen, Request
from urllib.error import HTTPError

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'collaudo' if (ROOT/'collaudo').is_dir() else ROOT))
import stagebrio as sb
import pubblico as live
import telecomando as tel
sys.path.pop(0)


class LiveRoomTests(unittest.TestCase):
    def setUp(self):
        self.now=200
        self.room=live.Room(lambda:self.now)
        data=self.room.request(True,dict(op='open'))
        self.host=data['token']
        self.code=data['code']
        self.game=dict(turn=1,kind='quiz',phase='open',left=20000,prompt='Due più due?',options=['4','5','6'])
        self.sync()

    def sync(self,**changes):
        args=dict(op='sync',token=self.host,admit=True,cheers=True,songs=True,quiet=False,game=self.game)
        return self.room.request(True,{**args,**changes})

    def join(self):
        return self.room.request(False,dict(op='join',code=self.code))['token']

    def post(self,key,op='poll',**params):
        return self.room.request(False,dict(token=key,op=op,**params))

    def test_vote_once_across_sixty_seats_and_no_early_solution(self):
        tokens=[self.join() for _ in range(60)]
        self.assertEqual(self.room.request(False,dict(op='join',code=self.code))['error'],'full')
        def choose(i):
            return self.post(tokens[i],'answer',turn=1,choice=i%3)['game']
        with ThreadPoolExecutor(max_workers=16) as pool:
            result=list(pool.map(choose,list(range(60))*2))
        self.assertTrue(all('correct' not in row and 'totals' not in row for row in result))
        self.assertEqual(self.post(tokens[0],'answer',turn=1,choice=2)['error'],'voted')
        self.assertEqual(self.sync()['answered'],60)
        self.game.update(phase='closed')
        self.assertIsNone(self.sync()['totals'])
        self.game.update(phase='revealed',correct=0)
        self.assertEqual(self.sync()['totals'],[20,20,20])
        g=self.post(tokens[0])['game']
        self.assertEqual((g['correct'],g['mine'],g['totals']),(0,0,[20,20,20]))

    def test_pause_resume_deadline_stale_answer_and_blackout(self):
        ticket=self.join()
        self.game.update(phase='paused',left=1400)
        self.sync()
        self.assertEqual(self.post(ticket,'answer',turn=1,choice=0)['error'],'closed')
        self.now+=4
        self.sync(quiet=True)
        self.assertEqual(self.post(ticket),{'quiet':True})
        self.assertEqual(self.post(ticket,'cheer',kind='fire'),{'quiet':True})
        self.game.update(phase='open')
        self.sync()
        self.now+=1.5
        self.assertEqual(self.post(ticket,'answer',turn=1,choice=1)['error'],'closed')
        self.sync()
        self.assertEqual(self.post(ticket)['game']['phase'],'closed')
        self.game.update(turn=2,kind='poll',options=['Sì','No'])
        self.sync()
        self.assertEqual(self.post(ticket,'answer',turn=1,choice=0)['error'],'closed')
        self.assertEqual(self.post(ticket,'answer',turn=2,choice=1)['game']['mine'],1)
        self.game.update(phase='revealed')
        self.sync()
        self.assertEqual(self.post(ticket)['game']['totals'],[0,1])
        self.assertNotIn('correct',self.post(ticket)['game'])

    def test_rate_limits_moderation_and_revocation(self):
        one,two=self.join(),self.join()
        self.post(one,'cheer',kind='heart')
        self.assertEqual(self.post(one,'cheer',kind='heart')['error'],'later')
        self.assertEqual(self.sync()['reactions']['heart'],1)
        self.sync(cheers=False,songs=False,admit=False)
        self.assertEqual(self.room.request(False,dict(op='join',code=self.code))['error'],'locked')
        self.assertEqual(self.post(one,'song',title='Riservato')['error'],'later')
        self.sync()
        self.assertEqual(self.post(one,'song',title='Riservato')['song'],'new')
        self.assertEqual(self.post(one,'song',title='Altra')['error'],'later')
        self.assertNotIn('Riservato',json.dumps(self.post(two)))
        self.sync(review=dict(id=1,status='queued'))
        self.assertEqual(self.post(one)['song'],'queued')
        self.assertFalse(self.sync(review=dict(id=1,status='archive'))['requests'])
        self.assertEqual(self.post(one)['song'],'archive')
        self.post(two,'song',title='Brano')
        self.sync(review=dict(id=2,status='block'))
        self.assertRaises(tel.Denied,self.post,two)
        self.assertEqual(self.sync()['online'],1)
        self.room.request(True,dict(op='stop',token=self.host))
        self.assertRaises(tel.Denied,self.post,one)
        self.assertFalse(self.room.requests or self.room.seats or self.room.votes)

    def test_expiry_codes_and_untrusted_fields(self):
        ticket=self.join()
        for _ in range(8):
            self.assertEqual(self.room.request(False,dict(op='join',code='bad'))['error'],'code')
        self.assertEqual(self.room.request(False,dict(op='join',code=self.code))['error'],'later')
        self.assertRaises(tel.Denied,self.post,ticket,'sync')
        self.assertRaises(tel.Denied,self.post,self.host)
        self.assertRaises(tel.Denied,self.post,ticket,'song',title='x'*81)
        self.assertRaises(tel.Denied,self.post,ticket,'answer',turn=1,choice=0,seat=2)
        self.assertRaises(tel.Denied,self.post,ticket,'answer',turn=1,choice=True)
        self.assertRaises(tel.Denied,self.sync,game={**self.game,'correct':1})
        self.assertRaises(tel.Denied,self.sync,game={**self.game,'kind':'mime'})
        self.now+=4
        self.assertEqual(self.post(ticket),{'quiet':True})
        self.now+=9
        self.assertRaises(tel.Denied,self.post,ticket)
        self.assertFalse(self.room.host or self.room.seats)


class LiveIntegration(unittest.TestCase):
    def setUp(self):
        self.pc=sb.LocalServer(('127.0.0.1',0),partial(sb.PublicFiles,directory=ROOT/'dist'))
        self.dj=tel.connect(self.pc,port=0)
        self.pub=live.connect(self.pc,self.dj,port=0)
        for server in [self.pc,self.dj,self.pub]:
            threading.Thread(target=server.serve_forever,daemon=True).start()
            self.addCleanup(server.server_close)
            self.addCleanup(server.shutdown)

    def test_http_separation_and_payload_limits(self):
        url=self.pub.origin
        with urlopen(url+'/') as r:
            self.assertEqual(r.headers['Cache-Control'],'no-store')
            self.assertIn('display-capture=()',r.headers['Permissions-Policy'])
            self.assertIn('StageBrio Live',r.read().decode())
        for path in ('/telefono.html','/pubblico.py','/app.js','/preview','/control','/live'):
            self.assertRaises(HTTPError,urlopen,url+path)
        for base,path,body,origin in [(url,'/control',b'{}',url),(url,'/preview',b'{}',url),
                 (url,'/live',b'{"op":"open"}',url),(self.dj.origin,'/live',b'{}',self.dj.origin),
                 (url,'/live',b'x'*1025,url),(self.pc.origin,'/live',b'{"op":"open"}',url)]:
            req=Request(base+path,body,{'Origin':origin,'Content-Type':'application/json'})
            self.assertRaises(HTTPError,urlopen,req)
        # 60 different phones joining and sending the first choice concurrently.
        def post(server,**args):
            req=Request(server.origin+'/live',json.dumps(args).encode(),
                        {'Origin':server.origin,'Content-Type':'application/json'})
            with urlopen(req,timeout=5) as r:
                return json.load(r)
        state=post(self.pc,op='open')
        self.assertNotIn('qr',state)
        self.assertEqual(state['url'],url+'/')
        game=dict(turn=1,kind='poll',phase='open',left=20000,prompt='Test',options=['A','B'])
        def sync():
            return post(self.pc,op='sync',token=state['token'],game=game,admit=True,quiet=False,songs=True,cheers=True)
        sync()
        def choose(i):
            token=post(self.pub,op='join',code=state['code'])['token']
            return post(self.pub,op='answer',token=token,turn=1,choice=i%2)['game']['mine']
        with ThreadPoolExecutor(max_workers=12) as pool:
            self.assertEqual(sum(pool.map(choose,range(60))),30)
        self.assertEqual(sync()['answered'],60)
        self.assertFalse(self.dj.relay.enabled)
        self.assertRaises(HTTPError,post,self.dj,op='open')

    def test_live_desk_two_guests_and_private_requests(self):
        from playwright.sync_api import sync_playwright
        shots=os.getenv('STAGEBRIO_LIVE_SHOTS')=='1'
        def shot(page,name,selector=None):
            if not shots:
                return
            out=ROOT/'schermate'
            out.mkdir(exist_ok=True)
            page.evaluate("document.fonts.ready")
            target=page
            if selector:
                target=page.locator(selector)
                target.scroll_into_view_if_needed()
            page.mouse.move(1,1)
            target.screenshot(path=out/('live-'+name+'.png'),animations='disabled',caret='hide',timeout=12000)
        # Render the offline QR with an example LAN URL. Requests still use only loopback.
        self.pc.audience_url='https://192.168.10.11:8767/'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            errors=[]
            try:
                ctx=browser.new_context(viewport=dict(width=1280,height=800),reduced_motion='reduce')
                ctx.set_default_timeout(10000)
                p=ctx.new_page()
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.goto(self.pc.origin+'/')
                p.click('#deskHome')
                self.assertTrue(p.is_hidden('[data-audience]'))
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.set_viewport_size(dict(width=1024,height=1200))
                r.on('pageerror',lambda e:errors.append(str(e)))
                r.on('dialog',lambda dialog:dialog.accept())
                r.click('[data-layout=simple]')
                r.click('[data-audience]')
                r.click('[data-live-open]')
                r.locator('[data-live-status]').filter(has_text='Stanza attiva').wait_for()
                code=re.search(r'\b[0-9]{6}\b',r.inner_text('[data-live-code]'))[0]
                self.assertNotIn(code,p.inner_text('body'))
                r.click('[data-live-invite]')
                p.wait_for_selector('#liveInvite:not([hidden])')
                self.assertEqual(p.inner_text('#liveCode'),code)
                self.assertEqual(p.inner_text('#liveAddress'),self.pc.audience_url)
                self.assertEqual(p.locator('#liveQr canvas').count(),1)
                # The global stage canvas is fixed. Keep this QR inside its own column.
                for w,h in [(1920,1080),(390,820),(1024,768),(1280,800)]:
                    p.set_viewport_size(dict(width=w,height=h))
                    qr=p.locator('#liveQr canvas').bounding_box()
                    self.assertGreater(qr['width'],min(w,h)*.35)
                    self.assertAlmostEqual(qr['width'],qr['height'],delta=1)
                    for target in ['#liveInvite h2','#liveAddress','#liveCode']:
                        label=p.locator(target).bounding_box()
                        self.assertTrue(qr['x']+qr['width']<label['x'] or qr['y']+qr['height']<label['y'],(w,h,qr,label))
                        self.assertLessEqual(label['x']+label['width'],w)
                        self.assertLessEqual(label['y']+label['height'],h)
                self.assertFalse(self.dj.relay.enabled)
                shot(p,'invite')
                r.check('[data-live-songs]')
                r.check('[data-live-project]')
                def join(width):
                    m=browser.new_page(viewport=dict(width=width,height=820),has_touch=True,device_scale_factor=2)
                    m.set_default_timeout(10000)
                    m.on('pageerror',lambda e:errors.append(str(e)))
                    m.goto(self.pub.origin+'/')
                    m.fill('#pin',code)
                    if width==390:
                        shot(m,'join','#join')
                    m.click('#join button')
                    m.wait_for_selector('#reactions')
                    self.assertTrue(m.evaluate('document.body.scrollWidth<=innerWidth'))
                    return m
                one,two=join(390),join(320)
                r.locator('[data-live-count]').filter(has_text='2 online').wait_for()
                r.uncheck('[data-live-admit]')
                p.wait_for_selector('#liveInvite',state='hidden')
                r.click('[data-live-show]')
                r.click('[data-show-action=slides]')
                p.wait_for_selector('#slidesView:visible')
                one.click('[data-kind=clap]')
                p.locator('#livePulse').filter(has_text='+1').wait_for()
                self.assertIn('👏 1',r.inner_text('[data-live-hearts]'))
                one.fill('#song','La serata perfetta')
                one.click('#request button')
                r.locator('[data-live-queue]').filter(has_text='La serata perfetta').wait_for()
                self.assertNotIn('La serata perfetta',p.inner_text('body'))
                self.assertNotIn('La serata perfetta',two.inner_text('body'))
                shot(r,'desk','[data-live-panel]')
                r.click('[data-review=queued]')
                one.locator('#songState').filter(has_text='in coda').wait_for()
                shot(one,'song')
                r.click('[data-review=archive]')
                r.wait_for_selector('[data-review=archive]',state='detached')
                r.click('[data-live-editor] summary')
                r.fill('[data-live-prompt]','Quale musica mettiamo dopo?')
                r.fill('[data-live-a]','Dance anni 90')
                r.fill('[data-live-b]','Disco anni 80')
                r.click('[data-live-apply]')
                shot(r,'editor','[data-live-editor]')
                r.click('[data-live-editor] summary')
                r.locator('[data-show-action=round]').nth(1).click()
                one.locator('#prompt').filter(has_text='Quale musica').wait_for()
                self.assertIn('Quale musica',p.inner_text('#showScreen'))
                one.click('.choice:first-child')
                two.click('.choice:last-child')
                r.locator('[data-live-votes]').filter(has_text='2 risposte').wait_for()
                self.assertEqual(p.inner_text('#showScreen output'),'Squadre · 0 / 3 risposte')
                one.reload()
                one.wait_for_selector('.choice.chosen')
                self.assertTrue(one.is_disabled('.choice:last-child'))
                self.assertEqual(one.inner_text('#seat'),'Posto 1')
                r.click('[data-show-action=close]')
                one.locator('#state').filter(has_text='Risposte chiuse').wait_for()
                self.assertEqual(one.inner_text('.choice:first-child strong'),'')
                r.click('[data-show-action=reveal]')
                one.locator('#result').filter(has_text='Voti del pubblico').wait_for()
                self.assertEqual(one.inner_text('.choice:first-child strong'),'1')
                p.locator('#liveResult').filter(has_text='B  1').wait_for()
                self.assertEqual(p.locator('#showScreen span').filter(has_text='Squadre · 0').count(),2)
                shot(one,'poll')
                shot(p,'result')
                r.locator('[data-show-action=round]').first.click()
                one.locator('#state').filter(has_text='Quiz').wait_for()
                one.wait_for_selector('.choice:nth-child(3):enabled')
                self.assertEqual(one.locator('.won').count(),0)
                shot(one,'quiz')
                one.click('.choice:nth-child(2)')
                r.locator('[data-live-votes]').filter(has_text='1 risposta').wait_for()
                r.click('[data-show-action=slides]')
                two.locator('#state').filter(has_text='In pausa').wait_for()
                self.assertTrue(two.is_disabled('.choice:first-child'))
                r.click('[data-show-action=resume]')
                two.click('.choice:first-child:enabled')
                r.locator('[data-live-votes]').filter(has_text='2 risposte').wait_for()
                r.click('[data-show-action=close]')
                r.click('[data-show-action=reveal]')
                one.wait_for_selector('.choice.won.chosen')
                self.assertIn('Verde · 0',r.inner_text('[data-pane=show]'))
                shot(one,'quiz-result')
                r.locator('[data-show-action=round]').nth(2).click()
                one.wait_for_selector('.choice',state='detached')
                self.assertNotIn('Suonare la chitarra',one.inner_text('body'))
                r.click('[data-black]')
                one.locator('#prompt').filter(has_text='in pausa').wait_for()
                self.assertTrue(one.is_hidden('#request'))
                r.click('[data-black]')
                one.wait_for_selector('#request')
                r.click('[data-live-end]')
                one.wait_for_selector('#join')
                two.wait_for_selector('#join')
                self.assertFalse(self.pub.audience.host)
                self.assertFalse(self.pub.audience.seats)
                self.assertTrue(r.is_enabled('[data-quiet]'))
                self.assertEqual(errors,[])
            except Exception:
                for context in browser.contexts:
                    for current in context.pages:
                        try:
                            print('Live check',current.evaluate("""()=>[...document.querySelectorAll(
                             '#state,#prompt,#note,#result,#showScreen h2,[data-live-status],[data-live-votes],[data-note],#liveResult'
                            )].filter(el=>el.getClientRects().length).map(el=>el.innerText)"""))
                        except Exception:
                            pass
                print('Live errors',errors)
                raise
            finally:
                browser.close()
