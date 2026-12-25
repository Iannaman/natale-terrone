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

  async function write(dir,{name,blob}) {
    if (!blob.size) throw Error('Ripresa vuota.')
    let file
    try { file = await dir.getFileHandle(name) }
    catch (e) { if (e.name !== 'NotFoundError') throw e }
    if (file) {
      if (await MediaJobs.identical(await file.getFile(),blob)) return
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
    if (!await MediaJobs.identical(await file.getFile(),blob))
      throw Error('Il contenuto su disco non corrisponde alla ripresa. Scegli un’altra cartella.')
  }

  // Read only. Never recreate a moved file or request access while cleaning up.
  async function stillSaved({directory,name,blob}) {
    try {
      if(!directory||await directory.queryPermission({mode:'read'})!=='granted')return false
      const handle=await directory.getFileHandle(name)
      return await MediaJobs.identical(await handle.getFile(),blob)
    } catch {return false}
  }

  function explain(e) {
    if (e.name === 'QuotaExceededError') return 'Spazio esaurito. Libera spazio o cambia cartella.'
    if (['NotAllowedError','SecurityError'].includes(e.name)) return 'Permesso negato. Ricollega la cartella.'
    if (e.name === 'NotFoundError') return 'Cartella non disponibile. Ricollegala o selezionane un’altra.'
    return e.name === 'Error' ? e.message : 'Scrittura non riuscita. Controlla disco e cartella.'
  }
  // StorageManager describes the site's quota, never the chosen disk.
  async function capacity(dir) {
    let availableMiB=null,folderAccess=dir?'unknown':'none'
    try {
      const {usage,quota}=await navigator.storage.estimate()
      if(Number.isFinite(quota)&&Number.isFinite(usage)&&quota>=0&&usage>=0)
        availableMiB=Math.max(0,Math.floor((quota-usage)/1048576))
    } catch {}
    try {
      if(dir){
        const access=await dir.queryPermission({mode:'readwrite'})
        if(['granted','denied','prompt'].includes(access))folderAccess=access
      }
    } catch {}
    return {availableMiB,folderAccess,lowQuota:availableMiB!==null&&availableMiB<128}
  }
  return {stage,pending,remove,write,explain,capacity,stillSaved}
})()
