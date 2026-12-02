/* RESOLVE 2017 complete biomes + Beck et al. 2023 climate. CC BY 4.0.
 * Biome 13 includes xeric woodland: it is NOT a sand/desert flag.
 * Desert ground requires both xeric ecoregion and BW desert climate.
 */
(function(){'use strict';
const ROOT='releases/9.28.0/biomes-v2/',SCALE=100000,names=['Unclassified','Tropical moist forest','Tropical dry forest','Tropical conifer forest','Temperate broadleaf forest','Temperate conifer forest','Boreal forest','Tropical grassland / savanna','Temperate grassland / steppe','Flooded grassland','Montane grassland','Tundra','Mediterranean woodland / scrub','Xeric woodland / desert','Mangrove'];
const palette=[0x839b58,0x598547,0x929956,0x66834b,0x759650,0x63844f,0x748c69,0xa3a760,0x9daa70,0x7caa73,0x929b73,0xa1a792,0x9b9d6c,0xa2a16e,0x608e6c],density=[.65,1,.7,.9,.9,.9,.8,.28,.20,.22,.14,.025,.42,.38,.85];
let pending=null,ready=false,polygons=[],grid=new Map(),climateBands=new Map(),climateLoads=new Map(),climateMemo=new Map(),climateSupplement=new Map();
async function unpack(file){const response=await fetch(ROOT+file);if(!response.ok)throw Error('Dati ambientali non disponibili: '+response.status);const packed=await response.json();const bytes=Uint8Array.from(atob(packed.data),c=>c.charCodeAt(0));const raw=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());return {packed,raw};}
function readPolygons(raw,biome){let at=0;function uint(){let value=0,shift=0,byte;do{if(at>=raw.length||shift>28)throw Error('Dati ambientali non validi');byte=raw[at++];value|=(byte&127)<<shift;shift+=7;}while(byte&128);return value>>>0;}function signed(){const v=uint();return(v>>>1)^-(v&1);}const count=uint(),out=[];
 for(let p=0;p<count;p++){const rings=[],countRings=uint();let center=0,minLng=Infinity,maxLng=-Infinity,minLat=Infinity,maxLat=-Infinity;
  for(let r=0;r<countRings;r++){const countPoints=uint(),coords=new Int32Array(countPoints*2);let x=0,y=0,previous;for(let i=0;i<countPoints;i++){x+=signed();y+=signed();let lng=x/SCALE;if(i)lng+=360*Math.round((previous-lng)/360);previous=lng;coords[i*2]=Math.round(lng*SCALE);coords[i*2+1]=y;}
   let lo=Infinity,hi=-Infinity;for(let i=0;i<coords.length;i+=2){lo=Math.min(lo,coords[i]/SCALE);hi=Math.max(hi,coords[i]/SCALE);}if(r===0){center=(lo+hi)/2;minLng=lo;maxLng=hi;for(let i=1;i<coords.length;i+=2){minLat=Math.min(minLat,coords[i]/SCALE);maxLat=Math.max(maxLat,coords[i]/SCALE);}}else{const shift=Math.round((center-(lo+hi)/2)/360)*360*SCALE;for(let i=0;i<coords.length;i+=2)coords[i]+=shift;}
   rings.push(coords);
  }out.push({biome,rings,minLng,maxLng,minLat,maxLat,center});
 }if(at!==raw.length)throw Error('Dati ambientali incompleti');return out;
}
function wrapLongitude(lng){return ((lng+180)%360+360)%360-180;}
function key(lat,lng){return Math.floor(lat)+':'+Math.floor(wrapLongitude(lng));}
function regionalEstimate(lat,lng){return climateSupplement.get(Math.floor(lat*4)+':'+Math.floor(wrapLongitude(lng)*4));}
function indexAll(list){const result=new Map();for(let id=0;id<list.length;id++){const p=list[id];for(let y=Math.max(-90,Math.floor(p.minLat));y<=Math.min(89,Math.floor(p.maxLat));y++)for(let x=Math.floor(p.minLng);x<=Math.floor(p.maxLng);x++){const k=key(y,x);if(!result.has(k))result.set(k,[]);result.get(k).push(id);}}return result;}
let localEcology=false;
 async function loadEcology(regional=false){
  if(ready&&localEcology&&!regional){ready=false;pending=null;}
 if(ready)return;
 if(pending){
  try{await pending;}catch(error){
   if(!regional)return loadEcology(false);
   throw error;
  }
  if(localEcology&&!regional)return loadEcology(false);
  return;
 }
 pending=(async()=>{const all=[];const tasks=[...Array.from({length:regional?0:14},(_,i)=>async()=>{const {packed,raw}=await unpack('ecoregion-'+(i+1)+'.json');if(packed.biome!==i+1)throw Error('Bioma non valido');for(const polygon of readPolygons(raw,i+1))all.push(polygon);}),async()=>{const response=await fetch(ROOT+'climate-supplement.json');if(!response.ok)throw Error('Climatologia regionale non disponibile');const data=await response.json();climateSupplement=new Map(data.entries.map(e=>[e.cell,e]));}];if(regional){
   tasks.push(async()=>{
    const response=await fetch(ROOT+'rome-ecoregions.json');
    if(!response.ok)throw Error('Ecoregioni Roma non disponibili: '+response.status);
    const packs=await response.json();
    for(const {biome,data} of packs){
     const raw=Uint8Array.from(atob(data),character=>character.charCodeAt(0));
     for(const polygon of readPolygons(raw,biome))all.push(polygon);
    }
   });
   const results=await Promise.allSettled(tasks.map(load=>load()));
   const rejection=results.find(result=>result.status==='rejected');
   if(rejection)throw rejection.reason;
  }else for(let i=0;i<tasks.length;i+=3)await Promise.all(tasks.slice(i,i+3).map(f=>f()));all.sort((a,b)=>a.biome-b.biome);const indexed=indexAll(all);polygons=all;grid=indexed;localEcology=regional;ready=true;})().catch(error=>{pending=null;throw error;});return pending;}
async function load(city){const parallel=city?.countryCode==='IT'&&/^(rome|roma)$/i.test(city.name||'');if(!parallel)await loadEcology();if(!city||!Number.isFinite(city.lat))throw Error('Coordinate climatiche mancanti');const north=Math.max(0,Math.min(89,Math.floor((90-Math.min(90,city.lat+.65))/2))),south=Math.max(0,Math.min(89,Math.floor((90-Math.max(-90,city.lat-.65))/2)));const needed=[];for(let band=north;band<=south;band++)needed.push(band);await Promise.all([parallel?loadEcology(true).catch(()=>loadEcology(false)):null,...needed.map(async band=>{if(climateBands.has(band))return;if(!climateLoads.has(band))climateLoads.set(band,(async()=>{const {packed,raw}=await unpack('climate-'+band+'.json');if(packed.band!==band||raw.length!==43200*240)throw Error('Mappa climatica non valida');climateBands.set(band,raw);})().catch(error=>{climateLoads.delete(band);throw error;}));await climateLoads.get(band);})]);for(const band of [...climateBands.keys()])if(climateBands.size>4&&!needed.includes(band)){climateBands.delete(band);climateLoads.delete(band);} }
function candidates(lat,lng,dy=0,dx=0){const ids=new Set();for(let y=Math.floor(lat-dy);y<=Math.floor(lat+dy);y++)for(let x=Math.floor(lng-dx);x<=Math.floor(lng+dx);x++)for(const id of grid.get(key(y,x))||[])ids.add(id);return ids;}
function ringContains(coords,lng,lat){let inside=false;const x=lng*SCALE,y=lat*SCALE;for(let i=0,j=coords.length-2;i<coords.length;j=i,i+=2){const ax=coords[j],ay=coords[j+1],bx=coords[i],by=coords[i+1];if((ay>y)!==(by>y)&&x<ax+(y-ay)*(bx-ax)/(by-ay))inside=!inside;}return inside;}
function climateAt(lat,lng){const row=Math.max(0,Math.min(21599,Math.floor((90-lat)*120))),col=((Math.floor((lng+180)*120)%43200)+43200)%43200,band=Math.floor(row/240),data=climateBands.get(band);if(!data)throw Error('Clima regionale non ancora caricato');const value=data[(row%240)*43200+col];if(value)return value;const memoKey=row*43200+col;if(climateMemo.has(memoKey))return climateMemo.get(memoKey);let best=0,distance=Infinity;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const yy=row+dy;if(yy<0||yy>=21600)continue;const neighbor=climateBands.get(Math.floor(yy/240));if(!neighbor)continue;const v=neighbor[(yy%240)*43200+((col+dx+43200)%43200)],d=dy*dy+dx*dx;if(v&&d<distance){best=v;distance=d;}}if(climateMemo.size>50000)climateMemo.clear();if(!best)best=regionalEstimate(lat,lng)?.climate||0;climateMemo.set(memoKey,best);return best;}
function fallback(c,lat=45){return c<=0?0:c<=2?1:c===3?7:c<=5?13:c<=7?(Math.abs(lat)<24?7:8):c<=10?12:c<=16?4:c<=28?6:11;}
function nearestBiome(lat,lng,maxMeters=2500){const sy=111320,sx=sy*Math.max(.02,Math.cos(lat*Math.PI/180));let best=maxMeters*maxMeters,biome=0;for(const id of candidates(lat,lng,maxMeters/sy,maxMeters/sx)){const p=polygons[id],x=lng+360*Math.round((p.center-lng)/360);if(Math.max(p.minLng-x,0,x-p.maxLng)*sx>maxMeters||Math.max(p.minLat-lat,0,lat-p.maxLat)*sy>maxMeters)continue;for(const r of p.rings)for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const ax=(r[j]/SCALE-x)*sx,ay=(r[j+1]/SCALE-lat)*sy,bx=(r[i]/SCALE-x)*sx,by=(r[i+1]/SCALE-lat)*sy,dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1))),d=(ax+t*dx)**2+(ay+t*dy)**2;if(d<best){best=d;biome=p.biome;}}}return {biome,meters:biome?Math.sqrt(best):null};}
function point(lat,lng){if(!ready)throw Error('Dati ambientali non ancora caricati');let biome=0;for(const id of candidates(lat,lng)){const p=polygons[id],x=lng+360*Math.round((p.center-lng)/360);if(lat<p.minLat||lat>p.maxLat||x<p.minLng||x>p.maxLng)continue;if(ringContains(p.rings[0],x,lat)&&!p.rings.slice(1).some(r=>ringContains(r,x,lat)))biome=p.biome;}
 const exact=biome!==0,near=exact?null:nearestBiome(lat,lng);if(near?.biome)biome=near.biome;const c=climateAt(lat,lng),supplement=biome?null:regionalEstimate(lat,lng),chosen=biome||supplement?.biomeEstimate||fallback(c,lat);return {biome:chosen,climate:c,documented:exact,coastalDistance:near?.meters??null,regionalClimateEstimate:!!supplement,desert:chosen===13&&(c===4||c===5),name:names[chosen]};}
