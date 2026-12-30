/* Loading transactions: paint before synchronous work, retain the cover through the next rendered frame. */
(function(){'use strict';
 const overlay=document.getElementById('cityLoading'),title=document.getElementById('loadingTitle'),detail=document.getElementById('loadingDetail'),place=document.getElementById('loadingPlace'),progress=document.getElementById('loadingProgress');
 const requiresHub=document.documentElement.hasAttribute('data-requires-hub');
 const continuous=document.documentElement.hasAttribute('data-continuous');
 const intro=document.documentElement.hasAttribute('data-loading-intro')&&window.top===window;
 const openingMs=1000;
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const brand=overlay.querySelector('.loading-brand');
 const card=overlay.querySelector('.loading-card');
 const vortex=document.createElement('canvas');
 vortex.className='loading-vortex';
 vortex.setAttribute('aria-hidden','true');
 overlay.prepend(vortex);
 overlay.classList.add('has-vortex');

 const context=vortex.getContext('2d');
 const turn=2*Math.PI;
 const loopMs=3000;
 // Fixed offsets make this the same spiral every time the loader is shown.
 let seed=42;
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
 }
 const trails=Array.from({length:44},()=>({
  offset:random(),angle:random()*turn,width:1+random(),length:.09+random()*.15
 }));
 let vortexFrame=0,vortexStarted=0,lastDraw=-Infinity,view=null;
 function measure(){
  if(overlay.hidden||overlay.classList.contains('mc-trip'))return;
  const box=overlay.getBoundingClientRect();
  const logo=brand.getBoundingClientRect();
  if(!box.width||!box.height)return;
  const ratio=Math.min(window.devicePixelRatio||1,1.5);
  const pixelWidth=Math.round(box.width*ratio),pixelHeight=Math.round(box.height*ratio);
  if(vortex.width!==pixelWidth||vortex.height!==pixelHeight){
   vortex.width=pixelWidth;
   vortex.height=pixelHeight;
  }
  view={
   width:box.width,height:box.height,ratio,
   x:logo.left-box.left+logo.width/2,
   y:logo.top-box.top+logo.height/2,
   scale:Math.max(.66,Math.min(box.width/950,box.height/700,1.4))
  };
  if(motion.matches)drawVortex(0);
 }
 function spiralPoint(phase,theta){
  const radius=37+650*phase**1.15;
  const angle=theta-3.1*phase;
  return [radius*Math.cos(angle),radius*Math.sin(angle)];
 }
 function drawVortex(t){
  if(!context||!view)return;
  const {width,height,ratio,x,y,scale}=view;
  context.setTransform(ratio,0,0,ratio,0,0);
  context.clearRect(0,0,width,height);
  context.translate(x,y);
  context.scale(scale,scale);
  context.lineCap='round';
  context.strokeStyle='#ffd567';
  for(const trail of trails){
   // Keep the city trails in the band visible around the opaque postcard.
   const phase=view.trip ? .30+trail.offset*.48 : (trail.offset-t/loopMs+1)%1;
   const visibility=Math.min(1,phase*16,(1-phase)*12);
   for(let i=0;i<16;i++){
    const p=phase+trail.length*i/16;
    if(p>=1)break;
    context.globalAlpha=.73*visibility*Math.sin(Math.PI*p)**.8*(1-i/16)**1.5;
    context.lineWidth=trail.width+p*1.6;
    context.beginPath();
    context.moveTo(...spiralPoint(p,trail.angle));
    context.lineTo(...spiralPoint(Math.min(1,p+trail.length/16),trail.angle));
    context.stroke();
   }
  }
  if(view.trip){context.globalAlpha=1;return;}
  context.strokeStyle='#ffe18b';
  context.lineWidth=1.8;
  for(let i=0;i<5;i++){
   const phase=(i/5-t/loopMs+1)%1;
   const [x,y]=spiralPoint(phase,i*2.39);
   const size=4+14*phase;
   context.globalAlpha=.69*Math.sin(Math.PI*phase)**1.5;
   context.beginPath();
   context.moveTo(x-size,y);
   context.lineTo(x,y-size*.8);
   context.lineTo(x+size,y);
   context.lineTo(x+size,y+size*.85);
   context.lineTo(x-size,y+size*.85);
   context.closePath();
   context.stroke();
  }
  context.globalAlpha=1;
 }
 // During 3D preparation the compositor moves one cached spiral and five tiny
 // upright houses. Keep the texture independent of the screen's pixel density.
 function prepareTripVortex(){
  if(view?.trip)return;
  if(!overlay.querySelector('.loading-house')){
   for(let i=0;i<5;i++){
    const house=document.createElement('span');
    house.className='loading-house';
    house.setAttribute('aria-hidden','true');
    house.style.setProperty('--angle',(i*2.39+1.2)+'rad');
    house.style.animationDelay=-i*loopMs/5+'ms';
    overlay.insertBefore(house,card);
   }
  }
  const pixels=Math.min(1024,Math.ceil(Math.max(innerWidth,innerHeight)*1.3));
  vortex.width=vortex.height=pixels;
  view={trip:true,width:1380,height:1380,x:690,y:690,scale:1,ratio:pixels/1380};
  drawVortex(0);
 }
 function animateVortex(now){
  vortexFrame=0;
  if(overlay.hidden||overlay.dataset.phase==='error')return;
  if(!view)measure();
  if(now-lastDraw>=1000/30||motion.matches){
   const elapsed=motion.matches?0:(now-vortexStarted)%loopMs;
   drawVortex(elapsed);
   lastDraw=now;
  }
  if(!motion.matches)vortexFrame=requestAnimationFrame(animateVortex);
 }
 function startVortex(){
  if(!context||overlay.dataset.phase==='error')return;
  if(overlay.classList.contains('mc-trip')){
   stopVortex();
   prepareTripVortex();
   return;
  }
  if(vortexFrame)return;
  if(view?.trip)view=null;
  vortexStarted=performance.now();
  lastDraw=-Infinity;
  vortexFrame=requestAnimationFrame(animateVortex);
 }
 function stopVortex(){
  cancelAnimationFrame(vortexFrame);
  vortexFrame=0;
 }
 const resize=new ResizeObserver(measure);
 resize.observe(card);
 resize.observe(overlay);
 motion.addEventListener('change',()=>{
  stopVortex();
  if(!overlay.hidden)startVortex();
 });

 const failureCopy={
  it:['Impossibile caricare MundoCity','Controlla la connessione e ricarica la pagina.','Ricarica la pagina'],
  ar:['تعذّر تحميل MundoCity','تحقّق من اتصالك بالإنترنت وأعد تحميل الصفحة.','إعادة تحميل الصفحة'],
  de:['MundoCity konnte nicht geladen werden','Prüfe deine Internetverbindung und lade die Seite neu.','Seite neu laden'],
  en:['MundoCity couldn’t load','Check your internet connection and reload the page.','Reload page'],
  es:['No se pudo cargar MundoCity','Comprueba tu conexión a internet y recarga la página.','Recargar página'],
  fr:['Impossible de charger MundoCity','Vérifie ta connexion Internet et recharge la page.','Recharger la page'],
  id:['MundoCity gagal dimuat','Periksa koneksi internet, lalu muat ulang halaman.','Muat ulang halaman'],
  ja:['MundoCityを読み込めませんでした','インターネット接続を確認して、ページを再読み込みしてください。','ページを再読み込み'],
  'pt-BR':['Não foi possível carregar MundoCity','Verifique sua conexão com a internet e recarregue a página.','Recarregar página'],
  'zh-Hans':['无法加载 MundoCity','请检查网络连接，然后重新加载页面。','重新加载页面']
 };
 const tickets=new Map(),locked=new Map();let serial=0,generation=0,activeTicket=null,tail=Promise.resolve(),savedFocus=null;
 let hubReady=false,retryButton=null;
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 const bootShown=intro?frame():null;
 let introPending=intro;
 const paint=async()=>{await frame();await frame();};
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 function lock(){for(const el of document.body.children){if(el===overlay||el.tagName==='SCRIPT'||el.tagName==='STYLE'||locked.has(el))continue;locked.set(el,el.inert);el.inert=true;}}
 function present(){if(retryButton)return;const current=tickets.get(activeTicket)||[...tickets.values()].sort((a,b)=>b.priority-a.priority||b.id-a.id)[0];if(!current)return;title.textContent=current.title;detail.textContent=current.detail;place.textContent=current.place||'MundoCity';overlay.dataset.phase=current.phase||'preparing';progress.setAttribute('aria-valuetext',current.detail);window.CityUI?.loading(overlay,current);startVortex();}
 function clearOpening(){
  overlay.classList.remove('is-leaving','is-opening');
  overlay.style.removeProperty('--loading-radius');
 }
 function begin(options={}){
  if(retryButton)return;
  const id=++serial;
  generation++;
  tickets.set(id,{id,priority:10,title:'La tua città prende forma.',detail:'Prepariamo edifici, strade e paesaggio.',...options});
  if(overlay.hidden){
   savedFocus=document.activeElement;
   overlay.hidden=false;
   overlay.focus({preventScroll:true});
  }
  clearOpening();
  document.documentElement.dataset.loadingState='visible';
  lock();
  present();
  return id;
 }
 async function openPortal(isCurrent){
  if(overlay.classList.contains('mc-trip')){
   overlay.classList.add('is-leaving');
   if(!motion.matches)await delay(190);
   return;
  }
  if(motion.matches||!CSS.supports('mask-image','radial-gradient(transparent, black)')){
   overlay.classList.add('is-leaving');
   await delay(openingMs);
   return;
  }
  measure();
  if(!view)return;
  const {x,y,width,height}=view;
  const edge=Math.hypot(Math.max(x,width-x),Math.max(y,height-y));
  overlay.style.setProperty('--loading-origin',x+'px '+y+'px');
  overlay.style.setProperty('--loading-radius','-24px');
  overlay.classList.add('is-opening');
  const start=await frame();
  let elapsed=0;
  while(isCurrent()&&elapsed<1){
   const now=await frame();
   if(!isCurrent())return;
   elapsed=Math.min(1,(now-start)/openingMs);
   const eased=elapsed*elapsed*(3-2*elapsed);
   overlay.style.setProperty('--loading-radius',(-24+(edge+48)*eased)+'px');
   if(elapsed===1)break;
  }
 }
 async function end(id){
  if(!tickets.delete(id)||retryButton)return;
  if(activeTicket===id)activeTicket=null;
  if(tickets.size){present();return;}
  const expected=++generation;
  const isCurrent=()=>!tickets.size&&generation===expected;
  lock();
  await paint();
  if(!isCurrent())return;
  if(introPending){
   const shownAt=await bootShown;
   const remaining=1000-(performance.now()-shownAt);
   if(remaining>0)await delay(remaining);
   if(!isCurrent())return;
  }
  await openPortal(isCurrent);
  if(!isCurrent())return;
  introPending=false;
  overlay.hidden=true;
  stopVortex();
  clearOpening();
  document.documentElement.dataset.loadingState='hidden';
  for(const [el,previous] of locked)el.inert=previous;
  locked.clear();
  if(savedFocus?.isConnected&&!savedFocus.inert)savedFocus.focus({preventScroll:true});
  savedFocus=null;
 }
 function run(task,options={}){const id=begin(options);const job=tail.catch(()=>{}).then(async()=>{activeTicket=id;present();lock();await paint();try{return await task();}finally{await paint();await end(id);}});tail=job.catch(()=>{});return job;}
 function failureLocale(){
  const requested=new URLSearchParams(window.location.search).get('lang');
  let stored=null;
  try{stored=window.localStorage.getItem('casa-language-v1');}catch{}
  const browserLocales=window.navigator.languages||[window.navigator.language];
  const codes=Object.keys(failureCopy);
  for(const value of [requested,stored,...browserLocales]){
   if(!value)continue;
   const normalized=value.toLowerCase();
   const match=codes.find(code=>code.toLowerCase()===normalized)
    ||codes.find(code=>code.split('-')[0]===normalized.split('-')[0]);
   if(match)return match;
  }
  return 'it';
 }
 function showBootFailure(){
  if(retryButton)return;
  generation++;
  overlay.hidden=false;
  clearOpening();
  document.getElementById('worldBootRetry')?.remove();
  const locale=failureLocale();
  const [heading,message,retry]=failureCopy[locale];
  overlay.lang=locale;
  overlay.dir=locale==='ar'?'rtl':'ltr';
  overlay.dataset.phase='error';
  stopVortex();
  overlay.dataset.i18nSkip='true';
  document.documentElement.dataset.loadingState='error';
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-labelledby',title.id);
  overlay.setAttribute('aria-describedby',detail.id);
  overlay.removeAttribute('aria-live');
  overlay.removeAttribute('aria-atomic');
  title.textContent=heading;
  detail.textContent=message;
  place.textContent='MundoCity';
  progress.hidden=true;
  retryButton=document.createElement('button');
  retryButton.id='loadingRetry';
  retryButton.type='button';
  retryButton.textContent=retry;
  retryButton.addEventListener('click',()=>window.location.reload());
  progress.after(retryButton);
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  lock();
  retryButton.focus();
 }
 document.addEventListener('keydown',event=>{
  if(overlay.hidden)return;
  if(event.key==='Tab'){
   event.preventDefault();
   (retryButton||overlay).focus({preventScroll:true});
  }
  if(!event.ctrlKey&&!event.metaKey&&!event.altKey)event.stopImmediatePropagation();
 },true);
 window.CityLoading={begin,end,run,isBusy:()=>!overlay.hidden,retryLabel:()=>failureCopy[failureLocale()][2],markReady(){hubReady=true;}};
 const boot=!continuous&&begin({phase:'boot',priority:1,title:'Benvenuto, esploratore.',detail:'Carichiamo il mondo e le sue città.'});
 if(continuous){overlay.hidden=true;document.documentElement.dataset.loadingState='hidden';}
 window.addEventListener('load',()=>{
  if(requiresHub&&!hubReady)showBootFailure();
  else void end(boot);
 },{once:true});
})();
