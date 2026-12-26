/* Only for ?prova=traffico. Compare submitted city frames on four laps
   with the same camera path. Nothing is stored or sent to the server. */
(()=>{
 'use strict';
 const panel=document.createElement('div'),action=document.createElement('button'),result=document.createElement('output');
 panel.id='mc-traffic-check';panel.lang='it';panel.dir='ltr';panel.dataset.i18nSkip='true';
 panel.style.cssText='position:fixed;z-index:850;left:50%;bottom:min(28vh,172px);transform:translateX(-50%);width:max-content;max-width:min(310px,calc(100vw - 106px));text-align:center;pointer-events:none;color:#321252;font:bold clamp(12px,3.55vw,14px)/1.35 Nunito,sans-serif';
 action.type='button';action.style.cssText='pointer-events:auto;background:#ffcf37;color:#321252;border:2px solid #53189a;border-radius:20px;min-height:44px;padding:7px 14px;font-weight:900';
 result.style.cssText='display:block;background:#fffaf0;border:2px solid #53189a;border-radius:14px;padding:8px;margin-bottom:6px;white-space:pre-line';
 panel.append(result,action);document.body.append(panel);
 const off=[false,true,true,false],lap=7000,warm=1000;
 let run=null;
 function reset(){
  result.style.display='none';
  action.textContent='Prova traffico · 28 s';
 }
 function show(message){
  result.textContent=message;
  result.style.display='block';
 }
 function describe(label,samples){
  if(!samples.length)return label+' · Dati insufficienti';
  samples.sort((a,b)=>a-b);
  const fps=1000*samples.length/samples.reduce((a,b)=>a+b,0);
  const p95=samples[Math.ceil(samples.length*.95)-1];
  return label+' · '+fps.toFixed(1)+' FPS\nP95 '+Math.round(p95)+' ms · '+samples.filter(ms=>ms>50.5).length+' oltre 50 ms';
 }
 function stop(done=false){
  if(!run)return;
  const {sceneGroup,origin,onFrames,offFrames,raf}=run;
  cancelAnimationFrame(raf);delete sceneGroup.motionProbe;run=null;
  if(active&&group===sceneGroup&&camera){
   Object.assign(target,origin.target);
   ({distance,azimuth,elevation}=origin);
   updateCamera();
  }
  reset();
  if(!done)return;
  show(GameI18n.city(currentCity)+' · '+homes.length+' case\n'+describe('Con traffico',onFrames)+'\n'+describe('Senza traffico',offFrames));
  action.textContent='Ripeti la prova';
 }
 function tick(t){
  if(!run)return;
  if(!active||document.hidden||group!==run.sceneGroup||CityLoading.isBusy()||!v4.motion||reduceCityMotion.matches){
   stop();return;
  }
  if(lastRenderedFrame!==run.last){
   run.last=lastRenderedFrame;
   run.start??=t;
   let time=t-run.start;
   // Never count the frame spanning a mode change. Discard one second
   // of settling per lap, including the first compilation and idle wake.
   if(run.previous>=run.start+warm){
    (off[run.index]?run.offFrames:run.onFrames).push(t-run.previous);
   }
   if(time>=lap){
    run.index++;
    if(run.index===off.length){stop(true);return}
    run.start=t;time=0;
    group.motionProbe.trafficOff=off[run.index];
   }
   run.previous=t;
   const angle=Math.max(0,time-warm)*2*Math.PI/(lap-warm);
   azimuth=.68+angle;elevation=.66+.16*Math.sin(angle);
   distance=350-285*Math.sin(angle);
   target.x=92+55*Math.sin(angle);target.z=46+36*(1-Math.cos(angle));target.y=0;
   updateCamera();
   const remaining=Math.ceil(((off.length-run.index)*lap-time)/1000);
   if(remaining!==run.remaining){
    run.remaining=remaining;
    action.textContent='Ferma · '+(off[run.index]?'Senza':'Con')+' traffico · '+remaining+' s';
   }
  }
  run.raf=requestAnimationFrame(tick);
 }
 action.onclick=()=>{
  if(run){stop();return}
  if(!active||CityLoading.isBusy()||group.motionProbe)return;
  if(!group.streetTraffic){show('Scegli una città con traffico.');return}
  if(!v4.motion||reduceCityMotion.matches){show('Le animazioni sono disattivate.');return}
  reset();window.WorldNeighbors?.cancelFlight();
  group.motionProbe={trafficOff:off[0]};
  run={last:lastRenderedFrame,index:0,onFrames:[],offFrames:[],sceneGroup:group,
   origin:{target:{...target},azimuth,elevation,distance}};
  run.raf=requestAnimationFrame(tick);
 };
 function sync(){
  panel.hidden=!active;
  if(!active){stop();reset()}
 }
 document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target))stop()},true);
 document.addEventListener('keydown',e=>{if(e.target!==action||e.key==='Escape')stop()},true);
 document.addEventListener('wheel',()=>stop(),{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>stop());
 window.addEventListener('resize',()=>stop());
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 reset();sync();
})();
