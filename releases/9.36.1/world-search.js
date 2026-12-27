/* Global, lazy search and country boundaries. Data sources are documented in GEOGRAPHY_SOURCES.md. */
(function(){'use strict';
const atlas=window.WorldAtlas,DATA='releases/9.31.0/search-data/',cache=new Map(),residentCities=new Map(),locales=['it','en','es','fr','pt-BR','de','ar','ja','zh-Hans','id'];
// Keep vowel signs and other meaningful marks in e.g. Hindi and Japanese.
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\u0640\u064b-\u065f\u0670\ufe00-\ufe0f]/g,'').normalize('NFC').toLowerCase().replace(/ς/g,'σ').replace(/ß/g,'ss').replace(/ı/g,'i').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim(),handle=s=>String(s).trim().replace(/^@+/,'').toLowerCase();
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
// The multilingual index groups a maximum of three Unicode characters per prefix.
function prefix(q){return [...q].slice(0,3).join('');}
function bucket(key){let h=0;for(const ch of prefix(key))h=(h*31+ch.codePointAt(0))>>>0;return h%512;}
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
// Every row is [GeoNames ID, country, canonical name, population, region, widelyNamed, ...spellings].
// Only spellings relevant to this prefix are included. Keep the older catalogue as a
// fallback for interrupted downloads, independently of the country currently open.
const district=6544491,municipality=3111108;
const bootstrapCities=[...new Set(atlas.byId.values())].filter(c=>c.geoVerified!==false&&atlas.countries.has(c.countryCode));
function cityExact(city,query){
 const q=norm(query);
 return !!q&&[city.name,city.asciiName,...(city.aliases||[])].some(n=>n&&norm(n)===q);
}
async function readNames(key){
 const response=await fetch('releases/9.36.1/city-names-v1/'+key+'.json.gz');
 if(!response.ok)throw Error('Search data '+response.status);
 // Some hosts supply Content-Encoding: gzip. Fetch already decoded those responses.
 const bytes=new Uint8Array(await response.arrayBuffer());
 const source=bytes[0]===31&&bytes[1]===139?new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')):bytes;
 // Each property is on its own line. Parse only the requested array instead
 // of allocating objects for thousands of other spellings in the same file.
 const text=await new Response(source).text();
 return key=>{
  const marker='\n'+JSON.stringify(key)+':';
  const at=text.indexOf(marker);
  if(at<0)return [];
  const start=at+marker.length,end=text.indexOf('\n',start);
  return JSON.parse(text.slice(start,text[end-1]===','?end-1:end));
 };
}
let narrowed;
async function namesFor(q){
 const pre=prefix(q),key=bucket(pre);
 if(!cache.has(key)){
  const request=readNames(key).catch(error=>{
   if(cache.get(key)===request)cache.delete(key);
   throw error;
  });
  cache.set(key,request);
  if(cache.size>5)cache.delete(cache.keys().next().value);
 }
 const group=await cache.get(key);
 const next=[...q.slice(pre.length).trimStart()][0]||'';
 if(narrowed?.group!==group||narrowed.pre!==pre){
  narrowed={group,pre,rows:group(pre)};
 }
 if(narrowed.next!==next){
  const extra=next?group(pre+':'+next):[];
  narrowed.items=extra.length?narrowed.rows.concat(extra):narrowed.rows;
  narrowed.next=next;
 }
 return narrowed.items;
}
// Some official translations are absent from the older spelling index.
// Only fetch the small supplement corresponding to the first two characters.
const termCache=new Map();
async function localSpellings(q){
 const pre=[...q].slice(0,2).join('');
 let key=0;
 for(const c of pre)key=(key*31+c.codePointAt(0))%64;
 if(!termCache.has(key)){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2000);
  const pending=fetch('releases/9.36.1/locales/places-v1/terms/'+key+'.json',{signal:controller.signal})
   .then(r=>r.ok?r.json():Promise.reject())
   .catch(()=>{if(termCache.get(key)===pending)termCache.delete(key);return {}})
   .finally(()=>clearTimeout(timer));
  termCache.set(key,pending);
  if(termCache.size>5)termCache.delete(termCache.keys().next().value);
 }
 return (await termCache.get(key))[pre]||[];
}
async function legacyRows(q){
 let h=0;
 for(const c of [...q].slice(0,2))h=(h*31+c.codePointAt(0))>>>0;
 const legacy=await unpack(h%128+'.json');
 return legacy.map(([id,code,name,ascii,pop])=>[id,code,name,pop,'',0,ascii,...(atlas.meta.aliases?.[id]||[])]);
}
let prepared;
async function prepareRows(rows){
 const items=[];
 let start=performance.now();
 for(const [geo,countryCode,name,population,area,widelyNamed,...aliases] of rows){
  const key='gn-'+geo,place=atlas.byId.get(key);
  const city={id:place?.id||key,geo,countryCode,name:place?.name||name,population,widelyNamed,
   region:geo===district?'Madrid':geo===municipality?'Castilla y León':area};
  if(city.name!==name)aliases.unshift(name);
  if(place?.asciiName&&place.asciiName!==name)aliases.push(place.asciiName);
  items.push(spellings(city,aliases));
  if(!(items.length%128)&&performance.now()-start>6){
   if(window.scheduler?.yield)await window.scheduler.yield();
   else await new Promise(resolve=>setTimeout(resolve,0));
   start=performance.now();
  }
 }
 return items;
}
function spellings(city,aliases){
 const names=[...new Set([city.name,...aliases].filter(Boolean))];
 return {city,names,keys:names.map(name=>/^[a-zA-Z0-9]+(?: [a-zA-Z0-9]+)*$/.test(name)?name.toLowerCase():norm(name))};
}
function seeds(all){
 return bootstrapCities.filter(c=>all||!c.geonameId).map(c=>spellings({
  id:c.id,geo:c.geonameId,countryCode:c.countryCode,name:c.name,
  population:c.realPopulation||c.rankWeight||0,region:c.regionName
 },[c.asciiName,...(c.aliases||[]),...(atlas.meta.aliases?.[c.geonameId]||[])]));
}
let localOnly;
async function searchCities(query,limit=6,countryCode=''){
 const q=norm(query);
 if(!q||limit<1)return [];
 const typed=String(query).normalize('NFC').trim().toLowerCase();
 const single=[...q].length===1,matches=new Map();
 function add({city,names,keys}){
  if(countryCode&&countryCode!==city.countryCode)return;
  let rank=Infinity,matchedName,qualified=false;
  for(let i=0;i<keys.length;i++){
   const value=keys[i];
   // An exact translation is as good as an exact catalogue spelling.
   if(value===q){
    rank=0;qualified=false;
    // Keep distinct written forms such as Roma/Róma and Munchen/München.
    matchedName=i===0?city.name:names.find(n=>n.toLowerCase()===typed)||names[i];
    break;
   }
   if(single)continue;
   if(q.startsWith(value+' ')){
    const qualifier=q.slice(value.length+1),area=city.region&&norm(city.region);
    const local=area&&norm(window.GameI18n?.region?.(city.countryCode,city.region)||city.region);
    const parts=countryAliases.get(city.countryCode)||[];
    const exact=area===qualifier||local===qualifier||parts.includes(qualifier);
    if((rank>0&&exact)||(rank>2&&(area?.startsWith(qualifier)||local?.startsWith(qualifier)||parts.some(part=>part.startsWith(qualifier))))){
     rank=exact?0:2;matchedName=names[i];qualified=true;
    }
   }else if(rank>1&&value.startsWith(q)){
    rank=1;matchedName=names[i];qualified=false;
   }else if(rank>3&&value.includes(q))rank=3;
  }
  if(!Number.isFinite(rank))return;
  const previous=matches.get(city.id);
  if(!previous||rank<previous.rank){
   // A historic name, airport code or rough transliteration should not hide a
   // modern namesake. The bonus is finite so large translated cities still surface.
   const primary=matchedName===city.name;
   const code=!primary&&/^(?:[A-Z]{2,3}|[a-z]+)$/.test(matchedName||'');
   const translated=city.widelyNamed&&!norm(city.name).includes(norm(matchedName||''));
   const score=city.population*(primary?8:code?0.05:translated?6:1);
   matches.set(city.id,{city,rank,matchedName,qualified,names,score});
  }
 }
 localOnly??=seeds(false);
 for(const item of localOnly)add(item);
 const supplement=localSpellings(q);
 let rows;
 try{rows=await namesFor(q);}
 catch{
  for(const item of seeds(true))add(item);
  try{rows=await legacyRows(q);}
  catch(error){if(!(await supplement).length&&![...matches.values()].some(match=>match.rank===0))throw error;}
 }
 if(rows?.length){
  if(prepared?.rows!==rows||prepared.size!==atlas.byId.size)
   prepared={rows,size:atlas.byId.size,promise:prepareRows(rows)};
  for(const item of await prepared.promise)add(item);
 }
 const extra=await supplement;
 if(extra.length)for(const item of await prepareRows(extra))add(item);
 function rankPopulation({city,rank,score}){
  const town=city.geo===district&&matches.get('gn-'+municipality);
  return town?.rank===rank?Math.min(score,town.score-.5):score;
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
 const keys=top.map(({city})=>city.countryCode+':'+norm(window.GameI18n?.city?.(city)||city.name));
 return top.map(({city,rank,matchedName,qualified,names},i)=>{
  const same=top.filter((_,j)=>i!==j&&keys[i]===keys[j]);
  const needsRegion=same.some(r=>r.city.region!==city.region)||qualified||city.geo===district||city.geo===municipality;
  const region=needsRegion?city.region:undefined;
  return {id:city.id,geo:city.geo,countryCode:city.countryCode,name:city.name,matchedName,region,population:city.population,
   aliases:qualified&&rank===0?[...names,q]:names,tie:same.some(r=>r.city.region===city.region)};
 });
}
function rememberResidents(city,rows){residentCities.delete(city.id);residentCities.set(city.id,rows.map(h=>({user:h.user,cityId:city.id,cityName:city.name,residentId:h.id})));while(residentCities.size>12)residentCities.delete(residentCities.keys().next().value);}
function searchResidents(query,limit=4){const q=handle(query);if(!q)return[];const records=new Map();for(const rows of residentCities.values())for(const h of rows)if(handle(h.user).includes(q))records.set(h.cityId+':'+handle(h.user),h);for(const h of simulatedComments){if(!handle(h.user).includes(q))continue;const city=atlas.byId.get(h.cityId);records.set(h.cityId+':'+handle(h.user),{...h,cityName:city?.name||h.cityId});}return [...records.values()].sort((a,b)=>Number(handle(b.user)===q)-Number(handle(a.user)===q)||Number(b.cityId===currentCity.id)-Number(a.cityId===currentCity.id)||a.cityName.localeCompare(b.cityName)).slice(0,limit);}
async function openCity(c){await (window.WorldDirectory?.selectCountry(c.countryCode)||atlas.loadCountry(c.countryCode));const city=atlas.byId.get(c.id);if(!city)throw Error('City not available');clearCountry();selectCity(city.id,true);return city;}
async function openResident(h){clearCountry();if(h.countryCode)await atlas.loadCountry(h.countryCode);const city=atlas.byId.get(h.cityId);if(city&&document.getElementById('worldCountry')?.value!==city.countryCode)await(window.WorldDirectory?.selectCountry(city.countryCode)||atlas.loadCountry(city.countryCode));if(city&&city.id!==currentCity.id)selectCity(city.id,false);if(city&&window.WorldStream?.enabled&&h.residentId){
 if(!await WorldStream.resolve(city,h.residentId))throw Error('Resident not found');
}else if(city)await window.HouseShowcase?.loadCity(city);
const found=await findResident(h.user);if(!found)throw Error('Resident not found');return found;}
let borderPromise,borderData,borderLayer,focusLayer,selectedCountry=null;
function loadBorders(){if(borderPromise)return borderPromise;borderPromise=unpack('countries.json').then(data=>{borderData=data;for(const f of data.features){const a=countryAliases.get(f.properties.code);if(a)for(const name of f.properties.aliases||[])if(!a.includes(norm(name)))a.push(norm(name));}for(const [name,z]of [['countryBorders',450],['countryFocus',451]])if(!map.getPane(name)){const p=map.createPane(name);p.style.zIndex=z;p.style.pointerEvents='none';}borderLayer=L.geoJSON(data,{pane:'countryBorders',interactive:false,onEachFeature:typeof WorldMapArt==='undefined'?undefined:WorldMapArt.prepareLand,style:{color:'#556783',weight:1.15,opacity:.77,fill:false,smoothFactor:1.3}}).addTo(map);map.attributionControl?.addAttribution('Confini: <a href="https://www.naturalearthdata.com/">Natural Earth</a>');return data;}).catch(e=>{borderPromise=null;throw e;});return borderPromise;}
function clearCountry(){if(focusLayer)map.removeLayer(focusLayer);focusLayer=null;selectedCountry=null;document.body.classList.remove('country-focus');}
function countryFeature(code){return borderData?.features.find(f=>f.properties.code===code);}
function frameFor(feature,country){const lng=country.center[1],unwrap=x=>x+360*Math.round((lng-x)/360),polys=feature.geometry.coordinates.map(poly=>poly.map(r=>r.map(p=>[unwrap(p[0]),p[1]]))),boxes=polys.map(p=>{const r=p[0];return{w:Math.min(...r.map(p=>p[0])),e:Math.max(...r.map(p=>p[0])),s:Math.min(...r.map(p=>p[1])),n:Math.max(...r.map(p=>p[1]))};}),distance=b=>Math.hypot(Math.max(b.w-lng,0,lng-b.e),Math.max(b.s-country.center[0],0,country.center[0]-b.n)),main=[...boxes].sort((a,b)=>distance(a)-distance(b)||(b.e-b.w)*(b.n-b.s)-(a.e-a.w)*(a.n-a.s))[0],local=boxes.filter(b=>b.e>=main.w-30&&b.w<=main.e+30&&b.n>=main.s-25&&b.s<=main.n+25);return{feature:{...feature,geometry:{type:'MultiPolygon',coordinates:polys}},bounds:[[Math.max(-85,Math.min(...local.map(b=>b.s))),Math.min(...local.map(b=>b.w))],[Math.min(85,Math.max(...local.map(b=>b.n))),Math.max(...local.map(b=>b.e))]]};}
async function showCountry(code){const country=atlas.countries.get(code);if(!country)return;await Promise.all([loadBorders(),window.WorldDirectory?.selectCountry(code)||atlas.loadCountry(code)]);const feature=countryFeature(code);if(!feature)throw Error('Country boundary not available');if(active&&!window.WorldStream?.enabled)back();clearCountry();selectedCountry=code;document.body.classList.add('country-focus');const frame=frameFor(feature,country);window.WorldStream?.country(frame.bounds,true);focusLayer=L.geoJSON(frame.feature,{pane:'countryFocus',interactive:false,onEachFeature:typeof WorldMapArt==='undefined'?undefined:WorldMapArt.prepareLand,style:{color:'#5d23af',weight:2.8,opacity:1,fillColor:'#ffd357',fillOpacity:.27}}).addTo(map);focusLayer.bindTooltip(countryName(country),{permanent:true,direction:'center',className:'world-country-label'}).openTooltip([(frame.bounds[0][0]+frame.bounds[1][0])/2,(frame.bounds[0][1]+frame.bounds[1][1])/2]);manualCityNavigation=true;suppressMapEntry=true;try{map.fitBounds(frame.bounds,{paddingTopLeft:[22,225],paddingBottomRight:[22,145],maxZoom:16});}finally{manualCityNavigation=false;suppressMapEntry=false;}document.getElementById('status').textContent=countryName(country);return country;}
window.GameI18n?.onChange?.(()=>{
 if(!selectedCountry||!focusLayer)return;
 const name=countryName(atlas.countries.get(selectedCountry)),status=document.getElementById('status');
 if(status.textContent===focusLayer.getTooltip()?.getContent())status.textContent=name;
 focusLayer.setTooltipContent(name);
});
window.WorldSearch={normalize:norm,bucket,t,countryExact:(c,q)=>countryAliases.get(c.code)?.includes(norm(q)),cityExact,searchCountries,searchCities,searchResidents,rememberResidents,openCity,openResident,showCountry,clearCountry,loadBorders,frameFor,getSelectedCountry:()=>selectedCountry};rememberResidents(currentCity,homes);window.GameI18n?.onChange(()=>{if(selectedCountry&&focusLayer)focusLayer.setTooltipContent(countryName(atlas.countries.get(selectedCountry)));});void loadBorders().catch(()=>{});
})();

