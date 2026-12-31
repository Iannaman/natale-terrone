"""DevicesCases · included by BrowserTests in the source suite and Windows kit."""
from pathlib import Path


class DevicesCases:
    def test_sala_device_cycle(self):
        p=self.p
        for turn in range(2):
            if turn:
                p.reload()
            p.wait_for_function("document.documentElement.dataset.stage==='ready'")
            self.assertTrue(p.evaluate("""async()=>{const {StageBrio}=await import('./stagebrio.js');return Array.from(document.scripts).some(s=>{
              if(!s.src)return false
              const u=new URL(s.src)
              return u.pathname.endsWith('/app.js')&&u.searchParams.get('v')===StageBrio.version&&
                     /^[a-f0-9]{12}$/.test(u.searchParams.get('h'))
            })}"""))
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
        self.wait_saved("""async ()=>{const {Nights}=await import('./event-store.js');const s=(await Nights.list())[0]?.settings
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
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0]?.settings?.titleStyle?.styles?.[7]?.font==='mono'")
        before=p.inner_html('#head h1')
        p.click('#runSlides')
        p.keyboard.press('r')
        for theme in ['cookie','gold','ice','laser','sun','custom']:
            p.select_option('#desk [data-theme]',theme)
            self.assertEqual(p.inner_html('#head h1')==before,theme=='custom')
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.titleStyle.theme==='custom'")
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
        for name,mime in [('sala.html','text/html'),('sala.js','text/javascript'),('sala-media.js','text/javascript')]:
            path=root/'collaudo'/name
            if path.is_file():
                p.route('**/'+name,lambda route,request=None,path=path,mime=mime:route.fulfill(path=path,content_type=mime+'; charset=utf-8'))
        p.goto(self.base+'sala.html')
        p.wait_for_selector('html[data-sala=ready]',state='attached')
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
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings?.mixer?.mic===55")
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

    def test_p0_desk_disconnected_probe_can_restart(self):
        p=self.p
        p.click('#prepareHome')
        p.click('#tryCam')
        p.wait_for_selector('#testShot:visible')
        p.evaluate("""()=>{
          window.oldProbe=document.getElementById('monitor').srcObject
          oldProbe.getVideoTracks()[0].dispatchEvent(new Event('ended'))
        }""")
        p.locator('#peripheralState').filter(has_text='Segnale interrotto').wait_for()
        self.assertTrue(p.is_hidden('#monitor'))
        self.assertTrue(p.is_hidden('#testShot'))
        self.assertTrue(p.evaluate("oldProbe.getTracks().every(t=>t.readyState==='ended')"))
        p.click('#tryCam')
        p.wait_for_selector('#testShot:visible')
        self.assertTrue(p.evaluate("document.getElementById('monitor').srcObject!==oldProbe"))
        p.keyboard.press('Escape')

    def test_p0_desk_end_montage_releases_all_preloaded_images(self):
        import tempfile,shutil
        p=self.p
        p.evaluate("""()=>{
          window.reelUrls=new Set()
          const make=URL.createObjectURL,drop=URL.revokeObjectURL
          URL.createObjectURL=file=>{
            const url=make(file)
            if(file.name==='foto.png')reelUrls.add(url)
            return url
          }
          URL.revokeObjectURL=url=>{reelUrls.delete(url);drop(url)}
        }""")
        p.keyboard.press('r')
        p.click('#desk [data-layout=advanced]')
        with tempfile.TemporaryDirectory() as folder:
            source=Path(__file__).resolve().parents[1]/'dist'/'assets'/'slitta.png'
            shutil.copyfile(source,Path(folder)/'foto.png')
            p.set_input_files('#desk [data-reel-files]',folder)
            for cycle in range(2):
                if cycle:
                    p.keyboard.press('r')
                p.click('#desk [data-act=finale]')
                p.wait_for_selector('#showcase img:visible')
                p.wait_for_function('reelUrls.size>=2')
                self.assertLessEqual(p.evaluate('reelUrls.size'),5)
                p.keyboard.press('Escape')
                p.wait_for_selector('#cinema',state='hidden')
                self.assertEqual(p.evaluate('reelUrls.size'),0)
                self.assertEqual(p.locator('#showcase img').count(),0)

    def test_p0_desk_applause_can_draw_after_denied_microphone(self):
        p=self.p
        p.click('#join')
        p.fill('#names','Ada, Bianca, Carlo')
        p.click('#add')
        p.click('#start')
        p.select_option('#chooseMode','beat')
        p.evaluate("""()=>{
          navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}
        }""")
        p.click('#shake')
        p.locator('#roomNoise').filter(has_text='Accesso negato').wait_for()
        p.click('#manualDraw')
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0]?.game?.order.length===1")

    def test_p0_desk_page_exit_releases_updates_and_observers(self):
        p=self.p
        p.add_init_script("""(()=>{
          const intervals=new Map(),observers=new Map()
          const start=window.setInterval,stop=window.clearInterval
          window.setInterval=(fn,ms,...args)=>{
            const id=start(fn,ms,...args)
            intervals.set(id,ms)
            return id
          }
          window.clearInterval=id=>{intervals.delete(id);stop(id)}
          for(const key of ['MutationObserver','ResizeObserver']){
            window[key]=class extends window[key]{
              observe(target,...args){
                super.observe(target,...args)
                // Playwright watches the Document for replacement. Track every
                // element subscription, including those outside the desk.
                if(target.nodeType===Node.DOCUMENT_NODE)return
                if(!observers.has(this))observers.set(this,new Set())
                observers.get(this).add(target)
              }
              disconnect(){super.disconnect();observers.delete(this)}
            }
          }
          window.sessionCounts=()=>[
            [...intervals.values()].sort((a,b)=>a-b),
            [...observers.values()].flatMap(targets=>[...targets].map(t=>t.id||t.nodeName)).sort()
          ]
        })()""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'", timeout=30000)
        before,restored,closed=p.evaluate("""()=>{
          const before=sessionCounts()
          for(let n=0;n<10;n++){
            window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
            window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
          }
          const restored=sessionCounts()
          window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))
          return [before,restored,sessionCounts()]
        }""")
        self.assertTrue(before[0])
        for target in ('desk','taking','result','snow','applausePanel'):
            self.assertIn(target,before[1])
        self.assertEqual(restored,before)
        self.assertEqual(closed,[[],[]])

    def test_p0_desk_cached_projection_preserves_eight_hour_deadline(self):
        p=self.p
        p.click('#slidesOpen')
        p.check('#countEnabled')
        result=p.evaluate("""()=>{
          const el=id=>document.getElementById(id)
          const base=Date.UTC(2030,0,1,16)
          const real=Date.now
          let now=base
          const hours=[]
          Date.now=()=>now
          try{
            const end=new Date(now+8*3600000)
            el('deadline').value=new Date(+end-end.getTimezoneOffset()*60000).toISOString().slice(0,19)
            el('runSlides').click()
            for(let i=1;i<=8;i++){
              window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
              now=base+i*3600000
              window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
              hours.push([el('remaining').textContent,!el('timeUp').hidden])
            }
            return hours
          }finally{Date.now=real}
        }""")
        self.assertEqual(result,[[f'{h:02d}:00:00',h==0] for h in range(7,-1,-1)])
        p.keyboard.press('Escape')
        p.locator('#join').wait_for()
        self.assertFalse(p.is_checked('#countEnabled'))
        p.click('#slidesOpen')
        p.click('#runSlides')
        self.assertTrue(p.is_hidden('#timeUp'))

    def test_p0_desk_late_hall_permission_is_released_after_exit(self):
        p=self.p
        p.evaluate("""()=>{
          const md=navigator.mediaDevices,get=md.getUserMedia.bind(md)
          md.getUserMedia=async options=>{
            const stream=await get(options)
            window.delayedTrack=stream.getAudioTracks()[0]
            return new Promise(resolve=>{window.finishPermission=()=>resolve(stream)})
          }
        }""")
        p.click('#hallOpen')
        p.click('#startHall')
        p.wait_for_function("typeof window.finishPermission==='function'")
        p.keyboard.press('Escape')
        p.wait_for_selector('#slidesView',state='hidden')
        p.evaluate('finishPermission()')
        p.wait_for_function("delayedTrack.readyState==='ended'")
        self.assertEqual(p.evaluate("testInputs.length"),1)
        p.click('#tryIt')
        p.click('[data-choice=quick]')
        p.wait_for_selector('#shake')
        self.assertEqual(p.locator('#fir .ball').count(),3)
