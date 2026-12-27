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
    p.click('#desk [data-config]')
    shot(p,'config','#desk [data-options]')
    p.click('#desk [data-config]')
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
    r.locator('[data-step-list] button').nth(1).click()
    r.fill('[data-pass-name]','Aperitivo')
    r.select_option('[data-pass-frame]','neon')
    r.select_option('[data-pass-scroll]','on')
    shot(r,'media-pass','.passEditor')
    r.locator('[data-step-list] button').nth(6).click()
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
    r.locator('[data-live-label]').filter(has_text='Quiz').wait_for()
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
    m.evaluate('window.scrollTo(0,0)')
    shot(m,'mobile')
    shot(m,'mobile-cue','#catalog')
    m.click('#plan summary')
    m.select_option('#step','6')
    m.wait_for_selector('#takeStep:enabled')
    assert '★' in m.inner_text('#step')
    shot(m,'mobile-star','#plan')
    m.click('#plan summary')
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


def capture_monitor(ctx,local,phone):
    # The only eligible source in this disposable Chromium profile is the
    # synthetic public StageBrio tab. No fake media API or desktop capture.
    browser=ctx.browser
    ctx.set_default_timeout(12000)
    p=ctx.new_page()
    p.goto(local.origin+'/')
    p.wait_for_selector('#join')
    p.click('#deskHome')
    with p.expect_popup() as pop:
        p.click('[data-act=pop]')
    r=pop.value
    r.set_viewport_size(dict(width=1000,height=900))
    r.click('[data-mobile]')
    r.click('[data-link]')
    status=r.locator('[data-pair-status]')
    status.filter(has_text='Codice per').wait_for()
    pin=re.search(r'\b[0-9]{8}\b',status.inner_text())[0]
    m=browser.new_page(viewport=dict(width=390,height=844),device_scale_factor=2,has_touch=True)
    m.set_default_timeout(12000)
    m.goto(phone.origin+'/')
    m.fill('#pin',pin)
    m.click('#join button')
    r.click('[data-allow]')
    m.wait_for_selector('main')
    p.evaluate("document.title='StageBrio-Sala-Test114'")
    p.bring_to_front()
    r.bring_to_front()
    r.wait_for_selector('[data-monitor-switch]')
    shot(r,'share-start','[data-pair]')
    # Observe the native track for diagnostics without logging its handle or any images.
    r.evaluate("""()=>{
        const devices=navigator.mediaDevices, pick=devices.getDisplayMedia.bind(devices)
        devices.getDisplayMedia=async opts=>{
          const stream=await pick(opts)
          const track=stream.getVideoTracks()[0]
          const handle=track.getCaptureHandle?.()
          window.captureCheck={surface:track.getSettings().displaySurface,handle:!!handle,
            sameOrigin:handle?.origin===opener.location.origin,ready:track.readyState}
          return stream
        }
    }""")
    r.click('[data-monitor-switch]')
    try:
        m.wait_for_selector('#frame:visible')
        assert m.evaluate('document.querySelector("#frame").naturalWidth')==480
        assert m.evaluate('document.querySelector("#frame").naturalHeight')==270
        assert m.is_disabled('[data-key=photo]')
        assert pin not in m.inner_text('body')
        shot(r,'share-on','[data-pair]')
        shot(m,'monitor-on')
        def src():
            return m.get_attribute('#frame','src')
        first=src()
        m.click('#plan summary')
        m.select_option('#step','2')
        m.wait_for_selector('#takeStep:enabled')
        assert p.is_hidden('#showScreen')
        shot(m,'mobile-step','#plan')
        m.click('#takeStep')
        p.locator('#showScreen h2').filter(has_text='Quiz').wait_for()
        m.click('[data-key=quiz]:enabled')
        p.wait_for_selector('#showScreen [data-clock]')
        m.click('[data-key=pick01]:enabled')
        p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
        m.click('[data-key=pause]:enabled')
        p.locator('#showScreen output').filter(has_text='Pausa').wait_for()
        m.locator('#phase').filter(has_text='in pausa').wait_for()
        # Wait for the paused frame to replace the previous view.
        for _ in range(2):
            last=src()
            m.wait_for_function("old=>{const f=document.querySelector('#frame');return !f.hidden&&f.src!==old}",arg=last)
        assert src()!=first
        m.evaluate('window.scrollTo(0,0)')
        shot(m,'monitor-quiz')
        m.click('#enlarge')
        m.set_viewport_size(dict(width=844,height=390))
        shot(m,'mobile-wide')
        m.click('#enlarge')
        m.set_viewport_size(dict(width=390,height=844))
        m.click('#watch')
        m.wait_for_selector('#frame',state='hidden')
        m.click('#watch')
        m.wait_for_selector('#frame:visible')
        r.click('[data-black]')
        m.wait_for_selector('#frame',state='hidden')
        assert m.get_attribute('#frame','src') is None
        r.click('[data-black]')
        m.click('[data-key=resume]:enabled')
        p.wait_for_selector('#showScreen [data-clock]')
        r.click('[data-revoke]')
        m.wait_for_selector('#join')
        print('OK · real tab capture, paired handset, private cue, quiz, hide, blackout, revoke')
    except Exception:
        print('Monitor PC:',r.inner_text('[data-monitor-info]'))
        print('Capture check:',r.evaluate('window.captureCheck'))
        print('Monitor DJ:',m.inner_text('#signal'))
        print('Projection visible:',p.evaluate('!document.hidden'))
        raise
    finally:
        m.close()
        ctx.close()



if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    with sb.LocalServer(('127.0.0.1',0),partial(sb.PublicFiles,directory=ROOT/'dist')) as local, telecomando.connect(local,port=0) as phone:
        for server in (local,phone):
            threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                if '--monitor' in sys.argv:
                    # Capture Handle is private across tabs in an incognito profile.
                    # Use a new disposable normal profile, never a user's browser.
                    profile=pw.chromium.launch_persistent_context('',headless=False,
                        viewport=dict(width=1152,height=648),reduced_motion='reduce',
                        args=['--auto-select-tab-capture-source-by-title=StageBrio-Sala-Test114'])
                    try:
                        capture_monitor(profile,local,phone)
                    finally:
                        profile.close()
                    sys.exit(0)
                browser=pw.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
                try:
                    capture(browser,local,phone)
                finally:
                    browser.close()
        finally:
            phone.shutdown()
            local.shutdown()
