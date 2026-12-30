import { EventTitle } from './title.js'
import { Nights } from './event-store.js'
import { StagePlan } from './show-plan.js'
import { StageThemes } from './stage-themes.js'
/* Operator controls are intentionally separate from the projected scene. */
export const bindNights= (session, hooks) => {
  const $ = id => document.getElementById(id)
  const modal = $('nights'), active = session.row, form = $('nightForm')
  const fmt = new Intl.DateTimeFormat('it-IT',{dateStyle:'long',timeZone:'UTC'})
  let selected, working=false
  const tell = message => { $('nightMessage').textContent=message }
  const task = fn => async () => {
    if (working) return
    working=true
    modal.setAttribute('aria-busy','true')
    tell('')
    try { await fn() }
    catch (e) { tell(e.name==='AbortError'?'Operazione annullata.':e.message || 'Operazione non riuscita.') }
    finally { working=false;modal.removeAttribute('aria-busy') }
  }
  function updateTitle() {
    $('nightCurrent').textContent=active.title
    $('nightDate').textContent=fmt.format(new Date(active.day))
    $('nightHome').title=active.title+' · Gestisci serate'
    $('nightAlbum').href='archivio.html?serata='+active.id
    $('nightStats').textContent=summary(active)
    hooks.brand()
  }
  function summary(row) {
    const guests=row.settings?.guests || [], count=guests.filter(p=>p.present).length
    const game=row.game
    const state=game?.finished?'Sorteggio concluso':game?'Estratti '+game.order.length+' di '+count:'Da iniziare'
    const checked=row.media.filter(m=>m.verified).length
    const media=row.media.length ? row.media.length+' riprese ('+checked+' verificate in scrittura)' : '0 riprese'
    return (row.recovered?'Copia di sicurezza · ':'')+StageThemes.get(row.eventTheme).label+' · '+count+' presenti · '+media+' · '+state
  }
  function download(row) {
    const blob=new Blob([Nights.backup(row)],{type:'application/json'})
    hooks.download(blob,'Serata-'+row.day+'-'+row.id.slice(0,8)+'.json')
    tell('Backup richiesto. Verifica il JSON nei Download e conserva separatamente i file originali.')
  }
  const model=$('nightModel'),modelKey='stagebrio-models-v1'
  function readModels(){
    const data=JSON.parse(localStorage.getItem(modelKey)??'[]')
    if(!Array.isArray(data))throw Error('Archivio dei modelli non valido.')
    return data
  }
  function savedModels(){
    let rows
    try{rows=readModels()}catch{return []}
    // An event can reference a module installed in a different build.
    // Hide only the incompatible entry, preserving it on the next save.
    return rows.flatMap(row=>{
      if(!row||typeof row.name!=='string')return []
      try{return [{name:row.name,setup:StagePlan.clean(row.setup)}]}catch{return []}
    })
  }
  let models=[]
  const selectedModel=()=>models[model.selectedIndex]?.setup||StagePlan.setup('neutral')
  function populate(){
    model.replaceChildren()
    models=Object.entries(StagePlan.presets).map(([id,[name]])=>({name,setup:StagePlan.setup(id)})).concat(savedModels())
    for(const entry of models)model.add(new Option(entry.name,entry.name))
    model.selectedIndex=Object.keys(StagePlan.presets).indexOf('neutral')
    model.onchange=()=>{
      const plan=selectedModel()
      $('nightTheme').value=plan.theme
      $('nightTheme').onchange()
      $('modelPreview').textContent=plan.steps.map(s=>StagePlan.labels[s.key]).join('  ·  ')
    }
    model.onchange()
  }
  $('saveModel').onclick=()=>{
    form.hidden=true
    $('modelSave').hidden=!$('modelSave').hidden
    $('modelName').value=''
    if(!$('modelSave').hidden)$('modelName').focus()
  }
  $('modelConfirm').onclick=task(async()=>{
    const name=$('modelName').value.trim()
    await session.flush()
    const setup=StagePlan.template(active)
    let saved
    try{saved=readModels()}catch{throw Error('Archivio dei modelli illeggibile. Nessuna modifica salvata.')}
    if(!name||[...saved.map(x=>x?.name),...Object.values(StagePlan.presets).map(x=>x[0])].includes(name))
      throw Error('Scegli un nome di modello nuovo.')
    saved.push({name,setup})
    localStorage.setItem(modelKey,JSON.stringify(saved))
    $('modelSave').hidden=true
    tell('Modello salvato. Lo trovi in Nuova serata.')
  })
  function edit(row,copy=false) {
    $('modelSave').hidden=true
    $('modelStep').hidden=$('modelSafety').hidden=!!row
    if(!row)populate()
    selected={row,copy}
    const theme=$('nightTheme')
    theme.disabled=!!row
    theme.value=row?StageThemes.get(row.eventTheme).id:'neutral'
    theme.onchange()
    theme.oninput=()=>{
      if(row||selectedModel().theme===theme.value)return
      model.selectedIndex=Object.keys(StagePlan.presets).indexOf(theme.value)
      model.onchange()
    }
    $('nightFormTitle').textContent=copy?'Duplica serata':row?'Modifica serata':'Nuova serata'
    $('nightTitle').value=copy?(row.title.slice(0,70)+' · copia'):row?.title||''
    $('nightDay').value=copy?Nights.today():row?.day||Nights.today()
    $('nightHint').textContent=copy?'Copierai elenco e impostazioni. Sorteggio, riprese e timer ripartono da zero.':'La data è quella di inizio. A mezzanotte la serata resta la stessa.'
    $('nightSubmit').textContent=row&&!copy?'Salva modifiche':'Crea e apri'
    form.hidden=false
    $('nightTitle').focus()
  }
  async function switchTo(id) {
    if (!hooks.safeToLeave()) return
    await session.flush()
    session.go(id)
  }
  function makeButton(text,fn) {
    const button=document.createElement('button')
    button.textContent=text
    button.onclick=task(fn)
    return button
  }
  async function refresh() {
    updateTitle()
    const rows=await Nights.list()
    const out=$('nightList')
    out.replaceChildren()
    const others=rows.filter(r=>r.id!==active.id && r.archived===$('showArchived').checked)
    if(!others.length)out.textContent=$('showArchived').checked?'Nessuna serata archiviata.':'Le altre serate appariranno qui.'
    for(const row of others){
      const section=document.createElement('article')
      const name=document.createElement('strong'),meta=document.createElement('small')
      name.textContent=row.title
      meta.textContent=fmt.format(new Date(row.day))+' · '+summary(row)
      section.append(name,meta)
      if(!row.archived)section.append(makeButton('Apri',()=>switchTo(row.id)))
      const link=document.createElement('a')
      link.href='archivio.html?serata='+row.id
      link.target='_blank';link.rel='noopener';link.textContent='Album'
      section.append(link,makeButton('Duplica',()=>edit(row,true)),makeButton('Backup',()=>download(row)),
        makeButton(row.archived?'Ripristina':'Archivia',async()=>{
          await Nights.write({...row,archived:!row.archived})
          await refresh()
        }))
      out.append(section)
    }
  }
  const show=task(async()=>{
    if(!hooks.canOpen())return
    hooks.pause()
    form.hidden=true
    $('modelSave').hidden=true
    modal.showModal()
    updateTitle()
    try{await session.flush()}catch{tell('Scarica un backup prima di lasciare la serata.')}
    const broken=!!hooks.damagedPlan
    $('nightRescue').hidden=!broken&&!session.conflict
    $('rescueReason').textContent=broken?
      'Scaletta non leggibile. La copia mantiene impostazioni, rubrica, sorteggio e indice dei file. Scaletta, domande e punti ripartono da zero.':
      'Un’altra scheda ha modificato la serata. Riprendi in una copia con le risposte di questa scheda.'
    for(const id of ['editNight','copyNight','saveModel','reconnect'])$(id).disabled=broken
    await refresh()
  })
  $('recoverNight').onclick=task(async()=>{
    if(!hooks.damagedPlan&&!session.conflict)return
    if(!hooks.safeToLeave())return
    const row=Nights.recover(hooks.damagedPlan||active,!!hooks.damagedPlan,hooks.validateSettings,hooks.validateGame)
    await hooks.decodeLogo(row.settings?.logo)
    const saved=await Nights.write(row)
    session.go(saved.id)
  })
  $('nightHome').onclick=show
  $('nightDesk').onclick=show
  $('nightClose').onclick=()=>{if(!working)modal.close()}
  modal.oncancel=e=>{if(working)e.preventDefault()}
  modal.onclose=hooks.resume
  $('newNight').onclick=()=>edit(null)
  $('editNight').onclick=()=>edit(active)
  $('copyNight').onclick=()=>edit(active,true)
  $('nightCancel').onclick=()=>{form.hidden=true}
  $('showArchived').onchange=task(refresh)
  $('nightExport').onclick=task(async()=>{
    try {await session.flush()} catch {}
    download(hooks.damagedPlan||active)
  })
  $('nightRestore').onclick=()=>$('nightFile').click()
  $('nightFile').onchange=task(async()=>{
    const file=$('nightFile').files[0]
    $('nightFile').value=''
    if(!file)return
    if(file.size>32*1024*1024)throw Error('Le dimensioni superano 32 MB.')
    let row
    try {
      row=Nights.unpack(JSON.parse(await file.text()),hooks.validateSettings,hooks.validateGame)
      await hooks.decodeLogo(row.settings?.logo)
    } catch {throw Error('Backup non valido. Per i file 10.x usa Impostazioni → Importa serata.')}
    if(!confirm('Ripristinare «'+row.title+'» come nuova serata? L’originale resta intatto.'))return
    if(!hooks.safeToLeave())return
    await session.flush()
    const restored=await Nights.write(row)
    session.go(restored.id)
  })
  form.onsubmit=e=>{
    e.preventDefault()
    task(async()=>{
      const title=$('nightTitle').value.trim(),day=$('nightDay').value
      const {row,copy}=selected
      if(row&&!copy){
        if(!title||!Nights.validDay(day))throw Error('Inserisci un nome e una data.')
        active.day=day
        hooks.rename(title)
        session.dirty()
        await session.flush()
        form.hidden=true
        await refresh()
        return
      }
      if(!hooks.safeToLeave())return
      await session.flush()
      const next=copy?Nights.duplicate(row,title,day):Nights.create(title,day,$('nightTheme').value)
      if(!copy)next.show=StagePlan.fresh({...selectedModel(),theme:next.eventTheme})
      // A backup may be requested immediately after opening the duplicate.
      if(copy&&next.settings?.titleStyle)EventTitle.rename(next.settings.titleStyle,next.title)
      const created=await Nights.write(next)
      session.go(created.id)
    })()
  }
  $('reconnect').onclick=task(async()=>{
    const handle=await Nights.directory(active.id)
    if(!handle)throw Error('Scegli prima Cartella della serata in Regia.')
    if(await handle.requestPermission({mode:'readwrite'})!=='granted')throw Error('Accesso non concesso.')
    await hooks.connect(handle)
    tell('Cartella ricollegata · '+handle.name)
  })
  updateTitle()
}
