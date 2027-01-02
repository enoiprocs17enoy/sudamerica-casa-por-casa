/* Street-scale additions to the geographic parcel layer. Every job and
   retained root is owned by a (place, sector) address. Only the CPU mesh
   generator is serial, since original profiles share a decoder. */
(function(){
 'use strict';
 const D=WorldDistricts,cache=new Map(),jobs=new Map(),visible=[],wanted=new Set();
 const retry=new Map();
 let queue=Promise.resolve(),foreground,shadowOnly;
 const key=(city,page)=>city.id+'/'+page;

 // The original procedural constructors also serve the standalone owner
 // lab. Give them a separate set of working variables per sector. Nothing
 // crosses an await, a frame boundary or the end of a generator slice.
 function snapshot(){
  return {currentCity,count,homes,shopPurchases,districtPage,group,houseMeshes,life,
   residentBatches,birdBatches,balloonBatches,residentNavigation,walkerPool,nearestWalkers,
   roadDetailMeshes,lastRoadDetailUpdate,roadCourtCoarse,shopDetailMeshes,lastShopDetailUpdate,
   nearDetailGroup,nearDetailCenter,nearDetailTier,nearDetailBuild,lastPeopleTick,avatarLabels,
   PUBLIC_STEPS,target,distance,regionalWaterUniform,balloons:v4.balloons};
 }
 function restore(s){
  ({currentCity,count,homes,shopPurchases,districtPage,group,houseMeshes,life,
   residentBatches,birdBatches,balloonBatches,residentNavigation,walkerPool,nearestWalkers,
   roadDetailMeshes,lastRoadDetailUpdate,roadCourtCoarse,shopDetailMeshes,lastShopDetailUpdate,
   nearDetailGroup,nearDetailCenter,nearDetailTier,nearDetailBuild,lastPeopleTick,avatarLabels,
   PUBLIC_STEPS,target,distance,regionalWaterUniform}=s);
  v4.balloons=s.balloons;
 }
 function use(s,fn){
  const outside=snapshot();
  restore(s);
  try{return fn();}
  finally{Object.assign(s,snapshot());restore(outside);}
 }
 function create(city,page,n){
  const data=cityStates.get(city.id);
  const s={currentCity:city,districtPage:page,count:n,homes:[],shopPurchases:[],group:new THREE.Group(),
   houseMeshes:[],life:{people:[],birds:[],balloons:[]},residentBatches:null,birdBatches:null,
   balloonBatches:null,residentNavigation:null,walkerPool:[],nearestWalkers:[],roadDetailMeshes:[],
   lastRoadDetailUpdate:0,roadCourtCoarse:false,shopDetailMeshes:[],lastShopDetailUpdate:0,
   nearDetailGroup:null,nearDetailCenter:{x:Infinity,z:Infinity},nearDetailTier:-1,nearDetailBuild:null,
   lastPeopleTick:0,avatarLabels:new Map(),PUBLIC_STEPS:PUBLIC_STEPS.map(step=>({...step})),
   target:{x:0,y:0,z:0},distance:385,regionalWaterUniform:null,
   balloons:data?.balloons??Math.min(8,Math.max(1,Math.floor(city.pop/380)))};
  s.key=key(city,page);
  return s;
 }
 function dispose(s){
  if(!s)return;
  // An attached preview must release its reference before the group loses
  // the lot and its GPU resources. Ordinary panning only detaches a group.
  s.group.dispatchEvent({type:'sector-dispose'});
  if(s.releaseTimer)clearTimeout(s.releaseTimer);
  if(s===foreground)foreground=null;
  scene.remove(s.group);
  if(group===s.group){
   // Keep the address for an open card, without retaining its GPU buffers.
   group=new THREE.Group();houseMeshes=[];life={people:[],birds:[],balloons:[]};
  }
  use(s,()=>{clearAvatarLabels();clearCloseDetails();disposeGroup();});
 }
 function trim(){
  let total=0;
  for(const s of cache.values())total+=s.homes.length;
  for(const [k,s] of cache){
   if(wanted.has(k)||s.group.visible)continue;
   if(total>(WorldLod.constrained?5200:10500)||cache.size>(WorldLod.constrained?2:3)){
    total-=s.homes.length;cache.delete(k);dispose(s);
   }
  }
 }
 // A sector that only supplies the shadow map is still in use. Give
 // each cold sector its own idle interval so another sector's timer
 // cannot evict it mid-pinch. trim() still enforces the memory cap.
 function retireUnused(){
  for(const [k,s] of cache){
   if(wanted.has(k)||s.group.visible){
    if(s.releaseTimer){clearTimeout(s.releaseTimer);s.releaseTimer=null;}
   }else if(!s.releaseTimer){
    s.releaseTimer=setTimeout(()=>{
     s.releaseTimer=null;
     if(cache.get(k)!==s||wanted.has(k)||s.group.visible)return;
     cache.delete(k);dispose(s);
    },12000);
   }
  }
 }
 function lookup(city,page){return cache.get(key(city,page));}
 function forget(city){
  for(const data of [jobs,retry])for(const k of data.keys())if(k.startsWith(city+'/'))data.delete(k);
  for(const [k,s] of cache)if(s.currentCity.id===city){
   cache.delete(k);
   if(shadowOnly===s)shadowOnly=null;
   const i=visible.indexOf(s);if(i!==-1)visible.splice(i,1);
   dispose(s);
  }
 }
 // r152 links each new program synchronously. Prepare the street materials
 // of the requested foreground one at a time, before exposing its group.
 // A sector that is only needed for a shadow or a neighbour never primes.
 const primePause=Symbol();
 let firstDrawKey;
 function streetReady(k){
  return firstDrawKey===k&&!dragging&&!document.hidden&&window.WorldStream?.readingCard?.()&&
   !WorldStream.moving&&!window.navigator?.scheduling?.isInputPending?.({includeContinuous:true})&&
   !renderer?.getContext?.()?.isContextLost?.();
 }
 function* streetMeshes(parent,scan){
  for(const node of parent.children){
   if(--scan.left<0)return;
   if(!node.visible)continue;
   if(node.isInstancedMesh&&node.count&&node.material?.visible){
    const d=node.userData;
    if(d.streetKit||d.panoramaTop||d.citySquareDetail||d.squareLandmark||
       d.regionalForest||d.residentGeometries||d.birdInstances)yield node;
   }
   if(node.children.length)yield* streetMeshes(node,scan);
  }
 }
 function* primeStreet(k){
  if(!streetReady(k)||!renderer?.compile||!scene?.isScene)return;
  const scope=Object.create(scene),seen=new Set(),scan={left:512};
  scope.children=scene.children.filter(n=>n.isLight);
  for(const mesh of streetMeshes(group,scan)){
   const mat=mesh.material;
   // Many pieces of a monument share a shader. Only try one per family.
   const d=mesh.userData;
   const token=d.squareLandmark?'landmark':d.citySquareDetail?'square':d.residentGeometries?'resident':mat;
   if(seen.has(token))continue;
   seen.add(token);
   if(seen.size>32)return;
   yield primePause;
   if(!streetReady(k))return;
   // compile() gathers the same lights with traverseVisible, then uses
   // traverse for materials. Never detach or clone any part of the world.
   scope.traverse=visit=>visit(mesh);
   try{renderer.compile(scope,camera);}
   catch{return;} // Ordinary first-use compilation remains available.
  }
 }
 // Slice address preparation too. Keep partly filled arrays private until
 // the sector is ready, so an input event cannot pick another owner's slot.
 function* prepareSector(city,page,n){
  updateLocalWorks();
  if(!page){
   const length=cityStates.get(city.id)?.shops??Math.max(1,Math.round(city.pop/28));
   for(let i=0;i<length;i++){
    shopPurchases.push(shopLot(i));
    if(i%24===23)yield;
   }
  }
  const total=D.pageSize(city,n,page);
  while(homes.length<total){
   createHomes(n,homes,48);
   yield;
  }
  yield* rebuildStages(true);
  yield* primeStreet(key(city,page));
 }
 function request(city,page,n,explicit=false,force=false){
  if(typeof founded!=='undefined'&&founded&&(D.population(city)!==n||!D.pageSize(city,n,page)))return Promise.resolve();
  const k=key(city,page),saved=cache.get(k),previous=jobs.get(k);
  if(!force&&saved?.count===n)return Promise.resolve(saved);
  if(!force&&previous?.n===n){
   if(explicit)previous.explicit=true;
   return previous.promise;
  }
  if(!explicit&&(retry.get(k)||0)>performance.now())return Promise.resolve();
  const task={explicit,n},live=()=>jobs.get(k)===task&&(task.explicit||wanted.has(k));
  jobs.set(k,task);
  let s;
  const run=async()=>{
   if(!live())return;
   const f=WorldCamera.landFrame(city,WorldStream.ref(city),D.origin(page,city));
   await Promise.all([WorldAtlas.regionReady(city)||WorldAtlas.loadRegion(city,true),
    WorldLandscape.load(f),window.WorldBiomes?.load(city),loadWorldSquareCatalog(city),
    SceneAssets.plazas(),SceneAssets.district(),SceneAssets.centre(city),HouseShowcase.loadCity(city,page),
    window.MundoRomanHomes?.load(city),window.MundoRomanBusinesses?.load(city),CityModels.load(city)]);
   if(!live()||!CityModels.active(city))return;
   WorldBlocks.resetPlaza();
   s=create(city,page,n);
   const stages=prepareSector(city,page,n);
   const channel=new MessageChannel();
   let done=false;
   try{
    while(live()&&!done){
     // Wait outside use(): a paused generator must never leave the
     // temporary sector installed as the interactive scene.
     const pause=WorldStream.cardInputDelay?.()||0;
     if(pause>0){
      await new Promise(resolve=>setTimeout(resolve,Math.ceil(pause)));
      if(!live())break;
     }
     use(s,()=>{
      const until=performance.now()+(dragging?2:WorldLod.constrained?3:5);
      do{
       const step=stages.next();
       done=step.done;
       if(step.value===primePause)break;
      }
      while(!done&&performance.now()<until&&!navigator.scheduling?.isInputPending?.());
     });
     if(!done)await new Promise(resolve=>{
      channel.port1.onmessage=resolve;channel.port2.postMessage(0);
     });
    }
   }finally{
    channel.port1.close();channel.port2.close();
    if(!done)use(s,()=>stages.return());
   }
   if(!live()){dispose(s);return;}
   const prior=cache.get(k);
   cache.set(k,s);
   if(prior)dispose(prior);
   retry.delete(k);
   trim();
   return s;
  };
  task.promise=queue.then(run).catch(error=>{
   dispose(s);
   retry.set(k,performance.now()+8000);
   console.error('Dettagli del quartiere',k,error);
  }).finally(()=>{
   if(jobs.get(k)===task)jobs.delete(k);
   WorldStream.relight();
  });
  queue=task.promise.then(()=>{});
  return task.promise;
 }
 // Only an explicit menu action, link or pick needs the compatibility
 // handles for editing, ranking and sharing. Scrolling never selects one.
 function expose(s){
  if(!s)return;
  group=s.group;houseMeshes=s.houseMeshes;
  homes=s.homes;shopPurchases=s.shopPurchases.slice();
  life=s.life;
 }
 function select(rows){
  shadowOnly=null;
  const first=rows.find(r=>r.draw);
  firstDrawKey=first?key(first.city,first.sector):undefined;
  wanted.clear();
  for(const row of rows)wanted.add(key(row.city,row.sector));
  for(const s of visible){
   s.group.visible=false;
   if(!rows.some(a=>a.draw&&key(a.city,a.sector)===s.key))scene.remove(s.group);
  }
  visible.length=0;
  for(const row of rows){
   const s=lookup(row.city,row.sector);
   if(!s||s.count!==D.residents(row.city,row.count))continue;
   if(!row.draw&&(shadowOnly||!row.solarWeight||!s.group.userData.cityShadowBounds||!s.group.cityModels?.sunPass))continue;
   const o=D.origin(row.sector,row.city);
   s.f=row.f;
   s.target.x=row.x-o.x;s.target.z=row.z-o.z;s.distance=row.distance;
   if(!row.draw){
    // Keep this root detached. Only the depth pass can see its casters.
    // Never start an extra sector job, simulation or picking hierarchy.
    shadowOnly=s;
    s.group.visible=false;
    continue;
   }
   s.group.visible=true;
   if(s.group.parent!==scene)scene.add(s.group);
   visible.push(s);
  }
  const main=visible[0];
  if(main)shadowOnly=null;
  scene.userData.shadowSource=main?.group;
  scene.userData.shadowOnly=shadowOnly?.group;
  if(shadowOnly){
   const row=rows.find(a=>a.city===shadowOnly.currentCity);
   row.shadowPage=shadowOnly.districtPage;
   row.shadowWeight=row.solarWeight;
  }
  if(foreground!==main){
   if(foreground)use(foreground,clearAvatarLabels);
   foreground=main;

  }
  retireUnused();
  return visible;
 }
 function position(){
  const w=WorldCamera.world();
  if(shadowOnly)positionSector(shadowOnly,w);
  for(const s of visible)positionSector(s,w);
 }
 function positionSector(s,w){
   const scale=w.range/s.distance;
   // Native static batches disable matrixAutoUpdate. Translate a neighbour
   // too, even if its model was compiled while it was off screen.
   const {f,target:t,group:node}=s,turn=-(f.turn||0);
   const x=w.origin.x-(turn?t.x*f.c-t.z*f.s:t.x)*scale;
   const z=w.origin.z-(turn?t.x*f.s+t.z*f.c:t.z)*scale;
   const y=WorldRegion.lift(s.currentCity);
   if(node.position.x!==x||node.position.y!==y||node.position.z!==z||node.scale.x!==scale||node.rotation.y!==turn){
    node.rotation.y=turn;node.scale.setScalar(scale);node.position.set(x,y,z);node.updateMatrix();
   }
   if(s===shadowOnly){
    // Detached roots skip the scene graph update. Keep their world
    // frame current without walking thousands of descendants each pan.
    node.matrixWorld.copy(node.matrix);
    return;
   }
   // Visibility tests operate in parcel space. Reuse the same small set
   // of matrices when the eye moves, without rotating the camera itself.
   if(turn||s!==foreground){
    const bounds=s.bounds??={position:new THREE.Vector3(),matrixWorldInverse:new THREE.Matrix4(),inverse:new THREE.Matrix4()};
    bounds.position.copy(camera.position).applyMatrix4(bounds.inverse.copy(node.matrix).invert());
    bounds.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse,node.matrix);
    bounds.projectionMatrix=camera.projectionMatrix;
    bounds.isPerspectiveCamera=camera.isPerspectiveCamera;
    bounds.near=camera.near/scale;
    node.parcelView=bounds;
   }else node.parcelView=null;
 }
 function update(now,interval){
  for(const s of visible){
   use(s,()=>{
    if(s===foreground){
     if(regionalWaterUniform)regionalWaterUniform.value=now*.001;
     window.MundoRomanWater?.tick(now*.001);
     updateProgressiveDetails();
     animateLife(now*.001);
     updateAvatarLabels(now*.001);
     stepStreet(now,interval,false);
    }else{
     // Auxiliary windows reuse the same clock, without a second weather
     // simulation, visitor label pool or shadow render.
     // The same frustum in this batch's units. These are only culling
     // inputs, never another camera, viewport or render pass.
     const bounds=s.bounds;
     group.panorama?.step(now,bounds.position.y,interval>30,bounds.position);
     group.cityModels?.update(bounds);
     group.updateViewBatches?.(bounds,false);
     group.streetTraffic?.(now,interval);
     if(group.fountainTime)group.fountainTime.value=now*.001;
    }
   });
  }
 }
 function hit(event,depth=Infinity){
  if(!visible.length||visible.length===1&&depth===Infinity)return visible[0];
  const r=renderer.domElement.getBoundingClientRect();
  raycaster.setFromCamera({x:2*(event.clientX-r.left)/r.width-1,y:1-2*(event.clientY-r.top)/r.height},camera);
  let nearest;
  for(const s of visible){
   const picks=s.group.userData.pickables||[];
   const h=raycaster.intersectObjects(picks.filter(mesh=>mesh.visible&&mesh.count!==0),false)[0];
   if(h&&h.distance<depth){nearest=s;depth=h.distance;}
  }
  return nearest||(depth===Infinity?visible[0]:undefined);
 }
 window.WorldProps={lookup,request,select,position,update,expose,hit,forget,
  busy:(k,n)=>jobs.get(k)?.n===n,
  get visible(){return visible;},get pending(){return jobs.size;},get size(){return cache.size;}};
})();
