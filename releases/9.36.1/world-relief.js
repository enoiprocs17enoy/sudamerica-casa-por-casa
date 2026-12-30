/* C15. One set of geographic coordinates for globe, regional and native passes.
   Natural Earth / ETOPO5 remain the base. The four local refinements are
   ODbL (OpenStreetMap contributors) and GeoNames CC BY 4.0, see GEOGRAPHY_SOURCES. */
(function(){
 'use strict';
 const deg=6378137*Math.PI/180;
 const areas=[['monaco',43.738,7.423,8192],['napoli',40.845,14.265,32768],
  ['alpi',45.825,9.08,98304],['mindelo',16.847,-24.974,32768]];
 const shores=window.WorldShores||{};
 for(const [key,[lat,lng,w]] of Object.entries(shores))areas.push([key,lat,lng,w]);
 const cache=new Map(),pending=new Map(),retry=new Map(),strips=new WeakMap();
 // A neighbouring survey's prefetch margin may enclose the entire
 // destination. Resolve actual coverage before any speculative fetch.
 function area(p,margin=0){
  let nearest,best=Infinity;
  for(const [key,lat,lng,w] of areas){
   const z=Math.abs(p.lat-lat)*deg-w/2;
   if(z>margin)continue;
   const x=Math.abs(p.lng-lng)*deg*Math.cos(lat*Math.PI/180)-w/2;
   if(x>margin)continue;
   if(x<=0&&z<=0)return key;
   const gap=Math.max(0,x)**2+Math.max(0,z)**2;
   if(gap<best){nearest=key;best=gap;}
  }
  return nearest;
 }
 function decode(buffer,key){
  const header=new DataView(buffer);
  const coast=!!shores[key];
  if(header.getUint32(0)!==(coast?0x4d433136:0x4d433135))throw Error('C15 header');
  const lat=header.getFloat64(4,true),lng=header.getFloat64(12,true);
  const width=header.getUint32(20,true),n=coast?0:header.getUint32(24,true),count=header.getUint32(28,true);
  const sand=coast?header.getUint32(24,true):0;
  if((!coast&&n<2)||n>512||count+sand>8192||!areas.some(a=>a[0]===key&&lat===a[1]&&lng===a[2]&&width===a[3]))throw Error('C15 bounds');
  const heights=new Uint16Array(buffer,32,n*n),cover=new Uint8Array(buffer,32+2*n*n,2*n*n);
  let i=32+4*n*n;
  const rings=[];
  for(let k=0;k<count+sand;k++){
   const len=2*header.getUint32(i,true);i+=4;
   if(len<6)throw Error('C15 polygon');
   const xy=new Uint16Array(buffer,i,len);i+=len*2;
   let x0=32768,x1=0,y0=32768,y1=0;
   for(let j=0;j<len;j+=2){
    x0=Math.min(x0,xy[j]);x1=Math.max(x1,xy[j]);
    y0=Math.min(y0,xy[j+1]);y1=Math.max(y1,xy[j+1]);
   }
   // An Alpine lake can have tens of thousands of vertices. Group
   // consecutive edges by latitude to clip an inset without scanning
   // every shore. Keep the closing edge with the first group.
   if(len>128){
    const bounds=new Uint16Array(Math.ceil(len/64)*2);
    for(let i=0,k=0;i<len;i+=64){
     let lo=xy[(i||len)-1],hi=lo;
     const end=Math.min(len,i+64);
     for(let j=i+1;j<end;j+=2){
      lo=Math.min(lo,xy[j]);hi=Math.max(hi,xy[j]);
     }
     bounds[k++]=lo;bounds[k++]=hi;
    }
    strips.set(xy,bounds);
   }
   rings.push({xy,x0,x1,y0,y1});
  }
  if(i!==buffer.byteLength)throw Error('C15 length');
  return {key,lat,lng,width,n,heights,cover,beach:rings.splice(count),rings,east:deg*Math.cos(lat*Math.PI/180)};
 }
 // Small local constraints on ETOPO5. Distances are measured in metres
 // and taper smoothly. Never build a mountain from a single spot height.
 const valleyKeys=new Set([15, 18, 22, 23, 24, 25, 27, 28, 30, 31, 33, 34, 35, 36, 38, 39, 40, 41, 42, 43, 44, 45, 46, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 65, 66, 67, 69, 70, 71]);
 const surveys=new Map();
 function valleyKey(p){return Math.floor((p.lat+90)/30)*12+Math.floor((p.lng+180)/30);}
 function valleys(p){
  const k=valleyKey(p);
  if(!valleyKeys.has(k))return;
  if(surveys.has(k))return surveys.get(k).ready;
  const entry={},controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  surveys.set(k,entry);
  if(surveys.size>3)surveys.delete(surveys.keys().next().value);
  entry.ready=fetch('releases/9.36.1/c15/valleys/'+k+'.bin',{signal:controller.signal})
   .then(r=>r.ok?r.arrayBuffer():null)
   .then(buf=>{if(buf&&buf.byteLength%6===0)entry.data=new Int16Array(buf);})
   .catch(()=>{}).finally(()=>{
    clearTimeout(timer);
    if(!entry.data&&surveys.get(k)===entry)surveys.delete(k);
   });
  return entry.ready;
 }
 function valleyField(p,sx,sz){
  const k=valleyKey(p),data=surveys.get(k)?.data;
  if(!data)return;
  const x0=k%12*30-180-p.lng,y0=Math.floor(k/12)*30-90-p.lat;
  const grid=new Map(),scale=deg/sz;
  for(let i=0;i<data.length;i+=3){
   const z=-(y0+data[i+1]/1000)*deg;
   if(Math.abs(z)>54000)continue;
   const x=(x0+data[i]/1000)*sx*scale;
   if(Math.abs(x)>54000)continue;
   const depth=data[i+2],radius=Math.min(4400,1150+depth*2);
   const item={x,z,depth,inv:1/(radius*radius)};
   for(let j=Math.floor((z-radius)/2400);j<=Math.floor((z+radius)/2400);j++)
    for(let a=Math.floor((x-radius)/2400);a<=Math.floor((x+radius)/2400);a++){
     const cell=j*128+a;
     if(!grid.has(cell))grid.set(cell,[]);
     grid.get(cell).push(item);
    }
  }
  if(!grid.size)return;
  return (X,Z,base)=>{
   const x=X*scale,z=Z*scale;
   const cell=grid.get(Math.floor(z/2400)*128+Math.floor(x/2400));
   if(!cell)return base;
   let weight=0,total=0,strength=0;
   for(const q of cell){
    const t=1-((x-q.x)**2+(z-q.z)**2)*q.inv;
    if(t<=0)continue;
    const w=t*t/(1.005-t);
    weight+=w;total+=q.depth*w;strength=Math.max(strength,t*t);
   }
   return weight?Math.max(0,base-strength*total/weight):base;
  };
 }
 // Older browsers without streaming decompression request only the raw
 // variant. Some static hosts already unwrap the compressed response.
 async function asset(file,options){
  const packed=typeof DecompressionStream==='function';
  const folder=(file==='fronts-500.json'||file==='ticino.bin'||shores[file.split('.')[0]])?'c16/':'c15/';
  const r=await fetch('releases/9.36.1/'+folder+file+(packed?'.gz':'')+(file==='fronts-500.json'?'?v=7':folder==='c16/'?'?v=4':'?v=2'),options);
  if(!r.ok)throw Error('C15 fetch');
  if(!packed||r.headers.get('Content-Encoding')==='gzip')return r;
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip')));
 }
 // Only load the nearby patch. Native street rendering does not require the
 // optional download, and a user returning from another city reuses it.
 async function fronts(){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  const file='fronts-500.json';
  try{return await (await asset(file,{signal:controller.signal})).json();}
  catch(error){
   if(typeof DecompressionStream!=='function')throw error;
   const r=await fetch('releases/9.36.1/c16/fronts-500.json?v=7',{signal:controller.signal});
   if(!r.ok)throw error;
   return await r.json();
  }finally{clearTimeout(timer);}
 }
 // Resolution inset for the Ticino. Keep the extra request out of global
 // startup, unrelated countries and the southern half of the Alps tile.
 let alpine;
 const inTicino=p=>Math.abs(p.lat-46.19278)<=.22&&Math.abs(p.lng-9.01703)<=.32;
 // Never consider a failed survey part of the current tile. Retain the
 // previous map and retry only if the viewport still needs this coverage.
 function missing(p,patch){
  const key=area(p);
  if(!key)return 0;
  if(key!==patch?.key)return retry.get(key)||1;
  if(key==='alpi'&&inTicino(p)&&!patch.inset)return retry.get('ticino')||1;
  return 0;
 }
 window.addEventListener?.('online',()=>retry.clear());
 function ticino(p){
  if(!inTicino(p)||(retry.get('ticino')||0)>Date.now())return;
  if(alpine)return alpine;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500);
  alpine=asset('ticino.bin',{signal:controller.signal}).then(r=>r.arrayBuffer()).then(buf=>{
   const d=new DataView(buf);
   if(d.getUint32(0)!==0x4d434131||d.getUint32(24,true)!==257||buf.byteLength!==28+257*257*4||
      d.getFloat64(4,true)!==46.19278||d.getFloat64(12,true)!==9.01703||d.getUint32(20,true)!==16384)
    throw Error('Ticino grid');
   return new Uint8Array(buf,28);
  }).catch(()=>{
   alpine=null;retry.set('ticino',Date.now()+15000);return null;
  }).finally(()=>clearTimeout(timer));
  return alpine;
 }
 function load(p){
  const key=area(p,15000);
  if(!key||(retry.get(key)||0)>Date.now())return;
  const extra=key==='alpi'&&ticino(p);
  if(cache.has(key)){
   const patch=cache.get(key);
   if(extra&&!patch.inset)return extra.then(pixels=>{patch.inset=pixels;return patch;});
   return patch;
  }
  if(pending.has(key))return pending.get(key);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  const task=asset(key+'.bin',{signal:controller.signal})
   .then(async r=>{
    const buf=await r.arrayBuffer();
    const patch=decode(buf,key);
    if(extra)patch.inset=await extra;
    cache.set(key,patch);
    if(cache.size>2)cache.delete(cache.keys().next().value);
    return patch;
   }).catch(()=>{retry.set(key,Date.now()+15000);})
   .finally(()=>{clearTimeout(timer);pending.delete(key);});
  pending.set(key,task);return task;
 }
 function project(origin,ex,sz){
  const data=cache.get(area(origin,15000));
  if(!data)return;
  const {key,lat,lng,width,east,rings,n,heights,cover}=data;
  const w=width*ex/east,h=width*sz/deg;
  const x=(lng-origin.lng)*ex-w/2,z=(origin.lat-lat)*sz-h/2;
  const geometry={x,z,w,h,rings,beach:data.beach,walk:shores[key]?.[4],walkways:shores[key]?.[5],scale:w/width};
  // Coast-only packets leave the shared elevation model untouched.
  if(!n){
   const reservation=window.WorldDistricts&&WorldDistricts.front({id:key});
   const [a,b,span,,turn,edge]=reservation||shores[key][3];
   const anchor=reservation?WorldStream.ref({id:key}):null;
   geometry.frontage={x:((anchor?.lng??b/1e8)-origin.lng)*ex,z:(origin.lat-(anchor?.lat??a/1e8))*sz,half:384*geometry.scale};
   if(geometry.walk&&edge){
    // End the public paving exactly at the first street. Use both axis
    // scales so even a projected globe tile agrees with the street frame.
    const width=span/(window.WorldDistricts?.SIDE??83),short=Math.abs(edge)===1;
    const bearing=(turn||0)+(short?edge*Math.PI/2:edge>0?Math.PI:0);
    geometry.quay={x:geometry.frontage.x,z:geometry.frontage.z,turn:bearing,width:short?width/2:width,
     depth:short?width:width/2,apron:reservation?Math.min(4,width*.04):.48,
     sx:ex/(deg*Math.cos(a*1e-8*Math.PI/180)),sz:sz/deg};
   }
   return {key,geometry,height:(px,pz,base)=>base,coverAt:()=>128};
  }
  const inset=data.inset&&{pixels:data.inset,x:(9.01703-origin.lng)*ex,z:(origin.lat-46.19278)*sz,
    w:16384*ex/(deg*Math.cos(46.19278*Math.PI/180)),h:16384*sz/deg};
  function height(px,pz,base){
   const u=(px-x)*(n-1)/w,v=(pz-z)*(n-1)/h;
   const edge=Math.min(u,v,n-1-u,n-1-v);
   if(edge<=0)return base;
   const i=u|0,j=v|0,a=u-i,b=v-j,k=i+j*n;
   const value=(heights[k]*(1-a)+heights[k+1]*a)*(1-b)+(heights[k+n]*(1-a)+heights[k+n+1]*a)*b;
   const t=Math.min(1,edge/6);
   const ground=base+(value-base)*t*t*(3-2*t);
   if(!inset)return ground;
   const ix=((px-inset.x)/inset.w+.5)*256,iz=((pz-inset.z)/inset.h+.5)*256;
   if(ix<0||iz<0||ix>=256||iz>=256)return ground;
   const col=ix|0,row=iz|0,s=ix-col,r=iz-row,q=4*(row*257+col),d=inset.pixels;
   const adjustment=(d[q]*(1-s)+d[q+4]*s)*(1-r)+(d[q+1028]*(1-s)+d[q+1032]*s)*r;
   return ground+(adjustment-128)*2*t*t*(3-2*t);
  }
  function coverAt(px,pz){
   const u=Math.round((px-x)*(n-1)/w),v=Math.round((pz-z)*(n-1)/h);
   const edge=Math.min(u,v,n-1-u,n-1-v);
   if(edge<=0)return 128;
   const k=2*(u+n*v);
   // Follow the same fixed transition strip as the elevation samples.
   // This avoids drawing the rectangular survey boundary as a forest.
   if(edge>=6)return (cover[k]<<8)|cover[k+1];
   const t=edge/6,weight=t*t*(3-2*t);
   return (Math.round(cover[k]*weight)<<8)|Math.round(128+(cover[k+1]-128)*weight);
  }
  return {key,geometry,height,coverAt,inset};
 }
 // Native streets use the same even-odd polygon mask as the canvas passes.
 function raster({x,z,w,h,rings},mask,n,extent){
  const step=2*extent/n,s=32768*step/w,t=32768*step/h;
  const left=(x+extent)/step-.5,top=(z+extent)/step-.5;
  const start=Math.max(0,Math.ceil(left)),stop=Math.min(n,Math.ceil(left+32768/s));
  const first=Math.max(0,Math.ceil(top)),end=Math.min(n,Math.ceil(top+32768/t));
  if(start>=stop||first>=end)return;
  const lines=Array.from({length:end-first},()=>[]);
  for(const {xy,x0,x1,y0,y1} of rings){
   if(left+x0/s>=stop||left+x1/s<start||top+y0/t>=end||top+y1/t<first)continue;
   const bounds=strips.get(xy);
   for(let i=0,j=xy.length-2;i<xy.length;j=i,i+=2){
    if(bounds&&!(i&63)){
     const k=i>>5;
     if(top+bounds[k]/t>=end||top+bounds[k+1]/t<first){i+=62;continue;}
    }
    const a=top+xy[i+1]/t,b=top+xy[j+1]/t;
    const hi=Math.min(end,Math.ceil(Math.max(a,b)));
    for(let row=Math.max(first,Math.ceil(Math.min(a,b)));row<hi;row++){
     lines[row-first].push(left+(xy[i]+(row-a)*(xy[j]-xy[i])/(b-a))/s);
    }
   }
  }
  for(let row=first;row<end;row++){
   const hits=lines[row-first].sort((a,b)=>a-b);
   mask.fill(1,row*n+start,row*n+stop);
   for(let i=0;i+1<hits.length;i+=2){
    const lo=Math.max(start,Math.ceil(hits[i])),hi=Math.min(stop,Math.ceil(hits[i+1]));
    if(lo<hi)mask.fill(0,row*n+lo,row*n+hi);
   }
  }
 }
 // Sample actual uphill sightlines once per rebuilt street origin.
 // The street coordinate system is compressed, so read the original DEM
 // in metres, not in units of the tiny local vertex buffer.
 function skyline(atlas,uniform){
  if(!atlas?.geographic)return 0;
  const n=128,tex=uniform.value||new THREE.DataTexture(new Uint8Array(n*4),n,1);
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  tex.wrapS=THREE.RepeatWrapping;
  const data=tex.image.data,base=atlas.altitude(0,0);
  let high=0;
  for(let i=0;i<n;i++){
   const a=2*Math.PI*(i+.5)/n,s=Math.sin(a)*atlas.scale,c=Math.cos(a)*atlas.scale;
   let near=0,far=0,peak=0;
   for(let d=atlas.patch?320:1300;d<48000;d*=1.24){
    const y=atlas.altitude(d*s,d*c),rise=y-base-5-d*d/12756274;
    const tangent=Math.max(0,rise/d);
    const angle=Math.min(.48,tangent/Math.sqrt(1+tangent*tangent));
    if(angle>Math.max(near,far))peak=y;
    if(d<7000)near=Math.max(near,angle);
    else far=Math.max(far,angle);
   }
   high=Math.max(high,near,far);
   data[4*i]=Math.round(near*510);data[4*i+1]=Math.round(far*510);
   data[4*i+2]=Math.min(255,Math.round(peak/20));data[4*i+3]=255;
  }
  uniform.value=tex;tex.needsUpdate=true;
  return high;
 }
 // Space is an offline measurement in the same angular grid as the
 // immutable land registry. This changes only the distant symbol's bounds.
 // A 64-entry sparse index avoids allocating a map with 237,000 strings.
 function spaces([index,extra,encoded]){
  const codes=atob(encoded),memo=new WeakMap();
  return city=>{
   if(memo.has(city))return memo.get(city);
   const id=city.id;
   let value=extra[id]||1;
   if(id.startsWith('gn-')){
    const needle=Number(id.slice(3));
    let lo=0,hi=index.length/2;
    while(lo<hi){
     const m=(lo+hi)>>1;
     if(index[2*m]<=needle)lo=m+1;else hi=m;
    }
    if(lo){
     let k=index[2*lo-2],i=index[2*lo-1];
     const end=index[2*lo+1]??codes.length;
     while(i<end&&k<=needle){
      let step=1,z;
      do{z=codes.charCodeAt(i++);k+=(z&127)*step;step*=128;}while(z>=128&&i<end);
      const size=codes.charCodeAt(i++);
      if(k===needle){value=size;break;}
     }
    }
   }
   memo.set(city,value);return value;
  };
 }
 let bounds,reading,retryBounds=0;
 function prepare(refresh){
  if(reading||bounds||Date.now()<retryBounds||navigator.onLine===false)return;
  reading=asset('space.json',{priority:'low'})
   .then(r=>r.json())
   .then(data=>{bounds=spaces(data);refresh();})
   .catch(()=>{retryBounds=Date.now()+30000;})
   .finally(()=>{reading=null;});
 }
 function span(city){return bounds?.(city);}
 // These C14 centres coincide with streams in the z11 survey. Keep
 // both existing street grids in place and never enlarge them into water.
 function foundation(city){return city.id==='gn-3182642'||city.id==='gn-8948940';}
 window.WorldRelief={missing,valleys,valleyField,fronts,area,foundation,decode,load,project,raster,skyline,spaces,prepare,span};
})();
