// Split the C8 template rows at an original component boundary. No mesh
// synthesis or simplification takes place on the device.
const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto'),vm=require('node:vm');
const root='releases/9.36.1/',dir=root+'lod/';
const env={window:{}};
vm.runInNewContext(fs.readFileSync(root+'lod-index.js','utf8'),env);
const digest=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);
function split(id,revision,budget){
 const file=fs.readFileSync(dir+id+'-'+revision.asset+'.bin.gz');
 if(digest(file)!==revision.asset)throw Error('Stale '+id);
 const data=z.gunzipSync(file),l=data.readUInt32LE(0);
 const src=JSON.parse(data.subarray(4,4+l));
 const rows=new Float32Array(data.buffer,data.byteOffset+((l+7)&~3));
 const lookup=new Map(),geos=new Map(),list=[],parts=[];
 const models={},extra={};
 function add(index){
  if(lookup.has(index))return lookup.get(index);
  const a=Array.from(rows.subarray(index*14,index*14+14));
  const g=a[0];
  if(!geos.has(g)){
   const {p,ix}=src.geom[g];
   geos.set(g,parts.length);
   parts.push([p.map(n=>Math.round(n*1e4)),ix]);
  }
  a[0]=geos.get(g);
  lookup.set(index,list.length);list.push(a);
  return list.length-1;
 }
 function pack(header,offset,first){
  const geom=parts.slice(first);
  const head=Buffer.from(JSON.stringify({id,hash:revision.source,version:revision.asset,geom,...header}));
  const start=(head.length+7)&~3,buf=Buffer.alloc(start+(list.length-offset)*56);
  buf.writeUInt32LE(head.length);head.copy(buf,4);
  const output=new Float32Array(buf.buffer,buf.byteOffset+start);
  for(let i=offset;i<list.length;i++)output.set(list[i],14*(i-offset));
  return z.gzipSync(buf,{level:9});
 }
 let total=0;
 for(const [key,m] of Object.entries(src.models)){
  const limit=budget+(key.startsWith('c/')?64:Math.min(44,m.b[4]*.93));
  let n=0,cost=0;
  while(n<m.n){
   const next=src.geom[rows[m.r[n]*14]].ix.length/3;
   if(n>=4&&cost+next>limit)break;
   cost+=next;n++;
  }
  total+=cost;
  models[key]={b:m.b,choices:m.choices,n,r:m.r.slice(0,n).map(add)};
 }
 const offset=list.length,first=parts.length;
 const base=pack({models,palettes:src.palettes},0,0);
 for(const [key,m] of Object.entries(src.models))extra[key]=[m.n,...m.r.slice(models[key].n).map(add)];
 const detail=pack({extra,offset,first,base:digest(base)},offset,first);
 return {base,detail,avg:Math.round(total/Object.keys(models).length)};
}
const out={};
for(const [id,revision] of Object.entries(env.window.CityLodIndex)){
 let result;
 for(const budget of [94,82,70,58,46,34]){
  result=split(id,revision,budget);
  if(result.base.length<=100000)break;
 }
 const {base,detail,avg}=result;
 console.log(id,base.length,detail.length,avg);
 const entry=out[id]={source:revision.asset};
 for(const [name,data] of Object.entries({base,detail})){
  const hash=digest(data);entry[name]=hash;
  fs.writeFileSync(dir+id+'-'+name+'-'+hash+'.bin.gz',data);
 }
}
fs.writeFileSync(root+'lod-stream.js','window.CityLodStream=Object.freeze('+JSON.stringify(out)+');\n');
