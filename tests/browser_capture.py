"""CaptureCases · included by BrowserTests in the source suite and Windows kit."""



class CaptureCases:
    def test_recovery_draw_commit_before_reveal(self):
        import json
        p = self.p
        p.click('#join')
        p.fill('#names', 'Ada, Bianca, Carlo')
        p.click('#add')
        p.click('#start')
        p.select_option('#chooseMode', 'shake')
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0]?.game?.step==='ready'")
        p.evaluate("""()=>{
          const original=IDBDatabase.prototype.transaction
          IDBDatabase.prototype.transaction=function(store,mode,...args){
            if (store==='events' && mode==='readwrite' && !window.allowWrite)
              throw new DOMException('Full','QuotaExceededError')
            return original.call(this,store,mode,...args)
          }
        }""")
        p.click('#shake')
        p.locator('#drawHold[open]').wait_for()
        self.assertTrue(p.is_hidden('#result'))
        self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].game.order"), [])
        with p.expect_download() as downloaded:
            p.click('#backupDraw')
        backup=json.loads(downloaded.value.path().read_bytes())
        self.assertEqual(len(backup['game']['order']),1)
        p.evaluate('window.allowWrite=true')
        p.click('#retryDraw')
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].game.order.length===1")
        # Close the tab during the animation, before the next button exists.
        p.close()
        p=self.context.new_page()
        p.goto(self.base)
        p.locator('#next:enabled').wait_for(timeout=10000)
        game=backup['game']
        self.assertEqual(p.locator('#result h1').inner_text(),game['rosterAll'][game['order'][0]]['name'])
        p.click('#next')
        self.assertEqual(p.locator('#fir .ball').count(),2)

    def test_recovery_denied_folder_and_retry_after_restart(self):
        p=self.p
        p.locator('#join').wait_for()
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const root=await navigator.storage.getDirectory()
          const dir=await root.getDirectoryHandle('live',{create:true})
          await Nights.link((await Nights.list())[0].id,dir)
          FileSystemDirectoryHandle.prototype.getFileHandle=async()=>{
            throw new DOMException('Denied','NotAllowedError')
          }
        }""")
        p.click('#nightHome')
        p.click('#reconnect')
        p.locator('#nightMessage').filter(has_text='Cartella ricollegata').wait_for()
        p.click('#nightClose')
        p.click('#slidesOpen')
        p.evaluate("document.getElementById('photoSec').value='1'")
        p.click('#runSlides')
        with p.expect_download(timeout=16000) as captured:
            p.click('#shootNow')
        size=captured.value.path().stat().st_size
        p.wait_for_function("async ()=>(await (await import('./event-store.js')).Nights.list())[0].media.length===1")
        p.keyboard.press('Escape')
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Permesso negato').wait_for()
        p.reload()
        p.click('#nightHome')
        p.click('#reconnect')
        p.locator('#nightMessage').filter(has_text='Cartella ricollegata').wait_for()
        p.click('#nightClose')
        p.keyboard.press('r')
        p.click('#desk [data-act="media"]')
        p.locator('#savedTakes a').filter(has_text='Recuperato').wait_for()
        p.click('#retryMedia')
        p.locator('#mediaReport').filter(has_text='Verificate su disco: 1').wait_for()
        result=p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const row=(await Nights.list())[0],dir=await Nights.directory(row.id)
          const file=await (await dir.getFileHandle(row.media[0].name)).getFile()
          return [file.size,row.media.length,row.media[0].verified,(await CaptureRecovery.pending(row.id)).length]
        }""")
        self.assertEqual(result,[size,1,True,0])

    def test_recovery_disk_full_collision_and_content_check(self):
        p=self.p
        p.locator('#join').wait_for()
        result=p.evaluate("""async ()=>{
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const item={name:'test.webm',blob:new Blob(['abcd'])}
          const dir=await navigator.storage.getDirectory()
          const events=[]
          await CaptureRecovery.write(dir,item)
          await CaptureRecovery.write(dir,item)
          try { await CaptureRecovery.write(dir,{...item,blob:new Blob(['efgh'])}) }
          catch(e){events.push(CaptureRecovery.explain(e))}
          events.push(await (await (await dir.getFileHandle(item.name)).getFile()).text())
          let full=true,aborted=false,content=new Blob([])
          const handle={getFile:async()=>content,createWritable:async()=>({
            write:async()=>{if(full)throw new DOMException('Full','QuotaExceededError')},
            close:async()=>{content=new Blob(['bad!'])},abort:async()=>{aborted=true}
          })}
          const broken={getFileHandle:async(name,opts)=>{
            if(!opts)throw new DOMException('Missing','NotFoundError')
            return handle
          }}
          try{await CaptureRecovery.write(broken,item)}catch(e){events.push(CaptureRecovery.explain(e))}
          events.push(aborted)
          full=false
          try{await CaptureRecovery.write(broken,item)}catch(e){events.push(CaptureRecovery.explain(e))}
          return events
        }""")
        self.assertIn('file diverso',result[0])
        self.assertEqual(result[1],'abcd')
        self.assertIn('Spazio esaurito',result[2])
        self.assertTrue(result[3])
        self.assertIn('non corrisponde',result[4])

    def test_recovery_isolation_and_explicit_cleanup(self):
        p=self.p
        p.on('dialog',lambda d:d.accept())
        p.locator('#join').wait_for()
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const night=(await Nights.list())[0]
          for(const id of [night.id,'other']){
            await CaptureRecovery.stage(id,'test.webm',new Blob(['clip']))
          }
        }""")
        p.reload()
        p.locator('#join').wait_for()
        p.keyboard.press('r')
        p.locator('#desk [data-recovery]').filter(has_text='Copie nel browser: 1').wait_for()
        self.assertTrue(p.is_disabled('#desk [data-act="replay"]'))
        p.click('#desk [data-act="media"]')
        self.assertTrue(p.is_disabled('#freeMedia'))
        p.click('#clearMediaLog')
        p.locator('#savedTakes a').wait_for(state='detached')
        counts=p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const id=(await Nights.list())[0].id
          return [(await CaptureRecovery.pending(id)).length,(await CaptureRecovery.pending('other')).length]
        }""")
        self.assertEqual(counts,[0,1])

    def test_recovery_webcam_disconnect(self):
        p=self.p
        p.click('#slidesOpen')
        p.evaluate("document.getElementById('videoSec').value='1'")
        p.click('#runSlides')
        p.click('#manualVideo')
        p.locator('#take.red').wait_for()
        p.evaluate("""()=>{
          window.tracks=document.querySelector('#take video').srcObject.getTracks()
          tracks.find(t=>t.kind==='video').dispatchEvent(new Event('ended'))
        }""")
        p.locator('#camStatus').filter(has_text='Webcam scollegata').wait_for()
        self.assertTrue(p.evaluate("tracks.every(t=>t.readyState==='ended')"))
        self.assertTrue(p.is_hidden('#take'))
        self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].media.length"),0)
        self.assertEqual(p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia();return (await CaptureRecovery.pending((await Nights.list())[0].id)).length}"),0)

    def test_recovery_backup_on_clean_profile(self):
        import json
        p=self.p
        self.open_logo()
        self.upload_logo()
        p.click('#logoApply')
        p.keyboard.press('Escape')
        p.click('#join')
        p.fill('#names',', '.join('Ospite '+str(i) for i in range(1,21)))
        p.click('#add')
        p.locator('#list input[type=checkbox]').last.uncheck()
        p.click('#start')
        p.select_option('#chooseMode','shake')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        first=p.locator('#result h1').inner_text()
        p.click('#next')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        second=p.locator('#result h1').inner_text()
        p.keyboard.press('r')
        p.click('#nightDesk')
        with p.expect_download() as save:
            p.click('#nightExport')
        data=save.value.path().read_bytes()
        original=json.loads(data)
        ctx=self.browser.new_context(reduced_motion='reduce')
        try:
            q=ctx.new_page()
            q.set_default_timeout(10000)
            q.on('pageerror', lambda e: self.errors.append(str(e)))
            q.on('dialog',lambda d:d.accept())
            q.goto(self.base)
            q.click('#nightHome')
            q.locator('#nights[open]:not([aria-busy])').wait_for()
            q.set_input_files('#nightFile',{'name':'backup.json','mimeType':'application/json','buffer':data})
            q.wait_for_url('**/*serata=*')
            q.locator('#next:enabled').wait_for()
            self.assertIn(first,q.locator('#result small').text_content())
            self.assertEqual(q.locator('#result h1').inner_text(),second)
            row=q.evaluate("async ()=>(await import('./event-store.js')).Nights.get(new URLSearchParams(location.search).get('serata'))")
            self.assertEqual(row['game']['order'],original['game']['order'])
            self.assertEqual(row['settings']['logo'],original['settings']['logo'])
            self.assertEqual(sum(g['present'] for g in row['settings']['guests']),19)
            self.assertIsNone(q.evaluate("async id=>(await import('./event-store.js')).Nights.directory(id)",row['id']))
            q.evaluate("document.getElementById('party').checked=false")
            q.click('#next')
            self.assertEqual(q.locator('#fir .ball').count(),17)
        finally:
            ctx.close()

    def test_director_search_from_both_panels_and_shortcuts(self):
        p=self.p
        p.locator('#join').wait_for()
        p.keyboard.press('/')
        search=p.locator('#desk [data-find] input')
        self.assertTrue(search.evaluate('el=>el===document.activeElement'))
        p.keyboard.type('durata video')
        p.keyboard.press('Enter')
        p.locator('#intervals[open] #duration:focus').wait_for()
        p.select_option('#duration','20')
        p.keyboard.press('Escape')
        p.locator('#desk[open]').wait_for()
        self.assertEqual(p.input_value('#desk [data-fast="duration"]'),'20')
        p.keyboard.press('?')
        p.locator('[data-cheats]:visible').wait_for()
        p.keyboard.press('r')
        p.click('#gear')
        search=p.locator('#settings [data-find] input')
        search.fill('applausometro')
        search.press('ArrowDown')
        p.keyboard.press('Enter')
        p.locator('#settings details[open] #limit:focus').wait_for()
        search.fill('prestazioni')
        p.click('#settings .matches button:enabled')
        p.locator('#devices[open] #fps:focus').wait_for()
        p.keyboard.press('Escape')
        self.assertTrue(p.is_visible('#settings'))
        search.fill('video')
        search.press('Escape')
        self.assertTrue(p.is_visible('#settings'))
        self.assertEqual(search.input_value(),'')
        p.keyboard.press('Escape')
        p.keyboard.press('r')
        p.keyboard.press('s')
        p.locator('#slidesConfig[open]').wait_for()
        p.click('#runSlides')
        p.keyboard.press('r')
        p.click('#desk [data-route="timer"]')
        p.locator('#slidesConfig[open] #countEnabled:focus').wait_for()
        p.keyboard.press('Escape')
        p.locator('#desk[open]').wait_for()
        self.assertTrue(p.is_visible('#slidesView'))

    def test_director_detached_controls_and_projection(self):
        p=self.p
        p.locator('#join').wait_for()
        p.keyboard.press('r')
        with p.expect_popup() as popup:
            p.click('#desk [data-act="pop"]')
        remote=popup.value
        remote.on('pageerror',lambda e:self.errors.append(str(e)))
        remote.set_default_timeout(8000)
        remote.locator('[data-fast="duration"]').wait_for()
        remote.select_option('[data-fast="duration"]','30')
        self.assertEqual(p.input_value('#duration'),'30')
        remote.keyboard.press('Tab')
        remote.locator('[data-find] input').fill('prestazioni')
        remote.locator('[data-find] input').press('Enter')
        remote.locator('[data-fast="fps"]:focus').wait_for()
        remote.select_option('[data-fast="fps"]','24')
        self.assertEqual(p.input_value('#fps'),'24')
        remote.locator('[data-rate]').filter(has_text='24 fps').wait_for()
        remote.check('[data-fast="mirror"]')
        self.assertTrue(p.is_checked('#mirror'))
        self.assertEqual(p.locator('dialog[open]').count(),0)
        remote.click('[data-act="slides"]')
        remote.click('[data-choice="go"]')
        p.locator('#slidesView:visible').wait_for()
        remote.locator('[data-scene]').filter(has_text='Slideshow').wait_for()
        remote.check('[data-auto-id="hallKiss"]')
        self.assertTrue(p.is_checked('#hallKiss'))
        remote.locator('[data-due]').filter(has_text='Kiss Cam').wait_for()
        remote.close()
        p.wait_for_function("!document.documentElement.classList.contains('clean')")
        p.keyboard.press('r')
        p.locator('#desk[open]').wait_for()
        self.assertEqual(p.input_value('#desk [data-fast="fps"]'),'24')

    def test_director_mobile_and_persistence(self):
        p=self.p
        p.set_viewport_size({'width':390,'height':844})
        p.click('#deskHome')
        self.assertTrue(p.eval_on_selector('#desk','el=>el.scrollWidth<=el.clientWidth+1'))
        p.click('#desk [data-route="logo"]')
        p.locator('#logoEditor[open]').wait_for()
        p.click('#logoCancel')
        p.click('#desk [data-act="settings"]')
        p.locator('#settings[open]').wait_for()
        self.assertTrue(p.eval_on_selector('#settings','el=>el.scrollWidth<=el.clientWidth+1'))
        p.click('#settings [data-route="karaoke"]')
        p.locator('#singEnabled:focus').wait_for()
        p.keyboard.press('Escape')
        p.select_option('#desk [data-fast="duration"]','20')
        p.locator('#nightStatus').filter(has_text='Salvata su questo dispositivo').wait_for(state='attached')
        self.assertEqual(p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].settings.values.duration"),'20')
        p.reload()
        p.click('#deskHome')
        self.assertEqual(p.input_value('#desk [data-fast="duration"]'),'20')
        self.assertEqual(p.evaluate("async ()=>Object.hasOwn((await (await import('./event-store.js')).Nights.list())[0].settings.values,'undefined')"),False)

    def test_director_zip_workers_and_fallback(self):
        import zipfile
        p=self.p
        p.locator('#join').wait_for()
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const {CaptureRecovery}=await (await import('./runtime-services.js')).loadMedia()
          const id=(await Nights.list())[0].id
          for(let i=0;i<4;i++)await CaptureRecovery.stage(id,'clip-'+i+'.webm',
            new Blob([new Uint8Array(1024*1024+1).fill(i)]))
        }""")
        p.reload()
        p.click('#deskHome')
        p.click('#desk [data-act="media"]')
        p.locator('#savedTakes a').first.wait_for()
        p.evaluate("""()=>{
          window.started=0
          window.Worker=class extends Worker{constructor(...a){super(...a);window.started++}}
        }""")
        for workers in [True,False]:
            if not workers:
                p.evaluate("window.Worker=undefined")
            with p.expect_download(timeout=16000) as archive:
                p.click('#zipMedia')
            with zipfile.ZipFile(archive.value.path()) as z:
                self.assertIsNone(z.testzip())
                for i in range(4):
                    self.assertEqual(z.read(f'clip-{i}.webm'),bytes([i])*(1024*1024+1))
            if workers:
                self.assertTrue(p.evaluate("started>0 && started<=4"))
            self.assertEqual(p.evaluate("""async ()=>{
             const {MediaJobs}=await import('./media-jobs.js')
             const a=new Blob([new Uint8Array(1024*1024),'a'])
             const b=new Blob([new Uint8Array(1024*1024),'b'])
             return [await MediaJobs.identical(a,a),await MediaJobs.identical(a,b)]
            }"""),[True,False])

    def test_director_effects_and_timer_guard(self):
        p=self.p
        p.locator('#join').wait_for()
        p.keyboard.press('/')
        p.keyboard.type('orario')
        p.keyboard.press('Enter')
        p.locator('#slidesConfig[open] #countEnabled:focus').wait_for()
        self.assertFalse(p.is_checked('#countEnabled'))
        p.keyboard.press('Escape')
        p.click('#desk [data-act="hall"]')
        p.click('#startHall')
        p.keyboard.press('r')
        p.locator('#desk [data-rate]').filter(has_text='%').wait_for()
        self.assertTrue(p.is_disabled('#desk [data-act="settings"]'))
        p.select_option('#desk [data-fast="fps"]','24')
        p.wait_for_function("document.getElementById('hallFloor').width<=960")
        self.assertEqual(p.input_value('#fps'),'24')
        self.assertTrue(p.is_visible('#hall'))
        p.keyboard.press('r')
        p.keyboard.press('Escape')
        p.locator('#join').wait_for()
