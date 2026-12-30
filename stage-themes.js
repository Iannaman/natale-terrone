import { StageProfiles } from './theme-profiles.js'

// IDs are part of the backup format. A missing ID identifies a pre-Alpha 9 event.
export function createThemes(StageProfiles){
 const profiles=Object.create(null),presets=Object.create(null)
 const frames=Object.freeze(['orb','cinema','instant','gala','neon','portrait','minimal'])
 const path=d=>typeof d==='string'&&/^[Mm][MmLlHhVvCcSsQqTtAaZz0-9., +\-]+$/.test(d)
 const text=v=>typeof v==='string'&&v.trim()&&v.length<=200
 const track=v=>typeof v==='string'&&/^(music|assets)\/[\w .-]+\.mp3$/.test(v)
 function validate(ok,id){
  if(!ok)throw Error('Profilo o modello non valido · '+id)
 }
 function register({id,label,steps},theme){
  validate(typeof id==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(id)&&!Object.hasOwn(presets,id)&&
   text(label)&&text(steps)&&Object.hasOwn(profiles,theme),id)
  presets[id]=Object.freeze([label,theme,steps])
 }
 for(const source of StageProfiles.themes){
  const p=structuredClone(source),{id,rule}=p
  validate((rule==='sequence'||rule==='chain'&&id==='natale')&&frames.includes(p.frame)&&
   [p.caption,p.wishes,p.description].every(text)&&typeof p.moment==='string'&&
   track(p.music)&&track(p.alarm),id)
  if(rule==='sequence'){
   validate(['accent','soft','sky'].every(k=>/^#[a-f0-9]{6}$/i.test(p.colors?.[k]))&&
    path(p.art)&&(p.highlight===undefined||path(p.highlight))&&text(p.moment),id)
   Object.freeze(p.colors)
  }
  profiles[id]=Object.freeze(p)
  register(p,id)
 }
 for(const t of StageProfiles.templates)register(t,t.theme)
 Object.freeze(profiles)
 Object.freeze(presets)
 function get(id='natale'){
  if(typeof id!=='string'||!Object.hasOwn(profiles,id))throw Error('Tema della serata non riconosciuto.')
  return profiles[id]
 }
 // Apply the visual rule even in a restored event with no settings yet.
 function activate(theme,root=document.documentElement){
  root.dataset.eventTheme=theme.id
  root.dataset.eventRule=theme.rule
  for(const key of ['accent','soft','sky']){
   if(theme.rule==='sequence')root.style.setProperty('--'+key,theme.colors[key])
   else root.style.removeProperty('--'+key)
  }
 }
 function models(scenes,max){
  for(const [id,[,,steps]] of Object.entries(presets)){
   const keys=steps.split(' ')
   validate(keys.length<=max&&keys.every(k=>Object.hasOwn(scenes,k)),id)
  }
  validate(get('natale').rule==='chain'&&get('neutral').rule==='sequence','temi di base')
  return presets
 }
 const disabled=['birds','squirrel','winter','twinkle','party','automatic','sign','village','characters','speech','singEnabled']
 function configure(theme){
  const $=id=>document.getElementById(id)
  const select=$('nightTheme')
  for(const p of Object.values(profiles))select.add(new Option(p.label,p.id))
  select.onchange=()=>$('themeHint').textContent=get(select.value).description
  if(theme.rule==='chain')return
  for(const key of disabled){
   $(key).checked=false
   $(key).closest('label').hidden=true
  }
  for(const key of ['singEnabled','ride','quips'])$(key).closest('details').hidden=true
  const details=$('quips').closest('details')
  details.previousElementSibling.hidden=true
  for(let el=details.nextElementSibling;el&&el.id!=='roster';el=el.nextElementSibling)el.hidden=true
  $('roster').hidden=true
  for(let el=$('giftInfo').previousElementSibling.previousElementSibling;el&&el.id!=='clearMedia';el=el.nextElementSibling)el.hidden=true
  $('clearMedia').hidden=true
  $('resetBacking').previousElementSibling.textContent='Festa · Sottofondo strumentale. Scegli un brano o avvialo dalla regia.'
  $('modeChoice').previousElementSibling.textContent='Come estrarre i nomi'
  $('modeChoice').value='shake'
  for(const option of $('modeChoice').options)option.hidden=['shot','cork','snowball'].includes(option.value)
  $('stage').setAttribute('aria-label','Prova sul palco')
  $('stage').querySelector('small').textContent='StageBrio • Show'
  $('stage').querySelector('#applause').textContent='Applausi! Estrai un nome'
  $('tasks').value='Balla al rallentatore mentre gli altri battono le mani.\nImita il DJ della serata.\nInventa un brindisi in rima.'
  $('danceLines').value='Tutti in pista!\nParte il trenino!\nBalla come in un videoclip!'
  $('afterLines').value=theme.wishes+'\nFoto da copertina!'
  $('wishes').value=theme.wishes
  $('phrases').value=$('quips').value=''
  $('momentText').value=theme.moment
  $('slideFrameStyle').value=theme.frame
  $('hallFrameStyle').value='neon'
  $('timeFile').textContent='Festa · strumentale'
  $('remaining').setAttribute('aria-label','Tempo al momento speciale')
  const help=$('info').querySelectorAll('p')
  help[4].textContent='Ogni presente può uscire una sola volta. Avanza al nome successivo o interrompi e riprendi più tardi.'
  help[5].textContent='Scegli estrazione diretta, Show o Applausometro. Al termine scarica l’ordine in PNG o TXT.'
  help[6].textContent='Il countdown è personalizzabile dalle opzioni di proiezione.'
  help[7].textContent='Premi Spazio o il pulsante di estrazione.'
  // Only translate static labels, never the event name or imported content.
  for(const el of document.querySelectorAll('#info p,#sbustoSettings label,#sbustoSettings p,#slideTools button,#stage button,#stage div button,#clockNeon small,#demoDance,[data-cue-select] option,[data-act=backTree],[data-pane=mixer] p')){
   for(const node of el.childNodes)if(node.nodeType===3)node.data=node.data
    .replaceAll('all’albero','alla scena iniziale').replaceAll('Albero e sorteggio','Sorteggio')
    .replaceAll('Albero','Inizio').replaceAll('dello sbusto','del finale').replaceAll('lo sbusto','il finale')
    .replaceAll('allo sbusto','al finale').replaceAll('Prova sbusto','Prova finale').replaceAll('il regalo e ','')
  }
 }
 function art(theme){
  const {art,ring,highlight}=get(theme.id)
  if(!art)return ''
  const paths=(ring?'<circle cx="50" cy="50" r="36" opacity=".28"/>':'')+
   '<path d="'+art+'"/>'+(highlight?'<path fill="#ffe8aa" stroke="none" d="'+highlight+'"/>':'')
  return '<svg class="themeArt" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>'
 }
 return Object.freeze({get,art,configure,activate,models,frames,disabled:Object.freeze(disabled)})
}

export const StageThemes=createThemes(StageProfiles)
