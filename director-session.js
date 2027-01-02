import { DrawSession } from './draw-session.js'
import { EventTitle } from './title.js'
import { Nights } from './event-store.js'
import { StageBrio } from './stagebrio.js'
import { StageGames } from './game-rules.js'
import { StagePlan } from './show-plan.js'
import { StageProtocol } from './control-protocol.js'
import { createRemoteDirector } from './remote-director.js'
import { Passage, PassagePlayer } from './passage.js'
import { DirectorUI } from './regia.js'
import { LiveGuest } from './live-guest.js'
import { DeskControl } from './desk-control.js'
import { LiveAudience } from './audience.js'
import { SceneCatalog } from './scene-catalog.js'
import { PresentationControls } from './presentation.js'
import { createShowDesk } from './show-desk.js'
import { $, check, downloadTemp, choose } from './stage-tools.js'
import { createDirectorSettings } from './director-settings.js'
import { createDirectorStatus } from './director-status.js'
import { createDirectorKeys } from './director-keys.js'

function openDirectorWindow(board){
 const win=window.open('','_blank','popup,width=1020,height=820')
 if(!win)board.querySelector('[data-status]').textContent='Consenti i popup e riprova.'
 return win
}

function prepareDirectorDocument(doc,eventName){
 doc.documentElement.lang='it'
 doc.title='StageBrio '+StageBrio.label+' · Regia · '+eventName
 const style=doc.createElement('style')
 style.textContent=$('deskStyle').textContent
 doc.head.append(style)
 // The detached controls must also work if the local service is briefly offline.
 // Reuse loaded rules. File URLs or unloaded sheets may require a normal link.
 for(const id of ['regiaCSS','guestCSS']){
  const source=$(id)
  try{
   const rules=source.sheet?.cssRules
   if(rules?.length){
    const sheet=doc.createElement('style')
    sheet.textContent=Array.from(rules,rule=>rule.cssText).join('\n')
    doc.head.append(sheet)
    continue
   }
  }catch{}
  const link=doc.createElement('link')
  link.rel='stylesheet';link.href=source.href;doc.head.append(link)
 }
}

function copyDirectorBoard(doc,board){
 const copy=doc.importNode(board,true)
 doc.body.append(copy)
 copy.querySelector('[data-act=pop]').remove()
 copy.querySelectorAll('[data-local]').forEach(el=>el.remove())
 copy.querySelector('[data-tip]').textContent='Le regolazioni rapide agiscono sulla proiezione. Per le altre opzioni, torna alla finestra principale e premi / dopo aver chiuso la regia separata.'
 copy.querySelector('[data-status]').textContent=''
 return copy
}

