import { CaptureSchedule } from './capture-schedule.js'
import { $, check, choose, pick } from './stage-tools.js'

// Keep selection, pauses and deadlines private. Read live blockers again at dispatch.
export function createAutomation({night,operator,view,clock,cues,photos,captures,host}){
 const {games,variants}=cues
 const {pause:pauseAlbum,resume:resumeAlbum}=photos
 const {lowReserve,updateMediaLinks}=captures
 $('autoMovie').onchange=()=>{$('movieTiming').hidden=!check('autoMovie');}
 for(const [id,key] of [['hallDelay','hallKiss'],['movieDelay','autoMovie']])$(id).onchange=()=>capturePlan.invalidate(key)
 $('gamesDelay').innerHTML=$('hallDelay').innerHTML;$('gamesDelay').value='180'
 $('gamesDelay').onchange=()=>capturePlan.invalidate('autoGames')
 $('autoGames').onchange=()=>{capturePlan.invalidate('autoGames')}
 function modes(){return ['hallKiss','autoMovie','autoGames']}
 function autoEnabled(){return modes().some(id=>check(id))||!!(host.inHall&&operator()?.festivalAuto)}
 // Selections live in the event. An elapsed deadline never grants permission to resume.
 let autoPaused=false
 const autoNames={hallKiss:'Kiss Cam',autoMovie:'Video',autoGames:'Sfide'}
 function held(){return autoPaused||!!operator()?.planActive}
 function pauseAuto(){
  capturePlan.reset()
  if(!autoPaused&&autoEnabled()){
   autoPaused=true
   night.nt.dirty()
   hallButtons()
  }
 }
 function resumeBlock(){
  if(operator()?.planActive)return 'Scaletta attiva'
  if(view.hidden)return 'Avvia Slideshow o Giostra'
  if(host.black)return 'Ripristina la proiezione'
  if(operator()?.guestActive)return 'Disconnetti Live Guest'
  if(host.camera.currentTake||operator()?.festivalActive||host.reel.active||clock.active||clock.preview||host.pending||host.suspended||document.hidden||document.querySelector('dialog[open]:not(#desk)'))return 'Attendi la fine dell’attività'
  if(night.loadFailure||captures.error||lowReserve())return 'Verifica il salvataggio'
  if(host.inputs.pending||host.inputs.blocked('video')&&modes().some(check))return 'Verifica la webcam sul PC'
  return ''
 }
 function resumeAuto(){
  if(!autoPaused||!autoEnabled()||resumeBlock())return
  autoPaused=false
  capturePlan.reset()
  operator()?.enterFestival()
  initCameraMode()
 }
 function automationStatus(){
  const enabled=autoEnabled()
  if(!enabled)return {mode:'off'}
  const mode=operator()?.planActive?'plan':autoPaused?'paused':'ready'
  const reason=resumeBlock()
  const summary=modes().filter(check).map(id=>{
   const interval=$(delays[id]).selectedOptions[0]?.textContent||''
   const unavailable=id==='autoMovie'&&!canFilm()?' · verifica audio':id==='autoGames'&&!pool().length?' · nessuna sfida disponibile':''
   return autoNames[id]+' · '+interval+unavailable
  })
  if(host.inHall)summary.push(...operator()?.pendingLabels)
  const state=mode==='ready'?(reason?'Automatismi in attesa · '+reason:operator()?.deskOpen?'Automatismi pronti alla chiusura della regia':'Automatismi abilitati'):
   'Automatismi in pausa · '+(reason||'Alla riattivazione gli intervalli ripartono da zero')
  return {mode,state,summary:summary.join('   /   '),canResume:mode==='paused'&&!reason,canClear:!host.camera.currentTake&&!operator()?.festivalActive&&!host.pending}
 }
 function hallButtons(){
  for(const [id,label] of [['roll','Scorri foto'],['hallKiss','Kiss Cam'],['autoMovie','Video casuali']]){
   const btn=$({roll:'rollBtn',hallKiss:'kissBtn',autoMovie:'movieBtn'}[id])
   btn.hidden=!!clock.preview
   btn.textContent=label+(check(id)?id!=='roll'&&held()?' · in pausa':' ✓':' ✕')
   btn.setAttribute('aria-pressed',String(check(id)))
   btn.onclick=()=>{
    if(host.camera.currentTake)return
    $(id).checked=!check(id)
    if(id==='roll'){pauseAlbum();resumeAlbum()}
    else $(id).onchange()
    initCameraMode()
   }
  }
  view.dataset.auto=held()&&autoEnabled()?'Automatismi in pausa':[check('hallKiss')?'Kiss Cam':'',check('autoMovie')?'Video casuali':'',check('autoGames')?'Sfide':'',host.inHall&&operator()?.festivalAuto?'Palco / Crowd':''].filter(Boolean).join(' · ')
 }
 $('hallKiss').onchange=()=>{$('hallTiming').hidden=!check('hallKiss')}
 function disableAuto(){
  operator()?.disarmFestival()
  autoPaused=false
  for(const id of modes()){$(id).checked=false;$(id).onchange()}
  capturePlan.reset();hallButtons()
  $('toggleAuto').setAttribute('aria-pressed','false');$('toggleAuto').hidden=true
 }
 $('rest').onchange=()=>{$('rest').value=Math.max(0,Math.min(3600,Math.round(Number($('rest').value||60))))}
 let lastGame=''
 const delays={hallKiss:'hallDelay',autoMovie:'movieDelay',autoGames:'gamesDelay'}
 function pool(){
  return variants.filter(k=>check('pool-'+k)&&(!games[k].movie||canFilm()))
 }
 function canFilm(){return !check('clipAudio')||(!host.inHall?!host.inputs.blocked('audio'):host.stream?.active)}
 const capturePlan=CaptureSchedule.create({
  channels:modes(),pick,rest:()=>$('rest').value,
  allowed:()=>!held()&&!resumeBlock()&&!operator()?.deskOpen&&!captures.busy()&&!host.camera.finishingMovies,
  interval(id){
   if(!check(id)||id==='autoMovie'&&!canFilm()||id==='autoGames'&&!pool().length)return null
   return Number($(delays[id]).value)
  },
  fire(id){
   const kind=id==='autoGames'?(lastGame=choose(pool(),lastGame)):id==='hallKiss'?'kiss':'video'
   if(!kind)return planTake()
   const movie=!!games[kind].movie
   const length=movie?+$('videoSec').value + +$('duration').value:+$('photoSec').value+2
   if(clock.finish&&clock.finish-Date.now()<=(length+3)*1000)return
   host.camera.beginTake(movie,kind,true)
  }
 })
 function planTake(){
  if(operator()?.planActive)pauseAuto()
  capturePlan.plan()
 }

 function initCameraMode(){
  if(!autoEnabled()&&!operator()?.festivalAuto)autoPaused=false
  night.nt.dirty()
  hallButtons();$('manualVideo').textContent='Video · '+$('duration').value+' s'
  host.reflectSize()
  $('normalPhoto').hidden=$('shootNow').hidden=!!clock.preview;$('shootNow').textContent='♥ Kiss Cam';$('manualVideo').hidden=$('timingBtn').hidden=!!clock.preview
  $('toggleAuto').hidden=!autoEnabled()||!!clock.preview
  $('toggleAuto').textContent='Disattiva automatismi'
  $('toggleAuto').setAttribute('aria-pressed',String(autoEnabled()))
  updateMediaLinks();planTake()
 }
 $('toggleAuto').onclick=()=>{disableAuto();night.nt.dirty()}
 const automation=Object.freeze({
  pauseAuto,resumeAuto,disableAuto,automationStatus,held,autoEnabled,autoNames,planTake,
  pauseClock:()=>capturePlan.pause(),resetClock:()=>capturePlan.reset(),
  refresh(){
   if(!autoEnabled())autoPaused=false
   hallButtons()
   $('toggleAuto').hidden=!autoEnabled()||!!clock.preview
   $('toggleAuto').setAttribute('aria-pressed',String(autoEnabled()))
  }
 })
 return Object.freeze({
  automation,capturePlan,hallButtons,initCameraMode,
  get paused(){return autoPaused},
  get savedPause(){return autoPaused&&modes().some(check)},
  restore(value){autoPaused=!!value&&modes().some(check)}
 })
}
