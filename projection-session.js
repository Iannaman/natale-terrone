import { createProjectionState } from './projection-state.js'
import { CrowdRecorder } from './crowd-record.js'
import { StageFestival } from './festival.js'
import { CameraGames } from './camera-games.js'
import { Nights } from './event-store.js'
import { CaptureSchedule } from './capture-schedule.js'
import { ProjectionAlbum } from './projection-album.js'
import { SceneRouter } from './scene-router.js'
import { StageReel } from './show-reel.js'
import { StageVisuals } from './visual-engine.js'
import { PresentationControls } from './presentation.js'
import { StageDevices } from './device-panel.js'
import { $, check, downloadBlob, downloadTemp, choose, pick, renderCap } from './stage-tools.js'
import { createCameraSession } from './camera-session.js'

// Projection, routing and shared device lifecycle.
export function createProjection(night,lottery,operator){
 const panel=$('applausePanel'),title=$('noiseTitle')
 let neonTimer
 new MutationObserver(()=>{
  clearInterval(neonTimer);title.textContent='FATE RUMORE!'
  if(panel.hidden)return
  let alt=false
  neonTimer=setInterval(()=>{
   alt=!alt
   title.innerHTML=alt?'FATE BO<span class="fault">RDE</span>LLO!<i></i><i></i><i></i>':'FATE RUMORE!'
  },3200)
 }).observe(panel,{attributes:true,attributeFilter:['hidden']})
 const view=$('slidesView'),config=$('slidesConfig'),album=$('memories'),alarm=new Audio(),clock=$('deadline')
 let clockTimer,idle,finish=0,alarmUrl=night.theme.alarm,activeAlarm=false
 lottery.backingPlayer.mixer.link(alarm,'music');lottery.backingPlayer.mixer.link(lottery.karaoke.singAudio,'music');alarm.loop=true;alarm.preload='auto'
 const warmCache=[];const spareBeat='assets/festa.mp3'
 primeSong(spareBeat)
 alarm.onerror=()=>{
  if(alarmUrl==='music/ora-dello-sbusto.mp3'&&alarm.src!==spareBeat&&!alarm.src.endsWith('/assets/festa.mp3')){
   alarm.src=spareBeat;$('timeFile').textContent='Base EDM inclusa · festa.mp3'
   if(activeAlarm&&lottery.on)playAlarm()
  }
 }
 alarm.src=alarmUrl
 const target=new Date(night.nt.row.day+'T23:00:00')
 if(+target<=Date.now() && night.nt.row.day===Nights.today())target.setDate(target.getDate()+1)
 clock.value=localStamp(+target)
 $('countEnabled').onchange=()=>{$('countOptions').hidden=!check('countEnabled')}
 $('timeSong').onchange=()=>{
  const f=$('timeSong').files[0];if(!f)return
  if(alarmUrl.startsWith('blob:'))URL.revokeObjectURL(alarmUrl)
  alarm.src=alarmUrl=URL.createObjectURL(f);$('timeFile').textContent=f.name
 }
 $('winterVillage').style.backgroundImage=getComputedStyle(document.body).backgroundImage
 for(let i=0;i<78;i++){
  const dot=document.createElement('i'),s=1+Math.random()*4
  dot.style.cssText='left:'+Math.random()*100+'%;width:'+s+'px;height:'+s+'px;animation-duration:'+(5+Math.random()*10)+'s;animation-delay:-'+Math.random()*15+'s;opacity:'+(.35+Math.random()*.6)
  $('flurry').append(dot)
 }
 function albumStatus(text){
  $('slideCount').textContent=text
  $('hallCount').textContent=photos.count?photos.count+' foto':'Scegli foto'
  if(inHall)$('skipSlide').hidden=$('movieOrb').hidden||photos.count<2
 }
 function albumSetup(hallMode){
  $(hallMode?'hallSlot':'slideSlot').append($('captureOptions'))
  $(hallMode?'hallAlbum':'slideAlbum').append($('albumOptions'))
  $('albumError').textContent=''
  $(hallMode?'hallTimer':'slideTimerSlot').append($('sbustoSettings'))
  $('slideError').textContent=''
  hallStartLabel()
  $('runSlides').textContent=!view.hidden&&!inHall?'Applica modifiche':'Avvia slideshow'
 }
 const photos=ProjectionAlbum.create({
  album,pick,warmImages,albumStatus,
  active:()=>!operator()?.covered&&!operator()?.festivalActive&&!reel.active&&!view.hidden&&!activeAlarm&&!cameraSession.currentTake&&(!inHall||!$('movieOrb').hidden),
  interval:()=>passRoll()?Number($('every').value)*1000:0,
  changed:()=>{$('albumError').textContent='';$('slideError').textContent=''}
 })
 const {pause:pauseAlbum,resume:resumeAlbum,next:nextImage,select:selectPhotos}=photos
 for(const [btn,input] of [['folderBtn','folderPick'],['filesBtn','filesPick']]){
  $(btn).onclick=()=>$(input).click()
  $(input).onchange=()=>{
   if(!selectPhotos($(input).files))$('albumError').textContent='Nessuna foto compatibile. Prova con JPG, PNG o WebP.'
   $(input).value=''
  }
 }
 function controls(){
  clearTimeout(idle);view.classList.remove('quiet')
  if(!document.querySelector('dialog[open]'))idle=setTimeout(()=>{
   if(!document.querySelector('dialog[open]')&&!cameraSession.currentTake&&!(document.activeElement?.tagName==='SELECT'&&document.activeElement.matches(':focus-visible'))){view.classList.add('quiet');operator()?.expandTools(false)}
  },3600)
 }
 view.onpointermove=view.onpointerdown=view.onfocusin=controls
 view.onchange=controls
 view.onkeydown=controls
 $('slideTools').onfocusout=()=>{if(!view.hidden)controls()}
 const router=SceneRouter.create({
  state:()=>({hidden:view.hidden,inHall,phase:lottery.phase,demo:lottery.demo,film:reel.active,taking:!!cameraSession.currentTake,activeAlarm,finish,
   black:lottery.backingPlayer.mixer.black,covered:!!operator()?.covered,guest:!!operator()?.guestActive,
   blocked:lottery.busy||lottery.karaoke.singing||!lottery.groupBox.hidden||!!priorTimer,backLabel:night.backLabel}),
  pause:()=>{
   clearTimeout(lottery.timer);capturePlan.pause()
   if(lottery.applause.active)lottery.stopListening()
   lottery.cancelCharge();lottery.resetDrag()
   return operator()?.holdChange()
  },
  resume:()=>{lottery.schedule();planTake();if(!view.hidden)controls()},
  release:()=>operator()?.suspendPlan(),
  enter:(hallMode,instant)=>{
   prepareProjection(hallMode)
   if(instant&&(!check('countEnabled')||Date.parse(clock.value)>Date.now()))startProjection(hallMode)
  },
  leave:leaveProjection
 })
 const {askScene,goToScene,requestTree,canProject}=router
 const demoMenu=function(host=window){
  if(lottery.phase!=='home'||!view.hidden||lottery.busy||reel.active||cameraSession.currentTake)return
  askScene('Modalità demo','Prova il sorteggio fino al riepilogo con nomi di esempio. L’elenco della festa resta intatto.',
  [['quick','Giro rapido · 3 amici'],['full','Prova con 20 amici']],kind=>{
   if(lottery.phase!=='home'||!view.hidden)return
   const names=kind==='quick'?(night.classic?['Cannolo','Pandoro','Torrone']:lottery.stock.slice(0,3)):lottery.stock
   if(kind==='quick')lottery.selector.value='shake'
   lottery.begin(names.map(name=>({name})),true)
  },host)
 }
 const requestReset=function(host=window){
  if(lottery.phase==='home'||lottery.busy||!view.hidden||reel.active||cameraSession.currentTake||lottery.karaoke.singing||!lottery.groupBox.hidden)return
  const label=lottery.demo?'Esci dalla demo':'Azzera sorteggio'
  askScene(label+'?',lottery.demo?'Si chiuderà solo la prova. L’elenco della festa rimarrà intatto.':
  'Stai per chiudere la partita con '+lottery.order.length+' nomi estratti su '+lottery.people.length+'. Per fare una pausa puoi passare alla Giostra.',
  [['continue','Continua']],()=>{
   askScene('Conferma finale',lottery.demo?'Vuoi eliminare i risultati della prova e tornare all’inizio?':
   'Il turno e gli abbinamenti andranno persi. Partecipanti, foto e impostazioni resteranno disponibili.',
   [['reset',label]],()=>{if(!lottery.busy&&view.hidden&&lottery.phase!=='home')lottery.home()},host)
  },host)
 }
 function prepareProjection(hallMode){
  if(!canProject())return
  if(lottery.applause.active)lottery.stopListening()
  lottery.cancelCharge();lottery.resetDrag();capturePlan.pause();clearTimeout(lottery.timer);clearTimeout(idle)
  albumSetup(hallMode)
  ;(hallMode?hallSetup:config).showModal()
 }
 function configure(){prepareProjection(false)}
 $('slidesOpen').onclick=()=>goToScene(false)
 $('slidePrefs').onclick=()=>prepareProjection(inHall)
 $('fromSetup').onclick=()=>{if(!lottery.rosterEditor.appendNames()||!lottery.rosterEditor.validNames())return;$('setup').close();configure()}
 config.onclose=$('hallConfig').onclose=()=>{
  if(view.hidden){lottery.schedule();return}
  if(activeAlarm||priorTimer)return
  // Chiudendo senza applicare, conserva la scadenza in proiezione.
  $('countEnabled').checked=!!finish
  if(finish)clock.value=localStamp(finish)
  $('countEnabled').onchange()
  controls();initCameraMode()
 }
 $('skipSlide').onclick=nextImage
 $('slideFull').onclick=()=>$('full').click()
 const hall=$('hall'),hallSetup=$('hallConfig')
 let inHall=false,hallMeter=null,hallInput=null,hallStream=null,hallTicket=0
 let livePass={}
 const passRoll=()=>livePass.scroll?livePass.scroll==='on':check('roll')
 const passFrame=()=>!!livePass.frame||check(inHall?'orbEnabled':'slideOrb')
 const visuals=StageVisuals.create({
  $,check,classic:night.classic,alarm,pref:lottery.pref,savePrefs:lottery.savePrefs,resize:lottery.scenery.resize,renderCap,
  audioContext:()=>lottery.audioContext(),
  hallMeter:()=>hallMeter,inHall:()=>inHall,
  shiftCenter:()=>!!finish&&!cameraSession.currentTake,
  drawFestival:now=>operator()?.paintFestival(now)
 })
 const {lowMotion,frameStats,armAudio}=visuals
 function stopHallMic(){
  hallTicket++;if(inHall&&check('clipAudio'))capturePlan.pause();hallInput?.disconnect();hallInput=null;hallMeter=null
  hallStream?.getTracks().forEach(track=>track.stop());hallStream=null
 }
 function micProblem(msg){
  $('silentClips').hidden=!check('clipAudio');$('micNotice').hidden=false;$('retryHall').hidden=false;$('micNote').textContent=msg
 }
 async function startHallMic(manual=false){
  if(!inHall||lottery.backingPlayer.mixer.black||document.hidden)return
  if(manual!==true&&!inputs.pending&&inputs.blocked('audio')){micProblem('Microfono in pausa. Premi Riprova microfono per riattivarlo.');return}
  stopHallMic()
  const ticket=hallTicket;$('silentClips').hidden=true
  $('micNotice').hidden=false;$('micNote').textContent='Consenti il microfono per seguire la musica.';$('retryHall').hidden=true
  try{
   lottery.audioContext();await lottery.audio.resume()
   if(ticket!==hallTicket)return
   const stream=await inputs.get({video:false,audio:micConstraints()},manual!==true)
   if(!inHall||ticket!==hallTicket){stream.getTracks().forEach(t=>t.stop());return}
   hallStream=stream;hallInput=lottery.audio.createMediaStreamSource(stream)
   hallMeter=lottery.audio.createAnalyser();hallMeter.fftSize=1024;hallMeter.smoothingTimeConstant=.54;hallMeter.maxDecibels=-16
   hallInput.connect(hallMeter)
   stream.getAudioTracks()[0].onended=()=>{if(inHall&&ticket===hallTicket){stopHallMic();planTake();if(cameraSession.currentTake?.movie&&inHall&&check('clipAudio'))cameraSession.cancelTake();micProblem('Microfono scollegato. Ricollegalo per proseguire.')}}
   $('micNotice').hidden=true;planTake()
  }catch(e){
   if(ticket===hallTicket){stopHallMic();planTake();micProblem(inputs.describe(e))}
  }
 }
 $('retryHall').onclick=()=>startHallMic(true)
 $('silentClips').onclick=()=>{
  $('clipAudio').checked=false;$('silentClips').hidden=true
  $('micNote').textContent='Video senza audio. Riattiva il microfono per gli effetti a ritmo.'
  planTake()
 }
 $('hallOpen').onclick=()=>goToScene(true)
 $('autoMovie').onchange=()=>{$('movieTiming').hidden=!check('autoMovie');}
 $('timingBtn').onclick=()=>{
  if(cameraSession.currentTake||activeAlarm||reel.active)return
  capturePlan.pause();pauseAlbum()
  $('liveSlot').append($('captureOptions'));$('intervals').showModal()
 }
 $('intervals').onclose=()=>{
  $(inHall?'hallSlot':'slideSlot').append($('captureOptions'))
  if(!view.hidden&&!activeAlarm){controls();resumeAlbum();initCameraMode()}
 }
 for(const [id,key] of [['hallDelay','hallKiss'],['movieDelay','autoMovie']])$(id).onchange=()=>capturePlan.invalidate(key)

 function showGlobe(show){
  pauseAlbum()
  $('movieOrb').hidden=!show;$('showOrb').setAttribute('aria-pressed',String(show))
  $('skipSlide').hidden=!show||photos.count<2
  if(inHall&&!cameraSession.currentTake)lottery.identity.branding.project('hall')
  if(show)resumeAlbum()
 }
 function updateOrb(){
  night.nt.dirty()
  if(view.hidden||cameraSession.currentTake||activeAlarm)return
  const frame=livePass.frame||PresentationControls.frame(inHall?'hall':'slides')
  if(frame==='orb'||!inHall&&!passFrame())delete view.dataset.frame
  else view.dataset.frame=frame
  view.classList.toggle('flatSlides',!inHall&&!passFrame())
  $('showOrb').hidden=false
  if(inHall)showGlobe(passFrame())
  else{
   $('showOrb').setAttribute('aria-pressed',String(passFrame()))
   lottery.identity.branding.project('slides')
  }
 }
 $('showOrb').onclick=()=>{
  if(!cameraSession.currentTake&&!activeAlarm&&!operator()?.guestActive){
   const el=$(inHall?'orbEnabled':'slideOrb')
   el.checked=!passFrame();delete livePass.frame;updateOrb()
  }
 }
 $('orbVillage').style.backgroundImage=getComputedStyle(document.body).backgroundImage
 $('startHall').onclick=()=>startProjection(true)
 function openHall(){
  if(!inHall)operator()?.enterFestival()
  view.setAttribute('aria-label','Giostra musicale');inHall=true;lottery.backingPlayer.pauseBacking();hall.hidden=false
  $('globeStage').hidden=true
  $('orbPane').append(album)
  $('showOrb').hidden=false;showGlobe(passFrame())
  if(!hallStream)startHallMic()
  visuals.start('hall')
 }
 function closeHall(){
  operator()?.disarmFestival(false)
  $('globeStage').append($('clockNeon'))
  $('flurry').before(album)
  inHall=false;view.setAttribute('aria-label','Slideshow');visuals.stop();stopHallMic()
  hall.hidden=$('showOrb').hidden=true;lottery.backingPlayer.playback()
 }
 const takesDialog=$('mediaLog'),takeBox=$('take')
 function activeScale(){return inHall?'videoSize':'slideSize'}
 function reflectSize(){
  const field=$(activeScale())
  $('zoomRead').textContent=field.value+'%'
  $('smallerOrb').disabled=+field.value<=+field.min
  $('largerOrb').disabled=+field.value>=+field.max
 }
 function applyScale(id){
  const field=$(id)
  const value=Number(field.value)
  $(id+'Out').textContent=value+'%'
  view.style.setProperty('--'+id,value/100)
  reflectSize()
 }
 function persistScale(id){
  try{night.nt.memory.setItem('nt-'+id,$(id).value)}catch{}
 }
 for(const id of ['slideSize','videoSize']){
  const range=$(id)
  try{
   const v=Number(night.nt.memory.getItem('nt-'+id))
   if(v>=+range.min&&v<=+range.max)range.value=v
  }catch{}
  range.oninput=()=>{applyScale(id);persistScale(id)}
  applyScale(id)
 }
 function resizeOrb(sign){
  if(view.hidden||activeAlarm||config.open||$('intervals').open||takesDialog.open||(!takeBox.hidden&&!inHall))return
  const id=activeScale(),el=$(id)
  if(!inHall&&!check('slideOrb'))return
  if(inHall&&$('movieOrb').hidden&&!operator()?.festivalActive){$('orbEnabled').checked=true;showGlobe(true)}
  el.value=Number(el.value)+sign*Number(el.step)
  el.oninput();controls()
 }
 $('smallerOrb').onclick=()=>resizeOrb(-1)
 $('largerOrb').onclick=()=>resizeOrb(1)
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||view.hidden||activeAlarm||document.querySelector('dialog[open]'))return
  if(['+','=','-','−'].includes(e.key)){e.preventDefault();resizeOrb(e.key==='-'||e.key==='−'?-1:1)}
 })

 let noticeJob=0
 function camNotice(message){
  clearTimeout(noticeJob);$('camStatus').textContent=message;$('camStatus').hidden=false
  noticeJob=setTimeout(()=>$('camStatus').hidden=true,4800)
 }
 const captures=night.services.CapturePanel.create({
  $,nt:night.nt,services:night.services,photos,albumStatus,controls,planTake,pauseAlbum,resumeAlbum,
  camNotice,downloadBlob,downloadTemp,
  isDemo:()=>lottery.demo,damaged:()=>night.loadFailure,prefix:()=>lottery.identity.fileLabel,
  canOpen:()=>!cameraSession.currentTake&&!reel.active,isLive:()=>!view.hidden,
  addPhotos:()=>check('addAlbum'),resetReel:()=>{selectedReel=null},pause:()=>capturePlan.pause(),
  refresh(){operator()?.refresh()}
 })
 const {savedMedia,saveTake,checkStorage,restoreCaptures,restoreFolder,connectFolder,
  lowReserve,openTakes,recoverySummary,updateMediaLinks}=captures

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
 $('gamesDelay').innerHTML=$('hallDelay').innerHTML;$('gamesDelay').value='180'
 $('gamesDelay').onchange=()=>capturePlan.invalidate('autoGames')
 $('openShows').onclick=()=>{$('challenges').open=true;$('challenges').scrollIntoView({block:'start'})}
 $('camDecor').checked=lottery.pref.camDecor!==false
 $('camDecor').onchange=()=>{lottery.pref.camDecor=check('camDecor');lottery.savePrefs()}
 cameraGames.bindPool($('gamePool'))
 $('autoGames').onchange=()=>{capturePlan.invalidate('autoGames')}

 function readSeconds(field){
  const n=Math.max(1,Math.min(60,Math.round(Number(field.value||5))))
  field.value=n;return n
 }
 for(const id of ['photoSec','videoSec'])$(id).onchange=()=>readSeconds($(id))
 function modes(){return ['hallKiss','autoMovie','autoGames']}
 function autoEnabled(){return modes().some(id=>check(id))||!!(inHall&&operator()?.festivalAuto)}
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
  if(lottery.backingPlayer.mixer.black)return 'Ripristina la proiezione'
  if(operator()?.guestActive)return 'Disconnetti Live Guest'
  if(cameraSession.currentTake||operator()?.festivalActive||reel.active||activeAlarm||priorTimer||router?.pending||document.hidden||document.querySelector('dialog[open]:not(#desk)'))return 'Attendi la fine dell’attività'
  if(night.loadFailure||captures.error||lowReserve())return 'Verifica il salvataggio'
  if(inputs.pending||inputs.blocked('video')&&modes().some(check))return 'Verifica la webcam sul PC'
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
  if(inHall)summary.push(...operator()?.pendingLabels)
  const state=mode==='ready'?(reason?'Automatismi in attesa · '+reason:operator()?.deskOpen?'Automatismi pronti alla chiusura della regia':'Automatismi abilitati'):
   'Automatismi in pausa · '+(reason||'Alla riattivazione gli intervalli ripartono da zero')
  return {mode,state,summary:summary.join('   /   '),canResume:mode==='paused'&&!reason,canClear:!cameraSession.currentTake&&!operator()?.festivalActive&&!router?.pending}
 }
 function hallButtons(){
  for(const [id,label] of [['roll','Scorri foto'],['hallKiss','Kiss Cam'],['autoMovie','Video casuali']]){
   const btn=$({roll:'rollBtn',hallKiss:'kissBtn',autoMovie:'movieBtn'}[id])
   btn.hidden=!!priorTimer
   btn.textContent=label+(check(id)?id!=='roll'&&held()?' · in pausa':' ✓':' ✕')
   btn.setAttribute('aria-pressed',String(check(id)))
   btn.onclick=()=>{
    if(cameraSession.currentTake)return
    $(id).checked=!check(id)
    if(id==='roll'){pauseAlbum();resumeAlbum()}
    else $(id).onchange()
    initCameraMode()
   }
  }
  view.dataset.auto=held()&&autoEnabled()?'Automatismi in pausa':[check('hallKiss')?'Kiss Cam':'',check('autoMovie')?'Video casuali':'',check('autoGames')?'Sfide':'',inHall&&operator()?.festivalAuto?'Palco / Crowd':''].filter(Boolean).join(' · ')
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
 function canFilm(){return !check('clipAudio')||(!inHall?!inputs.blocked('audio'):hallStream?.active)}
 const capturePlan=CaptureSchedule.create({
  channels:modes(),pick,rest:()=>$('rest').value,
  allowed:()=>!held()&&!resumeBlock()&&!operator()?.deskOpen&&!captures.busy()&&!cameraSession.finishingMovies,
  interval(id){
   if(!check(id)||id==='autoMovie'&&!canFilm()||id==='autoGames'&&!pool().length)return null
   return Number($(delays[id]).value)
  },
  fire(id){
   const kind=id==='autoGames'?(lastGame=choose(pool(),lastGame)):id==='hallKiss'?'kiss':'video'
   if(!kind)return planTake()
   const movie=!!games[kind].movie
   const length=movie?+$('videoSec').value + +$('duration').value:+$('photoSec').value+2
   if(finish&&finish-Date.now()<=(length+3)*1000)return
   cameraSession.beginTake(movie,kind,true)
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
  reflectSize()
  $('normalPhoto').hidden=$('shootNow').hidden=!!priorTimer;$('shootNow').textContent='♥ Kiss Cam';$('manualVideo').hidden=$('timingBtn').hidden=!!priorTimer
  $('toggleAuto').hidden=!autoEnabled()||!!priorTimer
  $('toggleAuto').textContent='Disattiva automatismi'
  $('toggleAuto').setAttribute('aria-pressed',String(autoEnabled()))
  updateMediaLinks();planTake()
 }
 $('toggleAuto').onclick=()=>{disableAuto();night.nt.dirty()}
 const cameraSession=createCameraSession(night,lottery,operator,Object.freeze({
  autoEnabled, camNotice, capturePlan, captures, controls,
  passFrame, planTake, randomLine, readSeconds, ring,
  setCue, showGlobe, takesDialog, view,
  get activeAlarm(){return activeAlarm},
  get camConstraints(){return camConstraints},
  get config(){return config},
  get games(){return games},
  get hallSetup(){return hallSetup},
  get hallStream(){return hallStream},
  get inHall(){return inHall},
  get inputs(){return inputs},
  get instruction(){return instruction},
  get lowMotion(){return lowMotion},
  get lowReserve(){return lowReserve},
  get noticeJob(){return noticeJob},
  get pauseAlbum(){return pauseAlbum},
  get priorTimer(){return priorTimer},
  get reel(){return reel},
  get resumeAlbum(){return resumeAlbum},
  get saveTake(){return saveTake},
  get selectedInput(){return selectedInput},
  get takeBox(){return takeBox}
 }))
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){night.participation.arena.pause();releaseInputs();operator()?.disarmFestival();stopProbe();endFilm();cameraSession.cancelTake();capturePlan.pause();if(inHall)stopHallMic()}
  else if(!view.hidden){updateClock();if(inHall&&!hallStream&&!$('devices').open)startHallMic();planTake()}
 })
 let priorTimer=null
 function localStamp(ms){
  const date=new Date(ms)
  return new Date(ms-date.getTimezoneOffset()*60000).toISOString().slice(0,19)
 }
 $('demoDance').onclick=()=>{
  priorTimer={date:clock.value,enabled:check('countEnabled')}
  startProjection(hallSetup.open,true)
 }
 function playAlarm(){
  armAudio()
  $('retryAlarm').hidden=true
  let playing=alarm.src;alarm.play().catch(()=>{if(activeAlarm&&playing===alarm.src){$('retryAlarm').hidden=false;$('retryAlarm').textContent='Audio non disponibile · Riprova'}})
 }
 $('retryAlarm').onclick=playAlarm
 function updateClock(){
  if(!finish||view.hidden||activeAlarm)return
  const seconds=Math.max(0,Math.ceil((finish-Date.now())/1000))
  const parts=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
  const time=parts.map(v=>String(v).padStart(2,'0')).join(':')
  if($('remaining').textContent!==time)$('remaining').textContent=time
  if(seconds)return
  const announcement=$('timeUp').querySelector('h2')
  const text=$('momentText').value.trim()||night.theme.moment
  if(text)announcement.textContent=text
  else announcement.innerHTML="E' L'ORA DELLO <em>SBUSTO</em>"
  activeAlarm=true;operator()?.stopGuest('Collegamento chiuso per il finale.');router?.cancel();clearInterval(clockTimer);finish=0
  $('timeUp').hidden=false
  endFilm()
  for(const d of document.querySelectorAll('dialog[open]'))d.close()
  cameraSession.stopAllTakes();pauseAlbum();operator()?.expandTools(false)
  if(inHall)closeHall()
  $('clockNeon').hidden=$('globeStage').hidden=$('slidePrefs').hidden=$('skipSlide').hidden=true
  view.classList.remove('timed')
  visuals.start('alarm')
  controls();lottery.backingPlayer.pauseBacking()
  if(lottery.on)playAlarm()
  else{$('retryAlarm').hidden=false;$('retryAlarm').textContent='Riproduci annuncio'}
 }
 function startProjection(hallMode,preview=false){
  if(activeAlarm)return
  const deadline=preview?Date.now()+5000:check('countEnabled')?Date.parse(clock.value):0
  if(!preview&&check('countEnabled')&&!(deadline>Date.now())){
   $('slideError').textContent='Scegli una data e un’ora future.'
   clock.focus();$('slideError').scrollIntoView({block:'nearest'});return
  }
  if(deadline)armAudio()
  if(view.hidden&&lottery.phase!=='home'){clearTimeout(lottery.timer);if(lottery.phase==='celebrate')lottery.stopMusic()}
  clearInterval(clockTimer);finish=deadline
  const dialog=hallMode?hallSetup:config
  dialog.close();operator()?.expandTools(false);if(view.hidden||inHall!==hallMode)lottery.backingPlayer.mixer.transition()
  view.hidden=false;document.body.classList.add('inSlides')
  lottery.identity.branding.project(hallMode?'hall':'slides')
  view.classList.toggle('timed',!!finish)
  $('slidePrefs').hidden=preview
  album.classList.toggle('whole',check('wholePicture'))
  pauseAlbum()
  if(hallMode)openHall()
  else{
   if(inHall)closeHall()
   $('liveStyle').hidden=true
   $('globeStage').hidden=$('skipSlide').hidden=false
   $('flurry').hidden=!check('winter')
   resumeAlbum()
  }
  updateOrb()
  const neon=$('clockNeon')
  $(hallMode?'hall':'globeStage').append(neon)
  neon.hidden=!finish
  controls();initCameraMode();$('backTree').focus()
  if(finish){clockTimer=setInterval(updateClock,250);updateClock()}
 }
 $('runSlides').onclick=()=>startProjection(false)
 $('backTree').onclick=()=>requestTree()
 function leaveProjection(){
  lottery.backingPlayer.mixer.transition()
  operator()?.stopGuest()
  endFilm();cameraSession.stopAllTakes();operator()?.expandTools(false);$('liveStyle').hidden=true;if(inHall)closeHall()
  pauseAlbum();clearTimeout(idle);clearInterval(clockTimer);finish=0
  if(activeAlarm){activeAlarm=false;visuals.stop();alarm.pause();alarm.currentTime=0;$('timeUp').hidden=true;lottery.backingPlayer.playback();$('countEnabled').checked=false;$('countEnabled').onchange()}
  if(priorTimer){clock.value=priorTimer.date;$('countEnabled').checked=priorTimer.enabled;$('countEnabled').onchange();priorTimer=null}
  $('timeUp').hidden=view.hidden=true;$('globeStage').hidden=$('slidePrefs').hidden=$('skipSlide').hidden=false
  document.body.classList.remove('inSlides');photos.clearFrame();lottery.schedule()
  const focus=lottery.phase==='stage'?'applause':lottery.phase==='ready'?'shake':lottery.phase==='end'?'again':lottery.phase==='home'?'join':'next'
  $(focus)?.focus({preventScroll:true})
 }
 for(const [id,value] of [['ride',135],['orb',145]]){
  const slider=$(id)
  slider.value=lottery.pref[id]??value
  function apply(){
   $(id+'Value').textContent=slider.value+'%'
   document.documentElement.style.setProperty('--'+id,slider.value/100)
  }
  slider.oninput=()=>{apply();lottery.pref[id]=+slider.value;lottery.savePrefs()};apply()
 }
 window.addEventListener('beforeunload',event=>{if(!night.nt.leaving){event.preventDefault();event.returnValue=true}})
 async function warmImages(urls,show=false){
  let cursor=0
  async function worker(){
   while(cursor<urls.length){
    const img=new Image();img.src=urls[cursor++]
    if(show)warmCache.push(img)
    try{await img.decode()}catch{}

   }
  }
  await Promise.all(Array.from({length:4},worker))

 }
 const sceneUrls=new Set(location.protocol==='file:'&&document.querySelector('style:not(#deskStyle)')?[]:['villaggio','albero','scoiattolo','personaggi','titolo','slitta'].map(n=>'assets/'+n+'.png'))
 for(const sheet of document.styleSheets){
  try{for(const rule of sheet.cssRules){
   const bg=rule.style?.backgroundImage||''
   for(const match of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)){
    if(match[1].startsWith('data:image/png'))sceneUrls.add(match[1])
   }
  }}catch{}
 }
 warmImages([...sceneUrls],true)
 function primeSong(url){
  const a=new Audio();a.preload='auto';a.src=url;warmCache.push(a);return a
 }
 lottery.blast.preload=lottery.karaoke.singAudio.preload='auto'
 lottery.backingPlayer.start(lottery.karaoke.singAudio.src)
 const devicePanel=StageDevices.create({
  $,check,audioContext:()=>lottery.audioContext(),inHall:()=>inHall,
  canOpen:()=>!cameraSession.currentTake&&!reel.active,
  canStart:()=>!lottery.backingPlayer.mixer.black&&!cameraSession.currentTake&&!operator()?.guestActive&&!reel.active&&!operator()?.crowdActive,
  prepare(){
   capturePlan.pause()
   if(lottery.applause.active)lottery.stopListening()
   if(inHall)stopHallMic()
  },
  resume(){
   if(inHall&&!document.hidden&&!$('devices').open)startHallMic()
   planTake()
  },
  reset(){cameraSession.cameraInput.reset();operator()?.clearConsent()},
  endConsumers(){
   lottery.stopListening();operator()?.resetCrowd()
   if(cameraSession.currentTake)cameraSession.cancelTake()
   if(operator()?.guestCamera)operator()?.stopGuest('Webcam disattivata.')
   if(inHall){stopHallMic();micProblem('Ingressi spenti. Premi Riprova microfono per riattivarlo.')}
  },
  saveTest:cameraSession.saveTest
 })
 const {inputs,openDevices,toggleSession,releaseInputs,stopProbe,hallStartLabel,selectedInput,camConstraints,micConstraints}=devicePanel
 // The projection owns routing. The reel owns playback, buffering and teardown.
 let selectedReel=null
 const stageFilm=$('showcase')
 const reel=StageReel.create({
  cinema:$('cinema'),stage:stageFilm,caption:$('filmTitle'),mixer:lottery.backingPlayer.mixer,pick,
  before(){
   operator()?.stopFestival(false)
   clearTimeout(lottery.timer);capturePlan.pause();pauseAlbum();lottery.backingPlayer.pauseBacking()
  },
  after(){lottery.backingPlayer.playback();controls();resumeAlbum();planTake();lottery.schedule()},
  problem(message){camNotice(message);operator()?.openDesk()}
 })
 const endFilm=reel.stop
 function startFilm(finale){
  if(operator()?.guestActive||cameraSession.currentTake||activeAlarm||lottery.busy||lottery.karaoke.singing||!lottery.groupBox.hidden||lottery.backingPlayer.mixer.black)return
  reel.start(finale,{
   folder:captures.folder,files:selectedReel,media:savedMedia,sound:lottery.on,music:spareBeat,
   title:lottery.identity.eventName+lottery.identity.yearSuffix('  ·  '),wishes:$('wishes').value.trim()||night.theme.wishes
  })
 }
 $('endFilm').onclick=endFilm

 // A live read-only view for commands. No timer, take or router leaves the session.
 const state=createProjectionState({
  get live(){return !view.hidden},
  get inHall(){return inHall},
  get alarm(){return activeAlarm},
  get countdown(){return !!priorTimer},
  get scheduled(){return !!finish},
  get pending(){return !!router.pending},
  get playing(){return reel.active},
  get take(){return cameraSession.currentTake},
  name:kind=>games[kind].name
 })

 // Read the monitor once per refresh. Keep streams out of the phone state and logs.
 function readStatus(){
  const take=cameraSession.currentTake
  const picture=$('previewFrame').querySelector('img')||stageFilm.querySelector('img')||
   (state.live&&!activeAlarm&&(!inHall||!$('movieOrb').hidden)&&album.lastElementChild)
  return {
   live:state.live,inHall,activeAlarm,countdown:state.countdown,scheduled:state.scheduled,
   capturing:!!take,activity:state.activity,playing:state.playing,stream:take?.stream,
   photoCount:photos.count,canReplay:savedMedia.some(m=>m.movie&&!m.recovered),
   picture:picture?.src,level:visuals.level,frameStats:{...frameStats},
   paint(canvas){
    const c=visuals.canvas
    if(c.width&&c.height)canvas.getContext('2d').drawImage(c,0,0,280,158)
   },
   source:captures.folder?'Cartella · '+captures.folder.name:selectedReel?'Finale · '+selectedReel.length+' file selezionati':'Download automatici · Cartella da scegliere',
   folderSelected:!!captures.folder,info:{...captures.info},unconfirmed:captures.unconfirmed(),
   storageError:!!captures.error,lastSave:captures.lastSave,stats:captures.stats(),recovery:recoverySummary(),
   lowReserve:lowReserve(),awake:devicePanel.awake,message:devicePanel.message,
   inputsActive:inputs.active,inputsPending:inputs.pending,videoBlocked:inputs.blocked('video'),
   micActive:hallStream?.active,autoPaused,autoEnabled:autoEnabled(),due:capturePlan.remaining(),
   frame:passFrame(),canProject:canProject()
  }
 }

 const scenes=Object.freeze({
  demoMenu,requestReset,requestTree,controls,canProject,goToScene,leaveProjection,hallButtons,updateOrb,resizeOrb,
  cancel:()=>router.cancel(),
  prepare(hall){prepareProjection(hall);return hall?hallSetup:config},
  start(hall){albumSetup(hall);startProjection(hall)},
  hold(){capturePlan.pause();clearTimeout(lottery.timer);pauseAlbum()},
  resume(){resumeAlbum();planTake()},
  setPass(step){
   livePass=step?{...step}:{}
   lottery.backingPlayer.mixer.passage(livePass)
   view.toggleAttribute('data-hide-mark',livePass.decor==='hide')
  },
  createFestival:options=>StageFestival({...options,view,mixer:lottery.backingPlayer.mixer,held})
 })
 const automation=Object.freeze({
  pauseAuto,resumeAuto,disableAuto,automationStatus,held,autoEnabled,autoNames,planTake,
  pauseClock:()=>capturePlan.pause(),resetClock:()=>capturePlan.reset(),
  refresh(){
   if(!autoEnabled())autoPaused=false
   hallButtons()
   $('toggleAuto').hidden=!autoEnabled()||!!priorTimer
   $('toggleAuto').setAttribute('aria-pressed',String(autoEnabled()))
  }
 })
 const camera=Object.freeze({
  games,cameraKeys,camNotice,initCameraMode,begin:cameraSession.beginTake,cancel:cameraSession.cancelTake,
  get videoReady(){return !inHall||!check('clipAudio')||hallStream?.active},
  createCrowd:()=>CrowdRecorder({
   MovieRecorder:night.services.MovieRecorder,
   getVideo:()=>inputs.get({video:camConstraints(),audio:false},true),
   getAudio:()=>hallStream?.getAudioTracks().find(t=>t.readyState==='live'),
   compose:take=>lottery.backingPlayer.mixer.record(lottery.audio,cameraSession.movieSource(take),take),
   journal:captures.journal,
   save:(blob,label,ext,key)=>saveTake(blob,label,ext,null,true,captures.folder,key),
   explain:inputs.describe,warn:camNotice
  })
 })
 const media=Object.freeze({
  checkStorage,selectPhotos,connectFolder,pauseAlbum,resumeAlbum,startFilm,endFilm,
  get folderSelected(){return !!captures.folder},
  get count(){return photos.count},
  get hasPictures(){return photos.count>1&&(!inHall||!$('movieOrb').hidden)},
  get preview(){return album.lastElementChild?.getAttribute('src')||photos.first||''},
  get hasFinale(){return !!(captures.folder||selectedReel?.length||savedMedia.some(m=>!m.recovered))},
  get storageReady(){return !lowReserve()&&!captures.error},
  openTakes(){openTakes();return takesDialog},
  setWhole(value){album.classList.toggle('whole',value)},
  selectReel(files){selectedReel=Array.from(files).filter(f=>!f.webkitRelativePath||f.webkitRelativePath.split('/').length===2)}
 })
 const devices=Object.freeze({
  toggleSession,releaseInputs,openDevices,
  get active(){return inputs.active},
  guestCamera:opts=>inputs.get(opts),cameraChoice:()=>selectedInput('cameraChoice'),
  hide(){
   devicePanel.hide()
   cameraSession.stopAllTakes();stopHallMic();visuals.stop();endFilm();photos.pause()
  },
  show(){
   devicePanel.show()
   if(activeAlarm)visuals.start('alarm')
   else if(inHall)visuals.start('hall')
   scenes.resume()
  }
 })

 // The draw and event store each have a separate, smaller set of operations.
 const draw=Object.freeze({
  demoMenu,requestReset,describe:inputs.describe,volume:devicePanel.volume,
  get pending(){return state.pending},
  microphone:()=>inputs.get({video:false,audio:{
   ...selectedInput('micChoice'),echoCancellation:true,autoGainControl:false,noiseSuppression:false
  }})
 })
 const events=Object.freeze({
  controls,restoreCaptures,restoreFolder,checkStorage,connectFolder,
  get deadline(){return clock.value},
  get autoPaused(){return autoPaused&&modes().some(check)},
  setAutoPaused(value){autoPaused=value&&modes().some(check)},
  get canOpen(){return !state.live&&!state.playing&&!state.capturing},
  get saving(){return !!(cameraSession.encodingPhotos||cameraSession.finishingMovies||captures.busy())},
  unconfirmed:()=>captures.unconfirmed(),loadFolder:()=>photos.loadFolder()
 })
 return Object.freeze({desk:Object.freeze({state,scenes,automation,camera,media,devices,readStatus}),draw,events})
}
