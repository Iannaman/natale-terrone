/* Projection changes are committed only after the operator confirms in the
   window that started the action. The show clock is separate from round timers. */
export const SceneRouter=(()=>{
 function countdown(clock=()=>performance.now()){
  let cue=null
  function arm(ms){cue={end:clock()+ms,held:null}}
  function cancel(){cue=null}
  function remaining(){
   if(!cue)return 0
   return Math.max(0,cue.end-(cue.held??clock()))
  }
  function hold(){
   if(!cue||cue.held!==null)return
   const current=cue
   current.held=clock()
   return ()=>{
    if(current!==cue||current.held===null)return
    current.end+=clock()-current.held
    current.held=null
   }
  }
  return {arm,cancel,remaining,hold,get active(){return !!cue},
   get due(){return !!cue&&cue.held===null&&remaining()===0}}
 }
 function create(api){
  let pending=null
  function askScene(title,message,options,done,host=window){
   if(pending)return
   const doc=host.document,d=doc.createElement('dialog')
   d.className='sceneChoice';d.setAttribute('aria-label',title)
   const h=doc.createElement('h2'),p=doc.createElement('p'),row=doc.createElement('div')
   h.textContent=title;p.textContent=message;row.className='sceneChoices'
   d.append(h,p,row)
   const resumeTimer=api.pause()
   const inert=document.body.inert
   function settle(value){
    if(pending?.dialog!==d)return
    pending=null
    if(remoteChoice)document.body.inert=inert
    if(d.open)d.close()
    d.remove()
    resumeTimer?.()
    try{if(value)done(value)}
    finally{if(!pending)api.resume()}
   }
   const remoteChoice=host!==window
   if(remoteChoice)document.body.inert=true
   pending={dialog:d,cancel:()=>settle(null)}
   for(const [key,text] of [['', 'Annulla'],...options]){
    const b=doc.createElement('button');b.type='button';b.textContent=text;b.dataset.choice=key
    if(key==='reset'){b.disabled=true;setTimeout(()=>{b.disabled=false},650)}
    b.onclick=()=>settle(key);row.append(b)
   }
   d.oncancel=e=>{e.preventDefault();settle(null)}
   d.onclose=()=>settle(null)
   try{doc.body.append(d);d.showModal();row.firstChild.focus()}
   catch{settle(null)}
  }
  function canProject(){
   const s=api.state()
   return !pending&&!s.covered&&!s.black&&!s.guest&&!s.blocked&&!s.taking&&!s.film&&!s.activeAlarm
  }
  function goToScene(hallMode,instant=false,host=window){
   const same=()=>{const s=api.state();return !s.hidden&&s.inHall===hallMode}
   if(!canProject()||same())return
   function enter(){
    if(!canProject()||same())return
    api.release()
    api.enter(hallMode,instant)
   }
   const s=api.state()
   if(s.phase==='home'&&!instant)return enter()
   const name=hallMode?'Giostra':'Slideshow'
   const msg=s.hidden&&s.phase!=='home'?'Il turno e gli abbinamenti restano salvati. Potrai tornare allo stesso punto.':'La nuova scena userà le impostazioni selezionate.'
   askScene('Passare '+(hallMode?'alla Giostra':'allo Slideshow')+'?',msg,[['go','Apri '+name]],enter,host)
  }
  function requestTree(host=window){
   const allowed=()=>{
    const s=api.state()
    return !s.hidden&&!s.film&&!s.covered&&!s.black&&!pending
   }
   if(!allowed())return
   function leave(){
    if(!allowed())return
    api.release()
    api.leave()
   }
   const s=api.state()
   if(s.phase==='home'&&!s.taking)return leave()
   const label=s.phase==='end'?'Torna al riepilogo':s.phase==='home'?s.backLabel:s.demo?'Riprendi demo':'Riprendi sorteggio'
   const note=s.taking?'La ripresa in corso verrà interrotta. ':s.activeAlarm?'Lo spettacolo finale si fermerà. ':s.finish?'Il countdown si fermerà nella scena iniziale. ':''
   askScene(label+'?',note+'Il turno e gli abbinamenti restano invariati.',[['back',label]],leave,host)
  }
  return {askScene,goToScene,requestTree,canProject,cancel:()=>pending?.cancel(),get pending(){return pending}}
 }
 return {create,countdown}
})()
