// Run from the repository root with node --test territorio.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import catalog from './tools/territory-catalog.cjs';
const read=f=>readFileSync('releases/9.36.1/'+f,'utf8');
const exceptions=JSON.parse(read('territory-v1.json'));
const s={fetch:async()=>({ok:true,json:async()=>exceptions})};s.window=s;
runInNewContext(read('world-territory.js'),s);
const plan=s.WorldTerritory;
await plan.load();
const app=read('app.js');
function segment(from,to){
 const start=app.indexOf(from),end=app.indexOf(to,start+1);
 assert.ok(start>=0&&end>start);return app.slice(start,end);
}
runInNewContext('var currentCity;'+segment('const BLOCK_X=','const localSport=')+
 segment('function wholeFacility','function blockPattern')+
 segment('const LOT_CLEARANCE=','function roadQuadOverlaps')+
 segment('function plotBounds','const shopPurchases=')+
 ';this.works=PUBLIC_STEPS',s);

test('Every selectable city owns one unique cell across country and tile boundaries',async()=>{
 const rows=await catalog(),seen=new Set(),ids=new Set();
 const gaps=JSON.parse(read('c6-clearance.json')),bins=new Map();
 const W=558000,S=12,columns=W/S;
 for(const [id,lat,lng] of rows){
  const c={id,lat,lng},p=plan.address(c);
  const key=p.z*558000+p.x;
  assert.ok(Number.isSafeInteger(key)&&p.x>=0&&p.x<558000&&!seen.has(key),id);
  seen.add(key);ids.add(id);
  const a=Math.floor(p.x/S),b=Math.floor(p.z/S),width=gaps[id]??S;
  assert.ok(width>0&&width<=S);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
   for(const q of bins.get(j*columns+(i+columns)%columns)||[]){
    const dx=Math.abs(p.x-q.x),dz=Math.abs(p.z-q.z);
    const space=Math.max(Math.min(dx,W-dx),dz);
    assert.ok((width+q.width)*.48<space,id+' '+q.id);
   }
  }
  const bin=b*columns+a;
  if(!bins.has(bin))bins.set(bin,[]);
  bins.get(bin).push({...p,id,width});
 }
 assert.equal(seen.size,236965);
 for(const id of Object.keys(exceptions))assert.ok(ids.has(id));
});
test('Backing across 180 degrees or changing population does not reorder centres',()=>{
 const a={id:'a',lat:10,lng:179.999},b={id:'b',lat:10,lng:-179.999};
 const offset=(u,v)=>plan.project(u,[{city:v}]).centers.get(v.id).x;
 const dx=offset(a,b);
 assert.ok(dx>0&&dx<320);
 a.pop=1;b.pop=5000;
 assert.equal(offset(b,a),-dx);
});
test('All native slots stay in their own cell, including the 5000th home and all works',()=>{
 for(const pop of [1,20,25,100,359,806,2520,4999,5000]){
  const city={id:'city-'+pop,pop,lat:pop/100,lng:5};
  s.currentCity=city;
  const kept=s.retainedBlocks(city);
  const occupied=new Set();
  for(let n=0;n<529;n++){
   const p=s.spiralCell(n),x=p.col,z=p.row,k=x+':'+z;
   assert.ok(Math.max(Math.abs(x),Math.abs(z))<=11&&!occupied.has(k),k);
   if(n<=kept)assert.deepEqual(p,s.legacyCell(n));
   if(n)assert.ok([[0,1],[1,0],[0,-1],[-1,0]].some(([a,b])=>occupied.has((x+a)+':'+(z+b))));
   assert.equal(s.cellBlockIndex(x,z),n);
   occupied.add(k);
  }
  const slots=new Set();
  for(const [type,cap] of [['house',5000],['shop',179]]){
   for(let id=0;id<cap;id++){
    const {block,slot}=s.ensurePlots(type,id);
    const p=s.plotPosition(block,slot);
    assert.ok(Math.max(Math.abs(p.x)+10,Math.abs(p.z)+23)<plan.SPAN/2);
    assert.equal(s.slotType(block,slot),type);
    const ref=block*16+slot;
    assert.ok(!slots.has(ref));slots.add(ref);
   }
  }
  for(const [i] of s.works.entries()){
   const b=s.facilityBlock(i);assert.ok(b<=528);
   for(const k of s.facilitySlots(b))assert.ok(!slots.has(b*16+k));
  }
 }
});
test('An isolated public milestone always has a continuous street back to the plaza',()=>{
 for(const [i] of s.works.entries()){
  const cell=s.legacyCell(s.facilityBlock(i));
  const links=plan.connect([cell]);
  assert.equal(links.length,Math.abs(cell.col)+Math.abs(cell.row)+1);
  for(let j=1;j<links.length;j++){
   assert.equal(Math.abs(links[j-1].col-links[j].col)+Math.abs(links[j-1].row-links[j].row),1);
  }
 }
});
test('Dense centres keep the same separation in either direction of travel',()=>{
 const rows=Array.from({length:64},(_,i)=>({id:'c'+i,lng:9.08+(i%8+.5)/1550,lat:45.825-(Math.floor(i/8)+.5)/2224}));
 for(const origin of [rows[0],rows[31],rows[63]]){
  const others=rows.filter(c=>c!==origin).map(city=>({city}));
  const display=plan.project(origin,others);
  const reversed=plan.project(origin,others.slice().reverse());
  for(const [id,p] of display.centers){
   assert.deepEqual(p,reversed.centers.get(id));
   for(const [other,q] of display.centers){
    if(id===other)continue;
    const separation=Math.max(Math.abs(p.x-q.x),Math.abs(p.z-q.z));
    assert.ok(separation+1e-8>=(p.displaySpan+q.displaySpan)/2);
   }
  }
 }
});
test('If the terrain file is unavailable the old planner can still be used and retried',async()=>{
 let offline=true;
 const env={fetch:async()=>({ok:!offline,json:async()=>exceptions})};env.window=env;
 runInNewContext(read('world-territory.js'),env);
 const api=env.WorldTerritory,city={id:'a',lat:0,lng:0};
 await api.load();assert.equal(api.project(city,[]),null);
 offline=false;await api.load();assert.ok(api.project(city,[]).factor>1);
});

