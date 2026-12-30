import { createAudioInput } from './audio-input.js'
import { $, check } from './stage-tools.js'

export function createHallMicrophone({resources,context,host,planTake}){
 const input=createAudioInput({
  resources,context,
  acquire:manual=>host.inputs.get({video:false,audio:host.constraints()},!manual),
  ready(_,meter){
   meter.fftSize=1024
   meter.smoothingTimeConstant=.54
   meter.maxDecibels=-16
   $('micNotice').hidden=true
   planTake()
  },
  failed(_,error){
   if(!error&&host.camera.currentTake?.movie&&check('clipAudio'))host.camera.cancelTake()
   planTake()
   micProblem(error?host.inputs.describe(error):'Microfono scollegato. Ricollegalo per proseguire.')
  },
  stopped(){if(host.inHall&&check('clipAudio'))host.pause()}
 })
 function micProblem(msg){
  $('silentClips').hidden=!check('clipAudio');$('micNotice').hidden=false;$('retryHall').hidden=false;$('micNote').textContent=msg
 }
 function startHallMic(manual=false){
  if(!host.inHall||host.blocked||document.hidden)return
  if(!manual&&!host.inputs.pending&&host.inputs.blocked('audio')){
   micProblem('Microfono in pausa. Premi Riprova microfono per riattivarlo.')
   return
  }
  $('silentClips').hidden=true
  $('micNotice').hidden=false;$('micNote').textContent='Consenti il microfono per seguire la musica.';$('retryHall').hidden=true
  return input.start(manual)
 }
 $('retryHall').onclick=()=>startHallMic(true)
 $('silentClips').onclick=()=>{
  $('clipAudio').checked=false;$('silentClips').hidden=true
  $('micNote').textContent='Video senza audio. Riattiva il microfono per gli effetti a ritmo.'
  planTake()
 }
 return Object.freeze({
  start:startHallMic,stop:input.stop,micProblem,
  get stream(){return input.stream},get meter(){return input.meter},get active(){return input.active}
 })
}
