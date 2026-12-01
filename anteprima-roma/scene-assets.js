/* Keep the map independent of the 3D engine and load each scene resource once. */
(function(){
 'use strict';
 const version='9.36.1-world1';
 const engineUrl='https://cdnjs.cloudflare.com/ajax/libs/three.js/0.152.2/three.min.js';
 const pending=new Map();
 const sceneModules=[
  ['world-place-kinds.js','CityPlaceKinds'],
  ['world-biomes.js','WorldBiomes'],
  ['world-geography.js','WorldGeography'],
  ['world-terrain.js','WorldTerrain'],
  ['world-forest.js','WorldForest','9.36.1-forest1'],
  ['world-architecture.js','WorldArchitecture','9.36.1-country1']
 ];
 let scenePromise;

 function script(source,globalName){
  if(window[globalName])return Promise.resolve();
  if(pending.has(source))return pending.get(source);
  const tag=document.createElement('script');
  tag.async=false;
  tag.src=source;
  const request=new Promise((resolve,reject)=>{
   function failed(){
    pending.delete(source);tag.remove();reject(new Error('Risorsa 3D non disponibile: '+source));
   }
   tag.onload=()=>{if(window[globalName])resolve();else failed();};
   tag.onerror=failed;
  });
  pending.set(source,request);
  document.head.append(tag);
  return request;
 }

 function releaseScript(file,globalName,assetVersion=version){
  return script('releases/9.36.1/'+file+'?v='+assetVersion,globalName);
 }

 function load(){
  if(scenePromise)return scenePromise;
  const three=script(engineUrl,'THREE');
  const geography=sceneModules.map(module=>releaseScript(...module));
  const engine=three.then(()=>Promise.all([script('/anteprima-roma/roman-shadow-filter.js?v=studio6','MundoRomanShadowFilter'),script('/anteprima-roma/roman-facade.js?v=studio6','MundoRomanFacade'),script('/anteprima-roma/roman-roof.js?v=studio6','MundoRomanRoof'),script('/anteprima-roma/rome-campidoglio-profile.js?v=studio6','MundoRomeCampidoglioProfile'),script('/anteprima-roma/roman-water.js?v=studio6','MundoRomanWater'),script('/anteprima-roma/rome-campidoglio-fountain.js?v=studio6','MundoRomeCampidoglioFountain'),script('/anteprima-roma/rome-campidoglio-palace.js?v=studio6','MundoRomeCampidoglioPalace'),script('/anteprima-roma/rome-campidoglio-wings.js?v=studio6','MundoRomeCampidoglioWings'),script('/anteprima-roma/world-rome-campidoglio.js?v=studio6','MundoWorldCampidoglio'),script('/anteprima-roma/render-surface-contact.js?v=studio4','CitySurfaceContactPass'),script('/anteprima-roma/world-roman-ground.js?v=studio76','MundoRomanGround'),script('/anteprima-roma/world-roman-businesses.js?v=studio76','MundoRomanBusinesses'),script('/anteprima-roma/world-roman-homes.js?v=studio76','MundoRomanHomes'),script('roman-materials.js?v=studio76','MundoRomanMaterials'),script('/anteprima-roma/world-visual-profile.js?v=studio76','MundoVisualProfile'),script('roman-environment.js?v=foundation1','MundoRomanEnvironment')])).then(()=>script('/anteprima-roma/render-engine.js?v=studio76','SudamericaRender8'));
  scenePromise=Promise.all([engine,...geography])
   .then(()=>releaseScript('world-neighbors.js','WorldNeighbors'))
   .catch(error=>{scenePromise=null;throw error;});
  return scenePromise;
 }

 window.SceneAssets=Object.freeze({load});
})();
