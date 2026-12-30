import { StageThemes } from './stage-themes.js'
import { DrawReport } from './draw-report.js'
import { $, downloadTemp } from './stage-tools.js'
import { installScenery } from './draw-scenery.js'

// Render the current roster, the group photo and the final report.
export function createDrawLayout({night,resources,identity,projection,host,esc,nameOf}){
 function lights(){
  if(!night.classic){$('fir').innerHTML=host.phase==='home'?StageThemes.art(night.theme):'';return}
  $('fir').innerHTML=Array.from({length:34},(_,i)=>{let y=20+Math.random()*65;return '<i class="light" style="top:'+y+'%;left:'+(48+(Math.random()-.5)*y)+'%;animation-delay:-'+Math.random()*4+'s"></i>'}).join('')}
 function ball(i,w,x,y,label=true,roster=host.people){let p=roster[i],b=document.createElement('div');b.className='ball';b.title=p.name;b.style.cssText='width:'+w+';left:'+x+'%;top:'+y+'%;--c:'+['#e91c38','#008972','#3665bf','#bf2878','#bf6007'][i%5];b.innerHTML=(p.pic?'<img src="'+p.pic+'">':'<strong>'+esc(p.name[0].toUpperCase())+'</strong>')+(label?'<b><span>'+esc(p.name)+'</span></b>':'');return b}
 function mountBalls(ids,mount,roster){if(!ids.length)return
  if(!night.classic){
   const cols=Math.ceil(Math.sqrt(ids.length)),rows=Math.ceil(ids.length/cols)
   const size=Math.min(23,66/cols,51/rows)
   ids.forEach((i,j)=>{
    const row=Math.floor(j/cols),count=Math.min(cols,ids.length-row*cols)
    const x=50+(j%cols-(count-1)/2)*Math.min(38,96/cols)
    const y=48+(row-(rows-1)/2)*Math.min(35,91/rows)
    const node=ball(i,size+'%',x,y,true,roster)
    node.id=(mount===$('fir')?'b':'photoBall')+i
    node.querySelector('b').style.maxWidth=(90/cols/size*100)+'%'
    mount.append(node)
   })
   resources.frame(()=>fitBallNames(mount))
   return
  }
  let n=ids.length,rows=n<=2?1:n<=5?2:n<=9?3:n<=14?4:n<=20?5:6,counts=Array.from({length:rows},(_,j)=>j+2)
 while(counts.reduce((a,b)=>a+b)>n){for(let j=0;j<rows&&counts.reduce((a,b)=>a+b)>n;j++)if(counts[j]>1)counts[j]--}
 let k=0;counts.forEach((c,j)=>{let y=rows===1?53:29+j*49/(rows-1),step=Math.min(31,(y+7)/c);for(let l=0;l<c;l++){let i=ids[k++],b=ball(i,Math.min(17,45/rows,step*.74)+'%',50+(l-(c-1)/2)*step,y,true,roster);b.id=(mount===$('fir')?'b':'photoBall')+i;b.querySelector('b').style.maxWidth=(step/Math.min(17,45/rows,step*.74)*98)+'%';mount.append(b)}})
  resources.frame(()=>fitBallNames(mount))
 }
 function fitBallNames(mount){
  for(const name of mount.querySelectorAll('.ball b span')){
   name.style.transform=''
   const box=name.parentElement
   if(box.clientWidth>8&&name.offsetWidth>box.clientWidth-6)name.style.transform='scaleX('+Math.min(1,(box.clientWidth-6)/name.offsetWidth)+')'
  }
 }
 resources.listen(window,'resize',()=>{fitBallNames($('fir'));fitBallNames($('allTree'))})
 function drawHistory(){
  return DrawReport.create({list:host.order.map(id=>host.people[id]),classic:night.classic,wishes:night.theme.wishes,
   title:identity.eventName+identity.yearSuffix(),fileLabel:identity.fileLabel,suffix:identity.yearSuffix('-'),download:downloadTemp})
 }
 function report(auto){
 $('tree').hidden=$('result').hidden=true;$('summary').hidden=false;$('summary').innerHTML='<h2>Il filo dei regali</h2><p>Ogni freccia va da chi dona a chi riceve.</p><div id="map"></div><footer><button class="primary" id="again">Torna all’inizio</button><button class="link" id="savePNG">Scarica PNG ↓</button><button class="link" id="save">Elenco TXT ↓</button></footer>';if(!night.classic){
  $('summary').querySelector('h2').textContent='Ordine di estrazione'
  $('summary').querySelector('p').textContent=identity.eventName
  $('map').className='drawList'
  $('map').innerHTML=host.order.map((id,i)=>'<div><strong>'+(i+1)+'</strong>'+nameOf(id)+'</div>').join('')
 }
  if(host.demo)$('again').textContent='Esci dalla demo'
  $('again').onclick=()=>projection()?.requestReset()
  $('save').onclick=()=>drawHistory().text()
  plot()
  $('savePNG').onclick=()=>drawHistory().png()
  if(auto&&!host.demo)drawHistory().png()
 }
 function plot(){
  if(!night.classic)return
  const m=$('map'),w=m.clientWidth,h=m.clientHeight
  if(!w||!h)return
  const {points,links,d,gap,dy}=DrawReport.layoutGifts(host.order.length,w,h)
  m.style.setProperty('--label-width',Math.floor(gap*.9)+'px')
  const size=Math.min(1,gap/155,dy/95)
  const paths=links.map(({path,arrow:[x,y,angle]})=>
   '<path d="'+path+'" stroke="#ff374b" stroke-width="'+Math.max(2,4*size)+'" fill="none" stroke-linejoin="round"/>'+
   '<path fill="#ff6372" d="M-9 -10L11 0 -9 10Z" transform="translate('+x+' '+y+') rotate('+angle+') scale('+size+')"/>'
  ).join('')
  m.innerHTML='<svg aria-hidden="true">'+paths+'</svg>'
  points.forEach(([x,y],j)=>{
   const item=ball(host.order[j],d+'px',100*x/w,100*y/h)
   const from=host.people[host.order[j]].name,to=host.people[host.order[DrawReport.next(j,host.order.length)]].name
   item.title=from+' regala a '+to
   item.setAttribute('role','img');item.setAttribute('aria-label',item.title)
   m.append(item)
  })
 }

 function fitLabels(){
  const fit=(el,limit)=>{
   if(!el||!el.offsetWidth)return
   el.style.fontSize=''
   const width=el.offsetWidth
   const size=parseFloat(getComputedStyle(el).fontSize)
   if(el.scrollWidth>width)el.style.fontSize=Math.max(12,Math.floor(size*width*limit/el.scrollWidth))+'px'
  }
  if(!$('result').hidden)fit($('result').querySelector('h1'),.98)
  if(host.phase==='ready'&&!$('head').hidden){
   const h=$('head').querySelector('h1')
   h.style.fontSize=''
   const size=parseFloat(getComputedStyle(h).fontSize)
   const c=document.createElement('canvas').getContext('2d')
   c.font='bold italic '+size+'px Georgia'
   const room=innerWidth>innerHeight?Math.max(innerWidth*.36,2*document.querySelector('nav').getBoundingClientRect().left-innerWidth-16):innerWidth*.94
   h.style.fontSize=Math.min(size,size*room/c.measureText(h.textContent).width)+'px'
  }
 }
 resources.observe(fitLabels,[$('result'),{childList:true,subtree:true}],
  [document.body,{attributes:true,attributeFilter:['class']}])
 const scenery=installScenery({resources,fitLabels,plot,get phase(){return host.phase}})
 function convoy(absent){
  const c=$('convoy'),trail=$('trail')
  trail.replaceChildren();c.hidden=!absent.length
  groupBox.classList.toggle('travel',!!absent.length)
  groupBox.classList.toggle('crowded',absent.length>10)
  if(!absent.length)return
  trail.style.setProperty('--cols',absent.length>10?Math.ceil(absent.length/2):absent.length)
  absent.forEach((p,i)=>{let b=ball(i,'',0,0,true,absent);b.title=p.name;trail.append(b)})
 }
 let photoTimer,photoFocus
 const groupBox=$('group'),allTreeEl=$('allTree')
 function hintPhoto(){groupBox.classList.remove('quiet');photoTimer?.();photoTimer=resources.timeout(()=>groupBox.classList.add('quiet'),2200)}
 function openPhoto(){
 if(host.karaoke.singing||host.busy||!groupBox.hidden||host.phase==='stage')return
 let roster=host.phase==='home'?host.editor.draft.filter(p=>p.name.trim()):host.roster
 if(!roster.length){host.editor.openList();$('err').textContent='Aggiungi i partecipanti e premi Foto di gruppo.';return}
 host.pauseTurn();if(night.classic){convoy(roster.filter(p=>p.present===false));roster=roster.filter(p=>p.present!==false)}photoFocus=document.activeElement;
 allTreeEl.style.backgroundImage=getComputedStyle($('fir')).backgroundImage
 allTreeEl.replaceChildren()
 for(let i=0;i<42;i++){let el=document.createElement('i'),y=22+Math.random()*60;el.className='light';el.style.cssText='top:'+y+'%;left:'+(48+(Math.random()-.5)*y)+'%;animation-delay:-'+Math.random()*4+'s';allTreeEl.append(el)}
 if(roster.length)mountBalls(roster.map((p,i)=>i),allTreeEl,roster)
 groupBox.hidden=false;document.body.classList.add('photograph');$('leavePhoto').focus({preventScroll:true});hintPhoto()
 }
 function closePhoto(){photoTimer?.();document.body.classList.remove('photograph');groupBox.hidden=true;allTreeEl.replaceChildren();photoFocus?.focus({preventScroll:true});host.schedule()}
 $('previewPhoto').onclick=()=>{if(!host.editor.appendNames()||!host.editor.validNames())return;if(!host.editor.draft.length||host.editor.draft.some(p=>!p.name.trim())){$('err').textContent='Inserisci i nomi per la foto.';return}$('setup').close();openPhoto()}
 $('photoSign').onclick=$('photoQuick').onclick=openPhoto
 $('leavePhoto').onclick=closePhoto;groupBox.onpointermove=hintPhoto;groupBox.onpointerdown=hintPhoto
 return Object.freeze({ball,lights,fitLabels,mountBalls,report,scenery,groupBox,closePhoto})
}
