export const $=id=>document.getElementById(id)
export const check=id=>$(id).checked

export function downloadBlob(url,name){
 const link=document.createElement('a');link.download=name;link.href=url
 document.body.append(link);link.click();link.remove()
}
export function downloadTemp(blob,name){
 const url=URL.createObjectURL(blob);downloadBlob(url,name);setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function choose(a,last){let b=a.filter(x=>x!==last);if(!b.length)b=a;return b.length?b[pick(b.length)]:null}
export function pick(n){if(n<1)throw Error('Nessuna pallina disponibile');let a=new Uint32Array(1);do{crypto.getRandomValues(a)}while(a[0]>=4294967296-4294967296%n);return a[0]%n}
export function renderCap(){return {24:960,30:1440,60:1920}[$('fps').value]||1440}
