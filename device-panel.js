import { StageInputs } from './runtime-services.js'
import { PresentationControls } from './presentation.js'

/* Peripheral setup is scoped to the projection window. Preview tracks are
   independent of recording and must never survive a cancelled probe. */
export const StageDevices=(()=>{
 function screenLock(request,report){
  let lock=null,waiting=null
  function release(){
   waiting=null
   const old=lock
   lock=null
   if(old){old.onrelease=null;old.release().catch(()=>{})}
   report('Schermo gestito dal sistema')
  }
  async function enable(){
   if(waiting||lock&&!lock.released)return
   const ticket={}
   waiting=ticket
   try{
    const next=await request()
    if(ticket!==waiting){await next.release();return}
    lock=next
    lock.onrelease=()=>{
     if(lock!==next)return
     lock=null
     report('Blocco schermo rilasciato dal sistema')
    }
    report('Schermo attivo')
   }catch{
    if(ticket===waiting)report('Blocco non disponibile. Disattiva la sospensione sul PC.')
   }finally{if(ticket===waiting)waiting=null}
  }
  return {release,enable,get active(){return !!lock&&!lock.released}}
 }
 function create({$,check,audioContext,inHall,canOpen,canStart,prepare,resume,reset,endConsumers,saveTest}){
  let testStream,probeTicket=0,testFrame=0,testNode,enumeration=0
  const screen=screenLock(()=>navigator.wakeLock.request('screen'),msg=>{$('awakeState').textContent=msg})
  function keepAwake(){
   if(check('awake')&&!document.hidden)screen.enable()
   else screen.release()
  }
  $('awake').onchange=keepAwake
  document.addEventListener('visibilitychange',keepAwake)
  document.addEventListener('pointerdown',keepAwake,{once:true})
  function volume(samples){
   let sum=0;for(let s of samples)sum+=s*s
   return Math.max(0,Math.min(100,Math.round((10*Math.log10(sum/samples.length+1e-10)+70)*100/70)))
  }
  function selectedInput(id){return $(id).value?{deviceId:{exact:$(id).value}}:{}}
  function camConstraints(){
   const h=+$('quality').value
   return {...selectedInput('cameraChoice'),width:{ideal:h*16/9},height:{ideal:h},facingMode:{ideal:'user'},frameRate:{ideal:Math.min(30,+$('fps').value)}}
  }
  async function devicesList(){
   const request=++enumeration
   let a
   try{a=await navigator.mediaDevices.enumerateDevices()}catch{return}
   if(request!==enumeration)return
   for(const [id,kind,label] of [['micChoice','audioinput','Microfono'],['cameraChoice','videoinput','Webcam']]){
    const el=$(id),old=el.value
    el.replaceChildren(new Option('Predefinito',''))
    a.filter(d=>d.kind===kind&&d.deviceId&&d.deviceId!=='default').forEach((d,i)=>el.add(new Option(d.label||label+' '+(i+1),d.deviceId)))
    if(old&&[...el.options].some(o=>o.value===old))el.value=old
   }
  }
  devicesList()
  navigator.mediaDevices?.addEventListener?.('devicechange',devicesList)
  function stopProbe(){
   probeTicket++;testStream?.getTracks().forEach(t=>t.stop());testStream=null
   cancelAnimationFrame(testFrame);testNode?.disconnect();testNode=null
   $('testShot').hidden=true;$('monitor').srcObject=null;$('monitor').hidden=true;$('meterTest').value=0;$('peripheralState').textContent=''
  }
  async function probe(video){
   stopProbe();const t=probeTicket
   $('peripheralState').textContent='In attesa del permesso…'
   try{
    const stream=await inputs.get({video:video?camConstraints():false,audio:video?false:selectedInput('micChoice')})
    if(probeTicket!==t){stream.getTracks().forEach(tr=>tr.stop());return}
    testStream=stream;devicesList()
    for(const track of stream.getTracks())track.addEventListener('ended',()=>{
     if(probeTicket!==t)return
     stopProbe()
     $('peripheralState').textContent='Segnale interrotto. Verifica il collegamento e riprova.'
    },{once:true})
    if(video){
     const v=$('monitor');v.srcObject=stream;v.hidden=false;await v.play()
     if(probeTicket===t){
      $('peripheralState').textContent='Segnale · '+v.videoWidth+' × '+v.videoHeight
      $('testShot').hidden=false
     }
    }else{
     const audio=audioContext();await audio.resume();if(t!==probeTicket)return
     const meter=audio.createAnalyser(),data=new Float32Array(meter.fftSize)
     testNode=audio.createMediaStreamSource(stream);testNode.connect(meter)
     $('peripheralState').textContent='Parla o alza la musica per controllare il livello.'
     function show(){if(t!==probeTicket)return;meter.getFloatTimeDomainData(data);$('meterTest').value=volume(data)*+$('gain').value/100;testFrame=requestAnimationFrame(show)}show()
    }
   }catch(e){if(t===probeTicket){stopProbe();$('peripheralState').textContent='Segnale assente. '+inputs.describe(e)}}
  }
  $('gain').oninput=()=>$('gainText').textContent=$('gain').value+'%'
  $('mirror').onchange=()=>$('monitor').classList.toggle('mirror',check('mirror'))
  $('testShot').onclick=async()=>{
   const v=$('monitor'),btn=$('testShot'),status=$('peripheralState'),ticket=probeTicket
   if(btn.disabled||v.hidden||!v.videoWidth||!v.videoHeight||!testStream?.active)return
   btn.disabled=true;status.textContent='Verifico il salvataggio…'
   try{
    const c=document.createElement('canvas')
    c.width=v.videoWidth;c.height=v.videoHeight
    c.getContext('2d').drawImage(v,0,0)
    const message=await saveTest(c)
    if(ticket===probeTicket)status.textContent=message
   }catch{if(ticket===probeTicket)status.textContent='Scatto di prova non salvato. Controlla la webcam e lo spazio disponibile.'}
   finally{btn.disabled=false}
  }
  $('tryCam').onclick=()=>probe(true);$('tryMic').onclick=()=>probe(false);$('haltTest').onclick=stopProbe
  for(const id of ['quality','cameraChoice','micChoice'])$(id).onchange=()=>{stopProbe();if(inputs.active||inputs.pending)releaseInputs()}
  const refreshAccess=PresentationControls.permissions(devicesList,options=>inputs.get(options))
  function micConstraints(){return {...selectedInput('micChoice'),echoCancellation:false,autoGainControl:false,noiseSuppression:false}}
  let sessionMsg='Sessione disattivata'
  function sessionUI(message){
   if(message)sessionMsg=message
   $('sessionStatus').textContent=sessionMsg
   $('startAV').hidden=inputs.active||inputs.pending
   $('endAV').hidden=!(inputs.active||inputs.pending)
   $('allowAV').hidden=inputs.active||inputs.pending
   $('sessionLamp').hidden=!inputs.active
   for(const button of document.querySelectorAll('.setupAV')){
    button.textContent=inputs.pending?'Annulla attivazione':inputs.active?'Spegni webcam e microfono':'Attiva webcam e microfono per la serata'
    button.nextElementSibling.textContent=sessionMsg
   }
   hallStartLabel()
  }
  function hallStartLabel(){
   $('startHall').textContent=inHall()?'Applica modifiche':inputs.active?'Avvia Giostra':'Attiva microfono e avvia'
  }
  function disconnected(){
   reset();stopProbe();endConsumers()
  }
  const inputs=StageInputs({
   constraints:()=>({video:camConstraints(),audio:micConstraints()}),
   notify:sessionUI,ended:disconnected
  })
  function releaseInputs(force=false){
   reset()
   const held=inputs.pending||inputs.active
   inputs.close()
   if(held||force){stopProbe();endConsumers()}
  }
  async function toggleSession(){
   if(inputs.active||inputs.pending){releaseInputs();return}
   if(!canStart())return
   stopProbe()
   prepare()
   await inputs.start()
   if(inputs.active){devicesList();resume()}
  }
  function openDevices(){
   if(!canOpen())return
   refreshAccess()
   prepare()
   devicesList()
   $('devices').showModal()
   keepAwake()
  }
  $('startAV').onclick=$('endAV').onclick=$('sessionLamp').onclick=toggleSession
  for(const button of document.querySelectorAll('.setupAV'))button.onclick=toggleSession
  $('prepareHome').onclick=openDevices
  $('devices').onclose=()=>{stopProbe();resume()}
  document.querySelectorAll('.deviceOpen').forEach(b=>b.onclick=openDevices)
  return {inputs,releaseInputs,toggleSession,openDevices,stopProbe,hallStartLabel,volume,
   selectedInput,camConstraints,micConstraints,
   hide(){enumeration++;releaseInputs(true);screen.release()},
   show(){keepAwake();devicesList()},
   get awake(){return screen.active},get message(){return sessionMsg}}
 }
 return {create,screenLock}
})()
