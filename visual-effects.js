/* Keep existing IDs stable in event files. An effect draws a single frame
   and has no access to the console, device permissions or animation clock. */
export const StageEffects=(()=>{
 const tau=Math.PI*2
 function bars({c,w,h,room,cy,f,dot,value}){
  const n=room?112:84
  for(let i=0;i<n;i++){
   const a=Math.abs(2*(i+.5)/n-1),v=value(a)
   const x=(i+.5)*w/n,bw=w/n*.65,length=h*(.012+(room?.41:.185)*v)
   c.fillStyle=['#11f9bd','#ffd055','#ff4271'][i%3]
   for(const direction of room?[1,-1]:[1]){
    const y=room?cy:h
    for(let j=0;j<length;j+=h*.013)c.fillRect(x-bw/2,y-direction*j,bw,-direction*h*.009)
    dot(x,y-direction*(length+h*.011),bw*.38)
   }
  }
  if(room){
   c.lineWidth=2;c.strokeStyle='#ffecac';c.beginPath()
   for(let j=0;j<512;j++)c.lineTo(j*w/511,cy+(f.wave[j]-128)*h*.0014)
   c.stroke()
  }
 }
 function ring({c,sq,cx,cy,room,orb,k,beat,f,t,glow,dot,value}){
  c.translate(cx,cy);c.rotate(k*.8)
  const radius=Math.max(sq*(room?.24:.345),orb*.53)+sq*beat*.025
  for(let i=0;i<192;i++){
   const a=i/192,v=value(Math.abs(Math.sin(a*tau*2))),r=radius+sq*(.015+.18*v)
   c.rotate(tau/192);c.strokeStyle=glow(a);c.fillStyle=i%4?'#ffe9a8':glow(a)
   c.lineWidth=Math.max(1.5,sq*.004)
   c.beginPath();c.moveTo(radius,0);c.lineTo(r,0);c.stroke();dot(r+sq*.009,0,sq*(.0018+v*.003))
  }
  for(let j=0;j<3;j++){
   c.beginPath();c.strokeStyle=glow(.38*j,.65);c.lineWidth=2
   for(let i=0;i<=320;i++){
    const a=i/320*tau,r=radius+sq*(.012*Math.sin(6*a+t*1.6+j*2)+.04*f.kick*Math.cos(12*a))
    c.lineTo(Math.cos(a)*r,Math.sin(a)*r)
   }c.closePath();c.stroke()
  }
 }
 function aurora({c,w,h,room,t,k,f,beat,glow,value}){
  for(let j=0;j<16;j++){
   c.beginPath();c.strokeStyle=glow(j/13,.35+j%4*.11);c.lineWidth=j%4===0?3:1.4
   for(let i=0;i<=256;i++){
    const a=i/256,v=value(Math.abs(2*a-1)),wave=(f.wave[(i*3+j*5)%1024]-128)/128
    const base=room?.5:(j%2?.17:.83)
    const shift=Math.sin(a*9+j*.31+k*4)*(.04+.17*v)+Math.cos(a*17-k*2+j*.24)*beat*.07
    c.lineTo(a*w,(base+(shift+wave*.18+(j-7.5)*.009)*(room?1:.53))*h)
   }c.stroke()
  }
 }
 function star({c,sq,cx,cy,room,orb,k,beat,glow,dot,value}){
  c.translate(cx,cy);c.rotate(k*.7)
  const r0=room&&orb?Math.min(.3,orb/sq*.5):.046
  for(let i=0;i<12;i++){
   c.rotate(tau/12)
   const color=glow(i%2?.8:0),radius=sq*(.33+.108*beat)
   c.strokeStyle=color;c.lineWidth=sq*.003;c.beginPath();c.moveTo(r0*sq,0);c.lineTo(radius,0);c.stroke()
   for(let j=0;j<24;j++){
    const v=value(j/24),x=sq*r0+(radius-sq*r0)*j/24
    const size=sq*(.01+.098*v)*(1-j/36)
    c.lineWidth=1+v*3;c.strokeStyle=glow(j/26+i%2*.25,.85)
    c.beginPath();c.moveTo(x+size,size);c.lineTo(x,0);c.lineTo(x+size,-size);c.stroke()
    c.fillStyle='#ffdb90';dot(x+size,size,1+v*2);dot(x+size,-size,1+v*2)
   }
   c.fillStyle=color;dot(radius,0,sq*.006)
  }
 }
 function tunnel({c,cx,cy,k,t,wide,sq,glow,value}){
  c.translate(cx,cy)
  for(let i=0;i<470;i++){
   const a=i*2.399963+k*.24,v=value((i%91)/91)
   const p=(i*.618034+t*.12+k*.17)%1,r=p*p*wide*.57+sq*.04
   const x=Math.cos(a),y=Math.sin(a)
   c.strokeStyle=glow(i%6/6,.14+.64*p);c.lineWidth=.5+3*p*v
   c.beginPath();c.moveTo(x*r,y*r);c.lineTo(x*r*(1.008+v*.19),y*r*(1.008+v*.19));c.stroke()
   if(i%5===0){
    c.fillStyle='#fff0ce';const s=1+p*(1+v*6)
    c.fillRect(x*r-s,y*r-.6,2*s,1.2);c.fillRect(x*r-.6,y*r-s,1.2,2*s)
   }
  }

 }
 const catalog=Object.freeze([
  Object.freeze({id:1,name:'Luci',classic:'Luci di Natale',paint:bars}),
  Object.freeze({id:2,name:'Corona',classic:'Corona di ghiaccio',paint:ring}),
  Object.freeze({id:3,name:'Aurora',classic:'Aurora boreale',paint:aurora}),
  Object.freeze({id:4,name:'Stella',classic:'Fiocco di neve',paint:star}),
  Object.freeze({id:5,name:'Tunnel stellare',classic:'Tunnel stellare',paint:tunnel})
 ])

 function select(id,elapsed){
  return catalog.find(item=>item.id===id)||catalog[Math.floor(Math.max(0,elapsed)/16000)%catalog.length]
 }
 function paint(ctx){
  const {c,w,h,room,center,f,mode,elapsed}=ctx
  const sq=Math.min(w,h),wide=Math.hypot(w,h),cx=w/2,cy=h*(room&&center?.425:.5)
  const b=f.bins,beat=f.bass+f.kick*.33,k=f.phase
  const value=x=>Math.pow(b[Math.min(510,1+Math.floor(260*x*x))]/255,1.8)
  const glow=(a,alpha=1)=>'hsla('+((a*180+166+k*55)%360)+',95%,64%,'+alpha+')'
  const dot=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  c.save()
  try{
   c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round'
   select(mode,elapsed).paint({...ctx,sq,wide,cx,cy,beat,k,value,glow,dot})
  }finally{c.restore()}
 }
 return {catalog,select,paint}
})()
