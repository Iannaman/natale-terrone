"""GuestCases · included by BrowserTests in the source suite and Windows kit."""



class GuestCases:
    def guest_desk(self,scene='slides',synthetic=True):
        p=self.p
        if scene:
            p.click('#hallOpen' if scene=='hall' else '#slidesOpen')
            p.click('#startHall' if scene=='hall' else '#runSlides')
        p.keyboard.press('Alt+l')
        with p.expect_popup() as popup:
            p.click('[data-guest-pop]')
        r=popup.value
        r.on('pageerror',lambda exc:self.errors.append(str(exc)))
        r.set_default_timeout(8000)
        r.wait_for_selector('.lgPanel')
        if synthetic:
            # Never ask the runner to share a real display. Publish a generated, moving signal.
            r.evaluate("""()=>{
             window.surface='browser'
             window.acquire=async options=>{
              window.requested=options
              const canvas=window.feed=document.createElement('canvas')
              canvas.width=640;canvas.height=360
              const ctx=canvas.getContext('2d')
              const media=window.stream=canvas.captureStream(20)
              const track=window.source=media.getVideoTracks()[0]
              const timer=setInterval(()=>{
               if(track.readyState!=='live'){clearInterval(timer);return}
               ctx.fillStyle='#005f63';ctx.fillRect(0,0,640,360)
               ctx.fillStyle='#ffae50';ctx.fillRect(0,0,96,360);ctx.fillRect(Date.now()/5%600,98,25,25)
              },50)
              track.getSettings=()=>({displaySurface:window.surface,frameRate:20})
              track.getCaptureHandle=()=>window.handle?{handle:window.handle}:null
              if(options.audio){
               const ac=window.ac=new AudioContext()
               media.addTrack(ac.createMediaStreamDestination().stream.getAudioTracks()[0])
              }
              return media
             }
             navigator.mediaDevices.getDisplayMedia=window.acquire
            }""")
        return r

    def guest_pick(self,r):
        r.click('[data-lg=pick]')
        r.wait_for_selector('.lgPanel[data-phase=preview]')
        self.assertTrue(r.is_disabled('[data-lg=go]'))
        self.assertEqual(self.p.locator('[data-guest-output]').count(),0)

    def guest_air(self,r):
        r.check('[data-lg=checked]')
        r.click('[data-lg=go]')
        self.p.wait_for_selector('[data-guest-output] video')
        self.p.wait_for_function("""()=>document.querySelector('[data-guest-output] video')?.readyState>=2""")

    def test_guest_private_and_formats(self):
        p=self.p
        r=self.guest_desk()
        self.guest_pick(r)
        self.assertTrue(r.evaluate("""()=>requested.audio===false&&requested.monitorTypeSurfaces==='exclude'
         &&requested.surfaceSwitching==='exclude'&&requested.selfBrowserSurface==='exclude'"""))
        r.fill('[data-lg=name]','<svg onload=bad()> Ospite')
        self.assertFalse(p.evaluate("()=>document.body.textContent.includes('bad()')"))
        for fmt in ['orb','wide','tall','pip','full']:
            r.select_option('[data-lg=format]',fmt)
            self.guest_air(r)
            target=p.locator('[data-guest-output]')
            self.assertEqual(target.get_attribute('data-shape'),fmt)
            self.assertEqual(target.locator('b').text_content(),'<svg onload=bad()> Ospite')
            self.assertTrue(target.locator('video').evaluate("v=>v.muted&&!v.srcObject.getAudioTracks().length"))
            rect=target.bounding_box()
            self.assertAlmostEqual(rect['width']/rect['height'],
                {'orb':1,'wide':16/9,'tall':9/16,'pip':16/9,'full':1280/720}[fmt],delta=.02)
            self.assertTrue(r.is_disabled('[data-lg=format]'))
            p.keyboard.press('Escape')
            self.assertEqual(p.locator('[data-guest-output]').count(),0)
            self.assertTrue(r.is_disabled('[data-lg=go]'))
            self.assertTrue(p.is_visible('#slidesView'))
        r.keyboard.press('Alt+x')
        self.assertEqual(r.evaluate('source.readyState'),'ended')
        self.assertEqual(r.input_value('[data-lg=name]'),'')
        self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].media.length"),0)
        self.assertFalse(p.evaluate("async ()=>JSON.stringify(await (await import('./event-store.js')).Nights.list()).includes('bad()')"))

    def test_guest_screen_refusal_and_cancel(self):
        r=self.guest_desk()
        for surface,handle in [('monitor',''),('',''),('browser','stagebrio-projector')]:
            r.evaluate('([a,b])=>{window.surface=a;window.handle=b}',[surface,handle])
            r.click('[data-lg=pick]')
            r.locator('[data-lg=message]').filter(has_text='rifiutata').wait_for()
            self.assertEqual(r.evaluate('source.readyState'),'ended')
            self.assertTrue(r.is_hidden('[data-guest-kill]'))
        r.evaluate("""()=>{navigator.mediaDevices.getDisplayMedia=async()=>{throw new DOMException('secret','NotAllowedError')}}""")
        r.click('[data-lg=pick]')
        self.assertIn('annullata',r.inner_text('[data-lg=message]'))
        self.assertNotIn('secret',r.inner_text('[data-lg=message]'))
        self.assertTrue(r.is_enabled('[data-act=cam-kiss]'))
        r.evaluate("()=>{navigator.mediaDevices.getDisplayMedia=null}")
        r.wait_for_selector('[data-lg=pick]:disabled')
        self.assertTrue(r.is_enabled('[data-lg=source]'))

    def test_guest_late_stream_released(self):
        r=self.guest_desk()
        r.evaluate("""()=>{navigator.mediaDevices.getDisplayMedia=opts=>new Promise(resolve=>{
         window.finishPicker=async()=>resolve(await acquire(opts))
        })}""")
        r.click('[data-lg=pick]')
        self.assertTrue(r.is_disabled('[data-act=cam-video]'))
        r.click('[data-guest-kill]')
        r.evaluate("finishPicker()")
        r.wait_for_function("source.readyState==='ended'")
        self.assertTrue(r.is_enabled('[data-lg=pick]'))
        self.assertTrue(r.is_hidden('[data-lg=studio]'))

    def test_guest_crop_and_controls(self):
        p=self.p
        r=self.guest_desk()
        r.set_viewport_size({'width':390,'height':844})
        self.guest_pick(r)
        r.keyboard.press('Alt+o')
        self.assertEqual(r.input_value('[data-lg=format]'),'wide')
        r.click('[data-lg=edit] summary')
        r.check('[data-lg=checked]')
        for key,value in [('left',15),('right',5),('top',10),('zoom',140),('x',65)]:
            r.eval_on_selector('[data-adjust='+key+']',"""(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}""",value)
        self.assertFalse(r.is_checked('[data-lg=checked]'))
        self.assertTrue(r.evaluate("document.body.scrollWidth<=innerWidth+1"))
        r.check('[data-lg=checked]')
        r.keyboard.press('Alt+Enter')
        p.wait_for_selector('#slidesView[data-guest=wide]')
        bounds="node=>[node.style.width,node.style.left,node.parentElement.style.width,node.parentElement.style.left]"
        crop=p.eval_on_selector('[data-guest-output] video',bounds)
        self.assertEqual(crop,r.eval_on_selector('[data-lg=preview] video',bounds))
        self.assertEqual(crop[0],'125%')
        self.assertEqual(crop[1],'-18.75%')
        p.keyboard.press('Alt+x')
        self.assertEqual(p.locator('[data-guest-output]').count(),0)
        self.assertTrue(r.is_enabled('[data-act=cam-kiss]'))

    def test_guest_audio_and_report(self):
        import json
        p=self.p
        p.add_init_script("""window.Audio=class extends window.Audio {constructor(...a){super(...a);(window.sounds??=[]).push(this)}}""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        r=self.guest_desk()
        r.check('[data-lg=audio]')
        self.guest_pick(r)
        r.fill('[data-lg=name]','PrivateGuest')
        r.check('[data-lg=listen]')
        self.assertTrue(r.eval_on_selector('[data-lg=preview] video','v=>v.muted'))
        self.guest_air(r)
        self.assertFalse(r.eval_on_selector('[data-lg=preview] video','v=>v.muted'))
        p.wait_for_function('Math.abs(sounds.find(a=>a.loop).volume - .35*.18) < .000001')
        self.assertAlmostEqual(p.evaluate('sounds.find(a=>a.loop).volume'),.35*.18)
        r.keyboard.press('Alt+m')
        self.assertTrue(r.eval_on_selector('[data-lg=preview] video','v=>v.muted'))
        r.keyboard.press('Alt+m')
        r.click('[data-inspect] summary')
        with p.expect_download() as save:
            r.click('[data-report]')
        data=json.loads(save.value.path().read_bytes())
        self.assertEqual(data['liveGuest']['state'],'air')
        self.assertNotIn('PrivateGuest',str(data))
        self.assertNotIn('deviceId',str(data))
        r.click('[data-lg=cut]')
        p.wait_for_function('Math.abs(sounds.find(a=>a.loop).volume - .35) < .000001')
        self.assertAlmostEqual(p.evaluate('sounds.find(a=>a.loop).volume'),.35)
        self.assertTrue(r.eval_on_selector('[data-lg=preview] video','v=>v.muted'))
        r.click('[data-lg=stop]')
        self.assertTrue(r.evaluate("stream.getTracks().every(t=>t.readyState==='ended')"))
        r.evaluate("window.surface='window'")
        r.check('[data-lg=audio]')
        self.guest_pick(r)
        self.assertTrue(r.is_hidden('[data-lg=sound]'))
        self.assertEqual(r.evaluate("stream.getAudioTracks()[0].readyState"),'ended')

    def test_guest_loss_and_reconnect(self):
        p=self.p
        r=self.guest_desk()
        for event in ('mute','ended','capturehandlechange','resize'):
            self.guest_pick(r)
            self.guest_air(r)
            if event=='resize':
                r.evaluate("feed.width=480")
            else:
                r.evaluate("event=>source.dispatchEvent(new Event(event))",event)
            p.wait_for_selector('[data-guest-output]',state='detached')
            self.assertEqual(r.evaluate('source.readyState'),'ended')
            self.assertTrue(r.is_enabled('[data-act=cam-video]'))
        self.guest_pick(r)
        self.guest_air(r)
        r.evaluate("""()=>{Object.defineProperty(document,'hidden',{value:true}); document.dispatchEvent(new Event('visibilitychange'))}""")
        self.assertEqual(r.evaluate('source.readyState'),'ended')
        self.assertEqual(p.locator('[data-guest-output]').count(),0)

    def test_guest_camera_and_director_close(self):
        p=self.p
        r=self.guest_desk('hall',synthetic=False)
        r.select_option('[data-lg=source]','camera')
        self.guest_pick(r)
        self.guest_air(r)
        p.wait_for_selector('#orbPane [data-guest-output]')
        self.assertEqual(r.inner_text('[data-cam]'),'Live Guest')
        self.assertEqual(r.inner_text('.mini span'),'Ospite in onda')
        p.evaluate("window.trackFromGuest=document.querySelector('[data-guest-output] video').srcObject.getVideoTracks()[0]")
        r.close()
        p.wait_for_function("trackFromGuest.readyState==='ended'&&!document.querySelector('[data-guest-output]')")
        self.assertTrue(p.is_visible('#hall'))
        p.keyboard.press('r')
        p.wait_for_selector('#desk[open]')
        self.assertTrue(p.is_enabled('#desk [data-act=cam-kiss]'))
        self.assertEqual(p.inner_text('#desk [data-cam]'),'Inattiva')

    def test_guest_search_and_interlocks(self):
        p=self.p
        r=self.guest_desk(None)
        self.assertTrue(r.is_disabled('[data-lg=pick]'))
        r.click('[data-lg=close]')
        r.fill('[data-find] input','whatsapp')
        r.press('[data-find] input','Enter')
        r.wait_for_selector('.lgPanel')
        r.click('[data-act=slides]')
        r.click('[data-choice=go]')
        r.wait_for_selector('[data-lg=pick]:enabled')
        r.check('[data-auto-id=hallKiss]')
        self.guest_pick(r)
        r.locator('[data-due]').filter(has_text='sospese').wait_for()
        for control in ['cam-kiss','cam-video','finale','hall','backTree']:
            self.assertTrue(r.is_disabled('[data-act='+control+']'))
        p.keyboard.press('v')
        p.evaluate("document.getElementById('shootNow').click()")
        self.assertTrue(p.is_hidden('#take'))
        self.guest_air(r)
        r.click('[data-guest-kill]')
        r.locator('[data-due]').filter(has_text='Kiss Cam').wait_for()
        self.assertTrue(p.is_checked('#hallKiss'))

    def test_guest_countdown_priority(self):
        p=self.p
        p.click('#slidesOpen')
        p.check('#countEnabled')
        p.evaluate("""()=>{
         const d=new Date(Date.now()+90000)
         document.getElementById('deadline').value=new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,19)
        }""")
        p.click('#runSlides')
        r=self.guest_desk(None)
        self.guest_pick(r)
        self.guest_air(r)
        p.evaluate("()=>{const now=Date.now();Date.now=()=>now+120000}")
        p.wait_for_selector('#timeUp:visible')
        self.assertEqual(p.locator('[data-guest-output]').count(),0)
        self.assertEqual(r.evaluate('source.readyState'),'ended')
        self.assertTrue(r.is_disabled('[data-lg=pick]'))

    def test_guest_stalled_signal(self):
        p=self.p
        r=self.guest_desk()
        self.guest_pick(r)
        self.guest_air(r)
        p.evaluate("""()=>{
          const el=document.querySelector('[data-guest-output] video')
          el.getVideoPlaybackQuality=()=>({totalVideoFrames:42})
        }""")
        p.locator('[data-guest-output]').wait_for(state='detached',timeout=13000)
        self.assertIn('fermo',r.inner_text('[data-lg=message]'))
        self.assertEqual(r.evaluate('source.readyState'),'ended')
        self.assertTrue(r.is_enabled('[data-act=cam-video]'))

    def test_guest_private_region(self):
        r=self.guest_desk()
        r.evaluate("window.surface='window'")
        r.select_option('[data-lg=source]','window')
        self.guest_pick(r)
        self.assertEqual(r.evaluate('requested.video.displaySurface'),'window')
        r.check('[data-lg=checked]')
        r.click('[data-lg=region]')
        self.assertTrue(r.is_disabled('[data-lg=checked]'))
        r.keyboard.press('Alt+Enter')
        self.assertEqual(self.p.locator('[data-guest-output]').count(),0)
        frame=r.locator('[data-lg=preview]')
        frame.scroll_into_view_if_needed()
        box=frame.bounding_box()
        r.mouse.move(box['x']+box['width']*.45,box['y']+box['height']*.1)
        r.mouse.down()
        r.mouse.move(box['x']+box['width']*.95,box['y']+box['height']*.85)
        r.mouse.up()
        self.assertFalse(r.is_checked('[data-lg=checked]'))
        self.assertGreaterEqual(int(r.input_value('[data-adjust=left]')),44)
        self.guest_air(r)
        self.assertNotEqual(self.p.get_attribute('[data-guest-output]','data-shape'),'raw')
        self.assertEqual(r.eval_on_selector('[data-lg=preview] video','v=>v.style.left'),
                         self.p.eval_on_selector('[data-guest-output] video','v=>v.style.left'))
        r.keyboard.press('Alt+x')
