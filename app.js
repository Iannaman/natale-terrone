import { Nights, StageBrio, StageParticipation, StagePlan, StageThemes } from './runtime-services.js'
import { PresentationControls } from './presentation.js'
import { createDrawScene } from './draw-scene.js'
import { createProjection } from './projection-session.js'
import { createDirector } from './director-session.js'
import { bindEventSession } from './event-session.js'

// Retry a missing local script once, before reading or changing the active event.
// Keep the module reference for asynchronous callbacks during navigation.
async function ensureStorageModule(file,ready){
 if(ready())return
 const script=document.createElement('script')
 script.src=file+'?v='+encodeURIComponent(StageBrio.version)+'&retry=1'
 await new Promise(resolve=>{
  script.onload=script.onerror=resolve
  document.head.append(script)
 })
 if(!ready())throw Error('Modulo di salvataggio non disponibile ('+file+'). Verifica i file di StageBrio e ricarica.')
}

async function launch(){
 document.documentElement.dataset.launch='started'
 await ensureStorageModule('media-jobs.js',()=>typeof window.MediaJobs?.identical==='function')
 await ensureStorageModule('recovery.js',()=>['stage','pending','remove','write','explain','capacity','stillSaved'].every(k=>typeof window.CaptureRecovery?.[k]==='function')&&!!window.CaptureRecovery.fragments)
 await ensureStorageModule('event-preferences.js',()=>typeof window.EventPreferences?.bind==='function')
 await ensureStorageModule('movie-recorder.js',()=>typeof window.MovieRecorder?.start==='function')
 await ensureStorageModule('recording-journal.js',()=>typeof window.RecordingJournal?.create==='function')
 await ensureStorageModule('capture-archive.js',()=>typeof window.CaptureArchive?.create==='function')
 await ensureStorageModule('album-export.js',()=>typeof window.AlbumExport?.zip==='function')
 await ensureStorageModule('capture-panel.js',()=>typeof window.CapturePanel?.create==='function')
 const {CaptureRecovery,EventPreferences,MovieRecorder,CapturePanel}=window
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
  newFromModel,CaptureRecovery,EventPreferences,MovieRecorder,CapturePanel,loadFailure:false
 })
 // Callbacks cross the scene boundaries only after the relevant session exists.
 let stage,director
 const peers=Object.freeze({
  get stage(){return stage},
  get director(){return director}
 })
 PresentationControls.install()
 const lottery=await createDrawScene(night,peers)
 stage=createProjection(night,lottery,peers)
 director=createDirector(night,lottery,stage)
 bindEventSession(night,lottery,stage,director)
 StageBrio.finish(true)
}

launch().catch(error=>{
 window.StageBrio?.finish(false)
 const notice=document.getElementById('boot')
 notice.hidden=false
 notice.textContent='Avvio non riuscito. Riprova in Chrome o Edge. '+error.message
 console.error(error)
})
