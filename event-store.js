import { StagePlan } from './show-plan.js'
import { StageThemes } from './stage-themes.js'

/* IndexedDB contains local metadata and profile photos. Captures stay on disk. */
export function createEventStore({StagePlan,StageThemes}){
  const DB = 'nt-serate-v11'
  const LAST = 'nt-11-active'
  const FORMAT = 'nt-backup-11.0'
  let connection

  async function open() {
    if (!connection) connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('events', {keyPath: 'id'})
        request.result.createObjectStore('folders')
      }
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => { db.close();connection=null }
        db.onclose = () => { connection=null }
        resolve(db)
      }
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(Error('Chiudi le altre schede e riprova.'))
    })
    try { return await connection } catch(e) { connection=null;throw e }
  }

  async function transaction(name, mode, perform) {
    const db = await open()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(name, mode, {durability:'strict'})
      let result, failure
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(failure || tx.error || Error('Scrittura interrotta.'))
      const abort = error => { failure = error; tx.abort() }
      try { perform(tx.objectStore(name), value => { result = value }, abort) }
      catch (error) { abort(error) }
    })
  }
  function read(store, id) {
    return transaction(store, 'readonly', (s, done) => {
      const request = id === undefined ? s.getAll() : s.get(id)
      request.onsuccess = () => done(request.result)
    })
  }
  const get = id => read('events', id)
  const list = async () => (await read('events')).sort((a,b) => b.day.localeCompare(a.day) || b.updated-a.updated)
  const directory = id => read('folders', id)
  const link = (id, handle) => transaction('folders','readwrite', s => s.put(handle,id))

  // Compare the revision and write in the same transaction, including across tabs.
  function write(row) {
    const copy = structuredClone(row)
    return transaction('events', 'readwrite', (store, done, abort) => {
      const request = store.get(copy.id)
      request.onsuccess = () => {
        if ((request.result?.revision ?? 0) !== copy.revision)
          return abort(new DOMException('Questa serata è cambiata in un’altra scheda. Apri Serate per salvare una copia.', 'ConflictError'))
        copy.updated = Date.now()
        copy.revision++
        store.put(copy)
        done(copy)
      }
    })
  }

  function today(now = new Date()) {
    const d = new Date(now)
    if (d.getHours() < 12) d.setDate(d.getDate()-1)
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
  }
  function validDay(day) {
    return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
      && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day
  }
  function create(title, day, eventTheme) {
    if (typeof title !== 'string' || !title.trim() || title.length > 80 || !validDay(day)) throw Error('Controlla nome e data della serata.')
    return {id:crypto.randomUUID(),eventTheme:StageThemes.get(eventTheme).id,title:title.trim(),day,revision:0,updated:Date.now(),settings:null,game:null,media:[],archived:false}
  }
  function duplicate(row,title,day) {
    const copy = create(title,day,row.eventTheme)
    copy.settings = structuredClone(row.settings)
    if(row.show)copy.show=StagePlan.fresh(row.show)
    if (copy.settings) {
      const values = copy.settings.values
      values.eventSuffix = copy.title
      copy.settings.fullEventName = true
      for (const k of ['countEnabled','autoGames','hallKiss','autoMovie']) values[k]=false
      values.deadline = day+'T23:00'
    }
    return copy
  }
  function backup(row) {
    const {title,day,settings,game,media} = row
    return JSON.stringify({format:FORMAT,title,day,eventTheme:StageThemes.get(row.eventTheme).id,settings,game,media,show:row.show},null,2)
  }
  function unpack(data, validateSettings, validateGame) {
    if (data?.format !== FORMAT || !Array.isArray(data.media)) throw Error('Formato non valido.')
    const row = create(data.title,data.day,data.eventTheme)
    if(data.show!==undefined)row.show=StagePlan.validate(data.show,row.eventTheme)
    if (data.settings) {
      validateSettings(data.settings)
      if(StageThemes.get(data.settings.eventTheme).id!==row.eventTheme)throw Error("Tema incompatibile con il backup.")
      row.settings = data.settings
    }
    if (data.game) {
      if (!Array.isArray(data.game.rosterAll) || typeof data.game.finished!=='boolean'
        || typeof data.game.closing!=='boolean' || !['ready','reveal','pair','celebrate','end'].includes(data.game.step))
        throw Error('Partita non valida.')
      const {all} = validateGame(data.game)
      if(new Set(all.map(p=>p.name.trim().normalize('NFC').toLocaleLowerCase('it-IT'))).size!==all.length)
        throw Error('Partecipanti duplicati.')
      if (data.game.demo || JSON.stringify(row.settings?.guests.map(p=>[p.name,p.present,p.pic])) !== JSON.stringify(all.map(p=>[p.name,p.present,p.pic]))) throw Error('Elenco e sorteggio non corrispondono.')
      row.game = data.game
    }
    const names = new Set()
    row.media = data.media.map(m => {
      if (typeof m.name!=='string' || !m.name || m.name.length>512 || names.has(m.name)
        || !Number.isSafeInteger(m.bytes) || m.bytes<0) throw Error('Indice album non valido.')
      names.add(m.name)
      return {name:m.name, bytes:m.bytes, verified:false, favorite:m.favorite===true}
    })
    return row
  }

  // A fork gets a new identity. No directory permission, in-flight timer
  // or automatically started recording may follow it.
  function recover(source, withoutPlan, validateSettings, validateGame) {
    const data=JSON.parse(backup(source))
    if(withoutPlan)data.show=StagePlan.fresh(StagePlan.setup(StageThemes.get(data.eventTheme).id))
    const copy=unpack(data,validateSettings,validateGame)
    if(copy.settings){
      for(const key of ['countEnabled','autoGames','hallKiss','autoMovie','automatic'])
        copy.settings.values[key]=false
      copy.settings.music=false
    }
    if(copy.show?.round?.phase==='open')copy.show.round.phase='paused'
    copy.recovered=true
    return copy
  }

  async function session() {
    const requested = new URLSearchParams(location.search).get('serata')
    let last, row, legacy=false, error=''
    try { last = localStorage.getItem(LAST) } catch {}
    try {
      if (requested || last) row = await get(requested || last)
      if (row?.archived) row=null
      if (!row) {
        row = (await list()).find(r=>!r.archived)
        if (requested) error='Serata non trovata su questo dispositivo. Controlla la serata attiva.'
      }
      if (!row) {
        legacy=true
        row = await write(create('Natale Terrone',today()))
      }
      try { localStorage.setItem(LAST,row.id) } catch {}
    } catch {
      row=create('Natale Terrone',today())
      error='Archivio locale non disponibile. Esporta un backup prima di uscire.'
    }
    // Read the previous edition once, never change the legacy keys.
    const cache = new Map()
    if (legacy) {
      try {
        for (const k of ['nt-event-name','nt-slideSize','nt-videoSize','nt-cue-photo','nt-cue-video','natale-terrone-rubrica-v1'])
          cache.set(k,localStorage.getItem(k))
        for (const k of ['torroni-preferenze','nt-gifts-v2']) cache.set(k,sessionStorage.getItem(k))
      } catch {}
    }
    const memory = {
      getItem: k => cache.get(k) ?? null,
      setItem(k,v) {cache.set(k,v); dirty()},
      removeItem(k) {cache.delete(k); dirty()}
    }
    let timer, snapshot, pending = Promise.resolve(), changed=false, leaving=false, conflict=false
    function status(message,problem=false) {
      const text=document.getElementById('nightStatus')
      text.textContent=message
      text.dataset.error=String(problem)
      const alert=document.getElementById('nightAlert')
      alert.hidden=!problem
      alert.textContent=problem?message:''
    }
    function dirty() {
      if (!snapshot || leaving) return
      changed=true
      clearTimeout(timer)
      timer=setTimeout(()=>flush().catch(()=>{}),220)
    }
    function flush(reveal=false) {
      clearTimeout(timer)
      if (!changed && !reveal) return pending
      if (reveal && (!snapshot || leaving || row.show?.round?.phase!=='closed'))
        return Promise.reject(Error('Turno non disponibile.'))
      changed=false
      const next = snapshot()
      if (!next) return reveal ? Promise.reject(Error('Salvataggio sospeso.')) : pending
      row.settings=next.settings
      row.game=next.game
      const copy=structuredClone(row)
      status('Salvataggio…')
      const operation=pending.catch(()=>{}).then(async()=>{
        copy.revision=row.revision
        // A queued autosave must see the outcome of an earlier score commit.
        if(row.show)copy.show=structuredClone(row.show)
        if(reveal){
          if(copy.show.round?.phase!=='closed')throw Error('Turno già elaborato.')
          StagePlan.reveal(copy.show)
        }
        const saved=await write(copy)
        if(reveal){
          row.show.round=saved.show.round
          row.show.history=saved.show.history
        }
        conflict=false
        row.revision=saved.revision
        row.updated=saved.updated
        if(!changed && pending===operation)status('Salvata su questo dispositivo')
      }).catch(e=>{
        if(pending!==operation)throw e
        changed=true
        conflict=e.name==='ConflictError'
        status(conflict?e.message:'Salvataggio non riuscito. Controlla lo spazio e scarica un backup.',true)
        throw e
      })
      pending=operation
      return pending
    }
    function start(fn) {
      snapshot=fn
      if(error) status(error,true)
      else status('Salvata su questo dispositivo')
      if(legacy||!row.settings){dirty();flush().catch(()=>{})}
      addEventListener('pagehide',()=>flush().catch(()=>{}))
      document.addEventListener('visibilitychange',()=>{if(document.hidden)flush().catch(()=>{})})
    }
    function go(id) {
      const url=new URL(location.href)
      url.searchParams.set('serata',id)
      leaving=true
      try { localStorage.setItem(LAST,id) } catch {}
      location.assign(url)
    }
    return {row,memory,start,dirty,flush,confirmRound:()=>flush(true),go,status,get conflict(){return conflict},get leaving(){return leaving}}
  }
  return {get,list,write,link,directory,create,duplicate,backup,unpack,recover,today,validDay,session}
}

export const Nights=createEventStore({StagePlan,StageThemes})
