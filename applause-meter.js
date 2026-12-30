import { createAudioInput } from './audio-input.js'

// No output to the speakers. Every sample belongs to one microphone request.
export const ApplauseMeter=(()=>{
 function create({context,acquire,level,allowed,threshold,onLevel,onTrigger,onError,onStop,resources}){
  const input=createAudioInput({context,acquire,resources,failed:onError,stopped:onStop,
   ready(test,meter,scope){
    meter.fftSize=2048
    const samples=new Float32Array(meter.fftSize)
    let score=0,previous=performance.now(),peak=0
    const warm=previous+550
    function sample(now){
     if(!test&&!allowed()){input.stop();return}
     meter.getFloatTimeDomainData(samples)
     const value=level(samples),delta=Math.min(60,now-previous)
     previous=now
     peak=Math.max(peak,value)
     onLevel(test,value,peak)
     if(scope.closed)return
     if(now>warm)score=Math.max(0,score+(value>=threshold()?delta:-delta*.65))
     if(!test&&score>=250){input.stop();onTrigger(value);return}
     scope.frame(sample)
    }
    scope.frame(sample)
   }
  })
  return {start:input.start,stop:input.stop,get active(){return input.active},get connected(){return !!input.stream?.active}}
 }
 return {create}
})()
