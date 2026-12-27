import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';

const root='releases/9.36.1/';
const text=name=>fs.readFileSync(root+name,'utf8');
const env={window:{}};
for(const name of ['lod-index.js','lod-stream.js'])vm.runInNewContext(text(name),env);
const {CityLodIndex:index,CityLodStream:streams}=env.window;
const worker={self:{postMessage:value=>worker.result=value},TextDecoder,Blob,Response,DecompressionStream};
vm.runInNewContext(text('world-lod.js'),worker);
async function read(id,hash,kind=''){
 const file=fs.readFileSync(root+'lod/'+id+'-'+kind+hash+'.bin.gz');
 assert.equal(createHash('sha256').update(file).digest('hex').slice(0,16),hash);
 await worker.self.onmessage({data:file.buffer.slice(file.byteOffset,file.byteOffset+file.length)});
 const pack=worker.result;
 assert.equal(pack.id,id);
 assert.equal(pack.hash,index[id].source);
 if(kind)assert.equal(pack.version,index[id].asset);
 pack.bytes=file.length;
 return pack;
}
function runtime(fetch){
 const ctx={window:{...env.window},navigator:{deviceMemory:2},fetch,document:{hidden:false},performance,
  WorldArchitecture:{forCity:c=>c},currentCity:{id:'italy'},AbortController,TextDecoder,Blob,Response,
  DecompressionStream,setTimeout,clearTimeout,DOMException};
 vm.runInNewContext(text('world-lod.js'),ctx);
 return ctx;
}
test('C9 base and detail reconstruct every original selection with identical geometry, palettes and transforms',async()=>{
 assert.deepEqual(Object.keys(streams).sort(),Object.keys(index).sort());
 let templates=0,baseBytes=0,combinedBytes=0,firstCost=0;
 for(const [id,s] of Object.entries(streams)){
  assert.equal(s.source,index[id].asset);
  const old=await read(id,s.source),a=await read(id,s.base,'base-'),b=await read(id,s.detail,'detail-');
  assert(a.bytes<=100000);
  assert.equal(b.base,s.base);
  assert.equal(b.offset*14,a.rows.length);
  assert.equal(b.first,a.geom.length);
  baseBytes+=a.bytes;combinedBytes+=old.bytes;
  assert.deepEqual(old.palettes,a.palettes);
  assert.deepEqual(Object.keys(old.models),Object.keys(a.models));
  const checked=new Map();
  for(const [key,m] of Object.entries(old.models)){
   templates++;
   const init=a.models[key],extra=b.extra[key];
   assert.deepEqual(init.b,m.b);
   assert.deepEqual(init.choices,m.choices);
   assert(init.n>0&&init.n<=m.n&&init.n===init.r.length);
   assert.equal(extra[0],m.n);
   const full=init.r.concat(extra.slice(1));
   assert.equal(full.length,m.r.length);
   for(let j=0;j<full.length;j++){
    const at=full[j],src=m.r[j]*14;
    if(j<init.n)assert(at<b.offset);
    const dst=(at>=b.offset?at-b.offset:at)*14,rows=at>=b.offset?b.rows:a.rows;
    for(let i=1;i<14;i++)assert.equal(old.rows[src+i],rows[dst+i]);
    const g=rows[dst],part=g>=b.first?b.geom[g-b.first]:a.geom[g],k=old.rows[src];
    if(j<init.n){assert(g<b.first);firstCost+=part.ix.length/3;}
    if(checked.has(k)){assert.equal(checked.get(k),g);continue;}
    checked.set(k,g);
    assert.deepEqual(Array.from(part.ix),Array.from(old.geom[k].ix));
    assert.deepEqual(Array.from(part.p),Array.from(old.geom[k].p,Math.fround));
   }
  }
 }
 console.log({profiles:Object.keys(streams).length,templates,baseBytes,combinedBytes,firstCost:firstCost/templates});
 assert(baseBytes<combinedBytes*.4);
});
test('C9 first visible profile, on-demand upgrade, cancelled travel and C8 recovery on partial deployment',async()=>{
 const urls=[];
 let resumed;
 const env=runtime(async(url,{signal})=>{
  urls.push(url);
  if(url.includes('british-base'))return new Response(null,{status:404});
  if(url.includes('french-base'))await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));
  return new Response(fs.readFileSync(url));
 });
 const lod=env.window.WorldLod,city=env.currentCity;
 const [a,b]=await Promise.all([lod.load(city),lod.load(city)]);
 assert.equal(a,b);assert.equal(urls.length,1);assert(a.basic);
 const loaded=new Promise(resolve=>resumed=resolve);
 env.window.WorldStream={refined:resumed};
 lod.refine(a);lod.refine(a);
 await loaded;
 assert.equal(urls.length,2);
 assert.equal(a.basic,false);
 for(const model of Object.values(a.models))assert(model.first<=model.n&&model.n<=model.r.length);
 const old=lod.load({id:'french'});
 await new Promise(resolve=>setImmediate(resolve));
 const c=await lod.load({id:'british'});
 assert.equal(await old,undefined);assert.equal(c.id,'british');assert(!c.basic);
 assert(urls.at(-1).endsWith(index.british.asset+'.bin.gz'));
 assert.equal(lod.cached,1);
 env.navigator.connection={saveData:true};
 assert.equal(await lod.load(city,true),undefined);
 assert.equal(urls.length,5);
});

