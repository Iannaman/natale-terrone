import os
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from browser_storage import StorageCases
from browser_director import DirectorCases
from browser_games import GamesCases
from browser_events import EventsCases
from browser_branding import BrandingCases
from browser_capture import CaptureCases
from browser_guest import GuestCases
from browser_festival import FestivalCases
from browser_stage import StageCases
from browser_devices import DevicesCases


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

class BrowserTests(
        StorageCases,
        DirectorCases,
        GamesCases,
        EventsCases,
        BrandingCases,
        CaptureCases,
        GuestCases,
        FestivalCases,
        StageCases,
        DevicesCases,
        unittest.TestCase):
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
