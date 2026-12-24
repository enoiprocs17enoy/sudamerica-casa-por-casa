/* Global, lazy search and country boundaries. Data sources are documented in GEOGRAPHY_SOURCES.md. */
(function(){'use strict';
const atlas=window.WorldAtlas,DATA='releases/9.31.0/search-data/',cache=new Map(),residentCities=new Map(),locales=['it','en','es','fr','pt-BR','de','ar','ja','zh-Hans','id'];
const norm=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(),handle=s=>String(s).trim().replace(/^@+/,'').toLowerCase();
const text={loading:['Cerco nel mondo…','Searching worldwide…','Buscando en el mundo…','Recherche mondiale…','Buscando no mundo…','Weltweite Suche…','جارٍ البحث عالميًا…','世界中を検索中…','正在全球搜索…','Mencari di seluruh dunia…'],empty:['Nessun risultato. Prova un altro nome.','No results. Try another name.','Sin resultados. Prueba otro nombre.','Aucun résultat. Essaie un autre nom.','Nenhum resultado. Tente outro nome.','Keine Ergebnisse. Versuche einen anderen Namen.','لا نتائج. جرّب اسمًا آخر.','見つかりません。別の名前をお試しください。','没有结果，请尝试其他名称。','Tidak ada hasil. Coba nama lain.'],error:['Ricerca non disponibile. Riprova.','Search unavailable. Please try again.','Búsqueda no disponible. Inténtalo de nuevo.','Recherche indisponible. Réessaie.','Pesquisa indisponível. Tente novamente.','Suche nicht verfügbar. Bitte erneut versuchen.','البحث غير متاح. حاول مجددًا.','検索できません。もう一度お試しください。','搜索暂不可用，请重试。','Pencarian tidak tersedia. Coba lagi.'],hint:['Scrivi almeno due lettere per cercare una città.','Type at least two letters to find a city.','Escribe al menos dos letras para buscar una ciudad.','Saisis au moins deux lettres pour chercher une ville.','Digite pelo menos duas letras para buscar uma cidade.','Gib mindestens zwei Buchstaben ein, um eine Stadt zu suchen.','اكتب حرفين على الأقل للبحث عن مدينة.','都市の検索には2文字以上入力してください。','请输入至少两个字符搜索城市。','Ketik minimal dua huruf untuk mencari kota.'],country:['Paese o territorio','Country or territory','País o territorio','Pays ou territoire','País ou território','Land oder Gebiet','دولة أو إقليم','国・地域','国家或地区','Negara atau wilayah']};
function t(key){return text[key]?.[Math.max(0,locales.indexOf(window.GameI18n?.locale||'it'))]||key;}
function countryName(c){return window.GameI18n?.country(c.code,c.name)||c.name;}
const countryAliases=new Map();
{
 const formats=[];
 for(const locale of locales)try{formats.push(new Intl.DisplayNames([locale],{type:'region'}))}catch{}
 for(const c of atlas.countries.values()){
  const names=[c.code,c.name,c.originalName];
  for(const format of formats)try{names.push(format.of(c.code))}catch{}
  countryAliases.set(c.code,[...new Set(names.filter(Boolean).map(norm))]);
 }
}
function searchCountries(query,limit=4){const q=norm(query);if(!q)return[];return [...atlas.countries.values()].map(c=>({c,names:countryAliases.get(c.code)})).filter(e=>e.names.some(n=>n.includes(q))).sort((a,b)=>Number(b.names.includes(q))-Number(a.names.includes(q))||countryName(a.c).localeCompare(countryName(b.c))).slice(0,limit).map(e=>e.c);}
function bucket(query){let h=0;for(const ch of [...norm(query)].slice(0,2))h=(h*31+ch.codePointAt(0))>>>0;return h%128;}
async function unpack(path){
 const r=await fetch(DATA+path);
 if(!r.ok)throw Error('Search data '+r.status);
 const p=await r.json();
 if(p.encoding!=='gzip-base64')throw Error('Invalid search data');
 let bytes;
 if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(p.data);
 else{
  const s=atob(p.data);
  bytes=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
 }
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
// The compact world buckets do not carry every GeoNames alias loaded by the atlas.
// YesMilano also uses the simplified Chinese name 米兰 for Milan.
// Vitoria-Gasteiz uses the joined name in its municipal tourism directory.
const extraCityAliases=new Map([
 [3173435,['米兰']],
 [3104499,['Vitoria-Gasteiz','Vitoria']],
 [3164603,['Venezia']],
]);
// GeoNames gives the municipality and Madrid's district the same primary name.
const placeSearchHints=new Map([
 [3111108,{region:'Castilla y León',aliases:['Salamanca Castilla y León']}],
 [6544491,{region:'Madrid',aliases:['Salamanca Madrid'],municipality:'gn-3111108'}],
]);
const cityNames=city=>[city.name,city.asciiName,...(city.aliases||[])].filter(Boolean);
const atlasAliases=id=>[...(atlas.meta.aliases?.[id]||[]),...(extraCityAliases.get(id)||[]),...(placeSearchHints.get(id)?.aliases||[])];
const bootstrapCities=[...new Set(atlas.byId.values())].filter(city=>city.geoVerified!==false&&atlas.countries.has(city.countryCode)).map(city=>{
 const aliases=[...new Set([...(city.aliases||[]),...atlasAliases(city.geonameId)])];
 return {id:city.id,geo:city.geonameId,countryCode:city.countryCode,name:city.name,asciiName:city.asciiName,aliases,population:city.realPopulation||city.rankWeight||0,hint:placeSearchHints.get(city.geonameId)};
});
function cityExact(city,query){const q=norm(query);return !!q&&cityNames(city).some(name=>norm(name)===q);}
// Fetch only for ambiguous or qualified names. Each file covers eight of the existing
// query buckets and is shared by successive keystrokes, including aliases.
const regionCache=new Map();
function regions(key){
 const part=key%16;
 if(!regionCache.has(part)){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),1800);
  const request=fetch('releases/9.36.1/regions/'+part+'.json?v=1',{signal:controller.signal})
   .then(r=>r.ok?r.json():Promise.reject())
   .catch(()=>{if(regionCache.get(part)===request)regionCache.delete(part);return {}})
   .finally(()=>clearTimeout(timer));
  regionCache.set(part,request);
  if(regionCache.size>4)regionCache.delete(regionCache.keys().next().value);
 }
 return regionCache.get(part);
}
// Retain the prepared spellings for just the prefix being typed. A country
// import can associate a GeoNames ID with an existing MundoCity lot catalog.
let prepared,seedNames;
function spellings(city){
 const names=[city.name];
 if(city.asciiName&&city.asciiName!==city.name)names.push(city.asciiName);
 for(const name of city.aliases)if(name&&!names.includes(name))names.push(name);
 const keys=names.map(name=>/^[a-zA-Z0-9]+(?: [a-zA-Z0-9]+)*$/.test(name)?name.toLowerCase():norm(name));
 return {city,names,keys};
}
async function prepareRows(rows){
 const names=[];
 let start=performance.now();
 for(const [id,countryCode,name,asciiName,population,aliases] of rows){
  const identifier='gn-'+id,place=atlas.byId.get(identifier),hint=placeSearchHints.get(id);
  const extra=hint||extraCityAliases.has(id)||atlas.meta.aliases?.[id];
  const spellingList=place||extra?[name,asciiName,...(aliases||[]),...atlasAliases(id)]:aliases||[];
  names.push(spellings({id:place?.id||identifier,geo:id,countryCode,name:place?.name||name,asciiName:place?.asciiName||asciiName,population,hint,aliases:spellingList}));
  if(!(names.length%128)&&performance.now()-start>6){
   if(window.scheduler?.yield)await window.scheduler.yield();
   else await new Promise(resolve=>setTimeout(resolve,0));
   start=performance.now();
  }
 }
 return names;
}
async function searchCities(query,limit=6){
 const q=norm(query);
 if(!q||limit<1)return [];
 const single=[...q].length===1,matches=new Map(),qualified=new Map();
 function add({city,names,keys}){
  let rank=Infinity,matchedName;
  for(let i=0;i<keys.length;i++){
   const value=keys[i],name=names[i];
   if(value===q){
    rank=name===city.name||name===city.asciiName?0:1;matchedName=name;break;
   }
   if(single)continue;
   if(value.startsWith(q))rank=2;
   else if(rank>2&&value.includes(q))rank=3;
   else if(value.length>1&&q.length>value.length&&q[value.length]===' '&&q.startsWith(value)){
    const old=qualified.get(city.id);
    if(!old||old.length<value.length)qualified.set(city.id,{city,length:value.length});
   }
  }
  if(!Number.isFinite(rank))return;
  const previous=matches.get(city.id);
  if(!previous||rank<previous.rank)matches.set(city.id,{city,rank,matchedName});
 }
 seedNames??=bootstrapCities.map(spellings);
 for(const item of seedNames)add(item);
 const key=bucket(q);
 if(!cache.has(key)){
  const pending=unpack(key+'.json').catch(error=>{cache.delete(key);throw error;});
  cache.set(key,pending);
  while(cache.size>6)cache.delete(cache.keys().next().value);
 }
 try{
  const rows=await cache.get(key);
  if(prepared?.rows!==rows||prepared.size!==atlas.byId.size)
   prepared={rows,size:atlas.byId.size,promise:prepareRows(rows)};
  for(const item of await prepared.promise)add(item);
 }catch(error){if(![...matches.values()].some(match=>match.rank<=1))throw error;}
 // Also accept a region or country after the place name, e.g. London Ohio.
 let labels;
 if(qualified.size){
  labels=await regions(key);
  for(const {city,length} of qualified.values()){
   if(matches.get(city.id)?.rank<=1)continue;
   const qualifier=q.slice(length+1),area=city.hint?.region||labels[city.geo];
   const parts=countryAliases.get(city.countryCode)||[];
   const match=area&&norm(area).startsWith(qualifier)||parts.some(part=>part.startsWith(qualifier));
   if(match){
    const exact=area&&norm(area)===qualifier||parts.includes(qualifier);
    matches.set(city.id,{city:exact?{...city,aliases:[...city.aliases,q]}:city,rank:exact?1:2});
   }
  }
 }
 function rankPopulation({city,rank}){
  const municipality=matches.get(city.hint?.municipality);
  return municipality?.rank===rank?Math.min(city.population,municipality.city.population-.5):city.population;
 }
 const compare=(a,b)=>a.rank-b.rank||rankPopulation(b)-rankPopulation(a)||a.city.id.localeCompare(b.city.id);
 const top=[];
 for(const match of matches.values()){
  if(top.length===limit&&compare(match,top[limit-1])>=0)continue;
  let at=top.length;
  while(at&&compare(match,top[at-1])<0)at--;
  top.splice(at,0,match);
  if(top.length>limit)top.pop();
 }
 const hasExactPrimary=top[0]?.rank===0;
 const keys=top.map(({city})=>city.countryCode+':'+norm(city.name));
 if(!labels)labels=new Set(keys).size<keys.length?await regions(key):{};
 const results=top.map(({city,rank,matchedName})=>({
  id:city.id,countryCode:city.countryCode,name:city.name,asciiName:city.asciiName,aliases:city.aliases,
  region:city.hint?.region||labels[city.geo],population:city.population,
  matchedName:rank===1&&hasExactPrimary?undefined:matchedName,
 }));
 for(const [i,result] of results.entries()){
  result.tie=results.some((r,j)=>i!==j&&keys[i]===keys[j]&&r.region===result.region);
 }
 return results;
}
function rememberResidents(city,rows){residentCities.delete(city.id);residentCities.set(city.id,rows.map(h=>({user:h.user,cityId:city.id,cityName:city.name,residentId:h.id})));while(residentCities.size>12)residentCities.delete(residentCities.keys().next().value);}
function searchResidents(query,limit=4){const q=handle(query);if(!q)return[];const records=new Map();for(const rows of residentCities.values())for(const h of rows)if(handle(h.user).includes(q))records.set(h.cityId+':'+handle(h.user),h);for(const h of simulatedComments){if(!handle(h.user).includes(q))continue;const city=atlas.byId.get(h.cityId);records.set(h.cityId+':'+handle(h.user),{...h,cityName:city?.name||h.cityId});}return [...records.values()].sort((a,b)=>Number(handle(b.user)===q)-Number(handle(a.user)===q)||Number(b.cityId===currentCity.id)-Number(a.cityId===currentCity.id)||a.cityName.localeCompare(b.cityName)).slice(0,limit);}
async function openCity(c){await (window.WorldDirectory?.selectCountry(c.countryCode)||atlas.loadCountry(c.countryCode));const city=atlas.byId.get(c.id);if(!city)throw Error('City not available');clearCountry();selectCity(city.id,true);return city;}
async function openResident(h){clearCountry();if(h.countryCode)await atlas.loadCountry(h.countryCode);const city=atlas.byId.get(h.cityId);if(city&&document.getElementById('worldCountry')?.value!==city.countryCode)await(window.WorldDirectory?.selectCountry(city.countryCode)||atlas.loadCountry(city.countryCode));if(city&&city.id!==currentCity.id)selectCity(city.id,false);if(city)await window.HouseShowcase?.loadCity(city);const found=await findResident(h.user);if(!found)throw Error('Resident not found');return found;}
let borderPromise,borderData,borderLayer,focusLayer,selectedCountry=null;
function loadBorders(){if(borderPromise)return borderPromise;borderPromise=unpack('countries.json').then(data=>{borderData=data;for(const f of data.features){const a=countryAliases.get(f.properties.code);if(a)for(const name of f.properties.aliases||[])if(!a.includes(norm(name)))a.push(norm(name));}for(const [name,z]of [['countryBorders',450],['countryFocus',451]])if(!map.getPane(name)){const p=map.createPane(name);p.style.zIndex=z;p.style.pointerEvents='none';}borderLayer=L.geoJSON(data,{pane:'countryBorders',interactive:false,onEachFeature:typeof WorldMapArt==='undefined'?undefined:WorldMapArt.prepareLand,style:{color:'#556783',weight:1.15,opacity:.77,fill:false,smoothFactor:1.3}}).addTo(map);map.attributionControl?.addAttribution('Confini: <a href="https://www.naturalearthdata.com/">Natural Earth</a>');return data;}).catch(e=>{borderPromise=null;throw e;});return borderPromise;}
function clearCountry(){if(focusLayer)map.removeLayer(focusLayer);focusLayer=null;selectedCountry=null;document.body.classList.remove('country-focus');}
function countryFeature(code){return borderData?.features.find(f=>f.properties.code===code);}
function frameFor(feature,country){const lng=country.center[1],unwrap=x=>x+360*Math.round((lng-x)/360),polys=feature.geometry.coordinates.map(poly=>poly.map(r=>r.map(p=>[unwrap(p[0]),p[1]]))),boxes=polys.map(p=>{const r=p[0];return{w:Math.min(...r.map(p=>p[0])),e:Math.max(...r.map(p=>p[0])),s:Math.min(...r.map(p=>p[1])),n:Math.max(...r.map(p=>p[1]))};}),distance=b=>Math.hypot(Math.max(b.w-lng,0,lng-b.e),Math.max(b.s-country.center[0],0,country.center[0]-b.n)),main=[...boxes].sort((a,b)=>distance(a)-distance(b)||(b.e-b.w)*(b.n-b.s)-(a.e-a.w)*(a.n-a.s))[0],local=boxes.filter(b=>b.e>=main.w-30&&b.w<=main.e+30&&b.n>=main.s-25&&b.s<=main.n+25);return{feature:{...feature,geometry:{type:'MultiPolygon',coordinates:polys}},bounds:[[Math.max(-85,Math.min(...local.map(b=>b.s))),Math.min(...local.map(b=>b.w))],[Math.min(85,Math.max(...local.map(b=>b.n))),Math.max(...local.map(b=>b.e))]]};}
async function showCountry(code){const country=atlas.countries.get(code);if(!country)return;await Promise.all([loadBorders(),window.WorldDirectory?.selectCountry(code)||atlas.loadCountry(code)]);const feature=countryFeature(code);if(!feature)throw Error('Country boundary not available');if(active)back();clearCountry();selectedCountry=code;document.body.classList.add('country-focus');const frame=frameFor(feature,country);focusLayer=L.geoJSON(frame.feature,{pane:'countryFocus',interactive:false,onEachFeature:typeof WorldMapArt==='undefined'?undefined:WorldMapArt.prepareLand,style:{color:'#5d23af',weight:2.8,opacity:1,fillColor:'#ffd357',fillOpacity:.27}}).addTo(map);focusLayer.bindTooltip(countryName(country),{permanent:true,direction:'center',className:'world-country-label'}).openTooltip([(frame.bounds[0][0]+frame.bounds[1][0])/2,(frame.bounds[0][1]+frame.bounds[1][1])/2]);manualCityNavigation=true;suppressMapEntry=true;try{map.fitBounds(frame.bounds,{paddingTopLeft:[22,225],paddingBottomRight:[22,145],maxZoom:16});}finally{manualCityNavigation=false;suppressMapEntry=false;}document.getElementById('status').textContent=countryName(country);return country;}
window.WorldSearch={normalize:norm,bucket,t,countryExact:(c,q)=>countryAliases.get(c.code)?.includes(norm(q)),cityExact,searchCountries,searchCities,searchResidents,rememberResidents,openCity,openResident,showCountry,clearCountry,loadBorders,frameFor,getSelectedCountry:()=>selectedCountry};rememberResidents(currentCity,homes);window.GameI18n?.onChange(()=>{if(selectedCountry&&focusLayer)focusLayer.setTooltipContent(countryName(atlas.countries.get(selectedCountry)));});void loadBorders().catch(()=>{});
})();

