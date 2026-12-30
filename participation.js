/* Local protocol prototype. A future transport must authenticate each seat,
   bind its ID outside the message body and expose only live.submit/view. */
export const StageParticipation=(()=>{
 const version=1
 const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)
 function requireValid(ok){if(!ok)throw Error('Configurazione del turno non valida.')}
 function create(room,now=()=>performance.now()){
  requireValid(valid(room))
  const seats=new Map(),scores=new Map()
  let phase='idle',round=0,options=[],votes=new Map(),deadline=0,left=0
  function tick(){
   if(phase==='open'&&now()>=deadline){phase='closed';left=0}
   return phase
  }
  function register(seat,team=seat){
   requireValid(['idle','revealed'].includes(tick())&&valid(seat)&&valid(team)&&!seats.has(seat))
   seats.set(seat,team)
   if(!scores.has(team))scores.set(team,0)
  }
  function open(choices,durationMs){
   requireValid(['idle','revealed'].includes(tick())&&seats.size&&Array.isArray(choices)
    &&choices.length>=2&&choices.length<=12&&Array.from(choices).every(valid)
    &&new Set(choices).size===choices.length&&Number.isSafeInteger(durationMs)&&durationMs>0&&durationMs<=3600000)
   options=[...choices];round++;votes=new Map();phase='open';deadline=now()+durationMs
   return round
  }
  function submit(seat,message){
   if(tick()!=='open'||!seats.has(seat)||!message||message.version!==version
    ||message.room!==room||message.round!==round||message.type!=='answer'
    ||!options.includes(message.choice)||Object.keys(message).length!==5)return 'rejected'
   if(votes.has(seat))return votes.get(seat)===message.choice?'duplicate':'rejected'
   votes.set(seat,message.choice)
   return 'accepted'
  }
  function pause(){
   if(tick()!=='open')return false
   left=Math.max(0,deadline-now());phase='paused';return true
  }
  function resume(){
   if(phase!=='paused')return false
   deadline=now()+left;phase='open';return true
  }
  function close(){
   if(!['open','paused'].includes(tick()))return false
   phase='closed';left=0;return true
  }
  // With no correct answer Arena acts as a poll. Only the operator can reveal.
  function reveal(correct){
   requireValid(tick()==='closed'&&(correct===undefined||options.includes(correct)))
   for(const [seat,choice] of votes)if(correct===choice){
    const team=seats.get(seat)
    scores.set(team,scores.get(team)+1)
   }
   phase='revealed'
   return view()
  }
  function view(){
   tick()
   const remainingMs=phase==='open'?Math.max(0,Math.ceil(deadline-now())):phase==='paused'?Math.ceil(left):0
   const result={version,room,round,phase,options:[...options],remainingMs}
   if(phase==='revealed'){
    const counts=new Map(options.map(id=>[id,0]))
    for(const choice of votes.values())counts.set(choice,counts.get(choice)+1)
    result.counts=Object.fromEntries(counts)
   }
   return result
  }
  const live=Object.freeze({view,submit})
  const arena=Object.freeze({register,open,pause,resume,close,reveal,
   status:()=>({...view(),registered:seats.size,answered:votes.size,scores:Object.fromEntries(scores)})})
  return Object.freeze({live,arena})
 }
 return Object.freeze({version,create})
})()
