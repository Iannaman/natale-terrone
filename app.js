;(async function launch(){
document.documentElement.dataset.launch='started'
// Retry a missing local script once, before reading or changing the active event.
// Keep the module reference for asynchronous callbacks during navigation.
async function ensureStorageModule(file,ready){
 if(ready())return
 const script=document.createElement('script')
 script.src=file+'?v='+encodeURIComponent(StageBrio.version)+'&retry=1'
 await new Promise(resolve=>{
  script.onload=script.onerror=resolve
  document.head.append(script)
 })
 if(!ready())throw Error('Modulo di salvataggio non disponibile ('+file+'). Verifica i file di StageBrio e ricarica.')
}
await ensureStorageModule('media-jobs.js',()=>typeof window.MediaJobs?.identical==='function')
await ensureStorageModule('recovery.js',()=>['stage','pending','remove','write','explain','capacity','stillSaved'].every(k=>typeof window.CaptureRecovery?.[k]==='function'))
const CaptureRecovery=window.CaptureRecovery
const nt = await Nights.session()
const theme=StageThemes.get(nt.row.eventTheme),classic=theme.rule==='chain'
let showDesk
const newFromModel=!!nt.row.show&&!nt.row.settings
let damagedPlan=null
try{
 nt.row.show=nt.row.show==null?StagePlan.fresh(StagePlan.setup(theme.id)):StagePlan.validate(nt.row.show,theme.id)
}catch{
 // Let the operator export the original before opening a repaired copy.
 damagedPlan=structuredClone(nt.row)
 nt.row.show=StagePlan.fresh(StagePlan.setup(theme.id))
}
document.documentElement.dataset.eventTheme=theme.id
const participation=StageParticipation.create(crypto.randomUUID())
StageBrio.participationStatus=()=>({version:StageParticipation.version,phase:participation.live.view().phase})
addEventListener('pagehide',()=>participation.arena.pause())
const initialScene=classic?'Albero':'Inizio'
const backLabel=classic?'Torna all’albero':'Torna alla scena iniziale'
let loadFailure=false,guest=null,festival,crowd
function downloadBlob(url,name){
 const link=document.createElement('a');link.download=name;link.href=url
 document.body.append(link);link.click();link.remove()
}
function downloadTemp(blob,name){
 const url=URL.createObjectURL(blob);downloadBlob(url,name);setTimeout(()=>URL.revokeObjectURL(url),60000)
}

const eventYear=()=>nt.row.day.slice(0,4)
const yearSuffix=(separator=' ')=>/(^|\D)(19|20)\d{2}(?!\d)/.test(eventName)?'':separator+eventYear()

const $=id=>document.getElementById(id),icon=d=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>',gift=!classic?icon('M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'):icon('M3 8h18v4H3z M5 12v9h14v-9M12 8v13M12 8C1 8 6 -4 12 8C18 -4 23 8 12 8'),cam=icon('M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')
let people=[],draft=[],order=[],demo=false,busy=false,phase='home',audio,on=true,stock=['Danilo','Alessandra','Laura','Federica','Matteo','Chiara','Marco','Lucia','Vincenzo','Salvo','Angela','Peppe','Carmela','Antonio','Giulia','Marta','Fabio','Sara','Luca','Anna'],drag=null
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),nameOf=i=>esc(people[i].name),wait=t=>new Promise(r=>setTimeout(r,t))
const switches={birds:'Stormo di uccelli',squirrel:'Scoiattolo',motion:'Scossa interattiva',chimes:'Suoni del sorteggio',winter:'Neve',twinkle:'Luci sull’albero',party:'Festa dopo ogni regalo',automatic:'Avvio automatico dopo 3 s',sign:'Scritta neon',music:'Audio della festa',village:'Luci del villaggio',confetti:'Coriandoli e scintille',characters:'Personaggi casuali',speech:'Fumetti'}
const defaultSong=theme.music,defaultGift='music/e-bellissimo.mp3'
let pref={},custom={},clip=defaultGift,voice=null,notes=[],timer,token=0,lastActor=-1,lastLine='',power=0,side=1,lastX=0,lastTime=0
const check=id=>$(id).checked,configKey='torroni-preferenze'
try{const v=JSON.parse(nt.memory.getItem(configKey));if(v&&typeof v==='object'&&!Array.isArray(v))pref=v}catch{}
const eventKey='nt-event-name',suffix=$('eventSuffix'),cookieArt=Gingerbread.original
let eventName='Natale Terrone',fileLabel='Natale-Terrone',logoCanvas
function sweetMark(name,withYear=true){
 return Gingerbread.art(withYear?name+yearSuffix():name)
}
const branding=createLogoEditor({
 eventName:()=>eventName,yearSuffix,
 changed:()=>{showBrand();nt.dirty();nt.flush().catch(()=>{})},
 cookie:(name,auto)=>{
  if(!auto)return sweetMark(name,false)
  if(logoCanvas)return logoCanvas
  if(classic&&name==='Natale Terrone'&&eventYear()==='2026'&&cookieArt.naturalWidth)return cookieArt
  return sweetMark(name)
 }
})
let storedLogo,logoFailure
if(nt.row.settings?.logo?.png){
 try{storedLogo=await branding.decode(nt.row.settings.logo)}catch(error){logoFailure=error}
}
function showBrand(){
 const title=$('cookieTitle'),base=classic&&eventName==='Natale Terrone'&&eventYear()==='2026',christmas=classic&&eventName.startsWith('Natale ')
 const stamp=nt.row.day.split('-').reverse().join(' · ')
 document.documentElement.style.setProperty('--night-stamp','"✦  '+stamp+'  ✦"')
 document.title=eventName+' · StageBrio '+StageBrio.label
 fileLabel=eventName.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'Evento'
 const style=branding.title()
 EventTitle.rename(style,eventName)
 for(const [id,prop,tail] of [['plinth','--plinthTitle',''],['orbBase','--orbTitle',yearSuffix()]]){
  EventTitle.paint($(id),style,tail)
  const {width}=EventTitle.measure(style,tail)
  $(id).style.setProperty(prop,Math.min(9.4,7100/width)+'cqw')
 }
 $('timeUp').querySelector('small').textContent=eventName+yearSuffix(' · ')
 title.setAttribute('aria-label',eventName+yearSuffix())
 logoCanvas=base||!classic?null:sweetMark(eventName)
 title.replaceChildren()
 title.style.backgroundImage=base?'':'none'
 if(style.theme!=='cookie'&&!EventTitle.legacy(style)){
  title.style.backgroundImage='none'
  const art=EventTitle.art(style,yearSuffix())
  art.className='styledTitle'
  title.append(art)
 }else if(!base)title.append(logoCanvas||sweetMark(eventName))
 if(phase==='home'&&head.querySelector('h1')){
  EventTitle.paint(head.querySelector('h1'),style)
  head.querySelector('small').textContent=theme.caption
  head.querySelector('small').hidden=classic&&!christmas
  fitEventName()
 }
 branding.refresh()
}
const legacyName=nt.memory.getItem(eventKey)
suffix.value=legacyName?'Natale '+legacyName:nt.row.title
let previousName=nt.row.title,previousStyles
$('resetBrand').disabled=true
function renameEvent(){
 eventName=suffix.value.trim()||previousName
 nt.row.title=eventName
 $('nightHome').title=eventName+' · Gestisci serate'
 nt.dirty()
 showBrand()
}
suffix.onfocus=()=>{
 previousName=nt.row.title
 const {styles,overrides}=branding.title()
 previousStyles=structuredClone({styles,overrides})
 $('resetBrand').disabled=false
}
suffix.oninput=renameEvent
suffix.onchange=()=>{renameEvent();suffix.value=eventName}
$('resetBrand').onclick=()=>{
 suffix.value=previousName
 Object.assign(branding.title(),{name:previousName,...previousStyles})
 renameEvent()
 $('resetBrand').disabled=true
}
cookieArt.onload=showBrand
renameEvent()
function fitEventName(){
 const h=head.querySelector('h1')
 if(phase!=='home'||!h)return
 const length=EventTitle.measure(branding.title()).width
 const margin=innerWidth>innerHeight?Math.max($('homeModes').getBoundingClientRect().right,innerWidth-document.querySelector('nav').getBoundingClientRect().left)+20:innerWidth*.035
 const maxWidth=Math.max(innerWidth*.36,innerWidth-2*margin)
 h.style.fontSize=Math.min(innerHeight*.094,innerWidth*.1,maxWidth*98/length)+'px'
}
window.addEventListener('resize',fitEventName)

if(pref.lines!==undefined)phrases.value=pref.lines
function savePrefs(){pref.lines=phrases.value;try{nt.memory.setItem(configKey,JSON.stringify(pref))}catch{}}
function checkbox(box,k,title,extra=''){let label=document.createElement('label');label.innerHTML='<input type="checkbox" id="'+k+'">'+extra+title;box.append(label);$(k).checked=pref[k]??true;$(k).onchange=()=>{pref[k]=check(k);savePrefs();sync()}}
for(let [k,v] of Object.entries(switches))checkbox(opts,k,v)
const pos=i=>(i%3)*50+'% '+Math.floor(i/3)*100+'%'
;['Renna','Elfo','Babbo Natale','Befana','Folletto','Guerriero'].forEach((v,i)=>checkbox($('cast'),'guest'+i,'<span id="label'+i+'">'+v+'</span>','<i class="portrait" style="background-position:'+pos(i)+'"></i>'))
phrases.oninput=savePrefs
$('gear').innerHTML=icon('M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M15 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0')
$('gear').onclick=()=>{clearTimeout(timer);stopListening();settings.showModal()}
settings.onclose=()=>{stopListening();stopMusic();schedule()}
info.onclose=()=>schedule()
function sync(){snow.hidden=!check('winter');document.body.classList.toggle('still',!check('twinkle'));if($('meter'))$('meter').hidden=method==='shake'&&!check('motion');if(!check('music'))stopMusic();if(phase==='pair')next.textContent=check('party')?'Regalo aperto!':afterLabel();if(phase==='celebrate'){if(!check('party')){endShow();phase='pair';next.textContent=afterLabel()}else visual()}}
function stopMusic(){mix(false);if(voice){mixer.forget(voice);voice.pause();voice=null};notes.forEach(clearTimeout);notes=[];listen.textContent='▶ Prova audio'}
function fanfare(){stopMusic();if(!on||!check('music'))return
mix(true);if(clip){voice=new Audio(clip);mixer.link(voice,'fx');voice.onended=stopMusic;let current=voice;voice.play().catch(()=>{if(voice===current){$('giftInfo').textContent='Audio non disponibile. Uso la fanfara.';tune()}})}else tune()}
function tune(){let seq=[523,659,784,1047,0,784,1047,1319,0,1568,1319,1047,1568];seq.forEach((f,i)=>{if(f)notes.push(setTimeout(()=>{if(on&&check('music')){bell(f,.8);bell(f/2,1.15)}},i*140))});notes.push(setTimeout(stopMusic,3000))}
listen.onclick=()=>{if(listen.textContent.includes('Ferma'))return stopMusic();if(!on||!check('music'))return alert('Attiva l’audio generale e l’audio della festa.');fanfare();listen.textContent='■ Ferma audio'}
song.onchange=()=>{stopMusic();if(clip.startsWith("blob:"))URL.revokeObjectURL(clip);clip=song.files.length?URL.createObjectURL(song.files[0]):defaultGift;$('giftInfo').textContent=song.files[0]?.name||'e-bellissimo.mp3'}
$('resetGift').onclick=()=>{song.value='';song.onchange()}
function face(el,i){el.style.backgroundImage=custom[i]?'url("'+custom[i]+'")':'';el.style.backgroundPosition=custom[i]?'center':pos(i);el.style.backgroundSize=custom[i]?'contain':'';el.style.backgroundRepeat='no-repeat'}
const mixer=StageMixer({level:$('level'),enabled:()=>on,changed:()=>{mix();nt.dirty()}})
let backing=new Audio();backing.loop=true
let fallbackMusic, wantsMusic=false,trackUrl=defaultSong,ducked=false,serial=6
backing.preload='auto';backing.src=trackUrl;mixer.link(backing,'music',1,true)
let waitingGesture=false,musicRequest=0
function indicateMusic(){
 const enabled=wantsMusic&&!waitingGesture
 const text=!trackUrl?'Nessun sottofondo':enabled?'Pausa sottofondo':'Riprendi sottofondo'
 const action=enabled?'M15 14v7M20 14v7':'M15 13l6 4-6 4z'
 const notes='M9 17V5l11-2v6M9 17c0 4-7 6-7 2s7-6 7-2Z'
 const quick=$('musicQuick')
 quick.innerHTML=icon(notes+' '+action)
 quick.classList.toggle('paused',!enabled)
 quick.title=text;quick.setAttribute('aria-label',text)
 $('slideMusic').innerHTML=icon(notes+' '+action)+' '+(enabled?'Pausa musica':'Riprendi musica')
 $('slideMusic').setAttribute('aria-label',text)
 $('pauseTrack').textContent=enabled?'Pausa':'Riproduci'
 for(const el of [quick,$('slideMusic'),$('pauseTrack')])el.disabled=!trackUrl
}
function startDefault(e){
 if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return
 if(e.target.closest?.('#musicQuick,#slideMusic,#pauseTrack,#sound'))return
 if(waitingGesture&&wantsMusic&&on&&!singing&&$('hall').hidden&&$('timeUp').hidden)playback()
}
document.addEventListener('click',startDefault,true)
document.addEventListener('keydown',startDefault,true)
function setBacking(enabled){
 wantsMusic=enabled;pref.backgroundPaused=!enabled;savePrefs()
 if(!enabled&&!backing.paused&&mixer.config.fade){
  ++musicRequest;settleMusic();indicateMusic()
  fadePair(backing,null,()=>{backing.pause();mixer.weight(backing,1);$('trackInfo').textContent='In pausa'})
  return
 }
 const rise=enabled&&backing.paused&&mixer.config.fade
 playback()
 if(rise&&!backing.paused)fadePair(null,backing)
}
$('resetBacking').onclick=()=>{
 $('removeTrack').click()
 backing.src=trackUrl=defaultSong
 setBacking(true)
}
const rosterIDs=new Set()
function mix(lower=ducked){ducked=lower;mixer.lower(hearing,lower||lowerShow||guest?.duck);$('vol').textContent=$('level').value+'%'}
$('level').oninput=()=>mix()
function playback(){
 settleMusic();if(!$('cinema').hidden){pauseBacking();return}
 const request=++musicRequest
 waitingGesture=false;backing.muted=!on
 indicateMusic()
 const info=$('trackInfo')
 if(!wantsMusic||!trackUrl||!on||!$('hall').hidden||singing||!$('timeUp').hidden){
  pauseBacking()
  info.textContent=trackUrl?(on?'In pausa':'Audio generale disattivato'):''
  return
 }
 mix()
 const ref=trackUrl
 backing.play().then(()=>{
  if(request===musicRequest)info.textContent=ref===fallbackMusic?'In riproduzione · ritornello incluso':'In riproduzione continua'
 }).catch(e=>{
  if(request!==musicRequest||e.name==='AbortError')return
  if(classic&&ref===defaultSong&&e.name!=='NotAllowedError'){
   backing.src=trackUrl=fallbackMusic;playback();return
  }
  waitingGesture=e.name==='NotAllowedError'
  if(!waitingGesture)wantsMusic=false
  indicateMusic()
  info.textContent=waitingGesture?'Premi Riproduci per avviare il sottofondo.':'Controlla il file o scegli un altro brano.'
 })
}
// Commit a replacement only after the new decoder has started successfully.
let fadeTimer,finishFade,candidate,trackName=''
function disposeAudio(el){
 const src=el.src
 el.pause();mixer.forget(el);el.removeAttribute('src');el.load()
 if(src.startsWith('blob:'))URL.revokeObjectURL(src)
}
function settleMusic(){
 clearInterval(fadeTimer)
 const finish=finishFade;finishFade=null;finish?.()
 if(candidate){disposeAudio(candidate);candidate=null}
 mixer.weight(backing,1)
}
function pauseBacking(){settleMusic();backing.pause()}
function fadePair(outgoing,incoming,finish){
 const start=performance.now(),duration=mixer.config.fade
 finishFade=finish
 function tick(){
  const x=duration?Math.min(1,(performance.now()-start)/duration):1
  if(incoming)mixer.weight(incoming,x)
  if(outgoing)mixer.weight(outgoing,1-x)
  if(x===1){
   clearInterval(fadeTimer);finishFade=null;finish?.()
  }
 }
 if(duration)fadeTimer=setInterval(tick,20)
 tick()
}
async function chooseBacking(file){
 if(!file)return
 settleMusic()
 const fresh=candidate=new Audio()
 fresh.loop=true;fresh.src=URL.createObjectURL(file)
 mixer.link(fresh,'music',0,true)
 const info=$('trackInfo')
 info.textContent='Apertura del brano…'
 try{
  await fresh.play()
  if(candidate!==fresh)return
  candidate=null
  const old=backing;backing=fresh;trackUrl=fresh.src;trackName=file.name
  musicRequest++;waitingGesture=false;wantsMusic=true;pref.backgroundPaused=false;savePrefs();nt.dirty()
  indicateMusic()
  if(!on||singing||!$('hall').hidden||!$('timeUp').hidden||!$('cinema').hidden){
   disposeAudio(old);playback()
  }else{
   info.textContent='In riproduzione · '+trackName
   fadePair(old,fresh,()=>disposeAudio(old))
  }
 }catch{
  if(candidate!==fresh)return
  candidate=null;disposeAudio(fresh)
  info.textContent='Brano non riproducibile. Selezione precedente mantenuta.'
 }
}
$('track').onchange=()=>{chooseBacking($('track').files[0]);$('track').value=''}

$('musicQuick').onclick=$('slideMusic').onclick=$('pauseTrack').onclick=()=>setBacking(waitingGesture||!wantsMusic)

$('removeTrack').onclick=()=>{wantsMusic=false;trackName='';pauseBacking();backing.removeAttribute('src');backing.load();if(trackUrl.startsWith('blob:'))URL.revokeObjectURL(trackUrl);trackUrl='';$('track').value='';playback()}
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
clearMedia.onclick=()=>{if(!confirm("Rimuovere i file audio e tutti gli ospiti caricati?"))return;song.value='';song.onchange();$('removeTrack').click();for(let i of rosterIDs)URL.revokeObjectURL(custom[i]);rosterIDs.clear();custom={};$('roster').replaceChildren();$('howMany').textContent='0';$('fileStatus').textContent='';if(phase==='celebrate')visual()}
let wanderId=0,nutLast='',pressure=0,pointer=null,prevX=0,prevY=0,lastTick=0
const bottleEl=$('bottle'),gunEl=$('weapon'),nutEl=$('nut')
$('quips').value=pref.quips??['Uè! È un albero di Natale, mica il poligono!','Stavo dormendo, {nome}!','Qua ci abito io, compare!','Il torrone sì, le mie nocciole no!','Con tutta la montagna, proprio casa mia?','E mo’ chi me li rimette a posto i rami?','Piano, che ho appena messo a letto i pinoli!'].join('\n')
$('quips').oninput=()=>{pref.quips=$('quips').value;savePrefs()}
function effectsOff(){clearTimeout(wanderId);pressure=0;pointer=null;gunEl.hidden=bottleEl.hidden=nutEl.hidden=true;document.body.classList.remove('gunning');$('plug').style.visibility='';bottleEl.style.transform='';gunEl.style.transition='';gunEl.style.transform='';for(let el of [gunEl,bottleEl])el.getAnimations().forEach(a=>a.cancel())}
function noise(pop=false){if(!on||!check('chimes')||!window.AudioContext)return;audio??=new AudioContext();audio.resume();let t=audio.currentTime
let buf=audio.createBuffer(1,Math.floor(audio.sampleRate*.65),audio.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(audio.sampleRate*(pop?.022:.093)))
let src=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain();src.buffer=buf;filter.type='lowpass';filter.frequency.setValueAtTime(pop?1800:6200,t);filter.frequency.exponentialRampToValueAtTime(190,t+.19);amp.gain.value=pop?.22:.48;src.connect(filter).connect(amp).connect(mixer.effects(audio));src.start()
let osc=audio.createOscillator(),v=audio.createGain();osc.frequency.setValueAtTime(pop?780:195,t);osc.frequency.exponentialRampToValueAtTime(pop?160:38,t+.13);v.gain.value=.29;v.gain.exponentialRampToValueAtTime(.0001,t+.32);osc.connect(v).connect(mixer.effects(audio));osc.start();osc.stop(t+.34)}
function hunt(){
gunEl.hidden=false;document.body.classList.add('gunning');let a=document.createElement('i');a.id='target';tree.append(a);tree.onclick=fireGun
function wander(){if(busy||phase!=='ready'||method!=='shot')return
let y=23+Math.random()*55,x=50+(Math.random()-.5)*y*.86,r=tree.getBoundingClientRect(),duration=400+Math.random()*550
a.style.transitionDuration=duration+'ms';a.style.top=y+'%';a.style.left=x+'%';gunEl.style.transition='transform '+duration+'ms ease-in-out'
let angle=Math.atan2(r.x+r.width*x/100-innerWidth*(innerWidth>innerHeight?.87:.94),innerHeight*1.05-r.y-r.height*y/100)*180/Math.PI
gunEl.style.transform='rotate('+angle+'deg)';wanderId=setTimeout(wander,duration+60)}wander()}
function fly(r){for(let i=0;i<14;i++){let b=document.createElement('div'),sign=i%2?1:-1;b.className='birdie';b.style.left=(r.x+r.width*(.27+Math.random()*.46))+'px';b.style.top=(r.y+r.height*(.26+Math.random()*.4))+'px'
b.innerHTML='<svg viewBox="0 0 100 52"><path fill="#101934" stroke="#859abe" stroke-width="1" d="M1 4Q31 3 49 27Q68 1 99 5Q67 17 56 40L60 50L48 45L39 49L43 38Q30 15 1 4"/></svg>';document.body.append(b)
let h=12+Math.random()*58;b.animate([{transform:'scale(.2)'},{transform:'translate('+sign*11+'vw,-12vh) scale(1)',offset:.32},{transform:'translate('+sign*76+'vw,-'+h+'vh) scale(.53)'}],{duration:1100+Math.random()*950,delay:i*39,fill:'both'}).onfinish=()=>b.remove()}}
async function fireGun(){
if(busy||phase!=='ready'||method!=='shot')return;busy=true;actions.hidden=true;clearTimeout(wanderId)
let cross=$('target'),r=cross.getBoundingClientRect();side=r.left<innerWidth*.5?-1:1;power=.82;cross.remove()
gunEl.style.transform=getComputedStyle(gunEl).transform;gunEl.style.transition='none';playBlast()
$('flash').animate([{opacity:1,scale:.6},{opacity:.75,scale:1.55},{opacity:0,scale:2}],190)
gunEl.animate([{translate:'-50% 0'},{translate:'-50% 7vh',offset:.17},{translate:'-50% 3vh',offset:.5},{translate:'-50% 60vh'}],{duration:720,fill:'forwards'})
fir.animate([{rotate:'0deg'},{rotate:'-4deg'},{rotate:'3deg'},{rotate:'0deg'}],530)
if(check('birds'))fly(tree.getBoundingClientRect())
await wait(370)
let lines=$('quips').value.split('\n').map(l=>l.trim()).filter(Boolean)
if(check('squirrel')){nutLast=choose(lines,nutLast);$('nutText').hidden=!nutLast;$('nutText').textContent=(nutLast||'').replaceAll('{nome}',()=>order.length?people[order.at(-1)].name:'amico');nutEl.hidden=false;await wait(2650)}else await wait(490)
busy=false;draw()}
function pump(add){if(method!=='cork'||phase!=='ready'||busy)return
pressure=Math.min(100,pressure+add);$('bar').style.width=pressure+'%';$('pressureNum').textContent=Math.round(pressure)+'%'
bottleEl.getAnimations().forEach(a=>{if(!a.animationName)a.cancel()})
bottleEl.animate([{rotate:'0deg'},{rotate:(Math.random()<.5?1:-1)*(6+pressure*.08)+'deg'},{rotate:'0deg'}],180)
if(performance.now()-lastTick>110&&check('chimes')){lastTick=performance.now();bell(240+pressure*5,.13)}
if(pressure>=100)uncork()}
bottleEl.onpointerdown=e=>{if(busy)return;pointer=e.pointerId;bottleEl.setPointerCapture(pointer);prevX=e.clientX;prevY=e.clientY}
bottleEl.onpointermove=e=>{if(pointer!==e.pointerId||busy)return;let dist=Math.hypot(e.clientX-prevX,e.clientY-prevY);prevX=e.clientX;prevY=e.clientY;pump(Math.min(12,dist*100/Math.max(440,innerWidth*.55)))}
bottleEl.onpointercancel=bottleEl.onpointerup=()=>pointer=null
async function uncork(){busy=true;pointer=null;actions.hidden=true;power=1;side=1;noise(true)
let r=$('plug').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=tree.getBoundingClientRect(),dx=t.left+t.width*(.4+Math.random()*.24)-x,dy=t.top+t.height*(.3+Math.random()*.28)-y
$('plug').style.visibility='hidden';let p=$('missile');p.className='cork';p.style.left=x+'px';p.style.top=y+'px';p.hidden=false
for(let i=0;i<45;i++){let b=document.createElement('i');b.className='fizz';b.style.left=x+'px';b.style.top=y+'px';document.body.append(b);let vx=3+Math.random()*17,vy=10+Math.random()*24;b.animate([{opacity:1},{transform:'translate('+vx*.6+'vw,-'+vy+'vh)',offset:.6},{transform:'translate('+vx+'vw,-'+vy*.7+'vh)',opacity:0}],450+Math.random()*600).onfinish=()=>b.remove()}
bottleEl.animate([{translate:'-50% 0'},{translate:'-72% 3vh'},{translate:'-50% 0'}],440)
await p.animate(Array.from({length:25},(_,j)=>{let u=j/24;return {transform:'translate('+dx*u+'px,'+(dy*u-innerHeight*.51*u*(1-u))+'px) rotate('+u*600+'deg)'}}),690).finished
p.hidden=true;busy=false;draw()}
let giverId,receiverId,closing=false
function afterLabel(){return closing?'Mostra il riepilogo':order.length===people.length?'Ultimo regalo':'Prossimo turno →'}
function schedule(){clearTimeout(timer);if(showDesk?.cover||pendingChoice||singing||!groupBox.hidden||!$('cinema').hidden||!$('slidesView').hidden)return;if(phase==='pair'&&check('party')&&check('automatic')&&!document.querySelector('dialog[open]'))timer=setTimeout(()=>{if(!document.querySelector('dialog[open]')&&groupBox.hidden&&!singing&&$('slidesView').hidden)celebrate()},3000)}
function pair(g,r,final){giverId=g;receiverId=r;closing=final;phase='pair';next.textContent=check('party')?'Regalo aperto!':afterLabel();next.onclick=advance;showSingBtn();checkpoint();schedule()}
async function advance(){if(busy)return;if(phase==='pair'&&check('party'))return celebrate();clearTimeout(timer);endShow();if(closing)return recap();if(order.length<people.length)return turn()
busy=true;next.disabled=true;closing=true
await commitDraw('pair')
busy=false;next.disabled=false
let g=order.at(-1),r=order[0];result.querySelector('small').innerHTML='Ultimo regalo · '+nameOf(g)+' regala a';result.querySelector('h1').innerHTML=nameOf(r);result.querySelector('.ball').replaceWith(ball(r,'min(31vh,50vw)',50,31,false));if(check('chimes'))bell(1047);pair(g,r,true)}
function choose(a,last){let b=a.filter(x=>x!==last);if(!b.length)b=a;return b.length?b[pick(b.length)]:null}
function celebrate(resuming=false){clearTimeout(timer);if(phase!=='pair'||!check('party'))return;phase='celebrate';document.body.classList.add('fest');show.hidden=false;next.textContent=afterLabel();checkpoint();visual();if(!resuming)fanfare()}
function visual(){neon.hidden=!check('sign');town.hidden=!check('village');let a=[0,1,2,3,4,5,...rosterIDs].filter(i=>check('guest'+i));lastActor=choose(a,lastActor);$('guest').hidden=!check('characters')||lastActor===null;if(!$('guest').hidden){face(actor,lastActor);let lines=phrases.value.split('\n').map(l=>l.trim()).filter(Boolean);lastLine=choose(lines,lastLine);bubble.hidden=!check('speech')||!lastLine;let msg=(lastLine||'').replaceAll('{dona}',()=>people[giverId].name).replaceAll('{riceve}',()=>people[receiverId].name);bubble.textContent=msg;bubble.style.maxHeight='none';bubble.style.overflow='visible';bubble.style.fontSize='';let size=parseFloat(getComputedStyle(bubble).fontSize);while(bubble.offsetHeight>innerHeight*.19&&size>12)bubble.style.fontSize=--size+'px';if(bubble.offsetHeight>innerHeight*.21){bubble.style.maxHeight='21vh';bubble.style.overflow='auto';bubble.style.pointerEvents='auto'}}
spark.hidden=!check('confetti');token++;if(!spark.hidden)burst(token)}
function endShow(){singBtn.hidden=true;document.body.classList.remove('fest');token++;show.hidden=town.hidden=spark.hidden=true;stopMusic()}
const colors=['#ff2255','#ffd651','#00ffd0','#ff70eb','#8bdfff','#fff']
for(let pts of [[[7,48],[18,34],[26,52]],[[9,54],[24,54]],[[8,64],[25,64]],[[23,58],[31,48],[38,58]],[[28,62],[38,62]],[[65,58],[73,48],[80,57]],[[72,51],[81.5,35],[92,47]],[[76,54],[91,54]],[[75,64],[91,64]]]){
for(let j=1;j<pts.length;j++){let [x,y]=pts[j-1],[u,v]=pts[j],n=Math.ceil(Math.hypot(u-x,(v-y)*.57));for(let l=0;l<n;l++){let el=document.createElement('i');el.style.cssText='left:'+(x+(u-x)*l/n)+'%;top:'+(y+(v-y)*l/n+Math.sin(l/n*Math.PI)*.8)+'%;color:'+colors[l%6]+';animation-delay:-'+l*.19+'s';town.append(el)}}}
function burst(id){let w=spark.width=innerWidth,h=spark.height=innerHeight,c=spark.getContext('2d'),start=performance.now(),bits=Array.from({length:240},(_,j)=>[j%2?w:0,h*.92,(j%2?-1:1)*(.06+Math.random()*.5)*w,-h*(.5+Math.random()*1.25),Math.random()*.65,colors[j%6],3+Math.random()*6])
function frame(t){if(id!==token)return;c.clearRect(0,0,w,h);for(let [x,y,dx,dy,delay,color,r] of bits){let s=(t-start)/1000-delay;if(s<0)continue;c.save();c.translate(x+s*dx,y+s*dy+.65*h*s*s);c.rotate(s*r);c.fillStyle=color;c.fillRect(-r/2,-r,r*Math.sin(s*9),2*r);c.restore()}if(t-start<4100)requestAnimationFrame(frame)}requestAnimationFrame(frame)}

full.innerHTML=icon('M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6')
full.onclick=async()=>{try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}catch{alert('Premi F11 per lo schermo intero.')}}
on=pref.sound!==false
function speaker(){sound.innerHTML=icon('M3 9h4l5-4v14l-5-4H3z '+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6'));sound.title=on?'Disattiva audio generale':'Attiva audio generale';sound.setAttribute('aria-label',sound.title)}
speaker()
function bell(f,d=.5){if(!on||!window.AudioContext)return;audio??=new AudioContext();audio.resume();let a=audio.createOscillator(),v=audio.createGain();a.frequency.value=f;v.gain.value=.105;v.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d);a.connect(v).connect(mixer.effects(audio));a.start();a.stop(audio.currentTime+d)}
sound.onclick=()=>{on=!on;mixer.apply();pref.sound=on;savePrefs();speaker();playback();if(!on){stopMusic();blast.pause()}else bell(880)}
help.onclick=()=>{stopListening();restart.hidden=busy||phase==='home';restart.textContent=demo?'Esci dalla demo':'Azzera sorteggio';info.showModal()}
restart.onclick=()=>{info.close();requestReset()}
function lights(){
 if(!classic){fir.innerHTML=phase==='home'?StageThemes.art(theme):'';return}
 fir.innerHTML=Array.from({length:34},(_,i)=>{let y=20+Math.random()*65;return '<i class="light" style="top:'+y+'%;left:'+(48+(Math.random()-.5)*y)+'%;animation-delay:-'+Math.random()*4+'s"></i>'}).join('')}
let pendingChoice=null,demoMenu,requestReset
const key='nt-gifts-v2'
function checkpoint(step=phase){
 if(step==='home')return
 const state={rosterAll:copyList(rosterAll),order,demo,step,method,closing:step!=='ready'&&closing,finished:step==='end'}
 try{
  nt.memory.setItem(key,JSON.stringify(state))
  if(demo)return true
  return nt.flush().then(()=>true,()=>false)
 }catch{
  $('saveWarning').hidden=false
  return false
 }
}
// Keep the same choice across retries. No animation identifies the winner
// until IndexedDB confirms the transaction, including the closing pair.
async function commitDraw(step){
 const dialog=$('drawHold')
 while(!demo){
  try{
   if(!await checkpoint(step))throw Error('Turno non disponibile.')
   if(dialog.open)dialog.close()
   $('saveWarning').hidden=true
   return
  }catch(e){
   $('holdReason').textContent=$('nightStatus').dataset.error==='true'?$('nightStatus').textContent:e.message
   dialog.oncancel=event=>event.preventDefault()
   $('backupDraw').onclick=()=>downloadTemp(new Blob([Nights.backup(nt.row)],{type:'application/json'}),'Serata-'+nt.row.day+'-recupero.json')
   if(!dialog.open)dialog.showModal()
   await new Promise(resolve=>{
    $('retryDraw').disabled=false
    $('retryDraw').onclick=()=>{$('retryDraw').disabled=true;resolve()}
   })
  }
 }
}
function validateGame(state){
 const roster=state.rosterAll||[...state.people,...(state.awayPeople||[]).map(p=>({...p,present:false}))]
 const all=parseBook(JSON.stringify({format:'natale-terrone-1',guests:roster.map(p=>({name:p.name,present:p.present??true,pic:p.pic??''}))}))
 const n=all.filter(p=>p.present).length
 const ids=state.order
 if(n<2||all.some(p=>!p.name.trim())||!Array.isArray(ids)||ids.some(i=>!Number.isInteger(i)||i<0||i>=n)||new Set(ids).size!==ids.length)throw Error('Partita non valida')
 const step=state.finished?'end':!ids.length?'ready':state.step==='ready'&&ids.length<n?'ready':ids.length===1?'reveal':state.step==='celebrate'?'celebrate':'pair'
 if(step==='end'&&ids.length!==n)throw Error('Partita incompleta')
 return {all,step,ids,lastPair:ids.length===n&&!!state.closing}
}
function restoreGame(state){
 const {all,step,ids,lastPair}=validateGame(state)
 useRoster(all);demo=!!state.demo;order=ids;if(demo&&methods[state.method])selector.value=state.method
 if(!demo&&!draft.length){draft=copyList(rosterAll);storeBook()}
 document.body.className='play'
 if(step==='end'){head.hidden=actions.hidden=true;return recap(false)}
 if(step==='ready'){
  const same=Object.hasOwn(methods,state.method)&&state.method!=='random'&&(selector.value==='random'||selector.value===state.method)
  if(same)method=state.method
  return turn(same)
 }
 const r=lastPair?order[0]:order.at(-1),g=lastPair?order.at(-1):order.at(-2)
 head.hidden=actions.hidden=true;shade.hidden=result.hidden=false
 lights()
 mountBalls(people.map((_,i)=>i).filter(i=>!order.includes(i)),fir,people)
 result.innerHTML='<small></small><h1></h1><button class="primary" id="next"></button>'
 result.querySelector('small').textContent=g===undefined?'Comincia':(lastPair?'Ultimo regalo · ':'')+people[g].name+' regala a'
 result.querySelector('h1').textContent=people[r].name
 result.append(ball(r,'min(31vh,50vw)',50,31,false))
 if(!classic)return sequenceResult()
 if(g===undefined){phase='reveal';next.textContent='Prossimo turno';next.onclick=turn;return}
 pair(g,r,lastPair)
 if(step==='celebrate'&&check('party'))celebrate(true)
}

function home(){if(demo)selector.value=methods[pref.mode]?pref.mode:'random';cleanMode();$('saveWarning').hidden=true;try{nt.memory.removeItem(key)}catch{};phase='home';demo=false;order=[];useRoster([]);endShow();clearTimeout(timer);document.body.className='';sync();summary.hidden=shade.hidden=result.hidden=true;head.hidden=actions.hidden=tree.hidden=false;lights()
head.innerHTML='<h1></h1><small>Torroni Fuori Sede</small>';showBrand()
actions.innerHTML='<button class="primary" id="join">'+gift+' Inserisci partecipanti</button><button class="link" id="tryIt">'+icon('M7 4l12 8-12 8z')+'Modalità demo</button>'
homeCaption();join.onclick=openList;tryIt.onclick=()=>demoMenu()}
const bookKey='natale-terrone-rubrica-v1'
let entries=[],editingLive=false,drawnEntries=[],loadingList=false,storageIssue=false
const displayName=n=>n.trim().normalize('NFC').toLocaleLowerCase('it-IT')
function copyList(rows){return rows.map(p=>({name:p.name,present:p.present!==false,pic:p.pic||''}))}
function parseBook(value){
 const data=JSON.parse(value)
 if(data?.format!=='natale-terrone-1'||!Array.isArray(data.guests)||data.guests.length>24)throw Error('Scegli un elenco esportato da questo gioco.')
 return data.guests.map(p=>{
  if(!p||typeof p.name!=='string'||p.name.length>18||typeof p.present!=='boolean'||typeof p.pic!=='string'||p.pic.length>350000||p.pic&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p.pic))throw Error('Il file contiene dati o foto non validi.')
  return {name:p.name,pic:p.pic,present:p.present}
 })
}
function bookJSON(a){return JSON.stringify({format:'natale-terrone-1',guests:copyList(a)})}
function readBook(){
 try{const saved=nt.memory.getItem(bookKey);if(saved)draft=parseBook(saved)}catch{storageIssue=true}
}
function homeCaption(){
 if(phase==='home'&&$('join'))$('join').innerHTML=gift+(draft.length?' Gestisci partecipanti · '+draft.length:' Inserisci partecipanti')
}
function notice(){
 $('localNotice').classList.toggle('warning',storageIssue)
 $('localNotice').textContent=storageIssue?'Salvataggio locale non disponibile. Esporta l’elenco prima di uscire.':editingLive?'Le modifiche entrano in gioco quando premi Applica.':'Nomi, foto e presenze si salvano automaticamente in questo browser.'
}
function storeBook(){
 try{
  if(draft.length)nt.memory.setItem(bookKey,bookJSON(draft))
  else nt.memory.removeItem(bookKey)
  storageIssue=false
 }catch{storageIssue=true}
 notice();homeCaption()
}
function changed(){
 err.textContent='';attendance()
 if(!editingLive)storeBook()
}
function attendance(){
 const count=entries.filter(p=>p.present!==false).length
 start.textContent=editingLive?'Applica modifiche':entries.length?'Inizia · '+count+(count===1?' presente':' presenti'):'Inizia il sorteggio'
 $('headcount').textContent=entries.length?count+(count===1?' presente · ':' presenti · ')+(entries.length-count)+' sulla slitta':'Da 2 a 24 partecipanti'
 $('allHere').hidden=count===entries.length
 $('clearList').hidden=editingLive||!entries.length
 $('exportList').disabled=!entries.length&&!$('names').value.trim()
}
function openList(){
 if(busy||loadingList||!['home','ready'].includes(phase)||phase==='ready'&&demo)return
 if(hearing)stopListening()
 cancelCharge();resetDrag()
 editingLive=phase==='ready'
 entries=editingLive?copyList(rosterAll):draft
 drawnEntries=editingLive?order.map(i=>entries[rosterAll.indexOf(people[i])]):[]
 $('doneList').textContent=editingLive?'Annulla':'Salva e chiudi'
 $('rosterViews').hidden=$('importList').hidden=$('exportList').hidden=editingLive
 $('editNote').textContent=drawnEntries.length?'Per chi è già stato estratto puoi correggere nome e foto. La presenza resta bloccata.':'Usa il nome per ogni foto, ad esempio Danilo.jpg. Se il nome manca lo aggiungo.'
 $('names').value='';notice();edit();setup.showModal()
}
$('manageLive').innerHTML=icon('M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7M17 14q5 1 5 7')
$('manageLive').onclick=openList
function closeList(){
 if(loadingList)return
 if(!editingLive&&!appendNames())return
 if(!editingLive){
  storeBook()
  if(storageIssue&&entries.length&&!confirm('Questa lista è disponibile solo nella scheda corrente. Chiudere il pannello senza esportare?'))return
 }else $('names').value=''
 setup.close()
}
$('closeRoster').onclick=closeList
$('doneList').onclick=closeList
setup.oncancel=e=>{e.preventDefault();closeList()}
function validNames(){
 const names=entries.map(p=>displayName(p.name))
 const bad=names.findIndex((n,i)=>!n||names.indexOf(n)!==i)
 if(bad!==-1){
  const field=list.children[bad].querySelector('input[type=text]')
  field.setAttribute('aria-invalid','true');field.focus();field.select()
  err.textContent='Completa i nomi e distingui gli omonimi con un’iniziale.';return false}
 return true
}
function edit(){
 const y=list.scrollTop
 list.replaceChildren();err.textContent=''
 entries.forEach((p,i)=>{
  const row=document.createElement('div'),locked=drawnEntries.includes(p)
  row.className='guestRow'
  row.innerHTML='<div class="portrait"><button class="round"></button><button class="noPic">×</button></div><input type="text" maxlength="18" aria-label="Nome"><label class="present"><input type="checkbox"><span></span></label><button class="removePerson">×</button>'
  const [block,input,label,del]=row.children,[photo,clear]=block.children,[tick,tag]=label.children
  list.append(row)
  function titles(){
   photo.title=(p.pic?'Cambia foto di ':'Foto di ')+p.name
   clear.title='Togli foto di '+p.name;clear.setAttribute('aria-label',clear.title)
   tick.setAttribute('aria-label','Presente '+p.name)
   del.title='Rimuovi '+p.name;del.setAttribute('aria-label',del.title)
  }
  function updatePic(){
   photo.innerHTML=p.pic?'':cam
   photo.style.backgroundImage=p.pic?'url("'+p.pic+'")':'none'
   clear.hidden=!p.pic;titles()
  }
  function state(){
   tick.checked=p.present!==false
   tag.textContent=locked?'Estratto':tick.checked?'Presente':'Assente'
   row.classList.toggle('away',!tick.checked)
  }
  tick.disabled=del.disabled=locked;del.hidden=locked
  label.classList.toggle('locked',locked)
  input.value=p.name
  input.oninput=()=>{input.removeAttribute('aria-invalid');p.name=input.value;titles();changed()}
  tick.onchange=()=>{p.present=tick.checked;state();changed()}
  del.onclick=()=>{if(!locked&&confirm('Rimuovere '+p.name+' e la sua foto dall’elenco?')){entries.splice(i,1);edit();changed()}}
  clear.onclick=()=>{if(confirm('Togliere la foto di '+p.name+'?')){p.pic='';updatePic();changed()}}
  photo.onclick=()=>{
   const f=document.createElement('input');f.type='file';f.accept='image/*'
   f.onchange=()=>runLoad(async()=>{if(!f.files.length)return;p.pic=await compactPic(f.files[0]);updatePic();changed()})
   f.click()
  }
  updatePic();state()
 })
 list.scrollTop=y;attendance()
}
function appendNames(){
 const names=$('names').value.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean)
 if(!names.length)return true
 if(entries.length+names.length>24||names.some(n=>n.length>18)){err.textContent='Massimo 24 persone e 18 caratteri per nome.';return false}
 entries.push(...names.map(name=>({name,present:true,pic:''})))
 $('names').value='';edit();changed();list.scrollTop=list.scrollHeight;return true
}
add.onclick=appendNames
$('names').oninput=attendance
$('names').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();appendNames()}}
$('allHere').onclick=()=>{entries.forEach(p=>p.present=true);edit();changed()}
$('clearList').onclick=()=>{
 if(!editingLive&&confirm('Eliminare tutti i nomi e le foto salvati in questo browser? Esporta prima una copia se vuoi conservarli.')){
  entries.length=0;$('names').value='';edit();changed()
 }
}
async function compactPic(file){
 const img=await createImageBitmap(file)
 try{
  const side=Math.min(img.width,img.height),c=document.createElement('canvas')
  c.width=c.height=288
  c.getContext('2d').drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,288,288)
  return c.toDataURL('image/jpeg',.84)
 }finally{img.close()}
}
async function runLoad(fn){
 if(loadingList)return
 loadingList=true;setup.inert=true;err.textContent='Caricamento…'
 try{await fn()}catch{err.textContent='File non leggibile. Controlla il formato e riprova.'}
 finally{loadingList=false;setup.inert=false;attendance()}
}
$('manyPics').onclick=()=>{if(appendNames()&&validNames())$('picBatch').click()}
$('picBatch').onchange=()=>{
 const files=Array.from($('picBatch').files);$('picBatch').value=''
 if(!files.length)return
 runLoad(async()=>{
  let failed=[],jobs=[],seen=new Set(),available=24-entries.length
  for(const file of files){
   const name=file.name.replace(/\.[^.]+$/,'').replace(/_/g,' ').trim(),k=displayName(name)
   const person=entries.find(p=>displayName(p.name)===k)
   if(!name||name.length>18||seen.has(k)||(!person&&!available)){failed.push(file.name);continue}
   seen.add(k);if(!person)available--
   jobs.push({file,name,person})
  }
  if(jobs.some(j=>j.person?.pic)&&!confirm('Sostituire le foto già presenti per i nomi corrispondenti?')){err.textContent='Caricamento annullato.';return}
  let count=0
  for(const [i,{file,name,person}] of jobs.entries()){
   err.textContent='Preparazione foto '+(i+1)+' di '+jobs.length+'…'
   try{
    const pic=await compactPic(file)
    if(person)person.pic=pic;else entries.push({name,present:true,pic})
    count++
   }catch{failed.push(file.name)}
  }
  edit();changed()
  err.textContent=count+' foto caricate.'+(failed.length?' File saltati per nome, formato o limite di 24 persone — '+failed.join(', '):'')
 })
}
$('exportList').onclick=()=>{
 if(editingLive||!appendNames()||!entries.length||!validNames())return
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([bookJSON(entries)],{type:'application/json'}))
 a.download=fileLabel+'-partecipanti.json';document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
