"""Cross-check the JS scene registry, the Python protocol and offline game rules."""
import json
from pathlib import Path
import re
import subprocess
import sys
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'collaudo'))
import telecomando as tel
sys.path.pop(0)


def js(code):
    base="""
    global.window=globalThis
    for(const f of ['stage-themes','control-protocol','evolution','arena','show-plan','borgo','smorfia','round-controller','remote-director','capture-engine'])require('./'+f+'.js')
    const assert=require('node:assert/strict'),P=StagePlan,V=StageVillage
    """
    return json.loads(subprocess.run(['node','-e',base+code],cwd=ROOT,check=True,
                                     stdout=subprocess.PIPE,encoding='utf-8').stdout)


class Games(unittest.TestCase):
    def test_mobile_registry(self):
        keys,mobile=js("console.log(JSON.stringify([Object.keys(P.labels),P.mobile]))")
        self.assertCountEqual(keys,tel.SCENES)
        self.assertCountEqual(mobile,[k[4:] for k in tel.ACTIONS if k.startswith('cue-')])
        self.assertIn(b'window.StageProtocol = ',tel.handset_page())
        self.assertIn(b'new Option(sceneNames[k],k)',tel.handset_page())
        self.assertCountEqual(js("console.log(JSON.stringify(Object.keys(P.labels).filter(P.game)))"),tel.ROUNDS)
        self.assertCountEqual(js("console.log(JSON.stringify(P.games))"),tel.GAMES)

    def test_plan_visibility_legacy_roundtrip_and_skips(self):
        self.assertTrue(js("""
        const s=P.fresh(P.setup('neutral'))
        assert.deepEqual(P.validate(s,s.theme),s)
        s.steps=['welcome','quiz','lupi','tombola','slides','lupi'].map(key=>({key,seconds:0}))
        s.hiddenGames=['quiz','lupi'];s.smorfia=true
        const plan=P.validate(JSON.parse(JSON.stringify(s)),s.theme)
        assert.deepEqual(P.template({show:s}).hiddenGames,s.hiddenGames)
        assert.equal(plan.smorfia,true)
        assert.equal(P.after(plan,0),3)
        assert.equal(P.after(plan,4),-1)
        plan.hiddenGames=[]
        assert.equal(P.after(plan,0),1)
        for(const hiddenGames of [['quiz','quiz'],['slides'],[null],'lupi'])assert.throws(()=>P.clean({...s,hiddenGames}))
        assert.throws(()=>P.clean({...s,smorfia:'true'}))
        console.log(true)
        """))

    def test_all_illustrations(self):
        self.assertEqual(js("""
        const images=new Set()
        const document={createElement(){return {append(){}}}}
        for(let i=1;i<=90;i++){
         const parent={ownerDocument:document,append(f){images.add(f.innerHTML.split('viewBox')[1])}}
         assert.ok(StageSmorfia.name(i))
         StageSmorfia.render(parent,i)
        }
        console.log(JSON.stringify([images.size,StageSmorfia.name(90)]))
        """),[90,'’A paura'])

    def test_village_roles_protection_tie_and_both_endings(self):
        self.assertTrue(js("""
        for(let n=5;n<=20;n++){
         const v=V.start(Array.from({length:n},(_,i)=>i+1))
         assert.equal(v.players.filter(t=>t.role==='wolf').length,Math.floor(n/4))
         assert.equal(v.players.filter(t=>t.role==='guard').length,1)
        }
        assert.throws(()=>V.start([1,2,3,4,4]))
        const v=V.start([1,2,3,4,5])
        v.players.forEach((p,i)=>p.role=['wolf','guard','local','local','local'][i])
        V.advance(v)
        assert.equal(v.phase,'night')
        assert.equal(V.actors(v).length,2)
        V.advance(v,{1:4,2:4})
        assert.ok(v.players.every(p=>p.alive))
        V.advance(v)
        V.advance(v,{1:2,2:1,3:3})
        assert.equal(v.phase,'night')
        assert.ok(v.players.every(p=>p.alive))
        V.advance(v,{1:4,2:5})
        assert.ok(!v.players[3].alive)
        V.advance(v)
        const other=structuredClone(v)
        V.advance(v,{1:3,2:1,3:1,4:2})
        assert.equal(v.phase,'end');assert.match(v.outcome,/Vince il borgo/)
        V.advance(other,{1:2,2:1,3:2,5:2})
        V.advance(other,{1:5})
        assert.equal(other.phase,'end');assert.match(other.outcome,/Vincono i lupi/)
        console.log(true)
        """))

    def test_round_boundaries_all_kinds_and_stale_vote(self):
        self.assertTrue(js("""
        let now=0
        const plan=P.fresh(P.setup('neutral')), room={}, turns=RoundController(plan,()=>now)
        plan.hiddenGames=['quiz']
        for(const k of ['lupi','tombola','quiz','missing'])assert.throws(()=>turns.start(k,0,0,room))
        assert.equal(plan.round,null)
        plan.hiddenGames=[]
        plan.evo=StageEvolution.defaults()
        plan.evo.song=['A','B','C',2]
        for(const k of ['quiz','poll','mime','sfida','lampo','canzone','duello']){
         const live=StageEvolution.online(k)
         turns.start(k,0,0,room)
         const duration=StageProtocol.scenes[k].round*1000
         assert.equal(turns.remaining(),duration)
         now+=500
         turns.pause()
         now+=60000
         assert.equal(turns.remaining(),duration-500)
         if(live)assert.equal(turns.move('resume',null,{}),false)
         turns.move('resume',null,room)
         now+=duration-500
         turns.move('answer',{team:0,choice:0},room)
         assert.equal(plan.round.answers[0],null)
         assert.equal(plan.round.phase,'closed')
         if(live){
          const {turn}=turns.audience(k,room)
          const res={turn,answers:[0,null,null],order:[0]}
          assert.equal(turns.seal(res,{}),false)
          assert.equal(turns.seal({...res,turn:turn-1},room),false)
          assert.equal(turns.ready(),false)
          assert.equal(turns.seal(res,room),true)
          assert.equal(turns.seal(res,room),false)
         }
         if(k==='duello'){
          assert.equal(turns.ready(),false)
          turns.move('judge',2,room)
         }
         assert.ok(turns.ready())
         P.reveal(plan)
         P.reveal(plan)
         P.validate(JSON.parse(JSON.stringify(plan)),plan.theme)
        }
        assert.equal(plan.history.length,7)
        console.log(true)
        """))

    def test_phone_return_from_slides_does_not_expose_a_private_step(self):
        self.assertTrue(js("""
        const s=P.fresh(P.setup('neutral'))
        s.steps[0].name='Privato'
        const desk={state:{canRun:true,key:'slides',kind:'quiz',phase:'closed',canReveal:true},
                    active:true,available:k=>P.available(s,k)}
        const state=RemoteDirector.snapshot(desk,s,{visible:true,canOperate:true})
        assert.ok(state.allowed.includes('return-round'))
        assert.ok(!state.allowed.includes('reveal'))
        assert.ok(!JSON.stringify(state).includes('Privato'))
        assert.equal(state.protocol,StageProtocol.version)
        console.log(true)
        """))
