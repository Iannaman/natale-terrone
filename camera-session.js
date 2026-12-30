import { createCameraScenery } from './cam-scene.js'
import { StageCapture } from './capture-engine.js'
import { $, check, renderCap } from './stage-tools.js'

// Own the pending take and all outstanding photo and movie completions.
export function createCameraSession(night,lottery,operator,host){
 const scenery=createCameraScenery($('camScene'))
 let currentTake=null
 const {stopCamera,movieSource,encodePhoto}=StageCapture.compositor(lottery.identity.branding,lottery.identity.cookieArt)
 const cameraInput=StageCapture.camera((opts,automatic)=>host.inputs.get(opts,automatic))
 function finishTake(take){
  if(take!==currentTake)return
  scenery.stop();currentTake=null;$('cue').hidden=true;take.scope.dispose();host.takeBox.hidden=true;lottery.identity.branding.project(host.inHall?'hall':'slides');$('recordBadge').hidden=true
  $('previewFrame').replaceChildren();$('taking').classList.remove('recording')
  host.takeBox.classList.remove('printed','red');$('counter').hidden=true;$('photoFlash').hidden=true;$('movieOrb').classList.remove('onAir');host.capturePlan.finished();if(host.inHall&&take.movie)host.showGlobe(host.passFrame())
  else host.resumeAlbum()
  host.controls();host.planTake()
 }
 function cancelTake(){
  if(!currentTake)return
  currentTake.cancelled=true
  if(!currentTake.complete)currentTake.recording?.cancel()
  finishTake(currentTake)
 }
 function failedTake(take,msg){
  if(take!==currentTake)return
  host.capturePlan.failed();cancelTake();host.camNotice(msg+(host.inputs.blocked('video')?' Riprese automatiche in pausa.':host.autoEnabled()?' Nuovo tentativo tra un minuto.':''))
 }
 $('abortTake').onclick=cancelTake
 function stopAllTakes(){
  host.capturePlan.pause()
  if(host.takesDialog.open)host.takesDialog.close()
  cancelTake();host.capturePlan.reset();$('normalPhoto').hidden=$('shootNow').hidden=true
  host.clearNotice()
 }
 function clockTake(take,duration,tick,done){
  take.counter?.();take.stopTimer?.()
  const end=performance.now()+duration
  function update(){if(take===currentTake)tick(Math.max(0,Math.ceil((end-performance.now())/1000)))}
  update();take.counter=take.scope.interval(update,150)
  take.stopTimer=take.scope.timeout(()=>{take.counter?.();if(currentTake===take)done()},duration)
 }
 // The projected overlay never enters the recording. Keep the original audio
 // tracks and allocate a second video track only for watermarked movies.
 let finishingMovies=0
 function recordMovie(take){
  try{
   take.label=take.kind==='dance'?'Dance-Cam':host.inHall?'Giostra':'Slideshow'
   take.recording=night.services.MovieRecorder.start({
    stream:lottery.backingPlayer.mixer.record(lottery.audio,movieSource(take),take),journal:host.captures.journal(),
    accept:()=>take.complete&&!take.recordingFailed,
    stop(){if(take.complete)finishTake(take)},
    empty(){
     if(take.complete)host.captures.lastSave='Video non valido. Controlla la webcam.'
     if(!take.cancelled)failedTake(take,'Registrazione interrotta. Video non salvato.')
    },
    error(kind){
     if(kind==='record'){
      take.recordingFailed=true
      failedTake(take,'Errore nella registrazione. Riprova con Chrome o Edge.')
     }else{
      host.captures.lastSave=kind==='cleanup'?'Verifica i frammenti in Album al riavvio.':'Video non salvato. Controlla Album.'
      host.camNotice(host.captures.lastSave)
     }
    },
    save:(blob,ext,key)=>host.saveTake(blob,take.label,ext,null,true,take.folder,key),
    done(){if(take.complete){finishingMovies--;host.planTake()}}
   })
   const rec=take.recorder=take.recording.recorder
   $('recordBadge').hidden=false
   $('taking').classList.add('recording')
   host.takeBox.classList.add('red');$('movieOrb').classList.add('onAir')
   const duration=+$('duration').value
   clockTake(take,duration*1000,seconds=>{
    host.ring(seconds,duration,false)
    $('takeState').textContent=seconds+' s · '+(take.stream.getAudioTracks().length?'con audio':'senza audio')
   },()=>{
    take.folder=host.captures.folder;take.complete=true;finishingMovies++
    $('recordBadge').hidden=true;$('takeState').textContent='Salvataggio…'
    if(rec.state==='recording')rec.stop()
   })
  }catch{failedTake(take,'Registrazione video non supportata. Prova Chrome o Edge.')}
 }
 let encodingPhotos=0
 async function snapPhoto(take){
  const folder=host.captures.folder
  encodingPhotos++
  try{
   const v=take.video,c=document.createElement('canvas'),w=c.width=v.videoWidth,h=c.height=v.videoHeight
   const p=c.getContext('2d')
   if(!w||!h)throw Error()
   p.drawImage(v,0,0,w,h);take.media.dispose()
   if(check('snapLight')&&!host.lowMotion){$('photoFlash').hidden=false;$('photoFlash').animate([{opacity:.8},{opacity:0}],{duration:280,fill:'forwards'})}
   $('takeState').textContent='Preparazione foto…'
   // The frame already exists. Closing the preview must not cancel encoding or saving.
   const type=host.games[take.kind].name.replaceAll(' ','-')
   const {blob,clean,warning}=await encodePhoto(c)
   const saving=host.saveTake(blob,type,'jpg',blob===clean?null:clean,true,folder)
   if(warning)saving.then(()=>{host.captures.lastSave+=' · '+warning;host.camNotice(host.captures.lastSave)},()=>{})
   saving.catch(()=>{host.captures.lastSave='Errore durante il salvataggio. Verifica Album.';host.camNotice(host.captures.lastSave)})
   if(take!==currentTake)return
   const preview=new Image();preview.src=take.scope.url(blob)
   host.takeBox.classList.add('printed');$('previewFrame').append(preview)
   $('takeState').textContent=host.randomLine('afterLines',night.classic?'Buon Natale!':night.theme.wishes);$('abortTake').textContent='Chiudi'
   take.scope.timeout(()=>finishTake(take),+$('holdPhoto').value*1000)
  }catch{host.captures.lastSave='Foto non salvata. Verifica la webcam e lo spazio disponibile.';failedTake(take,host.captures.lastSave)}
  finally{encodingPhotos--}
 }
 async function beginTake(movie,kind=movie?'video':'kiss',automatic=false){
  if(automatic&&(night.loadFailure||host.lowReserve()||host.captures.error))return
  if(operator()?.covered||lottery.backingPlayer.mixer.black||operator()?.guestActive||host.reel.active||$('devices').open||$('desk').open)return
  if(host.suspended||currentTake||host.view.hidden||host.activeAlarm||document.hidden||host.config.open||host.hallSetup.open||$('intervals').open||host.takesDialog.open||host.priorTimer)return
  operator()?.stopFestival(false)
  host.capturePlan.started();$('camStatus').hidden=true;host.controls()
  const take=currentTake={movie,kind,scope:host.resources.child()}
  take.media=take.scope.child()
  take.media.defer(()=>stopCamera(take))
  operator()?.audienceChanged()
  $('counter').hidden=true;$('camTitle').textContent=host.games[kind].name
  host.takeBox.dataset.kind=kind;operator()?.expandTools(false)
  if(host.games[kind].decor&&check('camDecor'))scenery.start(host.games[kind].decor,host.lowMotion,renderCap())
  host.pauseAlbum()
  host.takeBox.hidden=false;host.takeBox.classList.toggle('movie',movie&&host.inHall)
  $('kissFrame').hidden=movie&&host.inHall;$('kissFrame').querySelector('strong').textContent=movie?'Video':kind==='photo'?'Foto':'Kiss Cam'
  $('takeState').textContent=host.games[kind].name+' · Attivazione webcam…'
  $('abortTake').textContent='Annulla'
  lottery.identity.branding.project(kind==='kiss'?'kiss':'activities')
  if(host.inHall&&movie)host.showGlobe(true)
  try{
   if(movie&&host.inHall&&check('clipAudio')&&!host.hallStream?.getAudioTracks().some(a=>a.readyState==='live')){
    failedTake(take,'Attiva il microfono o disattiva l’audio dei video nelle opzioni della Giostra.');return
   }
   take.startTimer=take.scope.timeout(()=>failedTake(take,'Webcam non pronta. Controlla i permessi e riprova.'),30000)
   if(movie&&check('clipAudio')){
    lottery.audioContext()
    await lottery.audio.resume()
    if(take!==currentTake)return
   }
   const options={video:host.camConstraints(),audio:movie&&!host.inHall&&check('clipAudio')?host.selectedInput('micChoice'):false}
   const stream=await cameraInput.acquire(take,options,automatic,()=>currentTake===take)
   if(!stream)return
   take.stream=stream
   take.media.stream(stream)
   if(movie&&host.inHall&&check('clipAudio')){
    const mic=host.hallStream?.getAudioTracks()[0]
    if(!mic||mic.readyState!=='live'){failedTake(take,'Il microfono non è attivo. Riprova o scegli Video senza audio.');return}
    const clone=mic.clone()
    take.media.defer(()=>clone.stop())
    stream.addTrack(clone)
   }
   stream.getVideoTracks()[0].onended=()=>failedTake(take,'Webcam scollegata. Operazione annullata.')
   const video=take.video=document.createElement('video');video.playsInline=true;video.muted=true;video.autoplay=true
   $(movie&&host.inHall?'orbPane':'previewFrame').append(video)
   video.classList.toggle('mirror',check('mirror'));video.srcObject=stream;await video.play()
   if(currentTake!==take)return
   take.startTimer?.()
   const cue=$('cue'),seconds=host.readSeconds($(movie?'videoSec':'photoSec'))
   cue.hidden=false;host.setCue(host.instruction(kind))
   clockTake(take,seconds*1000,s=>{
    if(!s||s===take.previous)return
    take.previous=s;host.ring(Math.max(1,s),seconds,true)
    $('takeState').textContent=(movie?'Video fra ':'Scatto fra ')+Math.max(1,s)+' s'
   },()=>{
    if(host.games[kind].freeze){scenery.freeze();host.setCue('IMMOBILI!');$('takeState').textContent='Fermi così…';$('counter').hidden=true
     take.startTimer=take.scope.timeout(()=>{if(currentTake===take){cue.hidden=true;snapPhoto(take)}},1200);return}
    cue.hidden=true;$('counter').hidden=true;movie?recordMovie(take):snapPhoto(take)
   })
  }catch(e){failedTake(take,host.inputs.describe(e))}
 }
 $('normalPhoto').onclick=()=>beginTake(false,'photo')
 $('shootNow').onclick=()=>beginTake(false)
 $('manualVideo').onclick=()=>beginTake(true)
  async function saveTest(canvas){
   const folder=host.captures.folder
   encodingPhotos++
   try{
    const {blob,warning}=await encodePhoto(canvas)
    const result=await host.saveTake(blob,'Prova-webcam','jpg',null,false,folder)
    return result+' · '+Math.round(blob.size/1024)+' KB '+warning
   }finally{encodingPhotos--}
  }

 return Object.freeze({
  beginTake, cameraInput, cancelTake, movieSource, stopAllTakes,
  get currentTake(){return currentTake},
  get encodingPhotos(){return encodingPhotos},
  get finishingMovies(){return finishingMovies},
  saveTest
 })
}
