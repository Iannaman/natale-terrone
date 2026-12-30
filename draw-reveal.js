import { $, check } from './stage-tools.js'

export async function revealDraw({night,resources,order,people,nameOf,ball,chosen,balls,power,side,bell}){
 const id=order.at(-1),giver=order.at(-2)
 const wait=ms=>new Promise(resolve=>resources.timeout(resolve,ms))
 $('fir').animate([0,-6,6,-8,8,-6,5,-3,2,-1,0].map(a=>({transform:'rotate('+(check('motion')?a*side*(.5+power):0)+'deg)',easing:'ease-in-out'})),2450)
 let last;for(let j=0;j<17;j++){last?.classList.remove('lit');last=j===16?chosen:balls[(j*(side>0?1:-1)+balls.length*20+Math.floor(power*7))%balls.length];last.classList.add('lit');if(check('chimes'))bell(440*2**([0,4,7,9,12,16,19][j%7]/12),.3);await wait(82+Math.round(230*(j/16)**4))}
 await wait(350);let rect=chosen.getBoundingClientRect();chosen.style.visibility='hidden';$('shade').hidden=$('result').hidden=false;$('head').hidden=true;$('shade').animate([{opacity:0},{opacity:1}],{duration:850})
 $('result').innerHTML='<small>'+(!night.classic?'Estrazione '+order.length: giver===undefined?'Comincia':nameOf(giver)+' regala a')+'</small><h1>'+nameOf(id)+'</h1><button class="primary" id="next"></button>';let big=ball(id,'min(31vh,50vw)',50,31,false);$('result').append(big);let r=big.getBoundingClientRect(),dx=rect.x+rect.width/2-innerWidth/2,dy=rect.y+rect.height/2-r.y-r.height/2
 big.animate([{transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale('+rect.width/r.width+')'},{transform:'translate(-50%,-50%) translate('+(dx*.65+(check('motion')?side*power*innerWidth*.15:0))+'px,38vh) rotate(25deg) scale(.5)',offset:.52},{transform:'translate(-50%,-50%) scale(1.07)',offset:.9},{transform:'translate(-50%,-50%)'}],{duration:1250,easing:'ease-in-out'})
 let final=people.length===order.length;$('next').textContent=final?(night.classic?'Ultimo regalo':'Mostra il riepilogo'): 'Prossimo turno  →';$('next').disabled=true;$('result').querySelectorAll('h1,small,button').forEach(el=>el.animate([{opacity:0},{opacity:1}],{delay:1080,duration:350,fill:'backwards'}));await wait(1200);if(check('chimes'))[523,659,784,1047].forEach((f,i)=>resources.timeout(()=>bell(f,1.3),120*i));$('next').disabled=false
}
