/* One projection, two desks. Only pacing and game choices belong in the event file. */
window.StageFestival=function({view,mixer,choose,blocked,localDesk,begin,end,changed,automation,crowd}){
 const screen=document.getElementById('crowdScreen'),slot=document.getElementById('palcoMedia')
 const effects=CrowdFX(document.getElementById('crowdFX'))
 const title=screen.querySelector('strong'),symbol=screen.querySelector('b'),hint=screen.querySelector('span')
 const meter=screen.querySelector('i'),beats=screen.querySelector('div')
 const games={
  star:['Star Mode','✦','Accendete le torce dei telefoni e tenetele in alto'],
  hands:['Mani in alto','↑ ↑','Tutte e due le mani verso il cielo!'],
  sides:['Destra e sinistra','→','Mani in alto, seguite la freccia ogni due battiti'],
  night:['Night Mode','☾','Spegnete le torce e ascoltate il basso'],
  clap:['Battimani','✷','Battete le mani a tempo'],
  wave:['Ola','⟶','Mani su a turno, da sinistra a destra'],
  freeze:['Freeze','Ⅱ','Fermi in posa fino alla fine del tempo!'],
  heart:['Cuore','♡','Fate un cuore con le mani']
 }
 const times=[5,10,15,20,30,45,60],gaps=[5,15,30,60,90,120,180,300,600]
 const defaults={mediaTime:15,mediaGap:60,crowdTime:15,crowdGap:120,bpm:128,pool:Object.keys(games)}
 const types=['media','crowd'],due=new Map(),failed=new Set(),last={},taps=[]
 const now=()=>performance.now()
 let config=validate(),files=[],selected=0,audio=false,notice='',active=null,restUntil=0
 function validate(data){
  if(data===undefined)return structuredClone(defaults)
  const out={}
  for(const key of Object.keys(defaults)){
   const v=data?.[key]
   if(key==='pool'){
    if(!Array.isArray(v)||v.length>Object.keys(games).length||new Set(v).size!==v.length||v.some(x=>typeof x!=='string'||!Object.hasOwn(games,x)))throw Error('Giochi non validi')
    out.pool=v.slice()
   }else{
    if(key==='bpm'?!Number.isInteger(v)||v<60||v>200:!(key.endsWith('Gap')?gaps:times).includes(v))throw Error('Tempi Giostra non validi')
    out[key]=v
   }
  }
  return out
 }
 function schedule(type){due.set(type,now()+config[type+'Gap']*1000)}
 function stop(resume=true){
  if(!active)return
  const item=active
  active=null
  clearTimeout(item.timer)
  if(item.el){
   const el=item.el
   el.onload=el.onplaying=el.onended=el.onerror=null
   if(item.video){el.pause();mixer.forget(el)}
   el.removeAttribute('src')
   if(item.video)el.load()
   el.remove();if(item.url)URL.revokeObjectURL(item.url)
   delete view.dataset.palco
  }else{
   crowd.stop();effects.reset();screen.hidden=true;delete view.dataset.crowd
  }
  if(due.has(item.type))schedule(item.type)
  restUntil=now()+3000
  if(resume)end()
 }
 function disarm(resume=true){
  due.clear();stop(resume);crowd.reset();automation()
 }
 function clearMedia(list){
  if(active?.type==='media')stop()
  due.delete('media');failed.clear();last.media=null;audio=false;selected=0
  files=list.filter(f=>f.size>0&&!f.name.startsWith('.')&&
   (f.webkitRelativePath||f.name).split('/').length<=2&&
   /\.(jpe?g|png|gif|webp|avif|mp4|webm|mov|m4v)$/i.test(f.name))
  const order=new Intl.Collator('it',{numeric:true})
  files.sort((a,b)=>order.compare(a.name,b.name))
  const skipped=list.length-files.length
  notice=skipped?skipped+' file esclusi (formato, dimensione o sottocartella).':''
  automation()
 }
 function ready(item){
  if(item!==active||item.start!==undefined)return
  clearTimeout(item.timer)
  if(item.type==='media')failed.delete(item.entry)
  item.start=now();item.until=item.start+item.ms
  item.timer=setTimeout(()=>{if(active===item)stop()},item.ms)
 }
 function showMedia(item){
  const file=item.entry
  item.video=/\.(mp4|webm|mov|m4v)$/i.test(file.name)
  const el=item.el=document.createElement(item.video?'video':'img')
  function fail(){
   if(item!==active)return
   failed.add(file)
   notice='File '+(files.indexOf(file)+1)+' non riproducibile. Escluso dal casuale.'
   if(failed.size===files.length){due.delete('media');automation()}
   stop()
  }
  item.timer=setTimeout(fail,8000)
  el.onerror=fail
  if(item.video){
   el.muted=!audio;el.playsInline=true;mixer.link(el,'video')
   el.onplaying=()=>ready(item)
   el.onended=()=>{if(item===active)stop()}
  }else{el.alt='';el.onload=()=>ready(item)}
  view.dataset.palco='on';slot.replaceChildren(el)
  try{
   el.src=item.url=URL.createObjectURL(file)
   if(item.video)el.play().catch(fail)
  }catch{fail()}
 }
 // Reuse the visualizer clock. Compute the current beat from elapsed time, even after a slow frame.
 function paint(time){
  const item=active
  if(item?.type!=='crowd')return false
  const elapsed=Math.max(0,time-item.start)
  meter.style.transform='scaleX('+Math.max(0,1-elapsed/item.ms)+')'
  const position=Math.max(0,time-item.origin)*config.bpm/60000
  effects.draw(item.entry,elapsed/1000,position)
  const beat=Math.floor(position)
  if(beat!==item.beat){
   item.beat=beat
   beats.dataset.beat=beat%4
   if(item.entry==='sides'){
    const left=beat%4>=2
    symbol.textContent=left?'←':'→';title.textContent=left?'Sinistra':'Destra'
   }
  }
  return true
 }
 function play(type,entry,automatic=false){
  if(blocked()||automatic&&localDesk.open)return
  if(entry===undefined)entry=choose(type==='media'?files.filter(f=>!failed.has(f)):config.pool,last[type])
  if(!entry)return
  if(!automatic&&localDesk.open)localDesk.close()
  stop(false)
  const item=active={type,entry,index:type==='media'?files.indexOf(entry)+1:0,ms:config[type+'Time']*1000}
  last[type]=entry
  begin()
  if(type==='media'){notice='';showMedia(item);return}
  view.dataset.crowd=entry
  const game=games[entry]
  title.textContent=game[0];symbol.textContent=game[1];hint.textContent=game[2]
  beats.hidden=!['clap','sides','wave','hands'].includes(entry)
  screen.style.setProperty('--crowdPeriod',60000/config.bpm+'ms')
  screen.hidden=false;crowd.start(entry)
  ready(item);item.origin=item.start;paint(item.start)
 }
 function tick(){
  if(!due.size||active||now()<restUntil||localDesk.open||blocked())return
  const next=[...due].sort((a,b)=>a[1]-b[1])[0]
  if(now()>=next[1])play(next[0],undefined,true)
 }
 function setTempo(value){
  config.bpm=Math.min(200,Math.max(60,Math.round(Number(value)||config.bpm)))
  screen.style.setProperty('--crowdPeriod',60000/config.bpm+'ms')
  if(active?.type==='crowd'){active.origin=now();active.beat=-1}
  changed()
 }
 function tap(){
  const time=now(),gap=time-taps.at(-1)
  if(gap<230)return
  if(gap>1200)taps.length=0
  taps.push(time)
  if(taps.length>6)taps.shift()
  if(taps.length>1)setTempo(60000*(taps.length-1)/(time-taps[0]))
 }
 function keys(e){
  const k=e.key.toLowerCase(),escape=k==='escape'&&active
  if(!escape&&!(e.altKey&&!e.ctrlKey&&!e.metaKey&&['j','k'].includes(k)))return false
  if(!escape&&blocked())return false
  e.preventDefault();e.stopImmediatePropagation()
  if(!e.repeat){if(escape)stop();else play(k==='j'?'media':'crowd')}
  return true
 }
 const label=()=>!active?'':active.type==='media'?'Palco PiP · '+active.index:games[active.entry][0]
 function bind(box){
  const syncRecording=crowd.bind(box)
  const q=k=>box.querySelector('[data-fest-'+k+']'),doc=box.ownerDocument
  const set=(el,key,value)=>{if(el[key]!==value)el[key]=value}
  const list=q('list'),tempo=q('bpm'),sound=q('sound'),pool=q('games'),choices=[],clocks=[]
  let loaded
  for(const name of ['folder','files']){
   const picker=q(name)
   q('pick-'+name).onclick=()=>picker.click()
   picker.onchange=()=>{
    if(picker.files.length)clearMedia(Array.from(picker.files))
    picker.value='';sync()
   }
  }
  q('clear').onclick=()=>{clearMedia([]);sync()}
  list.onchange=()=>{selected=+list.value}
  q('play').onclick=()=>{play('media',files[selected]);sync()}
  q('stop').onclick=()=>{stop();sync()}
  sound.onchange=()=>{
   audio=sound.checked
   if(active?.video)active.el.muted=!audio
  }
  for(const type of types){
   const random=q(type),auto=q(type+'-auto'),status=q(type+'-due')
   random.onclick=()=>{play(type);sync()}
   auto.onchange=()=>{
    if(auto.checked)schedule(type)
    else due.delete(type)
    automation();sync()
   }
   for(const suffix of ['Time','Gap']){
    const field=q(type+'-'+suffix.toLowerCase()),key=type+suffix
    field.replaceChildren()
    for(const seconds of suffix==='Gap'?gaps:times){
     const option=doc.createElement('option')
     option.value=seconds;option.textContent=seconds>=60&&seconds%60===0?seconds/60+' min':seconds+' s'
     field.append(option)
    }
    field.onchange=()=>{
     config[key]=+field.value
     if(suffix==='Gap'&&due.has(type))schedule(type)
     changed();sync()
    }
    clocks.push(()=>set(field,'value',String(config[key])))
   }
   clocks.push(reason=>{
    const empty=type==='media'?files.length<=failed.size:!config.pool.length
    set(random,'disabled',empty||!!reason);set(auto,'disabled',empty||mixer.black)
    set(auto,'checked',due.has(type))
    const s=Math.max(0,Math.ceil((due.get(type)-now())/1000))
    set(status,'textContent',!due.has(type)?'':reason||localDesk.open?'In attesa della Giostra a vista':active?'In coda':s?'Tra '+s+' s':'Pronto')
   })
  }
  pool.replaceChildren()
  for(const [key,[name,icon,info]] of Object.entries(games)){
   const row=doc.createElement('div'),button=doc.createElement('button'),check=doc.createElement('input')
   button.textContent=icon+'  '+name;button.title=info;button.dataset.game=key
   button.onclick=()=>{play('crowd',key);sync()}
   check.type='checkbox';check.dataset.pool=key;check.setAttribute('aria-label','Includi '+name+' nel casuale')
   check.onchange=()=>{
    config.pool=Object.keys(games).filter(k=>k===key?check.checked:config.pool.includes(k))
    if(!config.pool.length){due.delete('crowd');automation()}
    changed();sync()
   }
   row.append(check,button);pool.append(row)
   choices.push(reason=>{
    set(check,'checked',config.pool.includes(key));set(button,'disabled',!!reason)
    button.toggleAttribute('data-playing',active?.entry===key)
   })
  }
  tempo.onchange=()=>{taps.length=0;setTempo(tempo.value);tempo.value=config.bpm}
  q('tap').onclick=()=>{tap();sync()}
  function sync(){
   syncRecording()
   const reason=blocked()
   if(loaded!==files){
    loaded=files;list.replaceChildren()
    const fragment=doc.createDocumentFragment()
    files.forEach((f,i)=>{
     const option=doc.createElement('option');option.value=i;option.textContent=(i+1)+' · '+f.name;fragment.append(option)
    })
    list.append(fragment)
   }
   set(list,'disabled',!files.length)
   set(list,'value',String(selected));set(sound,'checked',audio)
   set(q('clear'),'disabled',!files.length)
   set(q('play'),'disabled',!files.length||!!reason)
   set(q('count'),'textContent',(files.length?files.length+' file · '+(files.length-failed.size)+' nel casuale':'Nessun file')+' '+notice)
   if(doc.activeElement!==tempo)set(tempo,'value',String(config.bpm))
   for(const update of clocks)update(reason)
   for(const update of choices)update(reason)
   set(q('stop'),'hidden',!active)
   const seconds=active?.until?Math.max(0,Math.ceil((active.until-now())/1000))+' s':'Caricamento…'
   const armed=[due.has('media')?'Palco':'',due.has('crowd')?'Crowd':''].filter(Boolean).join(' + ')
   set(q('state'),'textContent',active?label()+' · '+seconds:armed?'Auto · '+armed:'')
   for(const el of box.querySelectorAll('[data-fest-reason]'))set(el,'textContent',reason||'')
  }
  return sync
 }
 return {bind,keys,stop,disarm,tick,paint,validate,
  enter(){for(const type of due.keys())schedule(type)},
  load(data){disarm();clearMedia([]);config=validate(data);taps.length=0},
  get active(){return !!active},get label(){return label()},
  get automatic(){return !!due.size},get config(){return structuredClone(config)}}
}
