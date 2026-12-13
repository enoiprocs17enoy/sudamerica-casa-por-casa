/* Shared visual foundation for the actual game. No resident or save-state access. */
(()=>{'use strict';
const id='world-daylight-2';
function applyScene(T,scene){
 if(scene.userData.renderProfile)return false;
 const lights=[];scene.traverse(o=>{if(o.isLight)lights.push(o);});
 for(const light of lights)if(light.isHemisphereLight){light.color.set(0xe0efff);light.groundColor.set(0xffdebf);light.intensity=.94;}
 const sun=lights.find(o=>o.isDirectionalLight&&!o.userData.mundoBounce);
 if(sun){sun.color.set(0xffe8c5);sun.intensity=3.14;}
 if(!lights.some(o=>o.userData.mundoBounce)){
  const bounce=new T.DirectionalLight(0xe4edff,.28);bounce.position.set(35,18,-45);bounce.userData.mundoBounce=true;scene.add(bounce);
 }
 scene.userData.renderProfile={mundoProfileId:id,shadowRadius:3.0,romanShadowRadius:7.25,detailShadowRadius:2.5,detailShadows:false,romanNearShadows:true,romanDiffuseIntensity:1.04,romanDaylight:{sun:0xffd49d,sky:0xe9f1ff,ground:0xcaa783,exposure:1.06,sunOffsetX:155,sunHeight:205},outdoorEnvironment:true,surfaceContact:true,contactShading:false,romanSurfaceContact:true,contactRadius:.70,colourGrade:{vibrance:.12,warmth:.008}};
 return true;
}
window.MundoVisualProfile=Object.freeze({id,applyScene});
})();

