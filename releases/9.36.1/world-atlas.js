/* Worldwide city directory. GeoNames CC BY 4.0 / Natural Earth public domain. */
(function(){'use strict';
if(typeof window==='undefined'){
 self.onmessage=async({data:{id,data}})=>{
  try{self.postMessage({id,rows:await decode(data)})}catch{self.postMessage({id})}
 };
 return;
}
const meta=window.WORLD_ATLAS_DATA,countries=new Map(meta.countries.map(c=>[c.code,c])),byId=new Map(),grid=new Map(),loads=new Map(),readyCountries=new Set(),aliases=new Map(),countryRows=new Map(),searchTexts=new WeakMap();let catalog,overview=[];
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
const cell=(lat,lng)=>Math.floor((lat+90)/5)+':'+Math.floor((lng+180)/5);
function index(c){
 let rows=countryRows.get(c.countryCode);
 if(!rows)countryRows.set(c.countryCode,rows=[]);
 rows.push(c);
 byId.set(c.id,c);
 const key=cell(c.lat,c.lng);
 let square=grid.get(key);
 if(!square)grid.set(key,square=[]);
 square.push(c);
}
function add(code,row){
 const id='gn-'+row[0],known=byId.get(id);
 if(known)return known;
 // Only countries with verified, pre-existing places have aliases to
 // resolve. Never fold two names per record on an empty dictionary.
 const names=aliases.get(code);
 if(names){
  const alias=names.get(norm(row[1]))||(row[1]!==row[2]&&names.get(norm(row[2])));
  if(alias&&Math.abs(alias.lat-row[3])<.15&&Math.abs(alias.lng-row[4])<.15){
   alias.geonameId=row[0];alias.realPopulation=row[5];alias.elevationMeters=row[6];
   alias.coast??=row[8];byId.set(id,alias);return alias;
  }
 }
 const residents=Math.max(20,Math.min(50000,Math.round(Math.sqrt(Math.max(1,row[5]))*8)));const c={id,name:row[1],asciiName:row[2],aliases:meta.aliases?.[row[0]]||[],country:countries.get(code).name,countryCode:code,continent:countries.get(code).continent,lat:row[3],lng:row[4],realPopulation:row[5],elevationMeters:row[6],adminCode:row[7],regionName:code==='IT'&&row[7]==='20'?'Veneto':'',coast:row[8],geonameId:row[0],geoVerified:true,residents,rankWeight:row[5],points:residents*75,pop:Math.max(20,Math.min(5000,Math.round(residents*.10))),catalogOrdinal:row[0],source:'https://www.geonames.org/'+row[0]};catalog.push(c);index(c);return c;}
function extend(list){
 catalog=list;
 for(let i=0;i<list.length;i++){
  const c=list[i];
  c.catalogOrdinal=i;
  c.countryCode=c.id.slice(0,2).toUpperCase();
  c.continent=countries.get(c.countryCode)?.continent||'SA';
  index(c);
  if(c.geoVerified===false)continue;
  let names=aliases.get(c.countryCode);
  if(!names)aliases.set(c.countryCode,names=new Map());
  names.set(norm(c.name),c);
 }
 for(const [code,...row]of meta.seeds)add(code,row);
 overview=list.filter(c=>c.geoVerified!==false).sort((a,b)=>(b.realPopulation||b.rankWeight||0)-(a.realPopulation||a.rankWeight||0));
 return list;
}
// Decode away from navigation, with the same decoder on older browsers.
async function decode(data){
 const binary=atob(data),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream).json();
}
let decoder,serial=0;
const waiting=new Map();
async function unpack(data){
 if(!window.Worker)return decode(data);
 try{
  if(!decoder){
   decoder=new Worker('releases/9.36.1/world-atlas.js?v=c28.38');
   decoder.onmessage=({data:{id,rows}})=>{
    const task=waiting.get(id);
    waiting.delete(id);
    if(rows)task.resolve(rows);else task.reject();
   };
   decoder.onmessageerror=decoder.onerror=()=>{
    decoder.terminate();decoder=null;
    for(const job of waiting.values())job.reject();
    waiting.clear();
   };
  }
  return await new Promise((resolve,reject)=>{
   const id=++serial;
   waiting.set(id,{resolve,reject});decoder.postMessage({id,data});
  });
 }catch{return decode(data);}
}
// The first directory request starts before WorldStream is installed. It must
// never take ownership of the continuous world's input or loading screen.
const continuous=window.document?.documentElement?.hasAttribute('data-continuous');
async function countryPage(code,page){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch('world-cities/'+code+'-'+page+'.json',{signal:controller.signal});
  if(!response.ok)throw Error('Impossibile caricare le città: '+response.status);
  return await response.json();
 }finally{clearTimeout(timer)}
}
async function loadCountry(code,quiet=false){if(!countries.has(code))throw Error('Paese non disponibile');if(loads.has(code))return loads.get(code);const promise=(async()=>{const ticket=!quiet&&!continuous&&!window.WorldStream?.enabled&&window.CityLoading?.begin({phase:"catalog",priority:10,title:"Esploriamo nuovi luoghi.",place:window.GameI18n?.country(code,countries.get(code).name)||countries.get(code).name,detail:"Carichiamo le località della regione."});try{let imported=0;for(let page=0;page<countries.get(code).pages;page++){const packed=await countryPage(code,page);if(packed.encoding!=='gzip-base64')throw Error('Formato geografico non supportato');if(typeof DecompressionStream==='undefined')throw Error('Aggiorna il browser per aprire il catalogo mondiale');const rows=await unpack(packed.data);
 for(let i=0;i<rows.length;i++){
  if(i&&i%256===0&&window.document){
   if(window.scheduler?.yield)await window.scheduler.yield();
   else await new Promise(resolve=>setTimeout(resolve,0));
  }
  add(code,rows[i]);
 }
 imported+=rows.length;}readyCountries.add(code);return imported;}finally{if(ticket)void window.CityLoading.end(ticket);}})();loads.set(code,promise);try{return await promise;}catch(e){loads.delete(code);throw e;}}
