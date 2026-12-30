import { SalaMedia } from './sala-media.js'
import { loadMedia } from './runtime-services.js'

const $=id=>document.getElementById(id), v=document.querySelector('video')
const tasks=[
 ['Schermi e cursore','Win + P → Estendi. Avvia Slideshow, premi F e attendi 10 secondi. Controlla il cursore. Con R → Separa regia verifica che il pubblico veda solo la scena. Controlla i bordi del titolo sul proiettore.'],
 ['WhatsApp · finestra staccata','Chiama una persona consenziente, stacca il video e lascialo visibile. Live Guest → Finestra separata · WhatsApp → Seleziona sorgente. Verifica il movimento, scollega con Alt + X e riseleziona. Se fallisce passa al ritaglio.'],
 ['WhatsApp · ritaglio','Scollega, riaggancia il video, scegli Scheda o finestra e poi Isola video. Trascina sul solo video. Verifica che in anteprima non compaiano chat o nomi. Se userai solo la finestra separata già verificata puoi saltare questo percorso.'],
 ['Diretta e audio','Usa una sorgente verificata. Conferma e vai in onda per un minuto. Controlla movimento, bordi ed eco da entrambi i lati. Con Esc il video sparisce dalla sala, WhatsApp può continuare a riprodurre audio.'],
 ['Interruzione e Giostra','A sala vuota torna in onda e interrompi la condivisione dal browser. Controlla che la scena resti pulita. In Giostra ricollega, verifica e manda in onda. Prova Stop. Solo dopo lo stop chiudi WhatsApp.'],
 ['Mixer e casse','A volume basso prova il cambio tra due brani. Registra una breve clip con audio e ascolta il replay. Verifica che il suo volume sia indipendente dalla musica.'],
 ['Proiezione ed emergenza','Nella regia separata prova una tendina fra Slideshow e Giostra. Premi Alt + U due volte per silenziare e riattivare StageBrio. Con Alt + B verifica il buio e il silenzio, poi premi di nuovo per tornare alla scena. L’audio esterno va gestito a parte.']
]
// The screen and audio checks remain available when storage is unavailable.
const services=await loadMedia().catch(()=>null)
const storageReady=!!services
$('storageMissing').hidden=storageReady
$('files').disabled=!storageReady
let data={},running=false,serial=0,stream,ac,timer,media
const key='stagebrio-sala-8-v1'
try{data=JSON.parse(localStorage.getItem(key))||{}}catch{}
const labels={granted:'consentito',denied:'bloccato',prompt:'da autorizzare'}
async function state(){
 return (await Promise.all(['microphone','camera'].map(async(name,i)=>{
  let s
  try{s=labels[(await navigator.permissions.query({name})).state]}catch{}
  return (i?'Webcam ':'Microfono ')+(s||'non rilevabile')
 }))).join(' · ')
}
const options=['Da fare','OK','Problema','Non provato']
const controls=tasks.map(([name,help],i)=>{
 const a=document.createElement('article'), b=document.createElement('div'), t=document.createElement('b'), p=document.createElement('p'), s=document.createElement('select')
 t.textContent=(i+1)+' · '+name;p.textContent=help;s.setAttribute('aria-label',name)
 b.append(t,p);a.append(b,s);$('items').append(a)
 for(const x of (i===1?[...options,'Assente','Nera','Video fermo','Errore al ritorno']:options))s.add(new Option(x,x))
 s.value=data[i]||options[0];s.onchange=()=>{data[i]=s.value;draw()};return s
})
const lines=()=>[['Prima',data.before],['Segnale',data.signal],['Salvataggio',data.files],['Dopo la prova',data.after],['Dopo ricarica',data.reload],['Riavvio dichiarato',data.restart],['Ora',data.now]].filter(x=>x[1]).map(x=>x.join(' · ')).join('\n')
function draw(){
 $('status').textContent=lines()||'In attesa della verifica'
 $('summary').textContent=controls.filter(s=>s.value==='OK').length+' su '+controls.length+' confermati in sala · '+controls.filter(s=>s.value==='Da fare').length+' da fare'
 $('restart').disabled=!data.reload||running
 try{localStorage.setItem(key,JSON.stringify(data))}catch{$('storage').textContent='Salvataggio locale non disponibile. Esporta prima di chiudere.';return false}
 return true
}
function release(){
 clearTimeout(timer)
 media?.close();media=null
 const tracks=stream?.getTracks()||[]
 for(const t of tracks)t.stop()
 stream=null;v.srcObject=null;v.hidden=true
 ac?.close().catch(()=>{});ac=null
 return tracks.length>0&&tracks.every(t=>t.readyState==='ended')
}
function lock(on){
 running=on
 for(const id of ['go','files','save','reset','restart'])$(id).disabled=on||(id==='files'&&!storageReady)
 $('stop').hidden=!on
}
function cancel(reason='Interrotta'){
 if(!running)return
 serial++;release();lock(false);data.signal=reason;draw()
}
$('stop').onclick=()=>cancel()
window.addEventListener('pagehide',()=>cancel())
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
$('go').onclick=()=>probe(false)
$('files').onclick=()=>probe(true)
async function probe(full){
 if(running||full&&!storageReady)return
 lock(true)
 const id=++serial
 delete data.reload;delete data.restart;delete data.after;delete data.before;delete data.files
 data.signal=full?'Scegli una cartella locale dedicata alla prova.':'Attendo consenso. Parla quando vedi la webcam.'
 draw()
 let good=false,dir
 try{
  ac=new AudioContext()
  ac.resume().catch(()=>{})
  if(full){
   if(!window.showDirectoryPicker)throw Error('Selezione cartella indisponibile. Apri SALA.cmd con Edge o Chrome.')
   dir=await window.showDirectoryPicker({mode:'readwrite'})
   if(id!==serial)return
   data.signal='Attendo il consenso per webcam e microfono.';draw()
   media=SalaMedia(services)
  }
  const before=await state()
  if(serial!==id)return
  data.before=before
  const s=full?await media.start():await navigator.mediaDevices.getUserMedia({video:true,audio:true})
  if(id!==serial){s.getTracks().forEach(t=>t.stop());return}
  stream=s;v.srcObject=s;v.hidden=false;v.classList.toggle('meterOnly',full)
  timer=setTimeout(()=>cancel('Tempo scaduto. Verifica gli ingressi.'),15000)
  await v.play()
  if(id!==serial)return
  const analyser=ac.createAnalyser(), buf=new Float32Array(analyser.fftSize)
  ac.createMediaStreamSource(s).connect(analyser)
  const start=v.getVideoPlaybackQuality().totalVideoFrames
  let peak=0
  for(let i=0;i<50;i++){
   await new Promise(resolve=>setTimeout(resolve,100))
   if(id!==serial)return
   analyser.getFloatTimeDomainData(buf)
   for(const n of buf)peak=Math.max(peak,Math.abs(n))
   media?.step(i,v)
   $('status').textContent=(full?(i<22?'Parla · Ripresa in background':'Parla · Webcam al centro'):'Parla e verifica il movimento')+' · '+Math.ceil((50-i)/10)+' s'
  }
  const frames=v.getVideoPlaybackQuality().totalVideoFrames-start
  const test=media,closed=release()
  data.signal=[frames>1?frames+' fotogrammi':'video da verificare',peak>.003?'segnale audio rilevato':'audio da verificare',closed?'tracce chiuse':'rilascio da verificare'].join(' · ')
  if(test){
   $('status').textContent='Rileggo foto e video dalla cartella…'
   timer=setTimeout(()=>cancel('Tempo scaduto. Controlla la cartella di prova.'),25000)
   await test.verify(dir,()=>serial===id,result=>{data.files=result;draw()})
  }
  good=true
 }catch(e){
  if(id===serial){
   if(e.name==='Error')data.signal=e.message
   else if(full&&!dir)data.signal=e.name==='AbortError'?'Scelta annullata. Ingressi spenti.':'Cartella non disponibile. Controlla i permessi di scrittura.'
   else data.signal='Prova non riuscita · '+e.name+' · Verifica i permessi o prova i dispositivi separatamente in StageBrio.'
  }
 }
 finally{
  if(id===serial){
   release()
   const after=await state()
   if(id===serial){
    data.after=after;data.now=after;lock(false)
    if(draw()&&good){
     try{sessionStorage.setItem(key,'reload');location.reload()}catch{}
    }
   }
  }
 }
}
$('restart').onclick=async()=>{const id=serial,now=await state();if(id===serial){data.restart=data.now=now;draw()}}
$('reset').onclick=()=>{if(confirm('Azzerare solo gli esiti della sala?')){serial++;data={};controls.forEach(s=>s.selectedIndex=0);draw()}}
$('save').onclick=()=>{
 const a=document.createElement('a')
 a.download='StageBrio-Esiti-Sala.txt'
 a.href=URL.createObjectURL(new Blob(['\ufeffStageBrio 11.8 Beta 1 · Verifiche in sala\n'+lines()+'\n'+tasks.map(([name],i)=>name+' · '+controls[i].value).join('\n')],{type:'text/plain;charset=utf-8'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
state().then(s=>{
 if(serial)return
 data.now=s
 try{if(sessionStorage.getItem(key)==='reload'){data.reload=s;sessionStorage.removeItem(key)}}catch{}
 draw()
})
document.documentElement.dataset.sala='ready'
