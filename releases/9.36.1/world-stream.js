/* Geographic navigation. Visibility is computed from all projected reservations.
   Administrative records are a consumer, never the source of the draw list. */
(function(){
 'use strict';
 const D=WorldDistricts,rad=Math.PI/180,clampTo=(x,a,b)=>Math.max(a,Math.min(x,b));
 const geo=WorldCamera.navigation;
 let enabled=true,started,ready=false,labels=[],dirty=true;
 let flight=0,destination=0,spans;
 const windows=new Map(),layers=new Map(),profiles=new Set();
 let caption='';
 function invalidate(){dirty=true;if(active)wakeCity();}
 // An open sheet normally freezes its backdrop. Coalesce registry changes
 // into one submission so the frozen image cannot retain a former resident.
 let territoryPending=false;
 function refreshTerritory(){
  territoryPending=true;
  invalidate();
 }
 let lastMove=0,slow=0,lastPaint=0,originalRatio=0,settled=0;
 // An address is a local coordinate system for existing UI commands. A
 // camera gesture never takes coordinates back from the interface.
 let mirrored;
 function sync(){
  geo.azimuth=azimuth;geo.elevation=elevation;
  if(!mirrored||mirrored.city!==currentCity||mirrored.page!==districtPage)return;
  if(mirrored.x===target.x&&mirrored.z===target.z&&mirrored.d===distance)return;
  const o=D.origin(districtPage,currentCity);
  WorldCamera.absolute(geo,mirrored.f,target.x+o.x,target.z+o.z,distance);
  mirrored.x=target.x;mirrored.z=target.z;mirrored.d=distance;
 }
 function mirror(f){
  const o=D.origin(districtPage,currentCity),v=WorldCamera.local(geo,f);
  target.x=v.x-o.x;target.z=v.z-o.z;target.y=0;distance=v.distance;
  mirrored={city:currentCity,page:districtPage,f,x:target.x,z:target.z,d:distance};
 }
 // Screen-space culling for the whole viewport. Several reservations can
 // intersect one view, including when its centre lies between them.
 function collect(view,source,height,aspect,capacity){
  const list=[];
  const sin=Math.sin(view.azimuth),cos=Math.cos(view.azimuth);
  const tilt=Math.sin(view.elevation),flat=Math.cos(view.elevation);
  for(const city of source){
   const f=ref(city),{x,z,distance:d}=WorldCamera.local(view,f);
   const count=D.span(city,D.population(city));
   if(!count)continue;
   const pages=Math.ceil(count/D.SIZE);
   const px=D.WIDTH*height/Math.max(1,d)*Math.min(1,Math.sqrt(count/D.SIZE));
   const preview=simulation?.growth&&simulation.id===city.id;
   if(preview ? px<3 : (px<12&&pages<5)||px*Math.sqrt(pages)<32)continue;
   if(Math.abs(x)>D.WIDTH*D.SIDE+d*5*Math.max(1,aspect)||Math.abs(z)>D.DEPTH*D.SIDE+d*5)continue;
   const radius=D.radius(city,pages);
   const curved=D.curve(city);
   // An eye on the sand can be outside the last street even at
   // minimum zoom. Keep its beachfront in the visible bounds.
   const coast=D.front(city),edge=coast?.[7]?Math.abs(coast[5]):0;
   const sx=D.WIDTH*(radius+.5)+(curved?.xAxis?curved.peak*184:0)+(edge===1?184:0);
   const sz=D.DEPTH*(radius+.5)+(curved&&!curved.xAxis?curved.peak*92:0)+(edge===2?184:0);
   const dx=Math.max(0,Math.abs(x)-sx),dz=Math.max(0,Math.abs(z)-sz);
   if(dx>d*5*Math.max(1,aspect)||dz>d*5)continue;
   const ox=Math.min(sx,Math.max(-sx,x))-x,oz=Math.min(sz,Math.max(-sz,z))-z;
   const east=f.turn?ox*f.c-oz*f.s:ox,south=f.turn?ox*f.s+oz*f.c:oz;
   const forward=-(east*sin+south*cos),lateral=east*cos-south*sin;
   const depth=d+forward*flat;
   const pad=Math.min(Math.hypot(sx,sz),d*.9);
   if(depth+pad<=0||Math.abs(lateral)>depth*aspect*.53+pad||Math.abs(forward)*tilt>depth*.53+pad)continue;
   const grid=curved&&D.transform(city,x,z,true);
   const gx=Math.round((grid?grid.x:x)/D.WIDTH),gz=Math.round((grid?grid.z:z)/D.DEPTH);
   const page=pages===1?(gx||gz?-1:0):D.index(gx,gz,city);
   const occupied=page>=0&&page<pages&&D.pageSize(city,count,page)>0;
   const gap=Math.hypot(dx,dz)/d;
   const rank=(occupied?2:0)+Math.min(1,px/height)/(1+gap);
   list.push({city,f,count,x,z,hideLabel:!!preview,distance:d,page:occupied?page:-1,rank,px,
    weight:Math.min(1,Math.max(.05,px/height))/(1+gap)});
  }
  list.sort((a,b)=>b.rank-a.rank||a.city.id.localeCompare(b.city.id));
  list.length=Math.min(list.length,capacity);
  return list;
 }
 // Only profiles with resolvable facades occupy download slots. Equal
 // profiles share a single pending request and a single decoded pack.
 const retryProfile=new Map();
 const travel=new WeakMap();
 // One short look ahead, based on movement towards a real visible cell.
 // Do not request speculative assets on a metered or congested connection.
 function approaching(row,now){
  const prev=travel.get(row.city);
  const d=row.distance,range=Math.hypot(row.x,row.z,d);
  if(prev&&now-prev.t<45)return now<prev.until;
  const dt=prev?now-prev.t:Infinity;
  const closing=dt<350&&((prev.d-d)/d>.00055*dt||(prev.range-range)/range>.00075*dt);
  const until=closing?now+210:prev?.until||0;
  travel.set(row.city,{d,range,t:now,until});
  return now<until;
 }
 function plan(){
  windows.clear();layers.clear();
  const el=renderer.domElement,h=el.clientHeight||innerHeight;
  const list=ready&&spans&&WorldTerritory.ready&&geo.h<.012?
   collect(geo,WorldSurface.cities(geo),h,(el.clientWidth||innerWidth)/h,WorldLod.constrained?3:6):[];
  WorldLod.squaresFor(list);
  const wanted=new Map(),now=performance.now();
  const canWarm=pressure<2&&WorldLod.speculative();
  let next;
  for(const row of list){
   windows.set(row.city,row);
   if(!next&&canWarm&&approaching(row,now)){row.approach=true;next=row;}
   if(16*h/row.distance>(navigator.connection?.saveData?1.3:.55)&&wanted.size<(WorldLod.constrained?2:4)){
    wanted.set(WorldArchitecture.forCity(row.city).id,row.city);
   }
  }
  if(next&&16*h/next.distance>.31&&wanted.size<(WorldLod.constrained?2:4)){
   const id=WorldArchitecture.forCity(next.city).id;
   if(!wanted.has(id))wanted.set(id,next.city);
  }
  if(profiles.size!==wanted.size||Array.from(profiles).some(key=>!wanted.has(key))){
   profiles.clear();
   for(const key of wanted.keys())profiles.add(key);
   WorldLod.cancel(profiles);
  }
  for(const [key,city] of wanted){
   if(WorldLod.retain(city)||(retryProfile.get(key)||0)>performance.now())continue;
   const warm=city===next?.city&&16*h/next.distance<=.55;
   void WorldLod.load(city,warm,true).then(pack=>{
    if(!pack&&profiles.has(key))retryProfile.set(key,performance.now()+4000);
   });
  }
  return list;
 }
 let settleFrame=0,recovering=false,repeatedMove=false;
 function subpixel(){
  for(const a of windows.values())if(a.distance<=3000)return false;
  return true;
 }
 function movement(){
  const t=performance.now();
  repeatedMove=!!lastMove;
  if(!lastMove){
   lastPaint=t;
   // On a small device avoid compiling subpixel extrusions on the
   // first gesture. The same parcel texture carries the exact addresses.
   if(typeof WorldLod!=='undefined'&&WorldLod.constrained&&subpixel())setPressure(1);
  }
  recovering=false;lastMove=t;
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
   // Split the cost of restoring the silhouettes and the drawing buffer.
   if(pressure===2&&!recovering){
    recovering=true;setPressure(1);settled=setTimeout(afterGesture,125);return;
   }
   recovering=false;slow=fast=lastPaint=lastMove=0;
   setPressure(0);
   if(originalRatio)invalidate();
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
  if(!lastMove||recovering||!ready||document.hidden)return;
  now=Math.max(now,lastMove);
  const delta=now-lastPaint;
  lastPaint=now;
  if(delta<=0)return;
  fast=delta<24?fast+1:0;
  if(fast>22&&pressure)setPressure(pressure-1);
  slow=delta>37?Math.min(12,slow+(delta>100?4:1)):Math.max(0,slow-1);
  if(slow>=3&&pressure<1)setPressure(1);
  if(slow>=8&&pressure<2)setPressure(2);
  // A single jump to a direct address has already reached its final
  // pose. Never resize the drawing buffer twice just for that frame.
  if(repeatedMove&&slow>=3&&!originalRatio&&renderer.getPixelRatio()>.82){
   originalRatio=renderer.getPixelRatio();
   const stressed=typeof WorldLod!=='undefined'&&WorldLod.constrained&&subpixel();
   const floor=stressed?.52:.62;
   renderer.setPixelRatio(Math.max(floor,originalRatio*(stressed?.52:delta>48?.56:.68)));
  }
 }
 function announce(){
  window.dispatchEvent(new Event('world-view'));
  invalidate();
 }
 function ref(city){
  const shore=D.front(city);
  if(shore){
   const lat=shore[0]/1e8,lng=shore[1]/1e8;
   const unit=shore[2]/(6378137*rad*D.SIDE*D.WIDTH);
   const f={lat,lng,unit,east:unit/WorldCamera.cosLat(lat)};
   if(shore[4]){
    f.turn=shore[4];f.c=Math.cos(f.turn);f.s=Math.sin(f.turn);
   }
   if(D.trial){
    // Shore records anchor the FIRST old sector. Keep the centre of the
    // entire rotated reservation fixed when its sector pitch increases.
    const delta=(1-D.SIDE/83)*.5,offset=D.shift(city);
    const p=WorldCamera.absolute({},f,Math.sign(offset.x)*delta*D.WIDTH,Math.sign(offset.z)*delta*D.DEPTH,1);
    f.lat=p.lat;f.lng=p.lng;
   }
   return f;
  }
  const grid=WorldTerritory.address(city),gap=spans?(spans[city.id]||12):1;
  const lat=45.825-(grid.z+.5)/2224,cos=WorldCamera.cosLat(lat);
  // Fit the narrower geographic axis of the reserved C6 footprint.
  const unit=gap*.96*Math.min(1/2224,cos/1550)/(D.SIDE*D.WIDTH);
  return {lat,lng:WorldSurface.wrap(9.08+(grid.x+.5)/1550),unit,east:unit/cos,gap};
 }
 // A slow / interrupted plan request must not delay the globe or
 // silently assign a fallback layout to a registered address.
 const growthURL='releases/9.36.1/world-growth-c15.js?v=c15.3';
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
 let registry;
 function loadClearances(){
  if(!registry)registry=Promise.all([
   fetch('releases/9.36.1/c6-clearance.json').then(r=>{
    if(!r.ok)throw Error('World reservations');
    return r.json();
   }),
   // If the optional coast file is offline, keep the original reservations
   // for this session. Never move a city under a player after it appears.
   WorldRelief.fronts().catch(()=>({}))
  ]).then(([data,fronts])=>{
   // The simulation's reservation must exist before its first address.
   // A texture arriving later is never allowed to relocate a building.
   // The trial atlas already includes the insets and protected neighbours.
   // Preserve the local fallback if only the compressed atlas is offline.
   if(!fronts['ar-mar-del-plata']){
    for(const [id,entry] of Object.entries(window.WorldShores||{}))fronts[id]=entry[3];
    Object.assign(fronts,window.WorldShoreLots);
   }
   D.setFronts(fronts);spans=data;
   mirrored=null;
   WorldSurface.reset();invalidate();
  }).catch(()=>{registry=null;});
  return registry;
 }
 function start(){
  if(started)return started;
  started=(async()=>{
   try{
    const query=new URLSearchParams(location.search),n=Number(query.get('abitanti'));
    if(!D.publicHost&&!D.trial&&D.valid(n)&&n>D.SIZE&&query.has('city')&&!query.has('home')&&!query.has('lot'))
     simulation={id:query.get('city'),count:n,range:0,close:query.get('vista')==='spiaggia'};
    document.body.classList.add('c6-live');
    const assets=SceneAssets.load(true);
    const territory=WorldTerritory.load();
    void watchGrowth();
    loadClearances();
    // The Earth can be explored even while the architectural engine starts.
    const early=WorldSurface.take();
    azimuth=geo.azimuth;elevation=geo.elevation;
    renderer=early?.renderer||new THREE.WebGLRenderer({antialias:true,alpha:false});
    if(!early)renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,1.5));
    if(!early)$('threeLayer').appendChild(renderer.domElement);
    $('threeLayer').classList.add('active');$('threeLayer').style.opacity=1;
    WorldSurface.init(invalidate,focus);
    const el=renderer.domElement;
    el.addEventListener('webglcontextlost',()=>{submitted=null});
    const held=early?.points||new Map();
    let tap,ticket=0;
    const schedule=()=>{if(!ticket)ticket=requestAnimationFrame(()=>{ticket=0;if(!ready)paint()})};
    const take=e=>{tap=held.size?null:e;held.set(e.pointerId,e);el.setPointerCapture(e.pointerId)};
    const move=e=>{
     const before=held.get(e.pointerId);
     if(!before)return;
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
    const wheel=e=>{e.preventDefault();zoom(Math.exp(-clampTo(e.deltaY,-150,150)*.002),e.clientX,e.clientY);schedule();};
    el.addEventListener('pointerdown',take);el.addEventListener('pointermove',move);
    el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
    el.addEventListener('wheel',wheel,{passive:false});
    el.addEventListener('lostpointercapture',end);
    paint();
    await Promise.all([assets,territory]);
    window.installWorldEcology?.();
    el.removeEventListener('pointerdown',take);el.removeEventListener('pointermove',move);
    el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);el.removeEventListener('wheel',wheel);
    el.removeEventListener('lostpointercapture',end);
    if(ticket)cancelAnimationFrame(ticket);
    if(!makeScene(Array.from(held.values())))throw Error('3D engine unavailable');
    active=true;ready=true;mirrored=null;
    document.body.classList.add('city-view');
    if(matchMedia('(max-width:720px), (max-height:480px)').matches)document.body.classList.add('wide-city');
    map.dragging.disable();map.scrollWheelZoom.disable();
    resumeCity();announce();resize();window.dispatchEvent(new Event('world-view'));
    // Keep shader setup off the opening frame and out of a pinch gesture.
    window.requestIdleCallback?.(deadline=>{
     if(!enabled||lastMove||cardInputDelay()||deadline.timeRemaining()<12)return;
     try{WorldBlocks.prime(renderer)}catch{/* Ordinary lazy compilation remains available. */}
     window.requestIdleCallback(deadline=>{
      if(!enabled||lastMove||cardInputDelay()||deadline.timeRemaining()<15)return;
      try{WorldBlocks.primeSurface(renderer)}catch{/* Warm-up is optional. */}
     });
    });
    return true;
   }catch(error){
    enabled=false;ready=false;active=false;
    document.body.classList.remove('c6-live','city-view');
    $('threeLayer').classList.remove('active');$('threeLayer').style.opacity=0;
    if(!threeReady){renderer?.domElement.remove();renderer?.dispose();renderer=undefined;}
    ensureMapLand();map.dragging.enable();map.scrollWheelZoom.enable();map.invalidateSize();
    cityLoadingError(error);return false;
   }
  })();
  return started;
 }
 function redraw(profile){WorldBlocks.refine(profile);invalidate();}
 let wheelFrame=0,wheelDelta=0,wheelX=0,wheelY=0,wheelTime=0;
 function wheel(delta,x,y){
  destination++;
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
  destination++;
  if(wheelFrame){cancelAnimationFrame(wheelFrame);wheelFrame=wheelDelta=0;}
  if(flight){cancelAnimationFrame(flight);flight=0;}
 }
 function projectPose(lat,lng,h){
  Object.assign(geo,{lat,lng,h});
  locate();
  if(ready)setLens();
 }
 // Explicit navigation moves the same camera. Start with a wide arc on
 // long trips, then settle on the address without changing its bearing.
 function flyTo(lat,lng,h,look){
  interrupt();sync();
  const start={...geo},dl=WorldSurface.wrap(lng-start.lng),dy=lat-start.lat;
  const arc=Math.hypot(dl*WorldCamera.cosLat(lat),dy)*rad;
  const top=Math.max(start.h,h,Math.min(3.8,arc*2));
  const climb=Math.log(top/start.h),drop=Math.log(top/h);
  const duration=clampTo((climb+drop)*70+260,360,1950);
  const begin=performance.now();
  function frame(t){
   if(!look)return;
   const delta=look.azimuth-start.azimuth;
   azimuth=geo.azimuth=start.azimuth+Math.atan2(Math.sin(delta),Math.cos(delta))*t;
   elevation=geo.elevation=start.elevation+(look.elevation-start.elevation)*t;
  }
  function step(now){
   const t=Math.min(1,Math.max(0,(now-begin)/duration)),path=(climb+drop)*t*t*(3-2*t);
   const range=top*Math.exp(-Math.abs(path-climb));
   const u=clampTo(.5+(path-climb)/4,0,1);
   const ease=u*u*(3-2*u);
   const mix=climb<2&&drop<2?t*t*(3-2*t):climb<2?Math.min(1,path/Math.min(2,drop)):drop<2?Math.max(0,1-(climb+drop-path)/Math.min(2,climb)):ease;
   // A search flight covers the same distances as a pinch. Keep the
   // same adaptive budget while the view is moving and restore at rest.
   movement();frame(t*t*(3-2*t));
   projectPose(start.lat+dy*mix,WorldSurface.wrap(start.lng+dl*mix),t===1?h:range);
   flight=t<1?requestAnimationFrame(step):0;
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){frame(1);projectPose(lat,lng,h);}
  else flight=requestAnimationFrame(step);
 }
 // Wait for the geographic anchor only on an explicit destination. A
 // gesture or a newer search cancels the outstanding request.
 async function locateAddress(){
  interrupt();
  const token=destination;
  await Promise.all([loadClearances(),WorldTerritory.load(),started]);
  return token===destination&&enabled;
 }
 // Private growth preview. Only this browser tab gets the requested
 // population. Preserve the catalogue seed, shops and permanent plot order.
 let simulation;
 function seed(city,n){
  if(cityStates.get(city.id)?.count===n&&(city!==currentCity||count===n))return;
  if(currentCity.id===city.id){
   if(count!==n)setCountNow(n,()=>{});
  }
  else{
   const state=cityStates.get(city.id);
   cityStates.set(city.id,{shops:Math.max(1,Math.round(city.pop/28)),balloons:8,...state,count:n});
   D.populationChanged?.();
  }
 }
 // This control is opt-in. Keep the same frame and immutable addresses
 // while dragging. Only commit the full interactive roster on release.
 function growthControl(city,n){
  const sim=simulation,box=document.createElement('section');
  box.id='c16-growth';
  box.innerHTML='<strong></strong><output for="shore-houses"></output><input id="shore-houses" type="range" min="1000" step="1000" aria-label="Case simulate"><button type="button"></button>';
  const [name,total,slider,toggle]=box.children;
  name.textContent=GameI18n.city(city);
  slider.max=D.MAX;slider.value=n||50000;
  document.body.append(box);
  let frame=0;
  function refresh(){
   frame=0;
   sim.count=slider.valueAsNumber;
   D.sample(city,sim.count);
   invalidate();
  }
  function show(){
   total.value=slider.valueAsNumber.toLocaleString('it-IT')+' case';
   slider.setAttribute('aria-valuetext',total.value);
   toggle.textContent=sim.close?'Panoramica':sim.bay||!sim.curved?'Riva':'Lungomare';
  }
  function apply(){
   cancelAnimationFrame(frame);
   refresh();show();seed(city,sim.count);announce();
  }
  slider.oninput=()=>{
   show();
   if(!frame)frame=requestAnimationFrame(refresh);
  };
  slider.onchange=apply;
  toggle.onclick=()=>{
   if(sim.close)sim.close=false;
   else if(sim.curved&&!sim.bay)sim.bay=true;
   else{sim.bay=false;sim.close=true;}
   show();void populationView(city,ref(city));
  };
  sim.growth=true;
  sim.curved=!!D.curve(city)&&!sim.neighbor;
  sim.bay=sim.curved&&!sim.close&&new URLSearchParams(location.search).get('vista')==='lungomare';
  sim.dispose=()=>{
   cancelAnimationFrame(frame);
   box.remove();
   D.sample(city,D.MAX);seed(city,D.MAX);
   sim.growth=false;sim.count=D.MAX;
   invalidate();
  };
  refresh();show();
 }
 async function populationView(city,f){
  const token=destination;
  if(!await watchGrowth(true)||token!==destination)return;
  const n=simulation.growth?D.MAX:simulation.count;
  seed(city,simulation.count);
  if(simulation.close)return streetViewpoint(city,f);
  // Fit occupied sectors once, in the first city's camera frame. A
  // second town can have a different scale, latitude and street bearing.
  const restore=simulation.restore;
  simulation.restore=null;
  const bearing=restore?.azimuth??geo.azimuth;
  const a=bearing+(f.turn||0),c=Math.cos(a),s=Math.sin(a);
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  function fit(place,g){
   const b=bearing+(g.turn||0),cs=Math.cos(b),sn=Math.sin(b);
   const ratio=g.unit/f.unit,base=WorldCamera.local({lat:g.lat,lng:g.lng,h:1},f);
   const u0=c*base.x-s*base.z,v0=s*base.x+c*base.z;
   const w=(Math.abs(cs)*D.WIDTH+Math.abs(sn)*D.DEPTH)*ratio/2;
   const h=(Math.abs(sn)*D.WIDTH+Math.abs(cs)*D.DEPTH)*ratio/2;
   for(let i=0;i<Math.ceil(n/D.SIZE);i++){
    const {x,z}=D.origin(i,place),u=u0+(cs*x-sn*z)*ratio,v=v0+(sn*x+cs*z)*ratio;
    left=Math.min(left,u-w);right=Math.max(right,u+w);
    top=Math.min(top,v-h);bottom=Math.max(bottom,v+h);
   }
  }
  if(simulation.bay){
   // Frame the actual shoreline once. Dragging the slider must never
   // move the camera. A single block of sea is not enough for headlands.
   const curve=D.curve(city),edge=D.front(city)[5],shift=D.shift(city);
   const zero=(curve.xAxis?shift.z:shift.x)*23-(curve.values.length-1)/2;
   for(let i=0;i<curve.values.length;i++){
    const along=(zero+i)*curve.along;
    for(const depth of [-13,12]){
     const normal=(curve.values[i]+Math.sign(edge)*depth)*curve.unit;
     const x=curve.xAxis?normal:along,z=curve.xAxis?along:normal;
     const u=c*x-s*z,v=s*x+c*z;
     left=Math.min(left,u);right=Math.max(right,u);
     top=Math.min(top,v);bottom=Math.max(bottom,v);
    }
   }
  }else fit(city,f);
  const other=simulation.neighbor;
  if(other&&other.geoVerified!==false)fit(other,ref(other));
  const u=(left+right)/2,v=(top+bottom)/2;
  const fraction=simulation.bay ? .83 : simulation.growth&&innerWidth<520 ? .65 : D.trial?(other ? .69 : .76):.91;
  const range=Math.max((right-left)*innerHeight/innerWidth/fraction,(bottom-top)/.62)/WorldCamera.screen;
  simulation.range=range;
  const p=WorldCamera.absolute({},f,c*u+s*v,c*v-s*u,range);
  flyTo(p.lat,p.lng,p.h,restore);
 }
 async function focus(key){
  const city=WorldAtlas.byId.get(key);
  if(!city||city.geoVerified===false)return;
  if((!ready||!spans||!WorldTerritory.ready)&&!await locateAddress())return;
  if(!ready||!spans||!WorldTerritory.ready){
   // A failed atlas must not turn a map tap into a direct street jump.
   flyTo(city.lat,city.lng,.0002);
   return;
  }
  const f=ref(city);
  // A search supplies the destination early. Request its terrain before
  // the first frame of the flight rather than waiting for the last zoom.
  if(!navigator.connection?.saveData)WorldRegion.prime(f,invalidate);
  if(WorldLod.speculative())void WorldLod.load(city,true,true);
  if(D.trial){
   const q=new URLSearchParams(location.search);
   simulation?.dispose?.();
   const first=q.get('city')===key;
   const bend=first&&q.has('crescita')&&q.get('vista')==='curva';
   const seafront=first&&q.has('crescita')&&q.get('vista')==='baia';
   simulation={id:key,count:D.MAX,range:0,bend,seafront,close:seafront||bend||(first&&q.get('vista')==='spiaggia'),
    neighbor:first&&WorldAtlas.byId.get(q.get('vicina'))};
   if(q.has('crescita')&&D.front(city)?.[5])growthControl(city,Number(q.get('crescita')));
  }
  if(simulation?.id===key)return populationView(city,f);
  streetViewpoint(city,f);
 }
 function streetViewpoint(city,f){
  if(D.front(city)?.[5]){
   // Include the first streets and the beach on a search. Leave user
   // bearing and tilt untouched, as with any other geographic target.
   const {col,row}=WorldTerritory.square(city);
   const q=new URLSearchParams(location.search);
   const bookmark=!simulation&&q.get('city')===city.id&&['baia','spiaggia','curva'].includes(q.get('vista'))?q.get('vista'):'';
   const close=simulation?.growth||bookmark;
   const b=close&&WorldBeach.profile(city);
   if(b&&b.depths[b.home]){
    // Explicit coastal bookmarks only change the starting pose.
    // Pinch, wheel and ordinary search remain free.
    if(simulation)simulation.restore={azimuth:geo.azimuth,elevation:geo.elevation};
    const normal=b.xAxis?-b.sign*Math.PI/2:b.sign<0?0:Math.PI;
    const bend=(simulation?.bend||bookmark==='curva')&&WorldBeach.corner(b,city,D.population(city));
    const bay=simulation?.seafront||bookmark==='baia';
    if(simulation)simulation.seafront=simulation.bend=false;
    const spot=bend||WorldBeach.point(b,b.home,bay?1.9:1.64);
    const width=bay?(D.population(city)>D.SIZE?38:19):bend?Math.max(11,7.55*innerHeight/innerWidth):7.95;
    const p=WorldCamera.absolute({},f,spot.x,spot.z,92*width);
    flyTo(p.lat,p.lng,p.h,{azimuth:normal-(f.turn||0)+(bay?1.47:bend?Math.PI/2:1.4),elevation:bay?.395:bend?1.49:.41});
    return;
   }
   // Aim just inside the first seafront street. Frame about 200 m in
   // the trial so a wider reservation still shows individual blocks.
   const scale=close?11/9:1;
   const span=close?clampTo(200*D.SIDE/D.front(city)[2],.85,1.8):1;
   const p=WorldCamera.absolute({},f,col*184*scale,row*92*scale,D.WIDTH*span);
   flyTo(p.lat,p.lng,p.h);
  }else flyTo(f.lat,f.lng,385*f.unit*rad);
 }
 function overview(){
  simulation?.dispose?.();
  if(D.trial)simulation=null;
  window.CityJourney?.saveView();window.LaneLevels?.leave(true);
  $('card').style.display='none';clearAvatarLabels();clearResidentFocus();
  if(window.MundoExplore?.flying)MundoExplore.step(Infinity);
  flyTo(geo.lat,geo.lng,1.65);
 }
 function country(bounds,animate=false){
  const [[s,w],[n,e]]=bounds;
  const lat=(s+n)/2,lng=WorldSurface.wrap((w+e)/2),h=clampTo(Math.max(n-s,Math.abs(e-w)*innerHeight/innerWidth)*rad*1.52,.0001,2.4);
  if(animate)return flyTo(lat,lng,h);
  interrupt();projectPose(lat,lng,h);
 }
 function changePage(page){
  if(page===districtPage)return;
  districtPage=page;
  homes=createHomes(count);
  shopPurchases.length=0;
  if(!page)for(let i=0;i<cityStates.get(currentCity.id).shops;i++)shopPurchases.push(shopLot(i));
  window.WorldSearch?.rememberResidents(currentCity,homes);
  $('card').style.display='none';clearResidentFocus();clearAvatarLabels();
  renderMilestones();invalidate();
 }
 function resetSector(){
  shopPurchases.length=0;
  for(let i=0;i<cityStates.get(currentCity.id).shops;i++)shopPurchases.push(shopLot(i));
  target={x:0,y:0,z:0};distance=420;
 }
 async function loadDetail(force=false){
  if(!await start())return false;
  const city=currentCity,page=districtPage;
  // A requested card can wait for its own data. It never sets the old
  // page-wide entry lock, even on a deep link or a forced refresh.
  const data=await WorldProps.request(city,page,count,true,force);
  if(!data||city!==currentCity||page!==districtPage)return false;
  WorldProps.expose(data);
  invalidate();return true;
 }
 // Existing panels and game commands expect a local roster. Updating the
 // roster never repositions the camera, empties the draw list or cancels
 // any neighbouring geometry.
 function roster(city,page){
  if(D.trial)seed(city,D.population(city));
  if(city!==currentCity||!homes.length){
   previewCityId=null;
   districtData(city,page);
   if(page){clearResidentFocus();clearAvatarLabels();}
   updateCitySelection();renderMilestones();showCityStatus(' · '+count+' case');
  }
  if(page!==districtPage)changePage(page);
  const state=WorldProps.lookup(city,page);
  if(state&&state.count===count)WorldProps.expose(state);
  mirror(ref(city));
 }
 // Compatibility for direct lot links and programmatic selection.
 async function visit(key,options={}){
  const city=WorldAtlas.byId.get(key);
  if(!city||city.geoVerified===false)return Promise.resolve(false);
  if((!spans||!WorldTerritory.ready)&&!await locateAddress())return false;
  // A verified remote address can skip the entire core roster. Recheck
  // both occupancy and ownership after waiting for its geographic plan.
  let page=0;
  if(options.address){
   const {cityId,residentId:lot,houseId}=options.address;
   if(cityId!==key||!houseId||!D.valid(lot)||!options.live?.())return false;
   page=D.page(lot);
   if(page&&!await watchGrowth(true))return false;
   if(CommunityHomes.at(key,lot)?.id!==houseId||!(D.plots(city)?.has(lot)??(lot<=D.population(city))))return false;
  }
  if(options.live&&!options.live())return false;
  interrupt();
  const f=ref(city);
  const {col,row}=WorldTerritory.square(city);
  const origin=page?D.origin(page,city):null;
  WorldCamera.absolute(geo,f,options.x??origin?.x??col*184,options.z??origin?.z??row*92,options.distance||385);
  roster(city,page);invalidate();
  if(ready)setLens();
  // A verified deep link will resolve its exact sector immediately.
  // Never wait for the full first district before starting another one.
  if(options.deferDetail||options.distance>3000)return true;
  return loadDetail();
 }
 async function resolve(city,lot,request){
  if(!D.valid(lot)||!city)return false;
  if(city!==currentCity||!mirrored)roster(city,0);
  if(founded){
   if(!(D.plots(city)?.has(lot)??(lot<=count)))return false;
  }else if(lot>count){
   try{
    const verified=request&&request.live()&&CommunityHomes.at(city.id,lot)?.id===request.houseId;
    const n=verified?lot:await CommunityHomes.latest(city);
    if(currentCity!==city||lot>n||request&&!request.live())return false;
    if(n>count)setCountNow(n,()=>{});
   }catch{return false;}
  }
  const p=D.page(lot);
  if(p&&!window.WorldGrowth&&(!await watchGrowth(true)||city!==currentCity))return false;
  if(request&&!request.live())return false;
  if(p!==districtPage){
   roster(city,p);
   const h=localHome(lot);if(!h)return false;
   target={x:h.x,y:0,z:h.z};distance=145;
   if(ready)updateCamera();
  }
  // The original geometry and LOD scheduler own the camera. A verified
  // link already has its plot and styling, even on a slow sector request.
  if(request)return !!localHome(lot)&&CommunityHomes.at(city.id,lot)?.id===request.houseId;
  return !!(await loadDetail()&&city===currentCity&&districtPage===p&&localHome(lot));
 }
 function refresh(){WorldBlocks.reset();invalidate();return loadDetail(true);}
 function coords(x,y){
  const box=renderer.domElement.getBoundingClientRect();
  return [(x-box.left-box.width*.5)/box.height,(box.top+box.height*.5-y)/box.height];
 }
 function ground(x,y){
  sync();
  return WorldCamera.point(geo,...coords(x,y));
 }
 function pin(point,x,y){
  if(!point)return;
  sync();
  WorldCamera.pin(geo,point,...coords(x,y));
  locate();
 }
 function locate(){
  if(mirrored)mirror(mirrored.f);
  invalidate();
 }
 function zoom(factor,x,y,scrolling=false){
  if(!scrolling)interrupt();
  movement();sync();
  const point=Number.isFinite(x)&&Number.isFinite(y)&&ground(x,y);
  const old=geo.h;
  geo.h=WorldCamera.zoom(old,factor);
  // A minimum footprint for touch and near-plane precision, independent
  // of whether interactive models have arrived.
  for(const a of windows.values())if(a.page>=0)
   geo.h=Math.max(geo.h,Math.min(old,12*a.f.unit*rad));
  if(point)WorldCamera.pin(geo,point,...coords(x,y));
  locate();
 }
 function pan(dx,dy){
  if(!enabled)return false;
  interrupt();sync();movement();
  WorldCamera.pan(geo,dx,dy,renderer.domElement.clientHeight);
  locate();return true;
 }
 function edge(target){return Math.max(Math.abs(target.x)/D.WIDTH,Math.abs(target.z)/D.DEPTH);}
 // The outermost lot centres are 20.25 and 23.5 units from a seam.
 // At street scale let the native lots (including the neighbouring row)
 // fill the view right up to the verge. Blending a second entire city
 // over a selected house both hides details and costs another draw.
 function edgeBlend(target,distance){
  const smooth=THREE.MathUtils.smoothstep;
  const margin=Math.min(D.WIDTH*.5-Math.abs(target.x),D.DEPTH*.5-Math.abs(target.z));
  const near=1-smooth(margin,1,19);
  if(distance<=320)return near;
  const far=smooth(edge(target),.39,.496);
  return near+(far-near)*smooth(distance,320,1050);
 }
 function limit(count){
  const h=renderer.domElement.clientHeight||innerHeight;
  // The compact LOD preserves the address, profile and silhouette. Keep
  // several thousand high-poly interiors off the GPU at single-digit pixels.
  const dense=THREE.MathUtils.smoothstep(Math.min(count,D.SIZE),700,1650);
  const sparse=Math.min(2900,Math.max(1450,h*(WorldLod.constrained?2.45:3.1)));
  const near=Math.max(560,Math.min(1320,h*(WorldLod.constrained ? .84 : 1.18)));
  return sparse+(near-sparse)*dense;
 }
 // Project every visible address into the same metric. A higher tier can
 // finish asynchronously without any change to the navigation or menu.
 const due=new Map();
 function props(list){
  const high=[];
  let slots=WorldLod.constrained?2:3,budget=WorldLod.constrained?5200:10500;
  for(const a of list){
   layers.set(a.city,a);
   const threshold=limit(a.count);
   if(a.distance>threshold*(a.approach?1.72:1.35)||slots===0)continue;
   // An eye on the beach can be close to a buoy while every building is
   // remote. Measure from the edge of the street, including curved strips.
   // Keep the actual frontages in WorldBlocks instead of submitting all
   // interiors behind them. Leave a margin for the road and dragging.
   const coast=D.front(a.city);
   if(coast?.[7]&&WorldLod.current(a.city)){
    const ground=D.transform(a.city,a.x,a.z,true),xAxis=Math.abs(coast[5])===1;
    const gap=Math.sign(coast[5])*(xAxis?ground.x:ground.z)-(xAxis?D.WIDTH:D.DEPTH)/2;
    // A wide screen can also point back at the entire skyline from
    // offshore. Even the nearest possible eye then lies beyond the road.
    const offshore=WorldLod.constrained?Math.max(78,a.distance*.52):Math.max(310,a.distance+62);
    if(gap>offshore){
     const pack=WorldLod.current(a.city);
     if(pack.basic&&a.distance<280)WorldLod.refine(pack);
     continue;
    }
   }
   const page=a.page>=0?a.page:0,origin=D.origin(page,a.city);
   const p={x:a.x-origin.x,z:a.z-origin.z};
   const lots=D.length(a.count,page);
   if(lots>budget)continue;
   // At the outer edge a single occupied district can extend into the
   // viewport even when the map target is outside its reservation.
   if(a.count>D.SIZE){
    if(a.page<0)continue;
    if(D.curve(a.city)){
     const flat=D.transform(a.city,a.x,a.z,true),v=D.sector(page,a.city);
     p.x=flat.x-v.x*D.WIDTH;p.z=flat.z-v.z*D.DEPTH;
    }
    if(edgeBlend(p,a.distance)>=1)continue;
   }else{
    const bounds=D.frontage(a.city,lots),r=Math.min(1,Math.sqrt((lots+12)/D.SIZE));
    const dx=Math.max(0,Math.abs(p.x-(bounds?.x||0))-(bounds?.w||D.WIDTH*r)*.64);
    const dz=Math.max(0,Math.abs(p.z-(bounds?.z||0))-(bounds?.h||D.DEPTH*r)*.64);
    if(Math.hypot(dx,dz)>a.distance*.72)continue;
   }
   a.sector=page;a.draw=a.distance<threshold;
   // The existing prefetch window extends to at least 1.35. Both sides
   // of the geometry change can therefore use one sector depth texture.
   a.solarWeight=1-THREE.MathUtils.smoothstep(a.distance/threshold,1.05,1.32);
   high.push(a);slots--;budget-=lots;
  }
  for(const [key,timer] of due)if(!high.some(a=>key===a.city.id+'/'+a.sector)){
   clearTimeout(timer);due.delete(key);
  }
  for(const a of high){
   const {city,sector}=a,count=D.residents(city,a.count),key=city.id+'/'+sector;
   if(WorldProps.lookup(city,sector)?.count===count||WorldProps.busy(key,count)||due.has(key))continue;
   due.set(key,setTimeout(()=>{
    due.delete(key);
    void WorldProps.request(city,sector,count);
   },a.approach?48:95));
  }
  basis=high[0]||null;
  const visible=WorldProps.select(high);
  for(const s of visible){
   // A high-resolution sector replaces exactly its own plots. The rest
   // of a metropolis stays in the same frustum and retains its pick IDs.
   if(D.span(s.currentCity,s.count)<=D.SIZE&&!D.front(s.currentCity)?.[7])layers.delete(s.currentCity);
   else layers.get(s.currentCity).nativePage=s.districtPage;
  }
 }
 function cameraChanged(instantPose=false){
  if(!enabled)return false;
  // Rotating with two fingers and changing range through address
  // controls also move the camera. Model completions alone never do.
  const orbit=dragging&&(geo.azimuth!==azimuth||geo.elevation!==elevation);
  const zooming=mirrored&&mirrored.city===currentCity&&mirrored.page===districtPage&&
    mirrored.d>0&&distance>0&&Math.abs(distance-mirrored.d)>mirrored.d*.04;
  // flyToWorld assigned the final pose synchronously. An artificial
  // 450 ms gesture here would disable the queue limit behind a new sheet.
  // A real gesture that was in progress keeps its own recovery deadline.
  if(ready&&(orbit||(zooming&&!instantPose)))movement();
  sync();setLens();invalidate();return true;
 }
 // Between frames, use short posted tasks for CPU-only preparation.
 // Do not wait one vsync per invisible chunk, and do not submit GPU work
 // until the new selection is ready to replace the previous one.
 const work=typeof MessageChannel==='function'?new MessageChannel():null;
 let queued=false;
 function pump(){
  if(!work||queued||dirty||!ready||dragging||document.hidden||!WorldBlocks.pending)return;
  queued=true;work.port2.postMessage(0);
 }
 if(work)work.port1.onmessage=()=>{
  queued=false;
  if(dirty||dragging||document.hidden||!active||!WorldBlocks.pending)return;
  const delay=cardInputDelay();
  if(delay){
   // A resting camera may not schedule another draw. Keep a single wakeup
   // and recheck both the pending work and the input window on resumption.
   queued=true;
   setTimeout(()=>{queued=false;pump()},Math.ceil(delay));
   return;
  }
  if(navigator.scheduling?.isInputPending?.({includeContinuous:true}))return;
  if(WorldBlocks.advance())invalidate();else pump();
 };
 // All layers are ordinary children of one scene. World coordinates
 // are converted once into the floating frame around the current parcel.
 // Select the floating origin from coordinates, irrespective of HTTP,
 // decoding and model residency. A page finishing can never move the eye.
 let basis=null;
 function localFrame(){
  if(!basis)return null;
  const {city,f,sector}=basis,local=WorldCamera.local(geo,f);
  const o=D.origin(sector,city);
  return {x:local.x-o.x,y:0,z:local.z-o.z,range:local.distance};
 }
 // A single, scene-owned emitter. Its weather station is chosen in metres,
 // independently of the visible meshes, the caption and the user's selection.
 let air,station;
 function atmosphere(){
  if(!ready||!releaseSky||!window.CityStreets)return;
  if(!air){
   air=new THREE.Group();air.name='geographic-weather';
   air.userData.geographicWeather=true;scene.add(air);
  }
  const span=geo.h*6378137;
  air.visible=span<18000;
  if(!air.visible){scene.userData.weatherStation=null;return;}
  const cos=WorldCamera.cosLat(geo.lat);
  let nearest=null,best=Infinity;
  for(const place of WorldSurface.cities(geo)){
   const f=ref(place);
   const x=WorldCamera.wrap(f.lng-geo.lng)*cos,z=f.lat-geo.lat;
   const d=(x*x+z*z)*(place===station ? .9 : 1);
   if(d<best){nearest=place;best=d;}
  }
  if(best>.12*.12)nearest=null;
  scene.userData.weatherStation=nearest;
  air.visible=!!nearest;
  if(!nearest||nearest===station)return;
  // Changing location only, never on a new sector of the same city.
  // Keep the precipitation levels, cloud offsets and solar clock.
  for(const child of air.children.slice()){
   air.remove(child);child.geometry?.dispose();child.material?.dispose();
  }
  station=nearest;
  air.userData.cityId=station.id;
  installAtmosphere(air,station);
 }
 function setLens(){
  const el=renderer.domElement;
  WorldCamera.pose(geo,(el.clientWidth||innerWidth)/(el.clientHeight||innerHeight),localFrame());
 }
 function prepare(){
  if(!lastMove&&originalRatio)restoreResolution();
  if(ready&&!dirty){
   WorldCamera.updateLight(geo,scene.userData.weatherStation);
   return;
  }
  dirty=false;
  sync();
  const list=plan();
  // A camera above a promenade is outside the buildable rectangle.
  // Keep the original page for culling and picking. Resolve a separate
  // service address only when there is no occupied page under the target.
  let center=list.find(a=>a.page>=0&&a.distance<Math.max(9000,
   a.city.id===simulation?.id?simulation.range*1.12:0,
   a.count>D.SIZE?Math.sqrt(a.count/D.SIZE)*D.WIDTH*1.3:0));
  if(!center&&window.WorldBeach){
   for(const a of list){
    if(a.distance>=9000||!D.front(a.city)?.[7])continue;
    const page=WorldBeach.frontagePage(a.city,a.x,a.z,a.count);
    if(page>=0){a.servicePage=page;center=a;break;}
   }
  }
  if(center&&center.city.id===simulation?.id)center.hideLabel=true;
  const code=center?.city.id||'';
  if(caption!==code){
   caption=code;
   if(center&&D.trial)seed(center.city,D.population(center.city));
   announce();
  }
  if(ready)props(list);
  atmosphere();
  WorldCamera.updateLight(geo,ready?scene.userData.weatherStation:null);
  labels=WorldSurface.update(geo,renderer,windows,localFrame());
  WorldProps.position();
  window.MundoExplore?.placeOutline?.(windows,WorldCamera.world());
  WorldBlocks.update(renderer,layers);
  pump();
  if(ready){
   const w=WorldCamera.world();
   scene.fog.density=scene.fog.mcBase=.00158/Math.hypot(1,w.range/104);
   releaseSky.visible=geo.h<.05&&geo.elevation<camera.fov*Math.PI/360;
   if(releaseSky.visible){
    releaseSky.position.copy(camera.position);
    releaseSky.scale.setScalar(w.range/1200);
   }
  }
 }
 // Only used while the first scripts arrive. The same objects are retained.
 function paint(){
  prepare();
  const w=WorldCamera.world();
  renderer.render(w.scene,w.camera);
 }
 let minute=-1,lastCardPaint=-Infinity,paintSheet=false,lastYield=-Infinity;
 let buttonClick=false,controlUntil=0,lastCardClick=-Infinity;
 let inputUntil=0,burstEnd=-Infinity;
 let submitted=null;
 function stationary(){
  return !dragging&&!lastMove&&!flight&&!shooting&&!group.motionProbe&&
   !window.MundoExplore?.previewingClimate&&!window.MundoExplore?.flying&&!window.CityJourney?.running&&
   !window.CityLight?.changing&&!(air?.visible&&scene.userData.weatherStation&&
    (CityStreets.weather.precipitation>0||air.userData.transitioning));
 }
 function readingCard(){
  return (reduceCityMotion.matches||!v4.motion||window.WorldLod?.constrained)&&
    $('card')?.style.display==='block'&&stationary();
 }
 // Sector construction has its own MessageChannel. A pause of the render
 // loop alone cannot yield those tasks to the controls. Keep the pause
 // bounded even while a finger repeatedly taps the same button.
 function cardInputDelay(){
  if(!inputUntil)return 0;
  const left=inputUntil-performance.now();
  if(left>0&&!territoryPending&&readingCard())return left;
  inputUntil=0;
  return 0;
 }
 function quietStreet(){
  return !dirty&&!repaintSector&&!sectorWaiters.size&&!WorldBlocks.pending&&!WorldProps.pending&&
    WorldProps.visible.length&&$('card')?.style.display!=='block'&&stationary()&&
    !WorldProps.visible.some(s=>s.nearDetailBuild);
 }
 function limitQueue(){
  if(readingCard())return true;
  if(!controlUntil)return false;
  if(performance.now()>=controlUntil){controlUntil=0;return false;}
  return quietStreet();
 }
 function releaseFence(){
  if(!submitted)return;
  const {gl,fence}=submitted;
  submitted=null;
  if(!gl.isContextLost())gl.deleteSync(fence);
 }
 // Model preparation can finish before the camera has drawn that sector.
 // Resolve on a submitted street frame, never on a shadow-only draw.
 const sectorWaiters=new Set();
 // Only the resident changes. Reuse the current geographic window if
 // its real sector is already on screen. Never cancel another invalidation.
 let repaintSector=false;
 function refreshSector(sector){
  if(!WorldProps.visible.includes(sector))return invalidate();
  repaintSector=true;
  if(active)wakeCity();
 }
 function afterSectorDraw(sector,resolve){
  const entry={sector,resolve};
  sectorWaiters.add(entry);
  return ()=>sectorWaiters.delete(entry);
 }
 // Only one outstanding draw behind a stationary sheet. Do not query
 // shader logs or wait for the GPU here. A camera gesture always wins.
 function submittedCard(){
  territoryPending=false;
  repaintSector=false;
  if(sectorWaiters.size)for(const entry of sectorWaiters){
   if(!WorldProps.visible.includes(entry.sector))continue;
   sectorWaiters.delete(entry);
   entry.resolve();
  }
  releaseFence();
  if(!limitQueue())return;
  const time=performance.now();
  lastCardPaint=time;
  const gl=renderer.getContext();
  if(!gl.fenceSync||!gl.clientWaitSync||gl.isContextLost())return;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(fence)submitted={gl,fence,time};
 }
 function backlogged(){
  if(!submitted)return false;
  const {gl,fence,time}=submitted;
  const elapsed=performance.now()-time;
  if(!territoryPending&&elapsed<1200&&limitQueue()&&gl===renderer.getContext()&&!gl.isContextLost()&&
    gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
   restCity(elapsed<120?16:60);
   return true;
  }
  releaseFence();
  return false;
 }
 // A sheet may open on the very frame that a detailed sector becomes
 // available. Let the browser present the controls first. Do not lose the
 // dirty flag, cancel the render loop, or repeatedly defer a camera gesture.
 function sheetInput(event){
  if(event.target?.closest?.('button,[role="button"],#card,dialog')){
   paintSheet=true;
   buttonClick=event.type==='click';
   if(!territoryPending&&event.target.closest('#card')&&readingCard()){
    const now=performance.now();
    if(now>=burstEnd+80)burstEnd=now+112;
    inputUntil=Math.min(burstEnd,now+64);
   }
  }else if(event.type==='pointerdown'){
   paintSheet=buttonClick=false;
   inputUntil=controlUntil=0;
  }
 }
 document.addEventListener('pointerdown',sheetInput,{capture:true,passive:true});
 document.addEventListener('click',sheetInput,{capture:true,passive:true});
 function updateWeather(now,interval){
  if(air?.visible&&scene.userData.weatherStation)air.weather?.(now,interval);
 }
 function frame(now){
  if(!enabled)return false;
  // A tap may still be queued after an expensive first frame. Yield
  // before beginning new LOD or driver work, even before pointerdown.
  const modest=reduceCityMotion.matches||!v4.motion||window.WorldLod?.constrained;
  if(territoryPending){
   paintSheet=buttonClick=false;
   inputUntil=0;
  }else if(paintSheet||(modest&&window.navigator?.scheduling?.isInputPending?.())){
   const clicked=buttonClick;
   paintSheet=buttonClick=false;
   // Immediately after closing a sheet a second control is often tapped.
   // Give a stationary street a short rest even if the sheet has gone.
   // Pointer input, navigation and invalidation wake it without a timer.
   if(modest&&clicked&&stationary())controlUntil=performance.now()+1200;
   if(modest&&(clicked||now-lastYield>80)&&quietStreet()){
    lastYield=now;
    restCity(clicked?160:32);
    return true;
   }
   // A click can land on the next animation frame after pointerdown.
   // Give its updated controls a chance to paint as well. Keep the two
   // limits independent so that repeated clicks cannot starve the scene.
   if(clicked&&now-lastCardClick>80&&readingCard()){
    lastCardClick=lastYield=now;
    // The click handler itself can use most of the initial interval.
    // Protect the frame carrying the new DOM as well, within this burst.
    inputUntil=Math.min(burstEnd,performance.now()+64);
    restCity(64);
    return true;
   }
   if(now-lastYield>80&&stationary()){
    lastYield=now;
    if(readingCard())restCity(64);
    return true;
   }
  }
  if(backlogged())return true;
  const tick=Math.floor(Date.now()/60000);
  if(tick!==minute||window.CityLight?.changing){minute=tick;dirty=true;}
  if(!dirty&&WorldBlocks.pending&&WorldBlocks.advance())dirty=true;
  if(dirty||repaintSector){
   lastCardPaint=now;
   if(dirty)pace(now);
   return false;
  }
  if((air?.visible&&scene.userData.weatherStation&&(CityStreets.weather.precipitation>0||air.userData.transitioning))||window.MundoExplore?.flying||window.CityJourney?.running)return false;
  if(WorldProps.visible.length){
   // Let touches on a stationary details sheet paint before submitting
   // another identical street frame. Camera movement, changes to a lot,
   // pending detail and lighting still use the normal invalidation path.
   if(!dragging&&!lastMove&&!flight&&!shooting&&!WorldBlocks.pending&&
      !group.motionProbe&&!window.MundoExplore?.previewingClimate&&
      (reduceCityMotion.matches||!v4.motion)&&$('card')?.style.display==='block'&&
      !WorldProps.visible.some(s=>s.nearDetailBuild)){
    const remaining=Math.min(1000,1000-(now-lastCardPaint));
    if(remaining>0){restCity(remaining);return true;}
   }
   lastCardPaint=now;
   return false;
  }
  if(!dragging&&!WorldBlocks.pending)restCity(1000);
  return true;
 }
 async function inspect(hit){
  const {city,id}=hit;
  const row=windows.get(city);
  if(!row)return;
  if(id>0){
   roster(city,D.page(id));
   const home=localHome(id);
   if(home)showCard(home);
  }else if(id<=-10000){
   roster(city,0);
   if(id<=-20000)openPublicWorks(publicZones().find(zone=>zone.block===facilityBlock(-20000-id)));
   else if(shopPurchases[-10000-id])showShopCard(shopPurchases[-10000-id]);
  }else{
   const range=clampTo(row.distance*.25,180,1400);
   const p=WorldCamera.absolute({},row.f,row.x+hit.x*row.distance,row.z+hit.z*row.distance,range);
   flyTo(p.lat,p.lng,p.h);
  }
 }
 function pick(e){
  if(!enabled)return false;
  const rect=renderer.domElement.getBoundingClientRect();
  const label=labels.find(p=>Math.abs(p.x-e.clientX+rect.left)<p.radius+4&&Math.abs(p.y-e.clientY+rect.top)<23);
  if(label){focus(label.city.id);return true;}
  const hit=WorldBlocks.pick(e);
  const s=WorldProps.hit(e,hit?.depth);
  if(!s){
   if(hit)void inspect(hit);
   return true;
  }
  roster(s.currentCity,s.districtPage);
  return false;
 }
 function menu(){
  for(const a of windows.values())if(a.city.id===caption){
   roster(a.city,a.servicePage??Math.max(0,a.page));
   return;
  }
 }
 function nearby(){
  if(!enabled)return null;
  const {lat,lng}=currentCity;
  return WorldAtlas.visible({getSouth:()=>lat-1,getNorth:()=>lat+1,getWest:()=>lng-1,getEast:()=>lng+1})
   .filter(c=>c!==currentCity&&c.geoVerified!==false)
   .map(city=>({city,distance:map.distance([lat,lng],[city.lat,city.lng])})).sort((a,b)=>a.distance-b.distance).slice(0,40);
 }
 let shooting=false;
 function photoMode(value){
  if(shooting===value)return;
  shooting=value;invalidate();
 }
 window.WorldStream={readingCard,submittedCard,afterSectorDraw,refreshSector,photoMode,get shooting(){return shooting},get moving(){return !!lastMove||dragging},updateWeather,relight:invalidate,redraw,prepare,refined:redraw,start,overview,country,visit,focus,interrupt,resolve,refresh,resetSector,zoom,wheel,pan,ground,pin,frame,pick,nearby,ref,camera:cameraChanged,
  refreshTerritory,cardInputDelay,get territoryPending(){return territoryPending},
  menu,get caption(){return caption&&WorldAtlas.byId.get(caption)},
  get enabled(){return enabled},get view(){sync();return {...geo}},
  get coverage(){return Array.from(windows.values(),a=>({id:a.city.id,x:a.x,z:a.z,distance:a.distance,page:a.page}))}};
 window.addEventListener('resize',invalidate);
 function resumeOutline(online){
  retryProfile.clear();
  for(const row of windows.values()){
   const pack=WorldLod.current(row.city);
   if(pack&&online)pack.retry=pack.shopRetry=0;
  }
  WorldBlocks.refine();
 }
 document.addEventListener('visibilitychange',()=>{
  releaseFence();
  if(document.hidden){WorldLod.cancel();profiles.clear();window.CityModels?.cancelWarm();restoreResolution();}
  else {resumeOutline(false);invalidate();}
 });
 window.addEventListener('online',()=>{
  resumeOutline(true);
  void watchGrowth(true);loadClearances();WorldTerritory.load().then(invalidate);WorldSurface.reset();invalidate();

 });
})();
