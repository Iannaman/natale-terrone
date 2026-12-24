/* Keep file handles and labels inside the projection tab. Only the current file gets a blob URL. */
window.MemeLibrary=function(){
 const order=new Intl.Collator('it',{numeric:true,sensitivity:'base'})
 const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('it')
 const all='',pageSize=80
 let rows=[],groups=[],category=all,search='',hits=[],selected=0,page=0,revision=0
 let scope=[],eligible=[]
 const failed=new Set()
 function filter(){
  const q=clean(search.trim())
  hits=q?scope.filter(r=>r.key.includes(q)):scope
  selected=hits[0]?.id??-1;page=0;revision++
 }
 function selectGroup(name){
  category=name;search=''
  scope=name===all?rows:rows.filter(r=>r.group===name)
  eligible=scope.filter(r=>!failed.has(r.file)).map(r=>r.file)
  filter()
 }
 function load(list,{tree=false,appendTo='',appendFolder=false}={}){
  const added=[]
  const append=appendFolder||!!appendTo
  // Distinguish identically named folders on different drives, without reading their contents.
  const roots=new Set(groups.map(name=>name.split('/')[0]))
  const aliases=new Map()
  function folderName(name){
   if(!aliases.has(name)){
    let label=name,n=2
    while(roots.has(label))label=name+' ('+(n++)+')'
    aliases.set(name,label);roots.add(label)
   }
   return aliases.get(name)
  }
  for(const file of list){
   const parts=(file.webkitRelativePath||file.name).split('/')
   if(!file.size||parts.some(s=>s.startsWith('.'))||(!tree&&parts.length>2)||
    !/\.(jpe?g|png|gif|webp|avif|mp4|webm|mov|m4v)$/i.test(file.name))continue
   const sub=parts.slice(1,-1).join('/')
   const group=appendFolder?[folderName(parts.length>1?parts[0]:'Raccolta'),sub].filter(Boolean).join('/'):
    appendTo||sub||'Generale'
   added.push({file,group,key:clean(file.name)})
  }
  if(append&&!added.length)return list.length
  if(!append)failed.clear()
  rows=append?rows.concat(added):added
  rows.sort((a,b)=>order.compare(a.group,b.group)||order.compare(a.file.name,b.file.name))
  rows.forEach((r,i)=>r.id=i)
  groups=Array.from(new Set(rows.map(r=>r.group)))
  selectGroup(appendTo||(appendFolder?category:all))
  return list.length-added.length
 }
 function playable(file,ok){
  if(failed.has(file)===!ok)return
  if(ok)failed.delete(file);else failed.add(file)
  eligible=scope.filter(r=>!failed.has(r.file)).map(r=>r.file)
 }
 function bind(q,doc,sync){
  const list=q('list'),categoryField=q('category'),input=q('filter'),bar=q('groups')
  let previous,seen=-1
  function group(name){selectGroup(name);sync()}
  function jump(index){
   page=index;selected=hits[page*pageSize]?.id??-1;revision++;sync()
  }
  function option(value,label){
   const o=doc.createElement('option');o.value=value;o.textContent=label;return o
  }
  categoryField.onchange=()=>group(categoryField.value)
  input.oninput=()=>{search=input.value;filter();sync()}
  q('prev').onclick=()=>jump(page-1)
  q('next').onclick=()=>jump(page+1)
  list.onchange=()=>{selected=+list.value;revision++}
  return ()=>{
   if(previous!==groups){
    previous=groups
    categoryField.replaceChildren(option(all,'Tutte le categorie'));bar.replaceChildren()
    const fragment=doc.createDocumentFragment()
    for(const name of groups)fragment.append(option(name,name))
    categoryField.append(fragment)
    if(groups.length>1)for(const name of groups.slice(0,8)){
     const b=doc.createElement('button')
     b.type='button';b.textContent=name;b.title=name;b.onclick=()=>group(name)
     bar.append(b)
    }
   }
   if(revision===seen)return
   seen=revision
   for(const b of bar.children)b.setAttribute('aria-pressed',String(b.title===category))
   categoryField.value=category;categoryField.disabled=!groups.length
   if(input.value!==search)input.value=search
   input.disabled=!rows.length
   const fragment=doc.createDocumentFragment()
   for(const r of hits.slice(page*pageSize,(page+1)*pageSize)){
    const label=(!category&&groups.length>1?r.group+' / ':'')+r.file.name
    fragment.append(option(r.id,(r.id+1)+' · '+label))
   }
   list.replaceChildren(fragment)
   list.disabled=!hits.length;list.value=String(selected)
   q('prev').disabled=!page;q('next').disabled=(page+1)*pageSize>=hits.length
   q('pages').textContent=hits.length?'Pagina '+(page+1)+' di '+Math.ceil(hits.length/pageSize)+' · '+hits.length+' risultati':rows.length?'Nessun risultato':''
   q('paging').hidden=hits.length<=pageSize
  }
 }
 return {load,bind,playable,index:file=>rows.findIndex(r=>r.file===file)+1,
  get selected(){return rows[selected]?.file},get eligible(){return eligible},
  get count(){return rows.length},get category(){return category}}
}