test('C9 coast is lossless before and after the original island corrections',()=>{
 const map={window:{},atob},old={window:{}};
 const file=fs.readdirSync(root).find(f=>/^world-coast-[a-f0-9]+\.js$/.test(f));
 assert(fs.readFileSync('index.html','utf8').includes(root+file));
 vm.runInNewContext(text(file),map);
 for(let i=0;i<7;i++)vm.runInNewContext(fs.readFileSync('world-land-'+i+'.js','utf8'),old);
 const compare=()=>assert.equal(JSON.stringify(map.window.WORLD_LAND_DETAIL),JSON.stringify(old.window.WORLD_LAND_DETAIL));
 compare();
 for(const ctx of [old,map])vm.runInNewContext(fs.readFileSync('world-island-detail.js','utf8'),ctx);
 compare();
});

test('C9 pixel thresholds have hysteresis and only tiny lots revert to the plan',()=>{
 const js=text('world-lod.js');
 const context={pack:{basic:false},batches:new Map(),used:0,serial:1,
  view:{x:0,z:0,flat:0,range:400,up:1,margin:20,half:.25,sin:0,cos:1,h:400,scale:1,map:false,radius:300}};
 vm.runInNewContext(js.slice(js.indexOf('function queue(item)'),js.indexOf('function put(ref,')),context);
 const item={key:'h/test',model:{n:2,first:1,r:[1,2,3]},x:0,z:0,height:0,radius:4,jitter:0};
 const levels=width=>{item.width=width;context.queue(item);return item.tier;};
 assert.deepEqual([5,10,12,10,8,36,32,27,8].map(levels),[1,1,2,2,1,3,3,2,1]);
 context.view.map=true;
 assert.equal(levels(1),0);
 context.view.flat=.8;context.view.up=.6;item.height=35;
 assert.equal(levels(1),2);
 const used=context.used;
 item.x=300;
 levels(36);
 assert.equal(used,context.used);
});

test('C9 culling needs total coverage by one near opaque face, even when looking backwards',()=>{
 const js=text('city-models.js'),ctx={};
 vm.runInNewContext(js.slice(js.indexOf('function behindWall('),js.indexOf('function update(camera){')),ctx);
 const eye={x:2,y:5,z:-2};
 for(const axis of ['x','z'])for(const sign of [-1,1]){
  const side=axis==='x'?'z':'x';
  const face={axis,side,sign,left:-.4,right:.4,top:.36,bottom:-.2,depth:5};
  const min={y:1,[axis]:eye[axis]+sign*34-2,[side]:eye[side]-3};
  const max={y:12,[axis]:eye[axis]+sign*34+2,[side]:eye[side]+3};
  const hidden=()=>ctx.behindWall({min,max},eye,face);
  assert(hidden());
  max.y=17;assert(!hidden());max.y=12;
  min[side]-=9;assert(!hidden());min[side]+=9;
  min[axis]=eye[axis]-2;max[axis]=eye[axis]+2;
  assert(!hidden());
 }
});

test('C9 a delayed touch frame cannot restore full load mid-gesture',()=>{
 const js=text('world-stream.js');
 let t=100,pixelRatio=2,callback,timer;
 const changes=[];
 const ctx={ready:true,orbit:null,lastMove:0,lastPaint:0,slow:0,originalRatio:0,settled:0,
  performance:{now:()=>t},document:{hidden:false},dragging:true,
  setTimeout:f=>{timer=f;return 1},clearTimeout:()=>{timer=null},
  requestAnimationFrame:f=>{callback=f;return 1},cancelAnimationFrame:()=>{callback=null},
  WorldBlocks:{pressure:q=>changes.push(q)},invalidate(){},
  renderer:{getPixelRatio:()=>pixelRatio,setPixelRatio:v=>{pixelRatio=v}}};
 vm.runInNewContext(js.slice(js.indexOf('let settleFrame='),js.indexOf('function announce()')),ctx);
 ctx.movement();ctx.pace(t);
 timer();t+=650;ctx.movement();assert.equal(callback,null);
 ctx.pace(t);assert(pixelRatio<2);assert.deepEqual(changes,[1]);
 t+=700;ctx.movement();ctx.pace(t);
 timer();callback();assert.deepEqual(changes,[1,2]);assert(pixelRatio<2);
 ctx.dragging=false;timer();callback();
 assert.equal(pixelRatio,2);assert.deepEqual(changes,[1,2,0]);
});