$('importList').onclick=()=>{if(!editingLive)$('jsonList').click()}
$('jsonList').onchange=()=>{
 const file=$('jsonList').files[0];$('jsonList').value=''
 if(!file||editingLive)return
 runLoad(async()=>{
  if(file.size>9000000)throw Error()
  const guests=parseBook(await file.text())
  if(!guests.length||guests.some(p=>!p.name.trim())||new Set(guests.map(p=>displayName(p.name))).size!==guests.length)throw Error()
  for(const p of guests)if(p.pic){const img=new Image();img.src=p.pic;await img.decode();if(img.width>512||img.height>512)throw Error()}
  if((entries.length||$('names').value.trim())&&!confirm('Sostituire l’elenco attuale con le '+guests.length+' persone del backup?')){err.textContent='Importazione annullata.';return}
  entries=draft=guests;$('names').value='';edit();changed()
 })
}
start.onclick=()=>{
 if(loadingList||!appendNames()||!validNames())return
 const active=entries.filter(p=>p.present!==false)
 if(active.length<2){err.textContent='Servono almeno due presenti per il sorteggio.';return}
 const updatedOrder=drawnEntries.map(p=>active.indexOf(p))
 if(updatedOrder.includes(-1)){err.textContent='Chi è stato estratto deve rimanere tra i presenti.';return}
 const finishNow=editingLive&&updatedOrder.length===active.length
 if(finishNow&&!confirm(!classic?'Mostrare l’ordine finale?':'Non restano altri nomi da estrarre. Passare all’ultimo regalo?'))return
 entries.forEach(p=>p.name=p.name.trim());draft=copyList(entries);storeBook();setup.close()
 if(!editingLive){begin(copyList(draft),false);return}
 useRoster(copyList(draft));order=updatedOrder
 if(finishNow){
  cleanMode();if(!classic){head.hidden=actions.hidden=true;return recap()}head.hidden=actions.hidden=true;shade.hidden=result.hidden=false
  result.innerHTML='<small></small><h1></h1><button class="primary" id="next"></button>'
  result.append(ball(order[0],'min(31vh,50vw)',50,31,false))
  closing=false;advance()
 }else turn(true)
}

function ball(i,w,x,y,label=true,roster=people){let p=roster[i],b=document.createElement('div');b.className='ball';b.title=p.name;b.style.cssText='width:'+w+';left:'+x+'%;top:'+y+'%;--c:'+['#e91c38','#008972','#3665bf','#bf2878','#bf6007'][i%5];b.innerHTML=(p.pic?'<img src="'+p.pic+'">':'<strong>'+esc(p.name[0].toUpperCase())+'</strong>')+(label?'<b><span>'+esc(p.name)+'</span></b>':'');return b}
function useRoster(a){rosterAll=a;people=a.filter(p=>p.present!==false)}
function begin(a,d){
 if(loadFailure&&!d){
  nt.status('Ripristino parziale. Apri Serate, scarica il backup e crea una nuova serata.',true)
  return
 }
 demo=d;useRoster(a);order=[];document.body.className='play';if(check('chimes'))bell(660);turn()}
function mountBalls(ids,mount,roster){if(!ids.length)return
 if(!classic){
  const cols=Math.ceil(Math.sqrt(ids.length)),rows=Math.ceil(ids.length/cols)
  const size=Math.min(23,66/cols,51/rows)
  ids.forEach((i,j)=>{
   const row=Math.floor(j/cols),count=Math.min(cols,ids.length-row*cols)
   const x=50+(j%cols-(count-1)/2)*Math.min(38,96/cols)
   const y=48+(row-(rows-1)/2)*Math.min(35,91/rows)
   const node=ball(i,size+'%',x,y,true,roster)
   node.id=(mount===fir?'b':'photoBall')+i
   node.querySelector('b').style.maxWidth=(90/cols/size*100)+'%'
   mount.append(node)
  })
  requestAnimationFrame(()=>fitBallNames(mount))
  return
 }
 let n=ids.length,rows=n<=2?1:n<=5?2:n<=9?3:n<=14?4:n<=20?5:6,counts=Array.from({length:rows},(_,j)=>j+2)
while(counts.reduce((a,b)=>a+b)>n){for(let j=0;j<rows&&counts.reduce((a,b)=>a+b)>n;j++)if(counts[j]>1)counts[j]--}
let k=0;counts.forEach((c,j)=>{let y=rows===1?53:29+j*49/(rows-1),step=Math.min(31,(y+7)/c);for(let l=0;l<c;l++){let i=ids[k++],b=ball(i,Math.min(17,45/rows,step*.74)+'%',50+(l-(c-1)/2)*step,y,true,roster);b.id=(mount===fir?'b':'photoBall')+i;b.querySelector('b').style.maxWidth=(step/Math.min(17,45/rows,step*.74)*98)+'%';mount.append(b)}})
 requestAnimationFrame(()=>fitBallNames(mount))
}
function fitBallNames(mount){
 for(const name of mount.querySelectorAll('.ball b span')){
  name.style.transform=''
  const box=name.parentElement
  if(box.clientWidth>8&&name.offsetWidth>box.clientWidth-6)name.style.transform='scaleX('+Math.min(1,(box.clientWidth-6)/name.offsetWidth)+')'
 }
}
window.addEventListener('resize',()=>{fitBallNames(fir);fitBallNames($('allTree'))})
function turn(keepMode=false){closing=false;$('manageLive').hidden=demo;endShow();tree.hidden=false;tree.style.visibility='visible';fir.getAnimations().forEach(a=>a.cancel());phase='ready';power=0;side=1;shade.hidden=result.hidden=true;head.hidden=actions.hidden=false;lights();let ids=people.map((_,i)=>i).filter(i=>!order.includes(i));mountBalls(ids,fir,people)
head.innerHTML=!classic?'<small>'+(demo?'Demo · ':'')+'Estrazione '+(order.length+1)+' di '+people.length+'</small><h1>Chi sarà <em>il prossimo?</em></h1>':'<small>'+(demo?'Demo · ':'')+(order.length?'Regalo '+order.length+' di '+people.length:'Primo sorteggio')+'</small><h1>'+(order.length?nameOf(order.at(-1))+', <em>tocca a te!</em>':'Chi <em>comincia?</em>')+'</h1>'
selectMode(keepMode===true);sync();fitLabels()}
function pick(n){if(n<1)throw Error('Nessuna pallina disponibile');let a=new Uint32Array(1);do{crypto.getRandomValues(a)}while(a[0]>=4294967296-4294967296%n);return a[0]%n}
tree.onpointerdown=e=>{if(method!=='shake'||phase!=='ready'||busy||!check('motion'))return;tree.setPointerCapture(e.pointerId);drag=lastX=e.clientX;lastTime=performance.now();power=0}
tree.onpointermove=e=>{if(drag===null||busy)return;let dx=e.clientX-lastX,t=performance.now(),speed=Math.abs(dx)/Math.max(8,t-lastTime);lastX=e.clientX;lastTime=t;if(dx)side=Math.sign(dx);power=Math.min(1,power+Math.abs(dx)*(1+Math.min(speed,3)*.65)/Math.max(240,tree.clientWidth*.68));$('bar').style.width=power*100+'%';fir.style.transform='rotate('+Math.max(-12,Math.min(12,(e.clientX-drag)/9))+'deg)';let balls=[...fir.querySelectorAll('.ball')];balls.forEach(b=>b.classList.remove('lit'));balls[Math.min(balls.length-1,Math.floor(power*balls.length*3)%balls.length)].classList.add('lit')}
function resetDrag(){drag=null;fir.style.transform='';fir.querySelectorAll('.lit').forEach(b=>b.classList.remove('lit'))}
tree.onpointerup=e=>{if(drag===null)return;let go=Math.abs(e.clientX-drag)>15||power>.1;resetDrag();if(go)draw()}
tree.onpointercancel=resetDrag
const allMethods={shake:'Scossa',shot:'Doppietta',cork:'Spumante',snowball:'Palla di neve',showtime:'Show',beat:'Applausometro',random:'A sorpresa'}
const methods=classic?allMethods:{shake:'Estrazione diretta',showtime:'Show',beat:'Applausometro',random:'A sorpresa'}
let method='shake',prevMode='',chargeId=0,chargeStart=0,taps=0,challenge='',aimX=0,aimY=0
const selector=$('modeChoice'),tasks=$('tasks'),stageBox=$('stage')
Object.entries(allMethods).forEach(([k,name])=>selector.add(new Option(methods[k]||name,k)))
selector.value=methods[pref.mode]?pref.mode:'random'
tasks.value=pref.tasks??['Fai uno stacchetto da villaggio turistico per 10 secondi.','Imita un parente che insiste per farti mangiare ancora.','Fai Babbo Natale bloccato nel traffico di Roma.','Vendi un torrone come in una televendita delle tre di notte.','Mima il rientro al Sud con cinque valigie e un solo biglietto.','Balla al rallentatore mentre gli altri battono le mani.','Imita una renna che ha perso il navigatore.','Canta «Tu scendi dalle stelle» in versione rock.','Fai una sfilata come se il tuo pacco fosse un abito di alta moda.','Fai il telecronista durante il taglio del panettone.'].join('\n')
tasks.oninput=()=>{pref.tasks=tasks.value;savePrefs()}
selector.onchange=()=>{if(!demo){pref.mode=selector.value;savePrefs()}if(!busy&&['ready','stage'].includes(phase)){phase='ready';selectMode()}}
function cleanMode(){lowerShow=false;releaseMic();$('applausePanel').hidden=true;effectsOff();$('prop').style.transform='';cancelAnimationFrame(chargeId);chargeStart=0;taps=0;stageBox.hidden=true;$('target')?.remove();$('prop').hidden=$('missile').hidden=true;tree.style.cursor='';tree.onpointerenter=tree.onpointerleave=tree.onclick=null;tree.onmousemove=null;resetDrag()}
function selectMode(keepMode=false){
cleanMode();let choice=selector.value;method=keepMode?method:choice==='random'?choose(Object.keys(methods).slice(0,-1),prevMode):choice;prevMode=method
let labels={shake:['Scuoti l’albero','Trascina e rilascia'],shot:['Spara!','Il mirino si muove da solo'],cork:['Agita la bottiglia','Pressione · <b id="pressureNum">0%</b>'],snowball:['Carica la palla','Tieni premuto e rilascia'],showtime:['Accendi i riflettori','Fai la prova e conquista gli applausi'],beat:['Attiva microfono','Fate rumore!']}
if(!classic)labels.shake=['Estrai un nome','Premi o trascina']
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
if(method==='cork'){bottleEl.hidden=false;tree.onclick=()=>pump(17);btnEl.title='Trascina la bottiglia avanti e indietro oppure premi più volte'}
if(method==='snowball'){btnEl.onclick=e=>{if(e.detail===0)activate()};btnEl.onpointerdown=e=>{btnEl.setPointerCapture(e.pointerId);charge()};btnEl.onpointerup=release;btnEl.onpointercancel=cancelCharge;$('prop').className='flurry';$('prop').textContent='❄';$('prop').hidden=false}
if(method==='beat'){$('applausePanel').hidden=false;$('manualDraw').hidden=false;stopListening()}
checkpoint()
}
function cancelCharge(){cancelAnimationFrame(chargeId);chargeStart=0;if(method==='snowball'&&$('bar'))$('bar').style.width='0'}
function charge(){if(busy||phase!=='ready'||chargeStart)return;chargeStart=performance.now();function pulse(){if(!chargeStart)return;power=.12+.88*Math.abs(Math.sin((performance.now()-chargeStart)/850));$('bar').style.width=power*100+'%';$('prop').style.transform='scale('+(1+power*.32)+') rotate('+(-12*power)+'deg)';chargeId=requestAnimationFrame(pulse)}pulse()}
function release(){if(!chargeStart)return;cancelCharge();activate()}
function activate(){if(busy||phase!=='ready')return
if(method==='showtime'){phase='stage';lowerShow=true;mix();stageBox.hidden=false;$('applause').focus();$('performer').textContent=order.length?people[order.at(-1)].name+', in scena!':'Tutti in scena!';newChallenge();if(check('chimes'))[392,523,659].forEach((f,i)=>setTimeout(()=>bell(f),110*i));return}
if(method==='shot')return fireGun();if(method==='cork')return pump(17);if(method==='snowball')return launch()
if(method==='beat')return listenCrowd()
draw()}
function newChallenge(){let lines=tasks.value.split('\n').map(s=>s.trim()).filter(Boolean);challenge=choose(lines,challenge)||(classic?'Improvvisa un balletto natalizio per dieci secondi!':'Improvvisa un balletto per dieci secondi!');$('taskText').textContent=challenge}
$('changeTask').onclick=newChallenge
function exitStageNow(){lowerShow=false;mix();stageBox.hidden=true;phase='ready';$('shake')?.focus()}
$('exitStage').onclick=exitStageNow
$('applause').onclick=()=>{if(phase!=='stage')return;exitStageNow();power=.9;draw()}
async function launch(){
 if(busy||phase!=='ready')return
 busy=true;actions.hidden=true;let from=$('prop').getBoundingClientRect(),to=tree.getBoundingClientRect(),sx=from.x+from.width/2,sy=from.y+from.height/2
 let x=to.x+to.width*(.29+power*.4),y=to.y+to.height*(.78-power*.51)
 let p=$('missile');p.className='flurry';p.style.left=sx+'px';p.style.top=sy+'px';p.hidden=false;$('prop').hidden=true
 let frames=Array.from({length:41},(_,i)=>{let u=i/40;return {transform:'translate(-50%,-50%) translate('+(x-sx)*u+'px,'+((y-sy)*u-innerHeight*.83*u*(1-u))+'px) rotate('+u*540+'deg) scale('+(1.15-.73*u)+')'}})
 await p.animate(frames,{duration:950-340*power}).finished.catch(()=>{});p.hidden=true;snowImpact(x,y);if(check('chimes'))bell(184,.28);busy=false;draw()
}
function decoratePines(){for(let flip of [false,true])for(let row=0;row<8;row++){let n=4+row,y=6.5+row*9.5,width=3.7+row*.88
for(let j=0;j<n;j++){let i=document.createElement('i'),f=j/(n-1),x=.45+f*width;i.className='pine';i.style.cssText='left:'+(flip?99.6-x:x)+'%;top:'+(y+(flip?1.5:0)+Math.sin(f*Math.PI*.85)*3-f*1.2)+'%;color:'+colors[(j+row*3)%6]+';animation-delay:-'+(.19*j+row*.22)+'s';town.append(i)}}}
decoratePines()

