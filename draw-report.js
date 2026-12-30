/* Both exports use the same event snapshot, even if a photo takes time to decode. */
export const DrawReport=(()=>{
 const next=(i,n)=>(i+1)%n
 function layoutGifts(n,w,h){
  const cols=Math.min(n,Math.max(2,Math.round(Math.sqrt(n*w/h*.72))))
  const rows=Math.max(n>2?2:1,Math.ceil(n/cols))
  const gap=w/Math.ceil(n/rows),dy=h/rows
  const d=Math.min(gap*.54,dy*.52,155)
  const edge=Math.max(10,Math.min(22,gap*.08))
  const margin=Math.max(gap*.54,edge*2.35+d*.6+3)
  const points=[],links=[]
  for(let row=0;row<rows;row++){
   const count=Math.ceil((n-points.length)/(rows-row))
   for(let col=0;col<count;col++){
    const k=count===1?.5:col/(count-1)
    points.push([margin+(w-margin*2)*(row%2?1-k:k),dy*(row+.42)])
   }
  }
  points.forEach(([x,y],j)=>{
   const [u,v]=points[next(j,n)]
   if(j===n-1){
    const around=rows%2?' H'+(w-edge)+' V'+(h-10):''
    links.push({path:'M'+x+' '+y+around+' H'+edge+' V'+v+' H'+u,
     arrow:rows%2?[w/2,h-10,180]:[edge,(y+v)/2,-90]})
   }else if(y===v){
    links.push({path:'M'+x+' '+y+' Q'+(x+u)/2+' '+(y+d*.31)+' '+u+' '+v,arrow:[(x+u)/2,y+d*.155,u>x?0:180]})
   }else{
    const turn=x>w/2?w-edge*2.35:edge*2.35
    links.push({path:'M'+x+' '+y+' H'+turn+' V'+v+' H'+u,arrow:[turn,(y+v)/2,90]})
   }
  })
  return {points,links,d,gap,dy}
 }
 function create({list:source,classic,wishes,title,fileLabel,suffix,download}){
  const list=source.map(({name,pic})=>({name,pic}))
  const n=list.length
  function text(){
   const rows=list.map(({name},i)=>classic?name+' → '+list[next(i,n)].name:(i+1)+'. '+name)
   download(new Blob([rows.join('\n')],{type:'text/plain;charset=utf-8'}),fileLabel+'.txt')
  }
  async function png(){
   const cols=n>10?2:1,rows=Math.ceil(n/cols)
   const canvas=document.createElement('canvas'),w=canvas.width=1080*cols+80,h=canvas.height=320+rows*158
   const ctx=canvas.getContext('2d'),gold='#ffda91',white='#fff7e6'
   const pictures=await Promise.all(list.map(async p=>{
    if(!p.pic)return
    const img=new Image();img.src=p.pic
    try{await img.decode();return img}catch{}
   }))
   function label(text,x,y,font,color,max){
    ctx.fillStyle=color;ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,y,max)
   }
   function circle(x,y,r,fill,border){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()
    if(border){ctx.lineWidth=4;ctx.strokeStyle=border;ctx.stroke()}
   }
   const bg=ctx.createLinearGradient(0,0,w,h)
   bg.addColorStop(0,'#163e67');bg.addColorStop(.55,'#071933');bg.addColorStop(1,'#153f4e')
   ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
   for(let i=0;i<w*h/3500;i++)circle(Math.random()*w,Math.random()*h,1+Math.random()*2,'#ffffff50')
   label(classic?'✦   TORRONI FUORI SEDE   ✦':'STAGEBRIO',w/2,55,'bold 28px Arial',gold,w-100)
   label(title,w/2,135,'bold italic 92px Georgia',white,w-100)
   label(!classic?'ORDINE DI ESTRAZIONE':'IL FILO DEI REGALI     /     '+n+' SCAMBI',w/2,215,'bold 28px Arial',gold,w-100)
   function ornament(i,x,y){
    const p=list[i],color=['#df264f','#009a87','#3c75cb','#ab4093','#ca651c'][i%5]
    if(classic){ctx.fillStyle=gold;ctx.fillRect(x-14,y-58,28,16)}
    const g=ctx.createRadialGradient(x-18,y-23,0,x,y,49)
    g.addColorStop(0,'#ffffff99');g.addColorStop(.3,color);g.addColorStop(1,'#091830')
    circle(x,y,49,color);circle(x,y,49,g,gold)
    if(pictures[i]){ctx.save();ctx.clip();ctx.drawImage(pictures[i],x-49,y-49,98,98);ctx.restore()}
    else label(p.name[0].toUpperCase(),x,y+3,'bold 53px Georgia',white,80)
   }
   list.forEach((p,i)=>{
    const j=next(i,n),x=60+1080*Math.floor(i/rows),y=330+158*(i%rows)
    ctx.beginPath();ctx.roundRect(x,y-73,1040,144,26);ctx.fillStyle='#173653';ctx.fill()
    label(String(i+1).padStart(2,'0'),x+44,y,'bold 26px Arial',gold,60)
    ornament(i,x+146,y)
    if(!classic)return label(p.name,x+580,y,'bold 40px Arial',white,720)
    ornament(j,x+960,y)
    label(p.name,x+350,y,'bold 36px Arial',white,282)
    label(list[j].name,x+755,y,'bold 36px Arial',white,282)
    ctx.strokeStyle='#ff5263';ctx.lineWidth=9;ctx.lineCap='round';ctx.lineJoin='round'
    ctx.beginPath();ctx.moveTo(x+515,y);ctx.lineTo(x+590,y);ctx.lineTo(x+571,y-18);ctx.moveTo(x+590,y);ctx.lineTo(x+571,y+18);ctx.stroke()
   })
   label(classic?'Chi dona   →   Chi riceve':wishes,w/2,h-37,'bold 26px Arial',gold,w-100)
   canvas.toBlob(blob=>{
    if(!blob){alert('Riprova il download o salva l’elenco in testo.');return}
    download(blob,fileLabel+suffix+(classic?'-regali.png':'-estrazione.png'))
   },'image/png')
  }
  return {text,png}
 }
 return {layoutGifts,create,next}
})()
