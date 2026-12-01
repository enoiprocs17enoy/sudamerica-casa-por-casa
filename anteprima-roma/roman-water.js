/* Sample pool finish: restrained, filtered ripples without geometry/screen passes. */
(()=>{'use strict';
const clock={value:0},centres=new WeakMap();
function finish(material,{centre,impactRing}={}){
 const existing=centres.get(material);if(existing&&centre===undefined&&impactRing===undefined)return material;
 centre=centre??existing?.value??[0,3];if(centre.length!==2||!centre.every(Number.isFinite))throw Error('Invalid pool centre');
 if(impactRing&&(!(impactRing.length===2&&impactRing.every(Number.isFinite))||impactRing[0]<0||!Number.isInteger(impactRing[1])||impactRing[1]<0||impactRing[1]>8))throw Error('Invalid fountain impact ring');
 if(existing){existing.value[0]=centre[0];existing.value[1]=centre[1];if(impactRing)existing.impacts.value=impactRing.slice();return material;}
 const centreUniform={value:centre.slice(),impacts:{value:(impactRing??[0,0]).slice()}};centres.set(material,centreUniform);
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();material.userData.romanPool=true;material.extensions={...material.extensions,derivatives:true};
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);shader.uniforms.romanWaterTime=clock;shader.uniforms.romanWaterCentre=centreUniform;shader.uniforms.romanWaterImpactRing=centreUniform.impacts;
  shader.vertexShader='varying vec3 romanWaterPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   vec4 poolPoint=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   poolPoint=instanceMatrix*poolPoint;
   #endif
   romanWaterPosition=(modelMatrix*poolPoint).xyz;
  `);
  shader.fragmentShader='varying vec3 romanWaterPosition;\nuniform float romanWaterTime;\nuniform vec2 romanWaterCentre;\nuniform vec2 romanWaterImpactRing;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 poolPosition=romanWaterPosition.xz-romanWaterCentre;
   float poolRadius=length(poolPosition);
   float poolFade=1.-smoothstep(.10,.35,max(fwidth(poolPosition.x),fwidth(poolPosition.y)));
   float poolWave=sin(poolRadius*13.-romanWaterTime*2.4)*.012+sin(poolPosition.x*9.+poolPosition.y*7.-romanWaterTime*1.7)*.006;
   float poolHeight=poolWave*poolFade;
   diffuseColor.rgb*=mix(.86,1.04,smoothstep(.15,3.0,poolRadius))*(.98+poolWave*1.3);
   float impactFoam=0.;
   for(int i=0;i<8;i++){
    if(float(i)>=romanWaterImpactRing.y)break;
    float a=float(i)*6.2831853/max(1.,romanWaterImpactRing.y);
    float r=length(poolPosition-vec2(sin(a),cos(a))*romanWaterImpactRing.x);
    float attenuation=exp(-r*7.),phase=r*42.-romanWaterTime*5.;
    poolHeight+=sin(phase)*.004*attenuation*poolFade;
    impactFoam+=pow(.5+.5*cos(phase),8.)*attenuation;
   }
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.88,.90),min(.23,impactFoam*.20)*poolFade);
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 poolX=dFdx(-vViewPosition),poolY=dFdy(-vViewPosition);
   vec3 poolR1=cross(poolY,normal),poolR2=cross(normal,poolX);
   float poolDet=dot(poolX,poolR1)*faceDirection;
   vec3 poolGradient=sign(poolDet)*(dFdx(poolHeight)*poolR1+dFdy(poolHeight)*poolR2);
   normal=normalize(abs(poolDet)*normal-poolGradient);
  `);
 };
 material.customProgramCacheKey=()=>key+'|roman-pool-ripples-v1';material.needsUpdate=true;return material;
}
function tick(seconds){if(Number.isFinite(seconds))clock.value=Math.max(0,seconds);}
// Flow highlights follow TubeGeometry's longitudinal UV without rebuilding
// vertices or compiling a new shader on each tick.
function finishStream(material){
 if(material.userData.romanStream)return material;
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();material.userData.romanStream=true;
 material.transparent=true;material.opacity=.72;material.depthWrite=false;
 material.onBeforeCompile=function(shader,renderer){previous.call(this,shader,renderer);shader.uniforms.romanWaterTime=clock;
  shader.vertexShader='varying vec2 romanStreamUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nromanStreamUV=uv;');
  shader.fragmentShader='varying vec2 romanStreamUV;\nuniform float romanWaterTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float streamFlow=.5+.5*sin(romanStreamUV.x*48.-romanWaterTime*8.);
   float streamGlint=pow(streamFlow,5.);
   diffuseColor.rgb*=.80+.20*streamGlint;
   diffuseColor.a*=.68+.30*streamGlint;
  `);
 };material.customProgramCacheKey=()=>key+'|roman-stream-flow-v1';material.needsUpdate=true;return material;
}
window.MundoRomanWater=Object.freeze({finish,finishStream,tick});
})();