document.onkeydown=e=>{if(pendingChoice)return;if(!$('slidesView').hidden){
 if(document.querySelector('dialog[open]'))return
 if(e.code==='Escape'){e.preventDefault();if(e.repeat)return;if(!$('take').hidden)$('abortTake').click();else $('backTree').click()}
 if(e.code==='ArrowRight'&&$('take').hidden&&e.target.tagName!=='SELECT'){
  if(!$('liveStyle').hidden){let v=$('liveStyle');v.selectedIndex=(v.selectedIndex+1)%v.length;v.onchange()}
  else $('skipSlide').click()
 }
 
 return}if(singing){if(['ArrowLeft','ArrowRight','Escape','Space'].includes(e.code))e.preventDefault();if(e.code==='Escape')closeK();if(e.code==='ArrowRight')jumpSong(1);if(e.code==='ArrowLeft')jumpSong(-1);if(e.code==='Space'&&!e.repeat)singAudio.paused?singAudio.play().catch(()=>{}):singAudio.pause();return}if(!groupBox.hidden){if(e.code==='Escape'||e.code==='Enter'||e.code==='Space')closePhoto();e.preventDefault();return}
if(document.querySelector('dialog[open]'))return
if(e.code==='Escape'&&phase==='stage'){exitStageNow();return}
if(e.target.matches('input,textarea,select,button:not(#shake,#next,#applause)'))return
if(e.code!=='Space'||!['ready','stage','reveal','pair','celebrate'].includes(phase))return
e.preventDefault();if(e.repeat||busy)return
if(phase==='stage'){$('applause').click();return}
if(phase==='ready'){if(method==='snowball')charge();else activate()}else $('next').click()
}
document.onkeyup=e=>{if(pendingChoice||!$("slidesView").hidden||singing||!groupBox.hidden)return;if(e.code==='Space'&&phase==='ready'&&method==='snowball'&&!document.querySelector('dialog[open]'))release()}
window.addEventListener('blur',()=>{cancelCharge();resetDrag()})
async function draw(replay){if(busy||phase!=='ready')return;busy=true;cleanMode();if(!power)power=.48;actions.hidden=true;let balls=[...fir.querySelectorAll('.ball')],chosen=Number.isInteger(replay)?$('b'+replay):balls[pick(balls.length)],id=+chosen.id.slice(1),giver=order.at(-1)
order.push(id)
await commitDraw(!classic||order.length===1?'reveal':'pair')
fir.animate([0,-6,6,-8,8,-6,5,-3,2,-1,0].map(a=>({transform:'rotate('+(check('motion')?a*side*(.5+power):0)+'deg)',easing:'ease-in-out'})),2450)
let last;for(let j=0;j<17;j++){last?.classList.remove('lit');last=j===16?chosen:balls[(j*(side>0?1:-1)+balls.length*20+Math.floor(power*7))%balls.length];last.classList.add('lit');if(check('chimes'))bell(440*2**([0,4,7,9,12,16,19][j%7]/12),.3);await wait(82+Math.round(230*(j/16)**4))}
await wait(350);let rect=chosen.getBoundingClientRect();chosen.style.visibility='hidden';shade.hidden=result.hidden=false;head.hidden=true;shade.animate([{opacity:0},{opacity:1}],{duration:850})
result.innerHTML='<small>'+(!classic?'Estrazione '+order.length: giver===undefined?'Comincia':nameOf(giver)+' regala a')+'</small><h1>'+nameOf(id)+'</h1><button class="primary" id="next"></button>';let big=ball(id,'min(31vh,50vw)',50,31,false);result.append(big);let r=big.getBoundingClientRect(),dx=rect.x+rect.width/2-innerWidth/2,dy=rect.y+rect.height/2-r.y-r.height/2
big.animate([{transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale('+rect.width/r.width+')'},{transform:'translate(-50%,-50%) translate('+(dx*.65+(check('motion')?side*power*innerWidth*.15:0))+'px,38vh) rotate(25deg) scale(.5)',offset:.52},{transform:'translate(-50%,-50%) scale(1.07)',offset:.9},{transform:'translate(-50%,-50%)'}],{duration:1250,easing:'ease-in-out'})
let final=people.length===order.length;next.textContent=final?(classic?'Ultimo regalo':'Mostra il riepilogo'): 'Prossimo turno  →';next.disabled=true;result.querySelectorAll('h1,small,button').forEach(el=>el.animate([{opacity:0},{opacity:1}],{delay:1080,duration:350,fill:'backwards'}));await wait(1200);if(check('chimes'))[523,659,784,1047].forEach((f,i)=>setTimeout(()=>bell(f,1.3),120*i));phase='reveal';busy=false;next.disabled=false
if(!classic)return sequenceResult()
if(giver===undefined)next.onclick=turn;else pair(giver,id,false)}
function sequenceResult(){
 phase='reveal'
 result.querySelector('small').textContent='Estrazione '+order.length+' di '+people.length
 const done=order.length===people.length
 next.textContent=done?'Mostra il riepilogo':'Estrai ancora →'
 next.onclick=()=>done?recap():turn()
}
async function downloadHistory(){
 const list=order.map(id=>people[id]),n=list.length,cols=n>10?2:1,rows=Math.ceil(n/cols)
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
 label(eventName+yearSuffix(),w/2,135,'bold italic 92px Georgia',white,w-100)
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
  const j=(i+1)%n,x=60+1080*Math.floor(i/rows),y=330+158*(i%rows)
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
 label(classic?'Chi dona   →   Chi riceve':theme.wishes,w/2,h-37,'bold 26px Arial',gold,w-100)
 canvas.toBlob(blob=>{
  if(!blob){alert('Riprova il download o salva l’elenco in testo.');return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fileLabel+yearSuffix('-')+(classic?'-regali.png':'-estrazione.png')
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 },'image/png')
}
function recap(auto=true){phase='end';checkpoint();tree.hidden=result.hidden=true;summary.hidden=false;summary.innerHTML='<h2>Il filo dei regali</h2><p>Ogni freccia va da chi dona a chi riceve.</p><div id="map"></div><footer><button class="primary" id="again">Torna all’inizio</button><button class="link" id="savePNG">Scarica PNG ↓</button><button class="link" id="save">Elenco TXT ↓</button></footer>';if(!classic){
 summary.querySelector('h2').textContent='Ordine di estrazione'
 summary.querySelector('p').textContent=eventName
 $('map').className='drawList'
 $('map').innerHTML=order.map((id,i)=>'<div><strong>'+(i+1)+'</strong>'+nameOf(id)+'</div>').join('')
}
if(demo)again.textContent='Esci dalla demo';again.onclick=()=>requestReset();save.onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([order.map((i,j)=>!classic?(j+1)+'. '+people[i].name:people[i].name+' → '+people[order[(j+1)%order.length]].name).join('\n')],{type:'text/plain;charset=utf-8'}));a.download=fileLabel+'.txt';a.click()};plot();$('savePNG').onclick=downloadHistory;if(auto&&!demo)downloadHistory()}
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
  const [u,v]=points[(j+1)%n]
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
function plot(){
 if(!classic)return
 const m=$('map'),w=m.clientWidth,h=m.clientHeight
 if(!w||!h)return
 const {points,links,d,gap,dy}=layoutGifts(order.length,w,h)
 m.style.setProperty('--label-width',Math.floor(gap*.9)+'px')
 const size=Math.min(1,gap/155,dy/95)
 const paths=links.map(({path,arrow:[x,y,angle]})=>
  '<path d="'+path+'" stroke="#ff374b" stroke-width="'+Math.max(2,4*size)+'" fill="none" stroke-linejoin="round"/>'+
  '<path fill="#ff6372" d="M-9 -10L11 0 -9 10Z" transform="translate('+x+' '+y+') rotate('+angle+') scale('+size+')"/>'
 ).join('')
 m.innerHTML='<svg aria-hidden="true">'+paths+'</svg>'
 points.forEach(([x,y],j)=>{
  const item=ball(order[j],d+'px',100*x/w,100*y/h)
  const from=people[order[j]].name,to=people[order[(j+1)%order.length]].name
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
 if(!result.hidden)fit(result.querySelector('h1'),.98)
 if(phase==='ready'&&!head.hidden){
  const h=head.querySelector('h1')
  h.style.fontSize=''
  const size=parseFloat(getComputedStyle(h).fontSize)
  const c=document.createElement('canvas').getContext('2d')
  c.font='bold italic '+size+'px Georgia'
  const room=innerWidth>innerHeight?Math.max(innerWidth*.36,2*document.querySelector('nav').getBoundingClientRect().left-innerWidth-16):innerWidth*.94
  h.style.fontSize=Math.min(size,size*room/c.measureText(h.textContent).width)+'px'
 }
}
new MutationObserver(fitLabels).observe(result,{childList:true,subtree:true})
new MutationObserver(fitLabels).observe(document.body,{attributes:true,attributeFilter:['class']})
// Group flakes by opacity. Sleep when another scene covers the canvas.
let snowTime=0,snowJob=0
const ctx=snow.getContext('2d')
const flakes=Array.from({length:8},(_,layer)=>Array.from({length:18},()=>({
 x:Math.random(),y:Math.random(),r:.5+(layer+Math.random())/4
})))
function resize(){
 fitLabels()
 const scale=Math.min(1,({24:960,30:1440,60:1920}[$('fps').value]||1440)/Math.max(innerWidth,innerHeight))
 snow.width=Math.round(innerWidth*scale);snow.height=Math.round(innerHeight*scale)
 ctx.setTransform(scale,0,0,scale,0,0)
 if(phase==='end')plot()
}
function runSnow(){
 cancelAnimationFrame(snowJob)
 if(!snow.hidden&&!document.hidden&&$('hall').hidden&&$('timeUp').hidden&&$('cinema').hidden)
  snowJob=requestAnimationFrame(snowfall)
}
function snowfall(t){
 snowJob=requestAnimationFrame(snowfall)
 if(t-snowTime<1000/Number($('fps').value)-1)return
 snowTime=t
 const w=innerWidth,h=innerHeight
 ctx.clearRect(0,0,w,h)
 for(const [i,group] of flakes.entries()){
  ctx.fillStyle='rgba(255,255,255,'+(.3+i*.05)+')';ctx.beginPath()
  for(const {x,y,r} of group){
   const px=x*w+14*Math.sin(t/1800+x*50),py=(y*h+t*r*.022)%h
   ctx.moveTo(px+r,py);ctx.arc(px,py,r,0,Math.PI*2)
  }
  ctx.fill()
 }
}
const snowObserver=new MutationObserver(runSnow)
for(const el of [snow,$('hall'),$('timeUp'),$('cinema')])snowObserver.observe(el,{attributes:true,attributeFilter:['hidden']})
document.addEventListener('visibilitychange',runSnow)
window.onresize=resize;resize();runSnow()
let rosterAll=[],micSession=0,micStream=null,micFrame=0,micNode=null,hearing=false,singing=false,previewK=false,lowerShow=false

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
function releaseMic(){
 ++micSession;cancelAnimationFrame(micFrame);micStream?.getTracks().forEach(t=>t.stop());micStream=null
 micNode?.disconnect();micNode=null;hearing=false;mix()
 $('testFill').style.width=$('crowdFill').style.width='0%'
 $('testMic').textContent='Prova microfono'
 if(method==='beat'&&$('shake')&&phase==='ready')$('shake').textContent='Attiva microfono'
}
function stopListening(){
 releaseMic();$('roomNoise').textContent='Soglia '+micLimit.value+' / 100';$('micReport').textContent='Microfono spento.'
}
function micError(test,error){
 releaseMic()
 $(test?'micReport':'roomNoise').textContent=error?inputs.describe(error):'Microfono scollegato. Controlla il dispositivo.'
 if(!test)$('manualDraw').hidden=false
}
function volume(samples){
 let sum=0;for(let s of samples)sum+=s*s
 return Math.max(0,Math.min(100,Math.round((10*Math.log10(sum/samples.length+1e-10)+70)*100/70)))
}
function selectedInput(id){return $(id).value?{deviceId:{exact:$(id).value}}:{}}
async function listenCrowd(test=false){
 if(hearing){stopListening();return}
 let session=++micSession
 hearing=true;mix();$('manualDraw').hidden=false
 let report=$(test?'micReport':'roomNoise'),fill=$(test?'testFill':'crowdFill')
 report.textContent='Consenti il microfono…'
 $(test?'testMic':'shake').textContent='Ferma microfono'
 try{
  audio??=new AudioContext();await audio.resume()
  if(session!==micSession)return
  let stream=await inputs.get({video:false,audio:{...selectedInput('micChoice'),echoCancellation:true,autoGainControl:false,noiseSuppression:false}})
  if(session!==micSession){stream.getTracks().forEach(t=>t.stop());return}
  micStream=stream;let meter=audio.createAnalyser();meter.fftSize=2048
  micNode=audio.createMediaStreamSource(stream);micNode.connect(meter)
  stream.getAudioTracks()[0].onended=()=>{if(session===micSession)micError(test)}
  const data=new Float32Array(meter.fftSize)
  let score=0,previous=performance.now(),warm=previous+550,peak=0
  function loop(now){
   if(session!==micSession)return
   if(!test&&(busy||phase!=='ready'||method!=='beat'||!groupBox.hidden||document.querySelector('dialog[open]'))){stopListening();return}
   meter.getFloatTimeDomainData(data)
   let level=volume(data),delta=Math.min(60,now-previous);previous=now;peak=Math.max(level,peak)
   fill.style.width=level+'%';report.textContent='Volume '+level+' / 100 · Soglia '+micLimit.value+(test?' · Picco '+peak:'')
   if(now>warm)score=Math.max(0,score+(level>=+micLimit.value?delta:-delta*.65))
   if(!test&&score>=250){power=level/100;releaseMic();draw();return}
   micFrame=requestAnimationFrame(loop)
  }
  micFrame=requestAnimationFrame(loop)
 }catch(e){if(session===micSession)micError(test,e)}
}
$('testMic').onclick=()=>listenCrowd(true)
$('manualDraw').onclick=()=>{if(method==='beat'&&!busy&&phase==='ready'){releaseMic();draw()}}
window.addEventListener('pagehide',releaseMic)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&hearing)stopListening()})
const blast=new Audio('assets/doppietta.mp3')
mixer.link(blast,'fx',.77)
function playBlast(){if(!on||!check('chimes'))return;blast.currentTime=0;blast.play().catch(()=>noise())}
function localFile(player,file){if(player.src.startsWith('blob:'))URL.revokeObjectURL(player.src);player.pause();player.src=URL.createObjectURL(file)}
$('shotFile').onchange=e=>{if(e.target.files[0])localFile(blast,e.target.files[0])}
$('resetShot').onclick=()=>{if(blast.src.startsWith('blob:'))URL.revokeObjectURL(blast.src);blast.src='assets/doppietta.mp3';$('shotFile').value=''}
$('tryShot').onclick=playBlast
const singAudio=$('singAudio'),singBtn=$('singNow'),defaultWords=!classic?'[00:00.00]Tutti in pista!':`[00:00.00]È Natale, siamo qua
[00:03.00]col torrone a metà!
[00:06.00]Gira il pacco, gira ancora
[00:09.00]chi lo scarta canta ora!
[00:12.00]Dalla punta fino al mare
[00:15.00]tutti insieme a festeggiare!
[00:18.00]Alza il calice lassù
[00:21.00]il regalo adesso sei tu!`
let songLines=[],lineIndex=-1,manual=false
function resetK(){if(singAudio.src.startsWith('blob:'))URL.revokeObjectURL(singAudio.src);singAudio.src=classic?'assets/ritornello.mp3':theme.music;$('baseFile').value=$('lyricFile').value='';$('verses').value=defaultWords;$('lineTime').value=0}
resetK()
$('singEnabled').checked=!!pref.karaoke
function showSingBtn(){singBtn.hidden=!check('singEnabled')||closing||!['pair','celebrate'].includes(phase)||singing}
$('singEnabled').onchange=()=>{pref.karaoke=check('singEnabled');savePrefs();showSingBtn()}
$('baseFile').onchange=e=>{let f=e.target.files[0];if(f)localFile(singAudio,f)}
$('lyricFile').onchange=async e=>{let f=e.target.files[0];if(f)$('verses').value=await f.text()}
$('defaultSong').onclick=resetK
function parseSong(text,interval){
 let lines=[],plain=[]
 for(let raw of text.split(/\r?\n/)){
  let tags=[...raw.matchAll(/\[(\d+):(\d{1,2}(?:[.,]\d+)?)\]/g)],value=raw.replace(/\[.*?\]/g,'').trim()
  if(!value)continue
  if(tags.length)for(let tag of tags)lines.push({at:Number(tag[1])*60+Number(tag[2].replace(',','.')),value})
  else plain.push(value)
 }
 manual=!lines.length&&interval<=0
 return lines.length?lines.sort((a,b)=>a.at-b.at):plain.map((value,i)=>({at:i*interval,value}))
}
function showLine(i){
 lineIndex=i;let el=$('skyLine')
 el.textContent=songLines[i]?.value||'♫';$('skyNext').textContent=songLines[i+1]?.value||''
 el.style.fontSize='';let size=parseFloat(getComputedStyle(el).fontSize)
 while(el.offsetHeight>innerHeight*.28&&size>16)el.style.fontSize=--size+'px'
 $('prevVerse').disabled=i<=0;$('nextVerse').disabled=i>=songLines.length-1
}
function syncSong(){
 if(!singing||manual)return
 let idx=-1;while(idx+1<songLines.length&&songLines[idx+1].at<=singAudio.currentTime)idx++
 if(idx!==lineIndex)showLine(idx)
}
function jumpSong(step){
 let i=Math.max(0,Math.min(songLines.length-1,lineIndex+step))
 if(!songLines.length)return
 if(!manual)singAudio.currentTime=songLines[i].at
 showLine(i)
}
function openK(preview){
 if(singing||busy)return
 clearTimeout(timer);stopMusic();stopListening();previewK=preview;singing=true
 if(preview)settings.close()
 pauseBacking();document.body.classList.add('singing');$('singScene').hidden=false
 songLines=parseSong($('verses').value,Math.max(0,+$('lineTime').value));showLine(manual?0:-1)
 singAudio.currentTime=0;singAudio.muted=!on
 $('singMsg').textContent=(!on?'Audio disattivato · ':'')+(manual?'Usa ← e → per cambiare verso':'Testo sincronizzato')
 singAudio.play().catch(()=>{$('singMsg').textContent='Verifica la base audio o premi Play.'})
 $('leaveSong').focus()
}
function closeK(){
 if(!singing)return
 singing=false;singAudio.pause();document.body.classList.remove('singing');$('singScene').hidden=true;playback()
 if(previewK)settings.showModal();else{showSingBtn();schedule()}
}
singAudio.onended=()=>{$('singMsg').textContent='Bravi! Premi Fine karaoke per tornare alla festa.'}
singAudio.ontimeupdate=singAudio.onseeked=syncSong
$('prevVerse').onclick=()=>jumpSong(-1);$('nextVerse').onclick=()=>jumpSong(1)
$('leaveSong').onclick=closeK;singBtn.onclick=()=>openK(false);$('tryK').onclick=()=>openK(true)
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
if(singing||busy||!groupBox.hidden||phase==='stage')return
let roster=phase==='home'?draft.filter(p=>p.name.trim()):rosterAll
if(!roster.length){openList();err.textContent='Aggiungi i partecipanti e premi Foto di gruppo.';return}
if(hearing)stopListening();if(classic){convoy(roster.filter(p=>p.present===false));roster=roster.filter(p=>p.present!==false)}photoFocus=document.activeElement;clearTimeout(timer);resetDrag();cancelCharge()
allTreeEl.style.backgroundImage=getComputedStyle(fir).backgroundImage
allTreeEl.replaceChildren()
for(let i=0;i<42;i++){let el=document.createElement('i'),y=22+Math.random()*60;el.className='light';el.style.cssText='top:'+y+'%;left:'+(48+(Math.random()-.5)*y)+'%;animation-delay:-'+Math.random()*4+'s';allTreeEl.append(el)}
if(roster.length)mountBalls(roster.map((p,i)=>i),allTreeEl,roster)
groupBox.hidden=false;document.body.classList.add('photograph');$('leavePhoto').focus({preventScroll:true});hintPhoto()
}
function closePhoto(){clearTimeout(photoTimer);document.body.classList.remove('photograph');groupBox.hidden=true;allTreeEl.replaceChildren();photoFocus?.focus({preventScroll:true});schedule()}
$('previewPhoto').onclick=()=>{if(!appendNames()||!validNames())return;if(!draft.length||draft.some(p=>!p.name.trim())){err.textContent='Inserisci i nomi per la foto.';return}setup.close();openPhoto()}
$('photoSign').onclick=$('photoQuick').onclick=openPhoto
$('leavePhoto').onclick=closePhoto;groupBox.onpointermove=hintPhoto;groupBox.onpointerdown=hintPhoto

