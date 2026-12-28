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
    for(const f of ['stage-themes','evolution','arena','show-plan','borgo','smorfia'])require('./'+f+'.js')
    const assert=require('node:assert/strict'),P=StagePlan,V=StageVillage
    """
    return json.loads(subprocess.run(['node','-e',base+code],cwd=ROOT,check=True,
                                     stdout=subprocess.PIPE,encoding='utf-8').stdout)


class Games(unittest.TestCase):
    def test_mobile_registry(self):
        keys,mobile=js("console.log(JSON.stringify([Object.keys(P.labels),P.mobile]))")
        self.assertCountEqual(keys,tel.SCENES)
        self.assertCountEqual(mobile,[k[4:] for k in tel.ACTIONS if k.startswith('cue-')])
        html=(ROOT/'collaudo/telefono.html').read_text(encoding='utf-8')
        menu=re.search(r'<select id="cue".*?</select>',html,re.S)[0]
        self.assertCountEqual(mobile,re.findall(r'<option value="(\w+)"',menu))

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
