/* Only completed, unconfirmed captures. Keep the 11.x events database compatible.
   A separate journal lets a capture survive even if the event revision conflicts. */
window.CaptureRecovery = (() => {
  function journal(mode, run) {
    return new Promise((resolve,reject) => {
      const open = indexedDB.open('nt-pending-captures',1)
      open.onupgradeneeded = () => open.result.createObjectStore('pending')
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        try {
          const tx = db.transaction('pending',mode,{durability:'strict'})
          tx.onabort = () => reject(tx.error || Error('Copia interrotta.'))
          const request = run(tx.objectStore('pending'))
          tx.oncomplete = () => resolve(request?.result)
        } catch (error) { reject(error) }
        finally { db.close() }
      }
    })
  }
  const stage = (id,name,blob) => journal('readwrite',s => s.add({name,blob},[id,name]))
  const pending = id => journal('readonly',s => s.getAll(IDBKeyRange.bound([id],[id,[]])))
  const remove = (id,names) => journal('readwrite',s => {
    for (const name of names) s.delete([id,name])
  })

  // Reading in blocks bounds memory even for a long clip.
  async function identical(file,blob) {
    if (!blob.size || file.size !== blob.size) return false
    const block = 1024*1024
    for (let i=0;i<blob.size;i+=block) {
      const [a,b] = await Promise.all([file,blob].map(x => x.slice(i,i+block).arrayBuffer()))
      const src = new Uint8Array(a), dest = new Uint8Array(b)
      if (src.length !== dest.length) return false
      for (let j=0;j<src.length;j++) if (src[j] !== dest[j]) return false
    }
    return true
  }

  async function write(dir,{name,blob}) {
    if (!blob.size) throw Error('Ripresa vuota.')
    let file
    try { file = await dir.getFileHandle(name) }
    catch (e) { if (e.name !== 'NotFoundError') throw e }
    if (file) {
      if (await identical(await file.getFile(),blob)) return
      throw Error('Esiste già un file diverso con questo nome. Scegli un’altra cartella.')
    }
    file = await dir.getFileHandle(name,{create:true})
    const out = await file.createWritable({mode:'exclusive'})
    try {
      if ((await file.getFile()).size) throw Error('File già presente. Scegli un’altra cartella.')
      await out.write(blob)
      await out.close()
    } catch (e) {
      try { await out.abort() } catch {}
      throw e
    }
    if (!await identical(await file.getFile(),blob))
      throw Error('Il contenuto su disco non corrisponde alla ripresa. Scegli un’altra cartella.')
  }

  function explain(e) {
    if (e.name === 'QuotaExceededError') return 'Spazio esaurito. Libera spazio o cambia cartella.'
    if (['NotAllowedError','SecurityError'].includes(e.name)) return 'Permesso negato. Ricollega la cartella.'
    if (e.name === 'NotFoundError') return 'Cartella non disponibile. Ricollegala o selezionane un’altra.'
    return e.name === 'Error' ? e.message : 'Scrittura non riuscita. Controlla disco e cartella.'
  }
  return {stage,pending,remove,write,explain}
})()
