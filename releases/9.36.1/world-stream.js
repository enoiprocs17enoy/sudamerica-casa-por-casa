/* One navigation session. Only the focused district may acquire the native
   street detail slot. Camera, search, labels and coarse layers never wait for it. */
(function(){
 'use strict';
 const D=WorldDistricts,rad=Math.PI/180,clampTo=(x,a,b)=>Math.max(a,Math.min(x,b));
 const geo=WorldCamera.create();
 let enabled=true,started,ready=false,labels=[],dirty=true;
 // Only the origin used by the local vertex buffers changes. geo is never
 // discarded or replaced, even while the street meshes are being built.
 let tile=null,flight=0,refinedAt=0;
 function angles(){geo.azimuth=azimuth;geo.elevation=elevation;}
 function sync(){
  angles();
  if(!tile)return;
  const o=D.origin(districtPage,currentCity);
  WorldCamera.absolute(geo,tile,target.x+o.x,target.z+o.z,distance);
 }
 let version=0,job,building=Promise.resolve(),detail='',spans,settle,oldWide=true;
 const id=()=>currentCity.id+'/'+districtPage;
 // A 34M city can be seen as a whole without annexing its neighbours.
 const scaleName=()=>!tile?(geo.h>.6?'space':geo.h>.13?'continent':geo.h>.0048?'country':'region'):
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
  if(geo.h>.002){geo.lead=null;return;}
  // Use only recent motion. A stationary finger predicts its own centre.
  const before=geo.lead;
  if(before&&before.x*x+before.z*z<0)predict(null);
  geo.lead={x,z};
  clearTimeout(leadTimer);
  const view=geo.lead;
  leadTimer=setTimeout(()=>{
   if(tile||view!==geo.lead)return;
   view.lead=null;
   if(ready&&enabled&&!document.hidden)approach();
  },240);
 }
 function predict(city,close=false){
  if(predicted===city&&nearStreet===close)return;
  nearStreet=close;
  predicted=city;clearTimeout(probe);
  if(!city){window.CityModels?.cancelWarm();if(!tile)WorldLod.cancel();return;}
  const id=WorldArchitecture.forCity(city).id;
  WorldLod.cancel(id);
  window.CityModels?.cancelWarm(close?id:undefined);
  probe=setTimeout(()=>{
   if(tile||predicted!==city)return;
   void WorldLod.load(city,true);
   if(close)probe=setTimeout(()=>{if(!tile&&predicted===city&&WorldLod.speculative()){
     void SceneAssets.district().catch(()=>{});
     window.CityModels?.warm(city);
    }},280);
  },close?90:180);
 }
 // Ignore label collisions for physical navigation. Use the same anchor
 // as the terrain mesh and allow a small hysteresis on the way out.
 function approach(){
  if(!ready||!spans||!WorldTerritory.ready||geo.h>.0012){predict(null);return;}
  let near,score=Infinity,visible,close=false,best=Infinity;
  for(const city of WorldSurface.candidates){
   const f=ref(city),span=extent(city);
   const p=WorldCamera.local(geo,f),{x,z,distance:d}=p;
   const gap=Math.hypot(x,z);
   // Choose the closest visible detail batch independently of label density.
   if(d<span*.88&&inside(x,z,span*.88)&&gap<best){
    visible={city,f,p};best=gap;
   }
   const lead=geo.lead;
   const fraction=(lead?Math.hypot(x+lead.x/f.east,z+lead.z/f.unit):gap)/d;
   const approaching=d<Math.min(span*4,45000);
   if(fraction<(approaching?.36:.105)&&fraction<score){
    near=city;score=fraction;close=approaching;
   }
  }
  if(!visible){predict(performance.now()<outboundUntil?null:near,close);return;}
  const {city,f,p}=visible;
  bind(city,f);
  target.x=p.x;target.z=p.z;target.y=0;distance=p.distance;
  updateCamera();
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
  if(tile&&slow>=3&&pressure<1)setPressure(1);
  if(tile&&slow>=8&&pressure<2)setPressure(2);
  if(slow>=3&&!originalRatio&&renderer.getPixelRatio()>.82){
   originalRatio=renderer.getPixelRatio();
   const stressed=typeof distance==='number'&&tile&&distance>3000&&window.WorldLod?.constrained;
   const floor=stressed?.52:.62;
   renderer.setPixelRatio(Math.max(floor,originalRatio*(stressed?.52:delta>48?.56:.68)));
  }
 }
 function announce(){
  document.body.classList.toggle('c6-earth',!tile);
  const wide=!tile;
  if(oldWide!==wide){oldWide=wide;window.dispatchEvent(new Event('world-view'));}
  invalidate();
 }
 function ref(city){
  const grid=WorldTerritory.address(city),gap=spans?(spans[city.id]||12):1;
  const lat=45.825-(grid.z+.5)/2224,cos=WorldCamera.cosLat(lat);
  // Fit the narrower geographic axis of the reserved C6 footprint.
  const unit=gap*.96*Math.min(1/2224,cos/1550)/(D.SIDE*D.WIDTH);
  return {lat,lng:WorldSurface.wrap(9.08+(grid.x+.5)/1550),unit,east:unit/cos};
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
  }).then(data=>{spans=data;if(tile){tile=ref(currentCity);sync();}invalidate()}).catch(()=>{});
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
    if(early&&!tile)Object.assign(geo,early.view);
    if(!tile){azimuth=geo.azimuth;elevation=geo.elevation;}
    renderer=early?.renderer||new THREE.WebGLRenderer({antialias:true,alpha:false});
    if(!early)renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,1.5));
    if(!early)$('threeLayer').appendChild(renderer.domElement);
    $('threeLayer').classList.add('active');$('threeLayer').style.opacity=1;
    WorldSurface.init(invalidate,focus);
    const el=renderer.domElement;
    const held=early?.points||new Map();
    let tap,ticket=0;
    const schedule=()=>{if(!ticket)ticket=requestAnimationFrame(()=>{ticket=0;if(!tile&&!ready)paint()})};
    const take=e=>{tap=held.size?null:e;held.set(e.pointerId,e);el.setPointerCapture(e.pointerId)};
    const move=e=>{
     const before=held.get(e.pointerId);
     if(!before||tile)return;
     held.set(e.pointerId,e);
     const other=held.size===2&&Array.from(held.values()).find(v=>v!==e);
     if(other){
      const pair=p=>[p,other].map(q=>({x:q.clientX,y:q.clientY}));
      applyTwoFingerNavigation(pair(before),pair(e),schedule);
     }else if(held.size===1)pan(e.clientX-before.clientX,e.clientY-before.clientY);
     schedule();
    };
    const end=e=>{
     if(e.type==='pointerup'&&tap?.pointerId===e.pointerId&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<5)pick(e);
     held.delete(e.pointerId);tap=null;
    };
    const wheel=e=>{if(tile)return;e.preventDefault();zoom(Math.exp(-clampTo(e.deltaY,-150,150)*.002),e.clientX,e.clientY);schedule();};
    el.addEventListener('pointerdown',take);el.addEventListener('pointermove',move);
    el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
    el.addEventListener('wheel',wheel,{passive:false});
    el.addEventListener('lostpointercapture',end);
    if(early?.painted&&!tile)labels=WorldSurface.draw(geo,renderer,true);
    else if(!tile)paint();
    await Promise.all([assets,territory]);
    window.installWorldEcology?.();
    el.removeEventListener('pointerdown',take);el.removeEventListener('pointermove',move);
    el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);el.removeEventListener('wheel',wheel);
    el.removeEventListener('lostpointercapture',end);
    if(ticket)cancelAnimationFrame(ticket);
    if(!makeScene(Array.from(held.values())))throw Error('3D engine unavailable');
    active=true;ready=true;if(tile){tile=ref(currentCity);sync();}
    document.body.classList.add('city-view');
    if(matchMedia('(max-width:720px), (max-height:480px)').matches)document.body.classList.add('wide-city');
    map.dragging.disable();map.scrollWheelZoom.disable();
    resumeCity();announce();resize();window.dispatchEvent(new Event('world-view'));
    // Keep shader setup off the opening frame and out of a pinch gesture.
    window.requestIdleCallback?.(deadline=>{
     if(tile||!enabled||lastMove||deadline.timeRemaining()<12)return;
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
 let wheelFrame=0,wheelDelta=0,wheelX=0,wheelY=0,wheelTime=0;
 function wheel(delta,x,y){
  if(flight){cancelAnimationFrame(flight);flight=0;}
  wheelX=x;wheelY=y;
  const amount=-clampTo(delta,-200,200)*.0012;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
   zoom(Math.exp(amount),x,y);updateCamera();return;
  }
  if(wheelDelta*amount<0)wheelDelta=0;
  wheelDelta=clampTo(wheelDelta+amount,-1,1);
  if(!wheelFrame){
   wheelTime=performance.now();
   wheelFrame=requestAnimationFrame(roll);
  }
 }
 function roll(now){
  const remaining=Math.exp(-clampTo(now-wheelTime,8,50)/53);
  const step=Math.abs(wheelDelta)<.005?wheelDelta:wheelDelta*(1-remaining);
  wheelTime=now;wheelDelta-=step;wheelFrame=0;
  zoom(Math.exp(step),wheelX,wheelY,true);updateCamera();
  if(wheelDelta)wheelFrame=requestAnimationFrame(roll);
 }
 function interrupt(){
  if(wheelFrame){cancelAnimationFrame(wheelFrame);wheelFrame=wheelDelta=0;}
  if(flight){cancelAnimationFrame(flight);flight=0;}
 }
 function projectPose(lat,lng,h){
  Object.assign(geo,{lat,lng,h});
  if(tile){
   const p=WorldCamera.local(geo,tile),o=D.origin(districtPage,currentCity);
   target.x=p.x-o.x;target.z=p.z-o.z;target.y=0;distance=p.distance;
   updateCamera();
  }else invalidate();
 }
 // Explicit navigation moves the same camera. Start with a wide arc on
 // long trips, then settle on the address without changing its bearing.
 function flyTo(lat,lng,h){
  interrupt();sync();
  const start={...geo},dl=WorldSurface.wrap(lng-start.lng),dy=lat-start.lat;
  const arc=Math.hypot(dl*WorldCamera.cosLat(lat),dy)*rad;
  const top=Math.max(start.h,h,Math.min(3.8,arc*2));
  const climb=Math.log(top/start.h),drop=Math.log(top/h);
  const duration=clampTo((climb+drop)*70+260,360,1950);
  const begin=performance.now();
  function step(now){
   const t=Math.min(1,Math.max(0,(now-begin)/duration)),path=(climb+drop)*t*t*(3-2*t);
   const range=top*Math.exp(-Math.abs(path-climb));
   const u=clampTo(.5+(path-climb)/4,0,1);
   const ease=u*u*(3-2*u);
   const mix=climb<2&&drop<2?t*t*(3-2*t):climb<2?Math.min(1,path/Math.min(2,drop)):drop<2?Math.max(0,1-(climb+drop-path)/Math.min(2,climb)):ease;
   projectPose(start.lat+dy*mix,WorldSurface.wrap(start.lng+dl*mix),t===1?h:range);
   flight=t<1?requestAnimationFrame(step):0;
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)projectPose(lat,lng,h);
  else flight=requestAnimationFrame(step);
 }
 function focus(key){
  const city=WorldAtlas.byId.get(key);
  if(!city||city.geoVerified===false)return;
  if(!ready||!spans||!WorldTerritory.ready){
   // A slow atlas must not turn a map tap into a direct street jump.
   flyTo(city.lat,city.lng,.0002);
   return;
  }
  const f=ref(city);
  if(WorldLod.speculative())void WorldLod.load(city,true);
  flyTo(f.lat,f.lng,385*f.unit*rad);
 }
 function overview(){
  window.CityJourney?.saveView();window.LaneLevels?.leave(true);
  $('card').style.display='none';clearAvatarLabels();clearResidentFocus();
  if(window.MundoExplore?.flying)MundoExplore.step(Infinity);
  flyTo(geo.lat,geo.lng,tile?.075:1.65);
 }
 function country(bounds,animate=false){
  const [[s,w],[n,e]]=bounds;
  const lat=(s+n)/2,lng=WorldSurface.wrap((w+e)/2),h=clampTo(Math.max(n-s,Math.abs(e-w)*innerHeight/innerWidth)*rad*1.52,.0001,2.4);
  if(animate)return flyTo(lat,lng,h);
  interrupt();projectPose(lat,lng,h);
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
    detail=address;refinedAt=performance.now();WorldBlocks.park();backoff=0;
    const warning=$('status');
    if(warning.onclick===retryDetail){warning.onclick=null;showCityStatus(' · '+count+' case');}
    if(tile){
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
 function retryDetail(){if(tile)void loadDetail(true);}
 function bind(city,f){
  if(window.WorldArchitecture){
   window.CityModels?.cancelLoad(WorldArchitecture.forCity(city).id);
   void WorldLod.load(city);
  }
  cancelPage();clearTimeout(settle);
  clearAvatarLabels();clearResidentFocus();window.LaneLevels?.leave(true);
  if(window.MundoExplore?.flying)MundoExplore.step(Infinity);
  if(city!==currentCity||!homes.length){
   detail='';previewCityId=null;
   districtData(city);
   updateCitySelection();renderMilestones();showCityStatus(' · '+count+' case');
  }
  else changePage(0);
  tile=f;geo.lead=null;clearTimeout(leadTimer);
  predicted=null;clearTimeout(probe);
  $('card').style.display='none';WorldBlocks.reset();announce();
 }
 // Compatibility for direct lot links and programmatic selection.
 function visit(key,options={}){
  const city=WorldAtlas.byId.get(key);
  if(!city||city.geoVerified===false)return Promise.resolve(false);
  interrupt();bind(city,ref(city));
  target={x:options.x||0,y:0,z:options.z||0};distance=options.distance||385;
  if(ready)updateCamera();else sync();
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
  if(!tile){interrupt();bind(city,ref(city));distance=385;target={x:0,y:0,z:0};sync();}
  const p=D.page(lot);
  if(p&&(!await watchGrowth(true)||city!==currentCity))return false;
  if(p!==districtPage){
   changePage(p);
   const h=localHome(lot);if(!h)return false;
   target={x:h.x,y:0,z:h.z};distance=145;
   if(ready)updateCamera();
  }
  return !!(await loadDetail()&&city===currentCity&&districtPage===p&&localHome(lot));
 }
 function enter(){
  if(!tile||!homes.length)return visit(currentCity.id);
  return loadDetail();
 }
 function refresh(){WorldBlocks.reset();invalidate();return loadDetail(true);}
 function coords(x,y){
  const box=renderer.domElement.getBoundingClientRect();
  return [(x-box.left-box.width*.5)/box.height,(box.top+box.height*.5-y)/box.height];
 }
 function ground(x,y){
  const [u,v]=coords(x,y);
  if(!tile){angles();return WorldCamera.point(geo,u,v);}
  const sin=Math.sin(elevation),den=sin-v*WorldCamera.screen*Math.cos(elevation);
  if(den<.09)return null;
  const right=distance*u*WorldCamera.screen*sin/den,forward=distance*v*WorldCamera.screen/den;
  const c=Math.cos(azimuth),s=Math.sin(azimuth);
  return {x:target.x+right*c-forward*s,z:target.z-right*s-forward*c};
 }
 function pin(point,x,y){
  if(!tile){
   angles();WorldCamera.pin(geo,point,...coords(x,y));invalidate();return;
  }
  const next=ground(x,y);
  if(!next)return;
  target.x+=point.x-next.x;target.z+=point.z-next.z;
 }
 function zoom(factor,x,y,scrolling=false){
  if(!scrolling)interrupt();
  movement();sync();
  const point=Number.isFinite(x)&&Number.isFinite(y)&&ground(x,y);
  const fromLat=geo.lat,fromLng=geo.lng,was=geo.h;
  geo.h=WorldCamera.zoom(was,factor);
  if(tile)distance=Math.max(12,geo.h/(tile.unit*rad));
  else geo.h=Math.max(geo.h,Math.min(was,2e-8));
  if(point)pin(point,x,y);
  if(tile){sync();return;}
  if(geo.h>was){
   outboundUntil=performance.now()+240;predict(null);trackLead(0,0);
  }else if(geo.h<was){
   outboundUntil=0;
   const lead=Math.min(3,geo.h/(was-geo.h));
   trackLead(WorldSurface.wrap(geo.lng-fromLng)*lead,(fromLat-geo.lat)*lead);
  }
  invalidate();
 }
 function pan(dx,dy){
  if(!enabled)return false;
  interrupt();angles();
  if(distant())movement();
  const height=Math.max(1,renderer.domElement.clientHeight);
  if(tile){
   const f=WorldCamera.screen*distance/height;
   const sin=Math.sin(azimuth),cos=Math.cos(azimuth),down=dy/Math.sin(elevation);
   target.x-=f*(dx*cos+down*sin);
   target.z+=f*(dx*sin-down*cos);
   sync();return true;
  }
  const lat=geo.lat,lng=geo.lng;
  WorldCamera.pan(geo,dx,dy,height);
  if(dx||dy)trackLead(WorldSurface.wrap(geo.lng-lng)*5,(lat-geo.lat)*5);
  invalidate();return true;
 }

 function distant(){
  if(!tile||!ready||cityBuildDepth>0||detail!==id())return true;
  // Avoid submitting a full city underneath a fully opaque distant LOD.
  return distance>=limit()||edge()>=.496;
 }
 // Reuse the native sky, water and landscape on both sides of the
 // street detail threshold. Keep the streamed surface outside its bounds.
 function hasBackdrop(){
  return tile&&ready&&!cityBuildDepth&&detail===id()&&distance<7200&&edge()<1.25;
 }
 function edge(){return Math.max(Math.abs(target.x)/D.WIDTH,Math.abs(target.z)/D.DEPTH);}
 function limit(){
  const h=renderer.domElement.clientHeight||innerHeight;
  return Math.min(2900,Math.max(1450,h*(WorldLod.constrained?2.45:3.1)));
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
  if(!tile||departing||job||!ready||distance>4400||distance<=3000||!WorldLod.speculative()){
   if(warmAddress){
    clearTimeout(warmTimer);warmAddress='';
    if(!job&&(!tile||departing))window.CityModels?.cancelWarm();
   }
   return;
  }
  if(!approaching||warmAddress===id()||detail===id())return;
  clearTimeout(warmTimer);
  const address=warmAddress=id();
  warmTimer=setTimeout(()=>{
   if(!tile||job||address!==id()||!WorldLod.speculative())return;
   void SceneAssets.district().catch(()=>{});
   window.CityModels?.warm(currentCity);
  },140);
 }
 function cameraChanged(){
  if(!enabled)return false;
  invalidate();
  sync();anticipateStreet();
  if(!tile){cancelPage();return true;}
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
     if(!tile||id()!==from||distance>3000||page*D.SIZE>=count)return;
     const next=D.origin(page,currentCity);
     target.x+=old.x-next.x;target.z+=old.z-next.z;
     changePage(page);updateCamera();void loadDetail();
    },110);
   }
  }else cancelPage();
  const span=extent(currentCity);
  if(distance>span||!inside(x,z,span)){
   tile=null;
   leaveDetail();announce();return true;
  }
  if(!job&&ready&&detail!==id()&&distance<=3000&&page===districtPage&&performance.now()>backoff){
   clearTimeout(settle);settle=setTimeout(()=>{if(tile&&!job&&distance<=3000)void loadDetail()},150);
  }
  return distant()&&!hasBackdrop();
 }
 // Between frames, use short posted tasks for CPU-only preparation.
 // Do not wait one vsync per invisible chunk, and do not submit GPU work
 // until the new selection is ready to replace the previous one.
 const work=typeof MessageChannel==='function'?new MessageChannel():null;
 let queued=false;
 function pump(){
  if(!work||queued||dirty||!ready||!tile||dragging||document.hidden||!WorldBlocks.pending)return;
  queued=true;work.port2.postMessage(0);
 }
 if(work)work.port1.onmessage=()=>{
  queued=false;
  if(dirty||!tile||dragging||document.hidden||!active||!distant()||!WorldBlocks.pending)return;
  if(navigator.scheduling?.isInputPending?.({includeContinuous:true}))return;
  if(WorldBlocks.advance())invalidate();else pump();
 };
 // In the narrow overlap between street LODs, composite the lighter
 // geometry at the current pose. Only one bounded texture is retained.
 // Never scale a stale screenshot after the camera has moved.
 let blendView;
 function compose(r,now){
  if(!tile||detail!==id())return;
  const smooth=THREE.MathUtils.smoothstep,end=limit();
  const outer=Math.max(smooth(distance,end*.79,end),smooth(edge(),.39,.496));
  const progress=smooth(now-refinedAt,0,320);
  const alpha=1-progress*(1-outer);
  if(alpha<.005){
   if(blendView){
    if(blendView.key)WorldBlocks.park();
    blendView.key='';
   }
   return;
  }
  sync();
  mixLayer(r,alpha,false);
 }
 function mixLayer(r,alpha,terrain){
  if(!blendView){
   const texture=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.LinearFilter});
   texture.texture.colorSpace=THREE.SRGBColorSpace;
   const overlay=new THREE.Scene(),lens=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
   const material=new THREE.MeshBasicMaterial({transparent:true,map:texture.texture,depthTest:false,depthWrite:false,toneMapped:false});
   const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
   quad.frustumCulled=false;overlay.add(quad);
   blendView={texture,overlay,lens,material,clear:new THREE.Color()};
  }
  const {texture,overlay,lens,material}=blendView;
  const {width:w,height:h}=r.domElement,scale=Math.min(1,960/Math.max(w,h));
  const light=WorldCamera.light.value;
  const key=[terrain,id(),count,target.x,target.z,target.y,distance,elevation,azimuth,w,h,light.x,light.y,light.z].join('/');
  if(terrain||blendView.key!==key||WorldBlocks.pending||dirty){
   texture.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
   const old=r.getRenderTarget(),clear=r.getClearColor(blendView.clear),opacity=r.getClearAlpha();
   dirty=false;
   try{
    r.setRenderTarget(texture);
    WorldCamera.offscreen.value=true;
    if(terrain)WorldSurface.draw(geo,r,false,currentCity);
    else{
     // Only rooftops and streets overlap. Never paint a second sky
     // or ground plane over the river and hills in the native scene.
     r.setClearColor(0,0);r.clear();
     WorldBlocks.draw(r,true);
    }
   }finally{
    WorldCamera.offscreen.value=false;
    r.setClearColor(clear,opacity);r.setRenderTarget(old);
   }
   blendView.key=key;
  }
  material.opacity=alpha;
  const auto=r.autoClear;r.autoClear=false;
  try{r.render(overlay,lens);}finally{r.autoClear=auto;}
 }
 function paint(){
  dirty=false;
  sync();
  if(!tile&&geo.h<=.0012){WorldSurface.cities(geo);approach();}
  else if(!tile)predict(null);
  WorldCamera.updateLight(geo,tile?currentCity:null);
  const local=hasBackdrop();
  if(local){
   drawWorldBackdrop();
   const smooth=THREE.MathUtils.smoothstep;
   const arrival=performance.now()-refinedAt;
   const amount=Math.max(smooth(distance,3750,7200),smooth(edge(),.68,1.25),1-smooth(arrival,0,320));
   if(amount>.005)mixLayer(renderer,amount,true);
   if(arrival<320)invalidate();
   WorldSurface.hide();labels=[];
  }else labels=WorldSurface.draw(geo,renderer,false,tile?currentCity:null);
  if(tile){WorldBlocks.draw(renderer,local);pump();}
 }
 let minute=-1;
 function frame(now){
  if(!enabled||!distant()){restoreResolution();return false;}
  if(geo.h<.105){
   const tick=Math.floor(Date.now()/60000);
   if(tick!==minute||window.CityLight?.changing&&hasBackdrop()){minute=tick;dirty=true;}
  }
  if(blendView)blendView.key='';
  if(tile&&window.MundoExplore?.flying)MundoExplore.step(now);
  if(!dirty&&tile&&WorldBlocks.pending){
   if(WorldBlocks.advance())paint();
   return true;
  }
  if(dirty){pace(now);paint();}
  else if(!dragging)restCity(1000);
  return true;
 }
 function pick(e){
  if(!enabled||!distant())return false;
  if(!tile){
   const rect=renderer.domElement.getBoundingClientRect();
   const hit=labels.find(p=>Math.abs(p.x-e.clientX+rect.left)<p.radius+4&&Math.abs(p.y-e.clientY+rect.top)<23);
   if(hit)focus(hit.city.id);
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
 window.WorldStream={relight:invalidate,redraw,compose,capture:paint,refined,start,enter,overview,country,visit,focus,interrupt,resolve,refresh,resetSector,zoom,wheel,pan,ground,pin,frame,pick,nearby,ref,camera:cameraChanged,
  get scale(){return scaleName()},get enabled(){return enabled},get wide(){return enabled&&!tile},get distant(){return enabled&&distant()},
  get detail(){return detail},get view(){sync();return {...geo}}};
 window.addEventListener('resize',invalidate);
 function resumeOutline(online){
  if(!tile)return;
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
  if(ready&&tile&&!job&&detail!==id()&&distance<=3000)void loadDetail();
 });
})();
