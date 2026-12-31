import { EventTitle } from './title.js'
import { Gingerbread } from './gingerbread.js'
// One logo per event. Placement coordinates describe the available travel,
// so the mark stays inside the frame when its aspect ratio changes.
export const createLogoEditor= ({eventName, yearSuffix, cookie, changed, resources}) => {
  const $ = id => document.getElementById(id)
  const dialog = $('logoEditor'), preview = $('logoPreview'), overlay = $('projectionLogo')
  const labels = {
    slides:'Slideshow', hall:'Giostra', kiss:'Kiss Cam', activities:'Altre attività e video live',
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
    return {mode:'none',font:document.documentElement.dataset.eventRule==='chain'?'cookie':'bold',text:'',png:'',places:Object.fromEntries(keys.map(key =>
      [key,{enabled:key==='photo',size:25,opacity:100,
        x:97,y:3}]))}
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
    if(v.mode==='png'||v.png)checkPng(v.png)
    else if(v.png!=='')throw Error('Immagine imprevista.')
    for(const key of keys){
      const p=v.places[key]??(key==='hall'?v.places.slides:null)
      if(typeof p.enabled!=='boolean'||![p.size,p.opacity,p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100)
        ||p.size<5||p.size>90)throw Error('Posizione non valida.')
    }
  }
  async function decode(v){
    validate(v)
    if(!v?.png)return null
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
    const caption=auto?name+yearSuffix():name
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
  function draw(ctx,art,p,bottom=ctx.canvas.height){
    if(!art||!p.enabled)return
    const w=ctx.canvas.width,h=Math.min(ctx.canvas.height,bottom)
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
  let title=EventTitle.defaults(eventName())
  const artwork=new Map()
  const baseKey=key=>key==='slides'||key==='hall'
  function titlePlacement(key,t){
    return {enabled:t.visible[key],size:key==='photo'?59:45,x:50,y:97,opacity:100,...(baseKey(key)?EventTitle.position(t,key):{})}
  }
  function project(key=target){
    target=key
    const base=baseKey(key)
    const hide=base&&$('slidesView').hasAttribute('data-hide-mark')
    for(const [id,k] of [['plinth','slides'],['orbBase','hall']])
      $(id).classList.toggle('noTitle',hide||!base||!title.visible[k]||EventTitle.position(title,k).mode!=='auto')
    // Reserve room for the live controls without shifting the saved watermark.
    const bottom=base?innerHeight:$('taking').getBoundingClientRect().top
    const compose=painter(key,bottom>0?bottom:innerHeight)
    overlay.hidden=hide||!compose
    if(overlay.hidden)return
    const host=base?$('slidesView'):$('take')
    if(overlay.parentElement!==host)host.append(overlay)
    overlay.width=innerWidth
    overlay.height=innerHeight
    compose(overlay.getContext('2d'))
  }
  // Only legacy, unstyled Christmas photos implicitly use the original stamp.
  // An explicit choice of Custom must never be replaced by a theme.
  function titleImage(t,key,cache){
    const stamp=key==='photo'&&(t.theme==='cookie'||EventTitle.legacy(t))
    const kind=stamp?'stamp':key==='hall'?'hall':'plain'
    if(!cache.has(kind)){
      const art=stamp?cookie(t.name,true):EventTitle.art(t,key==='hall'?yearSuffix():'')
      cache.set(kind,{art,stamp})
    }
    return cache.get(kind)
  }
  function drawTitle(ctx,image,placement,bottom){
    if(image.stamp)Gingerbread.stamp(ctx,image.art)
    else draw(ctx,image.art,placement,bottom)
  }
  function refresh(){
    EventTitle.rename(title,eventName())
    mark=render(state,image)
    artwork.clear()
    project()
    if(dialog.open){samples.clear();update()}
  }
  resources.listen(window,'resize',()=>project())
  const resize=new ResizeObserver(()=>{
    if(!baseKey(target)&&!$('take').hidden&&!$('take').classList.contains('printed'))project()
  })
  resize.observe($('taking'))
  resources.defer(()=>resize.disconnect())
  function painter(key,bottom){
    const art=mark,p=state.places[key],t=titlePlacement(key,title)
    const embedded=t.mode==='auto'&&((key==='slides'&&$('slideOrb').checked)||(key==='hall'&&!$('movieOrb').hidden))
    const name=t.enabled&&!embedded&&titleImage(title,key,artwork)
    const logo=art&&p.enabled&&p.opacity
    if(!name&&!logo)return null
    return ctx=>{
      if(name)drawTitle(ctx,name,t,bottom)
      if(logo)draw(ctx,art,p)
    }
  }

  let draftTitle
  const samples=new Map()
  const editTitle=EventTitle.editor(()=>{samples.clear();redraw()})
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
    const show=document.createElement('input')
    show.type='checkbox'
    show.id='titleOn-'+key
    show.setAttribute('aria-label','Titolo · '+labels[key])
    show.onchange=()=>{
      draftTitle.visible[key]=show.checked
      select(key)
    }
    row.append(show,toggle,btn)
    list.append(row)
  }
  anchor.add(new Option('Libera',''))
  for(const [y,v] of [[3,'Alto'],[50,'Centro'],[97,'Basso']]){
    for(const [x,h] of [[3,'sinistra'],[50,'centro'],[97,'destra']])
      anchor.add(new Option(x===50&&y===50?'Centro':v+' · '+h,x+','+y))
  }
  EventTitle.options($('titlePlace'),EventTitle.positions)
  $('titlePlace').onchange=()=>{
    EventTitle.place(draftTitle,selected,$('titlePlace').value)
    redraw()
  }
  function select(key){
    selected=key
    for(const k of keys){
      $('logoFor-'+k).setAttribute('aria-pressed',String(k===key))
      $('titleOn-'+k).checked=draftTitle.visible[k]
      $('logoOn-'+k).disabled=draft.mode==='none'
      $('logoOn-'+k).checked=draft.mode!=='none'&&draft.places[k].enabled
    }
    $('titlePlaceRow').hidden=!baseKey(key)
    $('titlePlace').value=EventTitle.position(draftTitle,key).mode
    $('titlePlace').disabled=!draftTitle.visible[key]
    $('logoPlace').textContent=labels[key]
    redraw()
  }
  function redraw(){
    const p=draft.places[selected],ctx=preview.getContext('2d')
    ctx.clearRect(0,0,preview.width,preview.height)
    const t=titlePlacement(selected,draftTitle)
    if(t.enabled)drawTitle(ctx,titleImage(draftTitle,selected,samples),t)
    rect=draw(ctx,draftArt,p)
    if(baseKey(selected)&&t.enabled&&t.mode==='free')$('logoPlace').textContent=labels[selected]+' · posizione libera in Regia'
    anchor.value=p.x+','+p.y
    if(anchor.selectedIndex<0)anchor.value=''
    for(const key of ['Size','Opacity']){
      const value=p[key.toLowerCase()]
      $('logo'+key).value=value
      $('logo'+key+'Out').textContent=value+'%'
    }
    $('logoAdjust').hidden=!rect
    $('logoHint').textContent=draft.mode==='none'?'Scegli un logo aggiuntivo per affiancarlo al titolo.':
      !p.enabled?'Attiva la casella per mostrare il logo qui.':
      !draftArt?'Inserisci il testo o carica il PNG.':
      'Trascina il logo o usa le frecce. Le posizioni si adattano al formato.'
  }
  function update(){
    $('logoTextRow').hidden=draft.mode!=='text'
    $('logoFontRow').hidden=!['text','event'].includes(draft.mode)
    $('logoFileRow').hidden=draft.mode!=='png'
    $('removePng').hidden=!draft.png
    $('logoError').textContent=''
    draftArt=render(draft,draftImage)
    $('logoApply').disabled=draft.mode!=='none'&&!draftArt
    select(selected)
  }
  for(const button of document.querySelectorAll('.editLogo'))button.onclick=()=>{
    revision++
    draft=structuredClone(state)
    draftImage=image
    draftTitle=structuredClone(title)
    samples.clear()
    editTitle(draftTitle)
    $('logoFile').value=''
    for(const field of ['Mode','Text','Font'])$('logo'+field).value=draft[field.toLowerCase()]
    const hall=button.closest('#hallConfig')||target==='hall'&&button.closest('#intervals')
    selected=button.closest('#settings')?'photo':hall?'hall':'slides'
    update()
    dialog.showModal()
    dialog.scrollTop=0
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
  $('removePng').onclick=()=>{
    revision++
    draft.png=''
    draftImage=null
    draft.mode=$('logoMode').value='none'
    update()
  }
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
    validate(draft)
    title=draftTitle
    state=draft
    image=draftImage
    changed()
    dialog.close()
  }
  return {project,refresh,painter,decode,validate,settings:()=>structuredClone(state),
    title:()=>title,
    restore(value,img,format){
      state=value??defaults()
      // Alpha 2 used the slideshow position for both scenes.
      state.places.hall??=structuredClone(state.places.slides)
      title=format?structuredClone(format):EventTitle.defaults(eventName(),!value)
      image=img
      refresh()
    }}
}
