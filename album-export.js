/* ZIP32, UTF-8 filenames, no compression. Leave large video bodies as Blobs. */
export function createAlbumExport(MediaJobs){
 const u16=n=>new Uint8Array([n,n>>>8])
 const u32=n=>new Uint8Array([n,n>>>8,n>>>16,n>>>24])
 function prepare(items){
  const names=new Set(),enc=new TextEncoder()
  const limit=()=>{throw Error('Album troppo grande per uno ZIP. Salva i file singolarmente.')}
  if(items.length>=65535)limit()
  let bytes=22
  return items.map(({name,blob})=>{
   if(!name||name==='.'||name==='..'||/[\\/\x00-\x1f:]/.test(name)||names.has(name))
    throw Error('Nome file non valido o duplicato. Scarica i file singolarmente.')
   names.add(name)
   const encoded=enc.encode(name)
   bytes+=76+2*encoded.length+blob.size
   if(encoded.length>65535||bytes>=4294967295)limit()
   return {name:encoded,blob}
  })
 }
 async function zip(items,progress){
  const files=prepare(items),parts=[],dir=[]
  const checksums=await MediaJobs.checksums(files,progress)
  const d=new Date()
  const time=u16(d.getHours()*2048+d.getMinutes()*32+(d.getSeconds()>>1))
  const day=u16((d.getFullYear()-1980)*512+(d.getMonth()+1)*32+d.getDate())
  let offset=0,bytes=0
  for(const [i,{name,blob}] of files.entries()){
   const common=[u16(20),u16(2048),u16(0),time,day,u32(checksums[i]),u32(blob.size),u32(blob.size),u16(name.length),u16(0)]
   parts.push(u32(0x04034b50),...common,name,blob)
   dir.push(u32(0x02014b50),u16(20),...common,u32(0),u16(0),u32(0),u32(offset),name)
   bytes+=46+name.length
   offset+=30+name.length+blob.size
  }
  const count=u16(files.length)
  return new Blob([...parts,...dir,u32(0x06054b50),u32(0),count,count,u32(bytes),u32(offset),u16(0)],{type:'application/zip'})
 }
 return {zip}
}
