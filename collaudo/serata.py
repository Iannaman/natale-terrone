"""Simulazione ripetibile su una sola scheda della build 11.8-beta.1."""
import csv
import json
import os
import sys
import time
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import Error as PlaywrightError, sync_playwright
import renderer

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'tests'))
from test_browser import QuietHandler, BrowserTests

# Misura la pagina senza cambiare timer, animazioni o fotogrammi dell'app.
PROBE = r"""() => {
 let frames=0, start=performance.now(), prev=start, max=0, tick=start, late=0, hidden=0;
 function step(t){
    frames++; max=Math.max(max,t-prev);prev=t;requestAnimationFrame(step)
 }
 requestAnimationFrame(step)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hidden++})
 setInterval(()=>{
    let now=performance.now();late=Math.max(late,now-tick-100);tick=now
 },100)
 setInterval(()=>{
    let t=performance.now(), $=id=>document.getElementById(id)
    let scene=$('slidesView').dataset.guest?'Live Guest':!$('timeUp').hidden?'Sbusto':!$('take').hidden?'Video':
      !$('hall').hidden?'Giostra':!$('slidesView').hidden?'Slideshow':'Albero'
    const v=document.querySelector('[data-guest-output] video, #take video')
    const rate=scene==='Giostra'?(document.querySelector('#desk[open] [data-rate]')?.textContent||window.ntRate||'').match(/(\d+) fps.*?(\d+)%/):null
    window.ntSample([scene,Math.round(10000*frames/(t-start))/10,Math.round(max),
     Math.round(late),hidden,document.hidden?1:0,innerWidth,innerHeight,
     v?.videoWidth||'',v?.videoHeight||'',document.querySelector('#fps').value,rate?.[1]||'',rate?.[2]||''])
    frames=max=late=0; start=t
 },2000)
}"""

