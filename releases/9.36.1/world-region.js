/* Moving regional terrain, shared by every settlement and both sides of a
   border. Keep the last tile while its neighbour is being prepared. */
(function(){
 'use strict';
 const R=6378137,deg=R*Math.PI/180;
 const limit=9500;
 let scene,eye,terrain,towns,material,matrix,tint,center,pending;
 const delta=x=>WorldSurface.wrap(x);
 function init(){
  scene=new THREE.Group();scene.name='terrain-tiles';
  const world=WorldCamera.world();
  eye=world.camera;world.scene.add(scene);
  material=new THREE.MeshBasicMaterial({fog:false,toneMapped:false});
  material.onBeforeCompile=shader=>{
   shader.uniforms.mcSky=WorldCamera.light;
   shader.fragmentShader='uniform vec3 mcSky;\n'+shader.fragmentShader
    .replace('#include <output_fragment>',`outgoingLight*=1.-mcSky.y*vec3(.78,.74,.60);
     outgoingLight+=vec3(.11,.062,.025)*mcSky.y*smoothstep(.15,.42,diffuseColor.r);
     #include <output_fragment>`);
  };
  towns=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,limit);
  towns.frustumCulled=false;matrix=new THREE.Matrix4();tint=new THREE.Color();
  scene.add(towns);
 }
 const radius=49000;
 let active=false,worker,received=0;
 function paintBanks(c,bank,x,z,extent,dry,water){
  if(!bank)return;
  const left=bank.x-x,top=bank.z-z,sx=bank.w/32768,sz=bank.h/32768;
  if(left>extent||top>extent||left+bank.w< -extent||top+bank.h< -extent)return;
  // A clipped sea often shares an edge with the survey rectangle. A
  // separate dry fill there leaves a false green seam after antialiasing.
  // The worker, WebView fallback and globe all rasterise the same rings.
  function path(rings,shore=false){
   c.beginPath();
   for(const {xy,x0,x1,y0,y1} of rings){
    if(left+x0*sx>extent||top+y0*sz>extent||left+x1*sx< -extent||top+y1*sz< -extent)continue;
    c.moveTo(left+xy[0]*sx,top+xy[1]*sz);
    if(!shore){
     for(let j=2;j<xy.length;j+=2)c.lineTo(left+xy[j]*sx,top+xy[j+1]*sz);
     c.closePath();
    }else{
     // The rectangle that trims the survey is never a wave or beach.
     // Skip only its shared edges, including the closing segment.
     for(let j=2;j<=xy.length;j+=2){
      const k=j===xy.length?0:j,a=xy[k],b=xy[k+1];
      if((a===xy[j-2]&&(a===0||a===32768))||(b===xy[j-1]&&(b===0||b===32768)))
       c.moveTo(left+a*sx,top+b*sz);
      else c.lineTo(left+a*sx,top+b*sz);
     }
    }
   }
  }
  c.save();
  path(bank.rings);c.rect(left,top,bank.w,bank.h);
  c.fillStyle=dry;c.fill('evenodd');
  const q=bank.quay;
  if(q&&extent<800*bank.scale){
   // The dry margin between the surveyed sand and the street belongs
   // to the promenade. Paint it before sand and water, never across them.
   const half=q.width/2,edge=-q.depth/2;
   c.save();c.translate(q.x-x,q.z-z);c.scale(q.sx,q.sz);c.rotate(q.turn);
   c.fillStyle=q.apron>1?'#ff7e1d':'#ffbc63';c.fillRect(-half,edge-q.apron,q.width,q.apron+.02);
   c.fillStyle='#ffab48';c.fillRect(-half,edge-.07,q.width,.06);
   c.restore();
  }
  if(bank.beach?.length){
   path(bank.beach);c.fillStyle='#ffbf66';c.fill('evenodd');
   // A narrow strip of wet sand only inside mapped beaches. Never tint
   // harbours or overwrite land on the opposite bank of a canal.
   if(bank.scale&&extent<5500*bank.scale){
    c.save();c.clip('evenodd');path(bank.rings,true);
    c.strokeStyle='#e99c4a';c.lineWidth=2.2*bank.scale;c.stroke();
    if(bank.walk&&extent<800*bank.scale){
     // A warm red channel encodes the timber, preventing the field
     // shader from projecting green pastures across the promenade.
     const metre=bank.scale;
     function deck(pts){
      c.moveTo(left+pts[0]*sx,top+pts[1]*sz);
      for(let j=2;j<pts.length;j+=2)c.lineTo(left+pts[j]*sx,top+pts[j+1]*sz);
     }
     c.lineCap=c.lineJoin='round';
     c.beginPath();deck(bank.walk);
     c.strokeStyle='#ff5001';c.lineWidth=.55*metre;c.stroke();
     c.strokeStyle='#ff7e1d';c.lineWidth=.43*metre;c.stroke();
     c.beginPath();
     for(const link of bank.walkways||[])deck(link);
     c.strokeStyle='#ff5201';c.lineWidth=.21*metre;c.stroke();
     c.strokeStyle='#ff7516';c.lineWidth=.16*metre;c.stroke();
     if(extent<24*metre&&c.setLineDash){
      // A subpixel dash pattern would flicker on distant stretches.
      c.beginPath();deck(bank.walk);
      c.lineCap='butt';c.setLineDash([.018*metre,.105*metre]);
      c.strokeStyle='#ff5505';c.lineWidth=.435*metre;c.stroke();
     }
    }
    c.restore();
   }
  }
  path(bank.rings);
  c.fillStyle=water;c.fill('evenodd');
  // Seaward strokes only. The line remains fixed in geographic metres.
  if(bank.scale&&extent<5500*bank.scale){
   c.clip('evenodd');path(bank.rings,true);
   const met=bank.scale,close=extent<240*met;
   const layers=close?
    [[22,'#57b4d2'],[16,'#58bdd7'],[11,'#57c6df'],[7,'#5bcfe4'],[3.8,'#66d8eb'],[1.4,'#77e1f3'],[.46,'#ddf5ff']]:
    [[16,'#58bdd7'],[7,'#5bcfe4'],[2,'#77e1f3']];
   for(const [m,tint] of layers){
    c.strokeStyle=tint;c.lineWidth=m*met;c.stroke();
   }
  }
  c.restore();
 }
 // One draw order, centreline and width for every scale. The surface
 // caches Path2Ds, the worker receives serialisable local XY coordinates.
 function paintGeography(c,atlas,x,z,extent,color,water,pixel=0){
  function line(a){
   c.beginPath();c.moveTo(a[0]-x,a[1]-z);
   for(let i=2;i<a.length;i+=2)c.lineTo(a[i]-x,a[i+1]-z);
  }
  for(const {type,xy,path} of atlas.land){
   c.fillStyle=type===1||type===4?color:water;
   if(path)c.fill(path,'evenodd');
   else{line(xy);c.fill('evenodd');}
  }
  c.lineCap=c.lineJoin='round';
  c.strokeStyle=water;
  for(const {type,xy,path} of atlas.rivers){
   const width=type===8?352:172;
   // Do not inflate narrow rivers into wide stripes at low resolution.
   c.lineWidth=Math.max(pixel,width);
   c.globalAlpha=pixel>width?width/pixel:1;
   if(path)c.stroke(path);
   else{line(xy);c.stroke();}
  }
  c.globalAlpha=1;
  paintBanks(c,atlas.bank||atlas.patch?.geometry,x,z,extent,color,water);
 }
 function paint(canvas,origin,atlas,lens){
  const c=canvas.getContext('2d');
  const x=lens?.x||0,z=lens?.z||0,extent=lens?.half||radius,mid=lens?128:512;
  c.setTransform(mid/extent,0,0,mid/extent,mid,mid);
  c.fillStyle='#57aecd';c.fillRect(-extent,-extent,2*extent,2*extent);
  // A tile refresh must not recolour the whole landscape on either
  // side of a latitude threshold. The field shader handles latitude.
  paintGeography(c,atlas,x,z,extent,'#91b86b','#57aecd',extent/mid);
 }
 // One reusable 256² detail map made from the same clipped vectors. Test
 // for nearby banks in the worker. Inland views cost no additional upload.
 function nearBank(atlas,{x,z,half}){
  if(atlas.bank){
   const b=atlas.bank,sx=b.w/32768,sz=b.h/32768;
   for(const shapes of [b.rings,b.beach||[]])for(const {x0,y0,x1,y1} of shapes)
    if(b.x+x0*sx<=x+half&&b.z+y0*sz<=z+half&&b.x+x1*sx>=x-half&&b.z+y1*sz>=z-half)return true;
  }
  for(const paths of [atlas.rivers,atlas.land])for(const {xy,type} of paths){
   const radius=half*Math.SQRT2+180+(type===8?176:type===5?86:0);
   for(let j=2;j<xy.length;j+=2){
    const a=xy[j-2]-x,b=xy[j-1]-z,dx=xy[j]-xy[j-2],dz=xy[j+1]-xy[j-1];
    const t=Math.max(0,Math.min(1,-(a*dx+b*dz)/(dx*dx+dz*dz||1)));
    if((a+t*dx)**2+(b+t*dz)**2<radius*radius)return true;
   }
  }
  return false;
 }
 if(typeof document==='undefined'){
  let source,small;
  self.onmessage=({data})=>{
   const lens=data.lens;
   if(!lens)source=data;
   else if(!nearBank(source,lens)){self.postMessage(null);return;}
   const n=lens?256:1024;
   const canvas=lens?(small??=new OffscreenCanvas(256,256)):new OffscreenCanvas(n,n);
   paint(canvas,source.origin,source,lens);
   const pixels=canvas.getContext('2d').getImageData(0,0,n,n).data;
   if(!lens)canvas.width=1;
   // The small, fixed coastal apron retains the shoreline outside a
   // street-scale lens, particularly when looking out to sea at low tilt.
   if(!lens&&source.bank?.frontage){
    small??=new OffscreenCanvas(256,256);
    paint(small,source.origin,source,source.bank.frontage);
    const coast=small.getContext('2d').getImageData(0,0,256,256).data;
    self.postMessage({pixels,coast},[pixels.buffer,coast.buffer]);
   }else self.postMessage(pixels,[pixels.buffer]);
  };
  return;
 }
 // This file is also its own worker. Reuse the page's full revision
 // so both paths read the same schema after a release or a rollback.
 const workerScript=document.currentScript?.src||'releases/9.36.1/world-region.js?v=c17.1';
 let lens,refining=false;
 function bankDetail(u,v,east,range,refresh,fields){
  const grid=fields.mcBankGrid.value;
  grid.z=0;
  const b=center.atlas.patch?.geometry?.frontage;
  if(b){
   const k=.5/b.half;
   fields.mcBayGrid.value.set(.5+(u-b.x)*k,.5-(v-b.z)*k,k*center.sx/east,-k);
  }
  if(range>6800)return;
  // Anchor the grid to the atlas, with hysteresis for a reversing pinch.
  const half=lens?.half,dx=u-lens?.x,dz=v-lens?.z;
  const offset=Math.max(Math.abs(dx),Math.abs(dz));
  if(lens?.painted&&offset<half){
   grid.set(.5+dx/(2*half),.5-dz/(2*half),center.sx/east/(2*half),-1/(2*half));
  }
  // A previous tile at up to eight times the camera range turned
  // a complete footbridge into a single texel after a rapid pinch.
  // Keep the 256px allocation. Only the moving shoreline needs this LOD.
  if(pending||refining)return;
  const close=b&&range<160&&Math.max(Math.abs(u-b.x),Math.abs(v-b.z))<b.half;
  // Reuse the same 256px tile. At street scale keep the beach in the
  // sharper central part of the footprint even on a reversing pinch.
  const span=range*(close ? .64 : .91);
  if(offset<half*.35&&span<half*1.16&&span>half*.37)return;
  const size=Math.min(8192,2**Math.ceil(Math.log2(Math.max(close?1:4,span))));
  const snap=size/(close?4:2);
  const next={x:Math.round(u/snap)*snap,z:Math.round(v/snap)*snap,half:size};
  if(half===size&&lens.x===next.x&&lens.z===next.z)return;
  if(!worker){
   // Older WebViews may not have OffscreenCanvas. Use one small cached
   // canvas only near a shoreline, at most once per crossed cell.
   const atlas=center.atlas;
   if(!nearBank({...atlas,bank:atlas.patch?.geometry},next)){lens=next;return;}
   const canvas=fields.mcBanks.value?.image||document.createElement('canvas');
   if(canvas.width!==256||canvas.height!==256)canvas.width=canvas.height=256;
   paint(canvas,center,atlas,next);
   const tex=fields.mcBanks.value??=new THREE.CanvasTexture(canvas);
   tex.image=canvas;tex.colorSpace=THREE.SRGBColorSpace;tex.needsUpdate=true;
   next.painted=true;lens=next;refresh();return;
  }
  refining=true;
  worker.onmessage=({data})=>{
   refining=false;
   lens=next;
   if(data){
    if(fields.mcBanks.value?.isCanvasTexture){
     fields.mcBanks.value.dispose();fields.mcBanks.value=null;
    }
    const map=fields.mcBanks.value??=new THREE.DataTexture(null,256,256);
    map.image.data=new Uint8Array(data.buffer);
    map.colorSpace=THREE.SRGBColorSpace;
    map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    map.flipY=true;map.needsUpdate=true;next.painted=true;
   }
   refresh();
  };
  worker.onerror=worker.onmessageerror=()=>{
   refining=false;worker.terminate();worker=null;
   fields.mcBanks.value?.dispose();fields.mcBanks.value=null;lens=null;refresh();
  };
  worker.postMessage({lens:next});
 }
 async function texture(origin,atlas){
  if(window.OffscreenCanvas&&window.Worker){
   try{
    if(!worker)worker=new Worker(workerScript);
    const data=await new Promise((resolve,reject)=>{
     worker.onmessage=e=>resolve(e.data);worker.onerror=worker.onmessageerror=reject;
     worker.postMessage({origin,land:atlas.land,rivers:atlas.rivers,bank:atlas.patch?.geometry});
    });
    if(data.coast){
     const bay=new THREE.DataTexture(new Uint8Array(data.coast.buffer),256,256);
     bay.flipY=true;atlas.bay=bay;
    }
    const map=new THREE.DataTexture(new Uint8Array((data.pixels||data).buffer),1024,1024);
    map.flipY=map.generateMipmaps=map.needsUpdate=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    return map;
   }catch{
    worker?.terminate();worker=null;
    const fields=terrain?.material.userData.fields;
    if(fields){fields.mcBanks.value?.dispose();fields.mcBanks.value=null;}
   }
  }
  const canvas=document.createElement('canvas');
  const apron=atlas.patch?.geometry?.frontage;
  if(apron){
   const bay=document.createElement('canvas');
   bay.width=bay.height=256;
   paint(bay,origin,atlas,apron);
   atlas.bay=new THREE.CanvasTexture(bay);
  }
  canvas.width=canvas.height=1024;
  paint(canvas,origin,atlas);return new THREE.CanvasTexture(canvas);
 }
 // A single parcel grid. The other three rows add only small variations
 // in the grass, at fixed geographical spacings. Mipmaps filter them out
 // when they are smaller than a pixel. No zoom-dependent grid or seed.
 // The 24/25, 7/25 rotation repeats after 25 periods on either axis.
 function fieldFrame(view,out,dx=1/(deg*WorldCamera.cosLat(view.lat)),dz=1/deg){
  const a=out.elements;
  for(let i=0,k=25;i<16;i+=4,k*=64){
   a[i]=(view.lng*k)%25;a[i+1]=(-view.lat*k)%25;
   a[i+2]=dx*k;a[i+3]=dz*k;
  }
  return out;
 }
 const fieldShader=`
  uniform mat4 mcGrid;
  uniform sampler2D mcParcels,mcGrain;
  uniform float mcDry;
  vec2 mcUV(vec4 grid,vec2 pos){
   return mat2(.96,.28,-.28,.96)*(grid.xy+pos*grid.zw);
  }
  vec4 mcFieldCover(vec2 pos,vec2 uv,vec3 slope){
   vec3 plot=texture2D(mcParcels,uv+.024*slope.xy).rgb;
   vec3 grass=texture2D(mcGrain,mcUV(mcGrid[1],pos)).rgb-.5;
   vec3 turf=texture2D(mcGrain,mcUV(mcGrid[2],pos)).rgb-.5;
   vec3 fine=texture2D(mcGrain,mcUV(mcGrid[3],pos)).rgb-.5;
   float shade=dot(slope,vec3(.39,.21,.08))+dot(grass+turf+fine,vec3(.26,.17,.10));
   float pasture=smoothstep(-.23,.22,slope.y+.38*slope.x);
   float hollow=smoothstep(.12,.35,slope.x-.48*grass.g+.47*turf.b);
   // Cool pockets of foliage break up the warm, open side of a field.
   // The fine layers are mip filtered at the same geographical scale.
   vec3 meadow=mix(vec3(.077,.234,.071),vec3(.55,.321,.115),mcDry);
   vec3 field=plot*plot*vec3(.86+mcDry*.42,.97,1.10);
   vec3 turfColour=mix(meadow,field,(.31+.51*pasture)*(1.-.84*mcDry));
   vec3 copse=mix(vec3(.014,.092,.057),vec3(.22,.164,.065),mcDry);
   turfColour=mix(turfColour,copse,hollow*.91);
   float leaf=smoothstep(-.19,.22,grass.b+turf.r*.56+fine.r*.46);
   turfColour*=1.+shade*.67+(leaf-.5)*(.14+.42*hollow);
   return vec4(turfColour,shade);
  }
  vec4 mcFieldTone(vec2 pos){
   vec2 uv=mcUV(mcGrid[0],pos);
   return mcFieldCover(pos,uv,texture2D(mcGrain,uv).rgb-.5);
  }
 `;
 let grain;
 function fieldUniforms(frame){
  grain??=variation();
  return {mcGrid:{value:fieldFrame(frame,new THREE.Matrix4(),frame.east,frame.unit)},
          mcDry:{value:1-THREE.MathUtils.smoothstep(Math.abs(frame.lat),19,48)},
          mcGrain:{value:grain},mcParcels:{value:WorldLandscape.cropTexture()}};
 }
 // Low-frequency variation, reused for field edges and water.
 // Bake once, rather than evaluating procedural noise for every screen pixel.
 function variation(){
  // Periodic cell edges in the old, unused alpha channel. One shared
  // 64² tile, mip-filtered by the GPU. No cellular search per pixel.
  const n=64,data=new Uint8Array(n*n*4);
  for(let i=0;i<data.length;i+=4){
   const h=Math.imul(i+37,0x45d9f3b);
   const v=Math.imul(h^(h>>>16),0x45d9f3b);
   data[i]=v>>>24;data[i+1]=v>>>16;data[i+2]=v>>>8;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   let first=8,second=8;
   for(let j=(y>>3)-1;j<=(y>>3)+1;j++)for(let i=(x>>3)-1;i<=(x>>3)+1;i++){
    const seed=4*((j&7)*8+(i&7));
    const dx=x/8-i-.19-data[seed]/416,dy=y/8-j-.19-data[seed+1]/416;
    const d=dx*dx+dy*dy;
    if(d<first){second=first;first=d;}
    else if(d<second)second=d;
   }
   data[(y*n+x)*4+3]=255*Math.max(0,1-5.7*(second-first));
  }
  const map=new THREE.DataTexture(data,n,n);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
 }
 // The same mesh carries the relief from the horizon to the street.
 // Concentrate samples near the ground target, independently of zoom.
 // Each point keeps its atlas UV. Reuse buffers on an origin change.
 // Assign one immutable grade per reserved rectangle, including its future
 // sectors. The aprons are in geographic metres, never in screen pixels.
 // The camera only chooses which samples are needed and the floating datum.
 function foundations(origin,atlas,u,v){
  const sx=deg*WorldCamera.cosLat(origin.lat),pads=[];
  if(!window.WorldStream||!window.WorldTerritory?.ready)return pads;
  for(const city of WorldSurface.candidates||[]){
   const f=WorldStream.ref(city),dx=delta(f.lng-origin.lng)*sx,dz=(origin.lat-f.lat)*deg;
   if(Math.abs(dx-u)>3600||Math.abs(dz-v)>3600)continue;
   const shift=WorldDistricts.shift(city),unit=WorldCamera.parcelMetres(f);
   const aspect=sx/(deg*WorldCamera.cosLat(f.lat)),c=f.c??1,s=f.s||0;
   const w=unit*WorldDistricts.WIDTH*aspect,h=unit*WorldDistricts.DEPTH;
   const x=dx+c*w*shift.x-s*aspect*h*shift.z,z=dz+s/aspect*w*shift.x+c*h*shift.z;
   const y=atlas.altitude(dx,dz),a=w*WorldDistricts.SIDE/2,b=h*WorldDistricts.SIDE/2;
   // Ease the edge of a hillside terrace over a fixed geographic distance.
   // The former 72 m apron could turn a 90 m elevation change into a wall.
   const rise=Math.max(...[-1,1].flatMap(i=>[-1,1].map(j=>
    Math.abs(atlas.altitude(x+c*i*a-s*aspect*j*b,z+s/aspect*i*a+c*j*b)-y))));
   pads.push({id:city.id,curve:WorldDistricts.curve(city),x,z,w:a,h:b,y,c,sx:s*aspect,sz:s/aspect,apron:Math.max(96,Math.min(560,24+rise*3.5))});
  }
  return pads;
 }
 function groundAt(x,z,alt,pads){
  let best=Infinity,level=0,apron=0;
  for(const p of pads){
   const u=x-p.x,v=z-p.z;
   let east=p.sx?p.c*u+p.sx*v:u,south=p.sz?p.c*v-p.sz*u:v;
   if(p.curve){
    const c=p.curve,span=c.values.length;
    const i=Math.floor((.5+.5*(c.xAxis?south/p.h:east/p.w))*span);
    const d=c.values[Math.max(0,Math.min(span-1,i))]*2/span;
    if(c.xAxis)east-=d*p.w;else south-=d*p.h;
   }
   const dx=Math.abs(east)-p.w;
   if(dx>p.apron)continue;
   const dz=Math.abs(south)-p.h;
   if(dz>p.apron)continue;
   const d=Math.max(0,dx,dz);
   if(d<best){best=d;level=p.y;apron=p.apron;if(!d)break;}
  }
  if(best<=24)return level;
  const h=alt(x,z);
  return best>=apron?h:level+(h-level)*THREE.MathUtils.smoothstep(best,24,apron);
 }
 let reference=0;
 function elevationAt(anchor){
  if(!active||!terrain||!center)return 0;
  const x=delta(anchor.lng-center.lng)*center.sx,z=(center.lat-anchor.lat)*deg;
  const edge=Math.max(Math.abs(x),Math.abs(z));
  if(edge>=radius)return 0;
  const elevation=groundAt(x,z,center.atlas.altitude,terrain.geometry.userData.pads)-reference;
  return elevation*terrain.material.opacity*(1-THREE.MathUtils.smoothstep(edge,.68*radius,.99*radius));
 }
 function lift(city){
  if(!active||!terrain||!center)return 0;
  const p=terrain.geometry.userData.pads?.find(a=>a.id===city.id);
  return p?(p.y-reference)/WorldCamera.world().metres:0;
 }
 function sample(geo,origin,atlas,u,v){
  const n=geo.parameters.widthSegments;
  const a=geo.attributes.position,uv=geo.attributes.uv;
  const pads=geo.userData.pads=foundations(origin,atlas,u,v);
  const axis=new Float64Array(n+1);
  for(let i=0;i<=n;i++){
   const t=i*2/n-1;
   // Concentrate existing vertices near the street and first ridgelines.
   const k=Math.abs(t);
   axis[i]=radius*t*(.011+.084*k+.905*k**7);
  }
  for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
   const x=axis[i],z=axis[j];
   const height=Math.abs(x)<5400&&Math.abs(z)<5400?groundAt(u+x,v+z,atlas.altitude,pads):atlas.altitude(u+x,v+z);
   a.setXYZ(k,x,height,z);
   uv.setXY(k,.5+x/(2*radius),.5-z/(2*radius));
  }
  a.needsUpdate=true;uv.needsUpdate=true;
  geo.computeVertexNormals();
  geo.userData.u=u;geo.userData.v=v;
  // Static colour weights travel with the mesh. Neither DEM samples nor
  // slope calculations run per pixel or during a gesture.
  const biomes=geo.attributes.mcBiome.array,normals=geo.attributes.normal;
  const light=geo.attributes.mcSlope;
  const smooth=THREE.MathUtils.smoothstep;
  for(let i=0;i<a.count;i++){
   const h=a.getY(i),grade=1-normals.getY(i),cover=atlas.patch?.coverAt(u+a.getX(i),v+a.getZ(i))??128;
   // The two source bytes have different meanings. Cropland is the
   // negative end of the rock channel, not an increase in forest density.
   const woods=(cover>>8)/255,rock=((cover&255)-128)/127;
   // The tree line rises towards the equator. Keep the floor of a high
   // valley distinct from the steeper slopes above it, including on the
   // coarser global DEM. Sample latitude at the vertex, not the camera.
   const latitude=Math.abs(origin.lat-(v+a.getZ(i))/deg);
   light.setX(i,Math.max(.49,Math.min(1.33,1-1.17*normals.getX(i)-.83*normals.getZ(i))));
   const snowLine=Math.max(1050,4480-latitude*42);
   const slopes=smooth(grade,.00045,.012),ridge=smooth(h,snowLine-1120,snowLine-150);
   const cliff=Math.max(smooth(grade,.018,.1),ridge*(.54+.46*slopes),Math.max(0,rock));
   biomes[3*i]=cliff*(1-.55*woods);
   biomes[3*i+1]=smooth(h,snowLine,snowLine+550);
   biomes[3*i+2]=Math.max(woods,slopes*(1-ridge)*.76*(1-Math.max(0,-rock)));
  }
  geo.attributes.mcBiome.needsUpdate=light.needsUpdate=true;
 }
 function build(origin,atlas,map){
  if(!scene)init();
  const n=window.WorldLod?.constrained?80:112;
  const geo=terrain?.geometry||new THREE.PlaneGeometry(radius*2,radius*2,n,n);
  if(!terrain){
   const count=geo.attributes.position.count;
   geo.setAttribute('mcBiome',new THREE.BufferAttribute(new Float32Array(count*3),3));
   geo.setAttribute('mcSlope',new THREE.BufferAttribute(new Float32Array(count),1));
  }
  sample(geo,origin,atlas,0,0);
  map.colorSpace=THREE.SRGBColorSpace;
  if(terrain){
   terrain.material.map.dispose();terrain.material.map=map;
  }else{
   const detail=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:true,polygonOffset:true,polygonOffsetUnits:4,toneMapped:false,fog:false});
   // Reuse the street renderer's mipmapped fields. The texture anchor
   // is tied to longitude and latitude, never to the last tile request.
   const fields=detail.userData.fields=fieldUniforms(origin);
   fields.mcSky=WorldCamera.light;
   fields.mcOffset={value:new THREE.Vector3()};
   fields.mcCurve={value:0};
   fields.mcDatum={value:0};
   fields.mcBay={value:null};fields.mcBayGrid={value:new THREE.Vector4()};
   fields.mcAlpine={value:null};fields.mcAlpineGrid={value:new THREE.Vector4()};
   fields.mcBanks={value:null};fields.mcBankGrid={value:new THREE.Vector4()};
   fields.mcPixel={value:0};
   fields.mcHorizon={value:WorldCamera.world().scene.fog?.color||new THREE.Color(0xc9dced)};
   fields.mcMetres={value:1};fields.mcEyeHeight={value:1};
   Object.assign(fields,WorldBeach.uniforms());
   const haze=detail.userData.haze={value:1};
   detail.onBeforeCompile=shader=>{
    shader.uniforms.mcFar=detail.userData.far;
    shader.uniforms.mcHaze=haze;
    Object.assign(shader.uniforms,fields);
    shader.vertexShader='uniform vec3 mcOffset; uniform float mcDatum,mcCurve; attribute vec3 mcBiome; attribute float mcSlope; varying float mcSunward; varying float mcAltitude; varying vec3 mcCover; varying vec2 mcField;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     mcSunward=mcSlope;mcCover=mcBiome;mcAltitude=position.y;
     mcField=mcOffset.xy+position.xz*vec2(mcOffset.z,1.);
     // Second order east/north tangent of the globe. Keep the uncurved
     // metre coordinates for UVs, local footprints and surveys.
     float x=mcField.x,z=mcField.y;
     transformed.xz+=vec2(x*z/mcOffset.z,-.5*x*x)*mcCurve;
     transformed.y=position.y-mcDatum-dot(mcField,mcField)/12756274.;`);
    shader.fragmentShader='uniform vec3 mcSky,mcHorizon; varying float mcSunward; varying float mcAltitude; varying vec3 mcCover; varying vec2 mcField; uniform float mcFar,mcHaze,mcPixel,mcMetres,mcEyeHeight,mcDatum; uniform vec4 mcBankGrid,mcBayGrid; uniform sampler2D mcBanks,mcAlpine,mcBay; uniform vec4 mcAlpineGrid;\n'+fieldShader+(fields.mcSeaRows?WorldBeach.shader:'')+
     shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec2 edge=abs(vMapUv-.5);
     diffuseColor.a*=(1.-smoothstep(.34,.495,max(edge.x,edge.y)))*
                     smoothstep(1.06,2.38,gl_FragCoord.w*mcFar);
     float bay=0.;
     if(mcBayGrid.z>0.){
      vec2 uv=mcBayGrid.xy+mcField*mcBayGrid.zw;
      vec2 rim=abs(uv-.5);
      bay=1.-smoothstep(.392,.493,max(rim.x,rim.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(mcBay,uv).rgb,bay);
     }
     if(mcBankGrid.z>0.){
      vec2 uv=mcBankGrid.xy+mcField*mcBankGrid.zw;
      vec2 edge=abs(uv-.5);
      float w=1.-smoothstep(.38,.49,max(edge.x,edge.y));
      // A coarser moving lens cannot overwrite a sharper fixed apron.
      if(mcBankGrid.z<mcBayGrid.z)w*=1.-bay;
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(mcBanks,uv).rgb,w);
     }
     // Filter subpixel crops, retaining the underlying terrain and slopes.
     float detail=1.-smoothstep(14.,156.,mcPixel/gl_FragCoord.w);
     vec4 tint=vec4(mix(vec3(.153,.336,.091),vec3(.57,.388,.152),mcDry),0.);
     vec2 rockUV=mcUV(mcGrid[0],mcField);
     vec3 gullies=texture2D(mcGrain,rockUV).rgb-.5;
     if(detail>0.)tint=mix(tint,mcFieldCover(mcField,rockUV,gullies),detail);
     // In linear RGB, b-g ranges from -.332 on land to .187 on water.
     // Preserve fractional water in the parent mip while a bank resolves.
     float water=clamp((diffuseColor.b-diffuseColor.g+.332)/.519,0.,1.);
     water*=1.-smoothstep(.3,.48,diffuseColor.r-diffuseColor.g);
     // The existing geographic grain modulates the shallows. All
     // components are fixed to the shore. No time uniform or new pass.
     float glint=tint.a;
     float shelf=smoothstep(.416,.795,diffuseColor.g+glint*.11);
     vec3 coast=mix(vec3(.006,.102,.267),vec3(.029,.62,.585),shelf);
     float foam=smoothstep(.26,.65,diffuseColor.r+glint*.27);
     coast=mix(coast,vec3(.81,.985,1.),foam)*(1.+glint*(.38+shelf*.62));
     float beachInk=diffuseColor.r-diffuseColor.g;
     float sand=smoothstep(.24,.43,beachInk);
     vec3 base=mix(diffuseColor.rgb,tint.rgb,.89);
     float sunward=mcSunward,canopy=mcCover.z;
     if(mcAlpineGrid.z>0.){
      vec2 uv=mcAlpineGrid.xy+mcField*mcAlpineGrid.zw;
      float fade=1.-smoothstep(.42,.497,max(abs(uv.x-.5),abs(uv.y-.5)));
      vec2 relief=texture2D(mcAlpine,uv).ba;
      sunward=mix(sunward,relief.x*(255./160.),fade*.88);
      canopy=mix(canopy,relief.y,fade*.88);
     }
     // Bedrock follows the real elevation. Offset strata along the
     // contour and let lighter grasses break up the tree line.
     // Oblique strata follow the rock instead of painting a grid over it.
     // Integer periods keep this pattern locked through a field rebase.
     // Resolve clusters of trees and outcrops at roughly 5 m per texel.
     vec2 seam=mat2(11.,-8.,8.,11.)*rockUV+vec2(.0,mcAltitude*.0021);
     vec3 stone=texture2D(mcGrain,seam+.046*gullies.xy).rgb-.5;
     float scree=dot(stone,vec3(.50,.32,.18));
     float relief=dot(gullies,vec3(.51,.28,.21))+.71*scree;
     float forest=clamp(canopy*(1.+relief*.87),0.,1.);
     float ridge=max(mcCover.x,canopy);
     float sunlit=smoothstep(.49,1.44,sunward+relief*.86);
     vec3 pine=mix(vec3(.007,.036,.042),vec3(.071,.221,.091),sunlit);
     base=mix(base,pine*(1.+tint.a*.86),smoothstep(.008,.75,forest));
     vec3 cliff=mix(vec3(.056,.091,.143),vec3(.462,.393,.313),sunlit);
     float vein=smoothstep(-.16,.22,stone.x+gullies.z*.33);
     cliff*=.67+.55*vein+scree*.42;
     // Keep the tree cover in the crags, especially below the snow line.
     float outcrop=max(0.,mcCover.x-.42*forest)+relief*.49*ridge;
     base=mix(base,cliff,smoothstep(.084,.85,outcrop));
     float snow=smoothstep(.025,.84,mcCover.y*(1.16+relief*1.6));
     base=mix(base,mix(vec3(.52,.67,.87),vec3(1.,.992,.954),smoothstep(.52,1.32,sunward)),snow);
     // Forest and rock follow the grade, even where flatland fields meet it.
     base=mix(base,mix(vec3(.68,.415,.195),vec3(.98,.79,.51),smoothstep(.31,.53,diffuseColor.g))*(1.+tint.a*.54),sand);
     float wood=smoothstep(.52,.635,beachInk);
     vec3 timber=mix(vec3(.205,.083,.045),vec3(.81,.5,.28),smoothstep(.085,.295,diffuseColor.g));
     base=mix(base,timber*(1.+tint.a*.49),wood);
     base*=sunward;
     base*=1.+ridge*(relief*.74+scree*.52);
     // View depth is scaled back into metres even in compressed parcels.
     // Distance haze separates receding ridges without a camera-centred
     // halo floating across the valley floor.
     float rangeM=mcMetres/gl_FragCoord.w;
     float haze=mcHaze*smoothstep(850.,21600.,rangeM);
     float shade=smoothstep(.0,.48,1.-sunward);
     base=mix(base,vec3(.026,.078,.152),.29*shade*ridge);
     base=mix(base,vec3(.271,.454,.654),.48*mcHaze*ridge*smoothstep(125.,5500.,rangeM));
     base=mix(base,vec3(.445,.632,.805),.76*haze);
     coast=mix(coast,vec3(.29,.531,.719),.77*haze);
     diffuseColor.rgb=mix(base,coast,water);
     ${fields.mcSeaRows?'diffuseColor.rgb=mcShore(diffuseColor.rgb,mcField,tint.a);':''}
     // Compressed city units can put the horizon in a few metres.
     // Use the surface viewing angle there to soften the farthest strip.
     // A low camera can still see a steep face directly ahead. Only
     // flatten a grazing surface, not the mountains rising behind it.
     float rise=abs(mcAltitude-mcDatum)/max(.01,rangeM);
     float grazing=abs(mcEyeHeight)*gl_FragCoord.w+rise;
     // In a valley the flat foreground is not the horizon. Use optical
     // distance there, even if a compressed parcel is just metres away.
     float inland=smoothstep(8.,112.,abs(mcDatum));
     float horizon=(1.-smoothstep(.002,.052,grazing))*mix(1.,.11+.89*haze,inland);
     diffuseColor.rgb*=max(vec3(.015),vec3(1.)-mcSky.y*vec3(.95,.94,.85)-mcSky.x*vec3(.04,.31,.52))*(1.-.52*mcSky.z);
     diffuseColor.rgb=mix(diffuseColor.rgb,mcHorizon,horizon*mcHaze*.983);
     `);
   };
   terrain=new THREE.Mesh(geo,detail);
   if(fields.mcTide)terrain.onBeforeRender=()=>{
    // Only advance on existing renders. A resting map stays asleep.
    fields.mcTide.value=v4.motion&&!reduceCityMotion.matches?performance.now()*.001:0;
   };
   terrain.name='terrain-relief';
   terrain.frustumCulled=false;
   terrain.renderOrder=-10;
   scene.add(terrain);
  }
  if(!center||Math.abs(delta(origin.lng-center.lng)*center.sx)>radius||Math.abs(origin.lat-center.lat)*deg>radius)received=performance.now();
  const fields=terrain.material.userData.fields,inset=atlas.patch?.inset;
  fields.mcBay.value?.dispose();
  fields.mcBay.value=atlas.bay||null;
  fields.mcBayGrid.value.set(0,0,0,0);
  if(atlas.bay){
   const bay=atlas.bay;
   bay.colorSpace=THREE.SRGBColorSpace;
   bay.minFilter=THREE.LinearMipmapLinearFilter;bay.magFilter=THREE.LinearFilter;
   bay.generateMipmaps=bay.needsUpdate=true;
  }
  const old=fields.mcAlpine.value;
  if(old?.image.data!==inset?.pixels){
   old?.dispose();
   fields.mcAlpine.value=null;
   if(inset){
    const map=new THREE.DataTexture(inset.pixels,257,257);
    map.generateMipmaps=map.needsUpdate=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    fields.mcAlpine.value=map;
   }
  }
  fields.mcAlpineGrid.value.set(0,0,0,0);
  lens=null;
  center={...origin,sx:deg*WorldCamera.cosLat(origin.lat),atlas};
 }
 let retry=0;
 function prepare(view,refresh){
  if(!window.WorldLandscape||pending||refining||performance.now()<retry||navigator.onLine===false)return;
  // At most one raster in flight. A refresh after the move requests
  // the latest origin, without a queue of obsolete intermediate tiles.
  const {lat,lng}=view;
  pending={lat,lng};
  WorldLandscape.load(pending).then(async()=>{
   const atlas=WorldLandscape.project(pending,1,{routes:false,geographic:true});
   if(!atlas){retry=performance.now()+1500;return;}
   // Do not upload a duplicate atlas after another interrupted transfer.
   if(center&&Math.abs(delta(center.lng-lng)*center.sx)<12500&&Math.abs((center.lat-lat)*deg)<12500&&
      center.atlas.key===atlas.key&&!atlas.patch?.inset&&window.WorldRelief?.missing(pending,atlas.patch))return;
   const map=await texture(pending,atlas);
   build(pending,atlas,map);
  }).catch(()=>{retry=performance.now()+1500;}).finally(()=>{
   pending=null;refresh();
  });
 }
 // Compress occupied sectors into runs without changing their footprint.
 const plans=new WeakMap(),palette=new Map();
 function tones(city){
  const profile=WorldArchitecture.forCity(city);
  if(!palette.has(profile.id)){
   const green=new THREE.Color(0xa6ac88);
   palette.set(profile.id,profile.homeRoofs.map(hex=>new THREE.Color(hex).lerp(green,.52).getHex()));
  }
  return palette.get(profile.id);
 }
 function runs(city,pages){
  const old=plans.get(city);
  if(old?.pages===pages)return old.rows;
  const rows=[],lines=new Map(),curve=WorldDistricts.curve(city);
  for(let i=0;i<pages;i++){
   const {x,z}=WorldDistricts.sector(i,city);
   const transpose=curve&&!curve.xAxis,row=transpose?x:z;
   if(!lines.has(row))lines.set(row,[]);
   lines.get(row).push(transpose?z:x);
  }
  for(const [z,list] of lines){
   list.sort((a,b)=>a-b);
   for(let i=0;i<list.length;){
    const from=list[i++];
    while(i<list.length&&list[i]!==0&&list[i-1]!==0&&list[i]===list[i-1]+1)i++;
    rows.push({z,from,to:list[i-1]});
   }
  }
  plans.set(city,{pages,rows});return rows;
 }
 function update(view,r,source,refresh,batch){
  if(view.h>=.036||!window.WorldTerritory?.ready){
   if(scene)scene.visible=false;
   active=false;return null;
  }
  if(!scene)init();
  const world=WorldCamera.world();
  scene.visible=true;
  // The geographic surface must remain under the indexed street mask.
  // Keep the offset proportional to range so it is always subpixel.
  scene.position.set(world.origin.x,-world.range*.00085,world.origin.z);
  scene.scale.setScalar(1/world.metres);
  const range=R*view.h;
  const u=center?delta(view.lng-center.lng)*center.sx:Infinity,v=center?(center.lat-view.lat)*deg:Infinity;
  const offset=Math.max(Math.abs(u),Math.abs(v));
  // Draw the same relief over the range in which it was already
  // prefetched. Respect the existing data-saver boundary.
  if((view.h<.012||!navigator.connection?.saveData)&&(offset>12500||needsSurvey(view,refresh)))prepare(view,refresh);
  active=!!center&&offset<radius+Math.min(range*2,radius);
  const alt=active?center.atlas.altitude:()=>0;
  const smooth=THREE.MathUtils.smoothstep;
  let base=0;
  const east=deg*WorldCamera.cosLat(view.lat);
  const bend=Math.max(-12,Math.min(12,Math.tan(view.lat*Math.PI/180)))/R;
  if(terrain){
   terrain.visible=active;
   if(active){
    const t=smooth(performance.now()-received,0,320);
    if(t<1)refresh();
    const m=terrain.material;
    const fields=m.userData.fields;

    if(fields.mcSeaRows)WorldBeach.update(fields,view,source,r.domElement.height);
    fields.mcCurve.value=bend;
    fieldFrame(view,fields.mcGrid.value);
    bankDetail(u,v,east,range,refresh,fields);
    const alpine=center.atlas.patch?.inset;
    if(alpine){
     const x=256/(257*alpine.w),z=256/(257*alpine.h);
     fields.mcAlpineGrid.value.set(.5+(u-alpine.x)*x,.5+(v-alpine.z)*z,x*center.sx/east,z);
    }
    const zone=WorldSurface.climate?.(view.lat,view.lng)??null;
    fields.mcDry.value=zone===null?1-smooth(Math.abs(view.lat),19,48):
     smooth(zone,.31,.8)*(1-smooth(zone,.80,.98));
    fields.mcMetres.value=world.metres;fields.mcEyeHeight.value=world.range*Math.sin(view.elevation);
    fields.mcPixel.value=world.metres*WorldCamera.screen/Math.max(1,r.domElement.height);
    m.userData.haze.value=1-smooth(Math.sin(view.elevation),.25,.97);
    m.opacity=t*(1-smooth(range,64000,220000));
    const g=terrain.geometry,origin=g.userData;
    // Keep vertices relative to a nearby origin on a long pan. The
    // geographic transform is identical before and after the rebase.
    // Add pads on arrival of the address catalogue, independently of model loads.
    const station=WorldCamera.world().scene.userData.weatherStation;
    const missing=station&&range<1000&&origin.checked!==station&&!origin.pads.some(p=>p.id===station.id);
    // Zoom alone must never re-centre the DEM grid. Keep the fine
    // samples close to the target even when a pan starts high above it.
    const moved=origin.lastU!==u||origin.lastV!==v;
    origin.lastU=u;origin.lastV=v;
    if(missing||(moved&&Math.max(Math.abs(origin.u-u),Math.abs(origin.v-v))>Math.max(180,Math.min(600,range*.22)))){
     origin.checked=station;
     sample(g,center,center.atlas,Math.round(u/128)*128,Math.round(v/128)*128);
    }
    reference=base=groundAt(u,v,alt,origin.pads);
    fields.mcDatum.value=base;
    m.map.offset.set(origin.u/(2*radius),-origin.v/(2*radius));
    terrain.scale.set(east/center.sx,1,1);
    terrain.position.set((origin.u-u)*terrain.scale.x,0,origin.v-v);
    fields.mcOffset.value.set(terrain.position.x,terrain.position.z,terrain.scale.x);
   }
  }
  if(terrain){
   terrain.material.userData.far??={value:world.range*9};
   terrain.material.userData.far.value=Math.max(world.range*9,26000/world.metres);
  }
  if(view.h>=.012){towns.visible=false;return null;}
  scene.updateMatrixWorld(true);
  const point=new THREE.Vector3();
  let n=0;
  const screenHeight=r.domElement.clientHeight;
  let ox,oz,c,s;
  function box(x,z,w,d,h,y,color){
   if(n>=limit)return;
   if(s){
    const a=x-ox,b=z-oz;
    x=ox+c*a-s*b;z=oz+s*a+c*b;
    matrix.set(c*w,0,-s*d,0, 0,h,0,0, s*w,0,c*d,0, 0,0,0,1);
   }else matrix.makeScale(w,h,d);
   matrix.setPosition(x+x*z*bend,y+h/2-(x*x+z*z)/(2*R),z-.5*x*x*bend);
   towns.setMatrixAt(n,matrix);towns.setColorAt(n++,tint.setHex(color));
  }

  for(const city of source){
   if(batch?.has(city))continue;
   const f=WorldStream.ref(city);
   const x=delta(f.lng-view.lng)*east,z=(view.lat-f.lat)*deg;
   const m=WorldCamera.parcelMetres(f),w=m*WorldDistricts.WIDTH,h=m*WorldDistricts.DEPTH;
   if(Math.abs(x)>range*Math.max(4,eye.aspect*4)+(f.turn?w+h:w)*WorldDistricts.SIDE||Math.abs(z)>range*4+(f.turn?w+h:h)*WorldDistricts.SIDE)continue;
   const y=(active?(groundAt(u+x*center.sx/east,v+z,alt,terrain.geometry.userData.pads)-base):0)+range*.0001;
   point.set(x+x*z*bend,y-(x*x+z*z)/(2*R),z-.5*x*x*bend).applyMatrix4(scene.matrixWorld).project(eye);
   const count=WorldDistricts.population(city);
   const pages=window.WorldGrowth?Math.ceil(count/WorldDistricts.SIZE):1;
   const maxSide=Math.ceil(Math.sqrt(pages));
   const W=w,H=h;
   if(W*maxSide<range*.0015||!count)continue;
   // Culling subpixel settlements before expanding their blocks avoids
   // filling the entire instance budget with off-screen towns.
   if((pages===1||WorldDistricts.trial)&&point.z>=-1&&point.z<=1){
    const margin=2*W*maxSide/range;
    if((Math.abs(point.x)-1)*eye.aspect>margin||Math.abs(point.y)-1>margin)continue;
   }
   const colors=tones(city);
   ox=x;oz=z;c=f.c??1;s=f.s||0;
   const dx=Math.round(-(c*x+s*z)/W),dz=Math.round((s*x-c*z)/H);
   const curve=WorldDistricts.curve(city);
   const reach=Math.ceil(range*Math.max(1,eye.aspect)/W)+1;
   if(reach>16&&pages>4){
    for(const {z:row,from,to} of runs(city,pages)){
     const flip=curve&&!curve.xAxis;
     const width=flip?W:(to-from+1)*W,depth=flip?(to-from+1)*H:H;
     const mid=(from+to)*.5+(curve?curve.at(row*23)/23:0);
     const cx=x+(flip?row:mid)*W,cz=z+(flip?mid:row)*H;
     box(cx,cz,width*.98,depth*.94,Math.min(.03*depth,.001*range),y,colors[Math.abs(row+from)%colors.length]);
    }
    continue;
   }
   const bound=WorldDistricts.radius(city,pages);
   const rx=reach+(curve?.xAxis?Math.ceil(curve.peak/23):0);
   const rz=reach*2+(curve&&!curve.xAxis?Math.ceil(curve.peak/23):0);
   // A narrow platform supports the two pre-existing river sites at
   // street level. No alteration to the bank polygons or parcel anchors.
   const foundation=window.WorldRelief?.foundation(city);
   for(let a=Math.max(-bound,dx-rx);a<=Math.min(bound,dx+rx);a++){
    for(let b=Math.max(-bound,dz-rz);b<=Math.min(bound,dz+rz);b++){
     const p=pages===1?(a||b?-1:0):WorldDistricts.index(a,b,city);if(p<0||p>=pages)continue;
     const o=curve&&WorldDistricts.origin(p,city);
     const xx=x+(o?o.x*m:a*W),zz=z+(o?o.z*m:b*H);
     const extent=Math.sqrt(WorldDistricts.length(count,p)/5000);
     const gate=p?WorldDistricts.block(p,0,city):{col:0,row:0};
     const side=W,deep=H;
     const size=side*extent,depth=deep*extent,cx=xx+gate.col*side/23*(1-extent),cz=zz+gate.row*deep/23*(1-extent);
     if(size*screenHeight>range*8&&side*screenHeight>range*25&&n<limit-1060){
      // Use the real C6 street blocks instead of a uniform rectangle.
      const last=ensurePlots('house',WorldDistricts.length(count,p)-1).block;
      for(let k=0;k<=last;k++){
       const lot=p?WorldDistricts.block(p,k,city):WorldTerritory.block(city,k,legacyCell,retainedBlocks);
       const dx=side/23,dz=deep/23;
       const height=k===0?.02:.09;
       const px=xx+lot.col*dx,pz=zz+lot.row*dz;
       if(foundation)box(px,pz,dx,dz,dz*.15,y-dz*.15,0x918b82);
       box(px,pz,dx,dz,dz*.005,y,0x596068);
       const blockColor=k?colors[k%colors.length]:0xdbc699;
       if(dx*screenHeight>range*6&&k&&n<limit-1080){
        // Resolve two rows of roof fronts only while they cover pixels.
        box(px,pz-dz*.196,dx*.89,dz*.34,height*dz,y,blockColor);
        box(px,pz+dz*.196,dx*.89,dz*.34,height*dz,y,colors[(k+1)%colors.length]);
       }else box(px,pz,dx*.91,dz*.84,height*Math.min(dx,dz),y,blockColor);
      }
      continue;
     }
     const front=!p&&WorldDistricts.frontage(city,count);
     if(front)box(xx+front.x*m,zz+front.z*m,front.w*m*.96,front.h*m*.94,.016*Math.min(size,depth),y,colors[0]);
     else box(cx,cz,size*.96,depth*.94,.016*Math.min(size,depth),y,colors[p%colors.length]);
     }
   }
  }
  towns.count=n;
  for(const attr of [towns.instanceMatrix,towns.instanceColor])if(attr&&n){
   attr.updateRange.offset=0;attr.updateRange.count=n*attr.itemSize;attr.needsUpdate=true;
  }
  towns.visible=n>0;
 }
 let nextRetry=0,retryTimer;
 function needsSurvey(view,refresh){
  if(!center||!window.WorldRelief)return false;
  const due=WorldRelief.missing(view,center.atlas.patch);
  if(!due)return false;
  if(!refresh||due<=Date.now())return true;
  // One wake-up even on an idle street. A move during the delay cannot
  // schedule a download for a city that is no longer visible.
  if(nextRetry!==due){
   clearTimeout(retryTimer);nextRetry=due;
   retryTimer=setTimeout(()=>{nextRetry=0;refresh();},due-Date.now()+10);
  }
  return false;
 }
 function prime(view,refresh){
  if(!center||needsSurvey(view,refresh)||Math.max(Math.abs(delta(view.lng-center.lng)*center.sx),Math.abs((center.lat-view.lat)*deg))>12500)prepare(view,refresh);
 }
 function readyAt(view){
  if(!active||!center||pending||refining||needsSurvey(view)||performance.now()-received<320)return false;
  return Math.max(Math.abs(delta(view.lng-center.lng)*center.sx),Math.abs((center.lat-view.lat)*deg))<=12500;
 }
 window.WorldRegion={get grain(){return grain??=variation()},update,prime,readyAt,paintBanks,paintGeography,elevationAt,lift,fieldFrame,fieldUniforms,fieldShader,get active(){return active&&performance.now()-received>=320}};
})();
