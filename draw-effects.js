import { $, check, choose } from './stage-tools.js'

export function createDrawEffects({resources,pref,savePrefs,sound,host}){
 const {bell,noise,playBlast}=sound
 let power=0,side=1,drag=null,lastX=0,lastTime=0,chargeId,chargeStart=0
 let resumeTarget
 const {draw,blocked:drawBlocked,playIntro,activate}=host
 const wait=ms=>new Promise(resolve=>resources.timeout(resolve,ms))
 let wanderId,nutLast='',pressure=0,pointer=null,prevX=0,prevY=0,lastTick=0
 const bottleEl=$('bottle'),gunEl=$('weapon'),nutEl=$('nut')
 $('quips').value=pref.quips??['Uè! È un albero di Natale, mica il poligono!','Stavo dormendo, {nome}!','Qua ci abito io, compare!','Il torrone sì, le mie nocciole no!','Con tutta la montagna, proprio casa mia?','E mo’ chi me li rimette a posto i rami?','Piano, che ho appena messo a letto i pinoli!'].join('\n')
 $('quips').oninput=()=>{pref.quips=$('quips').value;savePrefs()}
 function effectsOff(){resumeTarget=null;wanderId?.();pressure=0;pointer=null;gunEl.hidden=bottleEl.hidden=nutEl.hidden=true;document.body.classList.remove('gunning');$('plug').style.visibility='';bottleEl.style.transform='';gunEl.style.transition='';gunEl.style.transform='';for(let el of [gunEl,bottleEl])el.getAnimations().forEach(a=>a.cancel())}
 function hunt(){
 gunEl.hidden=false;document.body.classList.add('gunning');let a=document.createElement('i');a.id='target';$('tree').append(a);$('tree').onclick=fireGun
 resumeTarget=wander
 function wander(){wanderId?.();if(drawBlocked()||host.busy||host.phase!=='ready'||host.method!=='shot')return
 let y=23+Math.random()*55,x=50+(Math.random()-.5)*y*.86,r=$('tree').getBoundingClientRect(),duration=400+Math.random()*550
 a.style.transitionDuration=duration+'ms';a.style.top=y+'%';a.style.left=x+'%';gunEl.style.transition='transform '+duration+'ms ease-in-out'
 let angle=Math.atan2(r.x+r.width*x/100-innerWidth*(innerWidth>innerHeight?.87:.94),innerHeight*1.05-r.y-r.height*y/100)*180/Math.PI
 gunEl.style.transform='rotate('+angle+'deg)';wanderId=resources.timeout(wander,duration+60)}wander()}
 function fly(r){for(let i=0;i<14;i++){let b=document.createElement('div'),sign=i%2?1:-1;b.className='birdie';b.style.left=(r.x+r.width*(.27+Math.random()*.46))+'px';b.style.top=(r.y+r.height*(.26+Math.random()*.4))+'px'
 b.innerHTML='<svg viewBox="0 0 100 52"><path fill="#101934" stroke="#859abe" stroke-width="1" d="M1 4Q31 3 49 27Q68 1 99 5Q67 17 56 40L60 50L48 45L39 49L43 38Q30 15 1 4"/></svg>';document.body.append(b)
 let h=12+Math.random()*58;b.animate([{transform:'scale(.2)'},{transform:'translate('+sign*11+'vw,-12vh) scale(1)',offset:.32},{transform:'translate('+sign*76+'vw,-'+h+'vh) scale(.53)'}],{duration:1100+Math.random()*950,delay:i*39,fill:'both'}).onfinish=()=>b.remove()}}
 function fireGun(){return playIntro('shot',shotEffect)}
 async function shotEffect(attempt){
 wanderId?.()
 let cross=$('target'),r=cross.getBoundingClientRect();side=r.left<innerWidth*.5?-1:1;power=.82;cross.remove()
 gunEl.style.transform=getComputedStyle(gunEl).transform;gunEl.style.transition='none';playBlast()
 $('flash').animate([{opacity:1,scale:.6},{opacity:.75,scale:1.55},{opacity:0,scale:2}],190)
 gunEl.animate([{translate:'-50% 0'},{translate:'-50% 7vh',offset:.17},{translate:'-50% 3vh',offset:.5},{translate:'-50% 60vh'}],{duration:720,fill:'forwards'})
 $('fir').animate([{rotate:'0deg'},{rotate:'-4deg'},{rotate:'3deg'},{rotate:'0deg'}],530)
 if(check('birds'))fly($('tree').getBoundingClientRect())
 await wait(370)
 if(attempt.cancelled)return
 let lines=$('quips').value.split('\n').map(l=>l.trim()).filter(Boolean)
 if(check('squirrel')){nutLast=choose(lines,nutLast);$('nutText').hidden=!nutLast;$('nutText').textContent=(nutLast||'').replaceAll('{nome}',()=>host.lastName||'amico');nutEl.hidden=false;await wait(2650)}else await wait(490)
 }
 function pump(add){if(host.method!=='cork'||host.phase!=='ready'||host.busy||drawBlocked())return
 pressure=Math.min(100,pressure+add);$('bar').style.width=pressure+'%';$('pressureNum').textContent=Math.round(pressure)+'%'
 bottleEl.getAnimations().forEach(a=>{if(!a.animationName)a.cancel()})
 bottleEl.animate([{rotate:'0deg'},{rotate:(Math.random()<.5?1:-1)*(6+pressure*.08)+'deg'},{rotate:'0deg'}],180)
 if(performance.now()-lastTick>110&&check('chimes')){lastTick=performance.now();bell(240+pressure*5,.13)}
 if(pressure>=100)playIntro('cork',uncork)}
 bottleEl.onpointerdown=e=>{if(host.busy)return;pointer=e.pointerId;bottleEl.setPointerCapture(pointer);prevX=e.clientX;prevY=e.clientY}
 bottleEl.onpointermove=e=>{if(pointer!==e.pointerId||host.busy)return;let dist=Math.hypot(e.clientX-prevX,e.clientY-prevY);prevX=e.clientX;prevY=e.clientY;pump(Math.min(12,dist*100/Math.max(440,innerWidth*.55)))}
 bottleEl.onpointercancel=bottleEl.onpointerup=()=>pointer=null
 async function uncork(){pointer=null;power=1;side=1;noise(true)
 let r=$('plug').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=$('tree').getBoundingClientRect(),dx=t.left+t.width*(.4+Math.random()*.24)-x,dy=t.top+t.height*(.3+Math.random()*.28)-y
 $('plug').style.visibility='hidden';let p=$('missile');p.className='cork';p.style.left=x+'px';p.style.top=y+'px';p.hidden=false
 for(let i=0;i<45;i++){let b=document.createElement('i');b.className='fizz';b.style.left=x+'px';b.style.top=y+'px';document.body.append(b);let vx=3+Math.random()*17,vy=10+Math.random()*24;b.animate([{opacity:1},{transform:'translate('+vx*.6+'vw,-'+vy+'vh)',offset:.6},{transform:'translate('+vx+'vw,-'+vy*.7+'vh)',opacity:0}],450+Math.random()*600).onfinish=()=>b.remove()}
 bottleEl.animate([{translate:'-50% 0'},{translate:'-72% 3vh'},{translate:'-50% 0'}],440)
 await p.animate(Array.from({length:25},(_,j)=>{let u=j/24;return {transform:'translate('+dx*u+'px,'+(dy*u-innerHeight*.51*u*(1-u))+'px) rotate('+u*600+'deg)'}}),690).finished
 p.hidden=true}
 $('tree').onpointerdown=e=>{if(drawBlocked()||host.method!=='shake'||host.phase!=='ready'||host.busy||!check('motion'))return;$('tree').setPointerCapture(e.pointerId);drag=lastX=e.clientX;lastTime=performance.now();power=0}
 $('tree').onpointermove=e=>{if(drag===null||host.busy)return;let dx=e.clientX-lastX,t=performance.now(),speed=Math.abs(dx)/Math.max(8,t-lastTime);lastX=e.clientX;lastTime=t;if(dx)side=Math.sign(dx);power=Math.min(1,power+Math.abs(dx)*(1+Math.min(speed,3)*.65)/Math.max(240,$('tree').clientWidth*.68));$('bar').style.width=power*100+'%';$('fir').style.transform='rotate('+Math.max(-12,Math.min(12,(e.clientX-drag)/9))+'deg)';let balls=[...$('fir').querySelectorAll('.ball')];balls.forEach(b=>b.classList.remove('lit'));balls[Math.min(balls.length-1,Math.floor(power*balls.length*3)%balls.length)].classList.add('lit')}
 function resetDrag(){drag=null;$('fir').style.transform='';$('fir').querySelectorAll('.lit').forEach(b=>b.classList.remove('lit'))}
 $('tree').onpointerup=e=>{if(drag===null)return;let go=Math.abs(e.clientX-drag)>15||power>.1;resetDrag();if(go)draw()}
 $('tree').onpointercancel=resetDrag
 function cancelCharge(){chargeId?.();chargeStart=0;if(host.method==='snowball'&&$('bar'))$('bar').style.width='0'}
 function charge(){if(host.busy||host.phase!=='ready'||chargeStart||drawBlocked())return;chargeStart=performance.now();function pulse(){if(!chargeStart)return;power=.12+.88*Math.abs(Math.sin((performance.now()-chargeStart)/850));$('bar').style.width=power*100+'%';$('prop').style.transform='scale('+(1+power*.32)+') rotate('+(-12*power)+'deg)';chargeId=resources.frame(pulse)}pulse()}
 function release(){if(!chargeStart)return;cancelCharge();activate()}
 async function snowballEffect(attempt){
  let from=$('prop').getBoundingClientRect(),to=$('tree').getBoundingClientRect(),sx=from.x+from.width/2,sy=from.y+from.height/2
  let x=to.x+to.width*(.29+power*.4),y=to.y+to.height*(.78-power*.51)
  let p=$('missile');p.className='flurry';p.style.left=sx+'px';p.style.top=sy+'px';p.hidden=false;$('prop').hidden=true
  let frames=Array.from({length:41},(_,i)=>{let u=i/40;return {transform:'translate(-50%,-50%) translate('+(x-sx)*u+'px,'+((y-sy)*u-innerHeight*.83*u*(1-u))+'px) rotate('+u*540+'deg) scale('+(1.15-.73*u)+')'}})
  await p.animate(frames,{duration:950-340*power}).finished
  p.hidden=true
  if(attempt.cancelled)return
  snowImpact(x,y);if(check('chimes'))bell(184,.28)
 }
 function snowImpact(x,y){
  for(let j=0;j<52;j++){
   let b=document.createElement('i');b.className='fizz';b.style.cssText='left:'+x+'px;top:'+y+'px;background:white'
   document.body.append(b);let dx=Math.random()*240-120,dy=Math.random()*200-150
   b.animate([{opacity:1},{translate:dx+'px '+dy+'px',offset:.65},{translate:dx*1.3+'px '+(dy+65)+'px',opacity:0}],450+Math.random()*600).onfinish=()=>b.remove()
  }
 }
 function bind(btnEl){
 if(host.method==='shot')hunt()
 if(host.method==='cork'){bottleEl.hidden=false;$('tree').onclick=()=>pump(17);btnEl.title='Trascina la bottiglia avanti e indietro oppure premi più volte'}
 if(host.method==='snowball'){btnEl.onclick=e=>{if(e.detail===0)activate()};btnEl.onpointerdown=e=>{btnEl.setPointerCapture(e.pointerId);charge()};btnEl.onpointerup=release;btnEl.onpointercancel=cancelCharge;$('prop').className='flurry';$('prop').textContent='❄';$('prop').hidden=false}
 }
 function pause(){
  cancelCharge()
  resetDrag()
  wanderId?.()
  pointer=null
 }
 function reset(){
  pause()
  effectsOff()
  power=0
  side=1
  $('prop').style.transform=''
  $('target')?.remove()
  $('prop').hidden=$('missile').hidden=true
  $('tree').onclick=null
 }
 resources.listen(window,'blur',()=>{cancelCharge();resetDrag()})
 return Object.freeze({
  bind,pause,reset,cancelCharge,resetDrag,charge,release,resume:()=>resumeTarget?.(),
  get power(){return power},get side(){return side},
  shoot:fireGun,pump:()=>pump(17),snowball:()=>playIntro('snowball',snowballEffect)
 })
}