def run(out, seconds, real, fps, headless):
    fixed=os.environ.get('STAGEBRIO_PROVA_FISSA')=='1'
    errors=[]
    def check():
        if errors:
            raise RuntimeError(errors[0])
    def accept_local(dialog):
        if dialog.type=='confirm' and dialog.message.startswith('Rimuovere ') and 'dal recupero' in dialog.message:
            dialog.accept()
        else:
            errors.append('Dialogo inatteso '+dialog.type)
            dialog.dismiss()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(ROOT/'dist'))) as server, \
         sync_playwright() as pw, (out/'scene.csv').open('w',newline='',encoding='utf-8') as file:
        Thread(target=server.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{server.server_port}/'
        flags=['--start-maximized','--mute-audio']
        if not real:
            flags+=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']
        b=pw.chromium.launch(executable_path=os.environ.get('TEST_CHROMIUM'),headless=headless,args=flags)
        try:
            ctx=b.new_context(no_viewport=True,accept_downloads=True,reduced_motion='no-preference')
            ctx.grant_permissions(['camera','microphone'],origin=base.rstrip('/'))
            p=ctx.new_page()
            p.set_default_timeout(20000)
            p.on('dialog',accept_local)
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.on('crash',lambda _: errors.append('Scheda arrestata'))
            p.goto(base, wait_until='domcontentloaded')
            p.wait_for_function("document.documentElement.dataset.stage==='ready'",timeout=30000)
            p.wait_for_selector('#join')
            metrics=None
            if fixed and fps==30:
                metrics=ctx.new_cdp_session(p)
                metrics.send('Performance.enable')
            w=csv.writer(file)
            w.writerow(['timestamp','scena','fps_pagina','pausa_frame_ms','ritardo_timer_ms','nascosta_volte',
                        'nascosta','larghezza','altezza','video_x','video_y','limite','fps_effetti','scala_percento',
                        *(renderer.FIELDS if metrics else ())])
            output={'browser':b.version,'fps':fps,'reale':real,'durata_s':seconds,'cicli':0,'video':0,'ospiti':0}
            if metrics:
                output['contatori_renderer']=True
            if fixed:
                output.update(effetto=1,formato_ospite='orb')
            try:
                info=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
                output['gpu']=[d.get('deviceString','') or d.get('vendorString','') for d in info['devices']]
                output['accelerazione']={k:v for k,v in info.get('featureStatus',{}).items() if k in
                    ('gpu_compositing','video_encode','canvas','webgl','rasterization')}
            except Exception:
                output['gpu']=[]
            def save():
                (out/'sessione.json').write_text(json.dumps(output,indent=2),encoding='utf-8')
            save()
            print('Browser',b.version,' | ',output.get('gpu'),flush=True)
            def sample(data):
                stamp=round(time.time(),3)
                counters=()
                if metrics:
                    try:
                        response=metrics.send('Performance.getMetrics')
                    except PlaywrightError:
                        response={}
                    counters=renderer.counters(response)
                w.writerow([stamp,*data,*counters])
                file.flush()
            p.expose_function('ntSample',sample)
            p.evaluate(PROBE)
            helper=BrowserTests()
            helper.p=p
            helper.open_logo()
            helper.upload_logo()
            p.check('#logoOn-video')
            p.select_option('#logoAnchor','50,50')
            p.click('#logoApply')
            p.set_input_files('#filesPick',[ROOT/'dist'/'assets'/f for f in ('albero.png','villaggio.png','slitta.png')])
            settings=dict(fps=fps,videoSec=1,duration=10,every=3)
            if fixed:
                settings.update(hallStyle=1,alarmStyle=1)
            p.evaluate("""settings=>{
             for(const [id,val] of Object.entries(settings)){
               const el=document.getElementById(id);el.value=val;el.dispatchEvent(new Event('change'))
             }
            }""",settings)
            if p.input_value('#fps')!=str(fps):
                raise RuntimeError('Profilo grafico non applicato')
            start=time.monotonic()
            end=start+seconds
            def dwell(n):
                check()
                p.wait_for_timeout(max(0,min(n,end-time.monotonic()))*1000)
                check()
            def home():
                p.keyboard.press('Escape')
                p.locator('#slidesView').wait_for(state='hidden')
                p.locator('#join').wait_for()
            long=seconds>=600
            while True:
                print('Ciclo',output['cicli']+1,'| Slideshow e video',flush=True)
                if output['cicli']:
                    p.click('#slidesOpen')
                p.click('#runSlides')
                p.wait_for_selector('#memories img',state='attached')
                dwell(20 if long else 5)
                with p.expect_download(timeout=55000) as clip:
                    p.keyboard.press('v')
                    p.wait_for_selector('#take.red',timeout=40000)
                download=clip.value
                if download.path().stat().st_size<1000:
                    raise RuntimeError('Ripresa vuota')
                p.locator('#take').wait_for(state='hidden')
                output['video']+=1
                save()
                download.delete()
                home()
                p.keyboard.press('r')
                p.click('#desk [data-act=media]')
                p.click('#clearMediaLog')
                p.wait_for_selector('#savedTakes a',state='detached')
                p.click('#mediaLog .close')
                print('Giostra e regia separata',flush=True)
                p.evaluate("window.ntRate=''")
                p.click('#hallOpen')
                p.click('#startHall')
                p.wait_for_selector('#hall:visible')
                p.keyboard.press('r')
                with p.expect_popup() as popup:
                    p.click('#desk [data-act="pop"]')
                remote=popup.value
                remote.set_default_timeout(20000)
                remote.on('pageerror',lambda e: errors.append('Regia '+str(e)))
                remote.locator('[data-mic]').filter(has_text='Attivo').wait_for()
                remote.locator('[data-rate]').filter(has_text='%').wait_for()
                remote.evaluate(r"""()=>{
                  const source=document.querySelector('[data-rate]')
                  const update=()=>{window.opener.ntRate=source.textContent}
                  new MutationObserver(update).observe(source,{childList:true,subtree:true,characterData:true})
                  update()
                }""")
                if not fixed:
                    remote.click('[data-act="visual"]')
                elif p.input_value('#liveStyle')!='1':
                    raise RuntimeError('Effetto fisso della Giostra non applicato')
                if not real:
                    print('Live Guest con webcam simulata',flush=True)
                    remote.click('[data-guest-open]')
                    remote.select_option('[data-lg=source]','camera')
                    helper.guest_pick(remote)
                    layout='orb' if fixed else ('orb','wide','tall','pip','full')[output['cicli']%5]
                    remote.select_option('[data-lg=format]',layout)
                    helper.guest_air(remote)
                    dwell(24 if long else 5)
                    if not p.is_visible('[data-guest-output]'):
                        raise RuntimeError('Ospite interrotto prima dello stop')
                    remote.keyboard.press('Alt+x')
                    p.wait_for_selector('[data-guest-output]',state='detached')
                    output['ospiti']+=1
                    save()
                dwell(60 if long else 7)
                if not fixed:
                    remote.click('[data-act="visual"]')
                elif p.input_value('#liveStyle')!='1':
                    raise RuntimeError('Effetto fisso della Giostra non applicato')
                dwell(60 if long else 6)
                remote.click('[data-act="backTree"]')
                p.locator('#slidesView').wait_for(state='hidden')
                remote.close()
                p.bring_to_front()
                p.evaluate("window.ntRate=''")
                print('Countdown e sbusto',flush=True)
                p.click('#slidesOpen')
                p.click('#demoDance')
                p.wait_for_selector('#timeUp:visible')
                if fixed and p.input_value('#liveStyle')!='1':
                    raise RuntimeError('Effetto fisso dello sbusto non applicato')
                dwell(35 if long else 7)
                home()
                check()
                output['cicli']+=1
                output['trascorsi_s']=round(time.monotonic()-start,1)
                save()
                left=end-time.monotonic()
                print('Ciclo concluso. Secondi residui',round(max(0,left)),flush=True)
                if left<=0:
                    break
                if left<(225 if long else 60):
                    p.click('#hallOpen')
                    p.click('#startHall')
                    p.wait_for_selector('#hall:visible')
                    p.keyboard.press('r')
                    p.locator('#desk [data-mic]').filter(has_text='Attivo').wait_for()
                    p.locator('#desk [data-rate]').filter(has_text='%').wait_for()
                    dwell(left)
                    p.keyboard.press('r')
                    home()
                    break
            check()
            output['trascorsi_s']=round(time.monotonic()-start,1)
            output['completato']=True
            save()
        finally:
            b.close()
            server.shutdown()

if __name__=='__main__':
    run(Path(sys.argv[1]),int(sys.argv[2]),'--reale' in sys.argv,int(sys.argv[3]),'--headless' in sys.argv)
