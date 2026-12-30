import { Nights } from './event-store.js'

'use strict';
const $=id=>document.getElementById(id), put=(id,t)=>$(id).textContent=t, pad=n=>String(n).padStart(2,'0');
let all=[],list=[],shown=[],titles=new Map(),pos=0,dirty=false,version=0,scope='',base='';
const days=new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const display=d=>d?days.format(new Date(d+'T00:00:00Z')):'Senza data riconosciuta';
const size=n=>new Intl.NumberFormat('it-IT',{maximumFractionDigits:1}).format(n/1048576)+' MB';
for(let n=0;n<24;n++)$('cut').add(new Option(pad(n)+':00',n));$('cut').value='12';
function parse(file){
 const p=file.name.match(/^(.*?)-(\d{4}-\d\d-\d\d)-(\d\d)-(\d\d)-(\d\d)-(\d{3})(?: \(\d+\))?\.[^.]+$/i);
 let stamp='',game='Altro';
 if(p){
  const t=p[2]+'T'+p[3]+':'+p[4]+':'+p[5]+'.'+p[6];
  if(Number.isFinite(Date.parse(t+'Z'))&&new Date(t+'Z').toISOString()===t+'Z')stamp=t;
  game=['Bacio sotto il vischio','Brindisi Cam','Dance Cam','Faccia da terrone','Freeze Dance','Kiss Cam','Giostra','Slideshow'].find(x=>p[1].toLowerCase().endsWith('-'+x.toLowerCase().replaceAll(' ','-')))||game
 }
 return {file,stamp,game,video:/\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name),id:file.webkitRelativePath?file.webkitRelativePath.split('/').slice(base).join('/'):file.name,fav:false,issue:'',url:''}
}
function key(x){if(attached?.media.length)return attached.day;return x.stamp?new Date(Date.parse(x.stamp+'Z')-Number($('cut').value)*3600000).toISOString().slice(0,10):''}
function options(id,values){$(id).replaceChildren(...values.map(([k,t])=>new Option(t,k)))}
function group(prefer){
 const keys=[...new Set(all.map(key))].sort().reverse();
 options('night',keys.map(k=>[k,display(k)]));if(keys.includes(prefer))$('night').value=prefer;choose()
}
function choose(){
 const k=$('night').value;$('makeNight').hidden=!k||!!attached;list=all.filter(x=>key(x)===k);$('title').value=titles.get(k)??(k?'Natale Terrone '+k.slice(0,4):'Da ordinare');
 options('game',[['','Tutte le attività'],...[...new Set(list.map(x=>x.game))].sort().map(g=>[g,g])]);$('type').value='';
 const v=list.filter(x=>x.video).length;
 put('summary',list.length+' elementi  ·  '+(list.length-v)+' foto  ·  '+v+' video  ·  '+size(list.reduce((s,x)=>s+x.file.size,0)));
 const time=x=>display(x.stamp.slice(0,10))+' alle '+x.stamp.slice(11,19);
 put('range',k&&list[0]?.stamp?'Prima ripresa  '+time(list[0])+'   ·   Ultima  '+time(list.at(-1)):'Controlla i nomi di questi file prima di attribuirli alla festa.');
 put('status','');issues();render()
}
function issues(){
 const bad=list.filter(x=>x.issue);$('problems').hidden=!bad.length;put('errors',bad.length+' file da controllare sul PC');
 $('bad').replaceChildren(...bad.map(x=>{const li=document.createElement('li');li.textContent=x.file.name+' · '+x.issue;return li}))
}
function url(x){return x.url||=URL.createObjectURL(x.file)}
function media(x,full){
 const el=document.createElement(x.video?'video':'img');if(x.video){el.controls=full;el.muted=!full;el.preload=full?'auto':'metadata';el.playsInline=true}else{el.alt=x.game;el.loading=full?'eager':'lazy'}
 el.onerror=()=>{if(!el.isConnected||!el.hasAttribute('src'))return;x.issue='Anteprima non disponibile';el.replaceWith(document.createTextNode(x.issue));issues()};
 el.src=url(x);return el
}
const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting&&e.target.isConnected){observer.unobserve(e.target);e.target.replaceChildren(media(e.target.item,false))}},{rootMargin:'250px'});
function render(){
 observer.disconnect();const type=$('type').value,g=$('game').value;
 shown=list.filter(x=>(!g||x.game===g)&&(!type||(type==='fav'?x.fav:x.video===(type==='video'))));
 put('count',shown.length+' di '+list.length+' · '+list.filter(x=>x.fav).length+' preferiti');
 $('grid').replaceChildren(...shown.map((x,i)=>{
  const row=document.createElement('article');row.innerHTML='<button class="pic"></button><footer><b></b><small></small></footer><button class="fav" aria-label="Preferito"></button>';
  const pic=row.firstChild,fav=row.lastChild;pic.item=x;pic.title=x.file.name;pic.setAttribute('aria-label',x.file.name);pic.onclick=()=>show(i);
  row.querySelector('b').textContent=(x.video?'▶  ':'')+x.game;
  row.querySelector('small').textContent=x.stamp?x.stamp.slice(8,10)+'/'+x.stamp.slice(5,7)+' · '+x.stamp.slice(11,19):x.file.name;
  fav.textContent=x.fav?'♥':'♡';fav.setAttribute('aria-pressed',x.fav);fav.onclick=()=>{toggle(x);render()};observer.observe(pic);return row
 }))
}
function toggle(x){x.fav=!x.fav;changed()}
function changed(){dirty=true;put('notice','Modifiche in memoria. Salva l’indice per conservarle.')}
function show(i){
 pos=(i+shown.length)%shown.length;const x=shown[pos];$('stage').replaceChildren(media(x,true));put('caption',(pos+1)+' / '+shown.length+' · '+x.file.name);put('star',x.fav?'♥ Preferito':'♡ Preferito');
 $('download').href=url(x);$('download').download=x.file.name;if(!$('viewer').open)$('viewer').showModal()
}
$('next').onclick=()=>show(pos+1);$('prev').onclick=()=>show(pos-1);$('star').onclick=()=>{toggle(shown[pos]);put('star',shown[pos].fav?'♥ Preferito':'♡ Preferito')};
$('close').onclick=()=>$('viewer').close();$('viewer').onclose=()=>{$('stage').replaceChildren();render()};
$('viewer').onkeydown=e=>{if(e.target.tagName==='VIDEO')return;if(e.key==='ArrowRight')show(pos+1);if(e.key==='ArrowLeft')show(pos-1)};
$('type').onchange=$('game').onchange=render;$('night').onchange=choose;
$('cut').onchange=()=>{const preferred=key(list[0]);changed();group(preferred)};
$('title').oninput=()=>{titles.set($('night').value,$('title').value);changed()};
const discard=()=>!dirty||confirm('Le modifiche non salvate nell’indice andranno perse. Continuare?');
$('open').onclick=()=>{if(discard())$('folder').click()};
$('folder').onchange=()=>{
 const files=Array.from($('folder').files);$('folder').value='';
 openFiles(files)
}
function openFiles(files,dir){
 if(!files.length){put('notice','La cartella non contiene file.');return}
 const path=f=>f.webkitRelativePath.split('/'),root=dir?.name||path(files[0])[0],direct=!!dir||root.toLowerCase()==='live';
 const nested=!direct&&files.some(f=>path(f).length>2&&path(f)[1].toLowerCase()==='live');
 const pool=files.filter(f=>nested?path(f)[1].toLowerCase()==='live':direct||path(f).length===2);
 let picks=pool.filter(f=>/\.(jpe?g|png|gif|webp|avif|bmp|mp4|webm|mov|m4v|ogv)$/i.test(f.name));
 const manifest=new Map((attached?.media||[]).map(m=>[m.name,m]))
 if(manifest.size){
  picks=picks.filter(f=>manifest.get(f.name)?.bytes===f.size)
  if(!picks.length){put('notice','La cartella non contiene le riprese registrate per questa serata. Verifica nome e dimensioni.');return}
 }
 if(!picks.length){put('notice','Nessuna foto o video riconosciuto. Seleziona direttamente la cartella live.');return}
 version++;$('check').disabled=$('night').disabled=$('read').disabled=false;$('cut').disabled=!!attached?.media.length;all.forEach(x=>{if(x.url)URL.revokeObjectURL(x.url)});base=nested?2:1;
 all=picks.map(parse).sort((a,b)=>a.stamp.localeCompare(b.stamp)||a.id.localeCompare(b.id));
 scope=root+(nested?' / live':'');titles.clear();dirty=false;$('cut').value='12';put('notice','');
 document.body.classList.add('compact');$('panel').hidden=false;$('intro').hidden=true;
 const missing=all.filter(x=>!x.stamp).length;
 put('note',scope+' · '+pool.length+' file esaminati · '+all.length+' foto e video · '+(pool.length-all.length)+' altri file esclusi · '+missing+' senza data'+(missing?' (vedi elenco Serata)':''));
 if(attached){
  titles.set(attached.day,attached.title)
  for(const x of all)x.fav=!!manifest.get(x.file.name)?.favorite
  if(manifest.size){
   $('cut').disabled=true
   put('notice',picks.length+' di '+manifest.size+' riprese della serata trovate per nome e dimensione.')
  }
 }
 group(attached?.day)
};
let attached=null
const id=new URLSearchParams(location.search).get('serata')
if(id){
 $('open').disabled=true
 $('attached').hidden=false
 Nights.get(id).then(async row=>{
  if(!row)throw Error()
  attached=row
  put('sessionName',row.title+' · '+display(row.day)+' · '+row.media.length+' riprese')
  const dir=await Nights.directory(id)
  if(dir){
   $('linked').hidden=false
   $('linked').onclick=async()=>{
    if(!discard())return
    try{
     if(await dir.requestPermission({mode:'read'})!=='granted')throw Error()
     const files=[]
     for await(const entry of dir.values())if(entry.kind==='file'){
      try{files.push(await entry.getFile())}catch{}
     }
     openFiles(files,dir)
    }catch{put('notice','Cartella non accessibile. Usa Apri cartella.')}
   }
  }
 }).catch(()=>put('notice','Serata non disponibile in questo browser. Puoi usare l’archivio libero.'))
 .finally(()=>{$('open').disabled=false})
}
$('makeNight').onclick=async()=>{
 const button=$('makeNight')
 button.disabled=true
 try{
  const row=Nights.create($('title').value,$('night').value)
  const names=new Set()
  row.media=list.map(x=>{
   if(names.has(x.file.name))throw Error('Due file hanno lo stesso nome. Seleziona una sola cartella live.')
   names.add(x.file.name)
   return {name:x.file.name,bytes:x.file.size,verified:false,favorite:x.fav}
  })
  if(!confirm('Salvare una nuova serata con '+row.media.length+' riprese su questo dispositivo? Gli originali restano nella cartella.'))return
  const created=await Nights.write(row)
  put('notice','Serata creata. Torna in Serate e riapri il pannello per aggiornare la lista. ')
  const a=document.createElement('a')
  a.href='index.html?serata='+created.id
  a.textContent='Apri serata'
  $('notice').append(a)
  button.hidden=true
 }catch(e){put('notice','Creazione non riuscita. '+e.message)}
 finally{button.disabled=false}
}

