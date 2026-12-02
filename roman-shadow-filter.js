/* Sample-only receiver-plane correction and bounded blocker-dependent softness. */
(()=>{'use strict';
const chunks=new WeakMap();
function chunk(T){
 if(chunks.has(T))return chunks.get(T);
 const source=T.ShaderChunk.shadowmap_pars_fragment,start=source.indexOf('float getShadow('),end=source.indexOf('vec2 cubeToUV(',start);
 if(start<0||end<0)throw Error('Unsupported shadow shader');
 let body=source.slice(start,end);
 body=body.replace('shadowCoord.z += shadowBias;',`shadowCoord.z += shadowBias;
  vec3 romanShadowDx=dFdx(shadowCoord.xyz),romanShadowDy=dFdy(shadowCoord.xyz);
  float romanShadowDet=romanShadowDx.x*romanShadowDy.y-romanShadowDx.y*romanShadowDy.x;
  vec2 romanReceiverGradient=vec2(0.);
  if(abs(romanShadowDet)>1.e-12)romanReceiverGradient=clamp(vec2(romanShadowDx.z*romanShadowDy.y-romanShadowDy.z*romanShadowDx.y,romanShadowDy.z*romanShadowDx.x-romanShadowDx.z*romanShadowDy.x)/romanShadowDet,vec2(-8.),vec2(8.));
 `);
 // Four depth probes estimate receiver/blocker separation. Close contacts stay
 // narrow; shadows farther from their caster broaden, capped for mobile cost.
 body=body.replace('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;',`vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
   float romanBlockerGap=0.,romanBlockerCount=0.;
   for(int romanProbe=0;romanProbe<4;romanProbe++){
    float romanAngle=float(romanProbe)*1.57079633+.78539816;
    vec2 romanOffset=vec2(cos(romanAngle),sin(romanAngle))*texelSize*shadowRadius*1.5;
    vec2 romanUV=shadowCoord.xy+romanOffset;
    float romanDepth=unpackRGBAToDepth(texture2D(shadowMap,clamp(romanUV,vec2(0.),vec2(1.))));
    float romanGap=shadowCoord.z+dot(romanOffset,romanReceiverGradient)-romanDepth;
    if(romanGap>.0003&&all(greaterThanEqual(romanUV,vec2(0.)))&&all(lessThanEqual(romanUV,vec2(1.)))){romanBlockerGap+=romanGap;romanBlockerCount+=1.;}
   }
   float romanSeparation=romanBlockerGap/max(1.,romanBlockerCount);
   shadowRadius*=clamp(.35+romanSeparation*shadowMapSize.x*.35,.35,3.);
  `);
 const pcfStart=body.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'),pcfEnd=body.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
 const pcf=body.slice(pcfStart,pcfEnd);let taps=0;
 const corrected=pcf.replace(/texture2DCompare\(\s*shadowMap,\s*shadowCoord\.xy \+ vec2\(\s*([^)]*?)\s*\),\s*shadowCoord\.z\s*\)/g,(_,offset)=>{taps++;return 'texture2DCompare( shadowMap, shadowCoord.xy + vec2('+offset+'), shadowCoord.z + dot(vec2('+offset+'),romanReceiverGradient) )';});
 if(taps!==16)throw Error('Unexpected PCF shadow tap layout');
 body=body.slice(0,pcfStart)+corrected+body.slice(pcfEnd);
 const result=source.slice(0,start)+body+source.slice(end);chunks.set(T,result);return result;
}
function finish(T,material){
 if(!material?.isMeshStandardMaterial||material.userData.romanReceiverFilter)return;
 const shadowChunk=chunk(T),previous=material.onBeforeCompile,key=material.customProgramCacheKey,programKey=key.call(material);
 material.userData.romanReceiverFilter=true;material.extensions={...material.extensions,derivatives:true};
 material.onBeforeCompile=function(shader,renderer){previous.call(this,shader,renderer);if(renderer?.capabilities?.isWebGL2===false&&renderer.extensions?.has&&!renderer.extensions.has('OES_standard_derivatives'))return;shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowChunk);};
 material.customProgramCacheKey=()=>programKey+'|receiver-plane-pcf-v2';
 // Like an authored material shader, this stateless transform survives dispose
 // and reuse. It owns no GPU resources and does not fight outer shader hooks.
 material.needsUpdate=true;
}
function apply(T,root){root.traverse(mesh=>{for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])finish(T,material);});}
window.MundoRomanShadowFilter=Object.freeze({finish,apply});
})();
