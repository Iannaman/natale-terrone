import { createResources } from './session-resources.js'

// Hall and applause share the same ownership rules. Each acquisition owns
// only its input stream (or clones), never the shared audio context.
export function createAudioInput({context,acquire,ready,failed,stopped,resources=createResources()}){
 let current=null
 function stop(){
  const old=current
  if(!old)return
  current=null
  old.scope.dispose()
  stopped?.()
 }
 resources.defer(stop)
 async function start(options){
  stop()
  if(resources.closed)return
  const scope=resources.child()
  const session=current={scope}
  function fail(error){
   if(scope.closed)return
   stop()
   failed(options,error)
  }
  try{
   const audio=context()
   await audio.resume()
   if(scope.closed)return
   const stream=scope.stream(await acquire(options))
   if(scope.closed)return
   const track=stream.getAudioTracks()[0]
   if(!track||track.readyState!=='live'){fail();return}
   track.onended=()=>fail()
   const meter=audio.createAnalyser()
   scope.defer(()=>meter.disconnect?.())
   const node=audio.createMediaStreamSource(stream)
   scope.defer(()=>node.disconnect())
   node.connect(meter)
   Object.assign(session,{stream,meter})
   ready(options,meter,scope)
  }catch(error){fail(error)}
 }
 return Object.freeze({
  start,stop,get active(){return !!current},
  get stream(){return current?.stream},get meter(){return current?.meter}
 })
}
