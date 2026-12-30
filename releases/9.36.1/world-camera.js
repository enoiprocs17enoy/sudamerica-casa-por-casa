/* Geographic camera for the entire zoom range. Angles in radians, target
   in degrees, range in earth radii. District coordinates are floating origins. */
(function(){
 'use strict';
 const rad=Math.PI/180,screen=2*Math.tan(53*rad/2);
 const wrap=x=>((x+180)%360+360)%360-180;
 const cosLat=lat=>Math.max(.0008,Math.cos(lat*rad));
 const clamp=x=>Math.min(89.95,Math.max(-89.95,x));
 function create(){return {lat:32,lng:11,h:1.65,azimuth:0,elevation:1.55};}
 function local(view,f){
  const x=wrap(view.lng-f.lng)/f.east,z=(f.lat-view.lat)/f.unit,distance=view.h/(rad*f.unit);
  if(!f.turn)return {x,z,distance};
  return {x:x*f.c+z*f.s,z:z*f.c-x*f.s,distance};
 }
 function absolute(view,f,x,z,distance){
  // Street coordinates turn clockwise in the east/south plane. Geographic
  // navigation, coast vertices and the compass stay in the earth frame.
  if(f.turn){const east=x*f.c-z*f.s;z=x*f.s+z*f.c;x=east;}
  view.lat=clamp(f.lat-z*f.unit);view.lng=wrap(f.lng+x*f.east);view.h=distance*f.unit*rad;
  return view;
 }
 // Street buffers use compressed C6 units. Carry the exact origin and both
 // angular steps into the terrain sampler, including off-centre districts.
 function landFrame(city,f,offset){
  const origin=absolute({},f,offset.x,offset.z,1);
  return {...city,lat:origin.lat,lng:origin.lng,unit:f.unit,east:f.east,spaceScale:1/(6378137*origin.h)};
 }
 function point(view,u,v){
  const x=u*screen,y=v*screen,h=view.h;
  const a=Math.sin(view.azimuth),b=Math.cos(view.azimuth);
  const c=Math.sin(view.elevation),s=Math.cos(view.elevation);
  // Stable small root of the ray/sphere intersection, also at street scale.
  const k=c+h-s*y,l=h*(2*c+h),det=k*k-l*(1+x*x+y*y);
  if(k<=0||det<0)return null;
  const t=l/(k+Math.sqrt(det)),back=s*(h-t)-c*y*t;
  const east=b*t*x+a*back,north=a*t*x-b*back,z=1+c*(h-t)+s*y*t;
  const lat=view.lat*rad,ca=Math.cos(lat),sa=Math.sin(lat);
  return {lat:Math.asin(Math.max(-1,Math.min(1,ca*north+sa*z)))/rad,
    lng:wrap(view.lng+Math.atan2(east,ca*z-sa*north)/rad),north,east,z};
 }
 function pin(view,hit,u,v){
  if(!hit)return;
  const next=point(view,u,v);
  if(!next)return;
  const {north,east,z}=next;
  const y=Math.sin(hit.lat*rad)/Math.hypot(north,z);
  const angle=Math.asin(Math.max(-1,Math.min(1,y)))-Math.atan2(north,z);
  view.lat=clamp(angle/rad);
  view.lng=wrap(hit.lng-Math.atan2(east,Math.cos(angle)*z-Math.sin(angle)*north)/rad);
 }
 function pan(view,dx,dy,height){
  const scale=screen*view.h/(rad*Math.max(1,height));
  const sin=Math.sin(view.azimuth),cos=Math.cos(view.azimuth),down=dy/Math.sin(view.elevation);
  view.lng=wrap(view.lng-scale*(dx*cos+down*sin)/cosLat(view.lat));
  view.lat=clamp(view.lat+scale*(down*cos-dx*sin));
 }
 // Continuous log-space response. Zooming out reverses the same motion.
 function zoom(h,factor){
  const stop=1e-6;
  // Map h=(q+q^1.8)*stop to the gesture parameter q. Bounded Newton solve.
  const x=h/stop;
  let q=Math.min(x,x**(1/1.8));
  for(let i=0;i<5;i++){
   const k=q**.8;
   q=(x+.8*q*k)/(1+1.8*k);
  }
  q/=Math.max(.2,Math.min(5,factor));
  return Math.min(3.8,Math.max(1e-11,stop*q*(1+q**.8)));
 }
 // The orbital view stays legible. The regional and parcel passes share
 // the street clock and a single uniform, even before geometry arrives.
 const light={value:{x:0,y:0,z:0}};
 function updateLight(view,place,now){
  const u=light.value,t=Math.min(1,Math.max(0,(.105-view.h)/.087));
  const strength=t*t*(3-2*t);
  const sample=strength&&window.CityLight?.previewLight?.(place||view,now);
  u.x=sample?strength*sample[1]:0;
  u.y=sample?strength*sample[2]:0;
  u.z=place?Math.max(0,Math.min(1,window.CityStreets?.shade||0)):0;
 }
 // One lens and one scene for the lifetime of the WebGL canvas. The three
 // axes of origin are expressed in the current floating buffer's units.
 // Changing origin is a change of basis, never a camera animation.
 let shared;
 function world(){
  if(!shared){
   const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(53,1,1,10000);
   scene.userData.continuous=true;
   shared={scene,camera,origin:new THREE.Vector3(),range:1,metres:1};
  }
  return shared;
 }
 function pose(view,aspect,local){
  const w=world(),eye=w.camera;
  const {h,azimuth:a,elevation:e}=view;
  const range=local?.range??h*6378137;
  const o=w.origin.set(local?.x||0,local?.y||0,local?.z||0);
  w.range=range;
  w.metres=h*6378137/range;
  const flat=range*Math.cos(e);
  eye.position.set(o.x+flat*Math.sin(a),o.y+range*Math.sin(e),o.z+flat*Math.cos(a));
  eye.lookAt(o);
  eye.aspect=aspect;
  eye.near=range*.012;
  // The regional horizon stays 54 km away even in the native lot units.
  eye.far=Math.max(54000/w.metres,range*12);
  eye.userData.territoryScale=1;
  eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
  return w;
 }
 // Only sampling density varies. A settlement occupies exactly the same
 // geographic footprint even if all its addresses fit inside one pixel.
 function parcelMetres(f){return 6378137*rad*f.unit;}
 function shadeLights(sun,sky,key,fill){
  const {x:warm,y:night,z:shade}=light.value;
  sun.intensity=key*(1+warm*.14-night*.917)*(1-shade*.78);
  sky.intensity=fill*(1-warm*.32-night*.78)*(1-shade*.28);
  sun.color.setRGB(1-.59*night,.86-.45*warm-.35*night,.71-.53*warm+.29*night);
  sky.color.setRGB(1-.5*night,.96-.11*warm-.32*night,.91+.09*night);
 }
 const shadeGLSL=`
  uniform vec3 mcLight;
  vec4 mcOutput(vec3 rgb){
   return vec4(rgb,1.);
  }
  vec3 mcTint(vec3 rgb){
   vec3 tint=vec3(1.)+vec3(.02,-.16,-.31)*mcLight.x-vec3(.78,.74,.60)*mcLight.y;
   return rgb*tint*(1.-.24*mcLight.z);
  }`;
 window.WorldCamera={navigation:create(),light,updateLight,world,pose,parcelMetres,shadeLights,shadeGLSL,create,local,absolute,landFrame,point,pin,pan,zoom,cosLat,screen,wrap};
})();
