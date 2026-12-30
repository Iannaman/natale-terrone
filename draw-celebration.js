import { $, check, choose } from './stage-tools.js'

export function createCelebration({resources,pos,active,pair}){
 let custom={},lastActor=-1,lastLine='',cancelBurst,revision=0
 function face(el,i){el.style.backgroundImage=custom[i]?'url("'+custom[i]+'")':'';el.style.backgroundPosition=custom[i]?'center':pos(i);el.style.backgroundSize=custom[i]?'contain':'';el.style.backgroundRepeat='no-repeat'}
 let serial=6
 const rosterIDs=new Set()
 $('extras').onchange=async()=>{
 const ticket=revision
 let files=[...$('extras').files];$('extras').value='';let skipped=0
 for(let f of files){
 if(resources.closed||ticket!==revision)return
 let img=new Image(),url=resources.url(f);img.src=url
 try{await img.decode()}catch{resources.revoke(url);skipped++;continue}
 if(resources.closed||ticket!==revision){resources.revoke(url);return}
 let id=serial++,label=document.createElement('label'),chk=document.createElement('input'),txt=document.createElement('span'),del=document.createElement('button')
 txt.textContent=f.name;label.title=f.name;chk.type='checkbox';chk.checked=true;chk.id='guest'+id;del.textContent='×';del.title='Rimuovi '+f.name
 img.loading='lazy';label.append(chk,img,txt,del);$('roster').append(label);custom[id]=url;rosterIDs.add(id)
 chk.onchange=()=>{if(active()&&lastActor===id)visual()}
 del.onclick=e=>{e.preventDefault();label.remove();rosterIDs.delete(id);delete custom[id];resources.revoke(url);$('howMany').textContent=rosterIDs.size;if(active()&&lastActor===id)visual()}
 $('howMany').textContent=rosterIDs.size}
 $('fileStatus').textContent=skipped?skipped+' immagini non leggibili. Prova JPG, PNG o WebP.':''}
 $('clearMedia').onclick=()=>{if(!confirm("Rimuovere i file audio e tutti gli ospiti caricati?"))return;revision++;$('song').value='';$('song').onchange();$('removeTrack').click();for(let i of rosterIDs)resources.revoke(custom[i]);rosterIDs.clear();custom={};$('roster').replaceChildren();$('howMany').textContent='0';$('fileStatus').textContent='';if(active())visual()}
 function visual(){
 const {giver,receiver}=pair()
 $('neon').hidden=!check('sign');$('town').hidden=!check('village');let a=[0,1,2,3,4,5,...rosterIDs].filter(i=>check('guest'+i));lastActor=choose(a,lastActor);$('guest').hidden=!check('characters')||lastActor===null;if(!$('guest').hidden){face($('actor'),lastActor);let lines=$('phrases').value.split('\n').map(l=>l.trim()).filter(Boolean);lastLine=choose(lines,lastLine);$('bubble').hidden=!check('speech')||!lastLine;let msg=(lastLine||'').replaceAll('{dona}',()=>giver).replaceAll('{riceve}',()=>receiver);$('bubble').textContent=msg;$('bubble').style.maxHeight='none';$('bubble').style.overflow='visible';$('bubble').style.fontSize='';let size=parseFloat(getComputedStyle($('bubble')).fontSize);while($('bubble').offsetHeight>innerHeight*.19&&size>12)$('bubble').style.fontSize=--size+'px';if($('bubble').offsetHeight>innerHeight*.21){$('bubble').style.maxHeight='21vh';$('bubble').style.overflow='auto';$('bubble').style.pointerEvents='auto'}}
 stop()
 $('spark').hidden=!check('confetti')
 if(!$('spark').hidden)burst()
 }
 function stop(){cancelBurst?.();cancelBurst=null}
 const colors=['#ff2255','#ffd651','#00ffd0','#ff70eb','#8bdfff','#fff']
 for(let pts of [[[7,48],[18,34],[26,52]],[[9,54],[24,54]],[[8,64],[25,64]],[[23,58],[31,48],[38,58]],[[28,62],[38,62]],[[65,58],[73,48],[80,57]],[[72,51],[81.5,35],[92,47]],[[76,54],[91,54]],[[75,64],[91,64]]]){
 for(let j=1;j<pts.length;j++){let [x,y]=pts[j-1],[u,v]=pts[j],n=Math.ceil(Math.hypot(u-x,(v-y)*.57));for(let l=0;l<n;l++){let el=document.createElement('i');el.style.cssText='left:'+(x+(u-x)*l/n)+'%;top:'+(y+(v-y)*l/n+Math.sin(l/n*Math.PI)*.8)+'%;color:'+colors[l%6]+';animation-delay:-'+l*.19+'s';$('town').append(el)}}}
 function burst(){let w=$('spark').width=innerWidth,h=$('spark').height=innerHeight,c=$('spark').getContext('2d'),start=performance.now(),bits=Array.from({length:240},(_,j)=>[j%2?w:0,h*.92,(j%2?-1:1)*(.06+Math.random()*.5)*w,-h*(.5+Math.random()*1.25),Math.random()*.65,colors[j%6],3+Math.random()*6])
 function frame(t){c.clearRect(0,0,w,h);for(let [x,y,dx,dy,delay,color,r] of bits){let s=(t-start)/1000-delay;if(s<0)continue;c.save();c.translate(x+s*dx,y+s*dy+.65*h*s*s);c.rotate(s*r);c.fillStyle=color;c.fillRect(-r/2,-r,r*Math.sin(s*9),2*r);c.restore()}if(t-start<4100)cancelBurst=resources.frame(frame)}cancelBurst=resources.frame(frame)}
 function decoratePines(){for(let flip of [false,true])for(let row=0;row<8;row++){let n=4+row,y=6.5+row*9.5,width=3.7+row*.88
 for(let j=0;j<n;j++){let i=document.createElement('i'),f=j/(n-1),x=.45+f*width;i.className='pine';i.style.cssText='left:'+(flip?99.6-x:x)+'%;top:'+(y+(flip?1.5:0)+Math.sin(f*Math.PI*.85)*3-f*1.2)+'%;color:'+colors[(j+row*3)%6]+';animation-delay:-'+(.19*j+row*.22)+'s';$('town').append(i)}}}
 decoratePines()
 return Object.freeze({visual,stop})
}