readBook()
let recoveredGame=nt.row.game
if(!recoveredGame){
 try{
  const previous=JSON.parse(nt.memory.getItem(key)||'null')
  if(previous&&!previous.demo){validateGame(previous);recoveredGame=previous}
 }catch{nt.status('Il turno della versione precedente non è leggibile. I dati originali restano intatti.',true)}
}
home()
;(()=>{
const panel=$('applausePanel'),title=$('noiseTitle')
let neonTimer
new MutationObserver(()=>{
 clearInterval(neonTimer);title.textContent='FATE RUMORE!'
 if(panel.hidden)return
 let alt=false
 neonTimer=setInterval(()=>{
  alt=!alt
  title.innerHTML=alt?'FATE BO<span class="fault">RDE</span>LLO!<i></i><i></i><i></i>':'FATE RUMORE!'
 },3200)
}).observe(panel,{attributes:true,attributeFilter:['hidden']})
const view=$('slidesView'),config=$('slidesConfig'),album=$('memories'),alarm=new Audio(),clock=$('deadline')
let files=[],bag=[],last='',sequence=0,slideTimer,clockTimer,idle,finish=0,alarmUrl=theme.alarm,activeAlarm=false,local=false
mixer.link(alarm,'music');mixer.link(singAudio,'music');alarm.loop=true;alarm.preload='auto'
const warmCache=[];const spareBeat='assets/festa.mp3'
primeSong(spareBeat)
alarm.onerror=()=>{
 if(alarmUrl==='music/ora-dello-sbusto.mp3'&&alarm.src!==spareBeat&&!alarm.src.endsWith('/assets/festa.mp3')){
  alarm.src=spareBeat;$('timeFile').textContent='Base EDM inclusa · festa.mp3'
  if(activeAlarm&&on)playAlarm()
 }
}
alarm.src=alarmUrl
const target=new Date(nt.row.day+'T23:00:00')
if(+target<=Date.now() && nt.row.day===Nights.today())target.setDate(target.getDate()+1)
clock.value=localStamp(+target)
$('countEnabled').onchange=()=>{$('countOptions').hidden=!check('countEnabled')}
$('timeSong').onchange=()=>{
 const f=$('timeSong').files[0];if(!f)return
 if(alarmUrl.startsWith('blob:'))URL.revokeObjectURL(alarmUrl)
 alarm.src=alarmUrl=URL.createObjectURL(f);$('timeFile').textContent=f.name
}
$('winterVillage').style.backgroundImage=getComputedStyle(document.body).backgroundImage
for(let i=0;i<78;i++){
 const dot=document.createElement('i'),s=1+Math.random()*4
 dot.style.cssText='left:'+Math.random()*100+'%;width:'+s+'px;height:'+s+'px;animation-duration:'+(5+Math.random()*10)+'s;animation-delay:-'+Math.random()*15+'s;opacity:'+(.35+Math.random()*.6)
 $('flurry').append(dot)
}
function albumStatus(text){
 $('slideCount').textContent=text
 $('hallCount').textContent=files.length?files.length+' foto':'Scegli foto'
 if(inHall)$('skipSlide').hidden=$('movieOrb').hidden||files.length<2
}
function albumSetup(hallMode){
 $(hallMode?'hallSlot':'slideSlot').append($('captureOptions'))
 $(hallMode?'hallAlbum':'slideAlbum').append($('albumOptions'))
 $('albumError').textContent=''
 $(hallMode?'hallTimer':'slideTimerSlot').append($('sbustoSettings'))
 $('slideError').textContent=''
 hallStartLabel()
 $('runSlides').textContent=!view.hidden&&!inHall?'Applica modifiche':'Avvia slideshow'
}
function pauseAlbum(){
 sequence++;clearTimeout(slideTimer)
}
function resumeAlbum(){
 clearTimeout(slideTimer);if(showDesk?.cover||festival?.active||film||!files.length||view.hidden||activeAlarm||currentTake||(inHall&&$('movieOrb').hidden))return
 if(!album.childElementCount)nextImage()
 else if(files.length>1&&passRoll())slideTimer=setTimeout(nextImage,+$('every').value*1000)
}
function changeAlbum(urls,source){
 clearTimeout(slideTimer);sequence++
 files.filter(u=>u.startsWith('blob:')&&!savedMedia.some(m=>m.slideUrl===u)).forEach(u=>URL.revokeObjectURL(u))
 warmImages(urls.slice(0,4));files=[...new Set([...urls,...savedMedia.filter(m=>m.album).map(m=>m.slideUrl)])];bag=[];last='';album.replaceChildren()
 albumStatus(files.length+' foto · '+source)
 $('albumError').textContent=''
 $('slideError').textContent=''
 resumeAlbum()
}
const photoExt=/\.(jpe?g|png|gif|webp|avif|bmp)$/i
function selectPhotos(source){
 const pics=Array.from(source).filter(f=>photoExt.test(f.name)&&!f.name.startsWith('.'))
 if(!pics.length)return false
 local=true
 changeAlbum(pics.map(f=>URL.createObjectURL(f)),'da questo dispositivo')
 return true
}
for(const [btn,input] of [['folderBtn','folderPick'],['filesBtn','filesPick']]){
 $(btn).onclick=()=>$(input).click()
 $(input).onchange=()=>{
  if(!selectPhotos($(input).files))$('albumError').textContent='Nessuna foto compatibile. Prova con JPG, PNG o WebP.'
  $(input).value=''
 }
}
async function loadFolder(){
 if(location.protocol==='file:')return
 try{
  let names=[]
  try{const res=await fetch('immagini/index.json',{cache:'no-store'});if(res.ok)names=await res.json()}catch{}
  if(!Array.isArray(names))names=[]
  if(!names.length&&location.hostname.endsWith('.github.io')){
   const owner=location.hostname.split('.')[0],repo=location.pathname.split('/')[1]||location.hostname
   const response=await fetch('https://api.github.com/repos/'+owner+'/'+encodeURIComponent(repo)+'/contents/immagini')
   if(response.ok)names=(await response.json()).filter(f=>f.type==='file').map(f=>f.name)
  }
  const sources=[...new Set(names.filter(n=>typeof n==='string'&&photoExt.test(n)&&!n.includes('/')&&!n.includes('\\')).map(n=>'immagini/'+encodeURIComponent(n)))]
  if(!local&&sources.length)changeAlbum(sources,'cartella immagini')
 }catch{}
}
async function nextImage(){
 clearTimeout(slideTimer)
 const session=++sequence
 if(festival?.active||film||view.hidden||activeAlarm||currentTake||!files.length||(inHall&&$('movieOrb').hidden))return
 if(!bag.length){
  bag=files.slice()
  for(let i=bag.length-1;i>0;i--){const j=pick(i+1);[bag[i],bag[j]]=[bag[j],bag[i]]}
  if(bag.length>1&&bag.at(-1)===last)bag.unshift(bag.pop())
 }
 const url=bag.at(-1),img=new Image()
 img.alt='Ricordo della serata';img.src=url
 try{await img.decode()}catch{
  if(session!==sequence)return
  bag.pop();files=files.filter(u=>u!==url);if(url.startsWith('blob:'))URL.revokeObjectURL(url)
  albumStatus(files.length+' foto disponibili · immagine non leggibile saltata')
  slideTimer=setTimeout(nextImage,100);return
 }
 if(session!==sequence)return
 bag.pop();last=url;const old=album.lastElementChild
 album.append(img);void img.offsetWidth;img.classList.add('lit')
 if(old)setTimeout(()=>old.remove(),1300)
 if(files.length>1&&passRoll())slideTimer=setTimeout(nextImage,+$('every').value*1000)
}
function controls(){
 clearTimeout(idle);view.classList.remove('quiet')
 if(!document.querySelector('dialog[open]'))idle=setTimeout(()=>{
  if(!document.querySelector('dialog[open]')&&!currentTake&&!(document.activeElement?.tagName==='SELECT'&&document.activeElement.matches(':focus-visible'))){view.classList.add('quiet');expandTools(false)}
 },3600)
}
view.onpointermove=view.onpointerdown=view.onfocusin=controls
view.onchange=controls
view.onkeydown=controls
$('slideTools').onfocusout=()=>{if(!view.hidden)controls()}
// Le conferme restano sulla finestra di comando, anche con due schermi.

function askScene(title,message,options,done,host=window){
 if(pendingChoice)return
 const doc=host.document,d=doc.createElement('dialog')
 d.className='sceneChoice';d.setAttribute('aria-label',title)
 const h=doc.createElement('h2'),p=doc.createElement('p'),row=doc.createElement('div')
 h.textContent=title;p.textContent=message;row.className='sceneChoices'
 d.append(h,p,row)
 clearTimeout(timer);clearTimeout(autoJob)
 if(hearing)stopListening()
 cancelCharge();resetDrag()
 function settle(value){
  if(pendingChoice?.dialog!==d)return
  pendingChoice=null
  if(remoteChoice)document.body.inert=false
  if(d.open)d.close()
  d.remove()
  if(value)done(value)
  if(!pendingChoice){schedule();planTake();if(!view.hidden)controls()}
 }
 const remoteChoice=host!==window
 if(remoteChoice)document.body.inert=true
 pendingChoice={dialog:d,cancel:()=>settle(null)}
 for(const [key,text] of [['', 'Annulla'],...options]){
  const b=doc.createElement('button');b.type='button';b.textContent=text;b.dataset.choice=key
  if(key==='reset'){b.disabled=true;setTimeout(()=>{b.disabled=false},650)}
  b.onclick=()=>settle(key);row.append(b)
 }
 d.oncancel=e=>{e.preventDefault();settle(null)}
 d.onclose=()=>settle(null)
 doc.body.append(d);d.showModal();row.firstChild.focus()
}
demoMenu=function(host=window){
 if(phase!=='home'||!view.hidden||busy||film||currentTake)return
 askScene('Modalità demo','Prova il sorteggio fino al riepilogo con nomi di esempio. L’elenco della festa resta intatto.',
 [['quick','Giro rapido · 3 amici'],['full','Prova con 20 amici']],kind=>{
  if(phase!=='home'||!view.hidden)return
  const names=kind==='quick'?(classic?['Cannolo','Pandoro','Torrone']:stock.slice(0,3)):stock
  if(kind==='quick')selector.value='shake'
  begin(names.map(name=>({name})),true)
 },host)
}
requestReset=function(host=window){
 if(phase==='home'||busy||!view.hidden||film||currentTake||singing||!groupBox.hidden)return
 const label=demo?'Esci dalla demo':'Azzera sorteggio'
 askScene(label+'?',demo?'Si chiuderà solo la prova. L’elenco della festa rimarrà intatto.':
 'Stai per chiudere la partita con '+order.length+' nomi estratti su '+people.length+'. Per fare una pausa puoi passare alla Giostra.',
 [['continue','Continua']],()=>{
  askScene('Conferma finale',demo?'Vuoi eliminare i risultati della prova e tornare all’inizio?':
  'Il turno e gli abbinamenti andranno persi. Partecipanti, foto e impostazioni resteranno disponibili.',
  [['reset',label]],()=>{if(!busy&&view.hidden&&phase!=='home')home()},host)
 },host)
}
function canProject(){
 return !showDesk?.cover&&!guest?.active&&!pendingChoice&&!currentTake&&!film&&!activeAlarm&&!busy&&!singing&&groupBox.hidden&&!priorTimer
}
function prepareProjection(hallMode){
 if(!canProject())return
 if(hearing)stopListening()
 cancelCharge();resetDrag();clearTimeout(autoJob);clearTimeout(timer);clearTimeout(idle)
 albumSetup(hallMode)
 ;(hallMode?hallSetup:config).showModal()
}
function goToScene(hallMode,instant=false,host=window){
 if(showDesk?.active)showDesk.suspend()
 if(mixer.black||!canProject()||(!view.hidden&&inHall===hallMode))return
 const enter=()=>{
  if(!canProject())return
  prepareProjection(hallMode)
  if(instant&&(!check('countEnabled')||Date.parse(clock.value)>Date.now()))startProjection(hallMode)
 }
 if(phase==='home'&&!instant)return enter()
 const name=hallMode?'Giostra':'Slideshow'
 const msg=view.hidden&&phase!=='home'?'Il turno e gli abbinamenti restano salvati. Potrai tornare allo stesso punto.':'La nuova scena userà le impostazioni selezionate.'
 askScene('Passare '+(hallMode?'alla Giostra':'allo Slideshow')+'?',msg,[['go','Apri '+name]],enter,host)
}
function requestTree(host=window){
 if(showDesk?.active)showDesk.suspend()
 if(view.hidden||film||pendingChoice)return
 guest?.stop()
 if(phase==='home'&&!currentTake)return leaveProjection()
 const label=phase==='end'?'Torna al riepilogo':phase==='home'?backLabel:demo?'Riprendi demo':'Riprendi sorteggio'
 const note=currentTake?'La ripresa in corso verrà interrotta. ':activeAlarm?'Lo spettacolo finale si fermerà. ':finish?'Il countdown si fermerà nella scena iniziale. ':''
 askScene(label+'?',note+'Il turno e gli abbinamenti restano invariati.',[['back',label]],leaveProjection,host)
}

function configure(){prepareProjection(false)}
$('slidesOpen').onclick=()=>goToScene(false)
$('slidePrefs').onclick=()=>prepareProjection(inHall)
$('fromSetup').onclick=()=>{if(!appendNames()||!validNames())return;setup.close();configure()}
config.onclose=$('hallConfig').onclose=()=>{
 if(view.hidden){schedule();return}
 if(activeAlarm||priorTimer)return
 // Chiudendo senza applicare, conserva la scadenza in proiezione.
 $('countEnabled').checked=!!finish
 if(finish)clock.value=localStamp(finish)
 $('countEnabled').onchange()
 controls();initCameraMode()
}
$('skipSlide').onclick=nextImage
$('slideFull').onclick=()=>full.click()
const stageCanvas=$('danceFloor'),pen=stageCanvas.getContext('2d'),tau=Math.PI*2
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
let analyser,bins,raf,pulse=0,analyzed=false,lastPaint=0
const styles10=!classic?['Rotazione automatica','Luci','Corona','Aurora','Stella','Tunnel stellare']:['Rotazione automatica','Luci di Natale','Corona di ghiaccio','Aurora boreale','Fiocco di neve','Tunnel stellare']
const hall=$('hall'),hallSetup=$('hallConfig'),hallFloor=$('hallFloor'),hallPen=hallFloor.getContext('2d')
let inHall=false,hallMeter=null,hallInput=null,hallStream=null,hallTicket=0,hallFrame=0,hallLast=0,styleSince=0
let livePass={},passSong=null,songNotice=''
const passRoll=()=>livePass.scroll?livePass.scroll==='on':check('roll')
const passFrame=()=>!!livePass.frame||check(inHall?'orbEnabled':'slideOrb')
for(const id of ['hallStyle','alarmStyle','liveStyle']){
 styles10.forEach((s,i)=>$(id).add(new Option(s,''+i)))
 $(id).value=styles10[pref[id]]?pref[id]:'0'
 $(id).onchange=()=>{
  const key=id==='liveStyle'?(inHall?'hallStyle':'alarmStyle'):id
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
function spectrum(c,w,h,t,f,room,ms){
 const mode=+$('liveStyle').value||1+Math.floor(Math.max(0,ms-styleSince)/16000)%5
 const sq=Math.min(w,h),wide=Math.hypot(w,h),cx=w/2,cy=h*(room&&finish&&!currentTake&&!$('movieOrb').hidden?.425:.5)
 const b=f.bins,beat=f.bass+f.kick*.33,k=f.phase
 const value=x=>Math.pow(b[Math.min(510,1+Math.floor(260*x*x))]/255,1.8)
 const glow=(a,alpha=1)=>'hsla('+((a*180+166+k*55)%360)+',95%,64%,'+alpha+')'
 const dot=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
 c.save();c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round'
 if(mode===1){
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
 }else if(mode===2){
  c.translate(cx,cy);c.rotate(k*.8)
  const orb=room&&!$('movieOrb').hidden?$('movieOrb').clientWidth/innerWidth*w:0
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
 }else if(mode===3){
  for(let j=0;j<16;j++){
   c.beginPath();c.strokeStyle=glow(j/13,.35+j%4*.11);c.lineWidth=j%4===0?3:1.4
   for(let i=0;i<=256;i++){
    const a=i/256,v=value(Math.abs(2*a-1)),wave=(f.wave[(i*3+j*5)%1024]-128)/128
    const base=room?.5:(j%2?.17:.83)
    const shift=Math.sin(a*9+j*.31+k*4)*(.04+.17*v)+Math.cos(a*17-k*2+j*.24)*beat*.07
    c.lineTo(a*w,(base+(shift+wave*.18+(j-7.5)*.009)*(room?1:.53))*h)
   }c.stroke()
  }
 }else if(mode===4){
  c.translate(cx,cy);c.rotate(k*.7)
  const r0=room&&!$('movieOrb').hidden?Math.min(.3,$('movieOrb').clientWidth/innerWidth*w/sq*.5):.046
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
 }else{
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
 c.restore()
}
function paintHall(now){
 if(!inHall)return
 hallFrame=requestAnimationFrame(paintHall)
 if(now-hallLast<(lowMotion?65:1000/+$('fps').value-1))return
 hallLast=now;noteFrame('hall',now)
 if(festival?.paint(now))return
 const w=effectWidth(),h=Math.round(w*innerHeight/innerWidth),c=hallPen
 if(hallFloor.width!==w||hallFloor.height!==h){hallFloor.width=w;hallFloor.height=h}
 const power=sample(micFx,hallMeter,now)
 c.clearRect(0,0,w,h)
 const glow=c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)*.61)
 glow.addColorStop(0,'hsla('+(214+45*Math.sin(micFx.phase))+',90%,'+(10+18*power)+'%,.9)');glow.addColorStop(1,'#03031600')
 c.fillStyle=glow;c.fillRect(0,0,w,h)
 spectrum(c,w,h,now/1000*(lowMotion?.14:1),micFx,true,now)
}
function stopHallMic(){
 hallTicket++;if(inHall&&check('clipAudio'))clearTimeout(autoJob);hallInput?.disconnect();hallInput=null;hallMeter=null
 hallStream?.getTracks().forEach(track=>track.stop());hallStream=null
}
function micProblem(msg){
 $('silentClips').hidden=!check('clipAudio');$('micNotice').hidden=false;$('retryHall').hidden=false;$('micNote').textContent=msg
}
async function startHallMic(manual=false){
 if(!inHall||mixer.black||document.hidden)return
 if(manual!==true&&!inputs.pending&&inputs.blocked('audio')){micProblem('Microfono in pausa. Premi Riprova microfono per riattivarlo.');return}
 stopHallMic()
 const ticket=hallTicket;$('silentClips').hidden=true
 $('micNotice').hidden=false;$('micNote').textContent='Consenti il microfono per seguire la musica.';$('retryHall').hidden=true
 try{
  audio??=new AudioContext();await audio.resume()
  if(ticket!==hallTicket)return
  const stream=await inputs.get({video:false,audio:micConstraints()},manual!==true)
  if(!inHall||ticket!==hallTicket){stream.getTracks().forEach(t=>t.stop());return}
  hallStream=stream;hallInput=audio.createMediaStreamSource(stream)
  hallMeter=audio.createAnalyser();hallMeter.fftSize=1024;hallMeter.smoothingTimeConstant=.54;hallMeter.maxDecibels=-16
  hallInput.connect(hallMeter)
  stream.getAudioTracks()[0].onended=()=>{if(inHall&&ticket===hallTicket){stopHallMic();planTake();if(currentTake?.movie&&inHall&&check('clipAudio'))cancelTake();micProblem('Microfono scollegato. Ricollegalo per proseguire.')}}
  $('micNotice').hidden=true;planTake()
 }catch(e){
  if(ticket===hallTicket){stopHallMic();planTake();micProblem(inputs.describe(e))}
 }
}
$('retryHall').onclick=()=>startHallMic(true)
$('silentClips').onclick=()=>{
 $('clipAudio').checked=false;$('silentClips').hidden=true
 $('micNote').textContent='Video senza audio. Riattiva il microfono per gli effetti a ritmo.'
 planTake()
}
$('hallOpen').onclick=()=>goToScene(true)
$('autoMovie').onchange=()=>{$('movieTiming').hidden=!check('autoMovie');}
$('timingBtn').onclick=()=>{
 if(currentTake||activeAlarm||film)return
 clearTimeout(autoJob);pauseAlbum()
 $('liveSlot').append($('captureOptions'));$('intervals').showModal()
}
$('intervals').onclose=()=>{
 $(inHall?'hallSlot':'slideSlot').append($('captureOptions'))
 if(!view.hidden&&!activeAlarm){controls();resumeAlbum();initCameraMode()}
}
for(const [id,key] of [['hallDelay','hallKiss'],['movieDelay','autoMovie']])$(id).onchange=()=>due.delete(key)

function showGlobe(show){
 pauseAlbum()
 $('movieOrb').hidden=!show;$('showOrb').setAttribute('aria-pressed',String(show))
 $('skipSlide').hidden=!show||files.length<2
 if(inHall&&!currentTake)branding.project('hall')
 if(show)resumeAlbum()
}
function updateOrb(){
 nt.dirty()
 if(view.hidden||currentTake||activeAlarm)return
 const frame=livePass.frame||PresentationControls.frame(inHall?'hall':'slides')
 if(frame==='orb'||!inHall&&!passFrame())delete view.dataset.frame
 else view.dataset.frame=frame
 view.classList.toggle('flatSlides',!inHall&&!passFrame())
 $('showOrb').hidden=false
 if(inHall)showGlobe(passFrame())
 else{
  $('showOrb').setAttribute('aria-pressed',String(passFrame()))
  branding.project('slides')
 }
}
$('showOrb').onclick=()=>{
 if(!currentTake&&!activeAlarm&&!guest?.active){
  const el=$(inHall?'orbEnabled':'slideOrb')
  el.checked=!passFrame();delete livePass.frame;updateOrb()
 }
}
$('orbVillage').style.backgroundImage=getComputedStyle(document.body).backgroundImage
$('startHall').onclick=()=>startProjection(true)
function openHall(){
 if(!inHall)festival.enter()
 view.setAttribute('aria-label','Giostra musicale');inHall=true;pauseBacking();hall.hidden=false
 $('globeStage').hidden=true
 $('orbPane').append(album)
 $('showOrb').hidden=false;showGlobe(passFrame())
 selectVisual('hallStyle')
 if(!hallStream)startHallMic()
 cancelAnimationFrame(hallFrame);hallFrame=requestAnimationFrame(paintHall)
}
function closeHall(){
 festival.disarm(false)
 $('globeStage').append($('clockNeon'))
 $('flurry').before(album)
 inHall=false;view.setAttribute('aria-label','Slideshow');cancelAnimationFrame(hallFrame);stopHallMic()
 hall.hidden=$('showOrb').hidden=true;playback()
}
const savedMedia=[],takesDialog=$('mediaLog'),takeBox=$('take')
function activeScale(){return inHall?'videoSize':'slideSize'}
function reflectSize(){
 const field=$(activeScale())
 $('zoomRead').textContent=field.value+'%'
 $('smallerOrb').disabled=+field.value<=+field.min
 $('largerOrb').disabled=+field.value>=+field.max
}
function applyScale(id){
 const field=$(id)
 const value=Number(field.value)
 $(id+'Out').textContent=value+'%'
 view.style.setProperty('--'+id,value/100)
 reflectSize()
}
function persistScale(id){
 try{nt.memory.setItem('nt-'+id,$(id).value)}catch{}
}
for(const id of ['slideSize','videoSize']){
 const range=$(id)
 try{
  const v=Number(nt.memory.getItem('nt-'+id))
  if(v>=+range.min&&v<=+range.max)range.value=v
 }catch{}
 range.oninput=()=>{applyScale(id);persistScale(id)}
 applyScale(id)
}
function resizeOrb(sign){
 if(view.hidden||activeAlarm||config.open||$('intervals').open||takesDialog.open||(!takeBox.hidden&&!inHall))return
 const id=activeScale(),el=$(id)
 if(!inHall&&!check('slideOrb'))return
 if(inHall&&$('movieOrb').hidden&&!festival?.active){$('orbEnabled').checked=true;showGlobe(true)}
 el.value=Number(el.value)+sign*Number(el.step)
 el.oninput();controls()
}
$('smallerOrb').onclick=()=>resizeOrb(-1)
$('largerOrb').onclick=()=>resizeOrb(1)
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||view.hidden||activeAlarm||document.querySelector('dialog[open]'))return
 if(['+','=','-','−'].includes(e.key)){e.preventDefault();resizeOrb(e.key==='-'||e.key==='−'?-1:1)}
})

let currentTake=null,autoJob=0,saveDir=null,noticeJob=0,lastSave=''
function camNotice(message){
 clearTimeout(noticeJob);$('camStatus').textContent=message;$('camStatus').hidden=false
 noticeJob=setTimeout(()=>$('camStatus').hidden=true,4800)
}
let storageInfo={availableMiB:null,folderAccess:'none',lowQuota:false},storageTicket=0
function lowReserve(){return storageInfo.lowQuota&&!saveDir}
async function checkStorage(){
 const ticket=++storageTicket,dir=saveDir
 const info=await CaptureRecovery.capacity(dir)
 if(ticket!==storageTicket||saveDir!==dir)return
 const paused=lowReserve()
 storageInfo=info
 if(dir&&['denied','prompt'].includes(info.folderAccess)){
  saveDir=null
  recoveryError='Accesso alla cartella sospeso. Ricollega la cartella da Serate.'
  whereMedia()
 }
 if(lowReserve()||recoveryError)clearTimeout(autoJob)
 else if(paused)planTake()
 if(desk.open)refreshDesk(board)
 if(remoteBoard&&!remote.closed)refreshDesk(remoteBoard)
}
async function connectFolder(handle){
 saveDir=handle
 recoveryError=''
 checkStorage()
 selectedReel=null
 if(takesDialog.open)renderTakes()
 if(!view.hidden)planTake()
 whereMedia()
 try{await Nights.link(nt.row.id,handle)}
 catch{camNotice('Cartella attiva. Dopo il riavvio dovrai selezionarla di nuovo.')}
}
async function restoreFolder(){
 const handle=await Nights.directory(nt.row.id).catch(()=>null)
 if(!handle||saveDir)return
 try{
  const access=await handle.queryPermission({mode:'readwrite'})
  if(saveDir)return
  if(access==='granted'){
   saveDir=handle;whereMedia();checkStorage();planTake()
  }else{
   recoveryError='Cartella da ricollegare. Verifica il permesso in Serate.'
   clearTimeout(autoJob)
  }
 }catch{}
}
function whereMedia(){
 document.querySelectorAll('.whereSave').forEach(p=>p.textContent=saveDir?'Salvataggio in '+saveDir.name:'Per salvare direttamente sul PC scegli una cartella dedicata. Altrimenti verifica Download o recupera le copie in Regia → Album della serata.')
 document.querySelectorAll('.chooseFolder').forEach(b=>{b.hidden=!window.showDirectoryPicker;b.textContent=saveDir?'Cambia cartella':'Cartella di salvataggio'})
}
for(const btn of document.querySelectorAll('.chooseFolder'))btn.onclick=async()=>{
 try{await connectFolder(await window.showDirectoryPicker({mode:'readwrite'}))}
 catch(e){if(e.name!=='AbortError')btn.textContent='Cartella non disponibile · Riprova'}
}
whereMedia()
function updateMediaLinks(){
 for(const id of ['showMedia','savedAtHome']){
  $(id).hidden=!savedMedia.length;$(id).textContent='Riprese · '+savedMedia.length+(savedMedia.some(m=>!m.verified&&!m.busy)?' ⚠':'')
 }
}
const sizeLabel=n=>(n/1048576).toFixed(1)+' MB'
function stats(){
 const photos=savedMedia.filter(i=>!i.movie).length
 return photos+' foto · '+(savedMedia.length-photos)+' video · '+sizeLabel(savedMedia.reduce((n,m)=>n+m.blob.size,0))
}
function renderTakes(){
 $('storageStats').textContent=stats()
 const busy=packing||retrying||savedMedia.some(m=>m.busy)
 $('recoveryStatus').textContent=recoverySummary()||'Nessuna ripresa in sospeso.'
 $('retryMedia').hidden=!savedMedia.some(m=>!m.verified)||(!saveDir&&!window.showDirectoryPicker)
 $('retryMedia').disabled=busy||demo||loadFailure
 takesDialog.querySelector('.chooseFolder').disabled=busy
 takesDialog.querySelector('.close').disabled=retrying
 const list=$('savedTakes');list.replaceChildren()
 for(const item of savedMedia){
  const a=document.createElement('a');a.textContent=item.name+' · '+sizeLabel(item.blob.size)+' · '+item.state
  a.download=item.name;a.href=item.url;list.append(a)
 }
 $('zipMedia').disabled=!savedMedia.length||busy
 $('freeMedia').disabled=!savedMedia.some(m=>m.verified)||busy
 $('clearMediaLog').disabled=!savedMedia.length||busy
}
function openTakes(){
 if(currentTake||film)return
 clearTimeout(autoJob);pauseAlbum();renderTakes();takesDialog.showModal()
}
$('showMedia').onclick=$('savedAtHome').onclick=openTakes
takesDialog.oncancel=e=>{if(retrying)e.preventDefault()}
takesDialog.onclose=()=>{if(!view.hidden){controls();resumeAlbum();planTake()}}
async function discardTakes(verifiedOnly){
 if(retrying||packing||savedMedia.some(m=>m.busy))return
 const candidates=savedMedia.filter(m=>!verifiedOnly||m.verified)
 const ask=verifiedOnly?'Ricontrollare i file nella cartella originale e liberare solo le copie identiche?':
  'Rimuovere '+candidates.length+' elementi dalla scheda, dallo slideshow e dal recupero del browser? I file su disco restano. Verifica prima i download.'
 if(!candidates.length||!confirm(ask))return
 const remove=[],report=$('mediaReport')
 retrying=true;renderTakes()
 try{
  for(const [index,m] of candidates.entries()){
   if(!verifiedOnly){remove.push(m);continue}
   report.textContent='Ricontrollo '+(index+1)+' di '+candidates.length
   if(await CaptureRecovery.stillSaved(m)){remove.push(m);continue}
   m.verified=false
   if(!m.staged&&!m.demo&&!loadFailure){
    try{await CaptureRecovery.stage(nt.row.id,m.name,m.blob);m.staged=true}catch{}
   }
   m.state=m.staged?'Copia nel browser · disco da verificare':'Solo nella scheda · scarica subito'
   await indexCapture(m)
  }
  const staged=remove.filter(m=>m.staged).map(m=>m.name)
  if(staged.length)await CaptureRecovery.remove(nt.row.id,staged)
 }catch{report.textContent='Rimozione non riuscita. Riprova.';return}
 finally{retrying=false;renderTakes()}
 for(const m of remove){
  savedMedia.splice(savedMedia.indexOf(m),1);URL.revokeObjectURL(m.url)
  if(m.slideUrl!==m.url)URL.revokeObjectURL(m.slideUrl)
  files=files.filter(u=>u!==m.slideUrl);bag=bag.filter(u=>u!==m.slideUrl)
  if(last===m.slideUrl){album.replaceChildren();last=''}
 }
 if(!savedMedia.length)recoveryError=''
 const kept=candidates.length-remove.length
 if(kept)recoveryError='File spostati, modificati o non accessibili. Verifica le copie in Album.'
 report.textContent=verifiedOnly?'Copie liberate: '+remove.length+' · Conservate: '+kept:''
 albumStatus(files.length+' foto');updateMediaLinks();renderTakes()
}
$('freeMedia').onclick=()=>discardTakes(true)
$('clearMediaLog').onclick=()=>discardTakes(false)
let recoveryError='',retrying=false
function recoverySummary(){
 const pending=savedMedia.filter(m=>!m.verified&&!m.busy)
 const temporary=pending.filter(m=>!m.staged).length
 const warnings=[]
 if(storageInfo.lowQuota)warnings.push('Spazio browser ridotto. '+(lowReserve()?'Riprese automatiche sospese. Scegli una cartella o libera spazio.':'Controlla le copie di recupero.'))
 if(recoveryError)warnings.push(recoveryError+' Riprese automatiche sospese.')
 if(pending.length)warnings.push('Da verificare: '+pending.length+' · Copie nel browser: '+(pending.length-temporary)+'.')
 if(temporary)warnings.push('Solo nella scheda o nei Download: '+temporary+'. Scarica prima di uscire.')
 return warnings.join(' ')
}
async function indexCapture(item){
 if(item.demo||demo||loadFailure)return false
 let entry=nt.row.media.find(m=>m.name===item.name)
 if(!entry){
  entry={name:item.name,bytes:item.blob.size,verified:false,favorite:false}
  nt.row.media.push(entry)
 }
 if(entry.bytes!==item.blob.size)return false
 entry.verified=!!item.verified
 nt.dirty()
 try{await nt.flush();return true}catch{return false}
}
async function commitCapture(item,dir){
 await CaptureRecovery.write(dir,item)
 item.directory=dir
 item.verified=true
 item.state='Verificato su disco'
 // Never drop the last recovery reference between writing and indexing.
 if(await indexCapture(item)&&item.staged){
  try{
   await CaptureRecovery.remove(nt.row.id,[item.name])
   item.staged=false
  }catch{item.state+=' · copia locale da rimuovere'}
 }
}
async function restoreCaptures(){
 try{
  const copies=await CaptureRecovery.pending(nt.row.id)
  let changed=false
  for(const {name,blob} of copies){
   if(savedMedia.some(m=>m.name===name))continue
   const url=URL.createObjectURL(blob)
   savedMedia.unshift({name,blob,url,slideUrl:url,movie:!name.endsWith('.jpg'),staged:true,
    recovered:true,state:'Recuperato dal browser · da verificare'})
   if(!nt.row.media.some(m=>m.name===name)){
    nt.row.media.push({name,bytes:blob.size,verified:false,favorite:false})
    changed=true
   }
  }
  if(changed&&!loadFailure){nt.dirty();nt.flush().catch(()=>{})}
  updateMediaLinks()
  if(takesDialog.open)renderTakes()
 }catch{
  recoveryError='Impossibile leggere le copie locali. Verifica spazio e permessi del browser.'
 }
}
async function retryCaptures(){
 if(retrying||packing||savedMedia.some(m=>m.busy))return
 const batch=savedMedia.filter(m=>!m.verified)
 if(!batch.length)return
 retrying=true
 const report=$('mediaReport')
 renderTakes()
 try{
  if(!saveDir)await connectFolder(await window.showDirectoryPicker({mode:'readwrite'}))
  const dir=saveDir
  let count=0
  recoveryError=''
  for(const item of batch){
   report.textContent='Verifica '+(count+1)+' di '+batch.length
   await commitCapture(item,dir)
   count++
  }
  report.textContent='Verificate su disco: '+count+' · '+dir.name
 }catch(e){
  if(e.name==='AbortError')report.textContent='Selezione annullata.'
  else{
   recoveryError=CaptureRecovery.explain(e)
   report.textContent='Riprese in sospeso conservate. Puoi cambiare cartella e riprovare.'
   saveDir=null;whereMedia()
  }
 }finally{retrying=false;updateMediaLinks();renderTakes()}
}
$('retryMedia').onclick=retryCaptures
async function saveTake(blob,type,ext,clean=null,showInAlbum=true,dir=saveDir){
 if(!blob?.size)throw Error('Ripresa vuota')
 lastSave=ext==='jpg'?'Salvataggio foto…':'Salvataggio video…'
 const now=new Date(),date=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,23).replace(/[:.T]/g,'-')
 const name=fileLabel+'-'+type+'-'+date+'.'+ext,url=URL.createObjectURL(blob)
 const item={url,name,blob,demo,movie:ext!=='jpg',state:'In memoria',busy:true,album:showInAlbum&&ext==='jpg'&&check('addAlbum')}
 item.slideUrl=item.album&&clean?URL.createObjectURL(clean):url
 savedMedia.unshift(item);updateMediaLinks()
 if(item.album){files.push(item.slideUrl);bag.unshift(item.slideUrl);albumStatus(files.length+' foto · album della serata')}
 try{
  if(!item.demo&&!loadFailure){
   try{
    await CaptureRecovery.stage(nt.row.id,name,blob)
    item.staged=true
   }catch{item.staged=false}
  }
  if(dir){
   try{
    await commitCapture(item,dir)
    lastSave=(item.movie?'Video verificato':'Foto verificata')+' su disco in '+dir.name
    camNotice(lastSave)
    return lastSave
   }catch(e){
    recoveryError=CaptureRecovery.explain(e)
    if(saveDir===dir)saveDir=null
    whereMedia()
    clearTimeout(autoJob)
   }
  }
  if(!item.staged&&!item.demo&&!recoveryError){
   recoveryError='Copia locale non disponibile. Controlla lo spazio e scegli una cartella.'
   clearTimeout(autoJob)
  }
  item.state=item.staged?'Copia nel browser · verifica Download':'Solo nella scheda · verifica Download'
  try{downloadBlob(url,name)}catch{item.state+=' · download non avviato'}
  lastSave=(item.movie?'Video':'Foto')+(item.staged?' in Album · verifica Download':' in memoria · scarica da Album')
  const result=(dir?recoveryError+' ':'')+lastSave
  camNotice(result)
  await indexCapture(item)
  return result
 }finally{
  item.busy=false
  planTake()
  updateMediaLinks()
  if(takesDialog.open)renderTakes()
 }
}
// ZIP senza compressione. Riusa i Blob dei video e legge un solo blocco alla volta.
let packing=false
async function makeZip(items,progress){
 const parts=[],dir=[],enc=new TextEncoder()
 let offset=0,bytes=0
 if(items.length>65535||items.reduce((s,m)=>s+m.blob.size+1024,0)>=4294967295)throw Error('Superati i 4 GB. Salva i file singolarmente.')
 const u16=n=>new Uint8Array([n,n>>>8]),u32=n=>new Uint8Array([n,n>>>8,n>>>16,n>>>24])
 const checksums=await MediaJobs.checksums(items,progress)
 for(const [i,m] of items.entries()){
  const name=enc.encode(m.name),size=m.blob.size,d=new Date()
  const common=[u16(20),u16(2048),u16(0),u16(d.getHours()*2048+d.getMinutes()*32+(d.getSeconds()>>1)),u16((d.getFullYear()-1980)*512+(d.getMonth()+1)*32+d.getDate()),u32(checksums[i]),u32(size),u32(size),u16(name.length),u16(0)]
  parts.push(u32(0x04034b50),...common,name,m.blob)
  dir.push(u32(0x02014b50),u16(20),...common,u32(0),u16(0),u32(0),u32(offset),name)
  bytes+=46+name.length;offset+=30+name.length+size
 }
 return new Blob([...parts,...dir,u32(0x06054b50),u32(0),u16(items.length),u16(items.length),u32(bytes),u32(offset),u16(0)],{type:'application/zip'})
}
$('zipMedia').onclick=async()=>{
 if(packing)return
 const batch=savedMedia.slice(),note=$('mediaReport')
 packing=true;renderTakes()
 try{
  const blob=await makeZip(batch,n=>note.textContent='Preparazione '+n+' / '+batch.length)
  downloadTemp(blob,fileLabel+'-Album.zip');note.textContent='Download ZIP richiesto. Verificalo prima di liberare memoria.'
 }catch(e){note.textContent=e.message}
 finally{packing=false;renderTakes()}
}

