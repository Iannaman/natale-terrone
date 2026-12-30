import { StageVillage } from './runtime-services.js'
/* Private DOM only. Keep the narrator's selections across desk redraws, never in the saved event. */
export const VillageDesk=(()=>{
 const V=StageVillage
 const drafts=new WeakMap()
 const seatsFor=(live,count)=>(live?.onlineSeats||[]).slice().sort((a,b)=>a-b).slice(0,count)
 function update(panel,v,live,room){
  const status=panel.querySelector('[data-village-status]')
  if(!status)return
  const play=panel.querySelector('[data-village-live]')
  if(play){
   const count=Number(panel.querySelector('[data-village-count]').value)
   const seats=seatsFor(live,count)
   play.disabled=!room||seats.length<count||!!live?.reconnecting
   const label='Con telefoni · '+(live?.onlineSeats?.length||0)+' online'
   if(play.textContent!==label)play.textContent=label
   const text=live?.reconnecting?'Riconnessione in corso.':!live?'Per usare i telefoni apri Pubblico.':
    seats.length<count?'In attesa di altri '+(count-seats.length)+' giocatori.':
    'Telefoni in ordine di elenco · posti '+seats.join(', ')+'. Gli altri restano spettatori.'
   if(status.textContent!==text)status.textContent=text
   return
  }
  if(!v)return
  const linked=v.room&&v.room===room
  const ack=live?.village
  const synced=linked&&!live?.reconnecting&&ack?.id===v.id&&ack.step===v.step
  const next=panel.querySelector('[data-village-next]')
  next.disabled=!!(v.sealed||linked&&!synced)
  const total=V.actors(v).length
  const message=linked?(!synced?'Attendo il collegamento con il pubblico…':v.sealed?'Raccolgo le ultime scelte…':
   total?'Risposte ricevute · '+ack.count+' / '+total:'Telefoni collegati'):
   'Modalità narratore · Raccogli le scelte a voce o a gesti.'
  if(status.textContent!==message)status.textContent=message
 }
 function controls(panel,v,api,make){
  const {config,context,save,change,ready}=api
  const root=make(panel,'section',undefined,'villageDesk')
  const ask=text=>panel.ownerDocument.defaultView.confirm(text)
  const button=(name,prop,fn,parent=root)=>{
   const b=make(parent,'button',name,prop)
   b.type='button'
   b.onclick=()=>{if(b.isConnected&&ready())fn()}
   return b
  }
  function check(parent,text,prop,value,callback){
   const label=make(parent,'label')
   const box=make(label,'input',undefined,prop)
   box.type='checkbox';box.checked=value
   box.onchange=()=>callback(box.checked)
   make(label,'span',text)
   return box
  }
  const refresh=()=>{const {live,room}=context();update(panel,v,live,room)}
  make(root,'strong','Lupi del Borgo · '+(v?V.phases[v.phase]:'Prepara la partita'))
  make(root,'p',undefined,'villageStatus').setAttribute('role','status')
  const sound=make(root,'div',undefined,'showLine')
  check(sound,'Musica delle fasi','villageMusic',config.music,on=>{
   config.music=on;save()
  })
  button('Riproduci musica','villageRetry',api.retry,sound).hidden=!api.blocked()
  if(v){
   const label=p=>'Posto '+p.seat+(p.name?' · '+p.name:'')
   const detail=make(root,'details')
   make(detail,'summary','Solo narratore · mostra i ruoli e gli indizi')
   for(const p of v.players)make(detail,'p',label(p)+' · '+V.roles[p.role]+(p.alive?'':' · fuori')+(p.clue?' — '+p.clue:''))
   if(v.outcome)make(root,'strong',v.outcome)
   if(v.phase!=='end'){
    make(root,'p',V.prompts[v.phase])
    const choices=make(root,'div',undefined,'villageChoices')
    if(drafts.get(v)?.step!==v.step)drafts.set(v,{step:v.step,votes:{}})
    const {votes}=drafts.get(v)
    if(!v.room)for(const p of V.actors(v)){
     const verb=v.phase==='night'?({guard:' protegge',seer:' osserva',wolf:' attacca'})[p.role]:' vota'
     const field=make(choices,'label',label(p)+verb)
     const select=make(field,'select')
     make(select,'option','Passa').value=''
     for(const t of V.targets(v,p))make(select,'option',label(t)).value=t.seat
     select.value=votes[p.seat]||''
     select.onchange=()=>{if(select.value)votes[p.seat]=Number(select.value);else delete votes[p.seat]}
    }
    const next={deal:'Inizia la notte',night:'Annuncia il risveglio',talk:'Apri il consiglio',vote:'Chiudi il voto'}
    button(next[v.phase],'villageNext',()=>{
     const {live,room}=context()
     if(v.sealed||v.room&&v.room!==room)return
     const received=v.room?live?.village?.count:Object.keys(votes).length
     if(received<V.actors(v).length&&!ask('Mancano alcune scelte. Contarle come astensioni?'))return
     if(v.room&&V.actors(v).length)v.sealed=true
     else V.advance(v,votes)
     change(v)
    })
    if(v.room)button('Continua senza telefoni','villageManual',()=>{
     if(ask('Raccogliere di nuovo a voce le scelte di questa fase?')){v.room=null;v.sealed=false;change(v)}
    })
    button('Interrompi partita','villageStop',()=>{if(ask('Chiudere la partita e cancellare i ruoli?'))change(null)})
    refresh()
    return
   }
  }
  const line=make(root,'div',undefined,'showLine')
  const count=make(make(line,'label','Numero giocatori '),'select',undefined,'villageCount')
  for(let i=5;i<=20;i++)make(count,'option',i)
  count.value=config.count
  const minus=button('−1','villageLess',()=>resize(-1),line)
  const plus=button('+1','villageMore',()=>resize(1),line)
  const roster=make(root,'div',undefined,'villageNames')
  const info=make(root,'p')
  for(const [role,help] of Object.entries(V.extras)){
   check(root,V.roles[role]+' · '+help,'villageRole',config.roles.includes(role),on=>{
    config.roles=on?[...config.roles,role]:config.roles.filter(r=>r!==role)
    changed()
   }).dataset.villageRole=role
  }
  const message=make(root,'p',undefined,'villageSaved')
  message.setAttribute('role','status')
  function changed(){
   info.textContent=(config.count<8?'1 lupo':Math.floor(config.count/4)+' lupi')+' · 1 custode · '+(config.count-1-Math.floor(config.count/4)-config.roles.length)+' paesani. Ruoli facoltativi'
   message.textContent='Modifiche da salvare. Avviare la partita salva anche l’elenco.'
  }
  button('Salva giocatori','villageSave',async()=>{
   message.textContent='Salvataggio…'
   const saved=await save()
   if(message.textContent==='Salvataggio…')message.textContent=saved?'Giocatori salvati nella serata.':'Salvataggio non riuscito. Riprova.'
  })
  function launch(game){
   game.players.forEach((p,i)=>{p.name=config.names[i].trim()})
   change(game)
  }
  button('Senza telefoni','villageStart',()=>launch(V.start(config.names.map((_,i)=>i+1),null,config.roles)))
  button('Con telefoni','villageLive',()=>{
   const {live,room}=context(),seats=seatsFor(live,config.count)
   if(room&&seats.length===config.count&&!live.reconnecting)launch(V.start(seats,room,config.roles))
  })
  make(root,'p','I nomi restano nella serata e nel backup. Comunica i ruoli in privato. Il borgo vince se elimina tutti i lupi. I lupi vincono se raggiungono la parità. Ruoli e voti si perdono alla chiusura della pagina.')
  const recovery=make(root,'details',undefined,'villageRecovery')
  make(recovery,'summary','Riprendi da appunti del narratore')
  make(recovery,'p','Seleziona sopra il numero di giocatori e i ruoli facoltativi originari. Riporta i posti, i ruoli e chi è ancora in gioco. La fase riparte senza telefoni, indizi o voti precedenti.')
  const phase=make(make(recovery,'label','Fase'),'select',undefined,'restorePhase')
  for(const key of ['night','talk','vote'])make(phase,'option',V.phases[key]).value=key
  const round=make(make(recovery,'label','Turno'),'input',undefined,'restoreRound')
  round.type='number';round.min=1;round.max=99;round.value=1
  const records=make(recovery,'div')
  const error=make(recovery,'p')
  button('Riprendi come narratore','villageRestore',()=>{
   const players=Array.from(records.children,row=>({
    seat:Number(row.querySelector('[data-restore-seat]').value),role:row.querySelector('select').value,alive:row.querySelector('[type=checkbox]').checked
   }))
   try{launch(V.restore(config,players,phase.value,Number(round.value)))}
   catch(e){error.textContent=e.message}
  },recovery)
  function resize(delta=0){
   const n=config.count=Number(count.value)+delta
   count.value=n;minus.disabled=n===5;plus.disabled=n===20
   while(config.names.length<n)config.names.push('')
   config.names.length=n
   while(roster.childElementCount>n){roster.lastChild.remove();records.lastChild.remove()}
   for(let i=roster.childElementCount;i<n;i++){
    const name=make(make(roster,'label','Posto '+(i+1)),'input',undefined,'playerName')
    name.dataset.playerName=i;name.maxLength=32;name.value=config.names[i];name.placeholder='Nome facoltativo'
    const row=make(records,'div',undefined,'showLine')
    const who=make(row,'span',name.value||'Giocatore '+(i+1))
    name.oninput=()=>{
     config.names[i]=name.value.replace(/[\p{C}]/gu,' ')
     who.textContent=name.value||'Giocatore '+(i+1)
     changed()
    }
    const seat=make(make(row,'label','Posto'),'input',undefined,'restoreSeat')
    seat.type='number';seat.min=1;seat.max=60;seat.value=i+1
    const role=make(make(row,'label','Ruolo'),'select',undefined,'restoreRole')
    for(const [key,label] of Object.entries(V.roles))make(role,'option',label).value=key
    role.value='local'
    check(row,'In gioco','restoreAlive',true,()=>{})
   }
   changed();refresh()
  }
  count.onchange=()=>resize()
  resize()
  message.textContent='Salva l’elenco per ritrovarlo alla riapertura.'
 }
 return {controls,update}
})()