/* One clock for the active game. The map and the model packs stay independent. */
;window.CityLight=(()=>{
 'use strict';
 const names={
  it:['Luce','Alba','Pomeriggio','Notte'],en:['Lighting','Dawn','Afternoon','Night'],
  es:['Luz','Amanecer','Tarde','Noche'],fr:['Éclairage','Aube','Après-midi','Nuit'],
  de:['Licht','Morgendämmerung','Nachmittag','Nacht'],pt:['Luz','Amanhecer','Tarde','Noite'],
  ar:['الإضاءة','الفجر','بعد الظهر','الليل'],id:['Pencahayaan','Fajar','Siang','Malam'],
  ja:['光','夜明け','午後','夜'],zh:['光照','黎明','下午','夜晚']
 };
 const hours=['dawn','day','night'],icons=['🌅','☀️','🌙'];
 const phase={value:0},pools={value:null},extent={value:1};
 let hour='day',control,lights,oldScene,oldCity,lastPhase;
 const halos=new WeakMap(),environment=new Map(),weights={value:{x:0,y:0}},wind={value:{x:0,y:0}};
 let fromX=0,fromY=0,started=-Infinity,motion;
 function tick(){
  const time=performance.now(),w=weights.value;
  const u=motion?.matches?1:Math.min(1,(time-started)/920),t=u*u*(3-2*u);
  w.x=fromX*(1-t)+(phase.value<0?t:0);
  w.y=fromY*(1-t)+(phase.value>0?t:0);
  const a=motion?.matches?0:time*.001;
  wind.value.x=.73*Math.sin(1.72*a)+.27*Math.sin(3*a);
  wind.value.y=.4*Math.sin(2.35*a);
 }
 try{const saved=localStorage.getItem('mc.light');if(hours.includes(saved))hour=saved}catch{}
 function setHour(next){
  if(!hours.includes(next))return;
  if(next!==hour&&control){
   fromX=weights.value.x;fromY=weights.value.y;started=performance.now();
  }
  hour=next;phase.value=hours.indexOf(hour)-1;
  if(control){
   control.value=hour;
   control.parentNode.firstChild.textContent=icons[phase.value+1];
   control.parentNode.title=control.selectedOptions[0].textContent;
  }
 }
 setHour(hour);
 function mount(){
  if(control)return;
  motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const box=document.createElement('label');
  box.id='mcLighting';box.dataset.i18nSkip='';
  box.append(document.createElement('span'));
  control=document.createElement('select');control.id='mcHour';
  box.append(control);
  function language(){
   const [label,...labels]=names[document.documentElement.lang.split('-')[0]]||names.it;
   control.setAttribute('aria-label',label);
   control.replaceChildren(...labels.map((v,i)=>new Option(icons[i]+' '+v,hours[i])));
   setHour(hour);
  }
  language();
  new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  control.onchange=()=>{
   setHour(control.value);
   try{localStorage.setItem('mc.light',hour)}catch{}
  };
  const style=document.createElement('style');
  style.textContent='#mcLighting{display:none}body.city-view #mcLighting{display:grid;place-items:center;position:absolute;z-index:805;inset-inline-end:max(12px,env(safe-area-inset-right));top:46%;width:44px;height:44px;border-radius:50%;background:#fffdf5;box-shadow:0 2px 6px #30233444;border:1px solid #392e3021;font-size:21px}#mcLighting:focus-within{outline:3px solid #7715ba}#mcLighting select{cursor:pointer;position:absolute;inset:0;width:100%;height:100%;opacity:0;font:16px system-ui} @media(min-width:721px){body.city-view #mcLighting{inset-inline-end:auto;inset-inline-start:18px}}';
  document.head.append(style);document.getElementById('threeLayer').parentNode.append(box);
 }
 function apply(scene,sun,sky,key,fill,city){
  if(!sky||!sun)return;
  if(oldScene!==scene){
   oldScene=scene;oldCity=null;lastPhase=null;
   lights={sun:sun.color.clone(),sky:sky.color.clone(),ground:sky.groundColor.clone(),fog:scene.fog?.color.clone(),bounce:scene.children.find(o=>o.userData.mundoBounce)};
   lights.temp=sun.color.clone();
   mount();
  }
  // Keep the existing cached shadow direction. Switching hour never rebuilds geometry.
  tick();
  const {x:dawn,y:night}=weights.value,day=1-dawn-night;
  const ambient=day+.68*dawn+.065*night;
  if(oldCity!==city||lastPhase!==ambient){
   if(oldCity!==city){
    environment.clear();
    const add=mat=>{
     if(mat?.isMeshStandardMaterial)environment.set(mat,mat.userData.environmentIntensity??.22);
    };
    scene.traverse(o=>Array.isArray(o.material)?o.material.forEach(add):add(o.material));
    oldCity=city;
   }
   for(const [mat,intensity] of environment)mat.envMapIntensity=intensity*ambient;
   lastPhase=ambient;
   if(halos.has(city))halos.get(city).visible=day<1;
   function tint(target,base,morning,dark){
    target.copy(base).multiplyScalar(day);
    if(dawn)target.add(lights.temp.setHex(morning).multiplyScalar(dawn));
    if(night)target.add(lights.temp.setHex(dark).multiplyScalar(night));
   }
   tint(sun.color,lights.sun,0xffaf70,0xb5ccff);
   tint(sky.color,lights.sky,0xffe6ec,0x9caeff);
   tint(sky.groundColor,lights.ground,0xf9aa8b,0x8378a3);
   if(lights.fog)tint(scene.fog.color,lights.fog,0xffccad,0x232e50);
  }
  sun.intensity=key*(day+.94*dawn+.205*night);
  sky.intensity=fill*(day+.78*dawn+.42*night);
  if(lights.bounce)lights.bounce.intensity=.28*day+.19*dawn+.067*night;
 }
 // Map the actual lamp bases once per build. One small shared texture for paving
 // and asphalt, irrespective of street count. No per-lamp scene lights.
 function streets(T,group,batches,top,style){
  const centers=[];
  const h=style==='disc'?3.59:style==='globe'?3.68:3.80;
  let reach=16;
  for(const {tree,points} of batches.values())if(!tree)for(const {x,z} of points)
   {reach=Math.max(reach,Math.abs(x)+10,Math.abs(z)+10);centers.push(x,top+h,z)}
  // One additive draw, occluded by real buildings. Never pick or cast shadows.
  if(centers.length){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(centers,3));
   const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{mcHour:weights},
    vertexShader:`varying float strength;
    void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     p.xyz-=normalize(p.xyz)*.34;
     gl_Position=projectionMatrix*p;
     float size=1200./max(1.,-p.z);
     gl_PointSize=clamp(size,1.,112.);
     strength=smoothstep(1.,7.,size);
    }`,
    fragmentShader:`uniform vec2 mcHour;varying float strength;
    void main(){
     vec2 v=gl_PointCoord-.5;
     float r=dot(v,v),f=max(0.,1.-4.*r);
     float a=strength*dot(mcHour,vec2(.38,1.))*f*f*(.17+.65*exp(-r*64.));
     gl_FragColor=vec4(1.,.53,.16,a);
    }`
   });
   const halo=new T.Points(geo,mat);
   halo.visible=false;halo.raycast=()=>{};halo.renderOrder=2;
   group.add(halo);halos.set(group,halo);
  }
  const size=reach>260?1024:512,scale=size/(2*reach);
  const c=document.createElement('canvas');c.width=c.height=size;
  const ctx=c.getContext('2d');ctx.fillStyle='black';ctx.fillRect(0,0,size,size);
  const stamp=document.createElement('canvas');stamp.width=stamp.height=64;
  const g=stamp.getContext('2d'),gradient=g.createRadialGradient(32,32,0,32,32,32);
  for(const [x,a] of [[0,1],[.22,.78],[.55,.29],[.85,.038],[1,0]])gradient.addColorStop(x,'rgba(255,255,255,'+a+')');
  g.fillStyle=gradient;g.fillRect(0,0,64,64);
  for(const {tree,points} of batches.values())if(!tree)for(const {x,z} of points)
   ctx.drawImage(stamp,(x+reach-7)*scale,(z+reach-7)*scale,14*scale,14*scale);
  const map=new T.CanvasTexture(c);map.flipY=false;
  group.userData.mcPools=map;pools.value=map;extent.value=2*reach;
 }
 function paving(mat){
  if(mat.userData.mcStreet)return;
  mat.userData.mcStreet=true;
  const compile=mat.onBeforeCompile,prior=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>prior+'-light1';
  mat.onBeforeCompile=function(s,r){
   compile.call(this,s,r);
   Object.assign(s.uniforms,{mcHour:weights,mcPool:pools,mcExtent:extent});
   const v='varying vec2 mcStreetPosition;\n';
   s.vertexShader=v+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmcStreetPosition=(modelMatrix*instanceMatrix*vec4(position,1.)).xz;');
   s.fragmentShader=v+'uniform sampler2D mcPool;uniform float mcExtent;uniform vec2 mcHour;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\nif(mcHour.x+mcHour.y>0.){float q=texture2D(mcPool,mcStreetPosition/mcExtent+.5).r;totalEmissiveRadiance+=vec3(.95,.49,.185)*q*dot(mcHour,vec2(.34,1.))*(.34+diffuseColor.rgb);}');
  };
 }
 function fixture(T,tree){
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  if(tree){
   mat.onBeforeCompile=s=>{
    s.uniforms.mcWind=wind;
    const v='varying vec3 mcLeaf;\n';
    s.vertexShader=v+'uniform vec2 mcWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float seed=fract(dot(instanceMatrix[3].xz,vec2(.031,.041)));
     mcLeaf=vec3(position.x+.43*position.y,position.z+.63*position.y,seed);
     transformed.xz+=mcWind*clamp(.015*(position.y-2.),0.,.077)*(.72+.28*seed);`);
    s.fragmentShader=v+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     if(diffuseColor.g>diffuseColor.r*1.14){
      vec2 uv=mcLeaf.xy*20.;
      float grain=fract(52.982*fract(dot(floor(uv),vec2(.06711,.00584))));
      float near=1.-smoothstep(.38,1.42,length(fwidth(uv)));
      diffuseColor.rgb*=1.+near*(grain-.5)*.81;
      if(mcLeaf.z>.83)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.56,.117),near*smoothstep(.92,.98,grain));
     }`);
   };
  }else mat.onBeforeCompile=s=>{
   s.uniforms.mcHour=weights;
   s.fragmentShader='uniform vec2 mcHour;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(4.,2.15,.68)*smoothstep(.72,.96,vColor.r)*(.045+dot(mcHour,vec2(.48,1.)));');
  };
  return mat;
 }
 function clear(group){
  const map=group?.userData.mcPools;
  if(map&&map===pools.value)pools.value=null;
  map?.dispose();
  environment.clear();oldCity=null;
 }
 return {phase,weights,apply,fixture,streets,paving,clear};
})();
