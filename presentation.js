import { EventTitle } from './runtime-services.js'
/* One panel per director window. Only the original scene inputs and title are persisted. */
export const PresentationControls=(()=>{
 const $=id=>document.getElementById(id)
 // Scene settings are native selects so they participate in existing backup validation.
 const styles=[
  ['orb','Ampolla','Sfera di vetro con piedistallo'],
  ['cinema','Cinema','Schermo 16:9 con bordo pellicola'],
  ['instant','Istantanea','Foto quadrata con passe-partout bianco'],
  ['gala','Arco dorato','Arco 4:5 con doppio filo dorato'],
  ['neon','Neon','Schermo 16:9 con luce ciano e fucsia'],
  ['portrait','Verticale','Ritratto 9:16 con angoli arrotondati'],
  ['minimal','Minimal','Riquadro 4:3 con bordo sottile']
 ]
 const field=key=>$(key==='hall'?'hallFrameStyle':'slideFrameStyle')
 function install(){
  for(const key of ['slides','hall']){
   const select=field(key)
   for(const [id,name,tip] of styles)select.add(new Option(name+' · '+tip,id))
   select.addEventListener('change',()=>{$(key==='hall'?'orbEnabled':'slideOrb').checked=true})
  }
 }
 function bind(box,{active,locked,title,commit,updateOrb,accept}){
  const q=attr=>box.querySelector('[data-'+attr+']')
  const mode=q('scene-target'),position=q('position'),theme=q('theme')
  const current=()=>active()||mode.value
  const flag=key=>$(key==='hall'?'orbEnabled':'slideOrb')
  const coords=box.querySelectorAll('[data-shift]')
  const gallery=q('frames')
  gallery.replaceChildren()
  const buttons=styles.map(([id,name,tip])=>{
   const button=box.ownerDocument.createElement('button')
   button.type='button';button.dataset.frameChoice=id;button.title=tip
   button.textContent=name
   button.onclick=()=>{
    if(locked())return sync()
    field(current()).value=id
    flag(current()).checked=true
    updateOrb();sync()
   }
   gallery.append(button)
   return button
  })
  EventTitle.options(theme,EventTitle.themes)
  EventTitle.options(position,EventTitle.positions)
  function sync(){
   const key=current(),style=title(),pos=EventTitle.position(style,key)
   const disabled=locked()
   for(const el of box.querySelectorAll('.scenePanel :is(input,button,select)')){
    const state=disabled||el===mode&&!!active()||el===position&&!style.visible[key]
    if(el.disabled!==state)el.disabled=state
   }
   if(mode.value!==key)mode.value=key
   q('display-orb').checked=flag(key).checked
   for(const button of buttons){
    const value=String(flag(key).checked&&button.dataset.frameChoice===field(key).value)
    if(button.getAttribute('aria-pressed')!==value)button.setAttribute('aria-pressed',value)
   }
   q('display-name').checked=style.visible[key]
   if(position.value!==pos.mode)position.value=pos.mode
   EventTitle.syncTheme(theme,style)
   const hidden=pos.mode==='auto'||!style.visible[key]
   if(q('placement').hidden!==hidden)q('placement').hidden=hidden
   for(const input of coords)if(+input.value!==pos[input.dataset.shift])input.value=pos[input.dataset.shift]
   const count=$('slideCount').textContent
   if(q('photos').textContent!==count)q('photos').textContent=count
  }
  mode.onchange=sync
  q('display-orb').onchange=e=>{
   if(locked())return sync()
   flag(current()).checked=e.target.checked
   updateOrb();sync()
  }
  q('display-name').onchange=e=>{
   if(locked())return sync()
   title().visible[current()]=e.target.checked;commit();sync()
  }
  position.onchange=()=>{
   if(locked())return sync()
   EventTitle.place(title(),current(),position.value);commit();sync()
  }
  theme.onchange=()=>{
   if(locked())return sync()
   title().theme=theme.value;commit(true);sync()
  }
  for(const input of coords)input.oninput=()=>{
   if(locked())return sync()
   EventTitle.place(title(),current(),'free')[input.dataset.shift]=Number(input.value)
   commit();sync()
  }
  for(const button of box.querySelectorAll('[data-pick]')){
   const input=q('images="'+button.dataset.pick+'"')
   button.onclick=()=>input.click()
   input.onchange=()=>{
    if(!locked()&&input.files.length&&!accept(input.files)){
     $('slideCount').textContent='Nessuna immagine compatibile. Le foto precedenti restano disponibili.'
    }
    input.value='';sync()
   }
  }
  return sync
 }
 function permissions(refresh,acquire){
  const status=$('avStatus'),button=$('allowAV')
  const labels={granted:'consentito',denied:'bloccato',prompt:'da autorizzare'}
  async function check(){
   const states=await Promise.all(['microphone','camera'].map(async name=>{
    try{return labels[(await navigator.permissions.query({name})).state]}catch{return 'da verificare'}
   }))
   return 'Microfono · '+states[0]+'   /   Webcam · '+states[1]
  }
  let pending=false
  button.onclick=async()=>{
   if(pending)return
   pending=button.disabled=true
   status.textContent='Attendo l’autorizzazione del browser…'
   try{
    const stream=await acquire({video:true,audio:true})
    stream.getTracks().forEach(t=>t.stop())
    status.textContent='Verifica completata. Tracce chiuse. '+await check()
    refresh()
   }catch(error){
    status.textContent=(error.name==='NotAllowedError'?'Verifica i permessi del sito e di Windows. ':'Dispositivo non disponibile. Prova gli ingressi separatamente. ')+await check()
   }finally{pending=button.disabled=false}
  }
  return async()=>{
   const state=await check()
   if(!pending)status.textContent=state
  }
 }
 return {install,bind,permissions,frame:key=>field(key).value,frameName:key=>styles.find(s=>s[0]===field(key).value)?.[1]||'Ampolla'}
})()
