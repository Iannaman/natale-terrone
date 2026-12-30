import { SceneRouter } from './scene-router.js'
import { $ } from './stage-tools.js'

// Confirmations stay in the window from which the operator requested the change.
export function createProjectionControls({night,lottery,operator,view,resources,clock,host,photos}){
 const config=$('slidesConfig'),hallSetup=$('hallConfig')
 const {pause:pauseAlbum,resume:resumeAlbum,next:nextImage}=photos
 let idle
 function stopIdle(){idle?.();idle=null}
 function albumSetup(hallMode){
  $(hallMode?'hallSlot':'slideSlot').append($('captureOptions'))
  $(hallMode?'hallAlbum':'slideAlbum').append($('albumOptions'))
  $('albumError').textContent=''
  $(hallMode?'hallTimer':'slideTimerSlot').append($('sbustoSettings'))
  $('slideError').textContent=''
  host.hallStartLabel()
  $('runSlides').textContent=!view.hidden&&!host.inHall?'Applica modifiche':'Avvia slideshow'
 }
 function controls(){
  stopIdle();view.classList.remove('quiet')
  if(!view.hidden&&!host.suspended&&!document.querySelector('dialog[open]'))idle=resources.timeout(()=>{
   if(!document.querySelector('dialog[open]')&&!host.camera.currentTake&&!(document.activeElement?.tagName==='SELECT'&&document.activeElement.matches(':focus-visible'))){view.classList.add('quiet');operator()?.expandTools(false)}
  },3600)
 }
 view.onpointermove=view.onpointerdown=view.onfocusin=controls
 view.onchange=controls
 view.onkeydown=controls
 $('slideTools').onfocusout=()=>{if(!view.hidden)controls()}
 const router=SceneRouter.create({
  state:()=>({hidden:view.hidden,inHall:host.inHall,phase:lottery.phase,demo:lottery.demo,film:host.reel.active,taking:!!host.camera.currentTake,activeAlarm:clock.active,finish:clock.finish,
   black:lottery.backingPlayer.mixer.black,covered:!!operator()?.covered,guest:!!operator()?.guestActive,
   blocked:host.suspended||lottery.busy||lottery.karaoke.singing||!lottery.groupBox.hidden||!!clock.preview,backLabel:night.backLabel}),
  pause:()=>{
   lottery.pauseTurn();host.plan.pause()
   return operator()?.holdChange()
  },
  resume:()=>{lottery.schedule();host.planTake();if(!view.hidden)controls()},
  release:()=>operator()?.suspendPlan(),
  enter:(hallMode,instant)=>{
   prepareProjection(hallMode)
   if(instant&&clock.valid)host.start(hallMode)
  },
  leave:host.leave
 })
 const {askScene,goToScene,requestTree,canProject}=router
 const demoMenu=function(owner=window){
  if(lottery.phase!=='home'||!view.hidden||lottery.busy||host.reel.active||host.camera.currentTake)return
  askScene('Modalità demo','Prova il sorteggio fino al riepilogo con nomi di esempio. L’elenco della festa resta intatto.',
  [['quick','Giro rapido · 3 amici'],['full','Prova con 20 amici']],kind=>{
   if(lottery.phase!=='home'||!view.hidden)return
   const names=kind==='quick'?(night.classic?['Cannolo','Pandoro','Torrone']:lottery.stock.slice(0,3)):lottery.stock
   if(kind==='quick')lottery.selector.value='shake'
   lottery.begin(names.map(name=>({name})),true)
  },owner)
 }
 const requestReset=function(owner=window){
  if(lottery.phase==='home'||lottery.busy||!view.hidden||host.reel.active||host.camera.currentTake||lottery.karaoke.singing||!lottery.groupBox.hidden)return
  const label=lottery.demo?'Esci dalla demo':'Azzera sorteggio'
  askScene(label+'?',lottery.demo?'Si chiuderà solo la prova. L’elenco della festa rimarrà intatto.':
  'Stai per chiudere la partita con '+lottery.order.length+' nomi estratti su '+lottery.people.length+'. Per fare una pausa puoi passare alla Giostra.',
  [['continue','Continua']],()=>{
   askScene('Conferma finale',lottery.demo?'Vuoi eliminare i risultati della prova e tornare all’inizio?':
   'Il turno e gli abbinamenti andranno persi. Partecipanti, foto e impostazioni resteranno disponibili.',
   [['reset',label]],()=>{if(!lottery.busy&&view.hidden&&lottery.phase!=='home')lottery.home()},owner)
  },owner)
 }
 function prepareProjection(hallMode){
  if(!canProject())return
  lottery.pauseTurn();host.plan.pause();stopIdle()
  albumSetup(hallMode)
  ;(hallMode?hallSetup:config).showModal()
 }
 function configure(){prepareProjection(false)}
 $('slidesOpen').onclick=()=>goToScene(false)
 $('slidePrefs').onclick=()=>prepareProjection(host.inHall)
 $('fromSetup').onclick=()=>{if(!lottery.rosterEditor.appendNames()||!lottery.rosterEditor.validNames())return;$('setup').close();configure()}
 config.onclose=$('hallConfig').onclose=()=>{
  if(view.hidden){lottery.schedule();return}
  if(clock.active||clock.preview)return
  clock.sync()
  controls();host.initCameraMode()
 }
 $('skipSlide').onclick=nextImage
 $('slideFull').onclick=()=>$('full').click()
 $('hallOpen').onclick=()=>goToScene(true)
 $('timingBtn').onclick=()=>{
  if(host.camera.currentTake||clock.active||host.reel.active)return
  host.plan.pause();pauseAlbum()
  $('liveSlot').append($('captureOptions'));$('intervals').showModal()
 }
 $('intervals').onclose=()=>{
  $(host.inHall?'hallSlot':'slideSlot').append($('captureOptions'))
  if(!view.hidden&&!clock.active){controls();resumeAlbum();host.initCameraMode()}
 }
 $('startHall').onclick=()=>host.start(true)
 $('runSlides').onclick=()=>host.start(false)
 $('backTree').onclick=()=>requestTree()
 $('demoDance').onclick=()=>host.start(hallSetup.open,true)
 return Object.freeze({router,controls,stopIdle,demoMenu,requestReset,prepareProjection,albumSetup})
}
