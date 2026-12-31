"""Contract tests for the static release graph and timing-sensitive sessions."""
import importlib.util
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('runtime_catalog', ROOT/'collaudo/runtime_catalog.py')
catalog = importlib.util.module_from_spec(spec)
spec.loader.exec_module(catalog)


def exercise(code):
    script = """
    global.window=globalThis
    const assert=require('node:assert/strict')
    function deferred(){
      let resolve,reject
      const promise=new Promise((yes,no)=>{resolve=yes;reject=no})
      return {promise,resolve,reject}
    }
    const tick=()=>new Promise(resolve=>setImmediate(resolve))
    ;(async()=> {
    """ + code + """
    })().catch(error=>{console.error(error);process.exitCode=1})
    """
    result = subprocess.run(['node', '-e', script], cwd=ROOT, timeout=12, capture_output=True, encoding='utf-8')
    if result.returncode:
        raise AssertionError(result.stderr)


class RuntimeTests(unittest.TestCase):
    def test_release_graph_and_entrypoints(self):
        self.assertEqual(len(catalog.FILES),len(set(catalog.FILES)))
        for page,name in catalog.ENTRY_POINTS.items():
            catalog.validate_order(page,[name+'.js'])
        for page, files in [
            ('archivio.html', ['control-protocol.js','evolution.js','evolution.js']),
            ('archivio.html', ['evolution.js','control-protocol.js']),
            ('index.html', ['stagebrio.js','app.js']),
            ('sala.html', ['sala-media.js']),
            ('index.html', ['untracked.js'])
        ]:
            with self.subTest(page=page, files=files), self.assertRaises(ValueError):
                catalog.validate_order(page, files)

    def test_module_graph_rejects_missing_exports_cycles_and_unused_code(self):
        import graphlib
        import tempfile
        from unittest.mock import patch
        spec = importlib.util.spec_from_file_location('build', ROOT/'scripts/build.py')
        build = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(build)
        build.validate_modules(ROOT)
        with tempfile.TemporaryDirectory() as work, patch.object(build, 'MODULES', ('first', 'second')):
            root = Path(work)
            def source(name, *lines):
                (root/(name+'.js')).write_text('\n'.join(lines), encoding='utf-8')
            source('app', "import { start } from './first.js'")
            source('first', "export const start=1")
            source('second', "export const run=1")
            with self.assertRaisesRegex(ValueError, 'Unreachable'):
                build.validate_modules(root, ['app'])
            source('first', "import { unknown } from './second.js'", "export const start=1")
            with self.assertRaisesRegex(ValueError, 'missing exports'):
                build.validate_modules(root, ['app'])
            source('first', "import { run } from './second.js'", "export const start=run")
            build.validate_modules(root, ['app'])
            source('second', "import { start } from './first.js'", "export const run=start")
            with self.assertRaises(graphlib.CycleError):
                build.validate_modules(root, ['app'])
            source('second', "import { item } from '../private.js'", "export const run=item")
            with self.assertRaisesRegex(ValueError, 'unexpected module'):
                build.validate_modules(root, ['app'])

    def test_private_modules_load_without_dom_or_global_registration(self):
        import json
        exercise("""
        const before=new Set(Reflect.ownKeys(window))
        for(const file of """ + json.dumps(catalog.MODULES) + """){
          const api=await import('./'+file+'.js')
          assert.ok(Object.keys(api).length,file)
        }
        assert.deepEqual(Reflect.ownKeys(window).filter(k=>!before.has(k)),[])
        assert.equal(typeof document,'undefined')
        """)

    def test_private_modules_are_fingerprinted_individually(self):
        import hashlib
        import json
        import re
        import tempfile
        from shutil import copyfile
        spec = importlib.util.spec_from_file_location('build', ROOT/'scripts/build.py')
        build = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(build)
        with tempfile.TemporaryDirectory() as work:
            folder = Path(work)
            for name in (*catalog.MODULES, 'app'):
                copyfile(ROOT/(name+'.js'), folder/(name+'.js'))
            entry = folder/'index.html'
            entry.write_text('<script type="module" src="app.js"></script>', encoding='utf-8')
            build.stamp_assets(folder, 'test')
            html = entry.read_text(encoding='utf-8')
            self.assertLess(html.index('type="importmap"'),html.index('type="module"'))
            imports = json.loads(re.search(r'<script type="importmap">(.*?)</script>',html)[1])['imports']
            self.assertEqual({key for key in imports if '?' not in key}, {'./'+name+'.js' for name in catalog.MODULES})
            self.assertIn('./recovery.js?retry=1',imports)
            for path, target in imports.items():
                file, _, retry = path.partition('?')
                digest = hashlib.sha256((folder/file).read_bytes()).hexdigest()[:12]
                self.assertEqual(target, file+'?v=test&h='+digest+('&'+retry if retry else ''))

    def test_projection_state_tracks_transitions_without_leaking_session_objects(self):
        exercise("""
        const {createProjectionState}=require('./projection-state.js')
        const source={live:false,inHall:false,playing:false,pending:false,take:null,alarm:false,
                      countdown:false,scheduled:false,name:id=>'Test '+id}
        const state=createProjectionState(source)
        assert.equal(Object.isFrozen(state),true)
        assert.equal(state.scene,'')
        assert.equal(state.locked,false)
        source.live=true
        assert.equal(state.scene,'slides')
        source.inHall=true
        assert.equal(state.scene,'hall')
        source.pending=true
        assert.equal(state.locked,true)
        assert.equal(state.busy,false)
        source.pending=false
        source.scheduled=true
        assert.equal(state.locked,false)
        for(const flag of ['countdown','alarm','playing']){
          source[flag]=true
          assert.equal(state.locked,true)
          source[flag]=false
        }
        source.take={kind:'video',stream:{private:true}}
        assert.equal(state.capturing,true)
        assert.equal(state.recording,false)
        assert.equal(state.activity,'Test video')
        source.take.recorder={}
        assert.equal(state.recording,true)
        assert.equal(state.busy,true)
        assert.ok(!JSON.stringify(state).includes('private'))
        source.take=null
        assert.equal(state.locked,false)
        assert.equal(state.activity,'')
        """)

    def test_recovery_loader_shares_its_media_services(self):
        exercise("""
        const {loadStorage,loadMedia}=require('./runtime-services.js')
        const [first,second,probe]=await Promise.all([loadStorage(),loadStorage(),loadMedia()])
        for(const key of ['MovieRecorder','CaptureRecovery','MediaJobs']){
          assert.equal(first[key],second[key])
          assert.equal(second[key],probe[key])
        }
        assert.equal(probe.CapturePanel,undefined)
        assert.equal(probe.RecordingJournal,undefined)
        assert.equal(typeof first.CapturePanel.create,'function')
        """)

    def test_capture_clock_handles_stale_deadlines_and_rechecks_at_fire(self):
        exercise("""
        let time=0,ok=true,seconds=-60
        const work=[],started=[]
        const {CaptureSchedule}=require('./capture-schedule.js')
        const scheduler=CaptureSchedule.create({
          channels:['kiss'],interval:()=>seconds,rest:()=>5,allowed:()=>ok,
          pick:()=>7,now:()=>time,later:(fn,delay)=>work.push({fn,delay}),cancel(){},
          fire:id=>started.push(id)
        })
        scheduler.plan()
        assert.deepEqual(scheduler.remaining(),[['kiss',60]])
        const first=work.at(-1)
        time=20000
        scheduler.plan()
        assert.equal(work.at(-1).delay,40000)
        time=60000
        first.fn()
        assert.deepEqual(started,[])
        ok=false
        work.at(-1).fn()
        assert.deepEqual(started,[])
        ok=true
        scheduler.reset()
        seconds=10
        scheduler.plan()
        assert.equal(work.at(-1).delay,17000)
        time+=17000
        seconds=-5
        work.at(-1).fn()
        assert.equal(work.at(-1).delay,5000)
        assert.deepEqual(started,[])
        time+=5000
        work.at(-1).fn()
        work.at(-1).fn()
        assert.deepEqual(started,['kiss'])
        scheduler.started()
        scheduler.failed()
        scheduler.finished()
        scheduler.plan()
        assert.equal(work.at(-1).delay,60000)
        scheduler.pause()
        time+=65000
        work.at(-1).fn()
        assert.equal(started.length,1)
        """)

    def test_input_closure_incomplete_grant_and_partial_clone(self):
        exercise("""
        global.document={hidden:false}
        let request=deferred(),calls=0
        Object.defineProperty(global,'navigator',{value:{mediaDevices:{
            getUserMedia(){calls++;return request.promise}
        }},configurable:true})
        const track=kind=>({kind,readyState:'live',stop(){this.readyState='ended'},addEventListener(){}})
        const {StageInputs}=require('./av-session.js')
        const inputs=StageInputs({constraints:()=>({video:true,audio:true}),notify(){},ended(){}})
        const camera=track('video')
        const starting=inputs.start()
        const borrowed=inputs.get({video:true})
        request.resolve({getTracks:()=>[camera]})
        await starting
        await assert.rejects(borrowed,{name:'NotFoundError'})
        assert.equal(camera.readyState,'ended')
        assert.equal(calls,1)
        assert.ok(!inputs.active&&inputs.blocked('video'))
        request=deferred()
        const late=track('audio')
        const stream=inputs.get({audio:true})
        inputs.close()
        request.resolve({getTracks:()=>[late]})
        await assert.rejects(stream,{name:'AbortError'})
        assert.equal(late.readyState,'ended')
        request=deferred()
        const video=track('video'),audio=track('audio'),clone=track('video')
        video.clone=()=>clone
        audio.clone=()=>{throw Error('unplugged')}
        request.resolve({getTracks:()=>[video,audio]})
        await inputs.start()
        await assert.rejects(inputs.get({video:true,audio:true}),/unplugged/)
        assert.equal(clone.readyState,'ended')
        inputs.close()
        assert.equal(video.readyState,'ended')
        assert.equal(audio.readyState,'ended')
        """)

    def test_capture_reset_discards_old_permission_replies(self):
        exercise("""
        const queue=[deferred(),deferred()]
        let calls=0,released=0
        const {StageCapture}=require('./capture-engine.js')
        const camera=StageCapture.camera(()=>queue[calls++].promise)
        const stream={getTracks:()=>[{stop(){released++}}]}
        const old=camera.acquire({movie:false},{video:true},false,()=>true)
        camera.reset()
        const fresh=camera.acquire({movie:false},{video:true},false,()=>true)
        queue[0].resolve(stream)
        assert.equal(await old,null)
        assert.equal(released,1)
        queue[1].resolve(stream)
        assert.equal(await fresh,stream)
        assert.equal(released,1)
        """)

    def test_delayed_wake_lock_cannot_replace_the_new_session(self):
        exercise("""
        const requests=[deferred(),deferred()],released=[],messages=[]
        const device=i=>({released:false,async release(){released.push(i);this.released=true}})
        let n=0
        const {StageDevices}=require('./device-panel.js')
        const lock=StageDevices.screenLock(()=>requests[n++].promise,m=>messages.push(m))
        const old=lock.enable()
        lock.release()
        const fresh=lock.enable()
        requests[1].resolve(device(1))
        await fresh
        requests[0].resolve(device(0))
        await old
        assert.ok(lock.active)
        assert.equal(messages.at(-1),'Schermo attivo')
        assert.deepEqual(released,[0])
        lock.release()
        lock.release()
        assert.deepEqual(released,[0,1])
        """)

    def test_effect_catalog_runs_every_mode_and_releases_the_frame(self):
        exercise("""
        const frames=[],paints=[]
        const {StageVisuals}=require('./visual-engine.js')
        const loop=StageVisuals.loop(fn=>frames.push(fn),()=>{})
        loop.start(()=>paints.push(1))
        loop.start(()=>paints.push(2))
        frames[0](10)
        frames[1](11)
        loop.stop()
        frames[2](12)
        assert.deepEqual(paints,[2])
        const {StageEffects}=require('./visual-effects.js')
        const effects=StageEffects.catalog
        assert.equal(new Set(effects.map(e=>e.id)).size,effects.length)
        assert.deepEqual(effects.slice(0,5).map(e=>e.id),[1,2,3,4,5])
        let stack=0,count=0
        const c=new Proxy({save(){stack++},restore(){stack--}},{
            get(target,name){
              return target[name]||((...args)=>{count++;assert.ok(args.every(Number.isFinite),name)})
            }
        })
        const f={bins:new Uint8Array(512).fill(50),wave:new Uint8Array(1024).fill(150),
                 phase:1,kick:.42,bass:.21}
        for(const [i,effect] of effects.entries()){
          assert.equal(StageEffects.select(0,16000*i),effect)
          for(const room of [true,false]){
            count=0
            StageEffects.paint({c,w:1280,h:720,t:7,f,room,orb:360,center:true,mode:effect.id,elapsed:100})
            assert.equal(stack,0)
            assert.ok(count>0)
          }
        }
        """)

    def test_reel_sources_exclude_probes_and_unrelated_files(self):
        exercise("""
        const files=[{name:'serata.mp4'},{name:'Cartella.txt'},{name:'data-Prova-webcam-2026-a.jpg'},
                     {name:'foto.JPEG'}]
        const media=[{name:'ieri.webm',movie:true,recovered:true},{name:'oggi.png',movie:false,blob:{}}]
        const folder={async *values(){
          yield {kind:'directory',name:'scene.mp4'}
          yield {kind:'file',name:'montaggio.webm'}
        }}
        const {StageReel}=require('./show-reel.js')
        const read=args=>StageReel.sources(args,()=>true)
        assert.deepEqual((await read({folder,files,media})).map(x=>x.source.name),['montaggio.webm'])
        assert.deepEqual((await read({files,media})).map(x=>x.source.name),['serata.mp4','foto.JPEG'])
        assert.deepEqual(await read({media}),[{source:media[1].blob,movie:false}])
        """)

    def test_stale_replay_and_directory_cannot_end_next_screening(self):
        exercise("""
        const file=deferred(),tracks=[],failures=[]
        let stopped=0
        class Track{
          play(){return Promise.resolve()}
          pause(){this.paused=true}
          removeAttribute(){this.src=''}
          load(){this.released=true}
        }
        global.Audio=Track
        global.document={createElement:()=>new Track()}
        const cinema={hidden:true},stage={replaceChildren(node){this.node=node}}
        const {StageReel}=require('./show-reel.js')
        const reel=StageReel.create({cinema,stage,caption:{classList:{remove(){}}},
          mixer:{link:t=>tracks.push(t),forget(){}},pick:()=>0,before(){},after(){stopped++},
          problem:message=>failures.push(message)})
        const options={media:[{url:'blob:owned-by-archive',movie:true}]}
        reel.start(false,options)
        const stale=stage.node.onended
        reel.stop()
        assert.ok(tracks[0].released&&tracks[0].paused&&!tracks[0].onended)
        reel.start(true,{...options,folder:{async *values(){await file.promise}}})
        reel.stop()
        reel.start(false,options)
        file.reject(Error('folder closed'))
        await tick()
        stale()
        assert.equal(reel.active,true)
        assert.equal(cinema.hidden,false)
        assert.deepEqual(failures,[])
        stage.node.onended()
        reel.stop()
        assert.equal(stopped,3)
        assert.ok(tracks.every(t=>t.released))
        """)

    def test_applause_discards_late_stream_and_triggers_only_once(self):
        exercise("""
        const {ApplauseMeter}=require('./applause-meter.js')
        const frames=[],fired=[],stopped=[]
        global.requestAnimationFrame=fn=>frames.push(fn)
        global.cancelAnimationFrame=()=>{}
        const pending=deferred()
        const stream=id=>{
          const track={readyState:'live',stop:()=>stopped.push(id)}
          return {getTracks:()=>[track],getAudioTracks:()=>[track]}
        }
        let call=0
        const meter=ApplauseMeter.create({
          context:()=>({async resume(){},createAnalyser:()=>({getFloatTimeDomainData(){}}),
                        createMediaStreamSource:()=>({connect(){},disconnect(){}})}),
          acquire:()=>++call===1?pending.promise:Promise.resolve(stream(2)),
          level:()=>90,allowed:()=>true,threshold:()=>60,
          onLevel(){},onStop(){},onError(){throw Error('unexpected error')},
          onTrigger:value=>fired.push(value)
        })
        const late=meter.start()
        await tick()
        meter.stop()
        await meter.start()
        pending.resolve(stream(1))
        await late
        const start=performance.now()+800
        for(let i=0;i<5;i++)frames[i](start+60*i)
        frames.at(-1)(start+600)
        assert.deepEqual(stopped,[1,2])
        assert.deepEqual(fired,[90])
        assert.ok(!meter.active)
        """)

    def test_scopes_release_once_even_when_cleanup_fails(self):
        exercise("""
        const {createResources}=require('./session-resources.js')
        const events=[],errors=[]
        const root=createResources(e=>errors.push(e.message))
        const child=root.child()
        const early=child.defer(()=>events.push('early'))
        child.defer(()=>events.push('last'))
        child.defer(()=>{throw Error('node')})
        child.defer(async()=>{throw Error('context')})
        child.defer(()=>events.push('first'))
        early()
        early()
        child.dispose()
        await tick()
        assert.deepEqual(events,['early','first','last'])
        assert.deepEqual(errors,['node','context'])
        assert.equal(root.size,0)
        child.defer(()=>events.push('late'))
        const other=root.child()
        other.defer(()=>events.push('other'))
        root.dispose()
        root.dispose()
        assert.ok(other.closed)
        assert.deepEqual(events.slice(3),['late','other'])
        assert.equal(root.size,0)
        """)

    def test_cached_page_has_one_suspend_and_one_resume_per_visit(self):
        exercise("""
        const {createResources,bindPageLifetime}=require('./session-resources.js')
        const page=new EventTarget(),doc=new EventTarget(),root=createResources()
        let paused=0,resumed=0,left=0
        const send=(kind,persisted=true)=>page.dispatchEvent(Object.assign(new Event(kind),{persisted}))
        const visible=value=>{doc.hidden=!value;doc.dispatchEvent(new Event('visibilitychange'))}
        bindPageLifetime(root,{suspend:()=>paused++,resume:()=>resumed++,leave:()=>left++},page,doc)
        for(let i=1;i<=2000;i++){
          if(i%2)visible(false)
          send('pagehide')
          visible(false)
          send('pagehide')
          if(i%3)visible(true)
          assert.equal(resumed,i-1)
          send('pageshow')
          visible(true)
          send('pageshow')
          assert.deepEqual([paused,resumed,left],[i,i,i])
          assert.equal(root.size,3)
        }
        send('pagehide',false)
        visible(true)
        assert.deepEqual([paused,resumed,left,root.size],[2001,2000,2001,0])
        """)

    def test_resources_48_hour_simulation_rejects_late_callbacks(self):
        exercise("""
        const {createResources}=require('./session-resources.js')
        const {createProjectionClock}=require('./projection-clock.js')
        const root=createResources()
        const handles=new Map(),urls=new Set(),elements=new Map()
        let id=0,now=Date.UTC(2030,0,1,16),fired=0,unexpected=0
        Date.now=()=>now
        global.setTimeout=global.setInterval=global.requestAnimationFrame=fn=>{handles.set(++id,fn);return id}
        global.clearTimeout=global.clearInterval=global.cancelAnimationFrame=key=>handles.delete(key)
        URL.createObjectURL=()=>{const key='blob:'+ ++id;urls.add(key);return key}
        URL.revokeObjectURL=key=>{if(!urls.delete(key))unexpected++}
        global.Audio=class {pause(){}}
        const el=k=>{
          if(!elements.has(k))elements.set(k,{value:'',querySelector:()=>({})})
          return elements.get(k)
        }
        global.document={getElementById:el}
        const clock=createProjectionClock({
          night:{nt:{row:{day:'2030-01-02'}},theme:{alarm:'test',moment:'Fine'}},
          resources:root,mixer:{link(){},forget(){}},armAudio(){},sound:()=>false,finale:()=>fired++
        })
        const baseline=root.size
        const run=()=>{for(const fn of [...handles.values()])fn(now)}
        // Six eight-hour nights. Every second has four real countdown updates.
        for(let night=1;night<=6;night++){
          el('deadline').value=new Date(now+8*3600000).toISOString()
          el('countEnabled').checked=true
          assert.ok(clock.prepare(false))
          clock.resume()
          for(let minute=0;minute<480;minute++){
            const take=root.child()
            take.url({})
            take.stream({getTracks:()=>[{stop(){}}]})
            const stale=()=>unexpected++
            take.frame(stale)
            take.timeout(stale,500)
            take.interval(stale,1000)
            const callbacks=[...handles.values()]
            take.dispose()
            clock.pause()
            for(const fn of callbacks)fn()
            assert.equal(handles.size,0)
            assert.equal(root.size,baseline)
            clock.resume()
            for(let step=0;step<240;step++){now+=250;run()}
            assert.equal(handles.size,minute===479?0:1)
            assert.equal(urls.size,0)
          }
          assert.equal(clock.active,true)
          assert.equal(fired,night)
          clock.stop()
          assert.equal(root.size,baseline)
          assert.equal(unexpected,0)
        }
        root.dispose()
        assert.equal(root.size,0)
        """)

    def test_microphone_10000_replacements_and_ended_tracks(self):
        exercise("""
        const {createResources}=require('./session-resources.js')
        const {createAudioInput}=require('./audio-input.js')
        const released=new Set(),errors=[]
        const resources=createResources(error=>errors.push(error))
        let opens=0,closes=0,ready=0,failed=0
        const context=()=>({
          async resume(){},createAnalyser:()=>({}),
          createMediaStreamSource(){
            opens++
            return {connect(){},disconnect(){closes++}}
          }
        })
        const input=createAudioInput({resources,context,acquire:p=>p,ready(){ready++},failed(){failed++}})
        const baseline=resources.size
        for(let i=0;i<10000;i++){
          const pending=deferred()
          const track={readyState:'live',stop(){assert.ok(!released.has(i));released.add(i)}}
          const stream={getTracks:()=>[track],getAudioTracks:()=>[track]}
          const opening=input.start(pending.promise)
          await Promise.resolve()
          if(i%2===0)input.stop()
          pending.resolve(stream)
          await opening
          if(i%2){
            const stale=track.onended
            if(i%4===1)stale()
            input.stop()
            stale()
          }
          assert.equal(track.onended,null)
          assert.equal(input.active,false)
          assert.equal(resources.size,baseline)
        }
        assert.equal(released.size,10000)
        assert.deepEqual([ready,failed,opens,closes],[5000,2500,5000,5000])
        assert.deepEqual(errors,[])
        resources.dispose()
        """)

    def test_eight_hours_camera_lifetimes_and_pending_saves(self):
        result = subprocess.run(['node', 'tests/session_endurance.cjs'], cwd=ROOT, timeout=20,
                                capture_output=True, encoding='utf-8')
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_passage_and_game_audio_share_one_lifetime(self):
        exercise("""
        const {createResources}=require('./session-resources.js')
        const {createBackingPlayer}=require('./backing-player.js')
        const {Passage,PassagePlayer}=require('./passage.js')
        const errors=[],released=[],resources=createResources(e=>errors.push(e))
        global.document=new EventTarget()
        document.getElementById=()=>({value:50})
        let last,requests=0,broken=false
        URL.createObjectURL=()=>'blob:'+ ++requests
        URL.revokeObjectURL=url=>released.push(url)
        global.Audio=class extends EventTarget{
          constructor(src=''){
            super()
            if(broken)throw Error('decoder')
            last=this;this.src=src;this.paused=true;this.loads=0
          }
          play(){this.paused=false;return Promise.resolve()}
          pause(){this.paused=true}
          removeAttribute(key){assert.equal(key,'src');this.src=''}
          load(){this.loads++}
        }
        const player=createBackingPlayer({nt:{}},()=>null,{defaultSong:'test.mp3',resources,on:true})
        const pass=PassagePlayer(player),baseline=resources.size
        Passage.track=step=>step.file
        for(let i=0;i<1000;i++){
          pass.load({music:'file',file:{}})
          const song=last
          assert.equal(song.paused,false)
          assert.equal(song.volume,.5)
          pass.toggle()
          assert.equal(song.paused,true)
          pass.load(null)
          player.disposeAudio(song)
          assert.deepEqual([song.src,song.loads],['',1])
          assert.equal(resources.size,baseline)
        }
        broken=true
        assert.throws(()=>player.localAudio({}),/decoder/)
        assert.equal(resources.size,baseline)
        broken=false
        const game=player.localAudio({})
        await game.play()
        resources.dispose()
        player.disposeAudio(game)
        assert.deepEqual([game.paused,game.src,game.loads],[true,'',1])
        assert.throws(()=>player.localAudio({}),{name:'AbortError'})
        assert.equal(requests,1002)
        assert.deepEqual(released,Array.from({length:requests},(_,i)=>'blob:'+(i+1)))
        assert.deepEqual(errors,[])
        assert.equal(resources.size,0)
        """)

    def test_draw_endurance_retries_and_winner_stability(self):
        result = subprocess.run(['node', 'tests/draw_endurance.cjs'], cwd=ROOT, timeout=35,
                                capture_output=True, encoding='utf-8')
        self.assertEqual(result.returncode, 0, result.stderr)
