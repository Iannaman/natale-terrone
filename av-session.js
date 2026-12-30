/* Explicit, in-memory permission session. Consumers own only their clones. */
export const StageInputs=function({constraints,notify,ended}){
 let source=null,opening=null,serial=0
 const denied=new Set(),waiting=new Set(),used=new Set()
 const devices=['video','audio']
 const release=s=>s?.getTracks().forEach(t=>t.stop())
 function close(){
  serial++
  const held=!!source||!!opening
  release(source);source=opening=null
  if(held)for(const kind of devices)denied.add(kind)
  if(held)notify('Sessione terminata.')
 }
 function describe(e){
  if(window.isSecureContext===false)return 'Apri STAGEBRIO.cmd e usa http://127.0.0.1:8110 oppure un sito HTTPS.'
  if(!navigator.mediaDevices?.getUserMedia)return 'Acquisizione non disponibile. Apri STAGEBRIO.cmd in Chrome o Edge.'
  if(e?.name==='PermissionExpired')return 'Permesso temporaneo scaduto. In Regia attiva webcam e microfono per la serata.'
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
   // A previous one-shot grant may have expired. Don't put a prompt on the projector.
   if(automatic){
    for(const k of kinds){
     if(!used.has(k))continue
     let permission
     try{permission=await navigator.permissions.query({name:k==='video'?'camera':'microphone'})}catch{}
     if(permission&&permission.state!=='granted'){
      throw new DOMException('Riattiva gli ingressi',permission.state==='prompt'?'PermissionExpired':'NotAllowedError')
     }
    }
   }
   if(ticket!==serial||document.hidden)throw new DOMException('Annullato','AbortError')
   const stream=await navigator.mediaDevices.getUserMedia(options)
   if(ticket!==serial||document.hidden){release(stream);throw new DOMException('Annullato','AbortError')}
   if(!kinds.every(k=>stream.getTracks().some(t=>t.kind===k&&t.readyState==='live'))){
    release(stream)
    throw new DOMException('Tracce mancanti','NotFoundError')
   }
   for(const k of kinds){denied.delete(k);used.add(k)}
   return stream
  }catch(e){
   if(ticket===serial)
    for(const k of kinds)denied.add(k)
   throw e
  }finally{for(const k of kinds)waiting.delete(k)}
 }
 async function start(){
  if(source||opening)return
  const ticket=serial
  opening=acquire(constraints())
  notify('In attesa di webcam e microfono…')
  try{
   const stream=await opening
   if(ticket!==serial){release(stream);return}
   source=stream
   for(const t of stream.getTracks())t.addEventListener('ended',()=>{
    if(source===stream){close();ended();notify('Ingresso scollegato. Riattiva la sessione.')}
   },{once:true})
   notify('Webcam e microfono attivi per la serata.')
  }catch(e){
   if(ticket===serial){
    // A failed combined request must not be followed by an automatic retry.
    for(const k of devices)denied.add(k)
    notify(describe(e))
   }
  }
  finally{if(ticket===serial){opening=null;notify()}}
 }
 async function get(options,automatic=false){
  const ticket=serial
  const pending=opening
  if(pending)await pending
  if(ticket!==serial||document.hidden||pending&&!source)throw new DOMException('Sessione chiusa','AbortError')
  if(!source)return acquire(options,automatic)
  const tracks=source.getTracks().filter(t=>options[t.kind])
  if(tracks.some(t=>t.readyState!=='live'))throw new DOMException('Scollegato','NotReadableError')
  const copies=[]
  try{
   for(const track of tracks)copies.push(track.clone())
   return new MediaStream(copies)
  }catch(error){
   for(const copy of copies)copy.stop()
   throw error
  }
 }
 return {get,start,close,describe,get active(){return !!source},get pending(){return !!opening},
  blocked:k=>!source&&denied.has(k)}
}
