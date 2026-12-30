/* Storage policy. The event index is metadata, never a substitute for bytes.
   Transport, recording and DOM lifetimes belong to the caller. */
export const CaptureArchive=(()=>{
 function filename(prefix,label,ext,used,now=new Date()){
  const time=new Date(+now-now.getTimezoneOffset()*60000).toISOString()
   .slice(0,23).replace(/[:.T]/g,'-')
  const base=prefix+'-'+label+'-'+time
  let name=base+'.'+ext
  for(let n=1;used.has(name);n++)name=base+' ('+n+').'+ext
  return name
 }
 function pending(item){return !item.partial&&(!item.verified||item.needsIndex)}
 function create({session,storage,allowed}){
  const {row}=session
  function add(item){
   const entry={name:item.name,bytes:item.blob.size,verified:false,favorite:false}
   row.media.push(entry)
   return entry
  }
  async function index(item){
   if(item.partial||item.demo||!allowed())return false
   const entry=row.media.find(m=>m.name===item.name)||add(item)
   if(entry.bytes!==item.blob.size)return false
   entry.verified=!!item.verified
   session.dirty()
   try{await session.flush();return true}catch{return false}
  }
  async function stage(item){
   if(item.partial||item.demo||!allowed())return
   try{
    await storage.stage(row.id,item.name,item.blob,item.fragmentKey)
    item.staged=true
    item.fragmentKey=null
   }catch{item.staged=false}
  }
  async function commit(item,dir){
   if(item.partial)throw Error('Ripresa parziale. Scarica il frammento dall’album.')
   await storage.write(dir,item)
   item.directory=dir
   item.verified=true
   item.state='Verificato su disco'
   if(item.demo)return
   item.needsIndex=!await index(item)
   if(item.needsIndex){
    item.state+=' · indice da aggiornare'
    return
   }
   if(item.staged||item.fragmentKey){
    try{
     await storage.remove(row.id,item.staged?[item.name]:[],item.fragmentKey?[item.fragmentKey]:[])
     item.staged=false
     item.fragmentKey=null
    }catch{item.state+=' · copia locale da rimuovere'}
   }
  }
  async function restore(has){
   const items=[]
   let changed=false
   for(const {name,blob} of await storage.pending(row.id)){
    if(has(name))continue
    items.push({name,blob,movie:!name.endsWith('.jpg'),staged:true,
     recovered:true,state:'Recuperato dal browser · da verificare'})
    if(allowed()&&!row.media.some(m=>m.name===name)){
     add({name,blob})
     changed=true
    }
   }
   if(changed){session.dirty();session.flush().catch(()=>{})}
   return items
  }
  async function discard(candidates,verifiedOnly,progress){
   const remove=[]
   for(const [i,item] of candidates.entries()){
    if(!verifiedOnly){remove.push(item);continue}
    if(!item.verified||item.partial)continue
    progress(i+1)
    if(await storage.stillSaved(item)){
     if(item.needsIndex)await commit(item,item.directory)
     if(!item.needsIndex)remove.push(item)
     continue
    }
    item.verified=false
    if(!item.staged)await stage(item)
    item.state=item.staged?'Copia nel browser · disco da verificare':'Solo nella scheda · scarica subito'
    await index(item)
   }
   const staged=remove.filter(m=>m.staged).map(m=>m.name)
   const fragments=remove.map(m=>m.fragmentKey).filter(Boolean)
   if(staged.length||fragments.length)await storage.remove(row.id,staged,fragments)
   return remove
  }
  return {stage,index,commit,restore,discard}
 }
 return {create,filename,pending}
})()
