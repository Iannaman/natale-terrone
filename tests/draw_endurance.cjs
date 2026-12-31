// Both drawing modes, from two through twenty-four participants. Seeded
// timings keep storage retries and checks during the reveal reproducible.
const assert=require('node:assert/strict')
const {DrawSession}=require('../draw-session.js')
const {DrawReport}=require('../draw-report.js')
const {revealDraw}=require('../draw-reveal.js')
const {createResources}=require('../session-resources.js')
let seed=2160,elapsed=0,shows=0,attempts=0,retries=0,pairs=0,timer=0,peak=0,alarms=0
const rng=n=>((seed=(1664525*seed+1013904223)>>>0)/4294967296*n)|0
const queue=new Map,noop=()=>{}
global.window=globalThis
global.innerWidth=1920
global.innerHeight=1080
global.setTimeout=(fn,ms)=>{
 const token=++timer
 queue.set(token,{due:elapsed+ms,fn})
 peak=Math.max(peak,queue.size)
 return token
}
global.clearTimeout=id=>queue.delete(id)
function next(){
 const earliest=[...queue.values()].sort((a,b)=>a.due-b.due)[0]
 elapsed=earliest.due
 earliest.fn()
}
function node(i){
 return {id:'b'+i,checked:true,animate:noop,style:{},classList:{add:noop,remove:noop},getBoundingClientRect:()=>({x:34,y:45,width:120,height:120}),append:noop,querySelectorAll:()=>[]}
}
const nodes=new Map
global.document={getElementById:k=>{if(!nodes.has(k))nodes.set(k,node(k));return nodes.get(k)}}
let checks=0
const errors=[]
const root=createResources(e=>errors.push(e))
async function run(){
 for(let n=2;n<=24;n++)for(const classic of [true,false])for(let iter=0;iter<24;iter++){
   const round=root.child()
   const people=Array.from({length:n},(_,i)=>({name:'Nome '+i,pic:'',present:true}))
   const rosterAll=[...people]
   const order=[],remaining=people.map((p,i)=>i)
   const night={classic}
   let value,failed=false,retryPayload
   const store={memory:{
     setItem(k,data){if(failed){assert.equal(data,retryPayload);failed=false};value=data},
     getItem:()=>value
   },async flush(){if(++attempts%11===0){failed=true;retryPayload=value;throw Error('offline')}}}
   const state=DrawSession.create(store,{read:step=>({step,demo:false,rosterAll,order}),warning:noop,
     async retry(){retries++;assert.ok(failed)},saved:noop})
   for(let i=0;i<n;i++){
     const balls=remaining.map(node),idx=rng(remaining.length),chosen=balls[idx]
     order.push(...remaining.splice(idx,1))
     const step=classic&&i?'pair':'reveal'
     await state.commitDraw(step)
     const before=state.snapshot()
     const restored=state.restore(before)
     assert.deepEqual(restored.ids,order)
     assert.equal(restored.step,step)
     const showing=revealDraw({night,resources:round,order,people,nameOf:k=>people[k].name,ball:node,
       chosen,balls,power:.8,side:i%2?1:-1,bell:()=>alarms++})
     // Let each awaited effect run, checking the stored winner mid-animation.
     while(queue.size){
       next()
       if(rng(22)===0){
         assert.deepEqual(DrawSession.validateGame(state.snapshot()).ids,order)
         checks++
       }
       await Promise.resolve()
     }
     await showing
     shows++
     assert.deepEqual(before,state.snapshot())
     assert.equal(round.size,1) // Only the link to the parent remains.
   }
   assert.equal(new Set(order).size,n)
   if(classic){
     const receivers=order.map((_,i)=>order[DrawReport.next(i,n)])
     assert.deepEqual(receivers,[...order.slice(1),order[0]])
     pairs+=receivers.length
   }
   await state.commitDraw('end')
   assert.equal(state.restore(state.snapshot()).step,'end')
   assert.equal(queue.size,0)
   round.dispose()
   assert.equal(root.size,0)
 }
 root.dispose()
 assert.deepEqual(errors,[])
 assert.deepEqual([shows,pairs,retries],[14352,7176,1545])
 assert.ok(checks>shows)
 assert.ok(peak<=4)
 console.log({games:23*48,shows,pairs,attempts,retries,checks,elapsedHours:elapsed/3600000,peak,alarms})
}
// A pending promise without an active timer must fail the process too.
process.exitCode=1
run().then(()=>{process.exitCode=0},e=>console.error(e))
