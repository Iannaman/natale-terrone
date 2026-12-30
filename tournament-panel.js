import { StageEvolution } from './evolution.js'
import { StagePlan } from './show-plan.js'
/* Presentation for the private team editor and the public results. */
export const TournamentPanel=(()=>{
 const {names,standings,options}=StageEvolution
 const {kinds,palette,colors,symbols}=options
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
 return {awards,settings}
})()
