/* Traditional associations with original vector illustrations. No downloads at show time. */
export const StageSmorfia=(()=>{
 const ink='#192a47',red='#f26b58',gold='#ffbb46',leaf='#36bc97',white='#fff7da',blue='#6ac5ef',rose='#ff9f91'
 const path=(d,c='none')=>'<path d="'+d+'" fill="'+c+'"/>'
 const dot=(x,y,r,c=ink)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const move=(x,y,s,art)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+art+'</g>'
 const face=(mouth='M39 61Q50 72 61 61',hair='',eyes=dot(39,46,3)+dot(61,46,3))=>
  dot(50,51,32,gold)+eyes+path(mouth)+hair
 const bow=path('M50 25L31 12V34L50 25L69 12V34Z',red)+dot(50,25,5,white)
 const halo=dot(50,32,28,gold)+dot(50,32,19,white)
 const house=(color,door='M44 81V57H57V81')=>path('M20 39H80V81H20Z',color)+path('M11 41L50 11L89 41Z',red)+path(door,white)
 const heart=path('M50 83C-22 34 31 1 50 31C69 1 122 34 50 83Z',red)
 const flower=dot(50,30,15,red)+dot(31,48,15,red)+dot(69,48,15,red)+dot(39,67,15,red)+dot(61,67,15,red)+dot(50,49,12,gold)
 const ghost=path('M22 84V43A28 28 0 0 1 78 43V84L62 73L50 85L37 73Z',white)+dot(40,44,4)+dot(60,44,4)
 const cross=path('M42 13H58V36H79V52H58V86H42V52H21V36H42Z',gold)
 const flame=path('M48 87Q3 77 30 31L40 50Q58 39 52 11Q109 76 48 87Z',red)+path('M49 85Q33 74 52 56Q69 78 49 85',gold)
 const hat=path('M26 59L32 23Q50 32 68 23L74 59Q99 59 88 71H12Q1 59 26 59Z',blue)+path('M28 48H72V59H28Z',gold)
 const drop=c=>path('M50 10C44 30 21 47 24 65A27 27 0 0 0 76 65C79 47 56 30 50 10Z',c)+path('M34 59Q31 68 42 74')
 const bean=path('M27 79C5 65 34 5 69 20C97 36 69 53 53 48C34 45 61 92 27 79Z',red)+path('M32 44Q41 29 55 31')
 const cards=[
  ['L’Italia','Italia',path('M22 87V13M22 18H79V60H22Z',white)+path('M22 18H41V60H22Z',leaf)+path('M60 18H79V60H60Z',red)],
  ['’A piccerella','La bambina',face(undefined,bow)],
  ['’A gatta','La gatta',path('M18 45V16L38 30H62L82 16V52Q82 81 50 81Q18 81 18 45',gold)+dot(36,48,3)+dot(64,48,3)+path('M46 59L50 64L54 59Z M30 59L8 55M30 65L9 72M70 59L92 55M70 65L91 72')],
  ['’O puorco','Il maiale',dot(23,29,13,rose)+dot(77,29,13,rose)+dot(50,52,32,rose)+dot(39,43,3)+dot(61,43,3)+dot(50,63,14,red)+dot(44,63,2)+dot(56,63,2)],
  ['’A mano','La mano',path('M31 83L12 52Q10 41 22 46L31 56V23Q36 13 42 23V43V14Q48 6 54 14V42V20Q60 11 66 20V46V31Q77 22 78 34V62L67 84Z',gold)],
  ['Chella ca guarda ’nterra','La conchiglia',path('M39 79Q-9 44 24 36Q21 17 42 22Q50 10 60 22Q79 17 76 36Q109 44 61 79ZM24 36L44 77M42 22L48 77M60 22L54 77M76 36L58 77',rose)],
  ['’O vasetto','Il vaso',path('M29 15H71L63 36C98 76 62 76 67 86H33C38 76 2 76 37 36ZM37 36H63M24 55L37 65L50 55L63 65L76 55',blue)],
  ['’A Maronna','La Madonna',halo+path('M15 83Q25 23 50 23Q75 23 85 83Z',blue)+dot(50,48,16,white)+path('M39 46L44 48M61 46L56 48')],
  ['’A figliata','I figli',move(0,20,.5,face())+move(49,20,.5,face(undefined,bow))+move(27,39,.46,face())],
  ['’E fasule','I fagioli',move(3,8,.64,bean)+move(40,36,.58,bean)],
  ['’E suricille','I topolini',dot(28,30,16,rose)+dot(72,30,16,rose)+path('M23 51Q50 4 77 51L50 82Z',white)+dot(50,77,6)+dot(39,47,3)+dot(61,47,3)],
  ['’O surdato','Il soldato',face('',path('M13 40Q50 -17 87 40ZM50 14V35M40 23H60',leaf))],
  ['Sant’Antonio','Il santo',halo+move(10,18,.8,face('',path('M23 56Q50 68 77 56Q52 104 23 56Z',white)))],
  ['’O ’mbriaco','Il brindisi',path('M17 29L29 69Q51 76 64 58L54 18ZM56 28Q93 10 76 42L63 46M30 38L37 56M44 32L50 51',gold)+dot(72,16,5,blue)],
  ['’O guaglione','Il ragazzo',face(undefined,path('M17 39Q27 1 69 25L88 42H54L36 33Z',leaf))],
  ['’O culo','La fortuna',path('M50 32Q49 12 77 15Q70 32 50 32Z',leaf)+path('M50 32C3 8 4 81 50 84C96 81 97 8 50 32Q64 53 50 69',rose)],
  ['’A disgrazia','La sfortuna',path('M13 43Q46 -9 87 43L63 37L52 46L34 36ZM50 46V66Q50 87 36 77M46 12L37 26L56 35',red)],
  ['’O sanghe','Il sangue',drop(red)],
  ['’A risata','La risata',face('M32 56H68Q50 90 32 56Z','',path('M30 43L37 37L44 43M56 43L63 37L70 43'))],
  ['’A festa','La festa',path('M16 84L32 31L68 67ZM30 50L49 72M25 67L34 78',gold)+path('M41 25Q48 8 57 23T80 16M74 57Q89 61 87 46')+dot(66,38,5,red)],
  ['’A femmena annura','La donna e il ventaglio',path('M50 83L10 38Q50 -4 90 38ZM29 23L50 83L71 23M50 83V19',rose)+dot(50,78,6,gold)],
  ['’O pazzo','Il matto',face('M38 66L61 59',path('M20 39L14 17L38 26L50 9L62 26L86 17L80 39Z',leaf))],
  ['’O scemo','Lo sciocco',face('M38 61H63Q59 82 48 70V62','',dot(39,46,7,white)+path('M57 47H68'))],
  ['’E guardie','Le guardie',path('M50 12L82 23Q84 71 50 87Q16 71 18 23Z',blue)+move(19,18,.62,cross)],
  ['Natale','L’albero di Natale',path('M50 12L21 48H32L13 75H87L68 48H79ZM50 75V87',leaf)+dot(50,15,7,gold)+dot(38,59,5,red)+dot(59,42,5,white)],
  ['Sant’Anna','La santa',halo+move(6,16,.72,face())+move(42,45,.48,face())],
  ['’O cantaro','Il vaso da notte',path('M19 40H74Q71 77 47 77Q22 77 19 40ZM74 45Q103 42 70 62M15 34H77',white)],
  ['’E zizze','Le colline',path('M9 72Q24 17 50 55Q76 17 91 72Z',leaf)+dot(50,25,11,gold)],
  ['’O pate d’’e criature','Il padre dei bambini',move(5,2,.81,face('',path('M50 56Q28 51 31 66L50 60L69 66Q72 51 50 56Z',ink)))+move(47,45,.48,face(undefined,bow))],
  ['’E palle d’’o tenente','Le munizioni',dot(32,65,17,blue)+dot(68,65,17,blue)+dot(50,34,17,gold)],
  ['’O padrone ’e casa','Il padrone di casa',house(gold)+dot(50,53,8,blue)+path('M50 61V72H56')],
  ['’O capitone','L’anguilla',path('M13 71C63 67 18 13 77 22Q92 37 75 40C42 37 68 89 13 71Z',leaf)+dot(72,30,2)],
  ['Ll’anne ’e Cristo','Gli anni di Cristo',cross],
  ['’A capa','La testa',path('M30 84V67Q-1 18 48 14Q76 12 76 39L86 54H74L71 69H58V84Z',gold)+dot(64,39,3)],
  ['L’auciello','L’uccellino',path('M12 46L38 55Q47 11 77 35Q82 87 28 71ZM77 36L92 43L77 46',blue)+dot(66,35,3)+path('M25 50Q36 80 58 55Z',white)],
  ['’E castagnelle','Le nacchere',dot(34,58,22,red)+dot(68,46,21,gold)+path('M25 42Q22 3 48 22Q72 8 78 28M32 60L39 72M65 41L77 50')],
  ['’O monaco','Il frate',path('M15 86L27 35Q50 -5 73 35L85 86Z',red)+dot(50,43,16,white)+move(33,53,.34,cross)],
  ['’E mazzate','Le botte',path('M14 30L41 40L54 11L60 43L90 39L70 58L79 82L47 68L23 82L31 57Z',gold)],
  ['’A funa ’nganna','La corda',path('M44 13L50 34Q4 80 50 85Q96 80 50 34L56 13M38 33H62M38 40H62')],
  ['’A paposcia','L’ernia',path('M29 14L21 70L39 84H74Q90 79 82 65L55 52V14ZM24 48H51',gold)],
  ['’O curtiello','Il coltello',path('M16 78L68 26L81 35Q51 83 16 78',blue)+path('M59 33L77 15L88 26L70 44Z',red)],
  ['’O ccafè','Il caffè',path('M16 42H69V50Q64 86 43 78Q22 77 16 42ZM69 44Q96 40 77 62L67 64M12 80H86M31 34Q21 21 31 14M50 34Q40 21 50 14',white)],
  ['’A femmena ’ncopp’ô balcone','La donna al balcone',move(24,7,.52,face(undefined,bow))+path('M16 83V52H84V83ZM33 52V83M50 52V83M67 52V83',blue)],
  ['’E ccancelle','Il cancello',path('M16 82V29Q50 4 84 29V82M33 21V82M50 16V82M67 21V82M16 44H84M16 68H84',leaf)],
  ['’O vino buono','Il vino buono',path('M28 15H72L75 41Q50 75 25 41ZM50 58V82M34 82H66',white)+path('M26 32H74V42Q50 74 26 42Z',red)],
  ['’E denare','I soldi',dot(37,44,24,gold)+dot(62,60,24,gold)+path('M72 48Q48 46 55 66Q60 76 72 70M48 56H66M48 63H66')],
  ['’O muorto','Il morto',ghost],
  ['’O muorto che parla','Il fantasma parlante',move(0,13,.83,ghost)+path('M49 12H91V42H68L55 53V42H49ZM58 26H81',blue)],
  ['’A carne','La carne',path('M14 54Q19 11 63 21Q91 32 80 65C62 96 10 84 14 54Z',rose)+dot(56,46,13,white)],
  ['’O ppane','Il pane',path('M10 62Q10 22 50 23Q90 22 90 62Q92 76 50 76Q8 76 10 62ZM26 32L38 47M45 24L57 39M65 26L76 41',gold)],
  ['’O ciardino','Il giardino',path('M13 79H87M34 79V39M67 79V49',leaf)+dot(34,36,22,leaf)+move(45,28,.46,flower)],
  ['’A mamma','La mamma',heart+move(30,26,.4,face())],
  ['’O viecchio','Il nonno',face('',path('M17 53Q22 0 48 22Q78 2 83 53M30 58Q50 75 70 58Q50 105 30 58Z',white))],
  ['’O cappiello','Il cappello',hat],
  ['’A museca','La musica',path('M34 71V26L76 14V59M34 40L76 28',blue)+dot(24,73,11,red)+dot(66,62,11,red)],
  ['’A caduta','La caduta',path('M12 31H32V51H53V71H79V86H12Z',blue)+path('M43 16L80 53M63 53H80V36')],
  ['’O scartellato','Il gobbo',path('M18 83Q9 18 53 27L72 51H46L54 83Z',leaf)+dot(65,32,14,gold)+path('M63 61Q79 53 79 66V83')],
  ['’O paccotto','Il fagotto',path('M39 33L28 14L54 21L72 14L60 33Q116 85 50 85Q-16 85 39 33ZM35 32H65M43 32L34 55M55 32L70 49',red)],
  ['’E pile','I peli',path('M14 71H86M29 71Q43 48 18 34M49 71Q67 54 42 17M68 71Q85 57 72 38')],
  ['Se lamenta','Il lamento',face('M37 68Q50 53 63 68','',path('M32 40L43 46L32 51M68 40L57 46L68 51'))],
  ['’O cacciatore','Il cacciatore',hat+path('M60 48Q81 6 86 13Q98 31 60 48Z',leaf)],
  ['’O muorto acciso','Il delitto',move(6,4,.9,ghost)+path('M43 14L54 26L44 33L51 39M18 73L82 31')],
  ['’A sposa','La sposa',path('M9 84L29 23Q50 6 71 23L91 84Z',white)+move(18,13,.64,face())+move(37,56,.27,flower)],
  ['’A sciammeria','Il frac',path('M35 14L14 28L24 84H76L86 28L65 14Z',blue)+path('M35 14L50 64L65 14Z',white)+bow],
  ['’O chianto','Il pianto',face('M39 69Q50 58 61 69')+move(53,38,.36,drop(blue))],
  ['’E ddoje zetelle','Le due signorine',move(0,19,.53,face(undefined,bow))+move(48,23,.5,face(undefined,bow))],
  ['’A casa vecchia','La vecchia casa',house(rose)+path('M29 41L35 53L27 56L39 72M48 13L58 29')],
  ['’A zuppa cotta','La zuppa',path('M11 44H89Q80 82 50 82Q20 82 11 44ZM24 61H76M58 44L79 15M35 34Q26 26 36 17',red)],
  ['Sott’e ’ncoppa','Sottosopra','<g transform="rotate(180 50 50)">'+face()+'</g>'],
  ['’O palazzo','Il palazzo',path('M24 83V15H76V83ZM37 29H42M58 29H63M37 45H42M58 45H63M43 83V64H57V83',blue)],
  ['L’ommo ’e niente','Il farabutto',face('M38 67L64 57',path('M23 32L44 41M77 32L56 41'))],
  ['’A maraviglia','Lo stupore',face('M45 66A5 7 0 1 0 55 66A5 7 0 1 0 45 66Z','',dot(38,44,7,white)+dot(62,44,7,white))],
  ['’O spitale','L’ospedale',house(white,'')+move(29,40,.42,cross)],
  ['’A grotta','La grotta',path('M9 80L20 42L40 15L72 29L91 80Z',blue)+path('M32 80Q50 16 68 80Z',ink)],
  ['Pulcinella','La maschera napoletana',face('M43 69L59 65',path('M17 38Q29 19 58 10L78 38Z',white)+path('M20 39H80L71 56H56L42 64L46 55H29Z',ink)+dot(36,46,3,white)+dot(64,46,3,white))],
  ['’A funtana','La fontana',path('M12 52H88Q82 71 58 71L68 84H32L42 71Q18 71 12 52ZM50 52Q12 0 15 37M50 52Q88 0 85 37M50 52V12',blue)],
  ['’E diavule','I diavoli',face('M39 64H61',path('M35 20L14 11L23 36M65 20L86 11L77 36',red))],
  ['’A bella figliola','La bella ragazza',face(undefined,move(53,4,.43,flower))],
  ['’O mariuolo','Il ladro',face('M42 64H58',path('M17 36H83L72 55H28Z',ink)+dot(38,45,5,white)+dot(62,45,5,white))],
  ['’A vocca','La bocca',path('M9 49Q32 17 50 35Q68 17 91 49Q50 104 9 49ZM9 49Q50 59 91 49',red)],
  ['’E sciure','I fiori',flower],
  ['’A tavula ’mbandita','La tavola imbandita',dot(50,51,27,white)+dot(50,51,18,blue)+path('M13 23V80M7 25V41H19V25M86 80V22Q72 36 86 51')],
  ['’O maletiempo','Il maltempo',path('M22 53Q1 46 24 30Q46 1 66 28Q93 22 86 51Z',blue)+path('M44 46H65L52 62H62L36 88L41 68H32Z',gold)],
  ['’A chiesa','La chiesa',move(9,18,.82,house(white))+move(32,-1,.36,cross)],
  ['Ll’aneme d’’o priatorio','Le anime del purgatorio',flame+move(24,6,.52,ghost)],
  ['’A puteca','La bottega',path('M19 37V81H81V37ZM31 81V54H49V81',gold)+path('M11 41L21 19H79L89 41Q75 57 63 41Q50 57 37 41Q23 57 11 41ZM37 41L42 19M63 41L58 19',red)],
  ['’E perucchie','I pidocchi',path('M14 28L86 76M14 76L86 28M14 53H86M39 26L30 13M61 26L70 13')+dot(50,55,22,leaf)+dot(50,32,12,gold)],
  ['’E casecavalle','I caciocavalli',path('M50 9V22M37 38Q26 14 50 18Q74 14 63 38C111 103 -11 103 37 38ZM32 38H68',gold)],
  ['’A vecchia','La nonna',face(undefined,dot(50,17,11,white),dot(37,46,10,white)+dot(63,46,10,white)+path('M47 46H53'))],
  ['’A paura','La paura',face('M40 69Q50 43 60 69Z',path('M29 30L41 25M59 25L71 30'),dot(37,43,8,white)+dot(63,43,8,white)+dot(37,43,2)+dot(63,43,2))]
 ]
 function render(parent,n){
  if(!cards[n-1])return
  const [label,meaning,art]=cards[n-1]
  const figure=parent.ownerDocument.createElement('figure')
  figure.className='smorfiaCard'
  // Only local constants go into the SVG. Never insert a session or guest string.
  figure.innerHTML='<svg role="img" aria-label="'+meaning+'" viewBox="0 0 100 100" stroke="'+ink+'" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"><circle cx="50" cy="50" r="48" stroke="none" fill="'+white+'"/>'+art+'</svg>'
  const caption=parent.ownerDocument.createElement('figcaption')
  const gloss=parent.ownerDocument.createElement('small')
  caption.textContent=label;gloss.textContent=meaning
  caption.append(gloss);figure.append(caption);parent.append(figure)
 }
 return {render,name:n=>cards[n-1]?.[0]}
})()
