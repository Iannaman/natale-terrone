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
    const {StageProfiles}=require('./theme-profiles.js')
    const {StageThemes}=require('./stage-themes.js')
    const {StageProtocol}=require('./control-protocol.js')
    const {StageGames}=require('./game-rules.js')
    const {StageEvolution}=require('./evolution.js')
    const {StageArena}=require('./arena.js')
    const {StagePlan}=require('./show-plan.js')
    const {StageVillage}=require('./borgo.js')
    const {StageSmorfia}=require('./smorfia.js')
    // Build an isolated set of services from alternate catalogue data.
    function compile(change){
      const ctx=structuredClone({StageProfiles,StageProtocol})
      change(ctx.StageProfiles,ctx.StageProtocol.scenes)
      ctx.StageThemes=require('./stage-themes.js').createThemes(ctx.StageProfiles)
      ctx.StageGames=require('./game-rules.js').createGames(ctx.StageProtocol)
      ctx.StageEvolution=require('./evolution.js').createEvolution(ctx.StageGames)
      ctx.StagePlan=require('./show-plan.js').createPlan({...ctx,StageArena,StageVillage})
      ctx.Nights=require('./event-store.js').createEventStore(ctx)
      return ctx
    }
    const {createRoundController}=require('./round-controller.js')
    const {createRemoteDirector}=require('./remote-director.js')
    const assert=require('node:assert/strict'),P=StagePlan,V=StageVillage
    """
    return json.loads(subprocess.run(['node','-e',base+code],cwd=ROOT,check=True,
                                     stdout=subprocess.PIPE,encoding='utf-8').stdout)


class Games(unittest.TestCase):
    def test_mobile_registry(self):
        keys,mobile=js("console.log(JSON.stringify([Object.keys(P.labels),P.mobile]))")
        self.assertCountEqual(keys,tel.SCENES)
        self.assertCountEqual(mobile,[k[4:] for k in tel.ACTIONS if k.startswith('cue-')])
        self.assertIn(b'export const StageProtocol = ',tel.handset_page())
        self.assertNotIn(b'window.StageProtocol',tel.handset_page())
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
        const plan=P.fresh(P.setup('neutral')), room={}, turns=createRoundController({StageEvolution,StageGames,StagePlan},plan,()=>now)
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
        const state=createRemoteDirector({StageGames,StagePlan,StageProtocol}).snapshot(desk,s,{visible:true,canOperate:true})
        assert.ok(state.allowed.includes('return-round'))
        assert.ok(!state.allowed.includes('reveal'))
        assert.ok(!JSON.stringify(state).includes('Privato'))
        assert.equal(state.protocol,StageProtocol.version)
        console.log(true)
        """))

    def test_paper_awards_undo_and_loss_of_live_cards(self):
        self.assertTrue(js("""
        const A=StageArena,b=A.fresh()
        b.drawn=[1]
        A.assign(b,{index:0})
        assert.equal(b.manual,undefined)
        b.drawn=Array.from({length:15},(_,i)=>15-i)
        for(let index=0;index<5;index++)A.assign(b,{index,winner:'Anna'})
        assert.deepEqual(A.validate(b),b)
        assert.equal(A.canDraw(b,null),false)
        A.assign(b,{index:4,undo:true})
        assert.equal(A.canDraw(b,null),true)
        assert.deepEqual(b.manual[0],[1,'Anna'])
        b.digital=true
        assert.equal(A.lost(b,null),true)
        assert.equal(A.canDraw(b,null),false)
        assert.equal(A.canDraw(b,{board:{id:b.id,count:1,step:15,prizes:[]}}),true)
        assert.equal(A.packet(b,true).digital,undefined)
        assert.throws(()=>A.validate({...b,manual:[[15,'early'],null,null,null,null]}))
        assert.throws(()=>A.validate({...b,manual:[null,null,null,null,[1,'a'.repeat(25)]]}))
        console.log(true)
        """))

    def test_village_private_clues_double_vote_and_recovery(self):
        self.assertTrue(js("""
        const setup={count:6,names:['Anna','Ugo','A','B','C','D'],music:false,roles:['seer','medium','mayor']}
        const s=P.fresh(P.setup('neutral'))
        s.villageSetup=setup
        const people=['wolf','guard','seer','medium','mayor','local'].map((role,i)=>({seat:i+1,role,alive:true}))
        const v=V.restore(setup,people,'night',3)
        v.players.forEach((p,i)=>p.name=setup.names[i])
        assert.deepEqual(V.targets(v,v.players[2]).map(t=>t.seat),[1,2,4,5,6])
        V.advance(v,{1:4,2:4,3:1})
        assert.deepEqual(V.packet(v).clues,[[3,'Notte 3 · Posto 1 è un lupo']])
        assert.ok(!JSON.stringify(V.packet(v)).includes('Anna'))
        V.advance(v)
        V.advance(v,{1:2,5:6})
        assert.equal(v.players[5].alive,false)
        assert.equal(v.phase,'night')
        assert.match(v.players[3].clue,/Posto 6 era Paesano/)
        assert.deepEqual(P.validate(s,s.theme).villageSetup,setup)
        assert.equal(P.template({show:s}).villageSetup,undefined)
        assert.equal(P.fresh(s).villageSetup,undefined)
        assert.throws(()=>V.restore(setup,people,'deal',2))
        assert.throws(()=>V.restore(setup,people.map(p=>({...p,seat:1})),'talk',2))
        assert.throws(()=>V.start([1,2,3,4,5],null,['guard']))
        assert.throws(()=>V.start([1,2,3,4,61]))
        assert.throws(()=>V.restore(setup,people.map(p=>({...p,role:'local'})),'talk',2))
        assert.throws(()=>V.setup({...setup,count:5}))
        assert.throws(()=>V.setup({...setup,roles:['seer','seer']}))
        for(let n=5;n<=20;n++){
         const game=V.start(Array.from({length:n},(_,i)=>i+1),null,setup.roles)
         for(const role of setup.roles)assert.equal(game.players.filter(p=>p.role===role).length,1)
        }
        console.log(true)
        """))

    def test_phase_scores_are_playable_distinct_and_cached(self):
        self.assertTrue(js("""
        const {VillageMusic}=require('./village-music.js')
        ;(async()=>{
          const files=new Set()
          for(const phase of Object.keys(V.phases)){
           const file=VillageMusic.track(phase)
           assert.equal(file,VillageMusic.track(phase))
           const data=Buffer.from(await file.arrayBuffer())
           assert.equal(data.toString('ascii',0,4),'RIFF')
           assert.equal(data.toString('ascii',8,12),'WAVE')
           assert.equal(data.readUInt32LE(40),data.length-44)
           assert.ok(data.subarray(44).some(b=>b))
           files.add(data.length)
          }
          assert.equal(files.size,5)
          console.log(true)
        })()
        """))

    def test_round_variants_use_the_same_engine_without_merging_history(self):
        self.assertTrue(js("""
        const ctx=compile((_,scenes)=>{
          for(const id of StageGames.rounds){
            scenes['alt-'+id]={...scenes[id],round:7,quick:false}
          }
        })
        const plan=ctx.StagePlan,row=ctx.Nights.create('Prova','2026-12-30','neutral')
        const show=row.show=plan.fresh(plan.setup('neutral'))
        const turns=createRoundController(ctx,show,()=>0),room={}
        const handset=createRemoteDirector(ctx)
        show.evo=ctx.StageEvolution.defaults()
        show.evo.song=['Uno','Due','Tre',0]
        for(const key of StageGames.rounds){
          const id='alt-'+key,g=ctx.StageGames.round(id)
          show.steps.push({key:id,seconds:0})
          const desk={state:{key:id,canRun:true,duelReady:true,canChallenge:true},available:k=>plan.available(show,k)}
          const state=handset.snapshot(desk,show,{visible:true,canOperate:true})
          assert.equal(state.scene,id)
          assert.ok(state.allowed.includes(id)&&!state.allowed.includes(key))
          turns.start(id,0,1,room)
          assert.equal(turns.remaining(),7000)
          const packet=turns.audience(id,room)
          assert.equal(packet?.kind,g.wire)
          if(!g.online&&!g.judged)turns.move('answer',{team:1,choice:show.round.correct},room)
          turns.move('close',null,room)
          if(g.online)turns.seal({turn:packet.turn,answers:[null,show.round.correct,null],order:[1]},room)
          if(g.judged)turns.move('judge',1,room)
          assert.ok(turns.ready())
          plan.reveal(show)
          assert.equal(show.history.at(-1).kind,id)
          assert.equal(ctx.StageEvolution.points(show.round)[1],g.fast?2:g.points?1:0)
        }
        const backup=JSON.parse(ctx.Nights.backup(row))
        const copy=ctx.Nights.unpack(backup)
        assert.deepEqual([...plan.scores(copy.show)],[0,7,0])
        assert.equal(copy.show.history.length,StageGames.rounds.length)
        assert.throws(()=>P.validate(backup.show,'neutral'))
        console.log(true)
        """))

    def test_invalid_module_cannot_replace_a_working_contract(self):
        self.assertTrue(js("""
        compile(()=>{})
        for(const change of [
          p=>p.themes.push({...p.themes[0]}),p=>p.templates[0].theme='assente',
          p=>p.themes[0].art='M0 0"><text>',p=>p.themes[0].colors.sky='red',
          p=>p.themes[1].music='../file.mp3',p=>p.themes[0].steps='welcome sconosciuto',
          (_,s)=>s.quiz.engine='assente',(_,s)=>s.quiz.round=21,(_,s)=>s.quiz.quick='true',
          (_,s)=>s.quiz.live=true,(_,s)=>s.quiz.points=false,(_,s)=>s.quiz.board=true,
          (_,s)=>s.pick00={...s.quiz},(_,s)=>s.mute={...s.quiz},(_,s)=>s.copy={...s.tombola}
        ])assert.throws(()=>compile(change))
        assert.ok(Object.isFrozen(StageGames.get('quiz')))
        assert.ok(Object.isFrozen(StageThemes.get('neutral').colors))
        assert.ok(Object.isFrozen(StagePlan.presets.birthday))
        console.log(true)
        """))

    def test_duplicate_move_remove_preserves_occurrence_and_cursor(self):
        self.assertTrue(js("""
        const {PlanPanel}=require('./plan-panel.js')
        const s=P.fresh(P.setup('neutral'))
        s.steps=[{key:'quiz',seconds:0},{key:'quiz',seconds:0},{key:'slides',seconds:0}]
        s.index=1
        const anchor=s.steps[1],edit=(i,op,key)=>PlanPanel.edit(s,i,op,key)
        assert.equal(edit(0,'duplicate').selected,1)
        assert.equal(s.steps[s.index],anchor)
        assert.equal(edit(2,'down').selected,3)
        assert.equal(s.steps[s.index],anchor)
        assert.equal(edit(3,'down'),null)
        edit(3,'remove')
        assert.equal(s.index,2)
        edit(0,'remove')
        assert.equal(s.index,1)
        s.hiddenGames=['quiz']
        assert.equal(edit(0,'duplicate'),null)
        assert.equal(edit(0,'add','quiz'),null)
        assert.equal(edit(0,'add','missing'),null)
        assert.equal(edit(0,'add','moment').selected,2)
        assert.equal(P.after(s,s.index),2)
        console.log(true)
        """))

    def test_inactive_boards_reject_commands_and_do_not_leak_packets(self):
        self.assertTrue(js("""
        const {BoardSession}=require('./board-session.js')
        let engine='',updates=0
        const show=P.fresh(P.setup('neutral'))
        const b=BoardSession.create({show,bridge:{ready:()=>true},panels:new Map(),
          publish:()=>updates++,context:()=>({engine})})
        assert.equal(b.command('draw'),false)
        engine='bingo'
        b.current.enter()
        assert.ok(b.command('draw'))
        assert.ok(b.packet('bingo'))
        engine='village'
        assert.equal(b.packet('bingo'),null)
        assert.equal(b.command('new-board'),false)
        assert.equal(b.command('draw'),false)
        assert.equal(b.packet('village'),null)
        assert.equal(updates,1)
        assert.equal(show.board.drawn.length,1)
        console.log(true)
        """))
