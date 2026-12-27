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
