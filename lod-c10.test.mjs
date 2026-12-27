import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const root='releases/9.36.1/';
const text=name=>fs.readFileSync(root+name,'utf8');
const env={window:{}};
for(const name of ['lod-index.js','lod-stream.js','lod-compact.js'])vm.runInNewContext(text(name),env);
const {CityLodIndex:index,CityLodStream:streams,CityLodCompact:compact}=env.window;
const worker={self:{postMessage:(v,transfer)=>{worker.result=v;worker.transfer=transfer}},TextDecoder,Blob,Response,DecompressionStream};
vm.runInNewContext(text('world-lod.js'),worker);
async function read(id,hash,kind){
 const file=fs.readFileSync(root+'lod/'+id+'-'+kind+'-'+hash+'.bin.gz');
 assert.equal(createHash('sha256').update(file).digest('hex').slice(0,16),hash);
 await worker.self.onmessage({data:{token:5,bytes:file.buffer.slice(file.byteOffset,file.byteOffset+file.length)}});
 const {token,pack}=worker.result;
 assert.equal(token,5);
 assert.equal(pack.id,id);
 assert.equal(pack.hash,index[id].source);
 assert.equal(pack.version,index[id].asset);
 assert.equal(worker.transfer.length,1+2*Object.values(pack.geom||pack.extras).filter(Boolean).length);
 pack.bytes=file.length;
 return pack;
}

test('C10 restores every C9 row, index, vertex, variant and palette across the full catalogue',async()=>{
 let bytes=0,previous=0,polished=0,details=0,panels=0;
 assert.deepEqual(Object.keys(compact),Object.keys(streams));
 for(const [id,s] of Object.entries(compact)){
  assert.equal(s.base,streams[id].base);
  const old=await read(id,s.base,'base'),a=await read(id,s.core,'core'),b=await read(id,s.extra,'extra');
  assert.equal(a.parent,s.base);assert.equal(b.parent,s.base);
  bytes+=a.bytes;previous+=old.bytes;
  assert.ok(a.bytes<old.bytes);
  assert.deepEqual(a.palettes,old.palettes);
  assert.deepEqual(a.rows,old.rows);
  for(const [key,m] of Object.entries(a.models)){
   assert.equal(!!m.extension,m.r.some(i=>!a.geom[a.rows[i*14]]));
   if(m.extension)assert(key[0]==='s'&&+key.split('/')[2]>4);
   delete m.extension;
  }
  assert.deepEqual(a.models,old.models);
  assert.deepEqual(a.geom.map((g,i)=>g||b.extras[i]),old.geom);
  const delta=await read(id,streams[id].detail,'detail'),shaped=await read(id,s.detail,'polish');
  polished+=shaped.bytes;details+=delta.bytes;
  for(const k of ['first','offset','base','extra','rows','geom'])assert.deepEqual(shaped[k],delta[k]);
  for(const [key,panes] of Object.entries(shaped.windows)){
   assert(a.models[key]&&panes.length>0&&panes.length<=480);
   assert.equal(panes.length%6,0);
   assert(panes.every(Number.isFinite));
   panels+=panes.length/6;
  }
 }
 const profiles=Object.keys(compact).length;
 assert(bytes<=60000*profiles&&panels>0);
 console.log({profiles,bytes,previous,panels,polished,details});
});

