// Freeze the horizontal clearance, including neighbours across the dateline.
// The atlas is never required in the phone's memory. Only short gaps ship.
const fs=require('node:fs'),vm=require('node:vm');
const root='releases/9.36.1/',scope={window:{}};
vm.runInNewContext(fs.readFileSync(root+'world-territory.js','utf8'),scope);
const offsets=JSON.parse(fs.readFileSync(root+'territory-v1.json'));
require('./territory-catalog.cjs')().then(rows=>{
 const bins=new Map(),W=558000,S=12,cols=W/S,dist={};
 for(const [id,lat,lng] of rows){
  const {x,z}=scope.window.WorldTerritory.address({id,lat,lng},offsets);
  const a=Math.floor(x/S),b=Math.floor(z/S);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
   const key=j*cols+(i+cols)%cols;
   for(const p of bins.get(key)||[]){
    const dx=Math.abs(p.x-x),d=Math.max(Math.min(dx,W-dx),Math.abs(p.z-z));
    if(!d)throw Error('Collision '+id);
    if(d<S){dist[id]=Math.min(dist[id]||S,d);dist[p.id]=Math.min(dist[p.id]||S,d);}
   }
  }
  const key=b*cols+a;
  if(!bins.has(key))bins.set(key,[]);
  bins.get(key).push({x,z,id});
 }
 console.log(rows.length,Object.keys(dist).length);
 fs.writeFileSync(root+'c6-clearance.json',JSON.stringify(dist));
});
