"""Generate the operator manual screenshots with isolated browsers and simulated devices.

Run after scripts/build.py --sala. Uses only synthetic scenes and the loopback
service. No credentials, real devices, user profiles, or public server required.
"""
from functools import partial
from pathlib import Path
import re
import sys
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'collaudo'))
import stagebrio as sb
import telecomando
OUT = ROOT/'schermate'


def shot(page,name,selector=None):
    target = page
    page.evaluate("document.fonts.ready")
    if selector:
        target = page.locator(selector)
        target.wait_for()
        target.evaluate("el=>window.scrollBy(0,el.getBoundingClientRect().top-190)")
    page.mouse.move(1,1)
    target.screenshot(path=OUT/(name+'.png'),animations='disabled',caret='hide',timeout=12000)


def capture(browser,local,phone):
    ctx=browser.new_context(viewport=dict(width=1280,height=800),device_scale_factor=1.5,
                            reduced_motion='reduce',timezone_id='Europe/Rome')
    ctx.grant_permissions(['camera','microphone'],origin=local.origin)
    ctx.set_default_timeout(12000)
    p=ctx.new_page()
    p.on('dialog',lambda dialog:dialog.accept())
    p.goto(local.origin+'/')
    p.wait_for_selector('#join')
    shot(p,'home')
    p.click('#startNew')
    p.wait_for_selector('#nightForm')
    p.select_option('#nightModel',label='Compleanno')
    p.fill('#nightTitle','Compleanno di Giulia')
    p.fill('#nightDay','2026-12-19')
    shot(p,'event','#nights')
    p.click('#nightSubmit')
    p.wait_for_url('**/*serata=*')
    p.wait_for_selector('#join')
    p.keyboard.press('r')
    shot(p,'local','#desk .regiaHead')
    shot(p,'config','#desk [data-options]')
    with p.expect_popup() as pop:
        p.click('#desk [data-act=pop]')
    r=pop.value
    r.set_viewport_size(dict(width=1024,height=1200))
    r.click('[data-layout=simple]')
    r.click('[data-tab=scene]')
    r.click('[data-tile=quiz]')
    r.locator('[data-cue-detail]').filter(has_text='Quanti minuti').wait_for()
    shot(r,'catalog','.studioTools')
    shot(r,'strip','.operating')
    shot(r,'views','.viewBar')
    r.click('[data-cue-add]')
    shot(r,'append','[data-pane=scene]')
    r.click('[data-cue-plan]')
    r.click('[data-layout=advanced]')
    r.click('[data-pane=show] details:first-of-type summary')
    shot(r,'order','[data-pane=show]')
    shot(r,'passage','.passEditor')
    shot(r,'nav','[data-navigation]')
    r.fill('[data-pass-name]','Quiz di fine serata')
    r.check('[data-pass-star]')
    r.click('[data-pass-save]')
    r.click('[data-pane=show] details:first-of-type summary')
    r.click('[data-show-action=preview]')
    r.locator('[data-cue-go]').filter(has_text='passo 7').wait_for()
    shot(r,'number','[data-pane=scene]')
    shot(r,'favorites','[data-pins]')
    r.click('[data-cue-plan]')
    r.click('[data-pane=show] details:nth-of-type(2) summary')
    shot(r,'editor','[data-pane=show] details:nth-of-type(2)')
    r.click('[data-pane=show] details:nth-of-type(2) summary')
    r.locator('[data-step-list] button').first.click()
    r.click('[data-show-action=go]')
    p.wait_for_selector('#showScreen')
    shot(p,'welcome')
    r.click('[data-tab=scene]')
    r.click('[data-tile=quiz]')
    r.evaluate('window.scrollTo(0,0)')
    shot(r,'director')
    r.click('[data-cue-go]')
    p.locator('#showScreen h2').filter(has_text='Quiz').wait_for()
    assert not p.locator('#showScreen [data-clock]').count()
    shot(p,'title')
    shot(r,'open','[data-pane=show]')
    r.click('[data-for-air]')
    r.locator('[data-show-action=answer]').nth(1).click()
    p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
    shot(p,'question')
    shot(r,'answers','[data-pane=show]')
    r.click('[data-jump]')
    r.wait_for_selector('[data-hot=photo]:enabled')
    shot(r,'pause','[data-pane=show]')
    shot(r,'quick','.operating')
    r.click('[data-hot=photo]')
    p.wait_for_selector('#take[data-kind=photo].printed #previewFrame img',timeout=25000)
    shot(p,'photo')
    r.keyboard.press('Escape')
    r.click('[data-show-action=resume]')
    r.click('[data-show-action=close]')
    shot(r,'closed','[data-pane=show] [data-show-line]:has([data-show-action=reveal])')
    r.click('[data-show-action=reveal]')
    p.wait_for_selector('#showScreen .win')
    shot(p,'result')
    r.click('[data-show-action=podium]')
    shot(p,'podium')
    r.click('[data-show-action=slides]')
    r.check('[data-auto-id=hallKiss]')
    r.click('[data-show-action=off]')
    r.wait_for_selector('[data-auto-resume]:enabled')
    shot(r,'held','[data-automation]')
    r.click('[data-auto-clear]')
    r.click('[data-mobile]')
    shot(r,'pair','[data-pair]')
    r.click('[data-link]')
    status=r.locator('[data-pair-status]')
    status.filter(has_text='Codice per').wait_for()
    pin=re.search(r'\b[0-9]{8}\b',status.inner_text())[0]
    m=browser.new_page(viewport=dict(width=390,height=844),device_scale_factor=2,has_touch=True)
    m.set_default_timeout(12000)
    m.goto(phone.origin+'/')
    shot(m,'login','#join')
    m.fill('#pin',pin)
    m.click('#join button')
    r.click('[data-allow]')
    m.wait_for_selector('main')
    m.click('#catalog summary')
    m.select_option('#cue','poll')
    m.wait_for_selector('#take:enabled')
    assert pin not in m.inner_text('body')
    shot(m,'mobile')
    m.click('#take')
    m.click('[data-key=poll]:enabled')
    m.wait_for_selector('[data-key=pick00]:enabled')
    shot(m,'vote', '#teams')
    m.click('[data-key=pick00]')
    p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
    shot(p,'poll')
    r.click('[data-revoke]')
    m.wait_for_selector('#join')
    m.close()
    r.click('[data-mobile]')
    r.click('[data-show-action=cancel]')
    r.locator('[data-show-action=round]').nth(2).click()
    r.locator('[data-pane=show]').filter(has_text='Solo per il mimo').wait_for()
    shot(r,'mime','[data-pane=show]')
    shot(p,'mime-room')
    r.click('[data-show-action=cancel]')
    r.click('[data-tab=scene]')
    r.click('[data-tile=hall]')
    shot(r,'hall','[data-pane=scene]')
    r.click('[data-cue-go]')
    p.wait_for_selector('#hall')
    r.click('[data-tab=crowd]')
    r.wait_for_selector('[data-fest-crowd]:enabled')
    shot(r,'crowd','[data-pane=crowd]')
    r.click('[data-tab=mixer]')
    shot(r,'mixer','[data-pane=mixer]')
    r.close()
    ctx.close()


if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    with sb.LocalServer(('127.0.0.1',0),partial(sb.PublicFiles,directory=ROOT/'dist')) as local, telecomando.connect(local,port=0) as phone:
        for server in (local,phone):
            threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
                try:
                    capture(browser,local,phone)
                finally:
                    browser.close()
        finally:
            phone.shutdown()
            local.shutdown()
