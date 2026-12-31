// Synthetic devices exercise the real camera, recorder and ownership code.
const assert=require('node:assert/strict')
const {createResources}=require('../session-resources.js')
const {createCameraSession}=require('../camera-session.js')
const {MovieRecorder}=require('../movie-recorder.js')
global.window=globalThis
global.addEventListener=()=>{}
global.cancelAnimationFrame=()=>{}
global.Image=class{}
const noop=()=>{}
const flush=()=>new Promise(r=>setImmediate(r))
let now=0,id=0,photos=0,videos=0,cancels=0,streams=0,released=0,peaks=0,permit,late=0,closed=0
const errors=[]
const timers=new Map,tracks=new Set,urls=new Set
global.performance={now:()=>now}
function schedule(fn,ms,repeat=false){
 const handle=++id
 timers.set(handle,{handle,fn,at:now+ms,ms,repeat})
 peaks=Math.max(peaks,timers.size)
 return handle
}
global.setTimeout=(fn,ms)=>schedule(fn,ms)
global.setInterval=(fn,ms)=>schedule(fn,ms,true)
global.clearInterval=global.clearTimeout=h=>timers.delete(h)
URL.createObjectURL=()=>{const key='blob:'+ ++id;urls.add(key);return key}
URL.revokeObjectURL=key=>assert.ok(urls.delete(key))
const elements=new Map
function node(){
 return {classList:{add:noop,remove:noop,toggle:noop},getContext:()=>({drawImage:noop}),
 append:noop,replaceChildren:noop,querySelector:()=>({}),value:1,dataset:{},
 play:async()=>{},pause:noop,remove:noop,videoWidth:1280,videoHeight:720,
 toBlob(fn){queueMicrotask(()=>fn(new Blob(['test'],{type:'image/jpeg'})))}}
}
const el=k=>{if(!elements.has(k))elements.set(k,node());return elements.get(k)}
global.document={createElement:node,getElementById:el}
el('camScene').parentElement=node()
el('duration').value=10
el('clipAudio').checked=true
function track(){
 const t={readyState:'live',clone:track,stop(){
  if(!tracks.delete(t))errors.push('double stop')
  released++;t.readyState='ended'
 }}
 tracks.add(t);streams++
 return t
}
global.MediaRecorder=class{
 static isTypeSupported(){return true}
 constructor(){this.state='inactive';this.mimeType='video/webm'}
 start(){this.state='recording'}
 stop(){
  if(this.state==='inactive')throw Error('double stop')
  this.state='inactive'
  queueMicrotask(()=>{this.ondataavailable({data:new Blob(['movie'])});this.onstop()})
 }
}
const resources=createResources(e=>errors.push(String(e)))
const host={
 resources,capturePlan:{started:noop,finished:noop,failed(){errors.push('capture failed')},reset:noop,pause:noop},
 captures:{journal:noop},games:{video:{name:'Film'},kiss:{name:'Kiss Cam'}},
 takeBox:el('take'),view:el('slidesView'),config:{},hallSetup:{},takesDialog:{},reel:{},
 showGlobe:noop,passFrame:noop,controls:noop,planTake:noop,resumeAlbum:noop,pauseAlbum:noop,clearNotice:noop,
 lowReserve:()=>false,readSeconds:()=>1,instruction:noop,setCue:noop,ring:noop,
 camConstraints:()=>({}),selectedInput:()=>({}),randomLine:noop,autoEnabled:()=>false,
 hallStream:{getAudioTracks:()=>[{readyState:'live',clone:track}]},
 inputs:{async get(options){
    const tr=track(),a=options.audio?[track()]:[]
    if(permit)await new Promise(r=>permit=r)
    return {getTracks:()=>[tr,...a],getAudioTracks:()=>a,getVideoTracks:()=>[tr],addTrack:t=>a.push(t)}
  },blocked:()=>false,describe:String},
 camNotice(m){errors.push(m)},
 async saveTake(blob,name,ext){
  assert.ok(blob.size)
  if(ext==='jpg')photos++;else videos++
 }
}
const camera=createCameraSession({classic:true,services:{MovieRecorder}},{
 audio:{resume:async()=>{}},audioContext:noop,backingPlayer:{mixer:{record:(ctx,s)=>s}},
 identity:{branding:{project:noop,painter:()=>null},cookieArt:{naturalWidth:80}}
},()=>null,host)
async function advance(ms,cleanup=false){
 const until=now+ms
 for(;;){
  const next=Array.from(timers.values()).sort((a,b)=>a.at-b.at)[0]
  if(!next||next.at>until)break
  now=next.at
  if(next.repeat)next.at+=next.ms
  else timers.delete(next.handle)
  next.fn()
  if(cleanup&&camera.currentTake?.complete){camera.stopAllTakes();closed++}
  await flush()
 }
 now=until
}
async function run(){
 // A 20-second slot alternates between a still and a ten-second clip.
 // Include late permissions, cancellations and closure during the final save.
 const initial=resources.size
 const cycles=1440
 for(let i=0;i<cycles;i++){
  const movie=i%2===0
  host.inHall=(i%4)<2
  permit=i%10===3
  const p=camera.beginTake(movie)
  if(permit){
   await flush()
   camera.stopAllTakes()
   permit()
   late++;cancels++
  }
  await p
  let t=now
  if(i%10===4||i%10===5){
   await advance(movie?4500:550)
   camera.cancelTake();cancels++
  }
  await advance(20000-(now-t),i%10===0)
  assert.equal(camera.currentTake,null)
  assert.equal(camera.encodingPhotos,0)
  assert.equal(camera.finishingMovies,0)
  assert.equal(tracks.size,0)
  assert.equal(urls.size,0)
  assert.equal(timers.size,0)
  assert.equal(resources.size,initial)
  assert.deepEqual(errors,[])
 }
 assert.equal(now,8*3600000)
 assert.deepEqual([photos,videos,cancels,late,closed],[432,576,432,144,144])
 assert.equal(photos+videos+cancels,cycles)
 assert.equal(streams,2160)
 assert.ok(peaks<=2)
 assert.equal(released,streams)
 resources.dispose()
 console.log({hours:now/3600000,cycles,videos,photos,cancels,late,closed,streams,released,peaks,urls:urls.size,liveTimers:timers.size,errors})
}
// An unfinished save must fail even when there are no native timers left.
process.exitCode=1
run().then(()=>{process.exitCode=0},e=>console.error(e,errors))
