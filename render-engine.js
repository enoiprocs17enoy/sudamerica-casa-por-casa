/* Sudamérica Casa por Casa · Visual Engine 8.4
   Native-resolution physically based rendering, dynamically centered sun shadows,
   full-resolution colour and optional depth-aware contact illumination. */
(function(){
 'use strict';
 const target=new THREE.Vector3(),direction=new THREE.Vector3(),offset=new THREE.Vector3(-155,252,115);
 const shadowCenter=new THREE.Vector3(Infinity,0,Infinity);
 const guardedShadowMaps=new WeakSet();
 const mobileContactView=window.matchMedia?.('(pointer: coarse), (max-width: 720px), (max-height: 480px)');
 let romanShadowTrimCandidateTriangles=0;
 let sun=null,detailSun=null,lastShadow=-Infinity;
 const detailCenter=new THREE.Vector3(Infinity,0,Infinity);
 const shadowRight=new THREE.Vector3(),shadowUp=new THREE.Vector3();
 let detailRadius=0;
 let visualProfile={};
 let keyIntensity=0,lastDetailShadow=-Infinity,dynamicDetail=false;
 let contactPass=null;
 let hemisphere=null,defaultDiffuseIntensity=0,baseDaylight=null,appliedDaylight=null;
 let shadowDirty=true,previousCity=null;
 const shadowInterval=1000/12;
 const frameTimes=new Float32Array(240);
 let frames=0,metrics=null,cityShadowRefreshes=0,detailShadowRefreshes=0;
 let maxRatio=1,lastFrame=0,averageFrame=16.7,slowFrames=0,fastFrames=0;
 document.addEventListener?.('visibilitychange',()=>{
  lastFrame=0;
 });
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
  hemisphere=null;
  scene.traverse(light=>{if(light.isHemisphereLight&&!hemisphere)hemisphere=light;});
  defaultDiffuseIntensity=hemisphere?.intensity??0;
  if(renderer.domElement?.dataset)renderer.domElement.dataset.visualProfile=visualProfile.mundoProfileId||'explicit-study';
  renderer.useLegacyLights=false;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  // Select crown detail for the shadow pass independently of the visible LOD.
  if(!guardedShadowMaps.has(renderer.shadowMap)){
   const shadowMap=renderer.shadowMap,drawShadows=shadowMap.render;
   guardedShadowMaps.add(shadowMap);
   shadowMap.render=function(lights,scene,camera){
    if(!shadowMap.enabled||(!shadowMap.autoUpdate&&!shadowMap.needsUpdate))return drawShadows.call(this,lights,scene,camera);
    const roman=!scene.userData.continuous&&Boolean(previousCity?.userData.romanHomes);
    const rendererShadowMap=this;
    function draw(selected,compact){
     const held=[],localCasters=[],changedGeometry=[];
     const root=scene.userData.shadowOnly||scene;
     root.traverse(o=>{
      if(compact&&o.userData.romanLocalCaster&&o.castShadow){
       o.castShadow=false;localCasters.push(o);
      }else if(compact&&o.castShadow&&o.romanBroadShadowGeometry&&o.geometry!==o.romanBroadShadowGeometry){
       changedGeometry.push([o,o.geometry]);
       o.geometry=o.romanBroadShadowGeometry;
      }
      // Shop fittings are normally hidden in the main panorama.
      if(o.userData.shopDetailChunk&&o.castShadow&&!o.visible){held.push([o,false]);o.visible=true;}
      if(!o.isLOD||!o.userData.fullDetailShadow||o.levels.length<2)return;
      for(let i=0;i<o.levels.length;i++){
       const mesh=o.levels[i].object;
       held.push([mesh,mesh.visible]);mesh.visible=i===(compact?1:0);
      }
     });
     if(compact)romanShadowTrimCandidateTriangles=localCasters.reduce((sum,o)=>
       sum+(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1),0);
     const review=roman?window.ReviewPerformance:null;
     const started=review?performance.now():0;
     const visible=root.visible;
     try{
      // The exact same sector casts into the same depth cache just
      // outside street range. It never joins the colour pass or picking.
      if(root!==scene){root.visible=true;root.updateMatrixWorld(true);}
      drawShadows.call(rendererShadowMap,selected,root,camera);
     }finally{
      root.visible=visible;
      const elapsed=review?performance.now()-started:0;
      for(const [mesh,visible]of held)mesh.visible=visible;
      for(const mesh of localCasters)mesh.castShadow=true;
      for(const [mesh,geometry] of changedGeometry)mesh.geometry=geometry;
      if(review)review.recordStage(compact?'Ombre panoramiche Roma':'Ombre locali Roma',elapsed);
     }
    }
    const updates=light=>lights.includes(light)&&(light.shadow.autoUpdate||light.shadow.needsUpdate||!light.shadow.map);
    if(roman&&sun&&updates(sun)){
     const near=detailSun&&updates(detailSun);
     draw(near?lights.filter(light=>light!==detailSun):lights,true);
     if(near){
      shadowMap.needsUpdate=true;
      draw([detailSun],false);
     }
    }else if(previousCity?.cityModels?.sunPass){
     previousCity.cityModels.sunPass(()=>draw(lights,false));
    }else draw(lights,false);
   };
  }

  maxRatio=Math.min(renderer.getPixelRatio(),1.5);
  if(renderer.getPixelRatio()!==maxRatio)renderer.setPixelRatio(maxRatio);
  // PCFSoft in r152 ignores shadow.radius; PCF applies the intended penumbra.
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  // A bright, soft mobile-game grade: the cached sun still defines form,
  // while ACES keeps pale stucco and clouds from clipping.
  renderer.toneMappingExposure=1.08;
  const environment=visualProfile.outdoorEnvironment&&renderer.capabilities.isWebGL2&&window.MundoRomanEnvironment?window.MundoRomanEnvironment.create(THREE,renderer):studioEnvironment(renderer);
  scene.environment=environment.texture;
  scene.userData.studioEnvironment=environment;
  const contactFactory=visualProfile.surfaceContact?window.CitySurfaceContactPass:window.CityContactPass;
   contactPass=contactFactory?.create(renderer,{linearBackground:Boolean(visualProfile.linearBackground),
   colourGrade:visualProfile.colourGrade,radius:visualProfile.contactRadius,minimumDepthBits:visualProfile.romanSurfaceContact?24:undefined})||null;
  // Native sun and parcel contact shadows remain the default. Screen-space
  // contact is opt-in while its distant sloping-surface artefacts are reviewed.
  contactPass?.setEnabled(visualProfile.contactShading===true);
  scene.traverse(function(o){
   if(o.isDirectionalLight&&!sun){
    sun=o;sun.castShadow=true;
    const shadowResolution=sunResolution(renderer,false);
    sun.shadow.mapSize.set(shadowResolution,shadowResolution);
    const c=sun.shadow.camera;
    c.left=-114;c.right=114;c.top=210;c.bottom=-114;c.near=1;c.far=750;
    c.updateProjectionMatrix();
    sun.shadow.bias=-0.00014;sun.shadow.normalBias=.022;
    sun.shadow.radius=visualProfile.shadowRadius??1.65;
   }
  });
  if(sun)sun.shadow.autoUpdate=false;
  appliedDaylight=null;
  baseDaylight={sun:sun?.color.clone(),sky:hemisphere?.color.clone(),
   ground:hemisphere?.groundColor.clone(),exposure:renderer.toneMappingExposure};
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

 // Street vertices and their bounds are in sector coordinates. A coastal
 // grid can turn relative to north, and the floating origin can move even
 // when the sun and every caster are stationary in that grid.
 const shadowFrame=new THREE.Matrix4(),corner=new THREE.Vector3();
 const relativeSun=new THREE.Vector3(),relativeAim=new THREE.Vector3(),regionalSun=new THREE.Vector3();
 let sunMoved=false;
 function trackCityShadows(frame){
  const m=frame.elements,old=shadowFrame.elements;
  // Only translation preserves the light direction and texel scale.
  for(let i=0;i<12;i++){
   if(Math.abs(m[i]-old[i])>1e-9){shadowDirty=true;return;}
  }
  if(!sunMoved&&m[12]===old[12]&&m[13]===old[13]&&m[14]===old[14])return;
  sunMoved=false;
  shadowFrame.copy(frame);
  // Move the existing projection with the sector, including terrain lift.
  // Use absolute offsets so long drags cannot accumulate rounding errors.
  sun.position.setFromMatrixPosition(frame).add(relativeSun);
  sun.target.position.setFromMatrixPosition(frame).add(relativeAim);
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
 }
 function fitCityShadows(bounds,frame){
  target.set((bounds.minX+bounds.maxX)/2,0,(bounds.minZ+bounds.maxZ)/2);
  if(frame)target.applyMatrix4(frame);
  const length=Math.hypot(offset.x,offset.y,offset.z),horizontal=Math.hypot(offset.x,offset.z);
  const bx=offset.x/length,by=offset.y/length,bz=offset.z/length;
  const rx=offset.z/horizontal,rz=-offset.x/horizontal;
  const ux=-by*offset.x/horizontal,uy=horizontal/length,uz=-by*offset.z/horizontal;
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity,minDepth=Infinity,maxDepth=-Infinity;
  for(const x of [bounds.minX,bounds.maxX])for(const y of [0,bounds.maxY])for(const z of [bounds.minZ,bounds.maxZ]){
   corner.set(x,y,z);
   if(frame)corner.applyMatrix4(frame);
   const {x:dx,y:dy,z:dz}=corner.sub(target);
   const u=dx*rx+dz*rz,v=dx*ux+dy*uy+dz*uz,depth=dx*bx+dy*by+dz*bz;
   left=Math.min(left,u);right=Math.max(right,u);bottom=Math.min(bottom,v);top=Math.max(top,v);
   minDepth=Math.min(minDepth,depth);maxDepth=Math.max(maxDepth,depth);
  }
  const distance=Math.max(400,maxDepth+100);
  sun.target.position.copy(target);
  sun.position.set(target.x+bx*distance,target.y+by*distance,target.z+bz*distance);
  if(frame){
   sunMoved=false;
   shadowFrame.copy(frame);
   corner.setFromMatrixPosition(frame);
   relativeSun.copy(sun.position).sub(corner);
   relativeAim.copy(target).sub(corner);
  }
  const c=sun.shadow.camera;
  c.left=left-22;c.right=right+22;c.bottom=bottom-22;c.top=top+22;
  c.near=Math.max(1,distance-maxDepth-50);c.far=distance-minDepth+70;
  const texel=Math.max((c.right-c.left)/sun.shadow.mapSize.x,(c.top-c.bottom)/sun.shadow.mapSize.y);
  sun.shadow.normalBias=Math.min(.65,Math.max(.035,texel*1.12));
  sun.shadow.bias=-Math.max(.00014,texel*.35/Math.max(1,c.far-c.near));
  c.updateProjectionMatrix();sun.target.updateMatrixWorld();
 }
 // Only the broad city map is smaller on memory-constrained touch
 // screens. The local light, contact shadows and filtering stay intact.
 function sunResolution(renderer,compactRome){
  const compactMobile=renderer.capabilities?.isWebGL2&&window.WorldStream?.enabled&&
   window.WorldLod?.constrained&&window.matchMedia?.('(pointer:coarse)').matches;
  return Math.min(compactMobile?1536:compactRome?3072:4096,renderer.capabilities?.maxTextureSize||4096);
 }
 let previewSun,previewSky;
 function render(scene,camera,renderer,frameInterval=16){
  // A frame without street meshes has no shadow casters to update. Do not
  // bind the previous district's weather, lamps or cached shadow maps.
  const shadowOnly=scene.userData.shadowOnly;
  if(scene.userData.continuous&&!scene.userData.shadowSource&&!shadowOnly){
   if(scene.userData.weatherStation&&window.CityLight){
    CityLight.apply(scene,sun,hemisphere,keyIntensity,defaultDiffuseIntensity,null);
    if(sun){
     CityLight.shadows(null,offset,performance.now());
     // Keep faces lit from the same direction even on first approach.
     sun.position.copy(sun.target.position).add(offset);
     sunMoved=true;
    }
    renderer.shadowMap.needsUpdate=false;renderer.render(scene,camera);return;
   }
   const key=sun?.intensity,fill=hemisphere?.intensity;
   if(sun&&hemisphere){
    previewSun??=new THREE.Color();previewSky??=new THREE.Color();
    previewSun.copy(sun.color);previewSky.copy(hemisphere.color);
    WorldCamera.shadeLights(sun,hemisphere,keyIntensity,defaultDiffuseIntensity);
    // Outside local weather coverage the nearest roofs still need the
    // current geographic light, never the last visited city's bearing.
    if(window.WorldLod?.sun&&window.CityLight?.sunVector&&WorldCamera.navigation.h<.012){
     CityLight.sunVector(WorldCamera.navigation,regionalSun);
     if(WorldCamera.light.value.y>.97)regionalSun.set(-.6,.48,-.79);
     else regionalSun.set(regionalSun.x,Math.max(.32,regionalSun.z),-regionalSun.y);
     WorldLod.sun.value=regionalSun;
     sun.position.copy(sun.target.position).addScaledVector(regionalSun,252);
     sunMoved=true;
    }
   }
   renderer.shadowMap.needsUpdate=false;
   try{renderer.render(scene,camera);}
   finally{
    if(sun&&hemisphere){
     sun.intensity=key;hemisphere.intensity=fill;
     sun.color.copy(previewSun);hemisphere.color.copy(previewSky);
    }
   }
   return;
  }
  const city=scene.userData.shadowSource||shadowOnly||scene.children.find(child=>child.visible&&child.name==='city-geometry');
  if(city!==previousCity){
   shadowDirty=true;previousCity=city;detailCenter.set(Infinity,0,Infinity);
   city?.traverse(object=>{
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
     if(material?.isMeshStandardMaterial)material.envMapIntensity=material.userData.environmentIntensity??.22;
    }
   });
  }
  const now=performance.now();
  const roman=!scene.userData.continuous&&Boolean(city?.userData.romanHomes);
  const daylight=roman?visualProfile.romanDaylight:null;
  offset.set(daylight?.sunOffsetX??-155,daylight?.sunHeight??252,115);
  if(sun&&visualProfile.romanShadowRadius!==undefined){
   sun.shadow.radius=roman?visualProfile.romanShadowRadius:visualProfile.shadowRadius??1.65;
  }
  const tones=roman?visualProfile.romanDaylight:baseDaylight;
  if(visualProfile.romanDaylight&&tones&&tones!==appliedDaylight){
   if(sun&&tones.sun!==undefined)sun.color.set(tones.sun);
   if(detailSun&&tones.sun!==undefined)detailSun.color.set(tones.sun);
   if(hemisphere){
    hemisphere.color.set(tones.sky);
    hemisphere.groundColor.set(tones.ground);
   }
   renderer.toneMappingExposure=tones.exposure;
   appliedDaylight=tones;
  }
  if(hemisphere&&visualProfile.romanDiffuseIntensity!==undefined){
   hemisphere.intensity=roman?visualProfile.romanDiffuseIntensity:defaultDiffuseIntensity;
  }
  const hadLocalShadow=dynamicDetail&&detailSun.visible;
  if(sun&&visualProfile.romanNearShadows){
   // End the local pass before the default 203 m arrival view, where its
   // contribution would be negligible. Preserve the existing close lighting.
   const height=camera.position.y;
   const blend=roman?(1-THREE.MathUtils.smoothstep(height,100,220))*
    (1-THREE.MathUtils.smoothstep(height,175,200)):0;
   if(blend>0&&!detailSun){
    dynamicDetail=true;detailSun=new THREE.DirectionalLight(sun.color,0);
    detailSun.castShadow=true;detailSun.shadow.autoUpdate=false;
    detailSun.shadow.mapSize.set(1024,1024);detailSun.shadow.radius=1.6;
    scene.add(detailSun,detailSun.target);detailCenter.set(Infinity,0,Infinity);
   }
   if(dynamicDetail){
    // Three still binds and samples shadows from visible lights at intensity zero.
    detailSun.visible=blend>0;
    detailSun.intensity=keyIntensity*.36*blend;
    sun.intensity=keyIntensity-detailSun.intensity;
   }
  }
  if(!roman&&window.CityLight){
   window.CityLight.apply(scene,sun,hemisphere,keyIntensity,defaultDiffuseIntensity,shadowOnly?null:city);
   if(city&&window.CityLight.shadows(city,offset,performance.now()))shadowDirty=true;
  }
  const elapsed=lastFrame?now-lastFrame:0;
  lastFrame=now;
  // Keep visible stalls in the diagnostic window. The resolution controller
  // still ignores long gaps so a slow frame cannot blur the scene.
  if(roman&&!document.hidden&&elapsed>=1000)frameTimes[frames++%frameTimes.length]=elapsed;
  if(document.hidden||elapsed>=1000){
   slowFrames=0;
   fastFrames=0;
  }else if(elapsed>0){
   frameTimes[frames++%frameTimes.length]=elapsed;
   // During a gesture WorldStream already owns the drawing buffer. A
   // second resize clears the frame and can increase load on slow phones.
   if(scene.userData.continuous&&window.WorldStream?.moving){
    slowFrames=fastFrames=0;
   }else{
    const sample=Math.min(elapsed,180)*16/Math.max(16,frameInterval);
    averageFrame+=(sample-averageFrame)*.06;
    slowFrames=sample>27?slowFrames+1:0;
    fastFrames=sample<24?fastFrames+1:0;
    const ratio=renderer.getPixelRatio();
    if(slowFrames>=30&&averageFrame>27){
     const next=Math.max(Math.min(.78,maxRatio),ratio-.15);
     if(next<ratio)renderer.setPixelRatio(next);
     slowFrames=0;
    }else if(fastFrames>=(frameInterval>=40?42:120)&&averageFrame<23){
     // Recover clarity after loading once the scene has sustained headroom;
     // requiring sub-18ms forever stranded stable 20–22ms scenes at low resolution.
     const next=frameInterval>=40?maxRatio:Math.min(maxRatio,ratio+.10);
     if(next>ratio)renderer.setPixelRatio(next);
     fastFrames=0;
    }
   }
  }

  // At extreme zoom render only the regional layer. Preserve the cached
  // street shadow maps and the normal camera mask for picking and zoom-in.
  if(city?.regionalView){
   const mask=camera.layers.mask,shadows=renderer.shadowMap;
   const auto=shadows.autoUpdate,dirty=shadows.needsUpdate;
   try{
    camera.layers.set(29);
    shadows.autoUpdate=shadows.needsUpdate=false;
    renderer.setRenderTarget(null);renderer.render(scene,camera);
   }finally{
    camera.layers.mask=mask;
    shadows.autoUpdate=auto;shadows.needsUpdate=dirty;
   }
   const {calls,triangles}=renderer.info.render;
   metrics={calls,triangles,pixelRatio:renderer.getPixelRatio(),contactShading:false};
   return;
  }
  const cityBounds=city?.userData?.cityShadowBounds;
  // WorldProps.position() has committed the sector matrix for this frame.
  // The scene is its direct parent. matrixWorld can still be one draw old.
  const sectorFrame=scene.userData.continuous&&cityBounds?city.matrix:null;
  if(sun&&sectorFrame&&!shadowDirty)trackCityShadows(sectorFrame);
  const needsShadowRefresh=shadowDirty;
  if(sun&&cityBounds&&shadowDirty){
   // Budget the broad map independently from the close-range light on small
   // viewports. Refit the bias after resizing and keep local contact resolution.
   const compactRome=roman&&renderer.capabilities.isWebGL2&&
    window.matchMedia?.('(max-width:720px), (max-height:480px)').matches;
   const mapSize=sunResolution(renderer,compactRome);
   if(sun.shadow.mapSize.x!==mapSize){
    sun.shadow.mapSize.set(mapSize,mapSize);
    sun.shadow.map?.setSize(mapSize,mapSize);
   }
   cityBounds.maxY=Math.max(cityBounds.maxY,city.userData.solarHeight||0);
   fitCityShadows(cityBounds,sectorFrame);
   renderer.shadowMap.needsUpdate=true;
   sun.shadow.needsUpdate=true;
   shadowDirty=false;lastShadow=now;cityShadowRefreshes++;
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
    lastShadow=now;cityShadowRefreshes++;
    shadowDirty=false;
   }
  }
  if(city&&detailSun&&(!dynamicDetail||detailSun.intensity>0||!detailSun.shadow.map)){
   camera.getWorldDirection(direction);
   const viewDepth=Math.min(240,camera.position.y/Math.max(.15,-direction.y));
   target.copy(camera.position).addScaledVector(direction,viewDepth);target.y=0;
   const radius=dynamicDetail?64:camera.position.y<100?96:180;
   // Retain a stable map during small orbit movements. The 64 m half-span
   // leaves a margin for the receiver even when the cached centre lags.
   const movement=dynamicDetail?12:4;
   const centerDistance=detailCenter.distanceToSquared(target);
   // A large camera jump can leave the old map outside the new view.
   const jumped=dynamicDetail&&centerDistance>(radius/2)**2;
   const returnedToNewView=dynamicDetail&&!hadLocalShadow&&centerDistance>movement*movement;
   if(needsShadowRefresh||!detailSun.shadow.map||jumped||returnedToNewView||
      ((!dynamicDetail||now-lastDetailShadow>=275)&&
       (centerDistance>movement*movement||detailRadius!==radius))){
    detailCenter.copy(target);detailRadius=radius;
    if(dynamicDetail){
     // Keep the local shadow image on a stable light-space texel grid.
     shadowRight.set(offset.z,0,-offset.x).normalize();
     shadowUp.crossVectors(offset,shadowRight).normalize();
     const texel=2*radius/detailSun.shadow.mapSize.x;
     const x=target.dot(shadowRight),y=target.dot(shadowUp);
     target.addScaledVector(shadowRight,Math.round(x/texel)*texel-x);
     target.addScaledVector(shadowUp,Math.round(y/texel)*texel-y);
    }
    detailSun.target.position.copy(target);detailSun.position.copy(target).add(offset);
    detailSun.target.updateMatrixWorld();
    const c=detailSun.shadow.camera;
    c.left=c.bottom=-radius;c.right=c.top=radius;c.near=1;c.far=750;
    c.updateProjectionMatrix();
    detailSun.shadow.bias=-.00012;detailSun.shadow.normalBias=.025;
    detailSun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
    lastDetailShadow=now;detailShadowRefreshes++;
   }
  }
  if(city&&!shadowOnly)window.WorldForest?.updateView?.(city,camera);
  if(!shadowOnly||renderer.shadowMap.needsUpdate)city?.updateViewBatches?.(camera,renderer.shadowMap.needsUpdate||renderer.shadowMap.autoUpdate);
  // Match the approved study pass only for native Roma close views.
  // The world panorama and other cities retain the native fast path.
  if(visualProfile.romanSurfaceContact)contactPass?.setEnabled(roman&&!mobileContactView?.matches&&camera.position.y<220);
  let rendered;
  try{if(city&&!shadowOnly&&camera.position.y<450)rendered=contactPass?.render(scene,camera,roman&&needsShadowRefresh?window.ReviewPerformance:null);}catch(error){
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
  return {...metrics,samples,cityShadowRefreshes,detailShadowRefreshes,romanShadowTrimCandidateTriangles,medianFrameMs:values[Math.floor((samples-1)*.5)],
   p95FrameMs:values[Math.ceil(samples*.95)-1]};
 }
 window.SudamericaRender8={setup,render,resize:function(){},performanceSnapshot,
  lastDrawCounts(){return metrics?{calls:metrics.calls,triangles:metrics.triangles}:null;},
  invalidateShadows(){shadowDirty=true;},
  getContactState(){return {available:Boolean(contactPass)&&contactPass.available!==false,enabled:Boolean(contactPass?.enabled)};},
  setContactShading(value){contactPass?.setEnabled(value);}};
})();
