/* Short original scores, synthesized once per phase. Local PCM keeps the venue offline
   and routes all playback through the same emergency mute as the rest of the show. */
export const VillageMusic=(()=>{
 // Tempo, four bass notes and a sixteen-beat melody in MIDI pitches. Zero means rest.
 const scores={
  deal:[88,[45,41,43,40],[64,69,72,0,65,69,72,76,74,71,67,0,68,71,64,0]],
  night:[60,[38,36,34,33],[57,0,60,0,55,0,51,50,53,0,57,0,52,0,49,0]],
  talk:[94,[48,43,45,41],[67,64,0,60,62,0,67,0,69,0,72,64,65,0,60,0]],
  vote:[116,[40,40,41,35],[59,64,59,64,60,64,62,64,60,65,60,65,59,63,66,71]],
  end:[124,[48,45,41,43],[60,64,67,72,76,72,69,0,65,69,72,77,79,76,74,72]]
 }
 const cache=new Map()
 function track(phase){
  if(cache.has(phase))return cache.get(phase)
  const [bpm,bass,melody]=scores[phase]
  const rate=16000,beat=Math.round(rate*60/bpm),samples=new Float32Array(16*beat)
  function tone(start,note,length,level,decay){
   if(!note)return
   const omega=2*Math.PI*440*2**((note-69)/12)/rate
   const at=Math.round(start*beat),duration=Math.min(Math.round(length*beat),samples.length-at)
   for(let i=0;i<duration;i++){
    const envelope=Math.min(1,i/300,(duration-i)/1000)*Math.exp(-decay*i/duration)
    const x=omega*i
    samples[at+i]+=level*envelope*(Math.sin(x)+.24*Math.sin(2*x)+.12*Math.sin(3*x))
   }
  }
  bass.forEach((note,i)=>{
   tone(i*4,note,4,.23,1.1)
   tone(i*4,note+7,4,.11,1.7)
   tone(i*4+2,note+12,1.8,.12,2)
  })
  melody.forEach((note,i)=>{
   tone(i,note,1.9,.26,4)
   if(note)tone(i+.5,note,1.2,.06,3)
   if(phase==='vote'||phase==='end')tone(i,31,.38,.16,4)
  })
  const bytes=new ArrayBuffer(44+2*samples.length),view=new DataView(bytes)
  const tag=(i,text)=>[...text].forEach((ch,j)=>view.setUint8(i+j,ch.charCodeAt(0)))
  tag(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVEfmt ')
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true)
  view.setUint32(24,rate,true);view.setUint32(28,rate*2,true)
  view.setUint16(32,2,true);view.setUint16(34,16,true)
  tag(36,'data');view.setUint32(40,bytes.byteLength-44,true)
  samples.forEach((v,i)=>view.setInt16(44+2*i,Math.round(31000*Math.tanh(v)),true))
  const file=new Blob([bytes],{type:'audio/wav'})
  cache.set(phase,file)
  return file
 }
 function player(bridge,notify){
  let node=null,blocked=false
  function retry(){
   if(!node)return
   const current=node
   blocked=false;notify(false)
   current.play().catch(()=>{
    if(current===node){blocked=true;notify(true)}
   })
  }
  function set(phase){
   if(phase===node?.dataset.phase)return
   if(node)bridge.dispose(node)
   node=null;blocked=false
   if(!phase){notify(false);return}
   node=bridge.song(track(phase),'villageAudio')
   node.dataset.phase=phase
   node.loop=true
   retry()
  }
  return {set,retry,blocked:()=>blocked}
 }
 return {track,player}
})()
