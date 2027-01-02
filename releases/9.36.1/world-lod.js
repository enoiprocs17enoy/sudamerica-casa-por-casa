/* C10. The only building inputs are rows from the same revision of the
   street pack. An unavailable template leaves the actual lot visible. */
(function(){
 'use strict';
 async function unpack(input){
  const first=new Uint8Array(input,0,2);
  const bytes=first[0]===31&&first[1]===139?
   await new Response(new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():input;
  const length=new DataView(bytes).getUint32(0,true);
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)));
  data.rows=new Float32Array(bytes,(length+(data.packed||0)+7)&~3);
  if(data.packed){
   const src=new Uint8Array(bytes,4+length,data.packed);
   let pos=0;
   const read=()=>{
    let n=0,v,s=0;
    do{
     if(pos>=src.length||s>28)throw Error('Invalid LOD delta');
     v=src[pos++];n|=(v&127)<<s;s+=7;
    }while(v>=128);
    return n>>>0;
   };
   const decodePart=(step,Type)=>{
    const count=read();
    if(count>src.length-pos||count%3)throw Error('Invalid LOD length');
    const out=new Type(count);
    for(let i=0;i<count;i++){
     const n=read();
     out[i]=(i<step?0:out[i-step])+((n>>>1)^-(n&1));
    }
    return out;
   };
   if(!(data.geom>=0&&data.geom<=src.length/2))throw Error('Invalid LOD mesh count');
   data.geom=Array.from({length:data.geom},()=>({
    p:Float32Array.from(decodePart(3,Int32Array),x=>x*.0001),ix:decodePart(1,Uint16Array)
   }));
   if(pos!==src.length)throw Error('Trailing LOD data');
  }else if(data.version){
   const part=g=>g&&({p:Float32Array.from(g[0],n=>n*.0001),ix:Uint16Array.from(g[1])});
   if(data.geom)data.geom=data.geom.map(part);
   if(data.extras)for(const id in data.extras)data.extras[id]=part(data.extras[id]);
  }
  return data;
 }
 if(typeof window==='undefined'){
  self.onmessage=async({data})=>{
   try{
    const pack=await unpack(data.bytes||data);
    const transfer=[pack.rows.buffer];
    if(pack.version)for(const g of pack.geom||Object.values(pack.extras))if(g)transfer.push(g.p.buffer,g.ix.buffer);
    self.postMessage(data.token?{token:data.token,pack}:pack,transfer);
   }catch{self.postMessage(data.token?{token:data.token,pack:null}:null);}
  };
  return;
 }
 // This file is also its own worker. Reuse the page's full revision
 // so both paths read the same schema after a release or a rollback.
 const workerScript=document.currentScript?.src||'releases/9.36.1/world-lod.js?v=c28.19';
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
 // Look up immutable cache keys while the globe opens. A known miss can
 // start the HTTP request synchronously with a tap, before building lots.
 let stored;
 store().then(async cache=>{
  if(cache)stored=new Set((await cache.keys()).map(req=>req.url));
 }).catch(()=>{});
 function keep(cache,url,copy){
  write=write.then(async()=>{
   await cache.put(url,copy);
   stored?.add(new URL(url,document.baseURI).href);
   const limit=constrained?1:2,keys=await cache.keys();
   let full=0,light=0,shops=0;
   for(const req of keys.reverse()){
    const n=req.url.includes('-shops-')?++shops/2:req.url.includes('/lod/')?++light/4:++full;
    if(n>limit){await cache.delete(req);stored?.delete(req.url);}
   }
  }).catch(()=>{});
 }
 function forget(url){
  write=write.then(async()=>{const cache=await store();await cache?.delete(url);stored?.delete(new URL(url,document.baseURI).href)}).catch(()=>{});
 }
 async function asset(url,options){
  const miss=stored&&!stored.has(new URL(url,document.baseURI).href);
  const cache=miss?null:await store();
  if(cache){
   const hit=await cache.match(url).catch(()=>null);
   if(options?.signal?.aborted)throw new DOMException('Aborted','AbortError');
   if(hit)return hit;
  }
  const r=await fetch(url,options);
  if(r.ok&&r.status===200){const diskCache=cache||await store();if(diskCache)keep(diskCache,url,r.clone());}
  return r;
 }
 let decoder,serial=0,release;
 const decoding=new Map();
 function stopDecoder(){
  decoder?.terminate();decoder=null;
  for(const done of decoding.values())done(null);
  decoding.clear();clearTimeout(release);
 }
 function prepareDecoder(){
  if(!window.Worker||decoder)return;
  try{
   decoder=new Worker(workerScript);
   decoder.onmessage=({data})=>{
    const done=decoding.get(data?.token);
    if(!done)return;
    decoding.delete(data.token);done(data.pack);
    if(!decoding.size)release=setTimeout(stopDecoder,constrained?5500:12000);
   };
   decoder.onerror=decoder.onmessageerror=stopDecoder;
   release=setTimeout(stopDecoder,10000);
  }catch{stopDecoder();}
 }
 async function decode(bytes){
  prepareDecoder();
  if(decoder){
   clearTimeout(release);
   const pack=await new Promise(resolve=>{
    const token=++serial,timer=setTimeout(stopDecoder,8000);
    decoding.set(token,value=>{clearTimeout(timer);resolve(value);});
    try{decoder.postMessage({token,bytes});}catch{stopDecoder();}
   });
   if(pack)return pack;
  }
  return unpack(bytes);
 }
 let wantedSquares=new Set();
 const squares=new Map(),squareJobs=new Map(),squareRetry=new Map();
 function squareKey(city){
  const index=window.SquareLodIndex;
  return index?.keys[index.ids[city.id]];
 }
 function squaresFor(rows){
  const wanted=new Set();
  for(const row of rows){
   const key=squareKey(row.city);
   if(key&&row.px>65)wanted.add(key);
   if(wanted.size>=(constrained?2:4))break;
  }
  wantedSquares=wanted;
  for(const [key,job] of squareJobs)if(!wanted.has(key)){
   job.abort();squareJobs.delete(key);
  }
  for(const key of wanted)preloadSquare(key);
 }
 async function compactJSON(response){
  const bytes=await response.arrayBuffer();
  const stream=new Blob([bytes]).stream();
  return new Response(new Uint8Array(bytes)[0]===31?stream.pipeThrough(new DecompressionStream('gzip')):stream).json();
 }
 // Independent of the commercial extension. Never hold the residential
 // stream or the first frame to wait for this small optional table.
 const fronts=new Map(),frontJobs=new Map();
 function shopOutlines(id,warm){
  const base=window.CityLodCompact?.[id]?.base;
  if(!base||fronts.has(id)||frontJobs.has(id))return;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
  const url='releases/9.36.1/lod/'+id+'-shops-'+base+'.json.gz';
  frontJobs.set(id,controller);
  asset(url,{signal:controller.signal,priority:warm?'low':'high'}).then(async response=>{
   if(!response.ok||controller.signal.aborted)return;
   const models=await compactJSON(response);
   if(controller.signal.aborted)return;
   if(fronts.size>=(constrained?2:4))fronts.delete(fronts.keys().next().value);
   fronts.set(id,models);
   window.WorldStream?.redraw?.(id);
  }).catch(()=>{if(!controller.signal.aborted)forget(url)}).finally(()=>{
   clearTimeout(timer);
   if(frontJobs.get(id)===controller)frontJobs.delete(id);
  });
 }
 function preloadSquare(key){
  if(!key||squares.has(key)||squareJobs.has(key)||(squareRetry.get(key)||0)>performance.now())return;
  const controller=new AbortController();
  const url='releases/9.36.1/lod/square-'+key+'.json.gz';
  squareJobs.set(key,controller);
  asset(url,{signal:controller.signal,priority:'low'}).then(async response=>{
   if(!response.ok||controller.signal.aborted)return;
   const data=await compactJSON(response);
   if(controller.signal.aborted)return;
   if(squares.size>=(constrained?2:4)){
    const drop=Array.from(squares.keys()).find(k=>!wantedSquares.has(k))??squares.keys().next().value;
    squares.delete(drop);
   }
   squares.set(key,data);squareRetry.delete(key);
   WorldBlocks.resetPlaza();window.WorldStream?.redraw?.();
  }).catch(()=>{if(!controller.signal.aborted)forget(url)}).finally(()=>{
   if(squareJobs.get(key)!==controller)return;
   squareJobs.delete(key);
   if(!squares.has(key))squareRetry.set(key,performance.now()+8000);
  });
 }
 const loaded=new Map(),jobs=new Map(),upgrades=new Map(),extensions=new Map();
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
 // A shop always uses its own original geometry. Download uncommon parts
 // only when a projected, visible shop needs them. Preserve the indices
 // across an independently arriving detail pack.
 function shops(pack){
  const id=pack.id,compact=window.CityLodCompact?.[id];
  if(!pack.parent||pack.parent!==compact?.base||extensions.has(id)||document.hidden||navigator.onLine===false||
     performance.now()<pack.shopRetry||loaded.get(id)!==pack)return;
  const controller=new AbortController(),url=link(id,'extra-'+compact.extra);
  extensions.set(id,controller);
  const timer=setTimeout(()=>controller.abort(),12000);
  async function complete(){
   let data=await download(id,url,controller,'high');
   if(controller.signal.aborted||loaded.get(id)!==pack)return;
   if(data?.parent!==pack.parent||!data.extras||pack.geom.some((g,i)=>!g&&!data.extras[i])){
    if(data)forget(url);
    data=await download(id,link(id,'base-'+compact.base),controller,'high');
   }
   if(controller.signal.aborted||loaded.get(id)!==pack)return;
   const source=data?.extras||data?.geom;
   if(!source||pack.geom.some((g,i)=>!g&&!source[i])){pack.shopRetry=performance.now()+8000;return;}
   for(let i=0;i<pack.geom.length;i++)if(!pack.geom[i])pack.geom[i]=source[i];
   for(const model of Object.values(pack.models)){
    delete model.extension;delete model.needsExtraAt;
   }
   delete pack.parent;
   window.WorldStream?.refined?.(id);
  }
  complete().catch(()=>forget(url)).finally(()=>{
   clearTimeout(timer);
   if(extensions.get(id)===controller)extensions.delete(id);
  });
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
   changes.push({model,list,n:tail[0],glass:delta.windows?.[key]});
  }
  pack.rows=rows;pack.geom=pack.geom.concat(delta.geom);
  for(const {model,list,n,glass} of changes){
   if(glass)model.glass=glass;
   model.first=model.n;model.r=list;model.n=n;
   // Refinements may share an original shape with a shop. On a slow
   // link the detail file can finish before that shape is available.
   // Test each new row once, never once per instance or animation frame.
   if(pack.parent)for(let j=model.first;j<list.length;j++){
    if(!pack.geom[rows[list[j]*14]]){model.needsExtraAt=j<n?2:3;break;}
   }
  }
  pack.basic=false;return true;
 }
 function refine(pack){
  if(!pack?.basic||upgrades.has(pack.id)||document.hidden||navigator.onLine===false||performance.now()<pack.retry)return;
  const id=pack.id,stream=split(id);
  if(!stream||loaded.get(id)!==pack)return;
  const compact=window.CityLodCompact?.[id],classic=link(id,'detail-'+stream.detail);
  const controller=new AbortController(),url=compact?.base===stream.base&&compact.detail?link(id,'polish-'+compact.detail):classic;
  upgrades.set(id,controller);
  const timer=setTimeout(()=>controller.abort(),15000);
  pack.retry=performance.now()+20000;
  download(id,url,controller,'low').then(async data=>{
   if(controller.signal.aborted||loaded.get(id)!==pack)return;
   if(!data||!extend(pack,data,stream)){
    if(data)forget(url);
    if(url===classic)return;
    data=await download(id,classic,controller,'low');
    if(!data||controller.signal.aborted||loaded.get(id)!==pack)return;
    if(!extend(pack,data,stream)){forget(classic);return;}
   }
   window.WorldStream?.refined?.(id);
  }).catch(()=>forget(url)).finally(()=>{
   clearTimeout(timer);
   if(upgrades.get(id)===controller)upgrades.delete(id);
  });
 }
 const profile=city=>WorldArchitecture.forCity(city).id;
 const current=city=>loaded.get(profile(city));
 // Protect the visible profiles when a new one fills the last cache slot.
 function retain(city){
  const id=profile(city),entry=loaded.get(id);
  if(entry){
   if(loaded.size>1){loaded.delete(id);loaded.set(id,entry);}
   return true;
  }
  const task=jobs.get(id);
  if(!task)return false;
  task.shared=true;
  task.warm=false;
  return true;
 }
 function cancel(keep){
  const keepId=id=>keep instanceof Set?keep.has(id):id===keep;
  if(!keep){for(const job of squareJobs.values())job.abort();squareJobs.clear();}
  for(const [id,controller] of frontJobs)if(!keepId(id)){controller.abort();frontJobs.delete(id);}
  for(const [id,controller] of extensions)if(!keepId(id)){controller.abort();extensions.delete(id);}
  for(const [id,controller] of upgrades)if(!keepId(id)){
   controller.abort();upgrades.delete(id);
   const pack=loaded.get(id);if(pack)pack.retry=0;
  }
  for(const [id,job] of jobs)if(!keepId(id)){
   job.controller.abort();jobs.delete(id);
  }
 }
 function load(city,warm=false,shared=false){
  if(warm&&!speculative())return Promise.resolve();
  const id=profile(city),hash=window.CityLodIndex?.[id]?.asset;
  if(!hash)return Promise.resolve();
  if(!warm&&!shared){cancel(id);squaresFor([{city,px:Infinity}]);}
  if(loaded.has(id)){
   const value=loaded.get(id);loaded.delete(id);loaded.set(id,value);return Promise.resolve(value);
  }
  const inflight=jobs.get(id);
  if(inflight){
   if(!warm)inflight.warm=false;
   if(shared)inflight.shared=true;
   return inflight.promise;
  }
  if(warm&&jobs.size)return Promise.resolve();
  shopOutlines(id,warm);
  prepareDecoder();
  const controller=new AbortController(),stream=split(id),job={controller,warm,shared};
  const timer=setTimeout(()=>controller.abort(),12000);
  const task=(async()=>{
   let data;
   const compact=window.CityLodCompact?.[id],priority=warm?'low':'high';
   if(stream&&compact?.base===stream.base){
    data=await download(id,link(id,'core-'+compact.core),controller,priority);
    if(data&&(data.parent!==stream.base||!data.models?.['h/garden/1/0'])){forget(link(id,'core-'+compact.core));data=null;}
   }
   if(stream&&!data&&!controller.signal.aborted)data=await download(id,link(id,'base-'+stream.base),controller,priority);
   if(data?.models?.['h/garden/1/0']&&data.version===stream.source)data.basic=true;
   else data=null;
   // A previous cached manifest or failed split resource must not leave
   // the neighbourhood empty. C8 is the identical, combined source.
   if(!data&&!controller.signal.aborted&&!job.warm)data=await download(id,link(id,hash),controller,'high');
   if(!data?.models?.['h/garden/1/0']||controller.signal.aborted)return;
   loaded.set(id,data);
   const capacity=job.shared?(constrained?2:4):(constrained?1:2);
   while(loaded.size>capacity)loaded.delete(loaded.keys().next().value);
   window.WorldStream?.redraw?.(id);
   return data;
  })().finally(()=>{
   clearTimeout(timer);
   if(jobs.get(id)?.controller===controller){
    jobs.delete(id);
    if(!job.warm&&!loaded.has(id))window.WorldStream?.refined?.(id);
   }
  });
  job.promise=task;jobs.set(id,job);return task;
 }
 // Cache soft contact shade in the shared template. Twelve by twelve
 // columns of actual eaves and walls cost one byte per vertex, no shadow map.
 function shelter(pos,inks,b){
  const shade=new Uint8Array(inks.length),top=new Float32Array(144);
  const sx=11/Math.max(.01,b[3]-b[0]),sz=11/Math.max(.01,b[5]-b[2]);
  const bin=(v,lo,s)=>Math.max(0,Math.min(11,Math.round((v-lo)*s)));
  for(let i=0;i<pos.length;i+=3){
   const k=bin(pos[i],b[0],sx)+12*bin(pos[i+2],b[2],sz);
   top[k]=Math.max(top[k],pos[i+1]);
  }
  for(let i=0,j=0;i<pos.length;i+=3,j++){
   if(inks[j]&128)continue;
   const x=bin(pos[i],b[0],sx),z=bin(pos[i+2],b[2],sz),k=x+z*12;
   const cover=Math.max(top[k],x&&top[k-1],x<11?top[k+1]:0,z&&top[k-12],z<11?top[k+12]:0);
   shade[j]=Math.min(255,Math.max(0,(cover-pos[i+1]) * 58));
  }
  return new THREE.Uint8BufferAttribute(shade,1,true);
 }
 // Build just the requested prefix once per template and active level.
 const wallFaces=[0,2,1,0,3,2,4,5,6,4,6,7,0,4,7,0,7,3,1,2,6,1,6,5,3,7,6,3,6,2];
 // The wall and roof colours have distinct owner channels. Split only
 // the four top vertices, reusing the actual face and its exact bounds.
 // Some source boxes omit that face where the final roof sits.
 function coverWall(pos,ix,base,inks,color,channel,model,s,k){
  const x=model.b[0]+s[k]/100,z=model.b[2]+s[k+2]/100,y=(s[k+1]+s[k+4])/100;
  const X=x+s[k+3]/100,Z=z+s[k+5]/100;
  const corners=[-1,-1,-1,-1],start=pos.length/3,cornerOf=new Uint8Array(start);
  // The catalogue rounds the corner and span separately to centimetres.
  for(let i=0;i<pos.length;i+=3){
   if(Math.abs(pos[i+1]-y)>.011)continue;
   const col=Math.abs(pos[i]-x)<.011?0:Math.abs(pos[i]-X)<.011?1:-1;
   const row=Math.abs(pos[i+2]-z)<.011?0:Math.abs(pos[i+2]-Z)<.011?2:-1;
   if(col>=0&&row>=0){
    // Neighbouring wings can share corners, with separate vertex indices.
    corners[col+row]=i/3;cornerOf[i/3]=1+col+row;
   }
  }
  if(corners.includes(-1))return;
  for(const v of corners){
   pos.push(pos[v*3],pos[v*3+1],pos[v*3+2]);
   base.push(Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255));
   inks.push(channel);
  }
  let present=false;
  for(let i=0;i<ix.length;i+=3){
   const a=cornerOf[ix[i]];if(!a)continue;
   const b=cornerOf[ix[i+1]],c=cornerOf[ix[i+2]];if(!b||!c)continue;
   ix[i]=start+a-1;ix[i+1]=start+b-1;ix[i+2]=start+c-1;
   present=true;
  }
  if(!present)ix.push(start,start+2,start+3,start,start+3,start+1);
 }
 function geometry(pack,model,slots,lawn,end,glass,key){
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
  // Keep the measured wings in the same batch until their own native
  // primitive is present. A roof or window is not a substitute for a wall.
  // Templates are built once per active tier, never per visible resident.
  const walls=window.CityLodWings?.[pack.id]?.[key];
  const caps=window.CityLodCaps?.[pack.id]?.[key]||0;
  const unresolved=pack.basic||end===model.first?(caps>>>4)&15:end<model.r.length?(caps>>>8)&15:0;
  const silhouette=(walls||unresolved)&&window.CitySilhouettes?.[pack.id]?.[key];
  let l=Infinity,rgt=-Infinity,t=Infinity,b=-Infinity,top=0;
  if(silhouette&&walls)for(const code of walls){
   const k=2+(code&3)*7,s=silhouette;
   const x=model.b[0]+s[k]/100,y=s[k+1]/100,z=model.b[2]+s[k+2]/100;
   const X=x+s[k+3]/100,Y=y+s[k+4]/100,Z=z+s[k+5]/100;
   // The footprint for shadows must also stay the same at every tier.
   l=Math.min(l,x);rgt=Math.max(rgt,X);t=Math.min(t,z);b=Math.max(b,Z);top=Math.max(top,Y);
   if(end>(code>>>2))continue;
   const start=pos.length/3,hex=s[k+6],channel=slots.get(hex)||0;
   color.setHex(hex);
   pos.push(x,y,z,X,y,z,X,Y,z,x,Y,z,x,y,Z,X,y,Z,X,Y,Z,x,Y,Z);
   for(let j=0;j<8;j++){
    base.push(Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255));
    inks.push(channel);
   }
   for(const i of wallFaces)ix.push(start+i);
  }
  if(silhouette&&unresolved){
   const roof=Math.floor(caps/4096),channel=slots.get(roof)||0;
   color.setHex(roof);
   for(let j=0;j<4;j++)if(unresolved&(1<<j))coverWall(pos,ix,base,inks,color,channel,model,silhouette,2+j*7);
  }
  // A pair of triangles per original pane. Glass shares the facade
  // material, owner palette, placement and draw call.
  if(glass)for(let i=0;i<glass.length;i+=6){
   const x=glass[i]/100,y=glass[i+1]/100,z=glass[i+2]/100;
   const w=glass[i+3]/200,h=glass[i+4]/200,hex=glass[i+5];
   const start=pos.length/3,channel=slots.get(hex)||0;
   color.setHex(hex);
   for(let j=0;j<4;j++){
    const dx=j===0||j===3?-w:w;
    pos.push(x+(w>0?dx:0),y+(j<2?-h:h),z+(w<0?dx:0));
    base.push(Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255));
    // The high bit marks actual glass from the compact model. It
    // costs no additional vertex attribute, texture or draw call.
    inks.push(channel|128|(((i/6)*5&7)<<4));
   }
   ix.push(start,start+1,start+2,start,start+2,start+3);
  }
  const geo=new THREE.BufferGeometry();
  // Use only the structural prefix shared by all tiers. The plot bounds
  // include paths and lawns and are much wider than the building itself.
  const baseCount=model.first||model.n;
  let components=0;
  for(let i=0;i<baseCount;i++)components+=pack.geom[r[model.r[i]*14]].p.length;
  for(let i=0;i<components;i+=3){
   if(pos[i+1]<1.2)continue;
   l=Math.min(l,pos[i]);rgt=Math.max(rgt,pos[i]);
   t=Math.min(t,pos[i+2]);b=Math.max(b,pos[i+2]);top=Math.max(top,pos[i+1]);
  }
  if(rgt>l&&b>t)geo.userData.solar={x:(l+rgt)*.5,z:(t+b)*.5,w:rgt-l,d:b-t,h:top};
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('mcInk',new THREE.Uint8BufferAttribute(inks,1));
  geo.setAttribute('mcShelter',shelter(pos,inks,model.b));
  geo.setAttribute('mcBase',new THREE.Uint8BufferAttribute(base,3,true));
  geo.setIndex(ix);geo.computeBoundingSphere();
  return geo;
 }
 // No additional depth texture. The directional term of the normal
 // Lambert pass samples the existing map only in the overlap band.
 const sun={value:{x:-.6,y:.6,z:.4}};
 function receive(shader,blend,flat=false){
  // Compact roofs and plazas use fragment derivatives for lighting, so
  // they have no vertex normals. Three still normalizes the vertex normal
  // for shadow bias. Offset toward local up instead of normalizing zero.
  if(flat)shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',
   'vec3 objectNormal=vec3(0.,1.,0.);');
  shader.uniforms.mcDepthWeight=blend;
  const lights=THREE.ShaderChunk.lights_fragment_begin.replace(
   /\( directLight.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]+?\)) : 1\.0;/,
   '( directLight.visible && receiveShadow && mcDepthWeight > 0. ) ? mix(1., $1, mcDepthWeight) : 1.0;');
  shader.fragmentShader='uniform float mcDepthWeight;\n'+shader.fragmentShader.replace('#include <lights_fragment_begin>',lights);
 }
 let primed;
 function facade(){
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  material.flatShading=true;
  material.userData.depthWeight={value:0};
  material.userData.table={value:null};material.userData.height={value:8};
  material.onBeforeCompile=shader=>{
   receive(shader,material.userData.depthWeight,true);
   shader.uniforms.mcLodPaint=material.userData.table;shader.uniforms.mcLodRows=material.userData.height;
   shader.uniforms.mcLodSky=window.WorldCamera?.light||{value:{x:0,y:0,z:0}};
   shader.vertexShader='uniform sampler2D mcLodPaint; uniform float mcLodRows; uniform vec3 mcLodSky; attribute float mcInk,mcOwner,mcShelter; attribute vec3 mcBase; varying vec4 mcShade;\n'+
    shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
     float pane=step(128.,mcInk),ink=mod(mcInk,16.),slot=mcOwner+ink;
     mcShade.rgb=ink<.5?mcBase:texture2D(mcLodPaint,(vec2(mod(slot,1024.),floor(slot/1024.))+.5)/vec2(1024.,mcLodRows)).rgb;
     float high=smoothstep(.15,4.2,position.y);
     // Keep the base of each facade grounded as its windows resolve.
     // The occlusion value belongs to the source template in lot space.
     mcShade.rgb*=mix(vec3(.72,.765,.813),vec3(1.035,1.015,1.),high)*
       (1.-vec3(.28,.22,.155)*mcShelter);
     mcShade.rgb*=1.+vec3(.13,.027,-.085)*mcLodSky.x*high*(1.-mcShelter);
     mcShade.rgb+=pane*mix(vec3(.019,.079,.132),vec3(.153,.072,.036),mcLodSky.x)*
      (.49+.51*high)*(1.-mcLodSky.y);
     float seed=fract(dot(instanceMatrix[3].xz,vec2(.03618,.031)));
     // Integrate the glow of unresolved rooms into lit wall colours.
     // Roofs, paving and gardens retain their owner's actual palette.
     float spill=smoothstep(.45,1.8,position.y)*(.025+.065*seed)*step(.38,mcShade.r)*step(mcShade.r*.53,mcShade.g);
     float room=fract(seed+.137*floor(mcInk/16.));
     mcShade.a=mix(spill*step(.23,seed),(.63+.37*room)*step(.26,room),pane);`);
   shader.fragmentShader='varying vec4 mcShade; uniform vec3 mcLodSky;\n'+shader.fragmentShader
    .replace('#include <color_fragment>','diffuseColor.rgb*=mcShade.rgb;')
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     totalEmissiveRadiance+=vec3(.014,.023,.052)*mcLodSky.y+
      vec3(1.,.51,.18)*mcShade.a*(mcLodSky.y+.27*mcLodSky.x);`);
  };
  return material;
 }
 // Hold on to the compiled program until the first layer takes ownership.
 function prime(){return primed??=facade();}
 function layer(pack,parent,adjacent=false,place=currentCity,depthWeight){
  const api=CityModels.lod,pages=new Map(),batches=new Map(),pool=[];
  const texels=new Uint8Array(1024*128*4);
  const paint=api.makePaint(THREE,pack,texels);
  const material=primed||facade();
  primed=null;
  // prime() may already have compiled the material. Retain the same
  // uniform object through the first use and later pooled windows.
  const weight=material.userData.depthWeight;
  if(depthWeight)Object.defineProperty(weight,'value',{get:()=>depthWeight.value});
  let texture;
  // Each resident owns 16 texels. Upload only the occupied rows, growing
  // geometrically to avoid allocations when pinching around a boundary.
  function upload(){
   const rows=Math.max(8,2**Math.ceil(Math.log2(used/64)));
   if(!texture||texture.image.height<rows){
    texture?.dispose();
    texture=new THREE.DataTexture(texels.subarray(0,rows*4096),1024,rows);
    material.userData.table.value=texture;
    material.userData.height.value=rows;
   }
   texture.needsUpdate=true;
  }
  material.addEventListener('dispose',()=>texture?.dispose());
  let used=0,triangles=0,drawn=0,view,serial=0,wantsDetail=false;
  const levels=[0,0,0,0];
  function begin(frame){
   if(view?.map&&frame?.map&&frame.scale>view.scale&&drawn){
    // Retire subpixel silhouettes in the already uploaded buffers now,
    // instead of rendering the expensive old set for the whole rebuild.
    // The strongest silhouettes are at the front of each instance list.
    for(const b of batches.values()){
     const mesh=b.mesh;
     if(!mesh?.visible||!b.prominence)continue;
     const before=mesh.count;
     while(mesh.count&&b.prominence[mesh.count-1]<frame.scale*.91)mesh.count--;
     if(mesh.count===before)continue;
     const cut=before-mesh.count;
     drawn-=cut;levels[b.tier]-=cut;
     triangles-=cut*b.geo.index.count/3;
     mesh.visible=mesh.count>0;
    }
   }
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
    const extent=Math.max(item.width,.68*Math.max(item.front||0,item.side||0),item.height*view.flat)*pixels;
    const scale=view.scale,prev=item.tier||0;
    if(view.map){
     // Fade density into the real parcel map. Large landmarks and towers
     // retain their actual outline after neighbouring cottages become dots.
     const edge=Math.max(Math.abs(dx),Math.abs(dz))/view.radius;
     const min=scale*(2.85+1.6*Math.max(0,edge-.58)+item.jitter*.65);
     // The short side of a roof can be subpixel while the long side
     // is still readable. Keep its actual massing in the shared box pass.
     if(view.outline&&item.cached&&extent<scale*6.9){
      const size=Math.max(extent,.74*Math.max(item.front,item.side)*pixels)/scale;
      if(size>=1.12+.55*item.jitter+.62*Math.max(0,edge-.5)&&view.outline(item)){
       if(scale===1)item.tier=0;
       return;
      }
     }
     if(extent<min*(prev?.91:1)){if(scale===1)item.tier=0;return;}
     item.prominence=extent*scale/min;
    }
    // Stable per-owner stagger avoids an entire row switching at once.
    const size=extent/(scale*(1+.085*item.jitter));
    if(size>(prev>=2?9:11))tier=2;
    if(size>(prev>=3?28:34))tier=3;
    if(tier>1&&pack.basic){wantsDetail=true;tier=1;}
   }
   if(item.model.extension){shops(pack);return;}
   if(tier>=item.model.needsExtraAt){
    shops(pack);
    tier=item.model.needsExtraAt-1;
   }
   // A temporary motion budget must not erase the still-view thresholds.
   if(!view||view.scale===1)item.tier=tier;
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
   if(lot){lot.item=item;item.dx=dx;item.dz=dz;}
   item.cached=!!lot;item.key=key;item.model=model;item.tier=0;
   item.ref=ref;item.paint=spec.paint;item.lawn=spec.lawn;item.paving=spec.paving;
   item.id=id;
   const fitted=api.fit(THREE,model.b,ref,angle,kind==='c'?.145:.08);
   item.x=fitted.cx+dx;item.z=fitted.cz+dz;
   item.front=fitted.w;item.side=fitted.d;
   item.width=Math.min(fitted.w,fitted.d);item.radius=Math.hypot(fitted.w,fitted.d)*.5;
   item.height=fitted.sy*model.b[4];item.jitter=((id*71)&63)/64;
   item.transform=fitted.transform;
   item.transform.elements[12]+=dx;item.transform.elements[14]+=dz;
   queue(item);
  }
  function residentPoints(page,i){
   const id=page*5000+i+1,cityId=place.id;
   const source=place===currentCity&&page===districtPage?localHome(id):null;
   return source?.points??scoreOverrides.get(scoreOverrideKey(cityId,id))??
     window.HouseShowcase?.styleFor({cityId,id})?.points??demoResidentPoints(id-1,cityId);
  }
  function home(page,i,x,z,block,slot){
   let bucket=pages.get(page);
   if(!bucket){
    if(pages.size>=(constrained?4:7))pages.delete(pages.keys().next().value);
    pages.set(page,bucket={layout:api.lotSequence(),lots:[]});
   }
   if(!bucket.lots[i]){
    const id=page*5000+i+1,cityId=place.id;
    const points=residentPoints(page,i);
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
      if(!b.geo)b.geo=geometry(pack,b.model,slots,b.key.startsWith('h/garden/'),b.end,b.tier===3?b.model.glass:
       b.model.glass?.slice(0,b.tier===1?12:36),b.key);
      if(!adjacent)for(const item of fresh)if(item.cached&&!item.ink)item.ink=texels.slice(item.row*4,item.row*4+64);
     }
     yield;
    }
   }
  }
  // Project the structural envelope along the same ray as the depth
  // map. Two triangles per lot, including the oblique sides of the hull.
  let shadows,footprint;
  function groundPass(){
   const on=!!view&&!adjacent&&used>0&&(!view.map||view.range<view.h*3.4);
   if(shadows)shadows.visible=on;
   if(!on)return;
   if(!shadows){
    const floor=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    const shade=new THREE.ShaderMaterial({
     transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
     uniforms:{mcSun:sun,mcSky:WorldCamera.light,mcDepthWeight:weight,mcPage:depthWeight?.page||{value:-1},
      mcCoverage:depthWeight?.coverage||{value:1}},
     vertexShader:`varying vec3 fringe; varying float strength;
      uniform vec3 mcSun; uniform float mcDepthWeight,mcPage,mcCoverage;
      void main(){
       // Dot with the two local axes, stripping the floating origin's
       // uniform scale. Use actual +Z, not the plane's inverted UV.y.
       vec2 ray=-vec2(dot(mcSun,modelMatrix[0].xyz),dot(mcSun,modelMatrix[2].xyz))/
                 (length(modelMatrix[0].xyz)*max(.32,mcSun.y));
       vec2 halfCast=.5*instanceMatrix[1].y*ray;
       vec2 halfBase=.5*vec2(instanceMatrix[0].x,instanceMatrix[2].z)+.35;
       vec2 span=halfBase+abs(halfCast);
       vec2 s=position.xz*2.;
       vec2 normal=vec2(halfCast.y,-halfCast.x);
       fringe=vec3(s,dot(normal,s*span)/max(.001,dot(abs(normal),halfBase)));
       float shared=1.-step(.5,abs(instanceMatrix[0].w-mcPage));
       strength=mcCoverage*(1.-shared*mcDepthWeight)*smoothstep(1.7,5.2,halfBase.x+halfBase.y);
       if(strength<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
       vec3 pos=instanceMatrix[3].xyz;
       pos.xz+=halfCast+s*span;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
     fragmentShader:`varying vec3 fringe; varying float strength; uniform vec3 mcSky;
      void main(){
       vec3 p=abs(fringe);
       float a=1.-smoothstep(.74,1.,max(max(p.x,p.y),p.z));
       gl_FragColor=vec4(.065,.098,.175,strength*(.32+.04*mcSky.x-.29*mcSky.y-.16*mcSky.z)*a);
      }`
    });
    shadows=new THREE.InstancedMesh(floor,shade,constrained?2600:4300);
    shadows.frustumCulled=false;shadows.raycast=()=>{};
    footprint=new THREE.Matrix4();parent.add(shadows);
   }
   shadows.count=0;
  }
  function finish(){
   triangles=0;drawn=used;levels.fill(0);groundPass();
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
     b.mesh.receiveShadow=!adjacent;
     b.mesh.userData.lodIds=[];b.mesh.userData.lodKey=b.key;
     if(adjacent)b.mesh.userData.adjacent=b.mesh.userData.lodIds;
     parent.add(b.mesh);
    }
    const mesh=b.mesh,owners=b.geo.attributes.mcOwner;
    mesh.visible=true;mesh.count=n;
    if(view?.map){
     if(n>1)b.items.sort((a,b)=>b.prominence-a.prominence);
     if(!b.prominence||b.prominence.length<n)b.prominence=new Float32Array(mesh.instanceMatrix.count);
    }else b.prominence=null;
    for(let i=0;i<n;i++){
     const item=b.items[i];
     if(b.prominence)b.prominence[i]=item.prominence;
     if(shadows?.visible&&shadows.count<shadows.instanceMatrix.count){
      const m=item.transform.elements,q=b.geo.userData.solar;
      if(q)footprint.makeScale(q.w*Math.abs(m[0]),q.h*m[5],q.d*Math.abs(m[10]))
       .setPosition(m[12]+q.x*m[0],b.kind==='c'?.135:.069,m[14]+q.z*m[10]);
      else footprint.makeScale(item.front*.65,item.height,item.side*.65).setPosition(item.x,.069,item.z);
      // The quad shader uses the spare bottom row to distinguish pages.
      footprint.elements[3]=item.id>0?Math.floor((item.id-1)/WorldDistricts.SIZE):0;
      shadows.setMatrixAt(shadows.count++,footprint);
     }
     mesh.setMatrixAt(i,item.transform);owners.array[i]=item.row;mesh.userData.lodIds[i]=item.id;
    }
    mesh.userData.lodIds.length=n;
    mesh.instanceMatrix.updateRange.count=n*16;owners.updateRange.count=n;
    mesh.instanceMatrix.needsUpdate=owners.needsUpdate=true;
    mesh.boundingSphere=null;mesh.frustumCulled=false;triangles+=n*b.geo.index.count/3;
   }
   if(used)upload();
   if(shadows?.visible){
    shadows.instanceMatrix.updateRange.count=shadows.count*16;
    shadows.instanceMatrix.needsUpdate=true;
    triangles+=shadows.count*2;
   }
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
   if(shadows){
    parent.remove(shadows);shadows.dispose();shadows.material.dispose();shadows.geometry.dispose();
    shadows=null;
   }
   material.dispose();batches.clear();pages.clear();pool.length=0;
  }
  function clear(retire=false){
   pages.clear();
   if(!retire)return;
   // A previous page must not be drawn over the street while the rest
   // of the window is being rebuilt in short asynchronous slices.
   for(const b of batches.values())if(b.mesh)b.mesh.visible=false;
   if(shadows)shadows.visible=false;
   drawn=triangles=0;levels.fill(0);
  }
  return {pack,begin,home,residentPoints,shop,civic,prepare,finish,seal,cull,dispose,levels,clear,get drawn(){return drawn},
   get count(){return used},get triangles(){return triangles}};
 }
 window.WorldLod={sun,receive,storefronts:id=>fronts.get(id),squaresFor,retain,pending:city=>jobs.has(profile(city)),prime,shops,refine,constrained,landmarks:city=>squares.get(squareKey(city))?.[city.id],cap:constrained?2600:4300,load,cancel,current,layer,asset,forget,speculative,get cached(){return loaded.size}};
})();
