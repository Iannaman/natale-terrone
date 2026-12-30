import { StageGames } from './game-rules.js'
import { StageThemes } from './stage-themes.js'
/* One directory of the existing controls. The search box never owns event data. */
export const DirectorUI=(()=>{
 const $=id=>document.getElementById(id)
 const sections={
  desk:'Regia',studio:'Regia',guest:'Regia separata',settings:'Impostazioni',devices:'Dispositivi',intervals:'Foto e video',slides:'Slideshow',
  hall:'Giostra',timer:'Countdown',logo:'Grafica',nights:'Serate',album:'Album',roster:'Sorteggio'
 }
 // key, label, panel, exact target, synonyms
 const gameTerms=StageGames.ids.map(id=>[id,StageGames.get(id).name,StageGames.get(id).short].join(' ')).join(' ')
 const entries=[
 ['visibility','Giochi visibili in Scene','desk','visibility','abilita disabilita nascondi mostra elenco lista lupi lupus in tabula giochi tombola semplice smorfia napoletana immagini'],
 ['program','Scaletta e giochi','studio','show','giochi ordine scena domande podio arena '+gameTerms],
 ['steps','Ordine e durata dei passaggi','desk','steps','scaletta tempi intervallo modifica aggiungi duplica'],
 ['clubs','Personalizza squadre','desk','clubs','arena squadra nomi colori simboli'],
 ['cups','Tornei','desk','cups','arena torneo classifica premiazione'],
 ['audience','Pubblico e richieste musicali','desk','audience','live invitati reazioni brani voti posti stanza squadre'],
 ['phone','Collega telefono e anteprima','desk','phone','smartphone regia portatile dj qr telecomando monitor avvia wifi rete connessione'],
 ['diagnostics','Diagnostica e spazio disponibile','desk','diagnostics','memoria problemi errori rapporto'],
 ['destination','Cartella di salvataggio','desk','destination','salva file riprese destinazione disco download'],
 ['moment','Annuncio finale','timer','momentText','messaggio testo countdown sbusto'],
 ['snap','Scatta foto','studio','snap','scatto fotografia fotocamera webcam foto normale'],
 ['palco','Palco PiP · Meme, GIF e video','studio','palco','giostra ampolla cartella contenuti casuale categorie cerca formato riempi originale'],
 ['crowd','Crowd Control · Giochi EDM','studio','crowd','giostra star night mode torce flash mani bpm tempo pubblico casuale'],
 ['mixer','Mixer audio','studio','mixer','volume canali effetti musica replay ospite microfono dissolvenza silenzio'],
 ['scene','Scene · Catalogo e anteprima','studio','scene','transizioni in onda catalogo cambio scena tendina taglio buio proiezione'],
 ['guest','Live Guest · Ospite in diretta','guest','guest','whatsapp instagram meet zoom teams chiamata videochiamata scheda finestra ritaglio obs ospite remoto'],
 ['name','Nome della serata','settings','eventSuffix','rinomina evento titolo'],
 ['logo','Titolo e logo','logo','titleSelection','colore font immagine png marchio filigrana watermark carattere stile'],
 ['wishes','Auguri finali','settings','wishes','messaggio gran finale'],
 ['nights','Gestione serate e backup completo','nights','nightExport','salva turno duplicare ripristina importa esporta archivio'],
 ['folder','Ricollega cartella della serata','nights','reconnect','salvataggio directory live disco'],
 ['album','Album e riprese da recuperare','album','storageStats','scarica zip salva file foto video'],
 ['book','Partecipanti e presenze','roster','names','elenco nomi assenti invitati rubrica foto profilo'],
 ['json','Importa o esporta impostazioni','settings','exportAll','file json configurazione'],
 ['group','Foto di gruppo','settings','ride','slitta palline dimensioni'],
 ['mouse','Puntatore del mouse','settings','pointerOptions','cursore'],
 ['mode','Modalità di estrazione','settings','modeChoice','gioco sorteggio albero scuoti bottiglia pallina sorpresa'],
 ['show','Prove dello Show','settings','tasks','frasi esibizione palco'],
 ['limit','Soglia applausometro','settings','limit','sensibilità rumore microfono applausi'],
 ['karaoke','Karaoke tra i regali','settings','singEnabled','testo canzone lrc base sincronizzazione secondi'],
 ['shot','Suono della doppietta','settings','shotFile','effetto sparo audio'],
 ['jokes','Battute dello scoiattolo','settings','quips','frasi'],
 ['phrases','Commenti nel fumetto','settings','phrases','frasi testo'],
 ['cast','Personaggi a sorpresa','settings','cast','renna elfo babbo natale befana folletto'],
 ['extras','Ospiti personali','settings','extras','aggiungi personaggi immagini'],
 ['music','Musica di sottofondo','settings','track','volume mp3 riproduzione traccia audio'],
 ['gift','Audio del regalo','settings','song','musica festa fanfara brano'],
 ['sessionAV','Sessione webcam e microfono','devices','sessionStatus','autorizza autorizzazione permessi ingressi consenso serata prova salva scatto'],
 ['camera','Scelta e prova webcam','devices','cameraChoice','telecamera videocamera fotocamera dispositivo'],
 ['microphone','Scelta e prova microfono','devices','micChoice','ingresso audio'],
 ['quality','Qualità delle riprese','devices','quality','risoluzione webcam hd 1080p 720p video'],
 ['mirror','Anteprima a specchio','devices','mirror','webcam inverti'],
 ['gain','Sensibilità effetti','devices','gain','guadagno gain microfono'],
 ['fps','Prestazioni e limite FPS','devices','fps','velocità fluido economico bilanciato grafica 24 30 60 cpu gpu scatti rallentamenti'],
 ['awake','Mantieni lo schermo acceso','devices','awake','sospensione risparmio standby'],
 ['capture','Durata video','intervals','duration','tempo secondi registrazione clip lunghezza filmato'],
 ['rest','Pausa minima fra riprese','intervals','rest','intervallo secondi automatiche'],
 ['kiss','Kiss Cam automatica','intervals','hallKiss','automatico casuale frequenza automatismi attivare foto'],
 ['movie','Video casuali','intervals','autoMovie','automatico automatici frequenza riprese automatismi attivare'],
 ['hallDelay','Intervallo Kiss Cam','intervals','hallDelay','secondi foto frequenza'],
 ['movieDelay','Intervallo video','intervals','movieDelay','minuti frequenza'],
 ['gamesDelay','Intervallo sfide','intervals','gamesDelay','minuti frequenza'],
 ['games','Cam e sfide automatiche','intervals','autoGames','giochi rotazione intervallo automatismi freeze dance brindisi bacio vischio'],
 ['dance','Frasi Dance Cam','intervals','danceLines','sfide testo'],
 ['after','Frasi dopo la foto','intervals','afterLines','testo'],
 ['hold','Durata anteprima foto','intervals','holdPhoto','tempo secondi mostra scatto'],
 ['audio','Audio dei video','intervals','clipAudio','microfono registrazione suono'],
 ['roll','Scorrimento automatico foto','intervals','roll','slideshow rotazione'],
 ['photoSec','Preavviso foto','intervals','photoSec','countdown secondi attesa scatto kiss cam conto rovescia'],
 ['videoSec','Preavviso video','intervals','videoSec','countdown secondi avviso registrazione conto rovescia'],
 ['photoLines','Messaggi Kiss Cam','intervals','photoLines','frase fissa casuale countdown scritta testo preavviso'],
 ['videoLines','Messaggi di avviso video','intervals','videoLines','frase fissa casuale countdown scritta testo preavviso'],
 ['add','Nuovi scatti nello slideshow','intervals','addAlbum','aggiungi foto album'],
 ['beeps','Suono del countdown','intervals','beeps','bip audio'],
 ['decor','Effetti grafici delle attività','intervals','camDecor','webcam scenografia proiettore'],
 ['flash','Lampo allo scatto','intervals','snapLight','flash foto'],
 ['deadline','Data e ora dello sbusto','timer','deadline','orario timer'],
 ['alarmStyle','Effetto dello sbusto','timer','alarmStyle','luci visualizzatore'],
 ['timeSong','Audio dello sbusto','timer','timeSong','musica timer mp3'],
 ['flashDance','Strobo allo sbusto','timer','flashDance','luci lampo'],
 ['timer','Countdown per lo sbusto','timer','countEnabled','conto alla rovescia orario data ora scadenza timer musica audio effetto strobo luci'],
 ['placement','Posizione del titolo','logo','titlePlace','sposta titolo nome serata'],
 ['theme','Tema del titolo','logo','themeChoice','biscotto ghiaccio oro neon tramonto'],
 ['slideFrameStyle','Stile cornice Slideshow','slides','slideFrameStyle','pip picture in picture ampolla cinema istantanea arco dorato neon verticale minimal'],
 ['hallFrameStyle','Stile cornice Giostra','hall','hallFrameStyle','pip picture in picture ampolla cinema istantanea arco dorato neon verticale minimal'],
 ['slideOrb','Cornice dello Slideshow','slides','slideOrb','ampolla rettangolo nascondi mostra'],
 ['photos','Scegli foto dello slideshow','slides','folderBtn','sorgente foto cartella immagini album origine'],
 ['every','Intervallo fra le foto','slides','every','cambio slideshow secondi'],
 ['crop','Foto intere senza ritaglio','slides','wholePicture','zoom slideshow'],
 ['slideSize','Dimensione cornice Slideshow','slides','slideSize','dimensione foto'],
 ['hallSize','Dimensione cornice Giostra','hall','videoSize','dimensione video'],
 ['style','Visualizzatore della Giostra','hall','hallStyle','musica effetti luci colori'],
 ['orb','Cornice della Giostra','hall','orbEnabled','ampolla giostra mostra nascondi']
 ]
 // A single catalogue drives both browsing and search. Each key has one home.
 const groups=[
  ['capture','Foto e video','Kiss Cam, video e sfide',[
   ['Foto e Kiss Cam','kiss hallDelay photoSec photoLines after hold flash'],
   ['Registrazione video','movie movieDelay capture audio videoSec videoLines'],
   ['Cam e sfide','games gamesDelay dance'],
   ['Tutte le riprese','rest beeps decor']
  ]],
  ['display','Slideshow e Giostra','Foto, cornici ed effetti',[
   ['Foto in proiezione','photos every roll crop add'],
   ['Cornice dello Slideshow','slideOrb slideFrameStyle slideSize'],
   ['Giostra musicale','orb hallFrameStyle hallSize style'],
   ['Contenuti e pubblico','palco crowd guest']
  ]],
  ['devices','Audio e dispositivi','Musica, webcam e microfono',[
   ['Musica e volumi','mixer music gift shot'],
   ['Webcam e microfono','sessionAV camera microphone quality mirror gain'],
   ['Schermo e prestazioni','fps awake diagnostics']
  ]],
  ['branding','Titolo e grafica','Nome, logo e posizione',[
   ['Identità della serata','name logo'],
   ['Aspetto in proiezione','theme placement mouse']
  ]],
 ['program','Scaletta e giochi','Scene, squadre e tornei',[
   ['Programma della serata','scene program steps visibility'],
   ['Arena e partecipazione','clubs cups audience phone']
  ]],
  ['draw','Sorteggio','Partecipanti e regole',[
   ['Preparazione','book mode show limit'],
   ['Animazione','karaoke group cast extras jokes phrases'],
   ['Effetti del sorteggio','']
  ]],
  ['final','Countdown e finale','Orario, annuncio e musica',[
   ['Conto alla rovescia','timer deadline moment'],
   ['Suoni e luci','timeSong alarmStyle flashDance'],
   ['Chiusura','wishes']
  ]],
  ['event','Serata e file','Cartelle, album e backup',[
   ['Salvataggio delle riprese','destination album folder'],
   ['Archivio e trasferimento','nights json']
  ]]
 ]
 const paths=new Map()
 for(const [id,title,,rows] of groups)for(const [row,keys] of rows){
  for(const key of keys.split(' ').filter(Boolean))paths.set(key,{id,title,row})
 }
 function bindHub(box,index,reason,go,refresh){
  const doc=box.ownerDocument,hub=box.querySelector('[data-hub]')
  const toggle=box.querySelector('[data-config]'),privateDesk=!box.closest('dialog')
  const lookup=new Map(index.map(item=>[item.key,item]))
  const scroll=box.closest('dialog')||doc.scrollingElement
  const moved=[],links=[]
  let selected='capture',before=0,previous=null
  const make=(parent,tag,cls,label)=>{
   const node=doc.createElement(tag)
   if(cls)node.className=cls
   if(label)node.textContent=label
   if(tag==='button')node.type='button'
   parent.append(node)
   return node
  }
  hub.removeAttribute('data-options')
  hub.setAttribute(privateDesk?'data-quick':'data-options','')
  function borrow(node,place){
   if(!node)return
   const marker=doc.createComment('regia')
   node.replaceWith(marker)
   moved.push(()=>marker.replaceWith(node))
   place.append(node)
  }
  function restore(){
   while(moved.length)moved.pop()()
   links.length=0
  }
  function close(focusBack=true){
   if(hub.hidden)return
   restore()
   hub.replaceChildren()
   hub.hidden=true
   box.removeAttribute('data-configuring')
   toggle.setAttribute('aria-expanded','false')
   toggle.textContent='Impostazioni'
   refresh()
   if(focusBack){
    scroll.scrollTop=before
    const target=previous?.isConnected&&previous.getClientRects().length?previous:toggle
    target.focus({preventScroll:true})
   }
  }
  function sync(preparing){
   if(hub.hidden)return
   for(const [item,button,caption] of links){
    const why=reason(item,box)
    if(button.disabled!==!!why)button.disabled=!!why
    if(caption.textContent!==why)caption.textContent=why
   }
   const note=hub.querySelector('[data-auto-note]')
   if(note){
    const disabled=box.querySelector('[data-auto-id]').disabled
    const text=disabled?'Gli automatismi si attivano in Slideshow o Giostra, tra una ripresa e la successiva.':
     preparing?'Scegli gli automatismi per Slideshow e Giostra. Cambiare i tempi non avvia la webcam.':
     'Seleziona le attività automatiche. La pausa sospende le prossime riprese.'
    if(note.textContent!==text)note.textContent=text
   }
  }
  function render(id){
   restore()
   if(!privateDesk)borrow(box.querySelector('[data-act=settings]'),hub.querySelector('.optionFoot'))
   const group=groups.find(g=>g[0]===id)||groups[0]
   selected=group[0]
   const content=hub.querySelector('.optionBody')
   content.replaceChildren()
   for(const button of hub.querySelectorAll('[data-category]')){
    button.setAttribute('aria-pressed',String(button.dataset.category===selected))
   }
   make(content,'h3','optionTitle',group[1])
   if(selected==='program')box.renderGames(content)
   if(selected==='capture')make(content,'p','optionNote').dataset.autoNote=''
   if(selected==='program'&&!privateDesk)make(content,'p','optionNote','Telefono apre la regia privata. Per squadre, tornei e pubblico usa Separa regia.')
   for(const [title,keys] of group[3]){
    const items=keys?keys.split(' ').map(key=>lookup.get(key)).filter(Boolean):index.filter(i=>!paths.has(i.key)&&i.panel==='settings')
    if(!items.length)continue
    const card=make(content,'div','optionCard')
    make(card,'h4','',title)
    const fields=make(card,'div','optionFields')
    for(const item of items){
     if(item.key==='visibility')continue
     // Move the existing controls, preserving all listeners and the single source of truth.
     const field=box.querySelector('[data-fast="'+item.target+'"],[data-auto-id="'+item.target+'"]')
     if(field){
      borrow(field.closest('label'),fields)
      continue
     }
     const button=make(fields,'button','optionLink')
     button.dataset.option=item.key
     make(button,'span','',item.title)
     const caption=make(button,'small')
     links.push([item,button,caption])
     button.onclick=()=>go(item)
    }
   }
   refresh()
  }
  function open(id,trigger=toggle){
   if(hub.hidden){
    before=scroll.scrollTop
    previous=trigger
    hub.hidden=false
    box.setAttribute('data-configuring','')
    toggle.setAttribute('aria-expanded','true')
    toggle.textContent='← Torna alla regia'
    const side=make(hub,'div','optionSide')
    make(side,'h3','','Impostazioni')
    const list=make(side,'div','optionMenu')
    list.setAttribute('role','group');list.setAttribute('aria-label','Categorie delle impostazioni')
    for(const [key,title,description] of groups){
     const button=make(list,'button')
     button.dataset.category=key
     make(button,'span','',title)
     make(button,'small','',description)
     button.onclick=()=>{render(key);hub.scrollIntoView({block:'start'})}
    }
    make(hub,'div','optionBody')
    const bottom=make(hub,'div','optionFoot')
    if(privateDesk)make(bottom,'p','','Le voci “Finestra principale” si modificano a proiezione ferma. Chiudi la regia separata e premi R sul PC.')
    make(bottom,'button','','Torna alla regia').onclick=()=>close()
   }
   render(id||selected)
   hub.focus({preventScroll:true})
   hub.scrollIntoView({block:'start'})
  }
  box.openOptions=open
  box.closeOptions=close
  box.syncOptions=sync
  toggle.onclick=()=>hub.hidden?open():close()
  for(const button of box.querySelectorAll('[data-group-link]')){
   button.onclick=()=>open(button.dataset.groupLink,button)
  }
  // The detached window imports the original console. Restore borrowed nodes before cloning.
  for(const button of box.querySelectorAll('[data-act=pop],[data-guest-pop],[data-mobile],[data-audience],[data-guest-open],[data-keys],[data-layout],[data-jump],[data-return],[data-free]')){
   button.addEventListener('click',()=>close(false),true)
  }
 }
 const shortcuts=[['R','Regia'],['T','Torna al sorteggio'],['⇧ C / V / D','Auto Kiss / Video / Sfide'],['Alt + 0','Disattiva automatismi'],['Alt + 1–4','Star / Mani / Destra e sinistra / Night'],['Alt + 5–8','Battimani / Ola / Freeze / Cuore'],['Alt + J','Palco PiP casuale'],['Alt + K','Gioco Crowd Control'],['Esc','Ferma Palco o gioco'],['Alt + U','Silenzio StageBrio'],['Alt + B','Buio, silenzio e stop ospite'],['Alt + L','Live Guest'],['Alt + Invio','Vai in onda dalla regia'],['Esc','Fuori onda'],['Alt + X','Disconnetti ospite'],['Alt + O','Formato in anteprima'],['Alt + M','Audio ospite acquisito'],['/','Cerca opzioni'],['?','Guida tasti'],['H','Nascondi comandi'],['F','Schermo intero'],['M','Musica'],['S','Slideshow'],['G','Giostra'],['C','Kiss Cam'],['P','Scatta foto'],['V','Video'],['D','Dance Cam'],['+ / −','Dimensione cornice'],['Spazio','Avanza nel gioco'],['Esc','Chiudi o interrompi']]
 const clean=s=>s.toLocaleLowerCase('it').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
 const directory=()=>[...entries,...Array.from($('opts').querySelectorAll('input'),el=>['effect-'+el.id,el.parentElement.textContent,'settings',el.id,'sorteggio effetti'])].map(([key,title,panel,target,hints])=>({
  key,title,panel,target,category:paths.get(key)?.id,area:paths.get(key)?.title|| (key.startsWith('effect-')?'Sorteggio':sections[panel]),terms:clean([title,sections[panel],hints].join(' '))
 }))
 function bind(root,{reason,route,refresh}){
  const doc=root.ownerDocument,host=root.querySelector('[data-find]')
  host.innerHTML='<input type="search" autocomplete="off" aria-label="Cerca opzioni" placeholder="Cerca opzioni  /"><div class="matches" hidden></div>'
  const input=host.firstElementChild,menu=host.lastElementChild
  const classic=document.documentElement.dataset.eventRule==='chain'
  const hidden=['group','karaoke','shot','jokes','phrases','cast','extras','gift',...StageThemes.disabled]
  const index=classic?directory():directory().filter(item=>!hidden.includes(item.key)&&!StageThemes.disabled.includes(item.target)).map(item=>({
   ...item,title:item.title.replaceAll('dello sbusto','del finale').replaceAll('allo sbusto','al finale').replaceAll('per lo sbusto','per il finale'),
   terms:item.terms.replaceAll('sbusto','finale')
  }))
  if(root.querySelector('[data-hub]'))bindHub(root,index,reason,go,refresh)
  function clear(){menu.hidden=true;input.value='';menu.replaceChildren()}
  function go(item){
   if(!item||reason(item,root)){refresh?.();return show()}
   clear();input.blur()
   if(root.hasAttribute('data-configuring')&&item.category){
    const inline=root.querySelector('[data-fast="'+item.target+'"],[data-auto-id="'+item.target+'"]')
    if(inline){root.openOptions(item.category);focus(inline);return}
   }
   route(item,root)
  }
  function show(){
   menu.replaceChildren()
   const query=clean(input.value)
   if(!query){menu.hidden=true;return}
   const words=query.split(' ')
   const found=index.filter(i=>words.every(w=>i.terms.includes(w)))
   const score=i=>(reason(i,root)?0:8)+(i.terms.startsWith(query)?4:0)+(clean(i.title).includes(query)?2:0)
   found.sort((a,b)=>score(b)-score(a))
   for(const item of found){
    const button=doc.createElement('button'),path=doc.createElement('span')
    const unavailable=reason(item,root)
    button.type='button';button.textContent=item.title;button.disabled=!!unavailable
    path.textContent=[item.area,unavailable].filter(Boolean).join(' · ')
    button.append(path);button.onclick=()=>go(item)
    menu.append(button)
   }
   if(!found.length)menu.textContent='Nessun risultato. Prova “audio”, “durata” o “logo”.'
   menu.hidden=false
  }
  input.oninput=show
  input.onfocus=show
  host.onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();clear();input.blur();return}
   const buttons=[...menu.querySelectorAll('button:enabled')]
   if(e.key==='Enter'&&e.target===input){e.preventDefault();buttons[0]?.click()}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault()
    const i=buttons.indexOf(e.target)
    if(e.key==='ArrowDown')buttons[i+1]?.focus()
    else if(i<1)input.focus()
    else buttons[i-1].focus()
   }
  }
  host.onfocusout=e=>{if(!host.contains(e.relatedTarget))menu.hidden=true}
  root.closest('dialog')?.addEventListener('close',clear)
  for(const btn of root.querySelectorAll('[data-route]')){
   const item=index.find(i=>i.key===btn.dataset.route)
   if(!item&&hidden.includes(btn.dataset.route)){btn.hidden=true;continue}
   btn.onclick=()=>go(item)
  }
  const help=root.querySelector('[data-keys]')
  if(help){
   const list=root.querySelector('[data-cheats]')
   list.replaceChildren()
   for(const [key,text] of shortcuts){
    const span=doc.createElement('span'),kbd=doc.createElement('kbd')
    kbd.textContent=key;span.append(kbd,text);list.append(span)
   }
   help.onclick=()=>{list.hidden=!list.hidden;help.setAttribute('aria-expanded',String(!list.hidden));if(!list.hidden)list.scrollIntoView({block:'nearest'})}
  }
 }
 function focus(el){
  if(!el)return
  for(let parent=el.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true
  if(!el.matches('button,input,textarea,select,a'))el.tabIndex=-1
  if(el.disabled){
   const label=el.closest('label')
   if(label){label.tabIndex=-1;el=label}
  }
  el.focus({preventScroll:true})
  el.scrollIntoView({block:'center'})
  el.classList.add('jumpMark')
  setTimeout(()=>el.classList.remove('jumpMark'),1900)
 }
 return {bind,focus}
})()