const cueMenus={}
function setupCue(kind,initial){
 const input=$(kind+'Lines'),random=$(kind+'Random'),fixed=$(kind+'Fixed'),key='nt-cue-'+kind
 let list=[],last=''
 input.value=initial.join('\n')
 try{
  const saved=JSON.parse(nt.memory.getItem(key))
  if(saved&&typeof saved.lines==='string'){input.value=saved.lines;random.checked=!!saved.random;last=saved.fixed}
 }catch{}
 function refresh(){
  const wanted=fixed.value||last
  list=[...new Set(input.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))]
  if(!list.length)list=[initial[0]]
  fixed.replaceChildren(...list.map(x=>new Option(x,x)))
  fixed.value=list.includes(wanted)?wanted:list[0]
  fixed.disabled=random.checked
  try{nt.memory.setItem(key,JSON.stringify({lines:input.value,random:random.checked,fixed:fixed.value}))}catch{}
 }
 input.oninput=random.onchange=fixed.onchange=refresh
 refresh();last=''
 cueMenus[kind]=()=>{
  const pool=list.length>1?list.filter(x=>x!==last):list
  last=random.checked?pool[pick(pool.length)]:fixed.value
  return last
 }
}
setupCue('photo',['Mettiti in posa!','Facciamoci una foto!'])
setupCue('video',['VIDEO IN PARTENZA'])
const games={
 kiss:{name:'Kiss Cam',key:'C'},video:{name:'Video',key:'V',movie:true},
 dance:{name:'Dance Cam',key:'D',movie:true},mistletoe:{name:classic?'Bacio sotto il vischio':'Cuore a due'},
 freeze:{name:'Freeze Dance'},toast:{name:'Brindisi Cam'},face:{name:classic?'Faccia da terrone':'Faccia buffa'},photo:{name:'Foto',key:'P'}
}
const recentLines={}
function randomLine(id,fallback){
 const a=$(id).value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 return recentLines[id]=choose(a,recentLines[id])||fallback
}
function instruction(kind){
 if(kind==='photo')return 'In posa!'
 if(!classic&&kind==='mistletoe')return 'Formate un cuore con le mani!'
 if(!classic&&kind==='face')return 'La vostra espressione più buffa!'
 if(kind==='dance')return randomLine('danceLines','Tutti in pista!')
 if(kind==='mistletoe')return 'Un bacio sotto il vischio, anche al volo!'
 if(kind==='face')return choose(['Imita questa faccia 🤪','Hai finito la lasagna? 😱','Chi ha preso il mio regalo? 🧐','Il cenone è appena iniziato 😵‍💫'])
 if(kind==='toast')return 'Alzate i bicchieri!'
 return cueMenus[kind==='video'?'video':'photo']()
}
function ring(n,total,beep){
 const el=$('counter');el.hidden=false;el.textContent=n
 el.style.setProperty('--sweep',360*n/total+'deg')
 if(beep&&n&&check('beeps')&&on)bell(n===1?990:660,.15)
}
function setCue(text){
 const title=$('cue').querySelector('span')
 title.textContent=text;title.style.fontSize=''
 let size=parseFloat(getComputedStyle(title).fontSize)
 while(title.offsetHeight>innerHeight*.112&&size>10){size*=.9;title.style.fontSize=size+'px'}
}
function camConstraints(){
 const h=+$('quality').value
 return {...selectedInput('cameraChoice'),width:{ideal:h*16/9},height:{ideal:h},facingMode:{ideal:'user'},frameRate:{ideal:Math.min(30,+$('fps').value)}}
}
function renderCap(){return {24:960,30:1440,60:1920}[$('fps').value]}
$('gamesDelay').innerHTML=$('hallDelay').innerHTML;$('gamesDelay').value='180'
$('gamesDelay').onchange=()=>due.delete('autoGames')
$('openShows').onclick=()=>{$('challenges').open=true;$('challenges').scrollIntoView({block:'start'})}
$('camDecor').checked=pref.camDecor!==false
$('camDecor').onchange=()=>{pref.camDecor=check('camDecor');savePrefs()}
const variants=Object.keys(games).slice(2).filter(k=>k!=='photo')
for(const kind of variants){
 let l=document.createElement('label')
 l.innerHTML='<input id="pool-'+kind+'" type="checkbox" checked>'+games[kind].name
 $('gamePool').append(l)
}
$('autoGames').onchange=()=>{due.delete('autoGames')}

function readSeconds(field){
 const n=Math.max(1,Math.min(60,Math.round(Number(field.value||5))))
 field.value=n;return n
}
for(const id of ['photoSec','videoSec'])$(id).onchange=()=>readSeconds($(id))
const due=new Map()
function modes(){return ['hallKiss','autoMovie','autoGames']}
function autoEnabled(){return modes().some(id=>check(id))||!!(inHall&&festival?.automatic)}
// Selections live in the event. An elapsed deadline never grants permission to resume.
let autoPaused=false
const autoNames={hallKiss:'Kiss Cam',autoMovie:'Video',autoGames:'Sfide'}
function held(){return autoPaused||!!showDesk?.active}
function pauseAuto(){
 clearTimeout(autoJob);due.clear()
 if(!autoPaused&&autoEnabled()){
  autoPaused=true
  nt.dirty()
  hallButtons()
 }
}
function resumeBlock(){
 if(showDesk?.active)return 'Scaletta attiva'
 if(view.hidden)return 'Avvia Slideshow o Giostra'
 if(mixer.black)return 'Ripristina la proiezione'
 if(guest?.active)return 'Disconnetti Live Guest'
 if(currentTake||festival.active||film||activeAlarm||priorTimer||pendingChoice||document.hidden||document.querySelector('dialog[open]:not(#desk)'))return 'Attendi la fine dell’attività'
 if(loadFailure||recoveryError||lowReserve())return 'Verifica il salvataggio'
 if(inputs.pending||inputs.blocked('video')&&modes().some(check))return 'Verifica la webcam sul PC'
 return ''
}
function resumeAuto(){
 if(!autoPaused||!autoEnabled()||resumeBlock())return
 autoPaused=false
 due.clear()
 festival.enter()
 initCameraMode()
}
function automationStatus(){
 const enabled=autoEnabled()
 if(!enabled)return {mode:'off'}
 const mode=showDesk?.active?'plan':autoPaused?'paused':'ready'
 const reason=resumeBlock()
 const summary=modes().filter(check).map(id=>{
  const interval=$(delays[id]).selectedOptions[0]?.textContent||''
  const unavailable=id==='autoMovie'&&!canFilm()?' · verifica audio':id==='autoGames'&&!pool().length?' · nessuna sfida disponibile':''
  return autoNames[id]+' · '+interval+unavailable
 })
 if(inHall)summary.push(...festival.pendingLabels)
 const state=mode==='ready'?(reason?'Automatismi in attesa · '+reason:desk.open?'Automatismi pronti alla chiusura della regia':'Automatismi abilitati'):
  'Automatismi in pausa · '+(reason||'Alla riattivazione gli intervalli ripartono da zero')
 return {mode,state,summary:summary.join('   /   '),canResume:mode==='paused'&&!reason,canClear:!currentTake&&!festival.active&&!pendingChoice}
}
function hallButtons(){
 for(const [id,label] of [['roll','Scorri foto'],['hallKiss','Kiss Cam'],['autoMovie','Video casuali']]){
  const btn=$({roll:'rollBtn',hallKiss:'kissBtn',autoMovie:'movieBtn'}[id])
  btn.hidden=!!priorTimer
  btn.textContent=label+(check(id)?id!=='roll'&&held()?' · in pausa':' ✓':' ✕')
  btn.setAttribute('aria-pressed',String(check(id)))
  btn.onclick=()=>{
   if(currentTake)return
   $(id).checked=!check(id)
   if(id==='roll'){pauseAlbum();resumeAlbum()}
   else $(id).onchange()
   initCameraMode()
  }
 }
 view.dataset.auto=held()&&autoEnabled()?'Automatismi in pausa':[check('hallKiss')?'Kiss Cam':'',check('autoMovie')?'Video casuali':'',check('autoGames')?'Sfide':'',inHall&&festival?.automatic?'Palco / Crowd':''].filter(Boolean).join(' · ')
}
$('hallKiss').onchange=()=>{$('hallTiming').hidden=!check('hallKiss')}
function disableAuto(){
 festival.disarm()
 autoPaused=false
 for(const id of modes()){$(id).checked=false;$(id).onchange()}
 due.clear();clearTimeout(autoJob);hallButtons()
 $('toggleAuto').setAttribute('aria-pressed','false');$('toggleAuto').hidden=true
}
$('rest').onchange=()=>{$('rest').value=Math.max(0,Math.min(3600,Math.round(Number($('rest').value||60))))}
let lastEnd=0,retryAt=0,lastGame=''
const delays={hallKiss:'hallDelay',autoMovie:'movieDelay',autoGames:'gamesDelay'}
function pool(){
 return variants.filter(k=>check('pool-'+k)&&(!games[k].movie||canFilm()))
}
function canFilm(){return !check('clipAudio')||(!inHall?!inputs.blocked('audio'):hallStream?.active)}
function earliest(){return Math.max(retryAt,lastEnd+Math.max(0,Math.min(3600,+$('rest').value))*1000)}
function planTake(){
 if(showDesk?.active)pauseAuto()
 if(held()||mixer.black||festival?.active||inputs.blocked('video')||inputs.pending){clearTimeout(autoJob);return}
 clearTimeout(autoJob)
 if(guest?.active)return
 if(loadFailure||retrying||recoveryError||lowReserve()||savedMedia.some(m=>m.busy))return
 if(pendingChoice)return
 if(view.hidden||activeAlarm||currentTake||document.querySelector('dialog[open]')||document.hidden||priorTimer||film)return
 const now=Date.now()
 for(const id of modes()){
  if(!check(id)||(id==='autoMovie'&&!canFilm())||(id==='autoGames'&&!pool().length)){due.delete(id);continue}
  const sec=Number($(delays[id]).value)
  if(!due.has(id))due.set(id,now+1000*(sec<0?-sec:sec+pick(sec+1)))
 }
 const first=[...due].sort((a,b)=>a[1]-b[1])[0]
 if(!first)return
 autoJob=setTimeout(()=>{
  if(held())return
  const id=first[0];due.delete(id)
  if(!check(id)||document.hidden||film||currentTake||document.querySelector('dialog[open]'))return planTake()
  const kind=id==='autoGames'?(lastGame=choose(pool(),lastGame)):id==='hallKiss'?'kiss':'video'
  if(!kind)return planTake()
  // Evita riprese automatiche che verrebbero troncate dall’annuncio.
  const length=games[kind].movie?+$('videoSec').value + +$('duration').value:+$('photoSec').value+2
  if(finish&&finish-Date.now()<=(length+3)*1000)return
  beginTake(!!games[kind].movie,kind,true)
 },Math.max(1000,Math.max(first[1],earliest())-now))
}

