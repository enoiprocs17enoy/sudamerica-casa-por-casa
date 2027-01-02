/* Global, lazy search and country boundaries. Data sources are documented in GEOGRAPHY_SOURCES.md. */
(function(){'use strict';
const atlas=window.WorldAtlas,DATA='releases/9.31.0/search-data/',cache=new Map(),residentCities=new Map(),locales=['it','en','es','fr','pt-BR','de','ar','ja','zh-Hans','id'];
// Keep vowel signs and other meaningful marks in e.g. Hindi and Japanese.
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\u0640\u064b-\u065f\u0670\ufe00-\ufe0f]/g,'').normalize('NFC').toLowerCase().replace(/ς/g,'σ').replace(/ß/g,'ss').replace(/ı/g,'i').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim(),handle=s=>String(s).trim().replace(/^@+/,'').toLowerCase();
const text={loading:['Cerco nel mondo…','Searching worldwide…','Buscando en el mundo…','Recherche mondiale…','Buscando no mundo…','Weltweite Suche…','جارٍ البحث عالميًا…','世界中を検索中…','正在全球搜索…','Mencari di seluruh dunia…'],empty:['Nessun risultato. Prova un altro nome.','No results. Try another name.','Sin resultados. Prueba otro nombre.','Aucun résultat. Essaie un autre nom.','Nenhum resultado. Tente outro nome.','Keine Ergebnisse. Versuche einen anderen Namen.','لا نتائج. جرّب اسمًا آخر.','見つかりません。別の名前をお試しください。','没有结果，请尝试其他名称。','Tidak ada hasil. Coba nama lain.'],error:['Ricerca non disponibile. Riprova.','Search unavailable. Please try again.','Búsqueda no disponible. Inténtalo de nuevo.','Recherche indisponible. Réessaie.','Pesquisa indisponível. Tente novamente.','Suche nicht verfügbar. Bitte erneut versuchen.','البحث غير متاح. حاول مجددًا.','検索できません。もう一度お試しください。','搜索暂不可用，请重试。','Pencarian tidak tersedia. Coba lagi.'],hint:['Scrivi almeno due lettere per cercare una città.','Type at least two letters to find a city.','Escribe al menos dos letras para buscar una ciudad.','Saisis au moins deux lettres pour chercher une ville.','Digite pelo menos duas letras para buscar uma cidade.','Gib mindestens zwei Buchstaben ein, um eine Stadt zu suchen.','اكتب حرفين على الأقل للبحث عن مدينة.','都市の検索には2文字以上入力してください。','请输入至少两个字符搜索城市。','Ketik minimal dua huruf untuk mencari kota.'],country:['Paese o territorio','Country or territory','País o territorio','Pays ou territoire','País ou território','Land oder Gebiet','دولة أو إقليم','国・地域','国家或地区','Negara atau wilayah']};
function t(key){return text[key]?.[Math.max(0,locales.indexOf(window.GameI18n?.locale||'it'))]||key;}
function countryName(c){return window.GameI18n?.country(c.code,c.name)||c.name;}
const countryAliases=new Map();
let formats,extraNames;
function countryKeys(code){
 if(countryAliases.has(code))return countryAliases.get(code);
 const c=atlas.countries.get(code);
 if(!c)return;
 // City and house links don't need region formatters or translated country keys.
 if(!formats){
  formats=[];
  for(const locale of locales)try{formats.push(new Intl.DisplayNames([locale],{type:'region'}))}catch{}
  extraNames=boundaryNames();
 }
 const names=[c.code,c.name,c.originalName];
 for(const format of formats)try{names.push(format.of(c.code))}catch{}
 const keys=new Set(names.filter(Boolean).map(norm));
 for(const name of extraNames[code]?.split('|')||[])keys.add(name);
 const list=[...keys];
 countryAliases.set(code,list);
 return list;
}
function searchCountries(query,limit=4){const q=norm(query);if(!q)return[];return [...atlas.countries.values()].map(c=>({c,names:countryKeys(c.code)})).filter(e=>e.names.some(n=>n.includes(q))).sort((a,b)=>Number(b.names.includes(q))-Number(a.names.includes(q))||countryName(a.c).localeCompare(countryName(b.c))).slice(0,limit).map(e=>e.c);}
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
    const parts=countryKeys(city.countryCode)||[];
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
function loadBorders(){
 if(borderPromise)return borderPromise;
 borderPromise=unpack('countries.json').then(data=>{
  for(const [name,z] of [['countryBorders',450],['countryFocus',451]])if(!map.getPane(name)){
   const pane=map.createPane(name);pane.style.zIndex=z;pane.style.pointerEvents='none';
  }
  borderLayer=L.geoJSON(data,{pane:'countryBorders',interactive:false,
   onEachFeature:typeof WorldMapArt==='undefined'?undefined:WorldMapArt.prepareLand,
   style:{color:'#556783',weight:1.15,opacity:.77,fill:false,smoothFactor:1.3}}).addTo(map);
  map.attributionControl?.addAttribution('Confini: <a href="https://www.naturalearthdata.com/">Natural Earth</a>');
  borderData=data;
  return data;
 }).catch(error=>{borderPromise=null;throw error;});
 return borderPromise;
}
function clearCountry(){if(focusLayer)map.removeLayer(focusLayer);focusLayer=null;selectedCountry=null;document.body.classList.remove('country-focus');}
function countryFeature(code){return borderData?.features.find(f=>f.properties.code===code);}
function frameFor(feature,country){const lng=country.center[1],unwrap=x=>x+360*Math.round((lng-x)/360),polys=feature.geometry.coordinates.map(poly=>poly.map(r=>r.map(p=>[unwrap(p[0]),p[1]]))),boxes=polys.map(p=>{const r=p[0];return{w:Math.min(...r.map(p=>p[0])),e:Math.max(...r.map(p=>p[0])),s:Math.min(...r.map(p=>p[1])),n:Math.max(...r.map(p=>p[1]))};}),distance=b=>Math.hypot(Math.max(b.w-lng,0,lng-b.e),Math.max(b.s-country.center[0],0,country.center[0]-b.n)),main=[...boxes].sort((a,b)=>distance(a)-distance(b)||(b.e-b.w)*(b.n-b.s)-(a.e-a.w)*(a.n-a.s))[0],local=boxes.filter(b=>b.e>=main.w-30&&b.w<=main.e+30&&b.n>=main.s-25&&b.s<=main.n+25);return{feature:{...feature,geometry:{type:'MultiPolygon',coordinates:polys}},bounds:[[Math.max(-85,Math.min(...local.map(b=>b.s))),Math.min(...local.map(b=>b.w))],[Math.min(85,Math.max(...local.map(b=>b.n))),Math.max(...local.map(b=>b.e))]]};}
async function showCountry(code){const country=atlas.countries.get(code);if(!country)return;await Promise.all([loadBorders(),window.WorldDirectory?.selectCountry(code)||atlas.loadCountry(code)]);const feature=countryFeature(code);if(!feature)throw Error('Country boundary not available');if(active&&!window.WorldStream?.enabled)back();clearCountry();selectedCountry=code;document.body.classList.add('country-focus');const frame=frameFor(feature,country);if(window.WorldStream?.enabled)WorldStream.country(frame.bounds,true);focusLayer=L.geoJSON(frame.feature,{pane:'countryFocus',interactive:false,onEachFeature:typeof WorldMapArt==='undefined'?undefined:WorldMapArt.prepareLand,style:{color:'#5d23af',weight:2.8,opacity:1,fillColor:'#ffd357',fillOpacity:.27}}).addTo(map);focusLayer.bindTooltip(countryName(country),{permanent:true,direction:'center',className:'world-country-label'}).openTooltip([(frame.bounds[0][0]+frame.bounds[1][0])/2,(frame.bounds[0][1]+frame.bounds[1][1])/2]);manualCityNavigation=true;suppressMapEntry=true;try{map.fitBounds(frame.bounds,{paddingTopLeft:[22,225],paddingBottomRight:[22,145],maxZoom:16});}finally{manualCityNavigation=false;suppressMapEntry=false;}document.getElementById('status').textContent=countryName(country);return country;}
window.GameI18n?.onChange?.(()=>{
 if(!selectedCountry||!focusLayer)return;
 const name=countryName(atlas.countries.get(selectedCountry)),status=document.getElementById('status');
 if(status.textContent===focusLayer.getTooltip()?.getContent())status.textContent=name;
 focusLayer.setTooltipContent(name);
});
window.WorldSearch={normalize:norm,bucket,t,countryExact:(c,q)=>countryKeys(c.code)?.includes(norm(q)),cityExact,searchCountries,searchCities,searchResidents,rememberResidents,openCity,openResident,showCountry,clearCountry,loadBorders,frameFor,getSelectedCountry:()=>selectedCountry};rememberResidents(currentCity,homes);window.GameI18n?.onChange(()=>{if(selectedCountry&&focusLayer)focusLayer.setTooltipContent(countryName(atlas.countries.get(selectedCountry)));});

