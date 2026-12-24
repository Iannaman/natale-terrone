// IDs are part of the backup format. A missing ID identifies a pre-Alpha 9 event.
window.StageThemes=(()=>{
 const profiles={
  natale:{label:'Natale Terrone',caption:'Torroni Fuori Sede',rule:'chain',frame:'orb',
   music:'music/A NATALE CON IL MAIALE PUOI.mp3',alarm:'music/ora-dello-sbusto.mp3',
   wishes:'Buon Natale, famiglia!',moment:'',description:'Tema storico · albero, regali a catena e sbusto.'},
  neutral:{label:'Festa neutra',caption:'Insieme stasera',rule:'sequence',frame:'cinema',
   music:'assets/festa.mp3',alarm:'assets/festa.mp3',wishes:'Grazie per questa serata!',moment:'Tutti in pista!',
   description:'Luci turchesi · estrazione singola e foto in formato cinema.'},
  birthday:{label:'Compleanno',caption:'Buon compleanno!',rule:'sequence',frame:'neon',
   music:'assets/festa.mp3',alarm:'assets/festa.mp3',wishes:'Tanti auguri!',moment:'Arriva la torta!',
   description:'Candele e neon · estrazione singola e conto alla rovescia per la torta.'}
 }
 for(const [id,p] of Object.entries(profiles))Object.freeze(Object.assign(p,{id}))
 function get(id='natale'){
  if(typeof id!=='string'||!Object.hasOwn(profiles,id))throw Error('Tema della serata non riconosciuto.')
  return profiles[id]
 }
 const disabled=['birds','squirrel','winter','twinkle','party','automatic','sign','village','characters','speech','singEnabled']
 function configure(theme){
  const $=id=>document.getElementById(id)
  const select=$('nightTheme')
  for(const p of Object.values(profiles))select.add(new Option(p.label,p.id))
  select.onchange=()=>$('themeHint').textContent=get(select.value).description
  if(theme.rule==='chain')return
  for(const key of disabled){
   $(key).checked=false
   $(key).closest('label').hidden=true
  }
  for(const key of ['singEnabled','ride','quips'])$(key).closest('details').hidden=true
  const details=$('quips').closest('details')
  details.previousElementSibling.hidden=true
  for(let el=details.nextElementSibling;el&&el.id!=='roster';el=el.nextElementSibling)el.hidden=true
  $('roster').hidden=true
  for(let el=$('giftInfo').previousElementSibling.previousElementSibling;el&&el.id!=='clearMedia';el=el.nextElementSibling)el.hidden=true
  $('clearMedia').hidden=true
  $('resetBacking').previousElementSibling.textContent='Festa · Sottofondo strumentale. Scegli un brano o avvialo dalla regia.'
  $('modeChoice').previousElementSibling.textContent='Come estrarre i nomi'
  $('modeChoice').value='shake'
  for(const option of $('modeChoice').options)option.hidden=['shot','cork','snowball'].includes(option.value)
  $('stage').setAttribute('aria-label','Prova sul palco')
  $('stage').querySelector('small').textContent='StageBrio • Show'
  $('stage').querySelector('#applause').textContent='Applausi! Estrai un nome'
  $('tasks').value='Balla al rallentatore mentre gli altri battono le mani.\nImita il DJ della serata.\nInventa un brindisi in rima.'
  $('danceLines').value='Tutti in pista!\nParte il trenino!\nBalla come in un videoclip!'
  $('afterLines').value=theme.wishes+'\nFoto da copertina!'
  $('wishes').value=theme.wishes
  $('phrases').value=$('quips').value=''
  $('momentText').value=theme.moment
  $('slideFrameStyle').value=theme.frame
  $('hallFrameStyle').value='neon'
  $('timeFile').textContent='Festa · strumentale'
  $('remaining').setAttribute('aria-label','Tempo al momento speciale')
  const help=$('info').querySelectorAll('p')
  help[4].textContent='Ogni presente può uscire una sola volta. Avanza al nome successivo o interrompi e riprendi più tardi.'
  help[5].textContent='Scegli estrazione diretta, Show o Applausometro. Al termine scarica l’ordine in PNG o TXT.'
  help[6].textContent='Il countdown è personalizzabile dalle opzioni di proiezione.'
  help[7].textContent='Premi Spazio o il pulsante di estrazione.'
  // Only translate static labels, never the event name or imported content.
  for(const el of document.querySelectorAll('#info p,#sbustoSettings label,#sbustoSettings p,#slideTools button,#stage button,#stage div button,#clockNeon small,#demoDance,[data-cue-select] option,[data-act=backTree],[data-pane=mixer] p')){
   for(const node of el.childNodes)if(node.nodeType===3)node.data=node.data
    .replaceAll('all’albero','alla scena iniziale').replaceAll('Albero e sorteggio','Sorteggio')
    .replaceAll('Albero','Inizio').replaceAll('dello sbusto','del finale').replaceAll('lo sbusto','il finale')
    .replaceAll('allo sbusto','al finale').replaceAll('Prova sbusto','Prova finale').replaceAll('il regalo e ','')
  }
 }
 function art(theme){
  const paths=theme.id==='birthday'?
   '<path d="M25 62v18h50V62q0-6-6-6H31q-6 0-6 6ZM20 81h60M35 55V40m15 15V37m15 18V40M25 64q6 10 12 0 6 10 13 0 6 10 12 0 6 10 13 0"/><path fill="#ffe8aa" stroke="none" d="M35 25q-10 14 0 12 8 0 0-12M50 20q-10 14 0 13 8 0 0-13M65 25q-10 14 0 12 8 0 0-12"/>':
   '<circle cx="50" cy="50" r="36" opacity=".28"/><path d="M16 50h10l6-14 9 32 10-49 10 60 8-41 5 12h10"/>'
  return '<svg class="themeArt" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>'
 }
 return Object.freeze({get,art,configure,disabled:Object.freeze(disabled)})
})()
