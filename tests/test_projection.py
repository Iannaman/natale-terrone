"""Regression cases for draw persistence, scene transitions and album lifetimes."""
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


def verify(source):
    script = """
    global.window = globalThis
    const {DrawSession}=require('./draw-session.js')
    const {DrawReport}=require('./draw-report.js')
    const {ProjectionAlbum}=require('./projection-album.js')
    const {SceneRouter}=require('./scene-router.js')
    const assert = require('node:assert/strict')
    ;(async()=> {
    """ + source + """
    })().catch(error=>{console.error(error);process.exitCode=1})
    """
    subprocess.run(['node', '-e', script], cwd=ROOT, check=True, timeout=10)


class ProjectionTests(unittest.TestCase):
    def test_change_clock_ignores_stale_confirmations(self):
        verify("""
        let now=0
        const clock=SceneRouter.countdown(()=>now)
        clock.arm(4000)
        now=1200
        const resume=clock.hold()
        now+=10000
        assert.equal(clock.remaining(),2800)
        assert.equal(clock.due,false)
        resume()
        now+=2700
        resume()
        assert.equal(clock.remaining(),100)
        now+=100
        assert.equal(clock.due,true)
        const old=clock.hold()
        clock.arm(2000)
        now+=1500
        old()
        assert.equal(clock.remaining(),500)
        const release=clock.hold()
        clock.cancel()
        release()
        assert.equal(clock.active,false)
        assert.equal(clock.due,false)
        """)

    def test_noop_and_blocked_changes_preserve_the_plan(self):
        verify("""
        const state={phase:'home',hidden:false,inHall:false}
        const calls=[]
        const router=SceneRouter.create({state:()=>state,release:()=>calls.push('release'),
            enter:hall=>calls.push(hall),leave:()=>calls.push('leave')})
        router.goToScene(false,true)
        for(const flag of ['film','blocked','guest','covered','taking','activeAlarm','black']){
            state[flag]=true
            router.goToScene(true,true)
            state[flag]=false
        }
        state.hidden=true
        router.requestTree()
        assert.deepEqual(calls,[])
        router.goToScene(true)
        assert.deepEqual(calls,['release',true])
        state.hidden=false
        router.requestTree()
        assert.deepEqual(calls,['release',true,'release','leave'])
        """)

    def test_legacy_sessions_and_edits_preserve_seats(self):
        verify(r"""
        const people=[{name:'Ada'},{name:'Danilo'},{name:'Nina'}]
        const old={people,awayPeople:[{name:'Lia'}],order:[2,0],step:'reveal'}
        const {all,ids,step}=DrawSession.validateGame(old)
        assert.equal(step,'reveal')
        assert.equal(all[3].present,false)
        const drawn=ids.map(i=>all[i])
        assert.deepEqual(DrawSession.reindex([all[1],all[3],all[2],all[0]],drawn),[1,2])
        assert.throws(()=>DrawSession.reindex(all.slice(1),drawn))
        for(const order of [[0,0],[3],[-1],[0.5],['1']])
            assert.throws(()=>DrawSession.validateGame({...old,order}))
        assert.throws(()=>DrawSession.validateGame({...old,finished:true}))
        assert.throws(()=>DrawSession.validateGame({...old,people:[...people,{name:'Z',pic:'x.jpg'}]}))
        const duplicate=[{name:'Niccolò'},{name:' NICCOLO\u0300 '}]
        assert.equal(DrawSession.canStart(duplicate),false)
        assert.deepEqual(DrawSession.validateGame({people:duplicate,order:[1]}).ids,[1])
        assert.equal(DrawSession.canStart([{name:'Ada'},{name:'Danilo',present:false}]),false)
        assert.deepEqual(DrawSession.parseBook(DrawSession.bookJSON(all)),all)
        """)

    def test_retry_commits_the_same_winner_and_demo_stays_private(self):
        verify("""
        const attempts=[],events=[]
        const data={rosterAll:[{name:'Anna'},{name:'Nico'}],order:[0],demo:false}
        const memory={setItem:(key,json)=>attempts.push(json),getItem:()=>attempts.at(-1)}
        const draw=DrawSession.create({
            memory,flush:async()=>{if(attempts.length===1)throw Error('offline')}
        },{
            read:step=>({...data,step}),warning:flag=>events.push(flag),
            retry:async()=>{events.push('retry');data.order.push(1);data.rosterAll[0].name='B'},
            saved:()=>events.push('saved')
        })
        await draw.commitDraw('reveal')
        assert.deepEqual(events,[true,'retry',false,'saved'])
        assert.equal(attempts[0],attempts[1])
        assert.deepEqual(draw.snapshot().order,[0])
        assert.equal(draw.snapshot().rosterAll[0].name,'Anna')
        assert.throws(()=>draw.restore({order:[]}))
        await draw.checkpoint('home')
        data.demo=true
        await draw.commitDraw('pair')
        await draw.checkpoint('end')
        assert.equal(attempts.length,2)
        """)

    def test_reports_close_each_gift_chain_and_freeze_the_names(self):
        verify(r"""
        for(let n=2;n<=24;n++){
            const {points,links}=DrawReport.layoutGifts(n,1280,720)
            assert.equal(points.length,n)
            assert.equal(links.length,n)
            assert.equal(new Set(points.map(String)).size,n)
            assert.equal(DrawReport.next(n-1,n),0)
            for(const link of links)assert.ok(link.arrow.every(Number.isFinite))
        }
        const list=[{name:'Nicolò'},{name:'Ada'}],files=[]
        const report=classic=>DrawReport.create({list,classic,fileLabel:'Regali',
            download:(file,label)=>{assert.equal(label,'Regali.txt');files.push(file.text())}})
        const gifts=report(true),independent=report(false)
        list[0].name='Changed'
        gifts.text()
        independent.text()
        assert.deepEqual(await Promise.all(files),['Nicolò → Ada\nAda → Nicolò','1. Nicolò\n2. Ada'])
        """)

    def test_album_rejects_late_frames_and_releases_only_imports(self):
        verify("""
        const pending=[],released=[]
        let active=true
        global.Image=class {
            classList={add(){}}
            decode(){return new Promise((ok,fail)=>pending.push({ok,fail}))}
            remove(){album.children=album.children.filter(img=>img!==this)}
            getAttribute(key){return this[key]}
        }
        const album={children:[],get lastElementChild(){return this.children.at(-1)},
            get childElementCount(){return this.children.length},
            append(img){this.children.push(img)},replaceChildren(){this.children=[]}}
        URL.createObjectURL=file=>'blob:'+file.name
        URL.revokeObjectURL=url=>released.push(url)
        const photos=ProjectionAlbum.create({album,pick:n=>n-1,warmImages(){},albumStatus(){},
            active:()=>active,interval:()=>0,changed(){}})
        assert.equal(photos.select([{name:'.hidden.jpg'},{name:'video.mp4'}]),false)
        photos.select([{name:'old.jpg'}])
        photos.select([{name:'new.jpg'}])
        pending[1].ok()
        await Promise.resolve()
        pending[0].ok()
        await Promise.resolve()
        assert.equal(album.childElementCount,1)
        assert.equal(album.lastElementChild.src,'blob:new.jpg')
        photos.clearFrame()
        const frame=photos.resume()
        active=false
        photos.pause()
        pending[2].ok()
        await frame
        assert.equal(album.childElementCount,0)
        photos.add('blob:capture')
        photos.add('blob:capture')
        assert.equal(photos.count,2)
        active=true
        const bad=photos.next()
        pending[3].fail()
        await bad
        photos.pause()
        assert.equal(photos.count,1)
        assert.equal(photos.first,'blob:capture')
        assert.deepEqual(released,['blob:old.jpg','blob:new.jpg'])
        const borrowed=photos.next()
        pending[4].fail()
        await borrowed
        photos.pause()
        assert.equal(photos.count,0)
        assert.deepEqual(released,['blob:old.jpg','blob:new.jpg'])
        photos.select([{name:'next.jpg'}])
        photos.clearFrame()
        pending[5].ok()
        await Promise.resolve()
        assert.equal(album.childElementCount,0)
        """)
