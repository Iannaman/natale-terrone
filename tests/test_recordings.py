"""Fault injection for media storage and the async recorder on every CI build."""
import unittest

from test_runtime import exercise


def run_case(code):
    exercise("""
        const {MovieRecorder}=require('./movie-recorder.js')
        const {RecordingJournal}=require('./recording-journal.js')
        const {CaptureArchive}=require('./capture-archive.js')
        const {MediaJobs}=require('./media-jobs.js')
        const {createAlbumExport}=require('./album-export.js')
        const AlbumExport=createAlbumExport(MediaJobs)
        const held=new Set(),warnings=[],parts=new Map()
        const locks={async request(id,options,fn){
          assert.equal(options.ifAvailable,true)
          if(held.has(id))return fn(null)
          held.add(id)
          try{return await fn({name:id})}finally{held.delete(id)}
        }}
        const storage={
          async append(id,key,part){
            if(!parts.has(key))parts.set(key,[])
            parts.get(key).push(part)
          },
          async keys(){return [...parts.keys()]},
          async read(id,key){return parts.get(key)||[]},
          async discard(id,key){parts.delete(key)}
        }
        let number=0
        const options={id:'a',identifier:()=>String(++number),storage,locks,warn:m=>warnings.push(m)}
        const journal=RecordingJournal.create(options)
        const blob=value=>new Blob([value],{type:'video/webm'})
    """ + code)