function initCameraMode(){
 if(!autoEnabled()&&!festival.automatic)autoPaused=false
 nt.dirty()
 hallButtons();$('manualVideo').textContent='Video · '+$('duration').value+' s'
 reflectSize()
 $('normalPhoto').hidden=$('shootNow').hidden=!!priorTimer;$('shootNow').textContent='♥ Kiss Cam';$('manualVideo').hidden=$('timingBtn').hidden=!!priorTimer
 $('toggleAuto').hidden=!autoEnabled()||!!priorTimer
 $('toggleAuto').textContent='Disattiva automatismi'
 $('toggleAuto').setAttribute('aria-pressed',String(autoEnabled()))
 updateMediaLinks();planTake()
}
$('toggleAuto').onclick=()=>{disableAuto();nt.dirty()}
function stopCamera(take){
 clearInterval(take.counter);clearTimeout(take.stopTimer);clearTimeout(take.startTimer)
 if(take.recorder&&take.recorder.state!=='inactive')try{take.recorder.stop()}catch{}
 take.stopComposition?.();take.releaseMix?.();take.releaseMix=null
 take.stream?.getTracks().forEach(track=>track.stop())
 if(take.video){take.video.pause();take.video.srcObject=null;take.video.remove()}
}
function finishTake(take){
 if(take!==currentTake)return
 window.camScene?.stop();currentTake=null;$('cue').hidden=true;stopCamera(take);takeBox.hidden=true;branding.project(inHall?'hall':'slides');$('recordBadge').hidden=true
 $('previewFrame').replaceChildren();$('taking').classList.remove('recording')
 if(take.preview)URL.revokeObjectURL(take.preview);clearTimeout(take.hold);takeBox.classList.remove('printed','red');$('counter').hidden=true;$('photoFlash').hidden=true;$('movieOrb').classList.remove('onAir');lastEnd=Date.now();if(inHall&&take.movie)showGlobe(passFrame())
 else resumeAlbum()
 controls();planTake()
}
function cancelTake(){
 if(!currentTake)return
 currentTake.cancelled=true;finishTake(currentTake)
}
function failedTake(take,msg){
 if(take!==currentTake)return
 retryAt=Date.now()+60000;cancelTake();camNotice(msg+(inputs.blocked('video')?' Riprese automatiche in pausa.':autoEnabled()?' Nuovo tentativo tra un minuto.':''))
}
$('abortTake').onclick=cancelTake
function stopAllTakes(){
 clearTimeout(autoJob)
 if(takesDialog.open)takesDialog.close()
 cancelTake();clearTimeout(autoJob);due.clear();$('normalPhoto').hidden=$('shootNow').hidden=true
 $('camStatus').hidden=true;clearTimeout(noticeJob)
}
function clockTake(take,duration,tick,done){
 clearInterval(take.counter);clearTimeout(take.stopTimer)
 const end=performance.now()+duration
 function update(){if(take===currentTake)tick(Math.max(0,Math.ceil((end-performance.now())/1000)))}
 update();take.counter=setInterval(update,150)
 take.stopTimer=setTimeout(()=>{clearInterval(take.counter);if(currentTake===take)done()},duration)
}
// The projected overlay never enters the recording. Keep the original audio
// tracks and allocate a second video track only for watermarked movies.
function movieSource(take){
 const paint=branding.painter('video')
 if(!paint)return take.stream
 const v=take.video,canvas=document.createElement('canvas')
 canvas.width=v.videoWidth;canvas.height=v.videoHeight
 const ctx=canvas.getContext('2d',{alpha:false})
 // Rasterize the static title/logo once at output size. The browser can
 // composite two images without re-scaling or reading pixels back each frame.
 const overlay=document.createElement('canvas')
 overlay.width=canvas.width;overlay.height=canvas.height
 paint(overlay.getContext('2d'))
 let frame
 function draw(){
  ctx.drawImage(v,0,0,canvas.width,canvas.height)
  ctx.drawImage(overlay,0,0)
  frame=v.requestVideoFrameCallback?v.requestVideoFrameCallback(draw):requestAnimationFrame(draw)
 }
 const output=canvas.captureStream(30)
 take.stopComposition=()=>{
  if(v.requestVideoFrameCallback)v.cancelVideoFrameCallback(frame)
  else cancelAnimationFrame(frame)
  output.getVideoTracks().forEach(t=>t.stop())
  overlay.width=overlay.height=1
 }
 for(const audio of take.stream.getAudioTracks())output.addTrack(audio)
 draw()
 return output
}
let finishingMovies=0
function recordMovie(take){
 try{
  if(!window.MediaRecorder)throw Error()
  const candidates=['video/webm;codecs=vp8,opus','video/webm','video/mp4']
  const mimeType=candidates.find(m=>MediaRecorder.isTypeSupported(m))
  const chunks=[],rec=new MediaRecorder(mixer.record(audio,movieSource(take),take),{...(mimeType?{mimeType}:{}),videoBitsPerSecond:3500000})
  take.recorder=rec
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  rec.onerror=()=>{take.recordingFailed=true;failedTake(take,'Errore nella registrazione. Riprova con Chrome o Edge.')}
  rec.onstop=()=>{
   // stop() dispatches dataavailable and stop later. A blackout in that
   // interval must not discard a completed clip or redirect it to another folder.
   if(take.finalized)return
   take.finalized=true
   if(take.complete)finishingMovies--
   if(take.recordingFailed||!take.complete||!chunks.length){
    if(take.complete)lastSave='Video non valido. Controlla la webcam.'
    if(!take.cancelled)failedTake(take,'Registrazione interrotta. Video non salvato.')
    return
   }
   const mime=rec.mimeType||chunks[0].type
   const blob=new Blob(chunks,{type:mime})
   finishTake(take)
   saveTake(blob,take.label,mime.includes('mp4')?'mp4':'webm',null,true,take.folder)
    .catch(()=>{lastSave='Video non salvato. Controlla Album.'})
  }
  rec.start(1000);$('recordBadge').hidden=false
  $('taking').classList.add('recording')
  takeBox.classList.add('red');$('movieOrb').classList.add('onAir')
  const duration=+$('duration').value
  clockTake(take,duration*1000,seconds=>{
   ring(seconds,duration,false)
   $('takeState').textContent=seconds+' s · '+(take.stream.getAudioTracks().length?'con audio':'senza audio')
  },()=>{
   take.label=take.kind==='dance'?'Dance-Cam':inHall?'Giostra':'Slideshow'
   take.folder=saveDir;take.complete=true;finishingMovies++
   $('recordBadge').hidden=true;$('takeState').textContent='Salvataggio…'
   if(rec.state==='recording')rec.stop()
  })
 }catch{failedTake(take,'Registrazione video non supportata. Prova Chrome o Edge.')}
}
let encodingPhotos=0
async function encodePhoto(c){
  if(!cookieArt.naturalWidth){
   try{await cookieArt.decode()}catch{}
  }
  const paint=branding.painter('photo'),p=c.getContext('2d')
  const encode=async()=>{
   try{
    const jpeg=await new Promise(resolve=>{
     const timeout=setTimeout(()=>resolve(null),5000)
     try{c.toBlob(blob=>{clearTimeout(timeout);resolve(blob)},'image/jpeg',.95)}
     catch{clearTimeout(timeout);resolve(null)}
    })
    if(jpeg?.size&&jpeg.type==='image/jpeg')return jpeg
   }catch{}
   const url=c.toDataURL('image/jpeg',.95)
   if(!url.startsWith('data:image/jpeg;base64,'))throw Error('JPEG non disponibile')
   const raw=atob(url.split(',')[1])
   if(!raw.length)throw Error('JPEG vuoto')
   return new Blob([Uint8Array.from(raw,x=>x.charCodeAt(0))],{type:'image/jpeg'})
  }
  const clean=await encode()
  let blob=clean,warning=''
  if(paint){
   try{paint(p);blob=await encode()}
   catch{warning='Grafica non disponibile. Salvato lo scatto originale.'}
  }
  return {blob,clean,warning}
}
async function snapPhoto(take){
 const folder=saveDir
 encodingPhotos++
 try{
  const v=take.video,c=document.createElement('canvas'),w=c.width=v.videoWidth,h=c.height=v.videoHeight
  const p=c.getContext('2d')
  if(!w||!h)throw Error()
  p.drawImage(v,0,0,w,h);stopCamera(take)
  if(check('snapLight')&&!lowMotion){$('photoFlash').hidden=false;$('photoFlash').animate([{opacity:.8},{opacity:0}],{duration:280,fill:'forwards'})}
  $('takeState').textContent='Preparazione foto…'
  // The frame already exists. Closing the preview must not cancel encoding or saving.
  const type=games[take.kind].name.replaceAll(' ','-')
  const {blob,clean,warning}=await encodePhoto(c)
  const saving=saveTake(blob,type,'jpg',blob===clean?null:clean,true,folder)
  if(warning)saving.then(()=>{lastSave+=' · '+warning;camNotice(lastSave)},()=>{})
  saving.catch(()=>{lastSave='Errore durante il salvataggio. Verifica Album.';camNotice(lastSave)})
  if(take!==currentTake)return
  const preview=new Image();preview.src=take.preview=URL.createObjectURL(blob)
  takeBox.classList.add('printed');$('previewFrame').append(preview)
  $('takeState').textContent=randomLine('afterLines',classic?'Buon Natale!':theme.wishes);$('abortTake').textContent='Chiudi'
  take.hold=setTimeout(()=>finishTake(take),+$('holdPhoto').value*1000)
 }catch{lastSave='Foto non salvata. Verifica la webcam e lo spazio disponibile.';failedTake(take,lastSave)}
 finally{encodingPhotos--}
}
let manualPhotoOpening=null
async function beginTake(movie,kind=movie?'video':'kiss',automatic=false){
 if(automatic&&(loadFailure||lowReserve()||recoveryError))return
 if(showDesk?.cover||mixer.black||guest?.active||film||$('devices').open||$('desk').open)return
 if(currentTake||view.hidden||activeAlarm||document.hidden||config.open||hallSetup.open||$('intervals').open||takesDialog.open||priorTimer)return
 festival.stop(false)
 clearTimeout(autoJob);$('camStatus').hidden=true;controls()
 const take=currentTake={movie,kind}
 remoteBoard?.audience?.changed()
 retryAt=0;$('counter').hidden=true;$('camTitle').textContent=games[kind].name
 takeBox.dataset.kind=kind;expandTools(false)
 if(kind!=='photo'&&check('camDecor'))window.camScene?.start(!classic&&kind==='mistletoe'?'kiss':kind,lowMotion,renderCap())
 pauseAlbum()
 takeBox.hidden=false;takeBox.classList.toggle('movie',movie&&inHall)
 $('kissFrame').hidden=movie&&inHall;$('kissFrame').querySelector('strong').textContent=movie?'Video':kind==='photo'?'Foto':'Kiss Cam'
 $('takeState').textContent=games[kind].name+' · Attivazione webcam…'
 $('abortTake').textContent='Annulla'
 branding.project(kind==='kiss'?'kiss':'activities')
 if(inHall&&movie)showGlobe(true)
 try{
  if(movie&&inHall&&check('clipAudio')&&!hallStream?.getAudioTracks().some(a=>a.readyState==='live')){
   failedTake(take,'Attiva il microfono o disattiva l’audio dei video nelle opzioni della Giostra.');return
  }
  take.startTimer=setTimeout(()=>failedTake(take,'Webcam non pronta. Controlla i permessi e riprova.'),30000)
  if(movie&&check('clipAudio')){
   audio??=new AudioContext()
   await audio.resume()
   if(take!==currentTake)return
  }
  const options={video:camConstraints(),audio:movie&&!inHall&&check('clipAudio')?selectedInput('micChoice'):false}
  let stream
  if(!movie&&!automatic){
   // Esc can close a photo before getUserMedia resolves. Only another explicit
   // photo with identical settings can take ownership of that pending request.
   const key=JSON.stringify(options)
   if(manualPhotoOpening?.key!==key)manualPhotoOpening={key,request:inputs.get(options)}
   const opening=manualPhotoOpening
   opening.owner=take
   try{stream=await opening.request}
   finally{if(manualPhotoOpening===opening)manualPhotoOpening=null}
   if(opening.owner!==take)return
  }else stream=await inputs.get(options,automatic)
  if(currentTake!==take){stream.getTracks().forEach(t=>t.stop());return}
  take.stream=stream
  if(movie&&inHall&&check('clipAudio')){
   const mic=hallStream?.getAudioTracks()[0]
   if(!mic||mic.readyState!=='live'){failedTake(take,'Il microfono non è attivo. Riprova o scegli Video senza audio.');return}
   stream.addTrack(mic.clone())
  }
  stream.getVideoTracks()[0].onended=()=>failedTake(take,'Webcam scollegata. Operazione annullata.')
  const video=take.video=document.createElement('video');video.playsInline=true;video.muted=true;video.autoplay=true
  $(movie&&inHall?'orbPane':'previewFrame').append(video)
  video.classList.toggle('mirror',check('mirror'));video.srcObject=stream;await video.play()
  if(currentTake!==take)return
  clearTimeout(take.startTimer)
  const cue=$('cue'),seconds=readSeconds($(movie?'videoSec':'photoSec'))
  cue.hidden=false;let phrase=instruction(kind)
  if(kind==='freeze')phrase='Ballate a tempo!'
  setCue(phrase)
  clockTake(take,seconds*1000,s=>{
   if(!s||s===take.previous)return
   take.previous=s;ring(Math.max(1,s),seconds,true)
   $('takeState').textContent=(movie?'Video fra ':'Scatto fra ')+Math.max(1,s)+' s'
  },()=>{
   if(kind==='freeze'){window.camScene?.freeze();setCue('IMMOBILI!');$('takeState').textContent='Fermi così…';$('counter').hidden=true
    take.startTimer=setTimeout(()=>{if(currentTake===take){cue.hidden=true;snapPhoto(take)}},1200);return}
   cue.hidden=true;$('counter').hidden=true;movie?recordMovie(take):snapPhoto(take)
  })
 }catch(e){failedTake(take,inputs.describe(e))}
}
$('normalPhoto').onclick=()=>beginTake(false,'photo')
$('shootNow').onclick=()=>beginTake(false)
$('manualVideo').onclick=()=>beginTake(true)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){participation.arena.pause();releaseInputs();festival.disarm();stopProbe();endFilm();cancelTake();clearTimeout(autoJob);if(inHall)stopHallMic()}
 else if(!view.hidden){updateClock();if(inHall&&!hallStream&&!$('devices').open)startHallMic();planTake()}
})
window.addEventListener('pagehide',()=>{releaseInputs();stopAllTakes();stopHallMic()})
function armAudio(){
 if(!window.AudioContext)return
 try{
  audio??=new AudioContext()
  audio.resume().catch(()=>{})
  if(analyzed||location.protocol==='file:'&&alarm.src.startsWith('file:'))return
  const node=audio.createMediaElementSource(alarm)
  analyser=audio.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.56;analyser.maxDecibels=-14
  bins=new Uint8Array(analyser.frequencyBinCount)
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
 if(!activeAlarm)return
 raf=requestAnimationFrame(dance)
 if(now-lastPaint<(lowMotion?65:1000/+$('fps').value-1))return
 lastPaint=now;noteFrame('alarm',now)
 const w=effectWidth(),h=Math.round(w*innerHeight/innerWidth),u=Math.min(w,h),c=pen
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
let priorTimer=null
function localStamp(ms){
 const date=new Date(ms)
 return new Date(ms-date.getTimezoneOffset()*60000).toISOString().slice(0,19)
}
$('demoDance').onclick=()=>{
 priorTimer={date:clock.value,enabled:check('countEnabled')}
 startProjection(hallSetup.open,true)
}
function playAlarm(){
 armAudio()
 $('retryAlarm').hidden=true
 let playing=alarm.src;alarm.play().catch(()=>{if(activeAlarm&&playing===alarm.src){$('retryAlarm').hidden=false;$('retryAlarm').textContent='Audio non disponibile · Riprova'}})
}
$('retryAlarm').onclick=playAlarm
function updateClock(){
 if(!finish||view.hidden||activeAlarm)return
 const seconds=Math.max(0,Math.ceil((finish-Date.now())/1000))
 const parts=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
 const time=parts.map(v=>String(v).padStart(2,'0')).join(':')
 if($('remaining').textContent!==time)$('remaining').textContent=time
 if(seconds)return
 const announcement=$('timeUp').querySelector('h2')
 const text=$('momentText').value.trim()||theme.moment
 if(text)announcement.textContent=text
 else announcement.innerHTML="E' L'ORA DELLO <em>SBUSTO</em>"
 activeAlarm=true;guest?.stop('Collegamento chiuso per il finale.');pendingChoice?.cancel();clearInterval(clockTimer);finish=0
 $('timeUp').hidden=false
 endFilm()
 for(const d of document.querySelectorAll('dialog[open]'))d.close()
 stopAllTakes();pauseAlbum();expandTools(false)
 if(inHall)closeHall()
 $('clockNeon').hidden=$('globeStage').hidden=$('slidePrefs').hidden=$('skipSlide').hidden=true
 view.classList.remove('timed')
 selectVisual('alarmStyle');raf=requestAnimationFrame(dance)
 controls();pauseBacking()
 if(on)playAlarm()
 else{$('retryAlarm').hidden=false;$('retryAlarm').textContent='Riproduci annuncio'}
}
function startProjection(hallMode,preview=false){
 if(activeAlarm)return
 const deadline=preview?Date.now()+5000:check('countEnabled')?Date.parse(clock.value):0
 if(!preview&&check('countEnabled')&&!(deadline>Date.now())){
  $('slideError').textContent='Scegli una data e un’ora future.'
  clock.focus();$('slideError').scrollIntoView({block:'nearest'});return
 }
 if(deadline)armAudio()
 if(view.hidden&&phase!=='home'){clearTimeout(timer);if(phase==='celebrate')stopMusic()}
 clearInterval(clockTimer);finish=deadline
 const dialog=hallMode?hallSetup:config
 dialog.close();expandTools(false);if(view.hidden||inHall!==hallMode)mixer.transition()
 view.hidden=false;document.body.classList.add('inSlides')
 branding.project(hallMode?'hall':'slides')
 view.classList.toggle('timed',!!finish)
 $('slidePrefs').hidden=preview
 album.classList.toggle('whole',check('wholePicture'))
 pauseAlbum()
 if(hallMode)openHall()
 else{
  if(inHall)closeHall()
  $('liveStyle').hidden=true
  $('globeStage').hidden=$('skipSlide').hidden=false
  $('flurry').hidden=!check('winter')
  resumeAlbum()
 }
 updateOrb()
 const neon=$('clockNeon')
 $(hallMode?'hall':'globeStage').append(neon)
 neon.hidden=!finish
 controls();initCameraMode();$('backTree').focus()
 if(finish){clockTimer=setInterval(updateClock,250);updateClock()}
}
$('runSlides').onclick=()=>startProjection(false)
$('backTree').onclick=()=>requestTree()
function leaveProjection(){
 mixer.transition()
 guest?.stop()
 endFilm();stopAllTakes();expandTools(false);$('liveStyle').hidden=true;if(inHall)closeHall()
 pauseAlbum();clearTimeout(idle);clearInterval(clockTimer);finish=0
 if(activeAlarm){activeAlarm=false;cancelAnimationFrame(raf);alarm.pause();alarm.currentTime=0;$('timeUp').hidden=true;playback();$('countEnabled').checked=false;$('countEnabled').onchange()}
 if(priorTimer){clock.value=priorTimer.date;$('countEnabled').checked=priorTimer.enabled;$('countEnabled').onchange();priorTimer=null}
 $('timeUp').hidden=view.hidden=true;$('globeStage').hidden=$('slidePrefs').hidden=$('skipSlide').hidden=false
 document.body.classList.remove('inSlides');album.replaceChildren();schedule()
 const focus=phase==='stage'?'applause':phase==='ready'?'shake':phase==='end'?'again':phase==='home'?'join':'next'
 $(focus)?.focus({preventScroll:true})
}
for(const [id,value] of [['ride',135],['orb',145]]){
 const slider=$(id)
 slider.value=pref[id]??value
 function apply(){
  $(id+'Value').textContent=slider.value+'%'
  document.documentElement.style.setProperty('--'+id,slider.value/100)
 }
 slider.oninput=()=>{apply();pref[id]=+slider.value;savePrefs()};apply()
}
window.addEventListener('beforeunload',event=>{if(!nt.leaving){event.preventDefault();event.returnValue=true}})
async function warmImages(urls,show=false){
 let cursor=0
 async function worker(){
  while(cursor<urls.length){
   const img=new Image();img.src=urls[cursor++]
   if(show)warmCache.push(img)
   try{await img.decode()}catch{}

  }
 }
 await Promise.all(Array.from({length:4},worker))

}
const sceneUrls=new Set(location.protocol==='file:'&&document.querySelector('style:not(#deskStyle)')?[]:['villaggio','albero','scoiattolo','personaggi','titolo','slitta'].map(n=>'assets/'+n+'.png'))
for(const sheet of document.styleSheets){
 try{for(const rule of sheet.cssRules){
  const bg=rule.style?.backgroundImage||''
  for(const match of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)){
   if(match[1].startsWith('data:image/png'))sceneUrls.add(match[1])
  }
 }}catch{}
}
warmImages([...sceneUrls],true)
function primeSong(url){
 const a=new Audio();a.preload='auto';a.src=url;warmCache.push(a);return a
}
blast.preload=singAudio.preload='auto'
fallbackMusic=singAudio.src
wantsMusic=classic&&!pref.backgroundPaused;playback()
// Periferiche e risparmio energetico
let testStream,probeTicket=0,testFrame=0,testNode,wake,locking=false
async function keepAwake(){
 if(!check('awake')||document.hidden){await wake?.release().catch(()=>{});$('awakeState').textContent='Schermo gestito dal sistema';return}
 if(locking||wake&&!wake.released)return
 locking=true
 try{
  wake=await navigator.wakeLock.request('screen')
  wake.onrelease=()=>{$('awakeState').textContent='Blocco schermo rilasciato dal sistema'}
  $('awakeState').textContent='Schermo attivo'
  if(!check('awake')||document.hidden)await wake.release()
 }catch{$('awakeState').textContent='Blocco non disponibile. Disattiva la sospensione sul PC.'}
 finally{locking=false}
}
$('awake').onchange=keepAwake
document.addEventListener('visibilitychange',keepAwake)
document.addEventListener('pointerdown',keepAwake,{once:true})
async function devicesList(){
 let a=[]
 try{a=await navigator.mediaDevices.enumerateDevices()}catch{}
 for(const [id,kind,label] of [['micChoice','audioinput','Microfono'],['cameraChoice','videoinput','Webcam']]){
  const el=$(id),old=el.value
  el.replaceChildren(new Option('Predefinito',''))
  a.filter(d=>d.kind===kind&&d.deviceId&&d.deviceId!=='default').forEach((d,i)=>el.add(new Option(d.label||label+' '+(i+1),d.deviceId)))
  if(old&&[...el.options].some(o=>o.value===old))el.value=old
 }
}
devicesList()
navigator.mediaDevices?.addEventListener?.('devicechange',devicesList)
function stopProbe(){
 probeTicket++;testStream?.getTracks().forEach(t=>t.stop());testStream=null
 cancelAnimationFrame(testFrame);testNode?.disconnect();testNode=null
 $('testShot').hidden=true;$('monitor').srcObject=null;$('monitor').hidden=true;$('meterTest').value=0;$('peripheralState').textContent=''
}
async function probe(video){
 stopProbe();const t=probeTicket
 $('peripheralState').textContent='In attesa del permesso…'
 try{
  const stream=await inputs.get({video:video?camConstraints():false,audio:video?false:selectedInput('micChoice')})
  if(probeTicket!==t){stream.getTracks().forEach(tr=>tr.stop());return}
  testStream=stream;devicesList()
  if(video){
   const v=$('monitor');v.srcObject=stream;v.hidden=false;await v.play()
   if(probeTicket===t){
    $('peripheralState').textContent='Segnale · '+v.videoWidth+' × '+v.videoHeight
    $('testShot').hidden=false
   }
  }else{
   audio??=new AudioContext();await audio.resume();if(t!==probeTicket)return
   const meter=audio.createAnalyser(),data=new Float32Array(meter.fftSize)
   testNode=audio.createMediaStreamSource(stream);testNode.connect(meter)
   $('peripheralState').textContent='Parla o alza la musica per controllare il livello.'
   function show(){meter.getFloatTimeDomainData(data);$('meterTest').value=volume(data)*+$('gain').value/100;testFrame=requestAnimationFrame(show)}show()
  }
 }catch(e){if(t===probeTicket){stopProbe();$('peripheralState').textContent='Segnale assente. '+inputs.describe(e)}}
}
$('gain').oninput=()=>$('gainText').textContent=$('gain').value+'%'
$('mirror').onchange=()=>$('monitor').classList.toggle('mirror',check('mirror'))
$('testShot').onclick=async()=>{
 const v=$('monitor'),btn=$('testShot'),status=$('peripheralState'),ticket=probeTicket
 if(btn.disabled||v.hidden||!v.videoWidth||!v.videoHeight||!testStream?.active)return
 const folder=saveDir
 encodingPhotos++;btn.disabled=true;status.textContent='Verifico il salvataggio…'
 try{
  const c=document.createElement('canvas')
  c.width=v.videoWidth;c.height=v.videoHeight
  c.getContext('2d').drawImage(v,0,0)
  const {blob,warning}=await encodePhoto(c)
  const result=await saveTake(blob,'Prova-webcam','jpg',null,false,folder)
  if(ticket===probeTicket)status.textContent=result+' · '+Math.round(blob.size/1024)+' KB '+warning
 }catch{if(ticket===probeTicket)status.textContent='Scatto di prova non salvato. Controlla la webcam e lo spazio disponibile.'}
 finally{encodingPhotos--;btn.disabled=false}
}
$('tryCam').onclick=()=>probe(true);$('tryMic').onclick=()=>probe(false);$('haltTest').onclick=stopProbe
for(const id of ['quality','cameraChoice','micChoice'])$(id).onchange=()=>{stopProbe();if(inputs.active||inputs.pending)releaseInputs()}
const refreshAccess=PresentationControls.permissions(devicesList,options=>inputs.get(options))
function micConstraints(){return {...selectedInput('micChoice'),echoCancellation:false,autoGainControl:false,noiseSuppression:false}}
let sessionMsg='Sessione disattivata'
function sessionUI(message){
 if(message)sessionMsg=message
 $('sessionStatus').textContent=sessionMsg
 $('startAV').hidden=inputs.active||inputs.pending
 $('endAV').hidden=!(inputs.active||inputs.pending)
 $('allowAV').hidden=inputs.active||inputs.pending
 $('sessionLamp').hidden=!inputs.active
 for(const button of document.querySelectorAll('.setupAV')){
  button.textContent=inputs.pending?'Annulla attivazione':inputs.active?'Spegni webcam e microfono':'Attiva webcam e microfono per la serata'
  button.nextElementSibling.textContent=sessionMsg
 }
 hallStartLabel()
}
function hallStartLabel(){
 $('startHall').textContent=inHall?'Applica modifiche':inputs.active?'Avvia Giostra':'Attiva microfono e avvia'
}
function endConsumers(){
 stopProbe();stopListening();crowd?.reset()
 if(currentTake)cancelTake()
 if(guest?.camera)guest.stop('Webcam disattivata.')
 if(inHall){stopHallMic();micProblem('Ingressi spenti. Premi Riprova microfono per riattivarlo.')}
}
function releaseInputs(force=false){
 manualPhotoOpening=null
 remoteBoard?.clearConsent?.()
 const held=inputs.pending||inputs.active
 inputs.close()
 if(held||force)endConsumers()
}
const inputs=StageInputs({constraints:()=>({video:camConstraints(),audio:micConstraints()}),notify:sessionUI,ended:endConsumers})
async function toggleSession(){
 if(inputs.active||inputs.pending){releaseInputs();return}
 if(mixer.black||currentTake||guest?.active||film||crowd?.active)return
 stopProbe();stopListening()
 if(inHall)stopHallMic()
 await inputs.start()
 if(inputs.active){
  devicesList()
  if(inHall&&!$('devices').open)startHallMic()
  planTake()
 }
}
$('startAV').onclick=$('endAV').onclick=$('sessionLamp').onclick=toggleSession
for(const button of document.querySelectorAll('.setupAV'))button.onclick=toggleSession
$('prepareHome').onclick=openDevices
function openDevices(){
 refreshAccess()
 if(currentTake||film)return
 if(hearing)stopListening()
 clearTimeout(autoJob);if(inHall)stopHallMic()
 devicesList();$('devices').showModal();keepAwake()
}
$('devices').onclose=()=>{stopProbe();if(inHall&&!document.hidden)startHallMic();planTake()}
document.querySelectorAll('.deviceOpen').forEach(b=>b.onclick=openDevices)
// Replay e montaggio
let film=null
const cinema=$('cinema'),stageFilm=$('showcase')
function endFilm(){
 if(!film)return
 clearTimeout(film.job);film.release?.();film.track?.pause();mixer.forget(film.track);film=null;cinema.hidden=true;stageFilm.replaceChildren()
 playback();controls();resumeAlbum();planTake();schedule()
}
function startFilm(finale){
 if(guest?.active)return
 if(currentTake||film||activeAlarm||busy||singing||!groupBox.hidden)return
 const clips=savedMedia.filter(m=>m.movie&&!m.recovered)
 if(!finale&&!clips.length)return
 festival.stop(false)
 clearTimeout(timer);clearTimeout(autoJob);pauseAlbum();cinema.hidden=false;pauseBacking()
 const session=film={},caption=$('filmTitle');caption.classList.remove('lastWish')
 if(!finale){
  caption.textContent='Instant Replay'
  const video=document.createElement('video');video.playsInline=true;video.src=clips[0].url;mixer.link(video,'video');video.muted=!on
  video.onended=endFilm;stageFilm.replaceChildren(video);session.track=video
  video.play().catch(()=>{if(film===session){video.controls=true;caption.textContent='Premi ▶ per il replay'}});return
 }
 const music=session.track=new Audio(spareBeat)
 music.loop=true;mixer.link(music,'music')
 if(on)music.play().catch(()=>{})
 caption.textContent='Preparo i ricordi della serata…'
 playFinale(session,caption).catch(()=>finaleProblem(session,'Cartella non accessibile. Selezionala di nuovo in Regia.'))
}
function finaleProblem(session,message){
 if(film!==session)return
 endFilm();camNotice(message);openDesk()
}
let selectedReel=null
async function finaleFiles(session){
 const dir=saveDir,items=[]
 function add(source){
  if(/-Prova-webcam-\d{4}-/.test(source.name))return
  const movie=/\.(webm|mp4|mov|m4v|ogv)$/i.test(source.name)
  if(movie||/\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(source.name))items.push({source,movie})
 }
 if(dir){
  for await(const entry of dir.values()){
   if(session!==film)break
   if(entry.kind==='file')add(entry)
  }
 }else if(selectedReel)selectedReel.forEach(add)
 else for(const m of savedMedia)if(!m.recovered&&!/-Prova-webcam-\d{4}-/.test(m.name))items.push({source:m.blob,movie:m.movie})
 return items
}
// Prepara una finestra di pochi file, anche per cartelle molto grandi.
async function playFinale(session,caption){
 const items=await finaleFiles(session)
 if(film!==session)return
 const pool=new Set(),ready=[],bad=new Set()
 let bag=[],previous=null,loading=0,current=null,start=0,next=0,stopped=false
 const active=()=>film===session&&!stopped
 session.release=()=>{
  stopped=true
  for(const entry of pool)entry.dispose()
 }
 function draw(){
  while(bag.length&&bad.has(bag.at(-1)))bag.pop()
  if(!bag.length){
   bag=items.filter(i=>!bad.has(i))
   for(let i=bag.length-1;i>0;i--){const j=pick(i+1);[bag[i],bag[j]]=[bag[j],bag[i]]}
   if(bag.length>1&&bag.at(-1)===previous)bag.unshift(bag.pop())
   // Includi entrambi i formati anche se uno è raro nella cartella.
   const other=bag.findIndex(i=>i.movie!==bag.at(-1).movie)
   if(other>=0)bag.splice(bag.length-2,0,bag.splice(other,1)[0])
  }
  return previous=bag.pop()
 }
 async function prepare(item){
  const el=item.movie?document.createElement('video'):new Image()
  let url,timeout,abort,disposed=false
  const entry={el,item,dispose(){
   if(disposed)return
   disposed=true;pool.delete(entry);clearTimeout(timeout);abort?.()
   if(item.movie)el.pause()
   el.removeAttribute('src')
   if(item.movie)el.load()
   if(url)URL.revokeObjectURL(url)
  }}
  pool.add(entry)
  function wait(event,action){
   return new Promise((resolve,reject)=>{
    const done=()=>{clear();resolve()},fail=()=>{clear();reject(Error('Media non disponibile'))}
    function clear(){el.removeEventListener(event,done);el.removeEventListener('error',fail);abort=null}
    abort=fail;el.addEventListener(event,done);el.addEventListener('error',fail);action()
   })
  }
  async function decode(){
   const file=item.source.getFile?await item.source.getFile():item.source
   if(disposed||!file.size)throw Error()
   url=URL.createObjectURL(file)
   if(!item.movie){
    el.alt='Ricordi della serata';el.src=url;await el.decode();return
   }
   el.playsInline=true;el.muted=true;el.preload='auto'
   await wait('loadeddata',()=>el.src=url)
   // I WebM di MediaRecorder possono non riportare la durata nell'intestazione.
   if(!Number.isFinite(el.duration))await wait('seeked',()=>el.currentTime=1e9)
   const duration=Number.isFinite(el.duration)?el.duration:el.currentTime
   if(!duration||!el.videoWidth)throw Error()
   const offset=Math.random()*Math.max(0,duration-1.8)
   if(offset||el.currentTime)await wait('seeked',()=>el.currentTime=offset)
   if(el.readyState<2)await wait('loadeddata',()=>{})
  }
  try{
   await Promise.race([decode(),new Promise((_,fail)=>timeout=setTimeout(fail,4500))])
   clearTimeout(timeout)
   if(active())ready.push(entry)
  }catch{entry.dispose();bad.add(item)}
 }
 function fill(){
  if(!active())return
  while(ready.length+loading<4&&loading<2&&bad.size<items.length){
   const item=draw()
   if(!item)break
   loading++
   prepare(item).finally(()=>{
    loading--
    if(!active())return
    fill()
    if(!start&&ready.length>=Math.min(3,items.length-bad.size)&&ready.length)cut()
   })
  }
  if(!loading&&!ready.length&&!current)finaleProblem(session,'Nessuna ripresa leggibile. Scegli la cartella della serata in Regia.')
 }
 function cut(){
  if(!active())return
  const now=performance.now()
  if(!start){
   start=next=now;caption.textContent=eventName+yearSuffix('  ·  ')
  }
  if(now>=start+45000){
   session.release();stageFilm.replaceChildren()
   caption.textContent=$('wishes').value.trim()||theme.wishes
   caption.classList.add('lastWish')
   session.job=setTimeout(endFilm,180000)
   return
  }
  if(now>=next&&ready.length){
   const index=ready.findIndex(e=>e.item!==current?.item)
   const old=current
   current=ready.splice(Math.max(0,index),1)[0]
   const {el,item}=current
   stageFilm.replaceChildren(el)
   if(item.movie)el.play().catch(()=>{if(current?.el===el)next=performance.now()})
   old?.dispose()
   next=Math.max(next,now-30)+(item.movie?1800:1200)
   fill()
  }else if(now>=next&&current?.item.movie)current.el.pause()
  const delay=Math.min(start+45000,next>now?next:now+30)-performance.now()
  session.job=setTimeout(cut,Math.max(1,Math.ceil(delay)))
 }
 fill()
}
$('endFilm').onclick=endFilm
// Preferenze trasferibili
function fields(){
 return [...document.querySelectorAll('input[id]:not([type=file]),textarea[id],select[id]')].filter(e=>!['names','liveStyle','chooseMode','cameraChoice','micChoice'].includes(e.id)&&!e.closest('#list,#roster,#actions,#nights,#logoEditor'))
}
function packSettings(){
 const values=Object.fromEntries(fields().map(el=>{
  if(el.type==='checkbox')return [el.id,el.checked]
  if(el.type==='number'){
   const n=el.value===''?Number(el.defaultValue):Number(el.value)
   return [el.id,String(Math.max(+el.min,Math.min(+el.max,n)))]
  }
  return [el.id,el.value]
 }))
 values.eventSuffix=eventName
 return {format:'nt-serata-10.6',eventTheme:theme.id,fullEventName:true,autoPaused:autoPaused&&modes().some(check),festival:festival.config,mixer:mixer.config,titleStyle:structuredClone(branding.title()),logo:branding.settings(),guests:copyList(phase==='home'||demo?draft:rosterAll),values,pointer:pref.pointer,sound:on,music:wantsMusic}
}
function validateSettings(data){
  if(data.format!=='nt-serata-10.6'||!data.values||!Object.hasOwn(pointerDesigns,data.pointer))throw Error()
  if(data.autoPaused!==undefined&&typeof data.autoPaused!=='boolean')throw Error('Stato degli automatismi non valido')
  const guests=parseBook(JSON.stringify({format:'natale-terrone-1',guests:data.guests}))
  const profile=StageThemes.get(data.eventTheme)
  if(!Object.hasOwn(data.values,'momentText'))data.values.momentText=profile.moment
  if(profile.rule==='sequence'&&!['shake','beat','showtime','random'].includes(data.values.modeChoice))throw Error()
  if(!Object.hasOwn(data.values,'slideOrb'))data.values.slideOrb=true
  for(const key of ['slideFrameStyle','hallFrameStyle'])if(!Object.hasOwn(data.values,key))data.values[key]='orb'
  if(!Object.hasOwn(data.values,'camDecor'))data.values.camDecor=true
  festival.validate(data.festival);mixer.validate(data.mixer);branding.validate(data.logo)
  EventTitle.validate(data.titleStyle)
  if(data.fullEventName!==true){
   const old=data.values.eventSuffix
   if(typeof old!=='string'||old.length>24)throw Error()
   data.values.eventSuffix='Natale '+(old.trim().replace(/^Natale\s+/i,'').trim()||'Terrone')
   data.fullEventName=true
  }
  const list=fields()
  for(const el of list){
   const val=data.values[el.id]
   if(el.type==='checkbox'){if(typeof val!=='boolean')throw Error();continue}
   if(typeof val!=='string'||val.length>500000||el.maxLength>0&&val.length>el.maxLength)throw Error()
   if(el.tagName==='SELECT'&&!el.id.endsWith('Fixed')&&![...el.options].some(o=>o.value===val))throw Error()
   if(['range','number'].includes(el.type)&&(!Number.isFinite(+val)||+val<+el.min||+val>+el.max))throw Error()
  }
  return guests
}
function applySettings(data,guests,logoImage){
  $('resetBrand').disabled=true
  eventName=data.values.eventSuffix.trim()||nt.row.title
  festival.load(data.festival);mixer.load(data.mixer);branding.restore(data.logo,logoImage,data.titleStyle)
  draft=guests;storeBook()
  for(const el of fields()){
   const val=data.values[el.id]
   if(el.type==='checkbox')el.checked=val;else el.value=val
   el.oninput?.();el.onchange?.()
  }
  autoPaused=data.autoPaused===true&&modes().some(check)
  setPointer(data.pointer);on=data.sound!==false;mixer.apply();pref.sound=on;speaker();setBacking(!!data.music);sync()
 }
$('exportAll').onclick=()=>downloadTemp(new Blob([JSON.stringify(packSettings(),null,2)],{type:'application/json'}),fileLabel+'-Serata.json')
$('importAll').onclick=()=>{if(phase!=='home'){$('backupReport').textContent='Torna alla schermata iniziale prima di importare.';return}$('importJSON').click()}
$('importJSON').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return
 const report=$('backupReport')
 try{
  if(file.size>12582912)throw Error()
  const data=JSON.parse(await file.text())
  const guests=validateSettings(data)
  if(StageThemes.get(data.eventTheme).id!==theme.id){report.textContent='Apri una serata dello stesso tema per importare queste impostazioni.';return}
  const logoImage=await branding.decode(data.logo)
  for(const p of guests)if(p.pic){const img=new Image();img.src=p.pic;await img.decode();if(img.width>512||img.height>512)throw Error()}
  if(phase!=='home')return
  if(!confirm('Sostituire impostazioni ed elenco con quelli del file?'))return
  applySettings(data,guests,logoImage)
  nt.dirty()
  try{await nt.flush()}catch{
   report.textContent='Importazione in memoria. Salvataggio locale non riuscito. Esporta la serata prima di uscire.'
   return
  }
  report.textContent='Importati '+draft.length+' partecipanti e impostazioni. Controlla dispositivi, timer e file esterni.'+(storageIssue?' Elenco disponibile solo nella scheda.':'')
 }catch{report.textContent='Importazione non riuscita. Usa un file Serata della versione 10.6, 10.7, 10.8, 10.9, 10.10 o 11.'}
}
// La finestra separata controlla la stessa sessione. Nessuna seconda acquisizione.
const root=document.documentElement,desk=$('desk'),board=desk.querySelector('.console')
let remote=null,remoteBoard=null,manualHide=false
crowd=CrowdRecorder({
 getVideo:()=>inputs.get({video:camConstraints(),audio:false},true),
 getAudio:()=>hallStream?.getAudioTracks().find(t=>t.readyState==='live'),
 compose:take=>mixer.record(audio,movieSource(take),take),
 save:saveTake,explain:inputs.describe,warn:camNotice
})
festival=StageFestival({
 crowd,
 view,mixer,choose,localDesk:desk,held,
 blocked:()=>{
  if(mixer.black)return 'Ripristina la proiezione.'
  if(view.hidden||!inHall)return 'Avvia la Giostra per andare in onda.'
  if(guest?.active)return 'Prima disconnetti Live Guest.'
  if(document.hidden||!canProject()||document.querySelector('dialog[open]:not(#desk)'))return 'Attendi la fine dell’attività.'
  return ''
 },
 begin:()=>{clearTimeout(autoJob);pauseAlbum();expandTools(false)},
 end:()=>{if(inHall&&!desk.open){resumeAlbum();planTake()}},
 changed:()=>nt.dirty(),
 automation:()=>{
  if(!inHall)return
  if(showDesk?.active)pauseAuto()
  if(!autoEnabled())autoPaused=false
  hallButtons()
  $('toggleAuto').hidden=!autoEnabled()||!!priorTimer
  $('toggleAuto').setAttribute('aria-pressed',String(autoEnabled()))
 }
})
for(const [id,g] of Object.entries(games)){
 const b=document.createElement('button');b.dataset.act='cam-'+id;b.textContent=g.name+(g.key?' · '+g.key:'')
 board.querySelector('[data-games]').append(b)
}
function expandTools(open){
 $('slideTools').classList.toggle('expanded',open)
 $('moreLive').setAttribute('aria-expanded',String(open))
 $('moreLive').textContent=open?'Riduci':'Altri comandi'
}
$('moreLive').onclick=()=>expandTools(!$('slideTools').classList.contains('expanded'))
function hideCommands(hide){
 manualHide=hide;root.classList.toggle('clean',hide)
 if(!hide)controls()
}
function openDesk(){
 if(mixer.black&&!remoteBoard)return
 if(remote&&!remote.closed){remote.focus();return}
 if(desk.open){board.closeOptions?.(false);desk.close();return}
 if(document.querySelector('dialog[open]')||film||currentTake||singing||!groupBox.hidden)return
 clearTimeout(autoJob);clearTimeout(timer);pauseAlbum();desk.showModal();refreshDesk(board)
}
$('deskLive').onclick=$('deskHome').onclick=openDesk
// The start panel follows the existing home, including the historic theme.
$('launchpad').open=matchMedia('(min-width: 840px) and (min-height: 680px)').matches
$('startNew').onclick=()=>{
 $('nightHome').click()
 if($('nights').open)$('newNight').click()
}
$('startResume').onclick=()=>$('nightHome').click()
$('startDemo').onclick=()=>demoMenu()
$('startCheck').onclick=()=>openDevices()
desk.onclose=()=>{controls();if(!document.querySelector('dialog[open]')){resumeAlbum();planTake();schedule()}}
function guestUnavailable(){
 if(showDesk?.active)return 'Prima chiudi la scaletta.'
 if(mixer.black)return 'Prima ripristina la proiezione.'
 if(view.hidden)return 'Prima avvia Slideshow o Giostra dalla regia.'
 if(currentTake||activeAlarm||busy||priorTimer||film||pendingChoice||document.querySelector('dialog[open]:not(#desk)'))return 'Attendi la fine dell’attività.'
 return ''
}
let guestPaused=false
function guestChanged(){
 const paused=!!guest?.active
 if(paused!==guestPaused){
  guestPaused=paused
  if(paused){festival.stop();crowd.reset()}
  clearTimeout(autoJob);due.clear()
  if(!paused)planTake()
 }
 mix()
 if(remoteBoard&&!remote.closed)refreshDesk(remoteBoard)
}
function endDirector(win){
 if(remote!==win)return
 remoteBoard?.audience?.close()
 remoteBoard?.stopPhone?.()
 showDesk?.unbind(remoteBoard)
 pendingChoice?.cancel()
 const old=guest
 guest=remote=remoteBoard=null
 document.documentElement.classList.remove('separateDirector')
 old?.destroy()
 hideCommands(false)
}
function openGuest(){
 const activeDesk=remoteBoard||board
 activeDesk.closeOptions?.(false)
 if(remoteBoard&&remote&&!remote.closed){remote.focus();guest?.show();return}
 if(settings.open)settings.close()
 if(!desk.open)openDesk()
 if(!desk.open)return
 const intro=board.querySelector('[data-guest-intro]')
 intro.hidden=false
 board.querySelector('[data-guest-open]').setAttribute('aria-expanded','true')
 DirectorUI.focus(intro.querySelector('button'))
}
function openPhone(){
 if(!remoteBoard||remote?.closed)detach()
 if(!remoteBoard||remote?.closed){
  const btn=board.querySelector('[data-phone-open]')
  btn.textContent='Consenti i popup · Riprova Telefono'
  return
 }
 remote.focus()
 const btn=remoteBoard.querySelector('[data-mobile]')
 if(btn.getAttribute('aria-expanded')!=='true')btn.click()
 DirectorUI.focus(remoteBoard.querySelector('[data-pair]'))
}
function detach(withGuest=false){
 board.closeOptions?.(false)
 if(remote?.closed)endDirector(remote)
 const win=window.open('','_blank','popup,width=1020,height=820')
 if(!win){board.querySelector('[data-status]').textContent='Consenti i popup e riprova.';return}
 remote=win
 document.documentElement.classList.add('separateDirector')
 const doc=win.document;doc.documentElement.lang='it';doc.title='StageBrio '+StageBrio.label+' · Regia · '+eventName
 const style=doc.createElement('style');style.textContent=$('deskStyle').textContent;doc.head.append(style)
 // The detached controls must also work if the local service is briefly offline.
 // Reuse loaded rules. File URLs or unloaded sheets may require a normal link.
 for(const id of ['regiaCSS','guestCSS']){
  const source=$(id)
  try{
   const rules=source.sheet?.cssRules
   if(rules?.length){
    const sheet=doc.createElement('style')
    sheet.textContent=Array.from(rules,rule=>rule.cssText).join('\n')
    doc.head.append(sheet)
    continue
   }
  }catch{}
  const link=doc.createElement('link')
  link.rel='stylesheet';link.href=source.href;doc.head.append(link)
 }
 remoteBoard=doc.importNode(board,true);doc.body.append(remoteBoard)
 remoteBoard.querySelector('[data-act=pop]').remove();remoteBoard.querySelectorAll('[data-local]').forEach(el=>el.remove())
 remoteBoard.querySelector('[data-tip]').textContent='Le regolazioni rapide agiscono sulla proiezione. Per le altre opzioni, torna alla finestra principale e premi / dopo aver chiuso la regia separata.'
 remoteBoard.querySelector('[data-status]').textContent=''
 wireDesk(remoteBoard);win.addEventListener('keydown',shortcuts,true)
 remoteBoard.querySelector('[data-guest-open]').setAttribute('aria-expanded','false')
 if(window.LiveGuest){
  guest=LiveGuest.attach(remoteBoard,{available:guestUnavailable,changed:guestChanged,mixer,cameraStream:opts=>inputs.get(opts),
   orb:()=>$(inHall?'orbPane':'crystal'),webcam:()=>selectedInput('cameraChoice')})
  if(withGuest)guest.show()
 }else{
  const open=remoteBoard.querySelector('[data-guest-open]')
  open.disabled=true;open.textContent='Live Guest non caricato'
 }
 win.addEventListener('pagehide',()=>endDirector(win),{once:true})
 desk.close();hideCommands(true);refreshDesk(remoteBoard)
}
const quickFields={
 hallDelay:'Intervallo Kiss Cam',photoSec:'Preavviso foto (s)',holdPhoto:'Anteprima foto (s)',snapLight:'Lampo foto',
 movieDelay:'Intervallo video',videoSec:'Preavviso video (s)',duration:'Durata video (s)',clipAudio:'Audio nei video',
 gamesDelay:'Intervallo sfide',rest:'Pausa minima (s)',beeps:'Suono countdown',camDecor:'Scenografie webcam',
 every:'Cambio foto',roll:'Scorrimento automatico',wholePicture:'Foto senza ritaglio',addAlbum:'Aggiungi scatti',
 quality:'Qualità webcam',mirror:'Anteprima a specchio',fps:'Profilo grafico',awake:'Schermo attivo'
}
function unavailable(item,root){
 if(item.panel==='desk'){
  if(['audience','clubs','cups'].includes(item.key)&&root!==remoteBoard)return 'Usa Separa regia'
  if(['clubs','cups'].includes(item.key)&&showDesk?.locked)return 'Concludi il turno'
  if(item.key==='destination'&&(currentTake||film||busy||guest?.active||showDesk?.cover||mixer.black))return 'Attendi la fine dell’attività'
  return ''
 }
 if(mixer.black&&root!==settings&&item.panel!=='guest'&&item.target!=='snap')return 'Ripristina la proiezione'
 if(!view.hidden&&root!==settings&&(['hallFrameStyle','orb'].includes(item.key)&&!inHall||['slideFrameStyle','slideOrb'].includes(item.key)&&inHall))return 'Cambia scena o torna alla schermata iniziale'
 if(['guest','studio'].includes(item.panel))return ''
 if(['photos','orb','slideOrb','slideFrameStyle','hallFrameStyle','placement','theme'].includes(item.key)&&root!==settings)return currentTake||film||activeAlarm||guest?.active?'Attendi la fine dell’attività':''
 if(guest?.active&&!quickFields[item.target])return 'Disconnetti l’ospite'
 if(currentTake||film||busy||activeAlarm||priorTimer)return 'Attendi la fine dell’attività'
 const live=!view.hidden
 if(root===remoteBoard){
  if(document.querySelector('dialog[open]'))return 'Chiudi il pannello principale'
  if(root.querySelector('[data-auto-id="'+item.target+'"]'))return live?'':'Avvia Slideshow o Giostra'
  return quickFields[item.target]?'':'Finestra principale'
 }
 if(live&&['nights','roster','settings'].includes(item.panel))return backLabel
 if(live&&(item.panel==='hall'&&!inHall||item.panel==='slides'&&inHall&&!['every','folderBtn','wholePicture'].includes(item.target)))return 'Cambia scena o torna alla schermata iniziale'
 if(item.panel==='nights'&&demo)return 'Esci dalla demo'
 if(item.panel==='roster'&&phase!=='home'&&(demo||phase!=='ready'))return 'Tra due turni'
 return ''
}
function goOption(item,root){
 const {panel,target}=item
 if(panel==='guest')return openGuest()
 if(panel==='desk'){
  if(settings.open)settings.close()
  if(!remoteBoard&&!desk.open)openDesk()
  const box=remoteBoard||board
  box.closeOptions(false)
  const q=attr=>box.querySelector('[data-'+attr+']')
  if(target==='visibility'){
   box.openOptions('program')
   return DirectorUI.focus(q('game-options'))
  }
  if(target==='phone')return openPhone()
  if(target==='audience'){
   const button=q('audience')
   if(button.getAttribute('aria-expanded')!=='true')button.click()
   DirectorUI.focus(q('live-panel'))
  }else if(target==='destination'){
   DirectorUI.focus(q('act=folder'))
  }else if(target==='diagnostics'){
   box.chooseLayout('advanced');q('inspect').open=true;DirectorUI.focus(q('inspect'))
  }else{
   if(target==='steps')box.chooseLayout('advanced')
   box.openStudio('show')
   const section=target==='steps'?q('pane=show').querySelector('details'):q(target==='clubs'?'edit-clubs':'cups')
   if(section){section.open=true;DirectorUI.focus(section.querySelector('summary'))}
   else DirectorUI.focus(q('tab=show'))
  }
  return
 }
 if(panel==='studio'){
  if(settings.open)settings.close()
  if(!remoteBoard&&!desk.open)openDesk()
  const box=remoteBoard||board
  box.closeOptions(false)
  if(target==='snap'){DirectorUI.focus(box.querySelector('[data-hot=photo]:enabled')||box.querySelector('[data-hint]'));return}
  box.openStudio(target)
  DirectorUI.focus(box.querySelector('[data-tab="'+target+'"]'))
  return
 }
 const localTarget={photos:'pick="folder"',orb:'display-orb',slideOrb:'display-orb',slideFrameStyle:'frames',hallFrameStyle:'frames',placement:'position',theme:'theme'}[item.key]
 if(localTarget&&root!==settings){
  root.closeOptions(false);root.chooseLayout('advanced')
  if(view.hidden&&['orb','slideOrb','hallFrameStyle','slideFrameStyle'].includes(item.key)){
   const mode=root.querySelector('[data-scene-target]')
   mode.value=item.panel==='hall'?'hall':'slides';mode.onchange()
  }
  DirectorUI.focus(root.querySelector('[data-'+localTarget+']'));return
 }
 if(root===remoteBoard){
  if(root.dataset.view==='simple')root.openOptions(item.category)
  DirectorUI.focus(root.querySelector('[data-fast="'+target+'"],[data-auto-id="'+target+'"]'))
  return
 }
 const fromDesk=desk.open
 const origin=board.hasAttribute('data-configuring')?document.activeElement:null
 if(fromDesk)desk.close()
 if(settings.open&&panel!=='settings'&&panel!=='devices'&&panel!=='logo'&&panel!=='album'&&panel!=='intervals')settings.close()
 let dest
 switch(panel){
  case 'settings':dest=settings;if(!dest.open)$('gear').click();break
  case 'devices':dest=$('devices');openDevices();break
  case 'intervals':dest=$('intervals');$('timingBtn').click();break
  case 'nights':dest=$('nights');$('nightHome').click();break
  case 'album':dest=takesDialog;openTakes();break
  case 'roster':dest=setup;$(phase==='home'?'join':'manageLive').click();break
  case 'logo':dest=$('logoEditor');document.querySelector((inHall?'#hallConfig':'#settings')+' .editLogo').click();break
  default:{
   const useHall=panel==='hall'||inHall
   dest=useHall?hallSetup:config
   prepareProjection(useHall)
  }
 }
 if(!dest?.open){
  if(fromDesk&&!document.querySelector('dialog[open]'))openDesk()
  return
 }
 if(fromDesk){
  const before=view.hidden,scene=inHall
  dest.addEventListener('close',()=>{
   if(before===view.hidden&&scene===inHall&&!activeAlarm&&!priorTimer&&!nt.leaving&&!document.querySelector('dialog[open]')){
    if(!desk.open)openDesk()
    if(desk.open&&origin?.isConnected&&board.contains(origin))origin.focus()
   }else if(!desk.open)board.closeOptions(false)
  },{once:true})
 }
 // Do not turn on a camera or a countdown implicitly when its fields are hidden.
 const prerequisite={movieDelay:'autoMovie',hallDelay:'hallKiss',deadline:'countEnabled',alarmStyle:'countEnabled',timeSong:'countEnabled',flashDance:'countEnabled'}[target]
 const focus=prerequisite&&!check(prerequisite)?prerequisite:target
 requestAnimationFrame(()=>{if(dest.open)DirectorUI.focus($(focus))})
}
const navigation={reason:unavailable,route:goOption}
StageThemes.configure(theme)
if(newFromModel){StagePlan.apply(nt.row.show,branding.title());showBrand()}
sync()
DirectorUI.bind(settings,navigation)
settings.querySelector('[data-hub-home]').onclick=()=>{
 settings.close()
 if(!desk.open&&!remoteBoard)openDesk()
 if(desk.open||remoteBoard)(remoteBoard||board).openOptions()
}
function fastControls(box){
 const out=box.querySelector('.fastFields'),doc=box.ownerDocument
 const headings={hallDelay:'Foto e Kiss Cam',movieDelay:'Registrazione video',gamesDelay:'Sfide e riprese',every:'Slideshow',quality:'Webcam e schermo'}
 out.replaceChildren()
 for(const [id,title] of Object.entries(quickFields)){
  const source=$(id),label=doc.createElement('label')
  if(headings[id]){
   const h=doc.createElement('h4');h.textContent=headings[id];out.append(h)
  }
  const field=doc.importNode(source,true)
  field.removeAttribute('id');field.dataset.fast=id
  if(field.type==='checkbox')label.append(field,title)
  else label.append(title,field)
  field.onchange=()=>{
   if(currentTake||film||busy||activeAlarm||priorTimer||document.querySelector('dialog[open]:not(#desk)'))return refreshDesk(box)
   if(field.type==='checkbox')source.checked=field.checked
   else source.value=field.value
   source.dispatchEvent(new Event('change',{bubbles:true}))
   if(field.type==='number')field.value=source.value
   if(id==='wholePicture')album.classList.toggle('whole',source.checked)
   if(['every','roll'].includes(id)&&!desk.open)resumeAlbum()
   nt.dirty()
   if(!view.hidden)initCameraMode()
   nt.flush().catch(()=>{})
   refreshDesk(box)
  }
  out.append(label)
 }
}
function setText(el,text){
 if(el.textContent!==text)el.textContent=text
}
function reflect(el,prop,value){
 if(el[prop]!==value)el[prop]=value
}
function diagnostics(){
 const track=(currentTake?.stream||$('crowdVideo')?.srcObject)?.getVideoTracks()[0]?.getSettings()
 const measured=(inHall||activeAlarm)&&performance.now()-frameStats.last<1600&&frameStats.rate
 return {avSession:inputs.active,crowdRecording:crowd.recording,liveGuest:guest?.status()||null,pending:savedMedia.filter(m=>!m.verified).length,source:track?.width?track.width+' × '+track.height:guest?.active?'Live Guest':null,
   profileFps:Number($('fps').value),effectFps:measured||null,scale:measured?frameStats.scale:null,
   folderSelected:!!saveDir,availableMiB:storageInfo.availableMiB,folderAccess:saveDir?storageInfo.folderAccess:'none',lowQuota:storageInfo.lowQuota,storageWarning:storageInfo.lowQuota||$('nightStatus').dataset.error==='true'||!!recoveryError,
   scene:activeAlarm?(classic?'sbusto':'finale'):currentTake?'ripresa':inHall?'giostra':view.hidden?(classic?'albero':'inizio'):'slideshow'}
}
function refreshDesk(box){
 StageBrio.update(box,diagnostics())
 box.syncPresentation?.();box.syncStudio?.();box.syncFestival?.()
 if(box===remoteBoard)guest?.refresh()
 const q=s=>box.querySelector(s),live=!view.hidden,normal=live&&!activeAlarm&&!priorTimer
 const dialog=document.querySelector('dialog[open]:not(#desk)'),locked=!!dialog||!!currentTake||!!film
 const put=(s,v)=>setText(q(s),v)
 const configHint=q('[data-restrictions]')
 if(configHint)setText(configHint,live?'Durante la proiezione puoi regolare le riprese, il logo e le prestazioni. Per il gioco e le serate torna alla schermata iniziale.':'')
 if(q('.archiveDesk'))reflect(q('.archiveDesk'),'hidden',live||!!film||!!currentTake)
 if(q('#nightDesk'))reflect(q('#nightDesk'),'disabled',live||busy||demo||locked)
 put('[data-event]',nt.row.title+(demo?' · DEMO':''))
 put('[data-source]',saveDir?'Cartella · '+saveDir.name:selectedReel?'Finale · '+selectedReel.length+' file selezionati':'Download automatici · Cartella da scegliere')
 const state=$('nightStatus'),storage=q('[data-storage]')
 setText(storage,state.textContent)
 if(storage.dataset.error!==state.dataset.error)storage.dataset.error=state.dataset.error
 const warning=q('[data-recovery]'),message=recoverySummary()
 setText(warning,message);reflect(warning,'hidden',!message)
 const selection=phase==='home'?draft:rosterAll
 const present=selection.filter(p=>p.present!==false)
 const canStart=present.length>=2&&selection.every(p=>p.name.trim())&&new Set(selection.map(p=>displayName(p.name))).size===selection.length
 reflect(q('[data-act=demoMenu]'),'hidden',phase!=='home'||live)
 reflect(q('[data-act=resetGame]'),'hidden',phase==='home'||live)
 put('[data-act=resetGame]',demo?'Esci dalla demo':'Azzera sorteggio')
 put('[data-act=backTree]',(phase==='home'?initialScene:phase==='end'?'Riepilogo':demo?'Riprendi demo':'Riprendi sorteggio')+' · T')
 put('[data-act=nextTurn]',phase==='home'?'Avvia sorteggio · '+present.length:phase==='ready'?methods[method]:phase==='stage'?'Applausi!':$('next')?.textContent||'Avanza gioco')
 put('[data-status]',!$('camStatus').hidden?$('camStatus').textContent:inHall&&!$('micNotice').hidden?$('micNote').textContent:'')
 const preparing=box===board&&!live&&box.hasAttribute('data-configuring')&&!busy&&!activeAlarm&&!priorTimer&&!mixer.black
 for(const toggle of box.querySelectorAll('[data-auto-id]')){
  reflect(toggle,'checked',check(toggle.dataset.autoId));reflect(toggle,'disabled',locked||(!normal&&!preparing)||!!guest?.active)
 }
 for(const field of box.querySelectorAll('[data-fast]')){
  const src=$(field.dataset.fast),key=field.type==='checkbox'?'checked':'value'
  const disabled=locked||busy||activeAlarm||!!priorTimer
  if(disabled||field.type!=='number'||field.ownerDocument.activeElement!==field)reflect(field,key,src[key])
  reflect(field,'disabled',disabled)
 }
 for(const btn of box.querySelectorAll('[data-route]')){
  reflect(btn,'disabled',locked||busy||activeAlarm||!!priorTimer)
 }
 const scene=mixer.black?'Buio':showDesk?.cover?showDesk.state.label:guest?.air?'Live Guest · IN ONDA':film?'Proiezione in corso':currentTake?games[currentTake.kind].name+' · '+$('takeState').textContent:activeAlarm?(classic?'Sbusto':'Finale'):inHall?'Giostra':live?'Slideshow':phase==='home'?initialScene+' · attesa':phase==='end'?'Riepilogo':(classic?'Regalo ':'Estrazione ')+order.length+' di '+people.length
 put('[data-scene]',scene+(live&&finish&&!activeAlarm?(classic?' · Sbusto tra ':' · Finale tra ')+$('remaining').textContent:''))
 q('.onAir').toggleAttribute('data-recording',!!currentTake||!!guest?.air||crowd.recording)
 const list=[...due].filter(([k])=>check(k)).sort((a,b)=>a[1]-b[1])
 put('[data-due]',!normal?'':crowd.recording?'Registrazione della folla in corso':inputs.blocked('video')?'Riprese in pausa · riattiva la webcam':guest?.active?'Riprese sospese fino alla disconnessione':(recoveryError||lowReserve())?'Automatismi sospesi':currentTake?'Ripresa in corso':showDesk?.active?'Riprese automatiche in pausa · scaletta attiva':autoPaused&&autoEnabled()?'Riprese automatiche in pausa':desk.open?'Automatismi in pausa con la regia aperta':list.length?list.map(([k,t])=>({hallKiss:'Kiss Cam',autoMovie:'Video',autoGames:'Sfida'})[k]+' tra '+Math.max(0,Math.ceil((Math.max(t,earliest())-Date.now())/1000))+' s').join(' · '):'Nessuna ripresa programmata')
 put('[data-diag]',stats()+' · '+(wake&&!wake.released?'Schermo attivo':'Schermo automatico'))
 put('[data-count]',present.length+' / '+selection.length)
 const src=currentTake?.stream
 const toggleSession=q('[data-session-toggle]')
 setText(toggleSession,inputs.active||inputs.pending?'Spegni webcam e microfono':'Attiva webcam e microfono per la serata')
 reflect(toggleSession,'disabled',mixer.black||!inputs.active&&!inputs.pending&&!!(guest?.active||currentTake||film||crowd.active))
 put('[data-session-status]',sessionMsg)
 put('[data-last-save]',lastSave)
 put('[data-mic]',inputs.active||hallStream?.active||micStream?.active||src?.getAudioTracks().some(t=>t.readyState==='live')?'Attivo':inHall?'Assente':'Inattivo')
 put('[data-cam]',crowd.recording?'REC · Folla':guest?.camera?'Live Guest':inputs.active||src?.active?'Attiva':currentTake?'In attesa':'Inattiva')
 const f=frameStats
 const measured=(inHall||activeAlarm)&&performance.now()-f.last<1600&&f.rate
 put('[data-rate]',measured?f.rate+' fps · '+Math.round(f.scale*100)+'%':$('fps').value+' fps max')
 put('[data-people]','Presenti · '+present.length+' / '+selection.length)
 put('[data-roster]',selection.map(p=>p.name+(p.present===false?' (assente)':'')).join(' · ')||'Nessun partecipante')
 reflect(q('[data-volume]'),'value',$('level').value)
 put('[data-level]',$('level').value+'%')
 reflect(q('meter'),'value',hallMeter?Math.min(1,micFx.energy*3):0)
 put('[data-act=hide]',manualHide?'Mostra comandi · H':'Nascondi comandi · H')
 put('[data-act=musicQuick]',wantsMusic&&!waitingGesture?'Pausa musica · M':'Riprendi musica · M')
 reflect(q('[data-live-tools]'),'hidden',!live)
 reflect(q('[data-act=manualDraw]'),'hidden',live||method!=='beat'||phase!=='ready')
 for(const [name,selected] of [['slides',live&&!inHall],['hall',inHall],['backTree',!live]]){
  const sceneButton=q('[data-act='+name+']')
  const activeScene=selected&&!showDesk?.cover&&!mixer.black
  sceneButton.toggleAttribute('data-selected',!!activeScene)
  if(sceneButton.getAttribute('aria-pressed')!==String(!!activeScene))sceneButton.setAttribute('aria-pressed',String(!!activeScene))
 }
 const video=q('.mini video'),img=q('.mini img'),canvas=q('.mini canvas')
 if(video.srcObject!==(src||null)){video.srcObject=src||null;if(src){video.muted=true;video.play().catch(()=>{})}}
 reflect(video,'hidden',!src);reflect(video.style,'transform',check('mirror')?'scaleX(-1)':'')
 const pic=festival.active?null:$('previewFrame').querySelector('img')||stageFilm.querySelector('img')||(live&&!activeAlarm&&(!inHall||!$('movieOrb').hidden)&&album.lastElementChild)
 reflect(img,'hidden',!!guest?.air||!!src||!pic);if(!img.hidden&&img.src!==pic.src)img.src=pic.src
 reflect(canvas,'hidden',festival.active||!!guest?.air||!!src||!!pic||(!inHall&&!activeAlarm))
 if(!canvas.hidden&&canvas.clientWidth){const c=inHall?hallFloor:stageCanvas;if(c.width&&c.height)canvas.getContext('2d').drawImage(c,0,0,280,158)}
 if(showDesk?.cover||mixer.black)img.hidden=video.hidden=canvas.hidden=true
 const placeholder=q('.mini span')
 reflect(placeholder,'hidden',!(canvas.hidden&&img.hidden&&video.hidden))
 if(!placeholder.hidden)setText(placeholder,mixer.black||showDesk?.cover?scene:festival.active?festival.label:guest?.air?'Ospite in onda':film?'In proiezione':live?(classic?'Villaggio':'Palco'):phase==='home'?eventName:phase==='end'?'Riepilogo':!result.hidden?result.querySelector('h1')?.textContent||(classic?'Regalo':'Estrazione'):$('head').querySelector('h1')?.textContent||initialScene)
 for(const b of box.querySelectorAll('[data-act]')){
  const a=b.dataset.act
  let disabled=!!dialog||!!currentTake||!!film
  if(a==='stop')disabled=!currentTake&&!film&&!festival.active
  else if(a.startsWith('cam-'))disabled||=!normal
  else if(a==='timingBtn')disabled||=activeAlarm||busy||!!priorTimer
  else if(a==='slides')disabled||=!canProject()||live&&!inHall
  else if(a==='hall')disabled||=!canProject()||inHall
  else if(a==='resetGame'||a==='demoMenu')disabled||=busy||live
  else if(a==='backTree')disabled||=!live
  else if(a==='showOrb'){
   disabled||=!normal
   const pressed=String(passFrame())
   if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed)
   setText(b,passFrame()?'Nascondi cornice':'Mostra cornice')
  }
  else if(a==='retryHall')disabled||=!inHall
  else if(a==='visual')disabled||=!inHall&&!activeAlarm
  else if(a==='nextTurn')disabled||=live||busy||(phase==='home'?!canStart:!['ready','stage','reveal','pair','celebrate'].includes(phase))
  else if(a==='manualDraw')disabled||=live||busy||phase!=='ready'||method!=='beat'
  else if(a==='settings')disabled||=live||busy
  else if(a==='people')disabled||=live||phase!=='home'&&(demo||phase!=='ready')
  else if(a==='replay')disabled||=!savedMedia.some(m=>m.movie&&!m.recovered)||activeAlarm
  else if(a==='skipSlide')disabled||=!normal||files.length<2
  else if(a==='toggleAuto')disabled||=!normal||!autoEnabled()
  else if(a==='musicQuick')disabled||=inHall||activeAlarm
  else if(a==='largerOrb'||a==='smallerOrb')disabled||=!normal||!inHall&&!check('slideOrb')
  else if(a==='finale'||a==='devices'||a==='media')disabled||=activeAlarm||busy
  if(showDesk?.cover&&!['pop'].includes(a))disabled=true
  if(mixer.black&&a!=='stop')disabled=true
  if(guest?.active&&!['full','musicQuick','visual','largerOrb','smallerOrb','skipSlide'].includes(a))disabled=true
  reflect(b,'disabled',disabled)
  const tip=!disabled?'':mixer.black?'Ripristina la proiezione con Alt + B':showDesk?.cover?'Vai alle foto o passa a regia libera':currentTake?'Attendi la fine della ripresa':film?'Termina la proiezione con Esc':dialog?'Chiudi il pannello aperto':guest?.active?'Prima disconnetti l’ospite':live&&(a==='settings'||a==='people')?backLabel+' per modificare queste opzioni':a.startsWith('cam-')&&!live?'Avvia Slideshow o Giostra':a==='nextTurn'&&!canStart&&phase==='home'?'Servono almeno due presenti con nomi diversi':a==='replay'?'Registra prima un video':
   a==='stop'?'Nessuna ripresa o attività da interrompere':a==='toggleAuto'?'Avvia Slideshow o Giostra e seleziona un automatismo':
   a==='backTree'?'Sei già nella schermata iniziale':a==='skipSlide'?'Carica almeno due immagini':
   a==='visual'||a==='retryHall'?'Avvia Giostra':a==='musicQuick'&&inHall?'Il sottofondo è sospeso in Giostra':
   a==='slides'&&live&&!inHall||a==='hall'&&inHall?'Scena già in onda':'Concludi l’attività corrente per usare questo comando'
  reflect(b,'title',tip)
 }
 const song=q('[data-song-toggle]')
 reflect(song,'hidden',!passSong)
 if(passSong)setText(song,passSong.paused?'Riproduci brano':'Pausa brano')
 box.syncOperator?.()
 box.syncOptions?.(preparing)
}
function switchScene(mode,instant){
 goToScene(mode==='hall',instant,instant&&remote&&!remote.closed?remote:window)
}
const blackout=document.createElement('div')
blackout.dataset.blackout='';blackout.hidden=true
if(blackout.showPopover)blackout.popover='manual'
blackout.style.cssText='position:fixed;inset:0;z-index:2147483647;background:black;cursor:none;max-width:none;max-height:none;width:100%;height:100%;margin:0;border:none;padding:0'
document.body.append(blackout)
// When the countdown closes the local desk, keep the curtain over the show.
new MutationObserver(()=>{
 if(mixer.black&&!desk.open&&blackout.parentElement===desk){
  document.body.append(blackout);blackout.showPopover?.()
 }
}).observe(desk,{attributes:true,attributeFilter:['open']})
blackout.ondblclick=()=>{if(mixer.black&&!remoteBoard)emergency('black')}
function redrawStudio(){
 board.syncStudio?.()
 if(remoteBoard&&!remote.closed)remoteBoard.syncStudio?.()
}
function emergency(key){
 mixer.toggle(key)
 if(key==='black'){
  if(!mixer.black)blackout.hidePopover?.()
  blackout.hidden=!mixer.black
  if(mixer.black){
   pendingChoice?.cancel()
   if(desk.open&&!remoteBoard)desk.append(blackout)
   blackout.showPopover?.()
  }else if(blackout.parentElement!==document.body)document.body.append(blackout)
  if(mixer.black){
   showDesk?.suspend()
   releaseInputs(true);festival.disarm()
   participation.arena.pause()
   guest?.stop('Proiezione oscurata. Sorgente disconnessa.')
   clearTimeout(autoJob)
  }else planTake()
 }
 remoteBoard?.audience?.changed()
 redrawStudio()
}
function wireStudio(box){
 const q=k=>box.querySelector('[data-'+k+']')
 const rows=q('channels')
 rows.replaceChildren()
 const set=(el,key,v)=>{if(el[key]!==v)el[key]=v}
 const levels=[]
 for(const [key,name] of Object.entries(mixer.channels)){
  const line=box.ownerDocument.createElement('div')
  line.innerHTML='<label>'+name+'<input type="range" min="0" max="100" data-mix="'+key+'" aria-label="'+name+'"><output></output></label><button data-mute="'+key+'" aria-label="Silenzia '+name+'">Muto</button>'
  const slider=line.querySelector('input'),read=line.querySelector('output'),mute=line.querySelector('button')
  slider.oninput=()=>{mixer.set(key,+slider.value);redrawStudio()}
  slider.onchange=()=>nt.flush().catch(()=>{})
  mute.onclick=()=>{mixer.toggle(key);redrawStudio()}
  rows.append(line)
  levels.push(()=>{
   const value=mixer.raw(key)
   set(slider,'value',String(value));set(read,'value',value+'%')
   const state=String(mixer.muted(key))
   if(mute.getAttribute('aria-pressed')!==state)mute.setAttribute('aria-pressed',state)
  })
 }
 const selectors=box.querySelectorAll('[data-mix-option]')
 for(const el of selectors)el.onchange=()=>{
  const key=el.dataset.mixOption
  mixer.set(key,key==='effect'?el.value:+el.value);redrawStudio();nt.flush().catch(()=>{})
 }
 const updateCatalog=SceneCatalog.bind(box,showDesk,{
  remote:box!==board,
  guest:openGuest,
  detach(key,step){
   detach()
   if(remoteBoard){remoteBoard.selectCue(key,step);remoteBoard.openStudio('scene')}
  },
  info(key,step){
   const dance=key==='hall',tree=key==='backTree',media=dance||key==='slides'
   const orb=media&&(!!step?.frame||check(dance?'orbEnabled':'slideOrb'))
   const src=tree&&classic?'assets/albero.png':media&&(!dance||orb)?album.lastElementChild?.getAttribute('src')||files[0]||'':''
   const style=branding.title()
   const pos=media?EventTitle.position(style,key):{x:50,y:tree?5:50}
   return {src,x:pos.x,y:pos.y,black:mixer.black,frame:orb?step?.frame||PresentationControls.frame(key):'',
    title:tree||media&&style.visible[key]&&step?.decor!=='hide'?eventName:'',
    directReason:!canProject()?'Attendi la fine dell’attività.':tree&&view.hidden?'Sei già nella schermata iniziale.':'',
    toolReason:key==='guest'&&showDesk.active?'Passa a regia libera prima di collegare un ospite.':'',
    info:media?(dance?'Microfono · '+$('hallStyle').selectedOptions[0].text+' · ':'')+(orb?Passage.labels[step?.frame]||PresentationControls.frameName(key):'Schermo intero')+' · '+files.length+' foto':''}
  }
 })
 q('load-song').onclick=()=>q('song-file').click()
 q('song-file').onchange=e=>{chooseBacking(e.target.files[0]);e.target.value=''}
 q('mix-play').onclick=()=>setBacking(waitingGesture||!wantsMusic)
 q('quiet').onclick=()=>emergency('quiet')
 q('black').onclick=()=>emergency('black')
 box.openStudio=key=>{
  for(const tab of box.querySelectorAll('[data-tab]')){
   const show=key===tab.dataset.tab
   if(show&&!['show','scene'].includes(key))box.chooseLayout?.('advanced')
   if(tab.dataset.tab==='show')tab.textContent=show?'Nascondi scaletta':'Scaletta e giochi'
   if(tab.dataset.tab==='scene')tab.textContent=show?'Chiudi scene':'Scene'
   tab.setAttribute('aria-expanded',String(show))
   q('pane="'+tab.dataset.tab+'"').hidden=!show
  }
  box.syncStudio()
 }
 for(const tab of box.querySelectorAll('[data-tab]'))tab.onclick=()=>box.openStudio(tab.getAttribute('aria-expanded')==='true'?'':tab.dataset.tab)
 function pressed(button,state,label){
  if(button.getAttribute('aria-pressed')!==String(state))button.setAttribute('aria-pressed',String(state))
  set(button,'textContent',label)
 }
 box.syncStudio=()=>{
  pressed(q('quiet'),mixer.quiet,mixer.quiet?'Riattiva · Alt U':'Silenzio · Alt U')
  pressed(q('black'),mixer.black,mixer.black?'Ripristina · Alt B':'Buio · Alt B')
  const summary=mixer.black?'Buio e audio spento':mixer.quiet||!on?'Uscita silenziata':mixer.reduced?'Sottofondo ridotto':mutedSummary()
  set(q('mix-state'),'textContent',summary)
  set(q('volume'),'value',$('level').value);set(q('level'),'textContent',$('level').value+'%')
  if(box===remoteBoard&&guest)guest.syncVolume()
  if(!q('pane="mixer"').hidden){
   levels.forEach(sync=>sync())
   set(q('mix-play'),'disabled',!trackUrl||inHall||activeAlarm||!!film||singing)
   set(q('mix-play'),'textContent',wantsMusic&&!waitingGesture?'Pausa':'Riprendi')
   set(q('song-name'),'textContent',candidate?'Apertura…':$('trackInfo').textContent.startsWith('Brano non')?$('trackInfo').textContent:!trackUrl?'Nessun brano':inHall?'Sottofondo in pausa in Giostra':trackName||'Sottofondo incluso')
  }
  const cfg=mixer.config
  for(const el of selectors)set(el,'value',String(cfg[el.dataset.mixOption]))
  if(!q('pane="scene"').hidden)updateCatalog()
 }
 function mutedSummary(){
  const names=Object.keys(mixer.channels).filter(k=>mixer.muted(k)||!mixer.raw(k)).map(k=>mixer.channels[k])
  return names.length?'Muto · '+names.join(', '):'Musica '+$('level').value+'%'
 }
}

