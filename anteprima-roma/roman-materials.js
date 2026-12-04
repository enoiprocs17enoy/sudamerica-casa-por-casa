/* Shared Roman surface finish. Keeps tint, batching, maps and material ownership. */
(()=>{'use strict';
const roles=new Set(['plaster','stone','clay','wood','fabric','glass']);
function finish(material,role,options={}){
 if(!roles.has(role)||material.userData.romanFinish)return material;
 // Existing world materials already carry authored colour/normal textures.
 // Do not pay for a second procedural grain over those maps.
 if(role!=='glass'&&material.map)return material;
 const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey();
 material.userData.romanFinish=role;
 const sharedGrain=role==='plaster'||role==='clay';
 const stoneRelief=role==='stone'&&options.relief===true,variedGlass=role==='glass'&&options.windowVariation===true,reflectiveGlass=role==='glass'&&options.skyReflection===true,filteredGrain=role!=='glass'&&options.filterGrain===true;
 if(role==='glass'||stoneRelief||filteredGrain)material.extensions={...material.extensions,derivatives:true};
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  shader.vertexShader='varying vec3 romanSurfacePosition;\nvarying vec2 romanPanePosition;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 romanPoint=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nromanPoint=instanceMatrix*romanPoint;\n#endif\nromanSurfacePosition=(modelMatrix*romanPoint).xyz;romanPanePosition=position.xy+vec2(.5);');
  if(variedGlass)shader.vertexShader='varying float romanWindowSeed;\n'+shader.vertexShader.replace('romanPanePosition=position.xy+vec2(.5);','romanPanePosition=position.xy+vec2(.5);\nvec4 romanWindowOrigin=vec4(0.,0.,0.,1.);\n#ifdef USE_INSTANCING\nromanWindowOrigin=instanceMatrix*romanWindowOrigin;\n#endif\nromanWindowSeed=fract(sin(dot((modelMatrix*romanWindowOrigin).xyz,vec3(127.1,311.7,74.7)))*43758.5453);');
  // The merged residential meshes retain per-pane UVs but use building-local positions.
  if(role==='glass'&&options.paneUV)shader.vertexShader=shader.vertexShader.replace(
   'romanPanePosition=position.xy+vec2(.5);','romanPanePosition=uv;');
  const helpers=(variedGlass?'varying float romanWindowSeed;\n':'')+'varying vec3 romanSurfacePosition;\nvarying vec2 romanPanePosition;\nfloat romanHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat romanNoise(vec3 p){vec3 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(romanHash(a),romanHash(a+vec3(1,0,0)),f.x),mix(romanHash(a+vec3(0,1,0)),romanHash(a+vec3(1,1,0)),f.x),f.y),mix(mix(romanHash(a+vec3(0,0,1)),romanHash(a+vec3(1,0,1)),f.x),mix(romanHash(a+vec3(0,1,1)),romanHash(a+vec3(1,1,1)),f.x),f.y),f.z);}\n';
  let surface='';
  if(role==='glass')surface=`
   vec2 pane=clamp(romanPanePosition,0.,1.);
   // Perspective shift of the rear room behind the front glass/curtains.
   vec3 roomDx=dFdx(-vViewPosition),roomDy=dFdy(-vViewPosition);
   vec2 roomUx=dFdx(romanPanePosition),roomUy=dFdy(romanPanePosition);
   float roomDet=roomUx.x*roomUy.y-roomUx.y*roomUy.x;
   vec3 roomT=normalize((roomDx*roomUy.y-roomDy*roomUx.y)*sign(roomDet)+vec3(1.e-8));
   vec3 roomB=normalize((roomDy*roomUx.x-roomDx*roomUy.x)*sign(roomDet)+vec3(1.e-8));
   vec3 roomN=normalize(cross(roomT,roomB)+vec3(0.,0.,1.e-8));
   vec3 roomEye=normalize(vViewPosition);
   float roomFacing=max(abs(dot(roomEye,roomN)),.25);
   vec2 roomShift=clamp(vec2(dot(roomEye,roomT),dot(roomEye,roomB))/roomFacing,vec2(-1.5),vec2(1.5))*.12*step(1.e-8,abs(roomDet));
   vec2 rearPane=pane+roomShift;
   float rearWall=smoothstep(.10,.13,rearPane.x)*(1.-smoothstep(.87,.90,rearPane.x))*smoothstep(.13,.16,rearPane.y)*(1.-smoothstep(.83,.86,rearPane.y));
   vec3 room=mix(vec3(.32,.29,.23),vec3(.17,.23,.25),rearWall);
   float floorBand=1.-smoothstep(.13,.25,rearPane.y);
   room=mix(room,vec3(.30,.23,.16),floorBand*.65);
   float cabinet=smoothstep(.28,.30,rearPane.x)*(1.-smoothstep(.69,.71,rearPane.x))*smoothstep(.18,.20,rearPane.y)*(1.-smoothstep(.32,.34,rearPane.y));
   room=mix(room,vec3(.26,.19,.12),cabinet*.70);
   float side=max(1.-smoothstep(.05,.20,pane.x),smoothstep(.80,.95,pane.x));
   float folds=.86+.14*cos(pane.x*125.);
   float curtain=side*folds*smoothstep(.02,.10,pane.y)*(1.-smoothstep(.88,.98,pane.y));
   vec3 glazing=mix(room,vec3(.85,.78,.59),curtain*.88);
   float reflection=smoothstep(.42,.47,pane.x*.25+pane.y)*(1.-smoothstep(.58,.64,pane.x*.25+pane.y));
   glazing=mix(glazing,vec3(.69,.85,.91),reflection*.12);
   diffuseColor.rgb*=glazing*1.8;
  `;
  else if(role==='wood')surface='float grain=sin(romanSurfacePosition.x*32.+romanNoise(romanSurfacePosition*3.)*4.);diffuseColor.rgb*=.96+.04*grain;';
  else if(role==='fabric')surface='float weave=romanNoise(romanSurfacePosition*65.);diffuseColor.rgb*=.97+.04*weave;';
  else surface='float fine=romanNoise(romanSurfacePosition*'+(sharedGrain?'romanFineFrequency':'12.')+');float broad=romanNoise(romanSurfacePosition*1.6);diffuseColor.rgb*=.945+.055*fine+.025*broad;';
  if(filteredGrain){
   const derivatives=!(renderer?.capabilities?.isWebGL2===false&&renderer.extensions?.has&&!renderer.extensions.has('OES_standard_derivatives'));
   const weight=frequency=>derivatives?`(1.-smoothstep(.25,.75,romanSurfacePixel*${frequency}))`:'0.';
   if(role==='wood')surface=surface.replace('diffuseColor.rgb*=.96+.04*grain;',`grain*=${weight('5.1')};diffuseColor.rgb*=.96+.04*grain;`);
   else{
    surface=surface.replace(/float (fine|broad|weave)=romanNoise\(romanSurfacePosition\*([0-9.]+|romanFineFrequency)\);/g,(_,name,frequency)=>`
     float ${name}Weight=${weight(frequency)};
     float ${name}=${name}Weight>0.?mix(.5,romanNoise(romanSurfacePosition*${frequency}),${name}Weight):.5;
    `);
   }
   surface=(derivatives?'float romanSurfacePixel=max(length(dFdx(romanSurfacePosition)),length(dFdy(romanSurfacePosition)));\n':'')+surface;
  }
  if(reflectiveGlass){
   surface=surface.replace(/float reflection=smoothstep[\s\S]*?reflection\*\.12\);/,`
   // Same world-up sky palette as the outdoor radiance, reflected by the
   // actual camera/pane orientation. No diagonal stripe fixed on the pane.
   vec3 reflectedView=reflect(-roomEye,roomN);
   vec3 reflectedWorld=inverseTransformDirection(reflectedView,viewMatrix);
   float reflectedHeight=reflectedWorld.y;
   vec3 reflectedSky=reflectedHeight>=0.?mix(vec3(.80,.91,1.02),vec3(.24,.49,.86),pow(reflectedHeight,.48)):mix(vec3(.80,.91,1.02),vec3(.30,.28,.20),min(1.,-reflectedHeight*5.));
   float paneFresnel=.04+.96*pow(1.-clamp(abs(dot(roomEye,roomN)),0.,1.),5.);
   glazing=mix(glazing,reflectedSky,.10+.78*paneFresnel);
   `);
  }
  if(variedGlass)surface=surface.replace(')*.12*step(1.e-8,abs(roomDet));',')*(.08+romanWindowSeed*.10)*step(1.e-8,abs(roomDet));').replace('float side=max(1.-smoothstep(.05,.20,pane.x),smoothstep(.80,.95,pane.x));','float leftCurtain=.08+.24*romanWindowSeed,rightCurtain=.08+.20*fract(romanWindowSeed*7.3);\nfloat side=max(1.-smoothstep(.025,leftCurtain,pane.x),smoothstep(1.-rightCurtain,.975,pane.x));\nside=max(side,step(.90,romanWindowSeed)*.94);\nroom*=.86+.30*fract(romanWindowSeed*3.7);').replace('vec3(.85,.78,.59),curtain*.88','mix(vec3(.75,.79,.73),vec3(.93,.79,.59),fract(romanWindowSeed*13.7)),curtain*.88');
  if(sharedGrain)shader.uniforms.romanFineFrequency={value:role==='plaster'?21:18};
  shader.fragmentShader=(sharedGrain?'uniform float romanFineFrequency;\n':'')+helpers+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+surface);
  if(stoneRelief){
   // Reuse the existing world-space stone grain. A millimetre-scale relief
   // changes the light response without altering silhouettes or shadow bounds.
   // Fade below one pixel to avoid crawling detail when zooming away.
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float romanReliefFade=1.-smoothstep(.15,.65,length(fwidth(romanSurfacePosition))*12.);
    float romanStoneHeight=((fine-.5)*.008+(broad-.5)*.004)*romanReliefFade;
    vec3 romanDx=dFdx(-vViewPosition),romanDy=dFdy(-vViewPosition);
    vec3 romanR1=cross(romanDy,normal),romanR2=cross(normal,romanDx);
    float romanDet=dot(romanDx,romanR1);
    vec3 romanGrad=sign(romanDet)*(dFdx(romanStoneHeight)*romanR1+dFdy(romanStoneHeight)*romanR2);
    normal=normalize(abs(romanDet)*normal-romanGrad+normal*1.e-12);
   `);
  }
 };
 material.customProgramCacheKey=()=>previousKey+'|roman-finish-v2-'+(sharedGrain?'shared-grain':role)+(stoneRelief?'-relief-v1':'')+(variedGlass?'-window-variation-v1':'')+(reflectiveGlass?'-sky-reflection-v1':'')+(filteredGrain?'-filtered-grain-v2':'')+(options.paneUV?'-pane-uv-v1':'');
 material.needsUpdate=true;return material;
}
window.MundoRomanMaterials=Object.freeze({finish});
})();
