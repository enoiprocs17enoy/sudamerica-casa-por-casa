/* Keep the map independent of the 3D engine and load each scene resource once. */
(function(){
 'use strict';
 const version='9.36.1-world1';
 const engineUrl='https://cdnjs.cloudflare.com/ajax/libs/three.js/0.152.2/three.min.js';
 const pending=new Map();
 const sceneModules=[
  ['world-place-kinds.js','CityPlaceKinds'],
  ['world-biomes.js','WorldBiomes','citta-standard-20261204'],
  ['world-geography.js','WorldGeography','profili-20261213-17'],
  ['world-terrain.js','WorldTerrain'],
  ['world-forest.js','WorldForest','profili-20261213-13'],
  ['world-architecture.js','WorldArchitecture','profili-20261213-11'],
  ['city-models.js','CityModels','corsie-mondo-1']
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
  const three=script('vendor/three-0.152.2/three.min.js','THREE')
   .catch(()=>script(engineUrl,'THREE'));
  const geography=sceneModules.map(module=>releaseScript(...module));
  const engine=three.then(()=>Promise.all([
   script('render-surface-contact.js?v=studio9','CitySurfaceContactPass'),
   script('world-visual-profile.js?v=crescita-isolati-1','MundoVisualProfile'),
   script('roman-environment.js?v=foundation1','MundoRomanEnvironment')
  ])).then(()=>script('render-engine.js?v=crescita-isolati-1','SudamericaRender8'));
  scenePromise=Promise.all([engine,...geography])
   .then(()=>releaseScript('world-neighbors.js','WorldNeighbors','citta-standard-20261204'))
   .catch(error=>{scenePromise=null;throw error;});
  return scenePromise;
 }

 function levels(){return releaseScript('lane-levels.js','LaneLevels','crescita-isolati-1')}
 async function centre(city){
  const q=new URLSearchParams(location.search);
  if(q.get('vista')==='alimentari'&&/^[1-8]$/.test(q.get('livello'))&&!location.pathname.endsWith('/laboratorio.html'))
   await levels();
  if(city.id==='gn-292223')return releaseScript('burj-artwork.js','BurjArtwork','profili-20261213-15');
  if(city.id!=='gn-3169070')return;
  const dependencies=[
   ['roman-facade','MundoRomanFacade'],['roman-roof','MundoRomanRoof'],
   ['roman-materials','MundoRomanMaterials'],['rome-campidoglio-profile','MundoRomeCampidoglioProfile'],
   ['rome-campidoglio-fountain','MundoRomeCampidoglioFountain'],['rome-campidoglio-palace','MundoRomeCampidoglioPalace'],
   ['rome-campidoglio-wings','MundoRomeCampidoglioWings']
  ];
  await Promise.all(dependencies.map(([file,key])=>script(file+'.js?v=capitol-2',key)));
  return script('world-rome-campidoglio.js?v=capitol-1','MundoWorldCampidoglio');
 }
 window.SceneAssets=Object.freeze({load,centre,levels});
})();