// The local and detached desks share one operator session.
export function createDirector(night,lottery,stage,resources){
 let guest=null,showDesk
 // La finestra separata controlla la stessa sessione. Nessuna seconda acquisizione.
 const root=document.documentElement,desk=$('desk'),board=desk.querySelector('.console')
 let remote=null,remoteBoard=null,remoteScope=null,manualHide=false
 const crowd=stage.camera.createCrowd()
 const festival=stage.scenes.createFestival({
  crowd,choose,localDesk:desk,
  blocked:()=>{
   if(lottery.backingPlayer.mixer.black)return 'Ripristina la proiezione.'
   if(!stage.state.live||!stage.state.inHall)return 'Avvia la Giostra per andare in onda.'
   if(guest?.active)return 'Prima disconnetti Live Guest.'
   if(document.hidden||!stage.scenes.canProject()||document.querySelector('dialog[open]:not(#desk)'))return 'Attendi la fine dell’attività.'
   return ''
  },
  begin:()=>{stage.scenes.hold();expandTools(false)},
  end:()=>{if(stage.state.inHall&&!desk.open){stage.scenes.resume()}},
  changed:()=>night.nt.dirty(),
  automation:()=>{
   if(!stage.state.inHall)return
   if(showDesk?.active)stage.automation.pauseAuto()
   stage.automation.refresh()
  }
 })
 for(const [id,g] of Object.entries(stage.camera.games)){
  const b=document.createElement('button');b.dataset.act='cam-'+id;b.textContent=g.name+(g.key?' · '+g.key:'')
  board.querySelector('[data-games]').append(b)
 }
 function expandTools(open){
  $('slideTools').classList.toggle('expanded',open)
  $('moreLive').setAttribute('aria-expanded',String(open))
  $('moreLive').textContent=open?'Riduci':'Altri comandi'
 }
 $('moreLive').onclick=()=>expandTools(!$('slideTools').classList.contains('expanded'))
 function hideCommands(hide){
  manualHide=hide;root.classList.toggle('clean',hide)
  if(!hide)stage.scenes.controls()
 }
 function openDesk(){
  if(lottery.backingPlayer.mixer.black&&!remoteBoard)return
  if(remote&&!remote.closed){remote.focus();return}
  if(desk.open){board.closeOptions?.(false);desk.close();return}
  if(document.querySelector('dialog[open]')||stage.state.playing||stage.state.capturing||lottery.karaoke.singing||!lottery.groupBox.hidden)return
  stage.scenes.hold();desk.showModal();monitor.refreshDesk(board)
 }
 $('deskLive').onclick=$('deskHome').onclick=openDesk
 // The start panel follows the existing home, including the historic theme.
 $('launchpad').open=matchMedia('(min-width: 840px) and (min-height: 680px)').matches
 $('startNew').onclick=()=>{
  $('nightHome').click()
  if($('nights').open)$('newNight').click()
 }
 $('startResume').onclick=()=>$('nightHome').click()
 $('startDemo').onclick=()=>stage.scenes.demoMenu()
 $('startCheck').onclick=()=>stage.devices.openDevices()
 desk.onclose=()=>{stage.scenes.controls();if(!document.querySelector('dialog[open]')){stage.scenes.resume();lottery.schedule()}}
 function guestUnavailable(){
  if(showDesk?.active)return 'Prima chiudi la scaletta.'
  if(lottery.backingPlayer.mixer.black)return 'Prima ripristina la proiezione.'
  if(!stage.state.live)return 'Prima avvia Slideshow o Giostra dalla regia.'
  if(stage.state.locked||lottery.busy||document.querySelector('dialog[open]:not(#desk)'))return 'Attendi la fine dell’attività.'
  return ''
 }
 let guestPaused=false
 function guestChanged(){
  const paused=!!guest?.active
  if(paused!==guestPaused){
   guestPaused=paused
   if(paused){festival.stop();crowd.reset()}
   stage.automation.resetClock()
   if(!paused)stage.automation.planTake()
  }
  lottery.backingPlayer.mix()
  if(remoteBoard&&!remote.closed)monitor.refreshDesk(remoteBoard)
 }
 function createDirectorScope(win){
  const scope=resources.child()
  scope.listen(win,'pagehide',()=>endDirector(win),{once:true})
  return scope
 }
 function disconnectDirectorServices(box){
  box?.audience?.close()
  box?.stopPhone?.()
  showDesk?.unbind(box)
 }
 function endDirector(win){
  if(remote!==win)return
  remoteScope?.dispose()
  remoteScope=null
  disconnectDirectorServices(remoteBoard)
  stage.scenes.cancel()
  const old=guest
  guest=remote=remoteBoard=null
  document.documentElement.classList.remove('separateDirector')
  old?.destroy()
  hideCommands(false)
 }
 function openGuest(){
  const activeDesk=remoteBoard||board
  activeDesk.closeOptions?.(false)
  if(remoteBoard&&remote&&!remote.closed){remote.focus();guest?.show();return}
  if($('settings').open)$('settings').close()
  if(!desk.open)openDesk()
  if(!desk.open)return
  const intro=board.querySelector('[data-guest-intro]')
  intro.hidden=false
  board.querySelector('[data-guest-open]').setAttribute('aria-expanded','true')
  DirectorUI.focus(intro.querySelector('button'))
 }
 function openPhone(){
  if(!remoteBoard||remote?.closed)detach()
  if(!remoteBoard||remote?.closed){
   const btn=board.querySelector('[data-phone-open]')
   btn.textContent='Consenti i popup · Riprova Telefono'
   return
  }
  remote.focus()
  const btn=remoteBoard.querySelector('[data-mobile]')
  if(btn.getAttribute('aria-expanded')!=='true')btn.click()
  DirectorUI.focus(remoteBoard.querySelector('[data-pair]'))
 }
 function attachDirectorGuest(box){
  box.querySelector('[data-guest-open]').setAttribute('aria-expanded','false')
  return LiveGuest.attach(box,{
   available:guestUnavailable,
   changed:guestChanged,
   mixer:lottery.backingPlayer.mixer,
   cameraStream:opts=>stage.devices.guestCamera(opts),
   orb:()=>$(stage.state.inHall?'orbPane':'crystal'),
   webcam:()=>stage.devices.cameraChoice()
  })
 }
 function detach(withGuest=false){
  board.closeOptions?.(false)
  if(remote?.closed)endDirector(remote)
  const win=openDirectorWindow(board)
  if(!win)return
  remote=win
  remoteScope=createDirectorScope(win)
  document.documentElement.classList.add('separateDirector')
  const doc=win.document
  prepareDirectorDocument(doc,lottery.identity.eventName)
  remoteBoard=copyDirectorBoard(doc,board)
  wireDesk(remoteBoard);remoteScope.listen(win,'keydown',keyBindings.shortcuts,true)
  guest=attachDirectorGuest(remoteBoard)
  if(withGuest)guest.show()
  desk.close();hideCommands(true);monitor.refreshDesk(remoteBoard)
 }
 const optionsPanel=createDirectorSettings(night,lottery,stage,Object.freeze({
  openDesk, openGuest, openPhone,
  get board(){return board},
  get desk(){return desk},
  get guest(){return guest},
  get monitor(){return monitor},
  get remoteBoard(){return remoteBoard},
  get showDesk(){return showDesk}
 }))
 const monitor=createDirectorStatus(night,lottery,stage.readStatus,Object.freeze({
  crowd, festival,
  get board(){return board},
  get desk(){return desk},
  get guest(){return guest},
  get manualHide(){return manualHide},
  get passPlayer(){return passPlayer},
  get remoteBoard(){return remoteBoard},
  get showDesk(){return showDesk}
 }))
 function switchScene(mode,instant){
  stage.scenes.goToScene(mode==='hall',instant,instant&&remote&&!remote.closed?remote:window)
 }
 const blackout=document.createElement('div')
 blackout.dataset.blackout='';blackout.hidden=true
 if(blackout.showPopover)blackout.popover='manual'
 blackout.style.cssText='position:fixed;inset:0;z-index:2147483647;background:black;cursor:none;max-width:none;max-height:none;width:100%;height:100%;margin:0;border:none;padding:0'
 document.body.append(blackout)
 // When the countdown closes the local desk, keep the curtain over the show.
 resources.observe(()=>{
  if(lottery.backingPlayer.mixer.black&&!desk.open&&blackout.parentElement===desk){
   document.body.append(blackout);blackout.showPopover?.()
  }
 },[desk,{attributes:true,attributeFilter:['open']}])
 blackout.ondblclick=()=>{if(lottery.backingPlayer.mixer.black&&!remoteBoard)emergency('black')}
 function redrawStudio(){
  board.syncStudio?.()
  if(remoteBoard&&!remote.closed)remoteBoard.syncStudio?.()
 }
 function emergency(key){
  lottery.backingPlayer.mixer.toggle(key)
  if(key==='black'){
   if(!lottery.backingPlayer.mixer.black)blackout.hidePopover?.()
   blackout.hidden=!lottery.backingPlayer.mixer.black
   if(lottery.backingPlayer.mixer.black){
    lottery.interrupt()
    stage.scenes.cancel()
    if(desk.open&&!remoteBoard)desk.append(blackout)
    blackout.showPopover?.()
   }else if(blackout.parentElement!==document.body)document.body.append(blackout)
   if(lottery.backingPlayer.mixer.black){
    showDesk?.suspend()
    stage.devices.releaseInputs(true);festival.disarm()
    night.participation.arena.pause()
    guest?.stop('Proiezione oscurata. Sorgente disconnessa.')
    stage.automation.pauseClock()
   }else{stage.automation.planTake();lottery.schedule()}
  }
  remoteBoard?.audience?.changed()
  redrawStudio()
 }
 function wireStudio(box){
  const q=k=>box.querySelector('[data-'+k+']')
  const rows=q('channels')
  rows.replaceChildren()
  const set=(el,key,v)=>{if(el[key]!==v)el[key]=v}
  const levels=[]
  for(const [key,name] of Object.entries(lottery.backingPlayer.mixer.channels)){
   const line=box.ownerDocument.createElement('div')
   line.innerHTML='<label>'+name+'<input type="range" min="0" max="100" data-mix="'+key+'" aria-label="'+name+'"><output></output></label><button data-mute="'+key+'" aria-label="Silenzia '+name+'">Muto</button>'
   const slider=line.querySelector('input'),read=line.querySelector('output'),mute=line.querySelector('button')
   slider.oninput=()=>{lottery.backingPlayer.mixer.set(key,+slider.value);redrawStudio()}
   slider.onchange=()=>night.nt.flush().catch(()=>{})
   mute.onclick=()=>{lottery.backingPlayer.mixer.toggle(key);redrawStudio()}
   rows.append(line)
   levels.push(()=>{
    const value=lottery.backingPlayer.mixer.raw(key)
    set(slider,'value',String(value));set(read,'value',value+'%')
    const state=String(lottery.backingPlayer.mixer.muted(key))
    if(mute.getAttribute('aria-pressed')!==state)mute.setAttribute('aria-pressed',state)
   })
  }
  const selectors=box.querySelectorAll('[data-mix-option]')
  for(const el of selectors)el.onchange=()=>{
   const key=el.dataset.mixOption
   lottery.backingPlayer.mixer.set(key,key==='effect'?el.value:+el.value);redrawStudio();night.nt.flush().catch(()=>{})
  }
  const updateCatalog=SceneCatalog.bind(box,showDesk,{
   remote:box!==board,
   guest:openGuest,
   detach(key,step){
    detach()
    if(remoteBoard){remoteBoard.selectCue(key,step);remoteBoard.openStudio('scene')}
   },
   info(key,step){
    const dance=key==='hall',tree=key==='backTree',media=dance||key==='slides'
    const orb=media&&(!!step?.frame||check(dance?'orbEnabled':'slideOrb'))
    const src=tree&&night.classic?'assets/albero.png':media&&(!dance||orb)?stage.media.preview:''
    const style=lottery.identity.branding.title()
    const pos=media?EventTitle.position(style,key):{x:50,y:tree?5:50}
    return {src,x:pos.x,y:pos.y,black:lottery.backingPlayer.mixer.black,frame:orb?step?.frame||PresentationControls.frame(key):'',
     title:tree||media&&style.visible[key]&&step?.decor!=='hide'?lottery.identity.eventName:'',
     directReason:!stage.scenes.canProject()?'Attendi la fine dell’attività.':tree&&!stage.state.live?'Sei già nella schermata iniziale.':'',
     toolReason:key==='guest'&&showDesk.active?'Passa a regia libera prima di collegare un ospite.':'',
     info:media?(dance?'Microfono · '+$('hallStyle').selectedOptions[0].text+' · ':'')+(orb?Passage.labels[step?.frame]||PresentationControls.frameName(key):'Schermo intero')+' · '+stage.media.count+' foto':''}
   }
  })
  q('load-song').onclick=()=>q('song-file').click()
  q('song-file').onchange=e=>{lottery.backingPlayer.chooseBacking(e.target.files[0]);e.target.value=''}
  q('mix-play').onclick=()=>lottery.backingPlayer.setBacking(lottery.backingPlayer.waitingGesture||!lottery.backingPlayer.wantsMusic)
  q('quiet').onclick=()=>emergency('quiet')
  q('black').onclick=()=>emergency('black')
  box.openStudio=key=>{
   for(const tab of box.querySelectorAll('[data-tab]')){
    const show=key===tab.dataset.tab
    if(show&&!['show','scene'].includes(key))box.chooseLayout?.('advanced')
    if(tab.dataset.tab==='show')tab.textContent=show?'Nascondi scaletta':'Scaletta e giochi'
    if(tab.dataset.tab==='scene')tab.textContent=show?'Chiudi scene':'Scene'
    tab.setAttribute('aria-expanded',String(show))
    q('pane="'+tab.dataset.tab+'"').hidden=!show
   }
   box.syncStudio()
  }
  for(const tab of box.querySelectorAll('[data-tab]'))tab.onclick=()=>box.openStudio(tab.getAttribute('aria-expanded')==='true'?'':tab.dataset.tab)
  function pressed(button,state,label){
   if(button.getAttribute('aria-pressed')!==String(state))button.setAttribute('aria-pressed',String(state))
   set(button,'textContent',label)
  }
  box.syncStudio=()=>{
   pressed(q('quiet'),lottery.backingPlayer.mixer.quiet,lottery.backingPlayer.mixer.quiet?'Riattiva · Alt U':'Silenzio · Alt U')
   pressed(q('black'),lottery.backingPlayer.mixer.black,lottery.backingPlayer.mixer.black?'Ripristina · Alt B':'Buio · Alt B')
   const summary=lottery.backingPlayer.mixer.black?'Buio e audio spento':lottery.backingPlayer.mixer.quiet||!lottery.on?'Uscita silenziata':lottery.backingPlayer.mixer.reduced?'Sottofondo ridotto':mutedSummary()
   set(q('mix-state'),'textContent',summary)
   set(q('volume'),'value',$('level').value);set(q('level'),'textContent',$('level').value+'%')
   if(box===remoteBoard&&guest)guest.syncVolume()
   if(!q('pane="mixer"').hidden){
    levels.forEach(sync=>sync())
    set(q('mix-play'),'disabled',!lottery.backingPlayer.trackUrl||stage.state.inHall||stage.state.activeAlarm||stage.state.playing||lottery.karaoke.singing)
    set(q('mix-play'),'textContent',lottery.backingPlayer.wantsMusic&&!lottery.backingPlayer.waitingGesture?'Pausa':'Riprendi')
    set(q('song-name'),'textContent',lottery.backingPlayer.candidate?'Apertura…':$('trackInfo').textContent.startsWith('Brano non')?$('trackInfo').textContent:!lottery.backingPlayer.trackUrl?'Nessun brano':stage.state.inHall?'Sottofondo in pausa in Giostra':lottery.backingPlayer.trackName||'Sottofondo incluso')
   }
   const cfg=lottery.backingPlayer.mixer.config
   for(const el of selectors)set(el,'value',String(cfg[el.dataset.mixOption]))
   if(!q('pane="scene"').hidden)updateCatalog()
  }
  function mutedSummary(){
   const names=Object.keys(lottery.backingPlayer.mixer.channels).filter(k=>lottery.backingPlayer.mixer.muted(k)||!lottery.backingPlayer.mixer.raw(k)).map(k=>lottery.backingPlayer.mixer.channels[k])
   return names.length?'Muto · '+names.join(', '):'Musica '+$('level').value+'%'
  }
 }

 const passPlayer=PassagePlayer(lottery.backingPlayer)
 function switchPass(step){
  stage.scenes.setPass(step)
  passPlayer.load(step)
 }
 showDesk=createShowDesk(night.nt,resources,{
  song(file,id='arenaAudio'){
   const node=lottery.backingPlayer.localAudio(file)
   node.id=id;node.hidden=true
   document.body.append(node)
   return node
  },
  dispose(node){lottery.backingPlayer.disposeAudio(node);node.remove()},
  liveChanged:()=>remoteBoard?.audience?.changed(),
  livePoll:()=>remoteBoard?.audience?.poll(),
  backup:()=>downloadTemp(new Blob([Nights.backup(night.nt.row)],{type:'application/json'}),'Serata-'+night.nt.row.day+'-arena.json'),
  detach:()=>{detach();remoteBoard?.openStudio('show')},photos:()=>stage.media.count,recording:()=>stage.state.recording||crowd.recording,
  moment:()=>$('momentText').value.trim()||night.theme.moment||'È l’ora dello sbusto!',
  wishes:()=>$('wishes').value.trim()||night.theme.wishes,
  hasFinale:()=>stage.media.hasFinale,
  hall:()=>stage.state.inHall,
  scene:()=>stage.state.scene,
  reason:()=>night.loadFailure?'Recupera la serata da Serate prima di procedere.':lottery.demo?'Esci dalla demo.':lottery.backingPlayer.mixer.black?'Ripristina la proiezione.':guest?.active?'Disconnetti Live Guest.':stage.state.countdown||stage.state.scheduled||check('countEnabled')?'Finale programmato. Dalla schermata iniziale cerca Countdown nella regia principale e disattiva il conto alla rovescia per usare la scaletta.':stage.state.capturing||crowd.recording?'Attendi la fine della ripresa.':festival.active?'Ferma il gioco o il contenuto in onda.':'Concludi l’attività o chiudi il pannello principale.',
  ready:()=>!night.loadFailure&&!lottery.demo&&!guest?.active&&!stage.state.pending&&!stage.state.capturing&&!stage.state.playing&&!stage.state.activeAlarm&&!lottery.busy&&!lottery.karaoke.singing&&lottery.groupBox.hidden&&
     !stage.state.countdown&&!stage.state.scheduled&&!check('countEnabled')&&!lottery.backingPlayer.mixer.black&&!festival.active&&!crowd.recording&&!document.querySelector('dialog[open]:not(#desk)'),
  sceneTo(key,step){
   remoteBoard?.audience?.hide()
   switchPass(['canzone','lupi'].includes(key)?{...step,music:'mute'}:step)
   lottery.pauseTurn()
   stage.automation.pauseAuto()
   if(key==='backTree'){
    if(stage.state.live)stage.scenes.leaveProjection()
    else lottery.schedule()
   }else if(key==='hall'||key==='slides'){
    const hallMode=key==='hall'
    if(!stage.state.live||stage.state.inHall!==hallMode){
     stage.scenes.start(hallMode)
    }else{lottery.backingPlayer.mixer.transition();stage.scenes.updateOrb();stage.media.resumeAlbum()}
   }else if(!key){if(stage.state.live)stage.scenes.leaveProjection();else lottery.schedule()}
   else if(key==='finale'&&!showDesk.cover)stage.media.startFilm(true)
   else{stage.media.pauseAlbum();if(stage.state.inHall)crowd.reset();lottery.backingPlayer.mixer.transition()}
  },
  release(){switchPass(null);stage.automation.pauseAuto();stage.scenes.hallButtons();stage.scenes.updateOrb();stage.scenes.resume();lottery.schedule()}
 })
 const remoteDirector=createRemoteDirector({StageGames,StagePlan,StageProtocol})
 const handset=remoteDirector.connect(showDesk,night.nt.row.show,consent=>({
  consent,capture:stage.devices.active,projecting:stage.state.live,hall:stage.state.inHall,visible:!document.hidden,
  canOperate:!stage.state.pending,storageReady:stage.media.storageReady,
  videoReady:stage.camera.videoReady,
  hasPictures:stage.media.hasPictures,
  automation:stage.automation.automationStatus().mode,black:lottery.backingPlayer.mixer.black,muted:lottery.backingPlayer.mixer.quiet,volume:+$('level').value,
  activity:stage.state.capturing?stage.state.activity+' in corso':stage.state.playing?'Proiezione':guest?.active?'Ospite':''
 }),{
  pauseAuto:stage.automation.pauseAuto,quiet:()=>emergency('quiet'),
  volume:delta=>lottery.backingPlayer.mixer.set('music',Math.min(100,Math.max(0,+$('level').value+delta))),
  picture:()=>$('skipSlide').click(),effect:()=>remoteBoard?.querySelector('[data-act=visual]').click(),
  capture:key=>stage.camera.begin(key==='video',key,true)
 })
 function wireDesk(box){
  showDesk.bind(box,box!==board)
  if(box!==board){
   const quiet=()=>lottery.backingPlayer.mixer.black||document.hidden
   const free=()=>!quiet()&&!stage.state.playing&&!stage.state.capturing&&!stage.state.activeAlarm&&!stage.state.countdown&&!guest?.active&&!festival.active&&!lottery.busy&&!document.querySelector('dialog[open]')
   box.audience=LiveAudience(box,{
    clubs:()=>showDesk.clubs,lockTeams:()=>showDesk.locked,game:()=>showDesk.audience,board:()=>showDesk.board,village:()=>showDesk.village,syncArena:showDesk.syncArena,quiet,
    onAir:()=>showDesk.cover&&showDesk.state.key===showDesk.state.kind,
    allowInvite:()=>free()&&(!showDesk.cover||showDesk.state.key==='welcome'),
    allowPulse:()=>free()&&stage.state.live&&!showDesk.cover
   })
  }
  box.syncFestival=festival.bind(box)
  box.querySelector('[data-session-toggle]').onclick=stage.devices.toggleSession
  box.querySelector('[data-song-toggle]').onclick=()=>passPlayer.toggle()
  wireStudio(box)
  DeskControl.bind(box,{
   detached:box!==board,
   state:()=>showDesk.state,
   capture:()=>stage.devices.active,
   automationStatus:stage.automation.automationStatus,pauseAuto:stage.automation.pauseAuto,resumeAuto:stage.automation.resumeAuto,
   clearAuto:()=>{if(stage.automation.automationStatus().canClear){stage.automation.disableAuto();night.nt.dirty()}},
   ...handset,
   projectionVisible:()=>!document.hidden&&!lottery.backingPlayer.mixer.black&&!document.querySelector('dialog[open]')&&!!remoteBoard,
   jump:()=>showDesk.command('slides'),
   off:()=>showDesk.suspend(),
   resume:closed=>showDesk.command(closed?'return-round':'resume'),
   hint:()=>passPlayer.notice|| (lottery.backingPlayer.mixer.black?'Ripristina la proiezione per continuare.':stage.state.capturing?'Ripresa in corso · Esc per annullare':guest?.active?'Disconnetti Live Guest per scattare.':showDesk.cover?'Riprese sospese durante '+showDesk.state.label+'. Vai alle foto per scattare.':!stage.state.live?'Per scattare avvia Slideshow o Giostra.':stage.state.playing||stage.state.activeAlarm||stage.state.countdown?'Attendi la fine della proiezione.':showDesk.active?'Scaletta attiva · riprese automatiche sospese':stage.media.folderSelected?'Salvataggio nella cartella della serata':'Salvataggio tramite download')
  })
  if(box===board){
   box.querySelector('[data-phone-open]').onclick=openPhone
   const intro=box.querySelector('[data-guest-intro]'),button=box.querySelector('[data-guest-open]')
   button.onclick=()=>{
    if(intro.hidden)return openGuest()
    intro.hidden=true;button.setAttribute('aria-expanded','false')
   }
   intro.querySelector('button').onclick=()=>detach(true)
  }
  box.syncPresentation=PresentationControls.bind(box,{
   active:()=>stage.state.scene,
   locked:()=>!!(guest?.active||stage.state.locked||lottery.busy||document.querySelector('dialog[open]:not(#desk)')),
   title:lottery.identity.branding.title,updateOrb:stage.scenes.updateOrb,accept:stage.media.selectPhotos,
   commit:theme=>{
    if(theme)lottery.identity.showBrand()
    else if(stage.state.live)lottery.identity.branding.project(stage.state.inHall?'hall':'slides')
    night.nt.dirty()
   }
  })
  optionsPanel.fastControls(box)
  const panel=box.querySelector('[data-inspect]')
  panel.ontoggle=()=>{if(panel.open)StageBrio.update(box,monitor.diagnostics())}
  box.querySelector('[data-capacity]').onclick=stage.media.checkStorage
  box.querySelector('[data-report]').onclick=()=>downloadTemp(new Blob([JSON.stringify({...StageBrio.metrics(),...monitor.diagnostics()},null,2)],{type:'application/json'}),'StageBrio-diagnostica.json')
  DirectorUI.bind(box,{...optionsPanel.navigation,refresh:()=>monitor.refreshDesk(box)})
  if(box===board)resources.listen(desk.querySelector('.close'),'click',()=>box.closeOptions(false))

  const choose=box.querySelector('[data-act=folder]'),host=box.ownerDocument.defaultView
  const input=box.querySelector('[data-reel-files]')
  input.onchange=()=>{
   if(input.files.length)stage.media.selectReel(input.files)
   input.value='';monitor.refreshDesk(box)
  }
  choose.onclick=async e=>{
   e.stopPropagation()
   if(!host.showDirectoryPicker){input.click();return}
   try{
    await stage.media.connectFolder(await host.showDirectoryPicker({mode:'readwrite'}))
    monitor.refreshDesk(box)
   }catch(err){if(err.name!=='AbortError')stage.camera.camNotice('Cartella non accessibile. Riprova con una cartella dedicata alla festa.')}
  }
  for(const toggle of box.querySelectorAll('[data-auto-id]'))toggle.onchange=()=>{
   if(toggle.disabled||guest?.active||stage.state.busy)return monitor.refreshDesk(box)
   if(!stage.state.live&&(box!==board||lottery.busy||lottery.backingPlayer.mixer.black||!box.hasAttribute('data-configuring')))return monitor.refreshDesk(box)
   const id=toggle.dataset.autoId
   $(id).checked=toggle.checked;$(id).onchange()
   if(stage.state.live)stage.camera.initCameraMode()
   night.nt.dirty();monitor.refreshDesk(box)
  }
  box.querySelector('[data-volume]').oninput=e=>{
   $('level').value=e.target.value;night.nt.dirty();lottery.backingPlayer.mix();monitor.setText(box.querySelector('[data-level]'),e.target.value+'%');
  }
  box.onclick=e=>{
   const b=e.target.closest('[data-act]');if(!b||b.disabled||stage.state.pending)return
   const a=b.dataset.act
   if(lottery.backingPlayer.mixer.black&&a!=='stop')return
   if(showDesk.cover&&!['pop','stop'].includes(a))return
   if(a==='stop'&&showDesk.cover){if(!showDesk.confirming)showDesk.suspend();return}
   if(a==='settings')return optionsPanel.goOption({panel:'settings',target:'eventSuffix'},box)
   if(a==='timingBtn')return optionsPanel.goOption({panel:'intervals',target:'duration'},box)
   if(a==='devices')return optionsPanel.goOption({panel:'devices',target:'cameraChoice'},box)
   if(a==='pop')return detach()
   if(a==='showOrb'){$('showOrb').click();monitor.refreshDesk(box);return}
   if(a==='hide'){hideCommands(!manualHide);if(desk.open)desk.close();return}
   if(a==='stop'){if(festival.active)festival.stop();else if(stage.state.playing)stage.media.endFilm();else stage.camera.cancel();return}
   if(stage.state.capturing||stage.state.playing||document.querySelector('dialog[open]:not(#desk)'))return
   if(desk.open)desk.close()
   const host=box.ownerDocument.defaultView
   if(a==='demoMenu')stage.scenes.demoMenu(host)
   else if(a==='resetGame')stage.scenes.requestReset(host)
   else if(a==='backTree')stage.scenes.requestTree(host)
   else if(a.startsWith('cam-')){const k=a.slice(4);stage.camera.begin(!!stage.camera.games[k].movie,k)}
   else if(['hall','slides'].includes(a))switchScene(a,box===remoteBoard)
   else if(a==='media')stage.media.openTakes()
   else if(a==='people')$(lottery.phase==='home'?'join':'manageLive')?.click()
   else if(a==='visual'){const v=$('liveStyle');v.selectedIndex=(v.selectedIndex+1)%v.length;v.onchange()}
   else if(a==='nextTurn'&&!lottery.busy&&!stage.state.live&&lottery.phase==='home'){
    if(DrawSession.canStart(lottery.rosterEditor.draft))lottery.begin(lottery.copyList(lottery.rosterEditor.draft),false)
   }
   else if(a==='nextTurn'&&!lottery.busy&&!stage.state.live)$(lottery.phase==='ready'?'shake':lottery.phase==='stage'?'applause':'next')?.click()
   else if(a==='replay'||a==='finale')stage.media.startFilm(a==='finale')
   else $(a)?.click()
  }
 }
 wireDesk(board)
 resources.listen(document,'visibilitychange',()=>remoteBoard?.audience?.changed())
 resources.interval(()=>{
  festival.tick()
  if(remote?.closed)endDirector(remote)
  if(remoteBoard&&!remote.document.hidden)monitor.refreshDesk(remoteBoard)
  if(desk.open&&!document.hidden)monitor.refreshDesk(board)
 },350)
 const keyBindings=createDirectorKeys(night,lottery,stage,Object.freeze({
  emergency, festival, hideCommands, openDesk, openGuest,
  switchScene,
  get board(){return board},
  get desk(){return desk},
  get guest(){return guest},
  get manualHide(){return manualHide},
  get remote(){return remote},
  get remoteBoard(){return remoteBoard},
  get showDesk(){return showDesk}
 }))
 resources.listen(window,'keydown',keyBindings.shortcuts,true)
 function leave(){
  festival.disarm()
  const win=remote
  if(win){
   try{endDirector(win)}finally{win.close()}
  }
 }

 // The projection can request an action without knowing which window is open.
 const projection=Object.freeze({
  openDesk,expandTools,
  get deskOpen(){return desk.open},
  get covered(){return !!showDesk?.cover},
  get planActive(){return !!showDesk?.active},
  holdChange:()=>showDesk?.holdChange(),suspendPlan:()=>showDesk?.suspend(),
  get guestActive(){return !!guest?.active},
  get guestCamera(){return !!guest?.camera},
  get duck(){return !!guest?.duck},
  stopGuest:reason=>guest?.stop(reason),
  get crowdActive(){return !!crowd.active},
  resetCrowd:()=>crowd.reset(),
  get festivalActive(){return festival.active},
  get festivalAuto(){return festival.automatic},
  get pendingLabels(){return festival.pendingLabels},
  paintFestival:now=>festival.paint(now),enterFestival:()=>festival.enter(),
  stopFestival:resume=>festival.stop(resume),disarmFestival:resume=>festival.disarm(resume),
  audienceChanged:()=>remoteBoard?.audience?.changed(),
  clearConsent:()=>remoteBoard?.clearConsent?.(),
  refresh(){
   if(desk.open)monitor.refreshDesk(board)
   if(remoteBoard&&!remote.closed)monitor.refreshDesk(remoteBoard)
  }
 })
 const events=Object.freeze({
  get saving(){return !!(showDesk.confirming||crowd.saving)},
  get festivalConfig(){return festival.config},
  validateFestival:data=>festival.validate(data),loadFestival:data=>festival.load(data),
  closeDesk(){if(desk.open)desk.close()}
 })
 return Object.freeze({projection,events,leave})
}
