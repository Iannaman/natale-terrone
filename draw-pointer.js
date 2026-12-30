import { $ } from './stage-tools.js'

export function installPointer(pref,savePrefs){
 const pointerDesigns={
 Peperoncino:'<path fill="#d82024" d="M3 3Q9 20 23 18C45 13 43 41 24 39Q5 35 3 3Z"/><path stroke="#ffb57d" fill="none" d="M10 19Q20 29 30 24"/><path fill="#26833b" d="M29 17Q39 20 38 32L43 25 40 22 46 12 41 10 36 19Z"/><path fill="#ffca37" d="M34 30Q23 19 19 32Q20 40 32 34L26 45 34 41 35 35 41 46 43 40 38 34Q48 38 46 27Q44 22 34 30Z"/><circle fill="#e84721" cx="34" cy="32" r="4"/>',
 Cannolo:'<g transform="rotate(44 24 24)"><path fill="#fff6dd" d="M10 14Q5 10 3 17Q-5 18 0 24Q-4 30 5 31Q6 39 13 32H36Q43 39 45 32Q53 32 48 25Q54 18 45 17Q44 10 36 15Z"/><path fill="#d7923c" d="M7 10Q25 16 41 10Q35 21 41 37Q22 32 7 37Q15 23 7 10Z"/><path fill="#f3bd69" d="M7 10L32 14 10 27Z"/><g fill="#5c8d20" stroke="none"><circle cx="5" cy="20" r="3"/><circle cx="43" cy="28" r="3"/><circle cx="6" cy="27" r="2"/></g><path stroke="white" d="M16 17l3 1m5 7h3m-9 5h1m11-12h2"/></g>',
 Pizza:'<path fill="#ffcf4c" d="M3 3L43 14Q39 37 15 43Z"/><path fill="#b96627" d="M39 10Q33 35 10 39Q12 48 18 45Q41 38 46 16Q47 11 39 10Z"/><g fill="#df3224" stroke="#9c2012"><circle cx="15" cy="15" r="4"/><circle cx="29" cy="19" r="5"/><circle cx="20" cy="30" r="4"/></g><path stroke="#25803a" stroke-width="4" d="M21 22l-3 2M29 11l-3 1"/>',
 Standard:'<path d="M6 4L39 26 25 27 33 42 25 46 17 30 6 40Z" fill="white"/>'}
 function setPointer(name){
 let src=pointerDesigns[name]?$('cursor'+name).querySelector('img').src:''
 document.documentElement.style.setProperty('--pointer','url("'+src+'") 3 3')
 document.documentElement.classList.toggle('pointerOn',name!=='Standard'&&!!src)
 for(let b of $('pointerOptions').children)b.setAttribute('aria-pressed',String(b.textContent===name))
 pref.pointer=name;savePrefs()}
 for(let [name,path] of Object.entries(pointerDesigns)){
 let b=document.createElement('button'),img=new Image();b.id='cursor'+name
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 48 48"><g stroke="#3d160e" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8">'+path+'</g></svg>')
 img.alt='';b.append(img,name);b.onclick=()=>setPointer(name);$('pointerOptions').append(b)}
 setPointer(Object.keys(pointerDesigns).includes(pref.pointer)?pref.pointer:'Peperoncino')
 return Object.freeze({pointerDesigns,setPointer})
}