// Natural Earth, public domain. From releases/9.31.0/search-data/countries.json,
// properties.aliases only. Normalize with norm, deduplicate and omit keys
// already in world-atlas-data.js (code, name, originalName). The country
// search test checks the complete table against both source files.
function boundaryNames(){
 return {
  AD:"اندورا|অ্যান্ডোরা|andorre|ανδορρα|אנדורה|अण्डोरा|アンドラ|안도라|andora|андорра|انڈورا|安道尔|安道爾",
  AE:"الامارات العربية المتحدة|সংযুক্ত আরব আমিরাত|vereinigte arabische emirate|emiratos arabes unidos|امارات متحده عربی|emirats arabes unis|ηνωμενα αραβικα εμιρατα|איחוד האמירויות הערביות|संयुक्त अरब अमीरात|egyesult arab emirsegek|uni emirat arab|アラブ首長国連邦|아랍에미리트|verenigde arabische emiraten|zjednoczone emiraty arabskie|emirados arabes unidos|объединенные арабские эмираты|forenade arabemiraten|birlesik arap emirlikleri|об єднані арабські емірати|متحدہ عرب امارات|cac tieu vuong quoc a rap thong nhat|阿拉伯联合酋长国|阿拉伯聯合大公國",
  AF:"افغانستان|আফগানিস্তান|afganistan|αφγανισταν|אפגניסטן|अफ़्गानिस्तान|afganisztan|アフガニスタン|아프가니스탄|afeganistao|афганистан|афганістан|阿富汗",
  AG:"antigua and barb|انتيغوا وباربودا|অ্যান্টিগুয়া ও বার্বুডা|antigua und barbuda|antigua y barbuda|انتیگوا و باربودا|antigua et barbuda|αντιγκουα και μπαρμπουντα|אנטיגואה וברבודה|अण्टीगुआ और बारबूडा|antigua es barbuda|antigua dan barbuda|アンティグア バーブーダ|앤티가 바부다|antigua en barbuda|antigua i barbuda|антигуа и барбуда|antigua och barbuda|antigua ve barbuda|антигуа і барбуда|اینٹیگوا و باربوڈا|antigua va barbuda|安提瓜和巴布达|安地卡及巴布達",
  AI:"انغويلا|এ্যাঙ্গুইলা|anguila|انگویلا|ανγκουιλα|אנגווילה|अंगुइला|アンギラ|앵귈라|ангилья|ангілья|اینگویلا|安圭拉|安吉拉",
  AL:"البانيا|আলবেনিয়া|albanien|البانی|albanie|αλβανια|אלבניה|अल्बानिया|アルバニア|알바니아|албания|arnavutluk|албанія|البانیا|阿尔巴尼亚|阿爾巴尼亞",
  AM:"ارمينيا|আর্মেনিয়া|armenien|ارمنستان|armenie|αρμενια|ארמניה|आर्मीनिया|ormenyorszag|アルメニア|아르메니아|армения|ermenistan|вірменія|ارمینیا|亚美尼亚|亞美尼亞",
  AO:"انغولا|অ্যাঙ্গোলা|انگولا|ανγκολα|אנגולה|अंगोला|アンゴラ|앙골라|ангола|安哥拉",
  AR:"الارجنتين|আর্জেন্টিনা|argentinien|ارژانتین|argentine|αργεντινη|ארגנטינה|अर्जेण्टीना|アルゼンチン|아르헨티나|argentinie|argentyna|аргентина|arjantin|ارجنٹاين|阿根廷",
  AS:"ساموا الامريكية|মার্কিন সামোয়া|amerikanisch samoa|samoa estadounidense|ساموای امریکا|samoa americaines|αμερικανικη σαμοα|סמואה האמריקנית|अमेरिकी समोआ|amerikai szamoa|samoa amerika|アメリカ領サモア|아메리칸사모아|amerikaans samoa|samoa amerykanskie|samoa americana|американское самоа|amerikanska samoa|amerikan samoasi|східне самоа|امریکی سمووا|samoa thuoc my|美属萨摩亚|美屬薩摩亞",
  AT:"النمسا|অস্ট্রিয়া|osterreich|اتریش|autriche|αυστρια|אוסטריה|ऑस्ट्रिया|ausztria|オーストリア|오스트리아|oostenrijk|австрия|osterrike|avusturya|австрія|اسٹریا|ao|奥地利|奧地利",
  AU:"استراليا|অস্ট্রেলিয়া|australien|استرالیا|australie|αυστραλια|אוסטרליה|ऑस्ट्रेलिया|ausztralia|オーストラリア|오스트레일리아|австралия|avustralya|австралія|اسٹریلیا|uc|澳大利亚|澳大利亞|indian ocean ter|indian ocean territories|اقاليم المحيط الهندي الاسترالية|অস্ট্রেলীয় ভারত মহাসাগর অঞ্চল|australische territorien im indischen ozean|australian indian ocean territories|territorios australianos del oceano indico|سرزمینهای اقیانوس هند استرالیا|territoires exterieurs australiens de l ocean indien|αυστραλεζικο εδαφοσ ινδικου ωκεανου|טריטוריה של האוקיינוס ההודי|हिंद महासागर के ऑस्ट्रेलियाई क्षेत्र|ausztral indiai oceani terulet|wilayah samudra hindia australia|オーストラリア領インド洋地域|호주령 인도양 지역|australische territoria van de indische oceaan|australijskie terytorium oceanu indyjskiego|territorios australianos do oceano indico|австралииские территории в индииском океане|australienska indiska oceanens havsomrade|австраліиські територіі в індіиському океані|اسٹریلین انڈین اوشین تیریتورییس|vung lanh tho an đo duong thuoc uc|澳屬印度洋領地|ashmore and cartier is|ashmore and cartier islands|جزر اشمور وكارتيير|আসমর এবং কার্টিয়ে দ্বীপপুঞ্জ|ashmore und cartierinseln|islas ashmore y cartier|جزیرههای اشمور و کارتیر|iles ashmore et cartier|ασμορ και καρτιε νησια|איי אשמור וקרטייה|एशमोर और कार्टियर द्वीप समूह|ashmore es cartier szigetek|kepulauan ashmore dan cartier|isole ashmore e cartier|アシュモア カルティエ諸島|애시모어 카르티에 제도|ashmore en cartiereilanden|wyspy ashmore i cartiera|ilhas ashmore e cartier|острова ашмор и картье|ashmore och cartieroarna|ashmore ve cartier adalari|острови ашмор і картьє|جزاير ایشمور و کارٹیر|quan đao ashmore va cartier|阿什莫尔和卡捷群岛|亞什摩及卡地爾群島",
  AW:"اروبا|আরুবা|αρουμπα|ארובה|अरूबा|アルバ|아루바|аруба|阿鲁巴|阿魯巴",
  AX:"aland|جزر اولاند|অলান্দ দ্বীপপুঞ্জ|جزایر الند|ωλαντ|אולנד|ऑलैण्ड द्वीपसमूह|オーランド諸島|올란드 제도|wyspy alandzkie|аландские острова|аландські острови|جزاير ایلانڈ|奥兰|奧蘭",
  AZ:"اذربيجان|আজারবাইজান|aserbaidschan|azerbaiyan|جمهوری اذربایجان|azerbaidjan|αζερμπαιτζαν|אזרבייג ן|अज़रबैजान|azerbajdzsan|アゼルバイジャン|아제르바이잔|azerbeidzjan|azerbejdzan|azerbaijao|азербаиджан|azerbajdzjan|azerbaycan|اذربايیجان|阿塞拜疆|亞塞拜然",
  BA:"bosnia and herz|البوسنة والهرسك|বসনিয়া ও হার্জেগোভিনা|bosnien und herzegowina|bosnia y herzegovina|بوسنی و هرزگوین|bosnie herzegovine|βοσνια και ερζεγοβινη|בוסניה והרצגובינה|बॉस्निया और हर्ज़ेगोविना|bosznia hercegovina|bosnia dan herzegovina|ボスニア ヘルツェゴビナ|보스니아 헤르체고비나|bosnie en herzegovina|bosnia i hercegowina|bosnia e herzegovina|босния и герцеговина|bosnien och hercegovina|bosna hersek|боснія і герцеговина|بوسنیا و ہرزیگووینا|bosna va hercegovina|波斯尼亚和黑塞哥维那|波士尼亞與赫塞哥維納",
  BB:"باربادوس|বার্বাডোস|barbade|μπαρμπαντοσ|ברבדוס|बारबाडोस|バルバドス|바베이도스|барбадос|بارباڈوس|巴巴多斯|巴貝多",
  BD:"بنغلاديش|বাংলাদেশ|bangladesch|banglades|بنگلادش|μπανγκλαντεσ|בנגלדש|बांग्लादेश|バングラデシュ|방글라데시|bangladesz|бангладеш|بنگلہ دیش|孟加拉国|孟加拉",
  BE:"بلجيكا|বেলজিয়াম|belgien|belgica|بلژیک|belgique|βελγιο|בלגיה|बेल्जियम|belgia|ベルギー|벨기에|belgie|бельгия|belcika|бельгія|بلجيیم|bi|比利时|比利時",
  BF:"بوركينا فاسو|বুর্কিনা ফাসো|بورکینافاسو|μπουρκινα φασο|בורקינה פאסו|बुर्किना फासो|ブルキナファソ|부르키나파소|буркина фасо|буркіна фасо|برکینا فاسو|布基纳法索|布基納法索",
  BG:"بلغاريا|বুলগেরিয়া|bulgarien|بلغارستان|bulgarie|βουλγαρια|בולגריה|बुल्गारिया|ブルガリア|불가리아|bulgarije|bułgaria|болгария|bulgaristan|болгарія|بلغاریہ|保加利亚|保加利亞",
  BH:"البحرين|বাহরাইন|barein|بحرین|μπαχρειν|בחריין|बहरीन|バーレーン|바레인|bahrajn|бахреин|bahreyn|巴林",
  BI:"بوروندي|বুরুন্ডি|بوروندی|μπουρουντι|בורונדי|बुरुण्डी|ブルンジ|부룬디|бурунди|бурунді|برونڈی|布隆迪|蒲隆地",
  BJ:"بنين|বেনিন|بنین|μπενιν|בנין|बेनिन|ベナン|베냉|benim|бенин|бенін|بینن|贝宁|貝南",
  BL:"st barthelemy|سان بارتيلمي|সেন্ট বার্থেলেমি|san bartolome|سنت بارثلمی|αγιοσ βαρθολομαιοσ|סן ברתלמי|सेंट बार्थेलेमी|サン バルテルミー島|생바르텔레미|coletividade de sao bartolomeu|сен бартелеми|сен бартельмі|سینٹ بارتھیملے|圣巴泰勒米|聖巴瑟米",
  BM:"برمودا|বারমুডা|bermudas|bermudes|βερμουδεσ|ברמודה|बरमूडा|バミューダ諸島|버뮤다|bermudy|бермудские острова|бермудські острови|百慕大|百慕達",
  BN:"brunei darussalam|بروناي|ব্রুনাই|برونيی|μπρουνει|ברוניי|ब्रुनेई|ブルネイ|브루나이|брунеи|برونايی دار السلام|文莱|汶萊",
  BO:"بوليفيا|বলিভিয়া|bolivien|بولیوی|bolivie|βολιβια|בוליביה|बोलिविया|ボリビア|볼리비아|boliwia|боливия|bolivya|болівія|بولیویا|玻利维亚|玻利維亞",
  BQ:"caribbean netherlands|الجزر الكاريبية الهولندية|ক্যারিবিয়ান নেদারল্যান্ডস|karibische niederlande|caribe neerlandes|جزایر کارايیب هلند|pays bas caribeens|καραιβικεσ κατω χωρεσ|הולנד הקריבית|कैरीबियन नीदरलैंड्स|karibi hollandia|kepulauan bes|paesi bassi caraibici|ボネール シント ユースタティウスおよびサバ|카리브 네덜란드|caribisch nederland|niderlandy karaibskie|paises baixos caribenhos|бонэир|karibiska nederlanderna|karayip hollandasi|нідерландські карибські острови|کیریبین نیدرلینڈز|caribe ha lan|荷兰加勒比区|荷蘭加勒比區",
  BR:"البرازيل|ব্রাজিল|brasilien|brasil|برزیل|bresil|βραζιλια|ברזיל|ब्राज़ील|brazilia|ブラジル|브라질|brazilie|brazylia|бразилия|brezilya|бразилія|برازیل|巴西",
  BS:"bahamas the|باهاماس|বাহামা দ্বীপপুঞ্জ|the bahamas|باهاما|μπαχαμεσ|איי בהאמה|बहामास|bahama szigetek|bahama|バハマ|바하마|bahama s|bahamy|багамские острова|bahamalar|багамські острови|بہاماس|巴哈马|巴哈馬",
  BT:"بوتان|ভুটান|butan|bhoutan|μπουταν|בהוטן|भूटान|ブータン|부탄|butao|бутан|بھوٹان|不丹",
  BW:"بوتسوانا|বতসোয়ানা|botsuana|μποτσουανα|בוטסואנה|बोत्सवाना|ボツワナ|보츠와나|ботсвана|botsvana|بوٹسوانا|博茨瓦纳|波札那",
  BY:"بيلاروسيا|বেলারুশ|bielorrusia|بلاروس|bielorussie|λευκορωσια|בלארוס|बेलारूस|feheroroszorszag|ベラルーシ|벨라루스|wit rusland|białorus|bielorrussia|белоруссия|beyaz rusya|білорусь|بیلاروس|白俄罗斯|白俄羅斯",
  BZ:"بليز|বেলিজ|belice|بلیز|μπελιζ|בליז|बेलीज़|ベリーズ|벨리즈|белиз|беліз|بیلیز|伯利兹|貝里斯",
  CA:"كندا|কানাডা|kanada|کانادا|καναδασ|קנדה|कनाडा|カナダ|캐나다|канада|کینیڈا|加拿大",
  CC:"cocos is|cocos keeling islands|جزر كوكوس|কোকোস|kokosinseln|cocos|islas cocos|جزایر کوکوس|iles cocos|νησια κοκοσ|איי קוקוס|कोकोस|kokusz|kepulauan cocos|isole cocos|ココス諸島|코코스 제도|cocoseilanden|wyspy kokosowe|ilhas cocos|кокосовые острова|kokosoarna|cocos adalari|кокосові острови|جزاير کوکوس|quan đao cocos|科科斯 基林 群岛|科科斯 基林 群島",
  CD:"dem rep congo|congo democratic republic of the|congo dem rep|جمهورية الكونغو الديمقراطية|গণতান্ত্রিক কঙ্গো প্রজাতন্ত্র|demokratische republik kongo|republica democratica del congo|جمهوری دموکراتیک کنگو|republique democratique du congo|λαικη δημοκρατια του κονγκο|הרפובליקה הדמוקרטית של קונגו|कांगो लोकतान्त्रिक गणराज्य|kongoi demokratikus koztarsasag|republik demokratik kongo|repubblica democratica del congo|コンゴ民主共和国|콩고 민주 공화국|demokratyczna republika konga|republica democratica do congo|демократическая республика конго|kongo kinshasa|demokratik kongo cumhuriyeti|демократична республіка конго|جمہوری جمہوریہ کانگو|cong hoa dan chu congo|刚果民主共和国|剛果民主共和國",
  CF:"central african rep|جمهورية افريقيا الوسطى|মধ্য আফ্রিকান প্রজাতন্ত্র|zentralafrikanische republik|republica centroafricana|جمهوری افریقای مرکزی|republique centrafricaine|κεντροαφρικανικη δημοκρατια|הרפובליקה המרכז אפריקאית|मध्य अफ़्रीकी गणराज्य|kozep afrikai koztarsasag|republik afrika tengah|中央アフリカ共和国|중앙아프리카 공화국|centraal afrikaanse republiek|republika srodkowoafrykanska|republica centro africana|центральноафриканская республика|centralafrikanska republiken|orta afrika cumhuriyeti|центральноафриканська республіка|وسطی افریقی جمہوریہ|cong hoa trung phi|中非共和国|中非共和國",
  CG:"congo|congo republic of the|congo rep|جمهورية الكونغو|কঙ্গো প্রজাতন্ত্র|republik kongo|republica del congo|جمهوری کنگو|republique du congo|δημοκρατια του κονγκο|הרפובליקה של קונגו|कांगो गणराज्य|kongoi koztarsasag|repubblica del congo|コンゴ共和国|콩고 공화국|kongo|republica do congo|республика конго|kongo brazzaville|kongo cumhuriyeti|республіка конго|جمہوریہ کانگو|cong hoa congo|刚果共和国|剛果共和國",
  CH:"سويسرا|সুইজারল্যান্ড|schweiz|suiza|سويیس|suisse|ελβετια|שווייץ|स्विट्ज़रलैण्ड|svajc|swiss|スイス|스위스|zwitserland|szwajcaria|suica|швеицария|isvicre|швеицарія|سویٹزرلینڈ|thuy si|瑞士",
  CI:"cote d ivoire|ساحل العاج|কোত দিভোয়ার|elfenbeinkuste|costa de marfil|ساحل عاج|ακτη ελεφαντοστου|חוף השנהב|कोत दिव्वार|elefantcsontpart|pantai gading|コートジボワール|코트디부아르|ivoorkust|wybrzeze kosci słoniowej|costa do marfim|кот д ивуар|elfenbenskusten|fildisi sahili|кот д івуар|کوت داوواغ|bo bien nga|科特迪瓦|象牙海岸",
  CK:"cook is|جزر كوك|কুক দ্বীপপুঞ্জ|cookinseln|islas cook|جزایر کوک|iles cook|νησοι κουκ|איי קוק|कुक द्वीपसमूह|cook szigetek|kepulauan cook|クック諸島|쿡 제도|cookeilanden|wyspy cooka|ilhas cook|острова кука|cookoarna|cook adalari|острови кука|جزاير کک|quan đao cook|库克群岛|庫克群島",
  CL:"تشيلي|চিলি|شیلی|chili|χιλη|צ ילה|चिली|チリ|칠레|чили|sili|чилі|چلی|智利",
  CM:"الكاميرون|ক্যামেরুন|kamerun|کامرون|cameroun|καμερουν|קמרון|कैमरुन|カメルーン|카메룬|kameroen|camaroes|камерун|کیمرون|喀麦隆|喀麥隆",
  CN:"الصين|গণচীন|volksrepublik china|people s republic of china|جمهوری خلق چین|republique populaire de chine|λαικη δημοκρατια τησ κινασ|הרפובליקה העממית של סין|चीनी जनवादी गणराज्य|kina|republik rakyat tiongkok|中華人民共和国|중화인민공화국|volksrepubliek china|chinska republika ludowa|китаиская народная республика|cin halk cumhuriyeti|китаиська народна республіка|عوامی جمہوریہ چین|trung quoc|中华人民共和国|中華人民共和國",
  CO:"كولومبيا|কলম্বিয়া|kolumbien|کلمبیا|colombie|κολομβια|קולומביה|कोलम्बिया|kolumbia|kolombia|コロンビア|콜롬비아|колумбия|kolombiya|колумбія|کولمبیا|哥伦比亚|哥倫比亞",
  CR:"كوستاريكا|কোস্টা রিকা|کاستاریکا|κοστα ρικα|קוסטה ריקה|कोस्टा रीका|kosta rika|コスタリカ|코스타리카|kostaryka|коста рика|کوسٹاریکا|哥斯达黎加|哥斯大黎加",
  CU:"كوبا|কিউবা|kuba|کوبا|κουβα|קובה|क्यूबा|キューバ|쿠바|куба|کیوبا|古巴",
  CV:"republic of cabo verde|الراس الاخضر|কাবু ভের্দি|kap verde|cape verde|کیپ ورد|cap vert|πρασινο ακρωτηριο|כף ורדה|केप वर्दे|zold foki koztarsasag|tanjung verde|カーボベルデ|카보베르데|kaapverdie|republika zielonego przyladka|кабо верде|yesil burun adalari|کیپ ورڈی|佛得角|維德角",
  CW:"كوراساو|কিউরাসাও|curazao|کوراسايو|κουρασαο|קוראסאו|कुराकाओ|キュラソー|퀴라소|кюрасао|کیوراساو|库拉索|古拉索",
  CX:"christmas i|جزيرة عيد الميلاد|ক্রিসমাস দ্বীপমালা|weihnachtsinsel|isla de navidad|جزیره کریسمس|ile christmas|νησοσ των χριστουγεννων|חג המולד|क्रिसमस द्वीप|karacsony sziget|pulau natal|isola di natale|クリスマス島|크리스마스섬|christmaseiland|wyspa bozego narodzenia|ilha christmas|остров рождества|julon|christmas adasi|острів різдва|جزیرہ کرسمس|đao christmas|聖誕島",
  CY:"قبرص|সাইপ্রাস|republik zypern|chipre|قبرس|chypre|κυπροσ|קפריסין|साइप्रस|ciprus|siprus|キプロス|키프로스|cypr|кипр|cypern|kibris cumhuriyeti|кіпр|cong hoa sip|塞浦路斯|賽普勒斯",
  CZ:"czech republic|cesko|التشيك|চেক প্রজাতন্ত্র|tschechien|republica checa|جمهوری چک|tchequie|τσεχια|צ כיה|चेक गणराज्य|csehorszag|republik ceko|repubblica ceca|チェコ|체코|tsjechie|czechy|chequia|чехия|tjeckien|cek cumhuriyeti|чехія|چیک جمہوریہ|cong hoa sec|捷克|捷克共和國",
  DE:"المانيا|জার্মানি|deutschland|alemania|المان|allemagne|γερμανια|גרמניה|जर्मनी|nemetorszag|jerman|ドイツ|독일|duitsland|niemcy|alemanha|германия|tyskland|almanya|німеччина|جرمنی|đuc|德国|德國",
  DJ:"جيبوتي|জিবুতি|dschibuti|yibuti|جیبوتی|τζιμπουτι|ג יבוטי|जिबूती|dzsibuti|ジブチ|지부티|dzibuti|джибути|cibuti|джибуті|جبوتی|吉布提|吉布地",
  DK:"الدنمارك|ডেনমার্ক|danemark|dinamarca|دانمارک|δανια|דנמרק|डेनमार्क|dania|デンマーク|덴마크|denemarken|дания|danmark|danimarka|данія|ڈنمارک|đan mach|丹麦|丹麥",
  DM:"دومينيكا|ডোমিনিকা|دومینیکا|dominique|δομινικα|דומיניקה|डोमिनिका|dominikai kozosseg|dominika|ドミニカ国|도미니카 연방|доминика|домініка|ڈومینیکا|多米尼克",
  DO:"dominican rep|جمهورية الدومينيكان|ডোমিনিকান প্রজাতন্ত্র|dominikanische republik|republica dominicana|جمهوری دومینیکن|republique dominicaine|δομινικανη δημοκρατια|הרפובליקה הדומיניקנית|डोमिनिकन गणराज्य|dominikai koztarsasag|republik dominika|ドミニカ共和国|도미니카 공화국|dominicaanse republiek|dominikana|доминиканская республика|dominikanska republiken|dominik cumhuriyeti|домініканська республіка|جمہوریہ ڈومینیکن|cong hoa dominica|多米尼加|多明尼加",
  DZ:"الجزاير|আলজেরিয়া|algerien|argelia|الجزایر|algerie|αλγερια|אלג יריה|अल्जीरिया|aljazair|アルジェリア|알제리|algerije|algieria|алжир|algeriet|cezayir|阿尔及利亚|阿爾及利亞",
  EC:"الاكوادور|ইকুয়েডর|اکوادور|equateur|εκουαδορ|אקוודור|ईक्वाडोर|ekuador|エクアドル|에콰도르|ekwador|equador|эквадор|ekvador|еквадор|ایکواڈور|厄瓜多尔|厄瓜多爾",
  EE:"استونيا|এস্তোনিয়া|estland|استونی|estonie|εσθονια|אסטוניה|एस्टोनिया|esztorszag|エストニア|에스토니아|эстония|estonya|естонія|استونیا|爱沙尼亚|愛沙尼亞",
  EG:"egypt arab rep|مصر|মিশর|agypten|egipto|egypte|αιγυπτοσ|מצרים|मिस्र|egyiptom|mesir|エジプト|이집트|egipt|egito|египет|egypten|misir|єгипет|ai cap|埃及",
  EH:"w sahara|الصحراء الغربية|পশ্চিম সাহারা|westsahara|sahara occidental|صحرای غربی|δυτικη σαχαρα|סהרה המערבית|पश्चिमी सहारा|nyugat szahara|sahara barat|西サハラ|서사하라|westelijke sahara|sahara zachodnia|sara ocidental|западная сахара|vastsahara|bati sahra|західна сахара|مغربی صحارا|tay sahara|西撒哈拉",
  ER:"اريتريا|ইরিত্রিয়া|اریتره|erythree|ερυθραια|אריתריאה|इरित्रिया|エリトリア|에리트레아|erytrea|eritreia|эритрея|eritre|еритрея|اریتریا|厄立特里亚|厄利垂亞",
  ES:"اسبانيا|স্পেন|spanien|espana|اسپانیا|espagne|ισπανια|ספרד|स्पेन|spanyolorszag|spanyol|スペイン|스페인|spanje|hiszpania|espanha|испания|ispanya|іспанія|ہسپانیہ|tay ban nha|西班牙",
  ET:"اثيوبيا|ইথিওপিয়া|athiopien|اتیوپی|ethiopie|αιθιοπια|אתיופיה|इथियोपिया|エチオピア|에티오피아|эфиопия|etiopien|etiyopya|ефіопія|ایتھوپیا|埃塞俄比亚|衣索比亞",
  FI:"فنلندا|ফিনল্যান্ড|finnland|فنلاند|finlande|φινλανδια|פינלנד|फ़िनलैण्ड|finnorszag|フィンランド|핀란드|финляндия|finlandiya|фінляндія|فن لینڈ|phan lan|芬兰|芬蘭",
  FJ:"فيجي|ফিজি|fidschi|fiyi|فیجی|fidji|φιτζι|פיג י|फ़िजी|fidzsi szigetek|フィジー|피지|fidzi|фиджи|фіджі|فجی|斐济|斐濟",
  FK:"falkland is|falkland islands malvinas|falkland islands islas malvinas|islas malvinas|جزر فوكلاند|ফকল্যান্ড দ্বীপপুঞ্জ|falklandinseln|جزایر فالکلند|iles malouines|νησοι φωκλαντ|איי פוקלנד|फ़ॉकलैंड द्वीपसमूह|falkland szigetek|kepulauan falkland|フォークランド諸島|포클랜드 제도|falklandeilanden|falklandy|ilhas malvinas|фолклендские острова|falklandsoarna|falkland adalari|фолклендські острови|جزاير فاکلینڈ|quan đao falkland|福克兰群岛|福克蘭群島",
  FM:"federated states of micronesia|micronesia federated states of|ولايات ميكرونيسيا المتحدة|মাইক্রোনেশিয়া যুক্তরাজ্য|foderierte staaten von mikronesien|estados federados de micronesia|میکرونزی|etats federes de micronesie|ομοσπονδεσ πολιτειεσ τησ μικρονησιασ|מיקרונזיה|माइक्रोनेशिया के संघीकृत राज्य|mikroneziai szovetsegi allamok|mikronesia|stati federati di micronesia|ミクロネシア連邦|미크로네시아 연방|mikronezja|микронезия|mikronesiska federationen|mikronezya|мікронезія|مايیکرونیشیا|密克罗尼西亚联邦|密克羅尼西亞聯邦",
  FO:"faeroe is|faeroe islands|جزر فارو|ফ্যারো দ্বীপপুঞ্জ|faroer|islas feroe|جزایر فارو|iles feroe|νησοι φεροεσ|איי פארו|फ़रो द्वीपसमूह|feroer|kepulauan faroe|fær øer|フェロー諸島|페로 제도|faeroer|wyspy owcze|ilhas feroe|фарерские острова|faroarna|faroe adalari|фарерські острови|جزايرفارو|quan đao faroe|法罗群岛|法羅群島",
  FR:"فرنسا|ফ্রান্স|frankreich|فرانسه|γαλλια|צרפת|फ़्रान्स|franciaorszag|prancis|フランス|프랑스|frankrijk|francja|franca|франция|frankrike|fransa|франція|فرانس|phap|法国|法國",
  GA:"الغابون|গ্যাবন|gabun|گابن|γκαμπον|גבון|गबॉन|ガボン|가봉|gabao|габон|گیبون|加蓬|加彭",
  GB:"المملكة المتحدة|যুক্তরাজ্য|vereinigtes konigreich|reino unido|بریتانیا|royaume uni|ηνωμενο βασιλειο|הממלכה המאוחדת|यूनाइटेड किंगडम|egyesult kiralysag|britania raya|イギリス|영국|verenigd koninkrijk|wielka brytania|великобритания|storbritannien|birlesik krallik|велика британія|مملکت متحدہ|vuong quoc lien hiep anh va bac ireland|英国|英國",
  GD:"غرينادا|গ্রেনাডা|granada|گرنادا|grenade|γρεναδα|גרנדה|ग्रेनाडा|グレナダ|그레나다|гренада|گریناڈا|格林纳达|格瑞那達",
  GE:"جورجيا|জর্জিয়া|georgien|گرجستان|georgie|γεωργια|גאורגיה|जॉर्जिया|gruzia|ジョージア|조지아|gruzja|грузия|gurcistan|грузія|جارجیا|格鲁吉亚|喬治亞",
  GF:"غويانا الفرنسية|ফরাসি গায়ানা|franzosisch guayana|guayana francesa|گویان فرانسه|guyane|γαλλικη γουιανα|גיאנה הצרפתית|फ़्रान्सीसी गुयाना|francia guyana|guyana perancis|フランス領ギアナ|프랑스령 기아나|frans guyana|gujana francuska|guiana francesa|французская гвиана|franska guyana|fransiz guyanasi|французька гвіана|فرانسیسی گیانا|guyane thuoc phap|法属圭亚那|法屬圭亞那",
  GG:"غيرنزي|গার্নসি|گرنزی|guernesey|γκερνσει|גרנזי|ग्वेर्नसे|guernsey bailiffseg|ガーンジー|건지섬|гернси|гернсі|根西",
  GH:"غانا|ঘানা|غنا|γκανα|גאנה|घाना|ガーナ|가나|gana|гана|گھانا|加纳|迦納",
  GI:"جبل طارق|জিব্রাল্টার|γιβραλταρ|גיברלטר|जिब्राल्टर|ジブラルタル|지브롤터|гибралтар|cebelitarik|гібралтар|جبل الطارق|直布罗陀|直布羅陀",
  GL:"جرينلاند|গ্রিনল্যান্ড|gronland|گرینلند|groenland|γροιλανδια|גרינלנד|ग्रीनलैण्ड|グリーンランド|그린란드|grenlandia|гренландия|гренландія|گرین لینڈ|格陵兰|格陵蘭",
  GM:"the gambia|gambia the|غامبيا|গাম্বিয়া|گامبیا|gambie|γκαμπια|גמביה|गाम्बिया|ガンビア|감비아|гамбия|gambiya|гамбія|گیمبیا|冈比亚|甘比亞",
  GN:"غينيا|গিনি|گینه|guinee|γουινεα|גינאה|गिनी|ギニア|기니|gwinea|guine|гвинея|gine|гвінея|جمہوریہ گنی|几内亚|幾內亞",
  GP:"غوادلوب|গুয়াদলুপ|guadalupe|جزیره گوادلوپ|γουαδελουπη|גוואדלופ|गुआदेलूप|グアドループ|과들루프|gwadelupa|гваделупа|گواڈیلوپ|瓜德罗普|瓜德羅普",
  GQ:"eq guinea|غينيا الاستوايية|বিষুবীয় গিনি|aquatorialguinea|guinea ecuatorial|گینه استوایی|guinee equatoriale|ισημερινη γουινεα|גינאה המשוונית|भूमध्यरेखीय गिनी|egyenlitoi guinea|guinea khatulistiwa|赤道ギニア|적도 기니|equatoriaal guinea|gwinea rownikowa|guine equatorial|экваториальная гвинея|ekvatorialguinea|ekvator ginesi|екваторіальна гвінея|استوايی گنی|guinea xich đao|赤道几内亚|赤道幾內亞",
  GR:"اليونان|গ্রিস|griechenland|یونان|grece|ελλαδα|יוון|यूनान|gorogorszag|yunani|ギリシャ|그리스|griekenland|grecja|греция|grekland|yunanistan|греція|hy lap|希腊|希臘",
  GS:"s geo and the is|south georgia and the islands|جورجيا الجنوبية وجزر ساندويتش الجنوبية|দক্ষিণ জর্জিয়া ও দক্ষিণ স্যন্ডউইচ দ্বীপপুঞ্জ|sudgeorgien und die sudlichen sandwichinseln|islas georgias del sur y sandwich del sur|جزایر جورجیای جنوبی و ساندویچ جنوبی|georgie du sud et les iles sandwich du sud|νησοι νοτια γεωργια και νοτιεσ σαντουιτσ|איי ג ורג יה הדרומית ואיי סנדוויץ הדרומיים|दक्षिण जॉर्जिया एवं दक्षिण सैंडविच द्वीप समूह|deli georgia es deli sandwich szigetek|georgia selatan dan kepulauan sandwich selatan|georgia del sud e isole sandwich meridionali|サウスジョージア サウスサンドウィッチ諸島|사우스조지아 사우스샌드위치 제도|zuid georgia en de zuidelijke sandwicheilanden|georgia południowa i sandwich południowy|ilhas georgia do sul e sandwich do sul|южная георгия и южные сандвичевы острова|sydgeorgien och sydsandwichoarna|guney georgia ve guney sandwich adalari|південна джорджія та південні сандвічеві острови|جنوبی جارجیا و جزاير جنوبی سینڈوچ|nam georgia va quan đao nam sandwich|南乔治亚和南桑威奇群岛|南喬治亞與南桑威奇",
  GT:"غواتيمالا|গুয়াতেমালা|گواتمالا|γουατεμαλα|גואטמלה|ग्वाटेमाला|グアテマラ|과테말라|gwatemala|гватемала|گواتیمالا|危地马拉|瓜地馬拉",
  GU:"غوام|গুয়াম|گوام|γκουαμ|גואם|गुआम|グアム|괌|гуам|关岛|關島",
  GW:"غينيا بيساو|গিনি বিসাউ|guinea bisau|گینه بیسايو|guinee bissau|γουινεα μπισσαου|גינאה ביסאו|गिनी बिसाऊ|bissau guinea|ギニアビサウ|기니비사우|gwinea bissau|guine bissau|гвинея бисау|gine bissau|гвінея бісау|گنی بساو|几内亚比绍|幾內亞比索",
  GY:"غيانا|গায়ানা|گویان|γουιανα|גיאנה|गयाना|ガイアナ|가이아나|gujana|guiana|гаиана|гаяна|گیانا|圭亚那|圭亞那",
  HK:"hong kong sar china|هونغ كونغ|হংকং|hongkong|هنگ کنگ|χονγκ κονγκ|הונג קונג|हांगकांग|香港|홍콩|гонконг|ہانگ کانگ",
  HN:"هندوراس|হন্ডুরাস|ονδουρα|הונדורס|हौण्डुरस|ホンジュラス|온두라스|гондурас|ہونڈوراس|洪都拉斯|宏都拉斯",
  HR:"كرواتيا|ক্রোয়েশিয়া|kroatien|croacia|کرواسی|croatie|κροατια|קרואטיה|क्रोएशिया|horvatorszag|kroasia|クロアチア|크로아티아|kroatie|chorwacja|хорватия|hirvatistan|хорватія|کروشیا|克罗地亚|克羅地亞",
  HT:"هايتي|হাইতি|هايیتی|αιτη|האיטי|हैती|ハイチ|아이티|республика гаити|гаіті|ہیٹی|海地",
  HU:"المجر|হাঙ্গেরি|ungarn|hungria|مجارستان|hongrie|ουγγαρια|הונגריה|हंगरी|magyarorszag|hongaria|ハンガリー|헝가리|hongarije|wegry|венгрия|ungern|macaristan|угорщина|ہنگری|匈牙利",
  ID:"اندونيسيا|ইন্দোনেশিয়া|indonesien|اندونزی|indonesie|ινδονησια|אינדונזיה|इंडोनेशिया|indonezia|インドネシア|인도네시아|indonezja|индонезия|endonezya|індонезія|انڈونیشیا|印度尼西亚|印度尼西亞",
  IE:"جمهورية ايرلندا|প্রজাতন্ত্রী আয়ারল্যান্ড|irland|ایرلند|irlande|δημοκρατια τησ ιρλανδιασ|אירלנד|आयरलैण्ड|irorszag|republik irlandia|アイルランド|아일랜드|ierland|irlandia|republica da irlanda|ирландия|ірландія|جمہوریہ ايرلینڈ|cong hoa ireland|爱尔兰|愛爾蘭",
  IL:"اسراييل|ইসরায়েল|اسرايیل|ισραηλ|ישראל|इज़राइल|izrael|イスラエル|이스라엘|израиль|israil|ізраіль|以色列",
  IM:"جزيرة مان|আইল অব ম্যান|isla de man|جزیره من|ile de man|νησοσ του μαν|האי מאן|आइल ऑफ़ मैन|man|pulau man|マン島|맨섬|wyspa man|ilha de man|остров мэн|man adasi|острів мен|ايل اف مین|đao man|马恩岛|曼島",
  IN:"الهند|ভারত|indien|هند|inde|ινδια|הודו|भारत|インド|인도|indie|индия|hindistan|індія|بھارت|an đo|印度",
  IO:"br indian ocean ter|اقليم المحيط الهندي البريطاني|ব্রিটিশ ভারত মহাসাগরীয় এলাকা|britisches territorium im indischen ozean|territorio britanico del oceano indico|قلمرو بریتانیا در اقیانوس هند|territoire britannique de l ocean indien|βρετανικο εδαφοσ ινδικου ωκεανου|הטריטוריה הבריטית באוקיינוס ההודי|ब्रिटिश हिंद महासागर क्षेत्र|brit indiai oceani terulet|wilayah samudra hindia britania|イギリス領インド洋地域|영국령 인도양 지역|brits indische oceaanterritorium|brytyjskie terytorium oceanu indyjskiego|territorio britanico do oceano indico|британская территория в индииском океане|brittiska territoriet i indiska oceanen|britanya hint okyanusu topraklari|британська територія в індіиському океані|برطانوی بحرہند کا خطہ|lanh tho an đo duong thuoc anh|英属印度洋领地|英屬印度洋領地",
  IQ:"العراق|ইরাক|irak|عراق|ιρακ|עיראק|इराक|イラク|이라크|iraque|ирак|ірак|伊拉克",
  IR:"iran islamic rep|ايران|ইরান|ایران|ιραν|איראן|ईरान|イラン|이란|irao|иран|іран|伊朗",
  IS:"ايسلندا|আইসল্যান্ড|island|islandia|ایسلند|islande|ισλανδια|איסלנד|आइसलैण्ड|izland|アイスランド|아이슬란드|ijsland|исландия|izlanda|ісландія|ايس لینڈ|冰岛|冰島",
  IT:"ايطاليا|ইতালি|italien|ایتالیا|italie|ιταλια|איטליה|इटली|olaszorszag|イタリア|이탈리아|włochy|италия|italya|італія|اطالیہ|y|意大利|義大利",
  JE:"جيرزي|জার্সি|جرزی|τζερσει|ג רזי|जर्सी|baliato di jersey|ジャージー|저지섬|джерси|джерсі|泽西|澤西",
  JM:"جامايكا|জ্যামাইকা|jamaika|جامايیکا|jamaique|τζαμαικα|ג מייקה|जमैका|ジャマイカ|자메이카|jamajka|ямаика|جمیکا|牙买加|牙買加",
  JO:"الاردن|জর্ডান|jordanien|jordania|اردن|jordanie|ιορδανια|ירדן|जॉर्डन|yordania|ヨルダン|요르단|иордания|urdun|иорданія|约旦|約旦",
  JP:"اليابان|জাপান|japon|ژاپن|ιαπωνια|יפן|जापान|jepang|日本|일본|japonia|japao|япония|japonya|японія|جاپان|nhat ban",
  KE:"كينيا|কেনিয়া|kenia|کنیا|κενυα|קניה|कीनिया|ケニア|케냐|quenia|кения|кенія|کینیا|肯尼亚|肯亞",
  KG:"kyrgyz republic|قيرغيزستان|কিরগিজস্তান|kirgisistan|kirguistan|قرقیزستان|κιργιζια|קירגיזסטן|किर्गिज़स्तान|kirgizisztan|kirgizstan|キルギス|키르기스스탄|kirgizie|kirgistan|quirguistao|киргизия|kirgizistan|киргизстан|کرغیزستان|吉尔吉斯斯坦|吉爾吉斯",
  KH:"كمبوديا|কম্বোডিয়া|kambodscha|camboya|کامبوج|cambodge|καμποτζη|קמבודיה|कम्बोडिया|kambodzsa|kamboja|カンボジア|캄보디아|cambodja|kambodza|camboja|камбоджа|kambodja|kambocya|کمبوڈیا|campuchia|柬埔寨",
  KI:"كيريباتي|কিরিবাস|کیریباتی|κιριμπατι|קיריבטי|किरिबाती|キリバス|키리바시|кирибати|кірибаті|基里巴斯|吉里巴斯",
  KM:"جزر القمر|কোমোরোস|komoren|comoras|مجمعالجزایر قمر|comores|κομορεσ|קומורו|कोमोरोस|comore szigetek|komoro|コモロ|코모로|comoren|komory|коморы|komorerna|komorlar|коморські острови|اتحاد القمری|科摩罗|葛摩",
  KN:"st kitts and nevis|سانت كيتس ونيفيس|সেন্ট কিট্স ও নেভিস|st kitts und nevis|san cristobal y nieves|سنت کیتس و نویس|saint christophe et nieves|αγιοσ χριστοφοροσ και νεβισ|סנט קיטס ונוויס|सन्त किट्स और नेविस|saint kitts es nevis|saint kitts dan nevis|セントクリストファー ネイビス|세인트키츠 네비스|saint kitts en nevis|saint kitts i nevis|sao cristovao e nevis|сент китс и невис|saint kitts och nevis|saint kitts ve nevis|сент кіттс і невіс|سینٹ کیٹز و ناویس|saint kitts va nevis|圣基茨和尼维斯|聖克里斯多福與尼維斯",
  KP:"dem rep korea|korea north|korea dem rep|كوريا الشمالية|উত্তর কোরিয়া|nordkorea|corea del norte|کره شمالی|coree du nord|βορεια κορεα|קוריאה הצפונית|उत्तर कोरिया|eszak korea|korea utara|朝鮮民主主義人民共和国|조선민주주의인민공화국|noord korea|korea połnocna|coreia do norte|кндр|kuzey kore|кореиська народно демократична республіка|شمالی کوریا|cong hoa dan chu nhan dan trieu tien|朝鲜民主主义人民共和国|朝鮮民主主義人民共和國",
  KR:"republic of korea|korea south|korea rep|كوريا الجنوبية|দক্ষিণ কোরিয়া|sudkorea|corea del sur|کره جنوبی|coree du sud|νοτια κορεα|קוריאה הדרומית|दक्षिण कोरिया|del korea|korea selatan|大韓民国|대한민국|zuid korea|korea południowa|coreia do sul|республика корея|sydkorea|guney kore|південна корея|جنوبی کوریا|han quoc|大韩民国|大韓民國",
  XK:"كوسوفو|কসোভো|کوزووو|κοσσυφοπεδιο|קוסובו|कोसोवो गणराज्य|koszovo|コソボ共和国|코소보|kosowo|республика косово|kosova|косово|کوسووہ|科索沃",
  KW:"الكويت|কুয়েত|کویت|koweit|κουβειτ|כווית|कुवैत|kuvait|クウェート|쿠웨이트|koeweit|kuwejt|кувеит|kuveyt|科威特",
  KY:"cayman is|جزر كايمان|কেইম্যান দ্বীপপুঞ্জ|islas caiman|جزایر کیمن|iles caimans|νησια καυμαν|איי קיימן|केमन द्वीपसमूह|kajman szigetek|kepulauan cayman|ケイマン諸島|케이맨 제도|kaaimaneilanden|kajmany|ilhas caimao|острова каиман|caymanoarna|cayman adalari|каиманові острови|جزاير کیمین|quan đao cayman|开曼群岛|開曼群島",
  KZ:"كازاخستان|কাজাখস্তান|kasachstan|kazajistan|قزاقستان|καζακσταν|קזחסטן|कज़ाख़िस्तान|kazahsztan|カザフスタン|카자흐스탄|kazachstan|cazaquistao|казахстан|kazakstan|قازقستان|哈萨克斯坦|哈薩克",
  LA:"lao pdr|لاوس|লাওস|لايوس|λαοσ|לאוס|लाओस|laosz|ラオス|라오스|лаос|lao|老挝|寮國",
  LB:"لبنان|লেবানন|libanon|liban|λιβανοσ|לבנון|लेबनान|レバノン|레바논|ливан|lubnan|ліван|黎巴嫩",
  LC:"st lucia|سانت لوسيا|সেন্ট লুসিয়া|santa lucia|سنت لوسیا|sainte lucie|αγια λουκια|סנט לוסיה|सेंट लूसिया|セントルシア|세인트루시아|сент люсия|сент люсія|سینٹ لوسیا|圣卢西亚|聖露西亞",
  LI:"ليختنشتاين|লিশটেনস্টাইন|لیختناشتاین|λιχτενσταιν|ליכטנשטיין|लिक्टेन्स्टाइन|リヒテンシュタイン|리히텐슈타인|лихтенштеин|lihtenstayn|ліхтенштеин|لیختینستاين|列支敦士登|列支敦斯登",
  LK:"سريلانكا|শ্রীলঙ্কা|سریلانکا|σρι λανκα|סרי לנקה|श्रीलंका|スリランカ|스리랑카|шри ланка|шрі ланка|سری لنکا|斯里兰卡|斯里蘭卡",
  LR:"ليبيريا|লাইবেরিয়া|لیبریا|λιβερια|ליבריה|लाइबेरिया|リベリア|라이베리아|либерия|liberya|ліберія|لايبیریا|利比里亚|賴比瑞亞",
  LS:"ليسوتو|লেসোথো|lesoto|لسوتو|λεσοτο|לסוטו|लेसोथो|レソト|레소토|лесото|لیسوتھو|莱索托|賴索托",
  LT:"ليتوانيا|লিথুয়ানিয়া|litauen|لیتوانی|lituanie|λιθουανια|ליטא|लिथुआनिया|litvania|リトアニア|리투아니아|litouwen|litwa|литва|litvanya|لتھووینیا|litva|立陶宛",
  LU:"لوكسمبورغ|লুক্সেমবুর্গ|luxemburg|luxemburgo|لوکزامبورگ|λουξεμβουργο|לוקסמבורג|लक्ज़मबर्ग|luksemburg|ルクセンブルク|룩셈부르크|люксембург|لکسمبرگ|卢森堡|盧森堡",
  LV:"لاتفيا|লাতভিয়া|lettland|letonia|لتونی|lettonie|λετονια|לטביה|लातविया|lettorszag|ラトビア|라트비아|letland|łotwa|латвия|letonya|латвія|لٹویا|拉脱维亚|拉脫維亞",
  LY:"ليبيا|লিবিয়া|libyen|لیبی|libye|λιβυη|לוב|लीबिया|リビア|리비아|libie|ливия|лівія|لیبیا|利比亚|利比亞",
  MA:"المغرب|মরক্কো|marokko|marruecos|مراکش|maroc|μαροκο|מרוקו|मोरक्को|maroko|モロッコ|모로코|marrocos|марокко|marocko|fas|摩洛哥",
  MC:"موناكو|মোনাকো|موناکو|μονακο|מונקו|मोनैको|monako|principato di monaco|モナコ|모나코|монако|摩纳哥|摩納哥",
  MD:"مولدوفا|মলদোভা|republik moldau|مولداوی|moldavie|μολδαβια|מולדובה|मॉल्डोवा|モルドバ|몰도바|mołdawia|молдавия|moldavien|молдова|مالدووا|摩尔多瓦|摩爾多瓦",
  ME:"الجبل الاسود|মন্টিনিগ্রো|مونتهنگرو|μαυροβουνιο|מונטנגרו|मॉन्टेनीग्रो|モンテネグロ|몬테네그로|czarnogora|черногория|karadag|чорногорія|مونٹینیگرو|黑山|蒙特內哥羅",
  MF:"st martin|st martin french part|تجمع سان مارتين|সেন্ট মার্টিন|san martin|سنت مارتین فرانسه|αγιοσ μαρτινοσ|סן מרטן|सेंट मार्टिन की सामूहिकता|サン マルタン|생마르탱|sint maarten|sao martinho|сен мартен|سینٹ مارٹن|法属圣马丁|法屬聖馬丁",
  MG:"مدغشقر|মাদাগাস্কার|madagaskar|ماداگاسکار|μαδαγασκαρη|מדגסקר|मेडागास्कर|madagaszkar|マダガスカル|마다가스카르|мадагаскар|مڈغاسکر|马达加斯加|馬達加斯加",
  MH:"marshall is|جزر مارشال|মার্শাল দ্বীপপুঞ্জ|marshallinseln|islas marshall|جزایر مارشال|iles marshall|νησια μαρσαλ|איי מרשל|मार्शल द्वीपसमूह|marshall szigetek|kepulauan marshall|マーシャル諸島|마셜 제도|marshalleilanden|wyspy marshalla|ilhas marshall|маршалловы острова|marshalloarna|marshall adalari|маршаллові острови|جزاير مارشل|quan đao marshall|马绍尔群岛|馬紹爾群島",
  MK:"مقدونيا الشمالية|উত্তর মেসিডোনিয়া|nordmazedonien|macedonia del norte|مقدونیه شمالی|macedoine du nord|βορεια μακεδονια|מקדוניה הצפונית|उत्तर मैसिडोनिया|eszak macedonia|republik makedonia utara|北マケドニア|북마케도니아|noord macedonie|macedonia połnocna|macedonia do norte|северная македония|nordmakedonien|kuzey makedonya|північна македонія|شمالی مقدونیہ|bac macedonia|北马其顿|北馬其頓",
  ML:"مالي|মালি|مالی|μαλι|מאלי|माली|マリ共和国|말리|мали|малі|马里|馬利共和國",
  MM:"burma|ميانمار|মিয়ানমার|birmania|میانمار|birmanie|μιανμαρ|מיאנמר|म्यान्मार|mianmar|ミャンマー|미얀마|mjanma|мьянма|м янма|myanma|缅甸|緬甸",
  MN:"منغوليا|মঙ্গোলিয়া|mongolei|مغولستان|mongolie|μογγολια|מונגוליה|मंगोलिया|モンゴル国|몽골|монголия|mongoliet|mogolistan|монголія|منگولیا|mong co|蒙古国|蒙古國",
  MO:"macau|macao sar china|ماكاو|মাকাও|ماکايو|μακαου|מקאו|मकाउ|makao|makau|マカオ|마카오|макао|аоминь|مکاو|ma cao|澳门|澳門",
  MP:"n mariana is|جزر ماريانا الشمالية|উত্তর মারিয়ানা দ্বীপপুঞ্জ|nordliche marianen|islas marianas del norte|جزایر ماریانای شمالی|iles mariannes du nord|βορειεσ μαριανεσ νησοι|איי מריאנה הצפוניים|उत्तरी मारियाना द्वीप|eszaki mariana szigetek|kepulauan mariana utara|北マリアナ諸島|북마리아나 제도|noordelijke marianen|mariany połnocne|ilhas marianas do norte|северные марианские острова|nordmarianerna|kuzey mariana adalari|північні маріанські острови|جزاير شمالی ماریانا|quan đao bac mariana|北马里亚纳群岛|北馬里亞納群島",
  MQ:"مارتينيك|মার্তিনিক|مارتینیک|μαρτινικα|מרטיניק|मार्टीनिक|martinik|マルティニーク|마르티니크|martynika|мартиника|мартиніка|مارٹینیک|马提尼克|馬丁尼克",
  MR:"موريتانيا|মৌরিতানিয়া|mauretanien|موریتانی|mauritanie|μαυριτανια|מאוריטניה|मॉरीतानिया|モーリタニア|모리타니|mauretania|мавритания|moritanya|мавританія|موریتانیہ|毛里塔尼亚|茅利塔尼亞",
  MS:"مونتسرات|মন্টসেরাট|μοντσερρατ|מונטסראט|मॉण्टसेराट|モントセラト|몬트세랫|монтсеррат|مانٹسریٹ|蒙特塞拉特|蒙哲臘",
  MT:"مالطا|মাল্টা|مالت|malte|μαλτα|מלטה|माल्टा|マルタ|몰타|мальта|مالٹا|马耳他|馬耳他",
  MU:"موريشيوس|মরিশাস|mauricio|موریس|maurice|μαυρικιοσ|מאוריציוס|मॉरिशस|モーリシャス|모리셔스|mauricia|маврикии|маврикіи|موریشس|毛里求斯|模里西斯",
  MV:"المالديف|মালদ্বীপ|malediven|maldivas|مالدیو|μαλδιβεσ|האיים המלדיביים|मालदीव|maldiv szigetek|maladewa|モルディブ|몰디브|maldiven|malediwy|мальдивы|maldiverna|maldivler|мальдіви|مالدیپ|马尔代夫|馬爾地夫",
  MW:"مالاوي|মালাউই|malaui|مالاوی|μαλαουι|מלאווי|मलावी|マラウイ|말라위|малави|malavi|малаві|ملاوی|马拉维|馬拉威",
  MX:"المكسيك|মেক্সিকো|mexiko|مکزیک|mexique|μεξικο|מקסיקו|मेक्सिको|meksiko|メキシコ|멕시코|meksyk|мексика|meksika|میکسیکو|墨西哥",
  MY:"ماليزيا|মালয়েশিয়া|malasia|مالزی|malaisie|μαλαισια|מלזיה|मलेशिया|malajzia|マレーシア|말레이시아|maleisie|malezja|малаизия|malezya|малаизія|ملايیشیا|马来西亚|馬來西亞",
  MZ:"موزمبيق|মোজাম্বিক|mosambik|موزامبیک|μοζαμβικη|מוזמביק|मोज़ाम्बीक|mozambik|モザンビーク|모잠비크|mocambique|мозамбик|мозамбік|موزمبیق|莫桑比克|莫三比克",
  NA:"ناميبيا|নামিবিয়া|نامیبیا|namibie|ναμιμπια|נמיביה|नामीबिया|ナミビア|나미비아|намибия|namibya|намібія|نمیبیا|纳米比亚|納米比亞",
  NC:"كاليدونيا الجديدة|নতুন ক্যালিডোনিয়া|neukaledonien|nueva caledonia|کالدونیای جدید|nouvelle caledonie|νεα καληδονια|קלדוניה החדשה|नया कैलेडोनिया|uj kaledonia|kaledonia baru|ニューカレドニア|누벨칼레도니|nieuw caledonie|nowa kaledonia|nova caledonia|новая каледония|nya kaledonien|yeni kaledonya|нова каледонія|نیو کیلیڈونیا|新喀里多尼亚|新喀里多尼亞",
  NE:"النيجر|নাইজার|نیجر|νιγηρασ|ניז ר|नाइजर|ニジェール|니제르|нигер|nijer|нігер|نايجر|尼日尔|尼日",
  NF:"جزيرة نورفولك|নরফোক দ্বীপ|norfolkinsel|isla norfolk|جزیره نورفک|ile norfolk|νορφολκ|נורפוק|नॉर्फ़ोक द्वीप|norfolk sziget|pulau norfolk|ノーフォーク島|노퍽섬|norfolk|ilha norfolk|норфолк|norfolkon|norfolk adasi|острів норфолк|جزیرہ نارفولک|đao norfolk|诺福克岛|諾福克島",
  NG:"نيجيريا|নাইজেরিয়া|نیجریه|νιγηρια|ניגריה|नाईजीरिया|ナイジェリア|나이지리아|нигерия|nijerya|нігерія|نايجیریا|尼日利亚|奈及利亞",
  NI:"نيكاراغوا|নিকারাগুয়া|نیکاراگويه|νικαραγουα|ניקרגואה|निकारागुआ|nikaragua|ニカラグア|니카라과|никарагуа|нікарагуа|نکاراگوا|尼加拉瓜",
  NL:"netherlands|هولندا|নেদারল্যান্ডস|niederlande|paises bajos|هلند|pays bas|ολλανδια|הולנד|नीदरलैण्ड|hollandia|belanda|オランダ|네덜란드|nederland|holandia|paises baixos|нидерланды|nederlanderna|hollanda|нідерланди|نیدرلینڈز|ha lan|荷兰|荷蘭",
  NO:"النرويج|নরওয়ে|norwegen|noruega|نروژ|norvege|νορβηγια|נורווגיה|नॉर्वे|norwegia|ノルウェー|노르웨이|noorwegen|норвегия|norge|norvec|норвегія|ناروے|na uy|挪威",
  NP:"نيبال|নেপাল|نپال|νεπαλ|נפאל|नेपाल|ネパール|네팔|непал|نیپال|尼泊尔|尼泊爾",
  NR:"ناورو|নাউরু|نايورو|ναουρου|נאורו|नौरु|ナウル|나우루|науру|瑙鲁|諾魯",
  NU:"نييوي|নিউয়ে|نیووی|νιουε|ניואה|निउए|ニウエ|니우에|ниуэ|ніуе|نیووے|纽埃|紐埃",
  NZ:"نيوزيلندا|নিউজিল্যান্ড|neuseeland|nueva zelanda|نیوزیلند|nouvelle zelande|νεα ζηλανδια|ניו זילנד|न्यूज़ीलैण्ड|uj zeland|selandia baru|ニュージーランド|뉴질랜드|nieuw zeeland|nowa zelandia|nova zelandia|новая зеландия|nya zeeland|yeni zelanda|нова зеландія|نیوزی لینڈ|新西兰|新西蘭",
  OM:"سلطنة عمان|ওমান|عمان|ομαν|עומאן|ओमान|オマーン|오만|oma|оман|umman|阿曼",
  PA:"بنما|পানামা|پاناما|παναμασ|פנמה|पनामा|パナマ|파나마|панама|巴拿马|巴拿馬",
  PE:"بيرو|পেরু|پرو|perou|περου|פרו|पेरू|ペルー|페루|перу|پیرو|秘鲁|秘魯",
  PF:"fr polynesia|بولينزيا الفرنسية|ফরাসি পলিনেশিয়া|franzosisch polynesien|polinesia francesa|پلینزی فرانسه|polynesie francaise|γαλλικη πολυνησια|פולינזיה הצרפתית|फ़्रान्सीसी पॉलिनेशिया|francia polinezia|polinesia prancis|フランス領ポリネシア|프랑스령 폴리네시아|frans polynesie|polinezja francuska|французская полинезия|franska polynesien|fransiz polinezyasi|французька полінезія|فرانسیسی پولینیشیا|polynesie thuoc phap|法属波利尼西亚|法屬玻里尼西亞",
  PG:"بابوا غينيا الجديدة|পাপুয়া নিউগিনি|papua neuguinea|papua nueva guinea|پاپوا گینه نو|papouasie nouvelle guinee|παπουα νεα γουινεα|פפואה גינאה החדשה|पापुआ न्यू गिनी|papua uj guinea|papua nugini|パプアニューギニア|파푸아뉴기니|papoea nieuw guinea|papua nowa gwinea|papua nova guine|папуа новая гвинея|papua nya guinea|papua yeni gine|папуа нова гвінея|پاپوا نیو گنی|巴布亚新几内亚|巴布亞紐幾內亞",
  PH:"الفلبين|ফিলিপাইন|philippinen|filipinas|فیلیپین|φιλιππινεσ|הפיליפינים|फ़िलीपीन्स|fulop szigetek|filipina|フィリピン|필리핀|filipijnen|filipiny|филиппины|filippinerna|filipinler|філіппіни|فلپاين|菲律宾|菲律賓",
  PK:"باكستان|পাকিস্তান|پاکستان|πακισταν|פקיסטן|पाकिस्तान|pakisztan|パキスタン|파키스탄|paquistao|пакистан|巴基斯坦",
  PL:"بولندا|পোল্যান্ড|polen|لهستان|pologne|πολωνια|פולין|पोलैंड|lengyelorszag|polandia|ポーランド|폴란드|polska|польша|polonya|польща|پولینڈ|ba lan|波兰|波蘭",
  PM:"st pierre and miquelon|سان بيير وميكلون|সাঁ পিয়ের ও মিকলোঁ|saint pierre und miquelon|san pedro y miquelon|سن پیر و میکلن|saint pierre et miquelon|σαιν πιερ και μικελον|סן פייר ומיקלון|सन्त पियर और मिकलान|saint pierre es miquelon|saint pierre dan miquelon|サンピエール島 ミクロン島|생피에르 미클롱|saint pierre en miquelon|saint pierre i miquelon|сен пьер и микелон|saint pierre och miquelon|saint pierre ve miquelon|сен п єр і мікелон|سینٹ پیير و میکیلون|saint pierre va miquelon|圣皮埃尔和密克隆|聖皮埃與密克隆群島",
  PN:"pitcairn is|pitcairn islands|جزر بيتكيرن|পীটকেয়ার্ন দ্বীপপুঞ্জ|pitcairninseln|islas pitcairn|جزایر پیتکرن|iles pitcairn|νησοι πιτκερν|פיטקרן|पिटकेर्न द्वीपसमूह|pitcairn szigetek|kepulauan pitcairn|ピトケアン諸島|핏케언 제도|pitcairneilanden|ilhas pitcairn|острова питкэрн|pitcairnoarna|pitcairn adalari|піткерн|جزاير پٹکیرن|quan đao pitcairn|皮特凯恩群岛|皮特肯群島",
  PR:"بورتوريكو|পুয়ের্তো রিকো|پورتوریکو|porto rico|πουερτο ρικο|פוארטו ריקו|पोर्टो रीको|puerto riko|プエルトリコ|푸에르토리코|portoryko|пуэрто рико|porto riko|пуерто рико|پورٹو ریکو|波多黎各",
  PS:"palestine|palestine west bank and gaza|فلسطين|ফিলিস্তিন অঞ্চল|palastina|palestina|فلسطین|παλαιστινη|ארץ ישראל|फ़िलिस्तीनी राज्यक्षेत्र|palesztina|パレスチナ|팔레스타인|palestyna|палестина|filistin|巴勒斯坦|巴勒斯坦地區",
  PT:"البرتغال|পর্তুগাল|پرتغال|πορτογαλια|פורטוגל|पुर्तगाल|portugalia|ポルトガル|포르투갈|португалия|portekiz|португалія|پرتگال|bo đao nha|葡萄牙",
  PW:"بالاو|পালাউ|palaos|پالايو|παλαου|פלאו|पलाउ|パラオ|팔라우|палау|республіка палау|پلاو|帕劳|帛琉",
  PY:"باراغواي|প্যারাগুয়ে|پاراگويه|παραγουαη|פרגוואי|पैराग्वे|パラグアイ|파라과이|paragwaj|paraguai|парагваи|پیراگويے|巴拉圭",
  QA:"قطر|কাতার|katar|catar|καταρ|קטר|क़तर|カタール|카타르|катар|卡塔尔|卡達",
  RE:"لا ريونيون|রেউনিওঁ|ريونیون|la reunion|ρευνιον|ראוניון|रेयूनियों|レユニオン|레위니옹|reuniao|реюньон|реюньион|غے یونیوں|留尼汪|留尼旺",
  RO:"رومانيا|রোমানিয়া|rumanien|rumania|رومانی|roumanie|ρουμανια|רומניה|रोमानिया|ルーマニア|루마니아|roemenie|rumunia|romenia|румыния|romanya|румунія|رومانیہ|罗马尼亚|羅馬尼亞",
  RS:"صربيا|সার্বিয়া|serbien|صربستان|serbie|σερβια|סרביה|सर्बिया|szerbia|セルビア|세르비아|servie|servia|сербия|sirbistan|сербія|سربیا|塞尔维亚|塞爾維亞",
  RU:"russian federation|روسيا|রাশিয়া|russland|rusia|روسیه|russie|ρωσια|רוסיה|रूस|oroszorszag|ロシア|러시아|rusland|rosja|россия|ryssland|rusya|росія|روس|nga|俄罗斯|俄羅斯",
  RW:"رواندا|রুয়ান্ডা|ρουαντα|רואנדה|रवाण्डा|ルワンダ|르완다|руанда|روانڈا|卢旺达|盧旺達",
  SA:"السعودية|সৌদি আরব|saudi arabien|عربستان سعودی|arabie saoudite|σαουδικη αραβια|ערב הסעודית|सउदी अरब|szaud arabia|arab saudi|サウジアラビア|사우디아라비아|saoedi arabie|arabia saudyjska|саудовская аравия|saudiarabien|suudi arabistan|саудівська аравія|سعودی عرب|a rap saudi|沙特阿拉伯|沙烏地阿拉伯",
  SB:"solomon is|جزر سليمان|সলোমন দ্বীপপুঞ্জ|salomonen|islas salomon|جزایر سلیمان|iles salomon|νησια σολομωντα|איי שלמה|सोलोमन द्वीपसमूह|salamon szigetek|kepulauan solomon|ソロモン諸島|솔로몬 제도|salomonseilanden|wyspy salomona|ilhas salomao|соломоновы острова|salomonoarna|solomon adalari|соломонові острови|جزاير سلیمان|quan đao solomon|所罗门群岛|索羅門群島",
  SC:"سيشل|সেশেলস|seychellen|سیشل|σευχελλεσ|סיישל|सेशेल्स|seychelle szigetek|セーシェル|세이셸|seszele|сеишельские острова|seychellerna|seyseller|сеишельські острови|سیشیلز|塞舌尔|塞席爾",
  SD:"السودان|সুদান|سودان|soudan|σουδαν|סודאן|सूडान|szudan|スーダン|수단|soedan|sudao|судан|سوڈان|苏丹|蘇丹",
  SS:"s sudan|جنوب السودان|দক্ষিণ সুদান|sudsudan|sudan del sur|سودان جنوبی|soudan du sud|νοτιο σουδαν|דרום סודאן|दक्षिण सूडान|del szudan|sudan selatan|sudan del sud|南スーダン|남수단|zuid soedan|sudan południowy|sudao do sul|южныи судан|sydsudan|guney sudan|південнии судан|جنوبی سوڈان|nam sudan|南苏丹|南蘇丹",
  SE:"السويد|সুইডেন|schweden|suecia|سويد|suede|σουηδια|שוודיה|स्वीडन|svedorszag|swedia|スウェーデン|스웨덴|zweden|szwecja|швеция|sverige|isvec|швеція|سویڈن|thuy đien|瑞典",
  SG:"سنغافورة|সিঙ্গাপুর|singapur|سنگاپور|singapour|σιγκαπουρη|סינגפור|सिंगापुर|szingapur|singapura|シンガポール|싱가포르|сингапур|сінгапур|新加坡",
  SH:"saint helena ascension and tristan da cunha|st helena|سانت هيلينا|সেন্ট হেলেনা|isla santa elena|سینت هلینا|sainte helene|νησοσ αγιασ ελενησ|סנט הלנה|सन्त हेलेना|szent ilona|セントヘレナ|세인트헬레나|sint helena|wyspa swietej heleny|santa helena|остров святои елены|sankta helena|острів святоі єлени|سینٹ ہلینا|圣赫勒拿|聖赫勒拿",
  SI:"سلوفينيا|স্লোভেনিয়া|slowenien|eslovenia|اسلوونی|slovenie|σλοβενια|סלובניה|स्लोवेनिया|szlovenia|スロベニア|슬로베니아|słowenia|словения|slovenien|slovenya|словенія|سلووینیا|斯洛文尼亚|斯洛維尼亞",
  SJ:"svalbard is|svalbard islands|svalbard|سفالبارد|স্ভালবার্দ|spitzbergen|سوالبارد|αρχιπελαγοσ σβαλμπαρντ|סבאלברד|स्वालबार्ड|spitzbergak|isole svalbard|スヴァールバル諸島|스발바르 제도|spitsbergen|шпицберген|шпіцберген|斯瓦尔巴|斯瓦巴",
  SK:"slovak republic|سلوفاكيا|স্লোভাকিয়া|slowakei|eslovaquia|اسلواکی|slovaquie|σλοβακια|סלובקיה|स्लोवाकिया|szlovakia|slowakia|スロバキア|슬로바키아|slowakije|słowacja|словакия|slovakien|slovakya|словаччина|سلوواکیہ|斯洛伐克",
  SL:"سيراليون|সিয়েরা লিওন|sierra leona|سیراليون|σιερα λεονε|סיירה לאון|सिएरा लियोन|シエラレオネ|시에라리온|serra leoa|сьерра леоне|сьєрра леоне|سیرالیون|塞拉利昂|獅子山",
  SM:"سان مارينو|সান মারিনো|سان مارینو|saint marin|αγιοσ μαρινοσ|סן מרינו|सान मारिनो|サンマリノ|산마리노|сан марино|圣马力诺|聖馬力諾",
  SN:"السنغال|সেনেগাল|سنگال|σενεγαλη|סנגל|सेनेगल|szenegal|セネガル|세네갈|сенегал|سینیگال|塞内加尔|塞內加爾",
  SO:"الصومال|সোমালিয়া|سومالی|somalie|σομαλια|סומליה|सोमालिया|szomalia|ソマリア|소말리아|сомали|somali|сомалі|صومالیہ|索马里|索馬利亞",
  SR:"سورينام|সুরিনাম|surinam|سورینام|σουριναμ|סורינאם|सूरीनाम|スリナム|수리남|суринам|سرینام|苏里南|蘇利南",
  ST:"ساو تومي وبرينسيب|সাঁউ তুমি ও প্রিন্সিপি|sao tome und principe|santo tome y principe|سايوتومه و پرینسیپ|sao tome et principe|σαο τομε και πρινσιπε|סאו טומה ופרינסיפה|साओ तोमे और प्रिन्सिपी|sao tome es principe|sao tome dan principe|サントメ プリンシペ|상투메 프린시페|sao tome en principe|wyspy swietego tomasza i ksiazeca|сан томе и принсипи|sao tome och principe|sao tome ve principe|сан томе і принсіпі|ساو ٹومے و پرنسپے|sao tome va principe|圣多美和普林西比|聖多美普林西比",
  SV:"السلفادور|এল সালভাদোর|السالوادور|salvador|ελ σαλβαδορ|אל סלוודור|अल साल्वाडोर|エルサルバドル|엘살바도르|salwador|сальвадор|ایل سیلواڈور|萨尔瓦多|薩爾瓦多",
  SX:"st maarten dutch part|سينت مارتن|সিন্ট মার্টেন|san martin|سینت مارتن|saint martin|αγιοσ μαρτινοσ|סנט מארטן|सिंट मार्टेन|シント マールテン|신트마르턴|sao martinho|синт мартен|сінт мартен|سنٹ مارٹن|荷属圣马丁|荷屬聖馬丁",
  SY:"syrian arab republic|سوريا|সিরিয়া|syrien|سوریه|syrie|συρια|סוריה|सीरिया|sziria|suriah|シリア|시리아|сирия|suriye|сирія|سوریہ|叙利亚|敘利亞",
  SZ:"kingdom of eswatini|swaziland|اسواتيني|ইসোয়াতিনি|suazilandia|اسواتینی|εσουατινι|אסוואטיני|एस्वातीनी|szvazifold|エスワティニ|에스와티니|essuatini|эсватини|esvatini|есватіні|斯威士兰|史瓦帝尼",
  TC:"turks and caicos is|جزر توركس وكايكوس|টার্কস ও কেইকোস দ্বীপপুঞ্জ|turks und caicosinseln|islas turcas y caicos|جزایر تورکس و کایکوس|iles turques et caiques|τερκ και καικοσ|איי טרקס וקייקוס|तुर्क और केकोस द्वीपसमूह|turks es caicos szigetek|kepulauan turks dan caicos|turks e caicos|タークス カイコス諸島|터크스 케이커스 제도|turks en caicoseilanden|turks i caicos|теркс и каикос|turks och caicosoarna|turks ve caicos adalari|острови теркс і каикос|جزاير کیکس و ترکیہ|quan đao turks va caicos|特克斯和凯科斯群岛|土克凱可群島",
  TD:"تشاد|চাদ|tschad|چاد|tchad|τσαντ|צ אד|चाड|csad|チャド|차드|tsjaad|czad|chade|чад|cad|چاڈ|乍得|查德",
  TF:"fr s antarctic lands|french southern and antarctic lands|اراض فرنسية جنوبية وانتارتيكية|ফ্র এস অ্যান্ড অ্যান্টার্কটিক ল্যান্ড|franzosische sud und antarktisgebiete|tierras australes y antarticas francesas|سرزمینهای جنوبی و جنوبگانی فرانسه|terres australes et antarctiques francaises|γαλλικα νοτια και ανταρκτικα εδαφη|הארצות הדרומיות והאנטארקטיות של צרפת|दक्षिण फ्रांसीसी और अंटार्कटिक लैंड|francia deli es antarktiszi teruletek|daratan selatan dan antarktika perancis|terre australi e antartiche francesi|フランス領南方 南極地域|프랑스령 남방 및 남극|franse zuidelijke gebieden|francuskie terytoria południowe i antarktyczne|terras austrais e antarticas francesas|французские южные и антарктические территории|franska sydterritorierna|fransiz guney ve antarktika topraklari|французькі південні і антарктичні територіі|سرزمین جنوبی فرانسیسیہ و انٹارکٹیکا|vung đat phia nam va chau nam cuc thuoc phap|法属南部和南极领地|法屬南部和南極領地",
  TG:"توغو|টোগো|توگو|τογκο|טוגו|टोगो|トーゴ|토고|того|ٹوگو|多哥",
  TH:"تايلاند|থাইল্যান্ড|tailandia|تایلند|thailande|ταιλανδη|תאילנד|थाईलैण्ड|thaifold|タイ王国|태국|tajlandia|таиланд|tayland|таіланд|تھايی لینڈ|thai lan|泰国|泰國",
  TJ:"طاجيكستان|তাজিকিস্তান|tadschikistan|tayikistan|تاجیکستان|tadjikistan|τατζικισταν|טג יקיסטן|ताजिकिस्तान|tadzsikisztan|タジキスタン|타지키스탄|tadzjikistan|tadzykistan|tajiquistao|таджикистан|tacikistan|تاجکستان|塔吉克斯坦|塔吉克",
  TK:"توكيلاو|টোকেলাউ|توکلايو|τοκελαου|טוקלאו|टोकेलाऊ|tokelau szigetek|トケラウ|토켈라우|tokelau eilanden|токелау|ٹوکیلاو|托克劳|托克勞",
  TL:"east timor|تيمور الشرقية|পূর্ব তিমুর|osttimor|timor oriental|تیمور شرقی|ανατολικο τιμορ|מזרח טימור|पूर्वी तिमोर|kelet timor|東ティモール|동티모르|oost timor|timor wschodni|восточныи тимор|dogu timor|східнии тимор|مشرقی تیمور|đong timor|东帝汶|東帝汶",
  TM:"تركمانستان|তুর্কমেনিস্তান|ترکمنستان|τουρκμενισταν|טורקמניסטן|तुर्कमेनिस्तान|turkmenisztan|トルクメニスタン|투르크메니스탄|turquemenistao|туркмения|туркменістан|ترکمانستان|土库曼斯坦|土庫曼",
  TN:"تونس|তিউনিসিয়া|tunesien|tunez|tunisie|τυνησια|תוניסיה|ट्यूनिशिया|tunezia|チュニジア|튀니지|tunesie|tunezja|тунис|tunisien|tunus|туніс|tuy ni di|突尼斯|突尼西亞",
  TO:"تونغا|টোঙ্গা|تونگا|τονγκα|טונגה|टोंगा|トンガ|통가|тонга|ٹونگا|汤加|東加",
  TR:"تركيا|তুরস্ক|turkei|turquia|ترکیه|turquie|τουρκια|טורקיה|तुर्की|torokorszag|turki|トルコ|터키|turkije|turcja|турция|turkiet|turkiye|туреччина|ترکی|tho nhi ky|土耳其",
  TT:"ترينيداد وتوباغو|ত্রিনিদাদ ও টোবাগো|trinidad und tobago|trinidad y tobago|ترینیداد و توباگو|trinite et tobago|τρινινταντ και τομπαγκο|טרינידד וטובגו|त्रिनिदाद और टोबैगो|trinidad es tobago|trinidad dan tobago|トリニダード トバゴ|트리니다드 토바고|trinidad en tobago|trynidad i tobago|тринидад и тобаго|trinidad och tobago|trinidad ve tobago|тринідад і тобаго|ٹرینیڈاڈ و ٹوباگو|trinidad va tobago|特立尼达和多巴哥|千里達及托巴哥",
  TV:"توفالو|টুভালু|تووالو|τουβαλου|טובאלו|तुवालू|ツバル|투발루|тувалу|图瓦卢|吐瓦魯",
  TW:"تايوان|তাইওয়ান|republik china|republica de china|تایوان|δημοκρατια τησ κινασ|טאיוואן|चीनी गणराज्य|kinai koztarsasag|中華民国|중화민국|republika chinska|таивань|cin cumhuriyeti|республіка китаи|تايیوان|đai loan|中华民国|中華民國",
  TZ:"تنزانيا|তানজানিয়া|tansania|تانزانیا|tanzanie|τανζανια|טנזניה|तंज़ानिया|タンザニア|탄자니아|танзания|tanzanya|танзанія|تنزانیہ|坦桑尼亚|坦尚尼亞",
  UA:"اوكرانيا|ইউক্রেন|ucrania|اوکراین|ουκρανια|אוקראינה|युक्रेन|ukrajna|ukraina|ウクライナ|우크라이나|oekraine|украина|ukrayna|украіна|یوکرین|乌克兰|烏克蘭",
  UG:"اوغندا|উগান্ডা|اوگاندا|ouganda|ουγκαντα|אוגנדה|युगाण्डा|ウガンダ|우간다|oeganda|уганда|یوگنڈا|乌干达|烏干達",
  US:"united states of america|الولايات المتحدة|মার্কিন যুক্তরাষ্ট্র|vereinigte staaten|estados unidos|ایالات متحده امریکا|etats unis|ηνωμενεσ πολιτειεσ αμερικησ|ארצות הברית|संयुक्त राज्य अमेरिका|amerikai egyesult allamok|amerika serikat|stati uniti d america|アメリカ合衆国|미국|verenigde staten van amerika|stany zjednoczone|сша|usa|amerika birlesik devletleri|сполучені штати америки|ریاستہايے متحدہ امریکا|hoa ky|美国|美國",
  UY:"الاوروغواي|উরুগুয়ে|اروگويه|ουρουγουαη|אורוגוואי|उरुग्वे|ウルグアイ|우루과이|urugwaj|uruguai|уругваи|یوراگويے|乌拉圭|烏拉圭",
  UZ:"اوزبكستان|উজবেকিস্তান|usbekistan|ازبکستان|ouzbekistan|ουζμπεκισταν|אוזבקיסטן|उज़्बेकिस्तान|uzbegisztan|ウズベキスタン|우즈베키스탄|oezbekistan|uzbequistao|узбекистан|ozbekistan|乌兹别克斯坦|烏茲別克",
  VA:"holy see vatican city|vatican holy see|holy see|الفاتيكان|ভ্যাটিকান সিটি|vatikanstadt|vatican city|ciudad del vaticano|واتیکان|cite du vatican|βατικανο|קריית הוותיקן|वैटिकन नगर|vatikan|バチカン|바티칸 시국|vaticaanstad|watykan|vaticano|ватикан|vatikanstaten|ویٹیکن سٹی|thanh vatican|梵蒂冈|梵蒂岡",
  VC:"st vin and gren|st vincent and the grenadines|سانت فينسنت والغرينادين|সেন্ট ভিনসেন্ট ও গ্রেনাডাইন|st vincent und die grenadinen|san vicente y las granadinas|سنت وینسنت و گرنادینها|saint vincent et les grenadines|αγιοσ βικεντιοσ και γρεναδινεσ|סנט וינסנט והגרנדינים|सन्त विन्सेण्ट और ग्रेनाडाइन्स|saint vincent es a grenadine szigetek|saint vincent dan grenadine|セントビンセント グレナディーン|세인트빈센트 그레나딘|saint vincent en de grenadines|saint vincent i grenadyny|sao vicente e granadinas|сент винсент и гренадины|saint vincent och grenadinerna|saint vincent ve grenadinler|сент вінсент і гренадини|سینٹ وینسینٹ و گریناڈاينز|saint vincent va grenadines|圣文森特和格林纳丁斯|聖文森及格瑞那丁",
  VE:"venezuela rb|فنزويلا|ভেনেজুয়েলা|ونزويلا|βενεζουελα|ונצואלה|वेनेज़ुएला|ベネズエラ|베네수엘라|wenezuela|венесуэла|венесуела|وینیزویلا|委内瑞拉|委內瑞拉",
  VG:"british virgin is|جزر العذراء البريطانية|ব্রিটিশ ভার্জিন দ্বীপপুঞ্জ|britische jungferninseln|islas virgenes britanicas|جزایر ویرجین بریتانیا|iles vierges britanniques|βρετανικεσ παρθενοι νησοι|איי הבתולה הבריטיים|ब्रिटिश वर्जिन द्वीपसमूह|brit virgin szigetek|kepulauan virgin britania raya|イギリス領ヴァージン諸島|영국령 버진아일랜드|britse maagdeneilanden|brytyjskie wyspy dziewicze|ilhas virgens britanicas|британские виргинские острова|brittiska jungfruoarna|britanya virjin adalari|британські віргінські острови|برطانوی جزاير ورجن|quan đao virgin thuoc anh|英属维尔京群岛|英屬維京群島",
  VI:"u s virgin is|united states virgin islands|virgin islands|virgin islands u s|جزر العذراء الامريكية|মার্কিন ভার্জিন দ্বীপপুঞ্জ|amerikanische jungferninseln|islas virgenes de los estados unidos|جزایر ویرجین ایالات متحده|iles vierges des etats unis|αμερικανικεσ παρθενοι νησοι|איי הבתולה של ארצות הברית|संयुक्त राज्य वर्जिन द्वीपसमूह|amerikai virgin szigetek|kepulauan virgin amerika serikat|アメリカ領ヴァージン諸島|미국령 버진아일랜드|amerikaanse maagdeneilanden|wyspy dziewicze stanow zjednoczonych|ilhas virgens americanas|американские виргинские острова|amerikanska jungfruoarna|abd virjin adalari|американські віргінські острови|امریکی جزاير ورجن|quan đao virgin thuoc my|美属维尔京群岛|美屬維京群島",
  VN:"فيتنام|ভিয়েতনাম|ویتنام|viet nam|βιετναμ|וייטנאם|वियतनाम|ベトナム|베트남|wietnam|vietname|вьетнам|в єтнам|越南",
  VU:"فانواتو|ভানুয়াতু|وانواتو|βανουατου|ונואטו|वानूआटू|バヌアツ|바누아투|вануату|瓦努阿图|萬那杜",
  WF:"wallis and futuna is|wallis and futuna islands|واليس وفوتونا|ওয়ালিস ও ফুটুনা|wallis und futuna|wallis y futuna|والیس و فوتونا|wallis et futuna|ουαλισ και φουτουνα|ואליס ופוטונה|वालिस और फ़्यूचूना|wallis es futuna|wallis dan futuna|ウォリス フツナ|왈리스 푸투나|wallis en futuna|wallis i futuna|уоллис и футуна|wallis och futunaoarna|wallis ve futuna adalari|волліс і футуна|والس و فتونہ|wallis va futuna|瓦利斯和富图纳|瓦利斯和富圖納",
  WS:"ساموا|সামোয়া|σαμοα|סמואה|समोआ|szamoa|サモア|사모아|самоа|سامووا|萨摩亚|薩摩亞",
  YE:"yemen rep|اليمن|ইয়েমেন|jemen|یمن|υεμενη|תימן|यमन|yaman|イエメン|예멘|iemen|иемен|ємен|也门|葉門",
  YT:"مايوت|মায়োত|مایوت|μαγιοτ|מיוט|मेयोट|マヨット|마요트|majotta|маиотта|مایوٹ|马约特",
  ZA:"جنوب افريقيا|দক্ষিণ আফ্রিকা|sudafrika|افریقای جنوبی|afrique du sud|νοτια αφρικη|דרום אפריקה|दक्षिण अफ़्रीका|del afrikai koztarsasag|afrika selatan|南アフリカ共和国|남아프리카 공화국|zuid afrika|południowa afryka|africa do sul|юар|sydafrika|guney afrika cumhuriyeti|південно африканська республіка|جنوبی افریقا|cong hoa nam phi|南非",
  ZM:"زامبيا|জাম্বিয়া|sambia|زامبیا|zambie|ζαμπια|זמביה|ज़ाम्बिया|ザンビア|잠비아|замбия|zambiya|замбія|زیمبیا|赞比亚|尚比亞",
  ZW:"زيمبابوي|জিম্বাবুয়ে|simbabwe|zimbabue|زیمبابوه|ζιμπαμπουε|זימבבואה|ज़िम्बाब्वे|ジンバブエ|짐바브웨|зимбабве|zimbabve|зімбабве|زمبابوے|津巴布韦|辛巴威"
 };
}
})();

