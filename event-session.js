import { EventTitle, StageThemes } from './runtime-services.js'
import { bindNights } from './serate.js'
import { $, check, downloadTemp } from './stage-tools.js'

// Bind persistence only after all scene and desk controls exist.
export function bindEventSession(night,lottery,stage,director){
 // Preferenze trasferibili
 const preferences=night.EventPreferences.bind({
  lookup:$,pointers:lottery.pointerDesigns,
  validateMedia(data){
   director.festival.validate(data.festival)
   lottery.backingPlayer.mixer.validate(data.mixer)
   lottery.identity.branding.validate(data.logo)
   EventTitle.validate(data.titleStyle)
  }
 })
 const validateSettings=preferences.validate
 function packSettings(){
  return preferences.pack(lottery.identity.eventName,{
   eventTheme:night.theme.id,autoPaused:stage.autoPaused&&stage.modes().some(check),
   festival:director.festival.config,mixer:lottery.backingPlayer.mixer.config,
   titleStyle:structuredClone(lottery.identity.branding.title()),logo:lottery.identity.branding.settings(),
   guests:lottery.copyList(lottery.phase==='home'||lottery.demo?lottery.rosterEditor.draft:lottery.rosterAll),
   pointer:lottery.pref.pointer,sound:lottery.on,music:lottery.backingPlayer.wantsMusic
  })
 }
 function applySettings(data,guests,logoImage){
   $('resetBrand').disabled=true
   lottery.identity.restoreName(data.values.eventSuffix)
   director.festival.load(data.festival);lottery.backingPlayer.mixer.load(data.mixer);lottery.identity.branding.restore(data.logo,logoImage,data.titleStyle)
   lottery.rosterEditor.replace(guests)
   preferences.apply(data.values)
   stage.setAutoPaused(data.autoPaused===true&&stage.modes().some(check))
   lottery.setPointer(data.pointer);lottery.restoreSound(data.sound);lottery.backingPlayer.setBacking(!!data.music);lottery.sync()
  }
 $('exportAll').onclick=()=>downloadTemp(new Blob([JSON.stringify(packSettings(),null,2)],{type:'application/json'}),lottery.identity.fileLabel+'-Serata.json')
 $('importAll').onclick=()=>{if(lottery.phase!=='home'){$('backupReport').textContent='Torna alla schermata iniziale prima di importare.';return}$('importJSON').click()}
 $('importJSON').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return
  const report=$('backupReport')
  try{
   if(file.size>12582912)throw Error()
   const data=JSON.parse(await file.text())
   const guests=validateSettings(data)
   if(StageThemes.get(data.eventTheme).id!==night.theme.id){report.textContent='Apri una serata dello stesso tema per importare queste impostazioni.';return}
   const logoImage=await lottery.identity.branding.decode(data.logo)
   for(const p of guests)if(p.pic){const img=new Image();img.src=p.pic;await img.decode();if(img.width>512||img.height>512)throw Error()}
   if(lottery.phase!=='home')return
   if(!confirm('Sostituire impostazioni ed elenco con quelli del file?'))return
   applySettings(data,guests,logoImage)
   night.nt.dirty()
   try{await night.nt.flush()}catch{
    report.textContent='Importazione in memoria. Salvataggio locale non riuscito. Esporta la serata prima di uscire.'
    return
   }
   report.textContent='Importati '+lottery.rosterEditor.draft.length+' partecipanti e impostazioni. Controlla dispositivi, timer e file esterni.'+(lottery.rosterEditor.storageIssue?' Elenco disponibile solo nella scheda.':'')
  }catch{report.textContent='Importazione non riuscita. Usa un file Serata della versione 10.6, 10.7, 10.8, 10.9, 10.10 o 11.'}
 }
 function snapshot(){
  if(lottery.demo)return null
  const game=lottery.drawState.snapshot()
  return {settings:packSettings(),game}
 }
 try{
  if(night.nt.row.settings){
   const saved=night.nt.row.settings
   const guests=validateSettings(saved)
   if(StageThemes.get(saved.eventTheme).id!==night.theme.id)throw Error('Tema non coerente')
   if(lottery.identity.logoFailure)throw lottery.identity.logoFailure
   saved.values.eventSuffix=night.nt.row.title
   applySettings(saved,guests,lottery.identity.takeLogo())
   if(check('countEnabled') && !(Date.parse(stage.clock.value)>Date.now())){
    $('countEnabled').checked=false;$('countEnabled').onchange()
   }
  }
  if(!night.damagedPlan && lottery.recoveredGame && !lottery.recoveredGame.demo){
   lottery.restoreGame(lottery.recoveredGame)
  }
 }catch{
  night.loadFailure=true
  lottery.home()
  night.nt.status('Ripristino parziale. Salvataggio sospeso per proteggere i dati. Apri Serate e crea una copia di sicurezza.',true)
 }
 if(night.damagedPlan){
  night.loadFailure=true
  for(const key of ['countEnabled','autoGames','hallKiss','autoMovie'])$(key).checked=false
  night.nt.status('Scaletta non leggibile. Salvataggio sospeso. Apri Serate per recuperare una copia.',true)
 }
 stage.restoreCaptures()
 if(!night.loadFailure){
  night.nt.start(snapshot);stage.restoreFolder()
  stage.checkStorage()
  setInterval(()=>{if(!document.hidden)stage.checkStorage()},60000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)stage.checkStorage()})
 }
 for(const name of ['change','input'])document.addEventListener(name,e=>{
  if(e.target instanceof Element&&!e.target.closest('#nights,#logoEditor,.finder,.fastFields')&&!lottery.demo)night.nt.dirty()
 })
 document.addEventListener('close',e=>{
  if(['setup','settings','slidesConfig','hallConfig','devices','intervals'].includes(e.target.id)&&!lottery.demo)night.nt.dirty()
 },true)
 bindNights(night.nt,{
  damagedPlan:night.damagedPlan,
  canOpen:()=>stage.view.hidden&&!stage.reel.active&&!lottery.busy&&!stage.cameraSession.currentTake&&!lottery.demo,
  pause:()=>{if(director.desk.open)director.desk.close();clearTimeout(lottery.timer);lottery.stopListening()},
  resume:()=>{stage.controls();lottery.schedule()},
  rename:title=>{$('resetBrand').disabled=true;lottery.identity.suffix.value=title;lottery.identity.renameEvent()},brand:lottery.identity.showBrand,decodeLogo:lottery.identity.branding.decode,download:downloadTemp,validateSettings,validateGame:lottery.validateGame,connect:stage.connectFolder,
  safeToLeave(){
   if(director.showDesk.confirming||stage.cameraSession.encodingPhotos||stage.cameraSession.finishingMovies||director.crowd?.saving||stage.captures.busy())throw Error('Attendi il completamento dei salvataggi.')
   if(stage.captures.unconfirmed()&&!confirm('Alcune riprese non sono verificate. Verifica le copie sul disco prima di lasciare la serata. Continuare?'))return false
   return true
  }
 })
 stage.photos.loadFolder()
}
