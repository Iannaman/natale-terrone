import { $, check } from './stage-tools.js'

// The mixer and AudioContext survive scene changes. Short effects do not.
export function createDrawAudio({backingPlayer,pref,savePrefs,icon,resources}){
 const defaultGift='music/e-bellissimo.mp3'
 let clip=defaultGift,voice=null,notes=[],audio,on=pref.sound!==false
 function stopMusic(){
  backingPlayer.mix(false)
  if(voice){
   voice.onended=null
   backingPlayer.mixer.forget(voice)
   voice.pause()
   voice=null
  }
  for(const cancel of notes)cancel()
  notes=[]
  $('listen').textContent='▶ Prova audio'
 }
 function fanfare(){
  stopMusic()
  if(!on||!check('music'))return
  backingPlayer.mix(true)
  if(!clip)return tune()
  const current=voice=new Audio(clip)
  backingPlayer.mixer.link(current,'fx')
  current.onended=()=>{if(current===voice)stopMusic()}
  current.play().catch(()=>{
   if(voice!==current)return
   $('giftInfo').textContent='Audio non disponibile. Uso la fanfara.'
   tune()
  })
 }
 function tune(){let seq=[523,659,784,1047,0,784,1047,1319,0,1568,1319,1047,1568];seq.forEach((f,i)=>{if(f)notes.push(resources.timeout(()=>{if(on&&check('music')){bell(f,.8);bell(f/2,1.15)}},i*140))});notes.push(resources.timeout(stopMusic,3000))}
 $('listen').onclick=()=>{if($('listen').textContent.includes('Ferma'))return stopMusic();if(!on||!check('music'))return alert('Attiva l’audio generale e l’audio della festa.');fanfare();$('listen').textContent='■ Ferma audio'}
 $('song').onchange=()=>{stopMusic();if(clip.startsWith("blob:"))resources.revoke(clip);clip=$('song').files.length?resources.url($('song').files[0]):defaultGift;$('giftInfo').textContent=$('song').files[0]?.name||'e-bellissimo.mp3'}
 $('resetGift').onclick=()=>{$('song').value='';$('song').onchange()}
 function noise(pop=false){if(!on||!check('chimes')||!window.AudioContext)return;audio??=new AudioContext();audio.resume();let t=audio.currentTime
 let buf=audio.createBuffer(1,Math.floor(audio.sampleRate*.65),audio.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(audio.sampleRate*(pop?.022:.093)))
 let src=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain();src.buffer=buf;filter.type='lowpass';filter.frequency.setValueAtTime(pop?1800:6200,t);filter.frequency.exponentialRampToValueAtTime(190,t+.19);amp.gain.value=pop?.22:.48;src.connect(filter).connect(amp).connect(backingPlayer.mixer.effects(audio));src.start()
 let osc=audio.createOscillator(),v=audio.createGain();osc.frequency.setValueAtTime(pop?780:195,t);osc.frequency.exponentialRampToValueAtTime(pop?160:38,t+.13);v.gain.value=.29;v.gain.exponentialRampToValueAtTime(.0001,t+.32);osc.connect(v).connect(backingPlayer.mixer.effects(audio));osc.start();osc.stop(t+.34)}
 function speaker(){$('sound').innerHTML=icon('M3 9h4l5-4v14l-5-4H3z '+(on?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6'));$('sound').title=on?'Disattiva audio generale':'Attiva audio generale';$('sound').setAttribute('aria-label',$('sound').title)}
 speaker()
 function bell(f,d=.5){if(!on||!window.AudioContext)return;audio??=new AudioContext();audio.resume();let a=audio.createOscillator(),v=audio.createGain();a.frequency.value=f;v.gain.value=.105;v.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d);a.connect(v).connect(backingPlayer.mixer.effects(audio));a.start();a.stop(audio.currentTime+d)}
 $('sound').onclick=()=>{on=!on;backingPlayer.mixer.apply();pref.sound=on;savePrefs();speaker();backingPlayer.playback();if(!on){stopMusic();blast.pause()}else bell(880)}
 const blast=new Audio('assets/doppietta.mp3')
 backingPlayer.mixer.link(blast,'fx',.77)
 function playBlast(){if(!on||!check('chimes'))return;blast.currentTime=0;blast.play().catch(()=>noise())}
 function localFile(player,file){if(player.src.startsWith('blob:'))resources.revoke(player.src);player.pause();player.src=resources.url(file)}
 $('shotFile').onchange=e=>{if(e.target.files[0])localFile(blast,e.target.files[0])}
 $('resetShot').onclick=()=>{if(blast.src.startsWith('blob:'))resources.revoke(blast.src);blast.src='assets/doppietta.mp3';$('shotFile').value=''}
 $('tryShot').onclick=playBlast
 blast.preload='auto'
 resources.defer(()=>{
  stopMusic()
  blast.pause()
  backingPlayer.mixer.forget(blast)
  return audio?.close()
 })
 return Object.freeze({
  bell,noise,fanfare,playBlast,localFile,stopMusic,
  pause(){stopMusic();blast.pause()},
  get context(){return audio},
  get on(){return on},
  audioContext(){return audio??=new AudioContext()},
  restoreSound(value){on=value!==false;backingPlayer.mixer.apply();pref.sound=on;speaker()}
 })
}
