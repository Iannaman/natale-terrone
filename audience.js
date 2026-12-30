import { StageEvolution } from './evolution.js'
import { StageGames } from './game-rules.js'
/* Detached operator. The projection receives a public invite, fixed reaction labels
   or aggregate counts, never request text, moderation controls or operator tokens. */
export const LiveAudience=function(box,api){
 const doc=box.ownerDocument,button=box.querySelector('[data-audience]')
 const q=k=>box.querySelector('[data-live-'+k+']')
 const panel=q('panel'),open=q('open'),end=q('end'),invite=q('invite'),status=q('status')
 const id=k=>document.getElementById('live'+k)
 const room=id('Invite'),result=id('Result'),pulse=id('Pulse')
 const local=location.hostname==='127.0.0.1'&&location.protocol==='http:'
 let token='',job=0,stopped=false,pending=false,again=false,queue='',review=null
 let lineup='',move=null
 let disconnectedAt=null,snapshot=null
 let roomKey=null,draft=null,last=null,sequence=0,flash=0,opening=false
 const write=(el,text)=>{if(el.textContent!==text)el.textContent=text}
 button.hidden=false
 open.disabled=!local
 const defaults=StageGames.poll
 const liveNames=StageGames.ids.map(StageGames.get).filter(g=>g.online||g.board).map(g=>g.name).join(', ')
 function fields(){
  const item=draft||defaults
  q('prompt').value=item.prompt;q('a').value=item.options[0];q('b').value=item.options[1]
  q('draft').textContent=draft?'Attivo per i prossimi voti di questa stanza.':'Voto di esempio. Le modifiche valgono dal prossimo turno.'
 }
 fields()
 q('apply').onclick=()=>{
  const values=['prompt','a','b'].map(k=>q(k).value.trim())
  if(values.some(v=>!v)||values[1]===values[2]){q('draft').textContent='Inserisci la domanda e due opzioni diverse.';return}
  draft={prompt:values[0],options:values.slice(1)}
  fields()
 }
 q('default').onclick=()=>{draft=null;fields()}
 button.onclick=()=>{
  panel.hidden=!panel.hidden
  button.setAttribute('aria-expanded',String(!panel.hidden))
  if(!panel.hidden)panel.scrollIntoView({block:'nearest'})
 }
 q('show').onclick=()=>{box.openStudio('show');box.querySelector('[data-pane=show]').scrollIntoView({block:'nearest'})}
 async function send(op,data={}){
  const res=await fetch('/live',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({op,token,...data}),signal:AbortSignal.timeout(2400),keepalive:op==='stop'})
  if(!res.ok)throw Object.assign(Error('offline'),{status:res.status})
  return res.json()
 }
 function paintQR(rows){
  const target=id('Qr')
  target.replaceChildren();target.hidden=!rows
  if(!rows)return
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.width=canvas.height=37*14
  ctx.fillStyle='white';ctx.fillRect(0,0,518,518)
  ctx.fillStyle='#061322'
  rows.forEach((row,y)=>[...row].forEach((value,x)=>{if(value==='1')ctx.fillRect((4+x)*14,(4+y)*14,14,14)}))
  target.append(canvas)
 }
 function toggle(on){
  room.hidden=!on
  invite.textContent=on?'Nascondi invito':'Mostra invito in sala'
  invite.setAttribute('aria-pressed',String(on))
  if(on){pulse.hidden=true;result.hidden=true}
 }
 invite.onclick=()=>{if(token&&!invite.disabled)toggle(room.hidden)}
 function clear(){
  toggle(false);result.hidden=pulse.hidden=true
  clearTimeout(flash);last=null
 }
 function finish(text){
  clearTimeout(job);clear();sequence++
  const closing=token&&send('stop').catch(()=>{})
  lineup='';move=null;q('rows').replaceChildren()
  disconnectedAt=snapshot=null
  q('network').hidden=q('away').hidden=true
  q('away').textContent=''
  token='';roomKey=null;api.syncArena(null,null);draft=null;queue='';review=null;fields()
  for(const k of ['Code','Address','Result','Pulse'])id(k).textContent=''
  paintQR(null)
  q('queue').replaceChildren()
  for(const k of ['count','code','url','votes','hearts'])q(k).textContent=''
  end.hidden=q('body').hidden=true
  open.hidden=false;open.disabled=!!closing||!local
  if(closing)closing.then(()=>{if(!stopped)open.disabled=!local})
  button.textContent='Pubblico';status.textContent=text
 }
 function close(){stopped=true;finish('Stanza terminata.');window.removeEventListener('pagehide',close)}
 window.addEventListener('pagehide',close)
 end.onclick=()=>{if(doc.defaultView.confirm('Terminare la stanza? I telefoni perderanno posti, cartelle e premi. Voti del pubblico, reazioni e richieste saranno eliminati.'))finish('Stanza terminata. I telefoni sono scollegati.')}
 function moderation(items){
  const key=JSON.stringify(items)
  if(key===queue)return
  queue=key
  q('queue').replaceChildren()
  for(const item of items){
   const row=doc.createElement('div'),name=doc.createElement('span')
   row.className='liveRow'
   name.textContent=(item.status==='queued'?'In coda':'Posto '+item.seat)+' · '+item.title
   row.append(name)
   for(const [action,text] of [['queued','In coda'],['archive','Archivia'],['block','Blocca posto']]){
    if(action==='queued'&&item.status==='queued')continue
    const btn=doc.createElement('button')
    btn.type='button';btn.textContent=text;btn.dataset.review=action
    btn.onclick=()=>{
     if(review)return
     if(action==='block'&&!doc.defaultView.confirm('Escludere il posto '+item.seat+' da questa stanza?'))return
     review={id:item.id,status:action};refresh()
    }
    row.append(btn)
   }
   q('queue').append(row)
  }
 }
 function seats(data){
  const clubs=api.clubs(),names=StageEvolution.names(clubs)
  const key=JSON.stringify([data.lineup,clubs,data.locked])
  if(key!==lineup){
   lineup=key
   q('rows').replaceChildren()
   for(const [seat,team] of data.lineup){
    const row=doc.createElement('label')
    row.textContent='Posto '+seat
    row.style.borderColor=clubs[team<0?(seat-1)%3:team][1]
    const select=doc.createElement('select')
    select.dataset.assign=seat
    for(const label of ['Auto · '+names[(seat-1)%3],...names]){
     const option=doc.createElement('option');option.textContent=label;select.append(option)
    }
    select.selectedIndex=team+1
    select.onchange=()=>{
     move=[seat,select.selectedIndex-1]
     for(const el of q('rows').querySelectorAll('select'))el.disabled=true
     refresh()
    }
    row.append(select);q('rows').append(row)
   }
  }
  write(q('help'),data.locked?'Attendi la fine del turno per spostare i posti.':!data.lineup.length?'In attesa degli invitati.':
   'Auto assegna la squadra in ordine di ingresso. La scelta manuale vale per questa stanza.')
  for(const el of q('rows').querySelectorAll('select'))el.disabled=data.locked||!!move
 }
 function render(data,game){
  seats(data)
  disconnectedAt=null;snapshot=data
  q('network').hidden=true
  q('away').hidden=!data.away
  write(q('away'),data.away?(data.away===1?'1 posto senza aggiornamenti':'Posti senza aggiornamenti · '+data.away)+' da almeno 10 s. Il rientro conserva il posto anche a ingressi chiusi.':'')
  write(button,'Pubblico · '+data.online)
  write(q('count'),data.online+' online · '+data.seats+'/60 posti')
  api.syncArena(data,roomKey)
  const quiet=api.quiet()
  write(status,quiet?'Interazioni sospese. Ripristina la proiezione.':'Stanza attiva · Giochi con telefono · '+liveNames)
  invite.disabled=quiet||!q('admit').checked||!api.allowInvite()
  if(invite.disabled&&!room.hidden)toggle(false)
  const hearts=data.reactions,labels={clap:'👏',heart:'💛',fire:'🔥'}
  write(q('hearts'),Object.keys(labels).map(k=>labels[k]+' '+hearts[k]).join('   '))
  if(!api.allowPulse()||!q('cheers').checked||!q('project').checked||quiet||!room.hidden)pulse.hidden=true
  else if(last){
   const bursts=Object.keys(labels).filter(k=>hearts[k]>last[k]).map(k=>labels[k]+' +'+(hearts[k]-last[k]))
   if(bursts.length){
    pulse.textContent=bursts.join('   ');pulse.hidden=false
    clearTimeout(flash);flash=setTimeout(()=>{pulse.hidden=true},2600)
   }
  }
  last=hearts
  const match=game&&data.turn===game.turn
  const msg=!match?'Online · '+StageEvolution.names(api.clubs()).map((n,i)=>n+' '+data.teams[i]).join(' · '):game.phase==='revealed'&&data.totals?
   'Pubblico · '+data.totals.map((v,i)=>'ABC'[i]+'  '+v).join('     '):'Pubblico · '+data.answered+(data.answered===1?' risposta':' risposte')
  write(q('votes'),msg)
  result.hidden=!match||quiet||!api.onAir()||!room.hidden
  if(!result.hidden)write(result,msg)
  moderation(data.requests)
 }
 async function refresh(){
  if(!token||stopped)return
  clearTimeout(job)
  if(pending){again=true;return}
  const current=token,game=api.game(),action=review,assignment=move
  pending=true;again=false
  try{
   const data=await send('sync',{game,clubs:api.clubs(),lockTeams:api.lockTeams(),move:assignment,board:api.board(),village:api.village(),quiet:api.quiet(),songs:q('songs').checked,
    cheers:q('cheers').checked,admit:q('admit').checked,review:action})
   if(current!==token||stopped)return
   if(assignment){move=null;lineup=''}
   if(action)review=null
   if(!again)render(data,game)
  }catch(error){
   if(current!==token||stopped)return
   disconnectedAt??=performance.now()
   if(error.status===403||performance.now()-disconnectedAt>=12000){
    finish('Stanza non disponibile. Verifica LIVE.cmd e riapri la stanza. Cartelle e premi digitali sono scaduti.')
    return
   }
   // Retain the current room identity and the last confirmed board. Never
   // turn a temporary network failure into a stop request or a paper game.
   clear()
   invite.disabled=true
   for(const el of q('rows').querySelectorAll('select'))el.disabled=true
   q('network').hidden=false
   write(button,'Pubblico · Riconnessione')
   write(status,'Collegamento Live interrotto. Riprovo automaticamente.')
   api.syncArena({...snapshot,reconnecting:true,answers:null},roomKey)
  }finally{
   pending=false
   if(token&&!stopped)job=setTimeout(refresh,disconnectedAt!==null?750:again?0:500)
  }
 }
 function changed(){
  if(!token)return
  if(api.quiet())clear()
  if(!api.allowInvite())toggle(false)
  if(!api.allowPulse())pulse.hidden=true
  if(!api.onAir())result.hidden=true
  refresh()
 }
 for(const k of ['admit','songs','cheers','project'])q(k).onchange=()=>{
  if(!q('admit').checked)toggle(false)
  changed()
 }
 open.onclick=async()=>{
  if(opening||token||!local||stopped)return
  const count=++sequence
  opening=open.disabled=true
  try{
   const data=await send('open')
   if(stopped||sequence!==count){send('stop',{token:data.token}).catch(()=>{});return}
   token=data.token;roomKey={}
   q('admit').checked=q('cheers').checked=true
   q('songs').checked=q('project').checked=false
   q('code').textContent='Codice pubblico · '+data.code
   q('url').textContent=data.qr?data.url:'Simulazione sul PC · '+data.url
   id('Steps').textContent=data.qr?'Collegati al Wi-Fi della sala. Inquadra il QR e inserisci il codice.':'Apri l’indirizzo sullo stesso PC e inserisci il codice.'
   id('Code').textContent=data.code
   id('Address').textContent=data.qr?data.url:'Prova sullo stesso PC · '+data.url
   paintQR(data.qr)
   open.hidden=true;end.hidden=q('body').hidden=false
   await refresh()
  }catch{if(!stopped)finish('Avvia LIVE.cmd. Se hai già una stanza aperta, chiudila e riprova dopo 12 secondi.')}
  finally{opening=false;open.disabled=false}
 }
 return {close,changed,poll:()=>token?draft:null,hide:()=>toggle(false)}
}
