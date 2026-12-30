"""FestivalCases · included by BrowserTests in the source suite and Windows kit."""
from pathlib import Path


class FestivalCases:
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
            self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.festival.fit==='none'")
            self.assertFalse(p.evaluate("async ()=>JSON.stringify((await (await import('./event-store.js')).Nights.list())[0].settings).includes('Applausi')"))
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
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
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
        p.evaluate("""async ()=>{
          const {Gingerbread}=await import('./gingerbread.js')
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
        self.assertTrue(p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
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
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0].media[1]?.verified===true")
        self.assertTrue(p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const row=(await Nights.list())[0],root=await navigator.storage.getDirectory()
          const dir=await root.getDirectoryHandle('Scatti')
          if(!(await (await root.getDirectoryHandle('Nuova')).keys().next()).done)return false
          const file=await (await dir.getFileHandle(row.media[1].name)).getFile()
          const image=await createImageBitmap(file)
          return image.width>0&&image.height>0&&file.size===row.media[1].bytes&&file.size>1000&&file.name.endsWith('.jpg')
        }"""))

    def test_inputs_original_biscotto_pixels(self):
        p=self.p
        self.assertTrue(p.evaluate("""async ()=>{
         const {Gingerbread}=await import('./gingerbread.js')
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
        self.assertEqual(p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia();return CaptureRecovery.fragments.keys((await Nights.list())[0].id)}"),[])
        self.has_logo(result.value,True)  # decode an actual video frame via Chromium
        self.assertGreater(result.value.path().stat().st_size,1000)
        self.assertTrue(p.is_visible('#crowdScreen'))
        self.assertTrue(p.is_hidden('#crowdRec'))
        self.assertTrue(p.evaluate("crowdTracks.every(t=>t.readyState==='ended')"))
        p.wait_for_function('async ()=>(await (await import("./event-store.js")).Nights.list())[0].media.length===1')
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
        self.assertEqual(p.evaluate('async ()=>(await (await import("./event-store.js")).Nights.list())[0].media.length'),0)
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
        p.wait_for_function('async ()=>(await (await import("./event-store.js")).Nights.list())[0]?.settings?.values')
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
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
        self.wait_saved("""async ()=>{const {Nights}=await import('./event-store.js');const f=(await Nights.list())[0].settings.festival
          return f?.bpm===100&&f.crowdTime===20&&!f.pool.includes('star')}""")
        self.assertFalse(p.evaluate("async ()=>JSON.stringify((await (await import('./event-store.js')).Nights.list())[0].settings).includes('riservato.gif')"))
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
