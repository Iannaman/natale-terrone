import { StagePlan } from './runtime-services.js'
import { Passage } from './passage.js'

/* Edit by occurrence, not by scene ID. The show cursor stays attached to
   the same object until explicitly removed, even in a list of duplicates. */
export const PlanPanel=(()=>{
 const P=StagePlan,label=Passage.label
 const edits=Object.freeze(['add','duplicate','up','down','remove'])
 function edit(s,selected,id,value){
  const {steps,index}=s,source=steps[selected],anchor=steps[index]
  if(!edits.includes(id)||!source)return null
  let notice='Ordine aggiornato. Avanzamento manuale.'
  if(id==='add'||id==='duplicate'){
   const key=id==='add'?value:source.key
   if(!Object.hasOwn(P.labels,key)||!P.available(s,key))return null
   if(steps.length>=P.maxSteps)throw Error('Scaletta piena · '+P.maxSteps+' / '+P.maxSteps)
   if(id==='add'){
    selected=steps.push({key,seconds:0})-1
    notice='Aggiunta in posizione '+(selected+1)+' · '+P.labels[key]+'.'
   }else{
    steps.splice(++selected,0,Passage.duplicate(source))
    notice='Duplicato in posizione '+(selected+1)+' · Avanzamento manuale.'
   }
  }else if(id==='remove'){
   if(steps.length===1)return null
   steps.splice(selected,1)
   selected=Math.min(selected,steps.length-1)
  }else{
   const next=selected+(id==='up'?-1:1)
   if(!steps[next])return null
   steps[selected]=steps[next]
   steps[next]=source
   selected=next
  }
  s.index=steps.indexOf(anchor)
  if(anchor&&s.index<0)s.index=index-1
  return {selected,notice}
 }
 function render(panel,{show:s,remote,current,onStep,selected,back,timed,hasPhotos,
                        make,el,btn,select,action,choose,changed}){
  const available=key=>P.available(s,key)
  const nextAt=()=>P.after(s,s.index)
  const wasOpen=panel.querySelector('[data-edit-plan]')?.open
  panel.replaceChildren()
  const header=el('div',undefined,'showLine')
  make(header,'b',current?'IN ONDA':'REGIA LIBERA');make(header,'strong','…','air')
  const next=s.steps[nextAt()]?.key
  make(header,'span',next?'Prossimo · '+label(s.steps[nextAt()])+(next==='slides'&&!hasPhotos()?' · nessuna foto':next==='hall'?' · microfono':''):'Fine scaletta')
  const bar=el('div',undefined,'showLine')
  const disabled=!available(s.steps[selected].key),skip=s.steps[P.after(s,selected)]
  select(bar,s.steps.map((item,i)=>(i+1)+' · '+label(item)+(!available(item.key)?' · Disattivato':'')+(item.seconds?' / '+item.seconds+' s':'')),selected,'momento',choose)
  const inspect=btn(bar,'preview','Anteprima')
  inspect.disabled=disabled
  inspect.onclick=()=>panel.closest('.console').previewStep(s.steps[selected])
  if(remote){
   btn(bar,'go','Mostra '+label(s.steps[selected]),null,disabled)
   btn(bar,'next',next?'Avanti · '+label(s.steps[nextAt()]):'Fine scaletta',null,!next)
   btn(bar,'skip','Salta a '+(skip?label(skip):'fine'),null,!skip)
   btn(bar,'back','Scena precedente',null,!back)
   btn(bar,'slides',s.round?.phase==='open'?'Pausa e vai alle foto':'Torna alle foto')
   btn(bar,'off','Passa a regia libera',null,!current)
   if(timed)btn(bar,'manual','Ferma avanzamento')
  }else btn(bar,'detach','Separa regia e conduci')
  const list=el('div',undefined,'stepList')
  list.setAttribute('role','group');list.setAttribute('aria-label','Seleziona un passaggio senza cambiare la scena')
  s.steps.forEach((step,i)=>{
   const air=step===onStep,up=i===nextAt()
   const item=btn(list,'select',String(i+1).padStart(2,'0')+'  '+(step.star?'★ ':'')+label(step))
   item.setAttribute('aria-pressed',String(i===selected))
   if(step.name)make(item,'small',P.labels[step.key])
   if(air)item.setAttribute('aria-current','step')
   const caption=!available(step.key)?'Disattivato':air?'In onda':up?'Prossima':i===selected?'Selezionata':''
   const detail=[caption,step.seconds&&P.timed(step.key)?step.seconds+' s':''].filter(Boolean).join(' · ')
   if(detail)make(item,'small',detail)
   item.onclick=()=>{
    choose(i)
    panel.querySelectorAll('[data-step-list] button')[i].focus({preventScroll:true})
   }
  })
  const owner=panel.closest('.console')
  const pins=owner.querySelector('[data-pins]'),pinList=owner.querySelector('[data-pin-list]')
  pinList.replaceChildren()
  s.steps.forEach((v,i)=>{
   if(!v.star||!available(v.key))return
   const pin=make(pinList,'button',String(i+1).padStart(2,'0')+' · '+label(v))
   pin.type='button';pin.dataset.pin=String(i)
   pin.onclick=()=>owner.previewStep(v)
  })
  pins.hidden=!pinList.childElementCount
  const config=el('details');config.dataset.advanced='';config.open=!!wasOpen
  config.dataset.editPlan=''
  make(config,'summary','Modifica ordine e durate')
  const edit=make(config,'div',undefined,'showLine')
  btn(edit,'up','↑',null,!selected);btn(edit,'down','↓',null,!s.steps[selected+1])
  btn(edit,'duplicate','Duplica',null,disabled||s.steps.length>=P.maxSteps)
  btn(edit,'remove','Rimuovi',null,s.steps.length===1)
  const choices=Object.keys(P.labels).filter(available)
  const add=select(edit,choices.map(k=>P.labels[k]),0,'aggiungi',()=>{})
  const append=btn(edit,'add','Aggiungi',null,s.steps.length>=P.maxSteps)
  append.onclick=()=>action('add',choices[add.selectedIndex])
  const durationLabel=make(edit,'label','Secondi · 0 manuale ')
  const duration=make(durationLabel,'input',undefined,'duration')
  duration.type='number';duration.min=0;duration.max=3600;duration.value=s.steps[selected].seconds
  duration.disabled=!P.timed(s.steps[selected].key)
  duration.onchange=()=>{
   s.steps[selected].seconds=Math.min(3600,Math.max(0,Math.round(Number(duration.value)||0)))
   changed()
  }
  make(config,'p','Giostra, Sorteggio e Finale richiedono l’ingresso manuale. I giochi usano il proprio timer.')
  Passage.edit(config,s.steps[selected],()=>{
   changed('Passaggio aggiornato · '+label(s.steps[selected]))
  })
  return header
 }
 return Object.freeze({edits,edit,render})
})()
