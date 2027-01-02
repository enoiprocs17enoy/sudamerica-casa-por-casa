// Opt-in device test. No storage, exported identifiers, message listeners or uploads.
(()=>{
 'use strict';
 const report={dom:null,lcp:null,inp:null,world:null,arrival:null,notice:null,house:null,bytes:null};
 let truncated=false;
 performance.addEventListener?.('resourcetimingbufferfull',()=>{truncated=true});
 function transferred(){
  const nav=performance.getEntriesByType('navigation')[0];
  if(truncated||!Number.isFinite(nav?.transferSize))return null;
  const total=performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,nav.transferSize);
  return Number.isSafeInteger(total)&&total>0?total:null;
 }
 const visible=q=>!!document.querySelector(q)?.getClientRects().length;
 // Match the link locally. City hints can predate a move. Never substitute
 // another address, a card opened by hand, or totals across all windows.
 const requested=(()=>{
  const homes=new URLSearchParams(location.search).getAll('home');
  if(homes.length===1&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(homes[0]))return homes[0].toLowerCase();
 })();
 let instance,point;
 function inView(mesh,i,camera,scene){
  if(!mesh.isInstancedMesh||!mesh.material?.visible||!mesh.material.colorWrite||
     !mesh.geometry.attributes.position?.count||!mesh.geometry.drawRange.count)return false;
  for(let node=mesh;node!==scene;node=node.parent)if(!node?.visible)return false;
  instance??=new THREE.Matrix4();point??=new THREE.Vector3();
  mesh.getMatrixAt(i,instance);
  if(!instance.determinant())return false;
  point.setFromMatrixPosition(instance).applyMatrix4(mesh.matrixWorld).project(camera);
  return Math.abs(point.x)<=1&&Math.abs(point.y)<=1&&Math.abs(point.z)<=1;
 }
 function requestedHouse(){
  if(typeof localizedOwnerCard==='undefined'||localizedOwnerCard?.kind!=='casa')return false;
  const h=localizedOwnerCard.h;
  if(h?.verifiedHouseId!==requested||h.cityId!==currentCity?.id||!h.user)return false;
  const label=document.querySelector('#card.mc-house .mc-identity strong');
  if(label?.textContent!=='@'+h.user||!label.getClientRects().length||
     !document.getElementById('username')?.textContent.endsWith('#'+h.id))return false;
  const record=window.CommunityHomes?.at(h.cityId,h.id);
  if(record?.id!==requested||record.city_id!==h.cityId||record.home_id!==h.id||record.username!==h.user)return false;
  // The detailed sector rebuilds resident objects. Check their public
  // fields and any pinned UUID rather than relying on object identity.
  const matches=ref=>ref?.id===h.id&&ref.cityId===h.cityId&&ref.user===h.user&&
   (ref.verifiedHouseId==null||ref.verifiedHouseId===requested);
  if(!matches(localHome(h.id)))return false;
  // Three r152 retains the last opaque draw list. This tests submission
  // and a projected instance anchor, not occlusion or final pixels.
  const {scene,camera}=WorldCamera.world();
  const opaque=renderer.renderLists?.get(scene,0)?.opaque;
  if(!opaque?.length)return false;
  if(window.WorldBlocks?.hasHome?.(currentCity,h.id,(mesh,i)=>
    opaque.some(item=>item.object===mesh)&&inView(mesh,i,camera,scene)))return true;
  for(const {object:mesh} of opaque){
   const {part,homes}=mesh.userData;
   if(!homes||part!==0&&part!==6||!mesh.visible)continue;
   for(let i=0;i<mesh.count;i++)if(matches(homes[i])&&inView(mesh,i,camera,scene))return true;
  }
  return false;
 }
 const observers=[];
 function listen(type,cb){
  if(!globalThis.PerformanceObserver?.supportedEntryTypes?.includes(type))return;
  const observer=new PerformanceObserver(list=>list.getEntries().forEach(cb));
  observer.observe({type,buffered:true});observers.push(observer);
 }
 // Only retain the scalar. Never export the metric ID, target, URL or timing
 // entries. INP can decrease on a long visit. It is not a running maximum.
 const updateVital=key=>({value})=>{
  report[key]=Number.isFinite(value)&&value>0?Math.ceil(value):null;
 };
 globalThis.webVitals?.onLCP?.(updateVital('lcp'),{reportAllChanges:true});
 globalThis.webVitals?.onINP?.(updateVital('inp'),{reportAllChanges:true,durationThreshold:16});
 listen('element',e=>{if(e.identifier==='mc-arrival'&&e.renderTime>0&&!report.arrival)report.arrival=Math.round(e.renderTime)});
 const percentile=(list,q)=>list[Math.ceil(list.length*q)-1];
 function sample(frames){
  const n=frames.length;
  if(!n)return {n};
  // Use the same microsecond bins and conservative FPS as the offline
  // comparison, including when a result is just outside its threshold.
  const sorted=frames.map(t=>Math.max(1,Math.round(t*1000))/1000).sort((a,b)=>a-b);
  return {n,fps:Math.floor(10000/percentile(sorted,.5))/10,p95:percentile(sorted,.95),max:sorted[n-1]};
 }
 let stats=null,stop,exported=false,exported15=false,background=!!document.hidden;
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){background=true;stop?.(true)}
 });
 addEventListener('pagehide',()=>{background=true;stop?.(true)});
 function measure(ms=10000){
  if(stats||document.hidden||!report.world||!Number.isFinite(ms)||ms<100||ms>60000)return;
  const frames=[],gestures=[];
  const previous=window.WorldFrameCheck,pose={...window.WorldCamera?.navigation};
  let last=null,moving=false,peak=0;
  stats=new Promise(resolve=>{
   const meter={sample(){
    previous?.sample();
    const now=performance.now(),v=window.WorldCamera?.navigation;
    const changed=v&&(v.lat!==pose.lat||v.lng!==pose.lng||v.h!==pose.h||
     v.azimuth!==pose.azimuth||v.elevation!==pose.elevation);
    if(last!=null&&now>last){
     frames.push(now-last);
     if(moving&&changed)gestures.push(now-last);
    }
    if(changed)Object.assign(pose,v);
    last=now;moving=changed;
    peak=Math.max(peak,renderer.info.render.triangles);
   }};
   // Existing post-render hook, never a second animation loop. Do not
   // attribute idle or intentionally skipped browser ticks to the renderer.
   window.WorldFrameCheck=meter;
   const timer=setTimeout(()=>stop(false),ms);
   stop=cancelled=>{
    clearTimeout(timer);
    const replaced=window.WorldFrameCheck!==meter;
    if(!replaced){
     if(previous)window.WorldFrameCheck=previous;
     else delete window.WorldFrameCheck;
    }
    stop=null;
    if(cancelled||replaced){resolve({interrupted:true});return}
    // Export only the unordered duration distribution. No coordinates,
    // interaction timestamps, IDs or user agent. Keep this off the render path.
    const histogram=new Map();
    for(const delta of gestures){
     const us=Math.max(1,Math.round(delta*1000));
     histogram.set(us,(histogram.get(us)||0)+1);
    }
    resolve({...sample(frames),motion:sample(gestures),peak,histogram:[...histogram].sort((a,b)=>a[0]-b[0])});
   };
  });
  return stats.finally(()=>{stats=null});
 }
 const update=()=>{
  const now=Math.round(performance.now());
  if(!report.dom&&document.readyState!=='loading')report.dom=Math.round(performance.getEntriesByType('navigation')[0]?.domContentLoadedEventStart||now);
  if(!report.world&&typeof active!=='undefined'&&active&&typeof renderer!=='undefined'&&renderer?.domElement?.isConnected&&!visible('#cityLoading'))report.world=now;
  if(!report.notice&&visible('.first-notice'))report.notice=now;
  if(requested&&report.world&&!report.house&&requestedHouse()){report.house=now;report.bytes=transferred()}
  if((!report.world||requested&&!report.house)&&now<120000)setTimeout(update,100);
 };
 function offerExport(dlg,data,sustained){
  // Freeze one snapshot for both routes. A retry in this dialog always
  // has the very same bytes, even if a later touch updates the live INP.
  const json=JSON.stringify(data);
  const mark=()=>{if(sustained)exported15=true;else exported=true};
  let url;
  try{url=URL.createObjectURL?.(new Blob([json],{type:'application/json'}))}catch{}
  if(url){
   const save=document.createElement('a');
   save.href=url;save.download=sustained?'MundoCity-15-minuti.json':'MundoCity-visita.json';
   save.onclick=mark;
   save.textContent=sustained?'Salva la prova dopo 15 minuti':'Salva le misure di questa visita';
   save.style.cssText='display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;background:#50199e;color:white;border-radius:16px;padding:4px 10px;text-decoration:none;font-weight:700;margin-bottom:8px';
   dlg.append(save);
  }
  const copy=document.createElement('button'),status=document.createElement('div');
  copy.type='button';copy.id='mc-copy-sample';copy.textContent='Copia le misure';
  copy.style.cssText='display:block;width:100%;min-height:44px;background:#f4efff;color:#421189;border:1px solid #622ac1;border-radius:16px;font:inherit;font-weight:700';
  status.setAttribute('role','status');status.style.marginBlock='8px';
  dlg.append(copy,status);
  let area;
  copy.onclick=async event=>{
   if(!event.isTrusted||!dlg.open)return;
   // Reserve this visit before yielding. The dialog could close while
   // the browser asks for permission, or offer only manual selection.
   mark();copy.disabled=true;
   try{
    if(typeof navigator.clipboard?.writeText==='function'){
     await navigator.clipboard.writeText(json);
     area?.remove();area=null;
     status.textContent='Misure copiate.';
     dlg.scrollTop=dlg.scrollHeight;
     return;
    }
   }catch{}finally{copy.disabled=false}
   if(!dlg.open)return;
   status.textContent='Tieni premuto sul testo selezionato e scegli «Copia».';
   if(!area){
    area=document.createElement('textarea');
    area.readOnly=true;area.spellcheck=false;area.rows=3;
    area.setAttribute('aria-label','Misure JSON della prova');
    area.style.cssText='display:block;box-sizing:border-box;width:100%;resize:none;margin-bottom:8px;font:16px/1.3 monospace;-webkit-user-select:text;user-select:text;-webkit-touch-callout:default';
    area.value=json;status.after(area);
   }
   area.focus();area.select();area.setSelectionRange(0,json.length);
   area.scrollTop=0;dlg.scrollTop=dlg.scrollHeight;
  };
  return url;
 }
 window.MCLab={read:()=>({...report}),measure};
 const install=()=>{
  update();
  const button=document.createElement('button');
  button.id='mc-lab-sample';button.type='button';button.textContent='Prova 10 s';
  const sync=()=>button.hidden=visible('#card')||visible('dialog[open]');
  const watcher=new MutationObserver(sync);
  watcher.observe(document.getElementById('card'),{attributes:true,attributeFilter:['class','style']});
  watcher.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  sync();
  button.style.cssText='position:fixed;inset:auto 10px 103px auto;min-height:44px;background:#40128e;color:white;border:2px solid white;padding:8px 14px;border-radius:22px;z-index:90000';
  document.body.append(button);
  button.onclick=async()=>{
   if(!report.world){button.textContent='Attendi il mondo';return}
   // Classify at the start of the sample. Crossing 15 min during the
   // gesture still counts as a first sample. Never merge page timings.
   const sustained=performance.now()-report.world>=900000;
   button.disabled=true;button.textContent='Muovi la mappa…';
   const r=await measure();
   button.disabled=false;button.textContent='Riprova 10 s';
   const ms=n=>n==null?'—':n+' ms';
   const dlg=document.createElement('dialog');
   dlg.style.cssText='width:min(94vw,410px);box-sizing:border-box;color:#29154c;background:#fff;text-align:start;padding:16px;border:2px solid #622ac1;border-radius:20px;line-height:1.45;font:15px/1.45 system-ui';
   dlg.dir='ltr';dlg.style.maxHeight='88vh';dlg.style.overflowY='auto';
   const note=document.createElement('p');
   note.style.whiteSpace='pre-line';
   const line=s=>s.n+' intervalli · '+s.fps+' FPS mediani\nP95 '+ms(s.p95)+' · Max '+ms(s.max);
   note.textContent=['Prova locale · nessun invio','Pagina '+ms(report.dom)+' · LCP '+ms(report.lcp),'Mondo attivo '+ms(report.world),'Avviso '+ms(report.notice)+' · Casa '+ms(report.house),
    'Indirizzo pubblico '+ms(report.arrival),
    'Traffico rilevato fino alla casa '+(report.bytes==null?'—':(report.bytes/1e6).toFixed(2)+' MB'),
    'Risposta ai tocchi · INP '+ms(report.inp),
    r?.n?'Scena · '+line(r)+'\nPicco di '+r.peak.toLocaleString('it-IT')+' triangoli\nMovimento · '+(r.motion.n>=20?line(r.motion):r.motion.n+' intervalli, riprova muovendo la mappa per 10 s.'):'Prova interrotta o priva di fotogrammi. Ripetila in primo piano.',
    'LCP e INP fino a questa prova. Il trattino indica un dato assente.',
    requested?'Verifica a vista che la casa sia riconoscibile e non sia coperta.':'Solo navigazione. Per misurare la casa apri il suo link.'].join('\n');
   const close=document.createElement('button');close.type='button';close.textContent='Chiudi';close.style.minHeight='44px';
   let url;
   dlg.append(note);
   if(sustained)note.textContent+='\n\nDopo 15 minuti · si esportano solo gli intervalli in movimento.';
   if(background){
    note.textContent+='\n\nLa pagina è passata in secondo piano. Riapri il link per una nuova visita.';
   }else if(sustained?exported15:exported){
    note.textContent+=sustained?'\n\nProva dopo 15 minuti già salvata.':'\n\nVisita già salvata. Puoi ripetere la prova dopo 15 minuti continuativi con la pagina in primo piano.';
   }else if(r?.motion?.n>=20){
    const {arrival,lcp,inp,world,house,bytes}=report;
    const data=sustained?{version:'C24-motion-15',motion:r.histogram}:
     {version:'C24-visit-3',motion:r.histogram,arrival,lcp,inp,world,house,bytes};
    url=offerExport(dlg,data,sustained);
   }
   close.onclick=()=>dlg.close();dlg.onclose=()=>{if(url)URL.revokeObjectURL?.(url);dlg.remove()};
   dlg.append(close);document.body.append(dlg);dlg.showModal();
  };
 };
 if(document.readyState==='loading')addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