function probe(x){
 return new Promise(resolve=>{
  if(!x.file.size){resolve('File vuoto');return}
  const el=document.createElement(x.video?'video':'img');let timer;
  function finish(msg){clearTimeout(timer);el.onerror=el.onload=el.onloadeddata=null;el.removeAttribute('src');if(x.video)el.load();resolve(msg)}
  timer=setTimeout(()=>finish('Tempo scaduto'),15000);
  el.onload=el.onloadeddata=()=>finish('');el.onerror=()=>finish('File non leggibile nel browser');
  if(x.video){el.preload='auto';el.muted=true}el.src=url(x)
 })
}
$('check').onclick=async()=>{
 const batch=list.slice(),id=version;$('check').disabled=$('night').disabled=$('cut').disabled=$('read').disabled=true;let done=0;
 try{
  for(const x of batch){
   put('status','Verifica '+(done+1)+' / '+batch.length);x.issue=await probe(x);if(version!==id)return;done++
  }
  issues();put('status',batch.filter(x=>!x.issue).length+' su '+done+' leggibili · Foto e primo fotogramma dei video')
 }finally{$('check').disabled=$('night').disabled=$('read').disabled=false;$('cut').disabled=!!attached?.media.length}
};
$('save').onclick=()=>{
 const index={format:'nt-archivio-1',folder:scope,cut:+$('cut').value,titles:[...titles],night:$('night').value,items:all.map(x=>({path:x.id,bytes:x.file.size,type:x.video?'video':'foto',activity:x.game,localTime:x.stamp,night:key(x),favorite:x.fav,warning:x.issue}))};
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(index,null,2)],{type:'application/json'}));a.download='Indice-Natale-Terrone-'+(index.night||'album')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);dirty=false;put('notice','Verifica il file JSON nei Download. L’indice non contiene copie di foto o video.')
};
$('read').onclick=()=>{if(discard())$('index').click()};
$('index').onchange=async()=>{
 const f=$('index').files[0],id=version;$('index').value='';if(!f)return;
 try{
  const data=JSON.parse(await f.text());if(version!==id)return;
  if(data.format!=='nt-archivio-1'||!Array.isArray(data.items)||!Number.isInteger(data.cut)||data.cut<0||data.cut>23||!Array.isArray(data.titles)||data.titles.some(v=>!Array.isArray(v)||typeof v[0]!=='string'||typeof v[1]!=='string'))throw Error();
  const map=new Map(data.items.map(m=>[m.path,m])),match=all.filter(x=>map.get(x.id)?.bytes===x.file.size);if(!match.length)throw Error();
  titles=new Map(data.titles);$('cut').value=data.cut;all.forEach(x=>{const m=map.get(x.id);x.fav=m?.bytes===x.file.size&&m.favorite===true});group(data.night);dirty=false;
  put('notice',match.length+' file riconosciuti · '+(data.items.length-match.length)+' file dell’indice mancanti o modificati · '+(all.length-match.length)+' file nuovi o modificati.')
 }catch{put('notice','Indice non compatibile. Scegli il JSON generato da questo archivio per la stessa cartella.')}
};
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
