import { $, renderCap } from './stage-tools.js'

export function installScenery(host){
 // Group flakes by opacity. Sleep when another scene covers the canvas.
 const {resources}=host
 let snowTime=0,snowJob,paused=false
 const ctx=$('snow').getContext('2d')
 const flakes=Array.from({length:8},(_,layer)=>Array.from({length:18},()=>({
  x:Math.random(),y:Math.random(),r:.5+(layer+Math.random())/4
 })))
 function resize(){
  host.fitLabels()
  const scale=Math.min(1,renderCap()/Math.max(innerWidth,innerHeight))
  $('snow').width=Math.round(innerWidth*scale);$('snow').height=Math.round(innerHeight*scale)
  ctx.setTransform(scale,0,0,scale,0,0)
  if(host.phase==='end')host.plot()
 }
 function runSnow(){
  snowJob?.()
  if(!paused&&!$('snow').hidden&&!document.hidden&&$('hall').hidden&&$('timeUp').hidden&&$('cinema').hidden)
   snowJob=resources.frame(snowfall)
 }
 function snowfall(t){
  snowJob=resources.frame(snowfall)
  if(t-snowTime<1000/Number($('fps').value)-1)return
  snowTime=t
  const w=innerWidth,h=innerHeight
  ctx.clearRect(0,0,w,h)
  for(const [i,group] of flakes.entries()){
   ctx.fillStyle='rgba(255,255,255,'+(.3+i*.05)+')';ctx.beginPath()
   for(const {x,y,r} of group){
    const px=x*w+14*Math.sin(t/1800+x*50),py=(y*h+t*r*.022)%h
    ctx.moveTo(px+r,py);ctx.arc(px,py,r,0,Math.PI*2)
   }
   ctx.fill()
  }
 }
 const visibility={attributes:true,attributeFilter:['hidden']}
 resources.observe(runSnow,...['snow','hall','timeUp','cinema'].map(id=>[$(id),visibility]))
 resources.listen(window,'resize',resize)
 resize();runSnow()
 return Object.freeze({
  resize,
  pause(){paused=true;snowJob?.()},
  resume(){paused=false;runSnow()}
 })
}
