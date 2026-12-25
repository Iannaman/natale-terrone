/* Record the physical camera only. Screen captures and game text never enter the source. */
window.CrowdRecorder=function({getVideo,getAudio,compose,save,explain,warn}){
 const screen=document.getElementById('crowdScreen'),badge=document.getElementById('crowdRec')
 let mode='off',sound=false,game=null,current=null,report='',writing=0
 function clear(t){
  if(t.closed)return
  t.closed=true;clearTimeout(t.timeout)
  t.stopComposition?.();t.releaseMix?.()
  t.stream?.getTracks().forEach(track=>track.stop())
  t.video.pause();t.video.srcObject=null;t.video.remove()
  if(current===t){current=null;badge.hidden=true;delete screen.dataset.cam}
 }
 function failure(t,msg){
  if(t!==current)return
  mode='off';sound=false;report=msg;warn(msg)
  finish()
 }
 function finish(){
  const t=current
  if(!t)return
  if(t.recorder&&t.recorder.state!=='inactive'){
   try{t.recorder.stop()}catch{}
  }
  clear(t)
 }
 function layout(){
  if(!current)return
  screen.dataset.cam=mode
  badge.hidden=false
  badge.textContent=current.started?'● REC · '+(current.stream.getAudioTracks().length?'Audio e video':'Video'):'Avvio webcam…'
 }
 async function begin(){
  if(!game||mode==='off'||current)return
  const video=document.createElement('video')
  video.muted=true;video.playsInline=true;video.id='crowdVideo';video.setAttribute('aria-hidden','true')
  screen.append(video)
  const t=current={video,game}
  report='';layout()
  t.timeout=setTimeout(()=>failure(t,'Webcam non pronta. Il gioco continua senza ripresa.'),12000)
  try{
   if(!window.MediaRecorder)throw Error('Recorder')
   const stream=await getVideo()
   if(t!==current){stream.getTracks().forEach(track=>track.stop());return}
   t.stream=stream
   if(sound){
    const mic=getAudio()
    if(mic)stream.addTrack(mic.clone())
    else report='Microfono assente. Registro solo il video.'
   }
   stream.getVideoTracks()[0].onended=()=>failure(t,'Webcam scollegata. Controlla la clip in Album.')
   video.srcObject=stream
   await video.play()
   if(current!==t)return
   const mimeType=['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m))
   const rec=t.recorder=new MediaRecorder(compose(t),{...(mimeType?{mimeType}:{}),videoBitsPerSecond:3500000})
   const chunks=[]
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   rec.onerror=()=>failure(t,'Registrazione interrotta. Controlla la clip in Album.')
   rec.onstop=async()=>{
    clear(t)
    if(!t.started)return
    try{
     if(!chunks.length){report='Clip vuota. Nessun video salvato.';warn(report);return}
     const mime=rec.mimeType||chunks[0].type
     const result=await save(new Blob(chunks,{type:mime}),'Crowd-'+t.game,mime.includes('mp4')?'mp4':'webm')
     if(result&&!current&&!report)report=result
    }catch{report='Salvataggio non riuscito. Controlla Album.';warn(report)}
    finally{writing--}
   }
   rec.start(1000);clearTimeout(t.timeout);t.started=true;writing++;layout()
  }catch(e){
   failure(t,t.stream?'Registrazione non disponibile. Il gioco continua.':explain(e)+' Il gioco continua senza ripresa.')
  }
 }
 function setMode(next){
  mode=next
  if(mode==='off'){finish();sound=false}
  else if(current)layout()
  else begin()
 }
 function stop(){game=null;finish()}
 function reset(){stop();mode='off';sound=false}
 function bind(box){
  const select=box.querySelector('[data-crowd-mode]'),audio=box.querySelector('[data-crowd-audio]')
  const status=box.querySelector('[data-crowd-status]')
  const finishButton=box.querySelector('[data-crowd-finish]')
  finishButton.onclick=()=>{setMode('off');sync()}
  select.onchange=()=>{setMode(select.value);sync()}
  audio.onchange=()=>{sound=audio.checked}
  function sync(){
   if(select.value!==mode)select.value=mode
   finishButton.disabled=!current?.started
   audio.checked=sound;audio.disabled=!!current||mode==='off'
   const text=(current?badge.textContent:writing?'Salvataggio…':mode==='off'?'Ripresa disattivata':'Webcam pronta per il prossimo gioco')+(report?' · '+report:'')
   if(status.textContent!==text)status.textContent=text
  }
  return sync
 }
 return {start(key){game=key;begin()},stop,reset,setMode,bind,get captureLabel(){
  return mode==='off'?'senza ripresa':(mode==='center'?'video al centro':'video in background')+(sound?' con audio':' senza audio')
 },get saving(){return writing>0},get active(){return !!current},get recording(){return !!current?.started}}
}
