import { CameraGames } from './camera-games.js'
import { $, check, choose, pick } from './stage-tools.js'

export function createCameraCues(night,lottery){
 const cueMenus={}
 function setupCue(kind,initial){
  const input=$(kind+'Lines'),random=$(kind+'Random'),fixed=$(kind+'Fixed'),key='nt-cue-'+kind
  let list=[],last=''
  input.value=initial.join('\n')
  try{
   const saved=JSON.parse(night.nt.memory.getItem(key))
   if(saved&&typeof saved.lines==='string'){input.value=saved.lines;random.checked=!!saved.random;last=saved.fixed}
  }catch{}
  function refresh(){
   const wanted=fixed.value||last
   list=[...new Set(input.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))]
   if(!list.length)list=[initial[0]]
   fixed.replaceChildren(...list.map(x=>new Option(x,x)))
   fixed.value=list.includes(wanted)?wanted:list[0]
   fixed.disabled=random.checked
   try{night.nt.memory.setItem(key,JSON.stringify({lines:input.value,random:random.checked,fixed:fixed.value}))}catch{}
  }
  input.oninput=random.onchange=fixed.onchange=refresh
  refresh();last=''
  cueMenus[kind]=()=>{
   const pool=list.length>1?list.filter(x=>x!==last):list
   last=random.checked?pool[pick(pool.length)]:fixed.value
   return last
  }
 }
 setupCue('photo',['Mettiti in posa!','Facciamoci una foto!'])
 setupCue('video',['VIDEO IN PARTENZA'])
 const cameraGames=CameraGames.create(night.theme.rule,{choose,randomLine,menus:cueMenus})
 const {games,instruction,pool:variants,shortcuts:cameraKeys}=cameraGames
 const recentLines={}
 function randomLine(id,fallback){
  const a=$(id).value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  return recentLines[id]=choose(a,recentLines[id])||fallback
 }
 function ring(n,total,beep){
  const el=$('counter');el.hidden=false;el.textContent=n
  el.style.setProperty('--sweep',360*n/total+'deg')
  if(beep&&n&&check('beeps')&&lottery.on)lottery.bell(n===1?990:660,.15)
 }
 function setCue(text){
  const title=$('cue').querySelector('span')
  title.textContent=text;title.style.fontSize=''
  let size=parseFloat(getComputedStyle(title).fontSize)
  while(title.offsetHeight>innerHeight*.112&&size>10){size*=.9;title.style.fontSize=size+'px'}
 }
 $('openShows').onclick=()=>{$('challenges').open=true;$('challenges').scrollIntoView({block:'start'})}
 $('camDecor').checked=lottery.pref.camDecor!==false
 $('camDecor').onchange=()=>{lottery.pref.camDecor=check('camDecor');lottery.savePrefs()}
 cameraGames.bindPool($('gamePool'))
 function readSeconds(field){
  const n=Math.max(1,Math.min(60,Math.round(Number(field.value||5))))
  field.value=n;return n
 }
 for(const id of ['photoSec','videoSec'])$(id).onchange=()=>readSeconds($(id))
 return Object.freeze({games,variants,cameraKeys,instruction,randomLine,readSeconds,ring,setCue})
}
