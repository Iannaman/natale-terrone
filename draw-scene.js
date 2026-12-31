import { DrawSession } from './draw-session.js'
import { Nights } from './event-store.js'
import { $, check, downloadTemp, choose, pick } from './stage-tools.js'
import { createEventBrand } from './event-brand.js'
import { createBackingPlayer } from './backing-player.js'
import { createRosterEditor } from './roster-editor.js'
import { createKaraoke } from './karaoke.js'
import { createDrawAudio } from './draw-audio.js'
import { createCelebration } from './draw-celebration.js'
import { createDrawLayout } from './draw-layout.js'
import { createDrawMeter } from './draw-meter.js'
import { createDrawEffects } from './draw-effects.js'
import { installPointer } from './draw-pointer.js'
import { revealDraw } from './draw-reveal.js'

// Home scene, drawing and roster lifecycle for one event.
export async function createDrawScene(night,projection,operator,resources){
 const icon=d=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>',gift=!night.classic?icon('M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'):icon('M3 8h18v4H3z M5 12v9h14v-9M12 8v13M12 8C1 8 6 -4 12 8C18 -4 23 8 12 8'),cam=icon('M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')
 let people=[],order=[],demo=false,busy=false,phase='home',stock=['Danilo','Alessandra','Laura','Federica','Matteo','Chiara','Marco','Lucia','Vincenzo','Salvo','Angela','Peppe','Carmela','Antonio','Giulia','Marta','Fabio','Sara','Luca','Anna']
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),nameOf=i=>esc(people[i].name)
 const switches={birds:'Stormo di uccelli',squirrel:'Scoiattolo',motion:'Scossa interattiva',chimes:'Suoni del sorteggio',winter:'Neve',twinkle:'Luci sull’albero',party:'Festa dopo ogni regalo',automatic:'Avvio automatico dopo 3 s',sign:'Scritta neon',music:'Audio della festa',village:'Luci del villaggio',confetti:'Coriandoli e scintille',characters:'Personaggi casuali',speech:'Fumetti'}
 let pref={},timer,suspended=false
 let method='shake',prevMode='',challenge=''
 let rosterAll=[],lowerShow=false
 const configKey='torroni-preferenze'
 try{const v=JSON.parse(night.nt.memory.getItem(configKey));if(v&&typeof v==='object'&&!Array.isArray(v))pref=v}catch{}
 const identity=await createEventBrand(night,Object.freeze({
  resources,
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
 $('gear').onclick=()=>{cancelAdvance();stopListening();$('settings').showModal()}
 $('settings').onclose=()=>{stopListening();stopMusic();schedule()}
 $('info').onclose=()=>schedule()
 function sync(){$('snow').hidden=!check('winter');document.body.classList.toggle('still',!check('twinkle'));if($('meter'))$('meter').hidden=method==='shake'&&!check('motion');if(!check('music'))stopMusic();if(phase==='pair')$('next').textContent=check('party')?'Regalo aperto!':afterLabel();if(phase==='celebrate'){if(!check('party')){endShow();phase='pair';$('next').textContent=afterLabel()}else visual()}}
 let sound
 const backingPlayer=createBackingPlayer(night,operator,Object.freeze({
  defaultSong:night.theme.music,resources, icon, savePrefs,
  get applause(){return applause},
  get karaoke(){return karaoke},
  get lowerShow(){return lowerShow},
  get on(){return sound?.on??(pref.sound!==false)},
  get pref(){return pref}
 }))
 sound=createDrawAudio({backingPlayer,pref,savePrefs,icon,resources})
 const {bell,fanfare,localFile,stopMusic}=sound
 const party=createCelebration({
  resources,pos,active:()=>phase==='celebrate',
  pair:()=>({giver:people[giverId]?.name,receiver:people[receiverId]?.name})
 })
 const {visual}=party
 const effects=createDrawEffects({resources,pref,savePrefs,sound,host:{
  blocked:drawBlocked,draw,activate,playIntro,
  get phase(){return phase},get method(){return method},get busy(){return busy},
  get lastName(){return people[order.at(-1)]?.name}
 }})
 const {cancelCharge,resetDrag,charge,release}=effects
 // A blackout may interrupt an effect before a seat has been selected.
 // Once the draw is committed it must never be repeated.
 let activeIntro=null
 function drawBlocked(){
  return suspended||document.hidden||backingPlayer.mixer.black||projection()?.pending||operator()?.covered||!$('slidesView').hidden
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
 function cancelAdvance(){timer?.();timer=null}
 function pauseTurn(){
  cancelAdvance()
  effects.pause()
  if(applause.active)stopListening()
  if(phase==='celebrate'){sound.pause();party.stop()}
 }
 function suspend(){
  suspended=true
  if(activeIntro)activeIntro.cancelled=true
  pauseTurn()
  sound.pause()
  scenery.pause()
  meter.updatePanel(true)
 }
 function resume(){
  suspended=false
  scenery.resume()
  meter.updatePanel()
  schedule()
 }
 let giverId,receiverId,closing=false
 function afterLabel(){return closing?'Mostra il riepilogo':order.length===people.length?'Ultimo regalo':'Prossimo turno →'}
 function schedule(){
  if(!drawBlocked()&&groupBox.hidden&&$('cinema').hidden&&!document.querySelector('dialog[open]'))effects.resume()
  cancelAdvance()
  const allowed=()=>phase==='pair'&&check('party')&&check('automatic')&&!drawBlocked()&&!karaoke.singing&&groupBox.hidden&&$('cinema').hidden&&!document.querySelector('dialog[open]')
  if(allowed())timer=resources.timeout(()=>{if(allowed())celebrate()},3000)
 }
 function pair(g,r,final){giverId=g;receiverId=r;closing=final;phase='pair';$('next').textContent=check('party')?'Regalo aperto!':afterLabel();$('next').onclick=advance;karaoke.showSingBtn();checkpoint();schedule()}
 async function advance(){if(busy)return;if(phase==='pair'&&check('party'))return celebrate();cancelAdvance();endShow();if(closing)return recap();if(order.length<people.length)return turn()
 busy=true;$('next').disabled=true;closing=true
 await commitDraw('pair')
 busy=false;$('next').disabled=false
 let g=order.at(-1),r=order[0];$('result').querySelector('small').innerHTML='Ultimo regalo · '+nameOf(g)+' regala a';$('result').querySelector('h1').innerHTML=nameOf(r);$('result').querySelector('.ball').replaceWith(ball(r,'min(31vh,50vw)',50,31,false));if(check('chimes'))bell(1047);pair(g,r,true)}
 function celebrate(resuming=false){cancelAdvance();if(phase!=='pair'||!check('party'))return;phase='celebrate';document.body.classList.add('fest');$('show').hidden=false;$('next').textContent=afterLabel();checkpoint();visual();if(!resuming)fanfare()}
 function endShow(){karaoke.singBtn.hidden=true;document.body.classList.remove('fest');party.stop();$('show').hidden=$('town').hidden=$('spark').hidden=true;stopMusic()}
 $('full').innerHTML=icon('M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6')
 $('full').onclick=async()=>{try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}catch{alert('Premi F11 per lo schermo intero.')}}
 $('help').onclick=()=>{stopListening();$('restart').hidden=busy||phase==='home';$('restart').textContent=demo?'Esci dalla demo':'Azzera sorteggio';$('info').showModal()}
 $('restart').onclick=()=>{$('info').close();projection()?.requestReset()}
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
 const layout=createDrawLayout({
  night,resources,identity,projection,esc,nameOf,host:{
   pauseTurn,schedule,get phase(){return phase},get busy(){return busy},get demo(){return demo},
   get people(){return people},get order(){return order},get roster(){return rosterAll},
   get karaoke(){return karaoke},get editor(){return rosterEditor}
  }
 })
 const {ball,lights,mountBalls,fitLabels,scenery,groupBox,closePhoto}=layout
 const meter=createDrawMeter({
  resources,projection,pref,savePrefs,context:sound.audioContext,backingPlayer,host:{
   get phase(){return phase},get method(){return method},get busy(){return busy},
   groupBox,blocked:drawBlocked,draw
  }
 })
 const {applause,stopListening,releaseMic,listenCrowd}=meter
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

 function home(){if(demo)selector.value=methods[pref.mode]?pref.mode:'random';cleanMode();$('saveWarning').hidden=true;drawState.clear();phase='home';demo=false;order=[];useRoster([]);endShow();cancelAdvance();document.body.className='';sync();$('summary').hidden=$('shade').hidden=$('result').hidden=true;$('head').hidden=$('actions').hidden=$('tree').hidden=false;lights()
 $('head').innerHTML='<h1></h1><small>Torroni Fuori Sede</small>';identity.showBrand()
 $('actions').innerHTML='<button class="primary" id="join">'+gift+' Inserisci partecipanti</button><button class="link" id="tryIt">'+icon('M7 4l12 8-12 8z')+'Modalità demo</button>'
 rosterEditor.homeCaption();$('join').onclick=rosterEditor.openList;$('tryIt').onclick=()=>projection()?.demoMenu()}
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
 function useRoster(a){rosterAll=a;people=a.filter(p=>p.present!==false)}
 function begin(a,d){
  if(night.loadFailure&&!d){
   night.nt.status('Ripristino parziale. Apri Serate, scarica il backup e crea una nuova serata.',true)
   return
  }
  demo=d;useRoster(a);order=[];document.body.className='play';if(check('chimes'))bell(660);turn()}
 function turn(keepMode=false){closing=false;$('manageLive').hidden=demo;endShow();$('tree').hidden=false;$('tree').style.visibility='visible';$('fir').getAnimations().forEach(a=>a.cancel());phase='ready';$('shade').hidden=$('result').hidden=true;$('head').hidden=$('actions').hidden=false;lights();let ids=people.map((_,i)=>i).filter(i=>!order.includes(i));mountBalls(ids,$('fir'),people)
 $('head').innerHTML=!night.classic?'<small>'+(demo?'Demo · ':'')+'Estrazione '+(order.length+1)+' di '+people.length+'</small><h1>Chi sarà <em>il prossimo?</em></h1>':'<small>'+(demo?'Demo · ':'')+(order.length?'Regalo '+order.length+' di '+people.length:'Primo sorteggio')+'</small><h1>'+(order.length?nameOf(order.at(-1))+', <em>tocca a te!</em>':'Chi <em>comincia?</em>')+'</h1>'
 selectMode(keepMode===true);sync();fitLabels()}
 const allMethods={shake:'Scossa',shot:'Doppietta',cork:'Spumante',snowball:'Palla di neve',showtime:'Show',beat:'Applausometro',random:'A sorpresa'}
 const methods=night.classic?allMethods:{shake:'Estrazione diretta',showtime:'Show',beat:'Applausometro',random:'A sorpresa'}
 const selector=$('modeChoice'),tasks=$('tasks'),stageBox=$('stage')
 Object.entries(allMethods).forEach(([k,name])=>selector.add(new Option(methods[k]||name,k)))
 selector.value=methods[pref.mode]?pref.mode:'random'
 tasks.value=pref.tasks??['Fai uno stacchetto da villaggio turistico per 10 secondi.','Imita un parente che insiste per farti mangiare ancora.','Fai Babbo Natale bloccato nel traffico di Roma.','Vendi un torrone come in una televendita delle tre di notte.','Mima il rientro al Sud con cinque valigie e un solo biglietto.','Balla al rallentatore mentre gli altri battono le mani.','Imita una renna che ha perso il navigatore.','Canta «Tu scendi dalle stelle» in versione rock.','Fai una sfilata come se il tuo pacco fosse un abito di alta moda.','Fai il telecronista durante il taglio del panettone.'].join('\n')
 tasks.oninput=()=>{pref.tasks=tasks.value;savePrefs()}
 selector.onchange=()=>{if(!demo){pref.mode=selector.value;savePrefs()}if(!busy&&['ready','stage'].includes(phase)){phase='ready';selectMode()}}
 function cleanMode(){
  lowerShow=false
  releaseMic()
  $('applausePanel').hidden=true
  stageBox.hidden=true
  effects.reset()
 }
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
 effects.bind(btnEl)
 if(method==='beat'){$('applausePanel').hidden=false;$('manualDraw').hidden=false;stopListening()}
 checkpoint()
 }
 function activate(){if(busy||phase!=='ready'||drawBlocked())return
 if(method==='showtime'){phase='stage';lowerShow=true;backingPlayer.mix();stageBox.hidden=false;$('applause').focus();$('performer').textContent=order.length?people[order.at(-1)].name+', in scena!':'Tutti in scena!';newChallenge();if(check('chimes'))[392,523,659].forEach((f,i)=>resources.timeout(()=>bell(f),110*i));return}
 if(method==='shot')return effects.shoot()
 if(method==='cork')return effects.pump()
 if(method==='snowball')return effects.snowball()
 if(method==='beat')return listenCrowd()
 draw()}
 function newChallenge(){let lines=tasks.value.split('\n').map(s=>s.trim()).filter(Boolean);challenge=choose(lines,challenge)||(night.classic?'Improvvisa un balletto natalizio per dieci secondi!':'Improvvisa un balletto per dieci secondi!');$('taskText').textContent=challenge}
 $('changeTask').onclick=newChallenge
 function exitStageNow(){lowerShow=false;backingPlayer.mix();stageBox.hidden=true;phase='ready';$('shake')?.focus()}
 $('exitStage').onclick=exitStageNow
 $('applause').onclick=()=>{if(phase!=='stage')return;exitStageNow();draw(.9)}
 resources.listen(document,'keydown',e=>{if(projection()?.pending||operator()?.covered||backingPlayer.mixer.black)return;if(!$('slidesView').hidden){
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
 resources.listen(document,'keyup',e=>{if(projection()?.pending||operator()?.covered||backingPlayer.mixer.black||!$("slidesView").hidden||karaoke.singing||!groupBox.hidden)return;if(e.code==='Space'&&phase==='ready'&&method==='snowball'&&!document.querySelector('dialog[open]'))release()})
 async function draw(strength=effects.power){
  if(busy||phase!=='ready'||drawBlocked())return
  busy=true
  const side=effects.side,power=strength||.48
  cleanMode()
  $('actions').hidden=true
  const balls=[...$('fir').querySelectorAll('.ball')]
  const chosen=balls[pick(balls.length)],id=Number(chosen.id.slice(1)),giver=order.at(-1)
  order.push(id)
  await commitDraw(!night.classic||order.length===1?'reveal':'pair')
  await revealDraw({night,resources,order,people,nameOf,ball,chosen,balls,power,side,bell})
  phase='reveal'
  busy=false
 if(!night.classic)return sequenceResult()
 if(giver===undefined)$('next').onclick=turn;else pair(giver,id,false)}
 function sequenceResult(){
  phase='reveal'
  $('result').querySelector('small').textContent='Estrazione '+order.length+' di '+people.length
  const done=order.length===people.length
  $('next').textContent=done?'Mostra il riepilogo':'Estrai ancora →'
  $('next').onclick=()=>done?recap():turn()
 }
 function recap(auto=true){
  phase='end'
  checkpoint()
  layout.report(auto)
 }
 const karaoke=createKaraoke(night,Object.freeze({
  backingPlayer, localFile, savePrefs, schedule, stopListening,
  stopMusic,
  get busy(){return busy},
  get closing(){return closing},
  get on(){return sound.on},
  get phase(){return phase},
  get pref(){return pref},
  resources,cancelAdvance
 }))
 const {pointerDesigns,setPointer}=installPointer(pref,savePrefs)
 karaoke.singAudio.preload='auto'
 backingPlayer.mixer.link(karaoke.singAudio,'music')
 backingPlayer.start(karaoke.singAudio.src)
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
  applause,backingPlayer,begin,bell,pauseTurn,suspend,resume,
  interrupt(){if(activeIntro)activeIntro.cancelled=true;pauseTurn()},
  copyList, drawState, groupBox, home, identity, karaoke,
  methods, pointerDesigns, restoreGame, rosterEditor, savePrefs,
  scenery, schedule, selector, setPointer, stopListening,
  sync,validateGame,
  get audio(){return sound.context},
  get busy(){return busy},
  get demo(){return demo},
  get method(){return method},
  get on(){return sound.on},
  get order(){return order},
  get people(){return people},
  get phase(){return phase},
  get pref(){return pref},
  get recoveredGame(){return recoveredGame},
  get rosterAll(){return rosterAll},
  get stock(){return stock},
  audioContext:sound.audioContext,restoreSound:sound.restoreSound
 })
}
