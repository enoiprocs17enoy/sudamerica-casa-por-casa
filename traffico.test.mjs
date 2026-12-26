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
test('Lo zoom estremo e il movimento disattivato sospendono il traffico senza salti',()=>{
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
 sandbox.distance=3600;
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
test('Panoramica diurna e notturna, zoom e passaggio allo stesso veicolo dettagliato',()=>{
 const camera=new T.PerspectiveCamera(53,360/740,1,48000);
 const target=new T.Vector3(),root=new T.Group(),net=layout(320,'GB');
 Object.assign(sandbox,{camera,target,v4:{motion:true},CityLight:{weights:{value:{x:0,y:0}}}});
 CityTraffic.mount(T,root,net,{countryCode:'GB'},.186);
 const low=root.getObjectByName('panorama-cars');
 const detail=root.children.filter(m=>m!==low);
 const look=(d,ms)=>{
  sandbox.distance=d;
  camera.position.set(target.x,d*.8,target.z+d*.6);
  camera.lookAt(target);camera.updateMatrixWorld();root.streetTraffic(ms);
 };
 const sample=(car,meshes)=>{
  const m=new T.Matrix4(),paint=new T.Color(),hits=[];
  for(const mesh of meshes)for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);
   if(Math.hypot(m.elements[12]-car.x,m.elements[14]-car.z)<.002){
    mesh.getColorAt(i,paint);
    const scale=Math.hypot(m.elements[8],m.elements[10]);
    // Only the distant instance scales with real body dimensions.
    if(mesh===low)assert.ok(scale>=3.39/4.24-.001&&scale<=1.36*4.58/4.24+.001);
    else assert.ok(Math.abs(scale-1)<.00001);
    if(mesh.name==='district-cars')assert.ok(mesh.geometry.index.count<=120*3);
    assert.ok(Math.hypot(m.elements[8]/scale-car.dx,m.elements[10]/scale-car.dz)<.00001);
    hits.push(paint.getHex());
   }
  }
  assert.equal(hits.length,1);
  return hits[0];
 };
 look(790,0);
 assert.equal(root.children.filter(m=>m.visible).length,1);
 assert.ok(low.count>25&&low.visible);
 assert.ok(low.geometry.index.count<=30*3);
 assert.ok(net.cars.length<=168);
 const car=net.cars.find(c=>Math.hypot(c.x,c.z)<100);
 const start=car.s;
 sandbox.CityLight.weights.value.y=1;
 look(790,66);
 assert.notEqual(car.s,start);
 const shader={uniforms:{},vertexShader:'',fragmentShader:''};
 low.material.onBeforeCompile(shader);
 assert.ok(shader.uniforms.streetLamps.value>=1);
 target.set(car.x,0,car.z);
 look(310,66);
 const original=sample(car,[low]);
 for(const d of [220,216,215,214,190,170,155,130,80,40,220,350]){
  look(d,66);
  assert.ok(net.cars.includes(car));
  assert.deepEqual(sample(car,root.children),original);
  if(d<=155)assert.deepEqual(sample(car,detail),original);
  if(d===130)assert.deepEqual(sample(car,detail.filter(m=>m.name==='district-cars')),original);
  if(d===40)assert.deepEqual(sample(car,detail.filter(m=>m.name==='neighborhood-cars')),original);
  if(d>=220)assert.deepEqual(sample(car,[low]),original);
 }
 look(1740,140);
 assert.ok(low.visible&&low.count>30);
 assert.ok(detail.every(m=>!m.visible));
 root.panorama={limited:true};
 look(1750,2500);
 assert.ok(net.cars.length<=128);
 assert.ok(low.visible&&low.count>20);
});
test('Una sola simulazione rispetta distanze e precedenze anche durante gli spostamenti da lontano',()=>{
 const net=layout(320,'JP');
 for(let i=0;i<1100;i++){
  const wide=i%300<240;
  net.tick(.075,Math.sin(i*.012)*630,Math.cos(i*.009)*400,wide?1550:0,wide?96:0);
  assert.ok(net.cars.length<=168);
  for(let j=0;j<net.cars.length;j++){
   const car=net.cars[j];
   if(car.ahead)assert.ok(car.ahead.behind===car&&car.ahead.lane===car.lane);
   if(car.behind)assert.ok(car.behind.ahead===car&&car.behind.lane===car.lane);
   else assert.ok(car.lane.tail===car);
   if(car.crossing)assert.ok(car.lane.to.owner===car);
   for(let k=0;k<j;k++)assert.ok(!overlap(car,net.cars[k]));
  }
 }
});
test('Taxi nero a ogni distanza, emissione limitata ai fanali e indicatori indipendenti',()=>{
 const fleet=WorldVehicles.build(T,{countryCode:'GB'},8);
 const car={id:11,x:0,z:0,dx:1,dz:0,braking:true,blink:1};
 fleet.draw(car,0);
 fleet.draw({...car,blink:-1},0,0,true);
 fleet.draw({...car,parked:true},0,0,true);
 fleet.draw(car,0,1);
 fleet.finish();
 const seen=new Set();
 for(const {mesh,brake} of fleet.all){
  if(!mesh.count)continue;
  const color=new T.Color();mesh.getColorAt(0,color);
  assert.equal(color.getHexString(),'262b38');
  seen.add(mesh.name);
  const {signal,tint}=mesh.geometry.attributes;
  for(let i=0;i<signal.count;i++)if(tint.getX(i))assert.equal(signal.getX(i),0);
  if(mesh.name==='panorama-cars'){
   assert.equal(signal.array.filter(n=>n!==0).length,16);
   const m=new T.Matrix4();mesh.getMatrixAt(0,m);
   assert.ok(Math.abs(m.elements[8]*4.24-4.58)<.001);
  }else{
   assert.ok(signal.array.includes(2)&&signal.array.includes(-2));
   if(mesh.name==='district-cars')assert.deepEqual([...brake.array.slice(0,2)],[5,8]);
   else assert.equal(brake.array[0],3);
  }
 }
 assert.equal(seen.size,3);
});
test('Cicli sfalsati, fase gialla e precedenza al passaggio di un pedone',()=>{
 const net=layout(40,'GB');
 const groups=new Set([0,1,2,3].map(r=>net.signal(0,r-2)));
 assert.equal(groups.size,4);
 const shader={uniforms:{},vertexShader:'',fragmentShader:''};
 CityTraffic.signalMaterial(T,net).onBeforeCompile(shader);
 assert.equal(shader.uniforms.mcH,net.horizontal);
 assert.equal(shader.uniforms.mcV,net.vertical);
 const states=new Set(),offsets=new Set();
 for(let i=0;i<620;i++){
  net.tick(.05,0,0);
  for(const key of 'xyzw'){
   const h=net.horizontal.value[key],v=net.vertical.value[key];
   assert.ok(!h||!v);states.add(h);states.add(v);
  }
  offsets.add(Object.values(net.horizontal.value).join(''));
 }
 assert.equal(states.size,3);assert.ok(offsets.size>6);
 const crossing=net.cars.find(c=>c.crossing);
 assert.ok(crossing);const node=crossing.lane.to;
 const start={x:node.x-7,z:node.z+7},end={x:node.x+7,z:node.z+7};
 assert.equal(net.walk(start,end),false);
 let wait=0;
 while(!net.walk(start,end)&&wait<300){net.tick(.05,0,0);wait++}
 assert.ok(wait>0&&wait<300);
 for(let i=0;i<200;i++){
  assert.equal(net.walk(start,end),true);net.tick(.05,0,0);
  assert.equal(node.owner,null);
 }
 let resumed=false;
 for(let i=0;i<1200;i++){net.tick(.05,0,0);if(node.owner){resumed=true;break}}
 assert.ok(resumed);
});
test('Affluenza per ora, maltempo, negozi e parcheggi solo negli stalli registrati',()=>{
 const traffic=(hour,rain=0,snow=0)=>{
  const net=layout(320,'IT');
  net.conditions(hour*60,rain,snow);
  net.shop(0,0);
  net.tick(0,0,0,1550,96);
  return net;
 };
 const peak=traffic(8),noon=traffic(12),night=traffic(2),evening=traffic(18);
 assert.ok(peak.cars.length>noon.cars.length&&noon.cars.length>night.cars.length);
 assert.equal(peak.cars.length,evening.cars.length);
 assert.ok(peak.cars.length<=168);
 const rain=traffic(8,1),snow=traffic(8,1,1);
 const free=peak.cars.findIndex(c=>c.lane.end-c.s>35);
 for(let i=0;i<20;i++)for(const net of [peak,rain,snow])net.tick(.05,0,0,1550,96);
 assert.ok(peak.cars[free].speed>rain.cars[free].speed&&rain.cars[free].speed>snow.cars[free].speed);
 assert.equal(new Set(peak.cars.map(c=>c.lane.limit)).size,3);
 assert.ok(peak.cars.some(c=>c.lane.busy));
 assert.equal(peak.parked.length,0);
 for(let i=0;i<20;i++)peak.park(7*i,3,1);
 for(let i=0;i<45;i++)peak.tick(.05,0,0,1550,96);
 assert.equal(peak.parked.length,12);
 assert.ok(peak.parked.every(c=>c.parked&&c.x%7===0&&c.z===3&&c.dx===1));
 const small=layout(1,'IT');
 small.conditions(120);small.tick(.05,0,0);
 const start=small.cars.length;small.conditions(480);
 for(let i=0;i<300;i++)small.tick(.05,0,0);
 assert.ok(small.cars.length>start);
});
test('Frecce durante le svolte e distanze variabili anche sotto la neve',()=>{
 const net=layout(60,'JP'),turns=new Set(),gaps=new Set();
 net.conditions(480,1,1);
 for(let i=0;i<900;i++){
  net.tick(.08,0,0);
  for(const car of net.cars){
   if(car.blink){
    assert.ok(car.crossing||car.lane.end-car.s<21);
    assert.equal(car.blink,(car.next.d-car.lane.d+4)%4===1?-1:1);
    turns.add(car.blink);
   }
   gaps.add(car.spacing);
   if(car.ahead)assert.ok(car.ahead.s-car.s>5.6);
  }
 }
 assert.equal(turns.size,2);assert.ok(gaps.size>20);
});
