import { StageBrio } from './stagebrio.js'
import { loadStorage } from './runtime-services.js'

async function launch(){
 StageBrio.start()
 document.documentElement.dataset.launch='started'
 const [
  services,{Nights},{StagePlan},{StageThemes},{StageParticipation},{PresentationControls},
  {createDrawScene},{createProjection},{createDirector},{bindEventSession}
 ]=await Promise.all([
  loadStorage(),import('./event-store.js'),import('./show-plan.js'),import('./stage-themes.js'),
  import('./participation.js'),import('./presentation.js'),import('./draw-scene.js'),
  import('./projection-session.js'),import('./director-session.js'),import('./event-session.js')
 ])
 const nt = await Nights.session()
 const theme=StageThemes.get(nt.row.eventTheme),classic=theme.rule==='chain'
 const newFromModel=!!nt.row.show&&!nt.row.settings
 let damagedPlan=null
 try{
  nt.row.show=nt.row.show==null?StagePlan.fresh(StagePlan.setup(theme.id)):StagePlan.validate(nt.row.show,theme.id)
 }catch{
  // Let the operator export the original before opening a repaired copy.
  damagedPlan=structuredClone(nt.row)
  nt.row.show=StagePlan.fresh(StagePlan.setup(theme.id))
 }
 StageThemes.activate(theme)
 const participation=StageParticipation.create(crypto.randomUUID())
 StageBrio.participationStatus=()=>({version:StageParticipation.version,phase:participation.live.view().phase})
 addEventListener('pagehide',()=>participation.arena.pause())
 const initialScene=classic?'Albero':'Inizio'
 const backLabel=classic?'Torna all’albero':'Torna alla scena iniziale'

 const night=Object.seal({
  nt,theme,classic,initialScene,backLabel,damagedPlan,participation,
  newFromModel,services,loadFailure:false
 })
 // Reverse callbacks see only the actions available to their session.
 let projection,director
 const operator=()=>director?.projection
 PresentationControls.install()
 const lottery=await createDrawScene(night,()=>projection?.draw,operator)
 projection=createProjection(night,lottery,operator)
 director=createDirector(night,lottery,projection.desk)
 bindEventSession(night,lottery,projection.events,director.events)
 document.getElementById('deskHome').disabled=false
 StageBrio.finish(true)
}

launch().catch(error=>{
 StageBrio.finish(false)
 const notice=document.getElementById('boot')
 notice.hidden=false
 notice.textContent='Avvio non riuscito. Riprova in Chrome o Edge. '+error.message
 console.error(error)
})
