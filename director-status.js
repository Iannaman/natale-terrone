import { DrawSession, StageBrio } from './runtime-services.js'
import { $, check } from './stage-tools.js'

export function createDirectorStatus(night,lottery,stage,host){
 function setText(el,text){
  if(el.textContent!==text)el.textContent=text
 }
 function reflect(el,prop,value){
  if(el[prop]!==value)el[prop]=value
 }
 function diagnostics(){
  const track=(stage.cameraSession.currentTake?.stream||$('crowdVideo')?.srcObject)?.getVideoTracks()[0]?.getSettings()
  const measured=(stage.inHall||stage.activeAlarm)&&performance.now()-stage.frameStats.last<1600&&stage.frameStats.rate
  return {avSession:stage.inputs.active,crowdRecording:host.crowd.recording,liveGuest:host.guest?.status()||null,pending:stage.captures.unconfirmed(),source:track?.width?track.width+' × '+track.height:host.guest?.active?'Live Guest':null,
    profileFps:Number($('fps').value),effectFps:measured||null,scale:measured?stage.frameStats.scale:null,
    folderSelected:!!stage.captures.folder,availableMiB:stage.captures.info.availableMiB,folderAccess:stage.captures.folder?stage.captures.info.folderAccess:'none',lowQuota:stage.captures.info.lowQuota,storageWarning:stage.captures.info.lowQuota||$('nightStatus').dataset.error==='true'||!!stage.captures.error,
    scene:stage.activeAlarm?(night.classic?'sbusto':'finale'):stage.cameraSession.currentTake?'ripresa':stage.inHall?'giostra':stage.view.hidden?(night.classic?'albero':'inizio'):'slideshow'}
 }
 function refreshDesk(box){
  StageBrio.update(box,diagnostics())
  box.syncPresentation?.();box.syncStudio?.();box.syncFestival?.()
  if(box===host.remoteBoard)host.guest?.refresh()
  const q=s=>box.querySelector(s),live=!stage.view.hidden,normal=live&&!stage.activeAlarm&&!stage.priorTimer
  const dialog=document.querySelector('dialog[open]:not(#desk)'),locked=!!dialog||!!stage.cameraSession.currentTake||stage.reel.active
  const put=(s,v)=>setText(q(s),v)
  const configHint=q('[data-restrictions]')
  if(configHint)setText(configHint,live?'Durante la proiezione puoi regolare le riprese, il logo e le prestazioni. Per il gioco e le serate torna alla schermata iniziale.':'')
  if(q('.archiveDesk'))reflect(q('.archiveDesk'),'hidden',live||stage.reel.active||!!stage.cameraSession.currentTake)
  if(q('#nightDesk'))reflect(q('#nightDesk'),'disabled',live||lottery.busy||lottery.demo||locked)
  put('[data-event]',night.nt.row.title+(lottery.demo?' · DEMO':''))
  put('[data-source]',stage.captures.folder?'Cartella · '+stage.captures.folder.name:stage.selectedReel?'Finale · '+stage.selectedReel.length+' file selezionati':'Download automatici · Cartella da scegliere')
  const state=$('nightStatus'),storage=q('[data-storage]')
  setText(storage,state.textContent)
  if(storage.dataset.error!==state.dataset.error)storage.dataset.error=state.dataset.error
  const warning=q('[data-recovery]'),message=stage.recoverySummary()
  setText(warning,message);reflect(warning,'hidden',!message)
  const selection=lottery.phase==='home'?lottery.rosterEditor.draft:lottery.rosterAll
  const present=selection.filter(p=>p.present!==false)
  const canStart=DrawSession.canStart(selection)
  reflect(q('[data-act=demoMenu]'),'hidden',lottery.phase!=='home'||live)
  reflect(q('[data-act=resetGame]'),'hidden',lottery.phase==='home'||live)
  put('[data-act=resetGame]',lottery.demo?'Esci dalla demo':'Azzera sorteggio')
  put('[data-act=backTree]',(lottery.phase==='home'?night.initialScene:lottery.phase==='end'?'Riepilogo':lottery.demo?'Riprendi demo':'Riprendi sorteggio')+' · T')
  put('[data-act=nextTurn]',lottery.phase==='home'?'Avvia sorteggio · '+present.length:lottery.phase==='ready'?lottery.methods[lottery.method]:lottery.phase==='stage'?'Applausi!':$('next')?.textContent||'Avanza gioco')
  put('[data-status]',!$('camStatus').hidden?$('camStatus').textContent:stage.inHall&&!$('micNotice').hidden?$('micNote').textContent:'')
  const preparing=box===host.board&&!live&&box.hasAttribute('data-configuring')&&!lottery.busy&&!stage.activeAlarm&&!stage.priorTimer&&!lottery.backingPlayer.mixer.black
  for(const toggle of box.querySelectorAll('[data-auto-id]')){
   reflect(toggle,'checked',check(toggle.dataset.autoId));reflect(toggle,'disabled',locked||(!normal&&!preparing)||!!host.guest?.active)
  }
  for(const field of box.querySelectorAll('[data-fast]')){
   const src=$(field.dataset.fast),key=field.type==='checkbox'?'checked':'value'
   const disabled=locked||lottery.busy||stage.activeAlarm||!!stage.priorTimer
   if(disabled||field.type!=='number'||field.ownerDocument.activeElement!==field)reflect(field,key,src[key])
   reflect(field,'disabled',disabled)
  }
  for(const btn of box.querySelectorAll('[data-route]')){
   reflect(btn,'disabled',locked||lottery.busy||stage.activeAlarm||!!stage.priorTimer)
  }
  const scene=lottery.backingPlayer.mixer.black?'Buio':host.showDesk?.cover?host.showDesk.state.label:host.guest?.air?'Live Guest · IN ONDA':stage.reel.active?'Proiezione in corso':stage.cameraSession.currentTake?stage.games[stage.cameraSession.currentTake.kind].name+' · '+$('takeState').textContent:stage.activeAlarm?(night.classic?'Sbusto':'Finale'):stage.inHall?'Giostra':live?'Slideshow':lottery.phase==='home'?night.initialScene+' · attesa':lottery.phase==='end'?'Riepilogo':(night.classic?'Regalo ':'Estrazione ')+lottery.order.length+' di '+lottery.people.length
  put('[data-scene]',scene+(live&&stage.finish&&!stage.activeAlarm?(night.classic?' · Sbusto tra ':' · Finale tra ')+$('remaining').textContent:''))
  q('.onAir').toggleAttribute('data-recording',!!stage.cameraSession.currentTake||!!host.guest?.air||host.crowd.recording)
  const list=stage.capturePlan.remaining().filter(([key])=>check(key))
  put('[data-due]',!normal?'':host.crowd.recording?'Registrazione della folla in corso':stage.inputs.blocked('video')?'Riprese in pausa · riattiva la webcam':host.guest?.active?'Riprese sospese fino alla disconnessione':(stage.captures.error||stage.lowReserve())?'Automatismi sospesi':stage.cameraSession.currentTake?'Ripresa in corso':host.showDesk?.active?'Riprese automatiche in pausa · scaletta attiva':stage.autoPaused&&stage.autoEnabled()?'Riprese automatiche in pausa':host.desk.open?'Automatismi in pausa con la regia aperta':list.length?list.map(([k,t])=>({hallKiss:'Kiss Cam',autoMovie:'Video',autoGames:'Sfida'})[k]+' tra '+t+' s').join(' · '):'Nessuna ripresa programmata')
  put('[data-diag]',stage.captures.stats()+' · '+(stage.devicePanel.awake?'Schermo attivo':'Schermo automatico'))
  put('[data-count]',present.length+' / '+selection.length)
  const src=stage.cameraSession.currentTake?.stream
  const toggleSession=q('[data-session-toggle]')
  setText(toggleSession,stage.inputs.active||stage.inputs.pending?'Spegni webcam e microfono':'Attiva webcam e microfono per la serata')
  reflect(toggleSession,'disabled',lottery.backingPlayer.mixer.black||!stage.inputs.active&&!stage.inputs.pending&&!!(host.guest?.active||stage.cameraSession.currentTake||stage.reel.active||host.crowd.active))
  put('[data-session-status]',stage.devicePanel.message)
  put('[data-last-save]',stage.captures.lastSave)
  put('[data-mic]',stage.inputs.active||stage.hallStream?.active||lottery.applause.connected||src?.getAudioTracks().some(t=>t.readyState==='live')?'Attivo':stage.inHall?'Assente':'Inattivo')
  put('[data-cam]',host.crowd.recording?'REC · Folla':host.guest?.camera?'Live Guest':stage.inputs.active||src?.active?'Attiva':stage.cameraSession.currentTake?'In attesa':'Inattiva')
  const f=stage.frameStats
  const measured=(stage.inHall||stage.activeAlarm)&&performance.now()-f.last<1600&&f.rate
  put('[data-rate]',measured?f.rate+' fps · '+Math.round(f.scale*100)+'%':$('fps').value+' fps max')
  put('[data-people]','Presenti · '+present.length+' / '+selection.length)
  put('[data-roster]',selection.map(p=>p.name+(p.present===false?' (assente)':'')).join(' · ')||'Nessun partecipante')
  reflect(q('[data-volume]'),'value',$('level').value)
  put('[data-level]',$('level').value+'%')
  reflect(q('meter'),'value',stage.visuals.level)
  put('[data-act=hide]',host.manualHide?'Mostra comandi · H':'Nascondi comandi · H')
  put('[data-act=musicQuick]',lottery.backingPlayer.wantsMusic&&!lottery.backingPlayer.waitingGesture?'Pausa musica · M':'Riprendi musica · M')
  reflect(q('[data-live-tools]'),'hidden',!live)
  reflect(q('[data-act=manualDraw]'),'hidden',live||lottery.method!=='beat'||lottery.phase!=='ready')
  for(const [name,selected] of [['slides',live&&!stage.inHall],['hall',stage.inHall],['backTree',!live]]){
   const sceneButton=q('[data-act='+name+']')
   const activeScene=selected&&!host.showDesk?.cover&&!lottery.backingPlayer.mixer.black
   sceneButton.toggleAttribute('data-selected',!!activeScene)
   if(sceneButton.getAttribute('aria-pressed')!==String(!!activeScene))sceneButton.setAttribute('aria-pressed',String(!!activeScene))
  }
  const video=q('.mini video'),img=q('.mini img'),canvas=q('.mini canvas')
  if(video.srcObject!==(src||null)){video.srcObject=src||null;if(src){video.muted=true;video.play().catch(()=>{})}}
  reflect(video,'hidden',!src);reflect(video.style,'transform',check('mirror')?'scaleX(-1)':'')
  const pic=host.festival.active?null:$('previewFrame').querySelector('img')||stage.stageFilm.querySelector('img')||(live&&!stage.activeAlarm&&(!stage.inHall||!$('movieOrb').hidden)&&stage.album.lastElementChild)
  reflect(img,'hidden',!!host.guest?.air||!!src||!pic);if(!img.hidden&&img.src!==pic.src)img.src=pic.src
  reflect(canvas,'hidden',host.festival.active||!!host.guest?.air||!!src||!!pic||(!stage.inHall&&!stage.activeAlarm))
  if(!canvas.hidden&&canvas.clientWidth){const c=stage.visuals.canvas;if(c.width&&c.height)canvas.getContext('2d').drawImage(c,0,0,280,158)}
  if(host.showDesk?.cover||lottery.backingPlayer.mixer.black)img.hidden=video.hidden=canvas.hidden=true
  const placeholder=q('.mini span')
  reflect(placeholder,'hidden',!(canvas.hidden&&img.hidden&&video.hidden))
  if(!placeholder.hidden)setText(placeholder,lottery.backingPlayer.mixer.black||host.showDesk?.cover?scene:host.festival.active?host.festival.label:host.guest?.air?'Ospite in onda':stage.reel.active?'In proiezione':live?(night.classic?'Villaggio':'Palco'):lottery.phase==='home'?lottery.identity.eventName:lottery.phase==='end'?'Riepilogo':!$('result').hidden?$('result').querySelector('h1')?.textContent||(night.classic?'Regalo':'Estrazione'):$('head').querySelector('h1')?.textContent||night.initialScene)
  for(const b of box.querySelectorAll('[data-act]')){
   const a=b.dataset.act
   let disabled=!!dialog||!!stage.cameraSession.currentTake||stage.reel.active
   if(a==='stop'){
    disabled=host.showDesk?.cover?host.showDesk.confirming:!stage.cameraSession.currentTake&&!stage.reel.active&&!host.festival.active
    setText(b,host.showDesk?.cover?'Fuori onda · Esc':'Annulla · Esc')
   }
   else if(a.startsWith('cam-'))disabled||=!normal
   else if(a==='timingBtn')disabled||=stage.activeAlarm||lottery.busy||!!stage.priorTimer
   else if(a==='slides')disabled||=!stage.canProject()||live&&!stage.inHall
   else if(a==='hall')disabled||=!stage.canProject()||stage.inHall
   else if(a==='resetGame'||a==='demoMenu')disabled||=lottery.busy||live
   else if(a==='backTree')disabled||=!live
   else if(a==='showOrb'){
    disabled||=!normal
    const pressed=String(stage.passFrame())
    if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed)
    setText(b,stage.passFrame()?'Nascondi cornice':'Mostra cornice')
   }
   else if(a==='retryHall')disabled||=!stage.inHall
   else if(a==='visual')disabled||=!stage.inHall&&!stage.activeAlarm
   else if(a==='nextTurn')disabled||=live||lottery.busy||(lottery.phase==='home'?!canStart:!['ready','stage','reveal','pair','celebrate'].includes(lottery.phase))
   else if(a==='manualDraw')disabled||=live||lottery.busy||lottery.phase!=='ready'||lottery.method!=='beat'
   else if(a==='settings')disabled||=live||lottery.busy
   else if(a==='people')disabled||=live||lottery.phase!=='home'&&(lottery.demo||lottery.phase!=='ready')
   else if(a==='replay')disabled||=!stage.savedMedia.some(m=>m.movie&&!m.recovered)||stage.activeAlarm
   else if(a==='skipSlide')disabled||=!normal||stage.photos.count<2
   else if(a==='toggleAuto')disabled||=!normal||!stage.autoEnabled()
   else if(a==='musicQuick')disabled||=stage.inHall||stage.activeAlarm
   else if(a==='largerOrb'||a==='smallerOrb')disabled||=!normal||!stage.inHall&&!check('slideOrb')
   else if(a==='finale'||a==='devices'||a==='media')disabled||=stage.activeAlarm||lottery.busy
   if(host.showDesk?.cover&&!['pop','stop'].includes(a))disabled=true
   if(lottery.backingPlayer.mixer.black&&a!=='stop')disabled=true
   if(host.guest?.active&&!['full','musicQuick','visual','largerOrb','smallerOrb','skipSlide'].includes(a))disabled=true
   reflect(b,'disabled',disabled)
   const tip=!disabled?'':lottery.backingPlayer.mixer.black?'Ripristina la proiezione con Alt + B':host.showDesk?.cover?'Vai alle foto o passa a regia libera':stage.cameraSession.currentTake?'Attendi la fine della ripresa':stage.reel.active?'Termina la proiezione con Esc':dialog?'Chiudi il pannello aperto':host.guest?.active?'Prima disconnetti l’ospite':live&&(a==='settings'||a==='people')?night.backLabel+' per modificare queste opzioni':a.startsWith('cam-')&&!live?'Avvia Slideshow o Giostra':a==='nextTurn'&&!canStart&&lottery.phase==='home'?'Servono almeno due presenti con nomi diversi':a==='replay'?'Registra prima un video':
    a==='stop'?'Nessuna ripresa o attività da interrompere':a==='toggleAuto'?'Avvia Slideshow o Giostra e seleziona un automatismo':
    a==='backTree'?'Sei già nella schermata iniziale':a==='skipSlide'?'Carica almeno due immagini':
    a==='visual'||a==='retryHall'?'Avvia Giostra':a==='musicQuick'&&stage.inHall?'Il sottofondo è sospeso in Giostra':
    a==='slides'&&live&&!stage.inHall||a==='hall'&&stage.inHall?'Scena già in onda':'Concludi l’attività corrente per usare questo comando'
   reflect(b,'title',tip)
  }
  const song=q('[data-song-toggle]')
  reflect(song,'hidden',!host.passPlayer.loaded)
  if(host.passPlayer.loaded)setText(song,host.passPlayer.paused?'Riproduci brano':'Pausa brano')
  box.syncOperator?.()
  box.syncOptions?.(preparing)
 }

 return Object.freeze({
  diagnostics, refreshDesk, setText
 })
}
