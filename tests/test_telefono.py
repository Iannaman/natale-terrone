"""Private operator transport. No need for a live LAN or a real camera."""
import json
import os
from pathlib import Path
import re
import sys
import threading
import unittest
from functools import partial
from urllib.request import urlopen, Request
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'collaudo'))
import stagebrio as sb
import telecomando as tel
sys.path.pop(0)


class ControlTests(unittest.TestCase):
    def setUp(self):
        self.now=100
        relay=tel.Relay(lambda:self.now)
        self.call=relay.request
        host=self.call(True,dict(op='open'))
        self.pin=host['code']
        self.host=host['token']
        self.state=dict(air='Inizio',next='Quiz',phase='',allowed=['quiz'],muted=False,volume=55,hint='',epoch=0,seconds=0)

    def sync(self):
        return self.call(True,dict(op='sync',state=self.state,token=self.host))

    def pair(self):
        data=self.call(False,dict(op='pair',code=self.pin))
        self.phone=data['token']
        self.assertEqual(self.call(False,dict(op='poll',token=self.phone)),{'wait':True})
        self.assertEqual(self.sync()['proof'],data['proof'])
        self.call(True,dict(op='approve',token=self.host,proof=data['proof']))
        self.revision=self.call(False,dict(op='poll',token=self.phone))['revision']

    def send(self,key='quiz'):
        self.call(False,dict(op='send',key=key,token=self.phone,revision=self.revision))

    def test_scene_key_matches_allowed_game(self):
        self.state.update(scene="quiz")
        self.pair()
        for scene in ("lupi","poll","slides","assente",None):
            self.state.update(scene=scene)
            self.assertRaises(tel.Denied,self.sync)
        self.state.update(scene="lupi",allowed=[],hidden=["lupi"])
        self.assertRaises(tel.Denied,self.sync)

    def test_pairing_consent_isolation_and_revoke(self):
        self.pair()
        for role,args in [(False,dict(op='pair',code=self.pin)),(True,dict(op='stop',token=self.phone)),
                          (False,dict(op='open')),(False,dict(op='poll',token=self.host))]:
            self.assertRaises(tel.Denied,self.call,role,args)
        for key in ('cancel','photo','video','black','reset','reveal'):
            self.assertRaises(tel.Denied,self.send,key)
        self.call(True,dict(op='stop',token=self.host))
        self.assertRaises(tel.Denied,self.send)

    def test_preview_requires_both_roles_and_consent(self):
        image=b'\xff\xd8\xffframe\xff\xd9'
        preview=self.call.__self__.preview
        self.assertRaises(tel.Denied,preview,True,self.host,1,image)
        self.pair()
        self.assertFalse(self.call(True,dict(op='sync',state=self.state,token=self.host,stream=1))['watch'])
        self.assertRaises(tel.Denied,preview,True,self.host,1,image)
        def poll(watch=True):
            return self.call(False,dict(op='poll',token=self.phone,watch=watch))
        self.assertEqual(poll()['frame'],0)
        self.assertRaises(tel.Denied,preview,True,self.phone,1,image)
        self.assertRaises(tel.Denied,preview,True,self.host,1,b'corrupt')
        self.assertRaises(tel.Denied,preview,True,self.host,1,image[:3]+b'0'*65536+image[-2:])
        preview(True,self.host,1,image)
        n=poll()['frame']
        self.assertRaises(tel.Denied,preview,False,self.host,n)
        self.assertEqual(preview(False,self.phone,n),image)
        self.assertEqual(poll()['revision'],self.revision)
        self.send()
        preview(True,self.host,1,image)
        self.assertEqual(self.call(True,dict(op='sync',state=self.state,token=self.host,stream=1))['command'],'quiz')
        self.assertEqual(poll(False)['frame'],0)
        self.assertRaises(tel.Denied,preview,False,self.phone,n)
        poll()
        preview(True,self.host,1,image)
        self.now+=1.7
        self.assertEqual(poll()['frame'],0)
        self.assertRaises(tel.Denied,preview,False,self.phone,n)
        self.call(True,dict(op='cut',token=self.host,stream=1))
        self.assertFalse(self.call(True,dict(op='sync',state=self.state,token=self.host,stream=1))['watch'])
        self.assertRaises(tel.Denied,preview,True,self.host,1,image)
        self.assertTrue(self.call(True,dict(op='sync',state=self.state,token=self.host,stream=2))['watch'])
        preview(True,self.host,2,image)
        self.call(False,dict(op='leave',token=self.phone))
        self.assertIsNone(self.call.__self__.frame)
        self.assertRaises(tel.Denied,preview,False,self.phone,n)

    def test_private_plan_contract_and_stale_step(self):
        self.state.update(plan=[['quiz',0,True],['slides',15,False]],cursor=0,allowed=['step0','step1'])
        self.pair()
        self.send('step0')
        self.state={**self.state,'plan':list(reversed(self.state['plan']))}
        self.assertIsNone(self.sync()['command'])
        self.assertEqual(self.call(False,dict(op='poll',token=self.phone))['outcome'],'stale')
        for bad in [dict(cursor=3),dict(plan=[['quiz',0,True,'Privato']]),dict(plan=[['Privato',0,True]]),
                    dict(plan=[['quiz',0,1]]),dict(plan=[['quiz',3601,False]]),dict(allowed=['step20'])]:
            self.assertRaises(tel.Denied,self.call,True,dict(op='sync',state={**self.state,**bad},token=self.host))


    def test_single_delivery_and_expiry(self):
        self.pair()
        self.send()
        self.assertRaises(tel.Denied,self.send)
        self.state={**self.state,'seconds':19}
        self.assertEqual(self.sync()['command'],'quiz')
        in_flight=self.call(False,dict(op='poll',token=self.phone))
        self.assertTrue(in_flight['pending'])
        self.revision=in_flight['revision']
        self.assertRaises(tel.Denied,self.send)
        self.state={**self.state,'air':'Quiz','epoch':1}
        self.assertIsNone(self.call(True,dict(op='sync',state=self.state,token=self.host,accepted=True))['command'])
        result=self.call(False,dict(op='poll',token=self.phone))
        self.assertEqual(result['outcome'],'accepted')
        self.assertFalse(result['pending'])
        self.assertRaises(tel.Denied,self.send)
        self.now+=6
        self.assertRaises(tel.Denied,self.sync)

    def test_late_action_or_pc_change(self):
        self.pair()
        self.send()
        self.now+=3
        self.assertIsNone(self.sync()['command'])
        self.assertEqual(self.call(False,dict(op='poll',token=self.phone))['outcome'],'stale')
        self.revision=self.call(False,dict(op='poll',token=self.phone))['revision']
        self.send()
        self.state={**self.state,'epoch':1}
        self.assertIsNone(self.sync()['command'])
        self.assertRaises(tel.Denied,self.send)

    def test_address_matrix_reference_and_url_boundary(self):
        # Independent ReportLab QRCode(3, M), QR8bitByte, makeImpl(False, 0).
        import hashlib
        vectors={
            'https://10.0.0.1:8768/':'dd3783e744f28e5ccd3a31240349d212f11fd1ae5759900b2ffec9663f78e4c6',
            'https://172.31.5.91:8768/':'cc25e6bad838969d6e900cb3677f6e9af45ba938a88f3f19f1b8e20a3bf5fab4',
            'https://192.168.255.254:65535/':'1a23ea057bf8e79e1afe6e7b3afbb9be4c666dff3235c7beaa6b31196bfc2b29'}
        for url,digest in vectors.items():
            rows=tel.address_qr(url)
            self.assertEqual(len(rows),29)
            self.assertTrue(all(re.fullmatch('[01]{29}',row) for row in rows))
            self.assertEqual(hashlib.sha256(''.join(rows).encode()).hexdigest(),digest)
        for url in ('http://10.1.1.2:8768/', 'https://127.0.0.1:8768/', 'https://192.0.2.1:8768/',
                    'https://10.1.1.2:8768/?pin=12345678', 'https://10.1.1.2:8768/#cred', 'https://a@10.1.1.2:8768/'):
            self.assertRaises(ValueError,tel.address_qr,url)

    def test_choose_private_address_or_simulate(self):
        from unittest.mock import patch
        hosts=['127.0.0.1','10.0.0.4','192.0.2.5','10.0.0.4','192.168.1.2']
        with patch.object(sb.socket,'gethostbyname_ex',return_value=('dj',[],hosts)):
            self.assertEqual(sb.lan_choices(),['10.0.0.4','192.168.1.2'])
            with patch('builtins.input',side_effect=['0','3','2','','172.24.0.7']):
                self.assertEqual(sb.choose_address(),'192.168.1.2')
                self.assertIsNone(sb.choose_address())
                self.assertEqual(sb.choose_address(),'172.24.0.7')
        with patch.object(sb.socket,'gethostbyname_ex',side_effect=OSError):
            self.assertEqual(sb.lan_choices(),[])

    def test_limited_attempts_and_private_network(self):
        for _ in range(5):
            self.assertRaises(tel.Denied,self.call,False,dict(op='pair',code='bad'))
        self.assertRaises(tel.Denied,self.call,False,dict(op='pair',code=self.pin))
        for ip in ['0.0.0.0','192.0.2.1','192.168.10.2']:
            self.assertRaises(ValueError,tel.connect,None,ip)

    def test_expired_pairing_approval_and_idle_phone(self):
        self.now+=121
        self.assertRaises(tel.Denied,self.call,False,dict(op='pair',code=self.pin))
        self.setUp()
        self.pair()
        for _ in range(11):
            self.now+=4
            self.sync()
        self.now+=2
        self.assertRaises(tel.Denied,self.sync)


