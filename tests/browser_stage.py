"""StageCases · included by BrowserTests in the source suite and Windows kit."""
from pathlib import Path


class StageCases:
    def test_frame_gallery_and_slides(self):
        p=self.p
        p.click('#slidesOpen')
        p.set_input_files('#filesPick',Path(__file__).resolve().parents[1]/'dist/assets/villaggio.png')
        p.check('#wholePicture')
        p.select_option('#slideFrameStyle','cinema')
        p.click('#runSlides')
        p.wait_for_selector('#memories img.lit')
        p.keyboard.press('r')
        for style,ratio in [('cinema',16/9),('gala',.8),('neon',16/9),('instant',1),
                            ('portrait',9/16),('minimal',4/3),('orb',1)]:
            p.click('#desk [data-frame-choice='+style+']')
            box=p.locator('#crystal').bounding_box()
            self.assertAlmostEqual(box['width']/box['height'],ratio,delta=.015)
            self.assertEqual(p.input_value('#slideFrameStyle'),style)
            self.assertEqual(p.is_visible('#winterVillage'),style=='orb')
            self.assertEqual(p.eval_on_selector('#memories img.lit','e=>getComputedStyle(e).objectFit'),'contain')
        p.uncheck('#desk [data-display-orb]')
        self.assertEqual(p.locator('#crystal').bounding_box()['width'],1280)
        p.click('#desk [data-frame-choice=portrait]')
        self.assertTrue(p.is_checked('#slideOrb'))
        self.assertFalse(p.is_visible('#winterVillage'))

    def test_frame_scene_save_and_upgrade(self):
        p=self.p
        p.wait_for_function('async ()=>(await (await import("./event-store.js")).Nights.list())[0]?.settings?.values')
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const row=(await Nights.list())[0]
          delete row.settings.values.slideFrameStyle
          delete row.settings.values.hallFrameStyle
          row.settings.values.slideOrb=false
          await Nights.write(row)
        }""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        self.assertFalse(p.is_checked('#slideOrb'))
        self.assertEqual(p.input_value('#slideFrameStyle'),'orb')
        self.assertEqual(p.input_value('#hallFrameStyle'),'orb')
        p.keyboard.press('r')
        p.click('#desk [data-frame-choice=gala]')
        p.select_option('#desk [data-scene-target]','hall')
        p.click('#desk [data-frame-choice=neon]')
        self.wait_saved("""async ()=>{const {Nights}=await import('./event-store.js');const v=(await Nights.list())[0].settings.values
          return v.slideFrameStyle==='gala'&&v.hallFrameStyle==='neon'&&v.slideOrb}""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        self.assertEqual(p.input_value('#slideFrameStyle'),'gala')
        self.assertEqual(p.input_value('#hallFrameStyle'),'neon')
        p.keyboard.press('r')
        p.click('#desk [data-tab=scene]')
        p.select_option('#desk [data-cue-select]','hall')
        p.locator('#desk [data-cue-view][data-frame=neon]').wait_for()
        self.assertIn('Neon',p.inner_text('#desk [data-cue-info]'))

    def test_frame_detached_hall_and_movie(self):
        p=self.p
        p.click('#hallOpen')
        p.select_option('#hallFrameStyle','minimal')
        p.evaluate("document.getElementById('videoSec').value='1'")
        p.click('#startHall')
        p.keyboard.press('r')
        with p.expect_popup() as popup:
            p.click('#desk [data-act=pop]')
        r=popup.value
        r.set_default_timeout(10000)
        r.on('pageerror',lambda exc:self.errors.append(str(exc)))
        r.click('[data-frame-choice=neon]')
        p.wait_for_selector('#slidesView[data-frame=neon]')
        r.uncheck('[data-display-orb]')
        self.assertTrue(p.is_hidden('#movieOrb'))
        r.click('[data-frame-choice=portrait]')
        p.wait_for_selector('#movieOrb:visible')
        p.keyboard.press('d')
        p.wait_for_selector('#movieOrb.onAir #orbPane video',timeout=15000)
        box=p.locator('#orbPane').bounding_box()
        self.assertAlmostEqual(box['width']/box['height'],9/16,delta=.02)
        r.wait_for_selector('[data-frame-choice=neon]:disabled')
        p.keyboard.press('Escape')
        p.wait_for_selector('#orbPane video',state='detached')
        r.wait_for_selector('[data-frame-choice=neon]:enabled')
        self.assertEqual(p.input_value('#hallFrameStyle'),'portrait')

    def test_frame_guest_and_small_screen(self):
        p=self.p
        p.click('#slidesOpen')
        p.select_option('#slideFrameStyle','cinema')
        p.click('#runSlides')
        r=self.guest_desk(None)
        self.guest_pick(r)
        self.guest_air(r)
        box=p.locator('[data-guest-output]').bounding_box()
        self.assertAlmostEqual(box['width']/box['height'],1,delta=.02)
        r.keyboard.press('Alt+x')
        p.wait_for_selector('[data-guest-output]',state='detached')
        p.set_viewport_size(dict(width=375,height=800))
        box=p.locator('#crystal').bounding_box()
        self.assertAlmostEqual(box['width']/box['height'],16/9,delta=.02)
        self.assertGreaterEqual(box['x'],0)
        self.assertLessEqual(box['x']+box['width'],375)

    def test_stage_flat_slides_and_title(self):
        p=self.p
        p.click('#slidesOpen')
        p.uncheck('#slideOrb')
        p.click('#runSlides')
        p.wait_for_selector('#slidesView.flatSlides')
        self.assertTrue(p.is_visible('#projectionLogo'))
        self.assertTrue(p.is_hidden('#plinth'))
        self.assertEqual(p.eval_on_selector('#crystal','e=>e.clientWidth'),1280)
        p.keyboard.press('r')
        p.uncheck('#desk [data-display-name]')
        self.assertTrue(p.is_hidden('#projectionLogo'))
        p.check('#desk [data-display-orb]')
        self.assertTrue(p.is_hidden('#plinth span'))
        p.wait_for_function("async ()=>!(await (await import('./event-store.js')).Nights.list())[0].settings.titleStyle.visible.slides")
        p.reload()
        p.click('#hallOpen')
        self.assertTrue(p.is_checked('#orbEnabled'))
        p.click('#startHall')
        p.keyboard.press('r')
        p.click('#desk [data-act=showOrb]')
        p.wait_for_selector('#projectionLogo:visible')
        p.select_option('#desk [data-position]','top')
        p.eval_on_selector('#desk [data-shift=x]',"e=>{e.value=13;e.dispatchEvent(new Event('input'))}")
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.titleStyle.layout?.hall?.x===13")
        p.uncheck('#desk [data-display-name]')
        self.assertTrue(p.is_hidden('#projectionLogo'))

    def test_stage_themes_and_upgrade(self):
        p=self.p
        p.wait_for_function('async ()=>(await (await import("./event-store.js")).Nights.list())[0]?.settings?.titleStyle')
        p.evaluate("""async ()=>{
         const {Nights}=await import('./event-store.js')
         const row=(await Nights.list())[0]
         delete row.settings.values.slideOrb
         await Nights.write(row)
        }""")
        p.reload()
        self.open_logo()
        self.assertTrue(p.is_checked('#slideOrb'))
        for theme in ['gold','ice','laser','sun','cookie']:
            p.select_option('#themeChoice',theme)
            if theme=='cookie':
                self.assertTrue(p.is_visible('#titleSample canvas.biscotto'))
            else:
                self.assertIn('gradient',p.eval_on_selector('#titleSample span','e=>e.style.backgroundImage'))
        p.click('#logoApply')
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.titleStyle.theme==='cookie'")
        p.reload()
        p.wait_for_selector('#head h1 canvas.biscotto')
        self.assertEqual(p.get_attribute('#head h1 canvas.biscotto','aria-label'),'Natale Terrone')

    def test_stage_director_photo_source_and_pointer(self):
        p=self.p
        r=self.guest_desk()
        r.click('[data-lg=close]')
        self.assertEqual(r.get_attribute('[data-act=slides]','aria-pressed'),'true')
        colors=[r.eval_on_selector('[data-act=cam-'+key+']','e=>getComputedStyle(e).backgroundColor') for key in ('video','kiss','dance')]
        self.assertEqual(len(set(colors)),1)
        r.fill('[data-find] input','sorgente foto')
        r.press('[data-find] input','Enter')
        r.wait_for_selector('[data-pick=folder]:focus')
        with r.expect_file_chooser() as picker:
            r.click('[data-pick=files]')
        picker.value.set_files(Path(__file__).resolve().parents[1]/'dist'/'assets'/'slitta.png')
        p.wait_for_selector('#memories img.lit')
        r.locator('[data-photos]').filter(has_text='1 foto').wait_for()
        r.select_option('[data-theme]','gold')
        p.evaluate("document.getElementById('slidesView').classList.add('quiet')")
        self.assertNotEqual(p.eval_on_selector('#slidesView','e=>getComputedStyle(e).cursor'),'none')
        self.assertTrue(p.evaluate("document.documentElement.classList.contains('clean')"))
        r.close()

    def test_stage_permission_check_and_release(self):
        p=self.p
        p.evaluate("""()=>{
          const md=navigator.mediaDevices, real=md.getUserMedia.bind(md)
          window.startupRequests=[]
          md.getUserMedia=async constraints=>{
           startupRequests.push(constraints)
           window.checkStream=await real(constraints)
           return checkStream
          }
        }""")
        for w,h in [(390,820),(580,720),(800,600),(1366,768)]:
            p.set_viewport_size(dict(width=w,height=h))
            p.wait_for_function("""()=>{
              const r=document.getElementById('prepareHome').getBoundingClientRect()
              return r.width>0 && [...document.querySelectorAll('#deskHome,#join,#tryIt')].every(x=>{
                const b=x.getBoundingClientRect()
                return b.right<=r.left||b.left>=r.right||b.bottom<=r.top||b.top>=r.bottom
              })
            }""")
        p.click('#prepareHome')
        self.assertEqual(p.evaluate('startupRequests.length'),0)
        p.click('#allowAV')
        p.locator('#avStatus').filter(has_text='Tracce chiuse').wait_for()
        self.assertEqual(p.evaluate('startupRequests'),[{'video':True,'audio':True}])
        self.assertTrue(p.evaluate("checkStream.getTracks().every(t=>t.readyState==='ended')"))
        p.evaluate("()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('No','NotAllowedError'))}")
        p.click('#allowAV')
        p.locator('#avStatus').filter(has_text='Verifica i permessi').wait_for()
        p.keyboard.press('Escape')
        p.evaluate("()=>{window.retries=0;navigator.mediaDevices.getUserMedia=async()=>{retries++;throw new DOMException('No','NotAllowedError')}}")
        p.click('#hallOpen')
        p.click('#startHall')
        p.locator('#micNote').filter(has_text='Microfono in pausa').wait_for()
        self.assertEqual(p.evaluate('retries'),0)

    def wait_saved(self,predicate):
        # Wait for the actual IndexedDB commit, including the debounce interval.
        import time
        end=time.monotonic()+8
        while not self.p.evaluate(predicate):
            if time.monotonic()>end:
                self.fail('Salvataggio non confermato in IndexedDB')
            self.p.wait_for_timeout(80)
