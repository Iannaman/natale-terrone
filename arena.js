/* Arena uses the event only for called numbers and confirmed team answers.
   Each participant's card belongs to the active Live room. */
window.StageArena=(()=>{
 const prizes=['Ambo','Terno','Quaterna','Cinquina','Tombola']
 const fresh=()=>({id:crypto.randomUUID(),drawn:[]})
 function validate(board){
  if(typeof board?.id!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(board.id)||
     !Array.isArray(board.drawn)||board.drawn.length>90||new Set(board.drawn).size!==board.drawn.length||
     !board.drawn.every(n=>Number.isInteger(n)&&n>=1&&n<=90))throw Error('Tabellone della tombola non valido.')
  return {id:board.id,drawn:[...board.drawn]}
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
   const row=add(list,'li',undefined,win?'awarded':'')
   add(row,'strong',name)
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
  const won=status?.prizes.length===5
  const text=live?.reconnecting?'Riconnessione in corso. Estrazioni sospese.':won?'Tombola! Controlla i posti vincitori prima di avviare una nuova partita.':
   board.drawn.length===90?'Tutti i 90 numeri sono usciti.':
   !live?'Modalità cartelle di carta. Per i telefoni apri Pubblico prima della prima estrazione.':
   !status?'Collegamento delle cartelle…':
   !status.count&&board.drawn.length?'Partita su carta. Per distribuire cartelle digitali scegli Nuova partita.':
   (status.count===1?'1 cartella digitale':status.count+' cartelle digitali')+' · '+(board.drawn.length?'Ingressi successivi come spettatori.':'Controlla i posti prima di estrarre. I premi sono automatici.')
  const notice=area.querySelector('.arNotice')
  if(notice.textContent!==text)notice.textContent=text
 }
 return {mode,fresh,validate,draw,projection,controls,sync}
})()
