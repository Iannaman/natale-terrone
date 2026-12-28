/* Each window has its own cue. Only explicit actions go through the shared show desk. */
window.SceneCatalog=(()=>{
 const icons={
  welcome:'M12 2l2.8 6.6 7.2.6-5.5 4.8 1.7 7-6.2-3.8L5.8 21l1.7-7L2 9.2l7.2-.6Z',
  slides:'M3 5h18v14H3z M3 16l5-5 5 5 3-3 5 5 M16 9h1',
  hall:'M2 11v3 M6 6v12 M10 2v20 M14 8v9 M18 5v14 M22 10v4',
  moment:'M3 10h5l11-6v15L8 14H3z M7 14l2 7h3l-2-6 M22 10v4',
  quiz:'M8 8a4 4 0 1 1 6 3.5q-2 .8-2 3 M12 19h.1 M3 4v16 M21 4v16',
  poll:'M3 20h18 M5 16v-6h3v6z M11 16V4h3v12z M17 16V7h3v9z',
  mime:'M8 6a2.5 2.5 0 1 1 5 0a2.5 2.5 0 1 1-5 0 M3 5l2 6 6-1 6 2 4-6 M11 10l1 5-6 6 M12 15l5 2 1 5',
  lampo:'M13 2L4 14h7l-1 8 10-13h-8z',
  canzone:'M9 18V5l12-3v13M9 9l12-3M9 18a3 3 0 1 1-3-3h3 M21 15a3 3 0 1 1-3-3h3',
  duello:'M3 4l16 16M5 19L21 3M3 14l7 7M14 21l7-7',
  premi:'M8 3l4 7 4-7 M4 3l5 8 M20 3l-5 8 M18 16a6 6 0 1 1-12 0 6 6 0 1 1 12 0',
  sfida:'M8 3h8v6a4 4 0 0 1-8 0z M8 5H3v2a5 5 0 0 0 5 5 M16 5h5v2a5 5 0 0 1-5 5 M12 13v6 M7 20h10',
  lupi:'M3 3l6 4h6l6-4-1 12-8 7-8-7z M7 11l2 2m8-2-2 2m-5 3h4l-2 2z',
  tombola:'M3 3h18v18H3z M9 3v18 M15 3v18 M3 9h18 M3 15h18',
  podium:'M2 20V10h6V4h8v9h6v7z M8 10v10 M16 13v7 M11 8l1-1v5',
  backTree:'M4 13h16v8H4z M2 9h20v4H2z M12 9v12 M12 9C-2 9 7-4 12 9C17-4 26 9 12 9',
  finale:'M10 15l-7 6 3-10z M12 11l6-6 M10 7V2 M16 14l5 1 M19 10h3 M14 4l1-2 M13 18v3',
  guest:'M2 6h13v12H2z M15 10l7-4v12l-7-4z',
  crowd:'M9 10a3 3 0 1 1 6 0a3 3 0 1 1-6 0 M6 20q0-5 6-5t6 5 M2 18q0-4 4-4 M22 18q0-4-4-4 M4 8v2 M20 8v2'
 }
 const items=[
  ['welcome','Benvenuto','salute'],['slides','Slideshow','media'],['hall','Giostra','media'],
  ...StagePlan.games.map(k=>[k,StageProtocol.scenes[k].short||StagePlan.labels[k],'game']),
  ['premi','Premiazione','salute'],
  ['backTree','Sorteggio','salute'],['moment','Annuncio','salute'],['podium','Podio','salute'],
  ['finale','Finale','media'],['guest','Live Guest','tool'],['crowd','Crowd Control','tool']
 ]
 const P=StagePlan
 function bind(box,desk,api){
  const doc=box.ownerDocument,q=k=>box.querySelector('[data-'+k+']')
  const select=q('cue-select'),preview=q('cue-view'),take=q('cue-go'),add=q('cue-add'),list=q('catalog')
  const hint=q('cue-info'),message=q('cue-message'),image=preview.querySelector('img'),label=preview.querySelector('b')
  const set=(el,key,v)=>{if(el[key]!==v)el[key]=v}
  const text=(el,v)=>set(el,'textContent',v)
  let step=null
  select.replaceChildren()
  list.replaceChildren()
  let signature='',cards=[]
  function rebuild(){
   const keys=items.filter(([k])=>desk.available(k))
   const id=keys.map(([k])=>k).join('|')
   if(id===signature)return
   signature=id
   const previous=select.value
   select.replaceChildren();list.replaceChildren()
   cards=keys.map(([key,name,kind])=>{
    const option=doc.createElement('option')
    option.value=key;option.textContent=name;select.append(option)
    const card=doc.createElement('button')
    card.type='button';card.dataset.tile=key;card.dataset.group=kind
    const icon=doc.createElementNS('http://www.w3.org/2000/svg','svg')
    const path=doc.createElementNS(icon.namespaceURI,'path')
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true')
    path.setAttribute('d',icons[key]);icon.append(path)
    card.append(icon,doc.createTextNode(name))
    card.onclick=()=>choose(key)
    list.append(card)
    return card
   })
   if(previous&&desk.available(previous))select.value=previous
   else{select.value='slides';step=null;text(message,'')}
  }
  function choose(key,target=null){
   rebuild()
   if(!desk.available(key))return
   step=target
   select.value=key
   text(message,'')
   update()
  }
  function focusPane(name){
   box.openStudio(name)
   const tab=q('tab="'+name+'"')
   tab.focus({preventScroll:true})
   tab.scrollIntoView({block:'start'})
  }
  box.previewStep=target=>{
   choose(target.key,target)
   focusPane('scene')
  }
  select.onchange=()=>choose(select.value)
  q('cue-plan').onclick=()=>focusPane('show')
  add.onclick=()=>{
   const key=select.value
   if(!Object.hasOwn(P.labels,key)||!desk.append(key))return update()
   const count=desk.preview(key).count
   text(message,'Aggiunta in coda · '+count+' / 20. Apri Scaletta per spostarla.')
   update()
  }
  take.onclick=()=>{
   update()
   if(take.disabled)return
   const key=select.value
   if(key==='guest')return api.guest()
   if(key==='crowd')return focusPane('crowd')
   if(!api.remote){
    if(!step&&['hall','slides','backTree'].includes(key))return q('act="'+key+'"').click()
    return api.detach(key,step)
   }
   if(!step&&P.games.includes(key)&&desk.state.key===key)return box.focusGame()
   if(desk.take(key,step)){
    step=null
    text(message,'')
    if(P.games.includes(key))box.focusGame()
    else focusPane('show')
   }else update()
  }
  function update(){
   rebuild()
   const key=select.value,v=desk.preview(key,step)
   const tool=key==='guest'||key==='crowd',media=key==='slides'||key==='hall',tree=key==='backTree'
   const fromMain=!api.remote&&!step&&(media||tree)
   const local=api.info(key,step)
   const selected=step&&v.index>=0?'Passo '+(v.index+1):'Catalogo'
   for(const b of cards){
    const value=String(b.dataset.tile===key)
    if(b.getAttribute('aria-pressed')!==value)b.setAttribute('aria-pressed',value)
    const active=b.dataset.tile===v.live&&!local.black
    if(b.hasAttribute('data-on-air')!==active)b.toggleAttribute('data-on-air',active)
   }
   text(q('cue-source'),selected+(v.privateName?' · '+v.privateName:'')+' · '+v.count+' / '+P.maxSteps+' in scaletta')
   set(preview.dataset,'mode',key)
   set(preview.dataset,'frame',local.frame)
   preview.classList.toggle('cueOrb',!!local.frame)
   if(local.src&&image.getAttribute('src')!==local.src)image.src=local.src
   if(!local.src&&image.hasAttribute('src'))image.removeAttribute('src')
   set(image,'hidden',!local.src)
   const title=tool?select.selectedOptions[0].textContent:media||tree?local.title:v.title
   text(label,title||'')
   const x=local.x,y=local.y
   set(label.style,'left',x+'%');set(label.style,'top',y+'%')
   set(label.style,'transform','translate(-'+x+'%, -'+y+'%)')
   text(q('cue-detail'),api.remote?v.detail:'')
   const active=v.live===key&&!step
   const game=P.game(key)
   const note=key==='guest'?'Scegli la sorgente e verifica il ritaglio prima di andare in diretta.':
    key==='crowd'?'Scegli un gioco nel pannello Crowd. Richiede la Giostra.':
    key==='hall'||key==='slides'?local.info:
    tree?'Torna al sorteggio. Estrazione e avanzamento restano manuali.':
    key==='lampo'?'10 secondi. Vale la prima risposta di ogni squadra. La più rapida tra quelle corrette prende due punti.':
    key==='canzone'?'Prepara tre titoli e scegli la sorgente sulla regia PC. Il pubblico vota dal telefono.':
    key==='duello'?'Due squadre, 30 secondi. Alla fine assegna il punto o dichiara parità.':
    key==='premi'?'Mostra i vincitori della serata e l’ultimo torneo. La premiazione non chiude il torneo.':
    key==='lupi'?'Da 5 a 20 giocatori. Ruoli segreti e voti in sala o sui telefoni. La regia guida notte e consiglio.':
    key==='tombola'?'Estrai a mano. Per le cartelle digitali apri Pubblico prima del primo numero.':
    key==='sfida'?'Gli invitati di Live rispondono in squadra. Apri la sfida quando sono pronti.':
    game?v.activeTurn?'Torna al turno in sospeso. I dati restano memorizzati.':'Metti in onda il titolo, poi avvia il turno dal pannello del gioco.':
    key==='finale'&&v.hasFinale?'Avvia la proiezione finale con i contenuti disponibili.':
    key==='podium'?'Classifica aggiornata con gli esiti salvati.':'Mostra il messaggio sul proiettore.'
   const blocked=local.black?'Ripristina la proiezione.':tool?local.toolReason:fromMain?local.directReason:api.remote?v.reason:''
   text(hint,blocked||(step?.music==='file'&&!Passage.track(step)?'Brano da ricollegare. Il passo proseguirà senza sottofondo.':note))
   const reopen=active&&api.remote&&P.games.includes(key)
   set(take,'disabled',!!blocked||!tool&&active&&!reopen&&(api.remote||fromMain))
   text(take,key==='guest'?'Apri anteprima privata':key==='crowd'?'Apri Crowd Control':
    reopen?'Apri comandi del gioco':active&&(api.remote||fromMain)?'Già in onda':fromMain?tree?'Torna al sorteggio':'Configura e apri':
    !api.remote?'Separa per la diretta':step?'In onda · passo '+(v.index+1):'Metti in onda')
   set(add,'hidden',tool)
   set(add,'disabled',v.count>=P.maxSteps||v.confirming)
   text(add,v.count>=P.maxSteps?'Scaletta piena · 20 / 20':'Aggiungi in coda')
  }
  box.updateCatalog=update
  box.selectCue=choose
  choose('slides')
  return update
 }
 return {bind}
})()
