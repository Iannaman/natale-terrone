import { StageEvolution } from './evolution.js'
import { StageGames } from './game-rules.js'
import { StagePlan } from './show-plan.js'
import { createRoundController } from './round-controller.js'
import { SceneRouter } from './scene-router.js'
import { PlanPanel } from './plan-panel.js'
import { RoundPanel } from './round-panel.js'
import { BoardSession } from './board-session.js'
import { Passage } from './passage.js'
import { TournamentPanel } from './tournament-panel.js'

/* Private controls live in the detached desk. Only public text enters showScreen. */
export const createShowDesk=(session,bridge)=>{
 const label=Passage.label
 const P=StagePlan,screen=document.getElementById('showScreen')
 const s=session.row.show,panels=new Map()
 const available=key=>P.available(s,key)
 const nextAt=()=>P.after(s,s.index)
 const E=StageEvolution
 let evo=s.evo||E.defaults(),names=E.names(evo.clubs)
 const liveGame=E.online
 const turns=createRoundController({StageEvolution,StageGames,StagePlan},s)
 const openRound=turns.active
 const boards=BoardSession.create({show:s,bridge,panels,screen,save,publish,note,make,action,focusGame,
  context:()=>({room,live,engine:StageGames.get(current)?.engine})})
 const rounds=RoundPanel.create({show:s,bridge,make,seconds,note,publish,commit,available,turns,
  context:()=>({current,live,room,names,evo,confirming})})
 function music(){
  boards.music()
  rounds.music()
 }
 function commit(change,message,steps=[]){
  if(confirming||openRound())throw Error('Concludi il turno prima di modificare Arena.')
  if(steps.some(k=>!available(k)))throw Error('Riattiva i giochi del torneo nelle impostazioni.')
  const model=E.validate({...evo,...change},s.history.length)
  if(steps.length+s.steps.length>P.maxSteps)throw Error('Scaletta piena. Libera spazio o avvia senza aggiungere i passi.')
  s.evo=evo=model;names=E.names(evo.clubs)
  for(const key of steps)s.steps.push({key,seconds:0})
  notice=message;publish()
 }
 const game=P.game
 const time=()=>performance.now()
 const changeTimer=SceneRouter.countdown(time)
 let current='',since=0,notice='',past=[],selected=Math.max(0,s.index)
 let onStep=null
 let live=null,room=null
 const linked=()=>turns.linked(room)
 const canReveal=turns.ready
 function syncArena(data,key){
  const before=JSON.stringify([live?.teams,live?.board,live?.reconnecting])
  room=key;live=data
  if(boards.sync())return publish()
  const r=s.round
  if(turns.seal(data,key))return publish()
  if(before!==JSON.stringify([data?.teams,data?.board,data?.reconnecting])){
   for(const [panel,remote] of panels)if(remote){
    if(boards.current)boards.current.update?.(panel)
    else if(panel.querySelector('[data-challenge]'))rounds.updateTeams(panel)
    else if(liveGame(r?.kind)&&r.phase!=='revealed')render(panel,remote)
   }
  }
 }
 let confirming=false,epoch=0,turnStep=s.steps[s.index]
 function make(parent,tag,value,prop){
  const node=parent.ownerDocument.createElement(tag)
  if(value!==undefined)node.textContent=value
  if(prop)node.dataset[prop]=''
  parent.append(node)
  return node
 }
 function note(text){notice=text;for(const panel of panels.keys())panel.querySelector('[data-note]').textContent=text}
 function save(){
  session.dirty()
  return session.flush().then(()=>true,()=>{
   note('Errore di salvataggio. Conserva un backup prima di lasciare la serata.')
   return false
  })
 }
 function seconds(ms){return Math.max(0,Math.ceil(ms/1000))+' s'}
 function publicView(){
  screen.replaceChildren()
  if(!current||['slides','hall','backTree'].includes(current)||current==='finale'&&bridge.hasFinale()){screen.hidden=true;return}
  screen.hidden=false
  const r=s.round,score=P.scores(s)
  make(screen,'b',session.row.title)
  if(boards.current)return boards.current.projection()
  if(current==='premi'){TournamentPanel.awards(screen,s,evo,make);return}
  if(current==='podium'){
   make(screen,'h2','Classifica')
   const group=make(screen,'div')
   for(const i of [0,1,2].sort((a,b)=>score[b]-score[a])){
    const n=make(group,'span',names[i]+'\n'+score[i]+' pt')
    n.style.borderColor=evo.clubs[i][1]
    if(score[i]===Math.max(...score))n.className='win'
   }
  }else if(!game(current)||!r){
   if(StageGames.get(current)?.judged){
    make(screen,'h2',P.labels[current])
    make(screen,'output',names[evo.duel[1]]+'  /  '+names[evo.duel[2]])
    return
   }
   make(screen,'h2',current==='finale'?bridge.wishes():current==='moment'?bridge.moment():current==='welcome'?'Benvenuti!':P.labels[current])
  }else{
   rounds.project(screen,r,score)
  }
 }
 const pauseRound=turns.pause
 function publish(project=true){
  epoch++
  music()
  if(project)publicView()
  save()
  for(const [panel,remote] of panels){
   render(panel,remote)
   const owner=panel.closest('.console')
   if(owner?.hasAttribute('data-configuring'))syncGames(owner)
  }
  bridge.liveChanged?.()
 }
 function off(){
  onStep=null;changeTimer.cancel();pauseRound();current='';since=0;past=[];publish();bridge.release()
 }
 // The cue, the live scene and the running-order cursor are separate.
 // A direct cut keeps Avanti anchored at the previous step, even for duplicates.
 function block(key){
  if(!available(key))return 'Gioco disattivato. Riattivalo in Impostazioni › Scaletta e giochi.'
  if(confirming)return 'Attendi il salvataggio del turno.'
  if(!bridge.ready())return bridge.reason()
  if(P.games.includes(key)&&s.round&&s.round.kind!==key&&s.round.phase!=='revealed')
   return 'Completa il turno sospeso oppure annullalo prima di cambiare gioco.'
  return ''
 }
 function focusGame(){
  for(const [panel,remote] of panels)if(remote)panel.closest('.console')?.focusGame?.()
 }
 function scene(key,index=-1,back=false,step=null){
  const reason=block(key)
  if(reason)return note(reason)
  if(current===key&&step===onStep&&s.round?.kind===key&&openRound()&&!back)return true
  if(key==='hall'&&back&&!bridge.hall())return note('Per riattivare il microfono avvia Giostra manualmente.')
  if(!back)past.push({key:current||bridge.scene(),index:s.index,step:onStep})
  else past.pop()
  changeTimer.cancel();pauseRound()
  current=key;since=time();s.index=index;onStep=step
  if(step&&index>=0)selected=index
  notice=''
  boards.current?.enter?.()
  if(P.games.includes(key)&&s.round?.phase==='revealed')s.round=null
  publicView();bridge.sceneTo(current,step)
  if(step?.music==='file'&&!Passage.track(step))notice='Brano da ricollegare. Il passo prosegue senza sottofondo.'
  const delay=step?.seconds||0
  if(delay&&P.timed(current)&&nextAt()>=0)changeTimer.arm(1000*delay)
  publish(false)
  if(P.games.includes(key))focusGame()
  return true
 }
 function go(i,automatic=false){
  if(!s.steps[i])return note('Fine scaletta.')
  const key=s.steps[i].key
  if(automatic&&P.manual(key)){
   changeTimer.cancel();note('Per avviare '+P.labels[key]+' serve una conferma manuale.');return
  }
  return scene(key,i,false,s.steps[i])
 }
 function tick(){
  const r=s.round,now=time()
  if(changeTimer.due){changeTimer.cancel();go(nextAt(),true)}
  if(turns.tick())publish()
  else if(r?.phase==='open'){
   const clock=screen.querySelector('[data-clock]')
   if(clock)clock.textContent=seconds(r.left)
  }
  for(const [panel] of panels){
   if(panel.ownerDocument.defaultView?.closed){panels.delete(panel);continue}
   if(panel.hidden)continue
   const out=panel.querySelector('[data-air]')
   const text=(P.labels[current]||P.labels[bridge.scene()]||'Inizio')+(current?' · '+Math.floor((now-since)/1000)+' s':'')+
    (changeTimer.active?' · Cambio tra '+seconds(changeTimer.remaining()):'')+(bridge.recording()?' · REC':'')
   if(out.textContent!==text)out.textContent=text
  }
 }
 async function confirmRound(){
  if(confirming||!canReveal()||current!==s.round.kind)return
  confirming=true
  note('Salvataggio del turno…')
  try{
   await session.confirmRound()
   rounds.advance(s.round)
   notice='Turno salvato.'
  }catch{
   notice='Esito sospeso. Risposte conservate nella scheda. Verifica lo spazio e riprova. In caso di conflitto scarica il backup del turno e apri Serate per creare una copia di sicurezza.'
  }finally{
   confirming=false
   publicView()
   bridge.liveChanged?.()
   for(const [panel,remote] of panels)render(panel,remote)
  }
 }
 function restoreTurn(r){
  const step=turnStep?.key===r.kind&&s.steps.includes(turnStep)?turnStep:null
  return scene(r.kind,step?s.steps.indexOf(step):s.index,false,step)
 }
 function action(id,value){
  if(confirming)return
  try{
   notice=''
   if(id==='detach')return bridge.detach()
   if(id==='go')return go(selected)
   if(id==='skip')return go(P.after(s,selected))
   if(id==='next')return go(nextAt())
   if(id==='back'){
    const prev=past.at(-1)
    if(prev?.key)scene(prev.key,prev.index,true,prev.step)
    else off()
    return
   }
   if(id==='slides')return scene('slides',s.index)
   if(id==='off'){notice='Regia libera. Avanzamento fermato. Le riprese automatiche restano in pausa.';return off()}
   if(id==='manual'){changeTimer.cancel();notice='Avanzamento manuale.'}
   if(PlanPanel.edits.includes(id)){
    const result=PlanPanel.edit(s,selected,id,value)
    if(!result)return false
    selected=result.selected
    if(id!=='add'){
     if(!s.steps.includes(onStep))onStep=null
     past=[]
     changeTimer.cancel()
    }
    notice=result.notice
    publish(false)
    return true
   }
   if(boards.command(id,value))return
   if(id==='round'){
    if(!available(value))return
    const reason=rounds.block(value)
    if(reason)return note(reason)
    if(!bridge.ready())return note(bridge.reason())
    if(s.round&&s.round.phase!=='revealed')return note('Chiudi e rivela il turno, o annullalo.')
    if(s.history.length>=500)return note('Storico completo.')
    // A quick start is a direct cut. Never move the cursor to the first
    // occurrence of a repeated game, or jump back to the start of the plan.
    if(current!==value&&!scene(value,s.index))return
    turnStep=onStep
    rounds.start(value)
    changeTimer.cancel()
    publish();focusGame();return
   }
   const r=s.round
   if(['answer','pause','resume','close','judge','cancel'].includes(id)){
    if(id==='resume'&&r?.phase==='paused'){
     if(!linked())return note('Stanza scollegata. Annulla il turno prima di riaprire Pubblico.')
     if(!bridge.ready())return note(bridge.reason())
     if(current!==r.kind&&!restoreTurn(r))return
    }
    if(turns.move(id,value,room))return publish()
    return
   }
   if(id==='reveal')return confirmRound()
   if(id==='backup')return bridge.backup()
   if(id==='return-round'&&r?.phase==='closed')return restoreTurn(r)
   if(id==='premi')return scene('premi',s.index)
   if(id==='podium')return scene('podium',s.index)
   publish()
  }catch(e){note(e.message)}
 }
 function render(panel,remote){
  let target=panel
  const el=(tag,val,prop)=>make(target,tag,val,prop)
  const btn=(row,id,text,value,disabled=false)=>{
   const b=make(row,'button',text);b.type='button';b.dataset.showAction=id;b.disabled=disabled
   b.onclick=()=>action(id,value)
   return b
  }
  const select=(row,options,index,key,onChange)=>{
   const field=make(row,'select',undefined,key)
   field.setAttribute('aria-label',key)
   for(const text of options)make(field,'option',text)
   field.selectedIndex=index;field.onchange=()=>onChange(field.selectedIndex)
   return field
  }
  const header=PlanPanel.render(panel,{show:s,remote,current,onStep,selected,back:!!past.length,
   timed:changeTimer.active,hasPhotos:()=>bridge.photos(),make,el,btn,select,action,
   choose:i=>{selected=i;render(panel,remote)},
   changed:message=>{if(message)notice=message;publish(false)}})
  const playing=P.games.includes(current)?current:openRound()?s.round.kind:null
  if(remote&&playing){
   target=make(panel,'section')
   target.dataset.gameControls=playing
   target.tabIndex=-1
   target.setAttribute('aria-label','Comandi '+P.labels[playing])
   header.after(target)
   const top=make(target,'div',undefined,'showLine')
   make(top,'strong',P.labels[playing])
   const status=openRound()?{paused:'In pausa',open:'Turno aperto',closed:'Risposte chiuse'}[s.round.phase]:
    s.round?.kind===current?'Esito mostrato':P.game(current)?'Pronto per iniziare':''
   if(status)make(top,'span',status)
   if(openRound()&&current!==playing)make(top,'span','Fuori onda')
   if(!openRound()&&P.game(playing)){
    make(top,'small','Il pulsante evidenziato avvia il gioco selezionato.')
   }
  }
  el('p',notice||(!bridge.ready()?bridge.reason():''),'note').setAttribute('role','status')
  if(!remote){el('p','Apri la regia separata sul portatile. Il tabellone mostra solo le informazioni per la sala.');return}
  if(boards.current?.privateDesk)return boards.current.controls(target,panel)
  const score=P.scores(s)
  const summary=el('div',undefined,'showLine')
  make(summary,'b','ARENA')
  names.forEach((name,i)=>make(summary,'strong',name+' · '+score[i]).style.color=evo.clubs[i][1])
  btn(summary,'podium','Podio')
  btn(summary,'premi','Premiazione')
  const last=evo.cups.at(-1)
  if(last){
   const totals=E.standings(s,last)
   el('p',last.name+' · '+(last.to===null?'In corso':'Concluso')+' · '+names.map((n,i)=>n+' '+totals.scores[i]).join(' / '),'cupScores')
  }
  if(boards.current){
   boards.current.controls(target,panel)
  }else{
   rounds.render(panel,{el,btn,select,refresh:()=>render(panel,remote)})
  }
  if(target!==panel&&boards.current)panel.append(summary)
  target=panel
  if(!openRound())TournamentPanel.settings(panel,s,evo,make,commit)
  const history=el('details',undefined,'history');history.dataset.advanced=''
  make(history,'summary','Storico · '+s.history.length+' turni')
  s.history.forEach((item,i)=>make(history,'p',(i+1)+'. '+item.prompt+' · '+(StageGames.get(item.kind).judged?(item.choices[item.judge]||'Parità'):item.answers.map((a,j)=>names[j]+' '+(a===null?'—':'ABC'[a])).join(' / '))))
 }
 function suspend(){if(!current&&!changeTimer.active)return;off()}
 window.addEventListener('pagehide',suspend)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
 setInterval(tick,250)
 function lockedGame(k){
  return current===k||openRound()&&s.round.kind===k||boards.locked(k)
 }
 function renderGames(content){
  const card=make(content,'section',undefined,'gameOptions')
  card.tabIndex=-1
  make(card,'h4','Giochi visibili in Scene')
  make(card,'p','Per questa serata. Avanti salta i giochi disattivati e conserva i passaggi in scaletta.')
  const grid=make(card,'div')
  for(const key of P.games){
   const label=make(grid,'label'),field=make(label,'input')
   field.type='checkbox';field.dataset.gameToggle=key;field.checked=available(key)
   make(label,'span',P.labels[key])
   field.onchange=()=>{
    if(lockedGame(key)||confirming){syncGames(card);return}
    const hidden=new Set(s.hiddenGames)
    if(field.checked)hidden.delete(key)
    else hidden.add(key)
    s.hiddenGames=[...hidden]
    past=past.filter(cue=>available(cue.key))
    publish(false)
    for(const panel of panels.keys()){
     const owner=panel.closest('.console')
     owner.updateCatalog?.()
    }
   }
  }
  syncGames(card)
  boards.settings(card)
 }
 function syncGames(root){
  for(const field of root.querySelectorAll('[data-game-toggle]')){
   const key=field.dataset.gameToggle,locked=!!lockedGame(key)||confirming
   field.checked=available(key)
   if(field.disabled!==locked){
    field.disabled=locked
    field.nextElementSibling.textContent=P.labels[key]+(locked?' · in uso':'')
   }
  }
 }
 return {available,bind(box,remote){box.renderGames=renderGames;const panel=box.querySelector('[data-pane=show]');panels.set(panel,remote);render(panel,remote)},
  preview(key,step){
   const index=step?s.steps.indexOf(step):-1
   const stale=step&&(index<0||step.key!==key)
   const r=game(key)&&s.round?.kind===key&&s.round.phase!=='revealed'?s.round:null
   const title=r?r.prompt:key==='welcome'?'Benvenuti!':key==='moment'?bridge.moment():
    key==='finale'&&!bridge.hasFinale()?bridge.wishes():key==='podium'?'Classifica':P.labels[key]
   const score=P.scores(s)
   return {index,count:s.steps.length,privateName:step?.name||'',live:current||bridge.scene(),inPlan:!!onStep,confirming,title,
    reason:stale?'Passaggio cambiato. Selezionalo di nuovo.':block(key),
    detail:r?'Turno conservato · '+seconds(r.left):key==='podium'?names.map((t,i)=>t+' '+score[i]).join('   ·   '):rounds.preview(key),
    activeTurn:!!r,hasFinale:bridge.hasFinale()}
  },
  take(key,step){
   if(!Object.hasOwn(P.labels,key)||block(key))return false
   if(step)return step.key===key&&s.steps.includes(step)&&go(s.steps.indexOf(step))
   return scene(key,s.index)
  },
  append(key){return action('add',key)},
  // A turn is identified by its start, not by the object replaced on save.
  syncArena,
  get clubs(){return evo.clubs},
  get locked(){return !!openRound()},
  get village(){return boards.packet('village')},
  get board(){return boards.packet('bingo')},
  get audience(){return turns.audience(current,room)},
  unbind(box){if(box)panels.delete(box.querySelector('[data-pane=show]'));suspend()},
  get state(){
   const r=s.round,next=s.steps[nextAt()]?.key
   return {teams:names,duelReady:rounds.duelReady,duel:StageGames.get(r?.kind)?.judged?[r.team,r.other]:null,canDraw:!!boards.current?.canDraw?.(),linked:linked(),canChallenge:rounds.challenge(),canReveal:canReveal(),
    boardHint:boards.current?.hint?.()||'',
    key:current,label:P.labels[current],saving:confirming,privateName:onStep?.name||'',privateNext:next?label(s.steps[nextAt()]):'',next,nextLabel:P.labels[next],epoch,
    phase:r?.phase==='revealed'&&current!==r.kind?'':r?.phase||'',kind:r?.kind,team:r?.team,question:rounds.question,answers:r?.answers,left:turns.remaining(),canRun:bridge.ready()&&!confirming}
  },
  command(id){
   if(/^pick[012][012x]$/.test(id))action('answer',{team:+id[4],choice:id[5]==='x'?null:+id[5]})
   else if(['next','slides','pause','resume','close','reveal','return-round','draw'].includes(id))action(id)
   else if(/^judge[012]$/.test(id))action('judge',+id.at(-1))
   else if(game(id)&&(current===id||id===StageGames.quick[0]))action('round',id)
  },
  suspend,holdChange:changeTimer.hold,get confirming(){return confirming},get active(){return !!current},get cover(){return !screen.hidden}}
}
