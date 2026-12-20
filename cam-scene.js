/* Scenografie locali. Il canvas è separato dalla traccia inviata a MediaRecorder. */
window.camScene=(()=>{
 const canvas=document.getElementById('camScene'),box=canvas.parentElement,c=canvas.getContext('2d')
 const tau=Math.PI*2,{sin,cos}=Math
 const themes={
  freeze:['#26dcff','#c641ff','#fd639b'],dance:['#24fafa','#fd48c7','#9971ff'],
  kiss:['#ff5a96','#ff3748','#ffcca6'],mistletoe:['#34f9ad','#ff455d','#ffe28c'],
  toast:['#ffaf3e','#fb6952','#ffed99'],face:['#ff9b37','#ef4d95','#fbed59'],
  video:['#37c8ff','#7d61ff','#ff4c74'],ice:['#90fbff','#49b1ff','#ebffff']
 }
 let kind,colors,t,w,h,r,still,ice,cap,job,startTime,last
 function dot(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill()}
 function line(x,y,a,b,s,col){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=s;c.strokeStyle=col;c.stroke()}
 function shape(path,fill,stroke,width=2){
  const p=new Path2D(path)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}
 }
 function fade(x,y,R,col){
  const g=c.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(x-R,y-R,2*R,2*R)
 }
 function ramp(x,y,X,Y,...stops){
  const g=c.createLinearGradient(x,y,X,Y);stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));return g
 }
 function local(x,y,scale,angle,fn){c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);fn();c.restore()}
 function star(x,y,R,color){
  c.beginPath()
  for(let i=0;i<8;i++){const a=i*tau/8,u=i%2?.2*R:R;c.lineTo(x+u*cos(a),y+u*sin(a))}
  c.closePath();c.fillStyle=color;c.fill()
 }
 function snow(){
  for(let i=0;i<6;i++){
   c.rotate(tau/6);line(0,0,0,91,6,'#d7faff')
   for(const s of [-1,1])line(0,47,24*s,71,5,'#b0efff')
  }
 }
 function heart(){
  shape('M0 85C-40 52-103 7-88-46Q-65-110 0-51Q65-110 88-46C103 7 40 52 0 85Z',ramp(0,-90,26,84,'#ffb1d6','#f93772','#b0043f'),'#fff1c8',5)
  shape('M-65 -19Q-65-52-38-50',null,'#fff6f1',9)
 }
 function mirrorBall(){
  dot(0,0,99,'#251859')
  // Project each mirror from a rotating latitude/longitude grid.
  const rows=19,step=tau/34
  c.save();c.rotate(-.16)
  for(let j=0;j<rows;j++){
   const a=(j/rows-.5)*Math.PI,b=a+Math.PI/rows,ya=98*sin(a),yb=98*sin(b),ra=98*cos(a),rb=98*cos(b)
   for(let i=-1;i<17;i++){
    const u=i*step+(t*.73)%step,v=Math.min(Math.PI,u+step)
    if(v<=0||u>=Math.PI)continue
    const l=-cos(Math.max(0,u)),m=-cos(v)
    const x=(l+m)/2,y=(ya+yb)/196
    const f=sin(i*43.2+j*71.8-Math.floor(t*.73/step)*43.2)
    const shine=1.3*Math.exp(-10*((x+.38)**2+(y+.4)**2))+.9*Math.exp(-18*((x-.65)**2+(y-.2)**2))
    const light=Math.min(100,45+f*16+48*shine+13*sin(8*x-5*y+t*2))
    c.fillStyle='hsl('+(236+54*sin(3*x+4*y)+f*16)+' 87% '+light+'%)'
    c.beginPath();c.moveTo(l*ra,ya);c.lineTo(m*ra,ya);c.lineTo(m*rb,yb);c.lineTo(l*rb,yb);c.closePath()
    c.fill();c.strokeStyle='#130d46b8';c.lineWidth=1.25;c.stroke()
   }
  }
  c.restore()
  c.beginPath();c.arc(0,0,99,0,tau);c.strokeStyle='#bcffff';c.lineWidth=2;c.stroke()
  for(const [x,y] of [[-48,-43],[61,12],[-12,78]]){
   fade(x,y,43,'#ffffffcd');star(x,y,22+10*sin(t*4+x),'#ffffff')
  }
 }
 function vinyl(){
  dot(0,0,95,'#0c0931')
  for(let j=0;j<17;j++){
   c.beginPath();c.arc(0,0,40+j*3,0,tau);c.strokeStyle=j%4?'#473769':'#887bd9';c.lineWidth=1.3;c.stroke()
  }
  for(const a of [0,Math.PI]){
   c.beginPath();c.moveTo(0,0);c.arc(0,0,93,a+.3,a+.98);c.fillStyle='#73f7ff44';c.fill()
  }
  dot(0,0,38,'#ff3e90');dot(0,0,29,'#ffc460');dot(0,0,9,'#171641')
  star(-58,-62,21,'#cff')
 }
 function glasses(){
  for(const side of [-1,1]){
   c.save();c.translate(49*side,37);c.rotate(-side*(.19+.078*cos(t*3)))
   shape('M-23-104H23L18-48Q14-29 0-29Q-14-29-18-48Z','#e7fcff55','#fff9de',4)
   shape('M-18-84H18L14-49Q11-33 0-33Q-11-33-14-49Z',ramp(-16,0,16,0,'#ff9e1d','#fff286','#f59610'))
   line(-14,-95,-11,-55,3,'#fff');line(0,-27,0,24,4,'#fffbdd');line(-20,25,20,25,5,'#fffbdd')
   for(let j=1;j<=6;j++)dot(9*sin(j*4),-46-((j*13+t*20)%35),2,'#fff')
   c.restore()
  }
  star(0,-86,16+6*cos(3*t),'#fff4ba')
 }
 function sprig(){
  for(const side of [-1,1]){
   c.save();c.scale(side,1)
   line(0,-78,44,31,5,'#ebd993')
   for(let i=0;i<3;i++){
    local(i*18,-58+i*33,1,.42*i-.81,()=>{
     shape('M0 0Q52-13 51 24Q35 48 0 0',ramp(0,0,50,27,'#0f7962','#78e98f'),'#b6f4a8')
     line(0,0,38,19,2,'#c4fba5')
    })
   }
   for(let i=0;i<3;i++)dot(40+i*12,32+i%2*17,12,'#fff9da')
   shape('M0-61Q78-118 55-48Q38-35 0-61','#ee3144','#ffba89')
   c.restore()
  }
  dot(0,-62,13,'#b6072f');local(0,45,.4,0,heart)
 }
 function face(){
  dot(0,0,90,ramp(0,-80,0,90,'#fff581','#ff9d21'))
  for(const s of [-1,1]){
   c.save();c.scale(s,1)
   shape('M4-33L87-37Q87 18 49 15Q7 17 4-33',ramp(0,-40,40,16,'#193066','#100827','#611953'),'#f83864',8)
   line(65,-29,41,0,6,'#ffffffaa');line(46,-26,34,-13,4,'#ffffffaa');c.restore()
  }
  shape('M-48 31Q-8 43 47 20Q27 92-26 60Q-44 52-48 31','#431336')
  shape('M-4 49Q32 37 34 52Q40 93 9 80Q-2 77-4 49','#ff4c75')
  star(-63,-35,18,'#fff')
 }
 function slate(){
  shape('M-89-22H89V73H-89Z','#131930','#bff4ff',5)
  for(let i=0;i<2;i++){
   c.save();c.translate(-90,-24);if(i)c.rotate(-.23-.13*sin(t*3))
   c.fillStyle='#261e41';c.fillRect(0,-25,180,25)
   for(let j=0;j<5;j++){c.translate(35,0);shape('M-32 0L-17-25H-1L-16 0Z','#fffde8')}
   c.restore()
  }
  shape('M-15 0V52L28 26Z','#ff3f60');dot(-74,-34,5,'#ffba33')
 }
 function beam(x,y,target,col){
  const g=ramp(x,y,target,h,col+'c0',col+'36',col+'00')
  c.beginPath();c.moveTo(x,y);c.lineTo(target-w*.08,h);c.lineTo(target+w*.08,h);c.closePath();c.fillStyle=g;c.fill()
 }
 function paint(){
  c.clearRect(0,0,w,h);c.lineCap='round'
  const disco=kind==='dance'||kind==='freeze',orb=box.classList.contains('movie')
  const x=w*.09,y=h*.215
  c.save()

  c.globalCompositeOperation='lighter'
  for(const side of [0,1]){
   const X=side?w-x:x
   fade(X,y,r*2.7,colors[side]+'72')
   fade(X,h*.9,r*3.8,colors[1-side]+'46')
   if(disco||kind==='video'){
    for(let i=0;i<5;i++)beam(X,y,(side?1:0)*w+(side?-1:1)*w*(.08+i*.18+.19*sin(i*7+1.6*t)),colors[i%3])
   }
  }
  for(let j=0;j<88;j++){
   const a=((j*.61803+t*.018)%1)*w,b=((j*.387+t*.049)%1)*h
   const size=r*(.015+.043*(1+sin(j*3+t*2)))
   if(j%4===0)star(a,b,size*1.6,colors[j%3])
   else dot(a,b,size*.46,colors[j%3]+'b0')
  }
  c.restore()
  if(orb){
   const b=document.getElementById('orbPane').getBoundingClientRect()
   const X=(b.x+b.width/2)*w/innerWidth,Y=(b.y+b.height/2)*h/innerHeight,R=b.width*.51*w/innerWidth
   if(R>0){
    c.save();c.globalCompositeOperation='destination-out'
    const mask=c.createRadialGradient(X,Y,R,X,Y,R*1.14)
    mask.addColorStop(0,'#000');mask.addColorStop(1,'#0000')
    dot(X,Y,R*1.15,mask);c.restore()
   }
  }
  const swing=.09*sin(t*2)
  if(disco){
   line(x,0,x,y,Math.max(1,r*.03),'#ffd9a5')
   local(x,y,r/100,0,kind==='freeze'?mirrorBall:()=>{c.rotate(t*1.9);vinyl()})
   if(w>h)local(w-x,y,.75*r/100,swing,ice?snow:()=>{
    dot(0,0,70,'#1d1843');dot(0,0,60,'#4e4b98');dot(0,0,52,'#8aedff')
    fade(0,0,120,'#affaff');dot(0,0,35,'#fff');star(0,0,123+15*sin(3*t),'#fff')
   })
   for(const side of [0,1])for(let i=0;i<10;i++){
    const width=r*.135,px=(side?w-x:x)+(i-5)*width*1.25
    const n=2+Math.floor((1+sin(i*.79+4*t+side))*3.2)
    for(let j=0;j<n;j++){
     c.fillStyle=colors[Math.floor(j/3)];c.fillRect(px,h*.91-j*width,width*.93,width*.8)
    }
   }
   for(let i=0;i<4;i++)local(w*(i%2?.927:.073),h*(i<2?.36:.7),r*.0035,.18*sin(i+t),()=>{
    if(ice)snow()
    else{c.fillStyle=colors[i%3];c.font='bold 176px Georgia';c.textAlign='center';c.fillText(i%2?'♪':'♫',0,50)}
   })
  }else{
   const prop={kiss:heart,mistletoe:sprig,toast:glasses,face,video:slate}[kind]
   if(kind==='mistletoe')line(x,0,x,y,r*.022,'#f8ce84')
   local(x,y,r/100,-.12+swing,prop)
   local(w-x,h*.76,.78*r/100,.14-swing,kind==='mistletoe'?heart:prop)
   for(let j=0;j<18;j++){
    const side=j%2,px=(side?w-x:x)+r*.73*sin(j*5+t),py=h*(1-(j*.247+t*.092)%1)
    if(side&&py>h*.39&&py<h*.67)continue
    const z=.001+r*.001*(1+j%3*.45)
    if(kind==='kiss'||kind==='mistletoe')local(px,py,z,swing*3,heart)
    else if(kind==='toast'){dot(px,py,z*59,'#ffdd6044');dot(px-z*19,py-z*20,z*14,'#fffcd7')}
    else local(px,py,z,sin(t*3+j),()=>{c.fillStyle=colors[j%3];c.fillRect(-18,-45,36,90)})
   }
  }
  if(ice){
   for(let j=0;j<36;j++)local((j*.618%1)*w,((j+2)*.391%1)*h,r*(.001+.0018*(j%3)),j,snow)
  }
 }
 function tick(now){
  if(!kind)return
  try{
   if(now-last>=(cap<=960?48:32)){
    const scale=Math.min(devicePixelRatio||1,cap/Math.max(innerWidth,innerHeight))
    w=Math.round(innerWidth*scale);h=Math.round(innerHeight*scale);r=Math.min(w*.069,h*.125)
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    if(!ice)t=still?0:(now-startTime)/1000
    last=now;paint()
   }
   if(!still&&!ice)job=requestAnimationFrame(tick)
  }catch{stop()}
 }
 function repaint(){if(kind){cancelAnimationFrame(job);last=-Infinity;tick(performance.now())}}
 function stop(){
  cancelAnimationFrame(job);kind=null;canvas.hidden=true;box.classList.remove('scenic','frozen')
  canvas.width=canvas.height=1
 }
 function start(name,reduced,max){
  stop();if(!c||!themes[name])return
  kind=name;still=reduced;cap=max||1280;ice=false;colors=themes[kind];startTime=performance.now()
  canvas.hidden=false;box.classList.add('scenic');repaint()
 }
 function freeze(){
  if(kind!=='freeze')return
  ice=true;colors=themes.ice;box.classList.add('frozen');repaint()
 }
 addEventListener('resize',repaint)
 return {start,stop,freeze}
})()
