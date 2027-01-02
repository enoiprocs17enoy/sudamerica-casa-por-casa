/* C6 distant layers. One globe draw, one instanced city layer and a bounded
   label pool. The street renderer shares this WebGL context. */
(function(){
 'use strict';
 const rad=Math.PI/180,deg=6378137*rad,pi=Math.PI,wrap=x=>((x+180)%360+360)%360-180;
 function atlasCanvas(w){
  const c=document.createElement('canvas');
  c.width=w;c.height=w/2;
  // The detailed atlas is a one-off staging surface for a texture upload.
  // Thousands of coastline strokes queued on the graphics device can
  // otherwise block the first street frame. Leave the interactive canvas
  // and the small opening atlas on the browser's default path.
  const ctx=w>=2048?c.getContext('2d',{willReadFrequently:true}):c.getContext('2d');
  ctx.fillStyle='#267faa';ctx.fillRect(0,0,w,w/2);
  ctx.scale(w/360,-w/360);ctx.translate(180,-90);
  ctx.strokeStyle='#89dcd9';ctx.lineWidth=.28;ctx.fillStyle='#9ac77f';ctx.lineJoin='round';
  return ctx;
 }
 function preview(){
  const ctx=atlasCanvas(1024),bytes=atob(window.WorldOutline||'');
  delete window.WorldOutline;
  let at=0;
  function read(){
   let n=0,v,s=0;
   do{v=bytes.charCodeAt(at++);n|=(v&127)<<s;s+=7;}while(v>=128);
   return n;
  }
  function delta(){const n=read();return n>>>1^-(n&1);}
  while(at<bytes.length){
   ctx.beginPath();
   for(let paths=read();paths;paths--){
    let x=0,y=0;
    const count=read();
    for(let i=0;i<count;i++){
     x+=delta();y+=delta();
     if(!i)ctx.moveTo(x/8,y/8);else ctx.lineTo(x/8,y/8);
    }
    ctx.closePath();
   }
   ctx.stroke();ctx.fill('evenodd');
  }
  return ctx.canvas;
 }
 // Draw detailed coastlines in bounded slices. Retain the interactive
 // low-res globe until its full texture is complete.
 const coastPaths=[];
 function coast(){
  if(coastReady||coastReading||navigator.onLine===false)return;
  coastReading=true;
  const url='releases/9.36.1/c15/coast.bin';
  async function bytes(){
   if(typeof DecompressionStream==='function'){
    try{
     const r=await fetch(url+'.gz',{priority:'low'});
     if(r.ok&&r.headers.get('Content-Encoding')==='gzip')return r.arrayBuffer();
     if(r.ok&&r.body)return await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }catch{/* A static server may have decoded the gzip wrapper. */}
   }
   const r=await fetch(url,{priority:'low'});
   if(!r.ok)throw Error('C15 outline');
   return r.arrayBuffer();
  }
  bytes().then(buffer=>{
   const decoder=shoreReader(new Uint8Array(buffer));
   const ctx=atlasCanvas(2048),paths=[];
   function step(){
    if(document.hidden){document.addEventListener('visibilitychange',step,{once:true});return;}
    if(window.WorldStream?.cardInputDelay?.()){requestAnimationFrame(step);return}
    const end=performance.now()+1.8;
    try{
     do{
      const ring=decoder.next();
      if(ring===null){
       const next=new THREE.CanvasTexture(ctx.canvas);
       next.wrapS=THREE.RepeatWrapping;
       uniforms.earth.value.dispose();uniforms.earth.value=next;
       for(const entry of paths)coastPaths.push(entry);
       coastReady=true;coastReading=false;
       // Before coastReady, paintPatch can only commit an inset covered
       // entirely by the local survey. It never used these global rings.
       updateView();return;
      }
      if(ring){
       paths.push(ring);
       ctx.stroke(ring.path);ctx.fill(ring.path,'evenodd');
      }
     }while(performance.now()<end);
     requestAnimationFrame(step);
    }catch{coastReading=false;}
   }
   requestAnimationFrame(step);
  }).catch(()=>{coastReading=false;});
 }
 let coastReading=false;
 // A continent can be a single path. Yield inside the ring too, so no
 // camera gesture waits for all its vertices to be decoded.
 function shoreReader(data){
  if(!data.length)throw Error('C15 empty coast');
  let at=0,ring,left=0,paths=0,x=0,y=0;
  function read(){
   let n=0;
   for(let s=0;s<28;s+=7){
    if(at>=data.length)throw Error('C15 truncated coast');
    const v=data[at++];n|=(v&127)<<s;
    if(v<128)return n;
   }
   throw Error('C15 coast delta');
  }
  function delta(){const n=read();return n>>>1^-(n&1);}
  function next(){
   if(!ring){
    if(at===data.length)return null;
    paths=read();
    if(!paths)throw Error('C15 empty polygon');
    ring={path:new Path2D(),west:180,east:-180,north:-90,south:90};
   }
   for(let steps=0;steps<384;steps++){
    const start=!left;
    if(start){
     left=read();x=y=0;
     if(left<3)throw Error('C15 invalid ring');
    }
    x+=delta();y+=delta();
    if(Math.abs(x)>18000||Math.abs(y)>9000)throw Error('C15 coordinate');
    const lng=x*.01,lat=y*.01;
    if(start)ring.path.moveTo(lng,lat);else ring.path.lineTo(lng,lat);
    ring.west=Math.min(ring.west,lng);ring.east=Math.max(ring.east,lng);
    ring.south=Math.min(ring.south,lat);ring.north=Math.max(ring.north,lat);
    if(!--left){
     ring.path.closePath();
     if(!--paths){const done=ring;ring=null;return done;}
    }
   }
  }
  return {next};
 }
 // Re-rasterize only intersecting coast paths into one small, reusable
 // texture. Reproject from geodetic coordinates even during a fast pan.
 let patch,patchFrame=0,coastReady=false;
 // Keep a single set of projected paths. Navigation only changes the
 // transform and texel spacing. Both rasters read the same metre frame.
 let vectors,insetKey='',request='',retry=0;
 // One high resolution elevation inset from the very same landscape
 // tile used to build the regional mesh. Only one byte per sample.
 function reliefInset(tile){
  const u=uniforms.inset;
  if(u.value?.image.data===tile.dem)return;
  const tex=new THREE.DataTexture(tile.dem,tile.width,75,THREE.RedFormat);
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  u.value?.dispose();u.value=tex;
  const dx=1/tile.width;
  // Match WorldLandscape.project's pixel centres, east and north.
  uniforms.insetGrid.value.set(tile.x,tile.y,dx,(tile.margin+1.5)*dx);
 }
 // The two street bands span about 16 or 36 km on either side. Trace
 // nearby features first. Keep whole records, including any segment
 // crossing the view with both ends outside it. Rounded river bends
 // interpolate their source points and remain inside the record bounds.
 const streetReach=60000;
 function tracePaths(tile,axes,local,done,current,reuse){
  const rivers=[{type:5,path:new Path2D()},{type:8,path:new Path2D()}],land=[];
  // Keep the first paths only until promotion. Land shares its existing
  // objects. Bound the extra river segments independently of survey size.
  const saved=local?new Map():null;
  let i=0,partial=false,riverPoints=0;
  function step(){
   if(current&&current!==vectors)return;
   if(window.WorldStream?.cardInputDelay?.()){requestAnimationFrame(step);return}
   const until=performance.now()+1.6;
   while(i<tile.records.length){
    const record=tile.records[i++],type=record.type;
    const river=type===5||type===8;
    if(!river&&type>4)continue;
    // Include a guard for antialiasing and the widest river stroke.
    const edge=streetReach+512;
    if(local&&((record.left-axes.lon)*axes.sx>edge||(record.right-axes.lon)*axes.sx< -edge||
       (record.bottom-axes.lat)*axes.sy>edge||(record.top-axes.lat)*axes.sy< -edge)){
     partial=true;
    }else{
     const group=river?rivers[type===8?1:0].path:null;
     let path=reuse?.get(record);
     if(!path){
      const keep=saved&&saved.size<256&&(!river||(group.addPath&&riverPoints+record.n*8<=16384));
      path=group&&!keep?group:new Path2D();
      WorldLandscape.trace(tile,record,axes,path);
      if(!river)path.closePath();
      if(keep){
       saved.set(record,path);
       if(river)riverPoints+=record.path?.length/2||record.n;
      }
     }
     if(!river)land.push({path,type});
     else if(group!==path)group.addPath(path);
    }
    if(performance.now()>until){requestAnimationFrame(step);return;}
   }
   done({rivers,land,partial},saved);
  }
  requestAnimationFrame(step);
 }
 function linework(view){
  const overview=view.h>.065;
  if(!window.WorldLandscape||!window.WorldRegion||view.h>.125||navigator.onLine===false||
     (overview&&window.WorldStream?.moving)||
     (view.h>=.012&&navigator.connection?.saveData))return;
  const local=overview?'':window.WorldRelief?.area(view,15000)||'';
  const tileKey=Math.floor(view.lat/5)+'/'+Math.floor(wrap(view.lng)/5);
  const key=local+'/'+tileKey;
  if(request||performance.now()<retry)return;
  if(overview&&insetKey===tileKey)return;
  if(vectors?.key===key&&insetKey===tileKey){
   if(!local||vectors.bank)return;
   // Reuse coarse vectors during a failed transfer. Once the actual
   // survey is due again, also recover the coast on the globe layer.
   const due=WorldRelief.missing(view);
   if(!due||due>Date.now())return;
  }
  request=key;
  // The navigation object can move to another patch while we fetch.
  const origin={lat:view.lat,lng:view.lng};
  // Do not request street surveys or valley packs to shade a continent.
  const loadingTile=overview?WorldLandscape.loadTile?.(origin):WorldLandscape.load(origin);
  if(!loadingTile){request='';return;}
  loadingTile.then(tile=>{
   if(!tile){retry=performance.now()+2400;return;}
   reliefInset(tile);insetKey=tileKey;
   if(overview){
    // Relief above a whole province needs only the DEM. Avoid preparing
    // river paths or clipping the continental coastline to a single tile.
    request='';updateView();return;
   }
   const axes=WorldLandscape.frame(tile,origin),sx=axes.sx*1000;
   const bank=window.WorldRelief?.project(origin,sx,deg)?.geometry;
   tracePaths(tile,axes,view.h<=.004,(paths,saved)=>{
    request='';
    const next={key,...paths,bank,origin,sx,x:tile.x,y:tile.y,margin:tile.margin/12};
    // Promote at most once per survey. Keep the last complete texture
    // until the original drawing order can be restored for the larger view.
    if(paths.partial)next.expand=()=>{
     next.expand=null;
     tracePaths(tile,axes,false,all=>{
      Object.assign(next,all);
      updateView();
     },next,saved);
    };
    vectors=next;
    if(patch)patch.span=0;
    updateView();
   });
  }).catch(()=>{retry=performance.now()+2400;request='';}).finally(()=>{if(retry>performance.now())request='';});
 }
 function refine(view){
  const u=uniforms,h=view.h;
  u.cover.value=0;
  if(h>.42)return;
  // Keep the parent coast until finer samples can cover the screen.
  if(h<.000005&&patch?.span===.14&&Math.abs(view.lat-patch.lat)<.05&&Math.abs(wrap(view.lng-patch.lng))<.05){u.cover.value=1;return;}
  linework(view);
  if(!coastReady&&!vectors)return;
  // Choose a patch from the current view, including when a swipe
  // crossed several bands before the pending callback ran.
  const extent=h=>h>.18?32:h>.085?15:h>.042?7:h>.021?3.5:h>.009?1.7:h>.004?.85:h>.0016?.32:.14;
  const span=extent(h);
  if(patch){
   u.cover.value=1-THREE.MathUtils.smoothstep(h,.18,.42);
   if(patch.span===span&&Math.abs(view.lat-patch.lat)<span*.4&&Math.abs(wrap(view.lng-patch.lng))<patch.width*.4)return;
  }
  if(patchFrame)return;
  patchFrame=requestAnimationFrame(function paintPatch(){
   patchFrame=0;
   if(view.h>.42||document.hidden)return;
   if(window.WorldStream?.cardInputDelay?.()){patchFrame=requestAnimationFrame(paintPatch);return}
   const span=extent(view.h);
   const {lng,lat}=view,width=Math.min(180,span/WorldCamera.cosLat(lat));
   // An inset entirely inside one detailed cell needs no world paths.
   // This is the common case when following a street on a phone.
   const covered=vectors&&lat-span>=vectors.y-.5&&lat+span<=vectors.y+5.5&&
     lng-width>=vectors.x-vectors.margin&&lng+width<=vectors.x+5+vectors.margin;
   if(!covered&&!coastReady)return;
   // A jump can finish before the destination survey arrives. Don't
   // promote the old river network when none of it will be drawn.
   let west,shift,reach=0;
   if(vectors&&span<3.5){
    const {x,y,margin,origin,sx}=vectors;
    west=origin.lng+wrap(x+2.5-origin.lng)-2.5-margin;
    shift=lng+wrap(origin.lng-lng)-origin.lng;
    if(lat+span>=y-.5&&lat-span<=y+5.5&&lng+width>=west+shift&&lng-width<=west+shift+5+2*margin){
     reach=Math.max((width+Math.abs(wrap(lng-origin.lng)))*sx,(span+Math.abs(lat-origin.lat))*deg);
    }
   }
   if(vectors?.partial&&reach>streetReach){
    vectors.expand?.();
    return;
   }
   const size=u.coast.value?.image.width||(window.WorldLod?.constrained?768:1024);
   if(!patch){
    const c=document.createElement('canvas');
    c.width=c.height=size;u.coast.value=new THREE.CanvasTexture(c);
   }
   const ctx=u.coast.value.image.getContext('2d');
   ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#267faa';ctx.fillRect(0,0,size,size);
   ctx.scale(size/(2*width),-size/(2*span));ctx.translate(width-lng,-lat-span);
   ctx.fillStyle='#9ac77f';ctx.strokeStyle='#89dcd9';ctx.lineWidth=span*2/size;ctx.lineJoin='round';
   if(!covered)for(const shift of [0,-360,360]){
    if(lng-width>180+shift||lng+width<shift-180)continue;
    ctx.save();ctx.translate(shift,0);
    for(const v of coastPaths)if(v.south<=lat+span&&v.north>=lat-span&&v.west+shift<=lng+width&&v.east+shift>=lng-width){
     ctx.stroke(v.path);ctx.fill(v.path,'evenodd');
    }
    ctx.restore();
   }
   if(reach){
    // No zoom switch between Natural Earth and a local survey. Draw
    // the most precise known boundaries everywhere they intersect.
    const {y,margin,origin,sx}=vectors;
    ctx.save();
    ctx.translate(shift,0);
    // Align the temporary clip, never the projected paths. Two
    // partially covered fills otherwise leave a hairline across land.
    const gridX=v=>Math.round((v+width-lng)*size/(2*width))*2*width/size-width+lng;
    const gridY=v=>lat+span-Math.round((lat+span-v)*size/(2*span))*2*span/size;
    const left=gridX(west),south=gridY(y-.5);
    ctx.beginPath();ctx.rect(left,south,gridX(west+5+2*margin)-left,gridY(y+5.5)-south);ctx.clip();
    ctx.fillStyle='#267faa';ctx.fillRect(west,y-.5,5+2*margin,6);
    ctx.translate(origin.lng,origin.lat);ctx.scale(1/sx,-1/deg);
    WorldRegion.paintGeography(ctx,vectors,0,0,reach,'#9ac77f','#267faa',span*2*deg/size);
    ctx.restore();
   }
   patch={lng,lat,span,width};
   u.coast.value.needsUpdate=true;
   u.rect.value.set(lng*rad,lat*rad,.5/(width*rad),.5/(span*rad));updateView();
  });
 }
 const labels=document.createElement('div');
 labels.className='c6-labels';
 const buttons=[],positions=new WeakMap();
 function position(city){
  let p=positions.get(city);
  const anchored=!!window.WorldTerritory?.ready;
  const shore=window.WorldDistricts?.front(city);
  if(!p||p.anchored!==anchored||p.shore!==shore){
   let origin=anchored?WorldStream.ref(city):city;
   if(anchored&&shore?.[5]){
    const square=WorldTerritory.square(city);
    origin=WorldCamera.absolute({},origin,square.col*184,square.row*92,1);
   }
   const lat=origin.lat*rad;
   p={anchored,shore,origin,cos:Math.cos(lat),sin:Math.sin(lat),lng:origin.lng*rad};
   positions.set(city,p);
  }
  return p;
 }
 let mesh,earth,eye,host,atlas,updateView,focus,source=[],loading='',regionTicket=0;
 function lowTerrain(){
  const src=atob(window.WorldRelief||'');
  delete window.WorldRelief;
  const samples=new Uint8Array(180*90);
  for(let i=0,j=0;i<src.length;i++){
   const k=src.charCodeAt(i);
   if(k>127)j+=k-127;else samples[j++]=2*k;
  }
  const texture=new THREE.DataTexture(samples,180,90,THREE.RedFormat);
  texture.flipY=true;texture.magFilter=texture.minFilter=THREE.LinearFilter;
  return texture;
 }
 // One small intensity atlas of populated locations. No synthetic lights,
 // and no city meshes, downloads or extra draw calls at orbital distance.
 const bulbs=new THREE.DataTexture(new Uint8Array(512*256*4),512,256,THREE.RGBAFormat);
 bulbs.wrapS=bulbs.wrapT=THREE.RepeatWrapping;
 bulbs.magFilter=THREE.LinearFilter;
 bulbs.minFilter=THREE.LinearMipmapLinearFilter;bulbs.generateMipmaps=true;
 bulbs.needsUpdate=true;
 // B holds a coarse biome tint. A holds stationary, mip-filtered grain.
 // Both reuse the settlement texture. Neither is used as a land mask.
 let paletteReady=false;
 function palette(){
  const data=bulbs.image.data;
  for(let i=3;i<data.length;i+=4){
   const h=Math.imul(i+73,0x45d9f3b);
   data[i]=Math.imul(h^(h>>>16),0x45d9f3b)>>>24;
  }
  bulbs.needsUpdate=true;
  fetch('releases/9.36.1/world-palette-c18.bin',{priority:'low'}).then(async response=>{
   if(!response.ok)return;
   const encoded=new Uint8Array(await response.arrayBuffer());
   let length=0;
   for(const v of encoded)length+=1+(v>>4);
   if(length!==512*256)return;
   let i=2;
   for(const v of encoded)for(let n=1+(v>>4);n>0;n--,i+=4)data[i]=(v&15)*17;
   paletteReady=true;bulbs.needsUpdate=true;updateView();
  }).catch(()=>{}); // The base relief and all navigation work offline.
 }
 function climate(lat,lng){
  if(!paletteReady)return null;
  const u=(180+lng)*512/360-.5,v=Math.max(0,Math.min(255,(90+lat)*256/180-.5));
  const x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y;
  const pixels=bulbs.image.data;
  const row=j=>(pixels[4*(j*512+(x&511))+2]*(1-a)+pixels[4*(j*512+((x+1)&511))+2]*a)/255;
  const value=row(y)*(1-b)+row(Math.min(255,y+1))*b;
  return value>0?value:null;
 }
 let mapped=-1,mappedRevision,mappedRoster,missingAt=null;
 function settlementLights(){
  const cities=WorldAtlas.overview;
  const roster=typeof founded!=='undefined'&&founded;
  const revision=window.WorldDistricts?.revision;
  if(!cities||mapped===cities.length&&mappedRevision===revision&&mappedRoster===roster&&
     (missingAt===null||missingAt===WorldAtlas.byId.size))return;
  mapped=cities.length;mappedRevision=revision;mappedRoster=roster;missingAt=null;
  const pixels=bulbs.image.data;
  // The second channel shares the same geographic lookup and texture unit.
  // Decode the static mask once, after the interactive globe has opened.
  if(window.WorldCirrus){
   const data=atob(window.WorldCirrus);
   for(let p=0,j=1;p<data.length;p++){
    const packed=data.charCodeAt(p);
    for(let n=(packed>>4)+1;n>0;n--,j+=4)pixels[j]=(packed&15)*17;
   }
   window.WorldCirrus=null;
  }
  for(let i=0;i<pixels.length;i+=4)pixels[i]=0;
  // The regional catalogue can resolve a new foundation outside the
  // original globe overview. Retry missing positions only when it grows.
  for(const key of roster?roster.keys():cities){
   const city=roster?WorldAtlas.byId.get(key):key;
   if(!city){missingAt=WorldAtlas.byId.size;continue}
   const count=roster?roster.get(key):window.WorldDistricts?.population(city)??city.pop;
   if(!count)continue;
   const i=Math.min(255,Math.max(0,Math.floor((90+city.lat)*256/180)))*512+
    (Math.floor((180+city.lng)*512/360)&511);
   pixels[4*i]=Math.min(255,pixels[4*i]+Math.round(9*Math.sqrt(count)));
  }
  bulbs.needsUpdate=true;
 }
 const uniforms={
  sun:{value:new THREE.Vector3(-.25,.25,.94)},halfSun:{value:new THREE.Vector3(-.125,.125,.984)},lights:{value:bulbs},
  mcLight:WorldCamera.light,horizon:{value:new THREE.Color(0xc9dced)},
  inset:{value:null},insetGrid:{value:new THREE.Vector4()},
  fields:{value:null},fieldOrigin:{value:new THREE.Vector4()},
  earth:{value:new THREE.CanvasTexture(preview())},height:{value:lowTerrain()},stride:{value:2.5},
  axes:{value:new THREE.Vector4()},rect:{value:new THREE.Vector4()},
  coast:{value:null},cover:{value:0},screen:{value:WorldCamera.screen},
  ll:{value:new THREE.Vector3()},alt:{value:1},ratio:{value:1},micro:{value:0}
 };
 uniforms.earth.value.wrapS=THREE.RepeatWrapping;
 uniforms.height.value.needsUpdate=true;
 function init(invalidate,visit){
  updateView=invalidate;focus=visit;
  GameI18n.onChange(invalidate);
  GameI18n.onPlaces?.(invalidate);
  host=$('threeLayer');host.append(labels);
  if(!earth)globe();
  coast();window.addEventListener('online',coast);
  relief();palette();
 }
 function globe(){
  ({scene:earth,camera:eye}=WorldCamera.world());
  mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms,
   depthTest:true,depthWrite:false,toneMapped:false,
   vertexShader:`varying vec2 p;
    void main(){p=position.xy;gl_Position=vec4(p,1.,1.);}`,
   fragmentShader:`varying vec2 p;
    ${WorldCamera.shadeGLSL}
    uniform sampler2D earth,height,coast,fields,lights,inset;
    uniform vec4 insetGrid;
    uniform vec3 horizon;
    uniform vec3 sun,halfSun;
    uniform vec4 fieldOrigin;
    uniform vec4 axes,rect;
    uniform float cover,screen;
    uniform vec3 ll;
    uniform float alt,ratio,stride,micro;
    void main(){
     vec2 q=p*vec2(ratio,1.)*(.5*screen);
     float r2=dot(q,q),k=axes.z+alt-axes.w*q.y,l=alt*(2.*axes.z+alt);
     float det=k*k-(1.+r2)*l;
     float atmosphere=1.-smoothstep(.005,.15,alt);
     float closeAir=1.-smoothstep(.006,.055,alt);
     vec3 sky=mix(vec3(.82,.92,.99),vec3(.47,.73,.92),.5+.5*p.y);
     if(det<=0.||k<=0.){
      // A stable star field, evaluated only on empty space. Soft limb
      // scattering is measured from the projected sphere, not the screen.
      vec2 star=q*63.;
      vec3 seed=fract(floor(star).xyx*vec3(.1031,.103,.0973));
      seed+=dot(seed,seed.yzx+33.33);
      seed=fract((seed.xxy+seed.yzz)*seed.zyx);
      vec2 point=fract(star)-.14-.72*seed.xy;
      float spark=1.-smoothstep(.00016,.0058,dot(point,point));
      float ribbon=max(0.,1.-abs(1.67*q.y-.59*q.x+.42));
      vec3 space=vec3(.009,.015,.057)+vec3(.092,.055,.162)*ribbon*ribbon;
      space+=mix(vec3(.74,.866,1.),vec3(1.,.823,.55),seed.x)*spark*smoothstep(.52,.98,seed.z);
      // A thin cyan limb within a broader scattering lobe. Keep the
      // night side cooler and vary the halo with the same solar vector.
      float halo=exp(7.*min(0.,det));
      vec2 rimRay=axes.xy*q.x+vec2(-axes.y,axes.x)*q.y;
      float sunward=clamp(.5+2.*dot(rimRay,sun.xy),0.,1.);
      float fringe=halo*halo*halo*halo;
      space+=mix(vec3(.047,.094,.355),vec3(.038,.294,.614),sunward)*halo;
      space+=vec3(.31,.61,.85)*fringe*fringe;
      gl_FragColor=mcOutput(mix(mcTint(mix(space,sky,atmosphere)),horizon,closeAir));return;
     }
     float t=l/(k+sqrt(det));
     float back=axes.w*(alt-t)-axes.z*q.y*t;
     vec3 n=vec3(axes.xy*(t*q.x)+vec2(axes.y,-axes.x)*back,1.+axes.z*(alt-t)+axes.w*q.y*t);
     float c=ll.y,s=ll.z;
     float lon=ll.x+atan(n.x,c*n.z-s*n.y);
     float lat=asin(clamp(c*n.y+s*n.z,-1.,1.));
     vec2 uv=vec2(fract(.5+lon/6.2831853),.5+lat/3.14159265);
     vec3 base=texture2D(earth,uv).rgb;
     // Use the very same coastline twice, once at a wider footprint to
     // colour shallow water. Avoid magnifying the planet atlas at city scale.
     vec3 broad=base;
     if(alt>.001)broad=texture2D(earth,uv,2.4).rgb;
     if(cover>0.){
      vec2 local=vec2(mod(lon-rect.x+3.14159265,6.2831853)-3.14159265,lat-rect.y)*rect.zw;
      float blend=1.-smoothstep(.38,.5,max(abs(local.x),abs(local.y)));
      base=mix(base,texture2D(coast,local+.5).rgb,blend*cover);
      if(alt>.001)broad=mix(broad,texture2D(coast,local+.5,3.8).rgb,blend*cover);
     }
     float z=texture2D(height,uv).r;
     vec2 offset=stride*vec2(-.000694,.001388);
     float slope=z-texture2D(height,uv+offset).r;
     float ridge=z-texture2D(height,uv-offset).r;
     if(insetGrid.z>0.&&alt<.125){
      vec2 llDeg=vec2(lon,lat)*57.29578-insetGrid.xy;
      llDeg.x=mod(llDeg.x+180.,360.)-180.;
      vec2 cell=vec2(insetGrid.z,1./75.);
      vec2 pc=llDeg*12.*cell+vec2(insetGrid.w,.1);
      vec2 border=min(pc,1.-pc);
      float blend=smoothstep(.034,.12,min(border.x,border.y))*
                  (1.-smoothstep(.092,.125,alt))*smoothstep(.00035,.002,alt);
      if(blend>0.){
       float peak=texture2D(inset,pc).r;
       vec2 nw=cell*vec2(-1.,1.);
       slope=mix(slope,peak-texture2D(inset,pc+nw).r,blend);
       ridge=mix(ridge,peak-texture2D(inset,pc-nw).r,blend);
       z=mix(z,peak*(3./2.6),blend);
      }
     }
     float orbit=smoothstep(.001,.12,alt);
     float sunDot=dot(n,sun);
     float day=smoothstep(-.123,.163,sunDot);
     vec4 atlas=texture2D(lights,vec2(uv.x,clamp(uv.y,.002,.998)));
     float grain=atlas.a-.5;
     float fine=0.,grain2=0.;
     if(orbit>0.){
      fine=texture2D(lights,uv*5.+vec2(grain*.002,0.)).a-.5;
      if(micro>0.)grain2=micro*(texture2D(lights,uv*31.+vec2(.02,fine*.002)).a-.5);
     }
     float relief=clamp(1.37*slope-.86*ridge,-.33,.29);
     float variation=grain*.084+fine*.088+grain2*.059;
     // RESOLVE/Beck colours, with elevation, relief and treeline mixed in
     // independently. Climate never changes the river or coast geometry.
     float zone=atlas.b>.013?atlas.b:.36;
     float dry=zone+variation*.72;
     vec3 soil=mix(vec3(.075,.35,.245),vec3(.42,.64,.281),smoothstep(.05,.4,dry));
     soil=mix(soil,vec3(.78,.718,.363),smoothstep(.38,.71,dry));
     soil=mix(soil,vec3(.944,.683,.39),smoothstep(.60,.78,dry));
     float bare=smoothstep(.175,.54,z+variation*.58);
     soil=mix(soil,vec3(.51,.463,.397),bare*.92);
     float snow=smoothstep(.42,.74,z+.32*smoothstep(.75,1.38,abs(lat))+variation);
     soil=mix(soil,vec3(.91,.957,1.),max(snow,smoothstep(.83,.99,zone)));
     soil*=1.+variation+max(0.,relief)*1.62;
     soil=mix(soil,vec3(.056,.138,.235),max(0.,-relief)*1.92);
     float land=clamp((43.+255.*(base.g-base.b))/115.,0.,1.);
     // Modulate ocean colour with a low-frequency coastal fringe from
     // the existing mip chain. The precise edge above remains unfiltered.
     float shelf=smoothstep(.51,.87,base.g)*(1.-smoothstep(.10,.48,land));
     float shoal=smoothstep(.001,.003,alt)*smoothstep(.50,.73,broad.g)*(1.-smoothstep(.12,.45,land));
     vec3 water=mix(vec3(.003,.046,.183),vec3(.006,.305,.606),
      clamp(.45+.27*n.y+.40*sunDot+variation,0.,1.));
     water=mix(water,vec3(.005,.63,.733),.77*shoal);
     water=mix(water,vec3(.093,.871,.779),shelf);
     // The half vector is constant across the planet for one draw.
     float reflection=max(0.,dot(n,halfSun));
     water+=vec3(.59,.53,.42)*pow(reflection,51.)*(.76+variation*2.);
     // Bring the globe's daylight palette towards the same linear-RGB
     // coast used by the local relief, before its fine grid is visible.
     float regional=1.-smoothstep(.004,.045,alt);
     water=mix(water,vec3(.071,.353,.553)+vec3(.02,.17,.14)*shoal,.87*regional);
     vec3 meadow=mix(vec3(.42,.62,.33),vec3(.793,.655,.428),smoothstep(.45,.82,dry));
     soil=mix(soil,meadow*(1.+variation+clamp(relief,-.16,.19)),regional*.63*(1.-max(bare,snow)));
     if(regional>0.){
      // Reuse the periodic detail of the light atlas to break up large
      // areas of flat colour at the scale of hills and open water.
      float hill=texture2D(lights,uv*173.+vec2(.01*grain2,.01*fine)).a-.5;
      float fleck=texture2D(lights,uv*811.+vec2(.036*hill,.008)).a-.5;
      float tone=regional*(hill*.29+fleck*.13);
      soil*=1.+tone;
      water*=1.+tone*.47;
     }
     vec3 color=mix(water,soil,land);
     if(orbit>0.){
      // Resolve dense centres inside the existing light footprint and
      // leave a cooler, wider halo. Never add points on unpopulated land.
      float glow=atlas.r;
      float core=glow*clamp(1.3*glow+.32*fine-.18,0.,1.);
      float veil=atlas.g;
      float wisp=fine*.51+grain*.37+grain2*.32;
      float vapor=smoothstep(.089,.875,veil*.83+wisp)*smoothstep(.012,.235,veil);
      vec3 cloud=mix(vec3(.43,.58,.735),vec3(1.,1.,.984),clamp(.67+2.36*wisp+.25*sunDot,0.,1.));
      color*=1.-.25*orbit*veil;
      color=mix(color,cloud,orbit*(.26*veil+.72*vapor));
      vec3 night=color*vec3(.082,.154,.285)+vec3(.006,.019,.063);
      night+=(glow*vec3(.614,.252,.038)+core*vec3(1.17,.941,.496))*(1.-.46*veil);
      float twilight=1.-smoothstep(.0,.175,abs(sunDot));
      color=mix(color,mix(night,color,day),orbit);
      color+=orbit*twilight*mix(vec3(.125,.053,.172),vec3(.412,.168,.034),day);
     }
     // The first frames can arrive before the geographic tile. Keep
     // the same world-anchored fields through this interval, on land only.
     if(fieldOrigin.z>0.){
      vec2 xy=fieldOrigin.xy+vec2(n.x/max(.0008,c),-n.y)*(57.29578*fieldOrigin.z);
      vec2 farm=mat2(.96,.28,-.28,.96)*xy;
      vec3 crop=texture2D(fields,farm).rgb;
      float amount=.58*land*(1.-smoothstep(.0008,.003,alt));
      color=mix(color,crop,amount);
     }
     float rim=1.-min(1.,sqrt(det/(1.+r2)));
     color*=.944+.106*max(0.,sunDot);
     color+=vec3(.018,.125,.253)*orbit*rim*rim;
     float local=1.-smoothstep(.001,.08,alt);
     vec3 air=mix(mix(vec3(.124,.348,.852),vec3(.49,.893,1.),day),sky,local);
     float haze=mix(rim*rim*rim*(.54+.46*day),smoothstep(1.7,7.8,t/alt),local);
     gl_FragColor=mcOutput(mix(mcTint(mix(color,air,haze)),horizon,closeAir*haze));
    }`}));
  mesh.onBeforeRender=()=>{
   if(earth.fog&&uniforms.alt.value<.055)earth.fog.color.getRGB(uniforms.horizon.value,THREE.SRGBColorSpace);
  };
  mesh.name='earth';mesh.frustumCulled=false;mesh.renderOrder=990;earth.add(mesh);
 }
 async function elevations(){
  const url='releases/9.36.1/world-height';
  if(typeof DecompressionStream==='function'){
   try{
    const reply=await fetch(url+'-c10.bin.gz',{priority:'low'});
    if(reply.ok){
     let data=await reply.arrayBuffer();
     if(new Uint8Array(data)[0]===31&&data.byteLength!==1440*720)
      data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
     if(data.byteLength===1440*720)return data;
    }
   }catch{/* Old browsers or a partial deployment can still use the raw tiles. */}
  }
  return (await fetch(url+'.bin',{priority:'low'})).arrayBuffer();
 }
 function relief(){
  elevations().then(buf=>{
   if(buf.byteLength!==1440*720)return;
   const t=new THREE.DataTexture(new Uint8Array(buf),1440,720,THREE.RedFormat);
   t.flipY=true;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;
   uniforms.stride.value=1;uniforms.height.value.dispose();uniforms.height.value=t;updateView();
  }).catch(()=>{});
 }
 function anchor(view,next,qx,qy){
  const hit=WorldCamera.point(view,qx,qy);
  const old=view.h;view.h=next;
  WorldCamera.pin(view,hit,qx,qy);
  view.h=old;
 }
 function reset(){atlas=null;loading='';clearTimeout(regionTicket);}
 function cities(view){
  const {lat,lng,h}=view,aspect=uniforms.ratio.value;
  const dy=Math.max(.052,Math.min(180,h*65*Math.max(1,aspect))),dx=Math.max(.07,Math.min(179.99,dy/Math.max(.02,Math.cos(lat*rad))));
  if(!atlas||Math.abs(lat-atlas.lat)>dy*.28||Math.abs(wrap(lng-atlas.lng))>dx*.28||h/atlas.h<.58||h/atlas.h>1.3){
   atlas={lat,lng,h};
   const w=Math.min(179.999,dx*1.6);
   source=h>.13?WorldAtlas.overview.filter(c=>Math.abs(c.lat-lat)<dy*1.6&&Math.abs(wrap(c.lng-lng))<=w).slice(0,380):
    WorldAtlas.visible({getSouth:()=>lat-dy*1.6,getNorth:()=>lat+dy*1.6,getWest:()=>lng-w,getEast:()=>lng+w},380);
  }
  if(h<.13&&navigator.onLine!==false){
   const key=Math.floor(lat*2)+':'+Math.floor(lng*2);
   if(loading!==key){
    loading=key;clearTimeout(regionTicket);
    regionTicket=setTimeout(()=>{
     WorldAtlas.loadRegion({lat,lng},true).then(()=>{atlas=null;updateView();}).catch(()=>{loading='';});
    },180);
   }
  }
  return source;
 }
 function update(view,r,batch=null,local=null){
  const {lat,lng,h}=view;
  const w=r.domElement.clientWidth||innerWidth,b=r.domElement.clientHeight||innerHeight;
  uniforms.ratio.value=w/b;uniforms.alt.value=h;uniforms.ll.value.set(lng*rad,Math.cos(lat*rad),Math.sin(lat*rad));
  const sa=Math.sin(view.azimuth),ca=Math.cos(view.azimuth),ce=Math.sin(view.elevation),se=Math.cos(view.elevation);
  uniforms.axes.value.set(ca,sa,ce,se);
  // Projected footprint of the 31x micrograin at the centre of the frame.
  // Fade to the mip average when even the nearest four texels fit in
  // a pixel. This uniform drops a full-screen fetch on phone globes.
  const texels=h*WorldCamera.screen*(31*512/(2*pi))/Math.max(1,r.domElement.height);
  uniforms.micro.value=Math.max(0,Math.min(1,2-.5*texels));
  WorldCamera.pose(view,w/b,local);
  if(!updateView)return [];
  if(h>.001){
   settlementLights();
   window.CityLight?.sunVector?.(view,uniforms.sun.value);
   const half=uniforms.halfSun.value.copy(uniforms.sun.value);
   half.z+=1.02;half.normalize();
  }
  const visible=cities(view);
  refine(view);
  const fields=uniforms.fieldOrigin.value;
  if(h<.003&&window.WorldLandscape&&!window.WorldRelief?.area(view)){
   uniforms.fields.value=WorldLandscape.cropTexture();
   fields.set((lng*25)%25,(-lat*25)%25,25,0);
  }else fields.z=0;
  // The relief and settlements are children of this globe. Keep the parent
  // surface resident while refining geography, including under street meshes.
  WorldRegion.update(view,r,visible,updateView,batch);
  // r152 binds the program and uploads textures before checking drawRange.
  // Skip the material while opaque relief covers the whole viewport. Keep
  // the same mesh and its textures ready for the next tilt or zoom.
  mesh.material.visible=!WorldRegion.covered;
  mesh.geometry.setDrawRange(0,mesh.material.visible?Infinity:0);
  const c=uniforms.ll.value.y,s=uniforms.ll.value.z,placed=[],lngRad=lng*rad;
  // Labels are DOM overlays, not part of a captured photograph. Clear
  // the pick list as well while composing a shot.
  const shooting=window.WorldStream?.shooting;
  for(const city of visible){
   if(shooting)break;
   const windowRow=batch?.get(city);
   if(windowRow?.hideLabel||windowRow?.distance<9000)continue;
   // Project every anchor in the same spherical frame, even when
   // its individual street geometry has not been requested yet.
   const p=position(city),d=p.lng-lngRad;
   const v=p.cos*Math.cos(d),z=c*v+s*p.sin,east=p.cos*Math.sin(d),north=c*p.sin-s*v;
   const back=sa*east-ca*north;
   if(z+h*(se*back+ce*z)<=1)continue;
   const radiusAt=1+WorldRegion.elevationAt(p.origin)/6378137;
   const rise=z*radiusAt-1,depth=h-se*back*radiusAt-ce*rise;
   if(depth<=h*.012)continue;
   const scale=b/(depth*WorldCamera.screen);
   const x=w*.5+(ca*east+sa*north)*radiusAt*scale;
   let y=b*.5-(se*rise-ce*back*radiusAt)*scale;
   // The dot must stay on the projected square at every bearing.
   // Lifting the whole marker by the building footprint put it offshore.
   let opacity=1;
   if(h<.0012&&window.WorldStream){
    const f=WorldStream.ref(city);
    opacity=THREE.MathUtils.smoothstep(h/(rad*f.unit),9000,15500);
    if(!opacity)continue;
   }
   // Keep the bottom action and side controls clear of city names.
   if(y>b-163&&Math.abs(x-.5*w)<128)continue;
   if(x<22||x>w-22||y<105||y>b-106||(y>b*.48&&y<b*.69&&x>w-92))continue;
   const name=GameI18n.city(city),radius=Math.min(82,15+name.length*3.8);
   if(Math.abs(y-b*.5)<46&&x-radius<68)continue;
   const left=Math.max(radius,Math.min(w-radius,x));
   if(placed.some(p=>Math.abs(p.y-(y-12))<50&&Math.abs(p.x-left)<p.radius+radius+7))continue;
   placed.push({city,x:left,y:y-12,dot:Math.round(x-left),radius,name,opacity});
   if(placed.length>=Math.min(26,Math.ceil(w*b/36000)))break;
  }
  // Keep the existing DOM node for each city that stays visible.
  // An incoming label should not force every other name to be laid out.
  const spare=[];
  for(const node of buttons){
   const hit=placed.find(p=>p.city===node.place);
   if(hit)hit.node=node;else spare.push(node);
  }
  for(const hit of placed){
   let node=hit.node||spare.pop();
   if(!node){
    node=document.createElement('button');node.type='button';node.dir='auto';node.dataset.i18nSkip='';
    node.addEventListener('pointerdown',()=>{
     if(window.WorldArchitecture&&node.place&&WorldLod.speculative())void WorldLod.load(node.place,true);
    },{passive:true});
    node.onclick=()=>focus(node.dataset.city);
    labels.append(node);buttons.push(node);
   }
   if(node.place!==hit.city){node.place=hit.city;node.dataset.city=hit.city.id;}
   if(node.nameText!==hit.name)node.textContent=node.nameText=hit.name;
   if(node.hidden)node.hidden=false;
   if(node.dot!==hit.dot){node.dot=hit.dot;node.style.setProperty('--pin',hit.dot+'px');}
   if(node.alpha!==hit.opacity){node.alpha=hit.opacity;node.style.opacity=hit.opacity;}
   const left=Math.round(hit.x),top=Math.round(hit.y);
   if(node.left!==left||node.top!==top){
    node.left=left;node.top=top;
    node.style.transform='translate('+left+'px,'+top+'px) translate(-50%,-50%)';
   }
  }
  for(const node of spare)if(!node.hidden)node.hidden=true;
  return placed;
 }
 let opening;
 // Use one WebGL context and one camera state from the first gesture
 // onward. The full application takes ownership after its scripts arrive.
 function open(){
  const host=document.getElementById('threeLayer');
  if(!host)return;
  let r;
  try{
   r=new THREE.WebGLRenderer({antialias:true,alpha:false});
   const el=r.domElement,view=WorldCamera.navigation;
   const points=new Map();
   let frame=0;
   const refresh=()=>{frame=0;update(view,r);r.render(earth,eye);};
   function resize(){
    r.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,1.5));
    if(!frame)frame=requestAnimationFrame(refresh);
   }
   function gesture(e){
    if(e.type==='pointerdown'){points.set(e.pointerId,e);el.setPointerCapture(e.pointerId);return;}
    const last=points.get(e.pointerId);
    if(e.type!=='pointermove'){points.delete(e.pointerId);return;}
    if(!last)return;
    const other=points.size>1&&Array.from(points.values()).find(p=>p.pointerId!==e.pointerId);
    if(other){
     const gap=p=>Math.max(1,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
     const angle=p=>Math.atan2(p.clientY-other.clientY,p.clientX-other.clientX);
     const mid=p=>[(p.clientX+other.clientX-innerWidth)*.5/innerHeight,(innerHeight-p.clientY-other.clientY)*.5/innerHeight];
     const hit=WorldCamera.point(view,...mid(last));
     view.h=WorldCamera.zoom(view.h,gap(e)/gap(last));
     view.azimuth+=angle(e)-angle(last);
     view.elevation=Math.max(.22,Math.min(1.55,view.elevation-(e.clientY-last.clientY)*.002));
     WorldCamera.pin(view,hit,...mid(e));
    }else WorldCamera.pan(view,e.clientX-last.clientX,e.clientY-last.clientY,innerHeight);
    points.set(e.pointerId,e);
    if(!frame)frame=requestAnimationFrame(refresh);
   }
   const events=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'];
   el.style.touchAction='none';host.append(el);
   host.classList.add('active');host.style.opacity=1;
   r.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,1.5));
   globe();refresh();
   for(const name of events)el.addEventListener(name,gesture);
   window.addEventListener('resize',resize);
   opening=()=>{
    if(frame)cancelAnimationFrame(frame);
    for(const name of events)el.removeEventListener(name,gesture);
    window.removeEventListener('resize',resize);
    opening=null;
    return {renderer:r,points};
   };
  }catch{
   r?.domElement.remove();r?.dispose();host.classList.remove('active');host.style.opacity=0;
  }
 }
 window.WorldSurface={climate,get coastReady(){return coastReady},get refining(){return !!(request||patchFrame||(vectors?.partial&&!vectors.expand));},
  take:()=>opening?.(),init,update,wrap,anchor,reset,cities,get candidates(){return source},refresh(){atlas=null;}};
 if(document.currentScript?.hasAttribute('data-first-globe'))open();
})();
