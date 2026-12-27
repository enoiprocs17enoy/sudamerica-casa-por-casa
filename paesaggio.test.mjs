// node --test paesaggio.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
const root='releases/9.36.1/';
const file=path=>readFileSync(new URL(path,import.meta.url));
function sandbox(){
 const requests=[];
 const site={Math,AbortController,clearTimeout,setTimeout,requests,WorldRoads:{
  onLand:()=>true,distanceToRoad:()=>Infinity,nearSettlement:()=>false
 },CityLight:{weights:{value:{x:1,y:0}}},
 async fetch(path){
  requests.push(path);
  const buffer=file(path);
  return {ok:true,arrayBuffer:async()=>buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength)};
 }};
 site.window=site;
 for(const asset of ['vendor/three-0.152.2/three.min',root+'world-landscape',root+'world-geography'])
  runInNewContext(file(asset+'.js').toString(),site);
 return site;
}
const london={id:'London',lat:51.50853,lng:-.12574,countryCode:'GB'};
const istanbul={id:'Istanbul',lat:41.01384,lng:28.94966,countryCode:'TR'};
const bounds={minX:-1840,maxX:1840,minZ:-920,maxZ:920,neighbors:[]};
test('Every catalogue location has a bounded local tile',()=>{
 const keys=new Set();let cities=0;
 for(const path of readdirSync(new URL('world-cities/',import.meta.url))){
  if(!path.endsWith('.json'))continue;
  const rows=JSON.parse(gunzipSync(Buffer.from(JSON.parse(file('world-cities/'+path)).data,'base64')));
  for(const [,,,lat,lon] of rows){
   keys.add(Math.floor((lat+90)/5)+'/'+Math.floor((lon+180)%360/5));cities++;
  }
 }
 assert.ok(cities>=236953);
 for(const key of keys){
  const tile=file(root+'landscape-v1/'+key+'.bin');
  assert.equal(tile.toString('ascii',0,4),'MC11',key);
  assert.ok(tile.length<128*1024,key);
 }
});
test('Regional cache shares simultaneous loads, evicts older tiles and can retry',async()=>{
 const site=sandbox(),m=site.WorldLandscape;
 await Promise.all([m.load(london),m.load(london)]);
 assert.equal(site.requests.length,1);
 for(const city of [istanbul,{lat:35,lng:139},{lat:-34,lng:-58}])await m.load(city);
 assert.equal(m.project(london),null);
 const original=site.fetch;
 site.fetch=async()=>({ok:true,arrayBuffer:()=>new ArrayBuffer(6)});
 assert.equal(await m.load(london),null);
 site.fetch=original;
 assert.ok(await m.load(london));
 assert.ok(m.project(london).rivers.length);
});
test('Bosphorus separates the two banks on the same geographic axes at either city scale',async()=>{
 const site=sandbox(),m=site.WorldLandscape;
 await m.load(istanbul);
 for(const scale of [1,2]){
  const mask=new Uint8Array(1024**2);
  m.raster(m.project(istanbul,scale),mask,1024,50000,bounds);
  function land(lng,lat){
   const x=(lng-istanbul.lng)*111320*Math.cos(istanbul.lat*Math.PI/180)*scale;
   const z=(istanbul.lat-lat)*111320*scale;
   return mask[Math.floor(512+z*.01024)*1024+Math.floor(512+x*.01024)];
  }
  assert.equal(land(29.032,41.05),0);
  assert.equal(land(29.012,41.05),1);
  assert.equal(land(29.06,41.05),1);
  assert.equal(land(28.972,40.956),0);
  assert.equal(land(istanbul.lng,istanbul.lat),1);
 }
});
test('A lake, an island and an antimeridian scene have valid land and water',async()=>{
 const site=sandbox(),m=site.WorldLandscape;
 for(const city of [{lat:46.21,lng:6.14},{lat:21.31,lng:-157.86},{lat:-16.82,lng:179.98}]){
  await m.load(city);
  const mask=new Uint8Array(1024**2),atlas=m.project(city);
  m.raster(atlas,mask,1024,50000,bounds);
  assert.ok(mask.includes(1)&&mask.includes(0));
  assert.ok(Number.isFinite(atlas.altitude(-49999,49999)));
  if(city.lng===6.14){
   // Checked inside Lake Geneva and on the French shore of the source polygon.
   const cell=(lat,lon)=>mask[Math.floor(512+(city.lat-lat)*111320*.01024)*1024+
    Math.floor(512+(lon-city.lng)*111320*Math.cos(city.lat*Math.PI/180)*.01024)];
   assert.equal(cell(46.45,6.48),0);
   assert.equal(cell(46.36,6.32),1);
  }
 }
});
test('Alpine terrain follows the mesh, centre stays level, flat fallback is restored',async()=>{
 const site=sandbox(),m=site.WorldLandscape,T=site.THREE;
 const city={lat:45.924,lng:6.869};
 await m.load(city);
 const atlas=m.project(city),ground=new T.Mesh(new T.PlaneGeometry(10,10)),flat=ground.geometry;
 const h=m.terrain({bounds:{...bounds,atlas},city,landDistance:()=>2048},ground,12);
 assert.ok(h.peak>400);
 assert.equal(h(0,0),0);
 assert.equal(h(-1800,900),0);
 const points=ground.geometry.attributes.position;
 for(let k=500;k<points.count-105;k+=59){
  const a=k,b=k+1,c=k+105;
  if(k%105===104)continue;
  const mean=f=>(f(a)+f(b)+f(c))/3;
  const y=h(mean(i=>points.getX(i)),mean(i=>points.getZ(i)));
  assert.ok(Math.abs(y-mean(i=>points.getY(i)))<.02);
 }
 m.terrain({bounds,city},ground,12);
 assert.equal(ground.geometry,flat);
});
test('London preserves dry playable lots, grouped routes and bounded regional traffic',async()=>{
 const site=sandbox(),m=site.WorldLandscape,T=site.THREE;
 await m.load(london);
 const atlas=m.project(london,2);
 const region=site.WorldGeography.makeRegion(london,{...bounds,spaceScale:2,atlas});
 assert.ok(region.hasWater);
 for(let x=-1840;x<=1840;x+=80)for(let z=-920;z<=920;z+=80)assert.ok(region.landDistance(x,z)>0);
 const scene=new T.Group();
 const height=m.terrain(region,new T.Mesh(new T.PlaneGeometry(10,10)),27);
 for(const step of m.surroundings(scene,region,{roads:[],neighbors:[]},height,()=>{}))void step;
 const info=scene.userData.connections;
 for(const k of ['trains','vehicles','streets','rails','bridges','trees'])assert.ok(info[k]>0,k);
 // Without neighbouring towns there must be no outlying buildings,
 // driveways or emissive patches in either landscape texture.
 assert.equal(scene.getObjectByName('regional-hamlets'),undefined);
 assert.ok(scene.children.length<=4);
 const scenery=scene.getObjectByName('regional-trees-and-bridges');
 assert.ok(scenery);
 const allowed=new Set([0x765844,0x496e3c,0x365c3b,0xc7bfb1,0xe3ddd1]);
 const ink=new T.Color();
 for(let i=0;i<scenery.count;i++){
  scenery.getColorAt(i,ink);
  assert.ok(allowed.has(ink.getHex()),'Unexpected countryside structure');
 }
 for(const tex of [region.texture,region.nearTexture]){
  const bytes=tex.image.data;
  for(let i=3;i<bytes.length;i+=4)if(bytes[i]!==255)assert.fail('Glow outside a settlement');
 }
 const camera={position:{y:250}};
 for(let i=0;i<4;i++)scene.moveRegionalTraffic(i*50,camera,true);
 const fleet=scene.getObjectByName('regional-traffic');
 assert.ok(fleet.count>0&&fleet.count<=fleet.instanceMatrix.count);
 for(const mesh of scene.children){
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  if(mesh.isInstancedMesh)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
 }
 scene.moveRegionalTraffic(240,camera,false);
 assert.equal(fleet.visible,false);
});
test('Neighbouring towns remain reachable by name without drawing placeholder homes',()=>{
 const site=sandbox();
 site.performance={now:()=>100};
 runInNewContext(file(root+'world-neighbors.js').toString(),site);
 const group=new site.THREE.Group(),api=site.WorldNeighbors;
 let state={target:{x:0,y:0,z:0},distance:5000,azimuth:0,elevation:.6},entered;
 const town={city:{id:'gn-123',name:'North'},x:2700,z:-1600};
 api.build({group,plan:{neighbors:[town]},height:()=>32,getCamera:()=>state,
  setCamera:value=>{state=value},onEnter:entry=>{entered=entry.city.id}});
 assert.equal(group.children.length,0);
 assert.equal(api.list()[0].city.name,'North');
 api.focus(town.city.id);
 api.update(1500);
 assert.equal(entered,town.city.id);
 assert.equal(state.target.x,town.x);
 assert.equal(state.target.z,town.z);
 api.release();
 assert.equal(api.list().length,0);
});
test('The continuous world keeps relief, coastlines and rivers without transport overlays',async()=>{
 const m=sandbox().WorldLandscape;
 for(const city of [london,istanbul]){
  await m.load(city);
  const reference=m.project(city),natural=m.project(city,1,{routes:false});
  assert.ok(reference.routes.length>0,city.id);
  assert.equal(natural.routes.length,0);
  assert.deepEqual(natural.land,reference.land);
  assert.deepEqual(natural.rivers,reference.rivers);
  assert.equal(natural.altitude(230,-130),reference.altitude(230,-130));
 }
});
test('Mindelo keeps neighbouring settlements without computing regional roads or their spatial index',()=>{
 const site=sandbox();
 runInNewContext(file(root+'world-roads.js').toString(),site);
 const city={id:'gn-3374462',lat:16.89014,lng:-24.98042};
 const neighbor={id:'nearby',lat:16.87,lng:-24.94};
 let queries=0;
 const atlas={visible(){queries++;return [city,neighbor];}};
 const cells=[{col:0,row:0}];
 const plan=site.WorldRoads.cityPlan(city,cells,atlas,{routes:false});
 assert.equal(queries,1);
 assert.equal(plan.neighbors.length,1);
 assert.equal(plan.neighbors[0].city,neighbor);
 assert.equal(plan.cells,cells);
 assert.equal(plan.roads.length,0);
 assert.equal(site.WorldRoads.distanceToRoad(0,0,plan),Infinity);
 assert.equal(plan.roadSpatial,undefined);
});
test('Regional worker draws rivers without any transport paths',()=>{
 const strokes=[],ctx={
  translate(){},scale(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},
  stroke(){strokes.push(this.strokeStyle);},getImageData(){return {data:new Uint8Array(4)};}
 };
 const self={postMessage(){}};
 runInNewContext(file(root+'world-region.js').toString(),{self,OffscreenCanvas:class{getContext(){return ctx;}}});
 const river={type:5,xy:[0,0,500,700]};
 self.onmessage({data:{origin:london,land:[],rivers:[river]}});
 assert.deepEqual(strokes,['#5faed0']);
});
test('Regional crops retain a bounded scale and a fixed geographic phase through C6 zoom levels',()=>{
 const site=sandbox();
 site.document={};
 runInNewContext(file(root+'world-region.js').toString(),site);
 const {fieldFrame}=site.WorldRegion;
 const frame=(range,lng=-24.98032258)=>fieldFrame({lat:16.89042,lng,h:range/6378137},new site.THREE.Vector4());
 // Check both ends of a blend at each power-of-three boundary.
 for(let index=1;index<=14;index++){
  const range=10800/3**index;
  const a=frame(range*(1+1e-7)),b=frame(range*(1-1e-7));
  assert.ok(a.w>.99999&&b.w<.00001);
  assert.equal(3*a.z,b.z);
  for(const key of ['x','y']){
   const shift=(3*a[key]-b[key])/25;
   assert.ok(Math.abs(shift-Math.round(shift))<1e-6);
  }
 }
 for(const range of [.001,.03,.48,.96,1.15,1.26,3.18,5.78,11.12,24.33,63.91,204,653,2159]){
  const a=frame(range);
  const periods=range*a.z/111319.49;
  assert.ok(periods>.79&&periods<2.44);
  assert.ok(a.w>=0&&a.w<=1);
  assert.ok(Math.abs(a.x)<25&&Math.abs(a.y)<25);
  assert.equal(frame(range,180).x,Math.abs(frame(range,-180).x));
 }
});
test('Mindelo uses the same coastline UVs with and without the street batch',async()=>{
 const site=sandbox(),city={id:'gn-3374462',lat:16.89014,lng:-24.98042};
 const f={lat:16.89042266187,lng:-24.98032258,unit:1.22888911864564e-9,east:1.28429063844e-9};
 const view={lat:f.lat,lng:f.lng,elevation:.91,azimuth:-1.52};
 const ctx={translate(){},scale(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},fill(){},stroke(){}};
 Object.assign(site,{
  document:{createElement:()=>({getContext:()=>ctx})},navigator:{onLine:true},performance,
  WorldSurface:{wrap:x=>x},WorldCamera:{cosLat:x=>Math.cos(x*Math.PI/180),shadeLights(){}},
  WorldStream:{ref:()=>f},WorldDistricts:{WIDTH:4232,DEPTH:2116,SIZE:5000},cityStates:new Map()
 });
 // Exclude the buildings from this pass so only the terrain is sampled.
 site.WorldCamera.miniature=()=>0;
 runInNewContext(file(root+'world-region.js').toString(),site);
 const region=site.WorldRegion;
 await new Promise(resolve=>region.prime(view,resolve));
 let map;
 const renderer={domElement:{clientHeight:740,clientWidth:360},render(scene){
  map=scene.children.find(m=>m.visible&&m.material?.map)?.material.map;
 }};
 function project(distance,batch){
  view.h=f.unit*distance*Math.PI/180;
  map=null;
  region.draw(view,renderer,[city],()=>{},batch);
  return [map.offset.x+map.repeat.x*.5,map.offset.y+map.repeat.y*.5,map.repeat.x];
 }
 const atCentre=project(5200,city);
 assert.ok(Math.abs(atCentre[2]*98000/20-5200)<.01);
 for(const d of [6200,7200,8499,8501,13500,20000,64000,120000]){
  const a=project(d,city),b=project(d,null);
  assert.deepEqual(a,b);
  const next=project(d+.01,null);
  assert.ok(a.every((v,i)=>Math.abs(v-next[i])<.00001));
 }
});