s.atob=atob;
runInNewContext(read('world-growth-v1.js'),s);
runInNewContext(read('world-districts.js'),s);
const D=s.WorldDistricts;
test('34 million addresses are an injective product of cell, district and local slot',()=>{
 const keys=new Set(),gates=new Set();
 const city={id:'example',lat:45.46,lng:9.19};
 for(let i=0;i<6800;i++){
  const first=i*5000+1,last=(i+1)*5000;
  const a=D.address(city,first),b=D.address(city,last);
  const c=D.sector(i,city);
  assert.equal(D.index(c.x,c.z,city),i);
  assert.ok(Math.max(Math.abs(c.x),Math.abs(c.z))<=41);
  assert.equal(D.page(last),i);
  assert.equal(a.slot,1);assert.equal(b.slot,5000);
  assert.equal(a.x,b.x);assert.equal(a.z,b.z);
  const key=a.x+':'+a.z;
  assert.ok(!keys.has(key));keys.add(key);
  if(!i)continue;
  const gate=D.block(i,0,city);
  const parent=D.index(c.x+Math.sign(gate.col),c.z+Math.sign(gate.row),city);
  assert.ok(parent>=0&&parent<i,'connected gate in district '+i);
  gates.add(gate.col+':'+gate.row);
 }
 assert.equal(keys.size*D.SIZE,D.MAX);
 assert.equal(gates.size,4);
 for(const id of [0,-1,1.5,34000001,Infinity])assert.throws(()=>D.address(city,id));
});

test('All four growth orientations use disjoint permanent lots, including the last house',()=>{
 const done=new Set();
 const city={id:"demo",lat:45,lng:9,pop:937};
 for(let p=1;p<6800;p++){
  const gate=D.block(p,0,city),key=gate.col+':'+gate.row;
  if(done.has(key))continue;
  done.add(key);
  s.currentCity={id:'demo',lat:45,lng:9,pop:937};s.districtPage=p;
  const parcels=new Set(),blocks=new Set();
  for(let n=0;n<529;n++){
   const {col:x,row:z}=D.block(p,n,city);
   if(n)assert.ok([[-1,0],[1,0],[0,-1],[0,1]].some(([u,v])=>blocks.has((x+u)+':'+(z+v))));
   blocks.add(x+':'+z);
   assert.equal(s.cellBlockIndex(x,z),n);
  }
  assert.equal(blocks.size,529);
  for(let i=0;i<5000;i++){
   const {block,slot}=s.ensurePlots('house',i),lot=s.plotPosition(block,slot);
   assert.ok(lot.left>-D.WIDTH/2&&lot.right<D.WIDTH/2&&lot.top>-D.DEPTH/2&&lot.bottom<D.DEPTH/2);
   parcels.add(lot.x+':'+lot.z);
   assert.equal(s.slotType(block,slot),'house');
  }
  assert.equal(parcels.size,5000);
 }
 s.districtPage=0;
 assert.equal(done.size,4);
});

