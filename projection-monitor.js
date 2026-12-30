/* One-way projection preview. Only the detached desk can start the browser picker.
   A per-attempt capture handle identifies the exact projection tab, even if a
   second StageBrio event has the same title or URL. No desktop or audio fallback. */
export const ProjectionMonitor=function(box,api){
 const q=k=>box.querySelector('[data-'+k+']')
 const area=q('monitor'),btn=q('monitor-switch'),note=q('monitor-info')
 const devices=box.ownerDocument.defaultView.navigator.mediaDevices
 const surface=navigator.mediaDevices
 let current=null,serial=0
 const idle='Scegli la scheda della proiezione. Il telefono vedrà anche le foto e le persone in onda. Nessun audio.'
 const available=!!(devices?.getDisplayMedia&&surface?.setCaptureHandleConfig)
 function label(text){if(note.textContent!==text)note.textContent=text}
 function clear(src){
  src.stream?.getTracks().forEach(t=>t.stop())
  src.video?.pause()
  if(src.video)src.video.srcObject=null
  src.request?.abort()
  if(src.canvas)src.canvas.width=0
 }
 function finish(message=idle){
  const src=current
  current=null
  if(src){
   clear(src)
   try{surface.setCaptureHandleConfig({})}catch{}
   if(src.ready)api.cut(src.id)
  }
  btn.textContent='Condividi proiezione'
  btn.setAttribute('aria-pressed','false')
  label(message)
 }
 function verified(src){
  const t=src.track
  try{
   const handle=t.getCaptureHandle?.()
   return t.readyState==='live'&&t.getSettings().displaySurface==='browser'&&
    handle?.origin===location.origin&&handle.handle===src.handle
  }catch{return false}
 }
 function check(src){
  if(current!==src)return false
  if(!verified(src)){
   finish('Sorgente non riconosciuta. Seleziona solo la scheda di StageBrio sul proiettore.')
   return false
  }
  if(!api.visible()){
   finish('Anteprima interrotta. Ripristina la proiezione e condividila di nuovo.')
   return false
  }
  return true
 }
 async function start(){
  if(!available||!api.connected())return
  const src=current={id:++serial,ready:false,handle:crypto.randomUUID(),last:0}
  btn.textContent='Annulla anteprima'
  label('Nel browser scegli la scheda della sala. Evita la finestra di regia.')
  try{
   surface.setCaptureHandleConfig({handle:src.handle,exposeOrigin:true,permittedOrigins:[location.origin]})
   src.stream=await devices.getDisplayMedia({video:{displaySurface:'browser',frameRate:{ideal:4,max:5},
      width:{ideal:960}},audio:false,selfBrowserSurface:'exclude',surfaceSwitching:'exclude',monitorTypeSurfaces:'exclude'})
   if(src!==current||!api.connected()){clear(src);return}
   src.track=src.stream.getVideoTracks()[0]
   if(!check(src))return
   if(src.stream.getTracks().length!==1)return finish('Seleziona una sola scheda senza audio.')
   src.track.onended=()=>{if(current===src)finish('Condivisione terminata dal browser.')}
   src.track.oncapturehandlechange=()=>check(src)
   src.track.onmute=()=>{if(current===src)finish('Segnale interrotto. Condividi di nuovo la proiezione.')}
   const video=src.video=document.createElement('video')
   video.muted=true;video.playsInline=true;video.srcObject=src.stream
   await video.play()
   if(!check(src))return
   src.canvas=document.createElement('canvas')
   src.canvas.width=480;src.canvas.height=270
   src.ready=true
   btn.textContent='Interrompi anteprima'
   btn.setAttribute('aria-pressed','true')
   label('Anteprima attiva · Solo immagini della sala, senza audio.')
  }catch{
   if(src===current)finish('Condivisione annullata o non disponibile. Il telecomando resta attivo.')
  }
 }
 btn.onclick=()=>current?finish():start()
 function stream(){
  const src=current
  return src?.ready&&check(src)?src.id:0
 }
 // No queue. Never wait for encoding or image delivery in the command loop.
 async function sample(id,watch){
  const src=current
  if(!id||src?.id!==id||!check(src))return
  src.watch=watch
  if(!watch){label('Anteprima in pausa sul telefono.');return}
  if(src.busy||performance.now()-src.last<440||src.video.readyState<2)return
  src.busy=true;src.last=performance.now()
  try{
   const {canvas,video}=src,ctx=canvas.getContext('2d',{alpha:false})
   const scale=Math.min(canvas.width/video.videoWidth,canvas.height/video.videoHeight)
   const w=Math.round(video.videoWidth*scale),h=Math.round(video.videoHeight*scale)
   ctx.fillStyle='#061322';ctx.fillRect(0,0,canvas.width,canvas.height)
   ctx.drawImage(video,(canvas.width-w)/2,(canvas.height-h)/2,w,h)
   const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.65))
   if(!src.watch||!check(src))return
   if(!image||image.size>65536)throw Error()
   src.request=new AbortController()
   await api.send(id,image,src.request)
   if(current===src&&src.watch)label('Anteprima attiva · 480 × 270 · Senza audio')
  }catch{
   if(current===src)label('Anteprima in ritardo. Riprovo senza interrompere i comandi.')
  }finally{src.busy=false;src.request=null}
 }
 function show(value){
  area.hidden=!value
  if(!value)finish()
  else if(!current){
   btn.disabled=!available
   label(available?idle:'Anteprima non disponibile in questo browser. I comandi restano attivi.')
  }
 }
 document.addEventListener('visibilitychange',onVisibility)
 function onVisibility(){if(document.hidden&&current)finish('Proiezione nascosta. Condividila di nuovo quando è visibile.')}
 function dispose(){document.removeEventListener('visibilitychange',onVisibility);show(false)}
 return {stream,sample,show,dispose}
}
