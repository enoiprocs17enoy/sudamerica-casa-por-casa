// Static landmarks from the same civic renderer and the original mapped
// projection. Store welded vertices in centimetres relative to the plaza.
const fs=require('node:fs'),vm=require('node:vm'),z=require('node:zlib'),crypto=require('node:crypto');
const {reduce}=require('./build-c8-lod.cjs');
const root='releases/9.36.1/';
global.THREE=require('../vendor/three-0.152.2/three.min.js');
global.window=global;
require('../city-squares-data.js');require('../square-details-data.js');require('../square-details.js');
const app=fs.readFileSync(root+'app.js','utf8');
const fit=vm.runInThisContext('('+app.slice(app.indexOf('function fitSquareToParcel'),app.indexOf('function squareArrivalAzimuth'))+')');
const parcel={x:0,z:0,width:163.95,depth:78.04};
const profiles={...CITY_SQUARE_DATA};
for(let i=0;i<16;i++){
 const data=JSON.parse(z.gunzipSync(fs.readFileSync('world-square-catalog-20261120-'+i+'.json.gz')));
 for(const [id,p] of Object.entries(data))if(p.reviewed)profiles[id]=p;
}
function bake(plan){
 const group=new THREE.Group(),pieces=[],m=new THREE.Matrix4(),v=new THREE.Vector3(),rgb=new THREE.Color();
 SquareDetails.render(plan,group,parcel);
 for(const mesh of group.children){
  const g=mesh.geometry;
  const {p,ix}=reduce([g.attributes.position.array,null,g.index?.array]);
  g.computeBoundingBox();
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);mesh.getColorAt(i,rgb);
   const bounds=g.boundingBox.clone().applyMatrix4(m),s=bounds.getSize(v);
   const d=Math.max(s.x,s.y,s.z),area=Math.max(s.x*s.y,s.z*s.y,s.x*s.z);
   if(d<.21)continue;
   pieces.push({p,ix,mat:m.clone(),color:rgb.getHex(),score:(area+.05*d+bounds.max.y*.008)/Math.sqrt(ix.length)});
  }
 }
 pieces.sort((a,b)=>b.score-a.score);
 const indices=[],vertices=[],colors=[],seen=new Map();
 for(const {p,ix,mat,color} of pieces){
  if(indices.length+ix.length>7800&&indices.length)continue;
  for(const i of ix){
   v.fromArray(p,3*i).applyMatrix4(mat);
   const a=Math.round(100*v.x),b=Math.round(100*v.y),c=Math.round(100*v.z);
   const key=a+','+b+','+c+','+color;
   if(!seen.has(key)){seen.set(key,colors.length);vertices.push(a,b,c);colors.push(color);}
   indices.push(seen.get(key));
  }
 }
 return indices.length?{vertices,indices,colors}:null;
}
const groups=Array.from({length:32},()=>({})),ids={};
for(const [id,profile] of Object.entries(profiles)){
 const data=profile.reviewed?profile:SquareDetails.enrich(profile,{id});
 const plan=SquareDetails.prepare(data,fit(data,parcel),parcel,{id});
 if(!plan?.items.length)continue;
 const mesh=bake(plan);
 if(mesh){
  const part=Object.keys(ids).length%groups.length;
  groups[part][id]=mesh;ids[id]=part;
 }
}
let total=0;
const keys=groups.map(group=>{
 const bytes=z.gzipSync(Buffer.from(JSON.stringify(group)),{level:9});
 const hash=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,16);
 fs.writeFileSync(root+'lod/square-'+hash+'.json.gz',bytes);total+=bytes.length;
 return hash;
});
fs.writeFileSync(root+'lod-squares.js','window.SquareLodIndex='+JSON.stringify({keys,ids})+';\n');
console.log(Object.keys(ids).length,total);
