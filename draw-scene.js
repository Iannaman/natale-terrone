import { DrawSession, Nights, StageThemes } from './runtime-services.js'
import { ApplauseMeter } from './applause-meter.js'
import { DrawReport } from './draw-report.js'
import { $, check, downloadTemp, choose, pick } from './stage-tools.js'
import { createEventBrand } from './event-brand.js'
import { createBackingPlayer } from './backing-player.js'
import { createRosterEditor } from './roster-editor.js'
import { installScenery } from './draw-scenery.js'
import { createKaraoke } from './karaoke.js'

// Home scene, drawing and roster lifecycle for one event.
export async function createDrawScene(night,peers){
 const icon=d=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>',gift=!night.classic?icon('M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'):icon('M3 8h18v4H3z M5 12v9h14v-9M12 8v13M12 8C1 8 6 -4 12 8C18 -4 23 8 12 8'),cam=icon('M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')
 let people=[],order=[],demo=false,busy=false,phase='home',audio,on=true,stock=['Danilo','Alessandra','Laura','Federica','Matteo','Chiara','Marco','Lucia','Vincenzo','Salvo','Angela','Peppe','Carmela','Antonio','Giulia','Marta','Fabio','Sara','Luca','Anna'],drag=null
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),nameOf=i=>esc(people[i].name),wait=t=>new Promise(r=>setTimeout(r,t))
 const switches={birds:'Stormo di uccelli',squirrel:'Scoiattolo',motion:'Scossa interattiva',chimes:'Suoni del sorteggio',winter:'Neve',twinkle:'Luci sull’albero',party:'Festa dopo ogni regalo',automatic:'Avvio automatico dopo 3 s',sign:'Scritta neon',music:'Audio della festa',village:'Luci del villaggio',confetti:'Coriandoli e scintille',characters:'Personaggi casuali',speech:'Fumetti'}
 const defaultSong=night.theme.music,defaultGift='music/e-bellissimo.mp3'
 let pref={},custom={},clip=defaultGift,voice=null,notes=[],timer,token=0,lastActor=-1,lastLine='',power=0,side=1,lastX=0,lastTime=0
 const configKey='torroni-preferenze'
 try{const v=JSON.parse(night.nt.memory.getItem(configKey));if(v&&typeof v==='object'&&!Array.isArray(v))pref=v}catch{}
 const identity=await createEventBrand(night,Object.freeze({
  get phase(){return phase}
 }))

 if(pref.lines!==undefined)$('phrases').value=pref.lines
 function savePrefs(){pref.lines=$('phrases').value;try{night.nt.memory.setItem(configKey,JSON.stringify(pref))}catch{}}
 function checkbox(box,k,title,extra=''){let label=document.createElement('label');label.innerHTML='<input type="checkbox" id="'+k+'">'+extra+title;box.append(label);$(k).checked=pref[k]??true;$(k).onchange=()=>{pref[k]=check(k);savePrefs();sync()}}
 for(let [k,v] of Object.entries(switches))checkbox($('opts'),k,v)
 const pos=i=>(i%3)*50+'% '+Math.floor(i/3)*100+'%'
 ;['Renna','Elfo','Babbo Natale','Befana','Folletto','Guerriero'].forEach((v,i)=>checkbox($('cast'),'guest'+i,'<span id="label'+i+'">'+v+'</span>','<i class="portrait" style="background-position:'+pos(i)+'"></i>'))
 $('phrases').oninput=savePrefs
 $('gear').innerHTML=icon('M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M15 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0')
 $('gear').onclick=()=>{clearTimeout(timer);stopListening();$('settings').showModal()}
 $('settings').onclose=()=>{stopListening();stopMusic();schedule()}
 $('info').onclose=()=>schedule()
 function sync(){$('snow').hidden=!check('winter');document.body.classList.toggle('still',!check('twinkle'));if($('meter'))$('meter').hidden=method==='shake'&&!check('motion');if(!check('music'))stopMusic();if(phase==='pair')$('next').textContent=check('party')?'Regalo aperto!':afterLabel();if(phase==='celebrate'){if(!check('party')){endShow();phase='pair';$('next').textContent=afterLabel()}else visual()}}
 function stopMusic(){backingPlayer.mix(false);if(voice){backingPlayer.mixer.forget(voice);voice.pause();voice=null};notes.forEach(clearTimeout);notes=[];$('listen').textContent='▶ Prova audio'}
 function fanfare(){stopMusic();if(!on||!check('music'))return
 backingPlayer.mix(true);if(clip){voice=new Audio(clip);backingPlayer.mixer.link(voice,'fx');voice.onended=stopMusic;let current=voice;voice.play().catch(()=>{if(voice===current){$('giftInfo').textContent='Audio non disponibile. Uso la fanfara.';tune()}})}else tune()}
 function tune(){let seq=[523,659,784,1047,0,784,1047,1319,0,1568,1319,1047,1568];seq.forEach((f,i)=>{if(f)notes.push(setTimeout(()=>{if(on&&check('music')){bell(f,.8);bell(f/2,1.15)}},i*140))});notes.push(setTimeout(stopMusic,3000))}
 $('listen').onclick=()=>{if($('listen').textContent.includes('Ferma'))return stopMusic();if(!on||!check('music'))return alert('Attiva l’audio generale e l’audio della festa.');fanfare();$('listen').textContent='■ Ferma audio'}
 $('song').onchange=()=>{stopMusic();if(clip.startsWith("blob:"))URL.revokeObjectURL(clip);clip=$('song').files.length?URL.createObjectURL($('song').files[0]):defaultGift;$('giftInfo').textContent=$('song').files[0]?.name||'e-bellissimo.mp3'}
 $('resetGift').onclick=()=>{$('song').value='';$('song').onchange()}
 function face(el,i){el.style.backgroundImage=custom[i]?'url("'+custom[i]+'")':'';el.style.backgroundPosition=custom[i]?'center':pos(i);el.style.backgroundSize=custom[i]?'contain':'';el.style.backgroundRepeat='no-repeat'}
 const backingPlayer=createBackingPlayer(night,peers,Object.freeze({
  defaultSong, icon, savePrefs,
  get applause(){return applause},
  get karaoke(){return karaoke},
  get lowerShow(){return lowerShow},
  get on(){return on},
  get pref(){return pref}
 }))
 let serial=6
 const rosterIDs=new Set()
 $('extras').onchange=async()=>{
 let files=[...$('extras').files];$('extras').value='';let skipped=0
 for(let f of files){let img=new Image(),url=URL.createObjectURL(f);img.src=url
 try{await img.decode()}catch{URL.revokeObjectURL(url);skipped++;continue}
 let id=serial++,label=document.createElement('label'),chk=document.createElement('input'),txt=document.createElement('span'),del=document.createElement('button')
 txt.textContent=f.name;label.title=f.name;chk.type='checkbox';chk.checked=true;chk.id='guest'+id;del.textContent='×';del.title='Rimuovi '+f.name
 img.loading='lazy';label.append(chk,img,txt,del);$('roster').append(label);custom[id]=url;rosterIDs.add(id)
 chk.onchange=()=>{if(phase==='celebrate'&&lastActor===id)visual()}
 del.onclick=e=>{e.preventDefault();label.remove();rosterIDs.delete(id);delete custom[id];URL.revokeObjectURL(url);$('howMany').textContent=rosterIDs.size;if(phase==='celebrate'&&lastActor===id)visual()}
 $('howMany').textContent=rosterIDs.size}
 $('fileStatus').textContent=skipped?skipped+' immagini non leggibili. Prova JPG, PNG o WebP.':''}
 $('clearMedia').onclick=()=>{if(!confirm("Rimuovere i file audio e tutti gli ospiti caricati?"))return;$('song').value='';$('song').onchange();$('removeTrack').click();for(let i of rosterIDs)URL.revokeObjectURL(custom[i]);rosterIDs.clear();custom={};$('roster').replaceChildren();$('howMany').textContent='0';$('fileStatus').textContent='';if(phase==='celebrate')visual()}
 let wanderId=0,nutLast='',pressure=0,pointer=null,prevX=0,prevY=0,lastTick=0
 const bottleEl=$('bottle'),gunEl=$('weapon'),nutEl=$('nut')
 $('quips').value=pref.quips??['Uè! È un albero di Natale, mica il poligono!','Stavo dormendo, {nome}!','Qua ci abito io, compare!','Il torrone sì, le mie nocciole no!','Con tutta la montagna, proprio casa mia?','E mo’ chi me li rimette a posto i rami?','Piano, che ho appena messo a letto i pinoli!'].join('\n')
 $('quips').oninput=()=>{pref.quips=$('quips').value;savePrefs()}
 function effectsOff(){clearTimeout(wanderId);pressure=0;pointer=null;gunEl.hidden=bottleEl.hidden=nutEl.hidden=true;document.body.classList.remove('gunning');$('plug').style.visibility='';bottleEl.style.transform='';gunEl.style.transition='';gunEl.style.transform='';for(let el of [gunEl,bottleEl])el.getAnimations().forEach(a=>a.cancel())}
 function noise(pop=false){if(!on||!check('chimes')||!window.AudioContext)return;audio??=new AudioContext();audio.resume();let t=audio.currentTime
 let buf=audio.createBuffer(1,Math.floor(audio.sampleRate*.65),audio.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(audio.sampleRate*(pop?.022:.093)))
 let src=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain();src.buffer=buf;filter.type='lowpass';filter.frequency.setValueAtTime(pop?1800:6200,t);filter.frequency.exponentialRampToValueAtTime(190,t+.19);amp.gain.value=pop?.22:.48;src.connect(filter).connect(amp).connect(backingPlayer.mixer.effects(audio));src.start()
 let osc=audio.createOscillator(),v=audio.createGain();osc.frequency.setValueAtTime(pop?780:195,t);osc.frequency.exponentialRampToValueAtTime(pop?160:38,t+.13);v.gain.value=.29;v.gain.exponentialRampToValueAtTime(.0001,t+.32);osc.connect(v).connect(backingPlayer.mixer.effects(audio));osc.start();osc.stop(t+.34)}
 function hunt(){
 gunEl.hidden=false;document.body.classList.add('gunning');let a=document.createElement('i');a.id='target';$('tree').append(a);$('tree').onclick=fireGun
 function wander(){if(busy||phase!=='ready'||method!=='shot')return
 let y=23+Math.random()*55,x=50+(Math.random()-.5)*y*.86,r=$('tree').getBoundingClientRect(),duration=400+Math.random()*550
 a.style.transitionDuration=duration+'ms';a.style.top=y+'%';a.style.left=x+'%';gunEl.style.transition='transform '+duration+'ms ease-in-out'
 let angle=Math.atan2(r.x+r.width*x/100-innerWidth*(innerWidth>innerHeight?.87:.94),innerHeight*1.05-r.y-r.height*y/100)*180/Math.PI
 gunEl.style.transform='rotate('+angle+'deg)';wanderId=setTimeout(wander,duration+60)}wander()}
 function fly(r){for(let i=0;i<14;i++){let b=document.createElement('div'),sign=i%2?1:-1;b.className='birdie';b.style.left=(r.x+r.width*(.27+Math.random()*.46))+'px';b.style.top=(r.y+r.height*(.26+Math.random()*.4))+'px'
 b.innerHTML='<svg viewBox="0 0 100 52"><path fill="#101934" stroke="#859abe" stroke-width="1" d="M1 4Q31 3 49 27Q68 1 99 5Q67 17 56 40L60 50L48 45L39 49L43 38Q30 15 1 4"/></svg>';document.body.append(b)
 let h=12+Math.random()*58;b.animate([{transform:'scale(.2)'},{transform:'translate('+sign*11+'vw,-12vh) scale(1)',offset:.32},{transform:'translate('+sign*76+'vw,-'+h+'vh) scale(.53)'}],{duration:1100+Math.random()*950,delay:i*39,fill:'both'}).onfinish=()=>b.remove()}}
 // A blackout may interrupt an effect before a seat has been selected.
 // Once the draw is committed it must never be repeated.
 let activeIntro=null
 function drawBlocked(){
  return backingPlayer.mixer.black||peers.stage?.router?.pending||peers.director?.showDesk?.cover||!$('slidesView').hidden
 }
 async function playIntro(mode,animation){
  if(busy||phase!=='ready'||method!==mode||drawBlocked())return
  const attempt={cancelled:false}
  activeIntro=attempt
  busy=true;$('actions').hidden=true
  try{await animation(attempt)}
  catch(error){
   attempt.cancelled=true
   if(error?.name!=='AbortError')console.warn('Effetto interrotto',error)
  }finally{
   activeIntro=null
   busy=false
  }
  if(attempt.cancelled||drawBlocked())return turn(true)
  return draw()
 }
 function fireGun(){return playIntro('shot',shotEffect)}
 async function shotEffect(attempt){
 clearTimeout(wanderId)
 let cross=$('target'),r=cross.getBoundingClientRect();side=r.left<innerWidth*.5?-1:1;power=.82;cross.remove()
 gunEl.style.transform=getComputedStyle(gunEl).transform;gunEl.style.transition='none';playBlast()
 $('flash').animate([{opacity:1,scale:.6},{opacity:.75,scale:1.55},{opacity:0,scale:2}],190)
 gunEl.animate([{translate:'-50% 0'},{translate:'-50% 7vh',offset:.17},{translate:'-50% 3vh',offset:.5},{translate:'-50% 60vh'}],{duration:720,fill:'forwards'})
 $('fir').animate([{rotate:'0deg'},{rotate:'-4deg'},{rotate:'3deg'},{rotate:'0deg'}],530)
 if(check('birds'))fly($('tree').getBoundingClientRect())
 await wait(370)
 if(attempt.cancelled)return
 let lines=$('quips').value.split('\n').map(l=>l.trim()).filter(Boolean)
 if(check('squirrel')){nutLast=choose(lines,nutLast);$('nutText').hidden=!nutLast;$('nutText').textContent=(nutLast||'').replaceAll('{nome}',()=>order.length?people[order.at(-1)].name:'amico');nutEl.hidden=false;await wait(2650)}else await wait(490)
 }
 function pump(add){if(method!=='cork'||phase!=='ready'||busy||drawBlocked())return
 pressure=Math.min(100,pressure+add);$('bar').style.width=pressure+'%';$('pressureNum').textContent=Math.round(pressure)+'%'
 bottleEl.getAnimations().forEach(a=>{if(!a.animationName)a.cancel()})
 bottleEl.animate([{rotate:'0deg'},{rotate:(Math.random()<.5?1:-1)*(6+pressure*.08)+'deg'},{rotate:'0deg'}],180)
 if(performance.now()-lastTick>110&&check('chimes')){lastTick=performance.now();bell(240+pressure*5,.13)}
 if(pressure>=100)playIntro('cork',uncork)}
 bottleEl.onpointerdown=e=>{if(busy)return;pointer=e.pointerId;bottleEl.setPointerCapture(pointer);prevX=e.clientX;prevY=e.clientY}
 bottleEl.onpointermove=e=>{if(pointer!==e.pointerId||busy)return;let dist=Math.hypot(e.clientX-prevX,e.clientY-prevY);prevX=e.clientX;prevY=e.clientY;pump(Math.min(12,dist*100/Math.max(440,innerWidth*.55)))}
 bottleEl.onpointercancel=bottleEl.onpointerup=()=>pointer=null
 async function uncork(){pointer=null;power=1;side=1;noise(true)
 let r=$('plug').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=$('tree').getBoundingClientRect(),dx=t.left+t.width*(.4+Math.random()*.24)-x,dy=t.top+t.height*(.3+Math.random()*.28)-y
 $('plug').style.visibility='hidden';let p=$('missile');p.className='cork';p.style.left=x+'px';p.style.top=y+'px';p.hidden=false
 for(let i=0;i<45;i++){let b=document.createElement('i');b.className='fizz';b.style.left=x+'px';b.style.top=y+'px';document.body.append(b);let vx=3+Math.random()*17,vy=10+Math.random()*24;b.animate([{opacity:1},{transform:'translate('+vx*.6+'vw,-'+vy+'vh)',offset:.6},{transform:'translate('+vx+'vw,-'+vy*.7+'vh)',opacity:0}],450+Math.random()*600).onfinish=()=>b.remove()}
 bottleEl.animate([{translate:'-50% 0'},{translate:'-72% 3vh'},{translate:'-50% 0'}],440)
 await p.animate(Array.from({length:25},(_,j)=>{let u=j/24;return {transform:'translate('+dx*u+'px,'+(dy*u-innerHeight*.51*u*(1-u))+'px) rotate('+u*600+'deg)'}}),690).finished
 p.hidden=true}
 let giverId,receiverId,closing=false
 function afterLabel(){return closing?'Mostra il riepilogo':order.length===people.length?'Ultimo regalo':'Prossimo turno →'}
 function schedule(){
  clearTimeout(timer)
  const allowed=()=>phase==='pair'&&check('party')&&check('automatic')&&!drawBlocked()&&!karaoke.singing&&groupBox.hidden&&$('cinema').hidden&&!document.querySelector('dialog[open]')
  if(allowed())timer=setTimeout(()=>{if(allowed())celebrate()},3000)
 }
 function pair(g,r,final){giverId=g;receiverId=r;closing=final;phase='pair';$('next').textContent=check('party')?'Regalo aperto!':afterLabel();$('next').onclick=advance;karaoke.showSingBtn();checkpoint();schedule()}
 async function advance(){if(busy)return;if(phase==='pair'&&check('party'))return celebrate();clearTimeout(timer);endShow();if(closing)return recap();if(order.length<people.length)return turn()
 busy=true;$('next').disabled=true;closing=true
 await commitDraw('pair')
 busy=false;$('next').disabled=false
 let g=order.at(-1),r=order[0];$('result').querySelector('small').innerHTML='Ultimo regalo · '+nameOf(g)+' regala a';$('result').querySelector('h1').innerHTML=nameOf(r);$('result').querySelector('.ball').replaceWith(ball(r,'min(31vh,50vw)',50,31,false));if(check('chimes'))bell(1047);pair(g,r,true)}
 function celebrate(resuming=false){clearTimeout(timer);if(phase!=='pair'||!check('party'))return;phase='celebrate';document.body.classList.add('fest');$('show').hidden=false;$('next').textContent=afterLabel();checkpoint();visual();if(!resuming)fanfare()}
 function visual(){$('neon').hidden=!check('sign');$('town').hidden=!check('village');let a=[0,1,2,3,4,5,...rosterIDs].filter(i=>check('guest'+i));lastActor=choose(a,lastActor);$('guest').hidden=!check('characters')||lastActor===null;if(!$('guest').hidden){face($('actor'),lastActor);let lines=$('phrases').value.split('\n').map(l=>l.trim()).filter(Boolean);lastLine=choose(lines,lastLine);$('bubble').hidden=!check('speech')||!lastLine;let msg=(lastLine||'').replaceAll('{dona}',()=>people[giverId].name).replaceAll('{riceve}',()=>people[receiverId].name);$('bubble').textContent=msg;$('bubble').style.maxHeight='none';$('bubble').style.overflow='visible';$('bubble').style.fontSize='';let size=parseFloat(getComputedStyle($('bubble')).fontSize);while($('bubble').offsetHeight>innerHeight*.19&&size>12)$('bubble').style.fontSize=--size+'px';if($('bubble').offsetHeight>innerHeight*.21){$('bubble').style.maxHeight='21vh';$('bubble').style.overflow='auto';$('bubble').style.pointerEvents='auto'}}
 $('spark').hidden=!check('confetti');token++;if(!$('spark').hidden)burst(token)}
 function endShow(){karaoke.singBtn.hidden=true;document.body.classList.remove('fest');token++;$('show').hidden=$('town').hidden=$('spark').hidden=true;stopMusic()}
 const colors=['#ff2255','#ffd651','#00ffd0','#ff70eb','#8bdfff','#fff']
 for(let pts of [[[7,48],[18,34],[26,52]],[[9,54],[24,54]],[[8,64],[25,64]],[[23,58],[31,48],[38,58]],[[28,62],[38,62]],[[65,58],[73,48],[80,57]],[[72,51],[81.5,35],[92,47]],[[76,54],[91,54]],[[75,64],[91,64]]]){
 for(let j=1;j<pts.length;j++){let [x,y]=pts[j-1],[u,v]=pts[j],n=Math.ceil(Math.hypot(u-x,(v-y)*.57));for(let l=0;l<n;l++){let el=document.createElement('i');el.style.cssText='left:'+(x+(u-x)*l/n)+'%;top:'+(y+(v-y)*l/n+Math.sin(l/n*Math.PI)*.8)+'%;color:'+colors[l%6]+';animation-delay:-'+l*.19+'s';$('town').append(el)}}}
 function burst(id){let w=$('spark').width=innerWidth,h=$('spark').height=innerHeight,c=$('spark').getContext('2d'),start=performance.now(),bits=Array.from({length:240},(_,j)=>[j%2?w:0,h*.92,(j%2?-1:1)*(.06+Math.random()*.5)*w,-h*(.5+Math.random()*1.25),Math.random()*.65,colors[j%6],3+Math.random()*6])
 function frame(t){if(id!==token)return;c.clearRect(0,0,w,h);for(let [x,y,dx,dy,delay,color,r] of bits){let s=(t-start)/1000-delay;if(s<0)continue;c.save();c.translate(x+s*dx,y+s*dy+.65*h*s*s);c.rotate(s*r);c.fillStyle=color;c.fillRect(-r/2,-r,r*Math.sin(s*9),2*r);c.restore()}if(t-start<4100)requestAnimationFrame(frame)}requestAnimationFrame(frame)}

 $('full').innerHTML=icon('M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6')
 $('full').onclick=async()=>{try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}catch{alert('Premi F11 per lo schermo intero.')}}
 on=pref.sound!==false
 function speaker(){$('sound').innerHTML=icon('M3 9h4l5-4v14l-5-4H3z '+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6'));$('sound').title=on?'Disattiva audio generale':'Attiva audio generale';$('sound').setAttribute('aria-label',$('sound').title)}
 speaker()
 function bell(f,d=.5){if(!on||!window.AudioContext)return;audio??=new AudioContext();audio.resume();let a=audio.createOscillator(),v=audio.createGain();a.frequency.value=f;v.gain.value=.105;v.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d);a.connect(v).connect(backingPlayer.mixer.effects(audio));a.start();a.stop(audio.currentTime+d)}
 $('sound').onclick=()=>{on=!on;backingPlayer.mixer.apply();pref.sound=on;savePrefs();speaker();backingPlayer.playback();if(!on){stopMusic();blast.pause()}else bell(880)}
 $('help').onclick=()=>{stopListening();$('restart').hidden=busy||phase==='home';$('restart').textContent=demo?'Esci dalla demo':'Azzera sorteggio';$('info').showModal()}
 $('restart').onclick=()=>{$('info').close();peers.stage?.requestReset()}
 function lights(){
  if(!night.classic){$('fir').innerHTML=phase==='home'?StageThemes.art(night.theme):'';return}
  $('fir').innerHTML=Array.from({length:34},(_,i)=>{let y=20+Math.random()*65;return '<i class="light" style="top:'+y+'%;left:'+(48+(Math.random()-.5)*y)+'%;animation-delay:-'+Math.random()*4+'s"></i>'}).join('')}
 const {displayName,copyList,parseBook,bookJSON,validateGame}=DrawSession
 const drawState=DrawSession.create(night.nt,{
  read:step=>({rosterAll,order,demo,step:step||phase,method,closing}),
  warning:visible=>{$('saveWarning').hidden=!visible},
  retry:reason=>{
   const dialog=$('drawHold')
   $('holdReason').textContent=$('nightStatus').dataset.error==='true'?$('nightStatus').textContent:reason
   dialog.oncancel=event=>event.preventDefault()
   $('backupDraw').onclick=()=>downloadTemp(new Blob([Nights.backup(night.nt.row)],{type:'application/json'}),'Serata-'+night.nt.row.day+'-recupero.json')
   if(!dialog.open)dialog.showModal()
   return new Promise(resolve=>{
    $('retryDraw').disabled=false
    $('retryDraw').onclick=()=>{$('retryDraw').disabled=true;resolve()}
   })
  },
  saved:()=>{if($('drawHold').open)$('drawHold').close()}
 })
 const {checkpoint,commitDraw}=drawState
 function restoreGame(state){
  const {all,step,ids,lastPair}=drawState.restore(state)
  useRoster(all);demo=!!state.demo;order=ids;if(demo&&methods[state.method])selector.value=state.method
  if(!demo&&!rosterEditor.draft.length){rosterEditor.replace(copyList(rosterAll))}
  document.body.className='play'
  if(step==='end'){$('head').hidden=$('actions').hidden=true;return recap(false)}
  if(step==='ready'){
   const same=Object.hasOwn(methods,state.method)&&state.method!=='random'&&(selector.value==='random'||selector.value===state.method)
   if(same)method=state.method
   return turn(same)
  }
  const r=lastPair?order[0]:order.at(-1),g=lastPair?order.at(-1):order.at(-2)
  $('head').hidden=$('actions').hidden=true;$('shade').hidden=$('result').hidden=false
  lights()
  mountBalls(people.map((_,i)=>i).filter(i=>!order.includes(i)),$('fir'),people)
  $('result').innerHTML='<small></small><h1></h1><button class="primary" id="next"></button>'
  $('result').querySelector('small').textContent=g===undefined?'Comincia':(lastPair?'Ultimo regalo · ':'')+people[g].name+' regala a'
  $('result').querySelector('h1').textContent=people[r].name
  $('result').append(ball(r,'min(31vh,50vw)',50,31,false))
  if(!night.classic)return sequenceResult()
  if(g===undefined){phase='reveal';$('next').textContent='Prossimo turno';$('next').onclick=turn;return}
  pair(g,r,lastPair)
  if(step==='celebrate'&&check('party'))celebrate(true)
 }

 function home(){if(demo)selector.value=methods[pref.mode]?pref.mode:'random';cleanMode();$('saveWarning').hidden=true;drawState.clear();phase='home';demo=false;order=[];useRoster([]);endShow();clearTimeout(timer);document.body.className='';sync();$('summary').hidden=$('shade').hidden=$('result').hidden=true;$('head').hidden=$('actions').hidden=$('tree').hidden=false;lights()
 $('head').innerHTML='<h1></h1><small>Torroni Fuori Sede</small>';identity.showBrand()
 $('actions').innerHTML='<button class="primary" id="join">'+gift+' Inserisci partecipanti</button><button class="link" id="tryIt">'+icon('M7 4l12 8-12 8z')+'Modalità demo</button>'
 rosterEditor.homeCaption();$('join').onclick=rosterEditor.openList;$('tryIt').onclick=()=>peers.stage?.demoMenu()}
 const rosterEditor=createRosterEditor(night,Object.freeze({
  begin, cancelCharge, icon, identity, resetDrag,
  stopListening,
  get applause(){return applause},
  get bookJSON(){return bookJSON},
  get busy(){return busy},
  get cam(){return cam},
  get copyList(){return copyList},
  get demo(){return demo},
  get displayName(){return displayName},
  get gift(){return gift},
  get order(){return order},
  get parseBook(){return parseBook},
  get people(){return people},
  get phase(){return phase},
  get rosterAll(){return rosterAll}
 }),updateRoster)
 function updateRoster(updatedOrder,finishNow){
  useRoster(copyList(rosterEditor.draft));order=updatedOrder
  if(finishNow){
   cleanMode();if(!night.classic){$('head').hidden=$('actions').hidden=true;return recap()}$('head').hidden=$('actions').hidden=true;$('shade').hidden=$('result').hidden=false
   $('result').innerHTML='<small></small><h1></h1><button class="primary" id="next"></button>'
   $('result').append(ball(order[0],'min(31vh,50vw)',50,31,false))
   closing=false;advance()
  }else turn(true)
 }
 function ball(i,w,x,y,label=true,roster=people){let p=roster[i],b=document.createElement('div');b.className='ball';b.title=p.name;b.style.cssText='width:'+w+';left:'+x+'%;top:'+y+'%;--c:'+['#e91c38','#008972','#3665bf','#bf2878','#bf6007'][i%5];b.innerHTML=(p.pic?'<img src="'+p.pic+'">':'<strong>'+esc(p.name[0].toUpperCase())+'</strong>')+(label?'<b><span>'+esc(p.name)+'</span></b>':'');return b}
 function useRoster(a){rosterAll=a;people=a.filter(p=>p.present!==false)}
 function begin(a,d){
  if(night.loadFailure&&!d){
   night.nt.status('Ripristino parziale. Apri Serate, scarica il backup e crea una nuova serata.',true)
   return
  }
  demo=d;useRoster(a);order=[];document.body.className='play';if(check('chimes'))bell(660);turn()}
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
   requestAnimationFrame(()=>fitBallNames(mount))
   return
  }
  let n=ids.length,rows=n<=2?1:n<=5?2:n<=9?3:n<=14?4:n<=20?5:6,counts=Array.from({length:rows},(_,j)=>j+2)
 while(counts.reduce((a,b)=>a+b)>n){for(let j=0;j<rows&&counts.reduce((a,b)=>a+b)>n;j++)if(counts[j]>1)counts[j]--}
 let k=0;counts.forEach((c,j)=>{let y=rows===1?53:29+j*49/(rows-1),step=Math.min(31,(y+7)/c);for(let l=0;l<c;l++){let i=ids[k++],b=ball(i,Math.min(17,45/rows,step*.74)+'%',50+(l-(c-1)/2)*step,y,true,roster);b.id=(mount===$('fir')?'b':'photoBall')+i;b.querySelector('b').style.maxWidth=(step/Math.min(17,45/rows,step*.74)*98)+'%';mount.append(b)}})
  requestAnimationFrame(()=>fitBallNames(mount))
 }
 function fitBallNames(mount){
  for(const name of mount.querySelectorAll('.ball b span')){
   name.style.transform=''
   const box=name.parentElement
   if(box.clientWidth>8&&name.offsetWidth>box.clientWidth-6)name.style.transform='scaleX('+Math.min(1,(box.clientWidth-6)/name.offsetWidth)+')'
  }
 }
 window.addEventListener('resize',()=>{fitBallNames($('fir'));fitBallNames($('allTree'))})
 function turn(keepMode=false){closing=false;$('manageLive').hidden=demo;endShow();$('tree').hidden=false;$('tree').style.visibility='visible';$('fir').getAnimations().forEach(a=>a.cancel());phase='ready';power=0;side=1;$('shade').hidden=$('result').hidden=true;$('head').hidden=$('actions').hidden=false;lights();let ids=people.map((_,i)=>i).filter(i=>!order.includes(i));mountBalls(ids,$('fir'),people)
 $('head').innerHTML=!night.classic?'<small>'+(demo?'Demo · ':'')+'Estrazione '+(order.length+1)+' di '+people.length+'</small><h1>Chi sarà <em>il prossimo?</em></h1>':'<small>'+(demo?'Demo · ':'')+(order.length?'Regalo '+order.length+' di '+people.length:'Primo sorteggio')+'</small><h1>'+(order.length?nameOf(order.at(-1))+', <em>tocca a te!</em>':'Chi <em>comincia?</em>')+'</h1>'
 selectMode(keepMode===true);sync();fitLabels()}
 $('tree').onpointerdown=e=>{if(method!=='shake'||phase!=='ready'||busy||!check('motion'))return;$('tree').setPointerCapture(e.pointerId);drag=lastX=e.clientX;lastTime=performance.now();power=0}
 $('tree').onpointermove=e=>{if(drag===null||busy)return;let dx=e.clientX-lastX,t=performance.now(),speed=Math.abs(dx)/Math.max(8,t-lastTime);lastX=e.clientX;lastTime=t;if(dx)side=Math.sign(dx);power=Math.min(1,power+Math.abs(dx)*(1+Math.min(speed,3)*.65)/Math.max(240,$('tree').clientWidth*.68));$('bar').style.width=power*100+'%';$('fir').style.transform='rotate('+Math.max(-12,Math.min(12,(e.clientX-drag)/9))+'deg)';let balls=[...$('fir').querySelectorAll('.ball')];balls.forEach(b=>b.classList.remove('lit'));balls[Math.min(balls.length-1,Math.floor(power*balls.length*3)%balls.length)].classList.add('lit')}
 function resetDrag(){drag=null;$('fir').style.transform='';$('fir').querySelectorAll('.lit').forEach(b=>b.classList.remove('lit'))}
 $('tree').onpointerup=e=>{if(drag===null)return;let go=Math.abs(e.clientX-drag)>15||power>.1;resetDrag();if(go)draw()}
 $('tree').onpointercancel=resetDrag
 const allMethods={shake:'Scossa',shot:'Doppietta',cork:'Spumante',snowball:'Palla di neve',showtime:'Show',beat:'Applausometro',random:'A sorpresa'}
 const methods=night.classic?allMethods:{shake:'Estrazione diretta',showtime:'Show',beat:'Applausometro',random:'A sorpresa'}
 let method='shake',prevMode='',chargeId=0,chargeStart=0,taps=0,challenge='',aimX=0,aimY=0
 const selector=$('modeChoice'),tasks=$('tasks'),stageBox=$('stage')
 Object.entries(allMethods).forEach(([k,name])=>selector.add(new Option(methods[k]||name,k)))
 selector.value=methods[pref.mode]?pref.mode:'random'
 tasks.value=pref.tasks??['Fai uno stacchetto da villaggio turistico per 10 secondi.','Imita un parente che insiste per farti mangiare ancora.','Fai Babbo Natale bloccato nel traffico di Roma.','Vendi un torrone come in una televendita delle tre di notte.','Mima il rientro al Sud con cinque valigie e un solo biglietto.','Balla al rallentatore mentre gli altri battono le mani.','Imita una renna che ha perso il navigatore.','Canta «Tu scendi dalle stelle» in versione rock.','Fai una sfilata come se il tuo pacco fosse un abito di alta moda.','Fai il telecronista durante il taglio del panettone.'].join('\n')
 tasks.oninput=()=>{pref.tasks=tasks.value;savePrefs()}
 selector.onchange=()=>{if(!demo){pref.mode=selector.value;savePrefs()}if(!busy&&['ready','stage'].includes(phase)){phase='ready';selectMode()}}
 function cleanMode(){lowerShow=false;releaseMic();$('applausePanel').hidden=true;effectsOff();$('prop').style.transform='';cancelAnimationFrame(chargeId);chargeStart=0;taps=0;stageBox.hidden=true;$('target')?.remove();$('prop').hidden=$('missile').hidden=true;$('tree').style.cursor='';$('tree').onpointerenter=$('tree').onpointerleave=$('tree').onclick=null;$('tree').onmousemove=null;resetDrag()}
 function selectMode(keepMode=false){
 cleanMode();let choice=selector.value;method=keepMode?method:choice==='random'?choose(Object.keys(methods).slice(0,-1),prevMode):choice;prevMode=method
 let labels={shake:['Scuoti l’albero','Trascina e rilascia'],shot:['Spara!','Il mirino si muove da solo'],cork:['Agita la bottiglia','Pressione · <b id="pressureNum">0%</b>'],snowball:['Carica la palla','Tieni premuto e rilascia'],showtime:['Accendi i riflettori','Fai la prova e conquista gli applausi'],beat:['Attiva microfono','Fate rumore!']}
 if(!night.classic)labels.shake=['Estrai un nome','Premi o trascina']
 let [btn,msg]=labels[method]
 $('actions').innerHTML='<div id="modePanel"><span>'+(choice==='random'?'A sorpresa':'Modalità')+'</span><select id="chooseMode" aria-label="Cambia modalità"></select></div><button class="primary" id="shake">'+gift+btn+'</button><div id="meter">'+msg+'<span><i id="bar"></i></span></div>'
 const quick=$('chooseMode')
  for(const [id,title] of Object.entries(methods)){
   const label=id==='random'&&choice==='random'?'★ '+methods[method]:title
   quick.add(new Option(label,id))
  }
  quick.value=choice
  quick.onchange=()=>{selector.value=quick.value;selector.onchange();$('shake').focus({preventScroll:true})}
 $('meter').hidden=method==='shake'&&!check('motion');$('meter').querySelector('span').hidden=['showtime','shot','beat'].includes(method)
 let btnEl=$('shake');btnEl.onclick=activate
 if(method==='shot')hunt()
 if(method==='cork'){bottleEl.hidden=false;$('tree').onclick=()=>pump(17);btnEl.title='Trascina la bottiglia avanti e indietro oppure premi più volte'}
 if(method==='snowball'){btnEl.onclick=e=>{if(e.detail===0)activate()};btnEl.onpointerdown=e=>{btnEl.setPointerCapture(e.pointerId);charge()};btnEl.onpointerup=release;btnEl.onpointercancel=cancelCharge;$('prop').className='flurry';$('prop').textContent='❄';$('prop').hidden=false}
 if(method==='beat'){$('applausePanel').hidden=false;$('manualDraw').hidden=false;stopListening()}
 checkpoint()
 }
 function cancelCharge(){cancelAnimationFrame(chargeId);chargeStart=0;if(method==='snowball'&&$('bar'))$('bar').style.width='0'}
 function charge(){if(busy||phase!=='ready'||chargeStart||drawBlocked())return;chargeStart=performance.now();function pulse(){if(!chargeStart)return;power=.12+.88*Math.abs(Math.sin((performance.now()-chargeStart)/850));$('bar').style.width=power*100+'%';$('prop').style.transform='scale('+(1+power*.32)+') rotate('+(-12*power)+'deg)';chargeId=requestAnimationFrame(pulse)}pulse()}
 function release(){if(!chargeStart)return;cancelCharge();activate()}
 function activate(){if(busy||phase!=='ready'||drawBlocked())return
 if(method==='showtime'){phase='stage';lowerShow=true;backingPlayer.mix();stageBox.hidden=false;$('applause').focus();$('performer').textContent=order.length?people[order.at(-1)].name+', in scena!':'Tutti in scena!';newChallenge();if(check('chimes'))[392,523,659].forEach((f,i)=>setTimeout(()=>bell(f),110*i));return}
 if(method==='shot')return fireGun();if(method==='cork')return pump(17);if(method==='snowball')return playIntro('snowball',snowballEffect)
 if(method==='beat')return listenCrowd()
 draw()}
 function newChallenge(){let lines=tasks.value.split('\n').map(s=>s.trim()).filter(Boolean);challenge=choose(lines,challenge)||(night.classic?'Improvvisa un balletto natalizio per dieci secondi!':'Improvvisa un balletto per dieci secondi!');$('taskText').textContent=challenge}
 $('changeTask').onclick=newChallenge
 function exitStageNow(){lowerShow=false;backingPlayer.mix();stageBox.hidden=true;phase='ready';$('shake')?.focus()}
 $('exitStage').onclick=exitStageNow
 $('applause').onclick=()=>{if(phase!=='stage')return;exitStageNow();power=.9;draw()}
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
 function decoratePines(){for(let flip of [false,true])for(let row=0;row<8;row++){let n=4+row,y=6.5+row*9.5,width=3.7+row*.88
 for(let j=0;j<n;j++){let i=document.createElement('i'),f=j/(n-1),x=.45+f*width;i.className='pine';i.style.cssText='left:'+(flip?99.6-x:x)+'%;top:'+(y+(flip?1.5:0)+Math.sin(f*Math.PI*.85)*3-f*1.2)+'%;color:'+colors[(j+row*3)%6]+';animation-delay:-'+(.19*j+row*.22)+'s';$('town').append(i)}}}
 decoratePines()

 document.addEventListener('keydown',e=>{if(peers.stage?.router?.pending||peers.director?.showDesk?.cover||backingPlayer.mixer.black)return;if(!$('slidesView').hidden){
  if(document.querySelector('dialog[open]'))return
  if(e.code==='Escape'){e.preventDefault();if(e.repeat)return;if(!$('take').hidden)$('abortTake').click();else $('backTree').click()}
  if(e.code==='ArrowRight'&&$('take').hidden&&e.target.tagName!=='SELECT'){
   if(!$('liveStyle').hidden){let v=$('liveStyle');v.selectedIndex=(v.selectedIndex+1)%v.length;v.onchange()}
   else $('skipSlide').click()
  }

  return}if(karaoke.singing){if(['ArrowLeft','ArrowRight','Escape','Space'].includes(e.code))e.preventDefault();if(e.code==='Escape')karaoke.closeK();if(e.code==='ArrowRight')karaoke.jumpSong(1);if(e.code==='ArrowLeft')karaoke.jumpSong(-1);if(e.code==='Space'&&!e.repeat)karaoke.singAudio.paused?karaoke.singAudio.play().catch(()=>{}):karaoke.singAudio.pause();return}if(!groupBox.hidden){if(e.code==='Escape'||e.code==='Enter'||e.code==='Space')closePhoto();e.preventDefault();return}
 if(document.querySelector('dialog[open]'))return
 if(e.code==='Escape'&&phase==='stage'){exitStageNow();return}
 if(e.target.matches('input,textarea,select,button:not(#shake,#next,#applause)'))return
 if(e.code!=='Space'||!['ready','stage','reveal','pair','celebrate'].includes(phase))return
 e.preventDefault();if(e.repeat||busy)return
 if(phase==='stage'){$('applause').click();return}
 if(phase==='ready'){if(method==='snowball')charge();else activate()}else $('next').click()
 })
 document.addEventListener('keyup',e=>{if(peers.stage?.router?.pending||peers.director?.showDesk?.cover||backingPlayer.mixer.black||!$("slidesView").hidden||karaoke.singing||!groupBox.hidden)return;if(e.code==='Space'&&phase==='ready'&&method==='snowball'&&!document.querySelector('dialog[open]'))release()})
 window.addEventListener('blur',()=>{cancelCharge();resetDrag()})
 async function draw(replay){if(busy||phase!=='ready'||drawBlocked())return;busy=true;cleanMode();if(!power)power=.48;$('actions').hidden=true;let balls=[...$('fir').querySelectorAll('.ball')],chosen=Number.isInteger(replay)?$('b'+replay):balls[pick(balls.length)],id=+chosen.id.slice(1),giver=order.at(-1)
 order.push(id)
 await commitDraw(!night.classic||order.length===1?'reveal':'pair')
 $('fir').animate([0,-6,6,-8,8,-6,5,-3,2,-1,0].map(a=>({transform:'rotate('+(check('motion')?a*side*(.5+power):0)+'deg)',easing:'ease-in-out'})),2450)
 let last;for(let j=0;j<17;j++){last?.classList.remove('lit');last=j===16?chosen:balls[(j*(side>0?1:-1)+balls.length*20+Math.floor(power*7))%balls.length];last.classList.add('lit');if(check('chimes'))bell(440*2**([0,4,7,9,12,16,19][j%7]/12),.3);await wait(82+Math.round(230*(j/16)**4))}
 await wait(350);let rect=chosen.getBoundingClientRect();chosen.style.visibility='hidden';$('shade').hidden=$('result').hidden=false;$('head').hidden=true;$('shade').animate([{opacity:0},{opacity:1}],{duration:850})
 $('result').innerHTML='<small>'+(!night.classic?'Estrazione '+order.length: giver===undefined?'Comincia':nameOf(giver)+' regala a')+'</small><h1>'+nameOf(id)+'</h1><button class="primary" id="next"></button>';let big=ball(id,'min(31vh,50vw)',50,31,false);$('result').append(big);let r=big.getBoundingClientRect(),dx=rect.x+rect.width/2-innerWidth/2,dy=rect.y+rect.height/2-r.y-r.height/2
 big.animate([{transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale('+rect.width/r.width+')'},{transform:'translate(-50%,-50%) translate('+(dx*.65+(check('motion')?side*power*innerWidth*.15:0))+'px,38vh) rotate(25deg) scale(.5)',offset:.52},{transform:'translate(-50%,-50%) scale(1.07)',offset:.9},{transform:'translate(-50%,-50%)'}],{duration:1250,easing:'ease-in-out'})
 let final=people.length===order.length;$('next').textContent=final?(night.classic?'Ultimo regalo':'Mostra il riepilogo'): 'Prossimo turno  →';$('next').disabled=true;$('result').querySelectorAll('h1,small,button').forEach(el=>el.animate([{opacity:0},{opacity:1}],{delay:1080,duration:350,fill:'backwards'}));await wait(1200);if(check('chimes'))[523,659,784,1047].forEach((f,i)=>setTimeout(()=>bell(f,1.3),120*i));phase='reveal';busy=false;$('next').disabled=false
 if(!night.classic)return sequenceResult()
 if(giver===undefined)$('next').onclick=turn;else pair(giver,id,false)}
 function sequenceResult(){
  phase='reveal'
  $('result').querySelector('small').textContent='Estrazione '+order.length+' di '+people.length
  const done=order.length===people.length
  $('next').textContent=done?'Mostra il riepilogo':'Estrai ancora →'
  $('next').onclick=()=>done?recap():turn()
 }
 function drawHistory(){
  return DrawReport.create({list:order.map(id=>people[id]),classic:night.classic,wishes:night.theme.wishes,
   title:identity.eventName+identity.yearSuffix(),fileLabel:identity.fileLabel,suffix:identity.yearSuffix('-'),download:downloadTemp})
 }
 function recap(auto=true){phase='end';checkpoint();$('tree').hidden=$('result').hidden=true;$('summary').hidden=false;$('summary').innerHTML='<h2>Il filo dei regali</h2><p>Ogni freccia va da chi dona a chi riceve.</p><div id="map"></div><footer><button class="primary" id="again">Torna all’inizio</button><button class="link" id="savePNG">Scarica PNG ↓</button><button class="link" id="save">Elenco TXT ↓</button></footer>';if(!night.classic){
  $('summary').querySelector('h2').textContent='Ordine di estrazione'
  $('summary').querySelector('p').textContent=identity.eventName
  $('map').className='drawList'
  $('map').innerHTML=order.map((id,i)=>'<div><strong>'+(i+1)+'</strong>'+nameOf(id)+'</div>').join('')
 }
  if(demo)$('again').textContent='Esci dalla demo'
  $('again').onclick=()=>peers.stage?.requestReset()
  $('save').onclick=()=>drawHistory().text()
  plot()
  $('savePNG').onclick=()=>drawHistory().png()
  if(auto&&!demo)drawHistory().png()
 }
 function plot(){
  if(!night.classic)return
  const m=$('map'),w=m.clientWidth,h=m.clientHeight
  if(!w||!h)return
  const {points,links,d,gap,dy}=DrawReport.layoutGifts(order.length,w,h)
  m.style.setProperty('--label-width',Math.floor(gap*.9)+'px')
  const size=Math.min(1,gap/155,dy/95)
  const paths=links.map(({path,arrow:[x,y,angle]})=>
   '<path d="'+path+'" stroke="#ff374b" stroke-width="'+Math.max(2,4*size)+'" fill="none" stroke-linejoin="round"/>'+
   '<path fill="#ff6372" d="M-9 -10L11 0 -9 10Z" transform="translate('+x+' '+y+') rotate('+angle+') scale('+size+')"/>'
  ).join('')
  m.innerHTML='<svg aria-hidden="true">'+paths+'</svg>'
  points.forEach(([x,y],j)=>{
   const item=ball(order[j],d+'px',100*x/w,100*y/h)
   const from=people[order[j]].name,to=people[order[DrawReport.next(j,order.length)]].name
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
  if(phase==='ready'&&!$('head').hidden){
   const h=$('head').querySelector('h1')
   h.style.fontSize=''
   const size=parseFloat(getComputedStyle(h).fontSize)
   const c=document.createElement('canvas').getContext('2d')
   c.font='bold italic '+size+'px Georgia'
   const room=innerWidth>innerHeight?Math.max(innerWidth*.36,2*document.querySelector('nav').getBoundingClientRect().left-innerWidth-16):innerWidth*.94
   h.style.fontSize=Math.min(size,size*room/c.measureText(h.textContent).width)+'px'
  }
 }
 new MutationObserver(fitLabels).observe($('result'),{childList:true,subtree:true})
 new MutationObserver(fitLabels).observe(document.body,{attributes:true,attributeFilter:['class']})
 const scenery=installScenery(Object.freeze({
  fitLabels, plot,
  get phase(){return phase}
 }))
 let rosterAll=[],lowerShow=false

 function convoy(absent){
  const c=$('convoy'),trail=$('trail')
  trail.replaceChildren();c.hidden=!absent.length
  groupBox.classList.toggle('travel',!!absent.length)
  groupBox.classList.toggle('crowded',absent.length>10)
  if(!absent.length)return
  trail.style.setProperty('--cols',absent.length>10?Math.ceil(absent.length/2):absent.length)
  absent.forEach((p,i)=>{let b=ball(i,'',0,0,true,absent);b.title=p.name;trail.append(b)})
 }
 const micLimit=$('limit')
 micLimit.value=pref.threshold||65
 function threshold(){document.documentElement.style.setProperty('--threshold',micLimit.value+'%');$('limitText').textContent=micLimit.value+' / 100';pref.threshold=+micLimit.value;savePrefs()}
 micLimit.oninput=threshold;threshold()
 const applause=ApplauseMeter.create({
  context:()=>audio??=new AudioContext(),
  acquire:()=>peers.stage?.devicePanel.inputs.get({video:false,audio:{
   ...peers.stage?.devicePanel.selectedInput('micChoice'),echoCancellation:true,autoGainControl:false,noiseSuppression:false
  }}),
  threshold:()=>Number(micLimit.value),
  level:data=>peers.stage?.devicePanel.volume(data),
  allowed:()=>!busy&&phase==='ready'&&method==='beat'&&!drawBlocked()&&groupBox.hidden&&!document.querySelector('dialog[open]'),
  onLevel(test,value,peak){
   $(test?'testFill':'crowdFill').style.width=value+'%'
   $(test?'micReport':'roomNoise').textContent='Volume '+value+' / 100 · Soglia '+micLimit.value+(test?' · Picco '+peak:'')
  },
  onTrigger(value){power=value/100;draw()},
  onError(test,error){
   $(test?'micReport':'roomNoise').textContent=error?peers.stage?.devicePanel.inputs.describe(error):'Microfono scollegato. Controlla il dispositivo.'
  },
  onStop(){
   backingPlayer.mix()
   $('testFill').style.width=$('crowdFill').style.width='0%'
   $('testMic').textContent='Prova microfono'
   if(method==='beat'&&$('shake')&&phase==='ready')$('shake').textContent='Attiva microfono'
  }
 })
 const releaseMic=applause.stop
 function stopListening(){
  releaseMic();$('roomNoise').textContent='Soglia '+micLimit.value+' / 100';$('micReport').textContent='Microfono spento.'
  if(method==='beat'&&$('shake')&&phase==='ready')$('shake').textContent='Attiva microfono'
 }
 function listenCrowd(test=false){
  if(applause.active){stopListening();return}
  $('manualDraw').hidden=false
  $(test?'micReport':'roomNoise').textContent='Consenti il microfono…'
  $(test?'testMic':'shake').textContent='Ferma microfono'
  applause.start(test)
  backingPlayer.mix()
 }
 $('testMic').onclick=()=>listenCrowd(true)
 $('manualDraw').onclick=()=>{if(method==='beat'&&!busy&&phase==='ready'){releaseMic();draw()}}
 window.addEventListener('pagehide',releaseMic)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&applause.active)stopListening()})
 const blast=new Audio('assets/doppietta.mp3')
 backingPlayer.mixer.link(blast,'fx',.77)
 function playBlast(){if(!on||!check('chimes'))return;blast.currentTime=0;blast.play().catch(()=>noise())}
 function localFile(player,file){if(player.src.startsWith('blob:'))URL.revokeObjectURL(player.src);player.pause();player.src=URL.createObjectURL(file)}
 $('shotFile').onchange=e=>{if(e.target.files[0])localFile(blast,e.target.files[0])}
 $('resetShot').onclick=()=>{if(blast.src.startsWith('blob:'))URL.revokeObjectURL(blast.src);blast.src='assets/doppietta.mp3';$('shotFile').value=''}
 $('tryShot').onclick=playBlast
 const karaoke=createKaraoke(night,Object.freeze({
  backingPlayer, localFile, savePrefs, schedule, stopListening,
  stopMusic,
  get busy(){return busy},
  get closing(){return closing},
  get on(){return on},
  get phase(){return phase},
  get pref(){return pref},
  get timer(){return timer}
 }))
 function snowImpact(x,y){
  for(let j=0;j<52;j++){
   let b=document.createElement('i');b.className='fizz';b.style.cssText='left:'+x+'px;top:'+y+'px;background:white'
   document.body.append(b);let dx=Math.random()*240-120,dy=Math.random()*200-150
   b.animate([{opacity:1},{translate:dx+'px '+dy+'px',offset:.65},{translate:dx*1.3+'px '+(dy+65)+'px',opacity:0}],450+Math.random()*600).onfinish=()=>b.remove()
  }
 }

 const pointerDesigns={
 Peperoncino:'<path fill="#d82024" d="M3 3Q9 20 23 18C45 13 43 41 24 39Q5 35 3 3Z"/><path stroke="#ffb57d" fill="none" d="M10 19Q20 29 30 24"/><path fill="#26833b" d="M29 17Q39 20 38 32L43 25 40 22 46 12 41 10 36 19Z"/><path fill="#ffca37" d="M34 30Q23 19 19 32Q20 40 32 34L26 45 34 41 35 35 41 46 43 40 38 34Q48 38 46 27Q44 22 34 30Z"/><circle fill="#e84721" cx="34" cy="32" r="4"/>',
 Cannolo:'<g transform="rotate(44 24 24)"><path fill="#fff6dd" d="M10 14Q5 10 3 17Q-5 18 0 24Q-4 30 5 31Q6 39 13 32H36Q43 39 45 32Q53 32 48 25Q54 18 45 17Q44 10 36 15Z"/><path fill="#d7923c" d="M7 10Q25 16 41 10Q35 21 41 37Q22 32 7 37Q15 23 7 10Z"/><path fill="#f3bd69" d="M7 10L32 14 10 27Z"/><g fill="#5c8d20" stroke="none"><circle cx="5" cy="20" r="3"/><circle cx="43" cy="28" r="3"/><circle cx="6" cy="27" r="2"/></g><path stroke="white" d="M16 17l3 1m5 7h3m-9 5h1m11-12h2"/></g>',
 Pizza:'<path fill="#ffcf4c" d="M3 3L43 14Q39 37 15 43Z"/><path fill="#b96627" d="M39 10Q33 35 10 39Q12 48 18 45Q41 38 46 16Q47 11 39 10Z"/><g fill="#df3224" stroke="#9c2012"><circle cx="15" cy="15" r="4"/><circle cx="29" cy="19" r="5"/><circle cx="20" cy="30" r="4"/></g><path stroke="#25803a" stroke-width="4" d="M21 22l-3 2M29 11l-3 1"/>',
 Standard:'<path d="M6 4L39 26 25 27 33 42 25 46 17 30 6 40Z" fill="white"/>'}
 function setPointer(name){
 let src=pointerDesigns[name]?$('cursor'+name).querySelector('img').src:''
 document.documentElement.style.setProperty('--pointer','url("'+src+'") 3 3')
 document.documentElement.classList.toggle('pointerOn',name!=='Standard'&&!!src)
 for(let b of $('pointerOptions').children)b.setAttribute('aria-pressed',String(b.textContent===name))
 pref.pointer=name;savePrefs()}
 for(let [name,path] of Object.entries(pointerDesigns)){
 let b=document.createElement('button'),img=new Image();b.id='cursor'+name
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 48 48"><g stroke="#3d160e" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">'+path+'</g></svg>')
 img.alt='';b.append(img,name);b.onclick=()=>setPointer(name);$('pointerOptions').append(b)}
 setPointer(Object.keys(pointerDesigns).includes(pref.pointer)?pref.pointer:'Peperoncino')
 let photoTimer,photoFocus
 const groupBox=$('group'),allTreeEl=$('allTree')
 function hintPhoto(){groupBox.classList.remove('quiet');clearTimeout(photoTimer);photoTimer=setTimeout(()=>groupBox.classList.add('quiet'),2200)}
 function openPhoto(){
 if(karaoke.singing||busy||!groupBox.hidden||phase==='stage')return
 let roster=phase==='home'?rosterEditor.draft.filter(p=>p.name.trim()):rosterAll
 if(!roster.length){rosterEditor.openList();$('err').textContent='Aggiungi i partecipanti e premi Foto di gruppo.';return}
 if(applause.active)stopListening();if(night.classic){convoy(roster.filter(p=>p.present===false));roster=roster.filter(p=>p.present!==false)}photoFocus=document.activeElement;clearTimeout(timer);resetDrag();cancelCharge()
 allTreeEl.style.backgroundImage=getComputedStyle($('fir')).backgroundImage
 allTreeEl.replaceChildren()
 for(let i=0;i<42;i++){let el=document.createElement('i'),y=22+Math.random()*60;el.className='light';el.style.cssText='top:'+y+'%;left:'+(48+(Math.random()-.5)*y)+'%;animation-delay:-'+Math.random()*4+'s';allTreeEl.append(el)}
 if(roster.length)mountBalls(roster.map((p,i)=>i),allTreeEl,roster)
 groupBox.hidden=false;document.body.classList.add('photograph');$('leavePhoto').focus({preventScroll:true});hintPhoto()
 }
 function closePhoto(){clearTimeout(photoTimer);document.body.classList.remove('photograph');groupBox.hidden=true;allTreeEl.replaceChildren();photoFocus?.focus({preventScroll:true});schedule()}
 $('previewPhoto').onclick=()=>{if(!rosterEditor.appendNames()||!rosterEditor.validNames())return;if(!rosterEditor.draft.length||rosterEditor.draft.some(p=>!p.name.trim())){$('err').textContent='Inserisci i nomi per la foto.';return}$('setup').close();openPhoto()}
 $('photoSign').onclick=$('photoQuick').onclick=openPhoto
 $('leavePhoto').onclick=closePhoto;groupBox.onpointermove=hintPhoto;groupBox.onpointerdown=hintPhoto

 rosterEditor.readBook()
 let recoveredGame=night.nt.row.game
 if(!recoveredGame){
  try{
   const previous=drawState.snapshot()
   if(previous&&!previous.demo){validateGame(previous);recoveredGame=previous}
  }catch{night.nt.status('Il turno della versione precedente non è leggibile. I dati originali restano intatti.',true)}
 }
 home()

 return Object.freeze({
  applause, backingPlayer, begin, bell, blast, cancelCharge,
  copyList, drawState, groupBox, home, identity, karaoke,
  methods, pointerDesigns, resetDrag, restoreGame, rosterEditor, savePrefs,
  scenery, schedule, selector, setPointer, stopListening,
  stopMusic, sync, validateGame,
  get activeIntro(){return activeIntro},
  get audio(){return audio},
  get busy(){return busy},
  get demo(){return demo},
  get method(){return method},
  get on(){return on},
  get order(){return order},
  get people(){return people},
  get phase(){return phase},
  get pref(){return pref},
  get recoveredGame(){return recoveredGame},
  get rosterAll(){return rosterAll},
  get stock(){return stock},
  get timer(){return timer},
  audioContext(){return audio??=new AudioContext()},
  restoreSound(value){on=value!==false;backingPlayer.mixer.apply();pref.sound=on;speaker()}
 })
}
