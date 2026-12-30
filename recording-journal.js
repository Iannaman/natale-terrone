/* One lock per clip, held from before the first write through completion.
   A second tab may recover orphans without touching a running recorder. */
export const RecordingJournal=(()=>{
 function create({id,storage,locks,warn,identifier=()=>crypto.randomUUID()}){
  const lockName=key=>'stagebrio-recording/'+id+'/'+key
  function begin(){
   if(!locks){
    warn('Salvataggio progressivo non disponibile in questo browser.')
    return null
   }
   const key=identifier()
   let release,grant,seq=0,owned=false,broken=false,closed=false,cancelled=false
   const held=new Promise(resolve=>{release=resolve})
   let tail=new Promise(resolve=>{grant=resolve})
   function fail(){
    if(!broken&&!cancelled)warn('Copia progressiva interrotta. Verifica il video al termine.')
    broken=true
   }
   const ownership=Promise.resolve().then(()=>locks.request(lockName(key),{ifAvailable:true},lock=>{
    if(!lock){fail();grant();return}
    owned=true
    grant()
    return held
   })).catch(()=>{fail();grant()})
   function append(blob,mime){
    if(closed||broken||!blob?.size)return
    const part={seq:seq++,blob,mime}
    // Never write a suffix after a failed transaction. The original chunks
    // are still available to the normal download / disk path.
    tail=tail.then(()=>{
     if(!broken&&!cancelled)return storage.append(id,key,part)
    }).catch(fail)
   }
   async function finish(action){
    if(closed)return
    closed=true
    cancelled=!action
    try{
     await tail
     if(action)return await action(owned?key:undefined)
     if(owned&&seq)await storage.discard(id,key)
    }finally{
     release()
     await ownership
    }
   }
   return {append,finish}
  }
  async function restore(onProblem){
   const keys=await storage.keys(id)
   if(keys.length&&!locks)throw Error('Riapri con un browser compatibile per verificare le registrazioni.')
   const items=[]
   for(const key of keys){
    try{
     await locks.request(lockName(key),{ifAvailable:true},async lock=>{
      if(!lock)return
      const parts=await storage.read(id,key)
      // Only export a contiguous prefix. Missing header means no usable video.
      const chunks=[]
      for(const part of parts){
       if(part.seq!==chunks.length||!part.blob?.size)break
       chunks.push(part.blob)
      }
      if(!chunks.length){
       if(parts.length)throw Error('Frammenti senza intestazione.')
       return
      }
      const type=parts[0].mime||chunks[0].type||'video/webm'
      const ext=type.includes('mp4')?'mp4':'webm'
      items.push({key,name:'StageBrio-Parziale-'+key+'.'+ext,blob:new Blob(chunks,{type})})
     })
    }catch(error){
     if(!onProblem)throw error
     onProblem(error)
    }
   }
   return items
  }
  return {begin,restore}
 }
 return {create}
})()
