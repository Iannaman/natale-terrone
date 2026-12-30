"""GamesCases · included by BrowserTests in the source suite and Windows kit."""
from pathlib import Path


class GamesCases:
    def test_p0_desk_game_visibility_and_board_mode(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-tab=scene]')
        p.click('[data-tile=quiz]')
        p.click('[data-group-link=program]')
        self.assertEqual(p.locator('[data-game-toggle]').count(),p.evaluate('async()=>(await import("./show-plan.js")).StagePlan.games.length'))
        p.uncheck('[data-game-toggle=quiz]')
        p.select_option('[data-tombola-mode]','smorfia')
        p.click('[data-config]')
        self.assertEqual(p.locator('[data-tile=quiz],[data-cue-select] option[value=quiz]').count(),0)
        self.assertNotEqual(p.input_value('[data-cue-select]'),'quiz')
        p.click('[data-group-link=program]')
        p.check('[data-game-toggle=quiz]')
        p.click('[data-config]')
        p.wait_for_selector('[data-tile=quiz]')
        p.click('[data-tile=tombola]')
        with p.expect_popup() as pop:
            p.click('[data-cue-go]')
        r=pop.value
        r.set_default_timeout(10000)
        r.click('[data-cue-go]')
        r.click('[data-draw]:enabled')
        p.wait_for_selector('.arStage .smorfiaCard svg')
        n=p.inner_text('.arNumbers .latest')
        self.assertIn(p.evaluate('async n=>(await import("./smorfia.js")).StageSmorfia.name(n)',int(n)),p.inner_text('.smorfiaCard'))
        r.select_option('[data-board-mode]','simple')
        p.wait_for_selector('.smorfiaCard',state='detached')
        self.assertEqual(p.inner_text('.arNumbers .latest'),n)
        r.select_option('[data-board-mode]','smorfia')
        self.assertEqual(p.inner_text('.arNumbers .latest'),n)
        self.assertTrue(p.eval_on_selector('.arStage','e=>e.getBoundingClientRect().bottom<=innerHeight+1'))

    def test_p0_desk_village_private_narrator(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-tab=scene]')
        p.click('[data-tile=lupi]')
        with p.expect_popup() as pop:
            p.click('[data-cue-go]')
        r=pop.value
        r.set_default_timeout(10000)
        r.click('[data-cue-go]')
        r.click('[data-village-start]')
        r.click('[data-village-desk] summary')
        self.assertIn('Lupo',r.inner_text('[data-village-desk] details'))
        self.assertEqual(p.locator('#showScreen [data-village] li').count(),5)
        self.assertNotIn('Lupo',p.inner_text('#showScreen'))
        r.click('[data-village-next]')
        self.assertEqual(p.inner_text('#showScreen h2'),'Notte')
        selects=r.locator('[data-village-desk] select')
        self.assertEqual(selects.count(),2)
        for select in selects.all():
            select.select_option(index=1)
        r.click('[data-village-next]')
        self.assertEqual(p.inner_text('#showScreen h2'),'Discussione')
        self.assertNotIn('Posto 1 ·',p.inner_text('#showScreen'))
        r.click('[data-village-next]')
        self.assertEqual(p.inner_text('#showScreen h2'),'Consiglio')

    def test_plan_birthday_skip_return(self):
        p=self.open_theme('birthday')
        p.set_input_files('#filesPick',Path(__file__).resolve().parents[1]/'dist'/'assets'/'slitta.png')
        r=self.show_desk()
        r.click('[data-show-action=go]')
        p.locator('#showScreen:visible h2').filter(has_text='Benvenuti').wait_for()
        r.click('[data-show-action=next]')
        p.wait_for_selector('#memories img.lit')
        r.select_option('[data-momento]',index=2)
        r.click('[data-show-action=skip]')
        p.locator('#showScreen h2').filter(has_text='Arriva la torta').wait_for()
        r.click('[data-show-action=back]')
        p.wait_for_selector('#memories img.lit')
        self.assertTrue(p.is_hidden('#showScreen'))
        r.select_option('[data-momento]',index=5)
        r.click('[data-show-action=go]')
        p.locator('#showScreen h2').filter(has_text='Tanti auguri').wait_for()
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_plan_games_and_history(self):
        p=self.p
        r=self.show_desk()
        for i,correct in enumerate([1,0,2,1,0]):
            r.locator('[data-show-action=round]').first.click()
            p.locator('#showScreen:visible h2').wait_for()
            buttons=r.locator('[data-show-action=answer]')
            if i==0:
                buttons.first.click()
                self.assertTrue(buttons.first.is_disabled())
                buttons.nth(3).click()
                r.click('[data-show-action=pause]')
                self.assertTrue(buttons.first.is_disabled())
                r.click('[data-show-action=resume]')
            for group in range(3):
                buttons.nth(4*group+correct).click()
            self.assertIn('3 / 3',p.text_content('#showScreen output'))
            self.assertEqual(p.locator('#showScreen .win').count(),0)
            r.click('[data-show-action=close]')
            r.click('[data-show-action=reveal]')
            p.wait_for_selector('#showScreen .win')
            self.assertEqual(p.locator('#showScreen .win').count(),1)
        r.click('[data-show-action=podium]')
        self.assertEqual(p.locator('#showScreen .win').count(),3)
        self.assertIn('5 pt',p.text_content('#showScreen'))
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0]?.show?.history.length===5")
        r.close()
        p.reload()
        p.locator('#join').wait_for()
        r=self.show_desk()
        self.assertIn('5 turni',r.text_content('[data-history] summary'))
        self.assertIn('Verde · 5',r.text_content('[data-pane=show]'))
        r.close()

    def test_plan_poll_mime_and_pause(self):
        p=self.p
        r=self.show_desk()
        r.locator('[data-show-action=round]').nth(1).click()
        r.locator('[data-show-action=answer]').first.click()
        r.click('[data-show-action=slides]')
        p.locator('#slidesView:visible').wait_for()
        self.assertTrue(p.is_hidden('#showScreen'))
        r.click('[data-show-action=resume]')
        self.assertIn('1 / 3',p.text_content('#showScreen output'))
        r.click('[data-show-action=close]')
        r.click('[data-show-action=reveal]')
        r.locator('[data-show-action=round]').nth(2).click()
        self.assertNotIn('Suonare la chitarra',p.inner_text('body'))
        self.assertIn('Suonare la chitarra',r.inner_text('[data-pane=show]'))
        r.locator('[data-show-action=answer]').first.click()
        r.click('[data-show-action=close]')
        r.click('[data-show-action=reveal]')
        p.wait_for_selector('#showScreen .win')
        self.assertIn('Verde · 1',r.text_content('[data-pane=show]'))
        self.assertEqual(p.evaluate('testInputs'),[])
        r.close()

    def test_plan_timer_and_validation(self):
        p=self.p
        r=self.show_desk()
        r.click('[data-edit-plan] summary')
        r.fill('[data-pane=show] [data-duration]','2')
        r.press('[data-pane=show] [data-duration]','Tab')
        r.click('[data-show-action=go]')
        p.locator('#showScreen:visible').wait_for()
        p.locator('#slidesView:visible').wait_for()
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertTrue(p.evaluate("""async ()=>{
          const {StagePlan}=await import('./show-plan.js')
          const s=StagePlan.fresh(StagePlan.setup('neutral'))
          s.steps[0].key='camera'
          try{StagePlan.validate(s,'neutral');return false}catch{return true}
        }"""))
        r.close()

    def open_game(self,r,key):
        if r.is_hidden('[data-pane=scene]'):
            r.click('[data-tab=scene]')
        r.click('[data-tile='+key+']')
        r.click('[data-cue-go]:enabled')
        r.wait_for_selector('[data-game-controls='+key+']')

    def test_p0_desk_game_controls_visible_and_reachable(self):
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.set_viewport_size(dict(width=1024,height=680))
        r.click('[data-layout=simple]')
        for key in self.p.evaluate('async()=>(await import("./show-plan.js")).StagePlan.games'):
            self.open_game(r,key)
            r.wait_for_selector('[data-game-return]')
            r.click('[data-tab=scene]')
            r.click('[data-game-return]')
            self.assertTrue(r.is_visible('[data-game-controls='+key+']'))
            self.assertTrue(r.eval_on_selector('[data-game-controls]',"""e=>{
              const rect=e.getBoundingClientRect(),bar=document.querySelector('.operating').getBoundingClientRect()
              return rect.top>=bar.bottom-2 && rect.top<innerHeight-100
            }"""),key)
        self.open_game(r,'mime')
        r.click('[data-for-air]')
        r.locator('[data-show-action=answer]').nth(1).click()
        r.click('[data-show-action=close]')
        r.click('[data-show-action=reveal]')
        self.p.locator('#showScreen .win').filter(has_text='Passo').wait_for()
        r.close()

    def test_p0_desk_board_awards_persist_and_undo(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        self.open_game(r,'tombola')
        self.assertTrue(r.is_disabled('[data-award="0"]'))
        for _ in range(15):
            r.click('[data-draw]')
        for index in range(5):
            r.fill('[data-award-name]','Vincitore '+str(index))
            r.click(f'[data-award="{index}"]')
        self.assertTrue(r.is_disabled('[data-draw]'))
        r.select_option('[data-board-mode]','smorfia')
        self.assertEqual(p.locator('.arPrizes .awarded').count(),5)
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0]?.show?.board?.manual?.[4]?.[1]==='Vincitore 4'")
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.on('dialog',lambda dialog:dialog.accept())
        self.open_game(r,'tombola')
        self.assertIn('Vincitore 4',p.inner_text('.arPrizes'))
        r.click('[data-award="4"]')
        r.click('[data-draw]:enabled')
        self.assertEqual(p.locator('.arPrizes .awarded').count(),4)
        self.assertEqual(p.locator('.arNumbers .marked,.arNumbers .latest').count(),16)
        r.close()

    def test_p0_desk_village_roster_music_and_restore(self):
        p=self.p
        r=self.show_desk()
        r.set_default_timeout(10000)
        self.open_game(r,'lupi')
        r.select_option('[data-village-count]','8')
        r.click('[data-village-less]')
        self.assertEqual(r.locator('[data-player-name]').count(),7)
        r.fill('[data-player-name="0"]','Anna privata')
        for role in ('seer','medium','mayor'):
            r.check('[data-village-role='+role+']')
        r.click('[data-village-save]')
        r.locator('[data-village-saved]').filter(has_text='salvati').wait_for()
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0]?.show?.villageSetup?.names[0]==='Anna privata'")
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.set_default_timeout(10000)
        r.on('dialog',lambda dialog:dialog.accept())
        self.open_game(r,'lupi')
        self.assertEqual(r.input_value('[data-village-count]'),'7')
        self.assertEqual(r.input_value('[data-player-name="0"]'),'Anna privata')
        r.click('[data-village-start]')
        def playing(phase):
            p.wait_for_function("""phase=>{
             const audio=document.querySelector('#villageAudio')
             return audio?.dataset.phase===phase && !audio.paused && audio.currentTime>0
            }""",arg=phase)
        playing('deal')
        r.click('[data-village-desk] summary')
        for word in ('Anna privata','Veggente','Medium','Sindaco'):
            self.assertIn(word,r.inner_text('[data-village-desk] details'))
            self.assertNotIn(word,p.inner_text('#showScreen'))
        r.click('[data-village-next]')
        playing('night')
        self.assertEqual(r.locator('[data-village-choices] select').count(),3)
        r.uncheck('[data-village-music]')
        self.assertEqual(p.locator('#villageAudio').count(),0)
        r.check('[data-village-music]')
        playing('night')
        r.click('[data-village-next]')
        playing('talk')
        r.click('[data-village-next]')
        playing('vote')
        r.click('[data-village-stop]')
        self.assertEqual(p.locator('#villageAudio').count(),0)
        r.click('[data-village-recovery] summary')
        for i,role in enumerate(['wolf','guard','seer','medium','mayor']):
            r.locator('[data-restore-role]').nth(i).select_option(role)
        r.select_option('[data-restore-phase]','vote')
        r.click('[data-village-restore]')
        playing('vote')
        r.locator('[data-village-choices] select').nth(1).select_option('1')
        r.click('[data-village-next]')
        playing('end')
        self.assertIn('Vince il borgo',p.inner_text('#showScreen'))
        r.click('[data-free]')
        self.assertEqual(p.locator('#villageAudio').count(),0)
        r.close()

    def test_p0_desk_extension_theme_and_round(self):
        # Install two test-only definitions before normal startup. No desk patches.
        p=self.p
        root=Path(__file__).resolve().parents[1]/'dist'
        def extend(name,extra):
            source=(root/(name+'.js')).read_text(encoding='utf-8')
            p.route('**/'+name+'.js*',lambda route:route.fulfill(
                content_type='application/javascript; charset=utf-8',body=source+'\n;'+extra))
        extend('control-protocol',"""StageProtocol.scenes.rapido={name:'Quiz rapido',round:12,points:true,
            engine:'question',start:'Apri lampadina',phone:'Domanda rapida'}""")
        extend('theme-profiles',"""StageProfiles.themes.push({...StageProfiles.themes[0],
            id:'aurora',label:'Aurora',caption:'Una nuova luce',moment:'Inizia la serata',
            colors:{accent:'#86e2ad',soft:'#132649',sky:'#152d39'},steps:'welcome rapido finale'})""")
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        self.open_theme('aurora')
        self.assertEqual(p.input_value('#momentText'),'Inizia la serata')
        self.assertEqual(p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()"),'#86e2ad')
        self.assertIn('Una nuova luce',p.text_content('#head'))
        r=self.show_desk()
        self.assertEqual(r.locator('[data-momento] option').count(),3)
        self.open_game(r,'rapido')
        self.assertIn('12 s',r.inner_text('[data-for-air]'))
        r.click('[data-for-air]')
        p.wait_for_selector('#showScreen [data-clock]')
        r.locator('[data-show-action=answer]').nth(1).click()
        r.click('[data-show-action=close]')
        r.click('[data-show-action=reveal]')
        p.wait_for_selector('#showScreen .win')
        self.wait_saved("""async ()=>{const {Nights}=await import('./event-store.js');return (await Nights.list()).some(row=>
          row.eventTheme==='aurora' && row.show?.history[0]?.kind==='rapido')}""")
        r.close()
        p.reload()
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        self.assertEqual(p.get_attribute('html','data-event-theme'),'aurora')
        r=self.show_desk()
        self.assertIn('Verde · 1',r.text_content('[data-pane=show]'))
        r.close()

    def test_p0_desk_unavailable_model_kept_on_save(self):
        p=self.p
        p.evaluate("""async ()=>localStorage.setItem('stagebrio-models-v1',JSON.stringify([
         {name:'Altro kit',setup:{theme:'assente',steps:[]}},
         {name:'Serata pronta',setup:(await import('./show-plan.js')).StagePlan.setup('birthday')}
        ]))""")
        p.click('#nightHome')
        p.click('#newNight')
        self.assertIn('Serata pronta',p.locator('#nightModel option').all_text_contents())
        self.assertNotIn('Altro kit',p.locator('#nightModel option').all_text_contents())
        p.click('#saveModel')
        p.fill('#modelName','Terzo modello')
        p.click('#modelConfirm')
        p.locator('#nightMessage').filter(has_text='Modello salvato').wait_for()
        self.assertEqual(p.evaluate("JSON.parse(localStorage.getItem('stagebrio-models-v1')).map(m=>m.name)"),
                         ['Altro kit','Serata pronta','Terzo modello'])
