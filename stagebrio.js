/* Local diagnostics. No event names, file paths, device IDs or guest data. */
export const StageBrio=(()=>{
 let root,notice,build,startTimer
 const version='11.8-beta.1'
 const label=version.replace('-beta.',' Beta ')
 function start(resources){
  root=document.documentElement
  notice=document.getElementById('boot')
  build=root.dataset.build||'source'
  root.dataset.version=version
  for(const el of document.querySelectorAll('[data-app-version]')){
   el.textContent=label
   el.title='Build '+build
  }
  root.dataset.stage='loading'
  startTimer=resources.timeout(()=>{
   notice.hidden=false
   notice.textContent='StageBrio · Avvio lento. Se il problema persiste, chiudi le altre schede di StageBrio e ricarica.'
  },8000)
  resources.listen(window,'error',()=>errors++)
  resources.listen(window,'unhandledrejection',()=>errors++)
  resources.listen(document,'visibilitychange',()=>previous=now())
  resources.interval(sample,1000)
 }
 const now=()=>performance.now()
 let ready=null, slow=0, peak=0, previous=now(), errors=0
 function finish(ok){
  startTimer?.()
  ready=Math.round(now())
  root.dataset.stage=ok?'ready':'error'
  notice.hidden=ok
  if(!ok)notice.textContent='StageBrio · Avvio non riuscito. Ricarica la pagina o verifica i file dell’app.'
 }
 function sample(){
  const t=now(),lag=Math.round(t-previous-1000)
  previous=t
  if(document.hidden||ready===null)return
  if(lag>200)slow++
  peak=Math.max(peak,lag)
 }
 function metrics(){
  return {version,build,startupMs:ready,uptimeSeconds:Math.floor(now()/1000),
   logicalProcessors:navigator.hardwareConcurrency||null,width:innerWidth,height:innerHeight,
   pixelRatio:devicePixelRatio,visible:!document.hidden,timerPeakMs:peak,delaysOver200ms:slow,errors}
 }
 function update(box,data){
  const show=(key,value)=>{
   const el=box.querySelector('[data-health="'+key+'"]')
   if(el.textContent!==value)el.textContent=value
  }
  show('size',innerWidth+' × '+innerHeight+' px')
  show('clips',data.pending+' da verificare')
  show('source',data.source||'Inattiva')
  const panel=box.querySelector('[data-inspect]')
  if(!panel.open)return
  const m=metrics()
  show('time',Math.floor(m.uptimeSeconds/60)+' min · avvio '+m.startupMs+' ms')
  show('cpu',(m.logicalProcessors||'n/d')+' processori logici')
  show('delay',m.delaysOver200ms+' oltre 200 ms · picco '+m.timerPeakMs+' ms')
  show('errors',String(errors))
  show('reserve',data.availableMiB==null?'Non disponibile':data.availableMiB+' MiB'+(data.lowQuota?' · ridotto':''))
  show('folder',({granted:'Consentito',none:'Da scegliere',unknown:'Non verificato'})[data.folderAccess]||'Da verificare')
 }
 return {version,get build(){return build},label,start,finish,update,metrics}
})()