function appearance(b,c){const desert=b===13&&(c===4||c===5),frost=c===30;let color=frost?0xe3e8e7:desert?0xc7ad7c:palette[b],trees=frost?0:desert?.008:density[b];if(b===13&&!desert){const tropical=c>=1&&c<=3,steppe=c===6||c===7;color=tropical?0x799b52:steppe?0xa09c62:0x879b60;trees=tropical?.70:steppe?.25:.45;}return {color,trees,arid:desert?255:0,cold:frost?255:b===11?230:0};}
function soften(input,n,step){let min=255,max=0;for(const x of input){min=Math.min(min,x);max=Math.max(max,x);}if(min===max)return input;let a=Float32Array.from(input),b=new Float32Array(a.length);const radius=Math.max(1,Math.ceil(180/step)),width=radius*2+1;for(let pass=0;pass<2;pass++){for(let z=0;z<n;z++){const off=z*n;let sum=0;for(let x=-radius;x<=radius;x++)sum+=a[off+Math.max(0,Math.min(n-1,x))];for(let x=0;x<n;x++){b[off+x]=sum/width;sum+=a[off+Math.min(n-1,x+radius+1)]-a[off+Math.max(0,x-radius)];}}for(let x=0;x<n;x++){let sum=0;for(let z=-radius;z<=radius;z++)sum+=b[Math.max(0,Math.min(n-1,z))*n+x];for(let z=0;z<n;z++){a[z*n+x]=sum/width;sum+=b[Math.min(n-1,z+radius+1)*n+x]-b[Math.max(0,z-radius)*n+x];}}}return Uint8Array.from(a,x=>Math.round(x));}
function raster(city,n,extent){n=Math.min(n,256);if(!ready)throw Error('Dati ambientali non ancora caricati');const step=extent*2/n,cos=Math.max(.02,Math.cos(city.lat*Math.PI/180)),scale=111320*cos,dy=extent/111320,dx=extent/scale,ids=new Uint8Array(n*n);
 for(const id of candidates(city.lat,city.lng,dy,dx)){const p=polygons[id],shift=360*Math.round((city.lng-p.center)/360);if(p.maxLat<city.lat-dy||p.minLat>city.lat+dy||(p.minLng+shift-city.lng)*scale>extent||(p.maxLng+shift-city.lng)*scale< -extent)continue;
  const rings=p.rings.map(coords=>{const r=new Float64Array(coords.length);for(let i=0;i<coords.length;i+=2){r[i]=(coords[i]/SCALE+shift-city.lng)*scale;r[i+1]=-(coords[i+1]/SCALE-city.lat)*111320;}return r;});const minZ=-(p.maxLat-city.lat)*111320,maxZ=-(p.minLat-city.lat)*111320;
  for(let row=Math.max(0,Math.floor((minZ+extent)/step));row<Math.min(n,Math.ceil((maxZ+extent)/step));row++){const z=-extent+(row+.5)*step,hits=[];for(const r of rings)for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const ay=r[j+1],by=r[i+1];if((ay>z)!==(by>z))hits.push(r[j]+(z-ay)*(r[i]-r[j])/(by-ay));}hits.sort((a,b)=>a-b);for(let i=0;i+1<hits.length;i+=2){const a=Math.max(0,Math.ceil((hits[i]+extent)/step-.5)),b=Math.min(n-1,Math.floor((hits[i+1]+extent)/step-.5));if(b>=a)ids.fill(p.biome,row*n+a,row*n+b+1);}}
 }
 // Bounded nearest-label distance transform, restricted to gaps <2.5 km.
 const distances=new Uint16Array(n*n),nearest=ids.slice(),limit=Math.min(65000,Math.floor(2500/step*8));for(let i=0;i<ids.length;i++)distances[i]=ids[i]?0:65535;
 function relax(i,j,cost){const d=distances[j]+cost;if(d<distances[i]&&d<=limit){distances[i]=d;nearest[i]=nearest[j];}}
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){const i=z*n+x;if(x)relax(i,i-1,8);if(z){relax(i,i-n,8);if(x)relax(i,i-n-1,11);if(x<n-1)relax(i,i-n+1,11);}}
 for(let z=n-1;z>=0;z--)for(let x=n-1;x>=0;x--){const i=z*n+x;if(x<n-1)relax(i,i+1,8);if(z<n-1){relax(i,i+n,8);if(x)relax(i,i+n-1,11);if(x<n-1)relax(i,i+n+1,11);}if(!ids[i]&&distances[i]<=limit)ids[i]=nearest[i];}
 const arid=new Uint8Array(n*n),cold=new Uint8Array(n*n),vegetation=new Uint8Array(n*n),red=new Uint8Array(n*n),green=new Uint8Array(n*n),blue=new Uint8Array(n*n);const styles=new Map();for(let row=0;row<n;row++){const lat=city.lat-(-extent+(row+.5)*step)/111320;for(let col=0;col<n;col++){const i=row*n+col,lng=city.lng+(-extent+(col+.5)*step)/scale,c=climateAt(lat,lng),effective=ids[i]||regionalEstimate(lat,lng)?.biomeEstimate||fallback(c,lat),key=effective*32+c;let style=styles.get(key);if(!style){style=appearance(effective,c);styles.set(key,style);}arid[i]=style.arid;cold[i]=style.cold;vegetation[i]=Math.round(style.trees*255);red[i]=style.color>>16;green[i]=(style.color>>8)&255;blue[i]=style.color&255;}}
 const r=soften(red,n,step),g=soften(green,n,step),b=soften(blue,n,step),tint=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){tint[i*4]=r[i];tint[i*4+1]=g[i];tint[i*4+2]=b[i];tint[i*4+3]=210;}
 return {size:n,arid:soften(arid,n,step),cold:soften(cold,n,step),vegetation:soften(vegetation,n,step),tint,classes:ids};
}
window.WorldBiomes={load,raster,point,names};
})();
