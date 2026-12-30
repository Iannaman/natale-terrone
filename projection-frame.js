import { PresentationControls } from './presentation.js'
import { $, check } from './stage-tools.js'

// Shared slideshow and hall layout. Frame overrides last only for one show step.
export function createProjectionFrame({night,lottery,operator,view,photos,clock,controls,host,resources}){
 const config=$('slidesConfig')
 const {pause:pauseAlbum,resume:resumeAlbum}=photos
 const takesDialog=$('mediaLog'),takeBox=$('take')
 let livePass={}
 const passRoll=()=>livePass.scroll?livePass.scroll==='on':check('roll')
 const passFrame=()=>!!livePass.frame||check(host.inHall?'orbEnabled':'slideOrb')
 function showGlobe(show){
  pauseAlbum()
  $('movieOrb').hidden=!show;$('showOrb').setAttribute('aria-pressed',String(show))
  $('skipSlide').hidden=!show||photos.count<2
  if(host.inHall&&!host.camera.currentTake)lottery.identity.branding.project('hall')
  if(show)resumeAlbum()
 }
 function updateOrb(){
  night.nt.dirty()
  if(view.hidden||host.camera.currentTake||clock.active)return
  const frame=livePass.frame||PresentationControls.frame(host.inHall?'hall':'slides')
  if(frame==='orb'||!host.inHall&&!passFrame())delete view.dataset.frame
  else view.dataset.frame=frame
  view.classList.toggle('flatSlides',!host.inHall&&!passFrame())
  $('showOrb').hidden=false
  if(host.inHall)showGlobe(passFrame())
  else{
   $('showOrb').setAttribute('aria-pressed',String(passFrame()))
   lottery.identity.branding.project('slides')
  }
 }
 $('showOrb').onclick=()=>{
  if(!host.camera.currentTake&&!clock.active&&!operator()?.guestActive){
   const el=$(host.inHall?'orbEnabled':'slideOrb')
   el.checked=!passFrame();delete livePass.frame;updateOrb()
  }
 }
 $('orbVillage').style.backgroundImage=getComputedStyle(document.body).backgroundImage
 function activeScale(){return host.inHall?'videoSize':'slideSize'}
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
  if(view.hidden||clock.active||config.open||$('intervals').open||takesDialog.open||(!takeBox.hidden&&!host.inHall))return
  const id=activeScale(),el=$(id)
  if(!host.inHall&&!check('slideOrb'))return
  if(host.inHall&&$('movieOrb').hidden&&!operator()?.festivalActive){$('orbEnabled').checked=true;showGlobe(true)}
  el.value=Number(el.value)+sign*Number(el.step)
  el.oninput();controls()
 }
 $('smallerOrb').onclick=()=>resizeOrb(-1)
 $('largerOrb').onclick=()=>resizeOrb(1)
 resources.listen(document,'keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||view.hidden||clock.active||document.querySelector('dialog[open]'))return
  if(['+','=','-','−'].includes(e.key)){e.preventDefault();resizeOrb(e.key==='-'||e.key==='−'?-1:1)}
 })
 for(const [id,value] of [['ride',135],['orb',145]]){
  const slider=$(id)
  slider.value=lottery.pref[id]??value
  function apply(){
   $(id+'Value').textContent=slider.value+'%'
   document.documentElement.style.setProperty('--'+id,slider.value/100)
  }
  slider.oninput=()=>{apply();lottery.pref[id]=+slider.value;lottery.savePrefs()};apply()
 }
 return Object.freeze({
  showGlobe,passFrame,passRoll,updateOrb,resizeOrb,reflectSize,
  setPass(step){
   livePass=step?{...step}:{}
   lottery.backingPlayer.mixer.passage(livePass)
   view.toggleAttribute('data-hide-mark',livePass.decor==='hide')
  },
 })
}
