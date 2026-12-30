import { CameraGames } from './camera-games.js'
import { DrawSession } from './draw-session.js'
import { StageThemes } from './stage-themes.js'

/* Only these controls are part of the portable event format. Bind them once,
   before a console can move them into another panel. Device IDs, file inputs,
   live prompts and the search box must never become settings by accident. */
export const EventPreferences=(()=>{
 const format='nt-serata-10.6'
 const groups={
  hall:'hallStyle orbEnabled hallFrameStyle videoSize',
  photo:'hallKiss hallDelay photoSec snapLight photoLines photoRandom photoFixed afterLines holdPhoto',
  video:'autoMovie movieDelay duration videoSec clipAudio videoLines videoRandom videoFixed',
  games:['autoGames','gamesDelay',...CameraGames.pool.map(k=>'pool-'+k),'danceLines'].join(' '),
  capture:'rest beeps camDecor roll addAlbum',
  slides:'wholePicture every slideOrb slideFrameStyle slideSize',
  finale:'countEnabled momentText deadline alarmStyle flashDance',
  event:'eventSuffix wishes ride orb modeChoice tasks',
  draw:'birds squirrel motion chimes winter twinkle party automatic sign music village confetti characters speech',
  audio:'limit singEnabled verses lineTime quips phrases',
  cast:'guest0 guest1 guest2 guest3 guest4 guest5',
  devices:'level quality mirror gain fps awake'
 }
 const keys=Object.freeze(Object.values(groups).flatMap(group=>group.split(' ')))
 const record=value=>!!value&&typeof value==='object'&&!Array.isArray(value)

 function migrate(data,theme){
  const values={momentText:theme.moment,slideOrb:true,slideFrameStyle:theme.frame,hallFrameStyle:theme.rule==='chain'?'orb':'neon',
   camDecor:true,...data.values}
  // Never opt an older event into newly installed automatic challenges.
  for(const id of CameraGames.pool)if(!Object.hasOwn(values,'pool-'+id))values['pool-'+id]=false
  if(data.fullEventName!==true){
   const old=values.eventSuffix
   if(typeof old!=='string'||old.length>24)throw Error('Nome precedente non valido.')
   values.eventSuffix='Natale '+(old.trim().replace(/^Natale\s+/i,'').trim()||'Terrone')
  }
  if(theme.rule==='sequence'&&!['shake','beat','showtime','random'].includes(values.modeChoice))
   throw Error('Modalità di estrazione incompatibile con il tema.')
  return values
 }
 function read(el){
  if(el.type==='checkbox')return el.checked
  if(el.type==='number'){
   const n=el.value===''?Number(el.defaultValue):Number(el.value)
   return String(Math.max(+el.min,Math.min(+el.max,n)))
  }
  return el.value
 }
 function valid(el,value){
  if(el.type==='checkbox')return typeof value==='boolean'
  if(typeof value!=='string'||value.length>500000||el.maxLength>0&&value.length>el.maxLength)return false
  // The fixed message options are rebuilt from the imported lines at apply time.
  if(el.tagName==='SELECT'&&el.id!=='photoFixed'&&el.id!=='videoFixed')
   return [...el.options].some(o=>o.value===value)
  if(el.type==='range'||el.type==='number')
   return !!value.trim()&&Number.isFinite(+value)&&+value>=+el.min&&+value<=+el.max
  return true
 }
 function bind({lookup,pointers,validateMedia}){
  const fields=keys.map(key=>{
   const el=lookup(key)
   if(!el||el.id!==key||!['INPUT','SELECT','TEXTAREA'].includes(el.tagName)||
      ['file','password','hidden'].includes(el.type))throw Error('Controllo della serata non valido · '+key)
   return el
  })
  function pack(title,options){
   const values=Object.fromEntries(fields.map(el=>[el.id,read(el)]))
   values.eventSuffix=title
   return {...options,format,fullEventName:true,values}
  }
  function validate(data){
   if(data?.format!==format||!record(data.values)||typeof data.pointer!=='string'||!Object.hasOwn(pointers,data.pointer))
    throw Error('Impostazioni non valide.')
   for(const flag of ['autoPaused','sound','music']){
    if(data[flag]!==undefined&&typeof data[flag]!=='boolean')throw Error('Impostazione non valida · '+flag)
   }
   const guests=DrawSession.readRows(data.guests)
   const values=migrate(data,StageThemes.get(data.eventTheme))
   const accepted={}
   for(const el of fields){
    if(!valid(el,values[el.id]))throw Error('Impostazione non valida · '+el.id)
    accepted[el.id]=values[el.id]
   }
   validateMedia(data)
   // Keep the 11.x callback contract. Do not partially migrate a failed import.
   data.values=accepted
   data.fullEventName=true
   data.guests=DrawSession.copyList(guests)
   return guests
  }
  function apply(values){
   for(const el of fields){
    if(el.type==='checkbox')el.checked=values[el.id]
    else el.value=values[el.id]
    el.oninput?.()
    el.onchange?.()
   }
  }
  return {pack,validate,apply}
 }
 return {keys,bind}
})()
