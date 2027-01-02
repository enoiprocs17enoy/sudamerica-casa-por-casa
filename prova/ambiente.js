// Trial preferences are separate from the public game, even on the same origin.
(()=>{
 'use strict';
 function isolated(name){
  let backend;
  try{backend=window[name]}catch{}
  const mem=new Map();
  const key=k=>String(k).startsWith('mc-prova-v43-')?String(k):'mc-prova-v43-app-'+String(k);
  const scope={
   get length(){return mem.size},
   key:i=>Array.from(mem.keys())[i]??null,
   getItem(k){
    if(mem.has(k))return mem.get(k);
    if(!String(k).startsWith('mc-prova-v43-'))return null;
    try{return backend?.getItem(key(k))??null}catch{return null}
   },
   setItem(k,v){
    mem.set(k,String(v));
    if(String(k).startsWith('mc-prova-v43-'))try{backend?.setItem(key(k),String(v))}catch{}
   },
   removeItem(k){
    mem.delete(k);
    if(String(k).startsWith('mc-prova-v43-'))try{backend?.removeItem(key(k))}catch{}
   },
   clear(){for(const k of mem.keys())this.removeItem(k)}
  };
  Object.defineProperty(window,name,{value:scope});
 }
 isolated('localStorage');isolated('sessionStorage');
 // The optional phone probe starts only when explicitly selected.
 if(new URLSearchParams(location.search).get('misure')==='1'){
  for(const name of ['vitali','misure']){
   const s=document.createElement('script');
   s.async=false;s.src='/prova/'+name+'.js?v=43';document.head.append(s);
  }
 }
 // Public profiles and social sites are outside this simulation.
 document.addEventListener('click',event=>{
  const a=event.target.closest?.('a[href]');
  if(!a||a.download||!a.href)return;
  const url=new URL(a.href,document.baseURI);
  if(url.origin!==location.origin){
   event.preventDefault();event.stopImmediatePropagation();
   if(url.hostname==='www.instagram.com'||url.hostname==='ig.me')location.assign('/prova/direct/');
  }
 },true);
})();
