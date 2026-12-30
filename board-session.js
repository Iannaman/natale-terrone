import { StageArena } from './arena.js'
import { StageGames } from './game-rules.js'
import { StageSmorfia } from './smorfia.js'
import { StageVillage } from './borgo.js'
import { VillageMusic } from './village-music.js'
import { VillageDesk } from './borgo-desk.js'

/* One board instance per event. Only the active instance may project, accept
   commands or emit Live packets. Private narrator state never enters the show. */
export const BoardSession=(()=>{
 function bingo({show,bridge,panels,screen,save,publish,context,action}){
  const A=StageArena
  const canDraw=()=>A.canDraw(show.board,context().live)
  function update(panel){
   A.sync(screen,panel,show.board,context().live,canDraw())
  }
  function command(id,value){
   if(!['award','paper','draw','new-board'].includes(id))return false
   const {live}=context()
   if(!bridge.ready()||live?.reconnecting)return true
   if(id==='award')A.assign(show.board,value)
   else if(id==='paper'){
    if(A.lost(show.board,live))delete show.board.digital
   }else if(id==='new-board')show.board=A.fresh()
   else{
    if(!canDraw())return true
    if(live?.board?.count)show.board.digital=true
    A.draw(show.board)
   }
   publish()
   return true
  }
  return {
   enter(){show.board??=A.fresh()},
   settings:card=>A.mode(card,show.smorfia,action,'tombolaMode'),
   configure(id,value,active){
    if(id!=='smorfia')return false
    show.smorfia=!!value
    for(const panel of panels.keys()){
     const menu=panel.closest('.console').querySelector('[data-tombola-mode]')
     if(menu)menu.value=value?'smorfia':'simple'
    }
    publish(active)
    return true
   },
   sync({live}){
    const board=show.board
    if(board.drawn.length&&live?.board?.id===board.id&&live.board.count&&!board.digital){
     board.digital=true
     save()
    }
   },
   projection:()=>A.projection(screen,show.board,show.smorfia),
   controls(target,panel){
    A.controls(target,show.board,action,show.smorfia)
    update(panel)
   },
   update,command,canDraw,
   packet:()=>A.packet(show.board,show.smorfia),
   hint(){
    const numbers=show.board.drawn,last=numbers.at(-1)
    return 'Estratti '+numbers.length+' / 90 · Ultimo '+(last||'—')+(show.smorfia&&last?' · '+StageSmorfia.name(last):'')
   }
  }
 }

 function village({show,bridge,panels,screen,make,save,publish,context,focusGame,note}){
  const V=StageVillage,config=V.setup(show.villageSetup)
  let game=null
  const music=VillageMusic.player(bridge,blocked=>{
   for(const panel of panels.keys()){
    const retry=panel.querySelector('[data-village-retry]')
    if(retry)retry.hidden=!blocked
   }
  })
  const play=active=>music.set(active&&config.music?game?.phase:undefined)
  return {
   privateDesk:true,play,
   locked:()=>!!game&&game.phase!=='end',
   disconnect(room){
    if(!game?.room||game.room===room)return false
    game.room=null
    game.sealed=false
    return true
   },
   sync({room,live}){
    const reply=live?.village
    if(game?.room&&game.sealed&&!live?.reconnecting&&reply?.sealed&&reply.id===game.id&&reply.step===game.step){
     V.advance(game,reply.votes)
     return true
    }
    for(const [panel,remote] of panels)if(remote)VillageDesk.update(panel,game,live,room)
   },
   projection:()=>V.projection(screen,game,make),
   controls(target){
    VillageDesk.controls(target,game,{
     config,context,blocked:music.blocked,retry:music.retry,
     ready:()=>context().engine==='village'&&(bridge.ready()||note(bridge.reason())),
     save:()=>{
      show.villageSetup=V.setup(config)
      play(context().engine==='village')
      return save()
     },
     change:value=>{
      show.villageSetup=V.setup(config)
      game=value
      publish()
      focusGame()
     }
    },make)
   },
   packet:()=>game?.room&&game.room===context().room?V.packet(game):null
  }
 }

 const factories={bingo,village}
 function create(api){
  const instances=new Map()
  for(const key of StageGames.ids){
   const {engine,board}=StageGames.get(key)
   if(board)instances.set(engine,factories[engine](api))
  }
  const active=()=>instances.get(api.context().engine)
  return {
   get current(){return active()},
   locked:key=>instances.get(StageGames.get(key)?.engine)?.locked?.()||false,
   packet:engine=>api.context().engine===engine?active()?.packet()??null:null,
   settings(card){for(const board of instances.values())board.settings?.(card)},
   music(){for(const board of instances.values())board.play?.(board===active())},
   command(id,value){
    for(const board of instances.values())if(board.configure?.(id,value,board===active()))return true
    return active()?.command?.(id,value)||false
   },
   sync(){
    const ctx=api.context()
    for(const board of instances.values()){
     if(board.disconnect?.(ctx.room)&&board===active())return true
    }
    return !!active()?.sync(ctx)
   }
  }
 }
 return Object.freeze({create})
})()
