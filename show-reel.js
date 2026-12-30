/* Separate the event's media archive from the lifetime of a single screening.
   A replay borrows its URL. Only the montage owns the URLs it creates. */
export const StageReel=(()=>{
 const timing=Object.freeze({decode:4500,startup:18000,reel:45000,wishes:180000,video:1800,photo:1200})
 const excluded=name=>/-Prova-webcam-\d{4}-/.test(name)||/^StageBrio-Parziale-/i.test(name)
 async function sources({folder,files,media},active){
  const items=[]
  function add(source){
   if(excluded(source.name))return
   const movie=/\.(webm|mp4|mov|m4v|ogv)$/i.test(source.name)
   if(movie||/\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(source.name))items.push({source,movie})
  }
  if(folder){
   for await(const entry of folder.values()){
    if(!active())break
    if(entry.kind==='file')add(entry)
   }
  }else if(files)files.forEach(add)
  else for(const m of media)if(!m.recovered&&!excluded(m.name))items.push({source:m.blob,movie:m.movie})
  return items
 }

 function create({cinema,stage,caption,mixer,pick,before,after,problem}){
  let running=null
  function stop(session=running){
   if(!session||session!==running)return
   running=null
   clearTimeout(session.startup)
   clearTimeout(session.job)
   session.release?.()
   const track=session.track
   if(track){
    track.onended=track.onerror=null
    mixer.forget(track)
    track.pause()
    track.removeAttribute('src')
    track.load()
   }
   cinema.hidden=true
   stage.replaceChildren()
   caption.classList.remove('lastWish')
   after()
  }
  function fail(session,message){
   if(session!==running)return
   stop(session)
   problem(message)
  }
  function start(finale,options){
   if(running)return
   const clip=options.media.find(m=>m.movie&&!m.recovered)
   if(!finale&&!clip)return
   const session={}
   running=session
   before()
   cinema.hidden=false
   if(!finale){
    caption.textContent='Instant Replay'
    const video=session.track=document.createElement('video')
    video.playsInline=true
    mixer.link(video,'video')
    video.muted=!options.sound
    video.onended=()=>stop(session)
    video.onerror=()=>fail(session,'Replay non leggibile. Verifica il video in Archivio.')
    video.src=clip.url
    stage.replaceChildren(video)
    video.play().catch(()=>{
     if(running!==session)return
     video.controls=true
     caption.textContent='Premi ▶ per il replay'
    })
    return
   }
   const music=session.track=new Audio(options.music)
   music.loop=true
   mixer.link(music,'music')
   if(options.sound)music.play().catch(()=>{})
   caption.textContent='Preparo i ricordi della serata…'
   session.startup=setTimeout(()=>fail(session,'Caricamento troppo lungo. Controlla la cartella della serata.'),timing.startup)
   sources(options,()=>session===running).then(items=>{
    if(running===session)play(session,items,options)
   }).catch(()=>fail(session,'Cartella non accessibile. Selezionala di nuovo in Regia.'))
  }
  // Up to four clips ahead, with at most two concurrent decodes.
  function play(session,items,options){
   const pool=new Set(),ready=[],bad=new Set()
   let bag=[],previous=null,loading=0,current=null,start=null,next=0,stopped=false
   const active=()=>session===running&&!stopped
   session.release=()=>{
    if(stopped)return
    stopped=true
    ready.length=0
    current=null
    for(const entry of pool)entry.dispose()
   }
   function draw(){
    while(bag.length&&bad.has(bag.at(-1)))bag.pop()
    if(!bag.length){
     bag=items.filter(i=>!bad.has(i))
     for(let i=bag.length-1;i>0;i--){const j=pick(i+1);[bag[i],bag[j]]=[bag[j],bag[i]]}
     if(bag.length>1&&bag.at(-1)===previous)bag.unshift(bag.pop())
     // Includi entrambi i formati anche se uno è raro nella cartella.
     const other=bag.findIndex(i=>i.movie!==bag.at(-1).movie)
     if(other>=0)bag.splice(bag.length-2,0,bag.splice(other,1)[0])
    }
    return previous=bag.pop()
   }
   async function prepare(item){
    const el=item.movie?document.createElement('video'):new Image()
    let url,timeout,abort,rejectPending,disposed=false
    const entry={el,item,dispose(){
     if(disposed)return
     disposed=true;pool.delete(entry);clearTimeout(timeout);abort?.();rejectPending?.()
     if(item.movie)el.pause()
     el.removeAttribute('src')
     if(item.movie)el.load()
     if(url)URL.revokeObjectURL(url)
    }}
    pool.add(entry)
    function wait(event,action){
     return new Promise((resolve,reject)=>{
      const done=()=>{clear();resolve()},fail=()=>{clear();reject(Error('Media non disponibile'))}
      function clear(){el.removeEventListener(event,done);el.removeEventListener('error',fail);abort=null}
      abort=fail;el.addEventListener(event,done);el.addEventListener('error',fail)
      try{action()}catch{fail()}
     })
    }
    async function decode(){
     const file=item.source.getFile?await item.source.getFile():item.source
     if(disposed||!active()||!file.size)throw Error()
     url=URL.createObjectURL(file)
     if(!item.movie){
      el.alt='Ricordi della serata';el.src=url;await el.decode();return
     }
     el.playsInline=true;el.muted=true;el.preload='auto'
     await wait('loadeddata',()=>el.src=url)
     // I WebM di MediaRecorder possono non riportare la durata nell'intestazione.
     if(!Number.isFinite(el.duration))await wait('seeked',()=>el.currentTime=1e9)
     const duration=Number.isFinite(el.duration)?el.duration:el.currentTime
     if(!duration||!el.videoWidth)throw Error()
     const offset=Math.random()*Math.max(0,duration-timing.video/1000)
     if(offset!==el.currentTime)await wait('seeked',()=>el.currentTime=offset)
     if(el.readyState<2)await wait('loadeddata',()=>{})
    }
    try{
     await Promise.race([decode(),new Promise((_,reject)=>{rejectPending=reject;timeout=setTimeout(reject,timing.decode)})])
     clearTimeout(timeout);rejectPending=null
     if(active())ready.push(entry)
     else entry.dispose()
    }catch{entry.dispose();bad.add(item)}
   }
   function fill(){
    if(!active())return
    while(ready.length+loading<4&&loading<2&&bad.size<items.length){
     const item=draw()
     if(!item)break
     loading++
     prepare(item).finally(()=>{
      loading--
      if(!active())return
      fill()
      if(start===null&&ready.length>=Math.min(3,items.length-bad.size)&&ready.length)cut()
     })
    }
    if(!loading&&!ready.length&&!current)fail(session,'Nessuna ripresa leggibile. Scegli la cartella della serata in Regia.')
   }
   function cut(){
    if(!active())return
    const now=performance.now()
    if(start===null){
     clearTimeout(session.startup);start=next=now;caption.textContent=options.title
    }
    if(now>=start+timing.reel){
     session.release();stage.replaceChildren()
     caption.textContent=options.wishes
     caption.classList.add('lastWish')
     session.job=setTimeout(()=>stop(session),timing.wishes)
     return
    }
    if(now>=next&&ready.length){
     const index=ready.findIndex(e=>e.item!==current?.item)
     const old=current
     current=ready.splice(Math.max(0,index),1)[0]
     const {el,item}=current
     stage.replaceChildren(el)
     if(item.movie)el.play().catch(()=>{if(active()&&current?.el===el)next=performance.now()})
     old?.dispose()
     next=Math.max(next,now-30)+(item.movie?timing.video:timing.photo)
     fill()
    }else if(now>=next&&current?.item.movie)current.el.pause()
    const delay=Math.min(start+timing.reel,next>now?next:now+30)-performance.now()
    session.job=setTimeout(cut,Math.max(1,Math.ceil(delay)))
   }
   fill()
  }
  return {start,stop:()=>stop(),get active(){return running!==null}}
 }
 return {create,sources}
})()
