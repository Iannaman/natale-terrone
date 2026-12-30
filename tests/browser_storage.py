"""StorageCases · included by BrowserTests in the source suite and Windows kit."""



class StorageCases:
    def test_stagebrio_diagnostics(self):
        import json
        p=self.p
        self.assertIn('StageBrio',p.title())
        p.keyboard.press('r')
        p.click('#desk [data-inspect] summary')
        p.locator('#desk [data-health=time]').filter(has_text='avvio').wait_for()
        with p.expect_download() as save:
            p.click('#desk [data-report]')
        data=json.loads(save.value.path().read_bytes())
        self.assertGreater(data['startupMs'],0)
        self.assertNotIn('Natale Terrone',str(data))
        self.assertEqual(data['version'],'11.8-beta.1')
        self.assertRegex(data['build'],r'^[a-f0-9]{16}$')
        self.assertEqual(data['build'],p.evaluate("async()=>(await (await fetch('build-manifest.json')).json()).build"))
        self.assertEqual(data['errors'],0)
        with p.expect_popup() as popup:
            p.click('#desk [data-act="pop"]')
        remote=popup.value
        remote.select_option('[data-fast=every]','3')
        remote.uncheck('[data-fast=roll]')
        self.assertEqual(p.input_value('#every'),'3')
        self.assertFalse(p.is_checked('#roll'))
        self.assertEqual(remote.locator('[data-fast]').count(),20)
        remote.close()

    def test_stagebrio_startup_error(self):
        p=self.p
        p.route('**/event-store.js*',lambda route:route.fulfill(content_type='application/javascript',
            body="export const Nights={session:async()=>{throw Error('Archivio in prova')}}"))
        p.reload(wait_until='domcontentloaded')
        p.locator('html[data-stage="error"]').wait_for(state='attached')
        p.locator('#boot').filter(has_text='Avvio non riuscito').wait_for()
        self.assertEqual(p.locator('#join').count(),0)

    def test_home_and_archive(self):
        p = self.p
        p.locator('#join').wait_for()
        p.keyboard.press('r')
        p.locator('#desk[open]').wait_for()
        with p.expect_popup() as popup:
            p.locator('.archiveDesk').click()
        popup.value.locator('#open').wait_for()
        self.assertEqual(popup.value.url, self.base + 'archivio.html')

    def open_theme(self, theme):
        p=self.p
        p.on('dialog',lambda dialog:dialog.accept())
        p.click('#nightHome')
        p.click('#newNight')
        self.assertEqual(p.input_value('#nightTheme'),'neutral')
        p.select_option('#nightTheme',theme)
        p.fill('#nightTitle','Serata con amici')
        p.click('#nightSubmit')
        p.wait_for_url('**/*serata=*')
        p.wait_for_function("document.documentElement.dataset.stage==='ready'")
        self.assertEqual(p.locator('html').get_attribute('data-event-theme'),theme)
        self.assertFalse(p.is_visible('#nightAlert'))
        return p

    def test_theme_birthday_countdown(self):
        p=self.open_theme('birthday')
        self.assertIn('Buon compleanno',p.text_content('#head'))
        self.assertEqual(p.input_value('#wishes'),'Tanti auguri!')
        self.assertEqual(p.input_value('#slideFrameStyle'),'neon')
        self.assertEqual(p.input_value('#momentText'),'Arriva la torta!')
        self.assertNotRegex(p.inner_text('body').lower(),r'natale|sbusto|torroni|regalo')
        p.click('#slidesOpen')
        p.fill('#momentText','Torta <3')
        p.click('#demoDance')
        p.locator('#timeUp:visible').wait_for(timeout=15000)
        self.assertEqual(p.text_content('#timeUp h2'),'Torta <3')
        self.assertEqual(p.locator('#timeUp h2 *').count(),0)

    def test_theme_neutral_draw_and_resume(self):
        p=self.open_theme('neutral')
        self.assertEqual(p.input_value('#slideFrameStyle'),'cinema')
        self.assertEqual(p.locator('#fir').evaluate('el=>getComputedStyle(el).backgroundImage'),'none')
        self.assertFalse(p.is_checked('#winter'))
        p.click('#join')
        p.fill('#names','Anna, Bruno')
        p.click('#add')
        p.click('#start')
        self.assertEqual(p.locator('#chooseMode option').count(),4)
        names=[]
        for _ in range(2):
            p.click('#shake')
            p.locator('#next:enabled').wait_for(timeout=15000)
            self.assertIn('Estrazione',p.text_content('#result small'))
            names.append(p.text_content('#result h1'))
            p.click('#next')
        self.assertEqual(len(set(names)),2)
        p.locator('#summary:visible').wait_for()
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.get(new URL(location.href).searchParams.get('serata'))).game?.finished")
        p.reload()
        p.locator('#map.drawList').wait_for()
        self.assertEqual(p.locator('#map div').count(),2)
        with p.expect_download() as save:
            p.click('#save')
        self.assertEqual(save.value.path().read_text(encoding='utf8').splitlines(),
                         [str(i+1)+'. '+name for i,name in enumerate(names)])

    def test_theme_legacy_chain_backup(self):
        import json
        p=self.p
        p.on('dialog',lambda dialog:dialog.accept())
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        with p.expect_download() as downloaded:
            p.click('#nightExport')
        old=json.loads(downloaded.value.path().read_bytes())
        del old['eventTheme'], old['settings']['eventTheme'], old['settings']['values']['momentText']
        guests=[dict(name=n,present=True,pic='') for n in ('Anna','Bruno','Carla')]
        old['settings']['guests']=guests
        old['settings']['values']['automatic']=False
        old['game']=dict(rosterAll=guests,order=[2,0],step='pair',closing=False,finished=False,demo=False,method='shake')
        p.set_input_files('#nightFile',dict(name='R3.json',mimeType='application/json',buffer=json.dumps(old).encode()))
        p.wait_for_url('**/*serata=*')
        p.locator('#next:enabled').wait_for()
        self.assertEqual(p.locator('html').get_attribute('data-event-theme'),'natale')
        self.assertIn('Carla regala a',p.text_content('#result small'))
        self.assertEqual(p.text_content('#result h1'),'Anna')
        self.assertEqual(p.input_value('#momentText'),'')

    def test_theme_copy_and_unknown_profile(self):
        p=self.open_theme('birthday')
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        p.click('#copyNight')
        self.assertTrue(p.is_disabled('#nightTheme'))
        self.assertEqual(p.input_value('#nightTheme'),'birthday')
        before=p.url
        p.click('#nightSubmit')
        p.wait_for_function('previous=>location.href!==previous',arg=before)
        p.locator('#join').wait_for()
        self.assertEqual(p.locator('html').get_attribute('data-event-theme'),'birthday')
        self.assertEqual(p.input_value('#momentText'),'Arriva la torta!')
        self.assertTrue(p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const copy=JSON.parse(Nights.backup(Nights.create('Festa','2027-01-10','neutral')))
          copy.eventTheme='unknown'
          try{Nights.unpack(copy);return false}catch{return true}
        }"""))

    def test_theme_live_message_isolation(self):
        result=self.p.evaluate("""async ()=>{
          const {StageBrio}=await import('./stagebrio.js')
          const {StageParticipation}=await import('./participation.js')
          const {live,arena}=StageParticipation.create('a')
          for(let i=0;i<60;i++)arena.register('p'+i,'team')
          const round=arena.open(['A','B'],60000)
          const answer={version:1,room:'a',round,type:'answer',choice:'A'}
          const send=patch=>live.submit('p1',{...answer,...patch})
          const denied=[send({type:'camera'}),send({room:'b'}),send({round:0}),send({choice:'C'}),
            send({seat:'p2'}),live.submit('unknown',answer)]
          const accepted=send({}),duplicate=send({}),replace=send({choice:'B'})
          const copy=live.view()
          copy.options.length=0
          return [Object.keys(live).sort(),denied,accepted,duplicate,replace,arena.status().answered,
            live.view().options,Object.keys(copy).sort(),StageBrio.participationStatus()]
        }""")
        self.assertEqual(result,[['submit','view'],['rejected']*6,'accepted','duplicate','rejected',1,
            ['A','B'],['options','phase','remainingMs','room','round','version'],dict(version=1,phase='idle')])

    def test_theme_arena_timing_and_score(self):
        result=self.p.evaluate("""async ()=>{
          const {StageParticipation}=await import('./participation.js')
          let t=0
          const {live,arena}=StageParticipation.create('arena',()=>t)
          arena.register('a','blue');arena.register('b','red')
          const round=arena.open(['yes','no'],1000)
          const message={version:1,room:'arena',round,type:'answer',choice:'yes'}
          live.submit('a',message);t=400;arena.pause();t=7000
          const frozen=live.view().remainingMs,paused=live.submit('b',message)
          arena.resume();t+=600
          const late=live.submit('b',message),closed=live.view()
          const counts=arena.reveal('yes').counts
          let blocked=false
          try{arena.reveal('yes')}catch{blocked=true}
          arena.open(['yes','no'],1000)
          const stale=live.submit('a',message)
          arena.close();arena.reveal()
          return [frozen,paused,late,closed.phase,'counts' in closed,counts,blocked,stale,arena.status().scores]
        }""")
        self.assertEqual(result,[600,'rejected','rejected','closed',False,{'yes':1,'no':0},True,
                                 'rejected',dict(blue=1,red=0)])

    def show_desk(self):
        p=self.p
        p.keyboard.press('r')
        p.click('#desk [data-tab=show]')
        with p.expect_popup() as popup:
            p.click('#desk [data-show-action=detach]')
        r=popup.value
        r.wait_for_selector('[data-show-action=go]')
        return r

    def close_quiz(self, desk):
        desk.locator('[data-show-action=round]').first.click()
        desk.locator('[data-show-action=answer]').nth(1).click()
        desk.click('[data-show-action=close]')
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.get(new URL(location.href).searchParams.get('serata')||localStorage.getItem('nt-11-active')))?.show?.round?.phase==='closed'")

    def test_p0_storage_script_retry(self):
        p=self.p
        attempts=[]
        def delayed(route):
            attempts.append(route.request.url)
            if len(attempts)==1:
                route.abort()
            else:
                route.continue_()
        p.route('**/recovery.js*',delayed)
        p.reload(wait_until='domcontentloaded')
        p.wait_for_function("document.documentElement.dataset.stage==='ready'",timeout=15000)
        self.assertEqual(len(attempts),2)
        self.assertIn('retry=1',attempts[-1])
        self.assertTrue(p.evaluate("async()=>typeof (await (await import('./runtime-services.js')).loadMedia()).CaptureRecovery.stillSaved==='function'"))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_storage_unavailable_blocks_probe(self):
        p=self.p
        self.wait_saved("async ()=>!!(await (await import('./event-store.js')).Nights.list())[0]?.settings")
        original=p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].id")
        p.route('**/recovery.js*',lambda route:route.abort())
        p.reload(wait_until='domcontentloaded')
        p.locator('#boot').filter(has_text='Modulo di salvataggio non disponibile').wait_for()
        self.assertEqual(p.get_attribute('html','data-stage'),'error')
        self.assertEqual(p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');return (await Nights.list()).map(r=>r.id)}"),[original])
        self.open_sala()
        self.assertTrue(p.is_visible('#storageMissing'))
        self.assertTrue(p.is_disabled('#files'))
        self.assertFalse(p.is_disabled('#go'))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_pages_upgrade_from_r3(self):
        # The public site runs under a repository subdirectory, without the kit.
        p=self.p
        self.wait_saved("async ()=>!!(await (await import('./event-store.js')).Nights.list())[0]?.settings")
        event_id=p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const row=(await Nights.list())[0]
          delete row.show;delete row.eventTheme;delete row.settings.eventTheme
          delete row.settings.values.momentText
          row.settings.values.automatic=false
          const guests=['Ada','Bruno','Carla'].map(name=>({name,present:true,pic:''}))
          row.settings.guests=guests
          row.game={rosterAll:guests,order:[2,0],step:'pair',closing:false,finished:false,demo:false,method:'shake'}
          return (await Nights.write(row)).id
        }""")
        prefix=self.base+'natale-terrone/'
        p.goto(prefix,wait_until='domcontentloaded')
        p.wait_for_selector('#next:enabled',timeout=15000)
        self.assertIn('Carla regala a',p.text_content('#result small'))
        self.assertEqual(p.text_content('#result h1'),'Ada')
        self.assertEqual(p.get_attribute('html','data-event-theme'),'natale')
        self.assertTrue(p.evaluate("base=>[...document.scripts].filter(n=>n.src).every(n=>n.src.startsWith(base))",prefix))
        self.assertEqual(p.evaluate("async id=>(await (await import('./event-store.js')).Nights.get(id)).game.order",event_id),[2,0])
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_rescue_bad_plan_preserves_original(self):
        import json
        p=self.open_theme('birthday')
        self.wait_saved("async ()=>!!(await (await import('./event-store.js')).Nights.get(localStorage.getItem('nt-11-active')))?.settings")
        source=p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const row=await Nights.get(localStorage.getItem('nt-11-active'))
          row.settings.guests=[{name:'Ada',pic:'',present:true},{name:'Bruno',pic:'',present:true}]
          row.settings.values.hallKiss=true
          row.show.steps[0].key='missing-scene'
          row.media.push({name:'foto.jpg',bytes:5,verified:true,favorite:true})
          const root=await navigator.storage.getDirectory()
          await Nights.link(row.id,root)
          await CaptureRecovery.stage(row.id,'pending.jpg',new Blob(['local']))
          return (await Nights.write(row)).id
        }""")
        p.reload()
        p.wait_for_selector('html[data-stage="ready"]')
        p.click('#nightHome')
        p.wait_for_selector('#nights[open]:not([aria-busy])')
        self.assertTrue(p.is_disabled('#editNight'))
        self.assertIn('Scaletta non leggibile',p.inner_text('#nightRescue'))
        with p.expect_download() as save:
            p.click('#nightExport')
        backup=json.loads(save.value.path().read_bytes())
        self.assertEqual(backup['show']['steps'][0]['key'],'missing-scene')
        previous=p.url
        p.click('#recoverNight')
        p.wait_for_function('previous=>location.href!==previous',arg=previous)
        p.wait_for_selector('#join')
        state=p.evaluate("""async id=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const before=await Nights.get(id),copy=await Nights.get(localStorage.getItem('nt-11-active'))
          return [before.show.steps[0].key,before.settings.values.hallKiss,
           copy.show.steps[0].key,copy.recovered,copy.eventTheme,copy.settings.guests.length,
           copy.settings.values.hallKiss,copy.media[0].verified,!!await Nights.directory(copy.id),
           (await CaptureRecovery.pending(id)).length,(await CaptureRecovery.pending(copy.id)).length]
        }""",source)
        self.assertEqual(state,['missing-scene',True,'welcome',True,'birthday',2,False,False,False,1,0])
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_rescue_conflicting_round(self):
        p=self.p
        r=self.show_desk()
        self.close_quiz(r)
        source=p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const row=(await Nights.list())[0]
          row.title='Regia principale';row.show.round.answers[0]=0
          return (await Nights.write(row)).id
        }""")
        r.click('[data-show-action=reveal]')
        r.locator('[data-pane=show] [data-note]').filter(has_text='Esito sospeso').wait_for()
        p.evaluate("document.body.className='play'")
        self.assertTrue(p.is_hidden('#nightAlert'))
        p.evaluate("document.body.className=''")
        r.close()
        p.wait_for_selector('#showScreen',state='hidden')
        p.click('#nightHome')
        p.wait_for_selector('#nights[open]:not([aria-busy])')
        p.click('#recoverNight')
        p.wait_for_url('**/*serata=*')
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.click('[data-show-action=return-round]')
        r.click('[data-show-action=reveal]')
        p.wait_for_selector('#showScreen .win')
        state=p.evaluate("""async id=>{
          const {StagePlan}=await import('./show-plan.js')
          const {Nights}=await import('./event-store.js')
          const original=await Nights.get(id),copy=await Nights.get(localStorage.getItem('nt-11-active'))
          return [original.title,original.show.round.answers[0],original.show.history.length,
             copy.show.round.answers[0],copy.show.history.length,StagePlan.scores(copy.show)]
        }""",source)
        self.assertEqual(state,['Regia principale',0,0,1,1,[1,0,0]])
        r.close()

    def test_p0_cleanup_rechecks_disk_and_restages(self):
        p=self.p
        p.on('dialog',lambda d:d.accept())
        self.wait_saved("async ()=>!!(await (await import('./event-store.js')).Nights.list())[0]?.settings")
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const row=(await Nights.list())[0],root=await navigator.storage.getDirectory()
          const dir=await root.getDirectoryHandle('Foto',{create:true})
          await Nights.link(row.id,dir)
          for(const name of ['good.jpg','absent.jpg','changed.jpg'])
            await CaptureRecovery.stage(row.id,name,new Blob(['demo']))
        }""")
        p.reload()
        p.wait_for_function("document.querySelector('.whereSave').textContent.includes('Foto')")
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Copie nel browser: 3').wait_for()
        p.click('#desk [data-act="media"]')
        p.click('#retryMedia')
        p.locator('#mediaReport').filter(has_text='Verificate su disco: 3').wait_for()
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const dir=await Nights.directory((await Nights.list())[0].id)
          await dir.removeEntry('absent.jpg')
          const out=await (await dir.getFileHandle('changed.jpg')).createWritable()
          await out.write(new Blob(['xxxx']));await out.close()
        }""")
        p.click('#freeMedia')
        p.locator('#mediaReport').filter(has_text='Copie liberate: 1 · Conservate: 2').wait_for()
        self.assertEqual(p.locator('#savedTakes a').count(),2)
        self.assertTrue(p.is_disabled('#freeMedia'))
        result=p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const row=(await Nights.list())[0],dir=await Nights.directory(row.id)
          const staged=await CaptureRecovery.pending(row.id)
          return [row.media.filter(m=>m.verified).map(m=>m.name),await Promise.all(staged.map(async m=>[m.name,await m.blob.text()])),
           await (await (await dir.getFileHandle('changed.jpg')).getFile()).text()]
        }""")
        self.assertEqual(result,[['good.jpg'],[['absent.jpg','demo'],['changed.jpg','demo']],'xxxx'])
        p.reload()
        p.wait_for_selector('#join')
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Copie nel browser: 2').wait_for()

    def test_p0_arena_full_retry_and_private_backup(self):
        import json
        p=self.p
        r=self.show_desk()
        self.close_quiz(r)
        p.evaluate("""()=>{
          const tx=IDBDatabase.prototype.transaction
          IDBDatabase.prototype.transaction=function(store,mode,...args){
            if(store==='events'&&mode==='readwrite'&&!window.allowArena)
              throw new DOMException('Full','QuotaExceededError')
            return tx.call(this,store,mode,...args)
          }
        }""")
        r.click('[data-show-action=reveal]')
        r.locator('[data-pane=show] [data-note]').filter(has_text='Esito sospeso').wait_for()
        self.assertTrue(p.is_hidden('#nightAlert'))
        self.assertFalse(p.is_visible('#showScreen .win'))
        self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].show.history"),[])
        with p.expect_download() as save:
            r.click('[data-show-action=backup]')
        state=json.loads(save.value.path().read_bytes())['show']
        self.assertEqual(state['round']['answers'],[1,None,None])
        self.assertEqual(state['round']['phase'],'closed')
        self.assertEqual(state['history'],[])
        p.evaluate('window.allowArena=true')
        r.evaluate("""()=>{const b=document.querySelector('[data-show-action=reveal]');b.click();b.click()}""")
        p.wait_for_selector('#showScreen .win')
        self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].show.history.length"),1)
        self.assertIn('Verde · 1',r.text_content('[data-pane=show]'))
        r.close()

    def test_p0_arena_stale_tab_never_reveals(self):
        p=self.p
        r=self.show_desk()
        self.close_quiz(r)
        p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');const row=(await Nights.list())[0];row.title='Altra regia';await Nights.write(row)}")
        r.click('[data-show-action=reveal]')
        r.locator('[data-pane=show] [data-note]').filter(has_text='Esito sospeso').wait_for()
        r.locator('[data-storage]').filter(has_text='altra scheda').wait_for(state='attached')
        self.assertTrue(p.is_hidden('#nightAlert'))
        self.assertEqual(p.locator('#showScreen .win').count(),0)
        self.assertEqual(p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');const row=(await Nights.list())[0];return [row.title,row.show.history.length]}"),['Altra regia',0])
        r.close()

    def test_p0_arena_midnight_reopen(self):
        from datetime import datetime, timezone
        p=self.p
        p.clock.set_fixed_time(datetime(2026,12,25,22,59,50,tzinfo=timezone.utc))
        p=self.open_theme('birthday')
        r=self.show_desk()
        self.close_quiz(r)
        before=p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');const row=await Nights.get(new URL(location.href).searchParams.get('serata'));return [row.id,row.day]}")
        p.clock.set_fixed_time(datetime(2026,12,25,23,0,10,tzinfo=timezone.utc))
        self.assertEqual(p.evaluate('new Date().getHours()'),0)
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        r.click('[data-show-action=return-round]')
        p.wait_for_selector('#showScreen:visible h2')
        r.click('[data-show-action=reveal]')
        p.wait_for_selector('#showScreen .win')
        self.assertEqual(p.evaluate("async id=>{const {Nights}=await import('./event-store.js');const row=await Nights.get(id);return [row.id,row.day,row.show.history.length]}",before[0]),[*before,1])
        r.close()
        p.reload()
        p.wait_for_selector('#join')
        r=self.show_desk()
        self.assertEqual(r.eval_on_selector('[data-domanda]','s=>s.selectedIndex'),1)
        self.assertIn('Verde · 1',r.text_content('[data-pane=show]'))
        r.close()

    def test_p0_quota_pause_and_resume(self):
        p=self.p
        p.evaluate("""()=>{
          navigator.storage.estimate=async()=>({quota:200*1048576,usage:175*1048576})
          const delay=document.getElementById('hallDelay')
          delay.add(new Option('Test','-1'));delay.value='-1'
          document.getElementById('hallKiss').checked=true
          document.getElementById('rest').value='0'
          document.getElementById('photoSec').value='10'
        }""")
        p.keyboard.press('r')
        p.click('#desk [data-inspect] summary')
        p.click('#desk [data-capacity]')
        p.locator('[data-health=reserve]').filter(has_text='25 MiB').wait_for()
        p.locator('[data-recovery]').filter(has_text='Spazio browser ridotto').wait_for()
        p.keyboard.press('Escape')
        p.click('#slidesOpen')
        p.click('#runSlides')
        p.wait_for_timeout(1450)
        self.assertEqual(p.evaluate('testInputs'),[])
        p.keyboard.press('r')
        p.evaluate("navigator.storage.estimate=async()=>({quota:512*1048576,usage:0})")
        p.click('#desk [data-capacity]')
        p.locator('[data-health=reserve]').filter(has_text='512 MiB').wait_for(state='attached')
        p.keyboard.press('Escape')
        p.wait_for_function('testInputs.some(i=>i.camera)')
        p.click('#abortTake')

    def test_p0_revoked_folder_without_prompt(self):
        p=self.p
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const root=await navigator.storage.getDirectory()
          const dir=await root.getDirectoryHandle('Riservato',{create:true})
          await Nights.link((await Nights.list())[0].id,dir)
        }""")
        p.reload()
        p.wait_for_function("document.querySelector('.whereSave').textContent.includes('Riservato')")
        p.evaluate("""()=>{
          window.requests=0
          FileSystemDirectoryHandle.prototype.requestPermission=async()=>{requests++;return 'granted'}
          FileSystemDirectoryHandle.prototype.queryPermission=async()=>'denied'
          navigator.storage.estimate=async()=>{throw Error('n/d')}
        }""")
        p.keyboard.press('r')
        p.click('#desk [data-inspect] summary')
        p.click('#desk [data-capacity]')
        p.locator('[data-recovery]').filter(has_text='Accesso alla cartella sospeso').wait_for()
        self.assertEqual(p.text_content('[data-health=reserve]'),'Non disponibile')
        self.assertEqual(p.evaluate('requests'),0)
        self.assertNotIn('Riservato',p.text_content('#desk [data-source]'))
        with p.expect_download() as save:
            p.click('#desk [data-report]')
        import json
        raw=save.value.path().read_bytes()
        self.assertNotIn(b'Riservato',raw)
        data=json.loads(raw)
        self.assertTrue(data['storageWarning'])
        self.assertFalse(data['folderSelected'])
        self.assertIsNone(data['availableMiB'])

    def test_p0_blackout_stops_independent_camera(self):
        p=self.p
        p.click('#slidesOpen')
        p.evaluate("""()=>{
          document.getElementById('videoSec').value='1'
          const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
          navigator.mediaDevices.getUserMedia=async opts=>window.activeStream=await get(opts)
        }""")
        p.click('#runSlides')
        p.click('#manualVideo')
        p.wait_for_selector('#take.red')
        p.keyboard.press('Alt+b')
        p.wait_for_selector('[data-blackout]:visible')
        self.assertTrue(p.is_hidden('#take'))
        self.assertTrue(p.evaluate("activeStream.getTracks().every(t=>t.readyState==='ended')"))
        p.keyboard.press('Alt+b')
        self.assertTrue(p.is_hidden('[data-blackout]'))
        self.assertFalse(p.is_visible('#take'))
        self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].media.length"),0)

    def test_p0_completed_movie_survives_blackout(self):
        p=self.p
        p.click('#slidesOpen')
        p.evaluate("""()=>{
          document.getElementById('videoSec').value='1'
          const length=document.getElementById('duration')
          length.add(new Option('Breve','2'));length.value='2'
          window.MediaRecorder=class extends MediaRecorder{
            set onstop(listener){super.onstop=()=>{window.deliverClip=listener}}
          }
        }""")
        p.click('#runSlides')
        p.click('#manualVideo')
        p.wait_for_function('!!window.deliverClip',timeout=20000)
        p.keyboard.press('Alt+b')
        p.wait_for_selector('[data-blackout]:visible')
        with p.expect_download() as video:
            p.evaluate('()=>{deliverClip();deliverClip()}')
        self.assertGreater(video.value.path().stat().st_size,100)
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0].media.length===1")
        self.assertEqual(p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia();return (await CaptureRecovery.pending((await Nights.list())[0].id)).length}"),1)
        self.assertEqual(p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia();return CaptureRecovery.fragments.keys((await Nights.list())[0].id)}"),[])

    def test_p0_fragments_survive_lost_recorder_and_stay_private(self):
        """Close a recorder's page before onstop. Its Web Lock must die with it."""
        import zipfile
        p=self.p
        self.wait_saved("async ()=>!!(await (await import('./event-store.js')).Nights.list())[0]?.settings")
        event_id=p.evaluate("localStorage.getItem('nt-11-active')")
        # No camera or visibility listener in this isolated writer. Simulate a
        # terminated producer without relying on process-crash timing in CI.
        writer=self.context.new_page()
        writer.goto(self.base+'archivio.html')
        writer.evaluate("""async id=>{
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const {RecordingJournal}=await import('./recording-journal.js')
          const storage=CaptureRecovery.fragments
          const journal=RecordingJournal.create({id,storage,locks:navigator.locks,warn:console.warn})
          window.interrupted=journal.begin()
          interrupted.append(new Blob(['header']),'video/webm')
          interrupted.append(new Blob(['-middle']),'video/webm')
        }""",event_id)
        writer.wait_for_function("""async id=>{
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const s=CaptureRecovery.fragments
          const [key]=await s.keys(id)
          return !!key&&(await s.read(id,key)).length===2
        }""",arg=event_id,timeout=10000)
        self.assertEqual(p.evaluate("""async id=>{
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const {RecordingJournal}=await import('./recording-journal.js')
          const storage=CaptureRecovery.fragments
          const reader=RecordingJournal.create({id,storage,locks:navigator.locks})
          return [(await reader.restore()).length,(await CaptureRecovery.pending(id)).length]
        }""",event_id),[0,0])
        writer.close()
        p.reload()
        p.wait_for_selector('#savedAtHome:not([hidden])',state='attached')
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Video interrotti: 1').wait_for()
        self.assertTrue(p.is_disabled('#desk [data-act="replay"]'))
        self.assertIn('1 parzial',p.text_content('#desk [data-diag]'))
        p.click('#desk [data-act="media"]')
        p.wait_for_selector('#partialMedia')
        self.assertEqual(p.locator('#savedTakes a').count(),0)
        self.assertTrue(p.is_hidden('#retryMedia'))
        self.assertTrue(p.is_disabled('#freeMedia'))
        with p.expect_download() as save:
            p.click('#partialTakes a')
        self.assertEqual(save.value.path().read_bytes(),b'header-middle')
        self.assertTrue(save.value.suggested_filename.startswith('StageBrio-Parziale-'))
        with p.expect_download() as album:
            p.click('#zipMedia')
        with zipfile.ZipFile(album.value.path()) as z:
            self.assertEqual(z.read(save.value.suggested_filename),b'header-middle')
        self.assertEqual(p.evaluate("""async id=>{
          const {Nights}=await import('./event-store.js')
          const row=await Nights.get(id)
          return [row.media.length,JSON.parse(Nights.backup(row)).media.length]
        }""",event_id),[0,0])
        p.once('dialog',lambda dialog:dialog.accept())
        p.click('#clearPartials')
        p.wait_for_selector('#partialMedia',state='hidden')
        self.assertEqual(p.evaluate('async id=>(await (await import("./runtime-services.js")).loadMedia()).CaptureRecovery.fragments.keys(id)',event_id),[])

    def test_p0_fragments_promote_atomically_and_isolate_events(self):
        p=self.p
        result=p.evaluate("""async ()=>{
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const log=CaptureRecovery.fragments,blob=new Blob(['chunk'])
          for(const id of ['one','two']){
            await log.append(id,'a',{seq:0,blob})
            await log.append(id,'b',{seq:0,blob})
          }
          await CaptureRecovery.stage('one','done.webm',new Blob(['original']))
          let failed=false
          try{await CaptureRecovery.stage('one','done.webm',blob,'a')}catch{failed=true}
          const before=await log.keys('one')
          await CaptureRecovery.stage('one','new.webm',blob,'a')
          const stage=await CaptureRecovery.pending('one')
          const after=await log.keys('one')
          await CaptureRecovery.remove('one',['new.webm'],['b'])
          return [failed,before,after,await log.keys('one'),await log.keys('two'),
                  stage.map(m=>m.name),await stage[0].blob.text(),(await CaptureRecovery.pending('one')).length]
        }""")
        self.assertEqual(result,[True,['a','b'],['b'],[],['a','b'],['done.webm','new.webm'],'original',1])

    def test_p0_fragments_cancel_real_recorder_removes_local_bytes(self):
        p=self.p
        p.click('#slidesOpen')
        p.evaluate("""()=>{
          document.getElementById('videoSec').value='1'
          document.getElementById('duration').value='10'
        }""")
        p.click('#runSlides')
        p.click('#manualVideo')
        p.wait_for_selector('#take.red')
        p.wait_for_function("""async ()=>{
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const id=localStorage.getItem('nt-11-active')
          return (await CaptureRecovery.fragments.keys(id)).length===1
        }""",timeout=9000)
        p.click('#abortTake')
        p.wait_for_function("""async ()=>{
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const id=localStorage.getItem('nt-11-active')
          return !(await CaptureRecovery.fragments.keys(id)).length
        }""")
        self.assertEqual(p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const id=localStorage.getItem('nt-11-active')
          return [(await CaptureRecovery.pending(id)).length,(await Nights.get(id)).media.length]
        }"""),[0,0])
        self.assertTrue(p.is_hidden('#take'))
