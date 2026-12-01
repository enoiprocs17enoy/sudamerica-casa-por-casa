/* Shared visual foundation for the actual game. No resident or save-state access. */
(()=>{'use strict';
const id='world-foundation-1';
function applyScene(T,scene){
 if(scene.userData.renderProfile)return false;
 const lights=[];scene.traverse(o=>{if(o.isLight)lights.push(o);});
 for(const light of lights)if(light.isHemisphereLight){light.color.set(0xdaedff);light.groundColor.set(0xbba07c);light.intensity=.56;}
 const sun=lights.find(o=>o.isDirectionalLight&&!o.userData.mundoBounce);
 if(sun){sun.color.set(0xffe8c5);sun.intensity=3.65;}
 if(!lights.some(o=>o.userData.mundoBounce)){
  const bounce=new T.DirectionalLight(0xe4edff,.28);bounce.position.set(35,18,-45);bounce.userData.mundoBounce=true;scene.add(bounce);
 }
 scene.userData.renderProfile={mundoProfileId:id,shadowRadius:3.0,romanShadowRadius:4.5,detailShadowRadius:2.5,detailShadows:false,romanNearShadows:true,romanDiffuseIntensity:.90,romanDaylight:{sun:0xffdfb1,sky:0xe5f1ff,ground:0xbda280,exposure:1.03},outdoorEnvironment:true,surfaceContact:true,contactShading:false,romanSurfaceContact:true,contactRadius:.70,colourGrade:{vibrance:.12,warmth:.008}};
 return true;
}
window.MundoVisualProfile=Object.freeze({id,applyScene});
})();
