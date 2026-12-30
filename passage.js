import { StagePlan } from './runtime-services.js'
/* A pass is an occurrence in the running order. Files are held only while this event is open. */
export const Passage=(()=>{
 const tracks=new WeakMap()
 const labels={orb:'Ampolla',cinema:'Cinema',instant:'Istantanea',gala:'Arco dorato',neon:'Neon',portrait:'Verticale',minimal:'Minimal'}
 const label=step=>step.name||StagePlan.labels[step.key]
 const media=key=>key==='slides'||key==='hall'
 function duplicate(step){
  const copy={...step}
  if(tracks.has(step))tracks.set(copy,tracks.get(step))
  return copy
 }
 function edit(parent,step,save){
  const doc=parent.ownerDocument
  const root=doc.createElement('div')
  root.className='passEditor'
  // Only constant markup. Event text and local filenames use DOM properties below.
  root.innerHTML=`
   <label>Nome in regia<input data-pass-name maxlength="40" type="text" autocomplete="off"></label>
   <label>Ingresso<select data-pass-effect><option value="">Come la serata</option><option value="cut">Taglio</option><option value="fade">Dissolvenza</option><option value="wipe">Tendina</option></select></label>
   <label data-media>Cornice<select data-pass-frame><option value="">Come la serata</option></select></label>
   <label data-media>Titolo e logo in sala<select data-pass-decor><option value="">Come la serata</option><option value="hide">Nascondi durante il passo</option></select></label>
   <label data-media>Scorrimento foto<select data-pass-scroll><option value="">Come la serata</option><option value="on">Automatico</option><option value="off">Manuale</option></select></label>
   <label data-audio>Sottofondo<select data-pass-music><option value="">Come la serata</option><option value="mute">Senza sottofondo</option><option value="file">Brano locale</option></select></label>
   <label class="localSong" hidden>Brano per questa sessione<input type="file" accept="audio/*" data-pass-file><small></small></label>
   <label><input type="checkbox" data-pass-star> Preferito</label>
   <button type="button" data-pass-save>Salva passaggio</button>
   <small class="passHelp" role="status"></small>`
  parent.append(root)
  const q=k=>root.querySelector('[data-pass-'+k+']')
  const help=root.querySelector('.passHelp')
  for(const [id,title] of Object.entries(labels)){
   const option=doc.createElement('option')
   option.value=id;option.textContent=title;q('frame').append(option)
  }
  for(const l of root.querySelectorAll('[data-media]'))l.hidden=!media(step.key)
  root.querySelector('[data-audio]').hidden=StagePlan.manual(step.key)
  const keys=['name','effect','frame','decor','scroll','music']
  for(const k of keys)q(k).value=step[k]||''
  q('name').placeholder=StagePlan.labels[step.key]
  q('star').checked=!!step.star
  const song=root.querySelector('.localSong')
  q('music').onchange=()=>{song.hidden=q('music').value!=='file'}
  q('music').onchange()
  song.querySelector('small').textContent=(tracks.get(step)?.name||'Nessun file collegato')+' · Ricollega il file dopo la riapertura.'
  help.textContent='Valido dal prossimo avvio del passo. Le riprese restano manuali. Il nome rimane in regia.'
  q('save').onclick=()=>{
   const next={key:step.key,seconds:step.seconds}
   for(const k of keys)if(q(k).value.trim())next[k]=q(k).value.trim()
   if(q('star').checked)next.star=true
   if(next.music==='file'){
    const file=q('file').files[0]||tracks.get(step)
    if(!file){help.textContent='Scegli un brano locale oppure cambia sottofondo.';return}
    tracks.set(step,file)
   }else tracks.delete(step)
   for(const k of [...keys,'star'])delete step[k]
   Object.assign(step,next)
   save()
  }
 }
 return {label,labels,edit,duplicate,track:step=>tracks.get(step)}
})()

// Playback for one passage. Global backing music has a separate lifetime.
export const PassagePlayer=(mixer,dispose)=>{
 let player=null,notice=''
 function play(){
  const audio=player
  notice=''
  audio.play().catch(e=>{
   if(player===audio&&e.name!=='AbortError')notice='Brano in pausa. Premi Riproduci brano o verifica il file.'
  })
 }
 function load(step){
  if(player)dispose(player)
  player=null;notice=''
  if(step?.music!=='file')return
  const file=Passage.track(step)
  if(!file){notice='Sottofondo assente. Ricollega il brano in Modifica ordine e durate.';return}
  player=new Audio(URL.createObjectURL(file))
  player.loop=true
  mixer.link(player,'music',1,false,true)
  play()
 }
 return {load,toggle(){if(player)player.paused?play():player.pause()},
  get notice(){return notice},get loaded(){return !!player},get paused(){return player?.paused}}
}
