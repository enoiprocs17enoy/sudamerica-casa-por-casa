import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import bake from './tools/build-c8-lod.cjs';
const root='releases/9.36.1/';
const text=name=>fs.readFileSync(root+name,'utf8');
const env={window:{},document:{}};
for(const file of ['lod-index.js','lod-squares.js'])vm.runInNewContext(text(file),env);
const {CityLodIndex:profiles,SquareLodIndex:squares}=env.window;
function light(id,hash){
 const file=fs.readFileSync(root+'lod/'+id+'-'+hash+'.bin.gz');
 assert.equal(createHash('sha256').update(file).digest('hex').slice(0,16),hash);
 const bytes=gunzipSync(file),length=bytes.readUInt32LE(0);
 const value=JSON.parse(bytes.subarray(4,length+4));
 value.rows=new Float32Array(bytes.buffer,bytes.byteOffset+((length+7)&~3));
 value.bytes=file.length;
 return value;
}
test('C8 all street templates have two nested selections from their own profile',()=>{
 const ids=fs.readdirSync(root+'models').filter(f=>f.endsWith('.bin.gz')).map(f=>f.split('.')[0]);
 assert.deepEqual(Object.keys(profiles).sort(),ids.sort());
 let total=0,low=0,mid=0,peakGap=0,below=0;
 for(const id of ids){
  const source=bake.source(id),pack=light(id,profiles[id].asset);
  assert.equal(profiles[id].source,source.hash);
  assert.equal(pack.id,id);assert.equal(pack.hash,source.hash);
  assert(pack.bytes<400000);
  assert.equal(JSON.stringify(pack.palettes),JSON.stringify(source.palettes));
  assert.deepEqual(Object.keys(pack.models),Object.keys(source.models));
  const records=new Map(),rows=pack.rows;
  for(let i=0;i<rows.length;i+=14){
   const key=rows[i+13]+rows[i+12]*911+rows[i+11]*337+rows[i+1]*17;
   if(!records.has(key))records.set(key,[]);
   records.get(key).push(i);
  }
  for(const [k,model] of Object.entries(pack.models)){
   total++;
   const original=source.models[k];
   assert.equal(JSON.stringify(model.b),JSON.stringify(original.b));
   assert.equal(JSON.stringify(model.choices),JSON.stringify(original.choices));
   assert(model.n>0&&model.n<=model.r.length);
   const wanted=new Set(model.r.map(i=>i*14));
   // Match the exact primitive, tint and all 12 matrix coefficients, even
   // when the same model contains many windows at different heights.
   const r=source.rows;
   for(const at of original.r){
    if(!wanted.size)break;
    const j=at*16,key=r[j+15]+r[j+14]*911+r[j+13]*337+r[j+1]*17;
    const hits=records.get(key);if(!hits)continue;
    for(const i of hits){
     if(!wanted.has(i)||rows[i]!==r[j]||rows[i+1]!==r[j+1])continue;
     let ok=true;for(let s=2;s<14;s++)if(rows[i+s]!==r[j+s+2]){ok=false;break}
     if(ok)wanted.delete(i);
    }
   }
   assert.equal(wanted.size,0,id+'/'+k);
   let top=-Infinity;
   for(let n=0;n<model.r.length;n++){
    const i=model.r[n]*14,g=pack.geom[rows[i]];
    assert(g?.ix.length>0&&g.ix.length%3===0);
    mid+=g.ix.length/3;
    if(n>=model.n)continue;
    low+=g.ix.length/3;
    const p=g.p;
    for(const v of g.ix)top=Math.max(top,rows[i+12]+p[3*v]*rows[i+3]+p[3*v+1]*rows[i+6]+p[3*v+2]*rows[i+9]);
   }
   assert(Number.isFinite(top)&&top>0);
   // Some source boxes include invisible clearance. Measure real vertices.
   let high=model.b[4];
   if(top<.98*high){
    high=-Infinity;
    for(const row of original.r){
     const j=row*16,p=source.geometries[r[j]][0];
     for(let q=0;q<p.length;q+=3)high=Math.max(high,r[j+14]+p[q]*r[j+5]+p[q+1]*r[j+8]+p[q+2]*r[j+11]);
    }
   }
   const gap=(high-top)/high;
   peakGap=Math.max(peakGap,gap);if(gap>.02)below++;
  }
 }
 console.log({total,low:low/total,mid:mid/total,peakGap,below});
 assert.equal(below,0,'Low detail lost more than 2% of the original peak');
 assert(low/total<225&&mid/total<700&&mid>low);
});
test('C8 the first, interior and final sectors keep the C7 sequence when approached in reverse',()=>{
 const app=text('app.js'),fn=app.match(/function simulatedRandom\(.*\}/)[0];
 const env={window:{},document:{}};
 vm.runInNewContext(fn+'\n'+text('city-models.js'),env);
 for(const page of [0,1,2,41,6799]){
  const layouts=['gcu','ugc','cug','guc','ucg','cgu'];
  const cityId='gn-3173435',keys=[],select=env.window.CityModels.lod.lotSequence();
  let order,previous;
  for(let i=1;i<=5000;i++){
   const id=page*5000+i,slot=(id-1)%3;
   if(!order||!slot){
    const choices=layouts.filter(a=>a[0]!==previous);
    order=choices[Math.floor(env.simulatedRandom(cityId,id,'house','lot-order')*choices.length)];
   }
   keys.push(previous=order[slot]);
  }
  for(let id=5000;id;id--)assert.equal(select({cityId,id:page*5000+id})[0],keys[id-1]);
 }
});
test('C8 civic landmarks have valid indexed geometry and revisioned shards',()=>{
 const cities=new Set();
 squares.keys.forEach((hash,i)=>{
  const raw=fs.readFileSync(root+'lod/square-'+hash+'.json.gz');
  assert.equal(createHash('sha256').update(raw).digest('hex').slice(0,16),hash);
  for(const [id,m] of Object.entries(JSON.parse(gunzipSync(raw)))){
   cities.add(id);assert.equal(squares.ids[id],i);
   assert.equal(m.vertices.length,m.colors.length*3);
   assert(m.vertices.every(Number.isFinite));
   assert(m.indices.length>0&&m.indices.length%3===0);
   assert(m.indices.every(k=>k>=0&&k<m.colors.length));
  }
 });
 assert(cities.has('gn-3173435'));
 assert.equal(cities.size,Object.keys(squares.ids).length);
});
