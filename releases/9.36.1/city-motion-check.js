/* Opt-in only. This local test counts submitted city frames, not display refreshes.
   No device identifiers, storage or telemetry. */
(()=>{
 'use strict';
 const panel=document.createElement('div'),action=document.createElement('button'),result=document.createElement('output');
 panel.id='mc-motion-check';panel.lang='it';panel.dir='ltr';panel.dataset.i18nSkip='true';
 panel.style.cssText='position:fixed;z-index:850;left:50%;bottom:min(28vh,172px);transform:translateX(-50%);width:max-content;max-width:min(310px,calc(100vw - 106px));text-align:center;pointer-events:none;color:#321252;font:bold clamp(12px,3.55vw,14px)/1.35 Nunito,sans-serif';
 action.type='button';action.style.cssText='pointer-events:auto;background:#ffcf37;color:#321252;border:2px solid #53189a;border-radius:20px;min-height:44px;padding:7px 14px;font-weight:900';
 result.style.cssText='display:block;background:#fffaf0;border:2px solid #53189a;border-radius:14px;padding:8px;margin-bottom:6px;white-space:pre-line';
 panel.append(result,action);document.body.append(panel);
 let run=null;
 function reset(){
  result.style.display='none';
  action.textContent='Prova 4 · 20 s';
 }
 function stop(done){
  if(!run)return;
  const {start,previous,intervals,origin,sceneGroup,adaptiveMs,peak}=run;
  delete sceneGroup.motionProbe;
  cancelAnimationFrame(run.raf);
  run=null;
  if(active&&group===sceneGroup){
   Object.assign(target,origin.target);
   ({distance,azimuth,elevation}=origin);
   updateCamera();
  }
  reset();
  if(!done||!intervals.length)return;
  const fps=1000*intervals.length/(previous-start);
  // The same 20 s route as the first test: close-up for the first
  // half, wide view for the second. Classify each interval by its midpoint.
  let closeMs=0,closeFrames=0;
  for(const ms of intervals){
   if(closeMs+ms*.5>=10000)break;
   closeMs+=ms;closeFrames++;
  }
  const wideMs=previous-start-closeMs;
  const split=closeMs>0&&wideMs>0?'\nVicino '+Math.round(1000*closeFrames/closeMs)+' · Panorama '+Math.round(1000*(intervals.length-closeFrames)/wideMs)+' FPS':'';
  intervals.sort((a,b)=>a-b);
  const p95=intervals[Math.ceil(intervals.length*.95)-1];
  const slow=intervals.filter(ms=>ms>50.5).length;
  const pause=Math.round(intervals[intervals.length-1]);
  const detail=adaptiveMs>0?'Adattivo '+(adaptiveMs/1000).toFixed(1)+' s':'Standard';
  const trace=peak&&Number.isFinite(peak.work)?
   '\nA '+(peak.at/1000).toFixed(1)+' s · disegno '+Math.round(peak.work)+' ms'+
   '\n'+(peak.triangles/1e6).toFixed(2)+' milioni di triangoli':'';
  result.textContent=GameI18n.city(currentCity)+' · '+homes.length+' case\n'+fps.toFixed(1)+' FPS medi · P95 '+Math.round(p95)+' ms\n'+slow+' intervalli oltre 50 ms'+split+'\n'+detail+' · Max '+pause+' ms'+trace;
  result.style.display='block';action.textContent='Ripeti la prova 4';
 }
 function tick(t){
  if(!run)return;
  if(!active||document.hidden||group!==run.sceneGroup||CityLoading.isBusy()){stop(false);return}
  // lastRenderedFrame advances only when animate accepts a city frame.
  if(lastRenderedFrame!==run.last){
   run.last=lastRenderedFrame;
   if(run.start===null)run.start=t;
   else{
    const gap=t-run.previous;
    run.intervals.push(gap);
    // Attribute the gap to the frame at its start. The CPU timing
    // includes submission to WebGL, not asynchronous GPU completion.
    if(!run.peak||gap>run.peak.gap){
     run.peak={gap,at:run.previous-run.start,work:run.work,triangles:run.triangles};
    }
    if(run.adaptive)run.adaptiveMs+=gap;
   }
   run.work=group.motionProbe.work;
   run.triangles=group.motionProbe.triangles;
   run.adaptive=!!group.panorama?.active;
   run.previous=t;
   const progress=Math.min(1,(t-run.start)/20000);
   if(progress===1){stop(true);return}
   const angle=progress*2*Math.PI;
   azimuth=.68+angle;
   elevation=.64+.18*Math.sin(angle);
   distance=340-245*Math.sin(angle);
   target.x=80*Math.sin(angle);target.z=55*(1-Math.cos(angle));target.y=0;
   updateCamera();
   const remaining=Math.ceil((1-progress)*20);
   if(remaining!==run.remaining){run.remaining=remaining;action.textContent='Ferma · '+remaining+' s'}
  }
  run.raf=requestAnimationFrame(tick);
 }
 action.onclick=()=>{
  if(run){stop(false);return}
  if(!active||CityLoading.isBusy())return;
  reset();window.WorldNeighbors?.cancelFlight();
  group.motionProbe={};
  run={adaptiveMs:0,start:null,last:lastRenderedFrame,intervals:[],sceneGroup:group,origin:{target:{...target},azimuth,elevation,distance}};
  run.raf=requestAnimationFrame(tick);
 };
 function sync(){
  panel.hidden=!active;
  if(!active){stop(false);reset()}
 }
 document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target))stop(false)},true);
 document.addEventListener('keydown',()=>stop(false),true);
 document.addEventListener('visibilitychange',()=>stop(false));
 window.addEventListener('resize',()=>stop(false));
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 reset();sync();
})();
