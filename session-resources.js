// One owner per event or transient operation. Release in reverse acquisition
// order, even after a failed cleanup. A late acquisition is released at once.
export function createResources(report=error=>console.warn('Rilascio risorsa',error)){
 const releases=new Set(),urls=new Map()
 let closed=false
 function defer(cleanup){
  function release(){
   if(!releases.delete(release))return
   try{
    const result=cleanup()
    if(result?.then)Promise.resolve(result).catch(report)
   }catch(error){report(error)}
  }
  releases.add(release)
  if(closed)release()
  return release
 }
 function dispose(){
  if(closed)return
  closed=true
  for(const release of [...releases].reverse())release()
 }
 function child(){
  const scope=createResources(report)
  const detach=defer(scope.dispose)
  scope.defer(detach)
  return scope
 }
 function listen(target,name,fn,options){
  target.addEventListener(name,fn,options)
  return defer(()=>target.removeEventListener(name,fn,options))
 }
 function observe(fn,...entries){
  const observer=new MutationObserver(fn)
  defer(()=>observer.disconnect())
  if(!closed)for(const [el,options] of entries)observer.observe(el,options)
 }
 function once(start,stop,fn){
  let pending=true
  const id=start(value=>{
   if(!pending)return
   cancel()
   fn(value)
  })
  const cancel=defer(()=>{pending=false;stop(id)})
  return cancel
 }
 function interval(fn,ms){
  let active=true
  const id=setInterval(()=>{if(active)fn()},ms)
  return defer(()=>{active=false;clearInterval(id)})
 }
 function url(file){
  const key=URL.createObjectURL(file)
  if(closed)URL.revokeObjectURL(key)
  else urls.set(key,defer(()=>{urls.delete(key);URL.revokeObjectURL(key)}))
  return key
 }
 function stream(media){
  for(const track of media.getTracks())defer(()=>{track.onended=null;track.stop()})
  return media
 }
 return Object.freeze({
  defer,dispose,child,listen,observe,interval,url,stream,
  revoke:key=>urls.get(key)?.(),
  timeout:(fn,ms)=>once(cb=>setTimeout(cb,ms),clearTimeout,fn),
  frame:fn=>once(cb=>requestAnimationFrame(cb),id=>cancelAnimationFrame(id),fn),
  get closed(){return closed},get size(){return releases.size}
 })
}

// Both events can arrive for the same departure, in either order. Cached
// pages keep their configuration. Only an actual exit releases the root.
export function bindPageLifetime(resources,{suspend,resume,leave},page=window,doc=document){
 let paused=false,away=false
 function hide(){
  if(paused)return
  paused=true
  suspend()
 }
 function show(){
  if(!paused||away||doc.hidden||resources.closed)return
  paused=false
  resume()
 }
 resources.listen(doc,'visibilitychange',()=>doc.hidden?hide():show())
 resources.listen(page,'pagehide',event=>{
  if(away)return
  away=true
  try{hide();leave()}
  finally{if(!event.persisted)resources.dispose()}
 })
 resources.listen(page,'pageshow',event=>{
  if(event.persisted){away=false;show()}
 })
 if(doc.hidden)hide()
}
