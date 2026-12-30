/* The original Christmas artwork is used unaltered. Other event names are typeset locally. */
export const Gingerbread=(()=>{
 let image
 function originalArt(){
  if(!image){
   image=new Image()
   image.src='assets/titolo.png'
  }
  return image
 }
 const texture=new Map()
 function tile(ctx,style){
  if(!texture.has(style)){
   const tile=document.createElement('canvas'),p=tile.getContext('2d')
   tile.width=tile.height=120
   const candy=style===2,nougat=style===1
   const g=p.createLinearGradient(0,0,0,120)
   g.addColorStop(0,candy?'#fff5da':nougat?'#fff4d2':'#cd6519')
   g.addColorStop(.46,candy?'#fff':nougat?'#ffe9b9':'#ef9b41')
   g.addColorStop(1,candy?'#fff5da':nougat?'#fff4d2':'#cd6519')
   p.fillStyle=g;p.fillRect(0,0,120,120)
   if(candy){
    for(let i=-1;i<4;i++){
     const x=60*i
     for(const [color,width,dx] of [['#9d1110',32,0],['#e52321',24,0],['#ff7564',5,-9]]){
      p.lineWidth=width;p.strokeStyle=color;p.beginPath();p.moveTo(x+dx,-10);p.lineTo(x-140+dx,130);p.stroke()
     }
    }
   }else{
    for(let i=0;i<650;i++){
     p.fillStyle=i%2?'#7b300b39':'#fff6b644'
     p.fillRect(i*37.51%120,i*i*11.31%120,2,2)
    }
    if(nougat)for(let i=0;i<9;i++){
     p.save();p.translate(16+i%3*40,16+Math.floor(i/3)*40);p.rotate(i*2.35)
     p.strokeStyle='#a9682d';p.lineWidth=3;p.fillStyle=i%3?'#a2ac43':'#e6a668'
     p.beginPath();p.ellipse(0,0,7,12,0,0,Math.PI*2);p.fill();p.stroke();p.restore()
    }
   }
   texture.set(style,tile)
  }
  return ctx.createPattern(texture.get(style),'repeat')
 }
 function art(text){
  const c=document.createElement('canvas'),p=c.getContext('2d')
  c.width=2172;c.height=724
  if(originalArt().naturalWidth&&/^natale\s+terrone\s+2026$/i.test(text.trim())){
   p.drawImage(originalArt(),0,0);return c
  }
  const glyphs=Array.from(new Intl.Segmenter('it',{granularity:'grapheme'}).segment(text),part=>part.segment)
  p.font='900 310px "Arial Rounded MT Bold","Trebuchet MS",Arial,sans-serif'
  const widths=glyphs.map(g=>p.measureText(g).width+14)
  const width=widths.reduce((a,b)=>a+b,0)||1
  const lines=width>5100?2:1,split=Math.ceil(glyphs.length/lines)
  for(let row=0;row<lines;row++){
   const start=row*split,end=Math.min(glyphs.length,start+split)
   const sum=widths.slice(start,end).reduce((a,b)=>a+b,0)||1
   const sx=Math.min(1.42,1670/sum),sy=lines===1?1.18:.86
   p.save();p.translate(1086-sum*sx/2,lines===1?474:314+row*290);p.scale(sx,sy)
   p.lineJoin='round';p.lineCap='round';p.textAlign='center'
   let left=0
   for(let i=start;i<end;i++){
    const g=glyphs[i],x=left+widths[i]/2,style=[1,0,2,1,0,2,0][i%7]
    left+=widths[i]
    if(!g.trim())continue
    p.save();p.translate(x,0);p.rotate(Math.sin(i*2.13)*.045)
    for(const [line,color,y] of [[51,'#431605',12],[46,'#7c3010',4],[37,'#e89649',0],[29,'#873814',0],[20,'#fff2c2',0],[12,'#722405',0]]){
     p.lineWidth=line;p.strokeStyle=color;p.strokeText(g,0,y)
    }
    p.fillStyle=tile(p,style);p.fillText(g,0,0)
    if(style===0){
     p.setLineDash([1,15]);p.lineWidth=7;p.strokeStyle='#fff3c9';p.strokeText(g,0,0)
    }
    p.restore()
   }
   p.restore()
  }
  if(originalArt().naturalWidth)for(const right of [0,1]){
   const x=right?1977:0
   p.drawImage(originalArt(),x,0,195,724,x,0,195,724)
  }
  return c
 }
 // These dimensions, gradient and shadow reproduce the original 10.x JPEG stamp.
 function stamp(ctx,mark){
  const {width:w,height:h}=ctx.canvas
  const width=Math.min(w*.59,h*1.04),height=width/3
  const gradient=ctx.createLinearGradient(0,h-height*.9,0,h)
  gradient.addColorStop(0,'#00000000');gradient.addColorStop(1,'#00112a99')
  ctx.save();ctx.fillStyle=gradient;ctx.fillRect(0,h-height*.9,w,height)
  ctx.shadowColor='#210108';ctx.shadowBlur=height*.05
  ctx.drawImage(mark,(w-width)/2,h-height*.78,width,height)
  ctx.restore()
 }
 return {get original(){return originalArt()},art,stamp}
})()
