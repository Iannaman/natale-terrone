"""EventsCases · included by BrowserTests in the source suite and Windows kit."""
from pathlib import Path


class EventsCases:
    def test_create_duplicate_and_restore(self):
        p = self.p
        p.on('dialog', lambda d: d.accept())
        p.click('#nightHome')
        p.click('#newNight')
        p.fill('#nightTitle', 'Prima festa')
        p.fill('#nightDay', '2027-12-19')
        p.click('#nightSubmit')
        p.wait_for_url('**/*serata=*')
        p.click('#join')
        p.fill('#names', 'Danilo, Laura, Federica')
        p.click('#add')
        p.click('#doneList')
        p.click('#nightHome')
        p.locator('#nightStats').filter(has_text='3 presenti').wait_for()
        self.assertIn('2027', p.locator('#orbBase').text_content())
        first = p.url
        p.click('#copyNight')
        p.fill('#nightTitle', 'Seconda festa')
        p.fill('#nightDay', '2028-12-19')
        p.click('#nightSubmit')
        p.wait_for_function('previous => location.href !== previous', arg=first)
        p.locator('#head h1').filter(has_text='Seconda festa').wait_for()
        p.click('#join')
        self.assertIn('3 presenti', p.locator('#headcount').text_content())
        p.fill('#names', 'Giulia')
        p.click('#add')
        p.click('#doneList')
        p.click('#nightHome')
        p.locator('#nightStats').filter(has_text='4 presenti').wait_for()
        p.goto(first)
        p.click('#join')
        self.assertIn('3 presenti', p.locator('#headcount').text_content())
        p.click('#start')
        p.select_option('#chooseMode', 'shake')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        drawn = p.locator('#result h1').inner_text()
        p.reload()
        p.locator('#next:enabled').wait_for()
        self.assertEqual(p.locator('#result h1').inner_text(), drawn)
        p.keyboard.press('r')
        p.click('#nightDesk')
        with p.expect_download() as download:
            p.click('#nightExport')
        data = download.value.path().read_bytes()
        p.set_input_files('#nightFile', {'name': 'copia.json', 'mimeType': 'application/json', 'buffer': data})
        p.wait_for_function('previous => location.href !== previous', arg=first)
        p.locator('#next:enabled').wait_for()
        self.assertEqual(p.locator('#result h1').inner_text(), drawn)
        self.assertEqual(p.evaluate('async ()=>(await (await import("./event-store.js")).Nights.list()).length'), 4)
        p.click('#next')
        self.assertEqual(p.locator('#fir .ball').count(), 2)

    def test_bad_backup_and_stale_writes(self):
        p = self.p
        p.click('#nightHome')
        p.locator('#nights[open]:not([aria-busy])').wait_for()
        p.set_input_files('#nightFile', {'name':'error.json', 'mimeType':'application/json','buffer':b'{}'})
        p.locator('#nightMessage').filter(has_text='Backup non valido').wait_for()
        self.assertEqual(p.evaluate('async ()=>(await (await import("./event-store.js")).Nights.list()).length'), 1)
        result = p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const row = await Nights.write(Nights.create('A','2030-01-03'))
          await Nights.write({...row,title:'B'})
          try{ await Nights.write({...row,title:'C'}); return 'not rejected' }
          catch {return (await Nights.get(row.id)).title}
        }""")
        self.assertEqual(result, 'B')

    def test_midnight_and_import(self):
        import tempfile
        p = self.p
        p.on('dialog', lambda d: d.accept())
        p.goto(self.base + 'archivio.html')
        with tempfile.TemporaryDirectory() as root:
            live = Path(root) / 'live'
            live.mkdir()
            for stamp in ('2026-12-19-20-05-04-111','2026-12-20-03-08-03-333','2026-12-20-18-01-02-222'):
                (live / f'Natale-Terrone-Kiss-Cam-{stamp}.jpg').write_bytes(b'invalid')
            (live / 'unknown.jpg').touch()
            p.set_input_files('#folder', live)
            p.select_option('#night', '2026-12-19')
            self.assertEqual(p.locator('#grid article').count(), 2)
            p.click('#check')
            p.locator('#errors').filter(has_text='2 file').wait_for()
            p.click('#makeNight')
            p.locator('#notice a').wait_for()
            row = p.evaluate("async ()=>{const {Nights}=await import('./event-store.js');return (await Nights.list()).find(r=>r.media.length)}")
            self.assertEqual(row['day'], '2026-12-19')
            self.assertEqual(len(row['media']), 2)
            p.goto(self.base + 'archivio.html?serata=' + row['id'])
            p.locator('#open:enabled').wait_for()
            p.set_input_files('#folder', live)
            p.locator('#notice').filter(has_text='2 di 2').wait_for()
            self.assertEqual(p.locator('#grid article').count(), 2)
            self.assertTrue(p.locator('#cut').is_disabled())

    def test_capture_is_indexed_and_released(self):
        p = self.p
        p.locator('#join').wait_for()
        p.click('#slidesOpen')
        p.evaluate("document.getElementById('photoSec').value='1'")
        p.click('#runSlides')
        p.keyboard.press('r')
        with p.expect_download(timeout=20000) as captured:
            p.click('#desk [data-act="cam-freeze"]')
            p.locator('#take.scenic.frozen').wait_for(timeout=12000)
        p.wait_for_function('async ()=>(await (await import("./event-store.js")).Nights.list())[0].media.length===1')
        entry = p.evaluate("async ()=>(await (await import('./event-store.js')).Nights.list())[0].media[0]")
        self.assertEqual(entry['name'], captured.value.suggested_filename)
        self.assertEqual(entry['bytes'], captured.value.path().stat().st_size)
        self.assertGreater(entry['bytes'], 1000)
        p.keyboard.press('Escape')
        p.locator('#camScene').wait_for(state='hidden')
        self.assertEqual(p.locator('#take video').count(), 0)

    def test_reload_and_legacy_migration(self):
        p = self.p
        p.on('dialog', lambda d: d.accept())
        p.locator('#join').wait_for()
        p.evaluate("""async()=>{
          const db = await indexedDB.databases()
          if(!db.length)throw Error('Missing DB')
          localStorage.setItem('natale-terrone-rubrica-v1', JSON.stringify({
              format:'natale-terrone-1', guests:[
                {name:'Anna',present:true,pic:''},{name:'Bruno',present:false,pic:''}
              ]}))
        }""")
        # A fresh profile on the same origin simulates the first 11.x opening.
        legacy = p.evaluate("localStorage.getItem('natale-terrone-rubrica-v1')")
        ctx = self.browser.new_context()
        try:
            old = ctx.new_page()
            old.goto(self.base + 'archivio.html')
            old.evaluate("v=>localStorage.setItem('natale-terrone-rubrica-v1',v)",legacy)
            old.goto(self.base)
            old.click('#join')
            self.assertIn('1 presente', old.locator('#headcount').text_content())
            old.fill('#names','Giulia')
            old.click('#add')
            old.click('#doneList')
            old.click('#nightHome')
            old.locator('#nightStats').filter(has_text='2 presenti').wait_for()
            self.assertEqual(old.evaluate("localStorage.getItem('natale-terrone-rubrica-v1')"), legacy)
            old.close()
            other = ctx.new_page()
            other.goto(self.base)
            other.click('#join')
            self.assertIn('2 presenti',other.locator('#headcount').text_content())
        finally:
            ctx.close()

    def test_midnight_cutoff_and_dedicated_folder(self):
        p = self.p
        p.locator('#join').wait_for()
        self.assertEqual(p.evaluate("async()=>(await import('./event-store.js')).Nights.today(new Date(2027,0,1,1,23))"), '2026-12-31')
        self.assertEqual(p.evaluate("async()=>(await import('./event-store.js')).Nights.today(new Date(2027,0,1,12,0))"), '2027-01-01')
        p.evaluate("""async ()=>{
          const {Nights}=await import('./event-store.js')
          const dir=await navigator.storage.getDirectory()
          const live=await dir.getDirectoryHandle('live',{create:true})
          const row=(await Nights.list())[0]
          await Nights.link(row.id, live)
        }""")
        p.click('#nightHome')
        p.click('#reconnect')
        p.locator('#nightMessage').filter(has_text='Cartella ricollegata').wait_for()
        p.click('#nightClose')
        p.keyboard.press('r')
        p.locator('#desk [data-source]').filter(has_text='live').wait_for()

    def test_closed_chain_and_recap_recovery(self):
        p = self.p
        p.on('dialog', lambda d: d.accept())
        p.click('#join')
        p.fill('#names', 'Ada, Bianca, Carlo')
        p.click('#add')
        p.locator('#list input[type=checkbox]').last.uncheck()
        p.click('#start')
        p.evaluate("document.getElementById('party').checked=false")
        p.select_option('#chooseMode', 'shake')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        first = p.locator('#result h1').inner_text()
        p.click('#next')
        p.click('#shake')
        p.locator('#next:enabled').wait_for(timeout=15000)
        second = p.locator('#result h1').inner_text()
        self.assertEqual({first,second}, {'Ada','Bianca'})
        p.click('#next')
        p.locator('#next:enabled').wait_for()  # Closing pair is committed asynchronously.
        self.assertEqual(p.locator('#result h1').inner_text(),first)
        with p.expect_download() as image:
            p.click('#next')
        self.assertTrue(image.value.suggested_filename.endswith('-regali.png'))
        p.wait_for_function('async ()=>(await (await import("./event-store.js")).Nights.list())[0]?.game?.finished')
        p.reload()
        p.locator('#summary:visible').wait_for()
        with p.expect_download() as history:
            p.click('#save')
        self.assertEqual(history.value.path().read_text(encoding='utf-8').splitlines(),[f'{first} → {second}',f'{second} → {first}'])

    def test_p0_portable_settings_ignore_unregistered_inputs(self):
        import json
        p=self.p
        self.wait_saved("async ()=>!!(await (await import('./event-store.js')).Nights.list())[0]?.settings")
        expected=p.evaluate("""async ()=>{
          const {EventPreferences}=await import('./event-preferences.js')
          const keys=EventPreferences.keys
          const extra=document.createElement('input')
          extra.id='temporaryOperatorField'
          extra.value='synthetic-private-value'
          document.body.append(extra)
          const seconds=document.querySelector('#photoSec')
          seconds.value='17'
          seconds.dispatchEvent(new Event('input',{bubbles:true}))
          return [...keys].sort()
        }""")
        self.wait_saved("async ()=>(await (await import('./event-store.js')).Nights.list())[0]?.settings?.values.photoSec==='17'")
        p.click('#gear')
        with p.expect_download() as save:
            p.click('#exportAll')
        raw=save.value.path().read_bytes()
        self.assertNotIn(b'synthetic-private-value',raw)
        data=json.loads(raw)
        self.assertEqual(sorted(data['values']),expected)
        self.assertEqual(data['values']['photoSec'],'17')
        self.assertNotIn('micChoice',data['values'])
        self.assertNotIn('cameraChoice',data['values'])
        p.reload()
        p.wait_for_selector('html[data-stage="ready"]')
        self.assertEqual(p.input_value('#photoSec'),'17')
        self.assertTrue(p.is_hidden('#nightAlert'))
        self.assertEqual(p.evaluate('testInputs'),[])

    def test_p0_portable_rejects_malformed_switches_before_import(self):
        import json
        p=self.p
        p.click('#gear')
        with p.expect_download() as save:
            p.click('#exportAll')
        data=json.loads(save.value.path().read_bytes())
        original=p.input_value('#eventSuffix')
        data['values']['eventSuffix']='Nome non valido'
        data['music']='false'
        p.set_input_files('#importJSON',{'name':'bad.json','mimeType':'application/json',
                                        'buffer':json.dumps(data).encode()})
        p.locator('#backupReport').filter(has_text='Importazione non riuscita').wait_for()
        self.assertEqual(p.input_value('#eventSuffix'),original)
        self.assertEqual(p.evaluate('testInputs'),[])
