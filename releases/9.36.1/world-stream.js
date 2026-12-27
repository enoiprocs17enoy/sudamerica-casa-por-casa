/* One navigation session. Only the focused district may acquire the native
   street detail slot. Camera, search, labels and coarse layers never wait for it. */
(function(){
 'use strict';
 const D=WorldDistricts,rad=Math.PI/180,clampTo=(x,a,b)=>Math.max(a,Math.min(x,b));
 let enabled=true,started,ready=false,orbit={lat:32,lng:11,h:1.65},labels=[],dirty=true;
 let version=0,job,building=Promise.resolve(),detail='',spans,settle,oldWide=true;
 const id=()=>currentCity.id+'/'+districtPage;
 // A 34M city can be seen as a whole without annexing its neighbours.
 const scaleName=()=>orbit?(orbit.h>.6?'space':orbit.h>.13?'continent':orbit.h>.0048?'country':'region'):
   distance>3000?'city':distance>320?'district':'street';
 const inside=(x,z,span)=>Math.abs(x)<Math.min(span,D.SIDE*D.WIDTH*.5)&&Math.abs(z)<Math.min(span,D.SIDE*D.DEPTH*.5);
 function extent(city){
  return Math.max(8500,Math.ceil(Math.sqrt(Math.ceil((cityStates.get(city.id)?.count||city.pop)/D.SIZE)))*D.WIDTH*1.3);
 }
 function invalidate(){dirty=true;if(active)wakeCity();}
 // Adjust only the coarse layer during sustained slow gestures. Restore the
 // previous pixel ratio before handing control to the native street engine.
 let lastMove=0,slow=0,lastPaint=0,originalRatio=0,settled=0;
 let predicted,probe,waitingPage=-1,pageTimer,backoff=0,nearStreet=false;
 let leadTimer,outboundUntil=0;
 function trackLead(x,z){
  if(orbit.h>.002){orbit.lead=null;return;}
  // Use only recent motion. A stationary finger predicts its own centre.
  const before=orbit.lead;
  if(before&&before.x*x+before.z*z<0)predict(null);
  orbit.lead={x,z};
  clearTimeout(leadTimer);
  const view=orbit;
  leadTimer=setTimeout(()=>{
   if(view!==orbit)return;
   view.lead=null;
   if(ready&&enabled&&!document.hidden)approach();
  },240);
 }
 function predict(city,close=false){
  if(predicted===city&&nearStreet===close)return;
  nearStreet=close;
  predicted=city;clearTimeout(probe);
  if(!city){window.CityModels?.cancelWarm();if(orbit)WorldLod.cancel();return;}
  const id=WorldArchitecture.forCity(city).id;
  WorldLod.cancel(id);
  window.CityModels?.cancelWarm(close?id:undefined);
  probe=setTimeout(()=>{
   if(!orbit||predicted!==city)return;
   void WorldLod.load(city,true);
   if(close)probe=setTimeout(()=>{if(orbit&&predicted===city&&WorldLod.speculative()){
     void SceneAssets.district().catch(()=>{});
     window.CityModels?.warm(city);
    }},280);
  },close?90:180);
 }
 // Ignore label collisions for physical navigation. Use the same anchor
 // as the terrain mesh and allow a small hysteresis on the way out.
 function approach(){
  if(!ready||!spans||!WorldTerritory.ready||orbit.h>.0012){predict(null);return;}
  let near,score=Infinity,entry,close=false;
  for(const city of WorldSurface.candidates){
   const f=ref(city),span=extent(city),d=orbit.h/(rad*f.unit);
   const x=WorldSurface.wrap(orbit.lng-f.lng)*1550/(2224*f.unit),z=(f.lat-orbit.lat)/f.unit;
   if(d<span*.88&&inside(x,z,span*.88)){
    entry={city,x,z,distance:Math.max(120,d)};break;
   }
   const lead=orbit.lead||{x:0,z:0};
   const gap=Math.hypot(x+lead.x*1550/(2224*f.unit),z+lead.z/f.unit);
   const approaching=d<Math.min(span*4,45000);
   // A small centre under the next pinch only needs the outline.
   // Defer the megabyte-sized street pack until the street is close.
   const fraction=gap/d;
   if(fraction<(approaching?.36:.105)&&fraction<score){
    near=city;score=fraction;close=approaching;
   }
  }
  if(entry){
   predicted=null;clearTimeout(probe);void visit(entry.city.id,entry);
  }else predict(performance.now()<outboundUntil?null:near,close);
 }
 let settleFrame=0;
 function movement(){
  const t=performance.now();
  if(!lastMove)lastPaint=t;
  lastMove=t;
  clearTimeout(settled);
  if(settleFrame)cancelAnimationFrame(settleFrame);
  settled=setTimeout(afterGesture,450);
 }
 // A timer can fire between two overloaded frames of the same swipe.
 // Give the browser a chance to deliver the next input before restoring
 // full resolution. Never fight an ongoing gesture with a canvas resize.
 function afterGesture(){
  settleFrame=requestAnimationFrame(()=>{
   settleFrame=0;
   if(dragging){settled=setTimeout(afterGesture,250);return;}
   slow=fast=lastPaint=lastMove=0;
   setPressure(0);
   if(originalRatio){restoreResolution();invalidate();}
  });
 }
 function restoreResolution(){
  if(!originalRatio)return;
  renderer.setPixelRatio(originalRatio);originalRatio=0;
 }
 let pressure=0,fast=0;
 function setPressure(value){
  if(value===pressure)return;
  pressure=value;fast=0;WorldBlocks.pressure(pressure);invalidate();
 }
 function pace(now){
  if(!lastMove||!ready||document.hidden)return;
  now=Math.max(now,lastMove);
  const delta=now-lastPaint;
  lastPaint=now;
  if(delta<=0)return;
  fast=delta<24?fast+1:0;
  if(fast>22&&pressure)setPressure(pressure-1);
  slow=delta>37?Math.min(12,slow+(delta>100?4:1)):Math.max(0,slow-1);
  if(!orbit&&slow>=3&&pressure<1)setPressure(1);
  if(!orbit&&slow>=8&&pressure<2)setPressure(2);
  if(slow>=3&&!originalRatio&&renderer.getPixelRatio()>.82){
   originalRatio=renderer.getPixelRatio();
   const stressed=typeof distance==='number'&&!orbit&&distance>3000&&window.WorldLod?.constrained;
   const floor=stressed?.52:.62;
   renderer.setPixelRatio(Math.max(floor,originalRatio*(stressed?.52:delta>48?.56:.68)));
  }
 }
 function announce(){
  document.body.classList.toggle('c6-earth',!!orbit);
  if(oldWide!==!!orbit){oldWide=!!orbit;window.dispatchEvent(new Event('world-view'));}
  invalidate();
 }
 function ref(city){
  const grid=WorldTerritory.address(city),gap=spans?(spans[city.id]||12):1;
  return {lat:45.825-(grid.z+.5)/2224,lng:WorldSurface.wrap(9.08+(grid.x+.5)/1550),
    unit:gap*.96/(2224*D.SIDE*D.WIDTH)};
 }
 // A slow / interrupted plan request must not delay the globe or
 // silently assign a fallback layout to a registered address.
 const growthURL='releases/9.36.1/world-growth-v1.js?v=c7.1';
 let growthRequest;
 function watchGrowth(retry=false){
  if(window.WorldGrowth)return Promise.resolve(true);
  if(growthRequest)return growthRequest;
  growthRequest=new Promise(resolve=>{
   const current=!retry&&document.querySelector('script[src="'+growthURL+'"]');
   const node=current||document.createElement('script');
   const finish=()=>{
    clearTimeout(timer);
    node.removeEventListener('load',finish);
    node.removeEventListener('error',finish);
    growthRequest=null;
    if(window.WorldGrowth){WorldBlocks.reset();invalidate();}
    resolve(!!window.WorldGrowth);
   };
   const timer=setTimeout(finish,12000);
   node.addEventListener('load',finish);node.addEventListener('error',finish);
   if(!current){node.src=growthURL;document.head.appendChild(node);}
  });
  return growthRequest;
 }
 function loadClearances(){
  if(!spans)fetch('releases/9.36.1/c6-clearance.json').then(r=>{
   if(!r.ok)throw Error('World reservations');
   return r.json();
  }).then(data=>{spans=data;invalidate()}).catch(()=>{});
 }
 function start(){
  if(started)return started;
  started=(async()=>{
   try{
    document.body.classList.add('c6-live','c6-earth');
    const assets=SceneAssets.load(true);
    const territory=WorldTerritory.load();
    void watchGrowth();
    loadClearances();
    // The Earth can be explored even while the architectural engine starts.
    const early=WorldSurface.take();
    if(early&&orbit)orbit=early.view;
    renderer=early?.renderer||new THREE.WebGLRenderer({antialias:true,alpha:false});
    if(!early)renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,1.5));
    if(!early)$('threeLayer').appendChild(renderer.domElement);
    $('threeLayer').classList.add('active');$('threeLayer').style.opacity=1;
    WorldSurface.init(invalidate,visit);
    const el=renderer.domElement;
    const held=early?.points||new Map();
    let tap,ticket=0;
    const schedule=()=>{if(!ticket)ticket=requestAnimationFrame(()=>{ticket=0;if(orbit&&!ready)paint()})};
    const take=e=>{tap=held.size?null:e;held.set(e.pointerId,e);el.setPointerCapture(e.pointerId)};
    const move=e=>{
     const before=held.get(e.pointerId);
     if(!before||!orbit)return;
     held.set(e.pointerId,e);
     const other=held.size===2&&Array.from(held.values()).find(v=>v!==e);
     if(other){
      const gap=p=>Math.max(1,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
      zoom(gap(e)/gap(before),(other.clientX+before.clientX)*.5,(other.clientY+before.clientY)*.5);
     }
     if(held.size<=2)pan((e.clientX-before.clientX)/held.size,(e.clientY-before.clientY)/held.size);
     schedule();
    };
    const end=e=>{
     if(e.type==='pointerup'&&tap?.pointerId===e.pointerId&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<5)pick(e);
     held.delete(e.pointerId);tap=null;
    };
    const wheel=e=>{if(!orbit)return;e.preventDefault();zoom(Math.exp(-clampTo(e.deltaY,-150,150)*.002),e.clientX,e.clientY);schedule();};
    el.addEventListener('pointerdown',take);el.addEventListener('pointermove',move);
    el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
    el.addEventListener('wheel',wheel,{passive:false});
    el.addEventListener('lostpointercapture',end);
    if(early?.painted&&orbit)labels=WorldSurface.draw(orbit,renderer,true);
    else if(orbit)paint();
    await Promise.all([assets,territory]);
    window.installWorldEcology?.();
    el.removeEventListener('pointerdown',take);el.removeEventListener('pointermove',move);
    el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);el.removeEventListener('wheel',wheel);
    el.removeEventListener('lostpointercapture',end);
    if(ticket)cancelAnimationFrame(ticket);
    if(!makeScene(Array.from(held.values())))throw Error('3D engine unavailable');
    active=true;ready=true;
    document.body.classList.add('city-view');
    if(matchMedia('(max-width:720px), (max-height:480px)').matches)document.body.classList.add('wide-city');
    map.dragging.disable();map.scrollWheelZoom.disable();
    resumeCity();announce();resize();window.dispatchEvent(new Event('world-view'));
    // Keep shader setup off the opening frame and out of a pinch gesture.
    window.requestIdleCallback?.(deadline=>{
     if(!orbit||!enabled||lastMove||deadline.timeRemaining()<12)return;
     try{WorldBlocks.prime(renderer)}catch{/* Ordinary lazy compilation remains available. */}
    });
    return true;
   }catch(error){
    enabled=false;ready=false;active=false;
    document.body.classList.remove('c6-earth','c6-live','city-view');
    $('threeLayer').classList.remove('active');$('threeLayer').style.opacity=0;
    if(!threeReady){renderer?.domElement.remove();renderer?.dispose();renderer=undefined;}
    ensureMapLand();map.dragging.enable();map.scrollWheelZoom.enable();map.invalidateSize();
    cityLoadingError(error);return false;
   }
  })();
  return started;
 }
 function redraw(){WorldBlocks.reset();invalidate();}
 function refined(){WorldBlocks.refine();invalidate();}
 function leaveDetail(){
  cancelPage();clearTimeout(settle);clearTimeout(probe);predicted=null;
  if(job){version++;job=null;cityEntryPromise=null;}
  window.CityModels?.cancelLoad();WorldLod.cancel();WorldBlocks.park();
 }
 function overview(){
  leaveDetail();
  window.CityJourney?.saveView();window.LaneLevels?.leave(true);
  $('card').style.display='none';clearAvatarLabels();clearResidentFocus();
  if(window.MundoExplore?.flying)MundoExplore.step(Infinity);
  if(orbit)orbit={lat:32,lng:11,h:1.65};
  else orbit={lat:currentCity.lat,lng:currentCity.lng,h:.075};
  announce();
 }
 function country(bounds){
  leaveDetail();
  const [[s,w],[n,e]]=bounds;
  orbit={lat:(s+n)/2,lng:WorldSurface.wrap((w+e)/2),h:clampTo(Math.max(n-s,Math.abs(e-w)*innerHeight/innerWidth)*rad*1.52,.0001,2.4)};
  announce();
 }
 function changePage(page){
  if(page===districtPage)return;
  detail='';districtPage=page;
  homes=createHomes(count);
  shopPurchases.length=0;
  if(!page)for(let i=0;i<cityStates.get(currentCity.id).shops;i++)shopPurchases.push(shopLot(i));
  window.WorldSearch?.rememberResidents(currentCity,homes);
  $('card').style.display='none';clearResidentFocus();clearAvatarLabels();
  renderMilestones();WorldBlocks.reset();invalidate();
 }
 function resetSector(){
  shopPurchases.length=0;
  for(let i=0;i<cityStates.get(currentCity.id).shops;i++)shopPurchases.push(shopLot(i));
  target={x:0,y:0,z:0};distance=420;
 }
 function loadDetail(force=false){
  clearTimeout(settle);
  const address=id(),city=currentCity,page=districtPage;
  if(!force&&job?.key===address&&job.seq===version)return job.promise;
  if(!force&&detail===address&&!cityBuildDepth&&group?.userData.cityId===city.id&&group.userData.sector===page){
   if(job){version++;job=null;cityEntryPromise=null;}
   updateCamera();return Promise.resolve(true);
  }
  const seq=++version,live=()=>seq===version&&currentCity===city&&page===districtPage;
  const promise=(async()=>{
   if(!await start()||!live())return false;
   const outline=WorldLod.current(city)?null:WorldLod.load(city);
   // On a slow link let the requested silhouette take the first few
   // packets. Never hold the native scene on a failed or stale request.
   if(outline&&!WorldLod.speculative()&&!CityModels.active(city)){
    await Promise.race([outline,new Promise(done=>setTimeout(done,550))]);
    if(!live())return false;
   }
   const plans=Promise.all([prepareTerritory(city),SceneAssets.plazas()]).then(()=>{
    if(live()&&!page){WorldBlocks.resetPlaza();invalidate();}
   });
   const tasks=[plans,SceneAssets.district(),SceneAssets.centre(city),
    Promise.resolve(HouseShowcase.loadCity(city,page)).then(()=>{if(live())redraw()}),CityModels.load(city)];
   if(count>D.SIZE&&outline)tasks.push(Promise.race([outline,new Promise(resolve=>setTimeout(resolve,1400))]));
   await Promise.all(tasks);
   if(!live())return false;
   // Only one generator mutates the native scene graph at a time.
   const run=building.then(async()=>{
    if(!live())return false;
    detail='';
    updateLocalWorks();
    await rebuildResponsive(live);
    if(!live())return false;
    detail=address;WorldBlocks.reset();WorldBlocks.park();backoff=0;
    const warning=$('status');
    if(warning.onclick===retryDetail){warning.onclick=null;showCityStatus(' · '+count+' case');}
    if(!orbit){
     updateCamera();invalidate();
     window.MundoExplore?.entered();
     if(!page)void ensureCitySquare(city);
    }
    return true;
   });
   building=run.catch(()=>false);
   return run;
  })().catch(error=>{
   if(live()){
    console.error('Dettagli della città',error);
    const warning=$('status');warning.textContent=cityLoadingMessage;
    backoff=performance.now()+4000;warning.onclick=retryDetail;
   }
   return false;
  }).finally(()=>{
   if(job?.seq===seq)job=null;
   if(cityEntryPromise===promise)cityEntryPromise=null;
  });
  job={key:address,seq,promise};cityEntryPromise=promise;
  return promise;
 }
 function retryDetail(){if(!orbit)void loadDetail(true);}
 function visit(key,options={}){
  const city=WorldAtlas.byId.get(key);
  if(!city||city.geoVerified===false)return Promise.resolve(false);
  if(window.WorldArchitecture){
   window.CityModels?.cancelLoad(WorldArchitecture.forCity(city).id);
   void WorldLod.load(city);
  }
  cancelPage();clearTimeout(settle);
  clearAvatarLabels();clearResidentFocus();window.LaneLevels?.leave(true);
  if(window.MundoExplore?.flying)MundoExplore.step(Infinity);
  if(city!==currentCity||!homes.length){detail='';selectCity(city.id,false,false,true);}
  else changePage(0);
  orbit=null;WorldSurface.hide();
  predicted=null;clearTimeout(probe);
  overhead=false;
  target={x:options.x||0,y:0,z:options.z||0};distance=options.distance||385;azimuth=options.distance?0:.68;elevation=options.distance?.98:.66;
  $('card').style.display='none';WorldBlocks.reset();announce();
  if(ready)updateCamera();
  if(options.distance>3000){
   version++;detail='';job=null;cityEntryPromise=null;
   return Promise.resolve(true);
  }
  return loadDetail();
 }
 async function resolve(city,lot){
  if(!D.valid(lot)||currentCity!==city)return false;
  cancelPage();
  if(lot>count){
   try{
    const n=await CommunityHomes.latest(city);
    if(currentCity!==city||lot>n)return false;
    if(n>count)setCountNow(n,()=>{});
   }catch{return false;}
  }
  if(orbit){orbit=null;WorldSurface.hide();announce();}
  const p=D.page(lot);
  if(p&&(!await watchGrowth(true)||city!==currentCity))return false;
  if(p!==districtPage){
   changePage(p);
   const h=localHome(lot);if(!h)return false;
   target={x:h.x,y:0,z:h.z};distance=145;elevation=.9;azimuth=.5;
   if(ready)updateCamera();
  }
  return !!(await loadDetail()&&city===currentCity&&districtPage===p&&localHome(lot));
 }
 function enter(){
  if(orbit||!homes.length)return visit(currentCity.id);
  return loadDetail();
 }
 function refresh(){WorldBlocks.reset();invalidate();return loadDetail(true);}
 function ground(x,y){
  const box=renderer.domElement.getBoundingClientRect();
  const scale=2*Math.tan(53*Math.PI/360)/box.height;
  const u=(x-box.left-box.width*.5)*scale,v=(box.top+box.height*.5-y)*scale;
  const sin=Math.sin(elevation),den=sin-v*Math.cos(elevation);
  if(den<.09)return null;
  const right=distance*u*sin/den,forward=distance*v/den,c=Math.cos(azimuth),s=Math.sin(azimuth);
  return {x:target.x+right*c-forward*s,z:target.z-right*s-forward*c};
 }
 function pin(point,x,y){
  const next=ground(x,y);
  if(!next)return;
  target.x+=point.x-next.x;target.z+=point.z-next.z;
 }
 function zoom(factor,x,y){
  movement();
  factor=clampTo(factor,.2,5);
  if(orbit){
   const fromLat=orbit.lat,fromLng=orbit.lng;
   const next=clampTo(orbit.h/Math.pow(factor,1.8),.00000005,3.8);
   if(Number.isFinite(x)&&Number.isFinite(y)){
    const box=renderer.domElement.getBoundingClientRect();
    WorldSurface.anchor(orbit,next,(x-box.left-box.width*.5)/box.height,(box.top+box.height*.5-y)/box.height);
    orbit.lat=clampTo(orbit.lat,-89.95,89.95);
   }
   if(next>orbit.h){
    outboundUntil=performance.now()+240;predict(null);trackLead(0,0);
   }else if(next<orbit.h){
    outboundUntil=0;
    // The true anchor includes the tilt and date line wrapping.
    const lead=Math.min(3,next/(orbit.h-next));
    trackLead(WorldSurface.wrap(orbit.lng-fromLng)*lead,(fromLat-orbit.lat)*lead);
   }
   orbit.h=next;
   invalidate();
   return;
  }
  const point=Number.isFinite(x)&&Number.isFinite(y)&&ground(x,y);
  distance=clampTo(distance/Math.pow(factor,distance>2200?1.7:1),12,900000);
  if(point)pin(point,x,y);
 }
 function pan(dx,dy){
  if(!enabled)return false;
  if(distant())movement();
  if(!orbit){
   if(!distant())return false;
   const f=distance/Math.max(1,renderer.domElement.clientHeight);
   const sin=Math.sin(azimuth),cos=Math.cos(azimuth),down=dy/Math.max(.22,Math.sin(elevation));
   target.x-=f*(dx*cos+down*sin);
   target.z+=f*(dx*sin-down*cos);
   return true;
  }
  const scale=orbit.h/(rad*Math.max(1,renderer.domElement.clientHeight));
  const dl=-dx*scale/Math.max(.02,Math.cos(orbit.lat*rad));
  if(dx||dy)trackLead(dl*5,-dy*scale*5);
  orbit.lng=WorldSurface.wrap(orbit.lng+dl);
  orbit.lat=clampTo(orbit.lat+dy*scale,-89.95,89.95);
  invalidate();return true;
 }
 let overhead=false;
 function distant(){
  if(orbit||!ready||cityBuildDepth>0||detail!==id())return true;
  // Reinstate the street renderer only once the gesture has moved clear
  // of the boundary. Keep explicit entries at 3000 in the native scene.
  overhead=distance>(overhead?2840:3050);
  return overhead||
   Math.abs(target.x)>D.WIDTH*.5||Math.abs(target.z)>D.DEPTH*.5;
 }
 function cancelPage(){
  if(waitingPage<0)return;
  clearTimeout(pageTimer);waitingPage=-1;
 }
 let warmAddress='',warmTimer,previousRange=0;
 function anticipateStreet(){
  const approaching=distance<previousRange;
  const departing=distance>previousRange;
  previousRange=distance;
  if(orbit||departing||job||!ready||distance>4400||distance<=3000||!WorldLod.speculative()){
   if(warmAddress){
    clearTimeout(warmTimer);warmAddress='';
    if(!job&&(orbit||departing))window.CityModels?.cancelWarm();
   }
   return;
  }
  if(!approaching||warmAddress===id()||detail===id())return;
  clearTimeout(warmTimer);
  const address=warmAddress=id();
  warmTimer=setTimeout(()=>{
   if(orbit||job||address!==id()||!WorldLod.speculative())return;
   void SceneAssets.district().catch(()=>{});
   window.CityModels?.warm(currentCity);
  },140);
 }
 function cameraChanged(){
  if(!enabled)return false;
  invalidate();
  anticipateStreet();
  if(orbit){cancelPage();return true;}
  elevation=clampTo(elevation,.22,1.55);
  const old=D.origin(districtPage,currentCity),x=target.x+old.x,z=target.z+old.z;
  const page=D.index(Math.round(x/D.WIDTH),Math.round(z/D.DEPTH),currentCity);
  // During a long pan the camera is absolute, relative to the old
  // origin. Do not materialise thousands of residents for transit pages.
  if(page>=0&&page!==districtPage&&page*D.SIZE<count&&distance<=3000){
   if(waitingPage!==page){
    cancelPage();clearTimeout(settle);waitingPage=page;
    const from=id();
    pageTimer=setTimeout(()=>{
     waitingPage=-1;
     if(orbit||id()!==from||distance>3000||page*D.SIZE>=count)return;
     const next=D.origin(page,currentCity);
     target.x+=old.x-next.x;target.z+=old.z-next.z;
     changePage(page);updateCamera();void loadDetail();
    },110);
   }
  }else cancelPage();
  const span=extent(currentCity);
  if(distance>span||!inside(x,z,span)){
   const center=ref(currentCity);
   orbit={lat:center.lat-z*center.unit,lng:WorldSurface.wrap(center.lng+x*center.unit*2224/1550),h:Math.max(.00000005,center.unit*distance*rad)};
   leaveDetail();announce();return true;
  }
  if(!job&&ready&&detail!==id()&&distance<=3000&&page===districtPage&&performance.now()>backoff){
   clearTimeout(settle);settle=setTimeout(()=>{if(!orbit&&!job&&distance<=3000)void loadDetail()},150);
  }
  return distant();
 }
 // Between frames, use short posted tasks for CPU-only preparation.
 // Do not wait one vsync per invisible chunk, and do not submit GPU work
 // until the new selection is ready to replace the previous one.
 const work=typeof MessageChannel==='function'?new MessageChannel():null;
 let queued=false;
 function pump(){
  if(!work||queued||dirty||!ready||orbit||dragging||document.hidden||!WorldBlocks.pending)return;
  queued=true;work.port2.postMessage(0);
 }
 if(work)work.port1.onmessage=()=>{
  queued=false;
  if(dirty||orbit||dragging||document.hidden||!active||!distant()||!WorldBlocks.pending)return;
  if(navigator.scheduling?.isInputPending?.({includeContinuous:true}))return;
  if(WorldBlocks.advance())invalidate();else pump();
 };
 function paint(){
  dirty=false;
  if(orbit){
   labels=WorldSurface.draw(orbit,renderer);
   approach();
  }else{WorldBlocks.draw(renderer);pump();}
 }
 function frame(now){
  if(!enabled||!distant()){restoreResolution();return false;}
  if(!orbit&&window.MundoExplore?.flying)MundoExplore.step(now);
  if(!dirty&&!orbit&&WorldBlocks.pending){
   if(WorldBlocks.advance())paint();
   return true;
  }
  if(dirty){pace(now);paint();}
  else if(!dragging)restCity(1000);
  return true;
 }
 function pick(e){
  if(!enabled||!distant())return false;
  if(orbit){
   const rect=renderer.domElement.getBoundingClientRect();
   const hit=labels.find(p=>Math.abs(p.x-e.clientX+rect.left)<p.radius+4&&Math.abs(p.y-e.clientY+rect.top)<23);
   if(hit)void visit(hit.city.id);
  }else{
   const hit=WorldBlocks.pick(e);
   if(hit?.id>0)void CityUI.openLot(currentCity,hit.id);
   else if(hit){target={x:hit.x,y:0,z:hit.z};distance=Math.max(180,Math.min(1400,distance*.25));updateCamera();}
  }
  return true;
 }
 function nearby(){
  if(!enabled)return null;
  const {lat,lng}=currentCity;
  return WorldAtlas.visible({getSouth:()=>lat-1,getNorth:()=>lat+1,getWest:()=>lng-1,getEast:()=>lng+1})
   .filter(c=>c!==currentCity&&c.geoVerified!==false)
   .map(city=>({city,distance:map.distance([lat,lng],[city.lat,city.lng])})).sort((a,b)=>a.distance-b.distance).slice(0,40);
 }
 window.WorldStream={redraw,refined,start,enter,overview,country,visit,resolve,refresh,resetSector,zoom,pan,ground,pin,frame,pick,nearby,ref,camera:cameraChanged,
  get scale(){return scaleName()},get enabled(){return enabled},get wide(){return enabled&&!!orbit},get distant(){return enabled&&distant()},
  get detail(){return detail},get view(){return orbit&&{...orbit}}};
 window.addEventListener('resize',invalidate);
 function resumeOutline(online){
  if(orbit)return;
  const pack=WorldLod.current(currentCity);
  if(pack&&online)pack.retry=pack.shopRetry=0;
  void WorldLod.load(currentCity);
  if(pack&&(pack.parent||pack.basic))WorldBlocks.refine();
 }
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){WorldLod.cancel();predict(null);window.CityModels?.cancelWarm();restoreResolution();}
  else {resumeOutline(false);invalidate();}
 });
 window.addEventListener('online',()=>{
  resumeOutline(true);
  backoff=0;void watchGrowth(true);loadClearances();WorldTerritory.load().then(invalidate);WorldSurface.reset();invalidate();
  if(ready&&!orbit&&!job&&detail!==id()&&distance<=3000)void loadDetail();
 });
})();
