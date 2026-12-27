// Bake two nested selections of a profile's original triangles. No graphics
// library, atlas requests or geometry simplification on the user's device.
const fs=require('node:fs'),vm=require('node:vm'),z=require('node:zlib'),crypto=require('node:crypto');
const root='releases/9.36.1/',dir=root+'lod/';
function source(id){
 const js=fs.readFileSync(root+'city-models.js','utf8');
 const decode=vm.runInNewContext('('+js.slice(js.indexOf('function decode(bytes)'),js.indexOf('// The worker shares'))+')',{TextDecoder});
 const packed=fs.readFileSync(root+'models/'+id+'.bin.gz'),buf=z.gunzipSync(packed);
 const data=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length));
 data.hash=crypto.createHash('sha256').update(packed).digest('hex').slice(0,16);
 return data;
}
// Weld repeated vertices. For curved ornaments cluster only within the
// individual primitive and retain its six extrema.
function reduce([p,,faces],extremes=false){
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
 for(let i=0;i<p.length;i++){lo[i%3]=Math.min(lo[i%3],p[i]);hi[i%3]=Math.max(hi[i%3],p[i]);}
 const res=p.length>300?4:p.length>145?7:32768;
 const out=[],map=new Map(),index=[],keys=new Set();
 const tips=new Set();
 if(extremes&&res<32768){
  for(let axis=0;axis<3;axis++)for(const target of [hi[axis],lo[axis]]){
   for(let i=axis;i<p.length;i+=3)if(p[i]===target){tips.add(i-axis);break;}
  }
 }
 const vertex=i=>{
  const v=i*3;
  const unit=j=>Math.round((p[v+j]-lo[j])/((hi[j]-lo[j])||1)*res);
  const k=tips.has(v)?-v-1:(unit(0)*(res+1)+unit(1))*(res+1)+unit(2);
  if(!map.has(k)){map.set(k,out.length/3);out.push(p[v],p[v+1],p[v+2]);}
  return map.get(k);
 };
 for(let i=0;i<(faces?faces.length:p.length/3);i+=3){
  const a=vertex(faces?faces[i]:i),b=vertex(faces?faces[i+1]:i+1),c=vertex(faces?faces[i+2]:i+2);
  if(a===b||b===c||a===c)continue;
  const k=(a*65536+b)*65536+c;
  if(!keys.has(k)){keys.add(k);index.push(a,b,c);}
 }
 if(!index.length&&res<32768)return reduceExact(p,faces);
 return {p:out,ix:index};
}
function reduceExact(p,ix){
 return {p:Array.from(p),ix:ix?Array.from(ix):Array.from({length:p.length/3},(_,i)=>i)};
}
function scan(pack,model,cache){
 const rows=pack.rows,parts=[],b=model.b;
 const sizes=[b[3]-b[0],b[4]-b[1],b[5]-b[2]];
 const side=22,views=5,N=side*side;
 const depth=new Float32Array(views*N).fill(-Infinity),owners=new Int32Array(views*N).fill(-1);
 const tmp=new Float64Array(3*8192);
 function raster(ax,ay,az,bx,by,bz,cx,cy,cz,view,part){
  const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if(Math.abs(det)<.01)return;
  const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(side-1,Math.floor(Math.max(ax,bx,cx)));
  const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(side-1,Math.floor(Math.max(ay,by,cy)));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det;
   if(u<0||u>1)continue;
   const v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det;
   if(v<0||u+v>1)continue;
   const z=cz+u*(az-cz)+v*(bz-cz),at=view*N+y*side+x;
   if(z>depth[at]){depth[at]=z;owners[at]=part;}
  }
 }
 let peak=-Infinity,tip;
 for(const row of model.r){
  const i=row*16,g=rows[i];
  const geom=cache[g]??=reduce(pack.geometries[g],true);
  if(!geom.ix.length)continue;
  const {p,ix}=geom;
  if(p.length>tmp.length)throw Error('Primitive overflow');
  const w=Math.abs(rows[i+4])+Math.abs(rows[i+7])+Math.abs(rows[i+10]);
  const h=Math.abs(rows[i+5])+Math.abs(rows[i+8])+Math.abs(rows[i+11]);
  const d=Math.abs(rows[i+6])+Math.abs(rows[i+9])+Math.abs(rows[i+12]);
  if(rows[i+3]<.24||Math.max(w,h,d)<.22&&rows[i+14]+h<.97*b[4])continue;
  const k=parts.length,part={row,g,area:0,cost:ix.length/3,score:0,top:-Infinity};
  parts.push(part);
  let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
  for(let j=0;j<p.length;j+=3){
   const x=p[j],y=p[j+1],z=p[j+2];
   const u=rows[i+13]+x*rows[i+4]+y*rows[i+7]+z*rows[i+10];
   const v=rows[i+14]+x*rows[i+5]+y*rows[i+8]+z*rows[i+11];
   const l=rows[i+15]+x*rows[i+6]+y*rows[i+9]+z*rows[i+12];
   minX=Math.min(minX,u);minY=Math.min(minY,v);minZ=Math.min(minZ,l);
   maxX=Math.max(maxX,u);maxY=Math.max(maxY,v);maxZ=Math.max(maxZ,l);
   tmp[j]=(u-b[0])/sizes[0]*side-.5;tmp[j+1]=(v-b[1])/sizes[1]*side-.5;tmp[j+2]=(l-b[2])/sizes[2]*side-.5;
  }
  part.top=maxY;
  if(maxY>peak){peak=maxY;tip=part;}
  const dx=(maxX-minX)/sizes[0],dy=(maxY-minY)/sizes[1],dz=(maxZ-minZ)/sizes[2];
  part.area=Math.max(dx*dy,dx*dz,dy*dz)*N;
  if(part.area<.4)continue;
  for(let j=0;j<ix.length;j+=3){
   const a=ix[j]*3,m=ix[j+1]*3,c=ix[j+2]*3;
   const x=tmp[a],y=tmp[a+1],z=tmp[a+2],X=tmp[m],Y=tmp[m+1],Z=tmp[m+2],u=tmp[c],v=tmp[c+1],l=tmp[c+2];
   raster(x,z,y,X,Z,Y,u,l,v,0,k);
   raster(x,y,z,X,Y,Z,u,v,l,1,k);
   raster(x,y,-z,X,Y,-Z,u,v,-l,2,k);
   raster(z,y,x,Z,Y,X,l,v,u,3,k);
   raster(z,y,-x,Z,Y,-X,l,v,-u,4,k);
  }
 }
 for(let i=0;i<owners.length;i++){
  const k=owners[i];if(k<0)continue;
  const edge=i%side===0||i%side===side-1||i%N<side||i%N>=N-side||
   owners[i+1]<0||owners[i-1]<0||owners[i+side]<0||owners[i-side]<0;
  parts[k].score+=(edge?4:1)*(i<N?1.8:1);
 }
 for(const p of parts)p.score=(p.score+p.area*.23)/Math.pow(Math.max(10,p.cost),.54);
 if(tip)tip.score=Infinity;
 parts.sort((a,b)=>b.score-a.score||a.row-b.row);
 return parts;
}
function build(id){
 const pack=source(id),cache=[],records=[],lookup=new Map(),geom=[],models={};
 let visited=0,low=0,mid=0;
 for(const [key,model] of Object.entries(pack.models)){
  const parts=scan(pack,model,cache),rows=[];
  const h=key[0]==='h',c=key[0]==='c';
  const base=(h?112:c?264:142)+Math.min(126,Math.ceil(model.b[4]/6)*12);
  let tris=0,n=0;
  for(const max of [base,base*(h?4:3)]){
   for(const p of parts){
    if(p.used||p.score<.08||(tris&&tris+p.cost>max))continue;
    p.used=true;
    if(!lookup.has(p.row)){
     const at=pack.rows.subarray(p.row*16,p.row*16+16);
     if(!geom[p.g])geom[p.g]=cache[p.g];
     lookup.set(p.row,records.length);
     records.push([p.g,at[1],...at.slice(4)]);
    }
    rows.push(lookup.get(p.row));tris+=p.cost;
   }
   if(!n){n=rows.length;low+=tris;}
  }
  if(!rows.length)throw Error(id+' empty '+key);
  mid+=tris;visited+=model.r.length;
  models[key]={b:model.b,choices:model.choices,n,r:rows};
 }
 const header={id,hash:pack.hash,palettes:pack.palettes,models,geom};
 const meta=Buffer.from(JSON.stringify(header)),size=(meta.length+7)&~3;
 const output=Buffer.alloc(size+records.length*56);
 output.writeUInt32LE(meta.length);meta.copy(output,4);
 const body=new Float32Array(output.buffer,output.byteOffset+size);
 records.forEach((v,i)=>body.set(v,i*14));
 const bytes=z.gzipSync(output,{level:9});
 const digest=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,16);
 fs.writeFileSync(dir+id+'-'+digest+'.bin.gz',bytes);
 const total=Object.keys(models).length;
 console.log(id,total,visited,Math.round(low/total),Math.round(mid/total),bytes.length);
 return {source:pack.hash,asset:digest};
}
if(require.main===module){
 fs.mkdirSync(dir,{recursive:true});
 const ids=process.argv.slice(2);
 const all=ids.length?ids:fs.readdirSync(root+'models').filter(f=>f.endsWith('.bin.gz')).map(f=>f.split('.')[0]);
 const index=Object.fromEntries(all.map(id=>[id,build(id)]));
 if(!ids.length)fs.writeFileSync(root+'lod-index.js','window.CityLodIndex=Object.freeze('+JSON.stringify(index)+');\n');
}
module.exports={source,scan,reduce};
