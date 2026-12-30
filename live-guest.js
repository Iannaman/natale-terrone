/* Each detached director owns one short-lived capture. No event store, recorder or network. */
export const LiveGuest=(()=>{
 const marker='stagebrio-projector'
 function protect(win){
  try{
   if(location.origin!=='null')win.navigator.mediaDevices?.setCaptureHandleConfig?.({
    handle:marker,exposeOrigin:false,permittedOrigins:[location.origin]
   })
  }catch{} // Capture Handle is optional and available only for some tab captures.
 }
 protect(window)
 const profiles={360:[640,360,24],720:[1280,720,30],1080:[1920,1080,30],smooth:[1920,1080,60]}
 const pct=n=>n*100+'%'
 function position(el,x,y,w,h){
  Object.assign(el.style,{left:pct(x),top:pct(y),width:pct(w),height:pct(h),right:'auto',bottom:'auto'})
 }
 // The outer frame clips zoom. The inner clip prevents trimmed pixels reappearing in letterboxes.
 function compose(frame,settings,aspect,sourceAspect){
  const {format,name,fit,zoom,x,y,left,right,top,bottom}=settings
  const w=1-left-right,h=1-top-bottom,ratio=sourceAspect*w/h/aspect
  const height=zoom*(fit==='fit'?Math.min(1,1/ratio):Math.max(1,1/ratio))
  const width=height*ratio
  frame.dataset.shape=format
  frame.querySelector('b').textContent=name
  position(frame.querySelector('.lgCut'),(1-width)*x,(1-height)*y,width,height)
  position(frame.querySelector('video'),-left/w,-top/h,1/w,1/h)
 }
 function release(stream){stream?.getTracks().forEach(t=>t.stop())}
 function attach(box,{available,changed,orb,webcam,mixer,cameraStream}){
  const doc=box.ownerDocument,host=doc.defaultView,devices=host.navigator.mediaDevices
  protect(host)
  const openButton=box.querySelector('[data-guest-open]'),kill=box.querySelector('[data-guest-kill]')
  const panel=doc.importNode(document.getElementById('liveGuestPanel').content,true).firstElementChild
  box.querySelector('.overview').before(panel)
  const q=id=>panel.querySelector('[data-lg="'+id+'"]')
  const audioHint=q('audioHelp').textContent
  const view=document.getElementById('slidesView')
  const preview=q('preview'),monitor=preview.querySelector('video')
  const output=document.importNode(preview,true)
  output.removeAttribute('data-lg')
  output.setAttribute('data-guest-output','')
  const screen=output.querySelector('video')
  monitor.muted=screen.muted=true
  mixer.link(monitor,'guest')
  function syncVolume(){
   const value=String(mixer.raw('guest'))
   if(q('volume').value!==value)q('volume').value=value
   if(q('volume').nextSibling.value!==value+'%')q('volume').nextSibling.value=value+'%'
  }
  syncVolume()
  let session=null,destroyed=false
  const ranges={}
  function slider(group,key,label,min,max,value){
   const wrap=doc.createElement('label'),input=doc.createElement('input'),read=doc.createElement('output')
   input.type='range';input.min=min;input.max=max;input.defaultValue=value;input.dataset.adjust=key
   input.setAttribute('aria-label',label)
   wrap.append(label,input,read);q(group).append(wrap)
   ranges[key]=input
  }
  slider('pan','zoom','Zoom',100,300,100)
  slider('pan','x','Orizzontale',0,100,50)
  slider('pan','y','Verticale',0,100,50)
  for(const [key,label] of Object.entries({left:'Sinistra',right:'Destra',top:'Alto',bottom:'Basso'}))slider('trim',key,label,0,90,0)
  // Only the private monitor can ever display the full source during a crop.
  let selecting=false,drag=null
  const outline=doc.createElement('i')
  outline.className='lgRegion';outline.hidden=true;preview.append(outline)
  function region(on,message){
   selecting=on;drag=null;outline.hidden=true
   panel.classList.toggle('lgSelecting',on)
   q('region').textContent=on?'Annulla ritaglio':'Isola video'
   q('checked').disabled=on
   adjust()
   tell(message)
  }
  q('region').onclick=()=>{
   if(!session?.ready||session.air)return
   region(!selecting,selecting?'Controlla l’anteprima.':'Solo in regia vedi la sorgente intera. Trascina un rettangolo intorno al video, escludendo chat e comandi.')
  }
  function point(e){
   const b=preview.getBoundingClientRect()
   const pct=v=>Math.min(100,Math.max(0,100*v))
   return [pct((e.clientX-b.left)/b.width),pct((e.clientY-b.top)/b.height)]
  }
  preview.onpointerdown=e=>{
   if(!selecting||!e.isPrimary||e.button!==0)return
   e.preventDefault()
   drag=point(e);preview.setPointerCapture(e.pointerId)
  }
  function rect(e){
   const [x,y]=point(e)
   return [Math.min(x,drag[0]),Math.min(y,drag[1]),Math.abs(x-drag[0]),Math.abs(y-drag[1])]
  }
  preview.onpointermove=e=>{
   if(!drag||!e.isPrimary)return
   position(outline,...rect(e).map(n=>n/100));outline.hidden=false
  }
  preview.onlostpointercapture=()=>{drag=null;outline.hidden=true}
  preview.onpointerup=e=>{
   if(!drag||!e.isPrimary||!selecting)return
   const [x,y,w,h]=rect(e)
   drag=null;outline.hidden=true
   const edges={left:Math.ceil(x),top:Math.ceil(y),right:Math.ceil(100-x-w),bottom:Math.ceil(100-y-h)}
   if(edges.left+edges.right>90||edges.top+edges.bottom>90){
    tell('Area troppo piccola. Allarga il riquadro e riprova.');return
   }
   for(const [key,n] of Object.entries(edges))ranges[key].value=n
   ranges.x.value=ranges.y.value=50;ranges.zoom.value=100
   q('fit').value='fit'
   region(false,'Ritaglio applicato. Verifica che il video sia ben inquadrato e le chat siano escluse.')
  }
  function reset(){
   for(const input of Object.values(ranges))input.value=input.defaultValue
   q('fit').value=q('format').value==='orb'?'fill':'fit'
   adjust()
  }
  function adjust(input){
   if(session?.air)return
   const other={left:'right',right:'left',top:'bottom',bottom:'top'}[input?.dataset.adjust]
   if(other)input.value=Math.min(+input.value,90-Number(ranges[other].value))
   for(const el of Object.values(ranges))el.nextSibling.value=el.value+'%'
   q('checked').checked=false
   layout()
   render()
  }
  function settings(){
   const params={format:q('format').value,fit:q('fit').value,name:q('name').value.trim()}
   for(const [key,input] of Object.entries(ranges))params[key]=Number(input.value)/100
   return params
  }
  function layout(){
   if(!session?.ready)return
   const opts=settings(),mat=preview.parentElement
   if(selecting){
    const ratio=session.width/session.height
    const width=Math.min(mat.clientWidth,mat.clientHeight*ratio)
    preview.style.width=width+'px';preview.style.height=width/ratio+'px'
    compose(preview,{format:'raw',fit:'fit',name:'',x:0,y:0,left:0,right:0,top:0,bottom:0,zoom:1},ratio,ratio)
    return
   }
   const a={full:view.clientWidth/(view.clientHeight||1),orb:1,tall:9/16,wide:16/9,pip:16/9}[opts.format]||1
   if(opts.format==='full'&&session.aspect&&Math.abs(session.aspect-a)>.01){
    cut('Formato dello schermo cambiato. Controlla la nuova anteprima.')
    q('checked').checked=false
   }
   session.aspect=a
   const w=Math.min(mat.clientWidth,mat.clientHeight*a)
   preview.style.width=w+'px';preview.style.height=w/a+'px'
   compose(preview,opts,a,session.width/session.height)
   if(session.air)compose(output,opts,a,session.width/session.height)
  }
  const observer=new ResizeObserver(layout)
  observer.observe(preview.parentElement)
  observer.observe(view)
  function visible(){return !document.hidden&&!doc.hidden&&!host.closed&&!destroyed}
  function usable(){
   const s=session
   return !selecting&&!!s?.ready&&visible()&&s.track.readyState==='live'&&!s.track.muted&&!monitor.paused&&
    monitor.readyState>=2&&s.width===monitor.videoWidth&&s.height===monitor.videoHeight&&!available()
  }
  function tell(message){q('message').textContent=message}
  function render(){
   const s=session,live=!!s?.air,ready=!!s?.ready,cam=q('source').value==='camera'
   const reason=available()||(!host.isSecureContext?'Apri StageBrio da localhost o HTTPS.':
    !(cam?devices?.getUserMedia:devices?.getDisplayMedia)?'Sorgente non disponibile. Prova Chrome o Edge aggiornato.':'')
   if(q('pick').disabled!==(!!reason||!!s))q('pick').disabled=!!reason||!!s
   if(!s&&reason&&q('message').textContent!==reason)tell(reason)
   else if(!s&&panel.dataset.blocked==='true')tell('')
   if(panel.dataset.blocked!==String(!s&&!!reason))panel.dataset.blocked=String(!s&&!!reason)
   const phase=live?'air':ready?'preview':s?'pending':'idle'
   if(panel.dataset.phase!==phase){
    panel.dataset.phase=phase
    q('state').textContent={air:'● In onda',preview:'Anteprima privata',pending:'Connessione…',idle:'Fuori onda'}[phase]
    openButton.textContent=live?'● IN ONDA':s?'Ospite · regia':'Live Guest'
    kill.hidden=!s
    q('setup').hidden=!!s;q('studio').hidden=!ready
    q('stop').hidden=!s;q('close').hidden=!!s
    q('go').hidden=!ready||live;q('cut').hidden=!live
    q('edit').disabled=live;q('review').hidden=live
   }
   const hideHint=q('source').value!=='window'
   if(q('windowHint').hidden!==hideHint)q('windowHint').hidden=hideHint
   if(q('audio').parentElement.hidden!==cam){
    q('audio').parentElement.hidden=cam
    q('audioHelp').textContent=cam?'Verrà usata la webcam selezionata in Webcam e microfono o quella predefinita. Il microfono dell’ospite non viene acquisito.':audioHint
   }
   const blocked=!q('checked').checked||!usable()
   if(q('go').disabled!==blocked)q('go').disabled=blocked
  }
  function show(){
   panel.hidden=false;openButton.setAttribute('aria-expanded','true')
   render();host.scrollTo(0,0)
  }
  function hide(){
   if(session)return
   panel.hidden=true;openButton.setAttribute('aria-expanded','false')
   openButton.focus()
  }
  function silence(){
   monitor.muted=true
   q('listen').checked=false
  }
  function clearOutput(){
   output.remove()
   delete view.dataset.guest
   screen.pause();screen.srcObject=null
   output.querySelector('b').textContent=''
   silence()
   q('checked').checked=false
   if(session)session.air=false
  }
  function cut(message='Fuori onda. La sorgente è ancora collegata in anteprima.'){
   if(!session?.air)return
   clearOutput()
   tell(message);render();changed()
  }
  function stop(message='Sorgente disconnessa.'){
   const old=session
   if(!old)return
   clearOutput()
   session=null
   if(selecting)region(false,'')
   old.events.abort()
   clearTimeout(old.timeout)
   clearInterval(old.watch)
   monitor.pause();monitor.srcObject=null
   release(old.stream)
   q('name').value='';preview.querySelector('b').textContent=''
   q('size').textContent='';q('audio').checked=false
   q('format').value='orb';reset()
   tell(message);render();changed()
  }
  function sound(){
   const s=session
   if(!s?.audio||s.audio.readyState!=='live'||!q('listen').checked){silence();return}
   if(!s.air)return
   mixer.apply()
   monitor.muted=false
   monitor.play().catch(()=>{
    if(session!==s)return
    silence();q('audioState').textContent='Audio bloccato. Controlla l’uscita della chiamata.'
   })
  }
  function go(){
   if(session?.air||!q('checked').checked||!usable())return
   if(getComputedStyle(preview).getPropertyValue('--guest-style').trim()!=='ready'||
      getComputedStyle(view).getPropertyValue('--guest-stage').trim()!=='ready'){
    tell('Stili non disponibili. Verifica il pacchetto e ricarica.');return
   }
   const s=session,shape=q('format').value
   s.air=true
   layout()
   if(!s.air)return
   screen.srcObject=new MediaStream([s.track])
   view.dataset.guest=shape
   ;(shape==='orb'?orb():view).append(output)
   mixer.transition(output)
   screen.play().catch(()=>{
    if(session===s&&s.air&&screen.paused)stop('Video non disponibile. Ricollega la sorgente.')
   })
   s.lastFrame=performance.now()
   sound()
   tell('In onda. Esc nasconde il video. Alt + X interrompe la condivisione.')
   render();changed()
  }
  function selfCapture(track){return track.getCaptureHandle?.()?.handle===marker}
  async function pick(){
   if(session||destroyed||available()||q('pick').disabled)return
   const camera=q('source').value==='camera',audio=!camera&&q('audio').checked
   const [w,h,fps]=profiles[q('profile').value]
   const video={width:{ideal:w},height:{ideal:h},frameRate:{ideal:fps}}
   const s=session={events:new AbortController(),air:false,ready:false}
   const watch=(el,event,fn)=>el.addEventListener(event,()=>{if(s===session)fn()},{signal:s.events.signal})
   tell(camera?'Consenti l’uso della webcam scelta in Dispositivi.':'Seleziona solo la scheda o la finestra dell’ospite. Evita la regia e la proiezione.')
   render();changed()
   try{
    if(q('source').value==='window')video.displaySurface='window'
    const controller=!camera&&host.CaptureController?new host.CaptureController():null
    try{controller?.setFocusBehavior?.('no-focus-change')}catch{}
    const stream=camera?
     await cameraStream({video:{...video,...webcam()},audio:false}):
     await devices.getDisplayMedia({video,...(controller?{controller}:{}),audio:audio?{suppressLocalAudioPlayback:true}:false,
      selfBrowserSurface:'exclude',monitorTypeSurfaces:'exclude',surfaceSwitching:'exclude',
      systemAudio:'exclude',windowAudio:'exclude'})
    if(s!==session){release(stream);return}
    s.stream=stream
    const track=s.track=stream.getVideoTracks()[0]
    if(!track||!visible()||available()||track.readyState!=='live')return stop('La scena o la regia non è più disponibile. Riprova.')
    const surface=track.getSettings().displaySurface
    if(!camera&&(!['window','browser'].includes(surface)||selfCapture(track))){
     return stop('Sorgente rifiutata. Scegli una scheda o una finestra dedicata, mai il monitor o StageBrio.')
    }
    s.kind=camera?'camera':surface
    if(audio&&surface==='browser')s.audio=stream.getAudioTracks()[0]
    for(const t of stream.getTracks())if(t!==track&&t!==s.audio)t.stop()
    const lost=()=>stop('Segnale interrotto. Verifica la sorgente e ricollegala.')
    watch(track,'ended',lost)
    watch(track,'mute',lost)
    watch(track,'capturehandlechange',()=>stop('Scheda cambiata. Verifica la nuova sorgente.'))
    watch(monitor,'error',lost)
    watch(screen,'error',lost)
    watch(monitor,'resize',()=>{
     if(s.ready&&(s.width!==monitor.videoWidth||s.height!==monitor.videoHeight))
      stop('Dimensioni cambiate. Ricollega la sorgente e controlla i bordi.')
    })
    if(s.audio){
     const lostSound=()=>{
      silence();s.audio.stop();s.audio=null;q('sound').hidden=true
      q('audioState').textContent='Audio non disponibile. Controlla la chiamata.'
     }
     watch(s.audio,'ended',lostSound);watch(s.audio,'mute',lostSound)
    }
    s.timeout=setTimeout(()=>{if(session===s)lost()},12000)
    monitor.srcObject=new MediaStream([track,...(s.audio?[s.audio]:[])])
    await monitor.play()
    if(session!==s)return
    clearTimeout(s.timeout)
    if(!visible()||available()||track.readyState!=='live'||track.muted||!monitor.videoWidth)return lost()
    s.ready=true;s.width=monitor.videoWidth;s.height=monitor.videoHeight
    const actual=Math.round(track.getSettings().frameRate||0)
    q('size').textContent=({browser:'Scheda',window:'Finestra',camera:'Webcam'})[s.kind]+' · '+s.width+' × '+s.height+(actual?' · '+actual+' fps nominali':'')
    q('sound').hidden=!s.audio
    q('audioState').textContent=s.audio?'Audio disponibile solo in onda. Evita la doppia uscita.':
     camera?'Solo video.':audio?'Audio non acquisito. Verifica la chiamata.':'Audio gestito dalla chiamata.'
    tell('Controlla il ritaglio e il nome prima di andare in onda.')
    render();reset();changed();show()
    s.watch=setInterval(()=>{
     if(s!==session)return
     if(!visible()||track.readyState!=='live'||track.muted||monitor.paused||available())return lost()
     if(!s.air)return
     if(screen.paused||!output.isConnected)return lost()
     const frames=screen.getVideoPlaybackQuality?.().totalVideoFrames??screen.currentTime
     if(frames!==s.frames){s.frames=frames;s.lastFrame=performance.now()}
     else if(performance.now()-s.lastFrame>6500)stop('Video fermo. Ricollega la sorgente.')
    },750)
   }catch(error){
    if(session===s)stop(({NotSupportedError:'Acquisizione non supportata. Usa una finestra di Chrome o Edge per desktop.',NotAllowedError:'Selezione annullata o autorizzazione negata.',NotFoundError:'Nessuna sorgente disponibile.',NotReadableError:'Sorgente occupata o protetta. Prova una finestra diversa.',OverconstrainedError:'Verifica la webcam scelta in Dispositivi.'})[error.name]||'Connessione non riuscita. Riprova con una sorgente diversa.')
   }
  }
  function keys(e){
   const key=e.key.toLowerCase(),alt=e.altKey&&!e.ctrlKey&&!e.metaKey
   const here=e.currentTarget===host
   let action
   if(session&&alt&&key==='x')action=()=>stop()
   else if(selecting&&key==='escape')action=()=>region(false,'Ritaglio annullato.')
   else if(session?.air&&key==='escape')action=()=>cut()
   else if(alt&&key==='l')action=()=>{host.focus();show()}
   else if(session?.ready&&alt&&here){
    if(key==='enter')action=go
    if(key==='m'&&session.audio&&session.air)action=()=>q('listen').click()
    if(key==='o'&&!session.air&&!selecting)action=()=>{
     const f=q('format')
     f.selectedIndex=(f.selectedIndex+1)%f.options.length
     f.onchange()
    }
   }
   if(!action)return false
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)action()
   return true
  }
  openButton.onclick=()=>panel.hidden||session?show():hide()
  kill.onclick=q('stop').onclick=()=>stop()
  q('pick').onclick=pick
  q('close').onclick=hide
  q('cut').onclick=()=>cut()
  q('go').onclick=go
  q('source').onchange=render
  q('checked').onchange=render
  q('format').onchange=()=>{q('fit').value=q('format').value==='orb'?'fill':'fit';adjust()}
  q('reset').onclick=reset
  q('edit').oninput=e=>adjust(e.target)
  q('duck').onchange=changed
  q('listen').onchange=sound
  q('volume').oninput=e=>{
   mixer.set('guest',Number(e.target.value))
   e.target.nextSibling.value=e.target.value+'%'
  }
  const visibility=()=>{if(!visible()&&session?.stream)stop('Schermo o regia nascosti. Collegamento chiuso.')}
  doc.addEventListener('visibilitychange',visibility)
  document.addEventListener('visibilitychange',visibility)
  reset()
  return {show,keys,stop,syncVolume,
   get active(){return !!session},get camera(){return session?.kind==='camera'},get air(){return !!session?.air},
   get duck(){return !!session?.air&&q('duck').checked},
   status(){return session?{state:panel.dataset.phase,source:session.kind,format:q('format').value,
    width:session.width,height:session.height,audio:!!session.audio&&!monitor.muted}:null},
   refresh(){if(!panel.hidden)render()},
   destroy(){
    destroyed=true;mixer.forget(monitor)
    observer.disconnect()
    doc.removeEventListener('visibilitychange',visibility)
    document.removeEventListener('visibilitychange',visibility)
    stop()
   }
  }
 }
 return {attach}
})()
