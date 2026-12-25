/* One directory of the existing controls. The search box never owns event data. */
window.DirectorUI=(()=>{
 const $=id=>document.getElementById(id)
 const sections={
  studio:'Regia',guest:'Regia separata',settings:'Impostazioni',devices:'Dispositivi',intervals:'Foto e video',slides:'Slideshow',
  hall:'Giostra',timer:'Countdown',logo:'Grafica',nights:'Serate',album:'Album',roster:'Sorteggio'
 }
 // key, label, panel, exact target, synonyms
 const entries=[
 ['program','Scaletta e giochi','studio','show','quiz giochi voto mimo ordine scena domande podio'],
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
 ['fps','Prestazioni e limite FPS','devices','fps','velocità fluido economico bilanciato grafica 24 30 60 cpu gpu'],
 ['awake','Mantieni lo schermo acceso','devices','awake','sospensione risparmio standby'],
 ['capture','Durata video','intervals','duration','tempo secondi registrazione clip'],
 ['rest','Pausa minima fra riprese','intervals','rest','intervallo secondi automatiche'],
 ['kiss','Kiss Cam e intervallo foto','intervals','hallKiss','automatico casuale frequenza'],
 ['movie','Video casuali e intervallo','intervals','autoMovie','automatico frequenza riprese'],
 ['hallDelay','Intervallo Kiss Cam','intervals','hallDelay','secondi foto frequenza'],
 ['movieDelay','Intervallo video','intervals','movieDelay','minuti frequenza'],
 ['gamesDelay','Intervallo sfide','intervals','gamesDelay','minuti frequenza'],
 ['games','Cam e sfide automatiche','intervals','autoGames','giochi rotazione intervallo freeze dance brindisi bacio vischio'],
 ['dance','Frasi Dance Cam','intervals','danceLines','sfide testo'],
 ['after','Frasi dopo la foto','intervals','afterLines','testo'],
 ['hold','Durata anteprima foto','intervals','holdPhoto','tempo secondi mostra scatto'],
 ['audio','Audio dei video','intervals','clipAudio','microfono registrazione suono'],
 ['roll','Scorrimento automatico foto','intervals','roll','slideshow rotazione'],
 ['photoSec','Countdown foto','intervals','photoSec','secondi attesa scatto'],
 ['videoSec','Countdown video','intervals','videoSec','secondi avviso registrazione'],
 ['photoLines','Messaggi Kiss Cam','intervals','photoLines','frase fissa casuale countdown'],
 ['videoLines','Messaggi di avviso video','intervals','videoLines','frase fissa casuale countdown'],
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
 const shortcuts=[['R','Regia'],['T','Torna al sorteggio'],['⇧ C / V / D','Auto Kiss / Video / Sfide'],['Alt + 0','Disattiva automatismi'],['Alt + 1–4','Star / Mani / Destra e sinistra / Night'],['Alt + 5–8','Battimani / Ola / Freeze / Cuore'],['Alt + J','Palco PiP casuale'],['Alt + K','Gioco Crowd Control'],['Esc','Ferma Palco o gioco'],['Alt + U','Silenzio StageBrio'],['Alt + B','Buio, silenzio e stop ospite'],['Alt + L','Live Guest'],['Alt + Invio','Vai in onda dalla regia'],['Esc','Fuori onda'],['Alt + X','Disconnetti ospite'],['Alt + O','Formato in anteprima'],['Alt + M','Audio ospite acquisito'],['/','Cerca opzioni'],['?','Guida tasti'],['H','Nascondi comandi'],['F','Schermo intero'],['M','Musica'],['S','Slideshow'],['G','Giostra'],['C','Kiss Cam'],['P','Scatta foto'],['V','Video'],['D','Dance Cam'],['+ / −','Dimensione cornice'],['Spazio','Avanza nel gioco'],['Esc','Chiudi o interrompi']]
 const clean=s=>s.toLocaleLowerCase('it').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
 const directory=()=>[...entries,...Array.from($('opts').querySelectorAll('input'),el=>[el.id,el.parentElement.textContent,'settings',el.id,'sorteggio effetti'])].map(([key,title,panel,target,hints])=>({
  key,title,panel,target,area:sections[panel],terms:clean([title,sections[panel],hints].join(' '))
 }))
 function bind(root,{reason,route}){
  const doc=root.ownerDocument,host=root.querySelector('[data-find]')
  host.innerHTML='<input type="search" autocomplete="off" aria-label="Cerca opzioni" placeholder="Cerca opzioni  /"><div class="matches" hidden></div>'
  const input=host.firstElementChild,menu=host.lastElementChild
  const classic=document.documentElement.dataset.eventTheme==='natale'
  const hidden=['group','karaoke','shot','jokes','phrases','cast','extras','gift',...StageThemes.disabled]
  const index=classic?directory():directory().filter(item=>!hidden.includes(item.key)).map(item=>({
   ...item,title:item.title.replaceAll('sbusto','finale').replaceAll('lo finale','il finale'),
   terms:item.terms.replaceAll('sbusto','finale')
  }))
  function clear(){menu.hidden=true;input.value='';menu.replaceChildren()}
  function go(item){
   if(!item||reason(item,root))return show()
   clear();input.blur();route(item,root)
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
    path.textContent=unavailable||item.area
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
  el.focus({preventScroll:true})
  el.scrollIntoView({block:'center'})
  el.classList.add('jumpMark')
  setTimeout(()=>el.classList.remove('jumpMark'),1900)
 }
 return {bind,focus}
})()