class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.local=sb.LocalServer(('127.0.0.1',0),partial(sb.PublicFiles,directory=ROOT/'dist'))
        self.manager=self.local.phone_service
        self.manager.port=0
        threading.Thread(target=self.local.serve_forever,args=(.05,),daemon=True).start()
        self.addCleanup(self.local.server_close)
        self.addCleanup(self.local.shutdown)

    def call(self,op,**kwargs):
        return self.request(self.local.origin,'/phone-service',dict(op=op,**kwargs))

    def request(self,origin,path,data,headers=None):
        h={'Origin':origin,'Content-Type':'application/json','X-StageBrio':'desk'}
        if headers is not None:
            h.update(headers)
        req=Request(origin+path,json.dumps(data).encode(),h)
        with urlopen(req,timeout=4) as response:
            return json.load(response)

    def test_desk_closes_before_stop_reply(self):
        from email.message import Message
        from io import BytesIO
        from unittest.mock import Mock
        # The browser can close immediately after delivering the last keepalive POST.
        for point, error in [('end_headers', ConnectionResetError), ('write', BrokenPipeError)]:
            session=self.call('start',mode='test')['session']
            old=self.manager.mobile
            raw=json.dumps(dict(op='stop',session=session)).encode()
            headers=Message()
            for k,v in {'Host':self.local.authority,'Origin':self.local.origin,
                        'Content-Type':'application/json','Content-Length':str(len(raw)),
                        'X-StageBrio':'desk'}.items():
                headers[k]=v
            handler=Mock(server=self.local,headers=headers,rfile=BytesIO(raw),
                         client_address=('127.0.0.1',12345))
            send=handler.end_headers if point=='end_headers' else handler.wfile.write
            send.side_effect=error()
            sb.phone_service_post(handler)
            send.assert_called_once()
            handler.send_response.assert_called_once_with(200)
            self.assertIsNone(self.manager.mobile)
            self.assertEqual(old.fileno(),-1)

    def test_only_local_operator_can_manage(self):
        origin=self.local.origin
        self.assertEqual(self.call('status')['mode'],'off')
        self.assertRaises(HTTPError,urlopen,origin+'/phone-service')
        for change in ({'Origin':'https://example.invalid'},{'Host':'example.invalid'},
                       {'X-StageBrio':'phone'},{'Content-Type':'text/plain'}):
            with self.assertRaises(HTTPError) as err:
                self.request(origin,'/phone-service',dict(op='start',mode='test'),change)
            self.assertEqual(err.exception.code,403)
        for data in ([],dict(op='start',mode='test',extra='x'*600)):
            self.assertRaises(HTTPError,self.request,origin,'/phone-service',data)
        self.assertIsNone(self.manager.mobile)
        self.call('start',mode='test')
        self.assertRaises(HTTPError,self.request,self.manager.mobile.origin,
                          '/phone-service',dict(op='stop',session=self.manager.session))
        self.assertIsNotNone(self.manager.mobile)

    def test_http_is_explicit_and_never_a_tls_fallback(self):
        import tempfile
        from unittest.mock import patch
        self.assertEqual(self.call('start',mode='unsupported')['error'],'mode')
        for trust in (None,False,1,'true'):
            self.assertEqual(self.call('start',mode='http',ip='10.1.1.2',trusted=trust)['error'],'trust')
        for ip in ('0.0.0.0','::','127.0.0.1','192.0.2.3','',[],123):
            self.assertEqual(self.call('start',mode='http',ip=ip,trusted=True)['error'],'address')
        with tempfile.TemporaryDirectory() as path,patch.object(sb,'CERTS',Path(path)):
            for bad in (False,True):
                if bad:
                    for part in ('cert.pem','key.pem'):
                        (Path(path)/part).write_text('invalid')
                self.assertEqual(self.call('start',mode='https',ip='10.1.1.2',trusted=True)['error'],'cert')
        self.assertIsNone(self.manager.mobile)
        self.assertRaises(ValueError,tel.connect,self.local,'10.1.1.2')
        self.assertRaises(ValueError,tel.connect,self.local,None,private_http=True)
        for url in ('http://127.0.0.1:8768/','http://192.0.2.3:8768/',
                    'http://10.1.1.2:8768/?pin=1','https://10.1.1.2:8768/'):
            self.assertRaises(ValueError,tel.address_qr,url,private_http=True)

    def fake_wifi(self):
        # Exercise the actual listener on loopback. Emulate only the adapter address.
        from unittest.mock import patch
        bind=tel.MobileServer.server_bind
        def private_bind(server):
            ip,port=server.server_address
            server.server_address=('127.0.0.1',port)
            bind(server)
            server.server_address=(ip,server.server_address[1])
        for obj,key,value in ((sb,'lan_choices',lambda:['192.168.10.24']),
                              (tel.MobileServer,'server_bind',private_bind)):
            handle=patch.object(obj,key,value)
            handle.start()
            self.addCleanup(handle.stop)

    def test_wifi_qr_and_distinct_public_channel(self):
        from unittest.mock import patch
        self.fake_wifi()
        self.assertEqual(self.call('status')['addresses'],['192.168.10.24'])
        self.assertEqual(self.call('start',mode='http',ip='192.168.10.24',trusted=True)['mode'],'http')
        listener=self.manager.mobile
        self.assertIsNone(listener.tls)
        self.assertTrue(listener.verify_request(None,('192.168.10.20',12345)))
        self.assertFalse(listener.verify_request(None,('192.0.2.1',12345)))
        self.assertRaises(ValueError,sb.pubblico.connect,self.local,listener,port=0)
        data=self.request(self.local.origin,'/control',dict(op='open'))
        self.assertEqual(data['url'],'http://192.168.10.24:%d/' % listener.server_address[1])
        self.assertEqual(data['qr'],tel.address_qr(data['url'],private_http=True))
        self.assertEqual(len(data['code']),8)
        # Send a real local request as the simulated handset, with its normal LAN origin.
        with patch.object(listener,'verify_request',return_value=True):
            phone='http://127.0.0.1:%d'%listener.server_address[1]
            headers={'Origin':listener.origin,'Host':listener.authority}
            paired=self.request(phone,'/control',dict(op='pair',code=data['code']),headers)
            self.assertEqual(len(paired['proof']),4)
            self.assertEqual(self.request(phone,'/control',dict(op='poll',token=paired['token']),headers),{'wait':True})
            self.assertRaises(HTTPError,self.request,phone,'/control',dict(op='open'),headers)

    def test_start_revoke_stop_and_restart(self):
        self.assertEqual(self.request_missing_control(),404)
        service=self.call('start',mode='test')
        old=self.manager.mobile
        self.assertEqual(self.call('start',mode='test')['error'],'busy')
        self.assertEqual(self.call('stop',session='wrong')['error'],'stale')
        self.assertTrue(self.call('keep',session=service['session'])['ok'])
        data=self.request(self.local.origin,'/control',dict(op='open'))
        self.assertNotIn('qr',data)
        phone=self.request(old.origin,'/control',dict(op='pair',code=data['code']))
        self.assertTrue(self.call('stop',session=service['session'])['ok'])
        self.assertEqual(old.fileno(),-1)
        self.assertFalse(old.relay.phone)
        self.assertEqual(self.request_missing_control(),404)
        new=self.call('start',mode='test')
        self.assertNotEqual(new['session'],service['session'])
        self.assertEqual(self.call('stop',session=service['session'])['error'],'stale')
        self.assertRaises(HTTPError,self.request,self.manager.mobile.origin,
                          '/control',dict(op='poll',token=phone['token']))
        self.manager.deadline=self.manager.clock()-1
        self.manager.expire()
        self.assertIsNone(self.manager.mobile)
        self.assertEqual(self.call('status')['mode'],'off')

    def request_missing_control(self):
        with self.assertRaises(HTTPError) as err:
            self.request(self.local.origin,'/control',dict(op='open'))
        return err.exception.code

    def test_launcher_stays_owner_of_prestarted_service(self):
        with tel.connect(self.local,port=0) as listener:
            self.assertEqual(self.call('status'),dict(mode='external'))
            self.assertEqual(self.call('start',mode='test')['error'],'busy')
            self.assertEqual(self.call('stop',session='')['error'],'stale')
            self.assertIs(listener.relay,self.local.relay)

    def test_open_from_main_desk_and_stop_without_reloading(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                ctx=browser.new_context(reduced_motion='reduce')
                ctx.set_default_timeout(10000)
                p=ctx.new_page()
                p.goto(self.local.origin+'/')
                p.click('#deskHome')
                p.click('[data-layout=simple]')
                with p.expect_popup() as popup:
                    p.click('[data-phone-open]')
                desk=popup.value
                desk.wait_for_selector('[data-phone-setup]')
                self.assertEqual(desk.input_value('[data-phone-mode]'),'https')
                self.assertIsNone(self.manager.mobile)
                desk.select_option('[data-phone-mode]','test')
                self.assertTrue(desk.is_hidden('[data-phone-network]'))
                desk.click('[data-phone-start]')
                desk.wait_for_selector('[data-invite]')
                code=re.search(r'\b[0-9]{8}\b',desk.inner_text('[data-pair-status]'))[0]
                self.assertNotIn(code,p.inner_text('body'))
                self.assertTrue(desk.is_hidden('[data-qr]'))
                phone=browser.new_page(viewport=dict(width=360,height=740))
                phone.set_default_timeout(10000)
                phone.goto(desk.inner_text('[data-address]'))
                phone.fill('#pin',code)
                phone.click('#join button')
                desk.wait_for_selector('[data-allow]')
                self.assertTrue(phone.is_hidden('main'))
                desk.click('[data-allow]')
                phone.wait_for_selector('main')
                phone.click('[data-key=mute]:enabled')
                phone.locator('#volume').filter(has_text='Silenzio').wait_for(state='attached')
                desk.click('[data-phone-stop]')
                desk.wait_for_selector('[data-phone-setup]')
                self.assertIsNone(self.manager.mobile)
                self.assertTrue(desk.is_hidden('[data-invite]'))
                self.assertTrue(desk.is_hidden('[data-consent]'))
                desk.click('[data-phone-start]')
                desk.wait_for_selector('[data-invite]')
                desk.close()
                import time
                for _ in range(50):
                    if not self.manager.mobile: break
                    time.sleep(.1)
                self.assertIsNone(self.manager.mobile)
            finally:
                browser.close()

    def test_http_choice_from_settings_and_private_invite(self):
        from playwright.sync_api import sync_playwright
        self.fake_wifi()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                p=browser.new_page()
                p.set_default_timeout(10000)
                p.goto(self.local.origin+'/')
                p.click('#deskHome')
                p.click('[data-config]')
                p.click('[data-category=program]')
                with p.expect_popup() as popup:
                    p.click('[data-option=phone]')
                desk=popup.value
                desk.set_default_timeout(10000)
                desk.set_viewport_size(dict(width=375,height=800))
                desk.wait_for_selector('[data-phone-setup]')
                desk.select_option('[data-phone-mode]','http')
                self.assertEqual(desk.input_value('[data-phone-ip]'),'192.168.10.24')
                self.assertTrue(desk.is_disabled('[data-phone-start]'))
                self.assertTrue(desk.eval_on_selector('[data-pair]',
                    'el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth+1'))
                desk.check('[data-phone-trust]')
                desk.click('[data-phone-start]')
                desk.wait_for_selector('[data-qr] svg')
                self.assertIn('in chiaro',desk.inner_text('[data-phone-state]').casefold())
                self.assertTrue(desk.inner_text('[data-address]').startswith('http://192.168.10.24:'))
                self.assertNotIn('192.168.10.24',p.content())
                self.assertEqual(p.locator('[data-qr] svg').count(),0)
                desk.click('[data-phone-stop]')
                desk.wait_for_selector('[data-phone-setup]')
                self.assertFalse(desk.is_checked('[data-phone-trust]'))
                self.assertTrue(desk.is_disabled('[data-phone-start]'))
            finally:
                browser.close()


class PhoneTests(unittest.TestCase):
    def setUp(self):
        root=ROOT/'dist'
        self.local=sb.LocalServer(('127.0.0.1',0),partial(sb.PublicFiles,directory=root))
        self.mobile=tel.connect(self.local,port=0)
        for server in (self.local,self.mobile):
            threading.Thread(target=server.serve_forever,daemon=True).start()
            self.addCleanup(server.server_close)
            self.addCleanup(server.shutdown)

    def test_http_preview_is_post_only_and_isolated(self):
        for origin in (self.local.origin,self.mobile.origin):
            self.assertRaises(HTTPError,urlopen,origin+'/preview')
            for size in (0,10,65537):
                r=Request(origin+'/preview',b'm'*size,{'Content-Type':'image/jpeg','Origin':origin,
                          'X-Operator':'unused','X-Preview':'1'})
                with self.assertRaises(HTTPError) as err:
                    urlopen(r)
                self.assertEqual(err.exception.code,403)
                self.assertIn('no-store',err.exception.headers['Cache-Control'])

    def test_remote_monitor_privacy_and_scene_controls(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                p=browser.new_page()
                p.set_default_timeout(10000)
                p.goto(self.local.origin+'/')
                p.click('#deskHome')
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.set_default_timeout(10000)
                r.click('[data-mobile]')
                r.click('[data-link]')
                r.locator('[data-pair-status]').filter(has_text='Codice per').wait_for()
                pin=re.search(r'\b[0-9]{8}\b',r.inner_text('[data-pair-status]'))[0]
                m=browser.new_page(viewport=dict(width=320,height=660),has_touch=True)
                m.set_default_timeout(10000)
                m.goto(self.mobile.origin)
                m.fill('#pin',pin)
                m.click('#join button')
                r.wait_for_selector('[data-allow]')
                self.assertTrue(r.is_hidden('[data-monitor]'))
                r.click('[data-allow]')
                m.wait_for_selector('main')
                self.assertTrue(m.is_hidden('#frame'))
                self.assertTrue(m.is_disabled('[data-key=kiss]'))
                self.assertTrue(m.evaluate('document.body.scrollWidth<=innerWidth'))
                m.click('#plan summary')
                m.select_option('#step','3')
                self.assertIn('dal PC',m.inner_text('#stepNote'))
                self.assertTrue(m.is_disabled('#takeStep'))
                m.select_option('#step','2')
                self.assertTrue(p.is_hidden('#showScreen'))
                m.click('#takeStep:enabled')
                p.locator('#showScreen h2').filter(has_text='Quiz').wait_for()
                m.click('[data-key=quiz]:enabled')
                m.click('[data-key=pick00]:enabled')
                p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
                m.click('[data-key=free]:enabled')
                p.wait_for_selector('#showScreen',state='hidden')
                m.click('[data-key=resume]:enabled')
                p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
                m.click('[data-key=pause]:enabled')
                # Only the browser picker is simulated. The actual encoding, transport, decoding
                # and revocation run through both servers. No physical input is requested.
                p.evaluate("""()=>{
                  navigator.mediaDevices.setCaptureHandleConfig=c=>window.testHandle=c.handle
                }""")
                r.evaluate("""()=>{
                  window.picked='window'
                  navigator.mediaDevices.getDisplayMedia=async opts=>{
                    window.options=opts
                    if(picked==='cancel')throw new DOMException('Cancel','NotAllowedError')
                    const c=document.createElement('canvas')
                    c.width=640;c.height=360
                    const ctx=c.getContext('2d')
                    window.paint=color=>{ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height)}
                    const stream=c.captureStream(5)
                    const t=window.testTrack=stream.getVideoTracks()[0]
                    t.getSettings=()=>({displaySurface:window.picked})
                    t.getCaptureHandle=()=>({origin:opener.location.origin,handle:window.wrong?'other':opener.testHandle})
                    setTimeout(()=>paint('#de1542'),80)
                    return stream
                  }
                }""")
                for choice,wrong in [('cancel',False),('window',False),('browser',True)]:
                    r.evaluate('([kind,wrong])=>{window.picked=kind;window.wrong=wrong}',[choice,wrong])
                    r.click('[data-monitor-switch]')
                    r.locator('[data-monitor-info]').filter(has_text='annullata' if choice=='cancel' else 'non riconosciuta').wait_for()
                    self.assertTrue(m.is_hidden('#frame'))
                    if choice!='cancel':
                        self.assertEqual(r.evaluate('testTrack.readyState'),'ended')
                r.evaluate('window.wrong=false')
                r.click('[data-monitor-switch]')
                m.wait_for_selector('#frame:visible')
                self.assertFalse(r.evaluate('options.audio'))
                self.assertTrue(m.is_disabled('[data-key=photo]'))
                self.assertEqual(m.evaluate('[document.querySelector("#frame").naturalWidth,document.querySelector("#frame").naturalHeight]'),[480,270])
                pixel="""()=>{let c=document.createElement('canvas').getContext('2d')
                  c.drawImage(document.querySelector('#frame'),0,0)
                  return Array.from(c.getImageData(1,1,1,1).data)}"""
                self.assertGreater(m.evaluate(pixel)[0],160)
                r.evaluate("paint('#15dd49')")
                m.wait_for_function('()=>('+pixel+')()[1]>170')
                m.click('#enlarge')
                self.assertIsNotNone(m.get_attribute('#monitor','data-big'))
                m.click('#enlarge')
                m.click('#watch')
                m.wait_for_selector('#frame',state='hidden')
                self.assertIsNone(m.get_attribute('#frame','src'))
                r.locator('[data-monitor-info]').filter(has_text='in pausa').wait_for()
                m.click('#watch')
                m.wait_for_selector('#frame:visible')
                r.click('[data-monitor-switch]')
                m.wait_for_selector('#frame',state='hidden')
                self.assertEqual(r.evaluate('testTrack.readyState'),'ended')
                m.click('[data-key=mute]:enabled')
                r.wait_for_selector('[data-quiet][aria-pressed=true]')
                r.click('[data-monitor-switch]')
                m.wait_for_selector('#frame:visible')
                r.evaluate('window.wrong=true')
                m.wait_for_selector('#frame',state='hidden')
                self.assertEqual(r.evaluate('testTrack.readyState'),'ended')
                r.evaluate('window.wrong=false')
                r.click('[data-monitor-switch]')
                m.wait_for_selector('#frame:visible')
                r.click('[data-revoke]')
                m.wait_for_selector('#join')
                self.assertIsNone(m.get_attribute('#frame','src'))
                self.assertEqual(r.evaluate('testTrack.readyState'),'ended')
                self.assertIsNone(self.mobile.relay.frame)
            finally:
                browser.close()


    def test_http_separation(self):
        with urlopen(self.local.origin+'/') as r:
            self.assertIn(b'desk-control.js',r.read())
        url=self.mobile.origin
        with urlopen(url+'/') as r:
            self.assertIn('Regia portatile',r.read().decode())
            self.assertEqual(r.headers['Cache-Control'],'no-store')
        for name in ('index.html','app.js','dist/index.html','telecomando.py'):
            self.assertRaises(HTTPError,urlopen,url+'/'+name)
        for origin in [url,self.local.origin]:
            wrong=Request(origin+'/control',b'{"op":"open"}',{'Content-Type':'application/json','Origin':'https://example.invalid'})
            self.assertRaises(HTTPError,urlopen,wrong)
        for body in [b'[1]',b'{}',b'{"op":"open"}',b'not-json',b'0'*4100]:
            invalid=Request(url+'/control',body,{'Content-Type':'application/json','Origin':url})
            self.assertRaises(HTTPError,urlopen,invalid)

    def test_qr_private_render_and_removal(self):
        # Exercise the LAN display without creating a real adapter or sending any LAN traffic.
        from playwright.sync_api import sync_playwright
        url=self.local.phone_url='https://192.168.1.4:8768/'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'))
            try:
                p=browser.new_page()
                p.set_default_timeout(10000)
                p.goto(self.local.origin+'/')
                p.click('#deskHome')
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.set_default_timeout(10000)
                r.click('[data-mobile]')
                r.click('[data-link]')
                r.wait_for_selector('[data-qr] svg')
                r.locator('[data-expiry]').filter(has_text='Tempo per collegarsi').wait_for()
                self.assertEqual(r.inner_text('[data-address]'),url)
                self.assertEqual(r.get_attribute('[data-qr] svg','viewBox'),'0 0 37 37')
                self.assertEqual(p.locator('[data-qr] svg').count(),0)
                self.assertNotIn(url,p.content())
                path=r.get_attribute('[data-qr] path','d')
                self.assertEqual(path,''.join(f'M{x+4} {y+4}h1v1h-1z' for y,row in enumerate(tel.address_qr(url))
                                              for x,bit in enumerate(row) if bit=='1'))
                r.click('[data-revoke]')
                self.assertEqual(r.locator('[data-qr] svg').count(),0)
                self.assertNotIn(url,r.content())
                r.click('[data-link]')
                r.wait_for_selector('[data-qr] svg')
                pin=re.search(r'\b[0-9]{8}\b',r.inner_text('[data-pair-status]'))[0]
                self.mobile.relay.request(False,dict(op='pair',code=pin))
                r.wait_for_selector('[data-allow]')
                self.assertEqual(r.locator('[data-qr] svg').count(),0)
                self.assertNotIn(pin,r.inner_text('body'))
                self.assertNotIn(url,r.content())
            finally:
                browser.close()

    def test_dj_and_real_desk(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('TEST_CHROMIUM'),
                args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
            try:
                ctx=browser.new_context(reduced_motion='reduce')
                ctx.set_default_timeout(9000)
                p=ctx.new_page()
                p.goto(self.local.origin+'/')
                p.wait_for_selector('#deskHome')
                p.click('#deskHome')
                self.assertTrue(p.is_hidden('[data-mobile]'))
                with p.expect_popup() as pop:
                    p.click('[data-act=pop]')
                r=pop.value
                r.click('[data-config]')
                r.wait_for_selector('[data-quick]:focus')
                r.click('[data-mobile]')
                r.click('[data-link]')
                r.locator('[data-pair-status]').filter(has_text='Codice per').wait_for()
                pin=re.search(r'\b[0-9]{8}\b',r.inner_text('[data-pair-status]'))[0]
                self.assertNotIn(pin,p.inner_text('body'))
                self.assertEqual(r.locator('[data-qr] svg').count(),0)
                self.assertIn('Prova locale',r.inner_text('[data-invite]'))
                mobile=browser.new_page(viewport=dict(width=360,height=720),has_touch=True)
                mobile.set_default_timeout(9000)
                mobile.goto(self.mobile.origin)
                self.assertTrue(mobile.evaluate('document.body.scrollWidth<=innerWidth'))
                mobile.fill('#pin',pin)
                mobile.click('#join button')
                r.wait_for_selector('[data-allow]')
                self.assertTrue(r.is_hidden('[data-invite]'))
                self.assertFalse(mobile.is_visible('main'))
                r.click('[data-allow]')
                def press(key):
                    mobile.click('[data-key='+key+']:enabled')
                mobile.wait_for_selector('main')
                self.assertEqual(mobile.locator('nav a').all_text_contents(),['Monitor','Scene','Giochi','Riprese','Audio'])
                mobile.click('nav a[href="#volume"]')
                mobile.wait_for_selector('nav a[href="#volume"][aria-current=location]')
                self.assertTrue(mobile.eval_on_selector('#volume','e=>e.getBoundingClientRect().bottom<=innerHeight'))
                mobile.click('nav a[href="#scenes"]')
                self.assertTrue(mobile.evaluate('document.body.scrollWidth<=innerWidth && [...document.querySelectorAll("main button")].every(e=>!e.getClientRects().length || e.offsetHeight>=44)'))
                press('next')
                p.wait_for_selector('#showScreen:visible h2')
                mobile.click('#catalog summary')
                mobile.select_option('#cue','quiz')
                self.assertIn('Benvenuti',p.inner_text('#showScreen h2'))
                press('cue-quiz')
                p.locator('#showScreen h2').filter(has_text='Quiz').wait_for()
                r.wait_for_selector('[data-game-controls=quiz] [data-for-air]:enabled')
                self.assertEqual(r.get_attribute('[data-tab=show]','aria-expanded'),'true')
                self.assertFalse(p.locator('#showScreen [data-clock]').count())
                self.assertNotIn('Quanti minuti',mobile.inner_text('body'))
                self.assertTrue(mobile.evaluate('document.body.scrollWidth<=innerWidth'))
                self.assertFalse(mobile.locator('#cue option[value=hall],#cue option[value=backTree],#cue option[value=finale]').count())
                press('quiz')
                p.wait_for_selector('#showScreen [data-clock]')
                press('pick00')
                p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
                press('pick0x')
                p.locator('#showScreen output').filter(has_text='0 / 3').wait_for()
                press('pick01')
                p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
                press('pause')
                p.locator('#showScreen output').filter(has_text='Pausa').wait_for()
                press('resume')
                p.wait_for_selector('#showScreen [data-clock]')
                press('close')
                press('reveal')
                p.wait_for_selector('#showScreen .win')
                for kind in ('poll','mime'):
                    mobile.select_option('#cue',kind)
                    press('cue-'+kind)
                    press(kind)
                    press('pick00')
                    p.locator('#showScreen output').filter(has_text='1 /').wait_for()
                    self.assertTrue(mobile.is_hidden('[data-key=pick02]'))
                    if kind=='mime':
                        self.assertTrue(mobile.is_hidden('[data-key=pick10]'))
                        self.assertNotIn('Suonare la chitarra',mobile.inner_text('body'))
                    press('close')
                    press('reveal')
                    mobile.locator('#phase').filter(has_text='Esito mostrato').wait_for()
                mobile.click('#catalog summary')
                p.set_input_files('#filesPick',[ROOT/'assets/slitta.png',ROOT/'assets/albero.png'])
                press('slides')
                p.wait_for_selector('#slidesView:visible')
                p.wait_for_selector('#memories img.lit')
                pic=p.locator('#memories img.lit').last.get_attribute('src')
                press('picture')
                p.wait_for_function('prev=>document.querySelector("#memories img.lit:last-child")?.src!==prev',arg=pic)
                press('mute')
                r.wait_for_selector('[data-quiet][aria-pressed=true]')
                press('sound')
                r.wait_for_selector('[data-quiet][aria-pressed=false]')
                first=int(r.input_value('[data-volume]'))
                press('softer')
                r.wait_for_function('v=>Number(document.querySelector("[data-volume]").value)===v',arg=first-5)
                press('louder')
                r.wait_for_function('v=>Number(document.querySelector("[data-volume]").value)===v',arg=first)
                self.assertTrue(mobile.is_disabled('[data-key=photo]'))
                r.click('[data-session-toggle]')
                r.locator('[data-consent]:enabled').wait_for()
                self.assertTrue(mobile.is_disabled('[data-key=photo]'))
                r.check('[data-consent]')
                press('photo')
                p.wait_for_selector('#take[data-kind=photo]:visible')
                r.keyboard.press('Escape')
                press('kiss')
                p.wait_for_selector('#take[data-kind=kiss]:visible')
                r.keyboard.press('Escape')
                press('video')
                p.wait_for_selector('#take[data-kind=video]:visible')
                r.keyboard.press('Escape')
                # The last game opened the desk. Switching to photos keeps the plan accessible.
                r.wait_for_selector('[data-momento]:visible')
                self.assertEqual(r.locator('[data-game-controls]').count(),0)
                r.click('[data-tab=show]')
                self.assertTrue(r.is_hidden('[data-momento]'))
                r.click('[data-tab=show]')
                r.select_option('[data-momento]',index=3)
                r.click('[data-show-action=go]')
                mobile.locator('#air').filter(has_text='Giostra').wait_for()
                style=p.input_value('#liveStyle')
                press('effect')
                p.wait_for_function("v=>document.getElementById('liveStyle').value!==v",arg=style)
                r.click('[data-session-toggle]')
                mobile.wait_for_selector('[data-key=photo]:disabled')
                self.assertFalse(r.is_checked('[data-consent]'))
                r.check('[data-auto-id=hallKiss]')
                mobile.locator('#autoState').filter(has_text='scaletta attiva').wait_for()
                r.click('[data-show-action=off]')
                mobile.locator('#autoState').filter(has_text='riattiva dal PC').wait_for()
                self.assertFalse(mobile.locator('[data-key=resumeAuto]').count())
                r.wait_for_selector('[data-auto-resume]:disabled')
                r.click('[data-session-toggle]')
                r.wait_for_selector('[data-auto-resume]:enabled')
                self.assertFalse(r.is_checked('[data-consent]'))
                r.click('[data-auto-resume]')
                press('pauseAuto')
                r.wait_for_selector('[data-auto-resume]:visible')
                mobile.locator('#autoState').filter(has_text='riattiva dal PC').wait_for()
                self.assertTrue(p.is_checked('#hallKiss'))
                r.click('[data-revoke]')
                mobile.wait_for_selector('#join')
                self.assertTrue(r.is_enabled('[data-quiet]'))
            except Exception:
                for tab in browser.contexts:
                    for current in tab.pages:
                        try:
                            print('Desk check', current.evaluate("""()=>[...document.querySelectorAll('#info,#air,#phase,[data-air],[data-note],[data-scene],#showScreen h2,[data-key]:enabled')].map(e=>e.innerText)"""))
                        except Exception:
                            pass
                raise
            finally:
                browser.close()
