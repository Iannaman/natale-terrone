/* One preference for the two PC views. Pairing exists only in the private window. */
window.DeskControl=(()=>{
 const pref='stagebrio-desk-layout'
 let layout='advanced'
 try{if(localStorage.getItem(pref)==='simple')layout='simple'}catch{}
 function bind(box,api){
  const q=attr=>box.querySelector('[data-'+attr+']')
  const pair=q('pair'),mobile=q('mobile'),consent=q('consent')
  const modes=[...box.querySelectorAll('[data-layout]')]
  function change(mode){
   box.dataset.view=mode
   for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.layout===mode))
   if(mode==='simple'&&box.querySelector('[data-tab]:not([data-tab=show],[data-tab=scene])[aria-expanded=true]'))box.openStudio('')
  }
  box.chooseLayout=mode=>{
   layout=mode;change(mode)
   try{localStorage.setItem(pref,mode)}catch{}
  }
  for(const b of modes)b.onclick=()=>box.chooseLayout(b.dataset.layout)
  change(layout)
  const target=api.detached?q('quick'):q('options')
  q('config').textContent=api.detached?'Regolazioni':'Impostazioni'
  q('private-help').hidden=!api.detached
  q('config').onclick=()=>DirectorUI.focus(target)
  const free=q('free'),back=q('return'),quick=q('quick-pause')
  const write=(node,value)=>{if(node.textContent!==value)node.textContent=value}
  const section=(name,action)=>{
   const b=box.ownerDocument.createElement('button')
   b.textContent=name;b.type='button';b.onclick=action;q('navigation').append(b)
  }
  const jumpTo=target=>()=>DirectorUI.focus(target)
  const open=name=>()=>{box.openStudio(name);DirectorUI.focus(q('pane='+name))}
  q('navigation').replaceChildren()
  section('Evento',jumpTo(q('act=folder').closest('section')))
  section('Grafica e titolo',jumpTo(box.querySelector('.scenePanel')))
  section('Scene',open('scene'))
  section('Webcam',jumpTo(q('session-toggle')))
  section('Mixer',open('mixer'))
  section('Scaletta e giochi',open('show'))
  section('Automatismi',jumpTo(q('act=toggleAuto').closest('section')))
  section('Tasti',()=>{if(q('cheats').hidden)q('keys').click();DirectorUI.focus(q('cheats'))})
  section('Diagnostica',()=>{q('inspect').open=true;DirectorUI.focus(q('inspect'))})
  for(const b of box.querySelectorAll('[data-shortcut]'))b.onclick=open(b.dataset.shortcut)
  free.onclick=()=>{api.off();box.openStudio('');box.syncOperator()}
  back.onclick=()=>{api.resume();box.openStudio('show');box.syncOperator()}
  quick.onclick=()=>{api.pauseAuto();syncAuto()}
  const hot=[...box.querySelectorAll('[data-hot]')].map(button=>{
   const target=q('act=cam-'+button.dataset.hot)
   button.onclick=()=>target.click()
   return {button,target}
  })
  const jump=q('jump'),hint=q('hint')
  jump.onclick=()=>{api.jump();box.openStudio('show')}
  hint.tabIndex=-1
  const auto=q('automation'),pause=q('auto-pause'),resume=q('auto-resume'),clear=q('auto-clear')
  const autoState=q('auto-state'),summary=q('auto-summary')
  function syncAuto(){
   const data=api.automationStatus()
   quick.disabled=data.mode!=='ready'
   write(quick,data.mode==='ready'?'Pausa auto':data.mode==='off'?'Auto spente':'Auto in pausa')
   quick.title=data.mode==='off'?'Seleziona un automatismo in Avanzata':data.mode==='ready'?'Sospendi le prossime attività':data.state
   auto.hidden=data.mode==='off'
   if(auto.hidden)return
   if(auto.dataset.mode!==data.mode)auto.dataset.mode=data.mode
   if(autoState.textContent!==data.state)autoState.textContent=data.state
   if(summary.textContent!==data.summary)summary.textContent=data.summary
   pause.hidden=data.mode!=='ready'
   resume.hidden=data.mode==='ready'
   resume.disabled=!data.canResume
   clear.disabled=!data.canClear
  }
  pause.onclick=()=>{api.pauseAuto();syncAuto()}
  resume.onclick=()=>{api.resumeAuto();syncAuto()}
  clear.onclick=()=>{api.clearAuto();syncAuto()}
  box.syncOperator=()=>{
   syncAuto()
   if(box.dataset.view!==layout)change(layout)
   const state=api.state()
   for(const {button,target} of hot){
    button.disabled=target.disabled
    const tip=target.disabled?api.hint()||target.title:target.title
    if(button.title!==tip)button.title=tip
    if(button.getAttribute('aria-description')!==tip)button.setAttribute('aria-description',tip)
   }
   write(q('live-label'),'In onda · '+q('scene').textContent+(state.privateName?' · '+state.privateName:''))
   write(q('next-label'),state.privateNext?'Prossima · '+state.privateNext:'Fine scaletta')
   free.hidden=!api.detached||!state.label
   free.disabled=state.saving
   back.hidden=!api.detached||state.phase!=='paused'
   back.disabled=!state.canRun
   if(!back.hidden)back.title=back.disabled?api.hint():'Torna al gioco con le risposte e il tempo rimasto'
   jump.hidden=!api.detached||!state.label||['slides','hall','finale'].includes(state.key)
   jump.disabled=!state.canRun
   const label=state.phase==='open'?'Pausa e vai alle foto':'Vai alle foto'
   if(jump.textContent!==label)jump.textContent=label
   const msg=api.hint()
   if(hint.textContent!==msg)hint.textContent=msg
   if(!api.capture())consent.checked=false
   consent.disabled=!api.capture()
  }
  if(!api.detached)return
  mobile.hidden=false
  box.clearConsent=()=>{consent.checked=false}
  const link=q('link'),approve=q('allow'),revoke=q('revoke'),status=q('pair-status')
  const invite=q('invite'),qr=q('qr'),address=q('address'),expiry=q('expiry')
  let ends=0
  function clearInvite(){
   invite.hidden=true
   qr.replaceChildren()
   address.textContent=expiry.textContent=''
   ends=0
  }
  function showInvite(data){
   const rows=data.qr
   const canScan=Array.isArray(rows)&&rows.length===29&&rows.every(row=>/^[01]{29}$/.test(row))
   if(canScan){
    const svg=tag=>box.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag)
    const image=svg('svg'),path=svg('path')
    image.setAttribute('viewBox','0 0 37 37')
    image.setAttribute('role','img')
    image.setAttribute('aria-label','QR per aprire la regia portatile')
    let d=''
    rows.forEach((row,y)=>[...row].forEach((bit,x)=>{
     if(bit==='1')d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z'
    }))
    path.setAttribute('d',d)
    image.append(path)
    qr.replaceChildren(image)
   }
   qr.hidden=!canScan
   q('invite-title').textContent=canScan?'Inquadra il QR o apri questo indirizzo sul telefono':data.url.startsWith('http://127.0.0.1:')?'Prova locale · apri in un’altra finestra del PC':'Apri questo indirizzo sul telefono'
   address.textContent=data.url
   status.textContent='Codice per il conduttore · '+data.code
   invite.hidden=false
   if(!pair.hidden)pair.scrollIntoView({block:'nearest'})
  }
  const local=location.hostname==='127.0.0.1'&&location.protocol==='http:'
  const help=local?'Genera un codice valido due minuti. Il QR apre solo l’indirizzo. Tieni questa finestra sul portatile.':'Usa TELEFONO.cmd nel kit Windows e separa la regia. Il sito pubblico non controlla il PC.'
  status.textContent=help;link.hidden=!local
  mobile.onclick=()=>{
   pair.hidden=!pair.hidden
   mobile.setAttribute('aria-expanded',String(!pair.hidden))
   if(!pair.hidden)pair.scrollIntoView({block:'nearest'})
  }
  let token='',proof='',job=0,active=false,closed=false,accepted=false
  async function post(op,data={}){
   const response=await fetch('/control',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op,token,...data}),signal:AbortSignal.timeout(2500),keepalive:op==='stop'})
   if(!response.ok)throw Error('offline')
   return response.json()
  }
  const monitor=ProjectionMonitor(box,{
   connected:()=>active&&!closed,visible:()=>!closed&&active&&api.projectionVisible(),
   cut:stream=>{if(token&&!closed)post('cut',{stream}).catch(()=>{})},
   async send(stream,image,request){
    const timer=setTimeout(()=>request.abort(),1300)
    try{
     const response=await fetch('/preview',{method:'POST',signal:request.signal,
      headers:{'X-Operator':token,'X-Preview':String(stream),'Content-Type':'image/jpeg'},body:image})
     if(!response.ok)throw Error()
    }finally{clearTimeout(timer)}
   }
  })
  function stop(message){
   clearTimeout(job);clearInvite()
   if(closed)monitor.dispose()
   else monitor.show(false)
   const stopping=token&&post('stop').catch(()=>{})
   token=proof='';active=false;consent.checked=false
   link.hidden=!local;link.disabled=!!stopping;approve.hidden=revoke.hidden=consent.parentElement.hidden=true
   if(stopping)stopping.then(()=>{if(!closed)link.disabled=false})
   mobile.textContent='Telefono';status.textContent=message
  }
  box.stopPhone=()=>{closed=true;stop('Accesso terminato.')}
  revoke.onclick=()=>stop('Accesso revocato. Per un nuovo telefono genera un codice.')
  function snapshot(){return api.phoneState(active&&consent.checked)}
  async function sync(){
   const session=token
   try{
    const state=snapshot(),stream=monitor.stream(),start=performance.now()
    const result=await post('sync',{state,accepted,stream})
    if(!token||session!==token||closed)return
    if(ends){
     const left=Math.max(0,Math.ceil((ends-performance.now())/1000))
     const remaining='Tempo per collegarsi · '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
     if(expiry.textContent!==remaining)expiry.textContent=remaining
    }
    if(result.active){
     if(!active)monitor.show(true)
     active=true;approve.hidden=true;consent.parentElement.hidden=false
     monitor.sample(stream,result.watch)
     mobile.textContent='Telefono collegato'
     const note='Connesso · '+(api.capture()?'Autorizza qui le riprese se desideri.':'Per le riprese attiva prima webcam e microfono sul PC.')
     if(status.textContent!==note)status.textContent=note
     accepted=false
     if(result.command&&performance.now()-start<1800&&state.allowed.includes(result.command)&&
        JSON.stringify({...snapshot(),seconds:0})===JSON.stringify({...state,seconds:0})){
      api.dispatch(result.command)
      accepted=true
     }
    }else if(result.proof&&!proof){
     clearInvite()
     proof=result.proof;approve.hidden=false
     status.textContent='Conferma solo se sul tuo telefono compare '+proof+'. Altrimenti revoca.'
    }
    job=setTimeout(sync,result.command?0:300)
   }catch{if(session===token)stop('Collegamento terminato o scaduto. Il PC resta operativo.')}
  }
  approve.onclick=async()=>{
   const session=token
   try{await post('approve',{proof});approve.hidden=true}
   catch{if(session===token)stop('Conferma scaduta. Riprova.')}
  }
  link.onclick=async()=>{
   link.disabled=true
   try{
    ends=performance.now()+120000
    const data=await post('open')
    token=data.token
    if(closed)return stop('')
    link.hidden=true;revoke.hidden=false
    showInvite(data)
    sync()
   }catch{stop('Avvia TELEFONO.cmd o chiudi la precedente connessione e riprova.')}
  }
 }
 return {bind}
})()
