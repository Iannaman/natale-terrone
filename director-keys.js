import { $, check } from './stage-tools.js'

export function createDirectorKeys(night,lottery,stage,host){
 function shortcuts(e){
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&['b','u'].includes(e.key.toLowerCase())){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)host.emergency(e.key.toLowerCase()==='b'?'black':'quiet')
   return
  }
  if(lottery.backingPlayer.mixer.black&&e.view!==host.remote){e.preventDefault();e.stopImmediatePropagation();return}
  const deskRoot=host.remoteBoard||host.board
  if(e.key==='Escape'&&deskRoot.hasAttribute('data-configuring')&&(host.remoteBoard||host.desk.open)&&!stage.router?.pending&&!stage.cameraSession.currentTake&&!stage.reel.active&&!host.festival.active&&!host.guest?.air){
   if(e.target.closest?.('[data-find]')&&!deskRoot.querySelector('.matches').hidden)return
   e.preventDefault();e.stopImmediatePropagation();deskRoot.closeOptions();return
  }
  if(host.showDesk?.cover){
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!host.showDesk.confirming)host.showDesk.suspend()}
   else if(e.view===window&&[' ','Enter'].includes(e.key)&&!e.target.closest?.('dialog[open]')){
    e.preventDefault();e.stopImmediatePropagation()
   }
   else if(!e.target.matches?.('input,textarea,select,button'))e.stopImmediatePropagation()
   return
  }
  if(host.guest?.keys(e)||!stage.router?.pending&&host.festival.keys(e))return
  if(!stage.router?.pending&&!host.guest&&e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='l'){
   e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)host.openGuest()
   return
  }
  if(host.guest?.active&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches?.('input,textarea,select')&&
     ['c','v','d','s','g','h'].includes(e.key.toLowerCase())){
   e.preventDefault();e.stopImmediatePropagation();return
  }
  if(stage.router?.pending){
   if(e.target.ownerDocument!==stage.router.pending.dialog.ownerDocument){e.preventDefault();e.stopImmediatePropagation()}
   return
  }
  const k=e.key.toLowerCase()
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&k==='0'&&!stage.view.hidden&&!lottery.backingPlayer.mixer.black&&!host.guest?.active&&!document.querySelector('dialog[open]:not(#desk)')){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat&&stage.autoEnabled()){stage.disableAuto();night.nt.dirty();stage.camNotice('Automatismi disattivati.')}
   return
  }
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  if(stage.reel.active){e.preventDefault();e.stopImmediatePropagation();if(k==='escape')stage.endFilm();return}
  if(e.target.matches?.('input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable=true]'))return
  if(e.shiftKey&&['c','v','d'].includes(k)){
   e.preventDefault();e.stopImmediatePropagation()
   if(stage.view.hidden||stage.cameraSession.currentTake||stage.activeAlarm||stage.priorTimer||host.guest?.active||lottery.backingPlayer.mixer.black||document.querySelector('dialog[open]:not(#desk)'))return
   const id={c:'hallKiss',v:'autoMovie',d:'autoGames'}[k]
   $(id).checked=!check(id);$(id).onchange();stage.initCameraMode()
   stage.camNotice(stage.autoNames[id]+' · Automatico '+(check(id)?stage.held()?'in pausa':'attivo':'disattivato'))
   return
  }
  if(k==='t'&&!stage.view.hidden&&!stage.cameraSession.currentTake&&!host.guest?.active&&!lottery.backingPlayer.mixer.black&&!document.querySelector('dialog[open]:not(#desk)')){
   e.preventDefault();e.stopImmediatePropagation()
   if(host.desk.open)host.desk.close()
   stage.requestTree(e.view||window)
   return
  }
  if((k==='/'||k==='?')&&!stage.cameraSession.currentTake&&!lottery.karaoke.singing&&lottery.groupBox.hidden){
   if(document.querySelector('dialog[open]:not(#desk):not(#settings)'))return
   if($('settings').open&&k==='?')return
   e.preventDefault();e.stopImmediatePropagation()
   if(!host.desk.open&&!host.remoteBoard&&!$('settings').open)host.openDesk()
   const active=$('settings').open?$('settings'):host.remoteBoard||host.board
   if(host.remoteBoard)host.remote.focus()
   if(k==='/'){const input=active.querySelector('[data-find] input');input.focus();input.select()}
   else active.querySelector('[data-keys]').click()
   return
  }
  if(host.desk.open&&!document.querySelector('dialog[open]:not(#desk)')&&(['s','g','h','f','m'].includes(k)||stage.cameraKeys[k])){
   const action=stage.cameraKeys[k]?'cam-'+stage.cameraKeys[k]:{s:'slides',g:'hall',h:'hide',f:'full',m:'musicQuick'}[k]
   e.preventDefault();e.stopImmediatePropagation()
   host.board.querySelector('[data-act="'+action+'"]').click()
   return
  }
  if(document.querySelector('dialog[open]')&&!(host.desk.open&&k==='r'))return
  if(lottery.karaoke.singing||!lottery.groupBox.hidden)return
  const live=!stage.view.hidden
  let fn
  if(k==='r')fn=host.openDesk
  else if(k==='h')fn=()=>host.hideCommands(!host.manualHide)
  else if(k==='f')fn=()=>$('full').click()
  else if(k==='m'&&!stage.inHall&&!stage.activeAlarm)fn=()=>$('musicQuick').click()
  else if(k==='g'||k==='s')fn=()=>host.switchScene(k==='g'?'hall':'slides',!!host.remoteBoard)
  else if(live&&!stage.activeAlarm&&!stage.priorTimer&&stage.cameraKeys[k])fn=()=>stage.cameraSession.beginTake(!!stage.games[stage.cameraKeys[k]].movie,stage.cameraKeys[k])
  else if(live&&host.remoteBoard&&e.view!==window&&k==='escape')fn=()=>stage.cameraSession.currentTake?stage.cameraSession.cancelTake():stage.requestTree(host.remote)
  else if(live&&e.view!==window&&['+','-','='].includes(k))fn=()=>stage.resizeOrb(k==='-'?-1:1)
  if(fn){e.preventDefault();e.stopImmediatePropagation();fn()}
 }
 window.addEventListener('keydown',shortcuts,true)

 return Object.freeze({
  shortcuts
 })
}
