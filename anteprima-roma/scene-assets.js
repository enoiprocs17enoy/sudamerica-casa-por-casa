/* Keep the map independent of the 3D engine and load each scene resource once. */
(function(){
 'use strict';
 const version='9.36.1-world1';
 const engineUrl='https://cdnjs.cloudflare.com/ajax/libs/three.js/0.152.2/three.min.js';
 const pending=new Map();
 const sceneModules=[
  ['world-place-kinds.js','CityPlaceKinds'],
  ['world-biomes.js','WorldBiomes','studio4'],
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
  const engine=three.then(()=>Promise.all([script('roman-shadow-filter.js?v=studio10','MundoRomanShadowFilter'),script('roman-facade.js?v=studio10','MundoRomanFacade'),script('/anteprima-roma/roman-roof.js?v=roma-rilievo-coppi','MundoRomanRoof'),script('rome-campidoglio-profile.js?v=studio10','MundoRomeCampidoglioProfile'),script('roman-water.js?v=studio10','MundoRomanWater'),script('roman-vegetation.js?v=studio10','MundoRomanVegetation'),script('rome-campidoglio-fountain.js?v=studio11','MundoRomeCampidoglioFountain'),script('rome-campidoglio-palace.js?v=studio11','MundoRomeCampidoglioPalace'),script('rome-campidoglio-wings.js?v=studio11','MundoRomeCampidoglioWings'),script('/anteprima-roma/world-rome-campidoglio.js?v=roma-cordonata-integrata','MundoWorldCampidoglio'),script('/anteprima-roma/render-surface-contact.js?v=roma-raccordo-orizzonte','CitySurfaceContactPass'),script('world-roman-ground.js?v=studio89','MundoRomanGround'),script('/anteprima-roma/world-roman-businesses.js?v=roma-attivita-gruppi-pesanti','MundoRomanBusinesses'),script('/anteprima-roma/world-roman-homes.js?v=roma-involucro-esterno','MundoRomanHomes'),script('/anteprima-roma/roman-materials.js?v=roma-materiali-integrati','MundoRomanMaterials'),script('world-visual-profile.js?v=studio91','MundoVisualProfile'),script('roman-environment.js?v=foundation1','MundoRomanEnvironment')])).then(()=>script('/anteprima-roma/render-engine.js?v=roma-indice-ombre-locali','SudamericaRender8'));
  scenePromise=Promise.all([engine,...geography])
   .then(()=>releaseScript('world-neighbors.js','WorldNeighbors','9.36.1-neighbor-tiles1'))
   .catch(error=>{scenePromise=null;throw error;});
  return scenePromise;
 }

 window.SceneAssets=Object.freeze({load});
})();
