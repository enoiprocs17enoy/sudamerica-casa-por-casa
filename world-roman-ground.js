/* World-scaled, filtered parcel finishes. No textures, extra meshes or save access. */
(()=>{'use strict';
function finish(material,kind='grass',variant=0,bounds){
 if(material.userData.romanGround)return material;
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.userData.romanGround={kind,variant};material.extensions={...material.extensions,derivatives:true};
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  if(renderer?.capabilities?.isWebGL2===false&&!renderer.extensions?.has?.('OES_standard_derivatives'))return;
  shader.vertexShader='varying vec3 romanGroundPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   vec4 romanGroundPoint=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   romanGroundPoint=instanceMatrix*romanGroundPoint;
   #endif
   romanGroundPosition=(modelMatrix*romanGroundPoint).xyz;
  `);
  if(bounds)shader.uniforms.romanApronBounds={value:bounds};
  const helpers=`varying vec3 romanGroundPosition;
   ${bounds?'uniform vec4 romanApronBounds;':''}
   ${kind==='grass'
    ?'float rgHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}'
    :'float rgHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}'}
   float rgNoise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rgHash(a),rgHash(a+vec2(1.,0.)),f.x),mix(rgHash(a+vec2(0.,1.)),rgHash(a+vec2(1.)),f.x),f.y);}
  `;
  let surface;
  if(kind==='grass')surface=`
   vec2 rgP=romanGroundPosition.xz;
   float rgPixel=max(length(dFdx(rgP)),length(dFdy(rgP)));
   // Broad color patches cross parcel lines and survive the neighborhood view.
   vec2 rgDrift=(rgNoise(rgP*.064)-.5)*vec2(.94,-.66);
   float rgMeadow=rgNoise(rgP*.103+rgDrift);
   float rgTone=${variant===1?".76+.44":".84+.30"}*smoothstep(.10,.90,rgMeadow);
   if(rgPixel<1.15)rgTone+=.095*(rgNoise(rgP*.56)-.5)*(1.-smoothstep(.30,1.15,rgPixel));
   if(rgPixel<.24)rgTone+=.10*(rgNoise(rgP*vec2(4.5,2.7))-.5)*(1.-smoothstep(.055,.24,rgPixel));
   diffuseColor.rgb*=rgTone*mix(vec3(.93,1.,1.02),vec3(1.05,1.,.88),rgMeadow);
  `;
  else{const [w,d]=variant===1?[.28,.22]:variant===2?[.36,.18]:variant===3?[.17,.15]:[.90,.60];surface=`
   vec2 rgGrid=romanGroundPosition.xz/vec2(${w.toFixed(2)},${d.toFixed(2)});
   vec2 rgAA=max(fwidth(rgGrid),vec2(.0001));
   rgGrid.x+=mod(floor(rgGrid.y),2.)*.5;
   vec2 rgCell=fract(rgGrid),rgEdge=min(rgCell,1.-rgCell);
   float rgSlab=min(smoothstep(.018-rgAA.x,.018+rgAA.x,rgEdge.x),smoothstep(.018-rgAA.y,.018+rgAA.y,rgEdge.y));
   float rgVisible=1.-smoothstep(.12,.45,max(rgAA.x,rgAA.y));
   float rgTint=.96+.08*rgHash(floor(rgGrid));
   diffuseColor.rgb*=mix(1.,mix(.76,rgTint,rgSlab),rgVisible);
   ${variant===3?`float rgPatina=rgNoise(romanGroundPosition.xz*.78);
   diffuseColor.rgb*=mix(vec3(.89,.88,.85),vec3(1.04,1.03,1.),rgPatina);`:variant===4?`
   // Keep the apron readable in the overview after individual joints fade out.
   vec2 rgP=romanGroundPosition.xz;
   float rgWeather=rgNoise(rgP*.19);
   float rgStoneCloud=rgNoise(rgP*.53);
   diffuseColor.rgb*=mix(vec3(.84,.83,.80),vec3(1.05,1.04,1.02),rgWeather);
   diffuseColor.rgb*=.965+.07*rgStoneCloud;`:''}
   ${bounds?`
   vec2 rgInset=romanApronBounds.zw-abs(romanGroundPosition.xz-romanApronBounds.xy);
   float rgBorder=min(rgInset.x,rgInset.y);
   float rgBorderAA=max(fwidth(rgBorder),.015);
   float rgWalk=1.-smoothstep(3.35-rgBorderAA,3.35+rgBorderAA,rgBorder);
   float rgTrim=1.-smoothstep(.15,.15+rgBorderAA,abs(rgBorder-3.35));
   diffuseColor.rgb*=mix(vec3(1.),vec3(.77,.74,.70),rgWalk);
   diffuseColor.rgb*=1.+rgTrim*.24;`:''}
  `;}
  shader.fragmentShader=helpers+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+surface);
 };
 material.customProgramCacheKey=()=>key+'|roman-ground-5:'+kind+':'+variant+':'+Boolean(bounds);material.needsUpdate=true;return material;
}
function interpolateGroundShadow(T,material){
 const source=T?.ShaderChunk?.shadowmap_pars_fragment;
 if(!source)return;
 const start=source.indexOf('float getShadow('),end=source.indexOf('vec2 cubeToUV(',start);
 if(start<0||end<0||material.userData.romanGroundShadow)return;
 // Interpolate depth comparisons in the directional shadow's texel space.
 // The existing shadow maps, point lights and architecture keep their filters.
 const directional=source.slice(start,end)
  .replace('#if defined( SHADOWMAP_TYPE_PCF )','#if 0')
  .replace('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',
   '#elif defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_PCF )');
 const shaderChunk=source.slice(0,start)+directional+source.slice(end);
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.userData.romanGroundShadow=true;
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shaderChunk);
 };
 material.customProgramCacheKey=()=>key+'|ground-interpolated-shadow';
 material.needsUpdate=true;
}
window.MundoRomanGround=Object.freeze({
 grass(m,T,variant=0){
  finish(m,'grass',variant);
  if(T)interpolateGroundShadow(T,m);
  return m;
 },
 paving:(m,variant=0)=>finish(m,'paving',variant),
 civicApron:(m,bounds)=>finish(m,'paving',4,bounds),
 softenShadow:interpolateGroundShadow
});
})();
