import { DrawSession } from './runtime-services.js'
import { $ } from './stage-tools.js'

export function createRosterEditor(night,host,updateRoster){
 let draft=[]
 const bookKey='natale-terrone-rubrica-v1'
 let entries=[],editingLive=false,drawnEntries=[],loadingList=false,storageIssue=false
 function readBook(){
  try{const saved=night.nt.memory.getItem(bookKey);if(saved)draft=host.parseBook(saved)}catch{storageIssue=true}
 }
 function homeCaption(){
  if(host.phase==='home'&&$('join'))$('join').innerHTML=host.gift+(draft.length?' Gestisci partecipanti · '+draft.length:' Inserisci partecipanti')
 }
 function notice(){
  $('localNotice').classList.toggle('warning',storageIssue)
  $('localNotice').textContent=storageIssue?'Salvataggio locale non disponibile. Esporta l’elenco prima di uscire.':editingLive?'Le modifiche entrano in gioco quando premi Applica.':'Nomi, foto e presenze si salvano automaticamente in questo browser.'
 }
 function storeBook(){
  try{
   if(draft.length)night.nt.memory.setItem(bookKey,host.bookJSON(draft))
   else night.nt.memory.removeItem(bookKey)
   storageIssue=false
  }catch{storageIssue=true}
  notice();homeCaption()
 }
 function changed(){
  $('err').textContent='';attendance()
  if(!editingLive)storeBook()
 }
 function attendance(){
  const count=entries.filter(p=>p.present!==false).length
  $('start').textContent=editingLive?'Applica modifiche':entries.length?'Inizia · '+count+(count===1?' presente':' presenti'):'Inizia il sorteggio'
  $('headcount').textContent=entries.length?count+(count===1?' presente · ':' presenti · ')+(entries.length-count)+' sulla slitta':'Da 2 a 24 partecipanti'
  $('allHere').hidden=count===entries.length
  $('clearList').hidden=editingLive||!entries.length
  $('exportList').disabled=!entries.length&&!$('names').value.trim()
 }
 function openList(){
  if(host.busy||loadingList||!['home','ready'].includes(host.phase)||host.phase==='ready'&&host.demo)return
  if(host.applause.active)host.stopListening()
  host.cancelCharge();host.resetDrag()
  editingLive=host.phase==='ready'
  entries=editingLive?host.copyList(host.rosterAll):draft
  drawnEntries=editingLive?host.order.map(i=>entries[host.rosterAll.indexOf(host.people[i])]):[]
  $('doneList').textContent=editingLive?'Annulla':'Salva e chiudi'
  $('rosterViews').hidden=$('importList').hidden=$('exportList').hidden=editingLive
  $('editNote').textContent=drawnEntries.length?'Per chi è già stato estratto puoi correggere nome e foto. La presenza resta bloccata.':'Usa il nome per ogni foto, ad esempio Danilo.jpg. Se il nome manca lo aggiungo.'
  $('names').value='';notice();edit();$('setup').showModal()
 }
 $('manageLive').innerHTML=host.icon('M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7M17 14q5 1 5 7')
 $('manageLive').onclick=openList
 function closeList(){
  if(loadingList)return
  if(!editingLive&&!appendNames())return
  if(!editingLive){
   storeBook()
   if(storageIssue&&entries.length&&!confirm('Questa lista è disponibile solo nella scheda corrente. Chiudere il pannello senza esportare?'))return
  }else $('names').value=''
  $('setup').close()
 }
 $('closeRoster').onclick=closeList
 $('doneList').onclick=closeList
 $('setup').oncancel=e=>{e.preventDefault();closeList()}
 function validNames(){
  const bad=DrawSession.invalidName(entries)
  if(bad!==-1){
   const field=$('list').children[bad].querySelector('input[type=text]')
   field.setAttribute('aria-invalid','true');field.focus();field.select()
   $('err').textContent='Completa i nomi e distingui gli omonimi con un’iniziale.';return false}
  return true
 }
 function edit(){
  const y=$('list').scrollTop
  $('list').replaceChildren();$('err').textContent=''
  entries.forEach((p,i)=>{
   const row=document.createElement('div'),locked=drawnEntries.includes(p)
   row.className='guestRow'
   row.innerHTML='<div class="portrait"><button class="round"></button><button class="noPic">×</button></div><input type="text" maxlength="18" aria-label="Nome"><label class="present"><input type="checkbox"><span></span></label><button class="removePerson">×</button>'
   const [block,input,label,del]=row.children,[photo,clear]=block.children,[tick,tag]=label.children
   $('list').append(row)
   function titles(){
    photo.title=(p.pic?'Cambia foto di ':'Foto di ')+p.name
    clear.title='Togli foto di '+p.name;clear.setAttribute('aria-label',clear.title)
    tick.setAttribute('aria-label','Presente '+p.name)
    del.title='Rimuovi '+p.name;del.setAttribute('aria-label',del.title)
   }
   function updatePic(){
    photo.innerHTML=p.pic?'':host.cam
    photo.style.backgroundImage=p.pic?'url("'+p.pic+'")':'none'
    clear.hidden=!p.pic;titles()
   }
   function state(){
    tick.checked=p.present!==false
    tag.textContent=locked?'Estratto':tick.checked?'Presente':'Assente'
    row.classList.toggle('away',!tick.checked)
   }
   tick.disabled=del.disabled=locked;del.hidden=locked
   label.classList.toggle('locked',locked)
   input.value=p.name
   input.oninput=()=>{input.removeAttribute('aria-invalid');p.name=input.value;titles();changed()}
   tick.onchange=()=>{p.present=tick.checked;state();changed()}
   del.onclick=()=>{if(!locked&&confirm('Rimuovere '+p.name+' e la sua foto dall’elenco?')){entries.splice(i,1);edit();changed()}}
   clear.onclick=()=>{if(confirm('Togliere la foto di '+p.name+'?')){p.pic='';updatePic();changed()}}
   photo.onclick=()=>{
    const f=document.createElement('input');f.type='file';f.accept='image/*'
    f.onchange=()=>runLoad(async()=>{if(!f.files.length)return;p.pic=await compactPic(f.files[0]);updatePic();changed()})
    f.click()
   }
   updatePic();state()
  })
  $('list').scrollTop=y;attendance()
 }
 function appendNames(){
  const names=$('names').value.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean)
  if(!names.length)return true
  if(entries.length+names.length>24||names.some(n=>n.length>18)){$('err').textContent='Massimo 24 persone e 18 caratteri per nome.';return false}
  entries.push(...names.map(name=>({name,present:true,pic:''})))
  $('names').value='';edit();changed();$('list').scrollTop=$('list').scrollHeight;return true
 }
 $('add').onclick=appendNames
 $('names').oninput=attendance
 $('names').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();appendNames()}}
 $('allHere').onclick=()=>{entries.forEach(p=>p.present=true);edit();changed()}
 $('clearList').onclick=()=>{
  if(!editingLive&&confirm('Eliminare tutti i nomi e le foto salvati in questo browser? Esporta prima una copia se vuoi conservarli.')){
   entries.length=0;$('names').value='';edit();changed()
  }
 }
 async function compactPic(file){
  const img=await createImageBitmap(file)
  try{
   const side=Math.min(img.width,img.height),c=document.createElement('canvas')
   c.width=c.height=288
   c.getContext('2d').drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,288,288)
   return c.toDataURL('image/jpeg',.84)
  }finally{img.close()}
 }
 async function runLoad(fn){
  if(loadingList)return
  loadingList=true;$('setup').inert=true;$('err').textContent='Caricamento…'
  try{await fn()}catch{$('err').textContent='File non leggibile. Controlla il formato e riprova.'}
  finally{loadingList=false;$('setup').inert=false;attendance()}
 }
 $('manyPics').onclick=()=>{if(appendNames()&&validNames())$('picBatch').click()}
 $('picBatch').onchange=()=>{
  const files=Array.from($('picBatch').files);$('picBatch').value=''
  if(!files.length)return
  runLoad(async()=>{
   let failed=[],jobs=[],seen=new Set(),available=24-entries.length
   for(const file of files){
    const name=file.name.replace(/\.[^.]+$/,'').replace(/_/g,' ').trim(),k=host.displayName(name)
    const person=entries.find(p=>host.displayName(p.name)===k)
    if(!name||name.length>18||seen.has(k)||(!person&&!available)){failed.push(file.name);continue}
    seen.add(k);if(!person)available--
    jobs.push({file,name,person})
   }
   if(jobs.some(j=>j.person?.pic)&&!confirm('Sostituire le foto già presenti per i nomi corrispondenti?')){$('err').textContent='Caricamento annullato.';return}
   let count=0
   for(const [i,{file,name,person}] of jobs.entries()){
    $('err').textContent='Preparazione foto '+(i+1)+' di '+jobs.length+'…'
    try{
     const pic=await compactPic(file)
     if(person)person.pic=pic;else entries.push({name,present:true,pic})
     count++
    }catch{failed.push(file.name)}
   }
   edit();changed()
   $('err').textContent=count+' foto caricate.'+(failed.length?' File saltati per nome, formato o limite di 24 persone — '+failed.join(', '):'')
  })
 }
 $('exportList').onclick=()=>{
  if(editingLive||!appendNames()||!entries.length||!validNames())return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([host.bookJSON(entries)],{type:'application/json'}))
  a.download=host.identity.fileLabel+'-partecipanti.json';document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 $('importList').onclick=()=>{if(!editingLive)$('jsonList').click()}
 $('jsonList').onchange=()=>{
  const file=$('jsonList').files[0];$('jsonList').value=''
  if(!file||editingLive)return
  runLoad(async()=>{
   if(file.size>9000000)throw Error()
   const guests=host.parseBook(await file.text())
   if(!guests.length||DrawSession.invalidName(guests)!==-1)throw Error()
   for(const p of guests)if(p.pic){const img=new Image();img.src=p.pic;await img.decode();if(img.width>512||img.height>512)throw Error()}
   if((entries.length||$('names').value.trim())&&!confirm('Sostituire l’elenco attuale con le '+guests.length+' persone del backup?')){$('err').textContent='Importazione annullata.';return}
   entries=draft=guests;$('names').value='';edit();changed()
  })
 }
 $('start').onclick=()=>{
  if(loadingList||!appendNames()||!validNames())return
  const active=entries.filter(p=>p.present!==false)
  if(active.length<2){$('err').textContent='Servono almeno due presenti per il sorteggio.';return}
  let updatedOrder
  try{updatedOrder=DrawSession.reindex(entries,drawnEntries)}catch(e){$('err').textContent=e.message;return}
  const finishNow=editingLive&&updatedOrder.length===active.length
  if(finishNow&&!confirm(!night.classic?'Mostrare l’ordine finale?':'Non restano altri nomi da estrarre. Passare all’ultimo regalo?'))return
  entries.forEach(p=>p.name=p.name.trim());draft=host.copyList(entries);storeBook();$('setup').close()
  if(!editingLive){host.begin(host.copyList(draft),false);return}
  updateRoster(updatedOrder,finishNow)
 }

 return Object.freeze({
  appendNames, homeCaption, openList, readBook, validNames,
  get draft(){return draft},
  get storageIssue(){return storageIssue},
  replace(guests){draft=guests;storeBook()}
 })
}
