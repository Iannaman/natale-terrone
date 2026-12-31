import { EventTitle } from './title.js'
import { Gingerbread } from './gingerbread.js'
import { StageBrio } from './stagebrio.js'
import { createLogoEditor } from './logo.js'
import { $ } from './stage-tools.js'

// Keep the decoded image only until the initial restore.
export async function createEventBrand(night,host){
 const eventYear=()=>night.nt.row.day.slice(0,4)
 const yearSuffix=(separator=' ')=>/(^|\D)(19|20)\d{2}(?!\d)/.test(eventName)?'':separator+eventYear()

 const eventKey='nt-event-name',suffix=$('eventSuffix'),cookieArt=Gingerbread.original
 let eventName='Natale Terrone',fileLabel='Natale-Terrone',logoCanvas
 function sweetMark(name,withYear=true){
  return Gingerbread.art(withYear?name+yearSuffix():name)
 }
 const branding=createLogoEditor({
  resources:host.resources,
  eventName:()=>eventName,yearSuffix,
  changed:()=>{showBrand();night.nt.dirty();night.nt.flush().catch(()=>{})},
  cookie:(name,auto)=>{
   if(!auto)return sweetMark(name,false)
   if(logoCanvas)return logoCanvas
   if(night.classic&&name==='Natale Terrone'&&eventYear()==='2026'&&cookieArt.naturalWidth)return cookieArt
   return sweetMark(name)
  }
 })
 let storedLogo,logoFailure
 if(night.nt.row.settings?.logo?.png){
  try{storedLogo=await branding.decode(night.nt.row.settings.logo)}catch(error){logoFailure=error}
 }
 function showBrand(){
  const title=$('cookieTitle'),base=night.classic&&eventName==='Natale Terrone'&&eventYear()==='2026',christmas=night.classic&&eventName.startsWith('Natale ')
  const stamp=night.nt.row.day.split('-').reverse().join(' · ')
  document.documentElement.style.setProperty('--night-stamp','"✦  '+stamp+'  ✦"')
  document.title=eventName+' · StageBrio '+StageBrio.label
  fileLabel=eventName.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'Evento'
  const style=branding.title()
  EventTitle.rename(style,eventName)
  for(const [id,prop,tail] of [['plinth','--plinthTitle',''],['orbBase','--orbTitle',yearSuffix()]]){
   EventTitle.paint($(id),style,tail)
   const {width}=EventTitle.measure(style,tail)
   $(id).style.setProperty(prop,Math.min(9.4,7100/width)+'cqw')
  }
  $('timeUp').querySelector('small').textContent=eventName+yearSuffix(' · ')
  title.setAttribute('aria-label',eventName+yearSuffix())
  logoCanvas=base||!night.classic?null:sweetMark(eventName)
  title.replaceChildren()
  title.style.backgroundImage=base?'':'none'
  if(style.theme!=='cookie'&&!EventTitle.legacy(style)){
   title.style.backgroundImage='none'
   const art=EventTitle.art(style,yearSuffix())
   art.className='styledTitle'
   title.append(art)
  }else if(!base)title.append(logoCanvas||sweetMark(eventName))
  if(host.phase==='home'&&$('head').querySelector('h1')){
   EventTitle.paint($('head').querySelector('h1'),style)
   $('head').querySelector('small').textContent=night.theme.caption
   $('head').querySelector('small').hidden=night.classic&&!christmas
   fitEventName()
  }
  branding.refresh()
 }
 const legacyName=night.nt.memory.getItem(eventKey)
 suffix.value=legacyName?'Natale '+legacyName:night.nt.row.title
 let previousName=night.nt.row.title,previousStyles
 $('resetBrand').disabled=true
 function renameEvent(){
  eventName=suffix.value.trim()||previousName
  night.nt.row.title=eventName
  $('nightHome').title=eventName+' · Gestisci serate'
  night.nt.dirty()
  showBrand()
 }
 suffix.onfocus=()=>{
  previousName=night.nt.row.title
  const {styles,overrides}=branding.title()
  previousStyles=structuredClone({styles,overrides})
  $('resetBrand').disabled=false
 }
 suffix.oninput=renameEvent
 suffix.onchange=()=>{renameEvent();suffix.value=eventName}
 $('resetBrand').onclick=()=>{
  suffix.value=previousName
  Object.assign(branding.title(),{name:previousName,...previousStyles})
  renameEvent()
  $('resetBrand').disabled=true
 }
 cookieArt.onload=showBrand
 renameEvent()
 function fitEventName(){
  const h=$('head').querySelector('h1')
  if(host.phase!=='home'||!h)return
  const length=EventTitle.measure(branding.title()).width
  const margin=innerWidth>innerHeight?Math.max($('homeModes').getBoundingClientRect().right,innerWidth-document.querySelector('nav').getBoundingClientRect().left)+20:innerWidth*.035
  const maxWidth=Math.max(innerWidth*.36,innerWidth-2*margin)
  h.style.fontSize=Math.min(innerHeight*.094,innerWidth*.1,maxWidth*98/length)+'px'
 }
 host.resources.listen(window,'resize',fitEventName)

 return Object.freeze({
  branding, cookieArt, renameEvent, showBrand, suffix, yearSuffix,
  get eventName(){return eventName},
  get fileLabel(){return fileLabel},
  get logoFailure(){return logoFailure},
  restoreName(value){eventName=value.trim()||night.nt.row.title},
  takeLogo(){const image=storedLogo;storedLogo=null;return image}
 })
}
