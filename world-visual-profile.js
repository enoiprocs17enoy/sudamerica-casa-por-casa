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
 const environment=new Map();
 try{const saved=localStorage.getItem('mc.light');if(hours.includes(saved))hour=saved}catch{}
 function setHour(next){
  if(!hours.includes(next))return;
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
   mount();
  }
  // Keep the existing cached shadow direction. Switching hour never rebuilds geometry.
  const dawn=phase.value<0,night=phase.value>0;
  // The daytime environment map also lights the ground outside the blocks.
  // Cache only material references, then update reflections on hour changes.
  if(oldCity!==city||lastPhase!==phase.value){
   if(oldCity!==city){
    environment.clear();
    const add=mat=>{
     if(mat?.isMeshStandardMaterial)environment.set(mat,mat.userData.environmentIntensity??.22);
    };
    scene.traverse(o=>Array.isArray(o.material)?o.material.forEach(add):add(o.material));
    oldCity=city;
   }
   for(const [mat,intensity] of environment)mat.envMapIntensity=intensity*(night?.07:dawn?.66:1);
   lastPhase=phase.value;
  }
  sun.color.set(night?0xb5ccff:dawn?0xffaf70:lights.sun);
  sun.intensity=key*(night?.205:dawn?.94:1);
  sky.color.set(night?0x9caeff:dawn?0xffe6ec:lights.sky);
  sky.groundColor.set(night?0x8378a3:dawn?0xf9aa8b:lights.ground);
  sky.intensity=fill*(night?.42:dawn?.78:1);
  if(lights.bounce)lights.bounce.intensity=night?.067:dawn?.19:.28;
  if(lights.fog)scene.fog.color.set(night?0x232e50:dawn?0xffccad:lights.fog);
 }
 // Map the actual lamp bases once per build. One small shared texture for paving
 // and asphalt, irrespective of street count. No per-lamp scene lights.
 function streets(T,group,batches){
  let reach=16;
  for(const {tree,points} of batches.values())if(!tree)for(const {x,z} of points)
   reach=Math.max(reach,Math.abs(x)+10,Math.abs(z)+10);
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
   Object.assign(s.uniforms,{mcClock:phase,mcPool:pools,mcExtent:extent});
   const v='varying vec2 mcStreetPosition;\n';
   s.vertexShader=v+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmcStreetPosition=(modelMatrix*instanceMatrix*vec4(position,1.)).xz;');
   s.fragmentShader=v+'uniform sampler2D mcPool;uniform float mcExtent,mcClock;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\nif(mcClock!=0.){float q=texture2D(mcPool,mcStreetPosition/mcExtent+.5).r;totalEmissiveRadiance+=vec3(.62,.287,.085)*q*(mcClock>0.?1.:.34)*(.34+diffuseColor.rgb);}');
  };
 }
 function fixture(T,tree){
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  if(tree)return mat;
  mat.onBeforeCompile=s=>{
   s.uniforms.mcClock=phase;
   s.fragmentShader='uniform float mcClock;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(3.2,1.52,.47)*smoothstep(.72,.96,vColor.r)*(mcClock>0.?1.:mcClock<0.?.48:.045);');
  };
  return mat;
 }
 function clear(group){
  const map=group?.userData.mcPools;
  if(map&&map===pools.value)pools.value=null;
  map?.dispose();
  environment.clear();oldCity=null;
 }
 return {phase,apply,fixture,streets,paving,clear};
})();
