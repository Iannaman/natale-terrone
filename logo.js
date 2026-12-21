// One logo per event. Placement coordinates describe the available travel,
// so the mark stays inside the frame when its aspect ratio changes.
window.createLogoEditor = ({eventName, year, cookie, changed}) => {
  const $ = id => document.getElementById(id)
  const dialog = $('logoEditor'), preview = $('logoPreview'), overlay = $('projectionLogo')
  const labels = {
    slides:'Slideshow e Giostra', kiss:'Kiss Cam', activities:'Altre attività e video live',
    photo:'Foto salvate', video:'Video salvati'
  }
  const styles = {
    neon:['bold 128px sans-serif','#ccffff','#00cfff'],
    pink:['italic bold 128px Georgia, serif','#fff4ff','#ff158c'],
    classic:['italic 128px Georgia, serif','#ffecbc','#21152c'],
    bold:['900 128px sans-serif','#ffffff','#021329'],
    mono:['bold 128px monospace','#ffffff','#071732']
  }
  const keys = Object.keys(labels)
  function defaults() {
    return {mode:'event',font:'cookie',text:'',png:'',places:Object.fromEntries(keys.map(key =>
      [key,{enabled:key==='photo',size:key==='photo'?59:25,opacity:100,
        x:key==='photo'?50:97,y:97}]))}
  }
  function checkPng(data) {
    if(typeof data!=='string'||data.length>2796226||!/^data:image\/png;base64,[a-zA-Z0-9+/]+={0,2}$/.test(data))
      throw Error('Seleziona un PNG fino a 2 MB.')
    const header = atob(data.slice(22,54))
    const bytes = Uint8Array.from(header,c=>c.charCodeAt(0))
    if(bytes.length!==24||header.slice(0,8)!=='\x89PNG\r\n\x1a\n'||header.slice(12,16)!=='IHDR')
      throw Error('File PNG non valido.')
    const view=new DataView(bytes.buffer)
    for(const i of [16,20])if(!view.getUint32(i)||view.getUint32(i)>4096)
      throw Error('Il PNG supera 4096 × 4096 pixel.')
  }
  function validate(v) {
    if(v===undefined)return
    if(!['none','event','text','png'].includes(v.mode)||
       !(v.font==='cookie'||Object.hasOwn(styles,v.font))||
       typeof v.text!=='string'||v.text.length>80||(v.mode==='text'&&!v.text.trim()))throw Error('Logo non valido.')
    if(v.mode==='png')checkPng(v.png)
    else if(v.png!=='')throw Error('Immagine imprevista.')
    for(const key of keys){
      const p=v.places[key]
      if(typeof p.enabled!=='boolean'||![p.size,p.opacity,p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)
        ||p.size<5||p.size>90)throw Error('Posizione non valida.')
    }
  }
  async function decode(v){
    validate(v)
    if(v?.mode!=='png')return null
    const img=new Image()
    img.src=v.png
    await img.decode()
    // Freeze animated PNGs so the preview and the recording use the same frame.
    const canvas=document.createElement('canvas')
    canvas.width=img.naturalWidth
    canvas.height=img.naturalHeight
    canvas.getContext('2d').drawImage(img,0,0)
    return canvas
  }
  function render(v,img){
    if(v.mode==='none')return null
    if(v.mode==='png')return img
    const auto=v.mode==='event', name=auto?eventName():v.text.trim()
    if(!name)return null
    if(v.font==='cookie')return cookie(name,auto)
    const [font,fill,glow]=styles[v.font]
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d')
    const caption=auto?name+' '+year():name
    ctx.font=font
    canvas.width=Math.min(4096,Math.ceil(ctx.measureText(caption).width)+120)
    canvas.height=260
    ctx.font=font
    ctx.fillStyle=fill
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.shadowColor=glow
    for(const blur of ['pink','neon'].includes(v.font)?[38,18,8]:[12]){
      ctx.shadowBlur=blur
      ctx.fillText(caption,canvas.width/2,126,canvas.width-108)
    }
    return canvas
  }
  function draw(ctx,art,p){
    if(!art||!p.enabled)return
    const {width:w,height:h}=ctx.canvas
    const scale=p.size/100*Math.min(w/art.width,h/art.height)
    const width=scale*art.width,height=scale*art.height
    const x=(w-width)*p.x/100,y=(h-height)*p.y/100
    ctx.save()
    ctx.globalAlpha=p.opacity/100
    ctx.drawImage(art,x,y,width,height)
    ctx.restore()
    return {x,y,width,height}
  }

  let state=defaults(), image=null, mark, target='slides'
  function project(key=target){
    target=key
    const p=state.places[key]
    overlay.hidden=!mark||!p.enabled||!p.opacity
    if(overlay.hidden)return
    const host=key==='slides'?$('slidesView'):$('take')
    if(overlay.parentElement!==host)host.append(overlay)
    overlay.width=innerWidth
    overlay.height=innerHeight
    draw(overlay.getContext('2d'),mark,p)
  }
  function refresh(){
    mark=render(state,image)
    project()
  }
  window.addEventListener('resize',()=>project())
  function painter(key){
    const art=mark,p=state.places[key]
    return art&&p.enabled&&p.opacity ? ctx=>draw(ctx,art,p) : null
  }

  let draft,draftImage,draftArt,selected,rect,drag,revision=0
  const list=$('logoList'),anchor=$('logoAnchor')
  for(const key of keys){
    const row=document.createElement('div'), toggle=document.createElement('input'), btn=document.createElement('button')
    toggle.type='checkbox'
    toggle.id='logoOn-'+key
    toggle.setAttribute('aria-label','Logo · '+labels[key])
    btn.textContent=labels[key]
    btn.id='logoFor-'+key
    btn.onclick=()=>select(key)
    toggle.onchange=()=>{
      draft.places[key].enabled=toggle.checked
      select(key)
    }
    row.append(toggle,btn)
    list.append(row)
  }
  anchor.add(new Option('Libera',''))
  for(const [y,v] of [[3,'Alto'],[50,'Centro'],[97,'Basso']]){
    for(const [x,h] of [[3,'sinistra'],[50,'centro'],[97,'destra']])
      anchor.add(new Option(x===50&&y===50?'Centro':v+' · '+h,x+','+y))
  }
  function select(key){
    selected=key
    for(const k of keys){
      $('logoFor-'+k).setAttribute('aria-pressed',String(k===key))
      $('logoOn-'+k).checked=draft.places[k].enabled
    }
    $('logoPlace').textContent=labels[key]
    redraw()
  }
  function redraw(){
    const p=draft.places[selected],ctx=preview.getContext('2d')
    ctx.clearRect(0,0,preview.width,preview.height)
    rect=draw(ctx,draftArt,p)
    anchor.value=p.x+','+p.y
    if(anchor.selectedIndex<0)anchor.value=''
    for(const key of ['Size','Opacity']){
      const value=p[key.toLowerCase()]
      $('logo'+key).value=value
      $('logo'+key+'Out').textContent=value+'%'
    }
    $('logoAdjust').hidden=!rect
    $('logoHint').textContent=draft.mode==='none'?'Logo disattivato ovunque.':
      !p.enabled?'Attiva la casella per mostrare il logo qui.':
      !draftArt?'Inserisci il testo o carica il PNG.':
      'Trascina il logo o usa le frecce. Le posizioni si adattano al formato.'
  }
  function update(){
    $('logoTextRow').hidden=draft.mode!=='text'
    $('logoFontRow').hidden=!['text','event'].includes(draft.mode)
    $('logoFileRow').hidden=draft.mode!=='png'
    $('logoTargets').hidden=draft.mode==='none'
    $('logoError').textContent=''
    draftArt=render(draft,draftImage)
    $('logoApply').disabled=draft.mode!=='none'&&!draftArt
    redraw()
  }
  for(const button of document.querySelectorAll('.editLogo'))button.onclick=()=>{
    revision++
    draft=structuredClone(state)
    draftImage=image
    $('logoFile').value=''
    for(const field of ['Mode','Text','Font'])$('logo'+field).value=draft[field.toLowerCase()]
    select(button.closest('#settings')?'photo':'slides')
    update()
    dialog.showModal()
  }
  $('logoClose').onclick=$('logoCancel').onclick=()=>dialog.close()
  dialog.onclose=()=>{revision++;drag=null;draftImage=draftArt=null}
  $('logoMode').onchange=()=>{
    revision++
    draft.mode=$('logoMode').value
    update()
  }
  $('logoFont').onchange=()=>{draft.font=$('logoFont').value;update()}
  $('logoText').oninput=()=>{draft.text=$('logoText').value;update()}
  $('logoFile').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    e.target.value=''
    const token=++revision
    $('logoApply').disabled=true
    try{
      if(file.size>2097152)throw Error('Le dimensioni superano 2 MB.')
      const png=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result)
        reader.onerror=reject
        reader.readAsDataURL(new Blob([file],{type:'image/png'}))
      })
      const decoded=await decode({...draft,png})
      if(token!==revision)return
      draft.png=png
      draftImage=decoded
      update()
    }catch(error){
      if(token!==revision)return
      update()
      $('logoError').textContent='PNG non caricato. Verifica formato, dimensioni e integrità del file.'
    }
  }
  anchor.onchange=()=>{
    if(!anchor.value)return
    const [x,y]=anchor.value.split(',').map(Number)
    Object.assign(draft.places[selected],{x,y})
    redraw()
  }
  for(const key of ['Size','Opacity'])$('logo'+key).oninput=e=>{
    draft.places[selected][key.toLowerCase()]=Number(e.target.value)
    redraw()
  }
  function point(e){
    const r=preview.getBoundingClientRect()
    return [(e.clientX-r.left)*preview.width/r.width,(e.clientY-r.top)*preview.height/r.height]
  }
  function move(x,y){
    const clamp=n=>Math.min(100,Math.max(0,Math.round(n*10)/10))
    Object.assign(draft.places[selected],{x:clamp(x),y:clamp(y)})
    redraw()
  }
  preview.onpointerdown=e=>{
    if(!rect||!e.isPrimary)return
    const [x,y]=point(e)
    const inside=x>=rect.x&&x<=rect.x+rect.width&&y>=rect.y&&y<=rect.y+rect.height
    drag=inside?[x-rect.x,y-rect.y]:[rect.width/2,rect.height/2]
    preview.setPointerCapture(e.pointerId)
    preview.onpointermove(e)
  }
  preview.onpointermove=e=>{
    if(!drag||!rect||!e.isPrimary)return
    const [x,y]=point(e)
    move(100*(x-drag[0])/(preview.width-rect.width),100*(y-drag[1])/(preview.height-rect.height))
  }
  preview.onlostpointercapture=()=>{drag=null}
  preview.onkeydown=e=>{
    if(!rect||!e.key.startsWith('Arrow'))return
    e.preventDefault()
    const {x,y}=draft.places[selected]
    move(x+(e.key==='ArrowRight')-(e.key==='ArrowLeft'),y+(e.key==='ArrowDown')-(e.key==='ArrowUp'))
  }
  $('logoApply').onclick=()=>{
    if(draft.mode!=='png'){draft.png='';draftImage=null}
    validate(draft)
    state=draft
    image=draftImage
    refresh()
    changed()
    dialog.close()
  }
  return {project,refresh,painter,decode,validate,settings:()=>structuredClone(state),
    restore(value,img){state=value??defaults();image=img;refresh()}}
}
