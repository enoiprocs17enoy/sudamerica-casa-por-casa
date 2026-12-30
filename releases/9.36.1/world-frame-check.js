/* ?prova=c16. Opt-in, local and volatile. No automatic flight, storage,
   device fingerprinting or extra animation loop. Counts submitted frames. */
(()=>{
 'use strict';
 const panel=document.createElement('div'),action=document.createElement('button'),output=document.createElement('output');
 panel.id='c16-check';panel.lang='it';panel.dir='ltr';panel.dataset.i18nSkip='true';
 panel.style.cssText='position:fixed;z-index:850;bottom:max(15vh,112px);left:50%;transform:translateX(-50%);width:min(270px,72vw);text-align:center;pointer-events:none;color:#321252;font:800 14px/1.35 Nunito,sans-serif';
 output.style.cssText='display:block;background:#fffbf2;padding:8px;margin-bottom:6px;border:2px solid #53189a;border-radius:16px;white-space:pre-line';
 action.type='button';action.style.cssText='pointer-events:auto;font:inherit;color:inherit;background:#ffcf37;border-radius:20px;min-height:44px;padding:8px 14px;border:2px solid #53189a';
 action.textContent='Prova C16 · 20 s';
 output.textContent='Avvia e muoviti nel mondo. Anche le pause contano.';
 panel.append(output,action);document.body.append(panel);
 let intervals,last,timer,peak,movement;
 const previous={};
 function changed(){
  const v=WorldCamera.navigation;
  const moved=v.lat!==previous.lat||v.lng!==previous.lng||v.h!==previous.h||
   v.azimuth!==previous.a||v.elevation!==previous.e;
  previous.lat=v.lat;previous.lng=v.lng;previous.h=v.h;previous.a=v.azimuth;previous.e=v.elevation;
  return moved;
 }
 const p95=a=>a[Math.ceil(a.length*.95)-1];
 function finish(cancelled){
  if(!intervals)return;
  clearTimeout(timer);
  const a=intervals;
  intervals=null;
  action.textContent='Ripeti la prova';
  output.style.display='block';
  if(cancelled||!a.length){output.textContent='Prova interrotta';return;}
  a.sort((x,y)=>x-y);
  movement.sort((x,y)=>x-y);
  const mean=a.reduce((n,x)=>n+x,0)/a.length;
  output.textContent='C16 · '+a.length+' intervalli\n'+(1000/mean).toFixed(1)+' fps · P95 '+p95(a).toFixed(1)+' ms\n'+
   a.filter(x=>x>50).length+' oltre 50 ms · max '+Math.round(a[a.length-1])+' ms\nPicco di '+peak.toLocaleString('it-IT')+' triangoli\n'+
   (movement.length<20?'Pochi fotogrammi in movimento':('P95 in movimento '+p95(movement).toFixed(1)+' ms · '+movement.length+' intervalli'));
 }
 action.onclick=()=>{
  if(intervals){finish(false);return;}
  last=0;peak=0;intervals=[];movement=[];changed();previous.moving=false;
  output.style.display='none';action.textContent='Termina prova';
  timer=setTimeout(()=>finish(false),20000);
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish(true)});
 window.WorldFrameCheck={sample(){
  if(!intervals)return;
  const now=performance.now();
  // Preserve all pauses in the headline. Separately report consecutive
  // moving frames without attributing the pause before a gesture to it.
  const moving=changed();
  if(last){
   intervals.push(now-last);
   if(moving&&previous.moving)movement.push(now-last);
  }
  previous.moving=moving;
  last=now;peak=Math.max(peak,renderer.info.render.triangles);
 }};
})();
