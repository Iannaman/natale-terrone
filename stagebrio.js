/* Local diagnostics. No event names, file paths, device IDs or guest data. */
window.StageBrio=(()=>{
 const root=document.documentElement, notice=document.getElementById('boot')
 const version='11.8-beta.1'
 const build=root.dataset.build||'source'
 const label=version.replace('-beta.',' Beta ')
 root.dataset.version=version
 for(const el of document.querySelectorAll('[data-app-version]')){
  el.textContent=label
  el.title='Build '+build
 }
 const now=()=>performance.now()
 let ready=null, slow=0, peak=0, previous=now(), errors=0
 root.dataset.stage='loading'
 const startTimer=setTimeout(()=>{
  notice.hidden=false
  notice.textContent='StageBrio · Avvio lento. Se il problema persiste, chiudi le altre schede di StageBrio e ricarica.'
 },8000)
 function finish(ok){
  clearTimeout(startTimer)
  ready=Math.round(now())
  root.dataset.stage=ok?'ready':'error'
  notice.hidden=ok
  if(!ok)notice.textContent='StageBrio · Avvio non riuscito. Ricarica la pagina o verifica i file dell’app.'
 }
 addEventListener('load',()=>{if(!root.dataset.launch)finish(false)},{once:true})
 addEventListener('error',()=>errors++)
 addEventListener('unhandledrejection',()=>errors++)
 document.addEventListener('visibilitychange',()=>previous=now())
 setInterval(()=>{
  const t=now(),lag=Math.round(t-previous-1000)
  previous=t
  if(document.hidden||ready===null)return
  if(lag>200)slow++
  peak=Math.max(peak,lag)
 },1000)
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
 return {version,build,label,finish,update,metrics}
})()
