/* A single bounded offline atlas tile for a whole 100 km scene.
   Local axes are east +X and north -Z. See GEOGRAPHY_SOURCES.md. */
(function(){
'use strict';
const cache=new Map(),pending=new Map();
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function smooth(t){t=clamp(t,0,1);return t*t*(3-2*t)}
function address(city){
 const col=Math.floor((((city.lng+180)%360)+360)%360/5);
 const row=clamp(Math.floor((city.lat+90)/5),0,35);
 return {col,row,x:col*5-180,y:row*5-90,key:row+'/'+col};
}
function decode(buffer,tile){
 const d=new DataView(buffer);
 if(d.byteLength===4&&d.getUint32(0)===0x4d433130)return null;
 if(d.getUint32(0)!==0x4d433131)throw Error('Atlas version');
 const margin=d.getUint16(4,true),width=63+margin*2;
 if(margin<6||margin>300)throw Error('Atlas margin');
 const dem=new Uint8Array(buffer,6,width*75),records=[];
 for(let i=6+dem.length;i<buffer.byteLength;){
  const type=d.getUint8(i),n=d.getUint16(i+1,true);i+=3;
  if(type<1||type>9||n<2||i+4*n>buffer.byteLength)throw Error('Atlas geometry');
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  for(let j=i;j<i+n*4;j+=4){
   const x=d.getInt16(j,true),y=d.getInt16(j+2,true);
   left=Math.min(x,left);right=Math.max(x,right);bottom=Math.min(y,bottom);top=Math.max(y,top);
  }
  records.push({type,n,i,left,right,bottom,top});i+=n*4;
 }
 return {...tile,dem,margin,width,d,records};
}
async function load(city){
 const fine=window.WorldRelief?.load(city);
 const valleys=window.WorldRelief?.valleys?.(city);
 const tile=await loadTile(city);
 if(fine)await fine;
 if(valleys)await valleys;
 return tile;
}
async function loadTile(city){
 const ref=address(city),key=ref.key;
 if(cache.has(key))return cache.get(key);
 if(pending.has(key))return pending.get(key);
 const request=(async()=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
   const res=await fetch('releases/9.36.1/landscape-v1/'+key+'.bin',{signal:controller.signal});
   if(!res.ok)return null;
   const data=decode(await res.arrayBuffer(),ref);
   cache.set(key,data);
   if(cache.size>3)cache.delete(cache.keys().next().value);
   return data;
  }catch{return null}finally{clearTimeout(timer);pending.delete(key)}
 })();
 pending.set(key,request);return request;
}
function roundPath(xy,passes,reach=720){
 if(xy.length<6)return xy;
 for(let pass=0;pass<passes;pass++){
  const out=[xy[0],xy[1]];
  for(let j=2;j<xy.length-2;j+=2){
   const x=xy[j],z=xy[j+1];
   if(Math.max(Math.abs(x),Math.abs(z))>53000){out.push(x,z);continue}
   for(const k of [j-2,j+2]){
    const dx=xy[k]-x,dz=xy[k+1]-z,t=Math.min(.25,reach/(Math.sqrt(dx*dx+dz*dz)||1));
    out.push(x+dx*t,z+dz*t);
   }
  }
  out.push(xy[xy.length-2],xy[xy.length-1]);xy=new Float32Array(out);
 }
 return xy;
}
const metres=6378137*Math.PI/180;
// Round in angular coordinates, once per atlas record. Neither the camera
// nor C6's compressed units may determine the path of a river bend.
function riverPath(tile,rec){
 if(rec.path)return rec.path;
 const path=new Float32Array(rec.n*2);
 for(let j=0;j<rec.n;j++){
  path[j*2]=tile.d.getInt16(rec.i+4*j,true);
  path[j*2+1]=tile.d.getInt16(rec.i+4*j+2,true);
 }
 return rec.path=roundPath(path,3,720000/metres);
}
// The globe path and the worker's typed arrays use the same metre frame.
// Keep the subtraction in double precision until we are near the origin.
function frame(tile,city,scale=1,geographic=true){
 const lat=(city.lat-tile.y)*1000,lon=((city.lng-tile.x+360)%360)*1000;
 const sy=geographic?metres*scale/1000:111.32*scale;
 const cos=Math.max(geographic ? .0008 : .02,Math.cos(city.lat*Math.PI/180));
 return {lat,lon,sy,sx:geographic&&city.east ? .001/city.east : sy*cos,geographic};
}
function trace(tile,rec,{lat,lon,sx,sy,geographic},path){
 const {type,n,i}=rec,d=tile.d;
 const pts=geographic&&(type===5||type===8)?riverPath(tile,rec):null;
 const size=pts?pts.length:n*2;
 const xy=path||new Float32Array(size);
 for(let j=0;j<size;j+=2){
  const x=((pts?pts[j]:d.getInt16(i+2*j,true))-lon)*sx;
  const z=(lat-(pts?pts[j+1]:d.getInt16(i+2*j+2,true)))*sy;
  if(!path){xy[j]=x;xy[j+1]=z;}
  else if(j)path.lineTo(x,z);else path.moveTo(x,z);
 }
 return xy;
}
function project(city,scale=1,{routes:includeRoutes=true,geographic=false}={}){
 const tile=cache.get(address(city).key);
 if(!tile)return null;
 const {dem,width,margin}=tile;
 const axes=frame(tile,city,scale,geographic);
 const {lat,lon,sx,sy}=axes;
 const land=[],rivers=[],routes=[];
 // Natural Earth's generalized motorway crosses north of the Fatih
 // Sultan Mehmet bridge and omits the other two Bosphorus crossings.
 // Pin the illustrative spans to the shorelines in the same projection.
 const strait=includeRoutes&&Math.abs(city.lat-41.10)<.59&&Math.abs(city.lng-29.06)<.72;
 if(strait){
  for(const path of [
   [[28.97,41.057],[29.004,41.054],[29.02,41.049],[29.047,41.043],[29.064,41.028],[29.114,41.029]],
   [[28.94,41.17],[29.028,41.184],[29.084,41.2],[29.126,41.203],[29.18,41.17],[29.27,41.125]]
  ]){
   const xy=new Float32Array(path.flatMap(([x,y])=>[(x-city.lng)*sx*1000,(city.lat-y)*sy*1000]));
   routes.push({type:9,xy:roundPath(xy,2)});
  }
 }
 for(const rec of tile.records){
  const {type}=rec;
  // Skip roads, railway lines and motorways before allocating their points.
  if(!includeRoutes&&(type===6||type===7||type===9))continue;
  const river=type===5||type===8;
  const edge=50100+(geographic&&river?176*scale:0);
  if((rec.left-lon)*sx>edge||(rec.right-lon)*sx< -edge||
     (rec.bottom-lat)*sy>edge||(rec.top-lat)*sy< -edge)continue;
  let xy=trace(tile,rec,axes);
  if(strait&&type===9)for(let k=0;k<xy.length;k+=2){
   const lng=city.lng+xy[k]/(sx*1000),lat=city.lat-xy[k+1]/(sy*1000);
   if(lat>41.08&&lat<41.13&&Math.abs(lng-29.06)<.062){
    xy[k+1]+=sy*18*smooth((.062-Math.abs(lng-29.06))/.042);
   }
  }
  if(type>=5&&!(geographic&&river))xy=roundPath(xy,type===5||type===8?3:1);
  (type<=4?land:type===5||type===8?rivers:routes).push({type,xy});
 }
 const patch=geographic&&window.WorldRelief?.project(city,sx*1000,sy*1000);
 const valley=geographic&&window.WorldRelief?.valleyField?.(city,sx*1000,sy*1000);
 function altitude(x,z){
  const u=clamp((lon+x/sx)*.012+margin+1,0,width-1.001),v=clamp((lat-z/sy)*.012+7,0,73.999);
  const a=u|0,b=v|0,k=b*width+a,tx=u-a,ty=v-b;
  const base=((dem[k]**2*(1-tx)+dem[k+1]**2*tx)*(1-ty)+
          (dem[k+width]**2*(1-tx)+dem[k+width+1]**2*tx)*ty)/6.76;
  const h=valley?valley(x,z,base):base;
  return patch?patch.height(x,z,h):h;
 }
 return {land,rivers,routes,altitude,scale,geographic,patch,key:tile.key+(patch?'/'+patch.key:'')};
}
// Clip each river segment and its round end caps. Even when a reach spans many
// millions of game units the work is bounded by the visible rows and columns.
function riverMask(xy,radius,mask,n,extent){
 const step=2*extent/n,half=n/2,edge=extent+radius;
 for(let j=2;j<xy.length;j+=2){
  const x=xy[j-2],z=xy[j-1],bx=xy[j],bz=xy[j+1];
  if(Math.min(x,bx)>edge||Math.max(x,bx)<-edge||Math.min(z,bz)>edge||Math.max(z,bz)<-edge)continue;
  const dx=bx-x,dz=bz-z,sq=dx*dx+dz*dz||1;
  const t=clamp(-(x*dx+z*dz)/sq,0,1);
  const dist=Math.hypot(x+t*dx,z+t*dz);
  if(dist>radius+extent*Math.SQRT2)continue;
  if(dist<radius-extent*Math.SQRT2){mask.fill(0);return;}
  const lo=a=>Math.max(0,Math.ceil((a-radius)/step+half-.5));
  const hi=a=>Math.min(n,Math.floor((a+radius)/step+half-.5)+1);
  const first=lo(Math.min(x,bx)),last=hi(Math.max(x,bx));
  const bottom=hi(Math.max(z,bz));
  for(let r=lo(Math.min(z,bz));r<bottom;r++){
   const v=(r+.5-half)*step-z;
   for(let c=first;c<last;c++){
    const u=(c+.5-half)*step-x,k=clamp((u*dx+v*dz)/sq,0,1);
    if((u-k*dx)**2+(v-k*dz)**2<=radius*radius)mask[r*n+c]=0;
   }
  }
 }
}
// Both raster levels use exactly the same projected linework. Clip scanlines
// before allocating spans, including the case of a wholly inland tile.
function raster(atlas,mask,n,extent,bounds){
 const step=2*extent/n,half=n/2,rows=new Array(n);
 for(const {type,xy} of atlas.land){
  let low=n,high=0;
  for(let j=2;j<xy.length;j+=2){
   const x=xy[j-2],z=xy[j-1],dx=xy[j]-x,dz=xy[j+1]-z;
   const first=Math.max(0,Math.ceil(Math.min(z,xy[j+1])/step+half-.5));
   const last=Math.min(n,Math.ceil(Math.max(z,xy[j+1])/step+half-.5));
   if(first>=last)continue;
   low=Math.min(first,low);high=Math.max(last,high);
   for(let r=first;r<last;r++)(rows[r]??=[]).push((x+((r+.5-half)*step-z)*dx/dz)/step+half-.5);
  }
  for(let r=low;r<high;r++){
   const hits=rows[r];if(!hits)continue;
   hits.sort((a,b)=>a-b);
   for(let j=0;j+1<hits.length;j+=2){
    const from=Math.max(0,Math.ceil(hits[j])),to=Math.min(n,Math.floor(hits[j+1])+1);
    if(from<to)mask.fill(type===1||type===4?1:0,r*n+from,r*n+to);
   }
   rows[r]=null;
  }
 }
 // Keep a continuous river when a simplified centreline crosses the playable
 // rectangle. Deflect only the short urban reach to its closest free bank.
 for(const {type,xy} of atlas.rivers){
  const width=(type===8?176:86)*atlas.scale,edge=width+300;
  if(atlas.geographic){riverMask(xy,width,mask,n,extent);continue;}
  const cx=(bounds.minX+bounds.maxX)/2,cz=(bounds.minZ+bounds.maxZ)/2;
  let closest=Infinity,axis=1,side=1;
  for(let j=2;j<xy.length;j+=2){
   const x=xy[j-2]-cx,z=xy[j-1]-cz,dx=xy[j]-xy[j-2],dz=xy[j+1]-xy[j-1];
   const t=clamp(-(x*dx+z*dz)/(dx*dx+dz*dz||1),0,1),a=x+t*dx,b=z+t*dz;
   if(a*a+b*b<closest){closest=a*a+b*b;axis=Math.abs(dx)>Math.abs(dz)?1:0;side=(axis?b:a)<0?-1:1}
  }
  const along=(axis?bounds.maxX-cx:bounds.maxZ-cz)+edge;
  const bank=(axis?bounds.maxZ-cz:bounds.maxX-cx)+edge;
  const avg=Math.max(1.04,width/step);
  for(let j=2;j<xy.length;j+=2){
   const ax=xy[j-2],az=xy[j-1],bx=xy[j],bz=xy[j+1];
   if(Math.min(ax,bx)>extent+edge||Math.max(ax,bx)<-extent-edge||
      Math.min(az,bz)>extent+edge||Math.max(az,bz)<-extent-edge)continue;
   const steps=Math.ceil(Math.hypot(bx-ax,bz-az)/(Math.max(step,width)*.48))||1;
   for(let s=0;s<=steps;s++){
    let x=ax+(bx-ax)*s/steps,z=az+(bz-az)*s/steps;
    const dist=Math.abs(axis?x-cx:z-cz),across=(axis?z-cz:x-cx)*side;
    if(dist<along+2100&&across<bank&&across> -bank-2100){
     const push=side*(bank-across)*smooth((along+2100-dist)/2100)*smooth((across+bank+2100)/2100);
     if(axis)z+=push;else x+=push;
    }
    const radius=avg*(1+.11*Math.sin(.0023*x+.0014*z)+.045*Math.sin(.005*z-.004*x));
    const px=x/step+half-.5,pz=z/step+half-.5;
    for(let r=Math.max(0,Math.ceil(pz-radius));r<=Math.min(n-1,pz+radius);r++){
     const span=Math.sqrt(Math.max(0,radius*radius-(r-pz)**2));
     const from=Math.max(0,Math.ceil(px-span)),to=Math.min(n,Math.floor(px+span)+1);
     if(from<to)mask.fill(0,r*n+from,r*n+to);
    }
   }
  }
 }
 if(atlas.patch)WorldRelief.raster(atlas.patch.geometry,mask,n,extent);
}

