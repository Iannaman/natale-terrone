import os
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        dist = Path(__file__).resolve().parents[1] / 'dist'
        cls.http = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=dist))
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
        self.p = self.context.new_page()
        self.p.on('pageerror', lambda e: self.errors.append(str(e)))
        self.p.set_default_timeout(8000)
        self.p.goto(self.base)

    def tearDown(self):
        self.context.close()
        self.assertEqual(self.errors, [])

    def test_home_and_archive(self):
        p = self.p
        p.locator('#join').wait_for()
        p.keyboard.press('r')
        p.locator('#desk[open]').wait_for()
        with p.expect_popup() as popup:
            p.locator('.archiveDesk').click()
        popup.value.locator('#open').wait_for()
        self.assertEqual(popup.value.url, self.base + 'archivio.html')
