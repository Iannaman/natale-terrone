import { StageEvolution } from './evolution.js'
import { StageGames } from './game-rules.js'
/* Private preparation and turn controls. The projection gets only public
   choices, timing and confirmed outcomes. Drafts are scoped to this desk. */
export const RoundPanel=(()=>{
 const letter=i=>'ABC'[i]
 const words=['Suonare la chitarra','Cercare le chiavi','Preparare la pizza','Fare il DJ','Scattare un selfie']
 function create({show:s,bridge,make,seconds,note,publish,commit,available,turns,context}){
  const E=StageEvolution
  let clip=null,songReady=false,sound=null
  const previous=flag=>s.history.findLast(r=>StageGames.round(r.kind)[flag])
  let question=((previous('usesQuestion')?.number??-1)+1)%s.questions.length
  let team=((previous('solo')?.team??-1)+1)%3
  function advance(r){
   const g=StageGames.round(r.kind)
   if(g.usesQuestion)question=(r.number+1)%s.questions.length
   if(g.solo)team=(r.team+1)%3
  }
  const linked=()=>turns.linked(context().room)
  const canReveal=turns.ready
  let duelDraft=null
  const cleanText=value=>value.replace(/[\p{C}\p{Z}]/gu,' ').trim()
  function challenge(){
   const {current,live}=context()
   return !!live?.online&&!live.reconnecting&&(!StageGames.get(current)?.song||songReady)
  }
  function music(){
   const {current}=context()
   const active=StageGames.get(current)?.song&&s.round?.kind===current&&s.round.phase==='open'
   if(active&&clip){
    sound??=bridge.song(clip)
    const player=sound
    player.play().catch(e=>{if(player===sound&&e.name!=='AbortError')note('Audio non disponibile. Annulla il turno e verifica il file sul PC.')})
   }else if(sound){
    sound.pause()
    if(!StageGames.get(s.round?.kind)?.song||s.round.phase!=='paused'){bridge.dispose(sound);sound=null}
   }
  }
  function updateTeams(panel){
   const {current,live,names}=context(),g=StageGames.get(current)
   const start=panel.querySelector('[data-challenge]')
   if(!start)return
   start.disabled=!challenge()
   panel.querySelector('.arGuide').textContent=live?.reconnecting?'Attendi la riconnessione del pubblico.':live?
    'Online · '+names.map((n,i)=>n+' '+live.teams[i]).join('   /   ')+(g?.fast?' · Prima risposta per squadra. 2 punti alla più rapida corretta, 1 alle altre corrette.':g?.song&&!songReady?' · Prepara la sorgente audio e i tre titoli.':' · Conta la risposta più scelta in ogni squadra. Parità o nessun voto = 0 punti.'):
    'Apri Pubblico e fai entrare gli invitati. Ogni telefono riceve una squadra.'
  }
  function block(id){
   const g=StageGames.round(id)
   if(g.judged&&duelDraft)return 'Salva le modifiche prima di avviare il duello.'
   if(g.song&&!songReady)return 'Scegli la sorgente e conferma i tre titoli sul PC.'
   if(g.online&&!challenge())return 'Apri Pubblico e attendi gli invitati.'
   return ''
  }
  function start(id){
   turns.start(id,question,team,context().room,StageGames.round(id).vote?bridge.livePoll?.():null)
  }
  function preview(key){
   const g=StageGames.get(key)
   if(g?.usesQuestion)return 'Domanda '+(question+1)+' · '+s.questions[question][0]
   if(g?.solo)return 'Squadra '+context().names[team]+' · '+g.round+' s'
   if(g?.vote)return (bridge.livePoll?.()?.prompt||'Ola o Mani in alto')+' · '+g.round+' s'
   return ''
  }
  function project(screen,r,score){
   const g=StageGames.round(r.kind),{names}=context()
   const revealed=r.phase==='revealed'
   make(screen,'h2',r.prompt)
   const lines=make(screen,'div')
   r.choices.forEach((value,i)=>{
    const count=r.answers.filter(a=>a===i).length
    const option=make(lines,'span',letter(i)+'  '+value+(revealed&&g.vote?'\nSquadre · '+count:''))
    const chosen=g.judged?r.judge:g.solo?r.answers[r.team]:r.correct
    if(revealed&&!g.vote&&i===chosen)option.className='win'
   })
   const n=r.answers.filter(a=>a!==null).length
   const gain=revealed&&g.fast?E.points(r):null
   const info=revealed?(g.vote?'Scelta alla regia':names.map((t,i)=>t+' '+score[i]+(gain?.[i]?' (+'+gain[i]+')':'')).join('   ·   ')):
     r.phase==='closed'?'Risposte chiuse':r.phase==='paused'?'Pausa':g.solo?n+' / 1 risposte':'Squadre · '+n+' / 3 risposte'
   const instruction=g.fast?'Prima risposta per squadra · 2 punti alla più veloce corretta':g.online?'Rispondi sul telefono per la tua squadra':g.judged?'Sfida in sala':info
   const verdict=g.judged&&revealed?(r.judge===2?'Parità · Nessun punto':'Vince '+r.choices[r.judge]):info
   make(screen,'output',r.phase==='open'?instruction:verdict)
   if(r.phase==='open')make(screen,'strong',seconds(r.left),'clock')
  }
  function duelSettings({el,btn,select},g){
   const {names,evo,current}=context()
   const setup=el('section');setup.className='evoConfig'
   const input=make(make(setup,'label','Prova in sala'),'input',undefined,'duelPrompt')
   input.type='text';input.maxLength=80;input.value=(duelDraft||evo.duel)[0]
   const row=make(setup,'div',undefined,'showLine')
   const left=select(row,names,(duelDraft||evo.duel)[1],'duelLeft',()=>{})
   const right=select(row,names,(duelDraft||evo.duel)[2],'duelRight',()=>{})
   const save=make(row,'button','Salva duello','duelSave')
   save.onclick=()=>{
    const draft=duelDraft
    duelDraft=null
    try{commit({duel:[cleanText(input.value),left.selectedIndex,right.selectedIndex]},'Duello pronto.')}
    catch(err){duelDraft=draft;note(err.message)}
   }
   const start=btn(row,'round',StageGames.startLabel(current,question),current)
   start.dataset.startGame=current
   start.dataset.forAir=''
   start.disabled=!!duelDraft
   setup.oninput=()=>{duelDraft=[input.value,left.selectedIndex,right.selectedIndex];start.disabled=true;note('Salva le modifiche prima di avviare il duello.')}
   make(setup,'p','Alla fine dei '+g.round+' secondi assegna il punto alla squadra vincitrice oppure scegli Parità.')
  }
  function songSettings(panel,{el,select},g){
   const {evo}=context()
   const setup=el('section',undefined,'songSetup');setup.className='evoConfig'
   make(setup,'strong',songReady?(clip?'File pronto · '+clip.name:'Sorgente pronta · Console DJ'):'Prepara il brano · Solo regia')
   const row=make(setup,'div');row.className='evoFields'
   const fields=[0,1,2].map(i=>{
    const f=make(make(row,'label','Titolo '+letter(i)),'input',undefined,'songTitle')
    f.type='text';f.maxLength=42;f.value=evo.song?.[i]||'';return f
   })
   const line=make(setup,'div',undefined,'showLine')
   const correct=select(line,['Corretta A','Corretta B','Corretta C'],evo.song?.[3]||0,'songCorrect',()=>{})
   const file=make(make(setup,'label','File locale · facoltativo'),'input',undefined,'songFile')
   file.type='file';file.accept='audio/*'
   const source=select(line,['Console DJ esterna','File sul PC'],clip?1:0,'songSource',i=>{file.hidden=!i})
   file.onchange=()=>{if(file.files[0])source.selectedIndex=1}
   make(setup,'p','Con un file, avvia il turno per ascoltare i primi '+g.round+' secondi. Con la console esterna fai partire tu la musica. Ricollega il file a ogni riapertura.')
   const save=make(setup,'button','Conferma brano','songSave')
   save.onclick=()=>{
    const media=source.selectedIndex?(file.files[0]||clip):null
    if(source.selectedIndex&&!media)return note('Scegli il file sul portatile.')
    const song=[...fields.map(f=>cleanText(f.value)),correct.selectedIndex]
    try{
     E.validate({...evo,song},s.history.length)
     if(turns.active()||context().confirming)return
     clip=media;songReady=true;commit({song},'Brano pronto. Controlla il volume Musica.')
    }catch(err){note(err.message)}
   }
   setup.oninput=()=>{songReady=false;updateTeams(panel)}
  }
  function questionSettings({el,select}){
   const details=el('details',undefined,'editQuestion');details.dataset.advanced=''
   make(details,'summary','Prepara la domanda '+(question+1)+' · solo regia')
   const fields=s.questions[question].slice(0,4).map((text,i)=>{
    const label=make(details,'label',i?letter(i-1):'Domanda')
    const field=make(label,'input');field.maxLength=i?42:120;field.value=text
    return field
   })
   const correct=select(details,['Corretta A','Corretta B','Corretta C'],s.questions[question][4],'corretta',()=>{})
   const apply=make(details,'button','Salva domanda')
   apply.onclick=()=>{
    const values=fields.map(f=>cleanText(f.value))
    if(values.some(v=>!v)||new Set(values.slice(1)).size!==3)return note('Completa il testo e inserisci tre risposte diverse.')
    s.questions[question]=[...values,correct.selectedIndex];note('Domanda salvata.');publish()
   }
  }
  function prepare(panel,ui){
   const {current,names}=context(),{el,btn,select,refresh}=ui
   const g=StageGames.get(current)
   if(g?.judged)return duelSettings(ui,g)
   const games=el('div',undefined,'showLine')
   const keys=(g&&!g.quick?[current]:StageGames.quick).filter(available)
   const hasQuestions=keys.some(k=>StageGames.get(k).usesQuestion)
   if(hasQuestions)select(games,s.questions.map((_,i)=>'Domanda '+(i+1)),question,'domanda',i=>{question=i;refresh()})
   let selectedTeam=false
   for(const key of keys){
    const rule=StageGames.round(key)
    if(rule.solo&&!selectedTeam){
     select(games,names,team,'squadra',i=>{team=i})
     selectedTeam=true
    }
    const start=btn(games,'round',StageGames.startLabel(key,question),key)
    start.dataset.startGame=key
    start.toggleAttribute('data-for-air',current===key)
    if(rule.online){
     start.dataset.challenge=''
     el('p').className='arGuide'
     updateTeams(panel)
    }
   }
   if(g?.song)songSettings(panel,ui,g)
   else if(hasQuestions)questionSettings(ui)
  }
  function render(panel,ui){
   if(!turns.active())return prepare(panel,ui)
   const {current,names}=context(),{el,btn}=ui,r=s.round,g=StageGames.round(r.kind)
   el('strong',r.prompt+' · '+({open:'Risposte aperte',paused:'Pausa',closed:'Risposte chiuse'})[r.phase])
   if(g.solo)el('p','Solo per il mimo · '+words[s.history.filter(x=>StageGames.get(x.kind).solo).length%words.length])
   if(g.judged){
    el('p',r.choices.join('  /  ')+(r.phase==='closed'?' · Scegli il risultato, poi premi Mostra esito.':' · Attendi lo zero o chiudi il turno.'))
    if(r.phase==='closed'){
     const verdict=el('div',undefined,'showLine')
     ;[...r.choices,'Parità'].forEach((n,i)=>btn(verdict,'judge',n,i).setAttribute('aria-pressed',String(r.judge===i)))
    }
   }else if(g.online){
    el('p',!linked()&&!r.sealed?'Stanza scollegata. Annulla il turno e apri una nuova sfida.':r.sealed?
     names.map((name,i)=>name+' · '+(r.answers[i]===null?'Astenuta':letter(r.answers[i]))).join('   /   '):
     r.phase==='closed'?'Attendo il conteggio…':g.fast?
     'Vale la prima risposta di ogni squadra. La più veloce tra quelle corrette vale 2 punti, le altre corrette 1.':
     'I telefoni votano per la propria squadra. Un punto per la scelta corretta.').className='arGuide'
   }else names.forEach((name,i)=>{
    if(g.solo&&i!==r.team)return
    const row=el('div',undefined,'showLine');make(row,'b',name)
    r.choices.forEach((choice,j)=>{
     const key=r.answers[i]
     const b=btn(row,'answer',letter(j)+' · '+choice,{team:i,choice:j},r.phase!=='open'||key!==null)
     b.setAttribute('aria-pressed',String(key===j))
    })
    btn(row,'answer','Annulla risposta',{team:i,choice:null},r.phase!=='open'||r.answers[i]===null)
   })
   const bar=el('div',undefined,'showLine')
   if(r.phase==='open')btn(bar,'pause','Pausa')
   if(r.phase==='paused')btn(bar,'resume','Riprendi turno',null,!linked())
   if(r.phase!=='closed')btn(bar,'close','Chiudi risposte')
   else {
    if(current!==r.kind)btn(bar,'return-round','Riprendi tabellone')
    btn(bar,'reveal','Mostra esito',null,!canReveal()||current!==r.kind)
    btn(bar,'backup','Backup del turno')
   }
   btn(bar,'cancel','Annulla turno')
  }
  return {advance,block,start,preview,challenge,music,updateTeams,project,render,
  get question(){return question},get duelReady(){return !duelDraft}}
 }
 return Object.freeze({create})
})()