// Nearby labels, street foundations and the terrain can query the same
// five-degree cell many times while the camera moves by only a few metres.
// Cache the shortlist in catalog order. The grid is append-only, so only
// new entries need scanning when another page or country arrives.
const nearby=new Map();
function candidates(rows,south,north,west,east){
 if(rows.length<256||north-south>1||east-west>1)return rows;
 let box=nearby.get(rows);
 if(!box||south<box.south||north>box.north||west<box.west||east>box.east){
  if(!box&&nearby.size>=4)nearby.delete(nearby.keys().next().value);
  box={south:south-.12,north:north+.12,west:west-.12,east:east+.12,next:0,list:[]};
  nearby.set(rows,box);
 }
 if(!box.list)return rows;
 for(;box.next<rows.length;box.next++){
  const c=rows[box.next];
  if(c.lat<box.south||c.lat>box.north)continue;
  if(c.lng+360*Math.ceil((box.west-c.lng)/360)>box.east)continue;
  if(box.list.length>=512){box.list=null;return rows}
  box.list.push(c);
 }
 return box.list;
}
function visible(bounds,limit=Infinity){
 const result=[],south=Math.max(-90,bounds.getSouth()),north=Math.min(90,bounds.getNorth());
 const west=bounds.getWest(),east=Math.min(bounds.getEast(),west+360);
 const rank=c=>c.realPopulation||c.rankWeight||0;
 // Finite queries use a small min-heap. Never sort a whole country to
 // decide which of its labels should be visible on a phone.
 function addVisible(c){
  if(!Number.isFinite(limit)){result.push(c);return;}
  if(c.geoVerified===false||limit<=0)return;
  if(result.length<limit){
   let i=result.length;
   while(i>0){
    const parent=(i-1)>>1;
    if(rank(result[parent])<=rank(c))break;
    result[i]=result[parent];i=parent;
   }
   result[i]=c;
  }else if(rank(c)>rank(result[0])){
   let i=0;
   while(2*i+1<limit){
    let j=2*i+1;
    if(j+1<limit&&rank(result[j+1])<rank(result[j]))j++;
    if(rank(c)<=rank(result[j]))break;
    result[i]=result[j];i=j;
   }
   result[i]=c;
  }
 }
 const first=Math.floor((west+180)/5),last=Math.min(first+71,Math.floor((east+180)/5));
 for(let y=Math.floor((south+90)/5);y<=Math.floor((north+90)/5);y++){
  for(let x=first;x<=last;x++){
   const wrap=((x%72)+72)%72;
   const rows=grid.get(y+':'+wrap);
   if(!rows)continue;
   for(const c of candidates(rows,south,north,west,east)){
    if(c.lat<south||c.lat>north)continue;
    const longitude=c.lng+360*Math.ceil((west-c.lng)/360);
    if(longitude<=east)addVisible(c);
   }
  }
 }
 return result.sort((a,b)=>rank(b)-rank(a));
}
function search(code,query='',limit=100){
 const regionHits=new Map(),q=norm(query);
 function matchesRegion(c){
  if(!code||!c.adminCode||!window.GameI18n?.region)return false;
  if(!regionHits.has(c.adminCode))regionHits.set(c.adminCode,norm(GameI18n.region(code,'',c.adminCode)).includes(q));
  return regionHits.get(c.adminCode);
 }
 const rows=code?(countryRows.get(code)||[]):catalog;return rows.filter(c=>{if(c.geoVerified===false)return false;if(!q)return true;let text=searchTexts.get(c);if(!text){text=norm([c.name,c.asciiName,c.regionName,c.country,c.adminCode,...(c.aliases||[])].filter(Boolean).join(' '));searchTexts.set(c,text);}return text.includes(q)||matchesRegion(c);}).sort((a,b)=>(b.realPopulation||b.rankWeight||0)-(a.realPopulation||a.rankWeight||0)).slice(0,limit);}
