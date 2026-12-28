/* Stable team slots keep legacy scores, even when the display names change.
   Tournaments are windows into the confirmed history, never a second ledger. */
window.StageEvolution=(()=>{
 const palette=['#9bf1d5','#94d2ff','#ffbf80','#ffadca','#d4b8ff','#ffe488','#fafafa']
 const colors=['Menta','Azzurro','Arancio','Rosa','Lilla','Oro','Bianco']
 const symbols=['','★','◆','●','▲','♥','☀','♞','⚡']
 const scenes=StageProtocol.scenes
 const kinds=Object.keys(scenes).filter(k=>scenes[k].points)
 const online=k=>!!scenes[k]?.live
 const defaults=()=>({
  clubs:['Verde','Blu','Arancio'].map((n,i)=>[n,palette[i],'']),
  cups:[],song:null,duel:['Chi conquista la sala?',0,1]
 })
 const names=clubs=>clubs.map(([name,,icon])=>(icon?icon+' ':'')+name)
 const valid=(ok,msg='Dati Arena non validi.')=>{if(!ok)throw Error(msg)}
 // Match the Live service's printable text rule before saving the configuration.
 const text=(x,max)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\p{C}\p{Z}]/u.test(x.replaceAll(' ',''))
 const index=i=>Number.isInteger(i)&&i>=0&&i<3
 const unique=list=>new Set(list.map(s=>s.toLocaleLowerCase('it'))).size===list.length
 function validate(value,length){
  const {clubs,cups,song,duel}=value
  valid(Array.isArray(clubs)&&clubs.length===3&&clubs.every(c=>Array.isArray(c)&&c.length===3&&
   text(c[0],16)&&palette.includes(c[1])&&symbols.includes(c[2]))&&unique(clubs.map(c=>c[0])),
   'Scegli tre nomi diversi, da 1 a 16 caratteri visibili. Usa spazi normali.')
  valid(Array.isArray(duel)&&duel.length===3&&text(duel[0],80)&&index(duel[1])&&index(duel[2])&&duel[1]!==duel[2],
   'Scrivi la prova e scegli due squadre diverse.')
  valid(song===null||Array.isArray(song)&&song.length===4&&index(song[3])&&song.slice(0,3).every(v=>text(v,42))&&unique(song.slice(0,3)),
   'Inserisci tre titoli diversi e indica la risposta corretta.')
  valid(Array.isArray(cups)&&cups.length<=100,'Raggiunto il limite di 100 tornei.')
  let cursor=0
  const list=cups.map(({name,from,to,games})=>{
   valid(text(name,36)&&Array.isArray(games)&&games.length>=2&&games.every(k=>kinds.includes(k))&&unique(games),
    'Inserisci il nome del torneo e seleziona almeno due giochi.')
   valid(Number.isInteger(from)&&from>=cursor&&from<=length&&
    (to===null||Number.isInteger(to)&&to>=from&&to<=length))
   cursor=to===null?Infinity:to
   return {name,from,to,games:[...games]}
  })
  return structuredClone({clubs,cups:list,song,duel})
 }
 function check(r){
  if(r.kind==='lampo'){
   valid(r.left<=10000)
   if(r.sealed)valid(Array.isArray(r.order)&&new Set(r.order).size===r.order.length&&
    r.order.every(i=>index(i)&&r.answers[i]!==null)&&r.order.length===r.answers.filter(a=>a!==null).length)
   else valid(r.order===undefined)
  }
  if(r.kind==='duello'){
   valid(index(r.other)&&r.other!==r.team&&r.answers.every(a=>a===null))
   valid(r.judge===undefined?r.phase!=='revealed':index(r.judge)&&['closed','revealed'].includes(r.phase))
  }
 }
 function points(r){
  const scores=[0,0,0]
  if(r.kind==='poll')return scores
  if(r.kind==='duello'){
   if(r.judge===0||r.judge===1)scores[r.judge===0?r.team:r.other]=1
   return scores
  }
  r.answers.forEach((v,i)=>{if(v===r.correct&&(r.kind!=='mime'||r.team===i))scores[i]++})
  if(r.kind==='lampo'){
   const first=r.order.find(i=>scores[i])
   if(first!==undefined)scores[first]++
  }
  return scores
 }
 function standings(s,cup){
  const scores=[0,0,0],rounds=cup?s.history.slice(cup.from,cup.to??s.history.length).filter(r=>cup.games.includes(r.kind)):
   s.history.filter(r=>r.kind!=='poll')
  for(const r of rounds)points(r).forEach((value,i)=>scores[i]+=value)
  return {scores,count:rounds.length}
 }
 function winners(scores,labels){
  const top=Math.max(...scores)
  return top?labels.filter((_,i)=>scores[i]===top).join('  ·  '):'Nessun punto assegnato'
 }
 function awards(screen,s,evo,make){
  const title=names(evo.clubs),cup=evo.cups.at(-1),all=standings(s)
  const stage=make(screen,'section',undefined,'awards')
  make(stage,'small','★   PREMIAZIONE   ★')
  make(stage,'h2',winners(all.scores,title))
  make(stage,'p','Classifica della serata · '+all.count+' turni')
  const row=make(stage,'div')
  for(const i of [0,1,2].sort((a,b)=>all.scores[b]-all.scores[a])){
   const badge=make(row,'span',title[i]+'\n'+all.scores[i]+' pt')
   badge.style.borderColor=evo.clubs[i][1]
   if(all.scores[i]&&all.scores[i]===Math.max(...all.scores))badge.className='win'
  }
  if(cup){
   const {scores,count}=standings(s,cup)
   make(stage,'small',cup.name+' · '+(cup.to===null?'In corso':'Risultato finale')+' · '+count+' turni')
   make(stage,'h3',winners(scores,title))
   make(stage,'p',title.map((n,i)=>n+' '+scores[i]).join('   /   '))
  }
 }
 function settings(panel,s,evo,make,commit){
  const add=(parent,tag,value,cls)=>{const el=make(parent,tag,value);if(cls)el.className=cls;return el}
  const group=(caption,id)=>{
   const el=make(panel,'details',undefined,id);el.className='evoConfig'
   make(el,'summary',caption)
   return el
  }
  const pick=(root,label,options,idx,key)=>{
   const field=make(make(root,'label',label),'select',undefined,key)
   for(const name of options)make(field,'option',name)
   field.selectedIndex=idx
   return field
  }
  const field=(root,label,v,max,key)=>{
   const el=make(make(root,'label',label),'input',undefined,key)
   el.type='text';el.value=v;el.maxLength=max;el.autocomplete='off'
   return el
  }
  const act=(root,caption,key,callback)=>{
   const el=make(root,'button',caption,key)
   el.type='button'
   const msg=make(root,'p');msg.setAttribute('role','status')
   root.addEventListener('input',()=>{msg.textContent=''})
   el.onclick=()=>{try{callback()}catch(err){msg.textContent=err.message}}
  }
  const namesNow=names(evo.clubs)
  const clubs=group('Personalizza squadre','editClubs')
  make(clubs,'p','I nomi sono pubblici. I punti restano associati alle posizioni 1, 2 e 3. In Pubblico puoi spostare i singoli posti.')
  const controls=evo.clubs.map(([name,color,symbol],i)=>{
   const row=add(clubs,'div',undefined,'evoFields')
   const n=field(row,'Squadra '+(i+1),name,16,'clubName')
   const c=pick(row,'Colore',colors,palette.indexOf(color),'clubColor')
   const b=pick(row,'Simbolo',['Nessuno',...symbols.slice(1)],symbols.indexOf(symbol),'clubIcon')
   const sync=()=>{row.style.borderColor=palette[c.selectedIndex]}
   c.onchange=sync;sync()
   return ()=>[n.value.trim(),palette[c.selectedIndex],symbols[b.selectedIndex]]
  })
  act(clubs,'Salva squadre','saveClubs',()=>commit({clubs:controls.map(f=>f())},'Squadre aggiornate.'))
  const last=evo.cups.at(-1),active=last?.to===null
  const cups=group(active?'Torneo in corso · '+last.name:'Tornei','cups')
  if(active){
   make(cups,'p',last.games.map(k=>StagePlan.labels[k]).join('   /   '))
   make(cups,'p','Ogni turno confermato dei giochi selezionati vale anche per la serata.')
   act(cups,'Chiudi torneo','finishCup',()=>{
    if(!panel.ownerDocument.defaultView.confirm('Chiudere il torneo e fissare il risultato?'))return
    const list=structuredClone(evo.cups);list.at(-1).to=s.history.length
    commit({cups:list},'Torneo chiuso. Scegli Premiazione per mostrare i risultati.')
   })
  }else{
   const name=field(cups,'Nome torneo','Torneo '+(evo.cups.length+1),36,'cupName')
   make(cups,'p','Scegli almeno due giochi. Dal prossimo turno contano tutti i risultati confermati di questi giochi fino a Chiudi torneo.')
   const list=add(cups,'div',undefined,'evoKinds')
   const enabled=kinds.filter(k=>StagePlan.available(s,k))
   const boxes=enabled.map(k=>{
    const label=make(list,'label')
    const cb=make(label,'input');cb.type='checkbox';cb.dataset.cupGame=k
    label.append(StagePlan.labels[k]);return cb
   })
   const label=make(cups,'label')
   const queue=make(label,'input',undefined,'cupQueue');queue.type='checkbox'
   label.append('Aggiungi alla scaletta un passo per gioco e Premiazione')
   act(cups,'Avvia torneo','startCup',()=>{
    const games=enabled.filter((_,i)=>boxes[i].checked)
    const cup={name:name.value.trim(),games,from:s.history.length,to:null}
    commit({cups:[...evo.cups,cup]},'Torneo attivo. Manda in onda il primo gioco.',queue.checked?[...games,'premi']:[])
   })
  }
  for(const cup of [...evo.cups].reverse()){
   const {scores,count}=standings(s,cup)
   make(cups,'strong',cup.name+' · '+(cup.to===null?'In corso':'Concluso')+' · '+count+' turni')
   make(cups,'p',namesNow.map((name,i)=>name+' '+scores[i]).join('   /   '))
  }
 }
 return {defaults,names,online,validate,check,points,standings,awards,settings}
})()

