import { StageMixer } from './mixer.js'
import { $ } from './stage-tools.js'

// Playback requests, volume and object URLs belong to this event.
export function createBackingPlayer(night,operator,host){
 const mixer=StageMixer({level:$('level'),enabled:()=>host.on,changed:()=>{mix();night.nt.dirty()}})
 let backing=new Audio();backing.loop=true
 let fallbackMusic, wantsMusic=false,trackUrl=host.defaultSong,ducked=false
 backing.preload='auto';backing.src=trackUrl;mixer.link(backing,'music',1,true)
 let waitingGesture=false,musicRequest=0
 function indicateMusic(){
  const enabled=wantsMusic&&!waitingGesture
  const text=!trackUrl?'Nessun sottofondo':enabled?'Pausa sottofondo':'Riprendi sottofondo'
  const action=enabled?'M15 14v7M20 14v7':'M15 13l6 4-6 4z'
  const notes='M9 17V5l11-2v6M9 17c0 4-7 6-7 2s7-6 7-2Z'
  const quick=$('musicQuick')
  quick.innerHTML=host.icon(notes+' '+action)
  quick.classList.toggle('paused',!enabled)
  quick.title=text;quick.setAttribute('aria-label',text)
  $('slideMusic').innerHTML=host.icon(notes+' '+action)+' '+(enabled?'Pausa musica':'Riprendi musica')
  $('slideMusic').setAttribute('aria-label',text)
  $('pauseTrack').textContent=enabled?'Pausa':'Riproduci'
  for(const el of [quick,$('slideMusic'),$('pauseTrack')])el.disabled=!trackUrl
 }
 function startDefault(e){
  if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return
  if(e.target.closest?.('#musicQuick,#slideMusic,#pauseTrack,#sound'))return
  if(waitingGesture&&wantsMusic&&host.on&&!host.karaoke.singing&&$('hall').hidden&&$('timeUp').hidden)playback()
 }
 host.resources.listen(document,'click',startDefault,true)
 host.resources.listen(document,'keydown',startDefault,true)
 function setBacking(enabled){
  wantsMusic=enabled;host.pref.backgroundPaused=!enabled;host.savePrefs()
  if(!enabled&&!backing.paused&&mixer.config.fade){
   ++musicRequest;settleMusic();indicateMusic()
   fadePair(backing,null,()=>{backing.pause();mixer.weight(backing,1);$('trackInfo').textContent='In pausa'})
   return
  }
  const rise=enabled&&backing.paused&&mixer.config.fade
  playback()
  if(rise&&!backing.paused)fadePair(null,backing)
 }
 $('resetBacking').onclick=()=>{
  $('removeTrack').click()
  backing.src=trackUrl=host.defaultSong
  setBacking(true)
 }
 function mix(lower=ducked){ducked=lower;mixer.lower(host.applause.active,lower||host.lowerShow||operator()?.duck);$('vol').textContent=$('level').value+'%'}
 $('level').oninput=()=>mix()
 function playback(){
  settleMusic();if(!$('cinema').hidden){pauseBacking();return}
  const request=++musicRequest
  waitingGesture=false;backing.muted=!host.on
  indicateMusic()
  const info=$('trackInfo')
  if(!wantsMusic||!trackUrl||!host.on||!$('hall').hidden||host.karaoke.singing||!$('timeUp').hidden){
   pauseBacking()
   info.textContent=trackUrl?(host.on?'In pausa':'Audio generale disattivato'):''
   return
  }
  mix()
  const ref=trackUrl
  backing.play().then(()=>{
   if(request===musicRequest)info.textContent=ref===fallbackMusic?'In riproduzione · ritornello incluso':'In riproduzione continua'
  }).catch(e=>{
   if(request!==musicRequest||e.name==='AbortError')return
   if(night.classic&&ref===host.defaultSong&&e.name!=='NotAllowedError'){
    backing.src=trackUrl=fallbackMusic;playback();return
   }
   waitingGesture=e.name==='NotAllowedError'
   if(!waitingGesture)wantsMusic=false
   indicateMusic()
   info.textContent=waitingGesture?'Premi Riproduci per avviare il sottofondo.':'Controlla il file o scegli un altro brano.'
  })
 }
 // Passage and game music share the same mixer channel and owner. Closing
 // the event must also release a song if the scene never sends its stop.
 const songs=new WeakMap()
 function localAudio(file){
  if(host.resources.closed)throw new DOMException('Sessione chiusa','AbortError')
  const src=host.resources.url(file)
  let audio
  try{
   audio=new Audio(src)
   mixer.link(audio,'music',1,false,true)
  }catch(error){
   if(audio)mixer.forget(audio)
   host.resources.revoke(src)
   throw error
  }
  songs.set(audio,host.resources.defer(()=>releaseAudio(audio,src)))
  return audio
 }
 function releaseAudio(el,src){
  try{el.pause();mixer.forget(el);el.removeAttribute('src');el.load()}
  finally{if(src.startsWith('blob:'))host.resources.revoke(src)}
 }
 function disposeAudio(el){
  const release=songs.get(el)
  if(release)release()
  else releaseAudio(el,el.src)
 }
 // Commit a replacement only after the new decoder has started successfully.
 let fadeTimer,finishFade,candidate,trackName=''
 function settleMusic(){
  clearInterval(fadeTimer)
  const finish=finishFade;finishFade=null;finish?.()
  if(candidate){disposeAudio(candidate);candidate=null}
  mixer.weight(backing,1)
 }
 function pauseBacking(){settleMusic();backing.pause()}
 function fadePair(outgoing,incoming,finish){
  const start=performance.now(),duration=mixer.config.fade
  finishFade=finish
  function tick(){
   const x=duration?Math.min(1,(performance.now()-start)/duration):1
   if(incoming)mixer.weight(incoming,x)
   if(outgoing)mixer.weight(outgoing,1-x)
   if(x===1){
    clearInterval(fadeTimer);finishFade=null;finish?.()
   }
  }
  if(duration)fadeTimer=setInterval(tick,20)
  tick()
 }
 async function chooseBacking(file){
  if(!file)return
  settleMusic()
  const fresh=candidate=new Audio()
  fresh.loop=true;fresh.src=host.resources.url(file)
  mixer.link(fresh,'music',0,true)
  const info=$('trackInfo')
  info.textContent='Apertura del brano…'
  try{
   await fresh.play()
   if(candidate!==fresh)return
   candidate=null
   const old=backing;backing=fresh;trackUrl=fresh.src;trackName=file.name
   musicRequest++;waitingGesture=false;wantsMusic=true;host.pref.backgroundPaused=false;host.savePrefs();night.nt.dirty()
   indicateMusic()
   if(!host.on||host.karaoke.singing||!$('hall').hidden||!$('timeUp').hidden||!$('cinema').hidden){
    disposeAudio(old);playback()
   }else{
    info.textContent='In riproduzione · '+trackName
    fadePair(old,fresh,()=>disposeAudio(old))
   }
  }catch{
   if(candidate!==fresh)return
   candidate=null;disposeAudio(fresh)
   info.textContent='Brano non riproducibile. Selezione precedente mantenuta.'
  }
 }
 $('track').onchange=()=>{chooseBacking($('track').files[0]);$('track').value=''}

 $('musicQuick').onclick=$('slideMusic').onclick=$('pauseTrack').onclick=()=>setBacking(waitingGesture||!wantsMusic)

 $('removeTrack').onclick=()=>{wantsMusic=false;trackName='';pauseBacking();backing.removeAttribute('src');backing.load();if(trackUrl.startsWith('blob:'))host.resources.revoke(trackUrl);trackUrl='';$('track').value='';playback()}

 host.resources.defer(()=>{
  ++musicRequest
  pauseBacking()
  disposeAudio(backing)
  mixer.dispose()
 })
 return Object.freeze({
  chooseBacking, localAudio, disposeAudio, mix, mixer, pauseBacking, playback,
  setBacking,
  get candidate(){return candidate},
  get trackName(){return trackName},
  get trackUrl(){return trackUrl},
  get waitingGesture(){return waitingGesture},
  get wantsMusic(){return wantsMusic},
  start(fallback){fallbackMusic=fallback;wantsMusic=night.classic&&!host.pref.backgroundPaused;playback()}
 })
}