test('The registry only pages through the requested district, including a full 34Mth page',async()=>{
 const requests=[];
 const env={AbortSignal,fetch:async url=>{
  const q=new URL(url).searchParams;
  requests.push(q);
  const [first,end]=q.getAll('home_id').map(x=>Number(x.split('.')[1]));
  const n=Number(q.get('limit'));
  const start=n===1?34000000:first+1;
  if(n>1){assert.ok(first>=33995000);assert.equal(end,34000000);}
  return {ok:true,json:async()=>Array.from({length:n},(_,i)=>({city_id:'test',country_code:'IT',username:'demo',points:i,id:String(i),home_id:start+i}))};
 }};
 env.window=env;
 runInNewContext(readFileSync('community-houses.js','utf8'),env);
 const registry=env.CommunityHomes,city={id:'test'};
 assert.equal(await registry.latest(city),34000000);
 const [a,b]=await Promise.all([registry.loadCity(city,6799),registry.loadCity(city,6799)]);
 assert.equal(a.length,5000);assert.equal(b.at(-1).home_id,34000000);
 assert.equal(requests.length,6);
 assert.equal(registry.at(city.id,34000000).points,999);
 assert.equal(registry.at(city.id,1),undefined);
 await assert.rejects(registry.loadCity(city,6800));
});

test('C7 physical batches partition every sector, never more than 192 homes',()=>{
 const city=s.currentCity={id:'gn-3173435',pop:937,lat:45.46,lng:9.19};
 for(const page of [0,1,2,3,4,5,17,100,6799]){
  s.districtPage=page;
  const seen=new Set(),tiles=D.tiles(city,page);
  assert.equal(tiles,D.tiles(city,page));
  for(const tile of tiles){
   let total=0;
   for(const {k,x,z,first,end} of tile.blocks){
    const c=s.spiralCell(k);
    assert.equal(x,c.col*184);assert.equal(z,c.row*92);
    for(let i=first;i<end;i++){
     assert.equal(s.ensurePlots('house',i).block,k);
     assert(!seen.has(i));seen.add(i);total++;
    }
   }
   assert(total>0&&total<=192);
  }
  assert.equal(seen.size,5000);
 }
 s.districtPage=0;
});
test('C7 all rotated landscape plans connect to an older edge and invert exactly',()=>{
 const ctx={atob,WorldTerritory:plan,WorldGrowth:{plans:s.WorldGrowth.plans,code:c=>c.code}};
 ctx.window=ctx;runInNewContext(read('world-districts.js'),ctx);
 const d=ctx.WorldDistricts;
 for(let code=0;code<12;code++){
  const city={id:'demo',lat:0,lng:9.08+(code+.25)/1550,code};
  for(let p=1;p<6800;p++){
   const {x,z}=d.sector(p,city),gate=d.block(p,0,city);
   assert.equal(d.index(x,z,city),p);
   const from=d.index(x+Math.sign(gate.col),z+Math.sign(gate.row),city);
   assert(from>=0&&from<p);
  }
 }
});
test('C7 one billion permanent addresses in 4000 cities, including two adjacent 34M cities',()=>{
 const cities=Array.from({length:4000},(_,i)=>({id:'c7-'+i,lat:45.5,lng:9.08+(i+.25)/1550}));
 const keys=new Set(),first=cities.map(c=>D.address(c,1));
 let total=0;
 for(let i=0;i<cities.length;i++){
  const c=cities[i],n=i<2?6800:i<2494?47:46;
  for(let p=0;p<n;p++){
   const a=D.address(c,p*5000+1),b=D.address(c,(p+1)*5000);
   assert.equal(a.x,b.x);assert.equal(a.z,b.z);assert.equal(b.slot,5000);
   const key=a.x+':'+a.z;
   assert(!keys.has(key));keys.add(key);
   total+=5000;
  }
  assert.deepEqual(D.address(c,1),first[i]);
 }
 assert.equal(total,1_000_000_000);
});

test('C7 gate roads meet on both sides when sectors and populations grow',()=>{
 const city={id:'gn-3173435',lat:45.46,lng:9.19};
 for(const p of [1,2,3,7,18,32,115,777,6799]){
  const n=p*D.SIZE+1;
  const gate=D.block(p,0,city),c=D.sector(p,city);
  const from=D.index(c.x+Math.sign(gate.col),c.z+Math.sign(gate.row),city);
  assert(D.gates(city,p,n).some(a=>a.col===gate.col&&a.row===gate.row));
  assert(D.gates(city,from,n).some(a=>a.col===-gate.col&&a.row===-gate.row));
  assert(!D.gates(city,from,n-1).some(a=>a.col===-gate.col&&a.row===-gate.row));
 }
});
test('C7 moving labels use a bounded sample on either side of the date line',()=>{
 const ctx={WORLD_ATLAS_DATA:{countries:[],seeds:[]}};ctx.window=ctx;
 runInNewContext(read('world-atlas.js'),ctx);
 const cities=Array.from({length:1200},(_,i)=>({id:'aa-'+i,name:'c'+i,lng:i%2?179.98:-179.98,lat:1,realPopulation:i+1}));
 ctx.WorldAtlas.extend(cities);
 const box={getWest:()=>179,getEast:()=>181,getNorth:()=>2,getSouth:()=>0};
 const all=ctx.WorldAtlas.visible(box);
 assert.equal(all.length,1200);
 assert.deepEqual(ctx.WorldAtlas.visible(box,380),all.slice(0,380));
});
