import { StageEffects } from './visual-effects.js'

/* Exactly one animation loop owns the projection. A cancelled frame
   may already be queued when the director switches to another scene. */
export const StageVisuals=(()=>{
 function loop(request,cancel){
  let current=null
  function stop(){
   if(!current)return
   cancel(current.id)
   current=null
  }
  function start(paint){
   stop()
   const task={}
   current=task
   function frame(now){
    if(current!==task)return
    task.id=request(frame)
    paint(now)
   }
   task.id=request(frame)
  }
  return {start,stop}
 }
 function create({$,check,classic,alarm,pref,savePrefs,resize,renderCap,audioContext,hallMeter,inHall,shiftCenter,drawFestival}){
  const frames=loop(fn=>requestAnimationFrame(fn),id=>cancelAnimationFrame(id))
  const stageCanvas=$('danceFloor'),pen=stageCanvas.getContext('2d'),tau=Math.PI*2
  const hallFloor=$('hallFloor'),hallPen=hallFloor.getContext('2d')
  let analyser,pulse=0,analyzed=false,styleSince=0
  const styles=[{id:0,name:'Rotazione automatica'},...StageEffects.catalog]
  function spectrum(c,w,h,t,f,room,ms){
   const el=$('movieOrb')
   const orb=room&&!el.hidden?el.clientWidth/Math.max(1,innerWidth)*w:0
   StageEffects.paint({c,w,h,t,f,room,orb,center:shiftCenter()&&!el.hidden,mode:+$('liveStyle').value,elapsed:ms-styleSince})
  }
  // Measured effect cadence is separate from the requested camera frame rate.
  const frameStats={scene:'',count:0,since:0,last:0,rate:0,scale:1,good:0}
  function noteFrame(scene,now){
   const f=frameStats
   if(scene!==f.scene||now-f.last>1500){
    Object.assign(f,{scene,count:0,since:now,rate:0,scale:1,good:0})
   }
   f.count++;f.last=now
   if(now-f.since<1200)return
   f.rate=Math.round(1000*(f.count-1)/(now-f.since))
   f.since=now;f.count=1
   const target=lowMotion?15:Number($('fps').value)
   if(f.rate<target*.72){f.scale=Math.max(.6,f.scale-.1);f.good=0}
   else if(f.rate>=target*.9){if(++f.good>=4){f.scale=Math.min(1,f.scale+.1);f.good=0}}
   else f.good=0
  }
  function effectWidth(){
   return Math.max(1,Math.round(Math.min(renderCap(),innerWidth)*frameStats.scale))
  }
  $('fps').onchange=()=>{frameStats.scene='';resize()}
  const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
  for(const id of ['hallStyle','alarmStyle','liveStyle']){
   for(const style of styles)$(id).add(new Option(classic&&style.classic||style.name,String(style.id)))
   $(id).value=styles.some(s=>String(s.id)===String(pref[id]))?pref[id]:'0'
   $(id).onchange=()=>{
    const key=id==='liveStyle'?(inHall()?'hallStyle':'alarmStyle'):id
    $(key).value=pref[key]=$(id).value
    savePrefs();styleSince=performance.now();if(id==='liveStyle'&&document.activeElement===$(id))$(id).blur()
   }
  }
  function selectVisual(src){
   styleSince=performance.now()
   $('liveStyle').value=$(src).value;$('liveStyle').hidden=false
  }
  function beatState(){
   return {bins:new Uint8Array(512),wave:new Uint8Array(1024),bass:0,avg:.12,kick:0,prev:0,hit:0,energy:0,phase:0}
  }
  const musicFx=beatState(),micFx=beatState()
  function sample(f,meter,ms){
   if(meter){
    meter.getByteFrequencyData(f.bins);meter.getByteTimeDomainData(f.wave);if(f===micFx){const gain=+$('gain').value/100;for(let i=0;i<f.bins.length;i++)f.bins[i]=Math.min(255,f.bins[i]*gain)}
   }else{f.bins.fill(0);f.wave.fill(128)}
   const b=f.bins
   let bass=0,energy=0
   for(let i=1;i<=5;i++)bass+=(b[i]/255)**2/5
   for(let i=1;i<170;i++)energy+=b[i]/(255*169)
   f.avg+=(bass-f.avg)*.048
   f.kick*=.84
   if(bass>.045&&bass>f.avg*1.14&&bass>f.prev+.025&&ms-f.hit>185){
    f.kick=Math.min(1,.4+bass);f.hit=ms
   }
   f.prev=bass;f.bass+=(bass-f.bass)*.52;f.energy=energy
   f.phase+=(lowMotion?.1:1)*(.003+energy*.023+f.kick*.018)
   return Math.min(1,f.bass+f.kick*.42)
  }
  function paintHall(now){
   if(drawFestival(now))return
   const w=effectWidth(),h=Math.max(1,Math.round(w*innerHeight/Math.max(1,innerWidth))),c=hallPen
   if(hallFloor.width!==w||hallFloor.height!==h){hallFloor.width=w;hallFloor.height=h}
   const power=sample(micFx,hallMeter(),now)
   c.clearRect(0,0,w,h)
   const glow=c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)*.61)
   glow.addColorStop(0,'hsla('+(214+45*Math.sin(micFx.phase))+',90%,'+(10+18*power)+'%,.9)');glow.addColorStop(1,'#03031600')
   c.fillStyle=glow;c.fillRect(0,0,w,h)
   spectrum(c,w,h,now/1000*(lowMotion?.14:1),micFx,true,now)
  }
  function armAudio(){
   if(!window.AudioContext)return
   try{
    const audio=audioContext()
    audio.resume().catch(()=>{})
    if(analyzed||location.protocol==='file:'&&alarm.src.startsWith('file:'))return
    const node=audio.createMediaElementSource(alarm)
    analyser=audio.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.56;analyser.maxDecibels=-14
    node.connect(analyser).connect(audio.destination);analyzed=true
   }catch{}
  }
  const palette=['#00fff2','#f93699','#ffbe38','#736aff','#23eb9c']
  const drops=Array.from({length:182},(_,i)=>({x:Math.random(),y:Math.random(),v:.052+Math.random()*.13,k:Math.random(),color:palette[i%5]}))
  function parcel(c,s,color){
   c.fillStyle=color;c.fillRect(-s*.45,-s*.28,s*.9,s*.73)
   c.fillStyle='#03052c66';c.fillRect(-s*.45,-s*.22,s*.9,s*.1)
   c.fillStyle=color;c.fillRect(-s*.51,-s*.36,s*1.02,s*.19)
   c.fillStyle='#fff0a3';c.fillRect(-s*.08,-s*.36,s*.16,s*.81)
   c.strokeStyle='#ffdf77';c.lineWidth=s*.065
   for(const sign of [-1,1]){c.beginPath();c.ellipse(sign*s*.14,-s*.47,s*.17,s*.085,sign*-.55,0,tau);c.stroke()}
  }
  function dance(now){
   const w=effectWidth(),h=Math.max(1,Math.round(w*innerHeight/Math.max(1,innerWidth))),u=Math.min(w,h),c=pen
   if(stageCanvas.width!==w||stageCanvas.height!==h){stageCanvas.width=w;stageCanvas.height=h}
   const t=now/1000*(lowMotion?.18:1)
   const power=sample(musicFx,alarm.paused?null:analyser,now)
   pulse+=((analyser?power:.24+.18*Math.sin(t*5))-pulse)*.42
   c.clearRect(0,0,w,h);c.save();c.globalCompositeOperation='lighter'
   for(let i=0;i<6;i++){
    const x=w*(.5+.49*Math.cos(t*.43+i*2.7)),y=h*(.5+.45*Math.sin(t*.61+i*3.4)),r=u*(.32+pulse*.15)
    const glow=c.createRadialGradient(x,y,0,x,y,r);glow.addColorStop(0,palette[i%5]+'67');glow.addColorStop(1,'transparent')
    c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r)
   }
   for(const sign of [-1,1]){
    c.save();c.translate(w*(.5+sign*.465),h*.94);c.scale(-sign,1)
    for(let i=0;i<11;i++){
     c.save();c.rotate(-1.48+i*.13+.22*Math.sin(t*1.27+i*.32))
     const length=Math.hypot(w,h),spread=i%3?u*.003:u*.076
     c.fillStyle=palette[(i+Math.floor(t*.6))%5];c.globalAlpha=(i%3?.38:.085)*(1+pulse)
     c.beginPath();c.moveTo(0,0);c.lineTo(length,-spread);c.lineTo(length,spread);c.fill();c.restore()
    }
    c.restore()
   }
   c.globalAlpha=1
   spectrum(c,w,h,t,musicFx,false,now)
   if(check('flashDance')&&!lowMotion&&t%1.1<.085){c.fillStyle='#c9eeff26';c.fillRect(0,0,w,h)}
   c.restore()
   for(const [i,p] of drops.entries()){
    const x=p.x*w+Math.sin(t+p.k*100)*u*.046,y=((p.y+t*p.v)%1*1.24-.12)*h
    if(i<26){
     c.save();c.translate(x,y);c.rotate(t*(p.k-.5)*2+p.x*5);if(classic)parcel(c,u*(.034+.058*p.k),p.color);else{c.fillStyle=p.color;c.fillRect(0,0,u*.012,u*.026)}c.restore()
    }else if(check('winter')){
     c.fillStyle='#edffffcc';c.beginPath();c.arc(x,y,1+p.k*u*.003,0,tau);c.fill()
    }
   }
   $('timeUp').style.setProperty('--beat',lowMotion?1:.985+pulse*.048)
  }
  function start(scene){
   const isHall=scene==='hall'
   selectVisual(isHall?'hallStyle':'alarmStyle')
   let last=-Infinity
   const paint=isHall?paintHall:dance
   frames.start(now=>{
    if(now-last<(lowMotion?65:1000/+$('fps').value-1))return
    last=now
    noteFrame(scene,now)
    paint(now)
   })
  }
  return {start,stop:frames.stop,armAudio,frameStats,lowMotion,
   get level(){return hallMeter()?Math.min(1,micFx.energy*3):0},
   get canvas(){return inHall()?hallFloor:stageCanvas}}
 }
 return {create,loop}
})()
