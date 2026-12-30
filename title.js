import { Gingerbread } from './gingerbread.js'

// The event name belongs to the session. Store only its formatting and visibility.
// Offsets match HTML input selections (UTF-16), expanded to grapheme boundaries.
export const EventTitle = (() => {
  const fonts = {
    elegant:['Elegante','Georgia, serif','italic 700'],
    roman:['Classico','"Times New Roman", serif','700'],
    bold:['Moderno','Arial, sans-serif','900'],
    round:['Arrotondato','"Trebuchet MS", sans-serif','italic 700'],
    script:['Corsivo','"Segoe Script", "Brush Script MT", cursive','italic 700'],
    mono:['Monospazio','"Courier New", monospace','700']
  }
  const themes={custom:'Personalizzato',cookie:'Biscotto natalizio',ice:'Ghiaccio',gold:'Oro da gala',laser:'Neon rosa',sun:'Tramonto'}
  const palette={ice:['#ffffff','#67ddff','#084c83'],
    gold:['#fff6b8','#d58316','#5d2906'],laser:['#ffe6ff','#ff53dd','#8f0a89'],sun:['#ffda78','#ff506a','#611040']}
  // Legacy, unstyled Christmas events use the historic JPEG stamp by default.
  // Keep that automatic mode distinct from the explicit Custom selection.
  const legacy=v=>!v.theme&&document.documentElement.dataset.eventRule==='chain'&&
    /^Natale\s/i.test(v.name)&&!v.styles.some(Boolean)
  function syncTheme(select,v){
    let auto=select.querySelector('option[value="auto"]')
    if(legacy(v)){
      if(!auto){auto=new Option('Originale · foto a biscotto','auto');auto.disabled=true;select.add(auto,0)}
      if(select.value!=='auto')select.value='auto'
    }else{
      auto?.remove()
      const key=v.theme||'custom'
      if(select.value!==key)select.value=key
    }
  }
  const positions={auto:'Base ampolla / sotto',top:'In alto',center:'Al centro',bottom:'In basso',free:'Libera'}
  function position(v,key){return v.layout?.[key]||{mode:'auto',x:50,y:97,size:45}}
  function place(v,key,mode){
    const value={...position(v,key),mode}
    if(mode!=='free')Object.assign(value,{x:50,y:({top:3,center:50})[mode]??97})
    v.layout??={};v.layout[key]=value
    return value
  }
  function options(select,map){
    select.replaceChildren();for(const [key,text] of Object.entries(map))select.add(new Option(text,key))
  }
  const segmenter = new Intl.Segmenter('it',{granularity:'grapheme'})
  const chars = text => Array.from(segmenter.segment(text))
  const defaults = (name,photo=true) => ({
    name, styles:Array(name.length).fill(null),
    visible:{slides:true,hall:true,kiss:false,activities:false,photo,video:false}
  })
  function validate(v){
    if(v===undefined)return
    if(v?.theme!==undefined&&(typeof v.theme!=='string'||!Object.hasOwn(themes,v.theme)))throw Error('Tema non valido.')
    if(v?.overrides!==undefined){
      if(!v.overrides||typeof v.overrides!=='object'||Array.isArray(v.overrides))throw Error('Stili del tema non validi.')
      for(const [key,items] of Object.entries(v.overrides)){
        if(!Object.hasOwn(palette,key)||!Array.isArray(items)||items.length!==v.name?.length||
          items.some(s=>s!==null&&(!s||typeof s!=='object'||Array.isArray(s)||
            Object.keys(s).some(k=>k!=='font'&&k!=='color')||
            (s.font!==undefined&&(typeof s.font!=='string'||!Object.hasOwn(fonts,s.font)))||
            (s.color!==undefined&&(typeof s.color!=='string'||!/^#[0-9a-f]{6}$/i.test(s.color))))))
          throw Error('Stili del tema non validi.')
      }
    }
    if(v?.layout!==undefined){
      if(!v.layout||typeof v.layout!=='object'||Array.isArray(v.layout))throw Error('Posizione non valida.')
      for(const [key,p] of Object.entries(v.layout))if(!['slides','hall'].includes(key)||!p||typeof p.mode!=='string'||!Object.hasOwn(positions,p.mode)||
        ![p.x,p.y,p.size].every(x=>Number.isFinite(x)&&x>=0&&x<=100)||p.size<5||p.size>90)throw Error('Posizione non valida.')
    }
    if(!v || typeof v.name!=='string' || v.name.length>80 ||
       !Array.isArray(v.styles) || v.styles.length!==v.name.length ||
       v.styles.some(s=>s!==null&&(!Object.hasOwn(fonts,s.font)||typeof s.font!=='string'||
         typeof s.color!=='string'||!/^#[0-9a-f]{6}$/i.test(s.color))) ||
       Object.keys(defaults('').visible).some(k=>typeof v.visible?.[k]!=='boolean'))
      throw Error('Stile del titolo non valido.')
  }
  function rename(v,name){
    if(v.name===name)return
    // Keep unchanged parts, including styles on the suffix after an insertion.
    const a=chars(v.name), b=chars(name)
    let i=0,j=0
    while(i<a.length&&i<b.length&&a[i].segment===b[i].segment)i++
    while(j<a.length-i&&j<b.length-i&&a.at(-j-1).segment===b.at(-j-1).segment)j++
    const from=a[i]?.index??v.name.length
    const to=a[a.length-j]?.index??v.name.length
    const count=(b[b.length-j]?.index??name.length)-from
    for(const items of [v.styles,...Object.values(v.overrides||{})]){
      const inherit=items[from]??items[from-1]??null
      items.splice(from,to-from,...Array(count).fill(inherit))
    }
    v.name=name
  }
  // Each preset owns only the overrides made while editing that preset.
  // Missing properties inherit the typeface and gradient of the preset.
  function styleAt(v,i){
    if(palette[v.theme])return v.overrides?.[v.theme]?.[i]||{}
    return v.styles[i]??{font:'elegant',color:v.name.startsWith('Natale ')&&i<7?'#ffffff':'#ffda8b'}
  }
  function runs(v,tail=''){
    const result=[]
    for(const {index,segment} of chars(v.name)){
      const style=styleAt(v,index), last=result.at(-1)
      if(last&&last.font===style.font&&last.color===style.color)last.text+=segment
      else result.push({...style,text:segment})
    }
    if(tail){
      const last=result.at(-1)
      if(last&&(palette[v.theme]||v.styles.some(Boolean)))last.text+=tail
      else result.push({text:tail,font:'elegant',color:'#ffeab3'})
    }
    return result
  }
  function typeface(id,size){
    if(!id)return '900 '+size+' Georgia,serif'
    const [,family,weight]=fonts[id]
    return weight+' '+size+' '+family
  }
  function paint(node,v,tail=''){
    node.replaceChildren()
    if(v.theme==='cookie'){
      const label=v.name+tail,stamp=Gingerbread.art(label)
      stamp.className='biscotto';stamp.setAttribute('role','img');stamp.setAttribute('aria-label',label)
      node.append(stamp);return
    }
    const colors=palette[v.theme]
    for(const run of runs(v,tail)){
      const el=document.createElement('span')
      el.style.font=typeface(run.font,'1em')
      if(colors){
        const [a,b,c]=colors
        el.style.textShadow='none'
        el.style.webkitTextStroke='.035em '+c
        el.style.filter='drop-shadow(0 .035em .025em '+c+')'
        if(!run.color){
          el.style.backgroundImage='linear-gradient('+a+' 20%,'+b+' 72%,'+a+')'
          el.style.backgroundClip='text'
        }
      }
      el.style.color=run.color||'transparent'
      el.textContent=run.text
      node.append(el)
    }
  }
  function measure(v,tail=''){
    const c=document.createElement('canvas'), ctx=c.getContext('2d')
    const pieces=runs(v,tail)
    let width=0,left=0,right=0,ascent=87,descent=25
    for(const part of pieces){
      part.css=typeface(part.font,'100px')
      ctx.font=part.css
      part.x=width
      const metrics=ctx.measureText(part.text)
      left=Math.min(left,width-metrics.actualBoundingBoxLeft)
      right=Math.max(right,width+metrics.actualBoundingBoxRight)
      ascent=Math.max(ascent,metrics.actualBoundingBoxAscent)
      descent=Math.max(descent,metrics.actualBoundingBoxDescent)
      width+=metrics.width
    }
    return {c,ctx,pieces,width:Math.max(right,width)-left,left,ascent,descent}
  }
  function art(v,tail=''){
    if(v.theme==='cookie')return Gingerbread.art(v.name+tail)
    const {c,ctx,pieces,width,left,ascent,descent}=measure(v,tail)
    const scale=Math.min(1.6,4096/(width+60))
    c.width=Math.ceil((width+60)*scale)
    c.height=Math.ceil((ascent+descent+60)*scale)
    ctx.scale(scale,scale)
    ctx.lineJoin='round'
    ctx.lineWidth=7
    ctx.strokeStyle='#071329de'
    let fill
    if(palette[v.theme]){
      const [a,b,c]=palette[v.theme]
      ctx.strokeStyle=c
      fill=ctx.createLinearGradient(0,30,0,130)
      fill.addColorStop(0,a);fill.addColorStop(.72,b);fill.addColorStop(1,a)
    }
    for(const stroke of [true,false])for(const part of pieces){
      ctx.font=part.css
      ctx.fillStyle=part.color||fill
      ctx[stroke?'strokeText':'fillText'](part.text,part.x+30-left,ascent+30)
    }
    return c
  }
  function editor(change){
    const $=id=>document.getElementById(id)
    const input=$('titleSelection'),font=$('titleFont'),color=$('titleColor')
    let draft
    const theme=$('themeChoice')
    options(theme,themes)
    theme.onchange=()=>{
      draft.theme=theme.value
      syncTheme(theme,draft)
      paint($('titleSample'),draft);sync();change()
    }
    const placeholder=new Option('Stile del tema','')
    placeholder.disabled=true
    font.add(placeholder)
    for(const [id,[label]] of Object.entries(fonts))font.add(new Option(label,id))
    function range(){
      const start=input.selectionStart,end=input.selectionEnd
      if(start===end)return [0,input.value.length]
      const letters=chars(input.value)
      return [letters.findLast(c=>c.index<=start)?.index??0,letters.find(c=>c.index>=end)?.index??input.value.length]
    }
    function sync(){
      if(!draft)return
      const [a,b]=range(),style=styleAt(draft,a)
      const fixed=draft.theme==='cookie'
      font.disabled=color.disabled=$('titleReset').disabled=fixed
      const mixed=key=>draft.styles.slice(a,b).some((_,i)=>styleAt(draft,a+i)[key]!==style[key])
      const mixedFont=mixed('font'),mixedColor=mixed('color')
      placeholder.textContent=fixed?'Grafica fissa':mixedFont?'Più caratteri':'Stile del tema'
      font.value=fixed||mixedFont?'':style.font||''
      color.value=style.color||palette[draft.theme]?.[0]||'#ffffff'
      $('titleScope').textContent=b-a===input.value.length?'Tutto il nome':'«'+input.value.slice(a,b)+'»'
      $('titleStyleHint').textContent=fixed?'Biscotto è una grafica fissa. Scegli un tema di testo per modificare carattere e colore.':
        (mixedColor?'Più colori nella selezione. ':!style.color?'Colore del tema. ':'')+
        (legacy(draft)?'Modifica il testo per sostituire il timbro storico.':'Le modifiche restano associate a questo tema.')
    }
    input.onselect=input.onkeyup=input.onpointerup=sync
    function apply(patch){
      if(draft.theme==='cookie')return
      const [a,b]=range()
      let items=draft.styles
      if(palette[draft.theme]){
        draft.overrides??={}
        items=draft.overrides[draft.theme]??=Array(draft.name.length).fill(null)
      }else draft.theme='custom'
      for(let i=a;i<b;i++)items[i]=patch?{...styleAt(draft,i),...patch}:null
      syncTheme(theme,draft)
      paint($('titleSample'),draft)
      sync()
      change()
    }
    font.onchange=()=>apply({font:font.value})
    color.oninput=()=>apply({color:color.value})
    $('titleReset').onclick=()=>apply(null)
    $('titleAll').onclick=()=>{input.focus();input.select();sync()}
    return value=>{
      draft=value
      syncTheme(theme,draft)
      input.value=draft.name
      input.setSelectionRange(0,0)
      paint($('titleSample'),draft)
      sync()
    }
  }
  return {themes,legacy,syncTheme,positions,position,place,options,defaults,validate,rename,paint,measure,art,editor}
})()
