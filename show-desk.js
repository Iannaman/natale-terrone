/* Private controls live in the detached desk. Only public text enters showScreen. */
window.createShowDesk=(session,bridge)=>{
 const label=Passage.label
 const P=StagePlan,screen=document.getElementById('showScreen')
 const s=session.row.show,panels=new Map()
 const available=key=>P.available(s,key)
 const nextAt=()=>P.after(s,s.index)
 const E=StageEvolution
 let evo=s.evo||E.defaults(),names=E.names(evo.clubs)
 let clip=null,songReady=false,sound=null
 const liveGame=E.online
 const openRound=()=>s.round&&s.round.phase!=='revealed'
 function music(){
  const active=current==='canzone'&&s.round?.kind==='canzone'&&s.round.phase==='open'
  if(active&&clip){
   sound??=bridge.song(clip)
   const player=sound
   player.play().catch(e=>{if(player===sound&&e.name!=='AbortError')note('Audio non disponibile. Annulla il turno e verifica il file sul PC.')})
  }else if(sound){
   sound.pause()
   if(s.round?.kind!=='canzone'||s.round.phase!=='paused'){bridge.dispose(sound);sound=null}
  }
 }
 function commit(change,message,steps=[]){
  if(confirming||openRound())throw Error('Concludi il turno prima di modificare Arena.')
  if(steps.some(k=>!available(k)))throw Error('Riattiva i giochi del torneo nelle impostazioni.')
  const model=E.validate({...evo,...change},s.history.length)
  if(steps.length+s.steps.length>20)throw Error('Scaletta piena. Libera spazio o avvia senza aggiungere i passi.')
  s.evo=evo=model;names=E.names(evo.clubs)
  for(const key of steps)s.steps.push({key,seconds:0})
  notice=message;publish()
 }
 const letter=i=>'ABC'[i],game=P.game
 const time=()=>performance.now()
 let current='',since=0,until=0,auto=0,notice='',past=[],selected=Math.max(0,s.index)
 let onStep=null
 let live=null,room=null,playing=null,village=null
 const V=StageVillage
 const challenge=()=>!!live?.online&&!live.reconnecting&&(current!=='canzone'||songReady)
 const linked=()=>!liveGame(s.round?.kind)||!!room&&room===playing
 const canReveal=()=>s.round?.kind==='duello'?s.round.judge!==undefined:!liveGame(s.round?.kind)||s.round.sealed===true
 const canDraw=()=>!live?.reconnecting&&current==='tombola'&&s.board.drawn.length<90&&
   (!live||live.board?.id===s.board.id&&live.board.step===s.board.drawn.length&&live.board.prizes.length<5)
 function updateBoard(panel){
  if(current==='tombola')StageArena.sync(screen,panel,s.board,live,canDraw())
 }
 function updateTeams(panel){
  const start=panel.querySelector('[data-challenge]')
  if(!start)return
  start.disabled=!challenge()
  panel.querySelector('.arGuide').textContent=live?.reconnecting?'Attendi la riconnessione del pubblico.':live?
   'Online · '+names.map((n,i)=>n+' '+live.teams[i]).join('   /   ')+(current==='lampo'?' · Prima risposta per squadra. 2 punti alla più rapida corretta, 1 alle altre corrette.':current==='canzone'&&!songReady?' · Prepara la sorgente audio e i tre titoli.':' · Conta la risposta più scelta in ogni squadra. Parità o nessun voto = 0 punti.'):
   'Apri Pubblico e fai entrare gli invitati. Ogni telefono riceve una squadra.'
 }
 function syncArena(data,key){
  const before=JSON.stringify([live?.teams,live?.board,live?.reconnecting])
  room=key;live=data
  if(village?.room&&village.room!==key){
   village.room=null;village.sealed=false
   if(current==='lupi')return publish()
  }
  if(current==='lupi'){
   const reply=data?.village
   if(village?.room&&village.sealed&&!data?.reconnecting&&reply?.sealed&&reply.id===village.id&&reply.step===village.step){
    V.advance(village,reply.votes)
    return publish()
   }
   for(const [panel,remote] of panels)if(remote)V.update(panel,village,live,room)
  }
  const r=s.round
  if(liveGame(r?.kind)&&linked()&&r.phase==='closed'&&!r.sealed&&data?.turn===liveTurn&&data.answers){
   r.answers=data.answers.slice();r.sealed=true
   if(r.kind==='lampo')r.order=data.order.slice()
   publish()
   return
  }
  if(before!==JSON.stringify([data?.teams,data?.board,data?.reconnecting])){
   for(const [panel,remote] of panels)if(remote){
    if(current==='tombola')updateBoard(panel)
    else if(panel.querySelector('[data-challenge]'))updateTeams(panel)
    else if(liveGame(r?.kind)&&r.phase!=='revealed')render(panel,remote)
   }
  }
 }
 let confirming=false,epoch=0,turnStep=s.steps[s.index],liveTurn=1
 const lastOf=kind=>s.history.findLast(r=>r.kind===kind)
 let question=((s.history.findLast(r=>['quiz','sfida','lampo'].includes(r.kind))?.number??-1)+1)%5,team=((lastOf('mime')?.team??-1)+1)%3
 const words=['Suonare la chitarra','Cercare le chiavi','Preparare la pizza','Fare il DJ','Scattare un selfie']
 if(s.round?.phase==='open')s.round.phase='paused'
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
  session.flush().catch(()=>note('Errore di salvataggio. Conserva un backup prima di lasciare la serata.'))
 }
 function seconds(ms){return Math.max(0,Math.ceil(ms/1000))+' s'}
 function publicView(){
  screen.replaceChildren()
  if(!current||['slides','hall','backTree'].includes(current)||current==='finale'&&bridge.hasFinale()){screen.hidden=true;return}
  screen.hidden=false
  const r=s.round,score=P.scores(s)
  make(screen,'b',session.row.title)
  if(current==='tombola'){StageArena.projection(screen,s.board,s.smorfia);return}
  if(current==='lupi'){V.projection(screen,village,make);return}
  if(current==='premi'){E.awards(screen,s,evo,make);return}
  if(current==='podium'){
   make(screen,'h2','Classifica')
   const group=make(screen,'div')
   for(const i of [0,1,2].sort((a,b)=>score[b]-score[a])){
    const n=make(group,'span',names[i]+'\n'+score[i]+' pt')
    n.style.borderColor=evo.clubs[i][1]
    if(score[i]===Math.max(...score))n.className='win'
   }
  }else if(!game(current)||!r){
   if(current==='duello'){
    make(screen,'h2','Duello')
    make(screen,'output',names[evo.duel[1]]+'  /  '+names[evo.duel[2]])
    return
   }
   make(screen,'h2',current==='finale'?bridge.wishes():current==='moment'?bridge.moment():current==='welcome'?'Benvenuti!':P.labels[current])
  }else{
   const revealed=r.phase==='revealed'
   make(screen,'h2',r.prompt)
   const lines=make(screen,'div')
   r.choices.forEach((value,i)=>{
    const count=r.answers.filter(a=>a===i).length
    const option=make(lines,'span',letter(i)+'  '+value+(revealed&&r.kind==='poll'?'\nSquadre · '+count:''))
    if(revealed&&r.kind!=='poll'&&i===(r.kind==='duello'?r.judge:r.correct))option.className='win'
   })
   const n=r.answers.filter(a=>a!==null).length
   const gain=revealed&&r.kind==='lampo'?E.points(r):null
   const info=revealed?(r.kind==='poll'?'Scelta alla regia':names.map((t,i)=>t+' '+score[i]+(gain?.[i]?' (+'+gain[i]+')':'')).join('   ·   ')):
     r.phase==='closed'?'Risposte chiuse':r.phase==='paused'?'Pausa':r.kind==='mime'?n+' / 1 risposte':'Squadre · '+n+' / 3 risposte'
   const instruction=r.kind==='lampo'?'Prima risposta per squadra · 2 punti alla più veloce corretta':liveGame(r.kind)?'Rispondi sul telefono per la tua squadra':r.kind==='duello'?'Sfida in sala':info
   const verdict=r.kind==='duello'&&revealed?(r.judge===2?'Parità · Nessun punto':'Vince '+r.choices[r.judge]):info
   make(screen,'output',r.phase==='open'?instruction:verdict)
   if(r.phase==='open')make(screen,'strong',seconds(r.left),'clock')
  }
 }
 function pauseRound(){
  const r=s.round
  if(r?.phase==='open'){
   r.left=Math.max(0,Math.min(r.left,Math.ceil(until-time())))
   r.phase=r.left?'paused':'closed'
  }
 }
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
  onStep=null;auto=0;pauseRound();current='';since=0;past=[];publish();bridge.release()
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
 function scene(key,index=-1,back=false,step=null){
  const reason=block(key)
  if(reason)return note(reason)
  if(key==='hall'&&back&&!bridge.hall())return note('Per riattivare il microfono avvia Giostra manualmente.')
  if(!back)past.push({key:current||bridge.scene(),index:s.index,step:onStep})
  else past.pop()
  auto=0;pauseRound()
  current=key;since=time();s.index=index;onStep=step
  if(step&&index>=0)selected=index
  notice=''
  if(key==='tombola')s.board??=StageArena.fresh()
  if(P.games.includes(key)&&s.round?.phase==='revealed')s.round=null
  publicView();bridge.sceneTo(current,step)
  if(step?.music==='file'&&!Passage.track(step))notice='Brano da ricollegare. Il passo prosegue senza sottofondo.'
  const delay=step?.seconds||0
  if(delay&&P.timed(current)&&nextAt()>=0)auto=since+1000*delay
  publish()
  return true
 }
 function go(i,automatic=false){
  if(!s.steps[i])return note('Fine scaletta.')
  const key=s.steps[i].key
  if(automatic&&P.manual(key)){
   auto=0;note('Per avviare '+P.labels[key]+' serve una conferma manuale.');return
  }
  return scene(key,i,false,s.steps[i])
 }
 function tick(){
  const r=s.round,now=time()
  if(auto&&now>=auto){auto=0;go(nextAt(),true)}
  if(r?.phase==='open'){
   r.left=Math.max(0,Math.ceil(until-now))
   if(!r.left){r.phase='closed';publish()}
   else if(screen.querySelector('[data-clock]'))screen.querySelector('[data-clock]').textContent=seconds(r.left)
  }
  for(const [panel] of panels){
   if(panel.ownerDocument.defaultView?.closed){panels.delete(panel);continue}
   if(panel.hidden)continue
   const out=panel.querySelector('[data-air]')
   const text=(P.labels[current]||P.labels[bridge.scene()]||'Inizio')+(current?' · '+Math.floor((now-since)/1000)+' s':'')+
    (auto?' · Cambio tra '+seconds(auto-now):'')+(bridge.recording()?' · REC':'')
   if(out.textContent!==text)out.textContent=text
  }
 }
 async function confirmRound(){
  if(confirming||s.round?.phase!=='closed'||!canReveal())return
  confirming=true
  note('Salvataggio del turno…')
  try{
   await session.confirmRound()
   if(['quiz','sfida','lampo'].includes(s.round.kind))question=(s.round.number+1)%5
   if(s.round.kind==='mime')team=(s.round.team+1)%3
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
  scene(r.kind,step?s.steps.indexOf(step):s.index,false,step)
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
    if(prev)scene(prev.key,prev.index,true,prev.step)
    else off()
    return
   }
   if(id==='slides')return scene('slides',s.index)
   if(id==='off'){notice='Regia libera. Avanzamento fermato. Le riprese automatiche restano in pausa.';return off()}
   if(id==='manual'){auto=0;notice='Avanzamento manuale.'}
   if(id==='add'){
    if(!available(value)||!Object.hasOwn(P.labels,value)||s.steps.length>=20)return
    s.steps.push({key:value,seconds:0});selected=s.steps.length-1
    notice='Aggiunta in posizione '+(selected+1)+' · '+P.labels[value]+'.'
    publish(false)
    return true
   }
   if(id==='duplicate'){
    if(!available(s.steps[selected].key))return
    if(s.steps.length>=20)return note('Scaletta piena · 20 / 20')
    const anchor=s.steps[s.index],copy=Passage.duplicate(s.steps[selected])
    s.steps.splice(++selected,0,copy)
    if(anchor)s.index=s.steps.indexOf(anchor)
    past=[];auto=0;notice='Duplicato in posizione '+(selected+1)+' · Avanzamento manuale.'
    return publish(false)
   }
   if(['up','down','remove'].includes(id)){
    const anchor=s.steps[s.index],old=s.index
    const index=selected+(id==='up'?-1:1)
    if(id==='remove'&&s.steps.length>1){
     s.steps.splice(selected,1);selected=Math.min(selected,s.steps.length-1)
    }else if(s.steps[index]&&id!=='remove'){
     const item=s.steps[selected];s.steps[selected]=s.steps[index];s.steps[index]=item;selected=index
    }
    // Keep the occurrence, even when two steps use the same scene.
    s.index=s.steps.indexOf(anchor)
    if(anchor&&s.index<0)s.index=old-1
    if(!s.steps.includes(onStep))onStep=null
    past=[];auto=0;notice='Ordine aggiornato. Avanzamento manuale.'
    return publish(false)
   }
   if(id==='smorfia'){
    s.smorfia=!!value
    for(const panel of panels.keys()){
     const menu=panel.closest('.console').querySelector('[data-tombola-mode]')
     if(menu)menu.value=value?'smorfia':'simple'
    }
    return publish(current==='tombola')
   }
   if(id==='draw'||id==='new-board'){
    if(current!=='tombola'||!bridge.ready()||live?.reconnecting)return
    if(id==='new-board')s.board=StageArena.fresh()
    else if(canDraw())StageArena.draw(s.board)
    else return
    return publish()
   }
   if(id==='round'){
    if(!available(value))return
    if(value==='canzone'&&!songReady)return note('Scegli la sorgente e conferma i tre titoli sul PC.')
    if(liveGame(value)&&!challenge())return note('Apri Pubblico e attendi gli invitati.')
    if(!bridge.ready())return note(bridge.reason())
    if(s.round&&s.round.phase!=='revealed')return note('Chiudi e rivela il turno, o annullalo.')
    if(s.history.length>=500)return note('Storico completo.')
    if(current!==value){
     const idx=s.steps.findIndex(x=>x.key===value)
     if(!scene(value,idx,false,s.steps[idx]))return
    }
    turnStep=onStep
    P.start(s,value,question,team);until=time()+s.round.left;auto=0
    liveTurn++;playing=liveGame(value)?room:null
    if(value==='poll'){
     const custom=bridge.livePoll?.()
     if(custom){s.round.prompt=custom.prompt;s.round.choices=custom.options.slice()}
    }
   }
   const r=s.round
   if(id==='answer'&&r?.phase==='open'){
    if(time()>=until){r.phase='closed';r.left=0}
    else P.answer(s,value.team,value.choice)
   }
   if(id==='pause')pauseRound()
   if(id==='resume'&&r?.phase==='paused'&&linked()){
    if(!bridge.ready())return note(bridge.reason())
    if(current!==r.kind)restoreTurn(r)
    until=time()+r.left;r.phase='open'
   }
   if(id==='close'&&r&&['open','paused'].includes(r.phase))r.phase='closed'
   if(id==='judge'&&r?.kind==='duello'&&r.phase==='closed'&&[0,1,2].includes(value))r.judge=value
   if(id==='reveal')return confirmRound()
   if(id==='backup')return bridge.backup()
   if(id==='return-round'&&r)return restoreTurn(r)
   if(id==='cancel'&&r?.phase!=='revealed')s.round=null
   if(id==='premi')return scene('premi',s.index)
   if(id==='podium')return scene('podium',s.index)
   publish()
  }catch(e){note(e.message)}
 }
 function render(panel,remote){
  const el=(tag,val,prop)=>make(panel,tag,val,prop)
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
  const wasOpen=panel.querySelector('details')?.open
  panel.replaceChildren()
  const header=el('div',undefined,'showLine')
  make(header,'b',current?'IN ONDA':'REGIA LIBERA');make(header,'strong','…','air')
  const next=s.steps[nextAt()]?.key
  make(header,'span',next?'Prossimo · '+label(s.steps[nextAt()])+(next==='slides'&&!bridge.photos()?' · nessuna foto':next==='hall'?' · microfono':''):'Fine scaletta')
  const bar=el('div',undefined,'showLine')
  const disabled=!available(s.steps[selected].key),skip=s.steps[P.after(s,selected)]
  select(bar,s.steps.map((item,i)=>(i+1)+' · '+label(item)+(!available(item.key)?' · Disattivato':'')+(item.seconds?' / '+item.seconds+' s':'')),selected,'momento',i=>{selected=i;render(panel,remote)})
  const inspect=btn(bar,'preview','Anteprima')
  inspect.disabled=disabled
  inspect.onclick=()=>panel.closest('.console').previewStep(s.steps[selected])
  if(remote){
   btn(bar,'go','Mostra '+label(s.steps[selected]),null,disabled)
   btn(bar,'next',next?'Avanti · '+label(s.steps[nextAt()]):'Fine scaletta',null,!next)
   btn(bar,'skip','Salta a '+(skip?label(skip):'fine'),null,!skip)
   btn(bar,'back','Scena precedente',null,!past.length)
   btn(bar,'slides',s.round?.phase==='open'?'Pausa e vai alle foto':'Torna alle foto')
   btn(bar,'off','Passa a regia libera',null,!current)
   if(auto)btn(bar,'manual','Ferma avanzamento')
  }else btn(bar,'detach','Separa regia e conduci')
  const list=el('div',undefined,'stepList')
  list.setAttribute('role','group');list.setAttribute('aria-label','Seleziona un passaggio senza cambiare la scena')
  s.steps.forEach((step,i)=>{
   const air=step===onStep,up=i===nextAt()
   const item=btn(list,'select',String(i+1).padStart(2,'0')+'  '+(step.star?'★ ':'')+label(step))
   item.setAttribute('aria-pressed',String(i===selected))
   if(step.name)make(item,'small',P.labels[step.key])
   if(air)item.setAttribute('aria-current','step')
   const caption=!available(step.key)?'Disattivato':air?'In onda':up?'Prossima':i===selected?'Selezionata':''
   const detail=[caption,step.seconds&&P.timed(step.key)?step.seconds+' s':''].filter(Boolean).join(' · ')
   if(detail)make(item,'small',detail)
   item.onclick=()=>{
    selected=i;render(panel,remote)
    panel.querySelectorAll('[data-step-list] button')[i].focus({preventScroll:true})
   }
  })
  const owner=panel.closest('.console')
  const pins=owner.querySelector('[data-pins]'),pinList=owner.querySelector('[data-pin-list]')
  pinList.replaceChildren()
  s.steps.forEach((v,i)=>{
   if(!v.star||!available(v.key))return
   const pin=make(pinList,'button',String(i+1).padStart(2,'0')+' · '+label(v))
   pin.type='button';pin.dataset.pin=String(i)
   pin.onclick=()=>owner.previewStep(v)
  })
  pins.hidden=!pinList.childElementCount
  const config=el('details');config.dataset.advanced='';config.open=!!wasOpen
  make(config,'summary','Modifica ordine e durate')
  const edit=make(config,'div',undefined,'showLine')
  btn(edit,'up','↑',null,!selected);btn(edit,'down','↓',null,!s.steps[selected+1])
  btn(edit,'duplicate','Duplica',null,disabled||s.steps.length>=20)
  btn(edit,'remove','Rimuovi',null,s.steps.length===1)
  const choices=Object.keys(P.labels).filter(available)
  const add=select(edit,choices.map(k=>P.labels[k]),0,'aggiungi',()=>{})
  const append=btn(edit,'add','Aggiungi',null,s.steps.length>=20)
  append.onclick=()=>action('add',choices[add.selectedIndex])
  const durationLabel=make(edit,'label','Secondi · 0 manuale ')
  const duration=make(durationLabel,'input',undefined,'duration')
  duration.type='number';duration.min=0;duration.max=3600;duration.value=s.steps[selected].seconds
  duration.disabled=!P.timed(s.steps[selected].key)
  duration.onchange=()=>{
   s.steps[selected].seconds=Math.min(3600,Math.max(0,Math.round(Number(duration.value)||0)))
   publish(false)
  }
  make(config,'p','Giostra, Sorteggio e Finale richiedono l’ingresso manuale. I giochi usano il proprio timer.')
  Passage.edit(config,s.steps[selected],()=>{
   notice='Passaggio aggiornato · '+label(s.steps[selected])
   publish(false)
  })
  el('p',notice||(!bridge.ready()?bridge.reason():''),'note').setAttribute('role','status')
  if(!remote){el('p','Apri la regia separata sul portatile. Il tabellone mostra solo le informazioni per la sala.');return}
  if(current==='lupi'){
   V.controls(panel,village,()=>({room,live}),value=>{
    if(current==='lupi'&&bridge.ready()){village=value;publish()}
   },make)
   return
  }
  const r=s.round,score=P.scores(s)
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
  if(current==='tombola'){
   StageArena.controls(panel,s.board,action,s.smorfia)
   updateBoard(panel)
  }else if(!openRound()&&current==='duello'){
   const setup=el('section');setup.className='evoConfig'
   const input=make(make(setup,'label','Prova in sala'),'input',undefined,'duelPrompt')
   input.type='text';input.maxLength=80;input.value=evo.duel[0]
   const row=make(setup,'div',undefined,'showLine')
   const left=select(row,names,evo.duel[1],'duelLeft',()=>{})
   const right=select(row,names,evo.duel[2],'duelRight',()=>{})
   const save=make(row,'button','Salva duello','duelSave')
   save.onclick=()=>{
    try{commit({duel:[input.value.trim(),left.selectedIndex,right.selectedIndex]},'Duello pronto.')}
    catch(err){note(err.message)}
   }
   const start=btn(row,'round','Avvia duello · 30 s','duello')
   setup.oninput=()=>{start.disabled=true;note('Salva le modifiche prima di avviare il duello.')}
   make(setup,'p','Alla fine dei 30 secondi assegna il punto alla squadra vincitrice oppure scegli Parità.')
  }else if(!r||r.phase==='revealed'){
   const games=el('div',undefined,'showLine')
   select(games,s.questions.map((_,i)=>'Domanda '+(i+1)),question,'domanda',i=>{question=i;render(panel,remote)})
   btn(games,'round','Apri domanda '+(question+1)+' · Quiz 20 s','quiz')
   btn(games,'round','Voto · 20 s','poll')
   select(games,names,team,'squadra',i=>{team=i})
   btn(games,'round','Mimo · 30 s','mime')
   for(const [i,b] of [...games.querySelectorAll('button')].entries()){
    const key=['quiz','poll','mime'][i],match=key===current
    b.hidden=!available(key)
    b.toggleAttribute('data-for-air',match)
   }
   games.querySelector('[data-squadra]').hidden=!available('mime')
   games.querySelector('[data-domanda]').hidden=!['quiz','sfida','lampo'].some(available)
   if(liveGame(current)){
    for(const node of [...games.children].slice(current==='canzone'?0:1))node.hidden=true
    const caption={sfida:'Apri sfida · 20 s',lampo:'Apri Quiz lampo · 10 s',canzone:'Avvia canzone · 20 s'}
    const start=btn(games,'round',caption[current],current,!challenge())
    start.dataset.challenge=''
    el('p').className='arGuide'
    updateTeams(panel)
   }
   if(current==='canzone'){
    const setup=el('section',undefined,'songSetup');setup.className='evoConfig'
    make(setup,'strong',songReady?(clip?'File pronto · '+clip.name:'Sorgente pronta · Console DJ'):'Prepara il brano · Solo regia')
    const row=make(setup,'div');row.className='evoFields'
    const fields=[0,1,2].map(i=>{
     const f=make(make(row,'label','Titolo '+letter(i)),'input',undefined,'songTitle')
     f.type='text';f.maxLength=42;f.value=evo.song?.[i]||'';return f
    })
    const line=make(setup,'div',undefined,'showLine')
    const correct=select(line,['Corretta A','Corretta B','Corretta C'],evo.song?.[3]||0,'songCorrect',()=>{})
    const file=make(make(setup,'label','File locale · facoltativo'),'input',undefined,'songFile')
    file.type='file';file.accept='audio/*'
    const source=select(line,['Console DJ esterna','File sul PC'],clip?1:0,'songSource',i=>{file.hidden=!i})
    file.onchange=()=>{if(file.files[0])source.selectedIndex=1}
    make(setup,'p','Con un file, avvia il turno per ascoltare i primi 20 secondi. Con la console esterna fai partire tu la musica. Ricollega il file a ogni riapertura.')
    const save=make(setup,'button','Conferma brano','songSave')
    save.onclick=()=>{
     const media=source.selectedIndex?(file.files[0]||clip):null
     if(source.selectedIndex&&!media)return note('Scegli il file sul portatile.')
     const song=[...fields.map(f=>f.value.trim()),correct.selectedIndex]
     try{
      E.validate({...evo,song},s.history.length)
      if(openRound()||confirming)return
      clip=media;songReady=true;commit({song},'Brano pronto. Controlla il volume Musica.')
     }catch(err){note(err.message)}
    }
    setup.oninput=()=>{songReady=false;updateTeams(panel)}
   }else{
   const details=el('details');details.dataset.advanced=''
   make(details,'summary','Prepara la domanda '+(question+1)+' · solo regia')
   const fields=s.questions[question].slice(0,4).map((text,i)=>{
    const label=make(details,'label',i?letter(i-1):'Domanda')
    const field=make(label,'input');field.maxLength=i?42:120;field.value=text
    return field
   })
   const correct=select(details,['Corretta A','Corretta B','Corretta C'],s.questions[question][4],'corretta',()=>{})
   const apply=make(details,'button','Salva domanda')
   apply.onclick=()=>{
    const values=fields.map(f=>f.value.trim())
    if(values.some(v=>!v)||new Set(values.slice(1)).size!==3)return note('Completa il testo e inserisci tre risposte diverse.')
    s.questions[question]=[...values,correct.selectedIndex];notice='Domanda salvata.';publish()
   }
   }
  }else{
   el('strong',r.prompt+' · '+({open:'Risposte aperte',paused:'Pausa',closed:'Risposte chiuse'})[r.phase])
   if(r.kind==='mime')el('p','Solo per il mimo · '+words[s.history.filter(x=>x.kind==='mime').length%words.length])
   if(r.kind==='duello'){
    el('p',r.choices.join('  /  ')+(r.phase==='closed'?' · Scegli il risultato, poi premi Mostra esito.':' · Attendi lo zero o chiudi il turno.'))
    if(r.phase==='closed'){
     const verdict=el('div',undefined,'showLine')
     ;[...r.choices,'Parità'].forEach((n,i)=>btn(verdict,'judge',n,i).setAttribute('aria-pressed',String(r.judge===i)))
    }
   }else if(liveGame(r.kind)){
    el('p',!linked()&&!r.sealed?'Stanza scollegata. Annulla il turno e apri una nuova sfida.':r.sealed?
     names.map((name,i)=>name+' · '+(r.answers[i]===null?'Astenuta':letter(r.answers[i]))).join('   /   '):
     r.phase==='closed'?'Attendo il conteggio…':r.kind==='lampo'?
     'Vale la prima risposta di ogni squadra. La più veloce tra quelle corrette vale 2 punti, le altre corrette 1.':
     'I telefoni votano per la propria squadra. Un punto per la scelta corretta.').className='arGuide'
   }else names.forEach((name,i)=>{
    if(r.kind==='mime'&&i!==r.team)return
    const row=el('div',undefined,'showLine');make(row,'b',name)
    r.choices.forEach((choice,j)=>{
     const key=r.answers[i]
     const b=btn(row,'answer',letter(j)+' · '+choice,{team:i,choice:j},r.phase!=='open'||key!==null)
     b.setAttribute('aria-pressed',String(key===j))
    })
    btn(row,'answer','Annulla risposta',{team:i,choice:null},r.phase!=='open'||r.answers[i]===null)
   })
   const bar=el('div',undefined,'showLine')
   if(r.phase==='open')btn(bar,'pause','Pausa')
   if(r.phase==='paused')btn(bar,'resume','Riprendi turno',null,!linked())
   if(r.phase!=='closed')btn(bar,'close','Chiudi risposte')
   else {
    if(current!==r.kind)btn(bar,'return-round','Riprendi tabellone')
    btn(bar,'reveal','Mostra esito',null,!canReveal())
    btn(bar,'backup','Backup del turno')
   }
   btn(bar,'cancel','Annulla turno')
  }
  if(!openRound())E.settings(panel,s,evo,make,commit)
  const history=el('details',undefined,'history');history.dataset.advanced=''
  make(history,'summary','Storico · '+s.history.length+' turni')
  s.history.forEach((item,i)=>make(history,'p',(i+1)+'. '+item.prompt+' · '+(item.kind==='duello'?(item.choices[item.judge]||'Parità'):item.answers.map((a,j)=>names[j]+' '+(a===null?'—':letter(a))).join(' / '))))
 }
 function suspend(){if(!current&&!auto)return;off()}
 window.addEventListener('pagehide',suspend)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
 setInterval(tick,250)
 function lockedGame(k){
  return current===k||openRound()&&s.round.kind===k||k==='lupi'&&village&&village.phase!=='end'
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
  StageArena.mode(card,s.smorfia,action,'tombolaMode')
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
    detail:r?'Turno conservato · '+seconds(r.left):key==='quiz'?'Domanda '+(question+1)+' · '+s.questions[question][0]:
     key==='mime'?'Squadra '+names[team]+' · 30 s':key==='poll'?(bridge.livePoll?.()?.prompt||'Ola o Mani in alto')+' · 20 s':
     key==='podium'?names.map((t,i)=>t+' '+score[i]).join('   ·   '):'',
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
  get village(){return current==='lupi'&&room&&village?.room===room?V.packet(village):null},
  get board(){return current==='tombola'?(s.smorfia?{...s.board,smorfia:true}:s.board):null},
  get audience(){
   const r=s.round
   if(!r||!linked()||!['quiz','poll'].includes(r.kind)&&!liveGame(r.kind)||r.phase==='revealed'&&r.kind!==current)return null
   const left=r.phase==='open'?Math.max(0,Math.min(r.left,Math.ceil(until-time()))):r.phase==='paused'?r.left:0
   const view={turn:liveTurn,kind:r.kind,phase:r.phase,left,prompt:r.prompt,options:r.choices}
   if(r.phase==='revealed'&&r.kind!=='poll')view.correct=r.correct
   if(liveGame(r.kind)&&r.phase==='revealed'){view.scores=P.scores(s);view.answers=r.answers}
   if(r.kind==='lampo'&&r.phase==='revealed')view.bonus=E.points(r).indexOf(2)
   return view
  },
  unbind(box){if(box)panels.delete(box.querySelector('[data-pane=show]'));suspend()},
  get state(){
   const r=s.round,next=s.steps[nextAt()]?.key
   return {teams:names,duel:r?.kind==='duello'?[r.team,r.other]:null,canDraw:canDraw(),linked:linked(),canChallenge:challenge(),canReveal:canReveal(),
    boardHint:current==='tombola'?'Estratti '+s.board.drawn.length+' / 90 · Ultimo '+(s.board.drawn.at(-1)||'—')+(s.smorfia&&s.board.drawn.length?' · '+StageSmorfia.name(s.board.drawn.at(-1)):''):'',
    key:current,label:P.labels[current],saving:confirming,privateName:onStep?.name||'',privateNext:next?label(s.steps[nextAt()]):'',next,nextLabel:P.labels[next],epoch,
    phase:r?.phase||'',kind:r?.kind,team:r?.team,question,answers:r?.answers,left:r?.left,canRun:bridge.ready()&&!confirming}
  },
  command(id){
   if(/^pick[012][012x]$/.test(id))action('answer',{team:+id[4],choice:id[5]==='x'?null:+id[5]})
   else if(['next','slides','pause','resume','close','reveal','draw'].includes(id))action(id)
   else if(/^judge[012]$/.test(id))action('judge',+id.at(-1))
   else if((liveGame(id)||id==='duello')&&current===id||id==='quiz'||id==='poll'&&current==='poll'||id==='mime'&&current==='mime')action('round',id)
  },
  suspend,get confirming(){return confirming},get active(){return !!current},get cover(){return !screen.hidden}}
}
