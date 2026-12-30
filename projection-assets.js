export function warmProjection(resources,spareBeat){
 const warmCache=[]
 resources.defer(()=>{
  for(const item of warmCache)item.removeAttribute('src')
  warmCache.length=0
 })
 primeSong(spareBeat)
 async function warmImages(urls,show=false){
  let cursor=0
  async function worker(){
   while(!resources.closed&&cursor<urls.length){
    const img=new Image();img.src=urls[cursor++]
    if(show)warmCache.push(img)
    try{await img.decode()}catch{}

   }
  }
  await Promise.all(Array.from({length:4},worker))

 }
 const sceneUrls=new Set(location.protocol==='file:'&&document.querySelector('style:not(#deskStyle)')?[]:['villaggio','albero','scoiattolo','personaggi','titolo','slitta'].map(n=>'assets/'+n+'.png'))
 for(const sheet of document.styleSheets){
  try{for(const rule of sheet.cssRules){
   const bg=rule.style?.backgroundImage||''
   for(const match of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)){
    if(match[1].startsWith('data:image/png'))sceneUrls.add(match[1])
   }
  }}catch{}
 }
 warmImages([...sceneUrls],true)
 function primeSong(url){
  const a=new Audio();a.preload='auto';a.src=url;warmCache.push(a);return a
 }
 return warmImages
}
