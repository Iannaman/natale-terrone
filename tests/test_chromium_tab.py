"""Integration with Chromium's real tab picker on an isolated GitHub-hosted desktop.

The regular kit never runs this module. The only other browser tab is a synthetic
signal served by the test's loopback server, with a different title for every run.
"""
import os
from pathlib import Path
import secrets
import subprocess
import sys
import unittest


class TabCapture(unittest.TestCase):
    @unittest.skipUnless(os.environ.get('GITHUB_ACTIONS')=='true' and
                         os.environ.get('RUNNER_ENVIRONMENT')=='github-hosted' and
                         sys.platform=='linux', 'Richiede un desktop effimero GitHub Linux')
    def test_isolated_chromium_tab(self):
        subprocess.run(['xvfb-run','-a',sys.executable,str(Path(__file__).resolve()),'--signal'],
                       check=True,timeout=80)


def check_tab():
    from functools import partial
    from http.server import ThreadingHTTPServer
    from threading import Thread
    from playwright.sync_api import sync_playwright
    from test_browser import QuietHandler

    dist=Path(__file__).resolve().parents[1]/'dist'
    with ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=dist)) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{server.server_port}/'
        title='Signal-'+secrets.token_hex(12)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=False,args=[
                '--auto-select-tab-capture-source-by-title='+title,
                '--window-size=1280,800','--mute-audio'])
            ctx=browser.new_context()
            ctx.set_default_timeout(12000)
            signal=ctx.new_page()
            signal.goto(base+'immagini/index.json')
            signal.set_content(f'<title>{title}</title><body>Segnale locale<script>'
                               'setInterval(()=>document.body.textContent=Date.now(),70)</script>')
            stage=ctx.new_page()
            stage.goto(base,wait_until='domcontentloaded')
            stage.wait_for_function("document.documentElement.dataset.stage==='ready'")
            stage.click('#slidesOpen')
            stage.click('#runSlides')
            stage.keyboard.press('Alt+l')
            with stage.expect_popup() as popup:
                stage.click('[data-guest-pop]')
            desk=popup.value
            desk.on('pageerror',lambda e: print('Errore regia',e,flush=True))
            desk.click('[data-lg=pick]')
            try:
                desk.wait_for_selector('.lgPanel[data-phase=preview]')
                assert desk.inner_text('[data-lg=size]').startswith('Scheda')
                assert not stage.locator('[data-guest-output]').count()
                desk.check('[data-lg=checked]')
                desk.click('[data-lg=go]')
                stage.wait_for_function("""()=>{
                 const v=document.querySelector('[data-guest-output] video')
                 return v?.videoWidth>0&&v.getVideoPlaybackQuality().totalVideoFrames>3
                }""")
                signal.close()
                stage.wait_for_selector('[data-guest-output]',state='detached')
                desk.wait_for_selector('.lgPanel[data-phase=idle]')
                print('Tab capture OK',flush=True)
            finally:
                print(desk.inner_text('[data-lg=message]'),flush=True)
                browser.close()
        server.shutdown()


if __name__=='__main__' and sys.argv[1:]==['--signal']:
    check_tab()
