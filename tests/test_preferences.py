"""Portable event fields are opt-in. Extra console controls stay local."""
import unittest

from test_runtime import exercise


def run_case(code):
    exercise("""
      for(const module of ['draw-session','theme-profiles','stage-themes','camera-games','event-preferences'])require('./'+module+'.js')
      const elements=new Map(EventPreferences.keys.map(id=>[id,{tagName:'INPUT',type:'text',id,value:''}]))
      const el=id=>elements.get(id)
      const checkbox=id=>Object.assign(el(id),{type:'checkbox',checked:true})
      const options=(id,...values)=>Object.assign(el(id),{
        tagName:'SELECT',type:'select-one',options:values.map(value=>({value})),value:values[0]
      })
      for(const id of ['slideOrb','camDecor','automatic'])checkbox(id)
      options('modeChoice','shake','shot')
      options('slideFrameStyle','orb','cinema')
      options('hallFrameStyle','orb','neon')
      options('videoFixed','prima')
      options('fps','24','30','60')
      Object.assign(el('photoSec'),{type:'number',min:'1',max:'60',defaultValue:'5'})
      const prefs=EventPreferences.bind({lookup:el,pointers:{Standard:1},validateMedia(data){
        if(data.logo==='bad')throw Error('logo')
      }})
      const base=()=>prefs.pack('Nome',{
        pointer:'Standard',sound:false,music:true,autoPaused:false,
        guests:[{name:'Ada',present:true,pic:''}]
      })
    """ + code)


class PreferenceTests(unittest.TestCase):
    def test_explicit_control_set_and_stable_references(self):
        run_case("""
        const keys=EventPreferences.keys
        assert.equal(keys.length,new Set(keys).size)
        for(const id of ['cameraChoice','micChoice','names','nightTitle','logoFile','phoneCode','liveStyle']){
          assert.ok(!keys.includes(id))
          elements.set(id,{id,value:'privato'})
        }
        const original=el('fps')
        elements.set('fps',{id:'fps',value:'60'})
        const saved=base()
        assert.deepEqual(Object.keys(saved.values),keys)
        assert.ok(!JSON.stringify(saved).includes('privato'))
        assert.equal(saved.values.fps,'24')
        assert.equal(saved.values.photoSec,'5')
        saved.values.fps='30'
        prefs.apply(saved.values)
        assert.equal(original.value,'30')
        assert.equal(el('fps').value,'60')
        """)

    def test_only_migrate_after_validating_entire_settings_object(self):
        run_case("""
        const saved=base()
        delete saved.fullEventName
        for(const id of ['momentText','slideOrb','camDecor','slideFrameStyle','hallFrameStyle'])delete saved.values[id]
        saved.values.eventSuffix=' Insieme '
        saved.values.oldSessionSecret='forget'
        saved.values.videoFixed='seconda'
        saved.logo='bad'
        const original=structuredClone(saved)
        assert.throws(()=>prefs.validate(saved),/logo/)
        assert.deepEqual(saved,original)
        delete saved.logo
        const people=prefs.validate(saved)
        people[0].name='B'
        assert.equal(saved.guests[0].name,'Ada')
        assert.equal(saved.values.eventSuffix,'Natale Insieme')
        assert.equal(saved.values.slideFrameStyle,'orb')
        assert.equal(saved.values.slideOrb,true)
        assert.equal(saved.values.videoFixed,'seconda')
        assert.equal(Object.hasOwn(saved.values,'oldSessionSecret'),false)
        const normalized=structuredClone(saved)
        prefs.validate(saved)
        assert.deepEqual(saved,normalized)
        """)

    def test_reject_invalid_settings_before_applying_any_fields(self):
        run_case("""
        for(const change of [
          {music:'false'},{sound:{}},{autoPaused:1},{pointer:['Standard']},{pointer:'unknown'},
          {values:[]},{guests:[{name:'x'}]},{eventTheme:'unknown'}
        ])assert.throws(()=>prefs.validate({...base(),...change}))
        for(const [key,value] of [
          ['fps','120'],['photoSec',''],['photoSec','61'],['photoSec','Infinity'],
          ['slideOrb','false'],['modeChoice','unknown'],['eventSuffix',1]
        ]){
          const data=base()
          data.values[key]=value
          assert.throws(()=>prefs.validate(data))
        }
        const original=base()
        original.eventTheme='birthday'
        original.values.modeChoice='shot'
        assert.throws(()=>prefs.validate(original))
        assert.deepEqual(base().values.modeChoice,'shake')
        """)

    def test_unsafe_or_missing_control_is_rejected_at_bind_time(self):
        run_case("""
        for(const replacement of [null,{id:'fps',type:'file',tagName:'INPUT'},
                                  {id:'fps',type:'password',tagName:'INPUT'},{id:'other'}]){
          assert.throws(()=>EventPreferences.bind({lookup:id=>id==='fps'?replacement:el(id)}),/fps/)
        }
        """)

    def test_camera_activities_share_pool_and_migrate_older_events_safely(self):
        run_case("""
        const cues={choose:a=>a[0],randomLine:()=> 'ritmo',menus:{photo:()=> 'foto',video:()=> 'video'}}
        const plain=CameraGames.create('sequence',cues),winter=CameraGames.create('chain',cues)
        for(const k of CameraGames.pool){
          assert.ok(EventPreferences.keys.includes('pool-'+k))
          assert.ok(plain.instruction(k))
          assert.ok(winter.instruction(k))
          checkbox('pool-'+k)
        }
        assert.equal(plain.games.mistletoe.decor,'kiss')
        assert.equal(winter.games.mistletoe.decor,'mistletoe')
        assert.equal(plain.instruction('dance'),'ritmo')
        for(const id of ['video','photo','kiss','dance']){
          assert.equal(plain.shortcuts[plain.games[id].key.toLowerCase()],id)
        }
        const saved=base()
        delete saved.values['pool-freeze']
        prefs.validate(saved)
        assert.equal(saved.values['pool-freeze'],false)
        assert.equal(saved.values['pool-toast'],true)
        """)
