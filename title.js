// The event name belongs to the session. Store only its formatting and visibility.
// Offsets match HTML input selections (UTF-16), expanded to grapheme boundaries.
window.EventTitle = (() => {
  const fonts = {
    elegant:['Elegante','Georgia, serif','italic 700'],
    roman:['Classico','"Times New Roman", serif','700'],
    bold:['Moderno','Arial, sans-serif','900'],
    round:['Arrotondato','"Trebuchet MS", sans-serif','italic 700'],
    script:['Corsivo','"Segoe Script", "Brush Script MT", cursive','italic 700'],
    mono:['Monospazio','"Courier New", monospace','700']
  }
  const themes={custom:'Personalizzato',cookie:'Biscotto natalizio',ice:'Ghiaccio',gold:'Oro da gala',laser:'Neon rosa',sun:'Tramonto'}
  const palette={cookie:['#fff4c4','#d82632','#65200b'],ice:['#ffffff','#67ddff','#084c83'],
    gold:['#fff6b8','#d58316','#5d2906'],laser:['#ffe6ff','#ff53dd','#8f0a89'],sun:['#ffda78','#ff506a','#611040']}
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
    const inherit=v.styles[from]??v.styles[from-1]??null
    v.styles.splice(from,to-from,...Array(count).fill(inherit))
    v.name=name
  }
  function styleAt(v,i){
    return v.styles[i]??{font:'elegant',color:v.name.startsWith('Natale ')&&i<7?'#ffffff':'#ffda8b'}
  }
  function runs(v,tail=''){
    const result=[]
    for(const {index,segment} of chars(v.name)){
      const style=styleAt(v,index), last=result.at(-1)
      if(last&&last.font===style.font&&last.color===style.color)last.text+=segment
      else result.push({...style,text:segment})
    }
    if(tail)result.push({text:tail,font:'elegant',color:'#ffeab3'})
    return result
  }
  function paint(node,v,tail=''){
    node.replaceChildren()
    const colors=palette[v.theme]
    if(colors){
      const [a,b,c]=colors
      const el=document.createElement('span')
      el.textContent=v.name+tail
      el.style.cssText='font:900 1em Georgia,serif;text-shadow:none;background:'+
       (v.theme==='cookie'?'repeating-linear-gradient(120deg,'+a+' 0 .11em,'+b+' .11em .22em)':'linear-gradient('+a+' 20%,'+b+' 72%,'+a+')')+
       ';background-clip:text;color:transparent;-webkit-text-stroke:.035em '+c+';filter:drop-shadow(0 .035em .025em '+c+')'
      node.append(el);return
    }
    for(const run of runs(v,tail)){
      const el=document.createElement('span')
      const [,family,weight]=fonts[run.font]
      el.style.font=weight+' 1em '+family
      el.style.color=run.color
      el.textContent=run.text
      node.append(el)
    }
  }
  function measure(v,tail=''){
    const c=document.createElement('canvas'), ctx=c.getContext('2d')
    const pieces=palette[v.theme]?[{font:'roman',text:v.name+tail}]:runs(v,tail)
    let width=0
    for(const part of pieces){
      const [,family,weight]=fonts[part.font]
      part.css=palette[v.theme]?'900 100px Georgia,serif':weight+' 100px '+family
      ctx.font=part.css
      part.x=width
      width+=ctx.measureText(part.text).width
    }
    return {c,ctx,pieces,width}
  }
  function art(v,tail=''){
    const {c,ctx,pieces,width}=measure(v,tail)
    const scale=Math.min(1.6,4096/(width+60))
    c.width=Math.ceil((width+60)*scale)
    c.height=Math.ceil(172*scale)
    ctx.scale(scale,scale)
    ctx.lineJoin='round'
    ctx.lineWidth=7
    ctx.strokeStyle='#071329de'
    let fill
    if(palette[v.theme]){
      const [a,b,c]=palette[v.theme]
      ctx.strokeStyle=c
      if(v.theme==='cookie'){
        const tile=document.createElement('canvas');tile.width=tile.height=32
        const pen=tile.getContext('2d');pen.fillStyle=a;pen.fillRect(0,0,32,32)
        pen.strokeStyle=b;pen.lineWidth=11
        for(const x of [-32,0,32]){pen.beginPath();pen.moveTo(x,32);pen.lineTo(x+32,0);pen.stroke()}
        fill=ctx.createPattern(tile,'repeat')
      }else{
        fill=ctx.createLinearGradient(0,30,0,130)
        fill.addColorStop(0,a);fill.addColorStop(.72,b);fill.addColorStop(1,a)
      }
    }
    for(const stroke of [true,false])for(const part of pieces){
      ctx.font=part.css
      ctx.fillStyle=fill||part.color
      ctx[stroke?'strokeText':'fillText'](part.text,part.x+30,117)
    }
    return c
  }
  function editor(change){
    const $=id=>document.getElementById(id)
    const input=$('titleSelection'),font=$('titleFont'),color=$('titleColor')
    let draft
    const theme=$('themeChoice')
    options(theme,themes)
    theme.onchange=()=>{draft.theme=theme.value;paint($('titleSample'),draft);change()}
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
      font.value=style.font
      color.value=style.color
      $('titleScope').textContent=b-a===input.value.length?'Tutto il nome':'«'+input.value.slice(a,b)+'»'
    }
    input.onselect=input.onkeyup=input.onpointerup=sync
    function apply(patch){
      draft.theme=theme.value='custom'
      const [a,b]=range()
      for(let i=a;i<b;i++)draft.styles[i]=patch?{...styleAt(draft,i),...patch}:null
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
      theme.value=draft.theme||'custom'
      input.value=draft.name
      input.setSelectionRange(0,0)
      paint($('titleSample'),draft)
      sync()
    }
  }
  return {themes,positions,position,place,options,defaults,validate,rename,paint,measure,art,editor}
})()
