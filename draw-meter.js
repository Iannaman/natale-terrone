import { ApplauseMeter } from './applause-meter.js'
import { $ } from './stage-tools.js'

export function createDrawMeter({resources,projection,pref,savePrefs,context,backingPlayer,host}){
 const panel=$('applausePanel'),title=$('noiseTitle')
 let neonTimer
 function updatePanel(paused=false){
  neonTimer?.();title.textContent='FATE RUMORE!'
  if(paused||panel.hidden||document.hidden||!$('slidesView').hidden)return
  let alt=false
  neonTimer=resources.interval(()=>{
   alt=!alt
   title.innerHTML=alt?'FATE BO<span class="fault">RDE</span>LLO!<i></i><i></i><i></i>':'FATE RUMORE!'
  },3200)
 }
 const hidden={attributes:true,attributeFilter:['hidden']}
 resources.observe(()=>updatePanel(),[panel,hidden],[$('slidesView'),hidden])
 const micLimit=$('limit')
 micLimit.value=pref.threshold||65
 function threshold(){document.documentElement.style.setProperty('--threshold',micLimit.value+'%');$('limitText').textContent=micLimit.value+' / 100';pref.threshold=+micLimit.value;savePrefs()}
 micLimit.oninput=threshold;threshold()
 const applause=ApplauseMeter.create({
  resources,context,
  acquire:()=>projection().microphone(),
  threshold:()=>Number(micLimit.value),
  level:data=>projection()?.volume(data),
  allowed:()=>!host.busy&&host.phase==='ready'&&host.method==='beat'&&!host.blocked()&&host.groupBox.hidden&&!document.querySelector('dialog[open]'),
  onLevel(test,value,peak){
   $(test?'testFill':'crowdFill').style.width=value+'%'
   $(test?'micReport':'roomNoise').textContent='Volume '+value+' / 100 · Soglia '+micLimit.value+(test?' · Picco '+peak:'')
  },
  onTrigger(value){host.draw(value/100)},
  onError(test,error){
   $(test?'micReport':'roomNoise').textContent=error?projection()?.describe(error):'Microfono scollegato. Controlla il dispositivo.'
  },
  onStop(){
   backingPlayer.mix()
   $('testFill').style.width=$('crowdFill').style.width='0%'
   $('testMic').textContent='Prova microfono'
   if(host.method==='beat'&&$('shake')&&host.phase==='ready')$('shake').textContent='Attiva microfono'
  }
 })
 const releaseMic=applause.stop
 function stopListening(){
  releaseMic();$('roomNoise').textContent='Soglia '+micLimit.value+' / 100';$('micReport').textContent='Microfono spento.'
  if(host.method==='beat'&&$('shake')&&host.phase==='ready')$('shake').textContent='Attiva microfono'
 }
 function listenCrowd(test=false){
  if(applause.active){stopListening();return}
  $('manualDraw').hidden=false
  $(test?'micReport':'roomNoise').textContent='Consenti il microfono…'
  $(test?'testMic':'shake').textContent='Ferma microfono'
  applause.start(test)
  backingPlayer.mix()
 }
 $('testMic').onclick=()=>listenCrowd(true)
 $('manualDraw').onclick=()=>{if(host.method==='beat'&&!host.busy&&host.phase==='ready'){releaseMic();host.draw()}}
 return Object.freeze({applause,releaseMic,stopListening,listenCrowd,updatePanel})
}
