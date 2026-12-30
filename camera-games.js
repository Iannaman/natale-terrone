/* Capture actions have a different lifecycle from scored rounds. The same
   definitions supply the desk buttons, shortcuts and portable rotation list. */
export const CameraGames=(()=>{
 const entries=[
  {id:'kiss',name:'Kiss Cam',key:'C'},
  {id:'video',name:'Video',key:'V',movie:true},
  {id:'dance',name:'Dance Cam',key:'D',movie:true,pool:true,
   cue:({randomLine})=>randomLine('danceLines','Tutti in pista!')},
  {id:'mistletoe',name:'Cuore a due',pool:true,decor:'kiss',cue:()=> 'Formate un cuore con le mani!',
   chain:{name:'Bacio sotto il vischio',decor:'mistletoe',cue:()=> 'Un bacio sotto il vischio, anche al volo!'}},
  {id:'freeze',name:'Freeze Dance',pool:true,freeze:true,cue:()=> 'Ballate a tempo!'},
  {id:'toast',name:'Brindisi Cam',pool:true,cue:()=> 'Alzate i bicchieri!'},
  {id:'face',name:'Faccia buffa',pool:true,cue:()=> 'La vostra espressione più buffa!',
   chain:{name:'Faccia da terrone',cue:({choose})=>choose(['Imita questa faccia 🤪','Hai finito la lasagna? 😱',
    'Chi ha preso il mio regalo? 🧐','Il cenone è appena iniziato 😵‍💫'])}},
  {id:'photo',name:'Foto',key:'P',decor:null,cue:()=> 'In posa!'}
 ]
 const pool=Object.freeze(entries.filter(g=>g.pool).map(g=>g.id))
 const shortcuts=Object.create(null),ids=new Set()
 for(const {id,key} of entries){
  if(ids.has(id)||!/^[a-z][a-z0-9-]*$/.test(id))throw Error('Sfida webcam non valida · '+id)
  ids.add(id)
  if(!key)continue
  if(!/^[A-Z]$/.test(key)||shortcuts[key.toLowerCase()])throw Error('Scorciatoia webcam non valida · '+key)
  shortcuts[key.toLowerCase()]=id
 }
 Object.freeze(shortcuts)
 function create(rule,cues){
  const games=Object.create(null)
  for(const {chain,...base} of entries){
   const def={decor:base.id,...base,...(rule==='chain'?chain:null)}
   games[base.id]=Object.freeze(def)
  }
  function instruction(id){
   const game=games[id]
   return game.cue?game.cue(cues):cues.menus[game.movie?'video':'photo']()
  }
  function bindPool(root){
   const doc=root.ownerDocument
   for(const kind of pool){
    const l=doc.createElement('label'),input=doc.createElement('input')
    input.id='pool-'+kind
    input.type='checkbox'
    input.checked=input.defaultChecked=true
    l.append(input,games[kind].name)
    root.append(l)
   }
  }
  return {games:Object.freeze(games),pool,shortcuts,instruction,bindPool}
 }
 return Object.freeze({create,pool})
})()
