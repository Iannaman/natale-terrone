import { Nights } from './event-store.js'

/* Album controls, recovery notices and directory permissions. */
export const CapturePanel=(()=>{
 function create({$,nt,services,photos,albumStatus,isDemo,damaged,isLive,canOpen,addPhotos,
                  prefix,refresh,resetReel,controls,planTake,pause,pauseAlbum,resumeAlbum,
                  camNotice,downloadBlob,downloadTemp}){
  let saveDir=null,lastSave='',recoveryError='',retrying=false,packing=false,restoring=false
  const savedMedia=[],takesDialog=$('mediaLog')
  const {CaptureRecovery,RecordingJournal,CaptureArchive,AlbumExport}=services
  const archive=CaptureArchive.create({session:nt,storage:CaptureRecovery,allowed:()=>!isDemo()&&!damaged()})
  const journal=RecordingJournal.create({
   id:nt.row.id,storage:CaptureRecovery.fragments,locks:navigator.locks,
   warn(text){lastSave=text;camNotice(text)}
  })
  const pending=CaptureArchive.pending
  const busy=()=>restoring||packing||retrying||savedMedia.some(m=>m.busy)
  const unconfirmed=()=>savedMedia.filter(m=>pending(m)||m.partial).length
  let storageInfo={availableMiB:null,folderAccess:'none',lowQuota:false},storageTicket=0
  function lowReserve(){return storageInfo.lowQuota&&!saveDir}
  async function checkStorage(){
   const ticket=++storageTicket,dir=saveDir
   const info=await CaptureRecovery.capacity(dir)
   if(ticket!==storageTicket||saveDir!==dir)return
   const paused=lowReserve()
   storageInfo=info
   if(dir&&['denied','prompt'].includes(info.folderAccess)){
    saveDir=null
    recoveryError='Accesso alla cartella sospeso. Ricollega la cartella da Serate.'
    whereMedia()
   }
   if(lowReserve()||recoveryError)pause()
   else if(paused)planTake()
   refresh()
  }
  async function connectFolder(handle){
   saveDir=handle
   recoveryError=''
   checkStorage()
   resetReel()
   if(takesDialog.open)renderTakes()
   if(isLive())planTake()
   whereMedia()
   try{await Nights.link(nt.row.id,handle)}
   catch{camNotice('Cartella attiva. Dopo il riavvio dovrai selezionarla di nuovo.')}
  }
  async function restoreFolder(){
   const handle=await Nights.directory(nt.row.id).catch(()=>null)
   if(!handle||saveDir)return
   try{
    const access=await handle.queryPermission({mode:'readwrite'})
    if(saveDir)return
    if(access==='granted'){
     saveDir=handle;whereMedia();checkStorage();planTake()
    }else{
     recoveryError='Cartella da ricollegare. Verifica il permesso in Serate.'
     pause()
    }
   }catch{}
  }
  function whereMedia(){
   document.querySelectorAll('.whereSave').forEach(p=>p.textContent=saveDir?'Salvataggio in '+saveDir.name:'Per salvare direttamente sul PC scegli una cartella dedicata. Altrimenti verifica Download o recupera le copie in Regia → Album della serata.')
   document.querySelectorAll('.chooseFolder').forEach(b=>{b.hidden=!window.showDirectoryPicker;b.textContent=saveDir?'Cambia cartella':'Cartella di salvataggio'})
  }
  for(const btn of document.querySelectorAll('.chooseFolder'))btn.onclick=async()=>{
   try{await connectFolder(await window.showDirectoryPicker({mode:'readwrite'}))}
   catch(e){if(e.name!=='AbortError')btn.textContent='Cartella non disponibile · Riprova'}
  }
  whereMedia()
  function updateMediaLinks(){
   for(const id of ['showMedia','savedAtHome']){
    $(id).hidden=!savedMedia.length;$(id).textContent='Riprese · '+savedMedia.length+(savedMedia.some(m=>(pending(m)||m.partial)&&!m.busy)?' ⚠':'')
   }
  }
  const sizeLabel=n=>(n/1048576).toFixed(1)+' MB'
  function stats(){
   const count=savedMedia.filter(i=>!i.movie).length
   const partials=savedMedia.filter(i=>i.partial).length
   return count+' foto · '+(savedMedia.length-count-partials)+' video'+(partials?' · '+partials+(partials===1?' parziale':' parziali'):'')+' · '+sizeLabel(savedMedia.reduce((n,m)=>n+m.blob.size,0))
  }
  function renderTakes(){
   $('storageStats').textContent=stats()
   const locked=busy()
   $('recoveryStatus').textContent=recoverySummary()||'Nessuna ripresa in sospeso.'
   $('retryMedia').hidden=!savedMedia.some(pending)||(!saveDir&&!window.showDirectoryPicker)
   $('retryMedia').disabled=locked||isDemo()||damaged()
   takesDialog.querySelector('.chooseFolder').disabled=locked
   takesDialog.querySelector('.close').disabled=retrying
   const list=$('savedTakes'),partials=$('partialTakes')
   list.replaceChildren();partials.replaceChildren()
   $('partialMedia').hidden=!savedMedia.some(m=>m.partial)
   $('clearPartials').disabled=locked
   for(const item of savedMedia){
    const a=document.createElement('a');a.textContent=item.name+' · '+sizeLabel(item.blob.size)+' · '+item.state
    a.download=item.name;a.href=item.url
    const target=item.partial?partials:list
    target.append(a)
   }
   $('zipMedia').disabled=!savedMedia.length||locked
   $('freeMedia').disabled=!savedMedia.some(m=>m.verified)||locked
   $('clearMediaLog').disabled=!savedMedia.length||locked
  }
  function openTakes(){
   if(!canOpen())return
   pause();pauseAlbum();renderTakes();takesDialog.showModal()
  }
  $('showMedia').onclick=$('savedAtHome').onclick=openTakes
  takesDialog.oncancel=e=>{if(retrying)e.preventDefault()}
  takesDialog.onclose=()=>{if(isLive()){controls();resumeAlbum();planTake()}}
  async function discardTakes(verifiedOnly,partialsOnly=false){
   if(busy())return
   const candidates=savedMedia.filter(m=>partialsOnly?m.partial:!verifiedOnly||m.verified)
   const ask=partialsOnly?'Rimuovere i frammenti di '+candidates.length+' video interrotti dal browser? Verifica prima i download.':
    verifiedOnly?'Ricontrollare i file nella cartella originale e liberare solo le copie identiche?':
    'Rimuovere '+candidates.length+' elementi dalla scheda, dallo slideshow e dal recupero del browser, inclusi eventuali frammenti? I file su disco restano. Verifica prima i download.'
   if(!candidates.length||!confirm(ask))return
   const report=$('mediaReport')
   let remove
   retrying=true;renderTakes()
   try{
    remove=await archive.discard(candidates,verifiedOnly,i=>{report.textContent='Ricontrollo '+i+' di '+candidates.length})
   }catch{report.textContent='Rimozione non riuscita. Riprova.';return}
   finally{retrying=false;renderTakes()}
   for(const m of remove){
    savedMedia.splice(savedMedia.indexOf(m),1);URL.revokeObjectURL(m.url)
    if(m.slideUrl!==m.url)URL.revokeObjectURL(m.slideUrl)
    if(m.album)photos.remove(m.slideUrl)
   }
   if(!savedMedia.length)recoveryError=''
   const kept=candidates.length-remove.length
   if(kept)recoveryError='File spostati, modificati o non accessibili. Verifica le copie in Album.'
   report.textContent=verifiedOnly?'Copie liberate: '+remove.length+' · Conservate: '+kept:''
   albumStatus(photos.count+' foto');updateMediaLinks();renderTakes()
  }
  $('freeMedia').onclick=()=>discardTakes(true)
  $('clearMediaLog').onclick=()=>discardTakes(false)
  $('clearPartials').onclick=()=>discardTakes(false,true)
  function recoverySummary(){
   const copies=savedMedia.filter(m=>!m.partial&&!m.verified&&!m.busy)
   const temporary=copies.filter(m=>!m.staged).length
   const partials=savedMedia.filter(m=>m.partial).length
   const warnings=[]
   if(partials)warnings.push('Video interrotti: '+partials+'. Scarica e verifica i frammenti in Album.')
   if(savedMedia.some(m=>m.needsIndex))warnings.push('Indice delle riprese da aggiornare. Riprova da Album.')
   if(storageInfo.lowQuota)warnings.push('Spazio browser ridotto. '+(lowReserve()?'Riprese automatiche sospese. Scegli una cartella o libera spazio.':'Controlla le copie di recupero.'))
   if(recoveryError)warnings.push(recoveryError+' Riprese automatiche sospese.')
   if(copies.length)warnings.push('Da verificare: '+copies.length+' · Copie nel browser: '+(copies.length-temporary)+'.')
   if(temporary)warnings.push('Solo nella scheda o nei Download: '+temporary+'. Scarica prima di uscire.')
   return warnings.join(' ')
  }
  function showRecovered(item){
   if(savedMedia.some(m=>m.name===item.name))return
   const url=URL.createObjectURL(item.blob)
   savedMedia.unshift({...item,url,slideUrl:url})
  }
  async function restoreCaptures(){
   if(restoring)return
   restoring=true
   try{
    const copies=await archive.restore(name=>savedMedia.some(m=>m.name===name))
    copies.forEach(showRecovered)
   }catch{
    recoveryError='Impossibile leggere le copie locali. Verifica spazio e permessi del browser.'
   }
   const unreadable=()=>{recoveryError='Impossibile leggere alcuni video interrotti. Verifica spazio e permessi del browser.'}
   try{
    for(const {key,name,blob} of await journal.restore(unreadable)){
     showRecovered({name,blob,fragmentKey:key,movie:true,recovered:true,partial:true,state:'Parziale · scarica e verifica'})
    }
   }catch{
    unreadable()
   }finally{
    restoring=false
    updateMediaLinks()
    if(takesDialog.open)renderTakes()
    planTake()
   }
  }
  async function retryCaptures(){
   if(busy()||isDemo()||damaged())return
   const batch=savedMedia.filter(pending)
   if(!batch.length)return
   retrying=true
   const report=$('mediaReport')
   renderTakes()
   try{
    if(!saveDir)await connectFolder(await window.showDirectoryPicker({mode:'readwrite'}))
    const dir=saveDir
    let count=0
    recoveryError=''
    for(const item of batch){
     report.textContent='Verifica '+(count+1)+' di '+batch.length
     await archive.commit(item,dir)
     if(item.needsIndex){
      report.textContent='File verificato. Controlla il salvataggio della serata prima di riprovare.'
      return
     }
     count++
    }
    report.textContent='Verificate su disco: '+count+' · '+dir.name
   }catch(e){
    if(e.name==='AbortError')report.textContent='Selezione annullata.'
    else{
     recoveryError=CaptureRecovery.explain(e)
     report.textContent='Riprese in sospeso conservate. Puoi cambiare cartella e riprovare.'
     saveDir=null;whereMedia()
    }
   }finally{retrying=false;updateMediaLinks();renderTakes()}
  }
  $('retryMedia').onclick=retryCaptures
  async function saveTake(blob,type,ext,clean=null,showInAlbum=true,dir=saveDir,fragmentKey=null){
   if(!blob?.size)throw Error('Ripresa vuota')
   lastSave=ext==='jpg'?'Salvataggio foto…':'Salvataggio video…'
   const names=new Set([...savedMedia,...nt.row.media].map(m=>m.name))
   const name=CaptureArchive.filename(prefix(),type,ext,names),url=URL.createObjectURL(blob)
   const item={url,name,blob,fragmentKey,demo:isDemo(),movie:ext!=='jpg',state:'In memoria',busy:true,album:showInAlbum&&ext==='jpg'&&addPhotos()}
   item.slideUrl=item.album&&clean?URL.createObjectURL(clean):url
   savedMedia.unshift(item);updateMediaLinks()
   if(item.album)photos.add(item.slideUrl)
   try{
    await archive.stage(item)
    if(dir){
     try{
      await archive.commit(item,dir)
      lastSave=(item.movie?'Video verificato':'Foto verificata')+' su disco in '+dir.name
      if(item.needsIndex)lastSave+=' · indice da aggiornare'
      camNotice(lastSave)
      return lastSave
     }catch(e){
      if(saveDir===dir){
       recoveryError=CaptureRecovery.explain(e)
       saveDir=null
       whereMedia()
       pause()
      }
     }
    }
    if(!item.staged&&!item.demo&&!recoveryError){
     recoveryError='Copia locale non disponibile. Controlla lo spazio e scegli una cartella.'
     pause()
    }
    item.state=item.staged?'Copia nel browser · verifica Download':'Solo nella scheda · verifica Download'
    try{downloadBlob(url,name)}catch{item.state+=' · download non avviato'}
    lastSave=(item.movie?'Video':'Foto')+(item.staged?' in Album · verifica Download':' in memoria · scarica da Album')
    const result=(dir?recoveryError+' ':'')+lastSave
    camNotice(result)
    await archive.index(item)
    return result
   }finally{
    item.busy=false
    planTake()
    updateMediaLinks()
    if(takesDialog.open)renderTakes()
   }
  }
  $('zipMedia').onclick=async()=>{
   if(busy())return
   const batch=savedMedia.slice(),note=$('mediaReport')
   packing=true;renderTakes()
   try{
    const blob=await AlbumExport.zip(batch,n=>note.textContent='Preparazione '+n+' / '+batch.length)
    downloadTemp(blob,prefix()+'-Album.zip');note.textContent='Download ZIP richiesto. Verificalo prima di liberare memoria.'
   }catch(e){note.textContent=e.message}
   finally{packing=false;renderTakes()}
  }
  return {
   savedMedia,saveTake,checkStorage,restoreCaptures,restoreFolder,connectFolder,
   lowReserve,openTakes,recoverySummary,updateMediaLinks,busy,unconfirmed,stats,
   journal:()=>isDemo()||damaged()?null:journal,
   get folder(){return saveDir},
   get info(){return storageInfo},
   get error(){return recoveryError},
   get lastSave(){return lastSave},
   set lastSave(text){lastSave=text}
  }
 }
 return {create}
})()
