import { createProjectionState } from './projection-state.js'
import { CrowdRecorder } from './crowd-record.js'
import { StageFestival } from './festival.js'
import { ProjectionAlbum } from './projection-album.js'
import { StageReel } from './show-reel.js'
import { StageVisuals } from './visual-engine.js'
import { StageDevices } from './device-panel.js'
import { $, check, downloadBlob, downloadTemp, pick, renderCap } from './stage-tools.js'
import { createCameraSession } from './camera-session.js'
import { createProjectionClock } from './projection-clock.js'
import { createCameraCues } from './camera-cues.js'
import { createAutomation } from './projection-automation.js'
import { createProjectionFrame } from './projection-frame.js'
import { createHallMicrophone } from './hall-microphone.js'
import { createProjectionControls } from './projection-controls.js'
import { warmProjection } from './projection-assets.js'

// This is the composition point. Subsystems own their timers and devices.
export function createProjection(night,lottery,operator,resources){
 const view=$('slidesView'),config=$('slidesConfig'),album=$('memories')
 const hall=$('hall'),hallSetup=$('hallConfig'),takesDialog=$('mediaLog'),takeBox=$('take')
 let inHall=false,suspended=false
 const clock=createProjectionClock({
  night,resources,mixer:lottery.backingPlayer.mixer,armAudio:()=>visuals.armAudio(),sound:()=>lottery.on,finale
 })
 const {spareBeat,alarm}=clock
 const warmImages=warmProjection(resources,spareBeat)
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
 const photos=ProjectionAlbum.create({
  resources,album,pick,warmImages,albumStatus,
  active:()=>!suspended&&!operator()?.covered&&!operator()?.festivalActive&&!reel.active&&!view.hidden&&!clock.active&&!cameraSession.currentTake&&(!inHall||!$('movieOrb').hidden),
  interval:()=>passRoll()?Number($('every').value)*1000:0,
  changed:()=>{$('albumError').textContent='';$('slideError').textContent=''}
 })
 const {pause:pauseAlbum,resume:resumeAlbum,select:selectPhotos}=photos
 for(const [btn,input] of [['folderBtn','folderPick'],['filesBtn','filesPick']]){
  $(btn).onclick=()=>$(input).click()
  $(input).onchange=()=>{
   if(!selectPhotos($(input).files))$('albumError').textContent='Nessuna foto compatibile. Prova con JPG, PNG o WebP.'
   $(input).value=''
  }
 }
 const {router,controls,stopIdle,demoMenu,requestReset,prepareProjection,albumSetup}=createProjectionControls({
  night,lottery,operator,view,resources,clock,photos,host:{
   start:startProjection,leave:leaveProjection,hallStartLabel:()=>hallStartLabel(),
   get inHall(){return inHall},get suspended(){return suspended},
   get camera(){return cameraSession},get reel(){return reel},get plan(){return capturePlan},
   get planTake(){return planTake},get initCameraMode(){return initCameraMode}
  }
 })
 const {canProject,goToScene,requestTree}=router
 const frame=createProjectionFrame({
  night,lottery,operator,view,photos,clock,controls,resources,
  host:{get inHall(){return inHall},get camera(){return cameraSession}}
 })
 const {showGlobe,passFrame,passRoll,updateOrb,resizeOrb,reflectSize}=frame
 const visuals=StageVisuals.create({
  $,check,classic:night.classic,alarm,pref:lottery.pref,savePrefs:lottery.savePrefs,resize:lottery.scenery.resize,renderCap,
  audioContext:()=>lottery.audioContext(),
  hallMeter:()=>mic.meter,inHall:()=>inHall,
  shiftCenter:()=>!!clock.finish&&!cameraSession.currentTake,
  drawFestival:now=>operator()?.paintFestival(now)
 })
 const {lowMotion,frameStats}=visuals
 const mic=createHallMicrophone({
  resources,context:lottery.audioContext,planTake:()=>planTake(),
  host:{
   get inputs(){return inputs},get constraints(){return micConstraints},
   get camera(){return cameraSession},get inHall(){return inHall},
   get blocked(){return suspended||lottery.backingPlayer.mixer.black},
   pause:()=>capturePlan.pause()
  }
 })
 const {start:startHallMic,stop:stopHallMic,micProblem}=mic
 function openHall(){
  if(!inHall)operator()?.enterFestival()
  view.setAttribute('aria-label','Giostra musicale');inHall=true;lottery.backingPlayer.pauseBacking();hall.hidden=false
  $('globeStage').hidden=true
  $('orbPane').append(album)
  $('showOrb').hidden=false;showGlobe(passFrame())
  if(!mic.active)startHallMic()
  visuals.start('hall')
 }
 function closeHall(){
  operator()?.disarmFestival(false)
  $('globeStage').append($('clockNeon'))
  $('flurry').before(album)
  inHall=false;view.setAttribute('aria-label','Slideshow');visuals.stop();stopHallMic()
  hall.hidden=$('showOrb').hidden=true;lottery.backingPlayer.playback()
 }
 let noticeJob
 function clearNotice(){noticeJob?.();noticeJob=null;$('camStatus').hidden=true}
 function camNotice(message){
  clearNotice();$('camStatus').textContent=message;$('camStatus').hidden=false
  noticeJob=resources.timeout(clearNotice,4800)
 }
 const captures=night.services.CapturePanel.create({
  $,resources,nt:night.nt,services:night.services,photos,albumStatus,controls,planTake:()=>planTake(),pauseAlbum,resumeAlbum,
  camNotice,downloadBlob,downloadTemp,
  isDemo:()=>lottery.demo,damaged:()=>night.loadFailure,prefix:()=>lottery.identity.fileLabel,
  canOpen:()=>!cameraSession.currentTake&&!reel.active,isLive:()=>!view.hidden,
  addPhotos:()=>check('addAlbum'),resetReel:()=>{selectedReel=null},pause:()=>capturePlan.pause(),
  refresh(){operator()?.refresh()}
 })
 const {savedMedia,saveTake,checkStorage,restoreCaptures,restoreFolder,connectFolder,
  lowReserve,openTakes,recoverySummary}=captures
 const cues=createCameraCues(night,lottery)
 const {games,cameraKeys}=cues
 const auto=createAutomation({
  night,operator,view,clock,cues,photos,captures,host:{
   reflectSize,get inHall(){return inHall},get stream(){return mic.stream},
   get black(){return lottery.backingPlayer.mixer.black},get suspended(){return suspended},
   get pending(){return router.pending},get reel(){return reel},
   get inputs(){return inputs},get camera(){return cameraSession}
  }
 })
 const {automation,capturePlan,hallButtons,initCameraMode}=auto
 const {held,autoEnabled,planTake}=automation
 resources.defer(capturePlan.reset)
 const cameraSession=createCameraSession(night,lottery,operator,Object.freeze({
  ...cues,autoEnabled,camNotice,clearNotice,capturePlan,captures,controls,resources,
  passFrame,planTake,showGlobe,takesDialog,view,config,hallSetup,lowMotion,lowReserve,
  pauseAlbum,resumeAlbum,saveTake,takeBox,
  get suspended(){return suspended},
  get activeAlarm(){return clock.active},
  get priorTimer(){return clock.preview},
  get hallStream(){return mic.stream},
  get inHall(){return inHall},
  get inputs(){return inputs},
  get camConstraints(){return camConstraints},
  get selectedInput(){return selectedInput},
  get reel(){return reel}
 }))
 function finale(){
  operator()?.stopGuest('Collegamento chiuso per il finale.')
  router.cancel()
  endFilm()
  for(const d of document.querySelectorAll('dialog[open]'))d.close()
  cameraSession.stopAllTakes();pauseAlbum();operator()?.expandTools(false)
  if(inHall)closeHall()
  $('clockNeon').hidden=$('globeStage').hidden=$('slidePrefs').hidden=$('skipSlide').hidden=true
  view.classList.remove('timed')
  visuals.start('alarm')
  controls();lottery.backingPlayer.pauseBacking()
 }
 function startProjection(hallMode,preview=false){
  if(suspended||!clock.prepare(preview))return
  if(view.hidden&&lottery.phase!=='home')lottery.pauseTurn()
  const dialog=hallMode?hallSetup:config
  dialog.close();operator()?.expandTools(false);if(view.hidden||inHall!==hallMode)lottery.backingPlayer.mixer.transition()
  view.hidden=false;document.body.classList.add('inSlides')
  lottery.identity.branding.project(hallMode?'hall':'slides')
  view.classList.toggle('timed',!!clock.finish)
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
  neon.hidden=!clock.finish
  controls();initCameraMode();$('backTree').focus()
  clock.resume()
 }
 function leaveProjection(){
  lottery.backingPlayer.mixer.transition()
  operator()?.stopGuest()
  endFilm();cameraSession.stopAllTakes();operator()?.expandTools(false);$('liveStyle').hidden=true;if(inHall)closeHall()
  pauseAlbum();stopIdle()
  const stoppedAlarm=clock.active
  if(stoppedAlarm)visuals.stop()
  clock.stop()
  if(stoppedAlarm)lottery.backingPlayer.playback()
  $('timeUp').hidden=view.hidden=true;$('globeStage').hidden=$('slidePrefs').hidden=$('skipSlide').hidden=false
  document.body.classList.remove('inSlides');photos.clearFrame();lottery.schedule()
  const focus=lottery.phase==='stage'?'applause':lottery.phase==='ready'?'shake':lottery.phase==='end'?'again':lottery.phase==='home'?'join':'next'
  $(focus)?.focus({preventScroll:true})
 }
 resources.listen(window,'beforeunload',event=>{if(!night.nt.leaving){event.preventDefault();event.returnValue=true}})
 const devicePanel=StageDevices.create({
  $,check,resources,audioContext:()=>lottery.audioContext(),inHall:()=>inHall,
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
   lottery.pauseTurn();capturePlan.pause();pauseAlbum();lottery.backingPlayer.pauseBacking()
  },
  after(){lottery.backingPlayer.playback();controls();resumeAlbum();planTake();lottery.schedule()},
  problem(message){camNotice(message);operator()?.openDesk()}
 })
 const endFilm=reel.stop
 resources.defer(endFilm)
 resources.defer(visuals.stop)
 function startFilm(finale){
  if(suspended||operator()?.guestActive||cameraSession.currentTake||clock.active||lottery.busy||lottery.karaoke.singing||!lottery.groupBox.hidden||lottery.backingPlayer.mixer.black)return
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
  get alarm(){return clock.active},
  get countdown(){return !!clock.preview},
  get scheduled(){return !!clock.finish},
  get pending(){return !!router.pending},
  get playing(){return reel.active},
  get take(){return cameraSession.currentTake},
  name:kind=>games[kind].name
 })

 // Read the monitor once per refresh. Keep streams out of the phone state and logs.
 function readStatus(){
  const take=cameraSession.currentTake
  const picture=$('previewFrame').querySelector('img')||stageFilm.querySelector('img')||
   (state.live&&!clock.active&&(!inHall||!$('movieOrb').hidden)&&album.lastElementChild)
  return {
   live:state.live,inHall,activeAlarm:clock.active,countdown:state.countdown,scheduled:state.scheduled,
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
   micActive:mic.stream?.active,autoPaused:auto.paused,autoEnabled:autoEnabled(),due:capturePlan.remaining(),
   frame:passFrame(),canProject:canProject()
  }
 }

 const scenes=Object.freeze({
  demoMenu,requestReset,requestTree,controls,canProject,goToScene,leaveProjection,hallButtons,updateOrb,resizeOrb,
  cancel:()=>router.cancel(),
  prepare(hall){prepareProjection(hall);return hall?hallSetup:config},
  start(hall){albumSetup(hall);startProjection(hall)},
  hold(){capturePlan.pause();lottery.pauseTurn();pauseAlbum()},
  resume(){resumeAlbum();planTake()},
  setPass:frame.setPass,
  createFestival:options=>StageFestival({...options,view,mixer:lottery.backingPlayer.mixer,held})
 })
 const camera=Object.freeze({
  games,cameraKeys,camNotice,initCameraMode,begin:cameraSession.beginTake,cancel:cameraSession.cancelTake,
  get videoReady(){return !inHall||!check('clipAudio')||mic.stream?.active},
  createCrowd:()=>CrowdRecorder({
   resources,MovieRecorder:night.services.MovieRecorder,
   getVideo:()=>inputs.get({video:camConstraints(),audio:false},true),
   getAudio:()=>mic.stream?.getAudioTracks().find(t=>t.readyState==='live'),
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
 })
 function suspend(){
  suspended=true
  clock.pause()
  devicePanel.hide()
  operator()?.disarmFestival()
  endFilm()
  capturePlan.pause()
  visuals.stop()
  photos.pause()
  stopIdle()
 }
 function resume(){
  suspended=false
  devicePanel.show()
  if(view.hidden)return
  if(clock.active)visuals.start('alarm')
  else if(inHall)visuals.start('hall')
  clock.resume()
  if(inHall&&!mic.active&&!$('devices').open)startHallMic()
  scenes.resume()
 }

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
  get autoPaused(){return auto.savedPause},
  setAutoPaused:auto.restore,
  get canOpen(){return !state.live&&!state.playing&&!state.capturing},
  get saving(){return !!(cameraSession.encodingPhotos||cameraSession.finishingMovies||captures.busy())},
  unconfirmed:()=>captures.unconfirmed(),loadFolder:()=>photos.loadFolder()
 })
 return Object.freeze({suspend,resume,desk:Object.freeze({state,scenes,automation,camera,media,devices,readStatus}),draw,events})
}
