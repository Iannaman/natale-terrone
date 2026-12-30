import { StageSmorfia } from './smorfia.js'

/* Arena uses the event only for called numbers and confirmed team answers.
   Each participant's card belongs to the active Live room. */
export const StageArena=(()=>{
 const prizes=['Ambo','Terno','Quaterna','Cinquina','Tombola']
 const minimum=[2,3,4,5,15]
 const drafts=new WeakMap()
 const fresh=()=>({id:crypto.randomUUID(),drawn:[]})
 function validate(board){
  if(typeof board?.id!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(board.id)||
     !Array.isArray(board.drawn)||board.drawn.length>90||new Set(board.drawn).size!==board.drawn.length||
     !board.drawn.every(n=>Number.isInteger(n)&&n>=1&&n<=90))throw Error('Tabellone della tombola non valido.')
  const clean={id:board.id,drawn:[...board.drawn]}
  if(board.digital!==undefined){
   if(typeof board.digital!=='boolean')throw Error('Modalità cartelle non valida.')
   clean.digital=board.digital
  }
  if(board.manual!==undefined){
   if(!Array.isArray(board.manual)||board.manual.length!==5||!board.manual.every((item,i)=>item===null||
    Array.isArray(item)&&item.length===2&&board.drawn.indexOf(item[0])>=minimum[i]-1&&
    typeof item[1]==='string'&&item[1].length<=24&&!/[\p{C}]/u.test(item[1])))throw Error('Premi della tombola non validi.')
   clean.manual=structuredClone(board.manual)
  }
  return clean
 }
 function lost(board,live){
  return !!(board.digital&&board.drawn.length&&!live?.reconnecting&&(!live||live.board?.id===board.id&&!live.board.count))
 }
 function canDraw(board,live){
  return !live?.reconnecting&&!lost(board,live)&&board.drawn.length<90&&!board.manual?.[4]&&
   (!live||live.board?.id===board.id&&live.board.step===board.drawn.length&&live.board.prizes.length<5)
 }
 function packet({id,drawn,manual},smorfia){
  return {id,drawn,...(smorfia?{smorfia:true}:{}),...(manual?{manual}:{})}
 }
 function assign(board,{index,winner='',undo=false}){
  if(!Number.isInteger(index)||!minimum[index]||board.drawn.length<minimum[index]||!!board.manual?.[index]!==undo)return
  const manual=board.manual?.slice()||Array(5).fill(null)
  manual[index]=undo?null:[board.drawn.at(-1),winner.replace(/[\p{C}\p{Z}]/gu,' ').trim()]
  validate({...board,manual})
  if(manual.some(Boolean))board.manual=manual
  else delete board.manual
  if(!undo)drafts.delete(board)
 }
 function draw(board){
  const pool=Array.from({length:90},(_,i)=>i+1).filter(n=>!board.drawn.includes(n))
  if(!pool.length)return
  let value
  do{value=crypto.getRandomValues(new Uint8Array(1))[0]}while(value>=256-256%pool.length)
  board.drawn.push(pool[value%pool.length])
 }
 function add(parent,tag,text,cls=''){
  const node=parent.ownerDocument.createElement(tag)
  node.className=cls
  if(text!==undefined)node.textContent=text
  parent.append(node)
  return node
 }
 function numbers(parent,board){
  const grid=add(parent,'ol',undefined,'arNumbers')
  const seen=new Set(board.drawn)
  for(let n=1;n<=90;n++)add(grid,'li',n,n===board.drawn.at(-1)?'latest':seen.has(n)?'marked':'')
 }
 function projection(screen,board,smorfia){
  const stage=add(screen,'article',undefined,'arStage')
  const info=add(stage,'section')
  if(smorfia)stage.classList.add('smorfia')
  add(info,'h2',smorfia?'Smorfia napoletana':'Tombola')
  add(info,'em',board.drawn.at(-1)||'–')
  if(smorfia)StageSmorfia.render(info,board.drawn.at(-1))
  add(info,'strong',board.drawn.length+' / 90 estratti')
  add(info,'p',board.drawn.slice(-6,-1).reverse().join('   ·   ')||'')
  numbers(stage,board)
  add(stage,'ul',undefined,'arPrizes')
 }
 function display(root,board,status){
  const list=root.querySelector('.arPrizes')
  if(!list)return
  list.replaceChildren()
  prizes.forEach((name,i)=>{
   const win=status?.prizes[i]
   const paper=board.manual?.[i]
   const row=add(list,'li',undefined,win||paper?'awarded':'')
   add(row,'strong',name)
   if(paper)add(row,'small',(paper[1]||'Assegnato')+' · n. '+paper[0])
   if(win){
    const summary=win.seats.length>3&&root.id==='showScreen'?win.seats.length+' vincitori':'Posto '+win.seats.join(', ')
    add(row,'small',summary)
   }
  })
 }
 function mode(parent,smorfia,act,key){
  const label=add(parent,'label','Tombola ')
  const select=add(label,'select')
  select.dataset[key]=''
  add(select,'option','Semplice').value='simple'
  add(select,'option','Smorfia napoletana').value='smorfia'
  select.value=smorfia?'smorfia':'simple'
  select.onchange=()=>act('smorfia',select.value==='smorfia')
 }
 function controls(panel,board,act,smorfia){
  const area=add(panel,'section',undefined,'arPanel')
  const row=add(area,'div',undefined,'arActions')
  add(row,'strong','Tombola · '+board.drawn.length+' / 90')
  mode(row,smorfia,act,'boardMode')
  const next=add(row,'button','Estrai numero')
  next.type='button';next.dataset.draw=''
  next.onclick=()=>act('draw')
  const restart=add(row,'button','Nuova partita')
  restart.type='button';restart.dataset.newBoard=''
  restart.onclick=()=>{
   if(panel.ownerDocument.defaultView.confirm('Azzerare i numeri e distribuire nuove cartelle a tutti i posti?'))act('new-board')
  }
  const paper=add(area,'button','Continua solo su carta')
  paper.type='button';paper.dataset.paper='';paper.hidden=true
  paper.onclick=()=>{
   if(panel.ownerDocument.defaultView.confirm('Le cartelle digitali della vecchia stanza non saranno più controllate. Proseguire con le cartelle di carta?'))act('paper')
  }
  const claims=add(area,'div',undefined,'arClaims')
  add(claims,'strong','Premi manuali')
  add(claims,'span','Premi di nuovo per annullare. I premi digitali restano separati.')
  const name=add(add(claims,'label','Vincitore pubblico (facoltativo)'),'input')
  name.dataset.awardName='';name.maxLength=24;name.value=drafts.get(board)||''
  name.oninput=()=>drafts.set(board,name.value)
  prizes.forEach((title,index)=>{
   const undo=!!board.manual?.[index]
   const b=add(claims,'button',(undo?'✓ ':'')+(index===1?'Terno (terna)':title))
   b.type='button';b.dataset.award=index;b.setAttribute('aria-pressed',String(undo))
   b.title=undo?'Annulla '+title:'Disponibile dopo '+minimum[index]+' estrazioni'
   b.onclick=()=>{
    if(!undo||panel.ownerDocument.defaultView.confirm('Annullare il premio manuale «'+title+'»?'))act('award',{index,winner:name.value,undo})
   }
  })
  if(smorfia)StageSmorfia.render(area,board.drawn.at(-1))
  add(area,'p',undefined,'arNotice').setAttribute('role','status')
  add(area,'ul',undefined,'arPrizes')
  if(board.drawn.length)add(area,'p','Ultimi estratti · '+board.drawn.slice(-10).reverse().join('   ·   '))
 }
 function sync(screen,panel,board,live,enabled){
  const status=live?.board?.id===board.id?live.board:null
  display(screen,board,status)
  const area=panel.querySelector('.arPanel')
  if(!area)return
  display(area,board,status)
  const next=area.querySelector('[data-draw]')
  next.disabled=!enabled
  area.querySelector('[data-new-board]').disabled=!!live?.reconnecting
  const missing=lost(board,live)
  area.querySelector('[data-paper]').hidden=!missing
  for(const b of area.querySelectorAll('[data-award]'))b.disabled=!!live?.reconnecting||board.drawn.length<minimum[b.dataset.award]
  const won=status?.prizes.length===5||board.manual?.[4]
  const text=live?.reconnecting?'Riconnessione in corso. Estrazioni sospese.':missing?'Cartelle digitali scollegate. Avvia una nuova partita oppure continua solo su carta.':won?'Tombola! Controlla i posti vincitori prima di avviare una nuova partita.':
   board.drawn.length===90?'Tutti i 90 numeri sono usciti.':
   !live?'Modalità cartelle di carta. Per i telefoni apri Pubblico prima della prima estrazione.':
   !status?'Collegamento delle cartelle…':
   !status.count&&board.drawn.length?'Partita su carta. Per distribuire cartelle digitali scegli Nuova partita.':
   (status.count===1?'1 cartella digitale':status.count+' cartelle digitali')+' · '+(board.drawn.length?'Ingressi successivi come spettatori.':'Controlla i posti prima di estrarre. I premi sono automatici.')
  const notice=area.querySelector('.arNotice')
  if(notice.textContent!==text)notice.textContent=text
 }
 return {mode,fresh,validate,assign,canDraw,lost,packet,draw,projection,controls,sync}
})()
