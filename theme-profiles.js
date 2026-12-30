/* Trusted, local catalogue. IDs are permanent backup keys. Each theme has a
   default running order. Additional templates can share the same theme. */
export const StageProfiles={
 themes:[
  {id:'neutral',label:'Festa neutra',caption:'Insieme stasera',rule:'sequence',frame:'cinema',
   music:'assets/festa.mp3',alarm:'assets/festa.mp3',wishes:'Grazie per questa serata!',moment:'Tutti in pista!',
   description:'Luci turchesi · estrazione singola e foto in formato cinema.',
   colors:{accent:'#61f6da',soft:'#0d626b',sky:'#101d4a'},
   art:'M16 50h10l6-14 9 32 10-49 10 60 8-41 5 12h10',ring:true,
   steps:'welcome slides poll mime hall finale'},
  {id:'birthday',label:'Compleanno',caption:'Buon compleanno!',rule:'sequence',frame:'neon',
   music:'assets/festa.mp3',alarm:'assets/festa.mp3',wishes:'Tanti auguri!',moment:'Arriva la torta!',
   description:'Candele e neon · estrazione singola e conto alla rovescia per la torta.',
   colors:{accent:'#ffbb98',soft:'#902857',sky:'#36236d'},
   art:'M25 62v18h50V62q0-6-6-6H31q-6 0-6 6ZM20 81h60M35 55V40m15 15V37m15 18V40M25 64q6 10 12 0 6 10 13 0 6 10 12 0 6 10 13 0',
   highlight:'M35 25q-10 14 0 12 8 0 0-12M50 20q-10 14 0 13 8 0 0-13M65 25q-10 14 0 12 8 0 0-12',
   steps:'welcome slides quiz moment hall finale'},
  {id:'natale',label:'Natale Terrone',caption:'Torroni Fuori Sede',rule:'chain',frame:'orb',
   music:'music/A NATALE CON IL MAIALE PUOI.mp3',alarm:'music/ora-dello-sbusto.mp3',
   wishes:'Buon Natale, famiglia!',moment:'',description:'Tema storico · albero, regali a catena e sbusto.',
   steps:'welcome slides quiz hall moment finale'}
 ],
 templates:[
  {id:'wedding',label:'Matrimonio',theme:'neutral',steps:'welcome slides mime moment hall finale'},
  {id:'dj',label:'Serata DJ',theme:'neutral',steps:'welcome poll hall slides hall finale'},
  {id:'dinner',label:'Cena aziendale',theme:'neutral',steps:'welcome slides quiz podium finale'}
 ]
}