// The surface and every object placed on it share the same triangles. A
// denser centre keeps the playable parcels flat and respects the waterline.
function terrain(region,ground,meters){
 if(!ground.userData.plain)ground.userData.plain=ground.geometry;
 ground.userData.relief?.dispose();ground.userData.relief=null;
 ground.geometry=ground.userData.plain;
 // The entire C6 street buffer is smaller than one DEM cell. Regional
 // relief is already flat at this range. Do not invent a second ridgeline.
 if(region.bounds.geographic)return ()=>0;
 const atlas=region.bounds.atlas;
 if(!atlas)return null;
 const n=104,w=n+1,b=region.bounds;
 const mesh=new THREE.PlaneGeometry(100000,100000,n,n).rotateX(-Math.PI/2);
 const {position:p,uv}=mesh.attributes;
 // 150 m steps in the centre and 1.8 km in the outer half.
 const axis=new Float32Array(w);
 const base=atlas.altitude(0,0),seed=(region.city.lng*1.7+region.city.lat)*.91;
 for(let i=0;i<=n;i++){
  const t=(i-n/2)/(n/2);
  axis[i]=7800*t+42200*t*t*t;
 }
 let highest=0;
 for(let r=0;r<=n;r++)for(let c=0;c<=n;c++){
  const i=c+r*w,x=axis[c],z=axis[r];
  const dx=Math.max(0,b.minX-x,x-b.maxX),dz=Math.max(0,b.minZ-z,z-b.maxZ);
  const reach=156+2500*((Math.max(Math.abs(c-n/2),Math.abs(r-n/2))+1)/(n/2))**2;
  const edge=smooth((Math.sqrt(dx*dx+dz*dz)-reach*1.48)/1700);
  const distance=edge?region.landDistance(x,z):0;
  // The signed coastline texture saturates at 2048 m. A saturated inland
  // sample must not artificially flatten all peaks in the outer ring.
  const bank=distance>=2048?1:smooth((distance-reach*1.14)/(reach*.65));
  let y=0;
  if(bank){
   const h=atlas.altitude(x,z),step=7800*atlas.scale;
   const local=.25*(atlas.altitude(x+step,z)+atlas.altitude(x-step,z)+
    atlas.altitude(x,z+step)+atlas.altitude(x,z-step));
   // Recover the silhouette of narrow ridges from local contrast at DEM
   // scale. This is vertical exaggeration, never a surveyed point altitude.
   const rise=Math.max(0,h-base+clamp((h-local)*1.6,0,h*.74));
   const roll=Math.sin(x*.00055+seed+Math.cos(z*.00043))*.45+
    Math.cos(z*.0009-x*.00037)*.34+Math.sin(x*.0014+z*.00117)*.21;
   const folds=1+roll*.23+.11*Math.cos(.0019*z+seed)*Math.sin(.0017*x);
   y=edge*bank*(Math.min(4300,rise*1.23)*folds+Math.min(140,12+.07*h)*(1+roll));
  }
  highest=Math.max(highest,y);
  p.setXYZ(i,x,y,z);uv.setXY(i,x/meters,-z/meters);
 }
 mesh.computeVertexNormals();ground.userData.relief=ground.geometry=mesh;
 const lookup=new Uint8Array(10001);
 for(let i=0,j=0;i<lookup.length;i++){
  while(j<n-1&&axis[j+1]<=i*10-50000)j++;
  lookup[i]=j;
 }
 function cell(v){
  const k=lookup[Math.floor((v+50000)*.1)];
  return k<n-1&&v>=axis[k+1]?k+1:k;
 }
 const data=p.array;
 function height(x,z){
  if(Math.abs(x)>=50000||Math.abs(z)>=50000)return 0;
  const c=cell(x),r=cell(z),id=(c+r*w)*3+1;
  const u=(x-axis[c])/(axis[c+1]-axis[c]),v=(z-axis[r])/(axis[r+1]-axis[r]);
  const a=data[id],b=data[id+3],d=data[id+3*w],e=data[id+3*w+3];
  return u+v<=1?a+u*(b-a)+v*(d-a):e+(1-u)*(d-e)+(1-v)*(b-e);
 }
 height.peak=highest;return height;
}

