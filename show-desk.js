/* Private controls live in the detached desk. Only public text enters showScreen. */
window.createShowDesk=(session,bridge)=>{
 const label=Passage.label
 const P=StagePlan,screen=document.getElementById('showScreen')
 const s=session.row.show,panels=new Map()
 const letter=i=>'ABC'[i],game=P.game
 const time=()=>performance.now()
 let current='',since=0,until=0,auto=0,notice='',past=[],selected=Math.max(0,s.index)
 let onStep=null
 let live=null,room=null,playing=null
 const challenge=()=>!!live?.online&&!live.reconnecting
 const linked=()=>s.round?.kind!=='sfida'||!!room&&room===playing
 const canReveal=()=>s.round?.kind!=='sfida'||s.round.sealed===true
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
   'Online · '+P.teams.map((n,i)=>n+' '+live.teams[i]).join('   /   ')+' · Conta la risposta più scelta in ogni squadra. Parità o nessun voto = 0 punti.':
   'Apri Pubblico e fai entrare gli invitati. Ogni telefono riceve una squadra.'
 }
 function syncArena(data,key){
  const before=JSON.stringify([live?.teams,live?.board,live?.reconnecting])
  room=key;live=data
  const r=s.round
  if(r?.kind==='sfida'&&linked()&&r.phase==='closed'&&!r.sealed&&data?.turn===liveTurn&&data.answers){
   r.answers=data.answers.slice();r.sealed=true
   publish()
   return
  }
  if(before!==JSON.stringify([data?.teams,data?.board,data?.reconnecting])){
   for(const [panel,remote] of panels)if(remote){
    if(current==='tombola')updateBoard(panel)
    else if(panel.querySelector('[data-challenge]'))updateTeams(panel)
    else if(r?.kind==='sfida'&&r.phase!=='revealed')render(panel,remote)
   }
  }
 }
 let confirming=false,epoch=0,turnStep=s.steps[s.index],liveTurn=1
 const lastOf=kind=>s.history.findLast(r=>r.kind===kind)
 let question=((s.history.findLast(r=>['quiz','sfida'].includes(r.kind))?.number??-1)+1)%5,team=((lastOf('mime')?.team??-1)+1)%3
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
  if(current==='tombola'){StageArena.projection(screen,s.board);return}
  if(current==='podium'){
   make(screen,'h2','Classifica')
   const group=make(screen,'div')
   for(const i of [0,1,2].sort((a,b)=>score[b]-score[a])){
    const n=make(group,'span',P.teams[i]+'\n'+score[i]+' pt')
    if(score[i]===Math.max(...score))n.className='win'
   }
  }else if(!game(current)||!r){
   make(screen,'h2',current==='finale'?bridge.wishes():current==='moment'?bridge.moment():current==='welcome'?'Benvenuti!':P.labels[current])
  }else{
   const revealed=r.phase==='revealed'
   make(screen,'h2',r.prompt)
   const lines=make(screen,'div')
   r.choices.forEach((value,i)=>{
    const count=r.answers.filter(a=>a===i).length
    const option=make(lines,'span',letter(i)+'  '+value+(revealed&&r.kind==='poll'?'\nSquadre · '+count:''))
    if(revealed&&r.kind!=='poll'&&i===r.correct)option.className='win'
   })
   const n=r.answers.filter(a=>a!==null).length
   const info=revealed?(r.kind==='poll'?'Scelta alla regia':P.teams.map((t,i)=>t+' '+score[i]).join('   ·   ')):
     r.phase==='closed'?'Risposte chiuse':r.phase==='paused'?'Pausa':r.kind==='mime'?n+' / 1 risposte':'Squadre · '+n+' / 3 risposte'
   make(screen,'output',r.kind==='sfida'&&r.phase==='open'?'Rispondi sul telefono per la tua squadra':info)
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
  if(project)publicView()
  save()
  for(const [panel,remote] of panels)render(panel,remote)
  bridge.liveChanged?.()
 }
 function off(){
  onStep=null;auto=0;pauseRound();current='';since=0;past=[];publish();bridge.release()
 }
 // The cue, the live scene and the running-order cursor are separate.
 // A direct cut keeps Avanti anchored at the previous step, even for duplicates.
 function block(key){
  if(confirming)return 'Attendi il salvataggio del turno.'
  if(!bridge.ready())return bridge.reason()
  if((game(key)||key==='tombola')&&s.round&&s.round.kind!==key&&s.round.phase!=='revealed')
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
  if((game(key)||key==='tombola')&&s.round?.phase==='revealed')s.round=null
  publicView();bridge.sceneTo(current,step)
  if(step?.music==='file'&&!Passage.track(step))notice='Brano da ricollegare. Il passo prosegue senza sottofondo.'
  const delay=step?.seconds||0
  if(delay&&!game(current)&&!['backTree','finale','tombola'].includes(current)&&s.steps[index+1])auto=since+1000*delay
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
  if(auto&&now>=auto){auto=0;go(s.index+1,true)}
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
   if(['quiz','sfida'].includes(s.round.kind))question=(s.round.number+1)%5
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
   if(id==='skip')return go(selected+1)
   if(id==='next')return go(s.index+1)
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
    if(!Object.hasOwn(P.labels,value)||s.steps.length>=20)return
    s.steps.push({key:value,seconds:0});selected=s.steps.length-1
    notice='Aggiunta in posizione '+(selected+1)+' · '+P.labels[value]+'.'
    publish(false)
    return true
   }
   if(id==='duplicate'){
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
   if(id==='draw'||id==='new-board'){
    if(current!=='tombola'||!bridge.ready()||live?.reconnecting)return
    if(id==='new-board')s.board=StageArena.fresh()
    else if(canDraw())StageArena.draw(s.board)
    else return
    return publish()
   }
   if(id==='round'){
    if(value==='sfida'&&!challenge())return note('Apri Pubblico e attendi gli invitati.')
    if(!bridge.ready())return note(bridge.reason())
    if(s.round&&s.round.phase!=='revealed')return note('Chiudi e rivela il turno, o annullalo.')
    if(s.history.length>=500)return note('Storico completo.')
    if(current!==value){
     const idx=s.steps.findIndex(x=>x.key===value)
     if(!scene(value,idx,false,s.steps[idx]))return
    }
    turnStep=onStep
    P.start(s,value,question,team);until=time()+s.round.left;auto=0
    liveTurn++;playing=value==='sfida'?room:null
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
   if(id==='reveal')return confirmRound()
   if(id==='backup')return bridge.backup()
   if(id==='return-round'&&r)return restoreTurn(r)
   if(id==='cancel'&&r?.phase!=='revealed')s.round=null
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
  const next=s.steps[s.index+1]?.key
  make(header,'span',next?'Prossimo · '+label(s.steps[s.index+1])+(next==='slides'&&!bridge.photos()?' · nessuna foto':next==='hall'?' · microfono':''):'Fine scaletta')
  const bar=el('div',undefined,'showLine')
  select(bar,s.steps.map((item,i)=>(i+1)+' · '+label(item)+(item.seconds?' / '+item.seconds+' s':'')),selected,'momento',i=>{selected=i;render(panel,remote)})
  const inspect=btn(bar,'preview','Anteprima')
  inspect.onclick=()=>panel.closest('.console').previewStep(s.steps[selected])
  if(remote){
   btn(bar,'go','Mostra '+label(s.steps[selected]))
   btn(bar,'next',next?'Avanti · '+label(s.steps[s.index+1]):'Fine scaletta',null,!next)
   btn(bar,'skip','Salta a '+(s.steps[selected+1]?label(s.steps[selected+1]):'fine'),null,!s.steps[selected+1])
   btn(bar,'back','Scena precedente',null,!past.length)
   btn(bar,'slides',s.round?.phase==='open'?'Pausa e vai alle foto':'Torna alle foto')
   btn(bar,'off','Passa a regia libera',null,!current)
   if(auto)btn(bar,'manual','Ferma avanzamento')
  }else btn(bar,'detach','Separa regia e conduci')
  const list=el('div',undefined,'stepList')
  list.setAttribute('role','group');list.setAttribute('aria-label','Seleziona un passaggio senza cambiare la scena')
  s.steps.forEach((step,i)=>{
   const air=step===onStep,up=i===s.index+1
   const item=btn(list,'select',String(i+1).padStart(2,'0')+'  '+(step.star?'★ ':'')+label(step))
   item.setAttribute('aria-pressed',String(i===selected))
   if(step.name)make(item,'small',P.labels[step.key])
   if(air)item.setAttribute('aria-current','step')
   const caption=air?'In onda':up?'Prossima':i===selected?'Selezionata':''
   const detail=[caption,step.seconds&&!game(step.key)&&!['backTree','finale','tombola'].includes(step.key)?step.seconds+' s':''].filter(Boolean).join(' · ')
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
   if(!v.star)return
   const pin=make(pinList,'button',String(i+1).padStart(2,'0')+' · '+label(v))
   pin.type='button';pin.dataset.pin=String(i)
   pin.onclick=()=>owner.previewStep(v)
  })
  pins.hidden=!pinList.childElementCount
  const config=el('details');config.dataset.advanced='';config.open=!!wasOpen
  make(config,'summary','Modifica ordine e durate')
  const edit=make(config,'div',undefined,'showLine')
  btn(edit,'up','↑',null,!selected);btn(edit,'down','↓',null,!s.steps[selected+1])
  btn(edit,'duplicate','Duplica',null,s.steps.length>=20)
  btn(edit,'remove','Rimuovi',null,s.steps.length===1)
  const choices=Object.keys(P.labels)
  const add=select(edit,Object.values(P.labels),0,'aggiungi',()=>{})
  const append=btn(edit,'add','Aggiungi',null,s.steps.length>=20)
  append.onclick=()=>action('add',choices[add.selectedIndex])
  const durationLabel=make(edit,'label','Secondi · 0 manuale ')
  const duration=make(durationLabel,'input',undefined,'duration')
  duration.type='number';duration.min=0;duration.max=3600;duration.value=s.steps[selected].seconds
  duration.disabled=game(s.steps[selected].key)||['backTree','finale','tombola'].includes(s.steps[selected].key)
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
  const r=s.round,score=P.scores(s)
  const summary=el('div',undefined,'showLine')
  make(summary,'b','ARENA')
  P.teams.forEach((name,i)=>make(summary,'strong',name+' · '+score[i]))
  btn(summary,'podium','Podio')
  if(current==='tombola'){
   StageArena.controls(panel,s.board,action)
   updateBoard(panel)
  }else if(!r||r.phase==='revealed'){
   const games=el('div',undefined,'showLine')
   select(games,s.questions.map((_,i)=>'Domanda '+(i+1)),question,'domanda',i=>{question=i;render(panel,remote)})
   btn(games,'round','Apri domanda '+(question+1)+' · Quiz 20 s','quiz')
   btn(games,'round','Voto · 20 s','poll')
   select(games,P.teams,team,'squadra',i=>{team=i})
   btn(games,'round','Mimo · 30 s','mime')
   for(const [i,b] of [...games.querySelectorAll('button')].entries()){
    const match=['quiz','poll','mime'][i]===current
    b.toggleAttribute('data-for-air',match)
   }
   if(current==='sfida'){
    for(const node of [...games.children].slice(1))node.hidden=true
    const start=btn(games,'round','Apri sfida · 20 s','sfida',!challenge())
    start.dataset.challenge=''
    el('p').className='arGuide'
    updateTeams(panel)
   }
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
  }else{
   el('strong',r.prompt+' · '+({open:'Risposte aperte',paused:'Pausa',closed:'Risposte chiuse'})[r.phase])
   if(r.kind==='mime')el('p','Solo per il mimo · '+words[s.history.filter(x=>x.kind==='mime').length%words.length])
   if(r.kind==='sfida'){
    el('p',!linked()&&!r.sealed?'Stanza scollegata. Annulla il turno e apri una nuova sfida.':r.sealed?
     P.teams.map((name,i)=>name+' · '+(r.answers[i]===null?'Astenuta':letter(r.answers[i]))).join('   /   '):
     r.phase==='closed'?'Attendo il conteggio…':'I telefoni votano per la propria squadra. Un punto per la scelta corretta.').className='arGuide'
   }else P.teams.forEach((name,i)=>{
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
  const history=el('details',undefined,'history');history.dataset.advanced=''
  make(history,'summary','Storico · '+s.history.length+' turni')
  s.history.forEach((item,i)=>make(history,'p',(i+1)+'. '+item.prompt+' · '+item.answers.map((a,j)=>P.teams[j]+' '+(a===null?'—':letter(a))).join(' / ')))
 }
 function suspend(){if(!current&&!auto)return;off()}
 window.addEventListener('pagehide',suspend)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
 setInterval(tick,250)
 return {bind(box,remote){const panel=box.querySelector('[data-pane=show]');panels.set(panel,remote);render(panel,remote)},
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
     key==='mime'?'Squadra '+P.teams[team]+' · 30 s':key==='poll'?(bridge.livePoll?.()?.prompt||'Ola o Mani in alto')+' · 20 s':
     key==='podium'?P.teams.map((t,i)=>t+' '+score[i]).join('   ·   '):'',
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
  get board(){return current==='tombola'?s.board:null},
  get audience(){
   const r=s.round
   if(!r||!linked()||!['quiz','sfida','poll'].includes(r.kind)||r.phase==='revealed'&&r.kind!==current)return null
   const left=r.phase==='open'?Math.max(0,Math.min(r.left,Math.ceil(until-time()))):r.phase==='paused'?r.left:0
   const view={turn:liveTurn,kind:r.kind,phase:r.phase,left,prompt:r.prompt,options:r.choices}
   if(r.phase==='revealed'&&r.kind!=='poll')view.correct=r.correct
   if(r.kind==='sfida'&&r.phase==='revealed'){view.scores=P.scores(s);view.answers=r.answers}
   return view
  },
  unbind(box){if(box)panels.delete(box.querySelector('[data-pane=show]'));suspend()},
  get state(){
   const r=s.round,next=s.steps[s.index+1]?.key
   return {canDraw:canDraw(),linked:linked(),canChallenge:challenge(),canReveal:canReveal(),
    boardHint:current==='tombola'?'Estratti '+s.board.drawn.length+' / 90 · Ultimo '+(s.board.drawn.at(-1)||'—'):'',
    key:current,label:P.labels[current],saving:confirming,privateName:onStep?.name||'',privateNext:next?label(s.steps[s.index+1]):'',next,nextLabel:P.labels[next],epoch,
    phase:r?.phase||'',kind:r?.kind,team:r?.team,question,answers:r?.answers,left:r?.left,canRun:bridge.ready()&&!confirming}
  },
  command(id){
   if(/^pick[012][012x]$/.test(id))action('answer',{team:+id[4],choice:id[5]==='x'?null:+id[5]})
   else if(['next','slides','pause','resume','close','reveal','draw'].includes(id))action(id)
   else if(id==='sfida'&&current==='sfida'||id==='quiz'||id==='poll'&&current==='poll'||id==='mime'&&current==='mime')action('round',id)
  },
  suspend,get confirming(){return confirming},get active(){return !!current},get cover(){return !screen.hidden}}
}
