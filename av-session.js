/* Explicit, in-memory permission session. Consumers own only their clones. */
window.StageInputs=function({constraints,notify,ended,remember=()=>false}){
 let opening=null,serial=0,requests=0
 const heldTracks=new Map()
 const denied=new Set(),waiting=new Set()
 const devices=['video','audio']
 const release=s=>s?.getTracks().forEach(t=>t.stop())
 function close(){
  serial++
  const held=heldTracks.size||opening||waiting.size
  for(const t of heldTracks.values())t.stop()
  heldTracks.clear();opening=null
  if(held)for(const kind of devices)denied.add(kind)
  if(held)notify('Sessione terminata.')
 }
 function describe(e){
  switch(e?.name){
   case 'NotAllowedError':case 'SecurityError':return 'Accesso negato. Controlla i permessi di webcam e microfono del sito e di Windows.'
   case 'NotFoundError':return 'Ingresso assente. Controlla il collegamento e la scelta in Dispositivi.'
   case 'OverconstrainedError':return 'Ingresso o qualità non disponibili. Prova Predefinito e 720p.'
   case 'NotReadableError':return 'Ingresso occupato o non leggibile. Chiudi le altre app che usano la webcam.'
   case 'InvalidStateError':return 'Concludi la richiesta di accesso già aperta nel browser.'
   case 'AbortError':return 'Attivazione interrotta. Riprova in Dispositivi.'
   default:return 'Impossibile attivare gli ingressi. Prova webcam e microfono separatamente.'
  }
 }
 async function acquire(options,automatic=false){
  const kinds=devices.filter(k=>options[k])
  if(automatic&&kinds.some(k=>denied.has(k)))throw new DOMException('Riprova in Dispositivi','NotAllowedError')
  if(kinds.some(k=>waiting.has(k)))throw new DOMException('Richiesta già aperta','InvalidStateError')
  for(const k of kinds)waiting.add(k)
  const ticket=serial
  try{
   requests++
   const stream=await navigator.mediaDevices.getUserMedia(options)
   if(ticket!==serial||document.hidden){release(stream);throw new DOMException('Annullato','AbortError')}
   for(const k of kinds)denied.delete(k)
   return stream
  }catch(e){
   if(ticket===serial)
    for(const k of kinds)denied.add(k)
   throw e
  }finally{for(const k of kinds)waiting.delete(k)}
 }
 function hold(stream){
  for(const t of stream.getTracks()){
   heldTracks.set(t.kind,t)
   t.addEventListener('ended',()=>{
    if(heldTracks.get(t.kind)===t){close();ended();notify('Ingresso scollegato. Riattiva la sessione.')}
   },{once:true})
  }
  notify(heldTracks.size===2?'Webcam e microfono attivi per la serata.':
   (heldTracks.has('video')?'Webcam attiva':'Microfono attivo')+' per la serata.')
 }
 async function start(){
  if(heldTracks.size===devices.length||opening||waiting.size)return
  const ticket=serial
  const opts=constraints(),missing=devices.filter(k=>!heldTracks.has(k))
  opening=acquire(Object.fromEntries(missing.map(k=>[k,opts[k]])))
  notify('In attesa di webcam e microfono…')
  try{
   const stream=await opening
   if(ticket!==serial){release(stream);return}
   if(!missing.every(k=>stream.getTracks().some(t=>t.kind===k&&t.readyState==='live'))){
    release(stream);throw new DOMException('Tracce mancanti','NotFoundError')
   }
   hold(stream)
  }catch(e){
   if(ticket===serial){
    for(const k of missing)denied.add(k)
    notify(describe(e))
   }
  }finally{if(ticket===serial){opening=null;notify()}}
 }
 async function get(options,automatic=false,retain=true){
  const ticket=serial
  if(opening)await opening
  if(ticket!==serial||document.hidden)throw new DOMException('Sessione chiusa','AbortError')
  const kinds=devices.filter(k=>options[k])
  const missing=kinds.filter(k=>!heldTracks.has(k))
  if(missing.length){
   // The quick permission check is always transient. Never start unused inputs.
   const req=Object.fromEntries(missing.map(k=>[k,options[k]]))
   if(!retain||(!heldTracks.size&&!remember())){
    const stream=await acquire(req,automatic)
    for(const k of kinds)if(!missing.includes(k))stream.addTrack(heldTracks.get(k).clone())
    return stream
   }
   // Share even the first pending request. A second consumer must not reopen an input.
   opening=acquire(req,automatic)
   notify('In attesa di autorizzazione…')
   try{
    const stream=await opening
    if(ticket!==serial||document.hidden||!missing.every(k=>stream.getTracks().some(t=>t.kind===k&&t.readyState==='live'))){
     release(stream);throw new DOMException('Ingresso mancante','AbortError')
    }
    hold(stream)
   }catch(e){
    if(ticket===serial)notify(describe(e))
    throw e
   }finally{if(ticket===serial){opening=null;notify()}}
  }
  const tracks=kinds.map(k=>heldTracks.get(k))
  if(tracks.some(t=>t.readyState!=='live'))throw new DOMException('Scollegato','NotReadableError')
  return new MediaStream(tracks.map(t=>t.clone()))
 }
 return {get,start,close,describe,get active(){return heldTracks.size>0},get pending(){return !!opening},
  get requests(){return requests},held:k=>heldTracks.has(k),blocked:k=>!heldTracks.has(k)&&denied.has(k)}
}
