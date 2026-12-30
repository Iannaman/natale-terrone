import { Nights } from './event-store.js'
import { $, check } from './stage-tools.js'

export function createProjectionClock({night,resources,mixer,armAudio,sound,finale}){
 const alarm=new Audio(),clock=$('deadline'),spareBeat='assets/festa.mp3'
 let cancel,finish=0,alarmUrl=night.theme.alarm,activeAlarm=false,priorTimer=null
 mixer.link(alarm,'music');alarm.loop=true;alarm.preload='auto'
 resources.defer(()=>{alarm.onerror=null;alarm.pause();mixer.forget(alarm)})
 alarm.onerror=()=>{
  if(alarmUrl==='music/ora-dello-sbusto.mp3'&&alarm.src!==spareBeat&&!alarm.src.endsWith('/assets/festa.mp3')){
   alarm.src=spareBeat;$('timeFile').textContent='Base EDM inclusa · festa.mp3'
   if(activeAlarm&&sound())playAlarm()
  }
 }
 alarm.src=alarmUrl
 const target=new Date(night.nt.row.day+'T23:00:00')
 if(+target<=Date.now() && night.nt.row.day===Nights.today())target.setDate(target.getDate()+1)
 clock.value=localStamp(+target)
 $('countEnabled').onchange=()=>{$('countOptions').hidden=!check('countEnabled')}
 $('timeSong').onchange=()=>{
  const f=$('timeSong').files[0];if(!f)return
  if(alarmUrl.startsWith('blob:'))resources.revoke(alarmUrl)
  alarm.src=alarmUrl=resources.url(f);$('timeFile').textContent=f.name
 }
 function localStamp(ms){
  const date=new Date(ms)
  return new Date(ms-date.getTimezoneOffset()*60000).toISOString().slice(0,19)
 }
 function playAlarm(){
  armAudio()
  $('retryAlarm').hidden=true
  let playing=alarm.src;alarm.play().catch(()=>{if(activeAlarm&&playing===alarm.src){$('retryAlarm').hidden=false;$('retryAlarm').textContent='Audio non disponibile · Riprova'}})
 }
 $('retryAlarm').onclick=playAlarm
 function updateClock(){
  if(!finish||activeAlarm)return
  const seconds=Math.max(0,Math.ceil((finish-Date.now())/1000))
  const parts=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
  const time=parts.map(v=>String(v).padStart(2,'0')).join(':')
  if($('remaining').textContent!==time)$('remaining').textContent=time
  if(seconds)return
  const announcement=$('timeUp').querySelector('h2')
  const text=$('momentText').value.trim()||night.theme.moment
  if(text)announcement.textContent=text
  else announcement.innerHTML="E' L'ORA DELLO <em>SBUSTO</em>"
  activeAlarm=true
  pause()
  finish=0
  $('timeUp').hidden=false
  finale()
  if(sound())playAlarm()
  else{$('retryAlarm').hidden=false;$('retryAlarm').textContent='Riproduci annuncio'}
 }
 function prepare(preview){
  if(activeAlarm)return false
  const deadline=preview?Date.now()+5000:check('countEnabled')?Date.parse(clock.value):0
  if(!preview&&check('countEnabled')&&!(deadline>Date.now())){
   $('slideError').textContent='Scegli una data e un’ora future.'
   clock.focus();$('slideError').scrollIntoView({block:'nearest'});return false
  }
  if(deadline)armAudio()
  if(preview)priorTimer={date:clock.value,enabled:check('countEnabled')}
  pause()
  finish=deadline
  return true
 }
 function pause(){
  cancel?.()
  cancel=null
 }
 function resume(){
  pause()
  if(!finish)return
  cancel=resources.interval(updateClock,250)
  updateClock()
 }
 function sync(){
  $('countEnabled').checked=!!finish
  if(finish)clock.value=localStamp(finish)
  $('countEnabled').onchange()
 }
 function stop(){
  pause()
  finish=0
  if(activeAlarm){
   activeAlarm=false
   alarm.pause();alarm.currentTime=0
   $('timeUp').hidden=true
   sync()
  }
  if(priorTimer){
   clock.value=priorTimer.date
   $('countEnabled').checked=priorTimer.enabled
   $('countEnabled').onchange()
   priorTimer=null
  }
 }
 return Object.freeze({
  alarm,spareBeat,prepare,pause,resume,stop,sync,
  get value(){return clock.value},
  get valid(){return !check('countEnabled')||Date.parse(clock.value)>Date.now()},
  get active(){return activeAlarm},
  get preview(){return !!priorTimer},
  get finish(){return finish}
 })
}
