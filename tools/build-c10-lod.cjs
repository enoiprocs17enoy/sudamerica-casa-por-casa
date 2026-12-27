// Package the exact C9 meshes. Only shapes exclusive to advanced shop
// levels can move out of the first download. Never substitute a different tier.
const fs=require('node:fs'),vm=require('node:vm'),z=require('node:zlib'),crypto=require('node:crypto');
const root='releases/9.36.1/',dir=root+'lod/';
const env={window:{}};
vm.runInNewContext(fs.readFileSync(root+'lod-stream.js','utf8'),env);
const digest=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);
const records={};
function encode(header,body=Buffer.alloc(0),buf=Buffer.alloc(0)){
 const meta=Buffer.from(JSON.stringify(header)),out=Buffer.alloc(((meta.length+buf.length+7)&~3)+body.length);
 out.writeUInt32LE(meta.length);meta.copy(out,4);buf.copy(out,4+meta.length);body.copy(out,out.length-body.length);
 return z.gzipSync(out,{level:9});
}
// Encode the existing C9 detail using signed vertex deltas. The recovered
// coordinates and indices are identical. Use the saved space for actual
// facade glass from the original profile, visible only in the closest LOD.
const original=require('./build-c8-lod.cjs').source;
const code=fs.readFileSync(root+'city-models.js','utf8');
const paneFilter=vm.runInNewContext('(pack,rows)=>{'+code.slice(code.indexOf('const panes='),code.indexOf('// Local occlusion only'))+';return paneType}');
function polish(id,s,base,first){
 const input=fs.readFileSync(dir+id+'-detail-'+s.detail+'.bin.gz');
 if(digest(input)!==s.detail)throw Error('Stale detail '+id);
 const data=z.gunzipSync(input),n=data.readUInt32LE(0),part=JSON.parse(data.subarray(4,n+4));
 const body=data.subarray((n+7)&~3),later=new Float32Array(body.buffer,body.byteOffset,body.length/4);
 const geom=base.geom.concat(part.geom),box=geom.map(g=>g&&g[0].length===24&&g[0].every(a=>Math.abs(a)===5000));
 const pack=original(id),r=pack.rows;
 if(pack.hash!==base.hash)throw Error('Stale native profile '+id);
 const glass=paneFilter(pack,r);
 part.windows={};
 for(const [key,model] of Object.entries(pack.models)){
  if(key[0]!=='h'&&key[0]!=='s')continue;
  const walls=[],present=new Set(),panes=[];
  const selected=base.models[key].r.concat(part.extra[key].slice(1));
  for(const row of selected){
   const b=row<part.offset?first:later,i=(row<part.offset?row:row-part.offset)*14;
   if(!box[b[i]]||b[i+3]||b[i+4]||b[i+5]||b[i+7]||b[i+8]||b[i+9])continue;
   const w=Math.abs(b[i+2]),h=Math.abs(b[i+6]),d=Math.abs(b[i+10]);
   const x=b[i+11],y=b[i+12],z=b[i+13];
   if(w>.45&&d>.45&&h>1)walls.push({x,y,z,w,h,d});
   else present.add([x,y,z].join());
  }
  if(!walls.length)continue;
  for(const at of model.r){
   const i=at*16,hex=r[i+1];
   if(!glass(i,hex,key[0],pack.geometries[r[i]])||r[i+5]||r[i+6]||r[i+7]||r[i+9]||r[i+10]||r[i+11])continue;
   const w=Math.abs(r[i+4]),h=Math.abs(r[i+8]),d=Math.abs(r[i+12]),side=d>w;
   const x=r[i+13],y=r[i+14],z=r[i+15];
   if(present.has([x,y,z].join())||Math.min(w,d)>.235)continue;
   // A reduced wall must support the pane. Never create a floating window.
   const wall=walls.find(a=>Math.abs(y-a.y)+h*.5<=a.h*.5+.03&&
    (side?Math.abs(z-a.z)+d*.5<=a.d*.5+.03&&Math.abs(Math.abs(x-a.x)-a.w*.5)<.22:
          Math.abs(x-a.x)+w*.5<=a.w*.5+.03&&Math.abs(Math.abs(z-a.z)-a.d*.5)<.22));
   if(!wall)continue;
   const face=side?wall.x+Math.sign(x-wall.x)*(wall.w*.5+.055):wall.z+Math.sign(z-wall.z)*(wall.d*.5+.055);
   panes.push(Math.round(100*(side?face:x)),Math.round(100*y),Math.round(100*(side?z:face)),Math.round(100*(side?-d:w)),Math.round(100*h),hex);
   if(panes.length>=6*80)break;
  }
  if(panes.length)part.windows[key]=panes;
 }
 const buf=[];
 function put(n){while(n>=128){buf.push(128|(n&127));n>>>=7;}buf.push(n);}
 for(const [p,ix] of part.geom){
  for(const [v,step] of [[p,3],[ix,1]]){
   put(v.length);
   for(let i=0;i<v.length;i++){
    const delta=v[i]-(v[i-step]||0);
    put((delta<<1)^(delta>>31));
   }
  }
 }
 part.packed=buf.length;part.geom=part.geom.length;
 const size=JSON.stringify(part.windows).length;
 const result=encode(part,body,Buffer.from(buf));
 console.log('detail',id,input.length,result.length,Object.keys(part.windows).length,size);
 return result;
}
for(const [id,s] of Object.entries(env.window.CityLodStream)){
 const src=fs.readFileSync(dir+id+'-base-'+s.base+'.bin.gz');
 if(digest(src)!==s.base)throw Error('Stale '+id);
 const data=z.gunzipSync(src),length=data.readUInt32LE(0);
 const header=JSON.parse(data.subarray(4,length+4));
 const body=data.subarray((length+7)&~3),rows=new Float32Array(body.buffer,body.byteOffset,body.length/4);
 const detail=polish(id,s,header,rows);
 const keep=new Set();
 for(const [key,m] of Object.entries(header.models)){
  if(key.startsWith('s/')&&Number(key.split('/')[2])>4)continue;
  for(const r of m.r)keep.add(rows[r*14]);
 }
 const extras={};
 header.geom=header.geom.map((g,i)=>{
  if(keep.has(i))return g;
  extras[i]=g;return null;
 });
 for(const model of Object.values(header.models)){
  if(model.r.some(q=>!keep.has(rows[q*14])))model.extension=true;
 }
 header.parent=s.base;
 const core=encode(header,body);
 const {hash,version}=header,extra=encode({id,hash,version,parent:s.base,extras});
 records[id]={base:s.base,core:digest(core),extra:digest(extra),detail:digest(detail)};
 console.log(id,src.length,core.length,extra.length);
 if(!process.argv.includes('--dry-run')){
  for(const [key,asset] of [['core',core],['extra',extra],['polish',detail]])fs.writeFileSync(dir+id+'-'+key+'-'+digest(asset)+'.bin.gz',asset);
 }
}
if(!process.argv.includes('--dry-run'))fs.writeFileSync(root+'lod-compact.js','window.CityLodCompact=Object.freeze('+JSON.stringify(records)+');\n');
