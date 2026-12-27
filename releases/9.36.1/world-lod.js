/* C9. The only building inputs are rows from the same revision of the
   street pack. An unavailable template leaves the actual lot visible. */
(function(){
 'use strict';
 async function unpack(input){
  const first=new Uint8Array(input,0,2);
  const bytes=first[0]===31&&first[1]===139?
   await new Response(new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():input;
  const length=new DataView(bytes).getUint32(0,true);
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)));
  data.rows=new Float32Array(bytes,(length+7)&~3);
  if(data.version)data.geom=data.geom.map(([p,ix])=>({p:Float32Array.from(p,n=>n*.0001),ix:Uint16Array.from(ix)}));
  return data;
 }
 if(typeof window==='undefined'){
  self.onmessage=async({data})=>{
   try{
    const pack=await unpack(data);
    self.postMessage(pack,[pack.rows.buffer]);
   }catch{self.postMessage(null);}
  };
  return;
 }
 const constrained=navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4;
 const speculative=()=>!document.hidden&&navigator.onLine!==false&&!navigator.connection?.saveData&&!/2g|3g/.test(navigator.connection?.effectiveType);
 // Public, versioned static resources only. Never put resident or gallery
 // responses in Cache Storage. Keep the network path usable in private tabs.
 const disk='mundocity-architecture-c8';
 let storage,write=Promise.resolve();
 function store(){
  if(!storage)storage=Promise.resolve().then(()=>window.caches?.open(disk)).catch(()=>null);
  return storage;
 }
 function keep(cache,url,copy){
  write=write.then(async()=>{
   await cache.put(url,copy);
   const limit=constrained?1:2,keys=await cache.keys();
   let full=0,light=0;
   for(const req of keys.reverse()){
    const n=req.url.includes('/lod/')?++light/4:++full;
    if(n>limit)await cache.delete(req);
   }
  }).catch(()=>{});
 }
 function forget(url){
  write=write.then(async()=>{const cache=await store();await cache?.delete(url)}).catch(()=>{});
 }
 async function asset(url,options){
  const cache=await store();
  if(cache){
   const hit=await cache.match(url).catch(()=>null);
   if(options?.signal?.aborted)throw new DOMException('Aborted','AbortError');
   if(hit)return hit;
  }
  const r=await fetch(url,options);
  if(cache&&r.ok&&r.status===200)keep(cache,url,r.clone());
  return r;
 }
 async function decode(bytes){
  if(window.Worker){
   let worker;
   try{
    worker=new Worker('releases/9.36.1/world-lod.js?v=c9.1');
    const data=await new Promise((resolve,reject)=>{
     worker.onmessage=e=>resolve(e.data);worker.onerror=worker.onmessageerror=reject;
     worker.postMessage(bytes);
    });
    if(data)return data;
   }catch{}finally{worker?.terminate();}
  }
  return unpack(bytes);
 }
 let square,request;
 function preloadSquare(city){
  const index=window.SquareLodIndex,key=index?.keys[index.ids[city.id]];
  if(request&&request.key!==key){request.controller.abort();request=null;}
  if(!key||request||square?.key===key)return;
  const controller=new AbortController();
  const url='releases/9.36.1/lod/square-'+key+'.json.gz';
  request={key,controller};
  asset(url,{signal:controller.signal,priority:'low'}).then(async response=>{
   if(!response.ok||controller.signal.aborted)return;
   const bytes=await response.arrayBuffer();
   const stream=new Blob([bytes]).stream();
   const data=await new Response(new Uint8Array(bytes)[0]===31?stream.pipeThrough(new DecompressionStream('gzip')):stream).json();
   if(controller.signal.aborted)return;
   square={key,data};
   if(data[currentCity.id]){WorldBlocks.resetPlaza();window.WorldStream?.redraw();}
  }).catch(()=>{if(!controller.signal.aborted)forget(url)}).finally(()=>{if(request?.controller===controller)request=null});
 }
 const loaded=new Map(),jobs=new Map(),upgrades=new Map();
 const split=id=>{
  const stream=window.CityLodStream?.[id];
  return stream?.source===window.CityLodIndex?.[id]?.asset?stream:null;
 };
 const link=(id,key)=>'releases/9.36.1/lod/'+id+'-'+key+'.bin.gz';
 async function download(id,url,controller,priority){
  try{
   const r=await asset(url,{priority,signal:controller.signal});
   if(!r.ok||controller.signal.aborted)return;
   const data=await decode(await r.arrayBuffer());
   if(controller.signal.aborted)return;
   if(data.id!==id||data.hash!==window.CityLodIndex[id].source||
     (data.version&&data.version!==window.CityLodIndex[id].asset))throw Error('LOD revision');
   return data;
  }catch{if(!controller.signal.aborted)forget(url);}
 }
 // Append the remaining original rows only when the projected size warrants
 // it. Existing meshes keep drawing until the refined batches are ready.
 function extend(pack,delta,stream){
  if(delta.base!==stream.base||pack.rows.length!==delta.offset*14||
    pack.geom.length!==delta.first||!pack.basic)return false;
  const rows=new Float32Array(pack.rows.length+delta.rows.length);
  rows.set(pack.rows);rows.set(delta.rows,pack.rows.length);
  const changes=[];
  for(const [key,model] of Object.entries(pack.models)){
   const tail=delta.extra[key];if(!tail)return false;
   const list=model.r.concat(tail.slice(1));
   if(tail[0]<model.n||tail[0]>list.length)return false;
   changes.push({model,list,n:tail[0]});
  }
  pack.rows=rows;pack.geom=pack.geom.concat(delta.geom);
  for(const {model,list,n} of changes){
   model.first=model.n;model.r=list;model.n=n;
  }
  pack.basic=false;return true;
 }
 function refine(pack){
  if(!pack?.basic||upgrades.has(pack.id)||document.hidden||navigator.onLine===false||performance.now()<pack.retry)return;
  const id=pack.id,stream=split(id);
  if(!stream||loaded.get(id)!==pack)return;
  const controller=new AbortController(),url=link(id,'detail-'+stream.detail);
  upgrades.set(id,controller);
  const timer=setTimeout(()=>controller.abort(),15000);
  pack.retry=performance.now()+20000;
  download(id,url,controller,'low').then(data=>{
   if(!data||controller.signal.aborted||loaded.get(id)!==pack)return;
   if(!extend(pack,data,stream)){forget(url);return;}
   if(currentCity&&profile(currentCity)===id)window.WorldStream?.refined();
  }).catch(()=>forget(url)).finally(()=>{
   clearTimeout(timer);
   if(upgrades.get(id)===controller)upgrades.delete(id);
  });
 }
 const profile=city=>WorldArchitecture.forCity(city).id;
 const current=city=>loaded.get(profile(city));
 function cancel(keep){
  if(request&&!keep){request.controller.abort();request=null;}
  for(const [id,controller] of upgrades)if(id!==keep){
   controller.abort();upgrades.delete(id);
  }
  for(const [id,job] of jobs)if(id!==keep){
   job.controller.abort();jobs.delete(id);
  }
 }
 function load(city,warm=false){
  if(warm&&!speculative())return Promise.resolve();
  const id=profile(city),hash=window.CityLodIndex?.[id]?.asset;
  if(!hash)return Promise.resolve();
  if(!warm){cancel(id);preloadSquare(city);}
  if(loaded.has(id)){
   const value=loaded.get(id);loaded.delete(id);loaded.set(id,value);return Promise.resolve(value);
  }
  const inflight=jobs.get(id);
  if(inflight){
   if(!warm)inflight.warm=false;
   return inflight.promise;
  }
  if(warm&&jobs.size)return Promise.resolve();
  const controller=new AbortController(),stream=split(id),job={controller,warm};
  const timer=setTimeout(()=>controller.abort(),12000);
  const task=(async()=>{
   let data;
   if(stream)data=await download(id,link(id,'base-'+stream.base),controller,warm?'low':'high');
   if(data?.models?.['h/garden/1/0']&&data.version===stream.source)data.basic=true;
   else data=null;
   // A previous cached manifest or failed split resource must not leave
   // the neighbourhood empty. C8 is the identical, combined source.
   if(!data&&!controller.signal.aborted&&!job.warm)data=await download(id,link(id,hash),controller,'high');
   if(!data?.models?.['h/garden/1/0']||controller.signal.aborted)return;
   loaded.set(id,data);
   if(loaded.size>(constrained?1:2))loaded.delete(loaded.keys().next().value);
   if(typeof currentCity!=='undefined'&&profile(currentCity)===id)window.WorldStream?.redraw();
   return data;
  })().finally(()=>{
   clearTimeout(timer);
   if(jobs.get(id)?.controller===controller)jobs.delete(id);
  });
  job.promise=task;jobs.set(id,job);return task;
 }
 // Build just the requested prefix once per template and active level.
 function geometry(pack,model,slots,lawn,end){
  const pos=[],inks=[],base=[],ix=[],color=new THREE.Color(),r=pack.rows;
  for(let n=0;n<end;n++){
   const k=model.r[n]*14,g=pack.geom[r[k]],p=g.p,hex=r[k+1],start=pos.length/3;
   color.setHex(hex);
   const channel=lawn&&r[k+12]<.35&&color.g>color.r*1.1&&color.g>color.b*1.2?15:slots.get(hex)||0;
   for(let j=0;j<p.length;j+=3){
    const x=p[j],y=p[j+1],z=p[j+2];
    pos.push(r[k+11]+x*r[k+2]+y*r[k+5]+z*r[k+8],
      r[k+12]+x*r[k+3]+y*r[k+6]+z*r[k+9],
      r[k+13]+x*r[k+4]+y*r[k+7]+z*r[k+10]);
    base.push(Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255));
    inks.push(channel);
   }
   for(const i of g.ix)ix.push(start+i);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('mcInk',new THREE.Uint8BufferAttribute(inks,1));
  geo.setAttribute('mcBase',new THREE.Uint8BufferAttribute(base,3,true));
  geo.setIndex(ix);geo.computeBoundingSphere();
  return geo;
 }
 let primed;
 function facade(){
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  material.flatShading=true;
  material.userData.table={value:null};
  material.onBeforeCompile=shader=>{
   shader.uniforms.mcLodPaint=material.userData.table;
   shader.vertexShader='uniform sampler2D mcLodPaint; attribute float mcInk,mcOwner; attribute vec3 mcBase; varying vec3 mcShade;\n'+
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n'+
    'float slot=mcOwner+mcInk; mcShade=mcInk<.5?mcBase:texture2D(mcLodPaint,(vec2(mod(slot,1024.),floor(slot/1024.))+.5)/vec2(1024.,128.)).rgb;');
   shader.fragmentShader='varying vec3 mcShade;\n'+shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=mcShade;');
  };
  return material;
 }
 // Hold on to the compiled program until the first layer takes ownership.
 function prime(){return primed??=facade();}
 function layer(pack,parent,adjacent=false){
  const api=CityModels.lod,pages=new Map(),batches=new Map(),pool=[];
  const texels=new Uint8Array(1024*128*4);
  const texture=new THREE.DataTexture(texels,1024,128);
  const paint=api.makePaint(THREE,pack,texels);
  const material=primed||facade();
  primed=null;material.userData.table.value=texture;
  material.addEventListener('dispose',()=>texture.dispose());
  let used=0,triangles=0,drawn=0,view,serial=0,wantsDetail=false;
  const levels=[0,0,0,0];
  function begin(frame){
   view=frame;used=0;serial++;wantsDetail=false;
   for(const b of batches.values())b.items.length=0;
  }
  // Estimate the projected height and footprint separately. Streets on the
  // near side of a tilted view get more pixels than the opposite side.
  function queue(item){
   let tier=1;
   if(view){
    const dx=item.x-view.x,dz=item.z-view.z;
    const along=-dx*view.sin-dz*view.cos;
    const depth=view.range+along*view.flat;
    const side=dx*view.cos-dz*view.sin;
    const radius=item.radius,margin=view.margin+radius*1.6;
    if(depth+margin<=0||Math.abs(side)>depth*view.half+margin||
     along*view.up>depth*.505+margin||-along*view.up>depth*.505+margin+item.height*view.flat)return;
    const pixels=view.h/Math.max(1,depth-item.height*view.up*.5);
    const extent=Math.max(item.width,item.height*view.flat)*pixels;
    const scale=view.scale,prev=item.tier||0;
    if(view.map){
     // Fade density into the real parcel map. Large landmarks and towers
     // retain their actual outline after neighbouring cottages become dots.
     const edge=Math.max(Math.abs(dx),Math.abs(dz))/view.radius;
     const min=scale*(2.85+1.6*Math.max(0,edge-.58)+item.jitter*.65);
     if(extent<min*(prev?.91:1)){item.tier=0;return;}
    }
    const size=extent/scale;
    if(size>(prev>=2?9:11))tier=2;
    if(size>(prev>=3?28:34))tier=3;
    if(tier>1&&pack.basic){wantsDetail=true;tier=1;}
   }
   item.tier=tier;
   const code=item.key+'#'+tier;
   let batch=batches.get(code);
   if(!batch){
    const model=item.model;
    const end=tier===1?(model.first||model.n):tier===2?model.n:model.r.length;
    batch={kind:item.key[0],key:item.key,model,items:[],end,tier};
    batches.set(code,batch);
   }
   batch.last=serial;item.row=used++*16;
   batch.items.push(item);
  }
  function put(ref,spec,dx,dz,id,angle,lot){
   if(used>=8192)return;
   if(lot?.item)return queue(lot.item);
   const key=api.variant(pack.models,spec.key,ref),model=pack.models[key];
   if(!model)return;
   const kind=key[0];
   const item=lot?{}:(pool[used]??={});
   if(lot)lot.item=item;
   item.cached=!!lot;item.key=key;item.model=model;item.tier=0;
   item.ref=ref;item.paint=spec.paint;item.lawn=spec.lawn;item.paving=spec.paving;
   item.id=id;
   const fitted=api.fit(THREE,model.b,ref,angle,kind==='c'?.145:.08);
   item.x=fitted.cx+dx;item.z=fitted.cz+dz;
   item.width=Math.min(fitted.w,fitted.d);item.radius=Math.hypot(fitted.w,fitted.d)*.5;
   item.height=fitted.sy*model.b[4];item.jitter=((id*71)&63)/64;
   item.transform=fitted.transform;
   item.transform.elements[12]+=dx;item.transform.elements[14]+=dz;
   queue(item);
  }
  function home(page,i,x,z,block,slot){
   let bucket=pages.get(page);
   if(!bucket){
    if(pages.size>=(constrained?4:7))pages.delete(pages.keys().next().value);
    pages.set(page,bucket={layout:api.lotSequence(),lots:[]});
   }
   if(!bucket.lots[i]){
    const id=page*5000+i+1,cityId=currentCity.id;
    const source=page===districtPage?homes[i]:null;
    const points=source?.points??scoreOverrides.get(scoreOverrideKey(cityId,id))??
      window.HouseShowcase?.styleFor({cityId,id})?.points??demoResidentPoints(id-1,cityId);
    // Keep the display palette on a separate ref. Never write preview
    // state, material slots or selection data into a live resident.
    const ref={id,cityId,points,blockIndex:block.k,slot,
     ...boundsForSlot(block.x/184,block.z/92,slot)};
    bucket.lots[i]={ref,spec:api.houseSpec(ref,bucket.layout(ref))};
   }
   const {ref,spec}=bucket.lots[i];
   put(ref,spec,x-block.x,z-block.z,ref.id,facadeAngle(ref),bucket.lots[i]);
  }
  function shop(ref,dx,dz,id){put({...ref},api.shopSpec(ref),dx,dz,id,facadeAngle(ref));}
  function civic(zone,parcel,dx,dz,id){put(parcel,{key:'c/'+zone.kind},dx,dz,id,0);}
  // The old instance buffers stay drawable until the next complete set is
  // ready. CPU work may be interrupted between blocks and palette batches.
  // Few copies at the lower level can share the next finer draw call for
  // this exact template. Limit the extra geometry and never demote a lot.
  function consolidate(){
   let allowance=used*2;
   for(const b of batches.values()){
    const n=b.items.length;
    if(!n||n>4||b.tier!==1)continue;
    const finer=batches.get(b.key+'#2');
    if(!finer?.items.length)continue;
    if(finer.extra===undefined){
     let cost=0;
     for(let j=b.end;j<finer.end;j++)cost+=pack.geom[pack.rows[b.model.r[j]*14]].ix.length/3;
     finer.extra=cost;
    }
    const extra=finer.extra*n;
    if(extra>allowance)continue;
    allowance-=extra;
    finer.items.push(...b.items);b.items.length=0;
   }
  }
  function* prepare(){
   if(!adjacent&&used>100)consolidate();
   for(const b of batches.values()){
    const n=b.items.length;if(!n)continue;
    const items=b.items;
    for(let i=0;i<n;i+=80){
     const fresh=[];
     for(let j=i;j<Math.min(n,i+80);j++){
      const item=items[j];
      if(item.ink&&b.geo)texels.set(item.ink,item.row*4);
      else fresh.push(item);
     }
     if(fresh.length){
      b.items=fresh;
      const slots=paint(b);b.items=items;
      if(!b.geo)b.geo=geometry(pack,b.model,slots,b.key.startsWith('h/garden/'),b.end);
      if(!adjacent)for(const item of fresh)if(item.cached&&!item.ink)item.ink=texels.slice(item.row*4,item.row*4+64);
     }
     yield;
    }
   }
  }
  function finish(){
   triangles=0;drawn=used;levels.fill(0);
   for(const [code,b] of batches){
    const n=b.items.length;
    if(!n){
     if(b.mesh)b.mesh.visible=false;
     if(!adjacent&&serial-b.last>(constrained?6:14)){
      if(b.mesh){parent.remove(b.mesh);b.mesh.dispose();}
      b.geo?.dispose();batches.delete(code);
     }
     continue;
    }
    levels[b.tier]+=n;
    if(!b.mesh||b.mesh.instanceMatrix.count<n){
     if(b.mesh){parent.remove(b.mesh);b.mesh.dispose();}
     // Dispose the old attribute and its VAO before growing the owner buffer.
     if(b.mesh)b.geo.dispose();
     const capacity=adjacent?n:Math.max(4,2**Math.ceil(Math.log2(n)));
     const rows=new THREE.InstancedBufferAttribute(new Float32Array(capacity),1);
     b.geo.setAttribute('mcOwner',rows);
     b.mesh=new THREE.InstancedMesh(b.geo,material,capacity);
     b.mesh.userData.lodIds=[];b.mesh.userData.lodKey=b.key;
     if(adjacent)b.mesh.userData.adjacent=b.mesh.userData.lodIds;
     parent.add(b.mesh);
    }
    const mesh=b.mesh,owners=b.geo.attributes.mcOwner;
    mesh.visible=true;mesh.count=n;
    for(let i=0;i<n;i++){
     const item=b.items[i];
     mesh.setMatrixAt(i,item.transform);owners.array[i]=item.row;mesh.userData.lodIds[i]=item.id;
    }
    mesh.userData.lodIds.length=n;
    mesh.instanceMatrix.updateRange.count=n*16;owners.updateRange.count=n;
    mesh.instanceMatrix.needsUpdate=owners.needsUpdate=true;
    mesh.boundingSphere=null;mesh.frustumCulled=false;triangles+=n*b.geo.index.count/3;
   }
   if(used)texture.needsUpdate=true;
   if(wantsDetail)refine(pack);
   // Do not retain departed shops when zooming out.
   pool.length=used;
  }
  // Adjacent lots are static. Cull 4x4 blocks together, even when several
  // streets on opposite sides of the district share a single template.
  let tiles,frustum,vp,old;
  function seal(){
   const grid=new Map();
   for(const batch of batches.values()){
    for(const item of batch.items){
     const e=item.transform.elements,k=Math.floor(e[12]/736)*1000+Math.floor(e[14]/368);
     if(!grid.has(k))grid.set(k,{bounds:new THREE.Box3(),items:[]});
     const tile=grid.get(k),q=batch.model.b;
     tile.bounds.union(new THREE.Box3(new THREE.Vector3(...q.slice(0,3)),new THREE.Vector3(...q.slice(3))).applyMatrix4(item.transform));
     tile.items.push({batch,id:item.id,row:item.row,transform:item.transform});
    }
    batch.items=[];
   }
   pages.clear();pool.length=0;
   tiles=[...grid.values()];
   frustum=new THREE.Frustum();vp=new THREE.Matrix4();old=new THREE.Matrix4();
  }
  function cull(camera){
   vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   if(vp.equals(old))return;
   old.copy(vp);frustum.setFromProjectionMatrix(vp);
   let changed=false;
   for(const t of tiles){
    const seen=frustum.intersectsBox(t.bounds);
    if(t.seen!==seen){changed=true;t.seen=seen;}
   }
   if(!changed)return;
   for(const {mesh} of batches.values())mesh.count=0;
   for(const t of tiles)if(t.seen)for(const item of t.items){
    const mesh=item.batch.mesh,i=mesh.count++;
    mesh.setMatrixAt(i,item.transform);mesh.userData.lodIds[i]=item.id;
    mesh.geometry.attributes.mcOwner.array[i]=item.row;
   }
   for(const {mesh} of batches.values()){
    mesh.visible=mesh.count>0;mesh.boundingSphere=null;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.geometry.attributes.mcOwner.needsUpdate=true;
   }
  }
  function dispose(){
   for(const b of batches.values()){
    if(b.mesh){parent.remove(b.mesh);b.mesh.dispose();}b.geo?.dispose();
   }
   material.dispose();batches.clear();pages.clear();pool.length=0;
  }
  return {pack,begin,home,shop,civic,prepare,finish,seal,cull,dispose,levels,clear(){pages.clear()},get drawn(){return drawn},
   get count(){return used},get triangles(){return triangles}};
 }
 window.WorldLod={prime,refine,constrained,landmarks:city=>square?.data[city.id],cap:constrained?2600:4300,load,cancel,current,layer,asset,forget,speculative,get cached(){return loaded.size}};
})();