class RecordingTests(unittest.TestCase):
    def test_writer_owns_lock_until_complete_and_serializes_data(self):
        run_case("""
        const write=journal.begin(),gate=deferred(),calls=[]
        const append=storage.append
        storage.append=async(id,key,part)=>{
          calls.push(part.seq)
          if(!part.seq)await gate.promise
          await append(id,key,part)
        }
        write.append(blob('uno'))
        write.append(blob(''))
        write.append(blob('due'))
        await tick()
        assert.deepEqual(calls,[0])
        gate.resolve()
        await tick()
        assert.deepEqual(calls,[0,1])
        assert.deepEqual(await journal.restore(),[])
        const result=await write.finish(async key=>{
          assert.equal(key,'1')
          assert.deepEqual(await journal.restore(),[])
          return 'saved'
        })
        assert.equal(result,'saved')
        assert.equal(held.size,0)
        write.append(blob('late'))
        await write.finish(()=>assert.fail())
        const [item]=await journal.restore()
        assert.equal(await item.blob.text(),'unodue')
        assert.equal(item.name,'StageBrio-Parziale-1.webm')
        """)

    def test_cancel_during_pending_write_discards_all_and_unlocks(self):
        run_case("""
        const gate=deferred(),write=journal.begin()
        storage.append=async(id,key,part)=>{await gate.promise;parts.set(key,[part])}
        write.append(blob('video'))
        await tick()
        const done=write.finish()
        write.append(blob('late'))
        assert.equal(held.size,1)
        gate.resolve()
        await done
        assert.equal(held.size,0)
        assert.deepEqual(await journal.restore(),[])
        assert.deepEqual(warnings,[])
        """)

    def test_quota_keeps_prefix_and_normal_save_can_still_run(self):
        run_case("""
        const append=storage.append,write=journal.begin()
        storage.append=async(id,key,part)=>{
          if(part.seq===1)throw new DOMException('Full','QuotaExceededError')
          await append(id,key,part)
        }
        for(const value of ['start','lost','tail'])write.append(blob(value),'video/mp4')
        await assert.rejects(write.finish(async()=>{throw Error('Disk full')}),/Disk full/)
        assert.equal(warnings.length,1)
        const [item]=await journal.restore()
        assert.equal(await item.blob.text(),'start')
        assert.equal(item.blob.type,'video/mp4')
        assert.equal(held.size,0)
        """)

    def test_missing_header_and_gap_do_not_hide_other_recordings(self):
        run_case("""
        const errors=[]
        parts.set('missing',[{seq:1,blob:blob('x')}])
        parts.set('broken',[{seq:0,blob:blob('a')},{seq:2,blob:blob('c')}])
        parts.set('ok',[{seq:0,blob:blob('ok')}])
        const items=await journal.restore(e=>errors.push(e.message))
        assert.deepEqual(await Promise.all(items.map(m=>m.blob.text())),['a','ok'])
        assert.equal(errors.length,1)
        assert.equal(parts.size,3)
        assert.equal(held.size,0)
        """)

    def test_unavailable_locks_or_competing_owner_do_not_erase_data(self):
        run_case("""
        assert.equal(RecordingJournal.create({...options,locks:null}).begin(),null)
        const owner=journal.begin()
        owner.append(blob('one'))
        await tick()
        const other=RecordingJournal.create({...options,identifier:()=> '1'}).begin()
        other.append(blob('two'))
        await tick()
        await other.finish()
        assert.equal(parts.size,1)
        assert.equal(await parts.get('1')[0].blob.text(),'one')
        await owner.finish()
        assert.equal(parts.size,0)
        assert.equal(warnings.length,2)
        """)

    def test_recorder_finalizes_once_with_late_stop(self):
        run_case("""
        global.MediaRecorder=class{
          static isTypeSupported(mime){return mime==='video/mp4'}
          constructor(stream,opts){this.mimeType=opts.mimeType}
          start(ms){assert.equal(ms,1000)}
        }
        const events=[]
        const setup={stream:{},journal,accept:()=>true,stop:()=>events.push('stop'),
          save:async(file,ext,key)=>events.push([await file.text(),ext,key]),
          error:kind=>events.push(kind),empty:()=>events.push('empty'),done:()=>events.push('done')}
        const {recorder}=MovieRecorder.start(setup)
        for(const value of ['abc','','def'])recorder.ondataavailable({data:blob(value)})
        await Promise.all([recorder.onstop(),recorder.onstop()])
        recorder.ondataavailable({data:blob('late')})
        const cancelled=MovieRecorder.start(setup)
        cancelled.recorder.ondataavailable({data:blob('no')})
        cancelled.cancel()
        await cancelled.recorder.onstop()
        await tick()
        assert.deepEqual(events,['stop',['abcdef','mp4','1'],'done','stop','done'])
        assert.equal(held.size,0)
        """)

    def test_index_failure_retains_complete_copy_until_retry(self):
        run_case("""
        const events=[],row={id:'a',media:[]}
        let conflict=true
        const session={row,dirty(){},async flush(){events.push('flush');if(conflict)throw Error('Conflict')}}
        const disk={async stage(){events.push('stage')},async write(){events.push('verify')},
          async remove(id,names){events.push(['removed',id,names])}}
        const archive=CaptureArchive.create({session,storage:disk,allowed:()=>true})
        const item={name:'test.webm',blob:blob('a')}
        await archive.stage(item)
        await archive.commit(item,{})
        assert.ok(item.staged&&item.verified&&CaptureArchive.pending(item))
        assert.deepEqual(events,['stage','verify','flush'])
        conflict=false
        await archive.commit(item,{})
        assert.equal(item.staged,false)
        assert.equal(CaptureArchive.pending(item),false)
        assert.deepEqual(events.at(-1),['removed','a',['test.webm']])
        assert.equal(row.media.length,1)
        assert.equal(row.media[0].verified,true)
        """)

    def test_incomplete_video_is_never_indexed_or_projected(self):
        run_case("""
        const session={row:{id:'a',media:[]}}
        const archive=CaptureArchive.create({session,storage:{},allowed:()=>true})
        const item={partial:true,recovered:true,movie:true,name:'StageBrio-Parziale-1.webm',blob:blob('x')}
        await archive.stage(item)
        await assert.rejects(archive.commit(item,{}),/parziale/)
        assert.equal(await archive.index(item),false)
        assert.equal(CaptureArchive.pending(item),false)
        const {StageReel}=require('./show-reel.js')
        for(const sources of [{media:[item]},{files:[item]},
          {folder:{async *values(){yield {...item,kind:'file'}}}}]){
          assert.deepEqual(await StageReel.sources(sources,()=>true),[])
        }
        assert.equal(session.row.media.length,0)
        """)

    def test_timestamp_collision_and_zip_guards_before_checksum(self):
        run_case("""
        const date=new Date(2026,11,29,12,30,0,123),used=new Set()
        for(let i=0;i<20;i++)used.add(CaptureArchive.filename('Festa','Cam','jpg',used,date))
        assert.equal(used.size,20)
        const valid={name:'à.jpg',blob:blob('x')}
        await assert.rejects(AlbumExport.zip([valid,valid]),/duplicato/)
        await assert.rejects(AlbumExport.zip([{...valid,name:'../f.jpg'}]),/non valido/)
        await assert.rejects(AlbumExport.zip([{...valid,blob:{size:4294967220}}]),/troppo grande/)
        await assert.rejects(AlbumExport.zip([{...valid,name:'à'.repeat(33000)}]),/troppo grande/)
        """)
