import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=file=>fs.readFileSync('releases/9.36.1/'+file,'utf8');
const env={window:{}};
vm.runInNewContext(read('world-camera.js'),env);
const C=env.window.WorldCamera,rad=Math.PI/180;
const near=(x,y,tolerance=1e-9)=>assert.ok(Math.abs(x-y)<tolerance,x+' vs '+y);
function samePoint(a,b){
 near(a.lat,b.lat);
 near(C.wrap(a.lng-b.lng),0);
}

test('Zoom e rotazione conservano il punto sotto le dita anche tra globo e rilievi',()=>{
 for(const lat of [-52,0,45,68])for(const h of [.72,.014,.005,.0046,.0001,.000002,.00000003]){
  const view={lat,lng:179.9999,h,azimuth:.72,elevation:1.04};
  const hit=C.point(view,.12,.038);
  assert.ok(hit);
  view.azimuth+=.16;view.elevation-=.05;view.h=C.zoom(view.h,1.3);
  C.pin(view,hit,.11,.041);
  samePoint(hit,C.point(view,.11,.041));
  near(C.zoom(view.h,1/1.3),h,1e-12);
 }
 const space=C.create();
 assert.equal(C.point(space,1,1),null);
 const saved={...space};
 C.pin(space,null,1,1);assert.deepEqual({...space},saved);
});

test('Gli assi locali riproducono il gesto sul globo anche oltre il meridiano 180°',()=>{
 for(const lat of [-72,0,45,80])for(const azimuth of [-2,0,Math.PI/2,2.4]){
  const unit=1e-8,f={lat,lng:179.999999,unit,east:unit/C.cosLat(lat)};
  const view={azimuth,elevation:.78};
  C.absolute(view,f,4312,-2200,7000);
  const local=C.local(view,f);
  near(local.distance,7000);near(local.x,4312,.00002);near(local.z,-2200,.00002);
  const dx=23,dy=-42,scale=7000*C.screen/740,down=dy/Math.sin(view.elevation);
  C.pan(view,dx,dy,740);
  const moved=C.local(view,f);
  near(moved.x,local.x-scale*(dx*Math.cos(azimuth)+down*Math.sin(azimuth)),.003);
  near(moved.z,local.z+scale*(dx*Math.sin(azimuth)-down*Math.cos(azimuth)),.003);
 }
});

test('Lo scorrimento fisico non invoca la navigazione a una città e mantiene la distanza anche sotto 120',()=>{
 const js=read('world-stream.js');
 const context={WorldCamera:C,WorldSurface:{candidates:[{id:'a'},{id:'b'}]},WorldTerritory:{ready:true},
  ready:true,spans:{},geo:{lat:45,lng:12,h:55e-8*rad,azimuth:.93,elevation:.61},target:{},rad,
  extent:()=>8500,inside:()=>true,ref:city=>({lat:45,lng:city.id==='a'?12.000004:12,east:1.4e-8,unit:1e-8}),
  bind(city,f){context.tile=city.id;context.origin=f;},updateCamera(){context.updates++},updates:0,
  visit(){assert.fail('automatic visit')},distance:100};
 const original={...context.geo};
 vm.runInNewContext(js.slice(js.indexOf('function approach()'),js.indexOf('let settleFrame='))+';approach()',context);
 assert.equal(context.tile,'b');
 near(context.distance,55);
 assert.equal(context.updates,1);
 samePoint(original,C.absolute(context.geo,context.origin,context.target.x,context.target.z,context.distance));
 near(original.h,context.geo.h,1e-14);
 assert.equal(context.geo.azimuth,original.azimuth);assert.equal(context.geo.elevation,original.elevation);
});

test('La proiezione delle strade coincide con il punto sul globo alla scala dei quartieri',()=>{
 const view={azimuth:1.17,elevation:.7,lat:44,lng:-71,h:.0000018};
 const x=.1,y=-.19,b=Math.cos(view.azimuth),a=Math.sin(view.azimuth);
 const u=x*C.screen,v=y*C.screen,c=Math.sin(view.elevation),s=Math.cos(view.elevation);
 const right=u*c/(c-s*v),forward=v/(c-s*v);
 const actual=C.point(view,x,y);
 near(C.wrap(actual.lng-view.lng)*rad*C.cosLat(view.lat)/view.h,right*b-forward*a,1e-6);
 near((actual.lat-view.lat)*rad/view.h,right*a+forward*b,1e-6);
});

