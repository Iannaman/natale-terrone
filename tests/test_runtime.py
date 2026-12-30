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
