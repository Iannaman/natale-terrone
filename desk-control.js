import { StagePlan } from './runtime-services.js'
import { ProjectionMonitor } from './projection-monitor.js'
import { DirectorUI } from './regia.js'

/* One preference for the two PC views. Pairing exists only in the private window. */
export const DeskControl=(()=>{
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
  q('private-help').hidden=!api.detached
  const free=q('free'),back=q('return'),quick=q('quick-pause')
  const write=(node,value)=>{if(node.textContent!==value)node.textContent=value}
  const section=(name,action)=>{
   const b=box.ownerDocument.createElement('button')
   b.textContent=name;b.type='button';b.onclick=action;q('navigation').append(b)
  }
  const jumpTo=target=>()=>DirectorUI.focus(target)
  const open=name=>()=>{box.openStudio(name);DirectorUI.focus(q('pane='+name))}
  q('navigation').replaceChildren()
  section('Scene e proiezione',jumpTo(q('act=slides').closest('section')))
  section('Foto e video',()=>box.openOptions('capture'))
  section('Audio e dispositivi',()=>box.openOptions('devices'))
  section('Serata e file',()=>box.openOptions('event'))
  section('Diagnostica',()=>{q('inspect').open=true;DirectorUI.focus(q('inspect'))})
  for(const b of box.querySelectorAll('[data-shortcut]'))b.onclick=open(b.dataset.shortcut)
  const gameReturn=q('game-return')
  box.focusGame=()=>{
   if(!api.detached)return
   const target=q('game-controls')
   if(!target)return
   box.closeOptions?.(false)
   box.openStudio('show')
   target.focus({preventScroll:true})
   const top=box.querySelector('.operating').getBoundingClientRect().height+12
   target.style.scrollMarginTop=top+'px'
   target.scrollIntoView({block:'start'})
  }
  gameReturn.onclick=box.focusGame
  free.onclick=()=>{api.off();box.openStudio('');box.syncOperator()}
  back.onclick=()=>{api.resume(api.state().phase==='closed');box.openStudio('show');box.syncOperator()}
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
   quick.title=data.mode==='off'?'Impostazioni → Foto e video':data.mode==='ready'?'Sospendi le prossime attività':data.state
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
   gameReturn.hidden=!api.detached||!q('game-controls')
   if(!gameReturn.hidden)write(gameReturn,'Comandi · '+StagePlan.labels[q('game-controls').dataset.gameControls])
   free.hidden=!api.detached||!state.label
   free.disabled=state.saving
   const closedAway=state.phase==='closed'&&state.key!==state.kind
   back.hidden=!api.detached||state.phase!=='paused'&&!closedAway
   back.disabled=!state.canRun||state.phase==='paused'&&!state.linked
   write(back,closedAway?'Torna al tabellone':'Riprendi turno')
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
   if(!pair.hidden)pair.scrollIntoView({block:'start'})
  }
  const local=location.hostname==='127.0.0.1'&&location.protocol==='http:'
  const setup=q('phone-setup'),mode=q('phone-mode'),network=q('phone-network')
  const ip=q('phone-ip'),custom=q('phone-custom'),trust=q('phone-trust')
  const start=q('phone-start'),halt=q('phone-stop'),badge=q('phone-state')
  const issues={
   cert:'Verifica cert.pem e key.pem nella cartella .stagebrio\\certificati del tuo profilo Windows. La chiave deve essere leggibile senza password.',
   address:'Scegli l’IPv4 privato del portatile collegato alla rete del telefono.',
   trust:'Conferma di essere su una rete privata fidata.',
   port:'La porta 8768 è già occupata. Chiudi il servizio precedente e riprova.',
   network:'Verifica che l’indirizzo scelto sia quello della rete del portatile e riprova.',
   busy:'Servizio già attivo. Chiudi e riapri il pannello Telefono.',
   stale:'Servizio terminato. Chiudi e riapri il pannello Telefono.',
   offline:'Servizio non raggiungibile. Verifica che il kit locale sia aperto, poi riapri Telefono.'
  }
  let service='',ready=false,loading=false,keep=0,opening=0
  function notify(message,error=false){
   status.toggleAttribute('data-error',error)
   status.textContent=message
  }
  async function manage(op,fields={}){
   const response=await fetch('/phone-service',{method:'POST',
    headers:{'Content-Type':'application/json','X-StageBrio':'desk'},
    body:JSON.stringify({op,session:service,...fields}),cache:'no-store',
    signal:AbortSignal.timeout(4500),keepalive:op==='stop'})
   if(!response.ok)throw Error('offline')
   const info=await response.json()
   if(info.error)throw Error(info.error)
   return info
  }
  function options(){
   const plain=mode.value==='http',test=mode.value==='test'
   network.hidden=test
   custom.hidden=ip.value!==''
   q('phone-warning').hidden=!plain
   start.disabled=loading||(plain&&!trust.checked)
   q('phone-help').textContent=test?'Apri l’indirizzo in una seconda finestra sul PC per provare il telecomando.':
    plain?'Collega telefono e PC allo stesso Wi-Fi privato o hotspot. Evita la rete degli invitati.':
    'Usa un certificato riconosciuto dal telefono per questo IPv4. Salva cert.pem e key.pem in %USERPROFILE%\\.stagebrio\\certificati sul PC.'
  }
  mode.onchange=ip.onchange=()=>{trust.checked=false;notify('');options()}
  custom.oninput=()=>{trust.checked=false;options()}
  trust.onchange=options
  function idle(){
   clearInterval(keep)
   service='';ready=false;trust.checked=false
   setup.hidden=halt.hidden=link.hidden=true
   badge.removeAttribute('data-running');badge.removeAttribute('data-plain')
   badge.textContent='Spento'
  }
  function running(data){
   service=data.session||''
   ready=true
   setup.hidden=true;link.hidden=link.disabled=false;halt.hidden=!service
   badge.textContent={http:'HTTP · In chiaro',https:'HTTPS · Attivo',test:'Prova sul PC',external:'Servizio già avviato'}[data.mode]
   badge.toggleAttribute('data-running',true)
   badge.toggleAttribute('data-plain',data.mode==='http')
   notify('Genera un codice valido due minuti. Tieni questa finestra sul portatile.')
   if(service){
    const session=service
    keep=setInterval(async()=>{
     try{await manage('keep')}
     catch(e){
      if(session!==service||closed)return
      if(e.message==='stale'){idle();stop(issues.stale)}
      else notify(issues.offline,true)
     }
    },6000)
   }
  }
  async function inspect(){
   if(closed||loading||ready)return
   if(!local){
    badge.textContent='Solo kit locale'
    notify('Apri StageBrio dal kit Windows e scegli R → Telefono. Il sito pubblico non può avviare il servizio sul PC.')
    return
   }
   loading=true
   notify('Verifico il servizio sul PC…')
   try{
    const info=await manage('status')
    if(closed)return
    if(info.mode!=='off')return running(info)
    ip.replaceChildren()
    const add=(name,value)=>{
     const item=box.ownerDocument.createElement('option')
     item.textContent=name;item.value=value;ip.append(item)
    }
    for(const host of info.addresses)add(host,host)
    add('Inserisci IPv4…','')
    trust.checked=false;setup.hidden=false
    notify('')
   }catch{notify(issues.offline,true)}
   finally{loading=false;options()}
  }
  start.onclick=async()=>{
   if(ready||loading||closed||start.disabled)return
   loading=true;start.disabled=mode.disabled=ip.disabled=custom.disabled=trust.disabled=true
   notify('Avvio del servizio…')
   try{
    const info=await manage('start',{mode:mode.value,ip:ip.value||custom.value.trim(),trusted:trust.checked})
    if(closed){manage('stop',{session:info.session}).catch(()=>{});return}
    running(info)
    link.click()
   }catch(e){notify(issues[e.message]||issues.offline,true)}
   finally{
    loading=false;mode.disabled=ip.disabled=custom.disabled=trust.disabled=false
    options()
   }
  }
  halt.onclick=async()=>{
   if(!service||halt.disabled)return
   halt.disabled=true
   const session=service
   stop('Chiusura del servizio…')
   link.hidden=true
   try{
    await manage('stop',{session})
    if(closed)return
    idle();await inspect()
   }catch(e){
    notify('Arresto non confermato. Riprova o chiudi la regia privata.',true)
   }finally{halt.disabled=false}
  }
  mobile.onclick=()=>{
   pair.hidden=!pair.hidden
   mobile.setAttribute('aria-expanded',String(!pair.hidden))
   if(!pair.hidden){
    inspect()
    pair.scrollIntoView({block:'nearest'})
   }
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
   opening++;clearTimeout(job);clearInvite()
   if(closed)monitor.dispose()
   else monitor.show(false)
   const stopping=token&&post('stop').catch(()=>{})
   token=proof='';active=false;consent.checked=false
   link.hidden=!ready;link.disabled=!!stopping;approve.hidden=revoke.hidden=consent.parentElement.hidden=true
   if(stopping)stopping.then(()=>{if(!closed)link.disabled=false})
   mobile.textContent='Telefono';notify(message)
  }
  box.stopPhone=()=>{
   closed=true;clearInterval(keep)
   stop('Accesso terminato.')
   if(service)manage('stop').catch(()=>{})
  }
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
   if(!ready||closed||token)return
   const ticket=++opening
   link.disabled=true;notify('Genero il codice…')
   try{
    ends=performance.now()+120000
    const data=await post('open')
    if(ticket!==opening||closed||!ready)return post('stop',{token:data.token}).catch(()=>{})
    token=data.token
    link.hidden=true;revoke.hidden=false
    showInvite(data)
    sync()
   }catch{if(ticket===opening&&!closed)stop('Impossibile generare il codice. Verifica il servizio o chiudi la connessione precedente e riprova.')}
  }
 }
 return {bind}
})()
