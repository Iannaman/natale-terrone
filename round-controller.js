/* One monotonic clock per performance. Session.confirmRound is the sole commit
   path for scores. A lost Live room cannot supply results to a later room. */
window.RoundController=(show,clock=()=>performance.now())=>{
 const online=StageEvolution.online
 let deadline=0,sequence=1,owner=null
 const active=()=>!!show.round&&show.round.phase!=='revealed'
 const linked=room=>!online(show.round?.kind)||!!room&&room===owner
 const ready=()=>{
  const r=show.round
  if(!r||r.phase!=='closed')return false
  if(r.kind==='duello')return r.judge!==undefined
  return !online(r.kind)||r.sealed===true
 }
 if(show.round?.phase==='open')show.round.phase=show.round.left?'paused':'closed'
 function remaining(){
  const r=show.round
  return r?.phase==='open'?Math.max(0,Math.min(r.left,Math.ceil(deadline-clock()))):r?.phase==='paused'?r.left:0
 }
 function tick(){
  const r=show.round
  if(r?.phase!=='open')return false
  r.left=remaining()
  if(r.left)return false
  r.phase='closed'
  return true
 }
 function pause(){
  if(!tick()&&show.round?.phase==='open')show.round.phase='paused'
 }
 function start(kind,question,team,room,poll){
  if(online(kind)&&!room)throw Error('Apri Pubblico prima di iniziare.')
  StagePlan.start(show,kind,question,team)
  const r=show.round
  if(kind==='poll'&&poll){r.prompt=poll.prompt;r.choices=poll.options.slice()}
  sequence++
  owner=online(kind)?room:null
  deadline=clock()+r.left
 }
 function move(id,value,room){
  const r=show.round
  if(!active())return false
  // Check again on input. A suspended tab may not have run its interval yet.
  if(tick()&&id!=='cancel')return true
  switch(id){
   case 'answer':
    if(r.phase!=='open')return false
    StagePlan.answer(show,value.team,value.choice)
    break
   case 'pause':
    if(r.phase!=='open')return false
    pause()
    break
   case 'resume':
    if(r.phase!=='paused'||!linked(room))return false
    deadline=clock()+r.left;r.phase=r.left?'open':'closed'
    break
   case 'close':
    if(!['open','paused'].includes(r.phase))return false
    r.phase='closed';r.left=0
    break
   case 'judge':
    if(r.kind!=='duello'||r.phase!=='closed'||![0,1,2].includes(value))return false
    r.judge=value
    break
   case 'cancel':show.round=null;owner=null;break
   default:return false
  }
  return true
 }
 function seal(data,room){
  const r=show.round
  if(!online(r?.kind)||!linked(room)||r.phase!=='closed'||r.sealed||data?.reconnecting||
     data?.turn!==sequence||!Array.isArray(data.answers))return false
  const next={...r,answers:data.answers.slice(),sealed:true}
  if(r.kind==='lampo')next.order=data.order?.slice()
  // Validate before changing the pending turn, including the first-response order.
  StagePlan.checkRound(next,false)
  Object.assign(r,next)
  return true
 }
 function audience(current,room){
  const r=show.round
  if(!r||!linked(room)||!['quiz','poll'].includes(r.kind)&&!online(r.kind)||r.phase==='revealed'&&r.kind!==current)return null
  const view={turn:sequence,kind:r.kind,phase:r.phase,left:remaining(),prompt:r.prompt,options:r.choices}
  if(r.phase==='revealed'&&r.kind!=='poll')view.correct=r.correct
  if(online(r.kind)&&r.phase==='revealed'){view.scores=StagePlan.scores(show);view.answers=r.answers}
  if(r.kind==='lampo'&&r.phase==='revealed')view.bonus=StageEvolution.points(r).indexOf(2)
  return view
 }
 return {active,linked,ready,tick,pause,start,move,seal,audience,remaining}
}