function clock(preference,minute=720){
 const window={MundoExplore:{}},storage={'mc.light':preference,'mc.minute':String(minute)};
 const context={window,localStorage:{getItem:key=>storage[key]}};
 vm.runInNewContext(fs.readFileSync('world-visual-profile.js','utf8'),context);
 vm.runInNewContext(read('world-camera.js'),context);
 return window;
}

test('Globo, terreno, isolati e dettagli condividono la stessa ora anche al primo zoom',()=>{
 const city={id:'gn-3169070',lat:41.8918,lng:12.5113};
 const noon=Date.UTC(2026,5,21,11),midnight=Date.UTC(2026,5,21,23);
 for(const [pref,time,minute,dawn,night] of [
  ['night',noon,720,0,1],['day',midnight,720,0,0],['sunset',noon,720,.73,.27],
  ['auto',noon,720,0,0],['auto',midnight,720,0,1],['custom',noon,0,0,1]
 ]){
  const {WorldCamera:cam,CityLight:light}=clock(pref,minute);
  const u=cam.light.value;
  for(const h of [.015,.00012,.00000091,.00000077,.00000062,.00000052,.00000077]){
   const view={lat:city.lat,lng:city.lng,h};
   cam.updateLight(view,h<.00001?city:null,time);
   assert.equal(u,cam.light.value);near(u.x,dawn);near(u.y,night);
  }
  assert.deepEqual({...light.weights.value},{x:0,y:0});
  cam.updateLight(cam.create(),null,time);near(u.x,0);near(u.y,0);
 }
});

test('Il campionamento solare segue il punto geografico senza modificare la città attiva',()=>{
 const {WorldCamera:cam}=clock('auto');
 const now=Date.UTC(2026,2,20,12);
 for(const lng of [0,179.9,-179.9,0]){
  cam.updateLight({lat:0,lng,h:.01},null,now);
  near(cam.light.value.y,lng?1:0);
 }
});

test('La miniatura resta nella riserva C6 e si raccorda in modo continuo alla scala reale',()=>{
 let last=0;
 for(let i=1;i<=2000;i++){
  const px=i/10,scale=C.miniature(px),width=px*scale;
  assert.ok(scale>=1&&scale<83);
  assert.ok(width>=last-1e-8);
  if(px>=76)assert.equal(scale,1);
  last=width;
 }
});

test('Durante la transizione urbana il secondo passaggio disegna solo gli edifici e ripristina WebGL',()=>{
 const js=read('world-stream.js');
 const events=[],state={color:44,alpha:.7,target:'canvas',autoClear:true,domElement:{width:360,height:720},
  getRenderTarget(){return this.target},setRenderTarget(t){this.target=t},
  getClearColor(){return this.color},getClearAlpha(){return this.alpha},
  setClearColor(c,a){this.color=c;this.alpha=a},
  clear(){assert.equal(this.alpha,0);events.push('clear')},
  render(){assert.equal(this.target,'canvas');assert.equal(this.autoClear,false);events.push('composite')}
 };
 const ctx={id:()=>1,count:5000,target:{x:0,y:0,z:0},distance:2500,elevation:.34,azimuth:-.24,
  WorldCamera:C,dirty:true,WorldSurface:{draw(){assert.fail('second terrain')}},
  WorldBlocks:{},
  blendView:{texture:{setSize(){}},material:{}},r:state};
 // Parcel rendering has no fallback ground pass, even on a cold start.
 assert.doesNotMatch(read('world-blocks.js'),/groundView|districtMap/);
 ctx.WorldBlocks.draw=r=>{assert.equal(C.offscreen.value,true);assert.equal(r.target,ctx.blendView.texture);events.push('blocks')};
 vm.runInNewContext(js.slice(js.indexOf('function mixLayer('),js.indexOf('function paint()'))+';mixLayer(r,.6,false)',ctx);
 assert.deepEqual(events,['clear','blocks','composite']);
 assert.equal(state.color,44);assert.equal(state.alpha,.7);assert.equal(state.autoClear,true);
 ctx.WorldBlocks.draw=()=>{throw Error('interrupted')};
 ctx.dirty=true;
 assert.throws(()=>vm.runInNewContext('mixLayer(r,.5,false)',ctx),/interrupted/);
 assert.equal(C.offscreen.value,false);
 assert.equal(state.target,'canvas');assert.equal(state.color,44);assert.equal(state.alpha,.7);
});
