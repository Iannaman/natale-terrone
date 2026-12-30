/* Same algorithms on the main thread and in a bounded pool of short-lived workers. */
export const MediaJobs=(()=>{
 const table=Uint32Array.from({length:256},(_,c)=>{
  for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)
  return c
 })
 const block=1024*1024
 async function calculate({file,blob},cooperate=false){
  if(file&&(!blob.size||file.size!==blob.size))return false
  let crc=-1,last=performance.now()
  for(let i=0;i<blob.size;i+=block){
   const read=x=>x.slice(i,i+block).arrayBuffer()
   const bytes=new Uint8Array(await read(blob))
   if(file){
    const other=new Uint8Array(await read(file))
    if(other.length!==bytes.length)return false
    for(let j=0;j<bytes.length;j++)if(bytes[j]!==other[j])return false
   }else{
    for(let j=0;j<bytes.length;j++)crc=table[(crc^bytes[j])&255]^(crc>>>8)
   }
   if(cooperate&&performance.now()-last>8){
    await new Promise(resolve=>setTimeout(resolve,0));last=performance.now()
   }
  }
  return file?true:~crc
 }
 if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  self.onmessage=async e=>{
   try{self.postMessage({value:await calculate(e.data)})}
   catch{self.postMessage({failed:true})}
  }
  return
 }
 const url=import.meta.url
 const lanes=Math.max(1,Math.min(4,(globalThis.navigator?.hardwareConcurrency||2)-1))
 async function batch(tasks,progress=()=>{}){
  let cursor=0,done=0
  const result=[]
  async function lane(){
   let worker
   try{
    while(cursor<tasks.length){
     const n=cursor++,task=tasks[n]
     if(typeof Worker!=='undefined'){
      try{
       worker??=new Worker(url,{type:'module'})
       result[n]=await new Promise((resolve,reject)=>{
        worker.onmessage=e=>e.data.failed?reject():resolve(e.data.value)
        worker.onerror=e=>{e.preventDefault();reject()}
        worker.onmessageerror=reject
        worker.postMessage(task)
       })
      }catch{worker?.terminate();worker=null}
     }
     if(result[n]===undefined)result[n]=await calculate(task,true)
     progress(++done)
    }
   }finally{worker?.terminate()}
  }
  await Promise.all(Array.from({length:Math.min(tasks.length,lanes)},lane))
  return result
 }
 return {
  checksums:(items,progress)=>batch(items.map(({blob})=>({blob})),progress),
  identical:async(file,blob)=>blob.size<block?calculate({file,blob}):(await batch([{file,blob}]))[0]
 }
})()
