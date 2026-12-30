/* The meter analyses a temporary stream only. It never routes the microphone
   to the speakers and cannot trigger an action after the operator stops it. */
export const ApplauseMeter=(()=>{
 function create({context,acquire,level,allowed,threshold,onLevel,onTrigger,onError,onStop}){
  let current=null
  function stop(){
   const session=current
   if(!session)return
   current=null
   cancelAnimationFrame(session.frame)
   session.node?.disconnect()
   for(const track of session.stream?.getTracks()||[]){
    track.onended=null
    track.stop()
   }
   onStop()
  }
  async function start(test=false){
   stop()
   const session={frame:0}
   current=session
   function fail(error){
    if(session!==current)return
    stop()
    onError(test,error)
   }
   try{
    const audio=context()
    await audio.resume()
    if(session!==current)return
    const stream=await acquire()
    if(session!==current){stream.getTracks().forEach(t=>t.stop());return}
    session.stream=stream
    const meter=audio.createAnalyser()
    meter.fftSize=2048
    session.node=audio.createMediaStreamSource(stream)
    session.node.connect(meter)
    const track=stream.getAudioTracks()[0]
    if(!track||track.readyState!=='live'){fail();return}
    track.onended=()=>fail()
    const samples=new Float32Array(meter.fftSize)
    let score=0,previous=performance.now(),peak=0
    const warm=previous+550
    function sample(now){
     if(session!==current)return
     if(!test&&!allowed()){stop();return}
     meter.getFloatTimeDomainData(samples)
     const value=level(samples),delta=Math.min(60,now-previous)
     previous=now
     peak=Math.max(peak,value)
     onLevel(test,value,peak)
     if(now>warm)score=Math.max(0,score+(value>=threshold()?delta:-delta*.65))
     if(!test&&score>=250){stop();onTrigger(value);return}
     session.frame=requestAnimationFrame(sample)
    }
    session.frame=requestAnimationFrame(sample)
   }catch(error){fail(error)}
  }
  return {start,stop,get active(){return !!current},get connected(){return !!current?.stream?.active}}
 }
 return {create}
})()
