/* Keep the map independent of the 3D engine and load each scene resource once. */
(function(){
 'use strict';
 const version='9.36.1-world1';
 const engineUrl='https://cdnjs.cloudflare.com/ajax/libs/three.js/0.152.2/three.min.js';
 const pending=new Map();
 const sceneModules=[
  ['world-place-kinds.js','CityPlaceKinds'],
  ['world-biomes.js','WorldBiomes','citta-standard-20261204'],
  ['world-geography.js','WorldGeography','c14.1'],
  ['world-terrain.js','WorldTerrain'],
  ['world-forest.js','WorldForest','c10.1'],
  ['world-architecture.js','WorldArchitecture','profili-20261213-11'],
  ['city-models.js','CityModels','c28.36']
 ];
 let scenePromise,plazaPromise;

 function script(source,globalName,low=false){
  if(globalName&&window[globalName])return Promise.resolve();
  if(pending.has(source))return pending.get(source);
  const tag=document.createElement('script');
  if(low)tag.fetchPriority='low';else tag.async=false;
  tag.src=source;
  const request=new Promise((resolve,reject)=>{
   function failed(){
    pending.delete(source);tag.remove();reject(new Error('Risorsa 3D non disponibile: '+source));
   }
   tag.onload=()=>{if(!globalName||window[globalName])resolve();else failed();};
   tag.onerror=failed;
  });
  pending.set(source,request);
  document.head.append(tag);
  return request;
 }

 function releaseScript(file,globalName,assetVersion=version){
  return script('releases/9.36.1/'+file+'?v='+assetVersion,globalName);
 }

 // Public works can be opened from the map, independently of WebGL.
 function plazas(){
  if(!plazaPromise)plazaPromise=Promise.all([
   script('square-details.js?v=c28.21','SquareDetails'),
   script('square-details-data.js?v=9.36.1-world2','SQUARE_DETAIL_DATA'),
   script('city-square-resolver.js?v=9.36.1-civic-evidence2','PlazaMapResolver'),
   script('city-squares-data.js?v=9.36.1-world2','CITY_SQUARE_DATA')
  ]).catch(error=>{
   // Keep the built-in square usable offline. Failed resources can be retried.
   plazaPromise=null;
   console.warn('Piazze',error);
  });
  return plazaPromise;
 }
 // Coast vectors determine where roads may go. Keep their strict order
 // without blocking the globe, search, labels or first visible street.
 const coastUrl=document.currentScript?.dataset.coast;
 let coasts;
 function coastline(){
  if(!coastUrl)return Promise.resolve();
  if(!coasts)coasts=script(coastUrl,'WORLD_LAND_DETAIL',true)
   .then(()=>script('world-island-detail.js?v=9.36.1-coast1',null,true))
   .then(()=>releaseScript('world-roads.js','WorldRoads','c13.1'))
   .then(()=>window.dispatchEvent(new Event('world-coasts')))
   .catch(error=>{coasts=null;throw error;});
  return coasts;
 }
 // The route graph and the 2D fallback still use the legacy vectors.
 // Request them with the first street, not during the initial globe draw.
 if(coastUrl)window.addEventListener('online',()=>{
  if(streetPromise||window.WorldRoads)void coastline().catch(()=>{});
 });
 const streetOnly=new Set(['WorldTerrain','WorldGeography','WorldForest']);
 let streetPromise;
 function district(){
  if(!streetPromise){
   const work=sceneModules.filter(m=>streetOnly.has(m[1])).map(m=>releaseScript(...m));
   work.push(coastline());
   if(window.MundoExplore)for(const [file,name] of [['city-vehicles.js','WorldVehicles'],['city-traffic.js','CityTraffic']]){
    work.push(releaseScript(file,name,'c10.1').catch(()=>{}));
   }
   streetPromise=Promise.all(work).catch(error=>{streetPromise=null;throw error;});
  }
  return streetPromise;
 }
 // The separate Roman study uses a screen-space contact pass. The
 // continuous scene always uses native sunlight and parcel shadows.
 function contacts(){return script('render-surface-contact.js?v=studio9','CitySurfaceContactPass');}
 function load(globe=false){
  if(scenePromise)return globe?scenePromise:Promise.all([scenePromise,district(),scenePromise.then(contacts)]);
  const three=script('vendor/three-0.152.2/three.min.js','THREE')
   .catch(()=>script(engineUrl,'THREE'));
  const geography=sceneModules.filter(m=>!streetOnly.has(m[1])).map(m=>releaseScript(...m));
  if(window.MundoExplore){
   geography.push(releaseScript('world-landscape.js','WorldLandscape','c18.0').catch(()=>{}));
   geography.push(releaseScript('city-streets.js','CityStreets','c16.1').catch(()=>{}));
  }
  if(!globe)geography.push(district());
  const engine=three.then(()=>Promise.all([
   globe?undefined:contacts(),
   script('world-visual-profile.js?v=c21.0','MundoVisualProfile'),
   script('roman-environment.js?v=c28.12','MundoRomanEnvironment')
  ])).then(()=>script('render-engine.js?v=c28.20','SudamericaRender8'));
  scenePromise=Promise.all([engine,...geography])
   .then(()=>globe?undefined:releaseScript('world-neighbors.js','WorldNeighbors','territory1'))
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
 let warming=false;
 // A selected city is a strong signal of intent. Prime the local engine
 // without evaluating it on the map. Skip slow links and data saver.
 function warm(){
  const network=navigator.connection;
  if(warming||scenePromise||window.THREE||network?.saveData||/2g|3g/.test(network?.effectiveType||''))return;
  warming=true;
  const link=document.createElement('link');
  link.rel='prefetch';link.as='script';link.href='vendor/three-0.152.2/three.min.js';
  document.head.append(link);
 }
 window.SceneAssets=Object.freeze({load,coastline:coastUrl?coastline:null,district,centre,levels,warm,plazas});
})();
