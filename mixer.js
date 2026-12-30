/* One mixer per event window. Level changes never request a microphone or a screen. */
export const StageMixer=function({level,enabled,changed}){
 const defaults={fx:100,video:35,guest:65,mic:100,duck:18,fade:1200,effect:'fade',speed:550}
 const choices={duck:[0,10,18,35,60,100],fade:[0,500,1200,2500,5000],speed:[250,550,1000],effect:['cut','fade','wipe']}
 const channels={music:'Musica',fx:'Effetti',video:'Replay',guest:'Ospite',mic:'Mic · video'}
 const muted=new Set(),outputs=new Map()
 let pass={},cfg={...defaults},quiet=false,black=false,fxBus,recBus
 let duck=1,target=1,duckTimer
 function validate(data){
  if(data===undefined)return {...defaults}
  const out={}
  for(const key of Object.keys(defaults)){
   const v=data?.[key]
   if(choices[key]?!choices[key].includes(v):!Number.isInteger(v)||v<0||v>100)throw Error('Valori mixer non validi')
   out[key]=v
  }
  return out
 }
 function raw(key){return key==='music'?+level.value:cfg[key]}
 function gain(key){
  if(muted.has(key)||key!=='mic'&&(quiet||black||!enabled()))return 0
  return raw(key)/100
 }
 function apply(){
  for(const [el,item] of outputs){
   const value=item.back&&pass.music?0:gain(item.key)*item.weight*(item.back||item.scene?duck:1)
   if(el.volume!==value)el.volume=value
  }
  if(fxBus)fxBus.gain.value=gain('fx')
  if(recBus)recBus.gain.value=gain('mic')
 }
 function link(el,key,weight=1,back=false,scene=false){
  outputs.set(el,{key,weight,back,scene});apply()
  // Native karaoke/replay controls must respect an emergency mute.
  el.addEventListener('volumechange',guard)
 }
 function guard(event){
  const el=event.currentTarget,item=outputs.get(el)
  if(item&&gain(item.key)===0&&el.volume!==0)el.volume=0
 }
 function effects(ctx){
  if(!fxBus){fxBus=ctx.createGain();fxBus.connect(ctx.destination);apply()}
  return fxBus
 }
 // Only recorded audio is processed here. Never connect the mic to the speakers.
 function record(ctx,stream,take){
  if(!stream.getAudioTracks().length)return stream
  const source=ctx.createMediaStreamSource(stream),out=ctx.createMediaStreamDestination()
  const bus=recBus=ctx.createGain()
  apply();source.connect(bus).connect(out)
  take.releaseMix=()=>{
   source.disconnect();bus.disconnect();out.stream.getTracks().forEach(t=>t.stop())
   if(recBus===bus)recBus=null
  }
  return new MediaStream([...stream.getVideoTracks(),...out.stream.getAudioTracks()])
 }
 function lower(hearing,reduce){
  const next=hearing?0:reduce?cfg.duck/100:1
  if(target===next){apply();return}
  clearInterval(duckTimer);target=next
  const start=performance.now(),from=duck,ms=hearing||!cfg.fade?0:Math.min(cfg.fade,next<from?240:650)
  if(!ms){duck=target;apply();return}
  duckTimer=setInterval(()=>{
   const x=Math.min(1,(performance.now()-start)/ms)
   duck=x===1?target:from+(target-from)*x;apply()
   if(x===1)clearInterval(duckTimer)
  },20)
 }
 function transition(node){
  const effect=pass.effect||cfg.effect
  if(effect==='cut'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const overlay=!node
  if(overlay){
   document.querySelector('[data-curtain]')?.remove()
   node=document.createElement('div');node.dataset.curtain=''
   node.style.cssText='position:fixed;inset:0;background:#030714;z-index:2147483645;pointer-events:none'
   document.body.append(node)
  }
  const frames=effect==='fade'?[{opacity:0},{opacity:1}]:[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}]
  if(overlay)frames.reverse()
  const a=node.animate(frames,{duration:cfg.speed,easing:'ease-in-out'})
  if(overlay)a.finished.catch(()=>{}).finally(()=>node.remove())
 }
 function set(k,v){
  if(k==='music')level.value=v
  else cfg=validate({...cfg,[k]:v})
  apply();changed()
 }
 function toggle(action){
  if(action==='quiet')quiet=!quiet
  else if(action==='black')black=!black
  else if(muted.has(action))muted.delete(action)
  else muted.add(action)
  apply()
 }
 return {link,effects,record,lower,transition,apply,validate,set,toggle,raw,channels,
  dispose(){
   clearInterval(duckTimer)
   for(const el of outputs.keys())el.removeEventListener('volumechange',guard)
   outputs.clear()
   fxBus?.disconnect()
  },
  passage(value){pass=value;apply()},
  forget(el){el?.removeEventListener('volumechange',guard);outputs.delete(el)},weight(el,value){const row=outputs.get(el);if(row){row.weight=value;apply()}},
  load(data){cfg=validate(data);muted.clear();apply()},
  get config(){return {...cfg}},get quiet(){return quiet},get black(){return black},
  get reduced(){return target<1},muted:k=>muted.has(k)}
}
