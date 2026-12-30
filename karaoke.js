import { $, check } from './stage-tools.js'

export function createKaraoke(night,host){
 let singing=false,previewK=false
 const singAudio=$('singAudio'),singBtn=$('singNow'),defaultWords=!night.classic?'[00:00.00]Tutti in pista!':`[00:00.00]È Natale, siamo qua
[00:03.00]col torrone a metà!
[00:06.00]Gira il pacco, gira ancora
[00:09.00]chi lo scarta canta ora!
[00:12.00]Dalla punta fino al mare
[00:15.00]tutti insieme a festeggiare!
[00:18.00]Alza il calice lassù
[00:21.00]il regalo adesso sei tu!`
 let songLines=[],lineIndex=-1,manual=false
 function resetK(){if(singAudio.src.startsWith('blob:'))host.resources.revoke(singAudio.src);singAudio.src=night.classic?'assets/ritornello.mp3':night.theme.music;$('baseFile').value=$('lyricFile').value='';$('verses').value=defaultWords;$('lineTime').value=0}
 resetK()
 host.resources.defer(()=>{singAudio.pause();host.backingPlayer.mixer.forget(singAudio)})
 $('singEnabled').checked=!!host.pref.karaoke
 function showSingBtn(){singBtn.hidden=!check('singEnabled')||host.closing||!['pair','celebrate'].includes(host.phase)||singing}
 $('singEnabled').onchange=()=>{host.pref.karaoke=check('singEnabled');host.savePrefs();showSingBtn()}
 $('baseFile').onchange=e=>{let f=e.target.files[0];if(f)host.localFile(singAudio,f)}
 $('lyricFile').onchange=async e=>{let f=e.target.files[0];if(f)$('verses').value=await f.text()}
 $('defaultSong').onclick=resetK
 function parseSong(text,interval){
  let lines=[],plain=[]
  for(let raw of text.split(/\r?\n/)){
   let tags=[...raw.matchAll(/\[(\d+):(\d{1,2}(?:[.,]\d+)?)\]/g)],value=raw.replace(/\[.*?\]/g,'').trim()
   if(!value)continue
   if(tags.length)for(let tag of tags)lines.push({at:Number(tag[1])*60+Number(tag[2].replace(',','.')),value})
   else plain.push(value)
  }
  manual=!lines.length&&interval<=0
  return lines.length?lines.sort((a,b)=>a.at-b.at):plain.map((value,i)=>({at:i*interval,value}))
 }
 function showLine(i){
  lineIndex=i;let el=$('skyLine')
  el.textContent=songLines[i]?.value||'♫';$('skyNext').textContent=songLines[i+1]?.value||''
  el.style.fontSize='';let size=parseFloat(getComputedStyle(el).fontSize)
  while(el.offsetHeight>innerHeight*.28&&size>16)el.style.fontSize=--size+'px'
  $('prevVerse').disabled=i<=0;$('nextVerse').disabled=i>=songLines.length-1
 }
 function syncSong(){
  if(!singing||manual)return
  let idx=-1;while(idx+1<songLines.length&&songLines[idx+1].at<=singAudio.currentTime)idx++
  if(idx!==lineIndex)showLine(idx)
 }
 function jumpSong(step){
  let i=Math.max(0,Math.min(songLines.length-1,lineIndex+step))
  if(!songLines.length)return
  if(!manual)singAudio.currentTime=songLines[i].at
  showLine(i)
 }
 function openK(preview){
  if(singing||host.busy)return
  host.cancelAdvance();host.stopMusic();host.stopListening();previewK=preview;singing=true
  if(preview)$('settings').close()
  host.backingPlayer.pauseBacking();document.body.classList.add('singing');$('singScene').hidden=false
  songLines=parseSong($('verses').value,Math.max(0,+$('lineTime').value));showLine(manual?0:-1)
  singAudio.currentTime=0;singAudio.muted=!host.on
  $('singMsg').textContent=(!host.on?'Audio disattivato · ':'')+(manual?'Usa ← e → per cambiare verso':'Testo sincronizzato')
  singAudio.play().catch(()=>{$('singMsg').textContent='Verifica la base audio o premi Play.'})
  $('leaveSong').focus()
 }
 function closeK(){
  if(!singing)return
  singing=false;singAudio.pause();document.body.classList.remove('singing');$('singScene').hidden=true;host.backingPlayer.playback()
  if(previewK)$('settings').showModal();else{showSingBtn();host.schedule()}
 }
 singAudio.onended=()=>{$('singMsg').textContent='Bravi! Premi Fine karaoke per tornare alla festa.'}
 singAudio.ontimeupdate=singAudio.onseeked=syncSong
 $('prevVerse').onclick=()=>jumpSong(-1);$('nextVerse').onclick=()=>jumpSong(1)
 $('leaveSong').onclick=closeK;singBtn.onclick=()=>openK(false);$('tryK').onclick=()=>openK(true)

 return Object.freeze({
  closeK, jumpSong, showSingBtn, singAudio, singBtn,
  get singing(){return singing}
 })
}
