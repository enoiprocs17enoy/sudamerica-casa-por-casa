/* A bounded, camera-relative view of C6 districts. The same allocation and
   road axes feed the original street models and the distant instances. */
(function(){
 'use strict';
 const D=WorldDistricts,W=D.WIDTH,H=D.DEPTH;
 // One texel per block fits the smaller grid in 256². Keep the 34M
 // overview at six samples per sector and round up for WebGL 1 mipmaps.
 const samplesAcross=D.trial?23:6,pixelsAcross=2**Math.ceil(Math.log2(D.SIDE*samplesAcross));
 // Page summaries live outside the render windows so a short reverse
 // pan can reuse a finished page after its geometry has been released.
 // One texel per actual slot, 64 KiB/page. No names or remote data.
 const summaries=new Map();
 const low=WorldLod.constrained,summaryLimit=low?4:10;
 let revision=0;
 function* bakeRoofs(city,page,n,entry,api,catalog){
  const next=api.lotSequence(),cityId=city.id,bytes=new Uint8Array(256*64*4);
  // A city block is the smallest indivisible update. Yield between blocks.
  let previous=-1,occupied=0;
  const ledger=D.plots(city);
  for(let i=0;i<n;i++){
   const id=page*D.SIZE+i+1;
   if(ledger&&!ledger.has(id))continue;
   const {block,slot}=ensurePlots('house',i);
   if(previous!==block){previous=block;yield;}
   const source=city===currentCity&&page===districtPage?localHome(id):null;
   const points=source?.points??scoreOverrides.get(scoreOverrideKey(cityId,id))??
      window.HouseShowcase?.styleFor({cityId,id})?.points??demoResidentPoints(id-1,cityId);
   const house={id,cityId,points,slot,blockIndex:block};
   const spec=api.houseSpec(house,next(house)),r=catalog[api.variant(catalog,spec.key,house)];
   if(!r)continue;
   // Inspect the exact same silhouette used for the volume pass. Weight
   // exposed roofs above narrow chimneys, and retain the maximum height.
   let largest=0,rgb=r[8],height=0;
   for(let j=2;j<r.length;j+=7){
    const area=r[j+3]*r[j+5],top=r[j+1]+r[j+4];
    height=Math.max(height,top);
    const weight=area*(1+Math.min(1,top/1200))*(r[j+4]<Math.min(r[j+3],r[j+5])*.32?1.9:1);
    if(weight>largest){largest=weight;rgb=r[j+6];}
   }
   rgb=spec.paint?.roof??(rgb&0xffffff);
   const at=((block%32)*8+slot%8+256*((block>>5)*2+(slot>>3)))*4;
   bytes[at]=rgb>>16;bytes[at+1]=rgb>>8;bytes[at+2]=rgb;
   bytes[at+3]=Math.min(255,1+Math.round(height/24));occupied++;
  }
  entry.bytes=bytes;entry.count=occupied;
 }
 function keepRoofs(key,entry){
  summaries.delete(key);summaries.set(key,entry);
  while(summaries.size>summaryLimit)summaries.delete(summaries.keys().next().value);
 }
 let maskCells;
 // Each map window owns geometry, instance IDs, masks and its incremental
 // builder. It reads an immutable geographic address, never the menu focus.
 function windowLayer(){
 // A single resident sheet on small GPUs. Keep the previous complete
 // sheet bound until its replacement has been fully prepared.
 let baking,bakeKey='',shownKey='';
 function roofPage(page){
  const u=parcelSurface.uniforms;
  const n=D.length(count,page),api=window.CityModels?.lod;
  const catalog=window.CitySilhouettes?.[WorldArchitecture.forCity(place).id];
  const key=place.id+'/'+page+'/'+n+'/'+revision;
  if(key===shownKey){if(baking)stopBake();return;}
  if(!n||!catalog||!api||!window.WorldGrowth||pressure||dragging||key===bakeKey)return;
  baking=null;bakeKey=key;
  const entry=summaries.get(key)||{};
  const v=D.sector(page,place),s=D.shift(place);
  const x=v.x+D.HALF-s.x,z=v.z+D.HALF-s.z;
  baking=(function*(){
   if(!entry.bytes)yield* bakeRoofs(place,page,n,entry,api,catalog);
   if(key!==bakeKey)return;
   keepRoofs(key,entry);
   u.baked.value.image.data=entry.bytes;u.baked.value.needsUpdate=true;
   u.tileOrigin.value.set(x,z);
   shownKey=key;
  })();
 }
 function stopBake(clear=false){
  baking=null;bakeKey='';
  if(clear){
   shownKey='';
   parcelSurface?.uniforms.tileOrigin.value.set(-1,-1);
  }
 }

 let place,count,quota,shops,works,nativePage=-1;
 const limit=WorldLod.constrained?6400:12000;
 let view,eye,boxes,matrix,mat,soil,soilCity,links=[],stamp='',ray;
 let anchorX=0,anchorZ=0,unit=1;
 // The four half-widths come from the same crossing graph as traffic.
 // Shade curbs, lane markings and crossings on the existing block tops.
 // No extra road meshes, textures, or per-frame CPU loops.
 const pavement={value:null},depthWeight={value:0,page:{value:-1},coverage:{value:1}};
 let complete=false,requestedDepth=0;
 function roads(){
  boxes.geometry.setAttribute('mcEdges',new THREE.InstancedBufferAttribute(new Float32Array(limit*4),4));
  pavement.value=new THREE.Color(0xc4a99e);
  boxes.material.extensions={derivatives:true};
  boxes.material.onBeforeCompile=shader=>{
   WorldLod.receive(shader,depthWeight);
   shader.uniforms.mcPaving=pavement;
   shader.uniforms.mcHour=WorldCamera.light;
   const varying='varying vec4 mcWidth; varying vec2 mcPoint;\n';
   shader.vertexShader=varying+'attribute vec4 mcEdges;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',
    `#include <beginnormal_vertex>
     // Collapse only the top ring of the existing box onto the ridge in
     // the source mesh. Its old side faces become the sloping roof planes.
     bool mcHip=mcEdges.x==0. && mcEdges.w>0.;
     if(mcHip)objectNormal.y+=.5*dot(abs(normal.xz),1.-mcEdges.yz);`)
    .replace('#include <begin_vertex>',
    `#include <begin_vertex>
     if(mcHip && position.y>0.)transformed.xz*=mcEdges.yz;
     mcPoint=position.xz*vec2(184.,92.);mcWidth=mcEdges;
     // Keep the blue skylight of the next LOD on each pitched plane.
     // The face belongs to the lot, independent of the viewing angle.
     if(mcHip)mcWidth.w=.58+dot(normal.xz,vec2(.31,-.23));
     // Negative width denotes a wall instead of a street. Reuse its
     // otherwise empty crossing attribute. Never stamp roofs or ground.
     if(mcEdges.x<0.){
      vec3 grid=abs(mcEdges.xyz);
      if(mcEdges.y<0.){
       // Only the existing upper face takes the measured roof colour.
       #ifdef USE_INSTANCING_COLOR
        if(normal.y>.5)vColor.rgb=fract(grid)*(256./255.);
       #endif
       grid=floor(grid);
      }
      if(abs(normal.y)>.5)mcWidth=vec4(0.);
      else mcPoint=vec2(abs(normal.x)>.5?(position.z+.5)*grid.z:(position.x+.5)*grid.x,
                         (position.y+.5)*grid.y);
     }`);
   shader.fragmentShader=varying+'uniform vec3 mcHour; uniform vec3 mcPaving;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float mcGlow=0.;
    if(mcWidth.x<0.){
     // Suggest floor breaks on the first volumes. Fade the pattern before
     // a bay becomes subpixel to avoid shimmer on high-density screens.
     vec2 cell=abs(fract(mcPoint)-.5);
     vec2 aa=clamp(.55*fwidth(mcPoint),vec2(.01),vec2(.34));
     vec2 pane=1.-smoothstep(vec2(.245,.29)-aa,vec2(.245,.29)+aa,cell);
     float contrast=1.-smoothstep(.10,.31,max(aa.x,aa.y));
     float seam=smoothstep(.43-aa.y,.47+aa.y,cell.y);
     float lightwell=smoothstep(0.,2.8,mcPoint.y);
     diffuseColor.rgb*=mix(vec3(.62,.67,.76),vec3(1.055,1.039,1.),lightwell);
     // Anchor lit rooms to the address and floor in model space. Keep the
     // light separate from Lambert shading, as in the detailed facade.
     float room=fract(mcWidth.w+dot(floor(mcPoint),vec2(.382,.137)));
     float lit=step(.24,room);
     vec3 glass=mix(vec3(.025,.077,.154),vec3(.97,.343,.111),lit*(mcHour.x*.47+mcHour.y*.82));
     glass*=1.+(.5-fract(mcPoint.y))*.62*contrast;
     float windowArea=pane.x*pane.y*contrast;
     mcGlow=mix(.025,(.42+.32*room)*lit,windowArea)*(mcHour.y+.27*mcHour.x);
     diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.29*seam*contrast),glass,.79*windowArea);
    }else if(mcWidth.x>0.){
     vec2 halfRoad=mix(mcWidth.xz,mcWidth.yw,step(vec2(0.),mcPoint));
     vec2 corner=vec2(92.,46.)-abs(mcPoint);
     vec2 edge=corner-halfRoad;
     float curb=min(edge.x,edge.y);
     float aa=clamp(.5*fwidth(curb),.07,1.6);
     vec3 stone=mcPaving+vec3(.17)*(1.-smoothstep(.0,.44+aa,curb));
     vec3 asphalt=vec3(.044,.056,.079)*(.73+.27*smoothstep(.0,1.16,-curb));
     diffuseColor.rgb=mix(asphalt,stone,smoothstep(-aa,aa,curb));
     float across=min(corner.x,corner.y),along=max(edge.x,edge.y);
     float paint=1.-smoothstep(.12,.22+aa,across);
     float dash=paint*step(3.,mod(max(corner.x,corner.y),7.))*step(4.,along);
     float bar=1.-smoothstep(.24,.28+aa,abs(mod(across,.9)-.45));
     float zebra=bar*(1.-smoothstep(.52,.67+aa,abs(along-1.08)))*step(curb,-.55);
     float clear=1.-smoothstep(.32,1.35,aa);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.80,.72),clear*(.36*dash+.75*zebra));
    }`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     float mcSky=mcWidth.x==0.?mcWidth.w:(mcWidth.x<0.?.48:0.);
     totalEmissiveRadiance+=vec3(.014,.023,.052)*mcSky*mcHour.y+vec3(1.,.51,.18)*mcGlow;`);
  };
 }
 function init(){
  const world=WorldCamera.world();
  eye=world.camera;
  view=new THREE.Group();view.name='parcel-lod';view.visible=false;
  world.scene.add(view);
  soil=new THREE.Color(0x8eaf77);
  boxes=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial(),limit);
  boxes.receiveShadow=true;
  roads();street=new THREE.Group();view.add(street);
  boxes.frustumCulled=false;matrix=new THREE.Matrix4();mat=new THREE.Color();
  ray=new THREE.Raycaster();view.add(boxes);
 }
 // r152 compiles against its first argument. Limit traversal to the lights
 // and these meshes, inheriting fog and environment from the live world.
 // No add/remove here: neither the lights nor the meshes change parents.
 function warm(r,...meshes){
  const scene=WorldCamera.world().scene;
  const scope=Object.create(scene);
  scope.children=scene.children.filter(child=>child.isLight).concat(meshes);
  r.compile(scope,eye);
 }
 function prime(r){
  if(view||!r?.compile||document.hidden)return;
  init();
  boxes.setColorAt(0,mat);
  const sample=new THREE.InstancedMesh(boxes.geometry,WorldLod.prime(),1);
  try{warm(r,boxes,sample);}finally{sample.dispose();}
 }
 let layer,street,timer,plaza,plazaCity,layerCity,task;
 let viewport=0,lastX=0,lastZ=0,pressure=0,cartography=false,parcelPixels=Infinity;
 let revisit=false,starterStart=0,starterCount=0,starterShops=0,missingShops=0;
 const seedPages=new Map();
 // Small fit table from the same resident model, available without
 // downloading textures or compiling another material.
 function firstVolumes(lots,profile,box,room){
  const ledger=D.plots(place);
  const models=window.CitySilhouettes?.[profile.id],api=window.CityModels?.lod;
  if(!models||!api)return;
  let left=Math.min(room,WorldLod.constrained?640:1090);
  for(const {p,n,u,v,block} of lots){
   let page=seedPages.get(p);
   if(!page){
    if(seedPages.size>=3)seedPages.delete(seedPages.keys().next().value);
    seedPages.set(p,page={layout:api.lotSequence(),lots:[]});
   }
   for(let i=block.first;i<Math.min(n,block.end);i++){
    const id=p*D.SIZE+i+1;
    if(ledger&&!ledger.has(id))continue;
    if(left--<=0)return;
    let entry=page.lots[i];
    if(!entry){
     const slot=ensurePlots('house',i).slot,cityId=place.id;
     const points=(place===currentCity&&p===districtPage?localHome(id)?.points:null)??
       scoreOverrides.get(scoreOverrideKey(cityId,id))??window.HouseShowcase?.styleFor({cityId,id})?.points??
       demoResidentPoints(id-1,cityId);
     const ref={id,cityId,points,blockIndex:block.k,slot,...boundsForSlot(block.x/184,block.z/92,slot)};
     const spec=api.houseSpec(ref,page.layout(ref));
     const key=api.variant(models,spec.key,ref),data=models[key];
     if(!data)continue;
     const caps=window.CityLodCaps?.[profile.id]?.[key];
     entry=page.lots[i]={data,ref,sign:facadeAngle(ref)?-1:1,paint:spec.paint,caps};
    }
    drawVolume(entry,u-block.x,v-block.z,id,box);
   }
  }
 }
 function drawVolume(entry,dx,dz,id,box){
    const {ref,sign,data:r,paint,caps}=entry;
    const sx=(ref.right-ref.left)/r[0],sz=(ref.bottom-ref.top)/r[1],sy=Math.min(sx,sz);
    const x=ref.x+dx,z=ref.z+dz;
    for(let k=2,bit=1;k<r.length;k+=7,bit<<=1){
     const w=r[k+3],h=r[k+4],d=r[k+5];
     // The upper byte is reserved for measured roof ridges. Flat roofs
     // and components without an exact fit retain their original bounds.
     const ridge=r[k+6]>>>24;
     const cap=caps&bit?(paint?.roof??Math.floor(caps/4096)):null;
     const color=paint?(cap==null&&(ridge||h<Math.min(w,d)*.32)?paint.roof:paint.wall):null;
     box(x+sign*sx*(r[k]+(w-r[0])*.5),z+sign*sz*(r[k+2]+(d-r[1])*.5),
      w*sx,d*sz,h*sy,color??(r[k+6]&0xffffff),.08+r[k+1]*sy,id,x,z,h>=250&&Math.min(w,d)>180?Math.round(h/312):0,ridge,cap);
    }
 }
 const budgets=[1,1.22,1.50];
 function advance(){
  if(!task){
   if(!baking||pressure||dragging)return false;
   const until=performance.now()+(low?1.25:2.1);
   do{
    if(baking.next().done){baking=null;return true;}
   }while(performance.now()<until);
   return false;
  }
  const until=performance.now()+(dragging||pressure?1.7:WorldLod.constrained?2.6:4);
  do{
   const next=task.next();
   if(next.done){task=null;if(revisit)stamp='';return true;}
   if(next.value)return true;
  }while(performance.now()<until);
  return false;
 }
 function* fill(lots,cap,panorama){
  const ledger=D.plots(place);
  // First show the closest street. During motion keep the previous
  // neighbourhood in view while the new border is being assembled.
  const cold=!layer.drawn;
  let priority=cold&&!starterCount&&lots.length>5&&!panorama?.hold;
  const firstStreet=layer.count+32;
  let examined=0,probes=0;
  for(const {p,n,u,v,block,weight} of lots){
   if(layer.count>=cap||(panorama&&(examined>=cap*2||layer.count+panorama.count>=cap)))break;
   for(let i=block.first;i<Math.min(n,block.end)&&layer.count<cap;i++){
    if(ledger&&!ledger.has(p*D.SIZE+i+1))continue;
    // Stable subset of real addresses across the frustum, rather than a
    // fully populated rectangle surrounded by a totally flat city.
    if(panorama){
     if(layer.count+panorama.count>=cap)break;
     const rank=Math.imul(i+p*D.SIZE,0x9e3779b1)>>>16,cut=panorama.threshold*weight;
     // Keep an extra sample of evolved addresses in a low skyline.
     // Probe only scores, never allocate a model for a rejected lot.
     // The real projected size and the same hard draw cap still apply.
     if(rank>=cut){
      if(rank>=cut+panorama.extra||probes>=cap)continue;
      probes++;
      if(layer.residentPoints(p,i)<25000)continue;
     }
     examined++;
    }
    layer.home(p,i,u,v,block,ensurePlots('house',i).slot);
   }
   if(priority&&layer.count>=firstStreet){
    priority=false;yield* layer.prepare();layer.finish();yield true;
   }
   yield;
  }
  yield* layer.prepare();
  layer.finish();
  complete=true;
  updateDepth();
  panorama?.publish();
  if(starterCount&&layer.drawn){
   boxes.count=starterStart;starterCount=0;starterShops=missingShops;links.length=starterStart;
   boxes.boundingSphere=null;
  }
 }

 // A single mipmapped field texture, anchored in city coordinates.
 // No extra draw calls, procedural fragment noise or moving grass.
 // Only the parcel palette belongs to this layer. The georeferenced
 // surface under it also supplies the terrain during cold starts.
 function land(){
  if(soilCity===place)return;
  soil.setHex(0x8eaf77);
  try{
   const b=WorldBiomes.point(place.lat,place.lng);
   if(b.desert)soil.setHex(0xc7ad7c);else if(b.climate===30)soil.setHex(0xe3e8e7);
   soilCity=place;
  }catch{}
 }
 // A mapped landmark can arrive after the street's shadow map. Keep
 // analytic lot shadows until the visible square can show its casters.
 function updateDepth(){
  const waiting=plaza?.visible&&plaza.userData.waitingForLandmark;
  depthWeight.value=complete&&layer?.drawn&&!waiting?requestedDepth:0;
 }
 function resetPlaza(){
  stamp='';if(!plaza)return;
  street.remove(plaza);plaza.geometry.dispose();plaza.material.dispose();plaza=null;
 }
 // One indexed mesh, in the surveyed square's own orientation and scale.
 // The garden fallback uses the same design and tree positions as the street.
 function civicPlan(profile,b,x,z){
  if(plaza&&plazaCity!==place)resetPlaza();
  if(!plaza){
   plazaCity=place;
   const data=squarePlan(profile,b),fit=fitSquareToParcel(data,b),points=[],colors=[],ix=[],rgb=new THREE.Color();
   const put=(x,y,z,hex)=>{
    points.push(x,y,z);
    rgb.setHex(hex);colors.push(rgb.r,rgb.g,rgb.b);
   };
   function polygon(rings,y,tone){
    if(!rings?.[0]?.length)return;
    const [rim,...holes]=rings.map(r=>r.map(p=>{
     const v=fit.point(p);return new THREE.Vector2(v.x,v.z);
    }));
    const first=points.length/3,faces=THREE.ShapeUtils.triangulateShape(rim,holes);
    for(const ring of [rim,...holes])for(const p of ring)put(p.x,y,p.y,tone);
    for(const f of faces)ix.push(first+f[0],first+f[1],first+f[2]);
   }
   polygon([data.outline,...(data.holes||[])],.33,data.stone||0xc9bda7);
   for(const surface of [...(data.contextSurfaces||[]),...(data.surfaces||[])]){
    polygon(surface.rings,.52,surface.kind==='water'?0x319bb5:surface.kind==='lawn'?data.green||0x63894c:0xddd0b8);
   }
   const leaf=new THREE.IcosahedronGeometry(1,0),p=leaf.attributes.position;
   for(const tree of (data.trees||[]).slice(0,120)){
    const q=fit.point(tree);
    if(!(Math.abs(q.x)<b.width/2-2&&Math.abs(q.z)<b.depth/2-2))continue;
    for(let i=0;i<p.count;i++){
     ix.push(points.length/3);put(q.x+p.getX(i)*1.6,2.4+p.getY(i)*2,q.z+p.getZ(i)*1.6,0x45723b);
    }
   }
   leaf.dispose();
   if(data.fountain&&data.localDesign){
    const q=fit.point(data.fountain),radius=Math.min(5.4,data.fountain.radius*fit.scale);
    const first=points.length/3;
    for(let i=0;i<16;i++){
     const a=i*Math.PI/8;
     put(q.x+Math.cos(a)*radius,.85,q.z+Math.sin(a)*radius,0x319bb5);
     if(i>1)ix.push(first,first+i-1,first+i);
    }
   }
   const mesh=WorldLod.landmarks(place);
   if(mesh){
    const first=points.length/3,v=mesh.vertices;
    for(let i=0;i<v.length;i+=3)put(v[i]/100,v[i+1]/100,v[i+2]/100,mesh.colors[i/3]);
    for(const i of mesh.indices)ix.push(i+first);
   }
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
   geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(ix);
   plaza=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true}));
   plaza.userData.waitingForLandmark=!mesh&&window.SquareLodIndex?.ids[place.id]!=null;
   plaza.receiveShadow=true;
   plaza.material.onBeforeCompile=shader=>WorldLod.receive(shader,depthWeight,true);
   street.add(plaza);
  }
  plaza.position.set(x,0,z);plaza.visible=true;
 }
 function park(){
  if(task)stamp='';
  task=null;stopBake();clearTimeout(timer);
  timer=setTimeout(()=>{back=null;seedPages.clear();layer?.dispose();resetPlaza();layer=null;stamp='';},10000);
 }
 function plan(cx,cz,range){
  // Keep a margin outside the viewport. The rear plane moves with pitch.
  const bearing=azimuth-view.rotation.y,sin=Math.sin(bearing),cos=Math.cos(bearing);
  const a=Math.sin(elevation),b=Math.cos(elevation);
  return (x,z)=>{
   const dx=x-cx,dz=z-cz,along=-(dx*sin+dz*cos);
   return Math.abs(dx*cos-dz*sin)<(.62*eye.aspect)*(range+along*b)+130+range*.13&&
    Math.abs(along)*a<.62*(range+along*b)+115+range*.12;
  };
 }
 let outlines=0,outlineTriangles=0,back,drawX=0,drawZ=0,drawUnit=1;
 function alignBoxes(){
  const s=street.scale.x;
  boxes.position.set(street.position.x+drawX*s,0,street.position.z+drawZ*s);
  boxes.scale.setScalar(drawUnit*s);
 }
 function build(cx,cz,range){
  revisit=false;
  const visible=plan(cx,cz,range);
  const pack=WorldLod.current(place);
  task=null;
  if(layer&&(layer.pack!==pack||layerCity!==place)){layer.dispose();layer=null;complete=false;depthWeight.value=0;}
  layerCity=place;
  if(!layer&&pack&&window.CityModels)layer=WorldLod.layer(pack,street,false,place,depthWeight);
  // The screen centre may be empty while two entire neighbourhoods
  // are on screen. Apply the distance cap to large address sets only.
  const dense=count>quota;
  // Do not cut a square hole in the skyline at the fixed budget radius.
  // A single district already has bounded work. Visit its entire frustum
  // in centre-first order and let the pixel test cull individual houses.
  const extent=count<=D.SIZE?Infinity:(WorldLod.constrained?1390:1750);
  let span=Math.min(cartography&&dense?extent:Infinity,range*Math.max(1.85,eye.aspect*1.4));
  // Looking back from the boardwalk, the first street can already
  // be beyond the near window. Keep its roofs inside the same budget.
  const coast=D.front(place);
  const bay=cartography&&dense&&pressure<2&&layer;
  const motion=bay&&pressure===1;
  // At low angles expanding backwards would bring a second band of
  // expensive close-up facades into the bottom of the view.
  const reach=bay?THREE.MathUtils.smoothstep(range/viewport,3.7,5.7):0;
  if(reach)span=Math.min(extent*(1+(motion ? .16 : .76)*reach),range*Math.max(1.85,eye.aspect*1.4));
  if(coast?.[7]&&span<540&&elevation<.8){
   const u=D.transform(place,cx,cz,true);
   const fromStreet=Math.sign(coast[5])*(Math.abs(coast[5])===1?u.x:u.z)
     -(Math.abs(coast[5])===1?W:H)*.5;
   if(fromStreet>=0&&fromStreet<5*92)span=Math.max(span,Math.min(540,fromStreet+218));
  }
  const bearing=azimuth-view.rotation.y,sin=Math.sin(bearing),cos=Math.cos(bearing);
  const ahead=Math.min(span*.26,range*.22);
  if(!stamp){lastX=cx;lastZ=cz;}
  const offsetX=THREE.MathUtils.clamp((cx-lastX)*1.3,-ahead,ahead);
  const offsetZ=THREE.MathUtils.clamp((cz-lastZ)*1.3,-ahead,ahead);
  lastX=cx;lastZ=cz;
  const frame={x:cx,z:cz,range,flat:Math.cos(elevation),up:Math.sin(elevation),
   margin:Math.max(28,range*.18),half:eye.aspect*.51,sin,cos,h:viewport,
   scale:budgets[pressure]*(window.WorldStream?.shooting&&!pressure&&!dragging?.86:1)*(cartography&&!dense?.82:1)*(cartography&&pressure===2&&parcelPixels<1.6?1.26:1),map:cartography,radius:span};
  layer?.begin(frame);
  if(plaza)plaza.visible=false;
  // Keep the last complete silhouettes and their picking IDs visible
  // during a pan. Swap CPU arrays only on completion. The GPU buffers,
  // instance limits and draw count stay the same.
  const hold=!!(bay&&outlines&&stamp&&boxes.count&&boxes.instanceColor);
  const edges=boxes.geometry.attributes.mcEdges;
  if(hold&&!back)back={matrices:new Float32Array(limit*16),colors:new Float32Array(limit*3),
   edges:new THREE.BufferAttribute(new Float32Array(limit*4),4),ids:[]};
  const ids=hold?back.ids:links,widths=hold?back.edges:edges;
  ids.length=0;
  let j=0;
  const scale=1/range;
  function box(x,z,w,d,h,tone,y=0,id=0,localX=x,localZ=z,rows=0,ridge=0,cap=null){
   if(j===limit)return;
   if(tone===0x69717c&&w===184&&d===92){
    const c=Math.round(localX/184),r=Math.round(localZ/92);
    widths.setXYZW(j,baseStreetWidth('x',c-1)*.5,baseStreetWidth('x',c)*.5,
     baseStreetWidth('z',r-1)*.5,baseStreetWidth('z',r)*.5);
   }else if(ridge){
    widths.setXYZW(j,0,ridge<128?ridge/127:0,ridge>128?(ridge-128)/127:0,1);
   }else if(rows){
    const across=Math.max(1,Math.round(w/3.2)),along=Math.max(1,Math.round(d/3.2));
    const seed=(Math.imul(id,40503)&65535)/65536;
    if(cap==null)widths.setXYZW(j,-across,rows,along,seed);
    else{
     // Store a linear RGB byte in each integer count's fractional bits.
     // Negative Y marks a cap, leaving the room-light seed untouched.
     mat.setHex(cap);
     widths.setXYZW(j,-across-Math.round(mat.r*255)/256,-rows-Math.round(mat.g*255)/256,
      along+Math.round(mat.b*255)/256,seed);
    }
   }else widths.setXYZW(j,0,0,0,0);
   matrix.makeScale(w*scale,h*scale,d*scale).setPosition((x-cx)*scale,(y+h*.5)*scale,(z-cz)*scale);
   mat.setHex(tone);
   if(hold){
    matrix.toArray(back.matrices,j*16);mat.toArray(back.colors,j*3);
   }else{
    boxes.setMatrixAt(j,matrix);boxes.setColorAt(j,mat);
   }
   ids[j++]=id;
  }
  // At metropolitan scale draw the street grid behind the 3D focus.
  // Never iterate all the blocks of every district in the camera frustum.

  const offset=D.shift(place),curve=D.curve(place);
  // A low camera has a long sight line. Taper the sample towards the
  // horizon without increasing the number of addresses to fit or draw.
  const forward=bay?Math.min(motion?360:1740,span*1.08)*frame.flat*frame.flat:0;
  const reachX=span+forward*Math.abs(sin)+(curve?.xAxis?curve.peak*184:0);
  const reachZ=span+forward*Math.abs(cos)+(curve&&!curve.xAxis?curve.peak*92:0);
  const lowX=Math.max(offset.x-D.HALF,Math.round((cx-reachX)/W)),highX=Math.min(offset.x+D.HALF,Math.round((cx+reachX)/W));
  const lowZ=Math.max(offset.z-D.HALF,Math.round((cz-reachZ)/H)),highZ=Math.min(offset.z+D.HALF,Math.round((cz+reachZ)/H));
  const districts=[];
  const one=count<=D.SIZE,ledger=D.plots(place);
  for(let a=one?0:lowX;a<=(one?0:highX);a++)for(let b=one?0:lowZ;b<=(one?0:highZ);b++){
   const p=D.index(a,b,place);
   if(p<0||p===nativePage||!D.pageSize(place,count,p))continue;
   const {x,z}=curve?D.origin(p,place):{x:a*W,z:b*H};
   if(curve&&(Math.abs(x-cx)>span+forward+W||Math.abs(z-cz)>span+forward+H))continue;
   districts.push({p,x,z,gap:(x-cx)**2+(z-cz)**2});
  }
  const profile=WorldArchitecture.forCity(place),roofs=profile.homeRoofs;
  pavement.value.setHex(streetKits[profile.id]?.[1]??0xc4a99e);
  // The roof / garden mixture is used only below the per-lot pixel budget.
  const aggregate=roofs.map(hex=>new THREE.Color(hex).lerp(new THREE.Color(0xa6ac88),.58).getHex());
  const fine=[],roadsToWorks=new Set();
  for(const {p,x,z} of districts){
   const n=D.length(count,p);
   if(!cartography){
    for(const cell of D.access(place,p,count)){
     const spot=curve?D.bend(place,p,cell):cell;
     const dx=spot.col*184,dz=spot.row*92,u=x+dx,v=z+dz;
     if(cell.civic!==undefined)roadsToWorks.add(cell.civic);
     if(Math.abs(u-cx)>span+92||Math.abs(v-cz)>span+46||!visible(u,v))continue;
     box(u,v,184,92,.2,0x69717c,-.19,-p-1,dx,dz);
     box(u,v,168,76,.045,p?0xdac6a0:0x9abc84,.01,-p-1);
    }
   }
   for(const tile of D.tiles(place,p)){
    const dx=x+tile.x-cx,dz=z+tile.z-cz;
    if(tile.first>=n||Math.abs(dx)>span+forward+(curve?644:368)||Math.abs(dz)>span+forward+(curve?322:184))continue;
    if(Math.abs(dx*cos-dz*sin)>range*eye.aspect*.66+Math.abs(dx*sin+dz*cos)*eye.aspect*.55+(curve?820:560)+range*.22)continue;
    for(const block of tile.blocks){
     const u=x+block.x,v=z+block.z,k=block.k;
     if(block.first>=n||ledger&&!D.occupiedBlock(ledger,p,k))continue;
     const dz0=v-cz,dx0=u-cx;
     const shift=forward?Math.min(forward,Math.max(0,-dx0*sin-dz0*cos)):0;
     const a=Math.abs(dx0+shift*sin),b=Math.abs(dz0+shift*cos);
     if(a>span+92||b>span+46)continue;
     const gap=(dx0-offsetX)**2+(dz0-offsetZ)**2;
     if(!visible(u,v))continue;
     if(!cartography)box(u,v,184,92,.2,0x69717c,-.19,-p-1,block.x,block.z);
     if(reach&&a*a+b*b>span*span)continue;
     const weight=bay?1-.94*THREE.MathUtils.smoothstep(gap,span*span*.44,(span+forward)**2):1;
     fine.push({p,n,u,v,block,gap,weight});
    }
   }
  }
  fine.sort((a,b)=>a.gap-b.gap);
  const outline=WorldLod.storefronts(profile.id),api=window.CityModels?.lod;
  const pendingShops=[];
  starterShops=missingShops=0;
  if(nativePage!==0){
   const state=cityStates.get(place.id);
   const length=state?.shops??Math.max(1,Math.round(place.pop/28));
   if(!shops||shops.length!==length){
    shops=Array.from({length},(_,i)=>shopLot(i,place,count));
   }
   for(const shop of shops){
    if(Math.abs(shop.x-cx)>=span||Math.abs(shop.z-cz)>=span||!visible(shop.x,shop.z))continue;
    layer?.shop(shop,0,0,-10000-shop.id);
    if(outline&&api&&(!layer?.drawn||pack.parent)&&viewport*16/range>=3){
     const spec=api.shopSpec(shop),key=api.variant(outline,spec.key,shop),data=outline[key];
     if(!data)continue;
     const entry={ref:shop,data,sign:facadeAngle(shop)?-1:1,paint:spec.paint};
     if(pack?.models[key]?.extension){
      drawVolume(entry,0,0,-10000-shop.id,box);
      missingShops++;
     }else if(!layer?.drawn)pendingShops.push(entry);
    }
   }
   if(!works){
    works=[];
    for(let i=0;i<PUBLIC_STEPS.length;i++){
     const step=PUBLIC_STEPS[i];
     if(D.residents(place,count)<step.at)continue;
     const block=facilityBlock(i),cell=WorldTerritory.block(place,block,legacyCell,retainedBlocks);
     let kind=step.kind;
     if(step.at===320)kind=['JP','VE','DO','CU','PR','NI','PA'].includes(place.countryCode)?'baseball':'football';
     if(step.at===2200)kind=localSport[profile.id]||'local';
     works.push({i,kind,block,b:facilityBounds(block,cell)});
    }
   }
   for(const zone of works){
    const {b,i}=zone,u=b.x,v=b.z;
    if(Math.abs(u-cx)>span||Math.abs(v-cz)>span||!visible(u,v))continue;
    if(b.width>100&&!cartography&&!roadsToWorks.has(zone.block))box(u,v,184,92,.2,0x69717c,-.19,-1,b.x,b.z);
    const square=!zone.block&&zone.kind==='park'&&citySquareProfile(place);
    if(square)civicPlan(square,b,u,v);
    box(u,v,b.width,b.depth,.065,square?.stone??0xdac6a0,.055,-20000-i);
    if(!square&&zone.kind!=='park')layer?.civic(zone,b,0,0,-20000-i);
   }
  }
  const far=bay?THREE.MathUtils.smoothstep(range/viewport,6.1,9.3):0;
  const cap=cartography?Math.floor(quota*(motion ? .42 : 1)*(1-.53*far)/budgets[pressure]):quota,lots=[];
  let capacity=cap-(layer?.count||0),candidates=0;
  for(const lot of fine){
   const {p,n,u,v,block}=lot;
   const end=Math.min(n,block.end);
   const full=layer&&(cartography||capacity>=end-block.first);
   if(!cartography)box(u,v,168,76,.045,full||!layer?0x9abc84:aggregate[block.k%aggregate.length],.01,-p-1);
   if(full){
    capacity-=end-block.first;
    candidates+=lot.weight*(end-block.first);
    lots.push(lot);
   }
  }
  starterStart=j;
  for(const entry of pendingShops)drawVolume(entry,0,0,-10000-entry.ref.id,box);
  starterShops=pendingShops.length+missingShops;
  if(!layer?.drawn&&(!cartography||(!layer&&count<=D.SIZE))&&viewport*16/range>=3){
   firstVolumes(fine,profile,box,Math.min(cap,Math.floor((limit-j)/4)));
  }
  starterCount=j-starterStart;
  function publish(){
   if(hold){
    [boxes.instanceMatrix.array,back.matrices]=[back.matrices,boxes.instanceMatrix.array];
    [boxes.instanceColor.array,back.colors]=[back.colors,boxes.instanceColor.array];
    [edges.array,back.edges.array]=[back.edges.array,edges.array];
    [links,back.ids]=[ids,links];
   }
   drawX=cx;drawZ=cz;drawUnit=range;alignBoxes();
   boxes.count=j;
   for(const attr of [boxes.instanceMatrix,boxes.instanceColor,edges])if(attr&&j){
    attr.updateRange.offset=0;attr.updateRange.count=j*attr.itemSize;attr.needsUpdate=true;
   }
   boxes.boundingSphere=null;
  }
  const catalog=bay&&!starterCount&&window.CitySilhouettes?.[profile.id];
  if(!hold||!catalog||cap<=0){
   outlines=outlineTriangles=0;
   publish();
  }
  let panorama;
  if(catalog&&cap>0){
   const start=j;
   // Reuse the precomputed volumes of this exact model. Write only to
   // unused slots, in the same time slices as the regular LOD builder.
   panorama={hold,count:0,extra:motion?0:17400*frame.flat*frame.flat,threshold:65536*Math.min(1,cap*(1.41-.27*reach-.13*reach*frame.flat)/Math.max(1,candidates)),
    publish(){outlines=panorama.count;outlineTriangles=(j-start)*12;publish();}};
   frame.outline=item=>{
    const data=catalog[item.key];
    if(!data)return false;
    // Leave sub-5-pixel roofs on their filtered parcels when the shared
    // volume buffer is full. Avoid falling back to heavier meshes.
    if(j+(data.length-2)/7>limit)return item.width*viewport<5*range;
    const {ref,paint,dx,dz,id}=item;
    const caps=window.CityLodCaps?.[profile.id]?.[item.key];
    drawVolume({ref,paint,data,sign:facadeAngle(ref)?-1:1,caps},dx,dz,id,box);
    panorama.count++;
    return true;
   };
  }
  if(layer)task=fill(lots,cap,panorama);
 }
 // At this altitude one district is only a few pixels. A single indexed
 // texture carries all 6,800 possible sectors. Refresh only on growth.
 const representatives=new Int16Array(6);
 let skyline,encodedCount=0,encodedCity,encodedGrowth,encodedTerritory;
 // One filtered mask per actual district shape. Repeat the texture in world
 // space, so derivatives stay continuous at the borders on WebGL 1 as well.
 function maskTexture(){
  const t=new THREE.DataTexture(new Uint8Array(128*128*4),128,128);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
  return t;
 }
 // The road mask depends only on the 23-by-23 native grid. Reuse the
 // pixel-to-block lookup, including its half-width curbs, across cities.

 const bakedGates=new Uint8Array(5);
 function maskLookup(){
  if(maskCells)return maskCells;
  const cells=new Uint16Array(128*128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const px=(x+.5)*23/128,py=(y+.5)*23/128,col=px|0,row=py|0;
   const edge=Math.min(px-col,1+col-px,(py-row)*.5,(1+row-py)*.5);
   cells[y*128+x]=(row*23+col)*4+(edge<.052?1:0);
  }
  return maskCells=cells;
 }
 function makeMasks(u){
  const blocks=u.streets.value.image.data,cells=maskLookup();
  for(let shape=0;shape<6;shape++){
   if(representatives[shape]<0)continue;
   const gate=shape>0&&shape<5;
   // Full districts have exactly four fixed orientations. The central
   // grid and the incomplete last one always use their current addresses.
   if(gate&&bakedGates[shape])continue;
   const target=gate?u.gates.value:u.ends.value,bytes=target.image.data;
   const offset=shape*529*4;
   for(let p=0,j=gate?shape-1:shape===5?1:0;p<cells.length;p++,j+=4){
    const c=cells[p],k=offset+(c&~1);
    bytes[j]=blocks[k]?Math.min(255,255*((c&1)?.77:.95)+(blocks[k+1]-127)*.1):0;
   }
   if(gate)bakedGates[shape]=1;
   target.needsUpdate=true;
  }
 }
 // Bake just the occupied blocks into the existing mipmapped overview.
 // Use the local roof and wall palette, leaving unbuilt plots transparent.
 // Each actual street block costs one pixel, irrespective of its homes.
 function blockOverview(dst,data,mask){
  const profile=WorldArchitecture.forCity(place),colors=new Uint32Array(32);
  const road=new THREE.Color(0x515e71),wall=new THREE.Color(),tone=new THREE.Color();
  for(let i=0;i<32;i++){
   wall.setHex(profile.homeWalls[i%profile.homeWalls.length]);
   tone.setHex(profile.homeRoofs[i%profile.homeRoofs.length]).lerp(wall,.18+(i%7)*.055)
    .lerp(road,i<6?.72:.22).multiplyScalar(.76+.46*(i%5)/4).convertLinearToSRGB();
   colors[i]=0xff000000|(tone.b*255<<16)|(tone.g*255<<8)|(tone.r*255|0);
  }
  for(let i=0;i<data.length;i+=4){
   if(!data[i])continue;
   const cell=i/4,seed=data[i+3];
   let at=(cell%D.SIDE+Math.floor(cell/D.SIDE)*pixelsAcross)*23,k=data[i+1]*529*4;
   for(let z=0;z<23;z++,at+=pixelsAcross){
    for(let x=0;x<23;x++,k+=4){
     if(!mask[k])continue;
     const shade=((mask[k+1]+seed*17+x*73+z*13)>>>2)&31;
     dst[at+x]=colors[mask[k]<255?1:shade];
    }
   }
  }
 }
 // Once whole blocks are subpixel, one lookup replaces the parcel shader.
 let parcelSurface,overviewSurface,overviewMap,partial=[];
 function overviewMaterial(u){
  if(!overviewMap){
   overviewMap=new THREE.DataTexture(new Uint8Array(pixelsAcross*pixelsAcross*4),pixelsAcross,pixelsAcross);
   overviewMap.generateMipmaps=true;
   overviewMap.minFilter=THREE.LinearMipmapLinearFilter;overviewMap.magFilter=THREE.LinearFilter;
   overviewSurface=new THREE.ShaderMaterial({
    extensions:{derivatives:true},
    uniforms:{mcLight:WorldCamera.light,uOverview:{value:overviewMap},tone:u.ink,grass:u.soil},
    vertexShader:`varying vec2 coord;
     void main(){coord=vec2(uv.x,1.-uv.y)*(${D.SIDE*samplesAcross}./${pixelsAcross}.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;
     ${WorldCamera.shadeGLSL}
     uniform sampler2D uOverview;
     uniform vec3 tone,grass;
     void main(){
      ${D.trial?`
      vec2 cell=coord*${pixelsAcross}.;
      vec2 footprint=fwidth(cell);
      vec4 block=texture2D(uOverview,coord);
      if(block.a<.02)discard;
      vec3 color=block.rgb+grass*(1.-block.a);
      vec2 line=abs(fract(cell)-.5);
      vec2 inset=1.-smoothstep(vec2(.45,.405)-.5*footprint,vec2(.45,.405)+.5*footprint,line);
      vec2 lanes=mix(inset,vec2(.90,.81),smoothstep(vec2(.15,.23),vec2(.62,.7),footprint));
      float grid=lanes.x*lanes.y;
      color+=(grid-.74)*block.a*vec3(.165,.14,.10);
      gl_FragColor=mcOutput(mcTint(color)+vec3(.18,.115,.045)*mcLight.y*block.r);
      `:`
      float weight=texture2D(uOverview,coord).r;
      if(weight<.003)discard;
      vec3 district=tone*.316+vec3(.397,.421,.359);
      gl_FragColor=mcOutput(mcTint(mix(grass,district,weight)));
      `}
     }`
   });
  }
  if(!skyline.userData.overview){
   const data=u.occupancy.value.image.data,mask=u.streets.value.image.data;
   const dst=new Uint32Array(overviewMap.image.data.buffer);
   dst.fill(0);
   if(D.trial)blockOverview(dst,data,mask);
   else coarseOverview(dst,data,mask);
   overviewMap.needsUpdate=skyline.userData.overview=true;
  }
  return overviewSurface;
 }
 function coarseOverview(dst,data,mask){
   const samples=new Uint8Array(216),sizes=new Uint8Array(36);
   for(let y=0;y<23;y++)for(let x=0;x<23;x++){
    const slot=Math.floor(y*6/23)*6+Math.floor(x*6/23);
    sizes[slot]++;
    for(let shape=0;shape<6;shape++)if(mask[(shape*529+y*23+x)*4])samples[shape*36+slot]++;
   }
   const shapes=new Uint32Array(6*36*8);
   for(let j=0;j<shapes.length;j++){
    const i=j%216,n=samples[i]/sizes[i%36],tone=227+(j/216|0)*3;
    shapes[j]=Math.round(tone*n)*0x01010101;
   }
   for(let i=0;i<D.SIDE*D.SIDE;i++){
    if(!data[i*4])continue;
    let at=(i%D.SIDE+(i/D.SIDE|0)*pixelsAcross)*6;
    let src=data[i*4+1]*36+(data[i*4+3]>>5)*216;
    for(let y=0;y<6;y++,at+=pixelsAcross)for(let x=0;x<6;x++)dst[at+x]=shapes[src++];
   }
   for(const {at,p,size} of partial){
    const i=at/4,weight=size/D.length(count,p);
    let dest=(i%D.SIDE+(i/D.SIDE|0)*pixelsAcross)*6;
    for(let y=0;y<6;y++,dest+=pixelsAcross)for(let x=0;x<6;x++)
     dst[dest+x]=Math.round((dst[dest+x]&255)*weight)*0x01010101;
   }
 }
 function initSurface(){
  if(!skyline){
   // One plot per texel, shared by every district. These values encode
   // land use, never a stand-in mesh or a different building.
   const parcels=new THREE.DataTexture(new Uint8Array(256*64*4),256,64);
   const land=parcels.image.data,last=ensurePlots('house',D.SIZE-1).block;
   for(let i=0;i<=last;i++)for(let slot=0;slot<16;slot++){
    const offset=((i%32)*8+slot%8+256*((i>>5)*2+(slot>>3)))*4;
    const type=slotType(i,slot);
    land[offset]=type==='house'?255:0;
    land[offset+1]=type==='shop'?255:0;
    land[offset+2]=type==='public'?255:0;
    land[offset+3]=Math.imul((i*16+slot)^((i*16+slot)>>>5),0x9e3779b1)>>>24;
   }
   parcels.needsUpdate=true;

   const streets=new THREE.DataTexture(new Uint8Array(23*23*6*4),23,23*6);
   const baked=new THREE.DataTexture(new Uint8Array(256*64*4),256,64);
   baked.needsUpdate=true;
   const occupancy=new THREE.DataTexture(new Uint8Array(D.SIDE*D.SIDE*4),D.SIDE,D.SIDE);
   const texture=new THREE.ShaderMaterial({
    defines:founded?{MC_OCCUPIED:1}:{},
    extensions:{derivatives:true},
    uniforms:{mcSun:WorldLod.sun,baked:{value:baked},tileOrigin:{value:new THREE.Vector2(-1,-1)},mcLight:WorldCamera.light,occupied:{value:new THREE.Vector2(-1,-1)},occupancy:{value:occupancy},gates:{value:maskTexture()},ends:{value:maskTexture()},
     vacancies:{value:null},maskSize:{value:new THREE.Vector2()},
     soil:{value:new THREE.Color()},tail:{value:-1},parcels:{value:parcels},streets:{value:streets},detail:{value:0},ink:{value:new THREE.Color()}},
    vertexShader:`varying vec2 tile,lotSun; uniform vec3 mcSun;
     void main(){
      tile=vec2(uv.x,1.-uv.y)*${D.SIDE}.;
      // The plane's +Y axis points along the grid's -Z.
      lotSun=vec2(dot(mcSun,modelMatrix[0].xyz),-dot(mcSun,modelMatrix[1].xyz))/length(modelMatrix[0].xyz);
      lotSun/=max(.28,length(lotSun));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader:`varying vec2 tile,lotSun;
     ${WorldCamera.shadeGLSL}
     uniform sampler2D occupancy,streets,parcels,baked;
     #ifdef MC_OCCUPIED
     uniform sampler2D vacancies;
     uniform vec2 maskSize;
     bool vacant(vec4 data,float address){
      if(maskSize.x<1.)return false;
      float page=dot(mod(floor(data.rb*255.+.5),128.),vec2(1.,128.))-1.;
      if(page<0.)return false;
      float cols=maskSize.x/16.;
      vec2 pos=vec2(mod(page,cols)*16.+mod(floor(address/32.),16.),
                    floor(page/cols)*17.+floor(address/512.));
      vec4 bits=texture2D(vacancies,(pos+.5)/maskSize);
      float index=mod(floor(address/8.),4.);
      float channel=index<.5?bits.r:index<1.5?bits.g:index<2.5?bits.b:bits.a;
      return mod(floor(floor(channel*255.+.5)/exp2(mod(address,8.))),2.)<.5;
     }
     #endif
     uniform vec2 tileOrigin;
     uniform sampler2D gates,ends;
     uniform float detail,tail;
     uniform vec2 occupied;
     uniform vec3 soil;
     uniform vec3 ink;
     void main(){
      vec2 span=fwidth(tile)*23.;
      vec4 data=texture2D(occupancy,(floor(tile)+.5)/${D.SIDE}.);
      if(data.r<.001||all(equal(floor(tile),occupied)))discard;
      vec2 local=fract(tile);
      float kind=floor(data.g*255.+.5);
      vec3 road=vec3(.303,.338,.411);
      vec3 roof=mix(ink,vec3(.65,.69,.55),.56+data.a*.10);
      vec3 color=soil;
      float lamps=0.;
      if(detail<1.){
       vec4 m=texture2D(gates,tile);
       vec2 n=texture2D(ends,tile).rg;
       float mask=kind<.5?n.x:kind<1.5?m.x:kind<2.5?m.y:kind<3.5?m.z:kind<4.5?m.w:n.y;
       vec3 district=mix(road,roof,.81);
       float occupancyRatio=smoothstep(.02,.84,mask)*(.81+.22*mask);
       // Keep courtyards and roads legible in the filtered mip chain.
       district=mix(road,roof,smoothstep(.71,.95,mask)*.64+.24);
       // Soften the repeated layout once a whole district spans a few pixels.
       float subpixel=smoothstep(.9,3.8,max(span.x,span.y));
       if(kind>.5&&kind<4.5)occupancyRatio=mix(occupancyRatio,.81,subpixel*.88);
       if(occupancyRatio<.001&&detail<.001)discard;
       color=mix(soil,district,occupancyRatio);
      }
      if(detail>.001){
       vec2 q=local*23.,uv=(floor(q)+.5)/23.;
       vec4 block=texture2D(streets,vec2(uv.x,(kind+uv.y)/6.));
       if(block.r<.001)discard;
       vec2 f=fract(q),d=min(f,1.-f);
       vec2 aa=clamp(span*.5,.006,.22);
       vec2 grass=smoothstep(vec2(.045,.09)-aa,vec2(.045,.09)+aa,d);
       float street=grass.x*grass.y;
       vec2 lots=vec2(8.,2.);
       vec2 lot=clamp((f-.5)*vec2(1.12,1.19)+.5,.001,.999)*lots;
       vec2 loc=floor(block.ba*255.+.5)/32.+(floor(lot)+.5)/vec2(256.,64.);
       vec4 useType=texture2D(parcels,loc);
       vec2 yard=abs(fract(lot)-.5);

       // Project both lot axes. On a slant one can still cover many
       // pixels after the other has been compressed by perspective.
       vec2 footprint=span*lots;
       float small=smoothstep(.38,1.19,sqrt(footprint.x*footprint.y));
       float clear=1.-smoothstep(.20,.64,max(footprint.x,footprint.y));
       float tint=fract(useType.a+data.a*.71);
       vec2 inset=vec2(.385,.375)+vec2(.035,.06)*(tint-.5);
       vec2 blur=clamp(.5*footprint,.006,.42);
       vec2 edge=smoothstep(inset-blur,inset+blur,yard);
       vec3 lawn=vec3(.326,.53,.323);
       vec3 home=mix(ink,vec3(.94,.835,.68),.14+tint*.62);
       // Once a district is ready, sample its original coloured roofs.
       // Under grazing angles keep low-frequency rows instead of aliasing.
       float readable=1.-smoothstep(.72,1.52,max(footprint.x,footprint.y));
       vec4 roofLot=vec4(0.);
       if(readable>0.&&all(equal(floor(tile),tileOrigin)))roofLot=texture2D(baked,loc);
       float fidelity=step(.001,roofLot.a)*readable;
       home=mix(home,roofLot.rgb,fidelity);
       float facingSun=dot(fract(lot)-.5,lotSun);
       float daylight=clear*(1.-mcLight.y)*(1.-.6*mcLight.z);
       float sun=smoothstep(-.14,.14,facingSun);
       float eave=smoothstep(.255-blur.y,.275+blur.y,-facingSun);
       home*=1.+daylight*((sun-.48)*.41-.19*eave);
       home*=mix(vec3(1.),vec3(1.18,1.04,.94),clear*mcLight.x*sun);
       float shadeLength=clamp(roofLot.a*3.,.05,.41);
       float contact=smoothstep(.08,.38,-facingSun+shadeLength);
       lawn*=1.-daylight*(.10*(1.-sun)+.29*contact);
       vec3 blockColor=mix(home,lawn,max(edge.x,edge.y));
       // No house on an unallocated slot of the last block.
       float address=dot(floor(block.ba*255.+.5),vec2(16.,512.))+dot(floor(lot),vec2(1.,8.));
       bool emptyLot=block.r<.75||(data.b>.5&&useType.r>.5&&address>tail);
       #ifdef MC_OCCUPIED
       if(!emptyLot&&useType.r>.5)emptyLot=vacant(data,address);
       #endif
       if(emptyLot)blockColor=lawn;
       else lamps=detail*street*useType.r*(1.-max(edge.x,edge.y))*(.04+.18*useType.a);
       blockColor=mix(blockColor,vec3(.78,.74,.62),useType.b);
       blockColor=mix(blockColor,vec3(.62,.67,.53),useType.g*.86);

       // Retain the row of addresses along the other axis after one
       // has become subpixel, especially when looking down the shore.
       vec2 legible=1.-smoothstep(vec2(.26),vec2(.94),footprint);
       vec2 rowLight=legible*(vec2(.5)-edge);
       float facing=dot(rowLight,vec2(.30,.38))+(tint-.5)*.33*min(legible.x,legible.y);
       // Four pairs of roofs on each of the two real rows. Integrate
       // the shaded and sunlit sides separately in screen space, so
       // rotating the camera never freezes the whole row into one tile.
       vec2 pairs=f*vec2(4.,2.),width=span*vec2(4.,2.);
       vec2 visible=1.-smoothstep(vec2(.38),vec2(1.08),width);
       vec2 localRoof=fract(pairs)-.5;
       vec2 shade=localRoof*(1.-smoothstep(vec2(.24),vec2(.5),abs(localRoof)));
       float light=dot(shade*visible,lotSun)*.83*(1.-mcLight.y);
       float seed=fract(block.g+data.a*.71);
       float warm=fract(seed+dot(floor(pairs),vec2(.371,.693)));
       float group=min(visible.x,visible.y);
       vec3 pale=vec3(.925,.848,.728);
       vec3 average=mix(ink,pale,.28+.36*seed+.24*(warm-.5)*group)*(.91+facing+light);
       lamps=emptyLot?0.:mix(lamps,street*detail*useType.r*(.026+.11*group*step(.61,warm)),small);
       average=mix(average,mix(home,lawn,.30),.81*fidelity);
       if(emptyLot)average=lawn;
       average=mix(average,vec3(.85,.79,.63),useType.b*.7);
       vec3 apron=mix(lawn,vec3(.78,.74,.62),step(.65,block.r));
       vec3 parcel=block.r<.75?apron:mix(blockColor,average,small);

       // Foreshortening erases one direction well before the other.
       vec2 avenue=mix(grass,vec2(.91,.82),smoothstep(vec2(.15,.23),vec2(.62,.7),span));
       float grid=mix(avenue.x*avenue.y,.75,.66*smoothstep(.071,.29,max(span.x,span.y)));
       float curb=clamp(4.*street*(1.-street),0.,1.)*clear;
       // Project a warm glint at the kerb beside occupied lots, with
       // anti-aliasing from the same derivatives as the street.
       if(!emptyLot){
        float bulb=(1.-smoothstep(.02,.07+aa.x,abs(fract(lot.x*.5)-.5)))*
                   (1.-smoothstep(.02,.06+aa.y,abs(d.y-.095)));
        lamps+=bulb*detail*(1.-small)*.83;
       }
       color=mix(color,mix(road,parcel,grid)+vec3(.11,.097,.083)*curb,detail);
      }

      // The city fades into the same cool aerial perspective as the
      // relief at the horizon, never into a hard-edged brown patch.
      color=mix(color,vec3(.47,.59,.69),.38*smoothstep(.18,.95,max(span.x,span.y)));
      gl_FragColor=mcOutput(mcTint(color)+vec3(1.,.65,.24)*(lamps*mcLight.y));
     }`});
   parcelSurface=texture;
   skyline=new THREE.Mesh(new THREE.PlaneGeometry(D.SIDE*W,D.SIDE*H),texture);
   skyline.rotation.x=-Math.PI*.5;skyline.visible=false;view.add(skyline);
  }
 }
 // Compile only the reusable parcel shader, with no city hierarchy, texture
 // uploads or extra render pass. The panorama remains demand-only.
 function primeSurface(r){
  if(!r?.compile||skyline||document.hidden||dragging)return;
  if(!view)init();
  initSurface();
  maskLookup();
  warm(r,skyline);
 }
 // Split only at a change in street offset. The UVs remain in address
 // space for both mipmapped roofs and the parcel shader. One draw call.
 function alignSurface(){
  const c=D.curve(place);
  const entry=c&&D.front(place);
  if((skyline.userData.curve||null)===entry)return;
  skyline.userData.curve=entry;
  const w=D.SIDE*W,h=D.SIDE*H;
  const old=skyline.geometry;
  if(!c)skyline.geometry=new THREE.PlaneGeometry(w,h);
  else{
   const points=[],uv=[],indices=[],n=c.values.length;
   for(let i=0,j;i<n;i=j){
    const shift=c.values[i]*c.unit;
    j=i+1;
    while(j<n&&c.values[j]===c.values[i])j++;
    const l=c.xAxis?0:i/n,r=c.xAxis?1:j/n,t=c.xAxis?i/n:0,b=c.xAxis?j/n:1;
    const k=points.length/3;
    const x=(l-.5)*w+(c.xAxis?shift:0),y=(.5-t)*h-(c.xAxis?0:shift);
    const x1=x+(r-l)*w,y1=y-(b-t)*h;
    points.push(x,y,0,x,y1,0,x1,y1,0,x1,y,0);
    uv.push(l,1-t,l,1-b,r,1-b,r,1-t);
    indices.push(k,k+1,k+3,k+1,k+2,k+3);
   }
   const mesh=new THREE.BufferGeometry();
   mesh.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
   mesh.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
   mesh.setIndex(indices);skyline.geometry=mesh;
  }
  old.dispose();
 }
 function distantSurface(cx,cz,range){
  initSurface();alignSurface();
  const u=parcelSurface.uniforms;
  // At subpixel sizes the same real street mask is already integrated
  // and mipmapped. Keep independent projected silhouettes for tall buildings.
  const filtered=pressure>0&&parcelPixels<=(pressure===2 ? .76 : .51);
  u.detail.value=filtered?0:1-THREE.MathUtils.smoothstep(range/viewport,22,58);
  u.soil.value.copy(soil).convertLinearToSRGB();
  if(encodedCount!==count||encodedCity!==place||encodedGrowth!==window.WorldGrowth||encodedTerritory!==WorldTerritory.ready){
   encodedTerritory=WorldTerritory.ready;
   encodedGrowth=window.WorldGrowth;
   encodedCity=place;
   const roofs=WorldArchitecture.forCity(place).homeRoofs;
   u.ink.value.setHex(roofs[0]).lerp(new THREE.Color(roofs[1]),.5).convertLinearToSRGB();
   const map=u.occupancy.value,bytes=map.image.data;
   const final=ensurePlots('house',(count-1)%D.SIZE);
   u.tail.value=final.block*16+final.slot;
   // Encode masks and neighbourhood colours in one pass, even at 34M.
   partial=D.occupancy(place,count,bytes,representatives);
   if(founded){
    u.vacancies.value?.dispose();
    u.vacancies.value=null;u.maskSize.value.set(0,0);
    const bits=D.parcelBits(place,partial);
    if(bits){
     const t=new THREE.DataTexture(bits.bytes,bits.width,bits.height);
     t.needsUpdate=true;u.vacancies.value=t;u.maskSize.value.set(bits.width,bits.height);
    }
   }
   encodedCount=count;
   const plan=u.streets.value,mask=plan.image.data;
   mask.fill(0);
   for(let shape=0;shape<representatives.length;shape++){
    const p=representatives[shape];
    if(p<0)continue;
    const n=D.length(count,p);
    const end=ensurePlots('house',n-1).block;
    for(let i=0;i<=end;i++){
     const {col,row}=p?D.gridBlock(p,i,place):WorldTerritory.block(place,i,legacyCell,retainedBlocks,true);
     const index=(shape*529+col+11+(row+11)*23)*4;
     mask[index]=255;mask[index+1]=i*79&255;mask[index+2]=i%32;mask[index+3]=i>>5;
    }
   }
   // The centre has its own mask. Reserve half intensity for road
   // extensions without a lot. Other sectors start on block zero.
   for(const {col,row,civic} of D.access(place,0,count)){
    mask[(col+11+(row+11)*23)*4]=civic!==undefined?180:127;
   }
   skyline.userData.overview=skyline.userData.filtered=false;
   plan.needsUpdate=map.needsUpdate=true;
  }
  const stay=skyline.material===overviewSurface;
  const small=range>viewport*(D.trial?(stay?50:58):(stay?100:116));
  skyline.material=small?overviewMaterial(u):parcelSurface;
  if(!small&&u.detail.value<1&&!skyline.userData.filtered){makeMasks(u);skyline.userData.filtered=true;}
  const offset=D.shift(place);
  if(nativePage>=0){
   const {x,z}=D.sector(nativePage,place);
   u.occupied.value.set(x+D.HALF-offset.x,z+D.HALF-offset.z);
  }else u.occupied.value.set(-1,-1);
  skyline.position.set((offset.x*W-cx)/range,-.0001,(offset.z*H-cz)/range);skyline.scale.setScalar(1/range);
  skyline.visible=true;
 }
 function update(r,record,budget){
  if(!record){
   if(view?.visible){view.visible=false;park();}
   return;
  }
  if(!view)init();
  if(place!==record.city||count!==record.count){
   complete=false;
   if(place!==record.city){
    layer?.dispose();layer=null;resetPlaza();boxes.count=0;
   }else layer?.clear();
   stopBake(true);seedPages.clear();starterCount=0;place=record.city;count=record.count;stamp='';task=null;
   shops=works=null;view.userData.cityId=place.id;
  }
  if(nativePage!==(record.nativePage??-1)){
   nativePage=record.nativePage??-1;
   complete=false;
   task=null;stamp='';layer?.clear(true);
  }
  quota=budget;
  // A just-released street can still be showing only the first few
  // silhouettes. Do not project missing owners onto empty grass.
  requestedDepth=record.shadowWeight||0;
  depthWeight.page.value=record.shadowPage??-1;
  const {x:cx,z:cz,distance}=record;
  const w=WorldCamera.world();
  view.visible=true;
  view.rotation.y=-(record.f.turn||0);
  view.position.copy(w.origin);
  view.position.y+=WorldRegion.lift(place);
  view.scale.setScalar(w.range);
  WorldBeach.furnish(view,record);
  if(timer){clearTimeout(timer);timer=null;}
  const h=r.domElement.clientHeight||innerHeight;
  const aspect=(r.domElement.clientWidth||innerWidth)/h;
  viewport=h;
  // Measure on the actual drawing buffer, not the CSS screen. A slow
  // swipe can make a whole plot smaller than a single raster sample.
  parcelPixels=16*r.domElement.height/distance;

  const pixels=16*h/distance;
  depthWeight.coverage.value=THREE.MathUtils.smoothstep(pixels,5.6,8.5);
  cartography=count>0&&(distance>(cartography?1270:1550)||pixels<(cartography?8.3:7.1)||
   (count>WorldLod.cap&&distance>(cartography?870:1050)));
  // Under sustained frame pressure tiny lots are still drawn by the
  // exact parcel texture. Restore their extrusions on the first idle draw.
  const coast=D.front(place)?.[7];
  const cutoff=coast&&pressure<2 ? (pressure ? .94 : .78) :
   WorldLod.constrained&&pressure ? 1.4+pressure*.25 : 1;
  // Under pressure evaluate roofs against the actual number of pixels.
  // Never inflate the work because the composited canvas is scaled up.
  const projected=pressure?Math.min(pixels,parcelPixels):pixels;
  boxes.visible=!cartography||projected>cutoff*(boxes.visible?1.48:1.72);
  street.visible=boxes.visible;
  land();
  street.position.set(-cx/distance,0,-cz/distance);street.scale.setScalar(1/distance);
  if(skyline)skyline.visible=false;
  // A low view from the sand looks past the budget for 3D houses.
  // Keep the address mask underneath, including when there is no
  // occupied sector under the centre of the camera.
  const alongBeach=count>0&&elevation<.9&&D.front(place)?.[7];
  if(cartography||nativePage>=0||alongBeach)distantSurface(cx,cz,distance);
  if(cartography&&skyline?.visible&&parcelPixels>.61&&record.page!==nativePage)
   roofPage(Math.max(0,record.page));
  else if(cartography&&skyline?.visible&&parcelPixels>.61&&nativePage<0)roofPage(0);
  if(!boxes.visible){
   task=null;stamp='';
   if(layer&&layerCity!==place){layer.dispose();layer=null;resetPlaza();}
  }
  const key=[place.id,count,aspect,h,window.WorldStream?.shooting&&!dragging,pressure,pressure===2&&parcelPixels<1.6,quota,cartography,Math.round(azimuth*5),Math.round(elevation*7)].join('/');
  const drift=Math.max(Math.abs(anchorX-cx),Math.abs(anchorZ-cz))/unit;
  // Finish a pending strip during a swipe. Abandon it on large jumps.
  const advanceView=task?drift>.52||distance<unit*.62||distance>unit*1.55:
    drift>.16||distance<unit*.83||distance>unit*1.18;
  if(boxes.visible&&(stamp!==key||advanceView)){
   anchorX=cx;anchorZ=cz;unit=distance;
   build(cx,cz,unit);stamp=key;
  }

  updateDepth();
  alignBoxes();
 }
 // Same published addresses as picking. Links after count may belong to
 // clipped instances or to an unfinished replacement for this window.
 function hasHome(id,accept){
  if(!view?.visible||!boxes.visible||!Number.isSafeInteger(id)||id<1)return false;
  for(let i=links.indexOf(id);i>=0&&i<boxes.count;i=links.indexOf(id,i+1))
   if(accept(boxes,i))return true;
  if(street.visible)for(const mesh of street.children){
   if(!mesh.visible||!mesh.count||!mesh.userData.lodIds)continue;
   const i=mesh.userData.lodIds.indexOf(id);
   if(i>=0&&i<mesh.count&&accept(mesh,i))return true;
  }
  return false;
 }
 function pick(e){
  if(!view?.visible)return;
  const rect=renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-rect.left)*2/rect.width-1,y:1-(e.clientY-rect.top)*2/rect.height},eye);
  // Compare intersections across all visible windows in world units.
  const point=hit=>{
   const {x,z}=view.worldToLocal(hit.point.clone());
   return {depth:hit.distance,city:place,x,z};
  };
  if(boxes.visible){
   const hit=ray.intersectObjects(street.children.filter(mesh=>mesh.visible&&mesh.userData.lodIds),false)[0];
   if(hit)return {id:hit.object.userData.lodIds[hit.instanceId],...point(hit)};
   const first=ray.intersectObject(boxes,false)[0];
   if(first&&links[first.instanceId])return {id:links[first.instanceId],...point(first)};
  }
  if(skyline?.visible){
   const hit=ray.intersectObject(skyline,false)[0];
   if(!hit)return;
   const offset=D.shift(place);
   const page=D.index(Math.floor(hit.uv.x*D.SIDE)-D.HALF+offset.x,Math.floor((1-hit.uv.y)*D.SIDE)-D.HALF+offset.z,place);
   if(page<0||page===nativePage||!D.pageSize(place,count,page))return;
   return {id:-page-1,...point(hit)};
  }
 }
 return {prime,primeSurface,update,resetPlaza,pick,advance,hasHome,
  forget(changed){
   // A transfer can change the gaps without changing the highest address
   // or the population. Invalidate the occupancy texture even in that case.
   if(encodedCity&&changed.has(encodedCity.id))encodedCity=null;
   if(!place||!changed.has(place.id))return;
   this.reset();
   seedPages.clear();complete=false;starterCount=0;shops=works=null;
   if(boxes)boxes.count=0;
  },
  refine(profile){
   if(profile&&(!place||WorldArchitecture.forCity(place).id!==profile))return;
   if(task)revisit=true;else stamp='';
  },
  pressure(value){pressure=value;},
  get levels(){const a=layer?.levels.slice()||[];if(!street?.visible)return a.fill(0);if(outlines)a[0]=outlines;return a;},
  get pending(){return !!task||!!(baking&&!pressure&&!dragging)},reset(){task=null;stopBake(true);stamp='';layer?.clear()},
  get starter(){return boxes?.visible?starterCount:0},get starterShops(){return boxes?.visible?starterShops:0},
  get instances(){return boxes?.visible?boxes.count+(layer?.drawn||0):0},
  get models(){return street?.visible?(layer?.drawn||0)+outlines:0},
  get triangles(){return street?.visible?(layer?.triangles||0)+outlineTriangles:0}};
 }
 // Pool size caps GPU memory. Time and instance budgets are shared by all
 // windows, including windows for different profiles across a border.
 const pool=[],drawn=new Map();
 let framePressure=0,next=0;
 function allocate(){
  const item=windowLayer();item.pressure(framePressure);pool.push(item);
  return item;
 }
 function update(r,windows){
  for(const [city,item] of drawn)if(!windows.has(city)){
   item.update(r,null);drawn.delete(city);
  }
  const used=new Set(drawn.values());
  let weight=0;
  for(const a of windows.values())weight+=a.weight;
  for(const [city,a] of windows){
   let item=drawn.get(city);
   if(!item){
    item=pool.find(v=>!used.has(v))||allocate();
    used.add(item);drawn.set(city,item);
   }
   item.update(r,a,Math.floor(WorldLod.cap*a.weight/weight));
  }
  advance();
 }
 function advance(){
  for(let i=0;i<pool.length;i++){
   const item=pool[next++%pool.length];
   if(item.pending)return item.advance();
  }
  return false;
 }
 function pick(event){
  let nearest;
  for(const item of drawn.values()){
   const hit=item.pick(event);
   if(hit&&(!nearest||hit.depth<nearest.depth))nearest=hit;
  }
  return nearest;
 }
 const each=method=>arg=>{for(const item of pool)item[method](arg);};
 const sum=prop=>{let n=0;for(const item of drawn.values())n+=item[prop];return n;};
 window.WorldBlocks={prime:r=>(pool[0]||allocate()).prime(r),primeSurface:r=>(pool[0]||allocate()).primeSurface(r),
  forget(changed){
   for(const key of summaries.keys())if(changed.has(key.slice(0,key.indexOf('/'))))summaries.delete(key);
   each('forget')(changed);
  },
  update,resetPlaza:each('resetPlaza'),refine:each('refine'),
  hasHome:(city,id,accept)=>drawn.get(city)?.hasHome(id,accept)??false,
  get roofPages(){return summaries.size},get roofLots(){let n=0;for(const entry of summaries.values())n+=entry.count;return n},
  pressure(value){framePressure=value;for(const item of pool)item.pressure(value);},
  get levels(){return Array.from(drawn.values()).flatMap(item=>item.levels)},
  pick,advance,get pending(){return pool.some(item=>item.pending)},reset(){revision++;summaries.clear();each('reset')();},
  get starterShops(){return sum('starterShops')},get starter(){return sum('starter')},get instances(){return sum('instances')},get models(){return sum('models')},get triangles(){return sum('triangles')},
  get windows(){return Array.from(drawn,([city,item])=>({id:city.id,instances:item.instances,models:item.models}))}};
})();
