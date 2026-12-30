import { createResources } from './session-resources.js'

/* Shared slideshow for the photo and dance scenes. A superseded decode must
   never publish an old frame or start a second interval. */
export const ProjectionAlbum=(()=>{
 const photoExt=/\.(jpe?g|png|gif|webp|avif|bmp)$/i
 function create({resources=createResources(),album,pick,warmImages,albumStatus,active,interval,changed}){
  let files=[],bag=[],last='',revision=0,timer,local=false
  const imported=new Set(),captures=new Set()
  function pause(){
   revision++
   timer?.()
  }
  function clearFrame(){
   pause()
   album.replaceChildren()
   last=''
  }
  function schedule(){
   timer?.()
   if(files.length<2||!active())return
   const delay=interval()
   if(delay>0)timer=resources.timeout(next,delay)
  }
  function resume(){
   if(!files.length||!active())return pause()
   if(!album.childElementCount)return next()
   schedule()
  }
  function release(url){
   if(imported.delete(url))resources.revoke(url)
  }
  function remove(url){
   captures.delete(url)
   files=files.filter(u=>u!==url)
   bag=bag.filter(u=>u!==url)
   if(last===url)clearFrame()
   else for(const image of [...album.children])if(image.getAttribute('src')===url)image.remove()
  }
  function add(url){
   if(captures.has(url))return
   captures.add(url)
   files.push(url)
   bag.unshift(url)
   albumStatus(files.length+' foto · album della serata')
  }
  function replace(urls,source){
   clearFrame()
   for(const url of imported)release(url)
   for(const url of urls)if(url.startsWith('blob:'))imported.add(url)
   warmImages(urls.slice(0,4))
   files=[...new Set([...urls,...captures])]
   bag=[]
   albumStatus(files.length+' foto · '+source)
   changed()
   resume()
  }
  function select(source){
   const pics=Array.from(source).filter(f=>photoExt.test(f.name)&&!f.name.startsWith('.'))
   if(!pics.length)return false
   local=true
   replace(pics.map(f=>resources.url(f)),'da questo dispositivo')
   return true
  }
  function refill(){
   bag=files.slice()
   for(let i=bag.length-1;i>0;i--){
    const j=pick(i+1)
    ;[bag[i],bag[j]]=[bag[j],bag[i]]
   }
   if(bag.length>1&&bag.at(-1)===last)bag.unshift(bag.pop())
  }
  async function next(){
   pause()
   if(!active()||!files.length)return
   if(!bag.length)refill()
   const session=revision,url=bag.at(-1),img=new Image()
   const current=()=>session===revision&&active()&&bag.at(-1)===url
   img.alt='Ricordo della serata'
   img.src=url
   try{await img.decode()}catch{
    if(!current())return
    remove(url)
    release(url)
    albumStatus(files.length+' foto disponibili · immagine non leggibile saltata')
    if(files.length)timer=resources.timeout(next,100)
    return
   }
   if(!current())return
   bag.pop();last=url
   const old=album.lastElementChild
   album.append(img)
   void img.offsetWidth
   img.classList.add('lit')
   if(old)resources.timeout(()=>old.remove(),1300)
   schedule()
  }
  async function loadFolder(){
   if(location.protocol==='file:')return
   try{
    let names=[]
    try{const res=await fetch('immagini/index.json',{cache:'no-store'});if(res.ok)names=await res.json()}catch{}
    if(!Array.isArray(names))names=[]
    if(!names.length&&location.hostname.endsWith('.github.io')){
     const owner=location.hostname.split('.')[0],repo=location.pathname.split('/')[1]||location.hostname
     const response=await fetch('https://api.github.com/repos/'+owner+'/'+encodeURIComponent(repo)+'/contents/immagini')
     if(response.ok)names=(await response.json()).filter(f=>f.type==='file').map(f=>f.name)
    }
    const sources=[...new Set(names.filter(n=>typeof n==='string'&&photoExt.test(n)&&!n.includes('/')&&!n.includes('\\')).map(n=>'immagini/'+encodeURIComponent(n)))]
    if(!resources.closed&&!local&&sources.length)replace(sources,'cartella immagini')
   }catch{}
  }
  resources.defer(clearFrame)
  return {pause,resume,next,clearFrame,select,loadFolder,add,remove,
   get count(){return files.length},get first(){return files[0]}}
 }
 return {create}
})()
