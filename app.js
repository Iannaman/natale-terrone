import { createResources, bindPageLifetime } from './session-resources.js'
import { StageBrio } from './stagebrio.js'
import { loadStorage } from './runtime-services.js'

const resources=createResources()

async function launch(){
 StageBrio.start(resources)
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
 const lottery=await createDrawScene(night,()=>projection?.draw,operator,resources.child())
 projection=createProjection(night,lottery,operator,resources.child())
 director=createDirector(night,lottery,projection.desk,resources.child())
 bindEventSession(night,lottery,projection.events,director.events,resources)
 bindPageLifetime(resources,{
  suspend(){
   director.projection.suspendPlan()
   participation.arena.pause()
   lottery.suspend()
   projection.suspend()
  },
  resume(){projection.resume();lottery.resume()},
  leave:director.leave
 })
 document.getElementById('deskHome').disabled=false
 StageBrio.finish(true)
}

launch().catch(error=>{
 resources.dispose()
 StageBrio.finish(false)
 const notice=document.getElementById('boot')
 notice.hidden=false
 notice.textContent='Avvio non riuscito. Riprova in Chrome o Edge. '+error.message
 console.error(error)
})