// Apply an isolated snapshot only when going on air. Global preferences stay untouched.
function playPassSong(){
 const audio=passSong
 if(!audio)return
 songNotice=''
 audio.play().catch(e=>{
  if(passSong===audio&&e.name!=='AbortError')songNotice='Brano in pausa. Premi Riproduci brano o verifica il file.'
 })
}
function switchPass(step){
 if(passSong){disposeAudio(passSong);passSong=null}
 livePass=step?{...step}:{}
 mixer.passage(livePass)
 view.toggleAttribute('data-hide-mark',livePass.decor==='hide')
 songNotice=''
 if(livePass.music==='file'){
  const file=Passage.track(step)
  if(file){
   passSong=new Audio(URL.createObjectURL(file))
   passSong.loop=true
   mixer.link(passSong,'music',1,false,true)
   playPassSong()
  }else songNotice='Sottofondo assente. Ricollega il brano in Modifica ordine e durate.'
 }
}
showDesk=createShowDesk(nt,{
 song(file){
  const node=new Audio(URL.createObjectURL(file))
  node.id='arenaAudio';node.hidden=true
  document.body.append(node)
  mixer.link(node,'music',1,false,true)
  return node
 },
 dispose(node){disposeAudio(node);node.remove()},
 liveChanged:()=>remoteBoard?.audience?.changed(),
 livePoll:()=>remoteBoard?.audience?.poll(),
 backup:()=>downloadTemp(new Blob([Nights.backup(nt.row)],{type:'application/json'}),'Serata-'+nt.row.day+'-arena.json'),
 detach:()=>{detach();remoteBoard?.openStudio('show')},photos:()=>files.length,recording:()=>!!currentTake?.recorder||crowd.recording,
 moment:()=>$('momentText').value.trim()||theme.moment||'È l’ora dello sbusto!',
 wishes:()=>$('wishes').value.trim()||theme.wishes,
 hasFinale:()=>!!(saveDir||selectedReel?.length||savedMedia.some(m=>!m.recovered)),
 hall:()=>inHall,
 scene:()=>view.hidden?'':inHall?'hall':'slides',
 reason:()=>loadFailure?'Recupera la serata da Serate prima di procedere.':demo?'Esci dalla demo.':mixer.black?'Ripristina la proiezione.':guest?.active?'Disconnetti Live Guest.':priorTimer||finish||check('countEnabled')?'Finale programmato. Dalla schermata iniziale cerca Countdown nella regia principale e disattiva il conto alla rovescia per usare la scaletta.':currentTake||crowd.recording?'Attendi la fine della ripresa.':festival.active?'Ferma il gioco o il contenuto in onda.':'Concludi l’attività o chiudi il pannello principale.',
 ready:()=>!loadFailure&&!demo&&!guest?.active&&!pendingChoice&&!currentTake&&!film&&!activeAlarm&&!busy&&!singing&&groupBox.hidden&&
    !priorTimer&&!finish&&!check('countEnabled')&&!mixer.black&&!festival.active&&!crowd.recording&&!document.querySelector('dialog[open]:not(#desk)'),
 sceneTo(key,step){
  remoteBoard?.audience?.hide()
  switchPass(key==='canzone'?{...step,music:'mute'}:step)
  clearTimeout(timer);pauseAuto()
  if(hearing)stopListening()
  if(key==='backTree'){
   if(!view.hidden)leaveProjection()
   else schedule()
  }else if(key==='hall'||key==='slides'){
   const hallMode=key==='hall'
   if(view.hidden||inHall!==hallMode){
    albumSetup(hallMode)
    startProjection(hallMode)
   }else{mixer.transition();updateOrb();resumeAlbum()}
  }else if(!key){if(!view.hidden)leaveProjection();else schedule()}
  else if(key==='finale'&&!showDesk.cover)startFilm(true)
  else{pauseAlbum();if(inHall)crowd.reset();mixer.transition()}
 },
 release(){switchPass(null);pauseAuto();hallButtons();updateOrb();resumeAlbum();planTake();schedule()}
})
// The control channel carries only typed scene IDs and operational labels.
// The optional projection monitor has its own consent and transport.
function phoneState(consent){
 const s=showDesk.state
 const plan=nt.row.show.steps.map(step=>[step.key,step.seconds,!!step.star])
 const phase=s.phase,allowed=[]
 const automation=automationStatus().mode
 if(automation==='ready')allowed.push('pauseAuto')
 const can=s.canRun&&!document.hidden&&!pendingChoice
 const media=consent&&inputs.active&&!view.hidden&&!showDesk.cover&&can&&!lowReserve()&&!recoveryError
 if(!mixer.black)allowed.push(mixer.quiet?'sound':'mute','softer','louder')
 if(can){
  if(showDesk.active)allowed.push('free')
  if(view.hidden||showDesk.cover||inHall)allowed.push('slides')
  if(s.next&&!StagePlan.manual(s.next)&&!['open','paused','closed'].includes(phase))allowed.push('next')
  if(!phase||phase==='revealed'){
   plan.forEach(([key],i)=>{if(StagePlan.mobile.includes(key)&&showDesk.available(key))allowed.push('step'+i)})
   for(const scene of StagePlan.mobile)if(scene!==s.key&&showDesk.available(scene))allowed.push('cue-'+scene)
   if(s.key==='tombola'){if(s.canDraw)allowed.push('draw')}
   else if(StageEvolution.online(s.key)){if(s.canChallenge)allowed.push(s.key)}
   else if(s.key==='duello')allowed.push('duello')
   else if(!['premi','lupi'].includes(s.key)){
    const kind=['mime','poll'].includes(s.key)?s.key:'quiz'
    if(showDesk.available(kind))allowed.push(kind)
   }
  }
  if(phase==='open'){
   allowed.push('pause','close')
   if(!StageEvolution.online(s.kind)&&s.kind!=='duello')s.answers.forEach((v,i)=>{
    if(s.kind==='mime'&&s.team!==i)return
    for(const pick of v===null?(s.kind==='quiz'?'012':'01'):'x')allowed.push('pick'+i+pick)
   })
  }
  if(!view.hidden&&!showDesk.cover){
   if(inHall)allowed.push('effect')
   if(files.length>1&&(!inHall||!$('movieOrb').hidden))allowed.push('picture')
  }
  if(phase==='paused'&&s.linked)allowed.push('resume')
  if(phase==='closed'&&s.key==='duello'&&s.kind==='duello')allowed.push('judge0','judge1','judge2')
  if(phase==='closed'&&s.key===s.kind&&s.canReveal)allowed.push('reveal')
  if(media){
   allowed.push('photo','kiss')
   if(!inHall||!check('clipAudio')||hallStream?.active)allowed.push('video')
  }
 }
 const air=mixer.black?'Buio':currentTake?games[currentTake.kind].name+' in corso':film?'Proiezione':guest?.active?'Ospite':s.label||(!view.hidden?inHall?'Giostra':'Slideshow':'Inizio')
 return {allowed,air,automation,plan,hidden:nt.row.show.hiddenGames||[],teams:s.teams,...(s.duel?{duel:s.duel}:{}),cursor:nt.row.show.index+1,next:s.nextLabel||'',phase,muted:mixer.quiet,volume:+$('level').value,
  epoch:s.epoch,seconds:phase==='open'?Math.ceil(s.left/1000):0,hint:!can?'Attendi o verifica la regia del PC.':s.key==='tombola'?s.boardHint:StageEvolution.online(s.key)&&!s.canChallenge?'Verifica Pubblico e preparazione del gioco sul PC.':showDesk.cover?'Vai alle foto per scattare.':!consent?'Riprese da autorizzare sul PC.':!media?'Avvia Slideshow e verifica webcam e spazio sul PC.':'Webcam del PC pronta.'}
}
function phoneCommand(key){
 if(key==='free')return showDesk.suspend()
 if(/^step\d+$/.test(key)){
  const step=nt.row.show.steps[Number(key.slice(4))]
  if(step&&StagePlan.mobile.includes(step.key))showDesk.take(step.key,step)
  return
 }
 if(key==='pauseAuto')return pauseAuto()
 if(key.startsWith('cue-')&&StagePlan.mobile.includes(key.slice(4)))return showDesk.take(key.slice(4))
 if(['mute','sound'].includes(key))emergency('quiet')
 else if(['softer','louder'].includes(key))mixer.set('music',Math.min(100,Math.max(0,+$('level').value+(key==='softer'?-5:5))))
 else if(key==='picture')$('skipSlide').click()
 else if(key==='effect')remoteBoard?.querySelector('[data-act=visual]').click()
 else if(key==='photo'||key==='video'||key==='kiss')beginTake(key==='video',key,true)
 else showDesk.command(key)
}
function wireDesk(box){
 showDesk.bind(box,box!==board)
 if(box!==board){
  const quiet=()=>mixer.black||document.hidden
  const free=()=>!quiet()&&!film&&!currentTake&&!activeAlarm&&!priorTimer&&!guest?.active&&!festival.active&&!busy&&!document.querySelector('dialog[open]')
  box.audience=LiveAudience(box,{
   clubs:()=>showDesk.clubs,lockTeams:()=>showDesk.locked,game:()=>showDesk.audience,board:()=>showDesk.board,village:()=>showDesk.village,syncArena:showDesk.syncArena,quiet,
   onAir:()=>showDesk.cover&&showDesk.state.key===showDesk.state.kind,
   allowInvite:()=>free()&&(!showDesk.cover||showDesk.state.key==='welcome'),
   allowPulse:()=>free()&&!view.hidden&&!showDesk.cover
  })
 }
 box.syncFestival=festival.bind(box)
 box.querySelector('[data-session-toggle]').onclick=toggleSession
 box.querySelector('[data-song-toggle]').onclick=()=>{if(passSong)passSong.paused?playPassSong():passSong.pause()}
 wireStudio(box)
 DeskControl.bind(box,{
  detached:box!==board,
  state:()=>showDesk.state,
  capture:()=>inputs.active,
  automationStatus,pauseAuto,resumeAuto,
  clearAuto:()=>{if(automationStatus().canClear){disableAuto();nt.dirty()}},
  phoneState:phoneState,
  projectionVisible:()=>!document.hidden&&!mixer.black&&!document.querySelector('dialog[open]')&&!!remoteBoard,
  dispatch:phoneCommand,
  jump:()=>showDesk.command('slides'),
  off:()=>showDesk.suspend(),
  resume:()=>showDesk.command('resume'),
  hint:()=>songNotice|| (mixer.black?'Ripristina la proiezione per continuare.':currentTake?'Ripresa in corso · Esc per annullare':guest?.active?'Disconnetti Live Guest per scattare.':showDesk.cover?'Riprese sospese durante '+showDesk.state.label+'. Vai alle foto per scattare.':view.hidden?'Per scattare avvia Slideshow o Giostra.':film||activeAlarm||priorTimer?'Attendi la fine della proiezione.':showDesk.active?'Scaletta attiva · riprese automatiche sospese':saveDir?'Salvataggio nella cartella della serata':'Salvataggio tramite download')
 })
 if(box===board){
  box.querySelector('[data-phone-open]').onclick=openPhone
  const intro=box.querySelector('[data-guest-intro]'),button=box.querySelector('[data-guest-open]')
  button.onclick=()=>{
   if(intro.hidden)return openGuest()
   intro.hidden=true;button.setAttribute('aria-expanded','false')
  }
  intro.querySelector('button').onclick=()=>detach(true)
 }
 box.syncPresentation=PresentationControls.bind(box,{
  active:()=>view.hidden?'':inHall?'hall':'slides',
  locked:()=>!!(guest?.active||currentTake||film||busy||activeAlarm||priorTimer||pendingChoice||document.querySelector('dialog[open]:not(#desk)')),
  title:branding.title,updateOrb,accept:selectPhotos,
  commit:theme=>{
   if(theme)showBrand()
   else if(!view.hidden)branding.project(inHall?'hall':'slides')
   nt.dirty()
  }
 })
 fastControls(box)
 const panel=box.querySelector('[data-inspect]')
 panel.ontoggle=()=>{if(panel.open)StageBrio.update(box,diagnostics())}
 box.querySelector('[data-capacity]').onclick=checkStorage
 box.querySelector('[data-report]').onclick=()=>downloadTemp(new Blob([JSON.stringify({...StageBrio.metrics(),...diagnostics()},null,2)],{type:'application/json'}),'StageBrio-diagnostica.json')
 DirectorUI.bind(box,{...navigation,refresh:()=>refreshDesk(box)})
 if(box===board)desk.querySelector('.close').addEventListener('click',()=>box.closeOptions(false))

 const choose=box.querySelector('[data-act=folder]'),host=box.ownerDocument.defaultView
 const input=box.querySelector('[data-reel-files]')
 input.onchange=()=>{
  if(input.files.length)selectedReel=Array.from(input.files).filter(f=>!f.webkitRelativePath||f.webkitRelativePath.split('/').length===2)
  input.value='';refreshDesk(box)
 }
 choose.onclick=async e=>{
  e.stopPropagation()
  if(!host.showDirectoryPicker){input.click();return}
  try{
   await connectFolder(await host.showDirectoryPicker({mode:'readwrite'}))
   selectedReel=null;whereMedia();refreshDesk(box)
  }catch(err){if(err.name!=='AbortError')camNotice('Cartella non accessibile. Riprova con una cartella dedicata alla festa.')}
 }
 for(const toggle of box.querySelectorAll('[data-auto-id]'))toggle.onchange=()=>{
  if(toggle.disabled||guest?.active||currentTake||film||activeAlarm||priorTimer)return refreshDesk(box)
  if(view.hidden&&(box!==board||busy||mixer.black||!box.hasAttribute('data-configuring')))return refreshDesk(box)
  const id=toggle.dataset.autoId
  $(id).checked=toggle.checked;$(id).onchange()
  if(!view.hidden)initCameraMode()
  nt.dirty();refreshDesk(box)
 }
 box.querySelector('[data-volume]').oninput=e=>{
  $('level').value=e.target.value;nt.dirty();mix();setText(box.querySelector('[data-level]'),e.target.value+'%');
 }
 box.onclick=e=>{
  const b=e.target.closest('[data-act]');if(!b||b.disabled||pendingChoice)return
  const a=b.dataset.act
  if(mixer.black&&a!=='stop')return
  if(showDesk.cover&&!['pop','stop'].includes(a))return
  if(a==='stop'&&showDesk.cover){showDesk.suspend();return}
  if(a==='settings')return goOption({panel:'settings',target:'eventSuffix'},box)
  if(a==='timingBtn')return goOption({panel:'intervals',target:'duration'},box)
  if(a==='devices')return goOption({panel:'devices',target:'cameraChoice'},box)
  if(a==='pop')return detach()
  if(a==='showOrb'){$('showOrb').click();refreshDesk(box);return}
  if(a==='hide'){hideCommands(!manualHide);if(desk.open)desk.close();return}
  if(a==='stop'){if(festival.active)festival.stop();else if(film)endFilm();else cancelTake();return}
  if(currentTake||film||document.querySelector('dialog[open]:not(#desk)'))return
  if(desk.open)desk.close()
  const host=box.ownerDocument.defaultView
  if(a==='demoMenu')demoMenu(host)
  else if(a==='resetGame')requestReset(host)
  else if(a==='backTree')requestTree(host)
  else if(a.startsWith('cam-')){const k=a.slice(4);beginTake(!!games[k].movie,k)}
  else if(['hall','slides'].includes(a))switchScene(a,box===remoteBoard)
  else if(a==='media')openTakes()
  else if(a==='people')$(phase==='home'?'join':'manageLive')?.click()
  else if(a==='visual'){const v=$('liveStyle');v.selectedIndex=(v.selectedIndex+1)%v.length;v.onchange()}
  else if(a==='nextTurn'&&!busy&&view.hidden&&phase==='home'){
   if(draft.filter(p=>p.present!==false).length>=2)begin(copyList(draft),false)
  }
  else if(a==='nextTurn'&&!busy&&view.hidden)$(phase==='ready'?'shake':phase==='stage'?'applause':'next')?.click()
  else if(a==='replay'||a==='finale')startFilm(a==='finale')
  else $(a)?.click()
 }
}
wireDesk(board)
document.addEventListener('visibilitychange',()=>remoteBoard?.audience?.changed())
setInterval(()=>{
 festival.tick()
 if(remote?.closed)endDirector(remote)
 if(remoteBoard&&!remote.document.hidden)refreshDesk(remoteBoard)
 if(desk.open&&!document.hidden)refreshDesk(board)
},350)
function shortcuts(e){
 if(e.altKey&&!e.ctrlKey&&!e.metaKey&&['b','u'].includes(e.key.toLowerCase())){
  e.preventDefault();e.stopImmediatePropagation()
  if(!e.repeat)emergency(e.key.toLowerCase()==='b'?'black':'quiet')
  return
 }
 if(mixer.black&&e.view!==remote){e.preventDefault();e.stopImmediatePropagation();return}
 const deskRoot=remoteBoard||board
 if(e.key==='Escape'&&deskRoot.hasAttribute('data-configuring')&&(remoteBoard||desk.open)&&!pendingChoice&&!currentTake&&!film&&!festival.active&&!guest?.air){
  if(e.target.closest?.('[data-find]')&&!deskRoot.querySelector('.matches').hidden)return
  e.preventDefault();e.stopImmediatePropagation();deskRoot.closeOptions();return
 }
 if(showDesk?.cover){
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();showDesk.suspend()}
  else if(!e.target.matches?.('input,textarea,select,button'))e.stopImmediatePropagation()
  return
 }
 if(guest?.keys(e)||!pendingChoice&&festival.keys(e))return
 if(!pendingChoice&&!guest&&e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='l'){
  e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)openGuest()
  return
 }
 if(guest?.active&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches?.('input,textarea,select')&&
    ['c','v','d','s','g','h'].includes(e.key.toLowerCase())){
  e.preventDefault();e.stopImmediatePropagation();return
 }
 if(pendingChoice){
  if(e.target.ownerDocument!==pendingChoice.dialog.ownerDocument){e.preventDefault();e.stopImmediatePropagation()}
  return
 }
 const k=e.key.toLowerCase()
 if(e.altKey&&!e.ctrlKey&&!e.metaKey&&k==='0'&&!view.hidden&&!mixer.black&&!guest?.active&&!document.querySelector('dialog[open]:not(#desk)')){
  e.preventDefault();e.stopImmediatePropagation()
  if(!e.repeat&&autoEnabled()){disableAuto();nt.dirty();camNotice('Automatismi disattivati.')}
  return
 }
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
 if(film){e.preventDefault();e.stopImmediatePropagation();if(k==='escape')endFilm();return}
 if(e.target.matches?.('input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable=true]'))return
 if(e.shiftKey&&['c','v','d'].includes(k)){
  e.preventDefault();e.stopImmediatePropagation()
  if(view.hidden||currentTake||activeAlarm||priorTimer||guest?.active||mixer.black||document.querySelector('dialog[open]:not(#desk)'))return
  const id={c:'hallKiss',v:'autoMovie',d:'autoGames'}[k]
  $(id).checked=!check(id);$(id).onchange();initCameraMode()
  camNotice(autoNames[id]+' · Automatico '+(check(id)?held()?'in pausa':'attivo':'disattivato'))
  return
 }
 if(k==='t'&&!view.hidden&&!currentTake&&!guest?.active&&!mixer.black&&!document.querySelector('dialog[open]:not(#desk)')){
  e.preventDefault();e.stopImmediatePropagation()
  if(desk.open)desk.close()
  requestTree(e.view||window)
  return
 }
 if((k==='/'||k==='?')&&!currentTake&&!singing&&groupBox.hidden){
  if(document.querySelector('dialog[open]:not(#desk):not(#settings)'))return
  if(settings.open&&k==='?')return
  e.preventDefault();e.stopImmediatePropagation()
  if(!desk.open&&!remoteBoard&&!settings.open)openDesk()
  const active=settings.open?settings:remoteBoard||board
  if(remoteBoard)remote.focus()
  if(k==='/'){const input=active.querySelector('[data-find] input');input.focus();input.select()}
  else active.querySelector('[data-keys]').click()
  return
 }
 if(desk.open&&!document.querySelector('dialog[open]:not(#desk)')&&['s','g','h','f','m','c','v','d','p'].includes(k)){
  const action={s:'slides',g:'hall',h:'hide',f:'full',m:'musicQuick',c:'cam-kiss',p:'cam-photo',v:'cam-video',d:'cam-dance'}[k]
  e.preventDefault();e.stopImmediatePropagation()
  board.querySelector('[data-act="'+action+'"]').click()
  return
 }
 if(document.querySelector('dialog[open]')&&!(desk.open&&k==='r'))return
 if(singing||!groupBox.hidden)return
 const live=!view.hidden
 let fn
 if(k==='r')fn=openDesk
 else if(k==='h')fn=()=>hideCommands(!manualHide)
 else if(k==='f')fn=()=>full.click()
 else if(k==='m'&&!inHall&&!activeAlarm)fn=()=>$('musicQuick').click()
 else if(k==='g'||k==='s')fn=()=>switchScene(k==='g'?'hall':'slides',!!remoteBoard)
 else if(live&&!activeAlarm&&!priorTimer&&['c','v','d','p'].includes(k))fn=()=>beginTake(k==='v'||k==='d',({c:'kiss',p:'photo',v:'video',d:'dance'})[k])
 else if(live&&remoteBoard&&e.view!==window&&k==='escape')fn=()=>currentTake?cancelTake():requestTree(remote)
 else if(live&&e.view!==window&&['+','-','='].includes(k))fn=()=>resizeOrb(k==='-'?-1:1)
 if(fn){e.preventDefault();e.stopImmediatePropagation();fn()}
}
window.addEventListener('keydown',shortcuts,true)
window.addEventListener('pagehide',()=>{festival.disarm();guest?.stop();stopProbe();remote?.close();wake?.release().catch(()=>{})})
new MutationObserver(()=>{if(cinema.hidden)$('filmTitle').classList.remove('lastWish')}).observe(cinema,{attributes:true,attributeFilter:['hidden']})

