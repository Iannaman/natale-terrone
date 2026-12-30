/* One timer for automatic captures. All intervals use a monotonic clock.
   The wall clock is used only by the caller to check the event finale. */
export const CaptureSchedule=(()=>{
 function create({channels,interval,rest,allowed,fire,pick,
                  now=()=>performance.now(),later=setTimeout,cancel=clearTimeout}){
  let pending=null,lastEnd=-Infinity,retryAt=-Infinity
  const deadlines=new Map()
  function pause(){
   if(pending)cancel(pending.job)
   pending=null
  }
  function reset(){
   pause()
   deadlines.clear()
  }
  function earliest(){
   return Math.max(retryAt,lastEnd+Math.max(0,Math.min(3600,Number(rest())||0))*1000)
  }
  function queue(){
   return [...deadlines].sort((a,b)=>a[1].at-b[1].at)
  }
  function remaining(){
   const stamp=now(),floor=earliest()
   return queue().map(([id,{at}])=>[id,Math.max(0,Math.ceil((Math.max(at,floor)-stamp)/1000))])
  }
  function plan(){
   pause()
   if(!allowed())return
   const stamp=now()
   for(const id of channels){
    const sec=interval(id)
    if(!Number.isSafeInteger(sec)||!sec){deadlines.delete(id);continue}
    if(deadlines.get(id)?.sec===sec)continue
    const delay=sec<0?-sec:sec+pick(sec+1)
    deadlines.set(id,{sec,at:stamp+1000*delay})
   }
   const first=queue()[0]
   if(!first)return
   const [id,entry]=first
   const task={}
   pending=task
   task.job=later(()=>{
    if(task!==pending)return
    pending=null
    if(!allowed())return
    if(deadlines.get(id)!==entry||interval(id)!==entry.sec||now()<Math.max(earliest(),entry.at)){
     plan()
     return
    }
    deadlines.delete(id)
    fire(id)
   },Math.max(1000,Math.max(earliest(),entry.at)-stamp))
  }
  return {pause,reset,plan,remaining,
   invalidate:id=>deadlines.delete(id),
   started(){pause();retryAt=-Infinity},
   finished(){lastEnd=now()},
   failed(){retryAt=now()+60000}}
 }
 return {create}
})()
