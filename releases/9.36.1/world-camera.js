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
  return {x:wrap(view.lng-f.lng)/f.east,z:(f.lat-view.lat)/f.unit,distance:view.h/(rad*f.unit)};
 }
 function absolute(view,f,x,z,distance){
  view.lat=clamp(f.lat-z*f.unit);view.lng=wrap(f.lng+x*f.east);view.h=distance*f.unit*rad;
  return view;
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
 window.WorldCamera={create,local,absolute,point,pin,pan,zoom,cosLat,screen,wrap};
})();