function snapshot(){
 if(demo)return null
 const game=JSON.parse(nt.memory.getItem(key)||'null')
 return {settings:packSettings(),game}
}
try{
 if(nt.row.settings){
  const saved=nt.row.settings
  const guests=validateSettings(saved)
  if(StageThemes.get(saved.eventTheme).id!==theme.id)throw Error('Tema non coerente')
  if(logoFailure)throw logoFailure
  saved.values.eventSuffix=nt.row.title
  applySettings(saved,guests,storedLogo)
  storedLogo=null
  if(check('countEnabled') && !(Date.parse(clock.value)>Date.now())){
   $('countEnabled').checked=false;$('countEnabled').onchange()
  }
 }
 if(!damagedPlan && recoveredGame && !recoveredGame.demo){
  validateGame(recoveredGame)
  nt.memory.setItem(key,JSON.stringify(recoveredGame))
  restoreGame(recoveredGame)
 }
}catch{
 loadFailure=true
 home()
 nt.status('Ripristino parziale. Salvataggio sospeso per proteggere i dati. Apri Serate e crea una copia di sicurezza.',true)
}
if(damagedPlan){
 loadFailure=true
 for(const key of ['countEnabled','autoGames','hallKiss','autoMovie'])$(key).checked=false
 nt.status('Scaletta non leggibile. Salvataggio sospeso. Apri Serate per recuperare una copia.',true)
 restoreCaptures()
}
if(!loadFailure){
 nt.start(snapshot);restoreCaptures();restoreFolder()
 checkStorage()
 setInterval(()=>{if(!document.hidden)checkStorage()},60000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkStorage()})
}
for(const name of ['change','input'])document.addEventListener(name,e=>{
 if(e.target instanceof Element&&!e.target.closest('#nights,#logoEditor,.finder,.fastFields')&&!demo)nt.dirty()
})
document.addEventListener('close',e=>{
 if(['setup','settings','slidesConfig','hallConfig','devices','intervals'].includes(e.target.id)&&!demo)nt.dirty()
},true)
window.bindNights(nt,{
 damagedPlan,
 canOpen:()=>view.hidden&&!film&&!busy&&!currentTake&&!demo,
 pause:()=>{if(desk.open)desk.close();clearTimeout(timer);stopListening()},
 resume:()=>{controls();schedule()},
 rename:title=>{$('resetBrand').disabled=true;suffix.value=title;renameEvent()},brand:showBrand,decodeLogo:branding.decode,download:downloadTemp,validateSettings,validateGame,connect:connectFolder,
 safeToLeave(){
  if(showDesk.confirming||encodingPhotos||finishingMovies||crowd?.saving||retrying||packing||savedMedia.some(m=>m.busy))throw Error('Attendi il completamento dei salvataggi.')
  if(savedMedia.some(m=>!m.verified)&&!confirm('Alcune riprese non sono verificate. Verifica le copie sul disco prima di lasciare la serata. Continuare?'))return false
  return true
 }
})
loadFolder()
StageBrio.finish(true)
})()

})().catch(error=>{
 window.StageBrio?.finish(false)
 const notice=document.getElementById('boot')
 notice.hidden=false
 notice.textContent='Avvio non riuscito. Riprova in Chrome o Edge. '+error.message
 console.error(error)
})
