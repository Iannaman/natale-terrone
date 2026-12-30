import { StagePlan, StageThemes } from './runtime-services.js'
import { DirectorUI } from './regia.js'
import { $, check } from './stage-tools.js'

export function createDirectorSettings(night,lottery,stage,host){
 const quickFields={
  hallDelay:'Intervallo Kiss Cam',photoSec:'Preavviso foto (s)',holdPhoto:'Anteprima foto (s)',snapLight:'Lampo foto',
  movieDelay:'Intervallo video',videoSec:'Preavviso video (s)',duration:'Durata video (s)',clipAudio:'Audio nei video',
  gamesDelay:'Intervallo sfide',rest:'Pausa minima (s)',beeps:'Suono countdown',camDecor:'Scenografie webcam',
  every:'Cambio foto',roll:'Scorrimento automatico',wholePicture:'Foto senza ritaglio',addAlbum:'Aggiungi scatti',
  quality:'Qualità webcam',mirror:'Anteprima a specchio',fps:'Profilo grafico',awake:'Schermo attivo'
 }
 function unavailable(item,root){
  if(item.panel==='desk'){
   if(['audience','clubs','cups'].includes(item.key)&&root!==host.remoteBoard)return 'Usa Separa regia'
   if(['clubs','cups'].includes(item.key)&&host.showDesk?.locked)return 'Concludi il turno'
   if(item.key==='destination'&&(stage.cameraSession.currentTake||stage.reel.active||lottery.busy||host.guest?.active||host.showDesk?.cover||lottery.backingPlayer.mixer.black))return 'Attendi la fine dell’attività'
   return ''
  }
  if(lottery.backingPlayer.mixer.black&&root!==$('settings')&&item.panel!=='guest'&&item.target!=='snap')return 'Ripristina la proiezione'
  if(!stage.view.hidden&&root!==$('settings')&&(['hallFrameStyle','orb'].includes(item.key)&&!stage.inHall||['slideFrameStyle','slideOrb'].includes(item.key)&&stage.inHall))return 'Cambia scena o torna alla schermata iniziale'
  if(['guest','studio'].includes(item.panel))return ''
  if(['photos','orb','slideOrb','slideFrameStyle','hallFrameStyle','placement','theme'].includes(item.key)&&root!==$('settings'))return stage.cameraSession.currentTake||stage.reel.active||stage.activeAlarm||host.guest?.active?'Attendi la fine dell’attività':''
  if(host.guest?.active&&!quickFields[item.target])return 'Disconnetti l’ospite'
  if(stage.cameraSession.currentTake||stage.reel.active||lottery.busy||stage.activeAlarm||stage.priorTimer)return 'Attendi la fine dell’attività'
  const live=!stage.view.hidden
  if(root===host.remoteBoard){
   if(document.querySelector('dialog[open]'))return 'Chiudi il pannello principale'
   if(root.querySelector('[data-auto-id="'+item.target+'"]'))return live?'':'Avvia Slideshow o Giostra'
   return quickFields[item.target]?'':'Finestra principale'
  }
  if(live&&['nights','roster','settings'].includes(item.panel))return night.backLabel
  if(live&&(item.panel==='hall'&&!stage.inHall||item.panel==='slides'&&stage.inHall&&!['every','folderBtn','wholePicture'].includes(item.target)))return 'Cambia scena o torna alla schermata iniziale'
  if(item.panel==='nights'&&lottery.demo)return 'Esci dalla demo'
  if(item.panel==='roster'&&lottery.phase!=='home'&&(lottery.demo||lottery.phase!=='ready'))return 'Tra due turni'
  return ''
 }
 function goOption(item,root){
  const {panel,target}=item
  if(panel==='guest')return host.openGuest()
  if(panel==='desk'){
   if($('settings').open)$('settings').close()
   if(!host.remoteBoard&&!host.desk.open)host.openDesk()
   const box=host.remoteBoard||host.board
   box.closeOptions(false)
   const q=attr=>box.querySelector('[data-'+attr+']')
   if(target==='visibility'){
    box.openOptions('program')
    return DirectorUI.focus(q('game-options'))
   }
   if(target==='phone')return host.openPhone()
   if(target==='audience'){
    const button=q('audience')
    if(button.getAttribute('aria-expanded')!=='true')button.click()
    DirectorUI.focus(q('live-panel'))
   }else if(target==='destination'){
    DirectorUI.focus(q('act=folder'))
   }else if(target==='diagnostics'){
    box.chooseLayout('advanced');q('inspect').open=true;DirectorUI.focus(q('inspect'))
   }else{
    if(target==='steps')box.chooseLayout('advanced')
    box.openStudio('show')
    const section=target==='steps'?q('pane=show').querySelector('details'):q(target==='clubs'?'edit-clubs':'cups')
    if(section){section.open=true;DirectorUI.focus(section.querySelector('summary'))}
    else DirectorUI.focus(q('tab=show'))
   }
   return
  }
  if(panel==='studio'){
   if($('settings').open)$('settings').close()
   if(!host.remoteBoard&&!host.desk.open)host.openDesk()
   const box=host.remoteBoard||host.board
   box.closeOptions(false)
   if(target==='snap'){DirectorUI.focus(box.querySelector('[data-hot=photo]:enabled')||box.querySelector('[data-hint]'));return}
   box.openStudio(target)
   DirectorUI.focus(box.querySelector('[data-tab="'+target+'"]'))
   return
  }
  const localTarget={photos:'pick="folder"',orb:'display-orb',slideOrb:'display-orb',slideFrameStyle:'frames',hallFrameStyle:'frames',placement:'position',theme:'theme'}[item.key]
  if(localTarget&&root!==$('settings')){
   root.closeOptions(false);root.chooseLayout('advanced')
   if(stage.view.hidden&&['orb','slideOrb','hallFrameStyle','slideFrameStyle'].includes(item.key)){
    const mode=root.querySelector('[data-scene-target]')
    mode.value=item.panel==='hall'?'hall':'slides';mode.onchange()
   }
   DirectorUI.focus(root.querySelector('[data-'+localTarget+']'));return
  }
  if(root===host.remoteBoard){
   if(root.dataset.view==='simple')root.openOptions(item.category)
   DirectorUI.focus(root.querySelector('[data-fast="'+target+'"],[data-auto-id="'+target+'"]'))
   return
  }
  const fromDesk=host.desk.open
  const origin=host.board.hasAttribute('data-configuring')?document.activeElement:null
  if(fromDesk)host.desk.close()
  if($('settings').open&&panel!=='settings'&&panel!=='devices'&&panel!=='logo'&&panel!=='album'&&panel!=='intervals')$('settings').close()
  let dest
  switch(panel){
   case 'settings':dest=$('settings');if(!dest.open)$('gear').click();break
   case 'devices':dest=$('devices');stage.openDevices();break
   case 'intervals':dest=$('intervals');$('timingBtn').click();break
   case 'nights':dest=$('nights');$('nightHome').click();break
   case 'album':dest=stage.takesDialog;stage.openTakes();break
   case 'roster':dest=$('setup');$(lottery.phase==='home'?'join':'manageLive').click();break
   case 'logo':dest=$('logoEditor');document.querySelector((stage.inHall?'#hallConfig':'#settings')+' .editLogo').click();break
   default:{
    const useHall=panel==='hall'||stage.inHall
    dest=useHall?stage.hallSetup:stage.config
    stage.prepareProjection(useHall)
   }
  }
  if(!dest?.open){
   if(fromDesk&&!document.querySelector('dialog[open]'))host.openDesk()
   return
  }
  if(fromDesk){
   const before=stage.view.hidden,scene=stage.inHall
   dest.addEventListener('close',()=>{
    if(before===stage.view.hidden&&scene===stage.inHall&&!stage.activeAlarm&&!stage.priorTimer&&!night.nt.leaving&&!document.querySelector('dialog[open]')){
     if(!host.desk.open)host.openDesk()
     if(host.desk.open&&origin?.isConnected&&host.board.contains(origin))origin.focus()
    }else if(!host.desk.open)host.board.closeOptions(false)
   },{once:true})
  }
  // Do not turn on a camera or a countdown implicitly when its fields are hidden.
  const prerequisite={movieDelay:'autoMovie',hallDelay:'hallKiss',deadline:'countEnabled',alarmStyle:'countEnabled',timeSong:'countEnabled',flashDance:'countEnabled'}[target]
  const focus=prerequisite&&!check(prerequisite)?prerequisite:target
  requestAnimationFrame(()=>{if(dest.open)DirectorUI.focus($(focus))})
 }
 const navigation={reason:unavailable,route:goOption}
 StageThemes.configure(night.theme)
 if(night.newFromModel){StagePlan.apply(night.nt.row.show,lottery.identity.branding.title());lottery.identity.showBrand()}
 lottery.sync()
 DirectorUI.bind($('settings'),navigation)
 $('settings').querySelector('[data-hub-home]').onclick=()=>{
  $('settings').close()
  if(!host.desk.open&&!host.remoteBoard)host.openDesk()
  if(host.desk.open||host.remoteBoard)(host.remoteBoard||host.board).openOptions()
 }
 function fastControls(box){
  const out=box.querySelector('.fastFields'),doc=box.ownerDocument
  const headings={hallDelay:'Foto e Kiss Cam',movieDelay:'Registrazione video',gamesDelay:'Sfide e riprese',every:'Slideshow',quality:'Webcam e schermo'}
  out.replaceChildren()
  for(const [id,title] of Object.entries(quickFields)){
   const source=$(id),label=doc.createElement('label')
   if(headings[id]){
    const h=doc.createElement('h4');h.textContent=headings[id];out.append(h)
   }
   const field=doc.importNode(source,true)
   field.removeAttribute('id');field.dataset.fast=id
   if(field.type==='checkbox')label.append(field,title)
   else label.append(title,field)
   field.onchange=()=>{
    if(stage.cameraSession.currentTake||stage.reel.active||lottery.busy||stage.activeAlarm||stage.priorTimer||document.querySelector('dialog[open]:not(#desk)'))return host.monitor.refreshDesk(box)
    if(field.type==='checkbox')source.checked=field.checked
    else source.value=field.value
    source.dispatchEvent(new Event('change',{bubbles:true}))
    if(field.type==='number')field.value=source.value
    if(id==='wholePicture')stage.album.classList.toggle('whole',source.checked)
    if(['every','roll'].includes(id)&&!host.desk.open)stage.resumeAlbum()
    night.nt.dirty()
    if(!stage.view.hidden)stage.initCameraMode()
    night.nt.flush().catch(()=>{})
    host.monitor.refreshDesk(box)
   }
   out.append(label)
  }
 }

 return Object.freeze({
  fastControls, goOption, navigation
 })
}
