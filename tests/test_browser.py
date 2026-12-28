import os
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

class LocalTestServer(ThreadingHTTPServer):
    request_queue_size=64

class QuietHandler(SimpleHTTPRequestHandler):
    # Windows può associare file JS a un tipo MIME non eseguibile dal browser.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js':'text/javascript', '.css':'text/css', '.json':'application/json'}

    def translate_path(self, path):
        # Also mount the build at the same prefix as the GitHub project.
        if path.startswith('/natale-terrone/'):
            path=path[len('/natale-terrone'):]
        return super().translate_path(path)

    def copyfile(self, source, outputfile):
        # Navigating away cancels any in-flight image and audio preloads.
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def log_message(self, *args):
        pass

class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        dist = Path(__file__).resolve().parents[1] / 'dist'
        cls.http = LocalTestServer(('127.0.0.1', 0), partial(QuietHandler, directory=dist))
        Thread(target=cls.http.serve_forever, daemon=True).start()
        cls.base = f'http://127.0.0.1:{cls.http.server_port}/'
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(
            executable_path=os.getenv('TEST_CHROMIUM'),
            args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.http.shutdown()
        cls.http.server_close()

    def setUp(self):
        self.errors = []
        self.context = self.browser.new_context(reduced_motion='reduce', timezone_id='Europe/Rome')
        # Local fake devices only. Edge may ignore the fake consent UI argument.
        self.context.grant_permissions(['camera','microphone'],origin=self.base.rstrip('/'))
        self.context.add_init_script("""(()=>{
          const md=navigator.mediaDevices
          if(!md?.getUserMedia)return
          const acquire=md.getUserMedia.bind(md)
          window.testInputs=[]
          md.getUserMedia=async opts=>{
            const item={camera:!!opts.video,mic:!!opts.audio,result:'pending'}
            testInputs.push(item)
            try{const s=await acquire(opts);item.result='ok';return s}
            catch(err){item.result=err.name;throw err}
          }
        })()""")
        self.p = self.context.new_page()
        self.p.on('pageerror', lambda e: self.errors.append(str(e)))
        self.p.set_default_timeout(8000)
        self.p.set_default_navigation_timeout(30000)
        self.addCleanup(self.context.close)
        self.p.goto(self.base, wait_until='domcontentloaded')
        self.p.wait_for_function("['ready','error'].includes(document.documentElement.dataset.stage)",timeout=30000)
        self.assertEqual(self.p.locator('html').get_attribute('data-stage'),'ready',self.p.locator('#boot').text_content())

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def test_stagebrio_diagnostics(self):
        import json
        p=self.p
        self.assertIn('StageBrio',p.title())
        p.keyboard.press('r')
        p.click('#desk [data-inspect] summary')
        p.locator('#desk [data-health=time]').filter(has_text='avvio').wait_for()
        with p.expect_download() as save:
            p.click('#desk [data-report]')
        data=json.loads(save.value.path().read_bytes())
        self.assertGreater(data['startupMs'],0)
        self.assertNotIn('Natale Terrone',str(data))
        self.assertEqual(data['version'],'11.8-beta.1')
        self.assertEqual(data['errors'],0)
        with p.expect_popup() as popup:
            p.click('#desk [data-act="pop"]')
        remote=popup.value
        remote.select_option('[data-fast=every]','3')
        remote.uncheck('[data-fast=roll]')
        self.assertEqual(p.input_value('#every'),'3')
        self.assertFalse(p.is_checked('#roll'))
        self.assertEqual(remote.locator('[data-fast]').count(),20)
        remote.close()

    def test_stagebrio_startup_error(self):
        p=self.p
        p.route('**/event-store.js*',lambda route:route.fulfill(content_type='application/javascript',
            body="window.Nights={session:async()=>{throw Error('Archivio in prova')}}"))
        p.reload(wait_until='domcontentloaded')
        p.locator('html[data-stage="error"]').wait_for(state='attached')
        p.locator('#boot').filter(has_text='Avvio non riuscito').wait_for()
        self.assertEqual(p.locator('#join').count(),0)

    def test_home_and_archive(self):
        p = self.p
        p.locator('#join').wait_for()
        p.keyboard.press('r')
        p.locator('#desk[open]').wait_for()
        with p.expect_popup() as popup:
            p.locator('.archiveDesk').click()
        popup.value.locator('#open').wait_for()
        self.assertEqual(popup.value.url, self.base + 'archivio.html')

    def open_theme(self, theme):
        p=self.p
        p.on('dialog',lambda dialog:dialog.accept())
        p.click('#nightHome')
        p.click('#newNight')
        self.assertEqual(p.input_value('#nightTheme'),'neutral')
        p.select_option('#nightTheme',theme)
        p.fill('#nightTitle','Serata con amici')
        p.click('#nightSubmit')
        p.wait_for_url('**/*serata=*')
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        self.assertEqual(p.locator('html').get_attribute('data-event-theme'),theme)
        self.assertFalse(p.is_visible('#nightAlert'))
        return p

    def test_theme_birthday_countdown(self):
        p=self.open_theme('birthday')
        self.assertIn('Buon compleanno',p.text_content('#head'))
        self.assertEqual(p.input_value('#wishes'),'Tanti auguri!')
        self.assertEqual(p.input_value('#slideFrameStyle'),'neon')
        self.assertEqual(p.input_value('#momentText'),'Arriva la torta!')
        self.assertNotRegex(p.inner_text('body').lower(),r'natale|sbusto|torroni|regalo')
        p.click('#slidesOpen')
        p.fill('#momentText','Torta <3')
        p.click('#demoDance')
        p.locator('#timeUp:visible').wait_for(timeout=15000)
        self.assertEqual(p.text_content('#timeUp h2'),'Torta <3')
        self.assertEqual(p.locator('#timeUp h2 *').count(),0)

    def test_theme_neutral_draw_and_resume(self):
        p=self.open_theme('neutral')
        self.assertEqual(p.input_value('#slideFrameStyle'),'cinema')
        self.assertEqual(p.locator('#fir').evaluate('el=>getComputedStyle(el).backgroundImage'),'none')
        self.assertFalse(p.is_checked('#winter'))
        p.click('#join')
        p.fill('#names','Anna, Bruno')
        p.click('#add')
        p.click('#start')
        self.assertEqual(p.locator('#chooseMode option').count(),4)
        names=[]
        for _ in range(2):
            p.click('#shake')
            p.locator('#next:enabled').wait_for(timeout=15000)
            self.assertIn('Estrazione',p.text_content('#result small'))
            names.append(p.text_content('#result h1'))
            p.click('#next')
        self.assertEqual(len(set(names)),2)
        p.locator('#summary:visible').wait_for()
        p.wait_for_function("async()=> (await Nights.get(new URL(location.href).searchParams.get('serata'))).game?.finished")
        p.reload()
        p.locator('#map.drawList').wait_for()
        self.assertEqual(p.locator('#map div').count(),2)
        with p.expect_download() as save:
            p.click('#save')
        self.assertEqual(save.value.path().read_text(encoding='utf8').splitlines(),
                         [str(i+1)+'. '+name for i,name in enumerate(names)])

    def test_theme_legacy_chain_backup(self):
        import json
        p=self.p
        p.on('dialog',lambda dialog:dialog.accept())
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        with p.expect_download() as downloaded:
            p.click('#nightExport')
        old=json.loads(downloaded.value.path().read_bytes())
        del old['eventTheme'], old['settings']['eventTheme'], old['settings']['values']['momentText']
        guests=[dict(name=n,present=True,pic='') for n in ('Anna','Bruno','Carla')]
        old['settings']['guests']=guests
        old['settings']['values']['automatic']=False
        old['game']=dict(rosterAll=guests,order=[2,0],step='pair',closing=False,finished=False,demo=False,method='shake')
        p.set_input_files('#nightFile',dict(name='R3.json',mimeType='application/json',buffer=json.dumps(old).encode()))
        p.wait_for_url('**/*serata=*')
        p.locator('#next:enabled').wait_for()
        self.assertEqual(p.locator('html').get_attribute('data-event-theme'),'natale')
        self.assertIn('Carla regala a',p.text_content('#result small'))
        self.assertEqual(p.text_content('#result h1'),'Anna')
        self.assertEqual(p.input_value('#momentText'),'')

    def test_theme_copy_and_unknown_profile(self):
        p=self.open_theme('birthday')
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        p.click('#copyNight')
        self.assertTrue(p.is_disabled('#nightTheme'))
        self.assertEqual(p.input_value('#nightTheme'),'birthday')
        before=p.url
        p.click('#nightSubmit')
        p.wait_for_function('previous=>location.href!==previous',arg=before)
        p.locator('#join').wait_for()
        self.assertEqual(p.locator('html').get_attribute('data-event-theme'),'birthday')
        self.assertEqual(p.input_value('#momentText'),'Arriva la torta!')
        self.assertTrue(p.evaluate("""()=>{
          const copy=JSON.parse(Nights.backup(Nights.create('Festa','2027-01-10','neutral')))
          copy.eventTheme='unknown'
          try{Nights.unpack(copy);return false}catch{return true}
        }"""))

    def test_theme_live_message_isolation(self):
        result=self.p.evaluate("""()=>{
          const {live,arena}=StageParticipation.create('a')
          for(let i=0;i<60;i++)arena.register('p'+i,'team')
          const round=arena.open(['A','B'],60000)
          const answer={version:1,room:'a',round,type:'answer',choice:'A'}
          const send=patch=>live.submit('p1',{...answer,...patch})
          const denied=[send({type:'camera'}),send({room:'b'}),send({round:0}),send({choice:'C'}),
            send({seat:'p2'}),live.submit('unknown',answer)]
          const accepted=send({}),duplicate=send({}),replace=send({choice:'B'})
          const copy=live.view()
          copy.options.length=0
          return [Object.keys(live).sort(),denied,accepted,duplicate,replace,arena.status().answered,
            live.view().options,Object.keys(copy).sort(),StageBrio.participationStatus()]
        }""")
        self.assertEqual(result,[['submit','view'],['rejected']*6,'accepted','duplicate','rejected',1,
            ['A','B'],['options','phase','remainingMs','room','round','version'],dict(version=1,phase='idle')])

    def test_theme_arena_timing_and_score(self):
        result=self.p.evaluate("""()=>{
          let t=0
          const {live,arena}=StageParticipation.create('arena',()=>t)
          arena.register('a','blue');arena.register('b','red')
          const round=arena.open(['yes','no'],1000)
          const message={version:1,room:'arena',round,type:'answer',choice:'yes'}
          live.submit('a',message);t=400;arena.pause();t=7000
          const frozen=live.view().remainingMs,paused=live.submit('b',message)
          arena.resume();t+=600
          const late=live.submit('b',message),closed=live.view()
          const counts=arena.reveal('yes').counts
          let blocked=false
          try{arena.reveal('yes')}catch{blocked=true}
          arena.open(['yes','no'],1000)
          const stale=live.submit('a',message)
          arena.close();arena.reveal()
          return [frozen,paused,late,closed.phase,'counts' in closed,counts,blocked,stale,arena.status().scores]
        }""")
        self.assertEqual(result,[600,'rejected','rejected','closed',False,{'yes':1,'no':0},True,
                                 'rejected',dict(blue=1,red=0)])

    def show_desk(self):
        p=self.p
        p.keyboard.press('r')
        p.click('#desk [data-tab=show]')
        with p.expect_popup() as popup:
            p.click('#desk [data-show-action=detach]')
        r=popup.value
        r.wait_for_selector('[data-show-action=go]')
        return r

    def close_quiz(self, desk):
        desk.locator('[data-show-action=round]').first.click()
        desk.locator('[data-show-action=answer]').nth(1).click()
        desk.click('[data-show-action=close]')
        self.wait_saved("async()=> (await Nights.get(new URL(location.href).searchParams.get('serata')||localStorage.getItem('nt-11-active')))?.show?.round?.phase==='closed'")

    def test_p0_cancelled_preload_log(self):
        # Edge can abort an in-flight preload (WinError 10053) on navigation.
        # Its traceback must not split a unittest result in the Windows report.
        import io
        from unittest.mock import Mock
        handler=QuietHandler.__new__(QuietHandler)
        for error in [BrokenPipeError,ConnectionResetError,ConnectionAbortedError]:
            sink=Mock()
            sink.write.side_effect=error('cancelled')
            handler.copyfile(io.BytesIO(b'asset'),sink)
            sink.write.assert_called_once_with(b'asset')
        sink=Mock()
        sink.write.side_effect=OSError('unrelated')
        with self.assertRaisesRegex(OSError,'unrelated'):
            handler.copyfile(io.BytesIO(b'asset'),sink)

    def test_p0_storage_script_retry(self):
        p=self.p
        attempts=[]
        def delayed(route):
            attempts.append(route.request.url)
            if len(attempts)==1:
                route.abort()
            else:
                route.continue_()
        p.route('**/recovery.js*',delayed)
        p.reload(wait_until='domcontentloaded')
        p.wait_for_function("document.documentElement.dataset.stage==='ready'",timeout=15000)
        self.assertEqual(len(attempts),2)
        self.assertIn('retry=1',attempts[-1])
        self.assertTrue(p.evaluate("typeof CaptureRecovery.stillSaved==='function'"))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_storage_unavailable_blocks_probe(self):
        p=self.p
        self.wait_saved("async()=>!!(await Nights.list())[0]?.settings")
        original=p.evaluate("async()=> (await Nights.list())[0].id")
        p.route('**/recovery.js*',lambda route:route.abort())
        p.reload(wait_until='domcontentloaded')
        p.locator('#boot').filter(has_text='Modulo di salvataggio non disponibile').wait_for()
        self.assertEqual(p.get_attribute('html','data-stage'),'error')
        self.assertEqual(p.evaluate("async()=> (await Nights.list()).map(r=>r.id)"),[original])
        self.open_sala()
        self.assertTrue(p.is_visible('#storageMissing'))
        self.assertTrue(p.is_disabled('#files'))
        self.assertFalse(p.is_disabled('#go'))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_pages_upgrade_from_r3(self):
        # The public site runs under a repository subdirectory, without the kit.
        p=self.p
        self.wait_saved("async()=>!!(await Nights.list())[0]?.settings")
        event_id=p.evaluate("""async()=>{
          const row=(await Nights.list())[0]
          delete row.show;delete row.eventTheme;delete row.settings.eventTheme
          delete row.settings.values.momentText
          row.settings.values.automatic=false
          const guests=['Ada','Bruno','Carla'].map(name=>({name,present:true,pic:''}))
          row.settings.guests=guests
          row.game={rosterAll:guests,order:[2,0],step:'pair',closing:false,finished:false,demo:false,method:'shake'}
          return (await Nights.write(row)).id
        }""")
        prefix=self.base+'natale-terrone/'
        p.goto(prefix,wait_until='domcontentloaded')
        p.wait_for_selector('#next:enabled',timeout=15000)
        self.assertIn('Carla regala a',p.text_content('#result small'))
        self.assertEqual(p.text_content('#result h1'),'Ada')
        self.assertEqual(p.get_attribute('html','data-event-theme'),'natale')
        self.assertTrue(p.evaluate("base=>[...document.scripts].filter(n=>n.src).every(n=>n.src.startsWith(base))",prefix))
        self.assertEqual(p.evaluate("async id=>(await Nights.get(id)).game.order",event_id),[2,0])
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_rescue_bad_plan_preserves_original(self):
        import json
        p=self.open_theme('birthday')
        self.wait_saved("async()=>!!(await Nights.get(localStorage.getItem('nt-11-active')))?.settings")
        source=p.evaluate("""async()=>{
          const row=await Nights.get(localStorage.getItem('nt-11-active'))
          row.settings.guests=[{name:'Ada',pic:'',present:true},{name:'Bruno',pic:'',present:true}]
          row.settings.values.hallKiss=true
          row.show.steps[0].key='missing-scene'
          row.media.push({name:'foto.jpg',bytes:5,verified:true,favorite:true})
          const root=await navigator.storage.getDirectory()
          await Nights.link(row.id,root)
          await CaptureRecovery.stage(row.id,'pending.jpg',new Blob(['local']))
          return (await Nights.write(row)).id
        }""")
        p.reload()
        p.wait_for_selector('html[data-stage="ready"]')
        p.click('#nightHome')
        p.wait_for_selector('#nights[open]:not([aria-busy])')
        self.assertTrue(p.is_disabled('#editNight'))
        self.assertIn('Scaletta non leggibile',p.inner_text('#nightRescue'))
        with p.expect_download() as save:
            p.click('#nightExport')
        backup=json.loads(save.value.path().read_bytes())
        self.assertEqual(backup['show']['steps'][0]['key'],'missing-scene')
        previous=p.url
        p.click('#recoverNight')
        p.wait_for_function('previous=>location.href!==previous',arg=previous)
        p.wait_for_selector('#join')
        state=p.evaluate("""async id=>{
          const before=await Nights.get(id),copy=await Nights.get(localStorage.getItem('nt-11-active'))
          return [before.show.steps[0].key,before.settings.values.hallKiss,
           copy.show.steps[0].key,copy.recovered,copy.eventTheme,copy.settings.guests.length,
           copy.settings.values.hallKiss,copy.media[0].verified,!!await Nights.directory(copy.id),
           (await CaptureRecovery.pending(id)).length,(await CaptureRecovery.pending(copy.id)).length]
        }""",source)
        self.assertEqual(state,['missing-scene',True,'welcome',True,'birthday',2,False,False,False,1,0])
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_rescue_conflicting_round(self):
        p=self.p
        r=self.show_desk()
        self.close_quiz(r)
        source=p.evaluate("""async()=>{
          const row=(await Nights.list())[0]
          row.title='Regia principale';row.show.round.answers[0]=0
          return (await Nights.write(row)).id
        }""")
        r.click('[data-show-action=reveal]')
        r.locator('[data-pane=show] [data-note]').filter(has_text='Esito sospeso').wait_for()
        p.evaluate("document.body.className='play'")
        self.assertTrue(p.is_hidden('#nightAlert'))
        p.evaluate("document.body.className=''")
        r.close()
        p.wait_for_selector('#showScreen',state='hidden')
        p.click('#nightHome')
        p.wait_for_selector('#nights[open]:not([aria-busy])')
        p.click('#recoverNight')
        p.wait_for_url('**/*serata=*')
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.click('[data-show-action=return-round]')
        r.click('[data-show-action=reveal]')
        p.wait_for_selector('#showScreen .win')
        state=p.evaluate("""async id=>{
          const original=await Nights.get(id),copy=await Nights.get(localStorage.getItem('nt-11-active'))
          return [original.title,original.show.round.answers[0],original.show.history.length,
             copy.show.round.answers[0],copy.show.history.length,StagePlan.scores(copy.show)]
        }""",source)
        self.assertEqual(state,['Regia principale',0,0,1,1,[1,0,0]])
        r.close()

    def test_p0_cleanup_rechecks_disk_and_restages(self):
        p=self.p
        p.on('dialog',lambda d:d.accept())
        self.wait_saved("async()=>!!(await Nights.list())[0]?.settings")
        p.evaluate("""async()=>{
          const row=(await Nights.list())[0],root=await navigator.storage.getDirectory()
          const dir=await root.getDirectoryHandle('Foto',{create:true})
          await Nights.link(row.id,dir)
          for(const name of ['good.jpg','absent.jpg','changed.jpg'])
            await CaptureRecovery.stage(row.id,name,new Blob(['demo']))
        }""")
        p.reload()
        p.wait_for_function("document.querySelector('.whereSave').textContent.includes('Foto')")
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Copie nel browser: 3').wait_for()
        p.click('#desk [data-act="media"]')
        p.click('#retryMedia')
        p.locator('#mediaReport').filter(has_text='Verificate su disco: 3').wait_for()
        p.evaluate("""async()=>{
          const dir=await Nights.directory((await Nights.list())[0].id)
          await dir.removeEntry('absent.jpg')
          const out=await (await dir.getFileHandle('changed.jpg')).createWritable()
          await out.write(new Blob(['xxxx']));await out.close()
        }""")
        p.click('#freeMedia')
        p.locator('#mediaReport').filter(has_text='Copie liberate: 1 · Conservate: 2').wait_for()
        self.assertEqual(p.locator('#savedTakes a').count(),2)
        self.assertTrue(p.is_disabled('#freeMedia'))
        result=p.evaluate("""async()=>{
          const row=(await Nights.list())[0],dir=await Nights.directory(row.id)
          const staged=await CaptureRecovery.pending(row.id)
          return [row.media.filter(m=>m.verified).map(m=>m.name),await Promise.all(staged.map(async m=>[m.name,await m.blob.text()])),
           await (await (await dir.getFileHandle('changed.jpg')).getFile()).text()]
        }""")
        self.assertEqual(result,[['good.jpg'],[['absent.jpg','demo'],['changed.jpg','demo']],'xxxx'])
        p.reload()
        p.wait_for_selector('#join')
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Copie nel browser: 2').wait_for()

    def test_p0_arena_full_retry_and_private_backup(self):
        import json
        p=self.p
        r=self.show_desk()
        self.close_quiz(r)
        p.evaluate("""()=>{
          const tx=IDBDatabase.prototype.transaction
          IDBDatabase.prototype.transaction=function(store,mode,...args){
            if(store==='events'&&mode==='readwrite'&&!window.allowArena)
              throw new DOMException('Full','QuotaExceededError')
            return tx.call(this,store,mode,...args)
          }
        }""")
        r.click('[data-show-action=reveal]')
        r.locator('[data-pane=show] [data-note]').filter(has_text='Esito sospeso').wait_for()
        self.assertTrue(p.is_hidden('#nightAlert'))
        self.assertFalse(p.is_visible('#showScreen .win'))
        self.assertEqual(p.evaluate("async()=> (await Nights.list())[0].show.history"),[])
        with p.expect_download() as save:
            r.click('[data-show-action=backup]')
        state=json.loads(save.value.path().read_bytes())['show']
        self.assertEqual(state['round']['answers'],[1,None,None])
        self.assertEqual(state['round']['phase'],'closed')
        self.assertEqual(state['history'],[])
        p.evaluate('window.allowArena=true')
        r.evaluate("""()=>{const b=document.querySelector('[data-show-action=reveal]');b.click();b.click()}""")
        p.wait_for_selector('#showScreen .win')
        self.assertEqual(p.evaluate("async()=> (await Nights.list())[0].show.history.length"),1)
        self.assertIn('Verde · 1',r.text_content('[data-pane=show]'))
        r.close()

    def test_p0_arena_stale_tab_never_reveals(self):
        p=self.p
        r=self.show_desk()
        self.close_quiz(r)
        p.evaluate("async()=>{const row=(await Nights.list())[0];row.title='Altra regia';await Nights.write(row)}")
        r.click('[data-show-action=reveal]')
        r.locator('[data-pane=show] [data-note]').filter(has_text='Esito sospeso').wait_for()
        r.locator('[data-storage]').filter(has_text='altra scheda').wait_for(state='attached')
        self.assertTrue(p.is_hidden('#nightAlert'))
        self.assertEqual(p.locator('#showScreen .win').count(),0)
        self.assertEqual(p.evaluate("async()=>{const row=(await Nights.list())[0];return [row.title,row.show.history.length]}"),['Altra regia',0])
        r.close()

    def test_p0_arena_midnight_reopen(self):
        from datetime import datetime, timezone
        p=self.p
        p.clock.set_fixed_time(datetime(2026,12,25,22,59,50,tzinfo=timezone.utc))
        p=self.open_theme('birthday')
        r=self.show_desk()
        self.close_quiz(r)
        before=p.evaluate("async()=>{const row=await Nights.get(new URL(location.href).searchParams.get('serata'));return [row.id,row.day]}")
        p.clock.set_fixed_time(datetime(2026,12,25,23,0,10,tzinfo=timezone.utc))
        self.assertEqual(p.evaluate('new Date().getHours()'),0)
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.click('[data-show-action=return-round]')
        p.wait_for_selector('#showScreen:visible h2')
        r.click('[data-show-action=reveal]')
        p.wait_for_selector('#showScreen .win')
        self.assertEqual(p.evaluate("async id=>{const row=await Nights.get(id);return [row.id,row.day,row.show.history.length]}",before[0]),[*before,1])
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        self.assertEqual(r.eval_on_selector('[data-domanda]','s=>s.selectedIndex'),1)
        self.assertIn('Verde · 1',r.text_content('[data-pane=show]'))
        r.close()

    def test_p0_quota_pause_and_resume(self):
        p=self.p
        p.evaluate("""()=>{
          navigator.storage.estimate=async()=>({quota:200*1048576,usage:175*1048576})
          const delay=document.getElementById('hallDelay')
          delay.add(new Option('Test','-1'));delay.value='-1'
          document.getElementById('hallKiss').checked=true
          document.getElementById('rest').value='0'
          document.getElementById('photoSec').value='10'
        }""")
        p.keyboard.press('r')
        p.click('#desk [data-inspect] summary')
        p.click('#desk [data-capacity]')
        p.locator('[data-health=reserve]').filter(has_text='25 MiB').wait_for()
        p.locator('[data-recovery]').filter(has_text='Spazio browser ridotto').wait_for()
        p.keyboard.press('Escape')
        p.click('#slidesOpen')
        p.click('#runSlides')
        p.wait_for_timeout(1450)
        self.assertEqual(p.evaluate('testInputs'),[])
        p.keyboard.press('r')
        p.evaluate("navigator.storage.estimate=async()=>({quota:512*1048576,usage:0})")
        p.click('#desk [data-capacity]')
        p.locator('[data-health=reserve]').filter(has_text='512 MiB').wait_for(state='attached')
        p.keyboard.press('Escape')
        p.wait_for_function('testInputs.some(i=>i.camera)')
        p.click('#abortTake')

    def test_p0_revoked_folder_without_prompt(self):
        p=self.p
        p.evaluate("""async()=>{
          const root=await navigator.storage.getDirectory()
          const dir=await root.getDirectoryHandle('Riservato',{create:true})
          await Nights.link((await Nights.list())[0].id,dir)
        }""")
        p.reload()
        p.wait_for_function("document.querySelector('.whereSave').textContent.includes('Riservato')")
        p.evaluate("""()=>{
          window.requests=0
          FileSystemDirectoryHandle.prototype.requestPermission=async()=>{requests++;return 'granted'}
          FileSystemDirectoryHandle.prototype.queryPermission=async()=>'denied'
          navigator.storage.estimate=async()=>{throw Error('n/d')}
        }""")
        p.keyboard.press('r')
        p.click('#desk [data-inspect] summary')
        p.click('#desk [data-capacity]')
        p.locator('[data-recovery]').filter(has_text='Accesso alla cartella sospeso').wait_for()
        self.assertEqual(p.text_content('[data-health=reserve]'),'Non disponibile')
        self.assertEqual(p.evaluate('requests'),0)
        self.assertNotIn('Riservato',p.text_content('#desk [data-source]'))
        with p.expect_download() as save:
            p.click('#desk [data-report]')
        import json
        raw=save.value.path().read_bytes()
        self.assertNotIn(b'Riservato',raw)
        data=json.loads(raw)
        self.assertTrue(data['storageWarning'])
        self.assertFalse(data['folderSelected'])
        self.assertIsNone(data['availableMiB'])

    def test_p0_blackout_stops_independent_camera(self):
        p=self.p
        p.click('#slidesOpen')
        p.evaluate("""()=>{
          document.getElementById('videoSec').value='1'
          const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
          navigator.mediaDevices.getUserMedia=async opts=>window.activeStream=await get(opts)
        }""")
        p.click('#runSlides')
        p.click('#manualVideo')
        p.wait_for_selector('#take.red')
        p.keyboard.press('Alt+b')
        p.wait_for_selector('[data-blackout]:visible')
        self.assertTrue(p.is_hidden('#take'))
        self.assertTrue(p.evaluate("activeStream.getTracks().every(t=>t.readyState==='ended')"))
        p.keyboard.press('Alt+b')
        self.assertTrue(p.is_hidden('[data-blackout]'))
        self.assertFalse(p.is_visible('#take'))
        self.assertEqual(p.evaluate("async()=> (await Nights.list())[0].media.length"),0)

    def test_p0_completed_movie_survives_blackout(self):
        p=self.p
        p.click('#slidesOpen')
        p.evaluate("""()=>{
          document.getElementById('videoSec').value='1'
          const length=document.getElementById('duration')
          length.add(new Option('Breve','2'));length.value='2'
          window.MediaRecorder=class extends MediaRecorder{
            set onstop(listener){super.onstop=()=>{window.deliverClip=listener}}
          }
        }""")
        p.click('#runSlides')
        p.click('#manualVideo')
        p.wait_for_function('!!window.deliverClip',timeout=20000)
        p.keyboard.press('Alt+b')
        p.wait_for_selector('[data-blackout]:visible')
        with p.expect_download() as video:
            p.evaluate('()=>{deliverClip();deliverClip()}')
        self.assertGreater(video.value.path().stat().st_size,100)
        self.wait_saved("async()=> (await Nights.list())[0].media.length===1")
        self.assertEqual(p.evaluate("async()=> (await CaptureRecovery.pending((await Nights.list())[0].id)).length"),1)

    def test_plan_hidden_screen_does_not_block_home(self):
        p=self.p
        p.evaluate("""() => {
          document.querySelector('link[href^="style.css"]').disabled=true
        }""")
        try:
            self.assertTrue(p.is_hidden('#showScreen'))
            self.assertEqual(p.eval_on_selector('#showScreen', 'el=>getComputedStyle(el).pointerEvents'), 'none')
        finally:
            p.evaluate("""() => {document.querySelector('link[href^="style.css"]').disabled=false}""")
        p.click('#nightHome')
        p.wait_for_selector('#nights[open]')

    def test_plan_clean_template(self):
        p=self.open_theme('birthday')
        p.click('#join')
        p.fill('#names','Giulia, Paolo')
        p.click('#add')
        p.click('#doneList')
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        p.click('#saveModel')
        p.fill('#modelName','Serata blu')
        p.click('#modelConfirm')
        p.locator('#nightMessage').filter(has_text='Modello salvato').wait_for()
        settings=p.evaluate("localStorage.getItem('stagebrio-models-v1')")
        for forbidden in ('Giulia','Paolo','Serata con amici','guests','media','history','png','questions'):
            self.assertNotIn(forbidden,settings)
        p.click('#newNight')
        p.select_option('#nightModel',label='Serata blu')
        self.assertEqual(p.input_value('#nightTheme'),'birthday')
        self.assertIn('Quiz',p.text_content('#modelPreview'))
        p.fill('#nightTitle','Compleanno di Giulia')
        before=p.url
        p.click('#nightSubmit')
        p.wait_for_function('previous=>location.href!==previous',arg=before)
        p.locator('#join').wait_for()
        self.wait_saved("async()=>!!(await Nights.get(new URL(location.href).searchParams.get('serata'))).settings")
        row=p.evaluate("async()=>Nights.get(new URL(location.href).searchParams.get('serata'))")
        self.assertEqual(row['media'],[])
        self.assertEqual(row['settings']['guests'],[])
        self.assertEqual(row['show']['history'],[])
        self.assertIsNone(row['game'])
        self.assertEqual(len(row['show']['steps']),6)
        self.assertEqual(row['settings']['values']['slideFrameStyle'],'neon')
        self.assertTrue(p.evaluate("async()=>!(await Nights.directory(new URL(location.href).searchParams.get('serata')))"))
        for key in ['hallKiss','autoGames','autoMovie','countEnabled']:
            self.assertFalse(p.is_checked('#'+key))

    def test_p0_desk_home_choices_and_no_device_start(self):
        p=self.p
        p.set_viewport_size(dict(width=1280,height=800))
        p.locator('#launchpad').evaluate('d=>d.open=true')
        p.click('#startNew')
        p.wait_for_selector('#nightForm')
        p.click('#nightClose')
        p.wait_for_selector('#nights[aria-busy]',state='detached')
        p.click('#startResume')
        p.wait_for_selector('#nights[open]')
        self.assertTrue(p.is_hidden('#nightForm'))
        p.click('#nightClose')
        p.click('#startDemo')
        p.wait_for_selector('.sceneChoice[open]')
        p.locator('.sceneChoices button').first.click()
        self.assertEqual(p.evaluate('testInputs'),[])
        p.click('#startCheck')
        p.wait_for_selector('#devices[open]')
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_desk_free_and_resume_from_folded_list(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.click('[data-layout=simple]')
        self.assertTrue(p.is_hidden('#launchpad'))
        r.locator('[data-show-action=round]').first.click()
        r.locator('[data-show-action=answer]').nth(1).click()
        r.click('[data-tab=show]')
        r.wait_for_selector('[data-free]:visible')
        self.assertTrue(p.is_visible('#showScreen'))
        self.assertIn('Quiz',r.inner_text('[data-live-label]'))
        self.assertIn('foto',r.get_attribute('[data-hot=kiss]','title').lower())
        r.click('[data-free]')
        p.wait_for_selector('#showScreen',state='hidden')
        r.click('[data-return]')
        p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
        self.assertTrue(r.is_visible('[data-pane=show]'))
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_p0_desk_navigation_and_quick_rail(self):
        p=self.p
        p.keyboard.press('r')
        p.locator('[data-navigation] button').filter(has_text='Diagnostica').click()
        self.assertTrue(p.is_visible('[data-capacity]'))
        p.click('[data-layout=simple]')
        self.assertTrue(p.is_hidden('[data-navigation]'))
        self.assertEqual(p.locator('.quickRail button:visible').count(),6)
        for key in ['palco','crowd']:
            p.click('[data-layout=simple]')
            p.click('[data-shortcut='+key+']')
            p.wait_for_selector('[data-pane='+key+']')
            self.assertEqual(p.get_attribute('[data-layout=advanced]','aria-pressed'),'true')
        self.assertEqual(p.evaluate('testInputs'),[])
        p.set_viewport_size(dict(width=375,height=800))
        p.click('[data-tab=show]')
        p.click('[data-pane=show] details:first-of-type summary')
        self.assertTrue(p.eval_on_selector('#desk','e=>e.scrollWidth<=e.clientWidth+1'))

    def test_p0_desk_pass_duplicate_star_and_private_name(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.click('[data-pane=show] details:first-of-type summary')
        r.fill('[data-pass-name]','Apertura riservata')
        r.check('[data-pass-star]')
        r.select_option('[data-pass-effect]','wipe')
        r.click('[data-pass-save]')
        r.click('[data-show-action=go]')
        r.click('[data-show-action=duplicate]')
        self.assertEqual(r.locator('[data-step-list] button').count(),7)
        r.fill('[data-pass-name]','Bis riservato')
        r.click('[data-pass-save]')
        self.assertIn('Bis riservato',r.inner_text('[data-show-action=next]'))
        r.click('[data-tab=scene]')
        self.assertEqual(r.locator('[data-pin]').count(),2)
        r.click('[data-pin="1"]')
        self.assertIn('Bis riservato',r.inner_text('[data-cue-source]'))
        self.assertIn('Benvenuti',p.inner_text('#showScreen'))
        r.click('[data-cue-go]')
        self.assertIn('02',r.inner_text('[aria-current=step]'))
        self.assertNotIn('riservat',p.inner_text('body'))
        self.wait_saved("""async()=>{
          const {show}=await Nights.get(localStorage.getItem('nt-11-active'))
          return show.index===1 && show.steps[1].name==='Bis riservato' && show.steps[0].name==='Apertura riservata'
        }""")
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.click('[data-tab=scene]')
        self.assertIn('Bis riservato',r.inner_text('[data-pins]'))
        r.close()

    def test_p0_desk_pass_media_overrides_and_file_lifetime(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.locator('[data-step-list] button').nth(1).click()
        r.click('[data-pane=show] details:first-of-type summary')
        r.select_option('[data-pass-frame]','neon')
        r.select_option('[data-pass-decor]','hide')
        r.select_option('[data-pass-scroll]','off')
        r.select_option('[data-pass-music]','file')
        r.click('[data-pass-save]')
        self.assertIn('Scegli un brano',r.inner_text('.passHelp'))
        music=Path(__file__).resolve().parents[1]/'dist'/'assets'/'ritornello.mp3'
        r.set_input_files('[data-pass-file]',str(music))
        r.click('[data-pass-save]')
        r.click('[data-show-action=preview]')
        self.assertEqual(r.get_attribute('[data-cue-view]','data-frame'),'neon')
        self.assertTrue(p.is_hidden('#slidesView'))
        # Check the audio element itself. The UI can hide its button while a loop is still playing.
        p.evaluate("""()=>{
          const release=URL.revokeObjectURL
          window.released=[]
          URL.revokeObjectURL=url=>{released.push(url);release.call(URL,url)}
          window.Audio=class extends window.Audio {
            constructor(...args){
              super(...args)
              if(this.src.startsWith('blob:'))window.localTrack={audio:this,url:this.src}
            }
          }
        }""")
        r.click('[data-cue-go]')
        p.wait_for_selector('#slidesView[data-frame=neon][data-hide-mark]')
        self.assertTrue(p.is_hidden('#projectionLogo'))
        r.wait_for_selector('[data-song-toggle]:visible')
        self.assertTrue(p.evaluate("localTrack.audio.loop && !released.includes(localTrack.url)"))
        self.wait_saved("""async()=>{
          const row=await Nights.get(localStorage.getItem('nt-11-active'))
          const step=row.show.steps[1]
          return step.scroll==='off' && step.music==='file' && !JSON.stringify(row.show).includes('ritornello')
        }""")
        r.click('[data-free]')
        self.assertFalse(p.locator('#slidesView[data-hide-mark],#slidesView[data-frame=neon]').count())
        r.wait_for_selector('[data-song-toggle]',state='hidden')
        self.assertTrue(p.evaluate("""localTrack.audio.paused && !localTrack.audio.hasAttribute('src')
          && released.filter(url=>url===localTrack.url).length===1"""))
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.click('[data-show-action=preview]')
        self.assertIn('ricollegare',r.inner_text('[data-cue-info]'))
        r.close()

    def test_p0_desk_pass_schema_and_legacy_models(self):
        self.assertTrue(self.p.evaluate("""()=>{
          const s=StagePlan.fresh(StagePlan.setup('neutral'))
          const old=StagePlan.validate(s,'neutral')
          if(JSON.stringify(old.steps)!==JSON.stringify(s.steps))return false
          const v=s.steps[1]
          Object.assign(v,{name:'Cena',star:true,frame:'gala',scroll:'on',effect:'fade',music:'file',decor:'hide'})
          const copy=StagePlan.validate(s,'neutral').steps[1]
          const model=StagePlan.template({show:s}).steps[1]
          if(!copy.star||copy.name!=='Cena'||model.name||model.music||model.frame!=='gala')return false
          for(const [k,bad] of Object.entries({name:'x'.repeat(41),star:'yes',frame:'mine',scroll:true,effect:'bad',music:'url',decor:'path'})){
            const x=structuredClone(s)
            x.steps[1][k]=bad
            try{StagePlan.validate(x,'neutral');return false}catch{}
          }
          return true
        }"""))


    def test_p0_desk_game_visibility_and_board_mode(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-tab=scene]')
        p.click('[data-tile=quiz]')
        p.click('[data-group-link=program]')
        self.assertEqual(p.locator('[data-game-toggle]').count(),p.evaluate('StagePlan.games.length'))
        p.uncheck('[data-game-toggle=quiz]')
        p.select_option('[data-tombola-mode]','smorfia')
        p.click('[data-config]')
        self.assertEqual(p.locator('[data-tile=quiz],[data-cue-select] option[value=quiz]').count(),0)
        self.assertNotEqual(p.input_value('[data-cue-select]'),'quiz')
        p.click('[data-group-link=program]')
        p.check('[data-game-toggle=quiz]')
        p.click('[data-config]')
        p.wait_for_selector('[data-tile=quiz]')
        p.click('[data-tile=tombola]')
        with p.expect_popup() as pop:
            p.click('[data-cue-go]')
        r=pop.value
        r.set_default_timeout(10000)
        r.click('[data-cue-go]')
        r.click('[data-draw]:enabled')
        p.wait_for_selector('.arStage .smorfiaCard svg')
        n=p.inner_text('.arNumbers .latest')
        self.assertIn(p.evaluate('n=>StageSmorfia.name(n)',int(n)),p.inner_text('.smorfiaCard'))
        r.select_option('[data-board-mode]','simple')
        p.wait_for_selector('.smorfiaCard',state='detached')
        self.assertEqual(p.inner_text('.arNumbers .latest'),n)
        r.select_option('[data-board-mode]','smorfia')
        self.assertEqual(p.inner_text('.arNumbers .latest'),n)
        self.assertTrue(p.eval_on_selector('.arStage','e=>e.getBoundingClientRect().bottom<=innerHeight+1'))

    def test_p0_desk_village_private_narrator(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-tab=scene]')
        p.click('[data-tile=lupi]')
        with p.expect_popup() as pop:
            p.click('[data-cue-go]')
        r=pop.value
        r.set_default_timeout(10000)
        r.click('[data-cue-go]')
        r.click('[data-village-start]')
        r.click('[data-village-desk] summary')
        self.assertIn('Lupo',r.inner_text('[data-village-desk] details'))
        self.assertEqual(p.locator('#showScreen [data-village] li').count(),5)
        self.assertNotIn('Lupo',p.inner_text('#showScreen'))
        r.click('[data-village-next]')
        self.assertEqual(p.inner_text('#showScreen h2'),'Notte')
        selects=r.locator('[data-village-desk] select')
        self.assertEqual(selects.count(),2)
        for select in selects.all():
            select.select_option(index=1)
        r.click('[data-village-next]')
        self.assertEqual(p.inner_text('#showScreen h2'),'Discussione')
        self.assertNotIn('Posto 1 ·',p.inner_text('#showScreen'))
        r.click('[data-village-next]')
        self.assertEqual(p.inner_text('#showScreen h2'),'Consiglio')

    def test_p0_desk_catalog_private_and_explicit_take(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-layout=simple]')
        p.click('[data-tab=scene]')
        self.assertCountEqual(p.locator('[data-tile]').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.tile)'),
                              p.evaluate("Object.keys(StagePlan.labels).concat('guest','crowd')"))
        p.click('[data-tile=quiz]')
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertNotIn('Quanti minuti',p.inner_text('[data-pane=scene]'))
        with p.expect_popup() as pop:
            p.click('[data-cue-go]')
        r=pop.value
        r.set_default_timeout(10000)
        r.locator('[data-cue-detail]').filter(has_text='Quanti minuti').wait_for()
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertEqual(r.get_attribute('[data-layout=simple]','aria-pressed'),'true')
        r.click('[data-cue-go]')
        p.locator('#showScreen h2').filter(has_text='Quiz').wait_for()
        self.assertFalse(p.locator('#showScreen [data-clock]').count())
        self.assertNotIn('Quanti minuti',p.inner_text('body'))
        r.locator('[data-for-air]').click()
        p.wait_for_selector('#showScreen [data-clock]')
        r.locator('[data-show-action=answer]').first.click()
        r.click('[data-tab=scene]')
        r.click('[data-tile=mime]')
        self.assertTrue(r.is_disabled('[data-cue-go]'))
        self.assertIn('turno',r.inner_text('[data-cue-info]'))
        r.click('[data-cue-add]')
        self.assertIn('Aggiunta in coda',r.inner_text('[data-cue-message]'))
        self.assertIn('1 / 3',p.inner_text('#showScreen output'))
        r.click('[data-tile=moment]')
        r.click('[data-cue-go]')
        r.click('[data-show-action=resume]')
        p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_p0_desk_catalog_order_occurrences_and_quick_cut(self):
        p=self.open_theme('birthday')
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.click('[data-show-action=go]')
        r.click('[data-tab=scene]')
        for key in ('welcome','quiz','podium'):
            r.click('[data-tile='+key+']')
            r.click('[data-cue-add]')
        p.locator('#showScreen h2').filter(has_text='Benvenuti').wait_for()
        r.click('[data-tile=moment]')
        self.assertIn('Arriva la torta',r.inner_text('[data-cue-view]'))
        r.click('[data-cue-go]')
        self.assertIn('Slideshow',r.inner_text('[data-show-action=next]'))
        r.locator('[data-step-list] button').nth(6).click()
        self.assertIn('torta',p.inner_text('#showScreen h2'))
        r.click('[data-show-action=preview]')
        self.assertIn('Passo 7',r.inner_text('[data-cue-source]'))
        r.click('[data-cue-go]')
        self.assertIn('Quiz',r.inner_text('[data-show-action=next]'))
        r.click('[data-show-action=next]')
        self.assertIn('08',r.inner_text('[data-step-list] [aria-current=step]'))
        r.click('[data-tab=scene]')
        r.click('[data-tile=welcome]')
        r.click('[data-cue-go]')
        r.click('[data-show-action=next]')
        self.assertIn('Classifica',p.inner_text('#showScreen h2'))
        self.wait_saved("""async()=>{
            const {show}=await Nights.get(localStorage.getItem('nt-11-active'))
            return show.steps.length===9 && show.index===8
        }""")
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        self.assertEqual(r.locator('[data-step-list] button').count(),9)
        self.assertEqual(r.input_value('[data-momento]'),r.locator('[data-momento] option').last.text_content())
        r.close()

    def test_p0_desk_catalog_guards_and_capacity(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.click('[data-tab=scene]')
        for key in ('guest','crowd'):
            r.click('[data-tile='+key+']')
            self.assertTrue(r.is_hidden('[data-cue-add]'))
        r.click('[data-cue-go]')
        r.wait_for_selector('[data-pane=crowd]')
        r.click('[data-tab=scene]')
        r.click('[data-tile=poll]')
        r.click('[data-cue-go]')
        p.locator('#showScreen h2').filter(has_text='Cosa scegliamo').wait_for()
        r.click('[data-tab=scene]')
        r.click('[data-tile=mime]')
        r.click('[data-cue-go]')
        p.locator('#showScreen h2').filter(has_text='Mimo').wait_for()
        r.click('[data-tab=scene]')
        r.click('[data-tile=hall]')
        self.assertTrue(p.is_hidden('#hall'))
        r.keyboard.press('Alt+b')
        r.wait_for_selector('[data-cue-go]:disabled')
        r.keyboard.press('Alt+b')
        r.click('[data-tile=backTree]')
        for i in range(20-r.locator('[data-step-list] button').count()):
            r.click('[data-cue-add]')
        self.assertTrue(r.is_disabled('[data-cue-add]'))
        self.assertEqual(r.locator('[data-step-list] button').count(),20)
        self.assertEqual(p.evaluate('testInputs'),[])
        r.click('[data-cue-go]')
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertTrue(p.is_hidden('#slidesView'))
        self.assertTrue(p.evaluate("document.getElementById('actions').hidden===false"))
        self.assertTrue(r.is_visible('[data-act=nextTurn]'))
        r.close()

    def test_p0_desk_catalog_manual_boundary_and_mobile_width(self):
        p=self.p
        p.set_viewport_size(dict(width=375,height=800))
        p.keyboard.press('r')
        p.click('[data-tab=scene]')
        for key in ('quiz','backTree','guest','hall','finale'):
            p.click('[data-tile='+key+']')
            self.assertTrue(p.eval_on_selector('#desk','e=>e.scrollWidth<=e.clientWidth+1'))
        self.assertEqual(p.evaluate('testInputs'),[])
        self.assertEqual(p.evaluate("Object.keys(StagePlan.labels).filter(StagePlan.manual).sort()"),['backTree','finale','hall'])
        self.assertEqual(p.evaluate("StagePlan.mobile.filter(StagePlan.manual)"),[])
        self.assertTrue(p.evaluate("""()=>{
          const s=StagePlan.fresh(StagePlan.setup('neutral'))
          s.steps.push({key:'backTree',seconds:0})
          const copy=StagePlan.validate(JSON.parse(JSON.stringify(s)),s.theme)
          if(copy.steps.at(-1).key!=='backTree')return false
          for(const k of ['guest','crowd','toString']){
            copy.steps[0].key=k
            try{StagePlan.validate(copy,s.theme);return false}catch{}
          }
          return true
        }"""))

    def test_p0_desk_hold_until_explicit_restart(self):
        p=self.p
        p.click('#slidesOpen')
        p.click('#runSlides')
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.select_option('[data-fast=hallDelay]','-60')
        r.check('[data-auto-id=hallKiss]')
        r.locator('[data-due]').filter(has_text='Kiss Cam tra').wait_for()
        r.click('[data-layout=simple]')
        r.locator('[data-show-action=round]').first.click()
        r.wait_for_selector('[data-automation][data-mode=plan]')
        self.assertTrue(r.is_disabled('[data-auto-resume]'))
        # Simulate a deadline elapsed while the quiz was on air.
        p.evaluate('()=>{const now=Date.now();Date.now=()=>now+180000}')
        r.click('[data-show-action=off]')
        r.wait_for_selector('[data-auto-resume]:enabled')
        self.assertIn('Kiss Cam · Ogni 1 min',r.inner_text('[data-auto-summary]'))
        self.assertTrue(p.is_checked('#hallKiss'))
        self.assertTrue(r.is_enabled('[data-hot=photo]'))
        p.wait_for_timeout(1350)
        self.assertTrue(p.is_hidden('#take'))
        self.assertEqual(p.evaluate('testInputs'),[])
        r.click('[data-auto-resume]')
        import re
        r.locator('[data-due]').filter(has_text=re.compile('Kiss Cam tra (60|5[0-9]) s')).wait_for()
        r.click('[data-quick-pause]')
        r.wait_for_selector('[data-quick-pause]:disabled')
        self.assertTrue(p.is_checked('#hallKiss'))
        r.click('[data-auto-clear]')
        self.assertFalse(p.is_checked('#hallKiss'))
        self.assertTrue(r.is_hidden('[data-automation]'))
        r.close()

    def test_p0_desk_hold_on_close_reload_and_local_resume(self):
        p=self.p
        r=self.show_desk()
        r.click('[data-show-action=slides]')
        r.check('[data-auto-id=autoMovie]')
        r.check('[data-auto-id=autoGames]')
        r.wait_for_selector('[data-automation][data-mode=plan]')
        r.close()
        p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
        self.wait_saved("""async()=>{
          const s=(await Nights.get(localStorage.getItem('nt-11-active')))?.settings
          return s?.autoPaused && s.values.autoMovie && s.values.autoGames
        }""")
        p.reload()
        p.click('#slidesOpen')
        p.click('#runSlides')
        p.keyboard.press('r')
        p.wait_for_selector('#desk [data-auto-resume]:enabled')
        for label in ('Video','Sfide'):
            self.assertIn(label,p.inner_text('#desk [data-auto-summary]'))
        p.click('#desk [data-auto-resume]')
        p.wait_for_selector('#desk [data-auto-pause]')
        self.wait_saved("async()=>(await Nights.get(localStorage.getItem('nt-11-active')))?.settings?.autoPaused===false")
        p.keyboard.press('Alt+0')
        p.wait_for_selector('#desk [data-automation]',state='hidden')
        self.assertFalse(p.is_checked('#autoMovie'))
        self.assertFalse(p.is_checked('#autoGames'))

    def test_p0_desk_hold_festival_queue_and_crowd_consent(self):
        p=self.p
        r=self.festival_desk()
        r.set_input_files('[data-fest-files]',Path(__file__).resolve().parents[1]/'dist/assets/villaggio.png')
        r.check('[data-fest-media-auto]')
        r.click('[data-tab=crowd]')
        r.select_option('[data-crowd-mode]','background')
        r.select_option('[data-fest-crowd-gap]','5')
        r.check('[data-fest-crowd-auto]')
        r.locator('[data-auto-summary]').filter(has_text='video in background').wait_for()
        r.click('[data-tab=show]')
        r.click('[data-show-action=go]')
        r.wait_for_selector('[data-automation][data-mode=plan]')
        p.wait_for_selector('#showScreen')
        r.keyboard.press('Escape')
        r.wait_for_selector('[data-auto-resume]:enabled')
        self.assertIn('Palco',r.inner_text('[data-auto-summary]'))
        self.assertIn('Crowd (senza ripresa)',r.inner_text('[data-auto-summary]'))
        p.wait_for_timeout(5400)
        self.assertTrue(p.is_hidden('#crowdScreen'))
        self.assertFalse(p.locator('#palcoMedia img').count())
        r.click('[data-auto-resume]')
        p.wait_for_timeout(700)
        self.assertTrue(p.is_hidden('#crowdScreen'))
        p.wait_for_selector('#crowdScreen',timeout=9000)
        self.assertTrue(p.is_hidden('#crowdRec'))
        self.assertFalse(p.evaluate('testInputs.some(x=>x.camera)'))
        r.close()

    def test_p0_desk_settings_in_simple_and_return(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-layout=simple]')
        p.click('[data-config]')
        hub=p.locator('#desk [data-hub]')
        self.assertEqual(hub.locator('[data-category]').count(),8)
        self.assertTrue(hub.locator('[data-category=capture][aria-pressed=true]').is_visible())
        self.assertEqual(p.locator('.quickRail button:visible').count(),6)
        self.assertTrue(p.is_hidden('.deskGrid'))
        hub.locator('[data-fast=hallDelay]').select_option('-180')
        self.assertFalse(p.is_checked('#hallKiss'))
        hub.locator('[data-auto-id=hallKiss]').check()
        hub.locator('[data-fast=photoSec]').fill('8')
        hub.locator('[data-fast=photoSec]').press('Tab')
        self.assertEqual(p.input_value('#photoSec'),'8')
        self.assertEqual(p.input_value('#hallDelay'),'-180')
        self.assertTrue(p.is_checked('#hallKiss'))
        hub.locator('[data-option=photoLines]').click()
        p.wait_for_selector('#intervals[open] details[open] #photoLines:focus')
        p.keyboard.press('Escape')
        p.wait_for_selector('#desk[open] [data-option=photoLines]:focus')
        self.assertTrue(p.is_visible('[data-hub] [data-fast=photoSec]'))
        p.keyboard.press('Escape')
        self.assertTrue(hub.is_hidden())
        self.assertTrue(p.is_visible('#desk[open]'))
        self.assertEqual(p.get_attribute('[data-layout=simple]','aria-pressed'),'true')
        self.assertEqual(p.locator('.fastFields [data-fast]').count(),20)
        self.assertTrue(p.is_hidden('#slidesView'))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_desk_settings_browse_and_restore(self):
        p=self.p
        p.set_viewport_size(dict(width=375,height=800))
        p.click('#gear')
        p.click('[data-hub-home]')
        p.wait_for_selector('#desk[open] [data-hub]')
        for key in ['capture','display','devices','branding','program','draw','final','event']:
            p.click('[data-category='+key+']')
            self.assertEqual(p.locator('[data-category][aria-pressed=true]').count(),1)
            self.assertEqual(p.locator('#desk [data-fast]').count(),20)
            self.assertEqual(p.locator('[data-act=settings]').count(),1)
            self.assertTrue(p.eval_on_selector('#desk','e=>e.scrollWidth<=e.clientWidth+1'),key)
        p.click('[data-category=program]')
        self.assertTrue(p.is_disabled('[data-option=clubs]'))
        self.assertIn('usa separa regia',p.inner_text('[data-option=clubs]').casefold())
        p.click('[data-config]')
        p.click('[data-config]')
        self.assertEqual(p.get_attribute('[data-category=program]','aria-pressed'),'true')
        p.click('[data-category=final]')
        p.click('[data-option=deadline]')
        p.wait_for_selector('#slidesConfig[open] #countEnabled:focus')
        self.assertFalse(p.is_checked('#countEnabled'))
        self.assertTrue(p.is_hidden('#slidesView'))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_desk_settings_detached_private(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-layout=simple]')
        p.click('[data-config]')
        with p.expect_popup() as popup:
            p.click('[data-act=pop]')
        r=popup.value
        r.on('pageerror',lambda e:self.errors.append(str(e)))
        r.set_default_timeout(8000)
        r.click('[data-config]')
        r.wait_for_selector('[data-quick]:focus')
        self.assertTrue(r.is_disabled('[data-option=photoLines]'))
        self.assertIn('finestra principale',r.inner_text('[data-option=photoLines]').casefold())
        r.select_option('[data-hub] [data-fast=duration]','20')
        r.fill('[data-hub] [data-fast=videoSec]','7')
        r.press('[data-hub] [data-fast=videoSec]','Tab')
        self.assertEqual(p.input_value('#duration'),'20')
        self.assertEqual(p.input_value('#videoSec'),'7')
        r.click('[data-category=program]')
        r.click('[data-option=clubs]')
        r.wait_for_selector('[data-edit-clubs][open] summary:focus')
        self.assertTrue(r.is_hidden('[data-hub]'))
        r.fill('[data-find] input','torneo')
        r.press('[data-find] input','Enter')
        r.wait_for_selector('[data-cups][open] summary:focus')
        self.assertEqual(p.locator('dialog[open]').count(),0)
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_p0_desk_layout_and_search(self):
        p=self.p
        p.keyboard.press('r')
        p.click('#desk [data-layout=simple]')
        self.assertTrue(p.is_hidden('#desk [data-fast=duration]'))
        self.assertTrue(p.is_visible('#desk [data-hot=photo]'))
        self.assertTrue(p.is_disabled('#desk [data-hot=photo]'))
        self.assertIn('Slideshow',p.inner_text('#desk [data-hint]'))
        search=p.locator('#desk [data-find] input')
        for key in ['scatta','scaletta','quiz']:
            search.fill(key)
            self.assertGreater(p.locator('#desk .matches button:enabled').count(),0)
            search.press('Enter')
        self.assertTrue(p.is_visible('#desk [data-pane=show]'))
        self.assertTrue(p.is_hidden('#desk [data-pane=show] details:first-of-type'))
        p.reload()
        p.click('#deskHome')
        self.assertEqual(p.get_attribute('#desk [data-layout=simple]','aria-pressed'),'true')
        p.click('#desk [data-layout=advanced]')
        p.locator('#desk [data-fast=duration]').wait_for()
        p.click('#desk [data-config]')
        p.wait_for_selector('#desk [data-options]:focus')
        p.click('#desk [data-act=settings]')
        p.wait_for_selector('#settings[open]')

    def test_p0_desk_photo_break_and_return(self):
        p=self.p
        p.evaluate("document.getElementById('photoSec').value='1'")
        r=self.show_desk()
        r.set_viewport_size(dict(width=1024,height=680))
        r.click('[data-layout=simple]')
        r.locator('[data-show-action=round]').first.click()
        r.locator('[data-show-action=answer]').first.click()
        r.locator('[data-scene]').filter(has_text='Quiz').wait_for()
        r.wait_for_selector('[data-hot=photo]:disabled')
        r.click('[data-tab=show]')
        self.assertTrue(p.is_visible('#showScreen'))
        r.click('[data-jump]')
        r.wait_for_selector('[data-hot=photo]:enabled')
        r.evaluate('window.scrollTo(0,document.body.scrollHeight)')
        self.assertLess(r.locator('[data-hot=photo]').bounding_box()['y'],200)
        r.click('[data-hot=photo]')
        p.wait_for_selector('#take[data-kind=photo].printed #previewFrame img')
        self.assertFalse(p.is_visible('#take.scenic'))
        r.keyboard.press('Escape')
        r.click('[data-show-action=resume]')
        p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
        r.click('[data-show-action=off]')
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertTrue(r.is_visible('[data-show-action=resume]'))
        r.close()

    def test_p0_desk_preserve_step_and_timer_hint(self):
        p=self.open_theme('birthday')
        r=self.show_desk()
        p.evaluate("document.getElementById('countEnabled').checked=true")
        r.click('[data-show-action=go]')
        self.assertIn('Countdown',r.inner_text('[data-note]'))
        p.evaluate("document.getElementById('countEnabled').checked=false")
        r.select_option('[data-momento]',index=1)
        r.click('[data-show-action=go]')
        r.click('[data-show-action=podium]')
        r.click('[data-show-action=next]')
        self.assertEqual(p.inner_text('#showScreen h2'),'Quiz')
        r.click('[data-pane=show] details:first-of-type summary')
        r.select_option('[data-momento]',index=0)
        r.click('[data-show-action=down]')
        r.click('[data-show-action=next]')
        self.assertIn('torta',p.inner_text('#showScreen h2'))
        r.close()

    def test_p0_desk_hotkey_plain_photo(self):
        p=self.p
        r=self.show_desk()
        r.click('[data-show-action=slides]')
        r.wait_for_selector('[data-hot=photo]:enabled')
        # Hold a real fake-device stream until after Esc and the next shortcut.
        p.evaluate("""()=>{
          const md=navigator.mediaDevices,get=md.getUserMedia.bind(md)
          window.photoStreams=[]
          md.getUserMedia=async o=>{
            const s=await get(o)
            photoStreams.push(s)
            await new Promise(resolve=>window.releasePhoto=resolve)
            return s
          }
        }""")
        r.keyboard.press('p')
        p.wait_for_selector('#take[data-kind=photo]:visible')
        p.wait_for_function('photoStreams.length===1')
        r.keyboard.press('Escape')
        p.wait_for_selector('#take',state='hidden')
        r.keyboard.press('c')
        p.wait_for_selector('#take[data-kind=kiss]:visible')
        p.evaluate('releasePhoto()')
        p.wait_for_selector('#take[data-kind=kiss] #cue:visible')
        self.assertEqual(p.evaluate('testInputs.length'),1)
        r.keyboard.press('Escape')
        p.wait_for_selector('#take',state='hidden')
        p.wait_for_function("photoStreams[0].getTracks().every(t=>t.readyState==='ended')")
        # With no successor a late stream must be stopped immediately.
        r.keyboard.press('p')
        p.wait_for_function('photoStreams.length===2')
        r.keyboard.press('Escape')
        p.wait_for_selector('#take',state='hidden')
        p.evaluate('releasePhoto()')
        p.wait_for_function("photoStreams[1].getTracks().every(t=>t.readyState==='ended')")
        self.assertTrue(p.is_hidden('#take'))
        r.close()

    def test_plan_birthday_skip_return(self):
        p=self.open_theme('birthday')
        p.set_input_files('#filesPick',Path(__file__).resolve().parents[1]/'dist'/'assets'/'slitta.png')
        r=self.show_desk()
        r.click('[data-show-action=go]')
        p.locator('#showScreen:visible h2').filter(has_text='Benvenuti').wait_for()
        r.click('[data-show-action=next]')
        p.wait_for_selector('#memories img.lit')
        r.select_option('[data-momento]',index=2)
        r.click('[data-show-action=skip]')
        p.locator('#showScreen h2').filter(has_text='Arriva la torta').wait_for()
        r.click('[data-show-action=back]')
        p.wait_for_selector('#memories img.lit')
        self.assertTrue(p.is_hidden('#showScreen'))
        r.select_option('[data-momento]',index=5)
        r.click('[data-show-action=go]')
        p.locator('#showScreen h2').filter(has_text='Tanti auguri').wait_for()
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_plan_games_and_history(self):
        p=self.p
        r=self.show_desk()
        for i,correct in enumerate([1,0,2,1,0]):
            r.locator('[data-show-action=round]').first.click()
            p.locator('#showScreen:visible h2').wait_for()
            buttons=r.locator('[data-show-action=answer]')
            if i==0:
                buttons.first.click()
                self.assertTrue(buttons.first.is_disabled())
                buttons.nth(3).click()
                r.click('[data-show-action=pause]')
                self.assertTrue(buttons.first.is_disabled())
                r.click('[data-show-action=resume]')
            for group in range(3):
                buttons.nth(4*group+correct).click()
            self.assertIn('3 / 3',p.text_content('#showScreen output'))
            self.assertEqual(p.locator('#showScreen .win').count(),0)
            r.click('[data-show-action=close]')
            r.click('[data-show-action=reveal]')
            p.wait_for_selector('#showScreen .win')
            self.assertEqual(p.locator('#showScreen .win').count(),1)
        r.click('[data-show-action=podium]')
        self.assertEqual(p.locator('#showScreen .win').count(),3)
        self.assertIn('5 pt',p.text_content('#showScreen'))
        self.wait_saved("async()=> (await Nights.list())[0]?.show?.history.length===5")
        r.close()
        p.reload()
        p.locator('#join').wait_for()
        r=self.show_desk()
        self.assertIn('5 turni',r.text_content('[data-history] summary'))
        self.assertIn('Verde · 5',r.text_content('[data-pane=show]'))
        r.close()

    def test_plan_poll_mime_and_pause(self):
        p=self.p
        r=self.show_desk()
        r.locator('[data-show-action=round]').nth(1).click()
        r.locator('[data-show-action=answer]').first.click()
        r.click('[data-show-action=slides]')
        p.locator('#slidesView:visible').wait_for()
        self.assertTrue(p.is_hidden('#showScreen'))
        r.click('[data-show-action=resume]')
        self.assertIn('1 / 3',p.text_content('#showScreen output'))
        r.click('[data-show-action=close]')
        r.click('[data-show-action=reveal]')
        r.locator('[data-show-action=round]').nth(2).click()
        self.assertNotIn('Suonare la chitarra',p.inner_text('body'))
        self.assertIn('Suonare la chitarra',r.inner_text('[data-pane=show]'))
        r.locator('[data-show-action=answer]').first.click()
        r.click('[data-show-action=close]')
        r.click('[data-show-action=reveal]')
        p.wait_for_selector('#showScreen .win')
        self.assertIn('Verde · 1',r.text_content('[data-pane=show]'))
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_plan_timer_and_validation(self):
        p=self.p
        r=self.show_desk()
        r.click('[data-pane=show] details:first-of-type summary')
        r.fill('[data-pane=show] [data-duration]','2')
        r.press('[data-pane=show] [data-duration]','Tab')
        r.click('[data-show-action=go]')
        p.locator('#showScreen:visible').wait_for()
        p.locator('#slidesView:visible').wait_for()
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertTrue(p.evaluate("""()=>{
          const s=StagePlan.fresh(StagePlan.setup('neutral'))
          s.steps[0].key='camera'
          try{StagePlan.validate(s,'neutral');return false}catch{return true}
        }"""))
        r.close()

    def test_create_duplicate_and_restore(self):
        p = self.p
        p.on('dialog', lambda d: d.accept())
        p.click('#nightHome')
        p.click('#newNight')
        p.fill('#nightTitle', 'Prima festa')
        p.fill('#nightDay', '2027-12-19')
        p.click('#nightSubmit')
        p.wait_for_url('**/*serata=*')
        p.click('#join')
        p.fill('#names', 'Danilo, Laura, Federica')
        p.click('#add')
        p.click('#doneList')
        p.click('#nightHome')
        p.locator('#nightStats').filter(has_text='3 presenti').wait_for()
        self.assertIn('2027', p.locator('#orbBase').text_content())
        first = p.url
        p.click('#copyNight')
        p.fill('#nightTitle', 'Seconda festa')
        p.fill('#nightDay', '2028-12-19')
        p.click('#nightSubmit')
        p.wait_for_function('previous => location.href !== previous', arg=first)
        p.locator('#head h1').filter(has_text='Seconda festa').wait_for()
        p.click('#join')
        self.assertIn('3 presenti', p.locator('#headcount').text_content())
        p.fill('#names', 'Giulia')
        p.click('#add')
        p.click('#doneList')
        p.click('#nightHome')
        p.locator('#nightStats').filter(has_text='4 presenti').wait_for()
        p.goto(first)
        p.click('#join')
        self.assertIn('3 presenti', p.locator('#headcount').text_content())
        p.click('#start')
        p.select_option('#chooseMode', 'shake')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        drawn = p.locator('#result h1').inner_text()
        p.reload()
        p.locator('#next:enabled').wait_for()
        self.assertEqual(p.locator('#result h1').inner_text(), drawn)
        p.keyboard.press('r')
        p.click('#nightDesk')
        with p.expect_download() as download:
            p.click('#nightExport')
        data = download.value.path().read_bytes()
        p.set_input_files('#nightFile', {'name': 'copia.json', 'mimeType': 'application/json', 'buffer': data})
        p.wait_for_function('previous => location.href !== previous', arg=first)
        p.locator('#next:enabled').wait_for()
        self.assertEqual(p.locator('#result h1').inner_text(), drawn)
        self.assertEqual(p.evaluate('async()=> (await Nights.list()).length'), 4)
        p.click('#next')
        self.assertEqual(p.locator('#fir .ball').count(), 2)

    def test_bad_backup_and_stale_writes(self):
        p = self.p
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        p.set_input_files('#nightFile', {'name':'error.json', 'mimeType':'application/json','buffer':b'{}'})
        p.locator('#nightMessage').filter(has_text='Backup non valido').wait_for()
        self.assertEqual(p.evaluate('async()=> (await Nights.list()).length'), 1)
        result = p.evaluate("""async()=>{
          const row = await Nights.write(Nights.create('A','2030-01-03'))
          await Nights.write({...row,title:'B'})
          try{ await Nights.write({...row,title:'C'}); return 'not rejected' }
          catch {return (await Nights.get(row.id)).title}
        }""")
        self.assertEqual(result, 'B')

    def test_midnight_and_import(self):
        import tempfile
        p = self.p
        p.on('dialog', lambda d: d.accept())
        p.goto(self.base + 'archivio.html')
        with tempfile.TemporaryDirectory() as root:
            live = Path(root) / 'live'
            live.mkdir()
            for stamp in ('2026-12-19-20-05-04-111','2026-12-20-03-08-03-333','2026-12-20-18-01-02-222'):
                (live / f'Natale-Terrone-Kiss-Cam-{stamp}.jpg').write_bytes(b'invalid')
            (live / 'unknown.jpg').touch()
            p.set_input_files('#folder', live)
            p.select_option('#night', '2026-12-19')
            self.assertEqual(p.locator('#grid article').count(), 2)
            p.click('#check')
            p.locator('#errors').filter(has_text='2 file').wait_for()
            p.click('#makeNight')
            p.locator('#notice a').wait_for()
            row = p.evaluate("async()=> (await Nights.list()).find(r=>r.media.length)")
            self.assertEqual(row['day'], '2026-12-19')
            self.assertEqual(len(row['media']), 2)
            p.goto(self.base + 'archivio.html?serata=' + row['id'])
            p.locator('#open:enabled').wait_for()
            p.set_input_files('#folder', live)
            p.locator('#notice').filter(has_text='2 di 2').wait_for()
            self.assertEqual(p.locator('#grid article').count(), 2)
            self.assertTrue(p.locator('#cut').is_disabled())

    def test_capture_is_indexed_and_released(self):
        p = self.p
        p.locator('#join').wait_for()
        p.click('#slidesOpen')
        p.evaluate("document.getElementById('photoSec').value='1'")
        p.click('#runSlides')
        p.keyboard.press('r')
        with p.expect_download(timeout=20000) as captured:
            p.click('#desk [data-act="cam-freeze"]')
            p.locator('#take.scenic.frozen').wait_for(timeout=12000)
        p.wait_for_function('async()=> (await Nights.list())[0].media.length===1')
        entry = p.evaluate("async()=> (await Nights.list())[0].media[0]")
        self.assertEqual(entry['name'], captured.value.suggested_filename)
        self.assertEqual(entry['bytes'], captured.value.path().stat().st_size)
        self.assertGreater(entry['bytes'], 1000)
        p.keyboard.press('Escape')
        p.locator('#camScene').wait_for(state='hidden')
        self.assertEqual(p.locator('#take video').count(), 0)

    def test_reload_and_legacy_migration(self):
        p = self.p
        p.on('dialog', lambda d: d.accept())
        p.locator('#join').wait_for()
        p.evaluate("""async()=>{
          const db = await indexedDB.databases()
          if(!db.length)throw Error('Missing DB')
          localStorage.setItem('natale-terrone-rubrica-v1', JSON.stringify({
              format:'natale-terrone-1', guests:[
                {name:'Anna',present:true,pic:''},{name:'Bruno',present:false,pic:''}
              ]}))
        }""")
        # A fresh profile on the same origin simulates the first 11.x opening.
        legacy = p.evaluate("localStorage.getItem('natale-terrone-rubrica-v1')")
        ctx = self.browser.new_context()
        try:
            old = ctx.new_page()
            old.goto(self.base + 'archivio.html')
            old.evaluate("v=>localStorage.setItem('natale-terrone-rubrica-v1',v)",legacy)
            old.goto(self.base)
            old.click('#join')
            self.assertIn('1 presente', old.locator('#headcount').text_content())
            old.fill('#names','Giulia')
            old.click('#add')
            old.click('#doneList')
            old.click('#nightHome')
            old.locator('#nightStats').filter(has_text='2 presenti').wait_for()
            self.assertEqual(old.evaluate("localStorage.getItem('natale-terrone-rubrica-v1')"), legacy)
            old.close()
            other = ctx.new_page()
            other.goto(self.base)
            other.click('#join')
            self.assertIn('2 presenti',other.locator('#headcount').text_content())
        finally:
            ctx.close()

    def test_midnight_cutoff_and_dedicated_folder(self):
        p = self.p
        p.locator('#join').wait_for()
        self.assertEqual(p.evaluate("Nights.today(new Date(2027,0,1,1,23))"), '2026-12-31')
        self.assertEqual(p.evaluate("Nights.today(new Date(2027,0,1,12,0))"), '2027-01-01')
        p.evaluate("""async()=>{
          const dir=await navigator.storage.getDirectory()
          const live=await dir.getDirectoryHandle('live',{create:true})
          const row=(await Nights.list())[0]
          await Nights.link(row.id, live)
        }""")
        p.click('#nightHome')
        p.click('#reconnect')
        p.locator('#nightMessage').filter(has_text='Cartella ricollegata').wait_for()
        p.click('#nightClose')
        p.keyboard.press('r')
        p.locator('#desk [data-source]').filter(has_text='live').wait_for()

    def test_closed_chain_and_recap_recovery(self):
        p = self.p
        p.on('dialog', lambda d: d.accept())
        p.click('#join')
        p.fill('#names', 'Ada, Bianca, Carlo')
        p.click('#add')
        p.locator('#list input[type=checkbox]').last.uncheck()
        p.click('#start')
        p.evaluate("document.getElementById('party').checked=false")
        p.select_option('#chooseMode', 'shake')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        first = p.locator('#result h1').inner_text()
        p.click('#next')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        second = p.locator('#result h1').inner_text()
        self.assertEqual({first,second}, {'Ada','Bianca'})
        p.click('#next')
        p.locator('#next:enabled').wait_for()  # Closing pair is committed asynchronously.
        self.assertEqual(p.locator('#result h1').inner_text(),first)
        with p.expect_download() as image:
            p.click('#next')
        self.assertTrue(image.value.suggested_filename.endswith('-regali.png'))
        p.wait_for_function('async()=> (await Nights.list())[0]?.game?.finished')
        p.reload()
        p.locator('#summary:visible').wait_for()
        with p.expect_download() as history:
            p.click('#save')
        self.assertEqual(history.value.path().read_text(encoding='utf-8').splitlines(),[f'{first} → {second}',f'{second} → {first}'])

    def open_logo(self):
        p = self.p
        p.locator('#join').wait_for()
        p.click('#slidesOpen')
        p.click('#slidesConfig .editLogo')

    def upload_logo(self):
        import base64
        p = self.p
        p.select_option('#logoMode', 'png')
        encoded = p.evaluate("""() => {
            const c=document.createElement('canvas')
            c.width=160; c.height=80
            const ctx=c.getContext('2d')
            ctx.fillStyle='#ff00ff'; ctx.fillRect(0,0,80,80)
            return c.toDataURL().split(',')[1]
        }""")
        p.set_input_files('#logoFile', {'name':'test.png','mimeType':'image/png',
                                         'buffer':base64.b64decode(encoded)})
        p.locator('#logoApply:enabled').wait_for()

    def test_branding_version_visible_and_consistent(self):
        p=self.p
        label='11.8 Beta 1'
        self.assertIn(label,p.title())
        self.assertEqual(p.evaluate("async()=> (await (await fetch('build-manifest.json')).json()).version"),
                         p.evaluate("StageBrio.metrics().version"))
        p.click('#gear')
        self.assertEqual(p.inner_text('#settings [data-app-version]'),label)
        p.keyboard.press('Escape')
        p.keyboard.press('r')
        p.locator('#desk .regiaHead [data-app-version]').wait_for()
        self.assertEqual(p.text_content('#desk .regiaHead [data-app-version]'),label)
        with p.expect_popup() as popup:
            p.click('#desk [data-act="pop"]')
        remote=popup.value
        self.assertEqual(remote.text_content('.regiaHead [data-app-version]'),label)
        self.assertIn(label,remote.title())
        self.assertEqual(p.locator('#slidesView [data-app-version]').count(),0)
        remote.close()

    def test_branding_cookie_event_name_and_hidden_base(self):
        p=self.open_theme('birthday')
        self.open_logo()
        p.evaluate("async()=>{await Gingerbread.original.decode()}")
        p.select_option('#themeChoice','cookie')
        p.click('#logoFor-photo')
        self.assertTrue(p.evaluate("""async()=>{
          const row=await Nights.get(new URL(location.href).searchParams.get('serata'))
          const c=document.createElement('canvas'),out=document.getElementById('logoPreview')
          c.width=out.width;c.height=out.height
          Gingerbread.stamp(c.getContext('2d'),Gingerbread.art(row.title+' '+row.day.slice(0,4)))
          return c.toDataURL()===out.toDataURL()
        }"""))
        p.uncheck('#titleOn-slides')
        p.click('#logoApply')
        p.select_option('#slideFrameStyle','orb')
        p.click('#runSlides')
        p.locator('#plinth canvas.biscotto').wait_for(state='attached')
        self.assertTrue(p.is_hidden('#plinth canvas.biscotto'))
        self.assertTrue(p.is_hidden('#projectionLogo'))

    def test_branding_custom_after_preset(self):
        p=self.p
        self.open_logo()
        p.click('#logoFor-photo')
        p.select_option('#themeChoice','cookie')
        self.assertEqual(p.input_value('#titleFont'),'')
        self.assertTrue(p.is_disabled('#titleFont'))
        p.select_option('#themeChoice','custom')
        p.select_option('#titleFont','elegant')
        self.assertEqual(p.input_value('#themeChoice'),'custom')
        p.click('#titleReset')
        self.assertTrue(p.evaluate("""()=>{
          const actual=document.getElementById('logoPreview'), expected=document.createElement('canvas')
          expected.width=actual.width;expected.height=actual.height
          const t=EventTitle.defaults('Natale Terrone'),art=EventTitle.art(t)
          const ratio=.59*Math.min(actual.width/art.width,actual.height/art.height)
          const w=ratio*art.width,h=ratio*art.height
          expected.getContext('2d').drawImage(art,(actual.width-w)/2,(actual.height-h)*.97,w,h)
          return actual.toDataURL()===expected.toDataURL()
        }"""))
        p.eval_on_selector('#titleSelection','e=>{e.focus();e.setSelectionRange(0,4)}')
        p.select_option('#titleFont','mono')
        p.click('#titleAll')
        self.assertEqual(p.input_value('#titleFont'),'')
        p.select_option('#titleFont','bold')
        p.click('#logoApply')
        p.wait_for_function("async()=> (await Nights.list())[0]?.settings?.titleStyle?.styles.every(s=>s?.font==='bold')")

    def test_branding_preset_roundtrip_and_cancel(self):
        p=self.p
        self.open_logo()
        p.select_option('#themeChoice','gold')
        p.eval_on_selector('#titleSelection','e=>{e.focus();e.setSelectionRange(0,6)}')
        p.select_option('#titleFont','mono')
        p.fill('#titleColor','#ce3af2')
        self.assertEqual(p.input_value('#themeChoice'),'gold')
        before=p.inner_html('#titleSample')
        self.assertIn('Courier New',before)
        self.assertIn('gradient',before)
        p.select_option('#themeChoice','ice')
        p.select_option('#titleFont','round')
        p.select_option('#themeChoice','gold')
        self.assertEqual(p.inner_html('#titleSample'),before)
        self.assertEqual(p.input_value('#titleColor'),'#ce3af2')
        p.click('#logoApply')
        self.wait_saved("async()=> (await Nights.list())[0].settings.titleStyle.theme==='gold'")
        p.reload()
        self.open_logo()
        self.assertEqual(p.inner_html('#titleSample'),before)
        p.click('#titleReset')
        p.click('#logoCancel')
        p.click('#runSlides')
        p.keyboard.press('r')
        with p.expect_popup() as popup:
            p.click('#desk [data-act="pop"]')
        remote=popup.value
        remote.select_option('[data-theme]','ice')
        p.wait_for_function("""()=>document.querySelector('#head h1').innerHTML.includes('Trebuchet MS')""")
        remote.select_option('[data-theme]','gold')
        p.wait_for_function("s=>document.querySelector('#head h1').innerHTML===s",arg=before)
        remote.close()

    def test_branding_duplicate_restore_and_validation(self):
        import json
        p=self.p
        p.on('dialog',lambda dialog:dialog.accept())
        self.open_logo()
        p.select_option('#themeChoice','laser')
        p.select_option('#titleFont','mono')
        p.fill('#titleColor','#41ec98')
        p.click('#logoApply')
        p.keyboard.press('Escape')
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        p.click('#copyNight')
        p.fill('#nightTitle','Festa 🎂 2027')
        p.click('#nightSubmit')
        p.wait_for_url('**/*serata=*')
        p.locator('#join').wait_for()
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        with p.expect_download() as downloaded:
            p.click('#nightExport')
        data=json.loads(downloaded.value.path().read_bytes())
        style=data['settings']['titleStyle']
        self.assertEqual(style['name'],'Festa 🎂 2027')
        self.assertEqual(style['theme'],'laser')
        self.assertEqual(style['overrides']['laser'],[dict(font='mono',color='#41ec98')]*13)
        old=p.url
        def upload():
            p.set_input_files('#nightFile',dict(name='festa.json',mimeType='application/json',buffer=json.dumps(data).encode()))
        style['overrides']['laser'][0]['color']='invalid'
        upload()
        p.locator('#nightMessage').filter(has_text='Backup non valido').wait_for()
        self.assertEqual(p.url,old)
        style['overrides']['laser'][0]['color']='#41ec98'
        upload()
        p.wait_for_function('previous=>location.href!==previous',arg=old)
        self.open_logo()
        self.assertEqual(p.input_value('#titleFont'),'mono')
        self.assertEqual(p.input_value('#titleColor'),'#41ec98')
        self.assertEqual(p.input_value('#themeChoice'),'laser')

    def test_branding_live_and_encoded_media(self):
        import base64
        p=self.p
        p.click('#gear')
        p.fill('#eventSuffix','ABCD')
        p.click('#settings .editLogo')
        p.select_option('#themeChoice','laser')
        for start,font,color in [(0,'mono','#ff00ff'),(2,'bold','#00ffff')]:
            p.eval_on_selector('#titleSelection','(e,i)=>{e.focus();e.setSelectionRange(i,i+2)}',start)
            p.select_option('#titleFont',font)
            p.fill('#titleColor',color)
        for key in ['kiss','activities','photo','video']:
            p.check('#titleOn-'+key)
        p.click('#logoApply')
        p.keyboard.press('Escape')
        self.wait_saved("async()=> (await Nights.list())[0].settings.titleStyle.visible.video")
        p.reload()
        p.click('#slidesOpen')
        # A dark video source lets us identify the two colored words after lossy compression.
        p.evaluate("""()=>{
          for(const [id,value] of Object.entries({photoSec:2,videoSec:1,duration:10,holdPhoto:8}))
            document.getElementById(id).value=value
          document.getElementById('clipAudio').checked=false
          navigator.mediaDevices.getUserMedia=async()=>{
            const c=document.createElement('canvas'),ctx=c.getContext('2d')
            c.width=960;c.height=540
            const stream=c.captureStream(25)
            function frame(){
              if(!stream.active)return
              ctx.fillStyle='#111';ctx.fillRect(0,0,960,540)
              requestAnimationFrame(frame)
            }
            frame()
            return stream
          }
          window.titlePixels=(c,live)=>{
            const {width:w,height:h}=c,data=c.getContext('2d').getImageData(0,0,w,h).data
            let pink=0,cyan=0,last=0
            for(let i=0;i<data.length;i+=4){
              if(data[i+3]<180||data[i+2]<160)continue
              const x=i/4%w
              if(data[i]>160&&data[i+1]<90&&x<w/2)pink++
              else if(data[i+1]>160&&data[i]<90&&x>w/2)cyan++
              else continue
              last=Math.floor(i/4/w)
            }
            return pink>100&&cyan>100&&(!live||last<document.getElementById('taking').getBoundingClientRect().top)
          }
        }""")
        p.click('#runSlides')
        for movie in [False,True]:
            with p.expect_download(timeout=27000) as saved:
                p.click('#manualVideo' if movie else '#shootNow')
                p.locator('#take.red' if movie else '#take video').wait_for()
                self.assertTrue(p.eval_on_selector('#projectionLogo','c=>titlePixels(c,true)'))
            if not movie:
                p.locator('#take.printed #previewFrame img').wait_for()
                self.assertTrue(p.is_hidden('#projectionLogo'))
                p.click('#abortTake')
            encoded=base64.b64encode(saved.value.path().read_bytes()).decode()
            self.assertTrue(p.evaluate("""async ([encoded,movie])=>{
              const el=document.createElement(movie?'video':'img')
              el.src='data:'+(movie?'video/webm':'image/jpeg')+';base64,'+encoded
              if(movie){
                el.muted=true
                const frame=new Promise(resolve=>el.requestVideoFrameCallback(resolve))
                await el.play();await frame;el.pause()
              }else await el.decode()
              const c=document.createElement('canvas')
              c.width=960;c.height=540
              c.getContext('2d').drawImage(el,0,0)
              return titlePixels(c,false)
            }""",[encoded,movie]))

    def test_logo_editor_text_drag_and_cancel(self):
        p = self.p
        self.open_logo()
        p.select_option('#logoMode','text')
        p.check('#logoOn-slides')
        self.assertTrue(p.is_disabled('#logoApply'))
        p.fill('#logoText','Laurea di Giulia')
        for font in ['cookie','classic','mono','bold','pink','neon']:
            p.select_option('#logoFont',font)
            self.assertTrue(p.eval_on_selector('#logoPreview',"""c=>
                c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0)"""))
        p.select_option('#logoAnchor','50,50')
        p.locator('#logoPreview').scroll_into_view_if_needed()
        box = p.locator('#logoPreview').bounding_box()
        x,y = box['x']+box['width']/2,box['y']+box['height']/2
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x-80,y-60,steps=6)
        p.mouse.up()
        self.assertEqual(p.input_value('#logoAnchor'),'')
        p.locator('#logoOpacity').press('ArrowLeft')
        p.locator('#logoSize').press('ArrowRight')
        p.click('#logoApply')
        p.click('#slidesConfig .editLogo')
        p.select_option('#logoMode','none')
        p.click('#logoCancel')
        p.click('#runSlides')
        p.locator('#slidesView > #projectionLogo:visible').wait_for()
        p.wait_for_function("async()=> (await Nights.list())[0].settings.logo.mode==='text'")
        logo=p.evaluate("async()=> (await Nights.list())[0].settings.logo")
        slides=logo['places']['slides']
        self.assertLess(slides['x'],45)
        self.assertLess(slides['y'],45)
        self.assertEqual((slides['opacity'],slides['size']),(99,26))
        self.assertEqual(logo['places']['photo']['opacity'],100)
        self.assertEqual(logo['font'],'neon')
        p.reload()
        self.open_logo()
        self.assertEqual(p.input_value('#logoText'),'Laurea di Giulia')
        p.select_option('#logoMode','none')
        p.click('#logoApply')
        p.click('#runSlides')
        self.assertTrue(p.is_hidden('#projectionLogo'))

    def test_logo_backup_validation_and_legacy_name(self):
        import json
        p = self.p
        p.on('dialog',lambda d:d.accept())
        p.locator('#join').wait_for()
        p.click('#gear')
        p.fill('#eventSuffix','Festa di Ada')
        p.click('#settings .editLogo')
        p.select_option('#logoMode','png')
        p.set_input_files('#logoFile', {'name':'bad.png','mimeType':'image/png','buffer':b'broken'})
        p.locator('#logoError').filter(has_text='PNG non caricato').wait_for()
        self.assertTrue(p.is_disabled('#logoApply'))
        self.upload_logo()
        p.click('#logoApply')
        with p.expect_download() as save:
            p.click('#exportAll')
        self.assertEqual(save.value.suggested_filename,'Festa-di-Ada-Serata.json')
        data=json.loads(save.value.path().read_bytes())
        self.assertTrue(data['logo']['png'].startswith('data:image/png;base64,'))
        def load():
            p.set_input_files('#importJSON',{'name':'serata.json','mimeType':'application/json',
                                              'buffer':json.dumps(data).encode()})
        data['logo']['places']['photo']['x']=101
        load()
        p.locator('#backupReport').filter(has_text='non riuscita').wait_for()
        data.pop('logo')
        data.pop('fullEventName')
        data['values']['eventSuffix']='Insieme'
        load()
        p.locator('#backupReport').filter(has_text='Importati').wait_for()
        self.assertEqual(p.input_value('#eventSuffix'),'Natale Insieme')
        self.assertEqual(p.evaluate("async()=> (await Nights.list())[0].settings.values.eventSuffix"),'Natale Insieme')
        p.reload()
        p.locator('#head h1').filter(has_text='Natale Insieme').wait_for()

    def test_logo_transparent_png_and_restore(self):
        p=self.p
        p.on('dialog',lambda d:d.accept())
        self.open_logo()
        self.upload_logo()
        p.check('#logoOn-slides')
        p.select_option('#logoAnchor','50,50')
        p.click('#logoApply')
        p.keyboard.press('Escape')
        p.click('#nightHome')
        with p.expect_download() as save:
            p.click('#nightExport')
        p.set_input_files('#nightFile',{'name':'backup.json','mimeType':'application/json',
                                        'buffer':save.value.path().read_bytes()})
        p.wait_for_url('**/*serata=*')
        p.locator('#join').wait_for()
        p.click('#slidesOpen')
        p.click('#runSlides')
        p.locator('#projectionLogo:visible').wait_for()
        for w,h in [(1280,720),(390,844)]:
            p.set_viewport_size({'width':w,'height':h})
            p.wait_for_function('w=>document.getElementById("projectionLogo").width===w',arg=w)
            alpha=p.eval_on_selector('#projectionLogo',"""c=>[.45,.55].map(x=>
                c.getContext('2d').getImageData(c.width*x,c.height/2,1,1).data[3])""")
            self.assertEqual(alpha,[255,0])

    def has_logo(self,download,movie=False):
        # Decode the downloaded file itself, independently of the projection.
        import base64
        encoded=base64.b64encode(download.path().read_bytes()).decode()
        return self.p.evaluate("""async ([encoded,movie])=>{
          const el=document.createElement(movie?'video':'img')
          el.src='data:'+(movie?'video/webm':'image/jpeg')+';base64,'+encoded
          if(movie){
            el.muted=true
            const frame=new Promise(resolve=>el.requestVideoFrameCallback(resolve))
            await el.play()
            await frame
            el.pause()
          }else await el.decode()
          const c=document.createElement('canvas')
          c.width=320;c.height=180
          const ctx=c.getContext('2d')
          ctx.drawImage(el,0,0,320,180)
          const [r,g,b]=ctx.getImageData(144,90,1,1).data
          return r>180&&b>180&&g<85
        }""",[encoded,movie])

    def test_logo_jpeg_and_kiss_independent(self):
        p=self.p
        self.open_logo()
        self.upload_logo()
        p.click('#logoFor-photo')
        p.select_option('#logoAnchor','50,50')
        p.click('#logoApply')
        p.evaluate("document.getElementById('photoSec').value='1'")
        p.click('#runSlides')
        with p.expect_download(timeout=16000) as captured:
            p.click('#shootNow')
            p.locator('#take video').wait_for()
            self.assertTrue(p.is_hidden('#projectionLogo'))
        self.assertTrue(self.has_logo(captured.value))
        p.click('#abortTake')
        p.locator('#memories img').first.wait_for(state='attached')
        self.assertFalse(p.eval_on_selector('#memories img','''async img=>{
            await img.decode()
            const c=document.createElement('canvas'),ctx=c.getContext('2d')
            ctx.drawImage(img,0,0,300,150)
            const [r,g,b]=ctx.getImageData(135,75,1,1).data
            return r>180&&b>180&&g<85
        }'''))
        p.click('#moreLive')
        p.click('#slidePrefs')
        p.click('#slidesConfig .editLogo')
        p.uncheck('#logoOn-photo')
        p.check('#logoOn-kiss')
        p.select_option('#logoAnchor','50,50')
        p.click('#logoApply')
        p.click('#runSlides')
        with p.expect_download(timeout=16000) as captured:
            p.click('#shootNow')
            p.locator('#take > #projectionLogo:visible').wait_for()
        self.assertFalse(self.has_logo(captured.value))
        p.click('#abortTake')
        self.assertTrue(p.is_hidden('#projectionLogo'))

    def test_logo_recording_audio_and_cleanup(self):
        p=self.p
        self.open_logo()
        self.upload_logo()
        p.check('#logoOn-video')
        p.select_option('#logoAnchor','50,50')
        p.click('#logoApply')
        p.evaluate("""()=>{
          document.getElementById('videoSec').value='1'
          document.getElementById('duration').value='10'
          window.MediaRecorder=class extends MediaRecorder{
            constructor(stream,options){super(stream,options);window.recorded=stream}
          }
        }""")
        p.click('#runSlides')
        with p.expect_download(timeout=25000) as video:
            p.click('#manualVideo')
            p.locator('#take.red').wait_for()
            self.assertTrue(p.is_hidden('#projectionLogo'))
            self.assertEqual(p.evaluate('recorded.getAudioTracks().length'),1)
        self.assertTrue(self.has_logo(video.value,True))
        self.assertTrue(p.evaluate("recorded.getTracks().every(t=>t.readyState==='ended')"))
        p.click('#manualVideo')
        p.locator('#take.red').wait_for()
        p.keyboard.press('Escape')
        p.wait_for_function("recorded.getTracks().every(t=>t.readyState==='ended')")
        self.assertEqual(p.evaluate('async()=> (await Nights.list())[0].media.length'),1)

    def test_logo_dance_projection_without_video_watermark(self):
        p=self.p
        p.locator('#join').wait_for()
        p.click('#hallOpen')
        p.click('#hallConfig .editLogo')
        self.upload_logo()
        p.check('#logoOn-activities')
        p.select_option('#logoAnchor','50,50')
        self.assertFalse(p.is_checked('#logoOn-video'))
        p.click('#logoApply')
        p.evaluate("""()=>{
          document.getElementById('videoSec').value='1'
          document.getElementById('duration').value='10'
          document.getElementById('clipAudio').checked=false
        }""")
        p.click('#startHall')
        p.locator('#hall:visible').wait_for()
        self.assertTrue(p.is_hidden('#projectionLogo'))
        with p.expect_download(timeout=25000) as clip:
            p.keyboard.press('d')
            p.locator('#take.red > #projectionLogo:visible').wait_for()
            self.assertEqual(p.eval_on_selector('#projectionLogo',"""c=>
              c.getContext('2d').getImageData(.45*c.width,.5*c.height,1,1).data[3]"""),255)
        self.assertIn('Dance-Cam',clip.value.suggested_filename)
        self.assertFalse(self.has_logo(clip.value,True))
        self.assertTrue(p.is_hidden('#projectionLogo'))

    def test_title_format_image_and_rename(self):
        p=self.p
        p.click('#gear')
        p.fill('#eventSuffix','Festa di Ada')
        p.click('#settings .editLogo')
        for a,b,font,color in [(0,5,'mono','#fecd78'),(6,8,'roman','#cee2ff'),(10,12,'bold','#ef5678')]:
            p.eval_on_selector('#titleSelection','(el,r)=>{el.focus();el.setSelectionRange(...r)}',[a,b])
            p.select_option('#titleFont',font)
            p.fill('#titleColor',color)
        self.upload_logo()
        p.check('#logoOn-slides')
        p.check('#titleOn-kiss')
        p.click('#logoApply')
        p.wait_for_function("async()=> (await Nights.list())[0].settings.logo.mode==='png'")
        row=p.evaluate("async()=> (await Nights.list())[0]")
        self.assertEqual(row['title'],'Festa di Ada')
        style=row['settings']['titleStyle']
        self.assertEqual([style['styles'][i]['font'] for i in [0,6,10]],['mono','roman','bold'])
        self.assertEqual(style['styles'][9],None)
        self.assertTrue(style['visible']['kiss'])
        p.reload()
        p.locator('#head h1').filter(has_text='Festa di Ada').wait_for()
        self.assertEqual(p.locator('#head h1 span').last.text_content(),'da')
        self.assertEqual(p.locator('#head h1 span').last.evaluate('e=>e.style.color'),'rgb(239, 86, 120)')
        self.open_logo()
        p.click('#removePng')
        p.click('#logoApply')
        p.wait_for_function("async()=> (await Nights.list())[0].settings.logo.png===''")
        row=p.evaluate("async()=> (await Nights.list())[0]")
        self.assertEqual(row['settings']['titleStyle'],style)
        self.assertEqual(row['title'],'Festa di Ada')
        p.keyboard.press('Escape')
        p.click('#nightHome')
        p.click('#editNight')
        p.fill('#nightTitle','Gran Festa 2027 di Ada')
        p.click('#nightSubmit')
        p.locator('#nightCurrent').filter(has_text='Gran Festa 2027 di Ada').wait_for()
        self.assertEqual(p.input_value('#eventSuffix'),'Gran Festa 2027 di Ada')
        self.assertEqual(p.text_content('#orbBase'),'Gran Festa 2027 di Ada')
        self.assertEqual(p.get_attribute('#cookieTitle','aria-label'),'Gran Festa 2027 di Ada')
        self.assertEqual(p.locator('#head h1 span').last.evaluate('e=>e.style.color'),'rgb(239, 86, 120)')

    def test_title_hall_and_slides_independent(self):
        p=self.p
        self.open_logo()
        self.upload_logo()
        p.uncheck('#titleOn-slides')
        p.check('#logoOn-slides')
        p.click('#logoApply')
        p.click('#runSlides')
        p.locator('#slidesView > #projectionLogo:visible').wait_for()
        self.assertTrue(p.is_hidden('#plinth span'))
        p.wait_for_function("async()=> (await Nights.list())[0].settings.logo.mode==='png'")
        p.reload()
        p.click('#hallOpen')
        p.click('#hallConfig .editLogo')
        self.assertEqual(p.text_content('#logoPlace'),'Giostra')
        self.assertTrue(p.is_checked('#titleOn-hall'))
        self.assertFalse(p.is_checked('#logoOn-hall'))
        p.click('#logoCancel')
        p.click('#startHall')
        p.locator('#orbBase span:visible').first.wait_for()
        self.assertTrue(p.is_hidden('#projectionLogo'))

    def test_title_legacy_and_invalid_style(self):
        p=self.p
        p.locator('#join').wait_for()
        p.wait_for_function('async()=> (await Nights.list())[0]?.settings?.titleStyle')
        p.evaluate("""async()=>{
          const row=(await Nights.list())[0]
          delete row.settings.titleStyle
          row.settings.logo.mode='event'
          delete row.settings.logo.places.hall
          row.settings.logo.places.slides.enabled=true
          await Nights.write(row)
        }""")
        p.reload()
        self.open_logo()
        self.assertTrue(p.is_checked('#logoOn-hall'))
        p.uncheck('#logoOn-hall')
        self.assertTrue(p.is_checked('#logoOn-slides'))
        p.click('#logoCancel')
        self.assertTrue(p.evaluate("""()=>{
          const t=EventTitle.defaults('A🎁B')
          t.styles[1]={font:'unknown',color:'#ffffff'}
          try{EventTitle.validate(t);return false}catch{return true}
        }"""))

    def test_recovery_draw_commit_before_reveal(self):
        import json
        p = self.p
        p.click('#join')
        p.fill('#names', 'Ada, Bianca, Carlo')
        p.click('#add')
        p.click('#start')
        p.select_option('#chooseMode', 'shake')
        p.wait_for_function("async()=> (await Nights.list())[0]?.game?.step==='ready'")
        p.evaluate("""()=>{
          const original=IDBDatabase.prototype.transaction
          IDBDatabase.prototype.transaction=function(store,mode,...args){
            if (store==='events' && mode==='readwrite' && !window.allowWrite)
              throw new DOMException('Full','QuotaExceededError')
            return original.call(this,store,mode,...args)
          }
        }""")
        p.click('#shake')
        p.locator('#drawHold[open]').wait_for()
        self.assertTrue(p.is_hidden('#result'))
        self.assertEqual(p.evaluate("async()=> (await Nights.list())[0].game.order"), [])
        with p.expect_download() as downloaded:
            p.click('#backupDraw')
        backup=json.loads(downloaded.value.path().read_bytes())
        self.assertEqual(len(backup['game']['order']),1)
        p.evaluate('window.allowWrite=true')
        p.click('#retryDraw')
        p.wait_for_function("async()=> (await Nights.list())[0].game.order.length===1")
        # Close the tab during the animation, before the next button exists.
        p.close()
        p=self.context.new_page()
        p.goto(self.base)
        p.locator('#next:enabled').wait_for(timeout=10000)
        game=backup['game']
        self.assertEqual(p.locator('#result h1').inner_text(),game['rosterAll'][game['order'][0]]['name'])
        p.click('#next')
        self.assertEqual(p.locator('#fir .ball').count(),2)

    def test_recovery_denied_folder_and_retry_after_restart(self):
        p=self.p
        p.locator('#join').wait_for()
        p.evaluate("""async()=>{
          const root=await navigator.storage.getDirectory()
          const dir=await root.getDirectoryHandle('live',{create:true})
          await Nights.link((await Nights.list())[0].id,dir)
          FileSystemDirectoryHandle.prototype.getFileHandle=async()=>{
            throw new DOMException('Denied','NotAllowedError')
          }
        }""")
        p.click('#nightHome')
        p.click('#reconnect')
        p.locator('#nightMessage').filter(has_text='Cartella ricollegata').wait_for()
        p.click('#nightClose')
        p.click('#slidesOpen')
        p.evaluate("document.getElementById('photoSec').value='1'")
        p.click('#runSlides')
        with p.expect_download(timeout=16000) as captured:
            p.click('#shootNow')
        size=captured.value.path().stat().st_size
        p.wait_for_function("async()=> (await Nights.list())[0].media.length===1")
        p.keyboard.press('Escape')
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Permesso negato').wait_for()
        p.reload()
        p.click('#nightHome')
        p.click('#reconnect')
        p.locator('#nightMessage').filter(has_text='Cartella ricollegata').wait_for()
        p.click('#nightClose')
        p.keyboard.press('r')
        p.click('#desk [data-act="media"]')
        p.locator('#savedTakes a').filter(has_text='Recuperato').wait_for()
        p.click('#retryMedia')
        p.locator('#mediaReport').filter(has_text='Verificate su disco: 1').wait_for()
        result=p.evaluate("""async()=>{
          const row=(await Nights.list())[0],dir=await Nights.directory(row.id)
          const file=await (await dir.getFileHandle(row.media[0].name)).getFile()
          return [file.size,row.media.length,row.media[0].verified,(await CaptureRecovery.pending(row.id)).length]
        }""")
        self.assertEqual(result,[size,1,True,0])

    def test_recovery_disk_full_collision_and_content_check(self):
        p=self.p
        p.locator('#join').wait_for()
        result=p.evaluate("""async()=>{
          const item={name:'test.webm',blob:new Blob(['abcd'])}
          const dir=await navigator.storage.getDirectory()
          const events=[]
          await CaptureRecovery.write(dir,item)
          await CaptureRecovery.write(dir,item)
          try { await CaptureRecovery.write(dir,{...item,blob:new Blob(['efgh'])}) }
          catch(e){events.push(CaptureRecovery.explain(e))}
          events.push(await (await (await dir.getFileHandle(item.name)).getFile()).text())
          let full=true,aborted=false,content=new Blob([])
          const handle={getFile:async()=>content,createWritable:async()=>({
            write:async()=>{if(full)throw new DOMException('Full','QuotaExceededError')},
            close:async()=>{content=new Blob(['bad!'])},abort:async()=>{aborted=true}
          })}
          const broken={getFileHandle:async(name,opts)=>{
            if(!opts)throw new DOMException('Missing','NotFoundError')
            return handle
          }}
          try{await CaptureRecovery.write(broken,item)}catch(e){events.push(CaptureRecovery.explain(e))}
          events.push(aborted)
          full=false
          try{await CaptureRecovery.write(broken,item)}catch(e){events.push(CaptureRecovery.explain(e))}
          return events
        }""")
        self.assertIn('file diverso',result[0])
        self.assertEqual(result[1],'abcd')
        self.assertIn('Spazio esaurito',result[2])
        self.assertTrue(result[3])
        self.assertIn('non corrisponde',result[4])

    def test_recovery_isolation_and_explicit_cleanup(self):
        p=self.p
        p.on('dialog',lambda d:d.accept())
        p.locator('#join').wait_for()
        p.evaluate("""async()=>{
          const night=(await Nights.list())[0]
          for(const id of [night.id,'other']){
            await CaptureRecovery.stage(id,'test.webm',new Blob(['clip']))
          }
        }""")
        p.reload()
        p.locator('#join').wait_for()
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Copie nel browser: 1').wait_for()
        self.assertTrue(p.is_disabled('#desk [data-act="replay"]'))
        p.click('#desk [data-act="media"]')
        self.assertTrue(p.is_disabled('#freeMedia'))
        p.click('#clearMediaLog')
        p.locator('#savedTakes a').wait_for(state='detached')
        counts=p.evaluate("""async()=>{
          const id=(await Nights.list())[0].id
          return [(await CaptureRecovery.pending(id)).length,(await CaptureRecovery.pending('other')).length]
        }""")
        self.assertEqual(counts,[0,1])

    def test_recovery_webcam_disconnect(self):
        p=self.p
        p.click('#slidesOpen')
        p.evaluate("document.getElementById('videoSec').value='1'")
        p.click('#runSlides')
        p.click('#manualVideo')
        p.locator('#take.red').wait_for()
        p.evaluate("""()=>{
          window.tracks=document.querySelector('#take video').srcObject.getTracks()
          tracks.find(t=>t.kind==='video').dispatchEvent(new Event('ended'))
        }""")
        p.locator('#camStatus').filter(has_text='Webcam scollegata').wait_for()
        self.assertTrue(p.evaluate("tracks.every(t=>t.readyState==='ended')"))
        self.assertTrue(p.is_hidden('#take'))
        self.assertEqual(p.evaluate("async()=> (await Nights.list())[0].media.length"),0)
        self.assertEqual(p.evaluate("async()=> (await CaptureRecovery.pending((await Nights.list())[0].id)).length"),0)

    def test_recovery_backup_on_clean_profile(self):
        import json
        p=self.p
        self.open_logo()
        self.upload_logo()
        p.click('#logoApply')
        p.keyboard.press('Escape')
        p.click('#join')
        p.fill('#names',', '.join('Ospite '+str(i) for i in range(1,21)))
        p.click('#add')
        p.locator('#list input[type=checkbox]').last.uncheck()
        p.click('#start')
        p.select_option('#chooseMode','shake')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        first=p.locator('#result h1').inner_text()
        p.click('#next')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        second=p.locator('#result h1').inner_text()
        p.keyboard.press('r')
        p.click('#nightDesk')
        with p.expect_download() as save:
            p.click('#nightExport')
        data=save.value.path().read_bytes()
        original=json.loads(data)
        ctx=self.browser.new_context(reduced_motion='reduce')
        try:
            q=ctx.new_page()
            q.set_default_timeout(10000)
            q.on('pageerror', lambda e: self.errors.append(str(e)))
            q.on('dialog',lambda d:d.accept())
            q.goto(self.base)
            q.click('#nightHome')
            q.locator('#nights[open]:not([aria-busy])').wait_for()
            q.set_input_files('#nightFile',{'name':'backup.json','mimeType':'application/json','buffer':data})
            q.wait_for_url('**/*serata=*')
            q.locator('#next:enabled').wait_for()
            self.assertIn(first,q.locator('#result small').text_content())
            self.assertEqual(q.locator('#result h1').inner_text(),second)
            row=q.evaluate("async()=>Nights.get(new URLSearchParams(location.search).get('serata'))")
            self.assertEqual(row['game']['order'],original['game']['order'])
            self.assertEqual(row['settings']['logo'],original['settings']['logo'])
            self.assertEqual(sum(g['present'] for g in row['settings']['guests']),19)
            self.assertIsNone(q.evaluate("id=>Nights.directory(id)",row['id']))
            q.evaluate("document.getElementById('party').checked=false")
            q.click('#next')
            self.assertEqual(q.locator('#fir .ball').count(),17)
        finally:
            ctx.close()

    def test_director_search_from_both_panels_and_shortcuts(self):
        p=self.p
        p.locator('#join').wait_for()
        p.keyboard.press('/')
        search=p.locator('#desk [data-find] input')
        self.assertTrue(search.evaluate('el=>el===document.activeElement'))
        p.keyboard.type('durata video')
        p.keyboard.press('Enter')
        p.locator('#intervals[open] #duration:focus').wait_for()
        p.select_option('#duration','20')
        p.keyboard.press('Escape')
        p.locator('#desk[open]').wait_for()
        self.assertEqual(p.input_value('#desk [data-fast="duration"]'),'20')
        p.keyboard.press('?')
        p.locator('[data-cheats]:visible').wait_for()
        p.keyboard.press('r')
        p.click('#gear')
        search=p.locator('#settings [data-find] input')
        search.fill('applausometro')
        search.press('ArrowDown')
        p.keyboard.press('Enter')
        p.locator('#settings details[open] #limit:focus').wait_for()
        search.fill('prestazioni')
        p.click('#settings .matches button:enabled')
        p.locator('#devices[open] #fps:focus').wait_for()
        p.keyboard.press('Escape')
        self.assertTrue(p.is_visible('#settings'))
        search.fill('video')
        search.press('Escape')
        self.assertTrue(p.is_visible('#settings'))
        self.assertEqual(search.input_value(),'')
        p.keyboard.press('Escape')
        p.keyboard.press('r')
        p.keyboard.press('s')
        p.locator('#slidesConfig[open]').wait_for()
        p.click('#runSlides')
        p.keyboard.press('r')
        p.click('#desk [data-route="timer"]')
        p.locator('#slidesConfig[open] #countEnabled:focus').wait_for()
        p.keyboard.press('Escape')
        p.locator('#desk[open]').wait_for()
        self.assertTrue(p.is_visible('#slidesView'))

    def test_director_detached_controls_and_projection(self):
        p=self.p
        p.locator('#join').wait_for()
        p.keyboard.press('r')
        with p.expect_popup() as popup:
            p.click('#desk [data-act="pop"]')
        remote=popup.value
        remote.on('pageerror',lambda e:self.errors.append(str(e)))
        remote.set_default_timeout(8000)
        remote.locator('[data-fast="duration"]').wait_for()
        remote.select_option('[data-fast="duration"]','30')
        self.assertEqual(p.input_value('#duration'),'30')
        remote.keyboard.press('Tab')
        remote.locator('[data-find] input').fill('prestazioni')
        remote.locator('[data-find] input').press('Enter')
        remote.locator('[data-fast="fps"]:focus').wait_for()
        remote.select_option('[data-fast="fps"]','24')
        self.assertEqual(p.input_value('#fps'),'24')
        remote.locator('[data-rate]').filter(has_text='24 fps').wait_for()
        remote.check('[data-fast="mirror"]')
        self.assertTrue(p.is_checked('#mirror'))
        self.assertEqual(p.locator('dialog[open]').count(),0)
        remote.click('[data-act="slides"]')
        remote.click('[data-choice="go"]')
        p.locator('#slidesView:visible').wait_for()
        remote.locator('[data-scene]').filter(has_text='Slideshow').wait_for()
        remote.check('[data-auto-id="hallKiss"]')
        self.assertTrue(p.is_checked('#hallKiss'))
        remote.locator('[data-due]').filter(has_text='Kiss Cam').wait_for()
        remote.close()
        p.wait_for_function("!document.documentElement.classList.contains('clean')")
        p.keyboard.press('r')
        p.locator('#desk[open]').wait_for()
        self.assertEqual(p.input_value('#desk [data-fast="fps"]'),'24')

    def test_director_mobile_and_persistence(self):
        p=self.p
        p.set_viewport_size({'width':390,'height':844})
        p.click('#deskHome')
        self.assertTrue(p.eval_on_selector('#desk','el=>el.scrollWidth<=el.clientWidth+1'))
        p.click('#desk [data-route="logo"]')
        p.locator('#logoEditor[open]').wait_for()
        p.click('#logoCancel')
        p.click('#desk [data-act="settings"]')
        p.locator('#settings[open]').wait_for()
        self.assertTrue(p.eval_on_selector('#settings','el=>el.scrollWidth<=el.clientWidth+1'))
        p.click('#settings [data-route="karaoke"]')
        p.locator('#singEnabled:focus').wait_for()
        p.keyboard.press('Escape')
        p.select_option('#desk [data-fast="duration"]','20')
        p.locator('#nightStatus').filter(has_text='Salvata su questo dispositivo').wait_for(state='attached')
        self.assertEqual(p.evaluate("async()=> (await Nights.list())[0].settings.values.duration"),'20')
        p.reload()
        p.click('#deskHome')
        self.assertEqual(p.input_value('#desk [data-fast="duration"]'),'20')
        self.assertEqual(p.evaluate("async()=>Object.hasOwn((await Nights.list())[0].settings.values,'undefined')"),False)

    def test_director_zip_workers_and_fallback(self):
        import zipfile
        p=self.p
        p.locator('#join').wait_for()
        p.evaluate("""async()=>{
          const id=(await Nights.list())[0].id
          for(let i=0;i<4;i++)await CaptureRecovery.stage(id,'clip-'+i+'.webm',
            new Blob([new Uint8Array(1024*1024+1).fill(i)]))
        }""")
        p.reload()
        p.click('#deskHome')
        p.click('#desk [data-act="media"]')
        p.locator('#savedTakes a').first.wait_for()
        p.evaluate("""()=>{
          window.started=0
          window.Worker=class extends Worker{constructor(...a){super(...a);window.started++}}
        }""")
        for workers in [True,False]:
            if not workers:
                p.evaluate("window.Worker=undefined")
            with p.expect_download(timeout=16000) as archive:
                p.click('#zipMedia')
            with zipfile.ZipFile(archive.value.path()) as z:
                self.assertIsNone(z.testzip())
                for i in range(4):
                    self.assertEqual(z.read(f'clip-{i}.webm'),bytes([i])*(1024*1024+1))
            if workers:
                self.assertTrue(p.evaluate("started>0 && started<=4"))
            self.assertEqual(p.evaluate("""async()=>{
             const a=new Blob([new Uint8Array(1024*1024),'a'])
             const b=new Blob([new Uint8Array(1024*1024),'b'])
             return [await MediaJobs.identical(a,a),await MediaJobs.identical(a,b)]
            }"""),[True,False])

    def test_director_effects_and_timer_guard(self):
        p=self.p
        p.locator('#join').wait_for()
        p.keyboard.press('/')
        p.keyboard.type('orario')
        p.keyboard.press('Enter')
        p.locator('#slidesConfig[open] #countEnabled:focus').wait_for()
        self.assertFalse(p.is_checked('#countEnabled'))
        p.keyboard.press('Escape')
        p.click('#desk [data-act="hall"]')
        p.click('#startHall')
        p.keyboard.press('r')
        p.locator('#desk [data-rate]').filter(has_text='%').wait_for()
        self.assertTrue(p.is_disabled('#desk [data-act="settings"]'))
        p.select_option('#desk [data-fast="fps"]','24')
        p.wait_for_function("document.getElementById('hallFloor').width<=960")
        self.assertEqual(p.input_value('#fps'),'24')
        self.assertTrue(p.is_visible('#hall'))
        p.keyboard.press('r')
        p.keyboard.press('Escape')
        p.locator('#join').wait_for()

    def guest_desk(self,scene='slides',synthetic=True):
        p=self.p
        if scene:
            p.click('#hallOpen' if scene=='hall' else '#slidesOpen')
            p.click('#startHall' if scene=='hall' else '#runSlides')
        p.keyboard.press('Alt+l')
        with p.expect_popup() as popup:
            p.click('[data-guest-pop]')
        r=popup.value
        r.on('pageerror',lambda exc:self.errors.append(str(exc)))
        r.set_default_timeout(8000)
        r.wait_for_selector('.lgPanel')
        if synthetic:
            # Never ask the runner to share a real display. Publish a generated, moving signal.
            r.evaluate("""()=>{
             window.surface='browser'
             window.acquire=async options=>{
              window.requested=options
              const canvas=window.feed=document.createElement('canvas')
              canvas.width=640;canvas.height=360
              const ctx=canvas.getContext('2d')
              const media=window.stream=canvas.captureStream(20)
              const track=window.source=media.getVideoTracks()[0]
              const timer=setInterval(()=>{
               if(track.readyState!=='live'){clearInterval(timer);return}
               ctx.fillStyle='#005f63';ctx.fillRect(0,0,640,360)
               ctx.fillStyle='#ffae50';ctx.fillRect(0,0,96,360);ctx.fillRect(Date.now()/5%600,98,25,25)
              },50)
              track.getSettings=()=>({displaySurface:window.surface,frameRate:20})
              track.getCaptureHandle=()=>window.handle?{handle:window.handle}:null
              if(options.audio){
               const ac=window.ac=new AudioContext()
               media.addTrack(ac.createMediaStreamDestination().stream.getAudioTracks()[0])
              }
              return media
             }
             navigator.mediaDevices.getDisplayMedia=window.acquire
            }""")
        return r

    def guest_pick(self,r):
        r.click('[data-lg=pick]')
        r.wait_for_selector('.lgPanel[data-phase=preview]')
        self.assertTrue(r.is_disabled('[data-lg=go]'))
        self.assertEqual(self.p.locator('[data-guest-output]').count(),0)

    def guest_air(self,r):
        r.check('[data-lg=checked]')
        r.click('[data-lg=go]')
        self.p.wait_for_selector('[data-guest-output] video')
        self.p.wait_for_function("""()=>document.querySelector('[data-guest-output] video')?.readyState>=2""")

    def test_guest_private_and_formats(self):
        p=self.p
        r=self.guest_desk()
        self.guest_pick(r)
        self.assertTrue(r.evaluate("""()=>requested.audio===false&&requested.monitorTypeSurfaces==='exclude'
         &&requested.surfaceSwitching==='exclude'&&requested.selfBrowserSurface==='exclude'"""))
        r.fill('[data-lg=name]','<svg onload=bad()> Ospite')
        self.assertFalse(p.evaluate("()=>document.body.textContent.includes('bad()')"))
        for fmt in ['orb','wide','tall','pip','full']:
            r.select_option('[data-lg=format]',fmt)
            self.guest_air(r)
            target=p.locator('[data-guest-output]')
            self.assertEqual(target.get_attribute('data-shape'),fmt)
            self.assertEqual(target.locator('b').text_content(),'<svg onload=bad()> Ospite')
            self.assertTrue(target.locator('video').evaluate("v=>v.muted&&!v.srcObject.getAudioTracks().length"))
            rect=target.bounding_box()
            self.assertAlmostEqual(rect['width']/rect['height'],
                {'orb':1,'wide':16/9,'tall':9/16,'pip':16/9,'full':1280/720}[fmt],delta=.02)
            self.assertTrue(r.is_disabled('[data-lg=format]'))
            p.keyboard.press('Escape')
            self.assertEqual(p.locator('[data-guest-output]').count(),0)
            self.assertTrue(r.is_disabled('[data-lg=go]'))
            self.assertTrue(p.is_visible('#slidesView'))
        r.keyboard.press('Alt+x')
        self.assertEqual(r.evaluate('source.readyState'),'ended')
        self.assertEqual(r.input_value('[data-lg=name]'),'')
        self.assertEqual(p.evaluate("async()=> (await Nights.list())[0].media.length"),0)
        self.assertFalse(p.evaluate("async()=> JSON.stringify(await Nights.list()).includes('bad()')"))

    def test_guest_screen_refusal_and_cancel(self):
        r=self.guest_desk()
        for surface,handle in [('monitor',''),('',''),('browser','stagebrio-projector')]:
            r.evaluate('([a,b])=>{window.surface=a;window.handle=b}',[surface,handle])
            r.click('[data-lg=pick]')
            r.locator('[data-lg=message]').filter(has_text='rifiutata').wait_for()
            self.assertEqual(r.evaluate('source.readyState'),'ended')
            self.assertTrue(r.is_hidden('[data-guest-kill]'))
        r.evaluate("""()=>{navigator.mediaDevices.getDisplayMedia=async()=>{throw new DOMException('secret','NotAllowedError')}}""")
        r.click('[data-lg=pick]')
        self.assertIn('annullata',r.inner_text('[data-lg=message]'))
        self.assertNotIn('secret',r.inner_text('[data-lg=message]'))
        self.assertTrue(r.is_enabled('[data-act=cam-kiss]'))
        r.evaluate("()=>{navigator.mediaDevices.getDisplayMedia=null}")
        r.wait_for_selector('[data-lg=pick]:disabled')
        self.assertTrue(r.is_enabled('[data-lg=source]'))

    def test_guest_late_stream_released(self):
        r=self.guest_desk()
        r.evaluate("""()=>{navigator.mediaDevices.getDisplayMedia=opts=>new Promise(resolve=>{
         window.finishPicker=async()=>resolve(await acquire(opts))
        })}""")
        r.click('[data-lg=pick]')
        self.assertTrue(r.is_disabled('[data-act=cam-video]'))
        r.click('[data-guest-kill]')
        r.evaluate("finishPicker()")
        r.wait_for_function("source.readyState==='ended'")
        self.assertTrue(r.is_enabled('[data-lg=pick]'))
        self.assertTrue(r.is_hidden('[data-lg=studio]'))

    def test_guest_crop_and_controls(self):
        p=self.p
        r=self.guest_desk()
        r.set_viewport_size({'width':390,'height':844})
        self.guest_pick(r)
        r.keyboard.press('Alt+o')
        self.assertEqual(r.input_value('[data-lg=format]'),'wide')
        r.click('[data-lg=edit] summary')
        r.check('[data-lg=checked]')
        for key,value in [('left',15),('right',5),('top',10),('zoom',140),('x',65)]:
            r.eval_on_selector('[data-adjust='+key+']',"""(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}""",value)
        self.assertFalse(r.is_checked('[data-lg=checked]'))
        self.assertTrue(r.evaluate("document.body.scrollWidth<=innerWidth+1"))
        r.check('[data-lg=checked]')
        r.keyboard.press('Alt+Enter')
        p.wait_for_selector('#slidesView[data-guest=wide]')
        bounds="node=>[node.style.width,node.style.left,node.parentElement.style.width,node.parentElement.style.left]"
        crop=p.eval_on_selector('[data-guest-output] video',bounds)
        self.assertEqual(crop,r.eval_on_selector('[data-lg=preview] video',bounds))
        self.assertEqual(crop[0],'125%')
        self.assertEqual(crop[1],'-18.75%')
        p.keyboard.press('Alt+x')
        self.assertEqual(p.locator('[data-guest-output]').count(),0)
        self.assertTrue(r.is_enabled('[data-act=cam-kiss]'))

    def test_guest_audio_and_report(self):
        import json
        p=self.p
        p.add_init_script("""window.Audio=class extends window.Audio {constructor(...a){super(...a);(window.sounds??=[]).push(this)}}""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        r=self.guest_desk()
        r.check('[data-lg=audio]')
        self.guest_pick(r)
        r.fill('[data-lg=name]','PrivateGuest')
        r.check('[data-lg=listen]')
        self.assertTrue(r.eval_on_selector('[data-lg=preview] video','v=>v.muted'))
        self.guest_air(r)
        self.assertFalse(r.eval_on_selector('[data-lg=preview] video','v=>v.muted'))
        p.wait_for_function('Math.abs(sounds.find(a=>a.loop).volume - .35*.18) < .000001')
        self.assertAlmostEqual(p.evaluate('sounds.find(a=>a.loop).volume'),.35*.18)
        r.keyboard.press('Alt+m')
        self.assertTrue(r.eval_on_selector('[data-lg=preview] video','v=>v.muted'))
        r.keyboard.press('Alt+m')
        r.click('[data-inspect] summary')
        with p.expect_download() as save:
            r.click('[data-report]')
        data=json.loads(save.value.path().read_bytes())
        self.assertEqual(data['liveGuest']['state'],'air')
        self.assertNotIn('PrivateGuest',str(data))
        self.assertNotIn('deviceId',str(data))
        r.click('[data-lg=cut]')
        p.wait_for_function('Math.abs(sounds.find(a=>a.loop).volume - .35) < .000001')
        self.assertAlmostEqual(p.evaluate('sounds.find(a=>a.loop).volume'),.35)
        self.assertTrue(r.eval_on_selector('[data-lg=preview] video','v=>v.muted'))
        r.click('[data-lg=stop]')
        self.assertTrue(r.evaluate("stream.getTracks().every(t=>t.readyState==='ended')"))
        r.evaluate("window.surface='window'")
        r.check('[data-lg=audio]')
        self.guest_pick(r)
        self.assertTrue(r.is_hidden('[data-lg=sound]'))
        self.assertEqual(r.evaluate("stream.getAudioTracks()[0].readyState"),'ended')

    def test_guest_loss_and_reconnect(self):
        p=self.p
        r=self.guest_desk()
        for event in ('mute','ended','capturehandlechange','resize'):
            self.guest_pick(r)
            self.guest_air(r)
            if event=='resize':
                r.evaluate("feed.width=480")
            else:
                r.evaluate("event=>source.dispatchEvent(new Event(event))",event)
            p.wait_for_selector('[data-guest-output]',state='detached')
            self.assertEqual(r.evaluate('source.readyState'),'ended')
            self.assertTrue(r.is_enabled('[data-act=cam-video]'))
        self.guest_pick(r)
        self.guest_air(r)
        r.evaluate("""()=>{Object.defineProperty(document,'hidden',{value:true}); document.dispatchEvent(new Event('visibilitychange'))}""")
        self.assertEqual(r.evaluate('source.readyState'),'ended')
        self.assertEqual(p.locator('[data-guest-output]').count(),0)

    def test_guest_camera_and_director_close(self):
        p=self.p
        r=self.guest_desk('hall',synthetic=False)
        r.select_option('[data-lg=source]','camera')
        self.guest_pick(r)
        self.guest_air(r)
        p.wait_for_selector('#orbPane [data-guest-output]')
        self.assertEqual(r.inner_text('[data-cam]'),'Live Guest')
        self.assertEqual(r.inner_text('.mini span'),'Ospite in onda')
        p.evaluate("window.trackFromGuest=document.querySelector('[data-guest-output] video').srcObject.getVideoTracks()[0]")
        r.close()
        p.wait_for_function("trackFromGuest.readyState==='ended'&&!document.querySelector('[data-guest-output]')")
        self.assertTrue(p.is_visible('#hall'))
        p.keyboard.press('r')
        p.wait_for_selector('#desk[open]')
        self.assertTrue(p.is_enabled('#desk [data-act=cam-kiss]'))
        self.assertEqual(p.inner_text('#desk [data-cam]'),'Inattiva')

    def test_guest_search_and_interlocks(self):
        p=self.p
        r=self.guest_desk(None)
        self.assertTrue(r.is_disabled('[data-lg=pick]'))
        r.click('[data-lg=close]')
        r.fill('[data-find] input','whatsapp')
        r.press('[data-find] input','Enter')
        r.wait_for_selector('.lgPanel')
        r.click('[data-act=slides]')
        r.click('[data-choice=go]')
        r.wait_for_selector('[data-lg=pick]:enabled')
        r.check('[data-auto-id=hallKiss]')
        self.guest_pick(r)
        r.locator('[data-due]').filter(has_text='sospese').wait_for()
        for control in ['cam-kiss','cam-video','finale','hall','backTree']:
            self.assertTrue(r.is_disabled('[data-act='+control+']'))
        p.keyboard.press('v')
        p.evaluate("document.getElementById('shootNow').click()")
        self.assertTrue(p.is_hidden('#take'))
        self.guest_air(r)
        r.click('[data-guest-kill]')
        r.locator('[data-due]').filter(has_text='Kiss Cam').wait_for()
        self.assertTrue(p.is_checked('#hallKiss'))

    def test_guest_countdown_priority(self):
        p=self.p
        p.click('#slidesOpen')
        p.check('#countEnabled')
        p.evaluate("""()=>{
         const d=new Date(Date.now()+90000)
         document.getElementById('deadline').value=new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,19)
        }""")
        p.click('#runSlides')
        r=self.guest_desk(None)
        self.guest_pick(r)
        self.guest_air(r)
        p.evaluate("()=>{const now=Date.now();Date.now=()=>now+120000}")
        p.wait_for_selector('#timeUp:visible')
        self.assertEqual(p.locator('[data-guest-output]').count(),0)
        self.assertEqual(r.evaluate('source.readyState'),'ended')
        self.assertTrue(r.is_disabled('[data-lg=pick]'))

    def test_guest_stalled_signal(self):
        p=self.p
        r=self.guest_desk()
        self.guest_pick(r)
        self.guest_air(r)
        p.evaluate("""()=>{
          const el=document.querySelector('[data-guest-output] video')
          el.getVideoPlaybackQuality=()=>({totalVideoFrames:42})
        }""")
        p.locator('[data-guest-output]').wait_for(state='detached',timeout=13000)
        self.assertIn('fermo',r.inner_text('[data-lg=message]'))
        self.assertEqual(r.evaluate('source.readyState'),'ended')
        self.assertTrue(r.is_enabled('[data-act=cam-video]'))

    def test_guest_private_region(self):
        r=self.guest_desk()
        r.evaluate("window.surface='window'")
        r.select_option('[data-lg=source]','window')
        self.guest_pick(r)
        self.assertEqual(r.evaluate('requested.video.displaySurface'),'window')
        r.check('[data-lg=checked]')
        r.click('[data-lg=region]')
        self.assertTrue(r.is_disabled('[data-lg=checked]'))
        r.keyboard.press('Alt+Enter')
        self.assertEqual(self.p.locator('[data-guest-output]').count(),0)
        frame=r.locator('[data-lg=preview]')
        frame.scroll_into_view_if_needed()
        box=frame.bounding_box()
        r.mouse.move(box['x']+box['width']*.45,box['y']+box['height']*.1)
        r.mouse.down()
        r.mouse.move(box['x']+box['width']*.95,box['y']+box['height']*.85)
        r.mouse.up()
        self.assertFalse(r.is_checked('[data-lg=checked]'))
        self.assertGreaterEqual(int(r.input_value('[data-adjust=left]')),44)
        self.guest_air(r)
        self.assertNotEqual(self.p.get_attribute('[data-guest-output]','data-shape'),'raw')
        self.assertEqual(r.eval_on_selector('[data-lg=preview] video','v=>v.style.left'),
                         self.p.eval_on_selector('[data-guest-output] video','v=>v.style.left'))
        r.keyboard.press('Alt+x')

    def test_inputs_expired_grant_and_jpeg_timeout(self):
        p=self.p
        p.click('#prepareHome')
        p.click('#allowAV')
        p.locator('#avStatus').filter(has_text='Tracce chiuse').wait_for()
        p.keyboard.press('Escape')
        p.evaluate("""()=>{
          navigator.permissions.query=async()=>({state:'prompt'})
          document.querySelector('#photoSec').value='1'
        }""")
        p.click('#hallOpen')
        p.click('#startHall')
        p.locator('#micNote').filter(has_text='Permesso temporaneo scaduto').wait_for()
        self.assertEqual(p.evaluate('testInputs.length'),1)
        p.keyboard.press('r')
        p.click('#desk [data-session-toggle]')
        p.locator('[data-session-status]').filter(has_text='attivi per la serata').wait_for()
        p.keyboard.press('r')
        p.evaluate("""()=>{
          const orig=HTMLCanvasElement.prototype.toBlob
          HTMLCanvasElement.prototype.toBlob=function(cb,type,...rest){
            if(type!=='image/jpeg')return orig.call(this,cb,type,...rest)
            HTMLCanvasElement.prototype.toBlob=orig
            window.lostCallback=true
          }
        }""")
        with p.expect_download(timeout=20000) as captured:
            p.keyboard.press('c')
        self.assertTrue(p.evaluate('window.lostCallback'))
        self.assertEqual(captured.value.path().read_bytes()[:3],bytes([255,216,255]))
        self.assertEqual(p.evaluate('testInputs.length'),2)

    def test_festival_categories_and_fit(self):
        import base64,tempfile
        p=self.p
        r=self.festival_desk()
        gif=base64.b64decode('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==')
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            nested=root/'Reazioni'/'Applausi'
            nested.mkdir(parents=True)
            (root/'apertura.gif').write_bytes(gif)
            (nested/'bravo.gif').write_bytes(gif)
            (nested/'altro.gif').write_bytes(gif)
            other=root/'Extra'
            other.mkdir()
            (other/'ciao.gif').write_bytes(gif)
            r.set_input_files('[data-fest-folder]',root)
            r.wait_for_function("document.querySelector('[data-fest-category]').options.length===4")
            r.select_option('[data-fest-category]',root.name+'/Reazioni/Applausi')
            r.check('[data-fest-media-auto]')
            r.fill('[data-fest-search]','BRAV')
            self.assertFalse(r.is_checked('[data-fest-media-auto]'))
            self.assertEqual(r.locator('[data-fest-list] option').count(),1)
            r.select_option('[data-fest-fit]','cover')
            r.click('[data-fest-media]')
            p.wait_for_function("document.querySelector('#palcoMedia img')?.naturalWidth===1")
            self.assertTrue(p.eval_on_selector('#palcoMedia img',"""e=>
              getComputedStyle(e).objectFit==='cover'&&e.clientWidth===e.parentNode.clientWidth"""))
            r.select_option('[data-fest-fit]','none')
            self.assertEqual(p.eval_on_selector('#palcoMedia img','e=>getComputedStyle(e).objectFit'),'none')
            self.assertEqual(p.locator('#memories img').count(),0)
            r.set_input_files('[data-fest-add]',other)
            r.wait_for_function("document.querySelector('[data-fest-category]').options.length===5")
            self.assertFalse(p.is_visible('#palcoMedia img'))
            self.wait_saved("async()=> (await Nights.list())[0].settings.festival.fit==='none'")
            self.assertFalse(p.evaluate("async()=>JSON.stringify((await Nights.list())[0].settings).includes('Applausi')"))
            r.click('[data-fest-clear]')
            self.assertTrue(r.is_disabled('[data-fest-media]'))

    def test_crowd_and_auto_keys_in_both_desks(self):
        p=self.p
        r=self.festival_desk()
        r.focus('[data-fest-search]')
        r.keyboard.press('Shift+c')
        self.assertFalse(p.is_checked('#hallKiss'))
        r.click('[data-tab=crowd]')
        for digit,game in enumerate(['star','hands','sides','night','clap','wave','freeze','heart'],1):
            r.keyboard.press('Alt+'+str(digit))
            p.wait_for_selector('#slidesView[data-crowd='+game+'] #crowdScreen')
            self.assertTrue(p.is_hidden('#crowdRec'))
        r.keyboard.press('Escape')
        for key,field in [('c','hallKiss'),('v','autoMovie'),('d','autoGames')]:
            r.keyboard.press('Shift+'+key)
            self.assertTrue(p.is_checked('#'+field))
        self.assertFalse(p.is_visible('#take'))
        r.keyboard.press('Alt+0')
        self.assertFalse(any(p.is_checked('#'+key) for key in ['hallKiss','autoMovie','autoGames']))
        r.close()
        p.keyboard.press('r')
        p.wait_for_selector('#desk[open]')
        p.keyboard.press('Shift+v')
        self.assertTrue(p.is_checked('#autoMovie'))
        p.keyboard.press('Alt+0')
        self.assertFalse(p.is_checked('#autoMovie'))
        p.keyboard.press('t')
        p.wait_for_selector('#slidesView',state='hidden')

    def test_inputs_session_shares_and_releases(self):
        p=self.p
        p.evaluate("""()=>{
          const md=navigator.mediaDevices,get=md.getUserMedia.bind(md)
          window.sources=[]
          md.getUserMedia=async o=>{const s=await get(o);sources.push(s);return s}
          document.getElementById('photoSec').value='1'
        }""")
        p.click('#prepareHome')
        self.assertEqual(p.evaluate('sources.length'),0)
        p.click('#startAV')
        p.locator('#sessionStatus').filter(has_text='attivi per la serata').wait_for()
        p.click('#tryCam')
        p.wait_for_function("document.getElementById('monitor').videoWidth>0")
        p.click('#haltTest')
        p.click('#tryMic')
        p.wait_for_function("document.getElementById('meterTest').value>0")
        p.keyboard.press('Escape')
        p.click('#hallOpen')
        p.click('#startHall')
        p.wait_for_selector('#micNotice',state='hidden')
        for _ in range(2):
            with p.expect_download(timeout=16000) as captured:
                p.keyboard.press('c')
            self.assertGreater(captured.value.path().stat().st_size,1000)
            p.keyboard.press('Escape')
            p.wait_for_selector('#take',state='hidden')
        self.assertEqual(p.evaluate('sources.length'),1)
        self.assertTrue(p.evaluate("sources[0].getTracks().every(t=>t.readyState==='live')"))
        p.keyboard.press('r')
        p.click('#desk [data-session-toggle]')
        p.wait_for_function("sources[0].getTracks().every(t=>t.readyState==='ended')")
        self.assertEqual(p.evaluate('sources.length'),1)

    def test_inputs_pending_cancel(self):
        p=self.p
        p.evaluate("""()=>{
          const md=navigator.mediaDevices,get=md.getUserMedia.bind(md)
          md.getUserMedia=async o=>{
            const s=window.lateStream=await get(o)
            await new Promise(resolve=>window.unblock=resolve)
            return s
          }
        }""")
        p.click('#prepareHome')
        p.click('#startAV')
        p.wait_for_function('!!window.unblock')
        p.click('#endAV')
        p.evaluate('unblock()')
        p.wait_for_function("lateStream.getTracks().every(t=>t.readyState==='ended')")
        self.assertTrue(p.is_hidden('#sessionLamp'))
        self.assertTrue(p.is_visible('#startAV'))

    def test_inputs_jpeg_on_disk_after_preview_close(self):
        p=self.p
        p.evaluate("""async()=>{
          const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('Scatti',{create:true})
          await Nights.link((await Nights.list())[0].id,dir)
        }""")
        p.reload()
        p.click('#gear')
        p.fill('#eventSuffix','Natale Terrone 2026')
        p.keyboard.press('Escape')
        p.click('#slidesOpen')
        p.wait_for_function("document.querySelector('.whereSave').textContent.includes('Scatti')")
        p.click('#slidesConfig .editLogo')
        p.select_option('#themeChoice','cookie')
        p.check('#titleOn-photo')
        p.click('#logoApply')
        p.click('#slidesConfig .setupAV')
        p.locator('#slidesConfig .setupAVStatus').filter(has_text='attivi per la serata').wait_for()
        p.keyboard.press('Escape')
        p.click('#prepareHome')
        p.click('#tryCam')
        # Reconstruct the expected 10.x stamp on the exact same raw webcam frame.
        p.evaluate("""()=>{
          const original=HTMLCanvasElement.prototype.toBlob
          HTMLCanvasElement.prototype.toBlob=function(cb,type,...rest){
            if(type==='image/jpeg'&&!window.expectedStamp){
              const c=document.createElement('canvas'),p=c.getContext('2d')
              const w=c.width=this.width,h=c.height=this.height
              p.drawImage(this,0,0)
              const width=Math.min(w*.59,h*1.04),height=width/3
              const g=p.createLinearGradient(0,h-height*.9,0,h)
              g.addColorStop(0,'#00000000');g.addColorStop(1,'#00112a99')
              p.fillStyle=g;p.fillRect(0,h-height*.9,w,height)
              p.shadowColor='#210108';p.shadowBlur=height*.05
              p.drawImage(Gingerbread.original,(w-width)/2,h-height*.78,width,height)
              window.expectedStamp=c
              HTMLCanvasElement.prototype.toBlob=original
            }
            return original.call(this,cb,type,...rest)
          }
        }""")
        p.click('#testShot')
        p.locator('#peripheralState').filter(has_text='Foto verificata su disco in Scatti').wait_for()
        self.assertIn('KB',p.inner_text('#peripheralState'))
        self.assertTrue(p.evaluate("""async()=>{
          const row=(await Nights.list())[0],dir=await Nights.directory(row.id)
          const file=await (await dir.getFileHandle(row.media[0].name)).getFile()
          const image=await createImageBitmap(file)
          const c=expectedStamp,ctx=c.getContext('2d'),y=Math.floor(c.height*.72)
          const pixels=()=>ctx.getImageData(0,y,c.width,c.height-y).data
          const a=pixels()
          ctx.drawImage(image,0,0);image.close()
          const b=pixels()
          let diff=0
          for(let i=0;i<a.length;i++)diff+=Math.abs(a[i]-b[i])
          return diff/a.length<8
        }"""))
        self.assertEqual(p.locator('#memories img').count(),0)
        p.keyboard.press('Escape')
        p.click('#slidesOpen')
        p.evaluate("""()=>{
          document.getElementById('photoSec').value='1'
          const orig=HTMLCanvasElement.prototype.toBlob
          HTMLCanvasElement.prototype.toBlob=function(cb,type,...rest){
            if(type!=='image/jpeg')return orig.call(this,cb,type,...rest)
            if(!window.encoding){
              window.encoding=true
              window.finishJPEG=()=>cb(null)
            }else setTimeout(()=>cb(null),50)
          }
        }""")
        p.click('#runSlides')
        p.keyboard.press('c')
        p.wait_for_function("window.encoding===true")
        p.keyboard.press('Escape')
        p.wait_for_selector('#take',state='hidden')
        self.assertEqual(p.evaluate('testInputs.length'),1)
        # Changing the destination after the shutter cannot redirect this frame.
        p.evaluate("""async()=>{
          const root=await navigator.storage.getDirectory()
          window.showDirectoryPicker=()=>root.getDirectoryHandle('Nuova',{create:true})
          document.querySelector('#devices .chooseFolder').click()
        }""")
        p.wait_for_function("document.querySelector('.whereSave').textContent.includes('Nuova')")
        p.evaluate("finishJPEG()")
        self.wait_saved("async()=> (await Nights.list())[0].media[1]?.verified===true")
        self.assertTrue(p.evaluate("""async()=>{
          const row=(await Nights.list())[0],root=await navigator.storage.getDirectory()
          const dir=await root.getDirectoryHandle('Scatti')
          if(!(await (await root.getDirectoryHandle('Nuova')).keys().next()).done)return false
          const file=await (await dir.getFileHandle(row.media[1].name)).getFile()
          const image=await createImageBitmap(file)
          return image.width>0&&image.height>0&&file.size===row.media[1].bytes&&file.size>1000&&file.name.endsWith('.jpg')
        }"""))

    def test_inputs_original_biscotto_pixels(self):
        p=self.p
        self.assertTrue(p.evaluate("""async()=>{
         const original=new Image();original.src='assets/titolo.png';await original.decode()
         await Gingerbread.original.decode()
         const art=Gingerbread.art('Natale Terrone 2026')
         const make=()=>{const el=document.createElement('canvas');el.width=1920;el.height=1080;return el.getContext('2d')}
         const a=make(),b=make()
         Gingerbread.stamp(a,art)
         const w=1920,h=1080,width=Math.min(w*.59,h*1.04),height=width/3
         const g=b.createLinearGradient(0,h-height*.9,0,h)
         g.addColorStop(0,'#00000000');g.addColorStop(1,'#00112a99')
         b.fillStyle=g;b.fillRect(0,h-height*.9,w,height)
         b.shadowColor='#210108';b.shadowBlur=height*.05
         b.drawImage(original,(w-width)/2,h-height*.78,width,height)
         const data=c=>c.getImageData(0,700,w,380).data,x=data(a),y=data(b)
         let diff=0
         for(let i=0;i<x.length;i++)diff+=Math.abs(x[i]-y[i])
         return diff/x.length<.8&&x.some(v=>v>240)&&Gingerbread.art('Festa d’estate').width===2172
        }"""))

    def test_crowd_background_clip_switch_and_save(self):
        p=self.p
        p.click('#hallOpen')
        p.click('#hallConfig .setupAV')
        p.locator('#hallConfig .setupAVStatus').filter(has_text='attivi per la serata').wait_for()
        p.keyboard.press('Escape')
        r=self.festival_desk()
        r.click('[data-tab=crowd]')
        self.assertEqual(r.input_value('[data-crowd-mode]'),'off')
        r.select_option('[data-crowd-mode]','background')
        r.click('[data-game=hands]')
        p.locator('#crowdRec').filter(has_text='REC').wait_for()
        self.assertEqual(p.eval_on_selector('#crowdVideo','v=>getComputedStyle(v).opacity'),'0')
        p.evaluate("window.crowdTracks=document.querySelector('#crowdVideo').srcObject.getTracks()")
        self.assertEqual(p.evaluate("crowdTracks.length"),1)
        r.select_option('[data-crowd-mode]','center')
        p.wait_for_selector('#crowdScreen[data-cam=center] #crowdVideo')
        self.assertGreater(p.locator('#crowdVideo').bounding_box()['width'],350)
        self.assertTrue(p.evaluate("crowdTracks[0]===document.querySelector('#crowdVideo').srcObject.getTracks()[0]"))
        p.wait_for_timeout(1200)
        with p.expect_download(timeout=15000) as result:
            r.click('[data-crowd-finish]')
        self.assertEqual(p.evaluate('testInputs.length'),1)
        self.assertEqual(r.input_value('[data-crowd-mode]'),'off')
        self.assertIn('Crowd-hands',result.value.suggested_filename)
        self.has_logo(result.value,True)  # decode an actual video frame via Chromium
        self.assertGreater(result.value.path().stat().st_size,1000)
        self.assertTrue(p.is_visible('#crowdScreen'))
        self.assertTrue(p.is_hidden('#crowdRec'))
        self.assertTrue(p.evaluate("crowdTracks.every(t=>t.readyState==='ended')"))
        p.wait_for_function('async()=> (await Nights.list())[0].media.length===1')
        r.keyboard.press('Escape')
        self.assertTrue(p.is_hidden('#crowdScreen'))

    def test_crowd_automatic_center_audio_and_blackout(self):
        p=self.p
        r=self.festival_desk()
        r.click('[data-tab=crowd]')
        p.wait_for_selector('#micNotice',state='hidden')
        r.select_option('[data-crowd-mode]','center')
        r.check('[data-crowd-audio]')
        r.select_option('[data-fest-crowd-gap]','5')
        r.select_option('[data-fest-crowd-time]','5')
        with p.expect_download(timeout=22000) as result:
            r.check('[data-fest-crowd-auto]')
            p.locator('#crowdRec').filter(has_text='Audio e video').wait_for(timeout=13000)
            self.assertTrue(p.is_visible('#crowdVideo'))
            self.assertTrue(p.is_visible('#crowdScreen strong'))
        self.assertGreater(result.value.path().stat().st_size,1000)
        self.assertTrue(p.is_hidden('#crowdScreen'))
        self.assertEqual(p.locator('#crowdVideo').count(),0)
        r.keyboard.press('Alt+b')
        r.wait_for_function("document.querySelector('[data-crowd-mode]').value==='off'")
        self.assertFalse(r.is_checked('[data-crowd-audio]'))
        self.assertFalse(r.is_checked('[data-fest-crowd-auto]'))

    def test_crowd_denied_keeps_game(self):
        p=self.p
        r=self.festival_desk()
        p.evaluate("""()=>{
          window.denials=0
          navigator.mediaDevices.getUserMedia=async()=>{denials++;throw new DOMException('Denied','NotAllowedError')}
        }""")
        r.click('[data-tab=crowd]')
        r.select_option('[data-crowd-mode]','center')
        r.click('[data-game=night]')
        r.locator('[data-crowd-status]').filter(has_text='Accesso negato').wait_for()
        self.assertTrue(p.is_visible('#crowdScreen'))
        self.assertTrue(p.is_hidden('#crowdRec'))
        self.assertEqual(r.input_value('[data-crowd-mode]'),'off')
        r.click('[data-game=wave]')
        self.assertEqual(p.evaluate('denials'),1)
        self.assertEqual(p.evaluate('async()=> (await Nights.list())[0].media.length'),0)
        self.assertTrue(p.is_visible('#crowdScreen'))

    def test_crowd_effects_all_and_reduced_motion(self):
        p=self.p
        r=self.festival_desk()
        r.click('[data-tab=crowd]')
        p.emulate_media(reduced_motion='no-preference')
        for game in ['hands','star','night','clap','freeze','heart','wave','sides']:
            r.click('[data-game='+game+']')
            p.wait_for_selector('#slidesView[data-crowd='+game+'] #crowdFX')
            p.evaluate("window.lastFrame=document.querySelector('#crowdFX').toDataURL()")
            p.wait_for_function("document.querySelector('#crowdFX').toDataURL()!==lastFrame")
            self.assertTrue(p.is_hidden('#crowdRec'))
        p.emulate_media(reduced_motion='reduce')
        r.click('[data-game=star]')
        p.wait_for_timeout(300)
        frame=p.eval_on_selector('#crowdFX','e=>e.toDataURL()')
        p.wait_for_timeout(250)
        self.assertEqual(frame,p.eval_on_selector('#crowdFX','e=>e.toDataURL()'))
        r.keyboard.press('Escape')
        self.assertEqual(p.eval_on_selector('#crowdFX','e=>e.width'),1)

    def festival_desk(self):
        p=self.p
        p.click('#hallOpen')
        p.click('#startHall')
        p.keyboard.press('r')
        with p.expect_popup() as popup:
            p.click('#desk [data-act=pop]')
        r=popup.value
        r.set_default_timeout(10000)
        r.on('pageerror',lambda e:self.errors.append(str(e)))
        r.click('[data-tab=palco]')
        return r

    def test_festival_folder_gif_and_restore(self):
        import base64,tempfile
        p=self.p
        p.click('#hallOpen')
        # Selecting a style enables its frame. Hide it after choosing the style.
        p.select_option('#hallFrameStyle','cinema')
        p.uncheck('#orbEnabled')
        p.click('#startHall')
        self.assertTrue(p.is_hidden('#movieOrb'))
        self.assertFalse(p.is_checked('#orbEnabled'))
        p.keyboard.press('r')
        p.click('[data-tab=palco]')
        gif=base64.b64decode('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==')
        with tempfile.TemporaryDirectory(prefix='Meme città ') as folder:
            root=Path(folder)
            (root/'1 prova.gif').write_bytes(gif)
            (root/'2 altra.GIF').write_bytes(gif)
            (root/'privato.txt').write_text('test')
            (root/'secondaria').mkdir()
            (root/'secondaria/a.gif').write_bytes(gif)
            p.set_input_files('[data-fest-folder]',root)
            p.wait_for_function("document.querySelector('[data-fest-list]').options.length===2")
            self.assertEqual(p.locator('#memories img').count(),0)
            p.select_option('[data-fest-list]','1')
            p.click('[data-fest-play]')
            p.wait_for_function("document.querySelector('#palcoMedia img')?.naturalWidth===1")
            self.assertTrue(p.is_visible('#movieOrb'))
            self.assertFalse(p.is_visible('#desk'))
            self.assertEqual(p.locator('#slidesView').get_attribute('data-frame'),'cinema')
            self.assertEqual(p.eval_on_selector('#palcoMedia img','e=>getComputedStyle(e).objectFit'),'contain')
            p.keyboard.press('=')
            self.assertFalse(p.is_checked('#orbEnabled'))
            p.keyboard.press('Escape')
            self.assertFalse(p.is_visible('#movieOrb'))
            self.assertTrue(p.is_visible('#hall'))
            self.assertFalse(p.is_checked('#orbEnabled'))
            p.keyboard.press('Alt+j')
            p.wait_for_selector('#palcoMedia img')
            p.keyboard.press('Escape')
            self.assertEqual(p.locator('#palcoMedia *').count(),0)

    def test_festival_video_and_cleanup(self):
        p=self.p
        r=self.festival_desk()
        r.evaluate("""async()=>{
          const c=document.createElement('canvas'),s=c.captureStream(20)
          const rec=new MediaRecorder(s,{mimeType:'video/webm'}),data=[]
          rec.ondataavailable=e=>data.push(e.data)
          const done=new Promise(resolve=>rec.onstop=resolve)
          rec.start()
          for(let i=0;i<20;i++){
            c.getContext('2d').fillRect(0,0,i+1,60)
            await new Promise(resolve=>setTimeout(resolve,60))
          }
          rec.stop();await done;s.getTracks().forEach(t=>t.stop())
          const files=new DataTransfer(),el=document.querySelector('[data-fest-files]')
          files.items.add(new File(data,'ballo.webm',{type:'video/webm'}))
          el.files=files.files;el.dispatchEvent(new Event('change'))
        }""")
        p.evaluate("""()=>{const old=URL.revokeObjectURL;window.released=[]
         URL.revokeObjectURL=u=>{released.push(u);old.call(URL,u)}}""")
        r.click('[data-fest-play]')
        p.wait_for_function("document.querySelector('#palcoMedia video')?.currentTime>0")
        self.assertTrue(p.eval_on_selector('#palcoMedia video','v=>v.muted'))
        url=p.eval_on_selector('#palcoMedia video','v=>v.src')
        p.wait_for_selector('#palcoMedia video',state='detached')
        self.assertTrue(p.evaluate("u=>released.includes(u)",url))
        r.check('[data-fest-sound]')
        r.select_option('[data-fest-fit]','cover')
        r.click('[data-fest-play]')
        p.wait_for_function("document.querySelector('#palcoMedia video')?.muted===false")
        self.assertEqual(p.eval_on_selector('#palcoMedia video','e=>getComputedStyle(e).objectFit'),'cover')
        r.keyboard.press('Alt+b')
        self.assertEqual(p.locator('#palcoMedia *').count(),0)
        r.keyboard.press('Alt+b')
        self.assertTrue(p.is_visible('#hall'))

    def test_festival_corrupt_and_reselect(self):
        p=self.p
        r=self.festival_desk()
        r.set_input_files('[data-fest-files]',dict(name='broken.gif',mimeType='image/gif',buffer=b'bad image'))
        r.check('[data-fest-media-auto]')
        r.click('[data-fest-play]')
        r.locator('[data-fest-count]').filter(has_text='non riproducibile').wait_for()
        self.assertTrue(r.is_disabled('[data-fest-media]'))
        self.assertFalse(r.is_checked('[data-fest-media-auto]'))
        self.assertEqual(p.locator('#palcoMedia *').count(),0)
        r.set_input_files('[data-fest-files]',Path(__file__).resolve().parents[1]/'dist/assets/villaggio.png')
        r.click('[data-fest-media]')
        p.wait_for_function("document.querySelector('#palcoMedia img')?.naturalWidth>0")
        r.click('[data-fest-clear]')
        self.assertEqual(p.locator('#palcoMedia *').count(),0)
        self.assertTrue(r.is_disabled('[data-fest-play]'))

    def test_festival_eight_games_and_tempo(self):
        p=self.p
        r=self.festival_desk()
        r.click('[data-tab=crowd]')
        for game in ['star','hands','night','clap','wave','freeze','heart','sides']:
            r.click('[data-fest-games] [data-game='+game+']')
            p.wait_for_selector('#slidesView[data-crowd='+game+'] #crowdScreen')
            self.assertTrue(p.inner_text('#crowdScreen span'))
            self.assertFalse(p.is_visible('#take'))
        r.fill('[data-fest-bpm]','120')
        r.press('[data-fest-bpm]','Tab')
        p.locator('#crowdScreen strong').filter(has_text='Sinistra').wait_for()
        p.locator('#crowdScreen strong').filter(has_text='Destra').wait_for()
        r.click('[data-fest-tap]')
        r.wait_for_timeout(650)
        r.click('[data-fest-tap]')
        self.assertLess(int(r.input_value('[data-fest-bpm]')),120)
        r.click('[data-fest-stop]')
        self.assertFalse(p.is_visible('#crowdScreen'))
        r.keyboard.press('Alt+k')
        p.wait_for_selector('#crowdScreen')
        r.keyboard.press('Escape')
        self.assertTrue(p.is_visible('#hall'))
        self.assertFalse(p.is_visible('#crowdScreen'))

    def test_festival_automatic_queue_and_blackout(self):
        p=self.p
        r=self.festival_desk()
        r.set_input_files('[data-fest-files]',Path(__file__).resolve().parents[1]/'dist/assets/villaggio.png')
        r.select_option('[data-fest-media-time]','5')
        r.select_option('[data-fest-media-gap]','5')
        r.check('[data-fest-media-auto]')
        r.click('[data-tab=crowd]')
        r.select_option('[data-fest-crowd-gap]','5')
        r.check('[data-fest-crowd-auto]')
        p.wait_for_selector('#palcoMedia img',timeout=12000)
        self.assertFalse(p.is_visible('#crowdScreen'))
        p.wait_for_selector('#crowdScreen',timeout=15500)
        self.assertEqual(p.locator('#palcoMedia *').count(),0)
        r.keyboard.press('Alt+b')
        p.wait_for_selector('#crowdScreen',state='hidden')
        r.wait_for_selector('[data-fest-crowd-auto]:not(:checked)')
        self.assertFalse(r.is_checked('[data-fest-media-auto]'))
        r.keyboard.press('Alt+b')
        self.assertTrue(p.is_visible('#hall'))

    def test_festival_guest_priority_and_exit(self):
        p=self.p
        r=self.guest_desk('hall')
        r.keyboard.press('Alt+k')
        p.wait_for_selector('#crowdScreen')
        self.guest_pick(r)
        p.wait_for_selector('#crowdScreen',state='hidden')
        self.guest_air(r)
        p.keyboard.press('Alt+k')
        self.assertFalse(p.is_visible('#crowdScreen'))
        self.assertTrue(p.is_visible('[data-guest-output] video'))
        r.keyboard.press('Alt+x')
        p.wait_for_selector('[data-guest-output]',state='detached')
        r.click('[data-tab=crowd]')
        r.check('[data-fest-crowd-auto]')
        r.click('[data-game=star]')
        p.wait_for_selector('#crowdScreen')
        p.keyboard.press('c')
        p.wait_for_selector('#take')
        self.assertFalse(p.is_visible('#crowdScreen'))
        p.keyboard.press('Escape')
        p.wait_for_selector('#take',state='hidden')
        p.keyboard.press('Escape')
        p.wait_for_selector('#hall',state='hidden')
        r.wait_for_selector('[data-fest-crowd-auto]:not(:checked)')
        self.assertTrue(r.is_disabled('[data-fest-crowd]'))

    def test_festival_event_privacy_and_upgrade(self):
        p=self.p
        p.wait_for_function('async()=> (await Nights.list())[0]?.settings?.values')
        p.evaluate("""async()=>{
          const row=(await Nights.list())[0]
          delete row.settings.festival
          await Nights.write(row)
        }""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        p.keyboard.press('r')
        p.click('[data-tab=palco]')
        self.assertTrue(p.is_disabled('[data-fest-play]'))
        p.set_input_files('[data-fest-files]',dict(name='riservato.gif',mimeType='image/gif',buffer=b'not projected'))
        p.check('[data-fest-sound]')
        p.check('[data-fest-media-auto]')
        p.click('[data-tab=crowd]')
        self.assertEqual(p.input_value('[data-fest-bpm]'),'128')
        p.fill('[data-fest-bpm]','100')
        p.press('[data-fest-bpm]','Tab')
        p.uncheck('[data-pool=star]')
        p.select_option('[data-fest-crowd-time]','20')
        self.wait_saved("""async()=>{const f=(await Nights.list())[0].settings.festival
          return f?.bpm===100&&f.crowdTime===20&&!f.pool.includes('star')}""")
        self.assertFalse(p.evaluate("async()=>JSON.stringify((await Nights.list())[0].settings).includes('riservato.gif')"))
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        p.keyboard.press('r')
        p.click('[data-tab=crowd]')
        self.assertEqual(p.input_value('[data-fest-bpm]'),'100')
        self.assertFalse(p.is_checked('[data-pool=star]'))
        self.assertEqual(p.input_value('[data-fest-crowd-time]'),'20')
        self.assertFalse(p.is_checked('[data-fest-sound]'))
        self.assertFalse(p.is_checked('[data-fest-media-auto]'))
        self.assertEqual(p.locator('[data-fest-list] option').count(),0)

    def test_frame_gallery_and_slides(self):
        p=self.p
        p.click('#slidesOpen')
        p.set_input_files('#filesPick',Path(__file__).resolve().parents[1]/'dist/assets/villaggio.png')
        p.check('#wholePicture')
        p.select_option('#slideFrameStyle','cinema')
        p.click('#runSlides')
        p.wait_for_selector('#memories img.lit')
        p.keyboard.press('r')
        for style,ratio in [('cinema',16/9),('gala',.8),('neon',16/9),('instant',1),
                            ('portrait',9/16),('minimal',4/3),('orb',1)]:
            p.click('#desk [data-frame-choice='+style+']')
            box=p.locator('#crystal').bounding_box()
            self.assertAlmostEqual(box['width']/box['height'],ratio,delta=.015)
            self.assertEqual(p.input_value('#slideFrameStyle'),style)
            self.assertEqual(p.is_visible('#winterVillage'),style=='orb')
            self.assertEqual(p.eval_on_selector('#memories img.lit','e=>getComputedStyle(e).objectFit'),'contain')
        p.uncheck('#desk [data-display-orb]')
        self.assertEqual(p.locator('#crystal').bounding_box()['width'],1280)
        p.click('#desk [data-frame-choice=portrait]')
        self.assertTrue(p.is_checked('#slideOrb'))
        self.assertFalse(p.is_visible('#winterVillage'))

    def test_frame_scene_save_and_upgrade(self):
        p=self.p
        p.wait_for_function('async()=> (await Nights.list())[0]?.settings?.values')
        p.evaluate("""async()=>{
          const row=(await Nights.list())[0]
          delete row.settings.values.slideFrameStyle
          delete row.settings.values.hallFrameStyle
          row.settings.values.slideOrb=false
          await Nights.write(row)
        }""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        self.assertFalse(p.is_checked('#slideOrb'))
        self.assertEqual(p.input_value('#slideFrameStyle'),'orb')
        self.assertEqual(p.input_value('#hallFrameStyle'),'orb')
        p.keyboard.press('r')
        p.click('#desk [data-frame-choice=gala]')
        p.select_option('#desk [data-scene-target]','hall')
        p.click('#desk [data-frame-choice=neon]')
        self.wait_saved("""async()=>{const v=(await Nights.list())[0].settings.values
          return v.slideFrameStyle==='gala'&&v.hallFrameStyle==='neon'&&v.slideOrb}""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        self.assertEqual(p.input_value('#slideFrameStyle'),'gala')
        self.assertEqual(p.input_value('#hallFrameStyle'),'neon')
        p.keyboard.press('r')
        p.click('#desk [data-tab=scene]')
        p.select_option('#desk [data-cue-select]','hall')
        p.locator('#desk [data-cue-view][data-frame=neon]').wait_for()
        self.assertIn('Neon',p.inner_text('#desk [data-cue-info]'))

    def test_frame_detached_hall_and_movie(self):
        p=self.p
        p.click('#hallOpen')
        p.select_option('#hallFrameStyle','minimal')
        p.evaluate("document.getElementById('videoSec').value='1'")
        p.click('#startHall')
        p.keyboard.press('r')
        with p.expect_popup() as popup:
            p.click('#desk [data-act=pop]')
        r=popup.value
        r.set_default_timeout(10000)
        r.on('pageerror',lambda exc:self.errors.append(str(exc)))
        r.click('[data-frame-choice=neon]')
        p.wait_for_selector('#slidesView[data-frame=neon]')
        r.uncheck('[data-display-orb]')
        self.assertTrue(p.is_hidden('#movieOrb'))
        r.click('[data-frame-choice=portrait]')
        p.wait_for_selector('#movieOrb:visible')
        p.keyboard.press('d')
        p.wait_for_selector('#movieOrb.onAir #orbPane video',timeout=15000)
        box=p.locator('#orbPane').bounding_box()
        self.assertAlmostEqual(box['width']/box['height'],9/16,delta=.02)
        r.wait_for_selector('[data-frame-choice=neon]:disabled')
        p.keyboard.press('Escape')
        p.wait_for_selector('#orbPane video',state='detached')
        r.wait_for_selector('[data-frame-choice=neon]:enabled')
        self.assertEqual(p.input_value('#hallFrameStyle'),'portrait')

    def test_frame_guest_and_small_screen(self):
        p=self.p
        p.click('#slidesOpen')
        p.select_option('#slideFrameStyle','cinema')
        p.click('#runSlides')
        r=self.guest_desk(None)
        self.guest_pick(r)
        self.guest_air(r)
        box=p.locator('[data-guest-output]').bounding_box()
        self.assertAlmostEqual(box['width']/box['height'],1,delta=.02)
        r.keyboard.press('Alt+x')
        p.wait_for_selector('[data-guest-output]',state='detached')
        p.set_viewport_size(dict(width=375,height=800))
        box=p.locator('#crystal').bounding_box()
        self.assertAlmostEqual(box['width']/box['height'],16/9,delta=.02)
        self.assertGreaterEqual(box['x'],0)
        self.assertLessEqual(box['x']+box['width'],375)

    def test_stage_flat_slides_and_title(self):
        p=self.p
        p.click('#slidesOpen')
        p.uncheck('#slideOrb')
        p.click('#runSlides')
        p.wait_for_selector('#slidesView.flatSlides')
        self.assertTrue(p.is_visible('#projectionLogo'))
        self.assertTrue(p.is_hidden('#plinth'))
        self.assertEqual(p.eval_on_selector('#crystal','e=>e.clientWidth'),1280)
        p.keyboard.press('r')
        p.uncheck('#desk [data-display-name]')
        self.assertTrue(p.is_hidden('#projectionLogo'))
        p.check('#desk [data-display-orb]')
        self.assertTrue(p.is_hidden('#plinth span'))
        p.wait_for_function("async()=>!(await Nights.list())[0].settings.titleStyle.visible.slides")
        p.reload()
        p.click('#hallOpen')
        self.assertTrue(p.is_checked('#orbEnabled'))
        p.click('#startHall')
        p.keyboard.press('r')
        p.click('#desk [data-act=showOrb]')
        p.wait_for_selector('#projectionLogo:visible')
        p.select_option('#desk [data-position]','top')
        p.eval_on_selector('#desk [data-shift=x]',"e=>{e.value=13;e.dispatchEvent(new Event('input'))}")
        p.wait_for_function("async()=> (await Nights.list())[0].settings.titleStyle.layout?.hall?.x===13")
        p.uncheck('#desk [data-display-name]')
        self.assertTrue(p.is_hidden('#projectionLogo'))

    def test_stage_themes_and_upgrade(self):
        p=self.p
        p.wait_for_function('async()=> (await Nights.list())[0]?.settings?.titleStyle')
        p.evaluate("""async()=>{
         const row=(await Nights.list())[0]
         delete row.settings.values.slideOrb
         await Nights.write(row)
        }""")
        p.reload()
        self.open_logo()
        self.assertTrue(p.is_checked('#slideOrb'))
        for theme in ['gold','ice','laser','sun','cookie']:
            p.select_option('#themeChoice',theme)
            if theme=='cookie':
                self.assertTrue(p.is_visible('#titleSample canvas.biscotto'))
            else:
                self.assertIn('gradient',p.eval_on_selector('#titleSample span','e=>e.style.backgroundImage'))
        p.click('#logoApply')
        p.wait_for_function("async()=> (await Nights.list())[0].settings.titleStyle.theme==='cookie'")
        p.reload()
        p.wait_for_selector('#head h1 canvas.biscotto')
        self.assertEqual(p.get_attribute('#head h1 canvas.biscotto','aria-label'),'Natale Terrone')

    def test_stage_director_photo_source_and_pointer(self):
        p=self.p
        r=self.guest_desk()
        r.click('[data-lg=close]')
        self.assertEqual(r.get_attribute('[data-act=slides]','aria-pressed'),'true')
        colors=[r.eval_on_selector('[data-act=cam-'+key+']','e=>getComputedStyle(e).backgroundColor') for key in ('video','kiss','dance')]
        self.assertEqual(len(set(colors)),1)
        r.fill('[data-find] input','sorgente foto')
        r.press('[data-find] input','Enter')
        r.wait_for_selector('[data-pick=folder]:focus')
        with r.expect_file_chooser() as picker:
            r.click('[data-pick=files]')
        picker.value.set_files(Path(__file__).resolve().parents[1]/'dist'/'assets'/'slitta.png')
        p.wait_for_selector('#memories img.lit')
        r.locator('[data-photos]').filter(has_text='1 foto').wait_for()
        r.select_option('[data-theme]','gold')
        p.evaluate("document.getElementById('slidesView').classList.add('quiet')")
        self.assertNotEqual(p.eval_on_selector('#slidesView','e=>getComputedStyle(e).cursor'),'none')
        self.assertTrue(p.evaluate("document.documentElement.classList.contains('clean')"))
        r.close()

    def test_stage_permission_check_and_release(self):
        p=self.p
        p.evaluate("""()=>{
          const md=navigator.mediaDevices, real=md.getUserMedia.bind(md)
          window.startupRequests=[]
          md.getUserMedia=async constraints=>{
           startupRequests.push(constraints)
           window.checkStream=await real(constraints)
           return checkStream
          }
        }""")
        for w,h in [(390,820),(580,720),(800,600),(1366,768)]:
            p.set_viewport_size(dict(width=w,height=h))
            p.wait_for_function("""()=>{
              const r=document.getElementById('prepareHome').getBoundingClientRect()
              return r.width>0 && [...document.querySelectorAll('#deskHome,#join,#tryIt')].every(x=>{
                const b=x.getBoundingClientRect()
                return b.right<=r.left||b.left>=r.right||b.bottom<=r.top||b.top>=r.bottom
              })
            }""")
        p.click('#prepareHome')
        self.assertEqual(p.evaluate('startupRequests.length'),0)
        p.click('#allowAV')
        p.locator('#avStatus').filter(has_text='Tracce chiuse').wait_for()
        self.assertEqual(p.evaluate('startupRequests'),[{'video':True,'audio':True}])
        self.assertTrue(p.evaluate("checkStream.getTracks().every(t=>t.readyState==='ended')"))
        p.evaluate("()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('No','NotAllowedError'))}")
        p.click('#allowAV')
        p.locator('#avStatus').filter(has_text='Verifica i permessi').wait_for()
        p.keyboard.press('Escape')
        p.evaluate("()=>{window.retries=0;navigator.mediaDevices.getUserMedia=async()=>{retries++;throw new DOMException('No','NotAllowedError')}}")
        p.click('#hallOpen')
        p.click('#startHall')
        p.locator('#micNote').filter(has_text='Microfono in pausa').wait_for()
        self.assertEqual(p.evaluate('retries'),0)

    def wait_saved(self,predicate):
        # Wait for the actual IndexedDB commit, including the debounce interval.
        import time
        end=time.monotonic()+8
        while not self.p.evaluate(predicate):
            if time.monotonic()>end:
                self.fail('Salvataggio non confermato in IndexedDB')
            self.p.wait_for_timeout(80)

    def test_sala_device_cycle(self):
        p=self.p
        for turn in range(2):
            if turn:
                p.reload()
            p.wait_for_function("document.documentElement.dataset.stage==='ready'")
            self.assertTrue(p.evaluate("Array.from(document.scripts).some(s=>s.src.endsWith('/app.js?v=11.8-beta.1'))"))
            p.evaluate("""()=>{
              const md=navigator.mediaDevices, get=md.getUserMedia.bind(md)
              window.captured=[]
              md.getUserMedia=async o=>{const s=await get(o);captured.push(s);return s}
            }""")
            p.click('#prepareHome')
            self.assertEqual(p.evaluate('captured.length'),0)
            for cycle in range(2):
                p.click('#tryCam')
                p.wait_for_function("document.getElementById('monitor').videoWidth>0")
                p.click('#haltTest')
                self.assertTrue(p.is_hidden('#monitor'))
                p.click('#tryMic')
                p.wait_for_function("document.getElementById('meterTest').value>0")
                p.click('#haltTest')
                self.assertTrue(p.evaluate("captured.every(s=>s.getTracks().every(t=>t.readyState==='ended'))"))
            self.assertEqual(p.evaluate('captured.length'),4)
            p.keyboard.press('Escape')

    def test_sala_denied_restore(self):
        p=self.p
        p.click('#prepareHome')
        p.evaluate("""()=>{
          const md=navigator.mediaDevices, get=md.getUserMedia.bind(md)
          let denied=true
          md.getUserMedia=o=>{if(denied){denied=false;return Promise.reject(new DOMException('Denied','NotAllowedError'))}return get(o)}
        }""")
        p.click('#tryMic')
        p.locator('#peripheralState').filter(has_text='Segnale assente').wait_for()
        p.click('#tryMic')
        p.wait_for_function("document.getElementById('meterTest').value>0")
        p.keyboard.press('Escape')
        p.wait_for_function("document.getElementById('meterTest').value===0")

    def test_sala_source_swap(self):
        import tempfile,shutil
        p=self.p
        p.click('#slidesOpen')
        p.click('#runSlides')
        p.keyboard.press('r')
        base=Path(__file__).resolve().parents[1]/'dist'/'assets'
        with tempfile.TemporaryDirectory() as d:
            for file in ('albero.png','slitta.png'):
                shutil.copyfile(base/file,Path(d)/file)
            with p.expect_file_chooser() as picker:
                p.click('#desk [data-pick=folder]')
            picker.value.set_files(d)
            status=p.locator('#desk [data-photos]')
            status.filter(has_text='2 foto').wait_for()
            p.wait_for_selector('#memories img.lit')
            old=p.locator('#memories img.lit').first.get_attribute('src')
            with p.expect_file_chooser() as picker:
                p.click('#desk [data-pick=files]')
            picker.value.set_files([base/f for f in ('personaggi.png','titolo.png','villaggio.png')])
            status.filter(has_text='3 foto').wait_for()
            p.wait_for_function("url=>Array.from(document.querySelectorAll('#memories img.lit')).some(e=>e.naturalWidth&&e.src!==url)",arg=old)
            self.assertTrue(p.is_visible('#desk'))

    def test_sala_scene_persistence(self):
        p=self.p
        p.keyboard.press('r')
        mode='#desk [data-scene-target]'
        orb='#desk [data-display-orb]'
        position='#desk [data-position]'
        p.select_option(mode,'slides')
        p.uncheck(orb)
        for pos,y in [('top',3),('center',50),('bottom',97)]:
            p.select_option(position,pos)
            self.assertEqual(p.input_value('#desk [data-shift=y]'),str(y))
        for key,val in [('x',21),('y',31),('size',36)]:
            p.eval_on_selector('#desk [data-shift='+key+']',"(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}",val)
        p.select_option(mode,'hall')
        p.check(orb)
        p.select_option(position,'top')
        self.wait_saved("""async()=>{const s=(await Nights.list())[0]?.settings
          return s?.titleStyle?.layout?.hall?.mode==='top' && !s.values.slideOrb}""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        p.keyboard.press('r')
        p.wait_for_selector(mode)
        p.select_option(mode,'slides')
        self.assertFalse(p.is_checked(orb))
        self.assertEqual(p.input_value(position),'free')
        self.assertEqual([p.input_value('#desk [data-shift='+k+']') for k in ('x','y','size')],['21','31','36'])
        p.select_option(mode,'hall')
        self.assertTrue(p.is_checked(orb))
        self.assertEqual(p.input_value(position),'top')

    def test_sala_custom_roundtrip(self):
        p=self.p
        self.open_logo()
        for a,b,font in [(0,6,'bold'),(7,14,'mono')]:
            p.eval_on_selector('#titleSelection','(el,r)=>{el.focus();el.setSelectionRange(...r)}',[a,b])
            p.select_option('#titleFont',font)
        p.click('#logoApply')
        self.wait_saved("async()=> (await Nights.list())[0]?.settings?.titleStyle?.styles?.[7]?.font==='mono'")
        before=p.inner_html('#head h1')
        p.click('#runSlides')
        p.keyboard.press('r')
        for theme in ['cookie','gold','ice','laser','sun','custom']:
            p.select_option('#desk [data-theme]',theme)
            self.assertEqual(p.inner_html('#head h1')==before,theme=='custom')
        self.wait_saved("async()=> (await Nights.list())[0].settings.titleStyle.theme==='custom'")
        p.reload()
        p.wait_for_selector('#head h1 span')
        self.assertEqual(p.inner_html('#head h1'),before)

    def test_sala_fullscreen_idle(self):
        p=self.p
        p.click('#slidesOpen')
        p.click('#runSlides')
        p.keyboard.press('f')
        p.wait_for_function('!!document.fullscreenElement')
        p.mouse.move(640,350)
        p.wait_for_selector('#slidesView.quiet',timeout=15000)
        self.assertTrue(p.evaluate("""()=>[[80,120],[640,350],[1130,600]].every(([x,y])=>
          getComputedStyle(document.elementFromPoint(x,y)).cursor!=='none')"""))
        p.evaluate('document.exitFullscreen()')
        p.keyboard.press('r')
        self.assertTrue(p.is_visible('#desk .deskLegend'))
        self.assertEqual(p.get_attribute('#desk [data-act=slides]','aria-pressed'),'true')
        self.assertTrue(p.is_disabled('#desk [data-act=stop]'))

    def test_guest_window_retry_hall(self):
        p=self.p
        r=self.guest_desk('hall')
        r.select_option('[data-lg=source]','window')
        r.evaluate("window.surface='window'")
        for attempt in range(2):
            self.guest_pick(r)
            self.assertEqual(r.evaluate('requested.video.displaySurface'),'window')
            self.assertFalse(r.is_checked('[data-lg=checked]'))
            self.guest_air(r)
            p.wait_for_selector('#orbPane [data-guest-output]')
            p.wait_for_function("document.querySelector('[data-guest-output] video').currentTime>0.3")
            if attempt:
                r.click('[data-guest-kill]')
            else:
                r.keyboard.press('Alt+x')
            p.wait_for_selector('[data-guest-output]',state='detached')
            self.assertEqual(r.evaluate('source.readyState'),'ended')
            self.assertTrue(r.is_enabled('[data-act=cam-kiss]'))

    def open_sala(self):
        p=self.p
        root=Path(__file__).resolve().parents[1]
        for name,mime in [('sala.html','text/html'),('sala-media.js','text/javascript')]:
            path=root/'collaudo'/name
            if path.is_file():
                p.route('**/'+name,lambda route,request=None,path=path,mime=mime:route.fulfill(path=path,content_type=mime+'; charset=utf-8'))
        p.goto(self.base+'sala.html')
        p.wait_for_selector('#files')

    def test_sala_assistant_capture(self):
        p=self.p
        self.open_sala()
        p.evaluate("""()=>{
          window.showDirectoryPicker=()=>navigator.storage.getDirectory()
          const md=navigator.mediaDevices,get=md.getUserMedia.bind(md)
          md.getUserMedia=async o=>{
            sessionStorage.calls=String(1+Number(sessionStorage.calls||0))
            const s=await get(o)
            for(const t of s.getTracks()){
              const stop=t.stop.bind(t)
              t.stop=()=>{stop();sessionStorage[t.kind]=t.readyState}
            }
            return s
          }
        }""")
        p.click('#files')
        p.locator('#crowdScreen[data-cam=background] #crowdRec').filter(has_text='REC').wait_for()
        self.assertEqual(p.eval_on_selector('#crowdVideo','v=>v.srcObject.getAudioTracks().length'),0)
        p.wait_for_selector('#crowdScreen[data-cam=center] #crowdVideo')
        p.locator('#status').filter(has_text='Dopo ricarica').wait_for(timeout=30000)
        self.assertEqual(p.evaluate('[sessionStorage.calls,sessionStorage.audio,sessionStorage.video]'),['1','ended','ended'])
        for result in ('JPEG verificato','Video verificato','tracce chiuse','segnale audio rilevato'):
            self.assertIn(result,p.inner_text('#status'))
        files=p.evaluate("""async()=>{
          const d=await navigator.storage.getDirectory(),names=[]
          for await(const name of d.keys())names.push(name)
          return names
        }""")
        self.assertEqual(len(files),2)
        self.assertTrue(any(x.endswith('.jpg') for x in files))
        self.assertTrue(any(x.endswith(('.webm','.mp4')) for x in files))
        with p.expect_download() as save:
            p.click('#save')
        report=save.value.path().read_text(encoding='utf-8')
        self.assertIn('Video verificato',report)
        self.assertNotIn('StageBrio-Prova-',report)

    def test_sala_assistant_cancel(self):
        p=self.p
        self.open_sala()
        p.evaluate("()=>{window.showDirectoryPicker=async()=>{throw new DOMException('Cancel','AbortError')}}")
        p.click('#files')
        p.locator('#status').filter(has_text='Scelta annullata').wait_for()
        self.assertEqual(p.evaluate('window.testInputs.length'),0)
        p.evaluate("()=>{window.showDirectoryPicker=()=>navigator.storage.getDirectory()}")
        p.click('#files')
        p.locator('#crowdRec').filter(has_text='REC').wait_for()
        p.evaluate("window.tracks=document.getElementById('crowdVideo').srcObject.getTracks()")
        p.click('#stop')
        self.assertTrue(p.evaluate("tracks.every(t=>t.readyState==='ended')"))
        self.assertTrue(p.is_hidden('#crowdRec'))
        self.assertEqual(p.locator('#crowdVideo').count(),0)
        self.assertIn('Interrotta',p.inner_text('#status'))
        self.assertTrue(p.evaluate("async()=> (await (await navigator.storage.getDirectory()).keys().next()).done"))

    def test_sala_assistant_disk_failure(self):
        p=self.p
        self.open_sala()
        p.evaluate("""()=>{
          window.showDirectoryPicker=async()=>({
            getFileHandle:async()=>{throw new DOMException('No access','NotAllowedError')}
          })
        }""")
        p.click('#files')
        p.locator('#status').filter(has_text='Dopo ricarica').wait_for(timeout=25000)
        for msg in ('JPEG da verificare','Video da verificare','Permesso negato','tracce chiuse'):
            self.assertIn(msg,p.inner_text('#status'))
        self.assertNotIn('verificato ·',p.inner_text('#status'))

    def test_sala_assistant(self):
        p=self.p
        p.add_init_script("""(()=>{
          const md=navigator.mediaDevices,get=md.getUserMedia.bind(md)
          md.getUserMedia=async o=>{
            sessionStorage.calls=String(1+Number(sessionStorage.calls||0))
            const s=await get(o)
            for(const t of s.getTracks()){
              const stop=t.stop.bind(t)
              t.stop=()=>{stop();sessionStorage[t.kind]=t.readyState}
            }
            return s
          }
        })()""")
        self.open_sala()
        p.wait_for_selector('#go')
        self.assertIsNone(p.evaluate('sessionStorage.calls'))
        self.assertEqual(p.locator('select').count(),7)
        p.click('#go')
        p.wait_for_selector('video:visible')
        p.locator('#status').filter(has_text='Dopo ricarica').wait_for(timeout=20000)
        self.assertIn('fotogrammi',p.inner_text('#status'))
        self.assertIn('segnale audio rilevato',p.inner_text('#status'))
        p.click('#restart')
        p.locator('#status').filter(has_text='Riavvio dichiarato').wait_for()
        self.assertEqual(p.evaluate('[sessionStorage.calls,sessionStorage.audio,sessionStorage.video]'),['1','ended','ended'])
        p.locator('select').nth(1).select_option('Nera')
        p.reload()
        self.assertEqual(p.locator('select').nth(1).input_value(),'Nera')
        with p.expect_download() as save:
            p.click('#save')
        self.assertIn('Nera',save.value.path().read_text(encoding='utf-8'))
        p.click('#go')
        p.wait_for_selector('video:visible')
        p.click('#stop')
        self.assertTrue(p.is_hidden('video'))
        self.assertIn('Interrotta',p.inner_text('#status'))

    def open_mix(self):
        p=self.p
        p.add_init_script("""window.Audio=class extends window.Audio {
           constructor(...a){super(...a);(window.sounds??=[]).push(this)}
        }""")
        p.reload()
        p.wait_for_selector('html[data-stage=ready]')
        p.keyboard.press('r')
        p.click('[data-tab=mixer]')
        return p

    def fader(self,window,key,value):
        window.eval_on_selector('[data-mix="'+key+'"]',"""(el,v)=>{
          el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))
        }""",value)

    def test_mix_levels_restore(self):
        p=self.open_mix()
        self.assertEqual(p.locator('[data-mix]').count(),5)
        for key,value in [('music',47),('fx',40),('video',81),('guest',62),('mic',55)]:
            self.fader(p,key,value)
        self.assertAlmostEqual(p.evaluate("sounds.find(x=>x.loop).volume"),.47)
        self.assertAlmostEqual(p.evaluate("sounds.find(x=>x.src.endsWith('doppietta.mp3')).volume"),.77*.4)
        p.click('[data-mute=fx]')
        self.assertEqual(p.evaluate("sounds.find(x=>x.src.endsWith('doppietta.mp3')).volume"),0)
        self.wait_saved("async()=> (await Nights.list())[0].settings?.mixer?.mic===55")
        p.reload()
        p.wait_for_selector('html[data-stage=ready]')
        p.keyboard.press('r')
        p.click('[data-tab=mixer]')
        self.assertEqual(p.eval_on_selector_all('[data-mix]','els=>els.map(e=>+e.value)'),[47,40,81,62,55])
        self.assertEqual(p.get_attribute('[data-mute=fx]','aria-pressed'),'false')

    def test_mix_track_change(self):
        p=self.open_mix()
        p.wait_for_function('!sounds.find(a=>a.loop).paused')
        p.select_option('[data-mix-option=fade]','1200')
        folder=Path(__file__).resolve().parents[1]/'dist'/'assets'
        p.set_input_files('[data-song-file]',folder/'festa.mp3')
        p.wait_for_function("""()=>{
            const a=sounds.filter(x=>x.loop&&!x.paused)
            return a.length===2&&a.every(x=>x.volume>0&&x.volume<.35)
        }""")
        p.wait_for_function("sounds.find(x=>x.loop).paused && sounds.at(-1).volume===.35")
        p.set_input_files('[data-song-file]',dict(name='errore.mp3',mimeType='audio/mpeg',buffer=b'bad'))
        p.locator('[data-song-name]').filter(has_text='non riproducibile').wait_for()
        self.assertEqual(p.evaluate("sounds.filter(x=>x.loop&&!x.paused).length"),1)
        p.click('[data-mix-play]')
        p.wait_for_function('sounds.filter(x=>x.loop).every(x=>x.paused)')
        p.click('[data-mix-play]')
        p.wait_for_function('sounds.some(x=>x.loop&&!x.paused&&x.volume===.35)')

    def test_mix_guest_levels(self):
        p=self.open_mix()
        p.select_option('[data-mix-option=duck]','35')
        self.fader(p,'guest',42)
        p.keyboard.press('Escape')
        r=self.guest_desk()
        r.check('[data-lg=audio]')
        self.guest_pick(r)
        r.check('[data-lg=listen]')
        self.guest_air(r)
        self.assertEqual(r.input_value('[data-lg=volume]'),'42')
        p.wait_for_function('Math.abs(sounds.find(x=>x.loop).volume-.35*.35)<.00001')
        r.click('[data-mute=guest]')
        self.assertEqual(r.eval_on_selector('[data-lg=preview] video','el=>el.volume'),0)
        r.click('[data-mute=guest]')
        self.fader(r,'guest',24)
        self.assertEqual(r.eval_on_selector('[data-lg=preview] video','el=>el.volume'),.24)
        r.keyboard.press('Escape')
        p.wait_for_function('sounds.find(x=>x.loop).volume===.35')
        self.assertTrue(r.eval_on_selector('[data-lg=preview] video','el=>el.muted'))

    def test_mix_blackout_release(self):
        p=self.p
        r=self.guest_desk()
        self.guest_pick(r)
        self.guest_air(r)
        r.keyboard.press('Alt+u')
        r.keyboard.press('Alt+b')
        p.wait_for_selector('[data-blackout]:visible')
        self.assertEqual(p.locator('[data-guest-output]').count(),0)
        self.assertTrue(r.evaluate("stream.getTracks().every(t=>t.readyState==='ended')"))
        self.assertTrue(p.evaluate("document.elementFromPoint(10,10).matches('[data-blackout]')"))
        r.click('[data-black]')
        self.assertTrue(p.is_hidden('[data-blackout]'))
        self.assertEqual(r.get_attribute('[data-quiet]','aria-pressed'),'true')
        r.click('[data-quiet]')
        self.assertTrue(p.is_visible('#slidesView'))
        self.assertEqual(p.locator('[data-guest-output]').count(),0)

    def test_mix_microphone_bus(self):
        p=self.p
        p.click('#slidesOpen')
        p.evaluate("""()=>{
          videoSec.value='1'
          const orig=AudioContext.prototype.createMediaStreamDestination
          AudioContext.prototype.createMediaStreamDestination=function(){
            const dest=orig.call(this);window.mixDestination=dest;return dest
          }
          const connect=AudioNode.prototype.connect
          AudioNode.prototype.connect=function(node,...args){
            if(node===window.mixDestination)window.mixGain=this
            return connect.call(this,node,...args)
          }
        }""")
        p.click('#runSlides')
        p.keyboard.press('r')
        with p.expect_popup() as popup:
            p.click('[data-act=pop]')
        r=popup.value
        r.click('[data-tab=mixer]')
        self.fader(r,'mic',40)
        r.click('[data-act=cam-video]')
        p.wait_for_function('!!window.mixGain')
        self.assertAlmostEqual(p.evaluate('mixGain.gain.value'),.4,places=5)
        r.click('[data-mute=mic]')
        self.assertEqual(p.evaluate('mixGain.gain.value'),0)
        r.click('[data-act=stop]')
        p.wait_for_function("mixDestination.stream.getTracks().every(t=>t.readyState==='ended')")

    def test_mix_preview_and_transitions(self):
        p=self.p
        p.emulate_media(reduced_motion='no-preference')
        p.keyboard.press('r')
        p.click('[data-tab=scene]')
        self.assertGreater(p.locator('[data-cue-view]').bounding_box()['width'],140)
        p.select_option('[data-cue-select]','hall')
        self.assertTrue(p.is_hidden('#hall'))
        p.select_option('[data-mix-option=effect]','wipe')
        p.select_option('[data-mix-option=speed]','1000')
        p.click('[data-cue-go]')
        p.click('#startHall')
        p.wait_for_selector('[data-curtain]',state='visible')
        self.assertTrue(p.is_visible('#hall'))
        p.wait_for_selector('[data-curtain]',state='detached')
        p.keyboard.press('r')
        p.select_option('[data-mix-option=effect]','cut')
        p.select_option('[data-cue-select]','backTree')
        p.click('[data-cue-go]')
        self.assertTrue(p.is_hidden('#slidesView'))
        self.assertEqual(p.locator('[data-curtain]').count(),0)

    def test_mix_mobile_search(self):
        p=self.p
        p.set_viewport_size(dict(width=375,height=800))
        p.keyboard.press('/')
        p.fill('#desk [data-find] input','mixer')
        p.keyboard.press('Enter')
        p.wait_for_selector('[data-pane=mixer]:visible')
        self.assertTrue(p.eval_on_selector('#desk','e=>e.scrollWidth<=e.clientWidth+1'))
        p.click('[data-tab=scene]')
        p.select_option('[data-cue-select]','guest')
        self.assertTrue(p.eval_on_selector('#desk','e=>e.scrollWidth<=e.clientWidth+1'))
        p.click('[data-cue-go]')
        self.assertTrue(p.is_visible('[data-guest-pop]'))
        self.assertEqual(p.locator('[data-guest-output]').count(),0)

    def test_mix_silence_and_resume(self):
        p=self.open_mix()
        p.keyboard.press('Alt+u')
        self.assertTrue(p.evaluate('sounds.filter(x=>x.loop).every(x=>x.volume===0)'))
        p.evaluate("document.getElementById('singAudio').volume=.8")
        p.wait_for_function("document.getElementById('singAudio').volume===0")
        self.fader(p,'music',72)
        self.assertEqual(p.evaluate('sounds.find(x=>x.loop).volume'),0)
        p.keyboard.press('Alt+u')
        self.assertEqual(p.evaluate('sounds.find(x=>x.loop).volume'),.72)
        p.click('[data-mute=music]')
        self.assertEqual(p.evaluate('sounds.find(x=>x.loop).volume'),0)
        self.assertEqual(p.input_value('#level'),'72')
        p.click('[data-black]')
        p.dblclick('[data-blackout]')
        self.assertTrue(p.is_hidden('[data-blackout]'))
        p.keyboard.press('Alt+b')
        p.evaluate("document.getElementById('desk').close()")
        p.wait_for_selector('body > [data-blackout]:visible')
        self.assertTrue(p.is_visible('[data-blackout]'))
        p.keyboard.press('Alt+b')
        self.assertTrue(p.is_hidden('[data-blackout]'))
