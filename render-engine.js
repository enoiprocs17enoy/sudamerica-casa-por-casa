/* Sudamérica Casa por Casa · Visual Engine 8.4
   Native-resolution physically based rendering, dynamically centered sun shadows,
   full-resolution colour and optional depth-aware contact illumination. */
(function(){
 'use strict';
 const target=new THREE.Vector3(),direction=new THREE.Vector3(),offset=new THREE.Vector3(-155,252,115);
 const shadowCenter=new THREE.Vector3(Infinity,0,Infinity);
 const guardedShadowMaps=new WeakSet();
 let sun=null,detailSun=null,lastShadow=-Infinity;
 const detailCenter=new THREE.Vector3(Infinity,0,Infinity);
 let detailRadius=0;
 let visualProfile={};
 let keyIntensity=0,lastDetailShadow=-Infinity,dynamicDetail=false;
 let contactPass=null;
 let shadowDirty=true,previousCity=null;
 const shadowInterval=1000/12;
 const frameTimes=new Float32Array(240);
 let frames=0,metrics=null;
 let maxRatio=1,lastFrame=0,averageFrame=16.7,slowFrames=0,fastFrames=0;
 function studioEnvironment(renderer){
  // Six tiny procedural sky faces provide soft reflections without an HDR
  // download, screen-space blur or a second render pass on every frame.
  const faces=[];
  for(let face=0;face<6;face++){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
   const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,64);
   if(face===2){gradient.addColorStop(0,'#c8e4fa');gradient.addColorStop(1,'#dceefa');}
   else if(face===3){gradient.addColorStop(0,'#b8bea1');gradient.addColorStop(1,'#d9c8a8');}
   else{gradient.addColorStop(0,'#acd9f4');gradient.addColorStop(.55,'#e9f3f8');gradient.addColorStop(1,'#c7c9ae');}
   ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
   if(face!==3){ctx.fillStyle='rgba(255,250,231,.72)';ctx.fillRect(6,13,43,12);}
   faces.push(canvas);
  }
  const cube=new THREE.CubeTexture(faces);cube.colorSpace=THREE.SRGBColorSpace;cube.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer),texture=pmrem.fromCubemap(cube);
  pmrem.dispose();cube.dispose();return texture;
 }
 function setup(scene,camera,renderer){
  if(!scene.userData.renderProfile&&window.MundoVisualProfile)window.MundoVisualProfile.applyScene(THREE,scene);
  visualProfile=scene.userData.renderProfile||{};
  if(renderer.domElement?.dataset)renderer.domElement.dataset.visualProfile=visualProfile.mundoProfileId||'explicit-study';
  renderer.useLegacyLights=false;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  // Render every crown at full detail into the cached shadow map, even when
  // its distant visible model uses fewer facets. Restore main-camera visibility.
  if(!guardedShadowMaps.has(renderer.shadowMap)){
   const shadowMap=renderer.shadowMap,drawShadows=shadowMap.render;
   guardedShadowMaps.add(shadowMap);
   shadowMap.render=function(...args){
    if(!shadowMap.enabled||(!shadowMap.autoUpdate&&!shadowMap.needsUpdate))return drawShadows.apply(this,args);
    const held=[];
    args[1].traverse(o=>{
     // The city-wide shadow cache must include shop fittings even if the
     // main camera opens on a panorama where those fittings are hidden.
     if(o.userData.shopDetailChunk&&o.castShadow&&!o.visible){held.push([o,false]);o.visible=true;}
     if(!o.isLOD||!o.userData.fullDetailShadow||o.levels.length<2)return;
     for(let i=0;i<o.levels.length;i++){const mesh=o.levels[i].object;held.push([mesh,mesh.visible]);mesh.visible=i===0;}
    });
    try{return drawShadows.apply(this,args);}finally{for(const [mesh,visible]of held)mesh.visible=visible;}
   };
  }

  maxRatio=Math.min(renderer.getPixelRatio(),1.5);
  renderer.setPixelRatio(maxRatio);
  // PCFSoft in r152 ignores shadow.radius; PCF applies the intended penumbra.
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  // A bright, soft mobile-game grade: the cached sun still defines form,
  // while ACES keeps pale stucco and clouds from clipping.
  renderer.toneMappingExposure=1.08;
  const environment=visualProfile.outdoorEnvironment&&renderer.capabilities.isWebGL2&&window.MundoRomanEnvironment?window.MundoRomanEnvironment.create(THREE,renderer):studioEnvironment(renderer);
  scene.environment=environment.texture;
  scene.userData.studioEnvironment=environment;
  const contactFactory=visualProfile.surfaceContact?window.CitySurfaceContactPass:window.CityContactPass;
  contactPass=contactFactory?.create(renderer,{linearBackground:Boolean(visualProfile.linearBackground),colourGrade:visualProfile.colourGrade})||null;
  // Native sun and parcel contact shadows remain the default. Screen-space
  // contact is opt-in while its distant sloping-surface artefacts are reviewed.
  contactPass?.setEnabled(visualProfile.contactShading===true);
  scene.traverse(function(o){
   if(o.isDirectionalLight&&!sun){
    sun=o;sun.castShadow=true;
    const shadowResolution=Math.min(4096,renderer.capabilities?.maxTextureSize||4096);
    sun.shadow.mapSize.set(shadowResolution,shadowResolution);
    const c=sun.shadow.camera;
    c.left=-114;c.right=114;c.top=210;c.bottom=-114;c.near=1;c.far=750;
    c.updateProjectionMatrix();
    sun.shadow.bias=-0.00014;sun.shadow.normalBias=.022;
    sun.shadow.radius=visualProfile.shadowRadius??1.65;
   }
  });
  if(sun)sun.shadow.autoUpdate=false;
  if(sun)keyIntensity=sun.intensity;
  if(sun&&visualProfile.detailShadows!==false){
   // Keep the same total direct light. A second, tightly framed cache supplies
   // doorstep/eave shadows that a city-wide 4096 map cannot resolve.
   const keyIntensity=sun.intensity;sun.intensity=keyIntensity*.64;
   sun.shadow.autoUpdate=false;
   detailSun=new THREE.DirectionalLight(sun.color,keyIntensity*.36);
   detailSun.castShadow=true;detailSun.shadow.autoUpdate=false;
   detailSun.shadow.mapSize.set(2048,2048);detailSun.shadow.radius=visualProfile.detailShadowRadius??2.5;
   scene.add(detailSun,detailSun.target);
  }
 }

 function fitCityShadows(bounds){
  target.set((bounds.minX+bounds.maxX)/2,0,(bounds.minZ+bounds.maxZ)/2);
  const length=Math.hypot(offset.x,offset.y,offset.z),horizontal=Math.hypot(offset.x,offset.z);
  const bx=offset.x/length,by=offset.y/length,bz=offset.z/length;
  const rx=offset.z/horizontal,rz=-offset.x/horizontal;
  const ux=-by*offset.x/horizontal,uy=horizontal/length,uz=-by*offset.z/horizontal;
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity,minDepth=Infinity,maxDepth=-Infinity;
  for(const x of [bounds.minX,bounds.maxX])for(const y of [0,bounds.maxY])for(const z of [bounds.minZ,bounds.maxZ]){
   const dx=x-target.x,dz=z-target.z;
   const u=dx*rx+dz*rz,v=dx*ux+y*uy+dz*uz,depth=dx*bx+y*by+dz*bz;
   left=Math.min(left,u);right=Math.max(right,u);bottom=Math.min(bottom,v);top=Math.max(top,v);
   minDepth=Math.min(minDepth,depth);maxDepth=Math.max(maxDepth,depth);
  }
  const distance=Math.max(400,maxDepth+100);
  sun.target.position.copy(target);
  sun.position.set(target.x+bx*distance,by*distance,target.z+bz*distance);
  const c=sun.shadow.camera;
  c.left=left-22;c.right=right+22;c.bottom=bottom-22;c.top=top+22;
  c.near=Math.max(1,distance-maxDepth-50);c.far=distance-minDepth+70;
  const texel=Math.max((c.right-c.left)/sun.shadow.mapSize.x,(c.top-c.bottom)/sun.shadow.mapSize.y);
  sun.shadow.normalBias=Math.min(.65,Math.max(.035,texel*.65));
  sun.shadow.bias=-Math.max(.00014,texel*.35/Math.max(1,c.far-c.near));
  c.updateProjectionMatrix();sun.target.updateMatrixWorld();
 }
 function render(scene,camera,renderer,frameInterval=16){
  const city=scene.children.find(child=>child.name==='city-geometry');
  if(city!==previousCity){
   shadowDirty=true;previousCity=city;detailCenter.set(Infinity,0,Infinity);
   city?.traverse(object=>{
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
     if(material?.isMeshStandardMaterial)material.envMapIntensity=material.userData.environmentIntensity??.22;
    }
   });
  }
  const now=performance.now();
  if(sun&&visualProfile.romanNearShadows){
   const roman=Boolean(city?.userData.romanHomes);
   if(roman&&!detailSun){
    dynamicDetail=true;detailSun=new THREE.DirectionalLight(sun.color,0);
    detailSun.castShadow=true;detailSun.shadow.autoUpdate=false;
    detailSun.shadow.mapSize.set(1024,1024);detailSun.shadow.radius=1.6;
    scene.add(detailSun,detailSun.target);detailCenter.set(Infinity,0,Infinity);
   }
   if(dynamicDetail){const blend=roman?1-THREE.MathUtils.smoothstep(camera.position.y,100,220):0;detailSun.intensity=keyIntensity*.36*blend;sun.intensity=keyIntensity-detailSun.intensity;}
  }
  const elapsed=lastFrame?now-lastFrame:0;
  lastFrame=now;
  if(document.hidden||elapsed>=1000){
   slowFrames=0;
   fastFrames=0;
  }else if(elapsed>0){
   frameTimes[frames++%frameTimes.length]=elapsed;
   const sample=Math.min(elapsed,180)*16/Math.max(16,frameInterval);
   averageFrame+=(sample-averageFrame)*.06;
   slowFrames=sample>27?slowFrames+1:0;
   fastFrames=sample<24?fastFrames+1:0;
   const ratio=renderer.getPixelRatio();
   if(slowFrames>=30&&averageFrame>27){
    const next=Math.max(Math.min(.78,maxRatio),ratio-.15);
    if(next!==ratio)renderer.setPixelRatio(next);
    slowFrames=0;
   }else if(fastFrames>=120&&averageFrame<23){
    // Recover clarity after loading once the scene has sustained headroom;
    // requiring sub-18ms forever stranded stable 20–22ms scenes at low resolution.
    const next=Math.min(maxRatio,ratio+.10);
    if(next!==ratio)renderer.setPixelRatio(next);
    fastFrames=0;
   }
  }

  const cityBounds=city?.userData?.cityShadowBounds;
  if(sun&&cityBounds&&shadowDirty){
   fitCityShadows(cityBounds);
   renderer.shadowMap.needsUpdate=true;
   sun.shadow.needsUpdate=true;
   shadowDirty=false;lastShadow=now;
  }
  if(sun&&!cityBounds&&(shadowDirty||now-lastShadow>=shadowInterval)){

   camera.getWorldDirection(direction);
   const depth=Math.min(350,camera.position.y/Math.max(.15,-direction.y));
   target.copy(camera.position).addScaledVector(direction,depth);
   target.y=0;
   if(shadowDirty||shadowCenter.distanceToSquared(target)>=4||(!city&&now-lastShadow>=500)){
    shadowCenter.copy(target);
    sun.target.position.copy(target);
    sun.position.copy(target).add(offset);
    sun.target.updateMatrixWorld();
    renderer.shadowMap.needsUpdate=true;
    sun.shadow.needsUpdate=true;
    lastShadow=now;
    shadowDirty=false;
   }
  }
  if(city&&detailSun&&(!dynamicDetail||detailSun.intensity>0||!detailSun.shadow.map)){
   camera.getWorldDirection(direction);
   const viewDepth=Math.min(240,camera.position.y/Math.max(.15,-direction.y));
   target.copy(camera.position).addScaledVector(direction,viewDepth);target.y=0;
   const radius=dynamicDetail?64:camera.position.y<100?96:180;
   if((!dynamicDetail||now-lastDetailShadow>=150||!detailSun.shadow.map)&&(detailCenter.distanceToSquared(target)>16||detailRadius!==radius||shadowDirty)){
    detailCenter.copy(target);detailRadius=radius;
    detailSun.target.position.copy(target);detailSun.position.copy(target).add(offset);
    detailSun.target.updateMatrixWorld();
    const c=detailSun.shadow.camera;
    c.left=c.bottom=-radius;c.right=c.top=radius;c.near=1;c.far=750;
    c.updateProjectionMatrix();
    detailSun.shadow.bias=-.00012;detailSun.shadow.normalBias=.025;
    detailSun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
    lastDetailShadow=now;
   }
  }
  if(city)window.WorldForest?.updateView?.(city,camera);
  let rendered;
  try{if(city&&camera.position.y<450)rendered=contactPass?.render(scene,camera);}catch(error){
   // A device without a usable depth framebuffer keeps the original renderer.
   contactPass?.setEnabled(false);console.warn('Contact shading unavailable; using native rendering.',error);
  }
  if(!rendered){renderer.setRenderTarget(null);renderer.render(scene,camera);}
  const {calls,triangles}=rendered||renderer.info.render;
  metrics={calls,triangles,pixelRatio:renderer.getPixelRatio(),contactShading:Boolean(rendered)};
  if(renderer.domElement?.dataset&&frames%60===0)renderer.domElement.dataset.renderStats=JSON.stringify(performanceSnapshot());
 }
 function performanceSnapshot(){
  const samples=Math.min(frames,frameTimes.length);
  if(!samples||!metrics)return null;
  const values=frameTimes.slice(0,samples).sort();
  return {...metrics,samples,medianFrameMs:values[Math.floor((samples-1)*.5)],
   p95FrameMs:values[Math.ceil(samples*.95)-1]};
 }
 window.SudamericaRender8={setup,render,resize:function(){},performanceSnapshot,
  invalidateShadows(){shadowDirty=true;},
  getContactState(){return {available:Boolean(contactPass)&&contactPass.available!==false,enabled:Boolean(contactPass?.enabled)};},
  setContactShading(value){contactPass?.setEnabled(value);}};
})();
