/* Capture streams belong to the take that requested them. A late permission
   reply can only be reused by an identical, explicit photo request. */
export const StageCapture=(()=>{
 function camera(get){
  let pending=null,generation=0
  async function acquire(take,options,automatic,current){
   const ticket=generation
   let stream
   if(!take.movie&&!automatic){
    const key=JSON.stringify(options)
    if(pending?.key!==key)pending={key,request:get(options,false)}
    const opening=pending
    opening.owner=take
    try{stream=await opening.request}
    finally{if(pending===opening)pending=null}
    if(opening.owner!==take)return null
   }else stream=await get(options,automatic)
   if(ticket===generation&&current())return stream
   stream.getTracks().forEach(t=>t.stop())
   return null
  }
  return {acquire,reset(){generation++;pending=null}}
 }
 function compositor(branding,cookieArt){
  function stopCamera(take){
   clearInterval(take.counter);clearTimeout(take.stopTimer);clearTimeout(take.startTimer)
   if(take.recorder&&take.recorder.state!=='inactive')try{take.recorder.stop()}catch{}
   take.stopComposition?.();take.releaseMix?.();take.releaseMix=null
   take.stream?.getTracks().forEach(track=>track.stop())
   if(take.video){take.video.pause();take.video.srcObject=null;take.video.remove()}
  }
  function movieSource(take){
   const paint=branding.painter('video')
   if(!paint)return take.stream
   const v=take.video,canvas=document.createElement('canvas')
   canvas.width=v.videoWidth;canvas.height=v.videoHeight
   const ctx=canvas.getContext('2d',{alpha:false})
   // Rasterize the static title/logo once at output size. The browser can
   // composite two images without re-scaling or reading pixels back each frame.
   const overlay=document.createElement('canvas')
   overlay.width=canvas.width;overlay.height=canvas.height
   paint(overlay.getContext('2d'))
   let frame
   function draw(){
    ctx.drawImage(v,0,0,canvas.width,canvas.height)
    ctx.drawImage(overlay,0,0)
    frame=v.requestVideoFrameCallback?v.requestVideoFrameCallback(draw):requestAnimationFrame(draw)
   }
   const output=canvas.captureStream(30)
   take.stopComposition=()=>{
    if(v.requestVideoFrameCallback)v.cancelVideoFrameCallback(frame)
    else cancelAnimationFrame(frame)
    output.getVideoTracks().forEach(t=>t.stop())
    overlay.width=overlay.height=1
   }
   for(const audio of take.stream.getAudioTracks())output.addTrack(audio)
   draw()
   return output
  }
  async function encodePhoto(c){
    if(!cookieArt.naturalWidth){
     try{await cookieArt.decode()}catch{}
    }
    const paint=branding.painter('photo'),p=c.getContext('2d')
    const encode=async()=>{
     try{
      const jpeg=await new Promise(resolve=>{
       const timeout=setTimeout(()=>resolve(null),5000)
       try{c.toBlob(blob=>{clearTimeout(timeout);resolve(blob)},'image/jpeg',.95)}
       catch{clearTimeout(timeout);resolve(null)}
      })
      if(jpeg?.size&&jpeg.type==='image/jpeg')return jpeg
     }catch{}
     const url=c.toDataURL('image/jpeg',.95)
     if(!url.startsWith('data:image/jpeg;base64,'))throw Error('JPEG non disponibile')
     const raw=atob(url.split(',')[1])
     if(!raw.length)throw Error('JPEG vuoto')
     return new Blob([Uint8Array.from(raw,x=>x.charCodeAt(0))],{type:'image/jpeg'})
    }
    const clean=await encode()
    let blob=clean,warning=''
    if(paint){
     try{paint(p);blob=await encode()}
     catch{warning='Grafica non disponibile. Salvato lo scatto originale.'}
    }
    return {blob,clean,warning}
  }
  return {stopCamera,movieSource,encodePhoto}
 }
 return {camera,compositor}
})()
