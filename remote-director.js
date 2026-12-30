/* A handset receives only the operational state. Never include a cue title,
   media file, question, role, private vote or recording in this envelope. */
export function createRemoteDirector({StageGames,StagePlan,StageProtocol}){
 function snapshot(desk,show,ctx){
  const s=desk.state,{phase}=s,allowed=[]
  const {automation,visible,canOperate,consent,capture,projecting,black,hall,muted,volume}=ctx
  const game=StageGames.get(s.key),turn=StageGames.get(s.kind)
  const can=s.canRun&&visible&&canOperate
  const media=consent&&capture&&projecting&&!desk.cover&&can&&ctx.storageReady
  const plan=show.steps.map(step=>[step.key,step.seconds,!!step.star])
  const active=['open','paused','closed'].includes(phase)
  if(automation==='ready')allowed.push('pauseAuto')
  if(!black)allowed.push(muted?'sound':'mute','softer','louder')
  if(can){
   if(desk.active)allowed.push('free')
   if(!projecting||desk.cover||hall)allowed.push('slides')
   if(!active){
    if(s.next&&!StagePlan.manual(s.next))allowed.push('next')
    plan.forEach(([key],i)=>{if(StagePlan.mobile.includes(key)&&desk.available(key))allowed.push('step'+i)})
    for(const key of StagePlan.mobile)if(key!==s.key&&desk.available(key))allowed.push('cue-'+key)
    if(game?.board){if(s.canDraw)allowed.push('draw')}
    else if(game?.online){if(s.canChallenge)allowed.push(s.key)}
    else if(game?.judged){if(s.duelReady)allowed.push(s.key)}
    else if(s.key!=='premi'){
     const kind=game?.id||StageGames.quick[0]
     if(kind&&desk.available(kind))allowed.push(kind)
    }
   }
   if(phase==='open'){
    allowed.push('pause','close')
    if(turn)s.answers.forEach((v,i)=>{
     if(!StageGames.accepts({kind:s.kind,team:s.team},i))return
     for(const pick of v===null?'012'.slice(0,turn.choices):'x')allowed.push('pick'+i+pick)
    })
   }
   if(projecting&&!desk.cover){
    if(hall)allowed.push('effect')
    if(ctx.hasPictures)allowed.push('picture')
   }
   if(phase==='paused'&&s.linked)allowed.push('resume')
   if(phase==='closed'){
    if(s.key!==s.kind)allowed.push('return-round')
    else{
     if(turn?.judged)allowed.push('judge0','judge1','judge2')
     if(s.canReveal)allowed.push('reveal')
    }
   }
   if(media){
    allowed.push('photo','kiss')
    if(ctx.videoReady)allowed.push('video')
   }
  }
  const air=black?'Buio':ctx.activity||s.label||(projecting?hall?'Giostra':'Slideshow':'Inizio')
  const hint=!can?'Attendi o verifica la regia del PC.':
   game?.engine==='bingo'?s.boardHint:game?.engine==='village'?'Il narratore guida la partita dal PC.':
   active&&!s.linked&&!s.canReveal?'Stanza scollegata. Verifica il turno sul PC.':
   !active&&game?.online&&!s.canChallenge?'Verifica Pubblico e preparazione del gioco sul PC.':
   desk.cover?'Vai alle foto per scattare.':!consent?'Riprese da autorizzare sul PC.':
   !media?'Avvia Slideshow e verifica webcam e spazio sul PC.':'Webcam del PC pronta.'
  return {protocol:StageProtocol.version,...(game?{scene:game.id}:{}),allowed,air,automation,plan,hidden:show.hiddenGames||[],
   teams:s.teams,...(s.duel?{duel:s.duel}:{}),cursor:show.index+1,next:s.nextLabel||'',phase,muted,volume,
   epoch:s.epoch,seconds:phase==='open'?Math.ceil(s.left/1000):0,hint}
 }
 function connect(desk,show,context,actions){
  function dispatch(key){
   if(key==='free')return desk.suspend()
   if(/^step\d+$/.test(key)){
    const step=show.steps[Number(key.slice(4))]
    if(step&&StagePlan.mobile.includes(step.key))return desk.take(step.key,step)
    return false
   }
   if(key.startsWith('cue-')){
    const scene=key.slice(4)
    return StagePlan.mobile.includes(scene)&&desk.take(scene)
   }
   if(['mute','sound'].includes(key))return actions.quiet()
   if(['softer','louder'].includes(key))return actions.volume(key==='softer'?-5:5)
   if(['photo','video','kiss'].includes(key))return actions.capture(key)
   if(['pauseAuto','picture','effect'].includes(key))return actions[key]()
   return desk.command(key)
  }
  return {phoneState:consent=>snapshot(desk,show,context(consent)),dispatch}
 }
 return {snapshot,connect}
}
