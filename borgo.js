/* Private session, deliberately outside the event record, phone preview and backups. */
window.StageVillage=(()=>{
 const roles={wolf:'Lupo',guard:'Custode',local:'Paesano'}
 const phases={deal:'Ruoli segreti',night:'Notte',talk:'Discussione',vote:'Consiglio',end:'Partita conclusa'}
 const prompts={
  deal:'Controllate il ruolo in segreto. Di notte i lupi scelgono una vittima e il custode protegge un posto.',
  night:'Silenzio nel borgo. Lupi e custode, fate la vostra scelta in segreto.',
  talk:'Chi si nasconde tra i paesani? Discutete prima del voto.',
  vote:'Chi è ancora in gioco vota un altro posto. In parità nessuno esce.',
  end:'Grazie per aver giocato!'
 }
 function start(seats,room=null){
  if(seats.length<5||seats.length>20||new Set(seats).size!==seats.length)throw Error('Servono da 5 a 20 posti distinti.')
  const cards=seats.map((_,i)=>!i?'guard':i<=Math.floor(seats.length/4)?'wolf':'local')
  for(let i=cards.length;i>1;i--){
   let n
   do{n=crypto.getRandomValues(new Uint8Array(1))[0]}while(n>=256-256%i)
   const j=n%i
   ;[cards[j],cards[i-1]]=[cards[i-1],cards[j]]
  }
  return {id:crypto.randomUUID(),room,step:0,round:1,phase:'deal',outcome:'',sealed:false,
   players:seats.map((seat,i)=>({seat,role:cards[i],alive:true}))}
 }
 function targets(v,p){
  if(!p.alive)return []
  const alive=v.players.filter(t=>t.alive)
  if(v.phase==='vote')return alive.filter(t=>t!==p)
  if(v.phase!=='night'||p.role==='local')return []
  return p.role==='guard'?alive:alive.filter(t=>t.role!=='wolf')
 }
 const actors=v=>v.players.filter(p=>targets(v,p).length)
 function advance(v,votes={}){
  if(v.phase==='end')return
  v.sealed=false;v.step++
  if(v.phase==='deal'){v.phase='night';return}
  if(v.phase==='talk'){v.phase='vote';return}
  const night=v.phase==='night',counts=new Map()
  let safe
  for(const p of actors(v)){
   const choice=votes[p.seat]
   if(!targets(v,p).some(t=>t.seat===choice))continue
   if(night&&p.role==='guard')safe=choice
   else counts.set(choice,(counts.get(choice)||0)+1)
  }
  const [first,second]=[...counts].sort((a,b)=>b[1]-a[1])
  const out=first&&first[1]!==second?.[1]&&safe!==first[0]?v.players.find(t=>t.seat===first[0]):null
  if(out)out.alive=false
  v.outcome=out?'Esce il posto '+out.seat:night?'Il borgo si risveglia al completo':'Nessuna esclusione dal consiglio'
  const alive=v.players.filter(p=>p.alive),wolves=alive.filter(p=>p.role==='wolf').length
  v.phase=night?'talk':'night'
  if(!wolves||wolves*2>=alive.length){
   v.phase='end';v.outcome+=' · '+(wolves?'Vincono i lupi':'Vince il borgo')
  }else if(!night)v.round++
 }
 function packet(v){
  const {id,step,phase,sealed}=v
  return {id,step,phase,sealed,players:v.players.map(p=>[p.seat,p.role,p.alive])}
 }
 function projection(screen,v,make){
  const root=make(screen,'article',undefined,'village')
  make(root,'strong','LUPI DEL BORGO'+(v?'    ·    TURNO '+v.round:''))
  make(root,'h2',v?phases[v.phase]:'Il borgo si raduna')
  if(v?.outcome)make(root,'output',v.outcome)
  make(root,'p',v?prompts[v.phase]:'Da 5 a 20 giocatori. Prendete posto e attendete il narratore.')
  const list=make(root,'ol')
  for(const p of v?.players||[]){
   const chip=make(list,'li',p.seat)
   if(!p.alive){chip.className='out';chip.setAttribute('aria-label','Posto '+p.seat+' eliminato')}
  }
 }
 function update(panel,v,live,room){
  const status=panel.querySelector('[data-village-status]')
  if(!status)return
  const online=live?.onlineSeats?.length||0
  const play=panel.querySelector('[data-village-live]')
  if(play){
   play.disabled=online<5||online>20||!!live?.reconnecting
   const label='Con telefoni · '+online+' online'
   if(play.textContent!==label)play.textContent=label
  }
  if(!v||v.phase==='end')return
  const linked=v.room&&v.room===room
  const ack=live?.village
  const synced=linked&&!live.reconnecting&&ack?.id===v.id&&ack.step===v.step
  const next=panel.querySelector('[data-village-next]')
  next.disabled=!!(v.sealed||linked&&!synced)
  const message=linked?(!synced?'Attendo il collegamento con il pubblico…':v.sealed?'Raccolgo le ultime scelte…':
   actors(v).length?'Risposte ricevute · '+ack.count+' / '+actors(v).length:'Telefoni collegati'):
   'Modalità narratore · Raccogli le scelte a voce o a gesti.'
  if(status.textContent!==message)status.textContent=message
 }
 function controls(panel,v,context,change,make){
  const root=make(panel,'section',undefined,'villageDesk')
  const ask=text=>panel.ownerDocument.defaultView.confirm(text)
  const button=(name,prop,fn)=>{
   const b=make(root,'button',name,prop);b.type='button';b.onclick=fn;return b
  }
  make(root,'strong','Lupi del Borgo · '+(v?phases[v.phase]:'Prepara la partita'))
  make(root,'p',undefined,'villageStatus').setAttribute('role','status')
  if(!v||v.phase==='end'){
   make(root,'p','Da 5 a 20 giocatori. Con i telefoni, apri prima Pubblico e fai entrare tutti. Senza telefoni, assegna i numeri e comunica i ruoli in privato.')
   const field=make(root,'label','Posti in sala ')
   const count=make(field,'select',undefined,'villageCount')
   for(let i=5;i<=20;i++)make(count,'option',i)
   button('Senza telefoni','villageStart',()=>change(start(Array.from({length:Number(count.value)},(_,i)=>i+1))))
   button('Con telefoni','villageLive',()=>{
    const {live,room}=context(),seats=live?.onlineSeats
    if(room&&seats?.length>=5&&seats.length<=20&&!live.reconnecting)change(start(seats,room))
   })
   if(!v)make(root,'p','Si gioca fino a eliminare tutti i lupi o finché raggiungono la parità. La partita resta in memoria fino alla chiusura della pagina.')
  }
  if(v){
   const detail=make(root,'details')
   make(detail,'summary','Solo narratore · mostra i ruoli')
   for(const p of v.players)make(detail,'p','Posto '+p.seat+' · '+roles[p.role]+(p.alive?'':' · fuori'))
   if(v.phase!=='end'){
    make(root,'p',prompts[v.phase])
    const choices=new Map()
    if(!v.room)for(const p of actors(v)){
     const label=make(root,'label','Posto '+p.seat+(v.phase==='night'?(p.role==='guard'?' protegge ':' attacca '):' vota '))
     const select=make(label,'select')
     make(select,'option','Passa').value=''
     for(const t of targets(v,p))make(select,'option','Posto '+t.seat).value=t.seat
     choices.set(p.seat,select)
    }
    const next={deal:'Inizia la notte',night:'Annuncia il risveglio',talk:'Apri il consiglio',vote:'Chiudi il voto'}
    button(next[v.phase],'villageNext',()=>{
     const {live,room}=context()
     if(v.sealed||v.room&&v.room!==room)return
     const votes=Object.fromEntries([...choices].filter(([,s])=>s.value).map(([id,s])=>[id,Number(s.value)]))
     const received=v.room?live?.village?.count:Object.keys(votes).length
     if(received<actors(v).length&&!ask('Mancano alcune scelte. Contarle come astensioni?'))return
     if(v.room&&actors(v).length)v.sealed=true
     else advance(v,votes)
     change(v)
    })
    if(v.room)button('Continua senza telefoni','villageManual',()=>{
     if(ask('Raccogliere di nuovo a voce le scelte di questa fase?')){v.room=null;v.sealed=false;change(v)}
    })
    button('Interrompi partita','villageStop',()=>{if(ask('Chiudere la partita e cancellare i ruoli?'))change(null)})
   }
  }
  const {live,room}=context()
  update(panel,v,live,room)
 }
 return {start,advance,targets,actors,packet,projection,controls,update}
})()