// Crop character and settlement density are illustrative. Local biome and
// aridity take precedence over a country's nominal agricultural palette.
function profile(region){
 const country=region.city.countryCode,eco=region.biomeAt(0,0);
 const dry=region.aridity(0,0);
 const cold=region.coldness(0,0);
 const type=dry>.6?'desert':cold>.65||eco===11?'tundra':
  eco===1||eco===14?'rainforest':eco===6?'taiga':eco===12?'mediterranean':
  eco===7||eco===13?'savanna':eco===8?'prairie':'temperate';
 const [fields,gold,scale,tree]=({
  tundra:[0,0,1,.10],desert:[0,1,1,.03],taiga:[.15,.42,1.3,1],
  rainforest:[.17,.23,1.45,1],mediterranean:[.78,.93,.8,.54],
  savanna:[.34,.9,1.65,.25],prairie:[.85,.86,1.7,.29],temperate:[.77,.5,1,.86]
 })[type];
 let hue=gold,stretch=scale;
 if(['GB','IE'].includes(country)){hue=.18;stretch=.81}
 if(['IT','GR','ES','MA'].includes(country)){hue=.94;stretch=.74}
 if(country==='JP'){hue=.08;stretch=.55}
 if(['AR','US','BR','VE'].includes(country))stretch*=1.28;
 return {type,fields,hue,stretch,tree};
}

