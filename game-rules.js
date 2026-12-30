import { StageProtocol } from './control-protocol.js'

/* A scene ID belongs to an event. The engine is reusable. The wire code is
   the existing Live room contract and never replaces an ID in saved results. */
export function createGames(StageProtocol){
 const valid=(ok,id)=>{if(!ok)throw Error('Gioco o turno non valido · '+id)}
 const team=i=>Number.isInteger(i)&&i>=0&&i<3
 const question=({row})=>({prompt:row[0],choices:row.slice(1,4),correct:row[4]})
 const poll=Object.freeze({prompt:'Quale sfida facciamo?',options:Object.freeze(['Ola','Mani in alto'])})
 const engines={
  question:{choices:3,usesQuestion:true,wire:'quiz',prepare:question},
  vote:{choices:2,vote:true,wire:'poll',prepare:({draft=poll})=>({
   prompt:draft.prompt,choices:draft.options.slice(),correct:0
  })},
  mime:{choices:2,solo:true,prepare:({names,slot})=>({
   prompt:'Mimo · Squadra '+names[slot],choices:['Indovinato','Passo'],correct:0
  })},
  challenge:{choices:3,usesQuestion:true,online:true,wire:'sfida',prepare:question},
  speed:{choices:3,usesQuestion:true,online:true,fast:true,wire:'lampo',prepare:question,
   check(r){
    if(r.sealed)valid(Array.isArray(r.order)&&new Set(r.order).size===r.order.length&&
     r.order.every(i=>team(i)&&r.answers[i]!==null)&&r.order.length===r.answers.filter(a=>a!==null).length,r.kind)
    else valid(r.order===undefined,r.kind)
   },
   bonus(r,scores){
    const first=r.order.find(i=>scores[i])
    if(first!==undefined)scores[first]++
   }},
  song:{choices:3,online:true,song:true,wire:'canzone',prepare({name,evo:{song}}){
   if(!song)throw Error('Prepara i titoli della canzone in regia.')
   return {prompt:name,choices:song.slice(0,3),correct:song[3]}
  }},
  duel:{choices:2,judged:true,prepare:({names,evo:{duel:[prompt,team,other]}})=>({
   prompt,team,other,choices:[names[team],names[other]],correct:0
  }),check(r){
   valid(team(r.other)&&r.other!==r.team&&r.answers.every(a=>a===null),r.kind)
   valid(r.judge===undefined?r.phase!=='revealed':team(r.judge)&&['closed','revealed'].includes(r.phase),r.kind)
  }},
  bingo:{board:true},village:{board:true}
 }
 const games=new Map(),boards=new Set(),quick=[]
 const {scenes,controls}=StageProtocol
 for(const [id,s] of Object.entries(scenes)){
  valid(s&&typeof s==='object'&&typeof s.name==='string'&&s.name.trim()&&
   ['quick','points','board','live','manual'].every(k=>s[k]===undefined||typeof s[k]==='boolean'),id)
  if(s.engine===undefined&&s.round===undefined&&s.board===undefined){
   valid(s.live===undefined&&s.points===undefined,id)
   continue
  }
  const rule=Object.hasOwn(engines,s.engine)&&engines[s.engine]
  valid(rule&&/^[a-z][a-z0-9-]{0,31}$/.test(id)&&!Object.hasOwn(Object.prototype,id)&&
   !controls.includes(id)&&!/^((step|judge|pick)\d|cue-)/.test(id)&&!['guest','crowd'].includes(id)&&
   s.name.length<=42&&!s.manual&&
   !!s.live===!!rule.online&&!!s.points===(!rule.board&&!rule.vote)&&!!s.board===!!rule.board,id)
  if(s.icon!==undefined)valid(typeof s.icon==='string'&&/^[Mm][MmLlHhVvCcSsQqTtAaZz0-9., +\-]+$/.test(s.icon),id)
  if(rule.board){
   // Each board owns a single persistent slot and a distinct Live packet.
   valid(!boards.has(s.engine)&&s.round===undefined&&!s.quick,id)
   boards.add(s.engine)
  }else{
   valid(Number.isInteger(s.round)&&s.round>0&&s.round<=(rule.wire?20:3600)&&
    typeof s.start==='string'&&s.start.trim()&&typeof s.phone==='string'&&s.phone.trim(),id)
   if(s.quick){valid(!rule.online&&!rule.judged,id);quick.push(id)}
  }
  games.set(id,Object.freeze({...s,...rule,id}))
 }
 for(const s of Object.values(scenes))Object.freeze(s)
 Object.freeze(controls)
 Object.freeze(scenes)
 Object.freeze(StageProtocol)
 const get=id=>games.get(id)
 const ids=Object.freeze([...games.keys()])
 const rounds=Object.freeze(ids.filter(k=>!get(k).board))
 const round=id=>{valid(rounds.includes(id),id);return get(id)}
 const accepts=(r,i)=>{
  const g=round(r.kind)
  return team(i)&&!g.online&&!g.judged&&(!g.solo||r.team===i)
 }
 function points(r){
  const g=round(r.kind),scores=[0,0,0]
  if(!g.points)return scores
  if(g.judged){
   if(r.judge===0||r.judge===1)scores[r.judge===0?r.team:r.other]=1
   return scores
  }
  r.answers.forEach((v,i)=>{if(v===r.correct&&(!g.solo||r.team===i))scores[i]++})
  g.bonus?.(r,scores)
  return scores
 }
 function startLabel(id,number){
  const g=round(id)
  return g.start.replace('{n}',number+1)+' · '+g.round+' s'
 }
 return Object.freeze({ids,rounds,quick:Object.freeze(quick),get,round,points,accepts,poll,startLabel})
}

export const StageGames=createGames(StageProtocol)
