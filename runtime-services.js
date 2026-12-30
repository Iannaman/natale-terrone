// A failed ES module URL stays failed in this document. Retry once with a
// distinct URL for that file only, before reading or writing an event.
async function required(name,open,retry){
 try{return await open()}
 catch{
  try{return await retry()}
  catch(cause){throw Error('Modulo di salvataggio non disponibile ('+name+'). Verifica i file di StageBrio e ricarica.',{cause})}
 }
}

async function mediaServices(){
 const [{MediaJobs},{createRecovery},{MovieRecorder}]=await Promise.all([
  required('media-jobs.js',()=>import('./media-jobs.js'),()=>import('./media-jobs.js?retry=1')),
  required('recovery.js',()=>import('./recovery.js'),()=>import('./recovery.js?retry=1')),
  required('movie-recorder.js',()=>import('./movie-recorder.js'),()=>import('./movie-recorder.js?retry=1'))
 ])
 const CaptureRecovery=createRecovery(MediaJobs)
 if(typeof MediaJobs?.identical!=='function'||typeof MovieRecorder?.start!=='function'||
    !CaptureRecovery.fragments||!['stage','pending','remove','write','explain','capacity','stillSaved'].every(key=>typeof CaptureRecovery[key]==='function'))
  throw Error('Modulo di salvataggio non disponibile. Controlla la versione del kit.')
 return Object.freeze({MediaJobs,CaptureRecovery,MovieRecorder})
}

// Device diagnostics and the desk must agree on storage availability.
let media
export function loadMedia(){
 return media??=mediaServices()
}

export async function loadStorage(){
 const [shared,{EventPreferences},{RecordingJournal},{CaptureArchive},{createAlbumExport},{CapturePanel}]=await Promise.all([
  loadMedia(),
  required('event-preferences.js',()=>import('./event-preferences.js'),()=>import('./event-preferences.js?retry=1')),
  required('recording-journal.js',()=>import('./recording-journal.js'),()=>import('./recording-journal.js?retry=1')),
  required('capture-archive.js',()=>import('./capture-archive.js'),()=>import('./capture-archive.js?retry=1')),
  required('album-export.js',()=>import('./album-export.js'),()=>import('./album-export.js?retry=1')),
  required('capture-panel.js',()=>import('./capture-panel.js'),()=>import('./capture-panel.js?retry=1'))
 ])
 const AlbumExport=createAlbumExport(shared.MediaJobs)
 if(![EventPreferences?.bind,RecordingJournal?.create,CaptureArchive?.create,AlbumExport?.zip,CapturePanel?.create].every(fn=>typeof fn==='function'))
  throw Error('Modulo di salvataggio non disponibile. Controlla la versione del kit.')
 return Object.freeze({...shared,EventPreferences,RecordingJournal,CaptureArchive,AlbumExport,CapturePanel})
}