// Shared mipmapped crop mosaic. Different districts have different parcel
// widths, field rows, hedged boundaries and narrow farm tracks.
let parcels;
function cropTexture(){
 if(parcels)return parcels;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d',{alpha:false});
 let seed=717;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 ctx.fillStyle='#455443';ctx.fillRect(0,0,512,512);
 function field(x,y,w,h){
  if(w>75||h>70||(w>28&&h>28&&random()<.63)){
   const wide=w*(.65+random()*.7)>h;
   const cut=Math.round((wide?w:h)*(.33+random()*.34));
   if(wide){field(x,y,cut,h);field(x+cut,y,w-cut,h)}
   else{field(x,y,w,cut);field(x,y+cut,w,h-cut)}
   return;
  }
  if(random()<.055)return;
  ctx.fillStyle=['#a2bb70','#6b994d','#c3be64','#899e4c','#b2b35d','#608449','#d4c07b','#8dbb75'][Math.floor(random()*8)];
  ctx.fillRect(x+.6,y+.5,w-1,h-1);
  const rows=random()<.54,spacing=random()<.3?3:5;
  ctx.fillStyle='rgba(51,74,35,.18)';
  for(let i=2;i<(rows?w:h);i+=spacing)ctx.fillRect(x+(rows?i:0),y+(rows?0:i),rows?1:w,rows?h:1);
  if(random()<.32){ctx.fillStyle='#d5c293';ctx.fillRect(x,y,w,.76)}
 }
 field(0,0,512,512);
 parcels=new THREE.CanvasTexture(canvas);
 parcels.wrapS=parcels.wrapT=THREE.RepeatWrapping;
 return parcels;
}
function appearance(region){
 const p=region.profile;
 return new THREE.Vector4(p?.fields||0,p?.hue||0,p?.stretch||1,p?.tree||0);
}
// Curved linework is batched. The camera widens only sub-pixel ribbons.
// No calls to routing services and no additional scene lights.
function* surroundings(root,region,plan,height,haze){
 const {bounds:b,profile:p}=region,atlas=b.atlas;
 if(!atlas)return;
 const T=THREE;
 const stats=root.userData.connections={streets:0,rails:0,bridges:0,roundabouts:0,trees:0};
 const gap=(x,z)=>Math.max(0,b.minX-x,x-b.maxX,b.minZ-z,z-b.maxZ);
 const near=(x,z)=>Math.max(Math.abs(x),Math.abs(z));
 const roads=[],branches=[],trains=[],cars=[],extras=[];
 const cells=new Set(),cell=(x,z)=>Math.floor(x/36)*4096+Math.floor(z/36);
 const mark=(a,c)=>{
  const n=Math.ceil(Math.max(Math.abs(c.x-a.x),Math.abs(c.z-a.z))/24);
  for(let i=0;i<n;i++)cells.add(cell(a.x+(c.x-a.x)*i/n,a.z+(c.z-a.z)*i/n));
 };
 const occupied=(x,z)=>cells.has(cell(x,z))||cells.has(cell(x+17,z))||cells.has(cell(x-17,z))||
  cells.has(cell(x,z+17))||cells.has(cell(x,z-17));
 if(plan)plan.nearCorridor=occupied;
 let state=(region.city.lat*1e5^region.city.lng*1e6)>>>0;
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 function box(x,z,y,w,h,d,c,angle=0){extras.push({x,z,y,w,h,d,c,angle})}
 const pos=[],rgb=[],margin=[],indices=[],color=new T.Color();
 function ribbon(line,width,tint,offset=0){
  if(line.length<2)return;
  color.setHex(tint);
  for(let i=0;i<line.length;i++){
   const a=line[Math.max(0,i-1)],c=line[Math.min(i+1,line.length-1)],q=line[i];
   const k=1/(Math.hypot(c.x-a.x,c.z-a.z)||1);
   const nx=(a.z-c.z)*k,nz=(c.x-a.x)*k,idx=pos.length/3;
   for(const side of [-.5,.5]){
    const x=q.x+nx*side*width,z=q.z+nz*side*width;
    pos.push(x,Math.max(height(x,z),q.deck||0)+offset,z);
    margin.push(nx*side,nz*side);
    rgb.push(color.r,color.g,color.b);
   }
   if(i)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1);
  }
 }
 // Capture only crossings with two real banks. Never continue a regional
 // road through the open sea, through a playing block or onto a ferry.
 function finish(line,type){
  if(line.length<2)return;
  let start=0,dist=0;
  function flush(stop){
   if(stop-start<2)return;
   const a=line.slice(start,stop),rail=type===7;
   let nearest=Infinity;
   for(let j=0;j<a.length;j++){
    const q=a[j];
    nearest=Math.min(nearest,near(q.x,q.z));
    if(j){
     const prev=a[j-1];dist+=Math.hypot(q.x-prev.x,q.z-prev.z);
     mark(prev,q);
     if(!rail&&q.dry&&near(q.x,q.z)<11500)branches.push({q,prev});
    }
    q.s=dist;
   }
   if(rail)stats.rails++;else stats.streets++;
   // A small roundabout connects a rural access spur on dry, flat land.
   // Keep the junction inside the existing batch and clear of playable lots.
   if(!rail&&nearest<12000&&dist>1500&&stats.roundabouts<4){
    const j=a.length>>1,q=a[j],prev=a[j-1];
    if(q.dry&&region.landDistance(q.x,q.z)>250&&gap(q.x,q.z)>280){
     const angle=Math.atan2(q.z-prev.z,q.x-prev.x),ring=[];
     const c=Math.cos(angle),s=Math.sin(angle),spur=[];
     for(let k=0;k<=16;k++){
      const t=k*Math.PI/8;
      ring.push({x:q.x+24*Math.cos(t),z:q.z+24*Math.sin(t)});
     }
     for(let k=0;k<=8;k++){
      const u=k*15,v=24+k*k*2.6;
      spur.push({x:q.x+u*c-v*s,z:q.z+u*s+v*c});
     }
     ribbon(ring,8,0x928977,.65);
     ribbon(spur,6,0xb6a488,.43);
     for(const path of [ring,spur])for(let n=1;n<path.length;n++)mark(path[n-1],path[n]);
     stats.roundabouts++;
    }
   }
   ribbon(a,rail?6:type===9?16:10,rail?0x615447:type===9?0xa29785:0x84806d,.39);
   if(rail&&nearest<8000)ribbon(a,2.1,0xcac1aa,.6);
   if(nearest<12500&&dist>950)(rail?trains:cars).push({line:a,dist,nearest,rail});
   dist=0;
  }
  for(let i=0;i<line.length;i++){
   if(line[i].dry)continue;
   const first=i;
   while(i<line.length&&!line[i].dry)i++;
   const a=line[first-1],c=line[i];
   if(!a||!c||Math.hypot(c.x-a.x,c.z-a.z)>(type===9?4800:1800)*atlas.scale){
    flush(first);start=i;continue;
   }
   const span=i-first+1,lift=clamp(span*1.35,3,type===9?58:21);
   stats.bridges++;
   for(let j=first;j<i;j++){
    const q=line[j],t=(j-first+1)/span;
    q.deck=lift*Math.min(1,4*t,4*(1-t));
    if((j-first)%3===1)box(q.x,q.z,0,9,q.deck,9,0xc7bfb1);
    if(type===9&&span>12&&(j===first+Math.floor(span*.24)||j===first+Math.floor(span*.74))){
     const k=1/(Math.hypot(c.x-a.x,c.z-a.z)||1);
     for(const side of [-12,12])box(q.x+(a.z-c.z)*k*side,q.z+(c.x-a.x)*k*side,0,5,lift+68,5,0xe3ddd1);
     box(q.x,q.z,lift+54,29,6,6,0xe3ddd1,-Math.atan2(c.x-a.x,a.z-c.z));
    }
   }
  }
  flush(line.length);
 }
 for(const rec of atlas.routes){
  const {xy}=rec;
  let range=Infinity;
  for(let i=0;i<xy.length;i+=2)range=Math.min(range,near(xy[i],xy[i+1]));
  roads.push({rec,score:range*(rec.type===9?.42:rec.type===7?.86:1)});
 }
 roads.sort((a,b)=>a.score-b.score);
 let budget=8900,pause=0;
 for(const {rec:{xy,type}} of roads){
  if(budget<=0)break;
  let line=[];
  for(let j=2;j<xy.length&&budget>0;j+=2){
   const x=xy[j-2],z=xy[j-1],dx=xy[j]-x,dz=xy[j+1]-z;
   const len=Math.hypot(dx,dz);
   if(len<.1)continue;
   const d=Math.min(near(x,z),near(x+dx,z+dz));
   const parts=Math.ceil(len/(d<5500?52:d<14000?106:260));
   for(let k=line.length?1:0;k<=parts&&budget>0;k++){
    const px=x+dx*k/parts,pz=z+dz*k/parts;
    if(near(px,pz)>38000||gap(px,pz)<16){
     if(line.length){finish(line,type);line=[]}
     continue;
    }
    line.push({x:px,z:pz,dry:region.landDistance(px,pz)>0});
    budget--;
   }
  }
  finish(line,type);
  if(++pause%28===0)yield;
 }
 yield;
 // Keep the map's original inter-city links as small local roads in the
 // overview. The detailed city retains its own street meshes and markings.
 const indexStart=indices.length;
 const localStart=pos.length;
 for(const road of plan?.roads||[]){
  if(road.urbanConnection||pos.length-localStart>30000)continue;
  const line=[];
  for(let i=0;i<road.path.length;i++){
   const q=road.path[i],prev=line.at(-1);
   if(i&&i<road.path.length-1&&prev&&Math.hypot(prev.x-q.x,prev.z-q.z)<130)continue;
   if(gap(q.x,q.z)<5||region.landDistance(q.x,q.z)<10||(prev&&region.landDistance((prev.x+q.x)/2,(prev.z+q.z)/2)<10)){
    ribbon(line,9,0x84816f,.32);line.length=0;continue;
   }
   line.push(q);
  }
  ribbon(line,9,0x84816f,.32);
 }
 function network(start,end,overview){
  if(end<=start)return;
  const geo=new T.BufferGeometry();
  const first=indices[start],count=indices[end-1]-first+1;
  geo.setAttribute('position',new T.Float32BufferAttribute(pos.slice(first*3,(first+count)*3),3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb.slice(first*3,(first+count)*3),3));
  geo.setAttribute('outward',new T.Float32BufferAttribute(margin.slice(first*2,(first+count)*2),2));
  geo.setIndex(indices.slice(start,end).map(v=>v-first));
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  mat.onBeforeCompile=shader=>{
   shader.uniforms.light=CityLight.weights;
   shader.vertexShader='attribute vec2 outward;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ntransformed.xz+=outward*min(48.,.00175*distance(cameraPosition,position));');
   shader.fragmentShader='uniform vec2 light;\n'+shader.fragmentShader.replace('#include <color_fragment>',
    '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.94),vec3(.23,.18,.17),light.y);');
  };
  haze(mat);
  const mesh=new T.Mesh(geo,mat);
  mesh.name=overview?'regional-lanes':'regional-routes';mesh.raycast=()=>{};
  if(overview)mesh.layers.set(29);else mesh.layers.enable(29);
  root.add(mesh);
 }
 network(0,indexStart,false);
 network(indexStart,indices.length,true);
 function vacant(x,z){
  return gap(x,z)>58&&region.landDistance(x,z)>42&&!occupied(x,z)&&
   (!plan||(!WorldRoads.nearSettlement(x,z,plan,70)&&WorldRoads.distanceToRoad(x,z,plan)>27));
 }
 function plant(x,z,h){
  if(!vacant(x,z))return;
  const y=height(x,z);
  if(y>780||region.aridity(x,z)>.65)return;
  box(x,z,y-.5,1.3,h*.55,1.3,0x765844);
  box(x,z,y+h*.32,h*.65,h*.76,h*.65,rand()<.5?0x496e3c:0x365c3b,rand()*3);
  stats.trees++;
 }
 for(let j=0;j<140&&branches.length;j++){
  const {q,prev}=branches[Math.floor(rand()*branches.length)];
  const angle=Math.atan2(q.z-prev.z,q.x-prev.x),d=rand()<.5?75:-75;
  const x=q.x-Math.sin(angle)*d,z=q.z+Math.cos(angle)*d;
  if(rand()<p.tree)for(let k=-2;k<=2;k++)plant(x+Math.cos(angle)*k*19,z+Math.sin(angle)*k*19,9+rand()*6);
 }
 yield;
 if(extras.length){
  const mat=new T.MeshLambertMaterial();
  mat.onBeforeCompile=shader=>{
   shader.uniforms.mcSnow={get value(){return window.CityStreets?.weather?.snow||0}};
   shader.fragmentShader='uniform float mcSnow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\nfloat top=dot(normal,viewMatrix[1].xyz);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.87,.94),mcSnow*max(top,0.));');
  };
  haze(mat);
  const geometry=new T.BoxGeometry(),faces=geometry.index.array;
  geometry.setIndex([...faces.slice(0,18),...faces.slice(24)]);
  const mesh=new T.InstancedMesh(geometry,mat,extras.length),m=new T.Matrix4(),v=new T.Vector3();
  for(let i=0;i<extras.length;i++){
   const o=extras[i];
   m.makeRotationY(o.angle).scale(v.set(o.w,o.h,o.d)).setPosition(o.x,o.y+o.h*.5,o.z);
   mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setHex(o.c));
  }
  mesh.name='regional-trees-and-bridges';mesh.raycast=()=>{};mesh.layers.enable(29);
  root.add(mesh);
 }
 root.moveRegionalTraffic=traffic(root,cars,trains,height,haze,stats);
}

