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
   if(car.testId!==car.id){
    car.testId=car.id;car.was=car.lastX=undefined;car.wait=0;
   }
   if(car.was&&car.was!==lane){
    if(car.was.d!==lane.d)turns++;else straight++;
   }
   car.was=lane;
   if(car.crossing){
    assert.ok((lane.to.owner===car||lane.to.parallel===car));
    for(const f of [-2.33,0,2.33])for(const w of [-1.06,1.06]){
     const px=Math.abs(x-lane.to.x+f*dx-w*dz),pz=Math.abs(z-lane.to.z+f*dz+w*dx);
     assert.ok(px<=lane.to.w/2||pz<=lane.to.h/2,'marciapiede');
    }
   }else{
    assert.ok(car.s<=lane.end-2.99||(lane.to.owner===car||lane.to.parallel===car),'linea di arresto');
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
 assert.ok(low.geometry.index.count===32*3);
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
   if(car.crossing)assert.ok((car.lane.to.owner===car||car.lane.to.parallel===car));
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
  for(let i=0;i<signal.count;i++)if(tint.getX(i)===1)assert.equal(signal.getX(i),0);
  if(mesh.name==='panorama-cars'){
   assert.equal(signal.array.filter(n=>n!==0&&n!==4).length,16);
   assert.equal(signal.array.filter(n=>n===4).length,4);
   assert.equal(brake.array[0],19);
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
test('Flotta condivisa con budget di dettaglio e insegna riservata ai taxi',()=>{
 const fleet=WorldVehicles.build(T,{countryCode:'GB'},180);
 const kind=WorldVehicles.selector({countryCode:'GB'});
 const roles=new Set();
 for(let id=1;id<=100;id++){
  const car={id,kind:kind(id),x:id,z:0,dx:1,dz:0,travel:Math.PI*.16};
  roles.add(car.kind);
  fleet.draw(car,0,1);
 }
 assert.equal(roles.size,7);
 fleet.finish();
 const far=fleet.all.filter(b=>b.mesh.visible);
 assert.equal(far.length,1);assert.equal(far[0].mesh.count,100);
 for(let i=0;i<100;i++){
  const type=kind(i+1);
  assert.equal(far[0].brake.array[i],type==='taxi'?16:type==='ambulance'?32:0);
 }
 for(const b of fleet.all){
  b.count=0;
  if(b.mesh.name==='panorama-cars')continue;
  const g=b.mesh.geometry;g.computeBoundingBox();
  assert.ok(g.index.count/3<=(b.mesh.name==='district-cars'?120:270));
  const {min,max}=g.boundingBox;
  assert.ok(max.x<1.06&&max.z<2.33&&min.z> -2.33&&min.y>=0&&max.y<2.3);
  assert.equal(g.attributes.movement.itemSize,4);
 }
 fleet.draw({id:11,kind:'taxi',x:0,z:0,dx:1,dz:0,travel:.32*Math.PI/2},0);
 const wheel=fleet.all.find(b=>b.count);
 assert.ok(wheel.mesh.geometry.attributes.signal.array.includes(-3));
 assert.ok(Math.abs(wheel.motion.array[0])<.00001);
 assert.equal(wheel.motion.array[1],1);
});
test('Servizi con soste, circuito chiuso, svolte compatibili e partenze differite',()=>{
 const net=layout(40,'GB'),stops=new Set(),routes=new Map();
 for(let c=-4;c<4;c++)for(let r=-4;r<4;r++){net.shop(c,r);net.landmark(c,r)}
 let simultaneous=0,reaction=0,loops=0;
 for(let i=0;i<3600;i++){
  net.tick(.075,0,0);
  for(const car of net.cars){
   const {lane,kind}=car,node=lane.to;
   if(car.dwell>0&&car.stopAt){
    assert.ok(car.speed<.05&&Math.abs(car.s-car.stopAt)<.02);
    stops.add(kind);
   }
   if(kind==='bus'){
    let route=routes.get(car.id);
    if(!route){route=[];routes.set(car.id,route)}
    if(route.at(-1)!==lane){
     if(route.length>=car.route.length){assert.equal(lane,route.at(-car.route.length));loops++}
     route.push(lane);
    }
   }
   if(car.reaction>0){assert.ok(car.speed<.05);reaction++}
   if(node.parallel){
    assert.ok(node.owner&&!node.parallel.turn&&!node.owner.turn);
    assert.equal(node.parallel.lane.d,node.owner.lane.d^2);
    simultaneous++;
   }
  }
 }
 assert.ok(simultaneous>0&&reaction>0&&loops>0);
 for(const type of ['bus','taxi','van'])assert.ok(stops.has(type),type);
});
test('Onda verde sui viali e densità diversa nei giorni di riposo',()=>{
 const net=layout(64,'IT'),axes='xyzw';
 const a=net.signal(0,0),b=net.signal(1,0),c=net.signal(0,1);
 const advance=n=>{for(let i=0;i<n;i++)net.tick(.05,0,0)};
 advance(20);
 assert.equal(net.vertical.value[axes[a]],2);
 advance(184);
 assert.equal(net.vertical.value[axes[c]],2);
 advance(184);
 assert.equal(net.horizontal.value[axes[a]],2);
 advance(368);
 assert.equal(net.horizontal.value[axes[b]],2);
 function density(minute,rest){
  const n=layout(320,'IT');n.conditions(minute,0,0,rest);
  n.tick(0,0,0,1550,96);return n.cars.length;
 }
 assert.ok(density(480,true)<density(480,false));
 assert.ok(density(900,true)>density(900,false));
});
test('Manovra fra due stalli della stessa via e ritorno a luci spente',()=>{
 for(const code of ['GB','IT']){
  const net=layout(6,code);const bay=net.park(-40,3,1,40,.8);
  net.tick(0,0,0);const start=bay.x;
  assert.ok(bay.parked);
  let progress=false;
  for(let i=0;i<2200;i++){
   const x=bay.x,z=bay.z;net.tick(.05,0,0);
   assert.ok(Math.hypot(bay.x-x,bay.z-z)<.28);
   assert.ok(bay.z>=.79&&bay.z<=3.01);
   if(!bay.parked&&bay.z<1)progress=true;
  }
  assert.ok(progress&&bay.done&&bay.parked);
  assert.equal(bay.x,-start);assert.equal(bay.z,3);
 }
});
test('Intervalli tra aggiornamenti, zoom in pixel e sospensione degli effetti meteo',()=>{
 const camera=new T.PerspectiveCamera(53,360/740,1,48000);
 const target=new T.Vector3(),root=new T.Group(),net=layout(320,'GB');
 const weather={precipitation:0,snow:0},sky={weather,fog:0};
 Object.assign(sandbox,{camera,target,v4:{motion:true},CityStreets:sky,innerHeight:740});
 CityTraffic.mount(T,root,net,{countryCode:'GB'},.186);
 function look(d,ms){
  sandbox.distance=d;camera.position.set(target.x,d*.8,target.z+d*.6);
  camera.lookAt(target);camera.updateMatrixWorld();root.streetTraffic(ms);
 }
 look(810,0);look(810,50);
 const mesh=root.getObjectByName('panorama-cars'),shader={uniforms:{},vertexShader:'',fragmentShader:''};
 mesh.material.onBeforeCompile(shader);
 const version=mesh.instanceMatrix.version;
 assert.equal(shader.uniforms.mcLag.value,1);
 assert.ok(mesh.geometry.attributes.movement.array.some((v,i)=>i%4>1&&Math.abs(v)>.001));
 look(810,70);
 assert.ok(shader.uniforms.mcLag.value>0&&shader.uniforms.mcLag.value<1);
 assert.equal(mesh.instanceMatrix.version,version);
 const car=net.cars.find(c=>Math.hypot(c.x,c.z)<120&&c.kind==='car');
 target.set(car.x,0,car.z);look(148,200);
 assert.ok(!car.simple&&car.medium);
 sandbox.innerHeight=415;look(148,210);assert.ok(car.simple);
 sandbox.innerHeight=740;weather.precipitation=1;look(48,400);
 const effects=root.getObjectByName('traffic-weather');assert.ok(effects.visible);
 weather.snow=1;look(48,455);assert.ok(effects.count>0&&effects.count<=192);
 root.panorama={limited:true};look(48,505);assert.ok(!effects.visible);
 root.panorama.limited=false;look(48,555);assert.ok(effects.visible);
 look(75,575);assert.ok(!effects.visible);
 sandbox.v4.motion=false;look(75,712);
 assert.ok(root.children.every(m=>!m.visible));
 delete sandbox.CityStreets;delete sandbox.innerHeight;
});
test('La strada secondaria attende un veicolo in arrivo sul viale e poi riparte',()=>{
 const net=layout(6,'IT');net.tick(0,0,0);
 const minor=net.cars.find(c=>!c.lane.to.signal&&c.lane.to.incoming.some(l=>l.width>c.lane.width&&l.head));
 assert.ok(minor);
 const node=minor.lane.to,main=node.incoming.find(l=>l.width>minor.lane.width&&l.head).head;
 minor.s=minor.lane.end-3;minor.speed=0;
 main.s=main.lane.end-12;main.speed=6;
 net.tick(.05,0,0);
 assert.ok(node.owner!==minor&&minor.speed===0);
 let first;
 for(let i=0;i<500;i++){
  net.tick(.05,0,0);
  if(!first&&node.owner)first=node.owner;
  if(node.owner===minor)break;
 }
 assert.ok(first===main);assert.ok(node.owner===minor);
});
test('Le auto vengono riutilizzate dopo grandi spostamenti senza ereditare traiettoria o fermata',()=>{
 const net=layout(320,'GB');net.tick(0,-900,0);
 const ids=new Map(net.cars.map(car=>[car,car.id]));
 net.tick(0,900,0);
 let recycled=0;
 for(const car of net.cars){
  if(ids.has(car)){
   assert.notEqual(car.id,ids.get(car));recycled++;
   assert.equal(car.travel,0);assert.equal(car.dwell,0);
   assert.ok(!car.crossing&&!car.braking);
  }
 }
 assert.ok(recycled>0);
});
test('Scooter e bici hanno due pneumatici rotondi con cerchi visibili anche a media distanza',()=>{
 const fleet=WorldVehicles.build(T,{countryCode:'TR'},4);
 const checked=[];
 for(const {mesh} of fleet.all){
  const type=mesh.userData.vehicle;
  if(type!=='bike'&&type!=='scooter')continue;
  const near=mesh.name==='neighborhood-cars';
  const {signal,tint,position,color}=mesh.geometry.attributes;
  const axles=new Map();
  for(let i=0;i<position.count;i++){
   if(signal.getX(i)!==-3)continue;
   const z=tint.getX(i);
   if(!axles.has(z))axles.set(z,[]);
   axles.get(z).push(i);
  }
  assert.equal(axles.size,2);
  for(const [z,ids] of axles){
   const radius=i=>Math.hypot(position.getY(i)-.322,position.getZ(i)-z);
   for(const side of [-1,1]){
    const face=ids.filter(i=>Math.sign(position.getX(i))===side);
    const tyre=face.filter(i=>Math.abs(radius(i)-.32)<.0001);
    assert.equal(tyre.length,near?12:8);
    assert.ok(face.some(i=>radius(i)<.25&&color.getY(i)>.5));
    assert.ok(tyre.every(i=>color.getY(i)<.05));
   }
  }
  checked.push(type);
 }
 assert.equal(checked.length,4);
});
test('Zoom mobile a Istanbul, le due ruote conservano il dettaglio anche durante il gesto',()=>{
 const camera=new T.PerspectiveCamera(53,360/740,1,48000);
 const target=new T.Vector3(),root=new T.Group(),net=layout(320,'TR');
 Object.assign(sandbox,{camera,target,v4:{motion:true},innerHeight:740});
 CityTraffic.mount(T,root,net,{countryCode:'TR'},.186);
 let ms=0;
 function zoom(d,step){
  sandbox.distance=d;
  camera.position.set(target.x+d*Math.cos(.32),d*Math.sin(.32),target.z);
  camera.lookAt(target);camera.updateMatrixWorld();root.streetTraffic(ms+=step);
 }
 zoom(790,180);
 for(const type of ['bike','scooter']){
  const rider=net.cars.find(c=>c.kind===type&&Math.hypot(c.x,c.z)<320);
  assert.ok(rider);
  for(const limited of [false,true]){
   root.panorama={limited};target.set(rider.x,0,rider.z);
   zoom(220,180);assert.ok(rider.simple);
   zoom(100,33);assert.ok(!rider.simple&&rider.medium);
   zoom(58,33);assert.ok(!rider.simple&&!rider.medium);
   zoom(77,33);assert.ok(!rider.medium);
   zoom(108,180);assert.ok(!rider.simple&&rider.medium);
   zoom(790,180);
   assert.ok(rider.simple);
   assert.deepEqual(Array.from(root.children.filter(m=>m.visible),m=>m.name),['panorama-cars']);
  }
 }
 delete sandbox.innerHeight;
});

test('Sorpassi nella propria metà strada, consegne lato negozio e percorsi fra quartieri',()=>{
 const passed=new Set();
 for(const code of ['IT','GB']){
  const net=layout(320,code);net.conditions(480);
  for(let c=-4;c<4;c++)for(let r=-4;r<4;r++)net.shop(c,r,c*184,(r+.5)*92-13);
  let longLine=false,detour=false,delivery=false;
  const pairs=new Set();
  for(let i=0;i<1400;i++){
   net.tick(.1,0,0,1550,96);
   for(const car of net.cars){
    const lane=car.lane;
    if(car.diverted)detour=true;
    if(car.route?.length>4)longLine=true;
    if(car.kind==='van'&&car.stopAt&&car.dwell>0){
     assert.equal(car.stopAt,lane.shopAt);
     assert.ok(car.z<lane.to.z);
     delivery=true;
    }
    if(lane.passing!==car)continue;
    assert.ok(lane.width>=11.4&&!car.crossing);
    assert.ok(!overlap(car,car.ahead));
    assert.ok(Math.abs(car.offset)+1.06<lane.width/4);
    assert.ok(Math.abs(car.ahead.offset)+1.06<lane.width/4);
    pairs.add(car.id);
    if(car.s>car.ahead.s+5)passed.add(car.ahead.kind);
   }
  }
  assert.ok(pairs.size&&longLine&&detour&&delivery);
 }
 assert.ok(passed.has('bike')&&(passed.has('van')||passed.has('taxi')));
});

test('Il gruppo sulle strisce finisce di passare prima del gruppo successivo',()=>{
 const net=layout(1,'IT'),a={x:90,z:46},b={x:94,z:46};
 const walkers=Array.from({length:5},()=>({inRoad:false}));
 net.tick(0,0,0);
 assert.equal(net.walk(a,b,walkers[0]),false);
 for(let i=0;i<150&&!walkers[0].inRoad;i++){
  net.tick(.05,0,0);
  for(const walker of walkers)walker.inRoad=net.walk(a,b,walker);
 }
 assert.equal(walkers.filter(w=>w.inRoad).length,4);
 for(let i=0;i<60;i++){
  net.tick(.05,0,0);
  assert.ok(net.walk(a,b,walkers[1]));
  assert.equal(net.walk(a,b,walkers[4]),false);
 }
 let admitted=false;
 for(let i=0;i<350&&!admitted;i++){
  net.tick(.05,0,0);admitted=net.walk(a,b,walkers[4]);
 }
 assert.ok(admitted);
});

test('Ritorno al quartiere, nessun duplicato e scadenza della memoria locale',()=>{
 const net=layout(320,'TR');
 net.tick(.05,-850,0);
 const old=new Map(net.cars.map(c=>[c.id,[c.kind,c.x,c.z,c.driver,c.next]]));
 net.tick(.05,850,0);net.tick(0,-850,0);
 let hits=0;
 for(const c of net.cars)if(old.has(c.id)){
  const [kind,x,z,driver,next]=old.get(c.id);
  assert.equal(kind,c.kind);assert.equal(c.driver,driver);assert.equal(next,c.next);
  assert.ok(Math.hypot(c.x-x,c.z-z)<.001);hits++;
 }
 assert.ok(hits>10);
 assert.equal(new Set(net.cars.map(c=>c.id)).size,net.cars.length);
 net.tick(.05,850,0);
 for(let i=0;i<250;i++)net.tick(.1,850,0);
 net.tick(0,-850,0);
 assert.ok(net.cars.every(c=>!old.has(c.id)));
});

test('Più furgoni alle prime ore di lavoro, più parcheggi occupati di notte',()=>{
 function sample(hour){
  const net=layout(320,'GB');
  for(let i=0;i<12;i++)net.park(i*8,3,1);
  net.conditions(hour*60);
  net.tick(0,0,0,1550,96);
  return {vans:net.cars.filter(c=>c.kind==='van').length,bays:net.parked.length};
 }
 assert.ok(sample(7).vans>sample(14).vans);
 assert.ok(sample(2).bays>sample(14).bays);
});

test('Inquadratura mobile, passeggeri e riduzione automatica del carico reversibile',()=>{
 const camera=new T.PerspectiveCamera(53,360/740,1,48000);
 const target=new T.Vector3(),root=new T.Group(),net=layout(320,'GB');
 Object.assign(sandbox,{camera,target,v4:{motion:true},CityLight:{weights:{value:{x:0,y:0}},trafficMinute:480}});
 CityTraffic.mount(T,root,net,{countryCode:'GB'},.186);
 const tick=net.tick;
 let time=0,quota=0;
 net.tick=(...args)=>{quota=args[4];tick(...args)};
 function look(d,gap){
  sandbox.distance=d;camera.position.set(target.x,d*.8,target.z+d*.6);
  camera.lookAt(target);camera.updateMatrixWorld();root.streetTraffic(time+=gap,1000/60);
 }
 look(810,0);
 let bus;
 for(let i=0;i<600&&!bus;i++){
  look(810,17);
  bus=net.cars.find(c=>c.kind==='bus'&&c.stopAt);
 }
 assert.ok(bus);
 target.set(bus.x,0,bus.z);
 for(let i=0;i<600&&!bus.dwell;i++){
  target.set(bus.x,0,bus.z);look(36,17);
 }
 const people=root.getObjectByName('traffic-people');
 assert.ok(people.visible&&people.count>3&&people.count<=64);
 for(let i=0;i<18;i++)look(36,40);
 assert.ok(!people.visible);
 look(790,180);
 assert.equal(quota,56);assert.ok(net.cars.length<=128);
 for(let i=0;i<70;i++)look(790,17);
 assert.equal(quota,96);
 root.motionProbe={trafficOff:true};
 look(790,17);assert.ok(root.children.every(c=>!c.visible));
 root.motionProbe.trafficOff=false;
 look(790,17);assert.ok(root.getObjectByName('panorama-cars').visible);
 delete sandbox.CityLight;
});

test('Quando arriva un’ambulanza il veicolo davanti libera spazio dal lato giusto',()=>{
 for(const code of ['IT','GB']){
  const net=layout(320,code);
  let leader;
  for(let i=0;i<800&&!leader;i++){
   net.tick(.1,0,0,1550,96);
   leader=net.cars.find(c=>c.kind==='car'&&!c.ahead&&c.behind&&!c.behind.behind&&
    c.lane.width<10&&!c.lane.passing&&c.lane.end-c.s>32&&c.s-c.behind.s<16);
  }
  assert.ok(leader);
  const ambulance=leader.behind;
  ambulance.kind='ambulance';ambulance.stopAt=0;ambulance.cruise=leader.lane.limit;
  for(let i=0;i<5;i++){
   net.tick(.1,0,0,1550,96);
   assert.ok(!overlap(leader,ambulance));
   assert.equal(leader.lane.passing,null);
  }
  const {lane}=leader;
  const lateral=(leader.z-lane.z)*lane.dx-(leader.x-lane.x)*lane.dz;
  assert.ok(lateral*net.sign>.2&&Math.abs(lateral)+1.06<lane.width/4);
 }
});

test('Vernici diverse per le utilitarie consecutive, conservate al cambio di dettaglio',()=>{
 const fleet=WorldVehicles.build(T,{countryCode:'GB'},12);
 const colors=new Set();
 for(const id of [2,102,202]){
  const car={id,initial:7,kind:'car',x:0,z:0,dx:1,dz:0};
  fleet.draw(car,0,1);
  colors.add(car.paint);
  const saved=car.paint;
  fleet.draw(car,0,0,true);fleet.draw(car,0);
  assert.equal(car.paint,saved);
 }
 assert.equal(colors.size,3);
});