function runtime(fetch){
 const ctx={window:{...env.window},navigator:{deviceMemory:2},fetch,document:{hidden:false},performance,
  WorldArchitecture:{forCity:c=>c},currentCity:{id:'italy'},AbortController,TextDecoder,Blob,Response,
  DecompressionStream,setTimeout,clearTimeout,DOMException};
 vm.runInNewContext(text('world-lod.js'),ctx);
 return ctx;
}
test('C10 shared core, demand-driven shops, concurrent glass, slow networks and cancellation',async()=>{
 const calls=[],ctx=runtime(async(url,{signal})=>{
  calls.push(url);
  if(url.includes('french-core'))await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));
  return new Response(fs.readFileSync(url));
 });
 const lod=ctx.window.WorldLod,city=ctx.currentCity;
 ctx.navigator.connection={saveData:true};
 await lod.load(city,true);assert.equal(calls.length,0);
 ctx.navigator.connection={effectiveType:'3g'};
 await lod.load(city,true);assert.equal(calls.length,0);
 const req=lod.load(city);
 assert(lod.pending(city));
 const [pack,second]=await Promise.all([req,lod.load(city)]);
 assert.equal(pack,second);assert(!lod.pending(city));assert.equal(calls.length,1);
 assert(pack.basic&&pack.geom.includes(null));
 const done=new Promise(resolve=>{
  let n=0;ctx.window.WorldStream={refined(){if(++n===2)resolve()}};
 });
 lod.refine(pack);lod.shops(pack);lod.shops(pack);lod.refine(pack);
 await done;
 assert.equal(calls.length,3);
 assert(!pack.basic&&!pack.geom.includes(null));
 assert(Object.values(pack.models).some(m=>m.glass?.length>0));
 assert(Object.values(pack.models).every(m=>!m.extension));
 ctx.navigator.connection={};
 const french={id:'french'};
 const speculative=lod.load(french,true);
 await new Promise(resolve=>setImmediate(resolve));
 assert(lod.pending(french));lod.cancel();await speculative;
 assert(!lod.pending(french));assert.equal(lod.current(french),undefined);
 assert.equal(lod.current(city),pack);
});
test('C10 a missing extension or stale detail leaves the complete C9 building available',async()=>{
 const ctx=runtime(async url=>{
  if(url.includes('-extra-'))return new Response(null,{status:404});
  if(url.includes('-polish-'))return new Response('stale');
  if(url.includes('british-core'))return new Response(null,{status:404});
  return new Response(fs.readFileSync(url));
 });
 const lod=ctx.window.WorldLod,pack=await lod.load(ctx.currentCity);
 for(const fn of [lod.shops,lod.refine]){
  const wait=new Promise(resolve=>{ctx.window.WorldStream={refined:resolve}});
  fn(pack);await wait;
 }
 assert(!pack.basic&&!pack.geom.includes(null));
 const british=await lod.load({id:'british'});
 assert(british.basic&&!british.geom.includes(null));assert.equal(lod.cached,1);
});
test('C10 height data are lossless and preview geometry decodes before detailed land',()=>{
 assert.deepEqual(gunzipSync(fs.readFileSync(root+'world-height-c10.bin.gz')),fs.readFileSync(root+'world-height.bin'));
 const js=text('world-surface.js'),points=[];
 const ctx={window:{},atob,atlasCanvas:()=>({moveTo:(x,y)=>points.push([x,y]),lineTo:(x,y)=>points.push([x,y]),beginPath(){},closePath(){},stroke(){},fill(){}})};
 vm.runInNewContext(text('world-outline.js'),ctx);
 vm.runInNewContext(js.slice(js.indexOf('function preview()'),js.indexOf('function coast()'))+';preview()',ctx);
 assert(points.length>4000);
 assert(points.every(([x,y])=>Math.abs(x)<=180&&Math.abs(y)<=90));
 assert.equal(ctx.window.WorldOutline,undefined);
 ctx.THREE={DataTexture:class {constructor(bytes){this.samples=bytes}}};
 const first=vm.runInNewContext(js.slice(js.indexOf('function lowTerrain()'),js.indexOf('const uniforms='))+';lowTerrain()',ctx);
 const raw=fs.readFileSync(root+'world-height.bin');
 for(let y=0;y<90;y++)for(let x=0;x<180;x++){
  let sum=0;
  for(let j=0;j<8;j++)for(let i=0;i<8;i++)sum+=raw[(y*8+j)*1440+x*8+i];
  assert(Math.abs(first.samples[y*180+x]-sum/64)<=1);
 }
});
test('C10 brief stalls, slow gestures, intentional idle and sustained recovery on touch screens',()=>{
 const js=text('app.js');
 const ctx={window:{matchMedia:()=>({matches:true}),WorldStream:{enabled:true}},document:{hidden:false},
  dragging:true,lastInput:0,innerHeight:740};
 const panorama=vm.runInNewContext(js.slice(js.indexOf('function cityPanorama()'),js.indexOf('function updateResidentRenderLOD()'))+';cityPanorama()',ctx);
 let time=100;
 const step=(ms,rest=false)=>panorama.step(time+=ms,400,rest);
 step(16);step(68);assert(!panorama.limited);
 step(55);assert(panorama.limited&&panorama.active&&panorama.moving);
 step(1000,true);assert(!panorama.moving);
 for(let i=0;i<36;i++)step(16);
 assert(panorama.limited);
 for(let i=0;i<90;i++)step(16);
 assert(!panorama.limited&&!panorama.active);
});
test('C10 the palette is bounded, grows without remapping a single resident and stays stable on zoom-out',()=>{
 const js=text('world-lod.js'),ctx={material:{userData:{table:{},height:{}}},texels:new Uint8Array(1024*128*4),used:1};
 ctx.THREE={DataTexture:class {
  constructor(data,width,height){this.image={data,width,height}}
  dispose(){this.released=true}
 }};
 const upload=vm.runInNewContext('let texture;'+js.slice(js.indexOf('function upload()'),js.indexOf("material.addEventListener('dispose'"))+';upload',ctx);
 let old;
 for(const n of [1,32,279,512,513,937,2600,4300,8192,120]){
  ctx.used=n;upload();
  const texture=ctx.material.userData.table.value;
  assert.equal(texture.image.height,ctx.material.userData.height.value);
  const bytes=texture.image.data;
  assert.equal(bytes.length,4096*texture.image.height);
  assert(bytes.length>=n*64&&bytes.length<=524288);
  if(n<=512&&n!==120)assert.equal(bytes.length,32768);
  ctx.texels[n*64-1]=219;
  assert.equal(bytes[n*64-1],219);
  if(old&&old!==texture)assert(old.released&&old.image.height<texture.image.height);
  old=texture;
 }
});
test('C10 a reversed trip interrupts a speculative download and a later deliberate visit recovers',async()=>{
 let started,attempts=0;
 const entered=new Promise(resolve=>started=resolve);
 const ctx=runtime(async(url,{signal})=>{
  if(url.includes('polish-')&&!attempts++){
   started();
   await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));
   throw new DOMException('Aborted','AbortError');
  }
  return new Response(fs.readFileSync(url));
 });
 const lod=ctx.window.WorldLod,pack=await lod.load(ctx.currentCity);
 lod.refine(pack);await entered;lod.cancel();
 assert(pack.basic);
 const loaded=new Promise(resolve=>{ctx.window.WorldStream={refined:resolve}});
 lod.refine(pack);await loaded;
 assert(!pack.basic);assert.equal(attempts,2);
});
test('C10 expensive panoramas keep the most visible frontages while the next selection is prepared',()=>{
 const js=text('world-lod.js'),mesh={visible:true,count:4};
 const batch={items:[],mesh,geo:{index:{count:30}},tier:1,prominence:[2.2,1.9,1.4,1.1]};
 const ctx={view:{map:true,scale:1},batches:new Map([['building',batch]]),used:4,drawn:4,
  serial:1,wantsDetail:true,levels:[0,4,0,0],triangles:40};
 const start=js.indexOf('function begin(frame)');
 const begin=vm.runInNewContext(js.slice(start,js.indexOf('function queue(item)',start))+';begin',ctx);
 begin({map:true,scale:1.5});
 assert.equal(mesh.count,3);assert.equal(ctx.drawn,3);
 begin({map:true,scale:1.89});
 assert.equal(mesh.count,2);assert.equal(ctx.levels[1],2);
 assert.equal(ctx.triangles,20);assert(mesh.visible);
 begin({map:false,scale:3});
 assert.equal(mesh.count,2);
});
test('C10 moving out and back preserves the resting LOD of a lot close to its pixel threshold',()=>{
 const js=text('world-lod.js'),ctx={pack:{basic:false},batches:new Map(),used:0,serial:1,
  view:{x:0,z:0,flat:0,range:400,up:1,margin:20,half:.25,sin:0,cos:1,h:400,scale:1,map:true,radius:300}};
 vm.runInNewContext(js.slice(js.indexOf('function queue(item)'),js.indexOf('function put(ref,')),ctx);
 const item={key:'h/test',model:{n:2,first:1,r:[1,2,3]},x:0,z:0,height:0,radius:4,jitter:0,width:3};
 ctx.queue(item);assert.equal(ctx.used,1);
 item.width=2.7;
 ctx.view.scale=1.89;ctx.queue(item);assert.equal(ctx.used,1);
 ctx.view.scale=1;ctx.queue(item);assert.equal(ctx.used,2);
});
