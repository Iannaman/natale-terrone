/* Roster validation and durable checkpoints for the gift chain and the independent draw. */
export const DrawSession=(()=>{
 const displayName=n=>n.trim().normalize('NFC').toLocaleLowerCase('it-IT')
 function copyList(rows){return rows.map(p=>({name:p.name,present:p.present!==false,pic:p.pic||''}))}
 function parseBook(value){
  const data=JSON.parse(value)
  if(data?.format!=='natale-terrone-1')throw Error('Scegli un elenco esportato da questo gioco.')
  return readRows(data.guests)
 }
 function readRows(rows){
  if(!Array.isArray(rows)||rows.length>24)throw Error('Scegli un elenco esportato da questo gioco.')
  return rows.map(p=>{
   if(!p||typeof p.name!=='string'||p.name.length>18||typeof p.present!=='boolean'||typeof p.pic!=='string'||p.pic.length>350000||p.pic&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(p.pic))throw Error('Il file contiene dati o foto non validi.')
   return {name:p.name,pic:p.pic,present:p.present}
  })
 }
 function bookJSON(a){return JSON.stringify({format:'natale-terrone-1',guests:copyList(a)})}

 function invalidName(entries){
  const names=entries.map(p=>displayName(p.name))
  return names.findIndex((n,i)=>!n||names.indexOf(n)!==i)
 }
 function canStart(entries){
  return entries.filter(p=>p.present!==false).length>=2&&invalidName(entries)===-1
 }
 function reindex(rows,drawn){
  const active=rows.filter(p=>p.present!==false)
  const order=drawn.map(p=>active.indexOf(p))
  if(order.includes(-1)||new Set(order).size!==drawn.length)throw Error('Chi è stato estratto deve rimanere tra i presenti.')
  return order
 }
 function validateGame(state){
  const invalid=()=>{throw Error('Partita non valida')}
  if(!state||!Array.isArray(state.rosterAll)&&!Array.isArray(state.people))invalid()
  // The old release stored separate lists for present and absent players.
  const roster=state.rosterAll||[...state.people,...(state.awayPeople||[]).map(p=>({...p,present:false}))]
  const all=readRows(roster.map(p=>({name:p?.name,present:p?.present??true,pic:p?.pic??''})))
  const n=all.filter(p=>p.present).length
  const ids=state.order
  // Existing sessions reference seats, including older spellings now treated as duplicates.
  if(n<2||all.some(p=>!p.name.trim())||!Array.isArray(ids)||ids.some(i=>!Number.isInteger(i)||i<0||i>=n)||new Set(ids).size!==ids.length)invalid()
  if(state.finished&&ids.length!==n)throw Error('Partita incompleta')
  let step='pair'
  if(state.finished)step='end'
  else if(!ids.length||state.step==='ready'&&ids.length<n)step='ready'
  else if(ids.length===1||state.step==='reveal')step='reveal'
  else if(state.step==='celebrate')step='celebrate'
  return {all,step,ids:ids.slice(),lastPair:ids.length===n&&!!state.closing}
 }
 function create(store,{read,warning,retry,saved}){
  const key='nt-gifts-v2'
  const snapshot=()=>JSON.parse(store.memory.getItem(key)||'null')
  function restore(state){
   const valid=validateGame(state)
   store.memory.setItem(key,JSON.stringify(state))
   return valid
  }
  function clear(){
   try{store.memory.removeItem(key)}catch{warning(true)}
  }
  function capture(step){
   const state=read(step)
   if(state.demo||state.step==='home')return null
   return JSON.stringify({...state,rosterAll:copyList(state.rosterAll),
    closing:state.step!=='ready'&&state.closing,finished:state.step==='end'})
  }
  async function write(payload){
   if(payload===null)return true
   try{
    store.memory.setItem(key,payload)
    await store.flush()
    return true
   }catch{warning(true);return false}
  }
  function checkpoint(step){return write(capture(step))}
  async function commitDraw(step){
   // Freeze the same winner and the same roster for every retry.
   const payload=capture(step)
   if(payload===null)return
   while(!await write(payload))await retry('Turno non disponibile.')
   warning(false)
   saved()
  }
  return {checkpoint,commitDraw,clear,restore,snapshot}
 }
 return {copyList,parseBook,readRows,bookJSON,displayName,invalidName,canStart,reindex,validateGame,create}
})()
