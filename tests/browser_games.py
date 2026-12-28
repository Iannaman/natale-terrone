"""GamesCases · included by BrowserTests in the source suite and Windows kit."""
from pathlib import Path


class GamesCases:
    def test_p0_desk_game_visibility_and_board_mode(self):
        p=self.p
        p.keyboard.press('r')
        p.click('[data-tab=scene]')
        p.click('[data-tile=quiz]')
        p.click('[data-group-link=program]')
        self.assertEqual(p.locator('[data-game-toggle]').count(),p.evaluate('StagePlan.games.length'))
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
        self.assertIn(p.evaluate('n=>StageSmorfia.name(n)',int(n)),p.inner_text('.smorfiaCard'))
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
        self.wait_saved("async()=> (await Nights.list())[0]?.show?.history.length===5")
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
        r.click('[data-pane=show] details:first-of-type summary')
        r.fill('[data-pane=show] [data-duration]','2')
        r.press('[data-pane=show] [data-duration]','Tab')
        r.click('[data-show-action=go]')
        p.locator('#showScreen:visible').wait_for()
        p.locator('#slidesView:visible').wait_for()
        self.assertTrue(p.is_hidden('#showScreen'))
        self.assertTrue(p.evaluate("""()=>{
          const s=StagePlan.fresh(StagePlan.setup('neutral'))
          s.steps[0].key='camera'
          try{StagePlan.validate(s,'neutral');return false}catch{return true}
        }"""))
        r.close()
