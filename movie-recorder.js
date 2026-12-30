/* Shared encoder for Slideshow, Dance Cam, Crowd Control and the isolated
   hardware test. Only the regia supplies a persistent journal. */
export const MovieRecorder=(()=>{
 function start({stream,journal,accept,stop,save,error,empty,done}){
  const candidates=['video/webm;codecs=vp8,opus','video/webm','video/mp4']
  const mimeType=candidates.find(m=>MediaRecorder.isTypeSupported(m))
  const recorder=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:3500000})
  const chunks=[]
  let log,closed=false,cancelled=false
  function cancel(){
   if(cancelled||closed)return
   cancelled=true
   chunks.length=0
   log?.finish().catch(()=>error('cleanup'))
  }
  recorder.ondataavailable=({data})=>{
   if(closed||cancelled||!data?.size)return
   chunks.push(data)
   log?.append(data,recorder.mimeType||data.type||mimeType)
  }
  recorder.onerror=()=>{if(!closed&&!cancelled)error('record')}
  recorder.onstop=async()=>{
   if(closed)return
   closed=true
   try{
    const keep=!cancelled&&accept()
    stop()
    if(!keep||!chunks.length){
     if(!cancelled)await log?.finish()
     if(!cancelled)empty()
     return
    }
    const mime=recorder.mimeType||chunks[0].type||mimeType||'video/webm'
    const blob=new Blob(chunks,{type:mime})
    const write=key=>save(blob,mime.includes('mp4')?'mp4':'webm',key)
    if(log)await log.finish(write)
    else await write()
   }catch{error('save')}
   finally{chunks.length=0;done?.()}
  }
  recorder.start(1000)
  log=journal?.begin()
  return {recorder,cancel}
 }
 return {start}
})()
