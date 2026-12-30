"""BrandingCases · included by BrowserTests in the source suite and Windows kit."""



class BrandingCases:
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
                         p.evaluate("async()=>(await import('./stagebrio.js')).StageBrio.metrics().version"))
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
        p.evaluate("async ()=>{const {Gingerbread}=await import('./gingerbread.js');await Gingerbread.original.decode()}")
        p.select_option('#themeChoice','cookie')
        p.click('#logoFor-photo')
        self.assertTrue(p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {Gingerbread}=await import('./gingerbread.js')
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
        self.assertTrue(p.evaluate("""async ()=>{
          const {EventTitle}=await import('./title.js')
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
        p.wait_for_function("async ()=>{const {Nights}=await import('./event-store.js');return (await Nights.list())[0]?.settings?.titleStyle?.styles.every(s=>s?.font==='bold')}")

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
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.titleStyle.theme==='gold'")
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
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.titleStyle.visible.video")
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
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.logo.mode==='text'")
        logo=p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.logo")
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
        self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.values.eventSuffix"),'Natale Insieme')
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
        self.assertEqual(p.evaluate('async ()=>(await (await import("./event-store.js")).Nights.list())[0].media.length'),1)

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
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.logo.mode==='png'")
        row=p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0]")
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
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.logo.png===''")
        row=p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0]")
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
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.logo.mode==='png'")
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
        p.wait_for_function('async ()=>(await (await import("./event-store.js")).Nights.list())[0]?.settings?.titleStyle')
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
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
        self.assertTrue(p.evaluate("""async ()=>{
          const {EventTitle}=await import('./title.js')
          const t=EventTitle.defaults('A🎁B')
          t.styles[1]={font:'unknown',color:'#ffffff'}
          try{EventTitle.validate(t);return false}catch{return true}
        }"""))
