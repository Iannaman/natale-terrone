"""DirectorCases · included by BrowserTests in the source suite and Windows kit."""
from pathlib import Path


class DirectorCases:
    def test_plan_hidden_screen_does_not_block_home(self):
        p=self.p
        p.evaluate("""() => {
          document.querySelector('link[href^="style.css"]').disabled=true
        }""")
        try:
            self.assertTrue(p.is_hidden('#showScreen'))
            self.assertEqual(p.eval_on_selector('#showScreen', 'el=>getComputedStyle(el).pointerEvents'), 'none')
        finally:
            p.evaluate("""() => {document.querySelector('link[href^="style.css"]').disabled=false}""")
        p.click('#nightHome')
        p.wait_for_selector('#nights[open]')

    def test_plan_clean_template(self):
        p=self.open_theme('birthday')
        p.click('#join')
        p.fill('#names','Giulia, Paolo')
        p.click('#add')
        p.click('#doneList')
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        p.click('#saveModel')
        p.fill('#modelName','Serata blu')
        p.click('#modelConfirm')
        p.locator('#nightMessage').filter(has_text='Modello salvato').wait_for()
        settings=p.evaluate("localStorage.getItem('stagebrio-models-v1')")
        for forbidden in ('Giulia','Paolo','Serata con amici','guests','media','history','png','questions'):
            self.assertNotIn(forbidden,settings)
        p.click('#newNight')
        p.select_option('#nightModel',label='Serata blu')
        self.assertEqual(p.input_value('#nightTheme'),'birthday')
        self.assertIn('Quiz',p.text_content('#modelPreview'))
        p.fill('#nightTitle','Compleanno di Giulia')
        before=p.url
        p.click('#nightSubmit')
        p.wait_for_function('previous=>location.href!==previous',arg=before)
        p.locator('#join').wait_for()
        self.wait_saved("async ()=>!!(await (await import('./event-store.js')).Nights.get(new URL(location.href).searchParams.get('serata'))).settings")
        row=p.evaluate("async ()=>(await import('./event-store.js')).Nights.get(new URL(location.href).searchParams.get('serata'))")
        self.assertEqual(row['media'],[])
        self.assertEqual(row['settings']['guests'],[])
        self.assertEqual(row['show']['history'],[])
        self.assertIsNone(row['game'])
        self.assertEqual(len(row['show']['steps']),6)
        self.assertEqual(row['settings']['values']['slideFrameStyle'],'neon')
        self.assertTrue(p.evaluate("async ()=>!(await (await import('./event-store.js')).Nights.directory(new URL(location.href).searchParams.get('serata')))"))
        for key in ['hallKiss','autoGames','autoMovie','countEnabled']:
            self.assertFalse(p.is_checked('#'+key))

    def test_p0_desk_waits_for_controls_before_first_click(self):
        p=self.p
        root=Path(__file__).resolve().parents[1]/'dist'
        # Delay only the wiring of the game desk, independently of network speed.
        delay="""await new Promise(resolve=>{
          document.addEventListener('continue-desk',resolve,{once:true})
          document.documentElement.dataset.waitingForDesk='true'
        })
        """
        p.route('**/show-desk.js*',lambda route:route.fulfill(
            content_type='application/javascript',
            body=delay+(root/'show-desk.js').read_text(encoding='utf-8')))
        p.reload(wait_until='domcontentloaded')
        p.wait_for_function("document.documentElement.dataset.waitingForDesk==='true'")
        self.assertTrue(p.is_visible('#boot'))
        self.assertTrue(p.is_hidden('#deskHome'))
        self.assertTrue(p.is_disabled('#deskHome'))
        p.evaluate("document.dispatchEvent(new Event('continue-desk'))")
        p.click('#deskHome')
        p.wait_for_selector('#desk[open] [data-act=pop]')

    def test_p0_desk_main_archive_and_probe_keep_services_private(self):
        p=self.p
        def private():
            exposed=p.evaluate("""()=>[
                'StageBrio','StageProfiles','StageThemes','StageProtocol','StageParticipation',
                'StageSmorfia','StageVillage','StageArena','StageGames','StageEvolution','StagePlan',
                'Nights','MediaJobs','CaptureRecovery','Gingerbread','EventTitle','StageInputs',
                'MovieRecorder','CrowdRecorder','DrawSession','CameraGames','EventPreferences',
                'RecordingJournal','CaptureArchive','AlbumExport','CapturePanel','SalaMedia'
            ].filter(key=>Object.hasOwn(window,key))""")
            self.assertEqual(exposed,[])
        private()
        p.goto(self.base+'archivio.html')
        p.wait_for_function("typeof document.getElementById('makeNight').onclick==='function'")
        private()
        self.open_sala()
        private()
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_desk_private_modules_and_shadowed_element_ids(self):
        p = self.p
        p.add_init_script("""{
          for(const id of ['join','add','setup','head','actions','opts','listen','phrases','snow','settings','camScene']){
            Object.defineProperty(window,id,{value:null,configurable:true})
          }
        }""")
        p.goto(self.base+'natale-terrone/',wait_until='domcontentloaded')
        p.locator('html[data-stage="ready"]').wait_for(state='attached')
        self.assertTrue(p.evaluate("""()=>{
          const routes=JSON.parse(document.querySelector('script[type="importmap"]').textContent).imports
          const urls=new Set(performance.getEntriesByType('resource').map(e=>e.name))
          return ['director-session','draw-scene','camera-session','show-desk','board-session'].every(name=>{
            const url=new URL(routes['./'+name+'.js'],document.baseURI)
            return url.pathname.startsWith('/natale-terrone/')&&urls.has(url.href)
          })
        }"""))
        self.assertEqual(p.evaluate("""['DirectorUI','BoardSession','StageDevices','StageMixer','LiveGuest',
          'createShowDesk','bindNights','PresentationControls','StageCapture','StageReel',
          'StageEffects','VillageMusic','RemoteDirector','RoundController'].filter(key=>key in window)"""),[])
        p.click('#join')
        p.fill('#names', 'Ada, Luca, Rosa')
        p.click('#add')
        p.click('#doneList')
        p.keyboard.press('r')
        p.locator('#desk[open]').wait_for()
        with p.expect_popup() as popup:
            p.click('#desk [data-act="pop"]')
        remote=popup.value
        remote.select_option('[data-fast=every]', '3')
        self.assertEqual(p.input_value('#every'), '3')
        remote.close()

    def test_p0_desk_home_choices_and_no_device_start(self):
        p=self.p
        p.set_viewport_size(dict(width=1280,height=800))
        p.locator('#launchpad').evaluate('d=>d.open=true')
        p.click('#startNew')
        p.wait_for_selector('#nightForm')
        p.click('#nightClose')
        p.wait_for_selector('#nights[aria-busy]',state='detached')
        p.click('#startResume')
        p.wait_for_selector('#nights[open]')
        self.assertTrue(p.is_hidden('#nightForm'))
        p.click('#nightClose')
        p.click('#startDemo')
        p.wait_for_selector('.sceneChoice[open]')
        p.locator('.sceneChoices button').first.click()
        self.assertEqual(p.evaluate('testInputs'),[])
        p.click('#startCheck')
        p.wait_for_selector('#devices[open]')
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_desk_free_and_resume_from_folded_list(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.click('[data-layout=simple]')
        self.assertTrue(p.is_hidden('#launchpad'))
        r.locator('[data-show-action=round]').first.click()
        r.locator('[data-show-action=answer]').nth(1).click()
        r.click('[data-tab=show]')
        r.wait_for_selector('[data-free]:visible')
        self.assertTrue(p.is_visible('#showScreen'))
        self.assertIn('Quiz',r.inner_text('[data-live-label]'))
        self.assertIn('foto',r.get_attribute('[data-hot=kiss]','title').lower())
        r.click('[data-free]')
        p.wait_for_selector('#showScreen',state='hidden')
        r.click('[data-return]')
        p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
        self.assertTrue(r.is_visible('[data-pane=show]'))
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_p0_desk_navigation_and_quick_rail(self):
        p=self.p
        p.keyboard.press('r')
        p.locator('[data-navigation] button').filter(has_text='Diagnostica').click()
        self.assertTrue(p.is_visible('[data-capacity]'))
        p.click('[data-layout=simple]')
        self.assertTrue(p.is_hidden('[data-navigation]'))
        self.assertEqual(p.locator('.quickRail button:visible').count(),6)
        for key in ['palco','crowd']:
            p.click('[data-layout=simple]')
            p.click('[data-shortcut='+key+']')
            p.wait_for_selector('[data-pane='+key+']')
            self.assertEqual(p.get_attribute('[data-layout=advanced]','aria-pressed'),'true')
        self.assertEqual(p.evaluate('testInputs'),[])
        p.set_viewport_size(dict(width=375,height=800))
        p.click('[data-tab=show]')
        p.click('[data-edit-plan] summary')
        self.assertTrue(p.eval_on_selector('#desk','e=>e.scrollWidth<=e.clientWidth+1'))

    def test_p0_desk_pass_duplicate_star_and_private_name(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.click('[data-edit-plan] summary')
        r.fill('[data-pass-name]','Apertura riservata')
        r.check('[data-pass-star]')
        r.select_option('[data-pass-effect]','wipe')
        r.click('[data-pass-save]')
        r.click('[data-show-action=go]')
        r.click('[data-show-action=duplicate]')
        self.assertEqual(r.locator('[data-step-list] button').count(),7)
        r.fill('[data-pass-name]','Bis riservato')
        r.click('[data-pass-save]')
        self.assertIn('Bis riservato',r.inner_text('[data-show-action=next]'))
        r.click('[data-tab=scene]')
        self.assertEqual(r.locator('[data-pin]').count(),2)
        r.click('[data-pin="1"]')
        self.assertIn('Bis riservato',r.inner_text('[data-cue-source]'))
        self.assertIn('Benvenuti',p.inner_text('#showScreen'))
        r.click('[data-cue-go]')
        self.assertIn('02',r.inner_text('[aria-current=step]'))
        self.assertNotIn('riservat',p.inner_text('body'))
        self.wait_saved("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {show}=await Nights.get(localStorage.getItem('nt-11-active'))
          return show.index===1 && show.steps[1].name==='Bis riservato' && show.steps[0].name==='Apertura riservata'
        }""")
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.click('[data-tab=scene]')
        self.assertIn('Bis riservato',r.inner_text('[data-pins]'))
        r.close()

    def test_p0_desk_pass_media_overrides_and_file_lifetime(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.locator('[data-step-list] button').nth(1).click()
        r.click('[data-edit-plan] summary')
        r.select_option('[data-pass-frame]','neon')
        r.select_option('[data-pass-decor]','hide')
        r.select_option('[data-pass-scroll]','off')
        r.select_option('[data-pass-music]','file')
        r.click('[data-pass-save]')
        self.assertIn('Scegli un brano',r.inner_text('.passHelp'))
        music=Path(__file__).resolve().parents[1]/'dist'/'assets'/'ritornello.mp3'
        r.set_input_files('[data-pass-file]',str(music))
        r.click('[data-pass-save]')
        r.click('[data-show-action=preview]')
        self.assertEqual(r.get_attribute('[data-cue-view]','data-frame'),'neon')
        self.assertTrue(p.is_hidden('#slidesView'))
        # Check the audio element itself. The UI can hide its button while a loop is still playing.
        p.evaluate("""()=>{
          const release=URL.revokeObjectURL
          window.released=[]
          URL.revokeObjectURL=url=>{released.push(url);release.call(URL,url)}
          window.Audio=class extends window.Audio {
            constructor(...args){
              super(...args)
              if(this.src.startsWith('blob:'))window.localTrack={audio:this,url:this.src}
            }
          }
        }""")
        r.click('[data-cue-go]')
        p.wait_for_selector('#slidesView[data-frame=neon][data-hide-mark]')
        self.assertTrue(p.is_hidden('#projectionLogo'))
        r.wait_for_selector('[data-song-toggle]:visible')
        self.assertTrue(p.evaluate("localTrack.audio.loop && !released.includes(localTrack.url)"))
        self.wait_saved("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const row=await Nights.get(localStorage.getItem('nt-11-active'))
          const step=row.show.steps[1]
          return step.scroll==='off' && step.music==='file' && !JSON.stringify(row.show).includes('ritornello')
        }""")
        r.click('[data-free]')
        self.assertFalse(p.locator('#slidesView[data-hide-mark],#slidesView[data-frame=neon]').count())
        r.wait_for_selector('[data-song-toggle]',state='hidden')
        self.assertTrue(p.evaluate("""localTrack.audio.paused && !localTrack.audio.hasAttribute('src')
          && released.filter(url=>url===localTrack.url).length===1"""))
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.click('[data-show-action=preview]')
        self.assertIn('ricollegare',r.inner_text('[data-cue-info]'))
        r.close()

    def test_p0_desk_pass_schema_and_legacy_models(self):
        self.assertTrue(self.p.evaluate("""async ()=>{
          const {StagePlan}=await import('./show-plan.js')
          const s=StagePlan.fresh(StagePlan.setup('neutral'))
          const old=StagePlan.validate(s,'neutral')
          if(JSON.stringify(old.steps)!==JSON.stringify(s.steps))return false
          const v=s.steps[1]
          Object.assign(v,{name:'Cena',star:true,frame:'gala',scroll:'on',effect:'fade',music:'file',decor:'hide'})
          const copy=StagePlan.validate(s,'neutral').steps[1]
          const model=StagePlan.template({show:s}).steps[1]
          if(!copy.star||copy.name!=='Cena'||model.name||model.music||model.frame!=='gala')return false
          for(const [k,bad] of Object.entries({name:'x'.repeat(41),star:'yes',frame:'mine',scroll:true,effect:'bad',music:'url',decor:'path'})){
            const x=structuredClone(s)
            x.steps[1][k]=bad
            try{StagePlan.validate(x,'neutral');return false}catch{}
          }
          return true
        }"""))

    def test_p0_desk_catalog_private_and_explicit_take(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-layout=simple]')
        p.click('[data-tab=scene]')
        self.assertCountEqual(p.locator('[data-tile]').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.tile)'),
                              p.evaluate("async()=>Object.keys((await import('./show-plan.js')).StagePlan.labels).concat('guest','crowd')"))
        p.click('[data-tile=quiz]')
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertNotIn('Quanti minuti',p.inner_text('[data-pane=scene]'))
        with p.expect_popup() as pop:
            p.click('[data-cue-go]')
        r=pop.value
        r.set_default_timeout(10000)
        r.locator('[data-cue-detail]').filter(has_text='Quanti minuti').wait_for()
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertEqual(r.get_attribute('[data-layout=simple]','aria-pressed'),'true')
        r.click('[data-cue-go]')
        p.locator('#showScreen h2').filter(has_text='Quiz').wait_for()
        self.assertFalse(p.locator('#showScreen [data-clock]').count())
        self.assertNotIn('Quanti minuti',p.inner_text('body'))
        r.locator('[data-for-air]').click()
        p.wait_for_selector('#showScreen [data-clock]')
        r.locator('[data-show-action=answer]').first.click()
        r.click('[data-tab=scene]')
        r.click('[data-tile=mime]')
        self.assertTrue(r.is_disabled('[data-cue-go]'))
        self.assertIn('turno',r.inner_text('[data-cue-info]'))
        r.click('[data-cue-add]')
        self.assertIn('Aggiunta in coda',r.inner_text('[data-cue-message]'))
        self.assertIn('1 / 3',p.inner_text('#showScreen output'))
        r.click('[data-tile=moment]')
        r.click('[data-cue-go]')
        r.click('[data-show-action=resume]')
        p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_p0_desk_catalog_order_occurrences_and_quick_cut(self):
        p=self.open_theme('birthday')
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.click('[data-show-action=go]')
        r.click('[data-tab=scene]')
        for key in ('welcome','quiz','podium'):
            r.click('[data-tile='+key+']')
            r.click('[data-cue-add]')
        p.locator('#showScreen h2').filter(has_text='Benvenuti').wait_for()
        r.click('[data-tile=moment]')
        self.assertIn('Arriva la torta',r.inner_text('[data-cue-view]'))
        r.click('[data-cue-go]')
        self.assertIn('Slideshow',r.inner_text('[data-show-action=next]'))
        r.locator('[data-step-list] button').nth(6).click()
        self.assertIn('torta',p.inner_text('#showScreen h2'))
        r.click('[data-show-action=preview]')
        self.assertIn('Passo 7',r.inner_text('[data-cue-source]'))
        r.click('[data-cue-go]')
        self.assertIn('Quiz',r.inner_text('[data-show-action=next]'))
        r.click('[data-show-action=next]')
        self.assertIn('08',r.inner_text('[data-step-list] [aria-current=step]'))
        r.click('[data-tab=scene]')
        r.click('[data-tile=welcome]')
        r.click('[data-cue-go]')
        r.click('[data-show-action=next]')
        self.assertIn('Classifica',p.inner_text('#showScreen h2'))
        self.wait_saved("""async ()=>{
            const {Nights}=await import('./event-store.js')
            const {show}=await Nights.get(localStorage.getItem('nt-11-active'))
            return show.steps.length===9 && show.index===8
        }""")
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        self.assertEqual(r.locator('[data-step-list] button').count(),9)
        self.assertEqual(r.input_value('[data-momento]'),r.locator('[data-momento] option').last.text_content())
        r.close()

    def test_p0_desk_catalog_guards_and_capacity(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.click('[data-tab=scene]')
        for key in ('guest','crowd'):
            r.click('[data-tile='+key+']')
            self.assertTrue(r.is_hidden('[data-cue-add]'))
        r.click('[data-cue-go]')
        r.wait_for_selector('[data-pane=crowd]')
        r.click('[data-tab=scene]')
        r.click('[data-tile=poll]')
        r.click('[data-cue-go]')
        p.locator('#showScreen h2').filter(has_text='Cosa scegliamo').wait_for()
        r.click('[data-tab=scene]')
        r.click('[data-tile=mime]')
        r.click('[data-cue-go]')
        p.locator('#showScreen h2').filter(has_text='Mimo').wait_for()
        r.click('[data-tab=scene]')
        r.click('[data-tile=hall]')
        self.assertTrue(p.is_hidden('#hall'))
        r.keyboard.press('Alt+b')
        r.wait_for_selector('[data-cue-go]:disabled')
        r.keyboard.press('Alt+b')
        r.click('[data-tile=backTree]')
        for i in range(20-r.locator('[data-step-list] button').count()):
            r.click('[data-cue-add]')
        self.assertTrue(r.is_disabled('[data-cue-add]'))
        self.assertEqual(r.locator('[data-step-list] button').count(),20)
        self.assertEqual(p.evaluate('testInputs'),[])
        r.click('[data-cue-go]')
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertTrue(p.is_hidden('#slidesView'))
        self.assertTrue(p.evaluate("document.getElementById('actions').hidden===false"))
        self.assertTrue(r.is_visible('[data-act=nextTurn]'))
        r.close()

    def test_p0_desk_catalog_manual_boundary_and_mobile_width(self):
        p=self.p
        p.set_viewport_size(dict(width=375,height=800))
        p.keyboard.press('r')
        p.click('[data-tab=scene]')
        for key in ('quiz','backTree','guest','hall','finale'):
            p.click('[data-tile='+key+']')
            self.assertTrue(p.eval_on_selector('#desk','e=>e.scrollWidth<=e.clientWidth+1'))
        self.assertEqual(p.evaluate('testInputs'),[])
        self.assertEqual(p.evaluate("async()=>{const {StagePlan}=await import('./show-plan.js');return Object.keys(StagePlan.labels).filter(StagePlan.manual).sort()}"),['backTree','finale','hall'])
        self.assertEqual(p.evaluate("async()=>{const {StagePlan}=await import('./show-plan.js');return StagePlan.mobile.filter(StagePlan.manual)}"),[])
        self.assertTrue(p.evaluate("""async ()=>{
          const {StagePlan}=await import('./show-plan.js')
          const s=StagePlan.fresh(StagePlan.setup('neutral'))
          s.steps.push({key:'backTree',seconds:0})
          const copy=StagePlan.validate(JSON.parse(JSON.stringify(s)),s.theme)
          if(copy.steps.at(-1).key!=='backTree')return false
          for(const k of ['guest','crowd','toString']){
            copy.steps[0].key=k
            try{StagePlan.validate(copy,s.theme);return false}catch{}
          }
          return true
        }"""))

    def test_p0_desk_hold_until_explicit_restart(self):
        p=self.p
        p.click('#slidesOpen')
        p.click('#runSlides')
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.select_option('[data-fast=hallDelay]','-60')
        r.check('[data-auto-id=hallKiss]')
        r.locator('[data-due]').filter(has_text='Kiss Cam tra').wait_for()
        r.click('[data-layout=simple]')
        r.locator('[data-show-action=round]').first.click()
        r.wait_for_selector('[data-automation][data-mode=plan]')
        self.assertTrue(r.is_disabled('[data-auto-resume]'))
        # Simulate a deadline elapsed while the quiz was on air.
        p.evaluate('()=>{const now=Date.now();Date.now=()=>now+180000}')
        r.click('[data-show-action=off]')
        r.wait_for_selector('[data-auto-resume]:enabled')
        self.assertIn('Kiss Cam · Ogni 1 min',r.inner_text('[data-auto-summary]'))
        self.assertTrue(p.is_checked('#hallKiss'))
        self.assertTrue(r.is_enabled('[data-hot=photo]'))
        p.wait_for_timeout(1350)
        self.assertTrue(p.is_hidden('#take'))
        self.assertEqual(p.evaluate('testInputs'),[])
        r.click('[data-auto-resume]')
        import re
        r.locator('[data-due]').filter(has_text=re.compile('Kiss Cam tra (60|5[0-9]) s')).wait_for()
        r.click('[data-quick-pause]')
        r.wait_for_selector('[data-quick-pause]:disabled')
        self.assertTrue(p.is_checked('#hallKiss'))
        r.click('[data-auto-clear]')
        self.assertFalse(p.is_checked('#hallKiss'))
        self.assertTrue(r.is_hidden('[data-automation]'))
        r.close()

    def test_p0_desk_hold_on_close_reload_and_local_resume(self):
        p=self.p
        r=self.show_desk()
        r.click('[data-show-action=slides]')
        r.check('[data-auto-id=autoMovie]')
        r.check('[data-auto-id=autoGames]')
        r.wait_for_selector('[data-automation][data-mode=plan]')
        r.close()
        p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
        self.wait_saved("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const s=(await Nights.get(localStorage.getItem('nt-11-active')))?.settings
          return s?.autoPaused && s.values.autoMovie && s.values.autoGames
        }""")
        p.reload()
        p.click('#slidesOpen')
        p.click('#runSlides')
        p.keyboard.press('r')
        p.wait_for_selector('#desk [data-auto-resume]:enabled')
        for label in ('Video','Sfide'):
            self.assertIn(label,p.inner_text('#desk [data-auto-summary]'))
        p.click('#desk [data-auto-resume]')
        p.wait_for_selector('#desk [data-auto-pause]')
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.get(localStorage.getItem('nt-11-active')))?.settings?.autoPaused===false")
        p.keyboard.press('Alt+0')
        p.wait_for_selector('#desk [data-automation]',state='hidden')
        self.assertFalse(p.is_checked('#autoMovie'))
        self.assertFalse(p.is_checked('#autoGames'))

    def test_p0_desk_hold_festival_queue_and_crowd_consent(self):
        p=self.p
        r=self.festival_desk()
        r.set_input_files('[data-fest-files]',Path(__file__).resolve().parents[1]/'dist/assets/villaggio.png')
        r.check('[data-fest-media-auto]')
        r.click('[data-tab=crowd]')
        r.select_option('[data-crowd-mode]','background')
        r.select_option('[data-fest-crowd-gap]','5')
        r.check('[data-fest-crowd-auto]')
        r.locator('[data-auto-summary]').filter(has_text='video in background').wait_for()
        r.click('[data-tab=show]')
        r.click('[data-show-action=go]')
        r.wait_for_selector('[data-automation][data-mode=plan]')
        p.wait_for_selector('#showScreen')
        r.keyboard.press('Escape')
        r.wait_for_selector('[data-auto-resume]:enabled')
        self.assertIn('Palco',r.inner_text('[data-auto-summary]'))
        self.assertIn('Crowd (senza ripresa)',r.inner_text('[data-auto-summary]'))
        p.wait_for_timeout(5400)
        self.assertTrue(p.is_hidden('#crowdScreen'))
        self.assertFalse(p.locator('#palcoMedia img').count())
        r.click('[data-auto-resume]')
        p.wait_for_timeout(700)
        self.assertTrue(p.is_hidden('#crowdScreen'))
        p.wait_for_selector('#crowdScreen',timeout=9000)
        self.assertTrue(p.is_hidden('#crowdRec'))
        self.assertFalse(p.evaluate('testInputs.some(x=>x.camera)'))
        r.close()

    def test_p0_desk_settings_in_simple_and_return(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-layout=simple]')
        p.click('[data-config]')
        hub=p.locator('#desk [data-hub]')
        self.assertEqual(hub.locator('[data-category]').count(),8)
        self.assertTrue(hub.locator('[data-category=capture][aria-pressed=true]').is_visible())
        self.assertEqual(p.locator('.quickRail button:visible').count(),6)
        self.assertTrue(p.is_hidden('.deskGrid'))
        hub.locator('[data-fast=hallDelay]').select_option('-180')
        self.assertFalse(p.is_checked('#hallKiss'))
        hub.locator('[data-auto-id=hallKiss]').check()
        hub.locator('[data-fast=photoSec]').fill('8')
        hub.locator('[data-fast=photoSec]').press('Tab')
        self.assertEqual(p.input_value('#photoSec'),'8')
        self.assertEqual(p.input_value('#hallDelay'),'-180')
        self.assertTrue(p.is_checked('#hallKiss'))
        hub.locator('[data-option=photoLines]').click()
        p.wait_for_selector('#intervals[open] details[open] #photoLines:focus')
        p.keyboard.press('Escape')
        p.wait_for_selector('#desk[open] [data-option=photoLines]:focus')
        self.assertTrue(p.is_visible('[data-hub] [data-fast=photoSec]'))
        p.keyboard.press('Escape')
        self.assertTrue(hub.is_hidden())
        self.assertTrue(p.is_visible('#desk[open]'))
        self.assertEqual(p.get_attribute('[data-layout=simple]','aria-pressed'),'true')
        self.assertEqual(p.locator('.fastFields [data-fast]').count(),20)
        self.assertTrue(p.is_hidden('#slidesView'))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_desk_settings_browse_and_restore(self):
        p=self.p
        p.set_viewport_size(dict(width=375,height=800))
        p.click('#gear')
        p.click('[data-hub-home]')
        p.wait_for_selector('#desk[open] [data-hub]')
        for key in ['capture','display','devices','branding','program','draw','final','event']:
            p.click('[data-category='+key+']')
            self.assertEqual(p.locator('[data-category][aria-pressed=true]').count(),1)
            self.assertEqual(p.locator('#desk [data-fast]').count(),20)
            self.assertEqual(p.locator('[data-act=settings]').count(),1)
            self.assertTrue(p.eval_on_selector('#desk','e=>e.scrollWidth<=e.clientWidth+1'),key)
        p.click('[data-category=program]')
        self.assertTrue(p.is_disabled('[data-option=clubs]'))
        self.assertIn('usa separa regia',p.inner_text('[data-option=clubs]').casefold())
        p.click('[data-config]')
        p.click('[data-config]')
        self.assertEqual(p.get_attribute('[data-category=program]','aria-pressed'),'true')
        p.click('[data-category=final]')
        p.click('[data-option=deadline]')
        p.wait_for_selector('#slidesConfig[open] #countEnabled:focus')
        self.assertFalse(p.is_checked('#countEnabled'))
        self.assertTrue(p.is_hidden('#slidesView'))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_desk_settings_detached_private(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-layout=simple]')
        p.click('[data-config]')
        with p.expect_popup() as popup:
            p.click('[data-act=pop]')
        r=popup.value
        r.on('pageerror',lambda e:self.errors.append(str(e)))
        r.set_default_timeout(8000)
        r.click('[data-config]')
        r.wait_for_selector('[data-quick]:focus')
        self.assertTrue(r.is_disabled('[data-option=photoLines]'))
        self.assertIn('finestra principale',r.inner_text('[data-option=photoLines]').casefold())
        r.select_option('[data-hub] [data-fast=duration]','20')
        r.fill('[data-hub] [data-fast=videoSec]','7')
        r.press('[data-hub] [data-fast=videoSec]','Tab')
        self.assertEqual(p.input_value('#duration'),'20')
        self.assertEqual(p.input_value('#videoSec'),'7')
        r.click('[data-category=program]')
        r.click('[data-option=clubs]')
        r.wait_for_selector('[data-edit-clubs][open] summary:focus')
        self.assertTrue(r.is_hidden('[data-hub]'))
        r.fill('[data-find] input','torneo')
        r.press('[data-find] input','Enter')
        r.wait_for_selector('[data-cups][open] summary:focus')
        self.assertEqual(p.locator('dialog[open]').count(),0)
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_p0_desk_layout_and_search(self):
        p=self.p
        p.keyboard.press('r')
        p.click('#desk [data-layout=simple]')
        self.assertTrue(p.is_hidden('#desk [data-fast=duration]'))
        self.assertTrue(p.is_visible('#desk [data-hot=photo]'))
        self.assertTrue(p.is_disabled('#desk [data-hot=photo]'))
        self.assertIn('Slideshow',p.inner_text('#desk [data-hint]'))
        search=p.locator('#desk [data-find] input')
        for key in ['scatta','scaletta','quiz']:
            search.fill(key)
            self.assertGreater(p.locator('#desk .matches button:enabled').count(),0)
            search.press('Enter')
        self.assertTrue(p.is_visible('#desk [data-pane=show]'))
        self.assertTrue(p.is_hidden('#desk [data-edit-plan]'))
        p.reload()
        p.click('#deskHome')
        self.assertEqual(p.get_attribute('#desk [data-layout=simple]','aria-pressed'),'true')
        p.click('#desk [data-layout=advanced]')
        p.locator('#desk [data-fast=duration]').wait_for()
        p.click('#desk [data-config]')
        p.wait_for_selector('#desk [data-options]:focus')
        p.click('#desk [data-act=settings]')
        p.wait_for_selector('#settings[open]')

    def test_p0_desk_photo_break_and_return(self):
        p=self.p
        p.evaluate("document.getElementById('photoSec').value='1'")
        r=self.show_desk()
        r.set_viewport_size(dict(width=1024,height=680))
        r.click('[data-layout=simple]')
        r.locator('[data-show-action=round]').first.click()
        r.locator('[data-show-action=answer]').first.click()
        r.locator('[data-scene]').filter(has_text='Quiz').wait_for()
        r.wait_for_selector('[data-hot=photo]:disabled')
        r.click('[data-tab=show]')
        self.assertTrue(p.is_visible('#showScreen'))
        r.click('[data-jump]')
        r.wait_for_selector('[data-hot=photo]:enabled')
        r.evaluate('window.scrollTo(0,document.body.scrollHeight)')
        self.assertLess(r.locator('[data-hot=photo]').bounding_box()['y'],200)
        r.click('[data-hot=photo]')
        p.wait_for_selector('#take[data-kind=photo].printed #previewFrame img')
        self.assertFalse(p.is_visible('#take.scenic'))
        r.keyboard.press('Escape')
        r.click('[data-show-action=resume]')
        p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
        r.click('[data-show-action=off]')
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertTrue(r.is_visible('[data-show-action=resume]'))
        r.close()

    def test_p0_desk_preserve_step_and_timer_hint(self):
        p=self.open_theme('birthday')
        r=self.show_desk()
        p.evaluate("document.getElementById('countEnabled').checked=true")
        r.click('[data-show-action=go]')
        self.assertIn('Countdown',r.inner_text('[data-note]'))
        p.evaluate("document.getElementById('countEnabled').checked=false")
        r.select_option('[data-momento]',index=1)
        r.click('[data-show-action=go]')
        r.click('[data-show-action=podium]')
        r.click('[data-show-action=next]')
        self.assertEqual(p.inner_text('#showScreen h2'),'Quiz')
        r.click('[data-edit-plan] summary')
        r.select_option('[data-momento]',index=0)
        self.assertTrue(r.is_visible('[data-edit-plan][open] [data-show-action=down]'))
        self.assertFalse(r.is_visible('[data-edit-question] input'))
        r.click('[data-show-action=down]')
        r.click('[data-show-action=next]')
        self.assertIn('torta',p.inner_text('#showScreen h2'))
        r.close()

    def test_p0_desk_guest_panel_only_opens_on_request(self):
        p=self.p
        p.on('popup',lambda desk:desk.on('pageerror',lambda e:self.errors.append(str(e))))
        p.click('#slidesOpen')
        p.click('#runSlides')
        for action,expanded in [('[data-act=pop]',False),('[data-guest-pop]',True)]:
            # Start with the local guest instructions expanded in both cases.
            p.keyboard.press('Alt+l')
            p.wait_for_selector('#desk[open] [data-guest-pop]')
            with p.expect_popup() as popup:
                p.click('#desk[open] '+action)
            desk=popup.value
            desk.set_default_timeout(8000)
            panel=desk.locator('.lgPanel')
            panel.wait_for(state='attached')
            self.assertEqual(panel.is_visible(),expanded)
            self.assertEqual(desk.get_attribute('[data-guest-open]','aria-expanded'),str(expanded).lower())
            self.assertEqual(p.evaluate('testInputs'),[])
            self.assertEqual(p.locator('[data-guest-output]').count(),0)
            desk.close()
            p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
            self.assertTrue(p.is_visible('#slidesView'))

    def test_p0_desk_detached_keeps_local_controls_in_original(self):
        p=self.p
        p.on('popup',lambda desk:desk.on('pageerror',lambda e:self.errors.append(str(e))))
        p.click('#deskHome')
        board=p.locator('#desk .console')
        tip=board.locator('[data-tip]').text_content()
        controls=board.evaluate_handle("""box=>{
          const nodes=box.querySelectorAll('[data-act=pop],[data-local]')
          return ()=>box.isConnected && Array.from(nodes).every(el=>box.contains(el))
        }""")
        self.assertGreater(board.locator('[data-local]').count(),0)
        pop=board.locator('[data-act=pop]')
        # Set the local notice in the click itself, after the last periodic refresh.
        pop.evaluate("""button=>button.addEventListener('click',()=>{
          button.closest('.console').querySelector('[data-status]').textContent='Avviso locale'
        },{once:true})""")
        with p.expect_popup() as popup:
            pop.click()
        remote=popup.value
        remote.set_default_timeout(8000)
        copy=remote.locator('.console')
        copy.wait_for()
        self.assertEqual(copy.locator('[data-act=pop],[data-local]').count(),0)
        self.assertIn('finestra principale e premi /',copy.locator('[data-tip]').text_content())
        self.assertEqual(copy.locator('[data-status]').text_content(),'')
        self.assertEqual(board.locator('[data-tip]').text_content(),tip)
        self.assertTrue(controls.evaluate("intact=>intact()"))
        remote.close()
        p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
        p.keyboard.press('r')
        pop.wait_for()
        self.assertTrue(controls.evaluate("intact=>intact()"))

    def test_p0_desk_detached_unreadable_stylesheet(self):
        p=self.p
        p.on('popup',lambda desk:desk.on('pageerror',lambda e:self.errors.append(str(e))))
        p.click('#deskHome')
        # Only the desk sheet is unreadable. The guest rules must still be copied.
        p.evaluate("""() => {
          const sheet=document.getElementById('regiaCSS').sheet
          Object.defineProperty(sheet,'cssRules',{get(){
            throw new DOMException('Cannot read stylesheet','SecurityError')
          }})
        }""")
        with p.expect_popup() as popup:
            p.click('#desk[open] [data-act=pop]')
        desk=popup.value
        desk.set_default_timeout(8000)
        desk.wait_for_function("""() => document.head.querySelector('link[rel=stylesheet]')?.sheet != null""")
        self.assertEqual(desk.locator('html').get_attribute('lang'),'it')
        version=p.locator('[data-app-version]').first.text_content()
        self.assertEqual(desk.title(),f"StageBrio {version} · Regia · {p.input_value('#eventSuffix')}")
        self.assertEqual(desk.evaluate("""() => {
          const source=id=>window.opener.document.getElementById(id)
          const styles=document.head.querySelectorAll('style,link[rel=stylesheet]')
          const guest=Array.from(source('guestCSS').sheet.cssRules,rule=>rule.cssText).join('\\n')
          return {
            count:styles.length,
            desk:styles[0].textContent===source('deskStyle').textContent,
            fallback:styles[1].href===source('regiaCSS').href,
            guest:styles[2].textContent===guest && guest.length>0
          }
        }"""),dict(count=3,desk=True,fallback=True,guest=True))
        desk.close()

    def test_p0_desk_late_pagehide_keeps_new_window_active(self):
        p=self.p
        p.click('#slidesOpen')
        p.click('#runSlides')
        slides=p.wait_for_selector('#slidesView')
        p.on('popup',lambda desk:desk.on('pageerror',lambda e:self.errors.append(str(e))))
        pop=p.locator('#desk[open] [data-act=pop]')
        p.keyboard.press('r')
        # Retain the first window's real handler, without suppressing normal cleanup.
        replay=p.evaluate_handle("""()=>{
          const open=window.open
          let onHide
          window.open=function(...args){
            window.open=open
            const win=open.apply(window,args)
            const listen=win.addEventListener
            win.addEventListener=function(type,fn,options){
              if(type==='pagehide' && options?.once){
                onHide=fn
                delete win.addEventListener
              }
              return listen.call(this,type,fn,options)
            }
            return win
          }
          return ()=>onHide(new PageTransitionEvent('pagehide'))
        }""")
        with p.expect_popup() as first:
            pop.click()
        first.value.locator('[data-quiet]').wait_for(timeout=8000)
        first.value.close()
        p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
        p.keyboard.press('r')
        with p.expect_popup() as second:
            pop.click()
        desk=second.value
        desk.set_default_timeout(8000)
        desk.locator('[data-quiet][aria-pressed=false]').wait_for()
        replay.evaluate('fire=>fire()')
        self.assertTrue(p.evaluate("document.documentElement.classList.contains('separateDirector')"))
        for expected in ('true','false'):
            desk.keyboard.press('Alt+u')
            self.assertEqual(desk.get_attribute('[data-quiet]','aria-pressed'),expected)
        self.assertTrue(slides.is_visible())
        desk.close()
        p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
        p.keyboard.press('r')
        pop.wait_for()
        self.assertTrue(slides.is_visible())

    def test_p0_desk_popup_blocked_then_retry(self):
        p=self.p
        p.click('#slidesOpen')
        p.click('#runSlides')
        slides=p.wait_for_selector('#slidesView')
        interruptions=slides.evaluate_handle("""view=>{
          let changes=0
          const observer=new MutationObserver(records=>{changes+=records.length})
          observer.observe(view,{attributeFilter:['hidden']})
          return ()=>{observer.disconnect();return changes}
        }""")
        popups=[]
        p.on('popup',lambda desk:popups.append(desk))
        p.on('popup',lambda desk:desk.on('pageerror',lambda e:self.errors.append(str(e))))
        p.keyboard.press('r')
        pop=p.locator('#desk[open] [data-act=pop]')
        # Read the notice synchronously before the periodic status refresh.
        result=pop.evaluate("""button=>{
          const open=window.open
          let attempts=0
          try{
            window.open=()=>{attempts++;return null}
            button.click()
            return [attempts,button.closest('.console').querySelector('[data-status]').textContent]
          }finally{window.open=open}
        }""")
        self.assertEqual(result,[1,'Consenti i popup e riprova.'])
        self.assertEqual(popups,[])
        self.assertFalse(p.evaluate("document.documentElement.classList.contains('separateDirector')"))
        self.assertTrue(pop.is_enabled())
        self.assertTrue(slides.is_visible())

        with p.expect_popup() as popup:
            pop.click()
        desk=popup.value
        desk.set_default_timeout(8000)
        desk.locator('[data-quiet][aria-pressed=false]').wait_for()
        for expected in ('true','false'):
            desk.keyboard.press('Alt+u')
            self.assertEqual(desk.get_attribute('[data-quiet]','aria-pressed'),expected)
        desk.close()
        p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
        p.keyboard.press('r')
        pop.wait_for()
        self.assertEqual(popups,[desk])
        self.assertTrue(slides.is_visible())
        self.assertEqual(interruptions.evaluate('read=>read()'),0)

    def test_p0_desk_reopen_detached_slideshow_quiet_shortcut(self):
        p=self.p
        p.click('#slidesOpen')
        p.click('#runSlides')
        # Keep the original node so a reload cannot satisfy a later visibility check.
        slides=p.wait_for_selector('#slidesView')
        p.on('popup',lambda desk:desk.on('pageerror',lambda e:self.errors.append(str(e))))

        def detach():
            p.keyboard.press('r')
            with p.expect_popup() as popup:
                p.click('#desk[open] [data-act=pop]')
            desk=popup.value
            desk.set_default_timeout(8000)
            desk.locator('[data-quiet][aria-pressed=false]').wait_for()
            self.assertTrue(slides.is_visible())
            return desk

        def close(desk):
            desk.close()
            p.wait_for_function("!document.documentElement.classList.contains('separateDirector')")
            self.assertTrue(slides.is_visible())

        # Catch even a brief return to the start screen between Playwright actions.
        interruptions=slides.evaluate_handle("""view=>{
          let changes=0
          const observer=new MutationObserver(records=>{changes+=records.length})
          observer.observe(view,{attributeFilter:['hidden']})
          return ()=>{observer.disconnect();return changes}
        }""")
        desk=detach()
        for cycle in range(1,4):
            close(desk)
            desk=detach()
            for expected in ('true','false'):
                desk.keyboard.press('Alt+u')
                self.assertEqual(desk.get_attribute('[data-quiet]','aria-pressed'),expected,
                                 f'Riapertura {cycle}, silenzio atteso {expected}')
                self.assertTrue(slides.is_visible())
        close(desk)
        self.assertEqual(interruptions.evaluate('read=>read()'),0)

    def test_p0_desk_hotkey_plain_photo(self):
        p=self.p
        r=self.show_desk()
        r.click('[data-show-action=slides]')
        r.wait_for_selector('[data-hot=photo]:enabled')
        # Hold a real fake-device stream until after Esc and the next shortcut.
        p.evaluate("""()=>{
          const md=navigator.mediaDevices,get=md.getUserMedia.bind(md)
          window.photoStreams=[]
          md.getUserMedia=async o=>{
            const s=await get(o)
            photoStreams.push(s)
            await new Promise(resolve=>window.releasePhoto=resolve)
            return s
          }
        }""")
        r.keyboard.press('p')
        p.wait_for_selector('#take[data-kind=photo]:visible')
        p.wait_for_function('photoStreams.length===1')
        r.keyboard.press('Escape')
        p.wait_for_selector('#take',state='hidden')
        r.keyboard.press('c')
        p.wait_for_selector('#take[data-kind=kiss]:visible')
        p.evaluate('releasePhoto()')
        p.wait_for_selector('#take[data-kind=kiss] #cue:visible')
        self.assertEqual(p.evaluate('testInputs.length'),1)
        r.keyboard.press('Escape')
        p.wait_for_selector('#take',state='hidden')
        p.wait_for_function("photoStreams[0].getTracks().every(t=>t.readyState==='ended')")
        # With no successor a late stream must be stopped immediately.
        r.keyboard.press('p')
        p.wait_for_function('photoStreams.length===2')
        r.keyboard.press('Escape')
        p.wait_for_selector('#take',state='hidden')
        p.evaluate('releasePhoto()')
        p.wait_for_function("photoStreams[1].getTracks().every(t=>t.readyState==='ended')")
        self.assertTrue(p.is_hidden('#take'))
        r.close()

    def test_p0_desk_cancel_scene_keeps_plan_and_timer(self):
        p=self.open_theme('birthday')
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.select_option('[data-momento]',index=1)
        r.click('[data-edit-plan] summary')
        r.fill('[data-pane=show] [data-duration]','3')
        r.press('[data-pane=show] [data-duration]','Tab')
        r.click('[data-show-action=go]')
        p.wait_for_selector('#slidesView:visible')
        r.click('[data-act=hall]:enabled')
        r.wait_for_selector('.sceneChoice[open]')
        self.assertTrue(p.is_hidden('.sceneChoice[open]'))
        # Stay in the private prompt longer than the entire programmed step.
        r.wait_for_timeout(3300)
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertTrue(r.is_visible('[data-show-action=manual]'))
        r.locator('.sceneChoices button').first.click()
        self.assertTrue(r.is_visible('[data-free]'))
        p.locator('#showScreen h2').filter(has_text='Quiz').wait_for(timeout=8000)
        r.click('[data-for-air]')
        r.locator('[data-show-action=answer]').nth(1).click()
        r.click('[data-act=stop]:enabled')
        p.wait_for_selector('#showScreen',state='hidden')
        r.click('[data-return]')
        p.locator('#showScreen output').filter(has_text='1 / 3').wait_for()
        r.close()

    def test_p0_desk_blackout_during_draw_intro(self):
        p=self.p
        p.click('#join')
        p.fill('#names','Ada, Bianca, Carlo')
        p.click('#add')
        p.click('#start')
        for mode in ('snowball','cork','shot'):
            p.select_option('#chooseMode',mode)
            p.wait_for_function("async mode=>(await (await import('./event-store.js')).Nights.list())[0]?.game?.method===mode",arg=mode)
            # Pause the projectile in flight so the blackout is independent of CPU speed.
            p.evaluate("""mode=>{
              document.getElementById('squirrel').checked=false
              const button=document.getElementById('shake')
              for(let i=0;i<(mode==='cork'?6:1);i++)button.click()
              if(mode!=='shot'){
                const animation=document.getElementById('missile').getAnimations().find(a=>a instanceof Animation && !a.animationName)
                animation.pause()
                window.projectile=animation
              }
            }""",mode)
            self.assertTrue(p.is_hidden('#actions'))
            p.keyboard.press('Alt+b')
            p.wait_for_selector('[data-blackout]:visible')
            if mode!='shot':
                p.evaluate('window.projectile.finish()')
            p.wait_for_function("!document.getElementById('actions').hidden")
            p.keyboard.press('Alt+b')
            self.assertTrue(p.is_visible('#shake'))
            self.assertEqual(p.input_value('#chooseMode'),mode)
            self.assertEqual(p.locator('#fir .ball').count(),3)
            self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].game.order"),[])
        p.select_option('#chooseMode','snowball')
        p.click('#shake')
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].game.order.length===1")
