/* Moving regional terrain, shared by every settlement and both sides of a
   border. Keep the last tile while its neighbour is being prepared. */
(function(){
 'use strict';
 const R=6378137,deg=R*Math.PI/180;
 const limit=9500;
 let sun,sky,scene,eye,terrain,towns,material,matrix,tint,center,pending;
 const delta=x=>WorldSurface.wrap(x);
 function init(){
  scene=new THREE.Scene();
  eye=new THREE.PerspectiveCamera(53,1,.1,150000);
  sun=new THREE.DirectionalLight(0xffefd9,1.58);sun.position.set(-1,1.5,.45);
  sky=new THREE.HemisphereLight(0xfffef9,0xa6c994,1.8);
  scene.add(sun,sky);
  material=new THREE.MeshLambertMaterial();
  material.onBeforeCompile=shader=>{
   shader.uniforms.mcSky=WorldCamera.light;
   shader.fragmentShader='uniform vec3 mcSky;\n'+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     totalEmissiveRadiance+=vec3(.11,.062,.025)*mcSky.y*smoothstep(.15,.42,diffuseColor.r);`);
  };
  towns=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,limit);
  towns.frustumCulled=false;matrix=new THREE.Matrix4();tint=new THREE.Color();
  scene.add(towns);
 }
 const radius=49000;
 let active=false,worker,received=0,inset;
 function paint(canvas,origin,atlas,lens){
  const c=canvas.getContext('2d');
  const x=lens?.x||0,z=lens?.z||0,extent=lens?.half||radius,mid=lens?128:512;
  c.translate(mid,mid);c.scale(mid/extent,mid/extent);
  c.fillStyle='#57aecd';c.fillRect(-extent,-extent,2*extent,2*extent);
  const lat=Math.abs(origin.lat),color=lat>68?'#bed1b7':lat>15&&lat<32?'#b8b272':lat>47?'#83ae71':'#91b86b';
  function line(a){
   c.beginPath();c.moveTo(a[0]-x,a[1]-z);
   for(let i=2;i<a.length;i+=2)c.lineTo(a[i]-x,a[i+1]-z);
  }
  for(const {type,xy} of atlas.land){
   c.fillStyle=type===1||type===4?color:'#57aecd';line(xy);c.fill('evenodd');
  }
  c.lineCap=c.lineJoin='round';
  for(const {type,xy} of atlas.rivers){line(xy);c.strokeStyle='#5faed0';c.lineWidth=type===8?352:172;c.stroke();}
 }
 // One reusable 256² detail map made from the same clipped vectors. Test
 // for nearby banks in the worker. Inland views cost no additional upload.
 function nearBank(atlas,{x,z,half}){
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
  let source;
  self.onmessage=({data})=>{
   const lens=data.lens;
   if(!lens)source=data;
   else if(!nearBank(source,lens)){self.postMessage(null);return;}
   const n=lens?256:1024,canvas=new OffscreenCanvas(n,n);
   paint(canvas,source.origin,source,lens);
   const pixels=canvas.getContext('2d').getImageData(0,0,n,n).data;
   self.postMessage(pixels,[pixels.buffer]);
  };
  return;
 }
 let lens,refining=false;
 function bankDetail(u,v,east,range,refresh,fields){
  const grid=fields.mcBankGrid.value;
  grid.z=0;
  if(range>3800||!worker)return;
  // Anchor the grid to the atlas, with hysteresis for a reversing pinch.
  const half=lens?.half,dx=u-lens?.x,dz=v-lens?.z;
  const offset=Math.max(Math.abs(dx),Math.abs(dz));
  if(lens?.painted&&offset<half&&range<half){
   grid.set(.5+dx/(2*half),.5-dz/(2*half),center.sx/east/(2*half),-1/(2*half));
  }
  if(pending||refining||(offset<half*.35&&range<half*.7&&range>half*.12))return;
  const size=Math.min(8192,4**Math.ceil(Math.log(Math.max(.25,range*1.6))/Math.log(4)));
  const next={x:Math.round(u*2/size)*size/2,z:Math.round(v*2/size)*size/2,half:size};
  if(half===size&&lens.x===next.x&&lens.z===next.z)return;
  refining=true;
  worker.onmessage=({data})=>{
   refining=false;
   lens=next;
   if(data){
    const map=fields.mcBanks.value??=new THREE.DataTexture(null,256,256);
    map.image.data=new Uint8Array(data.buffer);
    map.colorSpace=THREE.SRGBColorSpace;
    map.minFilter=map.magFilter=THREE.LinearFilter;
    map.flipY=true;map.needsUpdate=true;next.painted=true;
   }
   refresh();
  };
  worker.onerror=worker.onmessageerror=()=>{
   refining=false;worker.terminate();worker=null;refresh();
  };
  worker.postMessage({lens:next});
 }
 async function texture(origin,atlas){
  if(window.OffscreenCanvas&&window.Worker){
   try{
    if(!worker)worker=new Worker('releases/9.36.1/world-region.js?v=c14.1');
    const data=await new Promise((resolve,reject)=>{
     worker.onmessage=e=>resolve(e.data);worker.onerror=worker.onmessageerror=reject;
     worker.postMessage({origin,land:atlas.land,rivers:atlas.rivers});
    });
    const map=new THREE.DataTexture(new Uint8Array(data.buffer),1024,1024);
    map.flipY=map.generateMipmaps=map.needsUpdate=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    return map;
   }catch{worker?.terminate();worker=null;}
  }
  const canvas=document.createElement('canvas');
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
  vec4 mcFieldTone(vec2 pos){
   vec2 uv=mcUV(mcGrid[0],pos);
   vec3 slope=texture2D(mcGrain,uv).rgb-.5;
   vec3 plot=texture2D(mcParcels,uv+.024*slope.xy).rgb;
   vec3 grass=texture2D(mcGrain,mcUV(mcGrid[1],pos)).rgb-.5;
   vec3 turf=texture2D(mcGrain,mcUV(mcGrid[2],pos)).rgb-.5;
   vec3 fine=texture2D(mcGrain,mcUV(mcGrid[3],pos)).rgb-.5;
   float shade=dot(slope,vec3(.39,.21,.08))+dot(grass+turf+fine,vec3(.23,.15,.09));
   float pasture=smoothstep(-.30,.14,slope.y+.38*slope.x);
   vec3 meadow=mix(vec3(.29,.41,.13),vec3(.63,.49,.19),mcDry);
   vec3 field=plot*plot*vec3(1.+mcDry*.25,.94,.87);
   return vec4(mix(meadow,field,.28+.66*pasture)*(1.+shade),shade);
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
  const n=32,data=new Uint8Array(n*n*4);
  for(let i=0;i<data.length;i+=4){
   const h=Math.imul(i+37,0x45d9f3b);
   const v=Math.imul(h^(h>>>16),0x45d9f3b);
   data[i]=v>>>24;data[i+1]=v>>>16;data[i+2]=v>>>8;data[i+3]=255;
  }
  const map=new THREE.DataTexture(data,n,n);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
 }
 function build(origin,atlas,map){
  // A preloaded tile may finish before the first regional draw.
  if(!scene)init();
  const n=96;
  const geo=new THREE.PlaneGeometry(radius*2,radius*2,n,n).rotateX(-Math.PI/2);
  const a=geo.attributes.position;
  for(let i=0;i<a.count;i++)a.setY(i,atlas.altitude(a.getX(i),a.getZ(i)));
  geo.computeVertexNormals();
  map.colorSpace=THREE.SRGBColorSpace;
  if(terrain){
   terrain.geometry.dispose();terrain.geometry=geo;
   terrain.material.map.dispose();terrain.material.map=map;
  }else{
   const detail=new THREE.MeshLambertMaterial({map,transparent:true,depthWrite:false});
   // Reuse the street renderer's mipmapped fields. The texture anchor
   // is tied to longitude and latitude, never to the last tile request.
   const fields=detail.userData.fields=fieldUniforms(origin);
   fields.mcBanks={value:null};fields.mcBankGrid={value:new THREE.Vector4()};
   const amount=detail.userData.amount={value:1};
   detail.onBeforeCompile=shader=>{
    shader.uniforms.mcFar=detail.userData.far={value:eye.far};
    shader.uniforms.mcAmount=amount;
    Object.assign(shader.uniforms,fields);
    shader.vertexShader='varying vec2 mcField;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     mcField=(modelMatrix*vec4(position,1.)).xz;`);
    shader.fragmentShader='varying vec2 mcField; uniform float mcFar,mcAmount; uniform vec4 mcBankGrid; uniform sampler2D mcBanks;\n'+fieldShader+
     shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec2 edge=abs(vMapUv-.5);
     diffuseColor.a*=(1.-smoothstep(.34,.495,max(edge.x,edge.y)))*
                     smoothstep(1.06,2.38,gl_FragCoord.w*mcFar);
     if(mcBankGrid.z>0.){
      vec2 uv=mcBankGrid.xy+mcField*mcBankGrid.zw;
      vec2 edge=abs(uv-.5);
      float w=1.-smoothstep(.38,.49,max(edge.x,edge.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(mcBanks,uv).rgb,w);
     }
     vec4 tint=mcFieldTone(mcField);
     // Keep partial water coverage at antialiased banks and distant mips.
     float water=smoothstep(-.15,.095,diffuseColor.b-diffuseColor.g);
     vec3 coast=vec3(.014,.34,.47)*(1.+tint.a*.27);
     vec3 base=mix(diffuseColor.rgb,tint.rgb,.72);
     diffuseColor.rgb=mix(diffuseColor.rgb,mix(base,coast,water),mcAmount);
     `);
   };
   terrain=new THREE.Mesh(geo,detail);
   // Subdivide close to the camera in its own local frame. Both patches
   // use the same geographical UVs, even at centimetre-scale ranges.
   inset=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),detail);
   terrain.renderOrder=inset.renderOrder=-10;
   scene.add(terrain,inset);
  }
  if(!center||Math.abs(delta(origin.lng-center.lng)*center.sx)>radius||Math.abs(origin.lat-center.lat)*deg>radius)received=performance.now();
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
  const rows=[],lines=new Map();
  for(let i=0;i<pages;i++){
   const {x,z}=WorldDistricts.sector(i,city);
   if(!lines.has(z))lines.set(z,[]);
   lines.get(z).push(x);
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
 // This inset is just a smaller piece of the very same atlas mesh.
 // Keep the floating origin in double precision until the final UVs.
 function setInset(range,east,u,v){
  const span=range*20,map=terrain.material.map;
  inset.scale.setScalar(span);
  map.repeat.set(span*center.sx/east/(2*radius),span/(2*radius));
  map.offset.set(.5+u/(2*radius)-map.repeat.x*.5,
                 .5-v/(2*radius)-map.repeat.y*.5);
 }
 function draw(view,r,source,refresh,batch){
  if(!scene)init();
  WorldCamera.shadeLights(sun,sky,1.58,1.8);
  const range=R*view.h;
  const u=center?delta(view.lng-center.lng)*center.sx:Infinity,v=center?(center.lat-view.lat)*deg:Infinity;
  const offset=Math.max(Math.abs(u),Math.abs(v));
  if(offset>12500)prepare(view,refresh);
  active=!!center&&offset<radius+range*2;
  const alt=active?center.atlas.altitude:()=>0;
  const smooth=THREE.MathUtils.smoothstep;
  const exaggeration=active?smooth(range,350,12000)*1.12:0;
  const base=exaggeration?alt(u,v)*exaggeration:0;
  const east=deg*WorldCamera.cosLat(view.lat);
  const close=active&&range<300;
  if(terrain){
   terrain.visible=active&&!close;inset.visible=close;
   if(active){
    const t=smooth(performance.now()-received,0,320);
    if(t<1)refresh();
    const m=terrain.material;
    const fields=m.userData.fields;
    fieldFrame(view,fields.mcGrid.value);
    bankDetail(u,v,east,range,refresh,fields);
    fields.mcDry.value=1-smooth(Math.abs(view.lat),19,48);
    m.userData.amount.value=1-smooth(range,23000,65000);
    m.opacity=t*(1-smooth(range,18000,75000));
    if(!close){
     m.map.offset.set(0,0);m.map.repeat.set(1,1);
     terrain.scale.set(east/center.sx,exaggeration||1e-8,1);
     terrain.position.set(-u*terrain.scale.x,-base,-v);
    }
   }
  }
  const horizontal=Math.cos(view.elevation)*range;
  eye.aspect=r.domElement.clientWidth/r.domElement.clientHeight;
  eye.near=range*.006;eye.far=range*9;
  if(terrain?.material.userData.far)terrain.material.userData.far.value=eye.far;
  eye.position.set(Math.sin(view.azimuth)*horizontal,Math.sin(view.elevation)*range,Math.cos(view.azimuth)*horizontal);
  eye.lookAt(0,0,0);eye.updateProjectionMatrix();eye.updateMatrixWorld();
  const point=new THREE.Vector3(),hits=new Map();
  let n=0;
  const screenHeight=r.domElement.clientHeight;
  function box(x,z,w,d,h,y,color){
   if(n>=limit)return;
   matrix.makeScale(w,h,d).setPosition(x,y+h/2,z);
   towns.setMatrixAt(n,matrix);towns.setColorAt(n++,tint.setHex(color));
  }

  for(const city of source){
   if(city===batch)continue;
   const f=WorldStream.ref(city);
   const x=delta(f.lng-view.lng)*east,z=(view.lat-f.lat)*deg;
   const m=f.unit*deg,W=m*WorldDistricts.WIDTH,H=m*WorldDistricts.DEPTH;
   if(Math.abs(x)>range*Math.max(4,eye.aspect*4)+W*42||Math.abs(z)>range*4+H*42)continue;
   const y=(exaggeration?alt(u+x*center.sx/east,v+z)*exaggeration-base:0)+range*.0001;
   point.set(x,y,z).project(eye);
   hits.set(city.id,point.z>1||point.z< -1?{x:-1,y:-1}:{x:(point.x+1)*r.domElement.clientWidth/2,y:(1-point.y)*r.domElement.clientHeight/2});
   const count=cityStates.get(city.id)?.count||city.pop;
   const pages=window.WorldGrowth?Math.ceil(count/WorldDistricts.SIZE):1;
   const maxSide=Math.ceil(Math.sqrt(pages));
   const px=W*screenHeight/range;
   const scale=pages===1?WorldCamera.miniature(px):1;
   if(W*maxSide*scale<range*.0015||!count)continue;
   // Culling subpixel settlements before expanding their blocks avoids
   // filling the entire instance budget with off-screen towns.
   if(pages===1&&point.z>=-1&&point.z<=1){
    const margin=2*W*scale/range;
    if((Math.abs(point.x)-1)*eye.aspect>margin||Math.abs(point.y)-1>margin)continue;
   }
   const colors=tones(city);
   const dx=Math.round(-x/W),dz=Math.round(-z/H);
   const reach=Math.ceil(range*Math.max(1,eye.aspect)/W)+1;
   if(reach>16&&pages>4){
    for(const {z:row,from,to} of runs(city,pages)){
     const width=(to-from+1)*W;
     const depth=H;
     const cx=x+(from+to)*.5*W,cz=z+row*H;
     box(cx,cz,width*.98,depth*.94,Math.min(.03*depth,.001*range),y,colors[Math.abs(row+from)%colors.length]);
    }
    continue;
   }
   const bound=pages===1?0:Math.min(41,Math.ceil(Math.sqrt(pages)*1.6));
   for(let a=Math.max(-bound,dx-reach);a<=Math.min(bound,dx+reach);a++){
    for(let b=Math.max(-bound,dz-reach*2);b<=Math.min(bound,dz+reach*2);b++){
     const p=pages===1?(a||b?-1:0):WorldDistricts.index(a,b,city);if(p<0||p>=pages)continue;
     const xx=x+a*W,zz=z+b*H;
     const extent=Math.sqrt(WorldDistricts.length(count,p)/5000);
     const gate=p?WorldDistricts.block(p,0,city):{col:0,row:0};
     const side=W*scale,deep=H*scale;
     const size=side*extent,depth=deep*extent,cx=xx+gate.col*side/23*(1-extent),cz=zz+gate.row*deep/23*(1-extent);
     if(size*screenHeight>range*8&&side*screenHeight>range*25&&n<limit-1060){
      // Use the real C6 street blocks instead of a uniform rectangle.
      const last=ensurePlots('house',WorldDistricts.length(count,p)-1).block;
      for(let k=0;k<=last;k++){
       const lot=p?WorldDistricts.block(p,k,city):WorldTerritory.block(city,k,legacyCell,retainedBlocks);
       const dx=side/23,dz=deep/23;
       const height=k===0?.02:.09;
       const px=xx+lot.col*dx,pz=zz+lot.row*dz;
       box(px,pz,dx,dz,dz*.005,y,0x596068);
       box(px,pz,dx*.91,dz*.84,height*Math.min(dx,dz),y,k?colors[k%colors.length]:0xdbc699);
      }
      continue;
     }
     box(cx,cz,size*.96,depth*.94,.016*Math.min(size,depth),y,colors[p%colors.length]);
     }
   }
  }
  if(close)setInset(range,east,u,v);
  towns.count=n;
  for(const attr of [towns.instanceMatrix,towns.instanceColor])if(attr&&n){
   attr.updateRange.offset=0;attr.updateRange.count=n*attr.itemSize;attr.needsUpdate=true;
  }
  if(active||n){
   const auto=r.autoClear;r.autoClear=false;
   // Terrain is translucent at its edges. Draw it first, then the
   // settlements over it in a separate, depth-tested opaque pass.
   try{
    if(active){
     towns.visible=false;r.render(scene,eye);
    }
    if(n){
     towns.visible=true;
     if(terrain)terrain.visible=inset.visible=false;
     r.render(scene,eye);
    }
   }finally{r.autoClear=auto;}
  }
  return hits;
 }
 function prime(view,refresh){
  if(!center||Math.max(Math.abs(delta(view.lng-center.lng)*center.sx),Math.abs((center.lat-view.lat)*deg))>12500)prepare(view,refresh);
 }
 window.WorldRegion={draw,prime,fieldFrame,fieldUniforms,fieldShader,get active(){return active&&performance.now()-received>=320}};
})();