const ranges=[[[[-56,-70],[-33,-70],[-18,-69],[-5,-79],[10,-72]],3.6],[[[30,-108],[40,-106],[50,-116],[62,-145]],4],[[[44,6],[47,10],[47,15]],2],[[[32,72],[28,84],[29,96]],3],[[[34,-7],[30,-9]],2],[[[-46,167],[-41,173]],1.8],[[[32,131],[38,140],[45,142]],1.5],[[[1,98],[-4,103],[-8,115]],1.3],[[[39,40],[40,47]],1.7]];
function mountain(city){let best={angle:0,strength:0};const cos=Math.cos(city.lat*Math.PI/180);for(const [line,width]of ranges)for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],ax=(a[1]-city.lng)*cos,az=-(a[0]-city.lat),vx=(b[1]-a[1])*cos,vz=-(b[0]-a[0]),t=Math.max(0,Math.min(1,-(ax*vx+az*vz)/(vx*vx+vz*vz))),x=ax+t*vx,z=az+t*vz,d=Math.hypot(x,z),strength=Math.max(0,1-d/width);if(strength>best.strength)best={angle:Math.atan2(x,z),strength};}return best;}
let coverage=null,coverageLoad=null;
function regionCodes(city,radius=46000){const dy=radius/111320,dx=dy/Math.max(.02,Math.cos(city.lat*Math.PI/180)),codes=new Set([city.countryCode]);for(const b of coverage||[])if(b[2]>=city.lat-dy&&b[1]<=city.lat+dy&&((b[4]>=city.lng-dx&&b[3]<=city.lng+dx)||b[4]>=city.lng+360-dx||b[3]<=city.lng-360+dx))codes.add(b[0]);return [...codes].filter(code=>countries.has(code));}
async function loadRegion(city,quiet=false){if(!coverageLoad)coverageLoad=fetch('world-regional-coverage.json').then(r=>{if(!r.ok)throw Error('Copertura regionale non disponibile');return r.json();}).then(rows=>coverage=rows).catch(e=>{coverageLoad=null;throw e;});await coverageLoad;return Promise.all(regionCodes(city).map(code=>loadCountry(code,quiet)));}
function regionReady(city){return !!coverage&&regionCodes(city).every(code=>readyCountries.has(code));}
// Regional-indicator emoji render as two letters on some systems. Reuse the
// local 4:3 SVGs only when a flag is actually rendered.
function flag(code){
 const country=countries.get(code);
 if(!country)return document.createTextNode('🌍');
 const icon=document.createElement('img');
 icon.className='mc-country-flag';
 icon.width=24;icon.height=18;
 icon.alt=window.GameI18n?.country(code,country.name)||country.name;
 icon.decoding='async';icon.draggable=false;
 icon.addEventListener('error',()=>icon.replaceWith(code),{once:true});
 icon.src='assets/mondiali/flags/'+code.toLowerCase()+'.svg';
 return icon;
}
window.WorldAtlas={get overview(){return overview},flag,loadRegion,regionReady,isCountryLoaded:code=>readyCountries.has(code),extend,loadCountry,visible,search,mountain,byId,countries,meta,normalize:norm};
})();
