/* One bounded canvas driven by the existing Giostra clock. No strobe or independent timers. */
export const CrowdFX=function(canvas){
 const c=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const tau=2*Math.PI,frac=x=>x-Math.floor(x)
 const scatter=Array.from({length:112},(_,i)=>[frac(i*.618034),frac(i*.38231+i*i*.0613),frac(i*.7321)])
 let key='',last=-1
 const colors={star:'#ffdf9a',night:'#728ed0',wave:'#53ffe6',hands:'#90e8ff',sides:'#ae8bff',heart:'#ff83bc',clap:'#ffcc5e',freeze:'#b4f1ff'}
 function draw(game,seconds,beat){
  const w=Math.min(1280,innerWidth),h=Math.max(1,Math.round(innerHeight*w/innerWidth))
  const reset=canvas.width!==w||canvas.height!==h||key!==game
  if(!reset&&(reduced.matches||seconds-last<1/30&&seconds>=last))return
  key=game;last=seconds
  if(reset){canvas.width=w;canvas.height=h}
  if(reduced.matches){seconds=1;beat=.4}
  const unit=Math.min(w,h),t=seconds,pulse=.5+.5*Math.cos(tau*beat),color=colors[game]
  c.clearRect(0,0,w,h);c.lineJoin='round';c.lineCap='round'
  c.strokeStyle=c.fillStyle=color
  function line(points,weight,opacity){
   c.lineWidth=weight;c.globalAlpha=opacity;c.beginPath()
   for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
   c.stroke()
  }
  if(game==='star'||game==='night'){
   const star=game==='star'
   for(const [x,y,z] of scatter){
    const px=x*w,py=h*frac(y-t*(star?.012:.003)*(1+z)),r=(.002+z**5*.012)*unit
    const a=star?.52+.36*Math.sin(2*t+x*47):.16+.1*Math.cos(t+x*37)
    line([px-r,py,px+r,py],1.6,a);line([px,py-r,px,py+r],1.6,a)
   }
   for(let i=0;i<(star?5:3);i++){
    const u=frac(t*(star?.16:.06)+i/(star?5:3))
    if(star){
     const x=w*(1.15-u*1.35),y=h*(.04+frac(i*.41)*.56+u*.36)
     const g=c.createLinearGradient(x,y,x+w*.14,y-h*.06)
     g.addColorStop(0,color);g.addColorStop(1,'#ffecb100');c.strokeStyle=g
     line([x,y,x+w*.14,y-h*.06],2,.7);c.strokeStyle=color
    }else{
     c.globalAlpha=.22*(1-u);c.lineWidth=1+u*2;c.beginPath();c.arc(w/2,h*.33,(.1+.66*u)*unit,0,tau);c.stroke()
    }
   }
  }else if(game==='hands'||game==='sides'){
   const up=game==='hands',sign=up?1:Math.floor(beat/2)%2?-1:1
   for(const edge of [1,-1])for(let i=0;i<6;i++){
    const u=frac(beat*.27+i/6),r=unit*.055
    const x=up?(edge>0?.11:.89)*w:w*(.5+(u-.5)*sign)
    const y=up?h*(1-u):h*(edge>0?.13:.87)
    const a=(.22+.58*pulse)*Math.sin(Math.PI*u)
    if(up)line([x-r,y+r,x,y,x+r,y+r],unit*.015,a)
    else line([x-r*sign,y-r,x,y,x-r*sign,y+r],unit*.015,a)
   }
  }else if(game==='wave'){
   for(let j=0;j<12;j++){
    const a=[]
    for(let i=0;i<=128;i++){
     const x=i/128
     a.push(w*x,h*(.78+j*.018+.09*Math.sin(x*9-beat*1.52+j*.16)+.035*Math.sin(x*18-3*t)))
    }
    line(a,j===0?4:1.6,.68-j*.045)
   }
  }else if(game==='clap'){
   for(let i=0;i<48;i++){
    const a=i/48*tau,u=frac(beat+i%3*.1)
    const x=w*.72*Math.cos(a),y=h*.72*Math.sin(a)
    line([w/2+x*(.46+.47*u),h/2+y*(.46+.47*u),w/2+x*(.68+.54*u),h/2+y*(.68+.54*u)],2+i%4,.54*(1-u))
   }
  }else if(game==='heart'){
   for(const [x,y,z] of scatter.slice(0,48)){
    const r=(.012+.036*z)*unit*(1+.14*pulse)
    c.save();c.translate(x*w+Math.sin(t+z*14)*w*.024,frac(y-t*.047*(1+z))*h)
    c.scale(r,r);c.globalAlpha=.13+z*.37;c.beginPath();c.moveTo(0,.84)
    c.bezierCurveTo(-1.9,-.6,-.65,-1.45,0,-.55);c.bezierCurveTo(.65,-1.45,1.9,-.6,0,.84);c.fill();c.restore()
   }
  }else{
   for(const [x,y,z] of scatter.slice(0,34)){
    const r=unit*(.01+.045*z),pos=Math.min(t,1.25)
    c.save();c.translate(x*w,frac(y+pos*.11)*h);c.rotate(z*12+pos*.55)
    for(let j=0;j<6;j++){
     c.rotate(tau/6)
     line([0,0,r,0],1.6,.22+z*.4)
     line([r*.55,-r*.19,r*.75,0,r*.55,r*.19],1.3,.35)
    }
    c.restore()
   }
   for(let i=0;i<4;i++){
    const u=frac(t*.16+i/4)
    line([0,h*u,w,h*u],1,.08)
   }
  }
  c.globalAlpha=1
 }
 return {draw,reset(){key='';canvas.width=canvas.height=1}}
}
