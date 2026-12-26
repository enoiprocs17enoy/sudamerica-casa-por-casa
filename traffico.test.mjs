// node --test traffico.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const sandbox={Math,matchMedia:()=>({matches:false})};
sandbox.window=sandbox;
for(const name of ['vendor/three-0.152.2/three.min','releases/9.36.1/world-architecture',
 'releases/9.36.1/city-vehicles','releases/9.36.1/city-traffic']){
 runInNewContext(readFileSync(new URL(name+'.js',import.meta.url),'utf8'),sandbox);
}
const {CityTraffic,WorldVehicles,WorldArchitecture,THREE:T}=sandbox;
const grid={
 stepX:184,stepZ:92,x:c=>184*(c+.5),z:r=>92*(r+.5),
 width:(axis,n)=>axis==='x'?(n%4===0?11.5:n%7===2?8.7:6.8):(n%5===0?11.5:n%6===3?8.7:6.8)
};
function layout(n,code){
 const edges=new Map(),vertices=new Map();
 function edge(vertical,c,r){
  const key=[vertical,c,r].join('/');
  if(edges.has(key))return;
  edges.set(key,{vertical,c,r});
  for(const [x,z] of [[c,r],[c-Number(!vertical),r-Number(vertical)]]){
   const key=x+'/'+z;
   vertices.set(key,(vertices.get(key)||0)+1);
  }
 }
 const cols=Math.ceil(Math.sqrt(n));
 for(let i=0;i<n;i++){
  const c=i%cols-Math.floor(cols/2),r=Math.floor(i/cols)-Math.floor(Math.sqrt(n)/2);
  edge(true,c,r);edge(true,c-1,r);edge(false,c,r-1);edge(false,c,r);
 }
 const net=CityTraffic.create(edges.values(),grid,code);
 for(const [key,count] of vertices){
  const [c,r]=key.split('/').map(Number);
  if(count===4&&(c%4===0||r%5===0))net.signal(c,r);
 }
 return net;
}
test('Ogni profilo di case seleziona veicoli compatibili con le corsie',()=>{
 for(const profile of Object.keys(WorldArchitecture.profiles)){
  const countryCode=Object.keys(WorldArchitecture.direct).find(k=>WorldArchitecture.direct[k]===profile);
  assert.ok(countryCode,profile);
  const city={countryCode};
  const fleet=WorldVehicles.build(T,city,72);
  assert.ok(fleet.batches.length>=1&&fleet.batches.length<=2);
  for(const b of fleet.batches){
   const g=b.mesh.geometry;
   g.computeBoundingBox();
   const {min,max}=g.boundingBox;
   assert.ok(max.x<1.06&&max.z<2.33&&min.y>=0&&max.y<2.2);
   assert.ok(g.index.count<760);
   for(const name of ['color','tint','signal','normal'])assert.equal(g.attributes[name].count,g.attributes.position.count);
  }
 }
 assert.equal(WorldVehicles.forCity({countryCode:'GB'})[1].body,'cab');
 assert.equal(WorldVehicles.forCity({countryCode:'JP'})[0].body,'kei');
 assert.equal(WorldVehicles.forCity({countryCode:'IT'}),WorldVehicles.forCity({countryCode:'SM'}));
 assert.equal(layout(1,'CN').sign,1);
 assert.equal(layout(1,'HK').sign,-1);
});
// Separating axes for the largest vehicle, including both mirrors.
function overlap(a,b){
 const x=a.x-b.x,z=a.z-b.z;
 if(x*x+z*z>27)return false;
 const dot=Math.abs(a.dx*b.dx+a.dz*b.dz),cross=Math.abs(a.dx*b.dz-a.dz*b.dx);
 const along=2.33*(1+dot)+1.06*cross,side=1.06*(1+dot)+2.33*cross;
 return Math.abs(x*a.dx+z*a.dz)<along&&Math.abs(x*b.dx+z*b.dz)<along&&
  Math.abs(x*a.dz-z*a.dx)<side&&Math.abs(x*b.dz-z*b.dx)<side;
}
function drive(size,code,pan=false){
 const net=layout(size,code);
 let turns=0,straight=0,stops=0;
 const dt=1/20;
 for(let t=0;t<3600;t++){
  net.tick(dt,pan?Math.sin(t*.0016)*1100:0,pan?Math.sin(t*.0022)*600:0);
  assert.ok(net.cars.length<=72);
  assert.ok(net.phase.value.x===0||net.phase.value.y===0);
  for(let i=0;i<net.cars.length;i++){
   const car=net.cars[i],{lane,x,z,dx,dz}=car;
   if(car.was&&car.was!==lane){
    if(car.was.d!==lane.d)turns++;else straight++;
   }
   car.was=lane;
   if(car.crossing){
    assert.ok(lane.to.owner===car);
    for(const f of [-2.33,0,2.33])for(const w of [-1.06,1.06]){
     const px=Math.abs(x-lane.to.x+f*dx-w*dz),pz=Math.abs(z-lane.to.z+f*dz+w*dx);
     assert.ok(px<=lane.to.w/2||pz<=lane.to.h/2,'marciapiede');
    }
   }else{
    assert.ok(car.s<=lane.end-2.99||lane.to.owner===car,'linea di arresto');
    const lateral=(z-lane.to.z)*dx-(x-lane.to.x)*dz;
    assert.equal(Math.sign(lateral),net.sign);
    if(car.speed<.01&&car.braking)stops++;
   }
   car.wait=car.speed<.01?(car.wait||0)+dt:0;
   assert.ok(car.wait<70,'incrocio bloccato');
   if(car.lastX!==undefined)assert.ok(Math.hypot(car.lastX-x,car.lastZ-z)<.66,'salto di posizione');
   car.lastX=x;car.lastZ=z;
   for(let j=0;j<i;j++)assert.ok(!overlap(car,net.cars[j]),'sovrapposizione');
  }
 }
 assert.ok(turns>0);
 if(size>1)assert.ok(straight>0);
 if(size>2)assert.ok(stops>0);
}
for(const size of [1,2,6,320])for(const code of ['GB','IT']){
 test(code+' • '+size+' isolati',()=>drive(size,code));
}
test('Spostamenti della vista tra i quartieri',()=>drive(320,'JP',true));
test('La panoramica e il movimento disattivato sospendono il traffico senza salti',()=>{
 const camera=new T.PerspectiveCamera(70,1,1,1000);
 camera.position.set(0,170,75);
 camera.lookAt(0,0,0);
 camera.updateMatrixWorld();
 Object.assign(sandbox,{camera,distance:180,v4:{motion:true}});
 const root=new T.Group(),net=layout(320,'GB');
 CityTraffic.mount(T,root,net,{countryCode:'GB'},.186);
 root.streetTraffic(0);root.streetTraffic(50);
 assert.ok(root.children.some(m=>m.visible&&m.count>0));
 const positions=net.cars.map(c=>[c.x,c.z]);
 sandbox.distance=600;
 root.streetTraffic(5000);
 assert.ok(root.children.every(m=>!m.visible));
 sandbox.distance=180;
 sandbox.v4.motion=false;
 root.streetTraffic(10000);
 assert.ok(root.children.every(m=>!m.visible));
 sandbox.v4.motion=true;
 root.streetTraffic(20000);
 assert.deepEqual(net.cars.map(c=>[c.x,c.z]),positions);
 root.streetTraffic(20050);
 assert.ok(net.cars.some((c,i)=>c.x!==positions[i][0]||c.z!==positions[i][1]));
});
