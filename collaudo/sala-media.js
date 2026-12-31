import { StageInputs } from './av-session.js'
import { CrowdRecorder } from './crowd-record.js'
import { Gingerbread } from './gingerbread.js'
import { createResources } from './session-resources.js'

/* Local, opt-in capture check. No album, event data, filenames or handles in reports. */
export function SalaMedia({MovieRecorder,CaptureRecovery}){
 const resources=createResources()
 const original=Gingerbread.original
 const $=id=>document.getElementById(id)
 let message='',problem='',clip,extension,photo
 const inputs=StageInputs({
  constraints:()=>({video:{width:{ideal:1280},height:{ideal:720}},audio:true}),
  notify:text=>{if(text)message=text},
  ended:()=>{problem='Ingresso scollegato durante la prova.'}
 })
 const rec=CrowdRecorder({
  resources,MovieRecorder,
  getVideo:()=>inputs.get({video:true},true),
  getAudio:()=>null,
  compose:t=>t.stream,
  save:(blob,_,ext)=>{clip=blob;extension=ext},
  explain:inputs.describe,
  warn:text=>{problem=text}
 })
 resources.defer(inputs.close)
 resources.defer(rec.reset)
 function check(){
  if(problem)throw Error(problem)
 }
 async function start(){
  await inputs.start()
  if(!inputs.active)throw Error(message)
  const stream=await inputs.get({video:true,audio:true},true)
  if(resources.closed){
   stream.getTracks().forEach(t=>t.stop())
   throw new DOMException('Annullato','AbortError')
  }
  rec.setMode('background')
  rec.start('sala')
  return stream
 }
 function step(i,preview){
  check()
  if(i===22){
   if(!rec.recording)throw Error('Registrazione in background non avviata.')
   rec.setMode('center')
   const c=document.createElement('canvas')
   c.width=preview.videoWidth;c.height=preview.videoHeight
   if(!c.width||!c.height)throw Error('Fotogramma assente.')
   const ctx=c.getContext('2d')
   ctx.drawImage(preview,0,0)
   if(!original.naturalWidth)throw Error('Grafica Biscotto non disponibile. Controlla il kit.')
   Gingerbread.stamp(ctx,original)
   photo=new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.95))
  }
  if(i===49&&(!rec.recording||!$('crowdVideo')?.videoWidth))throw Error('Video centrale non disponibile.')
 }
 async function verify(dir,valid,report){
  const prefix='StageBrio-Prova-'+crypto.randomUUID()
  const checkActive=()=>{if(!valid())throw new DOMException('Annullato','AbortError')}
  async function write(blob,ext){
   checkActive()
   if(!blob?.size)throw Error('File vuoto.')
   const name=prefix+'.'+ext
   await CaptureRecovery.write(dir,{name,blob})
   checkActive()
   return (await dir.getFileHandle(name)).getFile()
  }
  async function play(file){
   const el=document.createElement('video')
   el.muted=true;el.playsInline=true;el.src=URL.createObjectURL(file)
   let timer
   try{
    await new Promise((resolve,reject)=>{
     timer=setTimeout(()=>reject(Error('Video non decodificabile.')),6000)
     el.ontimeupdate=()=>{if(el.currentTime>.25&&el.videoWidth>0)resolve()}
     el.onerror=()=>reject(Error('Video illeggibile.'))
     el.play().catch(reject)
    })
   }finally{
    clearTimeout(timer);el.pause();URL.revokeObjectURL(el.src);el.removeAttribute('src');el.load()
   }
  }
  const results=[]
  async function test(label,fn){
   try{
    const file=await fn()
    results.push(label+' verificato · '+Math.ceil(file.size/1024)+' KB')
   }catch(e){
    results.push(label+' da verificare · '+(e.name==='Error'?e.message:CaptureRecovery.explain(e)))
   }
   checkActive()
   report(results.join('\n'))
  }
  await test('JPEG',async()=>{
   const file=await write(await photo,'jpg')
   const image=await createImageBitmap(file)
   image.close()
   return file
  })
  await test('Video',async()=>{
   for(let n=0;n<50&&!clip&&!problem;n++){
    checkActive()
    await new Promise(r=>setTimeout(r,100))
   }
   check()
   const file=await write(clip,extension)
   checkActive()
   await play(file)
   return file
  })
 }
 return {start,step,close:resources.dispose,verify}
}
