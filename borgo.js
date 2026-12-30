/* Private session, deliberately outside the event record, phone preview and backups. */
export const StageVillage=(()=>{
 const roles={wolf:'Lupo',guard:'Custode',local:'Paesano',seer:'Veggente',medium:'Medium',mayor:'Sindaco'}
 const extras={seer:'scopre di notte se un altro giocatore è un lupo',medium:'scopre il ruolo di chi esce al consiglio',mayor:'il suo voto al consiglio vale doppio'}
 const required=(condition,message)=>{if(!condition)throw Error(message)}
 function checkExtras(roles){
  required(Array.isArray(roles)&&roles.every(r=>typeof r==='string'&&Object.hasOwn(extras,r))&&
   new Set(roles).size===roles.length,'Ruoli aggiuntivi non validi.')
 }
 function setup(data={count:5,names:Array(5).fill(''),roles:[],music:true}){
  const {count,names,roles,music}=data||{}
  required(Number.isInteger(count)&&count>=5&&count<=20&&Array.isArray(names)&&names.length===count&&
   names.every(n=>typeof n==='string'&&n.length<=32&&!/[\p{C}]/u.test(n))&&typeof music==='boolean','Elenco dei giocatori non valido.')
  checkExtras(roles)
  return {count,names:names.map(n=>n.trim()),roles:roles.slice(),music}
 }
 const phases={deal:'Ruoli segreti',night:'Notte',talk:'Discussione',vote:'Consiglio',end:'Partita conclusa'}
 const prompts={
  deal:'Controllate il ruolo in segreto. Di notte i lupi scelgono una vittima e il custode protegge un posto.',
  night:'Silenzio nel borgo. Chi ha un incarico notturno scelga in segreto.',
  talk:'Chi si nasconde tra i paesani? Discutete prima del voto.',
  vote:'Chi è ancora in gioco vota un altro posto. In parità nessuno esce.',
  end:'Grazie per aver giocato!'
 }
 function deck(count,extra){
  const wolves=Math.floor(count/4)
  return ['guard',...Array(wolves).fill('wolf'),...extra,...Array(count-1-wolves-extra.length).fill('local')]
 }
 function checkSeats(seats){
  if(!Array.isArray(seats)||seats.length<5||seats.length>20||new Set(seats).size!==seats.length)throw Error('Servono da 5 a 20 posti distinti.')
  required(seats.every(n=>Number.isInteger(n)&&n>=1&&n<=60),'Controlla i numeri dei posti.')
 }
 function session(players,room=null,phase='deal',round=1){
  return {id:crypto.randomUUID(),room,step:0,round,phase,outcome:'',sealed:false,players}
 }
 function start(seats,room=null,extra=[]){
  checkSeats(seats)
  checkExtras(extra)
  const cards=deck(seats.length,extra)
  for(let i=cards.length;i>1;i--){
   let n
   do{n=crypto.getRandomValues(new Uint8Array(1))[0]}while(n>=256-256%i)
   const j=n%i
   ;[cards[j],cards[i-1]]=[cards[i-1],cards[j]]
  }
  return session(seats.map((seat,i)=>({seat,role:cards[i],alive:true})),room)
 }
 // Restore from the narrator's own notes, without storing secret assignments.
 function restore(config,players,phase,round){
  const {count,roles:extra}=setup(config)
  required(['night','talk','vote'].includes(phase)&&Number.isInteger(round)&&round>=1&&round<=99,'Controlla fase e turno.')
  required(Array.isArray(players)&&players.length===count&&players.every(p=>typeof p?.alive==='boolean'&&typeof p.role==='string'&&Object.hasOwn(roles,p.role))&&
    players.map(p=>p.role).sort().join()===deck(count,extra).sort().join(),'Controlla il numero di lupi e i ruoli selezionati.')
  const alive=players.filter(p=>p.alive),wolves=alive.filter(p=>p.role==='wolf').length
  required(wolves&&wolves*2<alive.length,'La partita risulta già conclusa. Controlla chi è ancora in gioco.')
  checkSeats(players.map(p=>p.seat))
  return session(players.map(({seat,role,alive})=>({seat,role,alive})),null,phase,round)
 }
 function targets(v,p){
  if(!p.alive)return []
  const alive=v.players.filter(t=>t.alive)
  if(v.phase==='vote')return alive.filter(t=>t!==p)
  if(v.phase!=='night')return []
  if(p.role==='seer')return alive.filter(t=>t!==p)
  if(p.role==='wolf')return alive.filter(t=>t.role!=='wolf')
  return p.role==='guard'?alive:[]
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
   else if(night&&p.role==='seer'){
    const wolf=v.players.find(t=>t.seat===choice).role==='wolf'
    p.clue='Notte '+v.round+' · Posto '+choice+(wolf?' è un lupo':' non è un lupo')
   }else counts.set(choice,(counts.get(choice)||0)+(p.role==='mayor'?2:1))
  }
  const [first,second]=[...counts].sort((a,b)=>b[1]-a[1])
  const out=first&&first[1]!==second?.[1]&&safe!==first[0]?v.players.find(t=>t.seat===first[0]):null
  if(out){
   out.alive=false
   const medium=v.players.find(p=>p.alive&&p.role==='medium')
   if(!night&&medium)medium.clue='Consiglio '+v.round+' · Posto '+out.seat+' era '+roles[out.role]
  }
  v.outcome=out?'Esce il posto '+out.seat:night?'Il borgo si risveglia al completo':'Nessuna esclusione dal consiglio'
  const alive=v.players.filter(p=>p.alive),wolves=alive.filter(p=>p.role==='wolf').length
  v.phase=night?'talk':'night'
  if(!wolves||wolves*2>=alive.length){
   v.phase='end';v.outcome+=' · '+(wolves?'Vincono i lupi':'Vince il borgo')
  }else if(!night)v.round++
 }
 function packet(v){
  const {id,step,phase,sealed}=v
  const clues=v.players.filter(p=>p.alive&&p.clue).map(p=>[p.seat,p.clue])
  return {id,step,phase,sealed,...(clues.length?{clues}:{}),players:v.players.map(p=>[p.seat,p.role,p.alive])}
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
 return {start,restore,setup,roles,extras,phases,prompts,advance,targets,actors,packet,projection}
})()
