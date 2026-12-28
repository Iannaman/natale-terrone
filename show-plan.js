/* A reusable setup contains only typed styling, scene IDs and durations.
   Questions, answers, scores, names and media stay on the event record. */
window.StagePlan=(()=>{
 const labels={welcome:'Benvenuto',slides:'Slideshow',quiz:'Quiz',mime:'Mimo a staffetta',poll:'Cosa scegliamo?',moment:'Momento speciale',hall:'Giostra',backTree:'Sorteggio',podium:'Podio',finale:'Finale',sfida:'Sfida a squadre',tombola:'Tombola',lampo:'Quiz lampo',canzone:'Indovina la canzone',duello:'Duello',premi:'Premiazione',lupi:'Lupi del Borgo'}
 const manual=key=>['hall','finale','backTree'].includes(key)
 const game=key=>['quiz','poll','mime','duello'].includes(key)||StageEvolution.online(key)
 const mobile=Object.keys(labels).filter(key=>!manual(key))
 // Round-based games, the two independent boards and free scenes have different lifecycles.
 const games=Object.freeze(['quiz','poll','mime','sfida','lampo','canzone','duello','tombola','lupi'])
 const available=(s,key)=>!s.hiddenGames?.includes(key)
 const timed=key=>!games.includes(key)&&!['backTree','finale','premi'].includes(key)
 const after=(s,i)=>s.steps.findIndex((step,pos)=>pos>i&&available(s,step.key))
 const presets={
  neutral:['Festa neutra','neutral','welcome slides poll mime hall finale'],
  birthday:['Compleanno','birthday','welcome slides quiz moment hall finale'],
  natale:['Natale Terrone','natale','welcome slides quiz hall moment finale'],
  wedding:['Matrimonio','neutral','welcome slides mime moment hall finale'],
  dj:['Serata DJ','neutral','welcome poll hall slides hall finale'],
  dinner:['Cena aziendale','neutral','welcome slides quiz podium finale']
 }
 const teams=['Verde','Blu','Arancio']
 const questions=[
  ['Quanti minuti ci sono in un giorno?','720','1.440','2.400',1],
  ['Quale strumento ha di solito 88 tasti?','Pianoforte','Chitarra','Violino',0],
  ['Quale mare bagna la costa orientale della Calabria?','Tirreno','Adriatico','Ionio',2],
  ['Quale pianeta è famoso per i suoi anelli?','Mercurio','Saturno','Marte',1],
  ['Quanti lati ha un esagono?','Sei','Sette','Otto',0]
 ]
 const frames=['orb','cinema','instant','gala','neon','portrait','minimal']
 const valid=(ok)=>{if(!ok)throw Error('Modello o scaletta non validi.')}
 const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
 function setup(id){
  valid(Object.hasOwn(presets,id))
  const [,theme,ids]=presets[id]
  return {theme,steps:ids.split(' ').map(key=>({key,seconds:0})),style:{}}
 }
 function clean(data){
  const theme=StageThemes.get(data.theme).id
  valid(Array.isArray(data.steps)&&data.steps.length>0&&data.steps.length<=20)
  const steps=data.steps.map(item=>{
   const {key,seconds,name,star,effect,music,frame,scroll,decor}=item
   valid(typeof key==='string'&&Object.hasOwn(labels,key)&&integer(seconds,3600))
   const step={key,seconds}
   if(name!==undefined){
    valid(typeof name==='string'&&name.length<=40&&name.trim()&&!/[\u0000-\u001f]/.test(name))
    step.name=name.trim()
   }
   if(star!==undefined){valid(typeof star==='boolean');if(star)step.star=true}
   if(effect!==undefined){valid(['cut','fade','wipe'].includes(effect));step.effect=effect}
   if(music!==undefined){valid(!manual(key)&&['mute','file'].includes(music));step.music=music}
   if([frame,scroll,decor].some(v=>v!==undefined))valid(key==='slides'||key==='hall')
   if(frame!==undefined){valid(frames.includes(frame));step.frame=frame}
   if(scroll!==undefined){valid(['off','on'].includes(scroll));step.scroll=scroll}
   if(decor!==undefined){valid(decor==='hide');step.decor=decor}
   return step
  })
  const style={},source=data.style||{}
  for(const key of ['slideFrameStyle','hallFrameStyle'])if(frames.includes(source[key]))style[key]=source[key]
  for(const key of ['slideOrb','orbEnabled','roll','wholePicture'])if(typeof source[key]==='boolean')style[key]=source[key]
  if(['shake','showtime','beat','random'].includes(source.modeChoice))style.modeChoice=source.modeChoice
  if(['custom','gold','ice','sun','laser','cookie'].includes(source.titleTheme))style.titleTheme=source.titleTheme
  if(['mono','elegant','round','roman','bold','script'].includes(source.font))style.font=source.font
  if(typeof source.color==='string'&&/^#[a-f0-9]{6}$/i.test(source.color))style.color=source.color
  const hidden=data.hiddenGames===undefined?[]:data.hiddenGames
  valid(Array.isArray(hidden)&&hidden.length<=games.length&&hidden.every(k=>games.includes(k))&&new Set(hidden).size===hidden.length)
  valid(data.smorfia===undefined||typeof data.smorfia==='boolean')
  return {theme,steps,style,...(hidden.length?{hiddenGames:[...hidden]}:{}),...(data.smorfia?{smorfia:true}:{})}
 }
 function fresh(data){
  return {...clean(data),index:-1,questions:structuredClone(questions),round:null,history:[]}
 }
 function validate(s,theme){
  const plan=clean(s)
  valid(plan.theme===theme&&Number.isInteger(s.index)&&s.index>=-1&&s.index<plan.steps.length)
  valid(Array.isArray(s.questions)&&s.questions.length===5&&s.questions.every(row=>
    Array.isArray(row)&&row.length===5&&row.slice(0,4).every((v,i)=>typeof v==='string'&&v.trim()&&v.length<=(i?42:120))&&integer(row[4],2)))
  valid(Array.isArray(s.history)&&s.history.length<=500)
  function check(r,done){
   StageEvolution.check(r)
   if(StageEvolution.online(r.kind))valid(r.sealed===undefined&&r.phase!=='revealed'||r.sealed===true&&['closed','revealed'].includes(r.phase))
   valid(game(r.kind)&&integer(r.number,4)&&integer(r.team,2))
   valid(Array.isArray(r.answers)&&r.answers.length===3&&r.answers.every(a=>a===null||integer(a,(r.kind==='quiz'||StageEvolution.online(r.kind))?2:1)))
   valid((done?r.phase==='revealed':['open','closed','paused','revealed'].includes(r.phase))&&integer(r.left,30000))
   valid(typeof r.prompt==='string'&&r.prompt.length<=120&&Array.isArray(r.choices)&&r.choices.length===((r.kind==='quiz'||StageEvolution.online(r.kind))?3:2)
     &&r.choices.every(c=>typeof c==='string'&&c.length<=42)&&integer(r.correct,r.choices.length-1))
  }
  s.history.forEach(r=>check(r,true))
  if(s.round){check(s.round,false);valid(s.round.phase==='revealed'||available(plan,s.round.kind))}
  return {...plan,...(s.evo!==undefined?{evo:StageEvolution.validate(s.evo,s.history.length)}:{}),index:s.index,questions:s.questions,round:s.round,history:s.history,...(s.board!==undefined?{board:StageArena.validate(s.board)}:{})}
 }
 function template(row){
  const values=row.settings?.values||{},title=row.settings?.titleStyle
  const p=row.show||setup(StageThemes.get(row.eventTheme).id)
  const first=title?.overrides?.[title.theme]?.[0]||(!title?.theme||title.theme==='custom'?title?.styles[0]:null)
  // A reusable model carries presentation settings, never a private label or a local track.
  const steps=p.steps.map(({name,...v})=>{if(v.music==='file')delete v.music;return v})
  return clean({...p,steps,style:{...values,titleTheme:title?.theme,font:first?.font,color:first?.color}})
 }
 function apply(s,title){
  const {titleTheme,font,color,...values}=s.style
  for(const [id,value] of Object.entries(values)){
   const el=document.getElementById(id)
   if(el.type==='checkbox')el.checked=value
   else el.value=value
  }
  if(titleTheme)title.theme=titleTheme
  if(font||color){
   const item={...(font?{font}:{}),...(color?{color}:{})}
   if(titleTheme&&titleTheme!=='custom'&&titleTheme!=='cookie')title.overrides={[titleTheme]:Array(title.name.length).fill(item)}
   else if(font&&color)title.styles.fill(item)
  }
  for(const id of ['autoGames','hallKiss','autoMovie','countEnabled'])document.getElementById(id).checked=false
 }
 function scores(s){
  return StageEvolution.standings(s).scores
 }
 function start(s,kind,number,team){
  if(s.round&&s.round.phase!=='revealed')throw Error('Completa o annulla il turno in corso.')
  if(s.history.length>=500)throw Error('Storico completo. Crea una nuova serata.')
  const [prompt,a,b,c,correct]=s.questions[number]
  const mime=kind==='mime',quiz=['quiz','sfida','lampo'].includes(kind)
  const {clubs,song,duel}=s.evo||StageEvolution.defaults(),names=StageEvolution.names(clubs)
  if(kind==='canzone'&&!song)throw Error('Prepara i titoli della canzone in regia.')
  s.round={kind,number,team,phase:'open',left:kind==='lampo'?10000:mime||kind==='duello'?30000:20000,answers:[null,null,null],
   prompt:quiz?prompt:mime?'Mimo · Squadra '+names[team]:'Quale sfida facciamo?',
   choices:quiz?[a,b,c]:mime?['Indovinato','Passo']:['Ola','Mani in alto'],correct:quiz?correct:0}
  if(kind==='canzone')Object.assign(s.round,{prompt:labels.canzone,choices:song.slice(0,3),correct:song[3]})
  if(kind==='duello')Object.assign(s.round,{prompt:duel[0],team:duel[1],other:duel[2],choices:[names[duel[1]],names[duel[2]]]})
 }
 function answer(s,team,value){
  const r=s.round
  if(!r||StageEvolution.online(r.kind)||r.kind==='duello'||r.phase!=='open'||!integer(team,2)||r.kind==='mime'&&team!==r.team)return
  if(value===null||integer(value,r.choices.length-1)&&r.answers[team]===null)r.answers[team]=value
 }
 function reveal(s){
  const r=s.round
  if(!r||r.phase!=='closed')return
  if(r.kind==='duello'&&r.judge===undefined)throw Error('Indica chi ha vinto o scegli Parità.')
  if(StageEvolution.online(r.kind)&&r.sealed!==true)throw Error('Attendi il conteggio della stanza.')
  r.phase='revealed'
  s.history.push(structuredClone(r))
 }
 return {labels,manual,game,games,available,timed,after,mobile,presets,teams,setup,clean,fresh,validate,template,apply,scores,start,answer,reveal}
})()