// Only moving scenery uses a dynamic buffer. All traffic and headlights fit
// one draw, including the carriages of the nearest two regional trains.
function traffic(root,cars,trains,height,haze,stats){
 const order=(a,b)=>a.nearest-b.nearest||b.dist-a.dist;
 const moving=trains.sort(order).slice(0,2);
 for(const road of cars.sort(order).slice(0,9)){
  moving.push(road);
  if(road.dist>2800)moving.push(road);
 }
 stats.trains=Math.min(2,trains.length);stats.vehicles=moving.length-stats.trains;
 if(!moving.length)return null;
 const T=THREE;
 const material=new T.MeshBasicMaterial();
 material.onBeforeCompile=shader=>{
  shader.uniforms.phase=CityLight.weights;
  shader.fragmentShader='uniform vec2 phase;\n'+shader.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\nif(diffuseColor.r<1.01)diffuseColor.rgb*=1.-.78*phase.y;');
 };
 haze(material);
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,96);
 const obj=new T.Object3D(),color=new T.Color();
 mesh.name='regional-traffic';mesh.layers.enable(29);mesh.raycast=()=>{};mesh.frustumCulled=false;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;root.add(mesh);
 let last=-Infinity,elapsed=0;
 const paint=[0xe9ddd2,0xb04725,0x296989,0xe3aa38,0x5f695d];
 return (now,camera,allow)=>{
  const was=mesh.visible;
  mesh.visible=allow&&camera.position.y<7500;
  if(!mesh.visible)return;
  if(was&&now-last<40)return;
  elapsed+=Math.min(.1,(now-last)*.001);last=now;
  let count=0;
  function piece(x,y,z,angle,w,h,d,c){
   obj.position.set(x,y,z);obj.rotation.y=angle;obj.scale.set(w,h,d);obj.updateMatrix();
   mesh.setMatrixAt(count,obj.matrix);mesh.setColorAt(count++,c?color.setHex(c):color.setRGB(1.7,1.37,.64));
  }
  for(let i=0;i<moving.length;i++){
   const {line,dist,rail}=moving[i],dir=i%2?1:-1;
   const head=dist*((.29+.619*i+elapsed*(rail?37:23)/dist)%1);
   for(let j=0;j<(rail?6:1);j++){
    const s=dir===1?head-j*24:dist-head+j*24;
    if(s<0||s>=dist)continue;
    let lo=0,hi=line.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(line[mid].s<s)lo=mid;else hi=mid}
    const a=line[lo],b=line[hi],length=b.s-a.s||1,t=(s-a.s)/length;
    const dx=(b.x-a.x)/length*dir,dz=(b.z-a.z)/length*dir;
    const x=a.x+(b.x-a.x)*t+(rail?0:dz*2.7),z=a.z+(b.z-a.z)*t-(rail?0:dx*2.7);
    const y=Math.max(height(x,z),(a.deck||0)*(1-t)+(b.deck||0)*t)+.85;
    const angle=Math.atan2(dx,dz),w=rail?4.7:2.6,d=rail?22:5.7;
    piece(x,y+w*.42,z,angle,w,w*.84,d,rail?(j?0xe0d5c2:0xb53f21):paint[i%paint.length]);
    piece(x,y+w*.88,z,angle,w*.9,w*.25,d*.69,rail?0x365364:0x344354);
    if(!j)piece(x+dx*d*.5,y+1,z+dz*d*.5,angle,w*.85,1.5,1.3,0);
   }
  }
  mesh.count=count;
  if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
 };
}
window.WorldLandscape={load,loadTile,project,frame,trace,riverPath,raster,terrain,profile,cropTexture,appearance,surroundings};
})();
