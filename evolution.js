import { StageGames } from './game-rules.js'

/* Stable team slots keep legacy scores, even when the display names change.
   Tournaments are windows into the confirmed history, never a second ledger. */
export function createEvolution(StageGames){
 const palette=['#9bf1d5','#94d2ff','#ffbf80','#ffadca','#d4b8ff','#ffe488','#fafafa']
 const colors=['Menta','Azzurro','Arancio','Rosa','Lilla','Oro','Bianco']
 const symbols=['','★','◆','●','▲','♥','☀','♞','⚡']
 const kinds=StageGames.rounds.filter(k=>StageGames.get(k).points)
 const online=k=>!!StageGames.get(k)?.online
 const defaults=()=>({
  clubs:['Verde','Blu','Arancio'].map((n,i)=>[n,palette[i],'']),
  cups:[],song:null,duel:['Chi conquista la sala?',0,1]
 })
 const names=clubs=>clubs.map(([name,,icon])=>(icon?icon+' ':'')+name)
 const valid=(ok,msg='Dati Arena non validi.')=>{if(!ok)throw Error(msg)}
 // Match the Live service's printable text rule before saving the configuration.
 const text=(x,max)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\p{C}\p{Z}]/u.test(x.replaceAll(' ',''))
 const index=i=>Number.isInteger(i)&&i>=0&&i<3
 const unique=list=>new Set(list.map(s=>s.toLocaleLowerCase('it'))).size===list.length
 function validate(value,length){
  const {clubs,cups,song,duel}=value
  valid(Array.isArray(clubs)&&clubs.length===3&&clubs.every(c=>Array.isArray(c)&&c.length===3&&
   text(c[0],16)&&palette.includes(c[1])&&symbols.includes(c[2]))&&unique(clubs.map(c=>c[0])),
   'Scegli tre nomi diversi, da 1 a 16 caratteri visibili. Usa spazi normali.')
  valid(Array.isArray(duel)&&duel.length===3&&text(duel[0],80)&&index(duel[1])&&index(duel[2])&&duel[1]!==duel[2],
   'Scrivi la prova e scegli due squadre diverse.')
  valid(song===null||Array.isArray(song)&&song.length===4&&index(song[3])&&song.slice(0,3).every(v=>text(v,42))&&unique(song.slice(0,3)),
   'Inserisci tre titoli diversi e indica la risposta corretta.')
  valid(Array.isArray(cups)&&cups.length<=100,'Raggiunto il limite di 100 tornei.')
  let cursor=0
  const list=cups.map(({name,from,to,games})=>{
   valid(text(name,36)&&Array.isArray(games)&&games.length>=2&&games.every(k=>kinds.includes(k))&&unique(games),
    'Inserisci il nome del torneo e seleziona almeno due giochi.')
   valid(Number.isInteger(from)&&from>=cursor&&from<=length&&
    (to===null||Number.isInteger(to)&&to>=from&&to<=length))
   cursor=to===null?Infinity:to
   return {name,from,to,games:[...games]}
  })
  return structuredClone({clubs,cups:list,song,duel})
 }
 const check=r=>StageGames.round(r.kind).check?.(r)
 const points=StageGames.points
 function standings(s,cup){
  const scores=[0,0,0],rounds=cup?s.history.slice(cup.from,cup.to??s.history.length).filter(r=>cup.games.includes(r.kind)):
   s.history.filter(r=>StageGames.round(r.kind).points)
  for(const r of rounds)points(r).forEach((value,i)=>scores[i]+=value)
  return {scores,count:rounds.length}
 }
 const options=Object.freeze({
  kinds:Object.freeze(kinds),palette:Object.freeze(palette),
  colors:Object.freeze(colors),symbols:Object.freeze(symbols)
 })
 return {defaults,names,online,validate,check,points,standings,options}
}

export const StageEvolution=createEvolution(StageGames)
