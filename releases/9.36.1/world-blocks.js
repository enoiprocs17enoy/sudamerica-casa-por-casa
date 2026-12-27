/* A bounded, camera-relative view of C6 districts. The same allocation and
   road axes feed the original street models and the distant instances. */
(function(){
 'use strict';
 const D=WorldDistricts,W=D.WIDTH,H=D.DEPTH;
 const limit=12000;
 let view,eye,boxes,matrix,mat,ground,links=[],stamp='',ray;
 let anchorX=0,anchorZ=0,unit=1;
 function init(){
  view=new THREE.Scene();
  view.background=new THREE.Color(0xb9dcf5);
  view.fog=new THREE.Fog(0xc3deed,2,5);
  eye=new THREE.PerspectiveCamera(53,1,.007,7);
  const sun=new THREE.DirectionalLight(0xffeed9,1.55);
  sun.position.set(-.6,.95,.42);
  view.add(sun,new THREE.HemisphereLight(0xfff8ec,0x8094ac,1.55));
  ground=new THREE.Mesh(new THREE.PlaneGeometry(18,18),new THREE.MeshLambertMaterial({color:0x79aa69}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.0002;view.add(ground);
  boxes=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial(),limit);
  street=new THREE.Group();view.add(street);
  boxes.frustumCulled=false;matrix=new THREE.Matrix4();mat=new THREE.Color();
  ray=new THREE.Raycaster();view.add(boxes);
 }
 let layer,street,timer,plaza,plazaCity,layerCity,task;
 function advance(){
  if(!task)return false;
  const until=performance.now()+(dragging?2.2:4);
  do{
   const next=task.next();
   if(next.done){task=null;return true;}
   if(next.value)return true;
  }while(performance.now()<until);
  return false;
 }
 function* fill(lots,range){
  // First show the closest street. During motion keep the previous
  // neighbourhood in view while the new border is being assembled.
  const cold=!layer.drawn;
  let priority=cold&&lots.length>30;
  for(const {p,n,u,v,block} of lots){
   for(let i=block.first;i<Math.min(n,block.end);i++){
    layer.home(p,i,u,v,block,ensurePlots('house',i).slot);
   }
   if(priority&&layer.count>=150){
    priority=false;yield* layer.prepare();layer.finish(range<540);yield true;
   }
   yield;
  }
  yield* layer.prepare();
  layer.finish(range<540&&layer.count<950);
 }

 // A single mipmapped field texture, anchored in city coordinates.
 // No extra draw calls, procedural fragment noise or moving grass.
 function land(cx,cz,range){
  if(!ground.material.map){
   const n=128,bytes=new Uint8Array(n*n*4);
   for(let x=0;x<n;x++)for(let y=0;y<n;y++){
    const k=(y*n+x)*4;
    const field=((x>>4)*997^(y>>3)*277)%29;
    bytes[k]=bytes[k+1]=bytes[k+2]=218+field+((x*217+y*83)%7);
    bytes[k+3]=255;
   }
   const map=new THREE.DataTexture(bytes,n,n);
   map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
   map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;
   ground.material.map=map;ground.rotation.z=.26;
  }
  if(ground.userData.city!==currentCity){
   let color=0x8eaf77;
   try{
    const b=WorldBiomes.point(currentCity.lat,currentCity.lng);
    if(b.desert)color=0xc7ad7c;else if(b.climate===30)color=0xe3e8e7;
    ground.userData.city=currentCity;
   }catch{}
   ground.material.color.setHex(color);
  }
  const map=ground.material.map,span=3600;
  map.repeat.setScalar(18*range/span);
  map.offset.set((cx*.96639-cz*.25708)/span-.5*map.repeat.x,(-cz*.96639-cx*.25708)/span-.5*map.repeat.y);
 }
 function resetPlaza(){
  stamp='';if(!plaza)return;
  street.remove(plaza);plaza.geometry.dispose();plaza.material.dispose();plaza=null;
 }
 // One indexed mesh, in the surveyed square's own orientation and scale.
 // The garden fallback uses the same design and tree positions as the street.
 function civicPlan(profile,b,x,z){
  if(plaza&&plazaCity!==currentCity)resetPlaza();
  if(!plaza){
   plazaCity=currentCity;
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
   const mesh=WorldLod.landmarks(currentCity);
   if(mesh){
    const first=points.length/3,v=mesh.vertices;
    for(let i=0;i<v.length;i+=3)put(v[i]/100,v[i+1]/100,v[i+2]/100,mesh.colors[i/3]);
    for(const i of mesh.indices)ix.push(i+first);
   }
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
   geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(ix);
   plaza=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true}));
   street.add(plaza);
  }
  plaza.position.set(x,0,z);plaza.visible=true;
 }
 function park(){
  task=null;clearTimeout(timer);
  timer=setTimeout(()=>{layer?.dispose();resetPlaza();layer=null;stamp='';},10000);
 }
 function plan(cx,cz,range){
  // Keep a margin outside the viewport. The rear plane moves with pitch.
  const sin=Math.sin(azimuth),cos=Math.cos(azimuth);
  const a=Math.sin(elevation),b=Math.cos(elevation);
  return (x,z)=>{
   const dx=x-cx,dz=z-cz,along=-(dx*sin+dz*cos);
   return Math.abs(dx*cos-dz*sin)<(.62*eye.aspect)*(range+along*b)+130+range*.13&&
    Math.abs(along)*a<.62*(range+along*b)+115+range*.12;
  };
 }
 function build(cx,cz,range){
  const visible=plan(cx,cz,range);
  const pack=WorldLod.current(currentCity);
  task=null;
  if(layer&&(layer.pack!==pack||layerCity!==currentCity)){layer.dispose();layer=null;}
  layerCity=currentCity;
  if(!layer&&pack&&window.CityModels)layer=WorldLod.layer(pack,street);
  layer?.begin();
  if(plaza)plaza.visible=false;
  let j=0;
  links.length=0;
  const scale=1/range;
  function box(x,z,w,d,h,tone,y=0,id=0){
   if(j===limit)return;
   matrix.makeScale(w*scale,h*scale,d*scale).setPosition((x-cx)*scale,(y+h*.5)*scale,(z-cz)*scale);
   boxes.setMatrixAt(j,matrix);boxes.setColorAt(j,mat.setHex(tone));links[j++]=id;
  }
  // At metropolitan scale draw the street grid behind the 3D focus.
  // Never iterate all the blocks of every district in the camera frustum.
  const span=Math.min(skyline?.visible?1200:Infinity,range*Math.max(1.85,eye.aspect*1.4));
  const lowX=Math.max(-41,Math.round((cx-span)/W)),highX=Math.min(41,Math.round((cx+span)/W));
  const lowZ=Math.max(-41,Math.round((cz-span)/H)),highZ=Math.min(41,Math.round((cz+span)/H));
  const districts=[];
  for(let a=lowX;a<=highX;a++)for(let b=lowZ;b<=highZ;b++){
   const p=D.index(a,b,currentCity);
   if(p<0||p*D.SIZE>=count)continue;
   const x=a*W,z=b*H;
   districts.push({p,x,z,gap:(x-cx)**2+(z-cz)**2});
  }
  const profile=WorldArchitecture.forCity(currentCity),roofs=profile.homeRoofs;
  // The roof / garden mixture is used only below the per-lot pixel budget.
  const aggregate=roofs.map(hex=>new THREE.Color(hex).lerp(new THREE.Color(0xa6ac88),.58).getHex());
  const fine=[];
  for(const {p,x,z} of districts){
   const n=D.length(count,p);
   for(const tile of D.tiles(currentCity,p)){
    const dx=x+tile.x-cx,dz=z+tile.z-cz;
    if(tile.first>=n||Math.abs(dx)>span+368||Math.abs(dz)>span+184)continue;
    for(const block of tile.blocks){
     const u=x+block.x,v=z+block.z,k=block.k;
     if(block.first>=n||Math.abs(u-cx)>span+92||Math.abs(v-cz)>span+46)continue;
     const gap=(u-cx)**2+(v-cz)**2;
     if(!visible(u,v))continue;
     box(u,v,184,92,.2,0x69717c,-.19,-p-1);
     fine.push({p,n,u,v,block,gap});
    }
   }
  }
  fine.sort((a,b)=>a.gap-b.gap);
  {
   const o=D.origin(districtPage,currentCity);
   for(const shop of shopPurchases){
    const u=o.x+shop.x,v=o.z+shop.z;
    if(visible(u,v))layer?.shop(shop,o.x,o.z,-districtPage-1);
   }
   for(const zone of publicZones()){
    const b=facilityBounds(zone.block),u=o.x+b.x,v=o.z+b.z;
    if(!visible(u,v))continue;
    if(b.width>100)box(u,v,184,92,.2,0x69717c,-.19,-districtPage-1);
    const square=!zone.block&&zone.kind==='park'&&citySquareProfile(currentCity);
    if(square)civicPlan(square,b,u,v);
    box(u,v,b.width,b.depth,.065,square?.stone??0xdac6a0,.055,-districtPage-1);
    if(!square&&zone.kind!=='park')layer?.civic(zone,b,o.x,o.z,-districtPage-1);
   }
  }
  const cap=WorldLod.cap,lots=[];
  let capacity=cap-(layer?.count||0);
  for(const {p,n,u,v,block} of fine){
   const end=Math.min(n,block.end);
   const full=layer&&capacity>=end-block.first;
   box(u,v,168,76,.045,full||!layer?0x9abc84:aggregate[block.k%aggregate.length],.01,-p-1);
   if(full){capacity-=end-block.first;lots.push({p,n,u,v,block});}
  }
  if(layer)task=fill(lots,range);
  boxes.count=j;
  for(const attr of [boxes.instanceMatrix,boxes.instanceColor])if(attr&&j){
   attr.updateRange.offset=0;attr.updateRange.count=j*attr.itemSize;attr.needsUpdate=true;
  }
  boxes.boundingSphere=null;
 }
 // At this altitude one district is only a few pixels. A single indexed
 // texture carries all 6,800 possible sectors. Refresh only on growth.
 let skyline,encodedCount=0,encodedCity;
 function distantSurface(cx,cz,range){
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
    land[offset+3]=(i*157+slot*71)&255;
   }
   parcels.needsUpdate=true;

   const streets=new THREE.DataTexture(new Uint8Array(23*23*6*4),23,23*6);
   const occupancy=new THREE.DataTexture(new Uint8Array(D.SIDE*D.SIDE*4),D.SIDE,D.SIDE);
   const texture=new THREE.ShaderMaterial({
    extensions:{derivatives:true},
    uniforms:{occupancy:{value:occupancy},parcels:{value:parcels},streets:{value:streets},detail:{value:0},ink:{value:new THREE.Color()}},
    vertexShader:`varying vec2 tile;
     void main(){tile=vec2(uv.x,1.-uv.y)*83.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tile;
     uniform sampler2D occupancy,streets,parcels;
     uniform float detail;
     uniform vec3 ink;
     void main(){
      vec2 span=fwidth(tile)*23.;
      vec4 data=texture2D(occupancy,(floor(tile)+.5)/83.);
      if(data.r<.001)discard;
      vec2 local=fract(tile);
      vec2 edges=min(local,1.-local);
      vec3 road=vec3(.39,.42,.46);
      float arterial=smoothstep(.002,.021,min(edges.x,edges.y));
      vec3 roof=mix(ink,vec3(.68,.70,.57),.48+data.a*.23);
      vec3 color=mix(road,roof,.42+.58*arterial);
      if(detail>.001){
       vec2 q=local*23.,uv=(floor(q)+.5)/23.;
       float kind=floor(data.g*255.+.5);
       vec4 block=texture2D(streets,vec2(uv.x,(kind+uv.y)/6.));
       if(block.r<.001&&detail>.45)discard;
       vec2 f=fract(q),d=min(f,1.-f);
       vec2 aa=clamp(span*.5,.006,.22);
       vec2 grass=smoothstep(vec2(.045,.09)-aa,vec2(.045,.09)+aa,d);
       float street=grass.x*grass.y;
       vec2 lots=vec2(8.,2.);
       vec2 lot=clamp((f-.5)*vec2(1.12,1.19)+.5,.001,.999)*lots;
       vec2 loc=floor(block.ba*255.+.5)/32.+(floor(lot)+.5)/vec2(256.,64.);
       vec4 useType=texture2D(parcels,loc);
       vec2 yard=abs(fract(lot)-.5);
       vec2 blur=min(vec2(.46),aa*lots);
       vec2 edge=smoothstep(vec2(.39,.30)-blur,vec2(.39,.30)+blur,yard);
       vec3 lawn=vec3(.61,.70,.49);
       vec3 home=mix(ink,vec3(.9,.65,.45),.23+useType.a*.55);
       vec3 blockColor=mix(home,lawn,max(edge.x,edge.y));
       blockColor=mix(blockColor,vec3(.78,.74,.62),useType.b);
       blockColor=mix(blockColor,vec3(.62,.67,.53),useType.g*.86);
       float small=smoothstep(.04,.31,max(span.x,span.y));
       vec3 average=mix(roof,lawn,.24)*(.90+.20*block.g);
       vec3 parcel=mix(blockColor,average,small);
       float grid=mix(street,.78,smoothstep(.13,.5,max(span.x,span.y)));
       color=mix(color,mix(road,parcel,grid),detail);
      }
      gl_FragColor=vec4(color,1.);
     }`});
   skyline=new THREE.Mesh(new THREE.PlaneGeometry(D.SIDE*W,D.SIDE*H),texture);
   skyline.rotation.x=-Math.PI*.5;view.add(skyline);
  }
  const u=skyline.material.uniforms;
  u.detail.value=1-THREE.MathUtils.smoothstep(range,12500,42000);
  if(encodedCount!==count||encodedCity!==currentCity){
   encodedCity=currentCity;
   const roofs=WorldArchitecture.forCity(currentCity).homeRoofs;
   u.ink.value.setHex(roofs[0]).lerp(new THREE.Color(roofs[1]),.5).convertLinearToSRGB();
   const map=u.occupancy.value,bytes=map.image.data;
   bytes.fill(0);
   for(let p=0;p*D.SIZE<count&&(p===0||window.WorldGrowth);p++){
    const {x,z}=D.sector(p,currentCity),k=((z+41)*D.SIDE+x+41)*4;
    bytes[k]=255;bytes[k+3]=(p*113+x*17+z*79)&255;
   }
   map.needsUpdate=true;encodedCount=count;skyline.userData.encoded=false;
  }
  if(u.detail.value>0&&!skyline.userData.encoded){
   const map=u.occupancy.value,bytes=map.image.data;
   const plan=u.streets.value,mask=plan.image.data,done=new Set();
   mask.fill(0);
   for(let p=0;p*D.SIZE<count&&(p===0||window.WorldGrowth);p++){
    const {x,z}=D.sector(p,currentCity),n=D.length(count,p);
    const gate=p&&D.block(p,0,currentCity);
    const shape=!p?0:n<D.SIZE?5:gate.col<0?1:gate.col>0?2:gate.row<0?3:4;
    bytes[((z+41)*D.SIDE+x+41)*4+1]=shape;
    if(done.has(shape))continue;
    done.add(shape);
    const end=ensurePlots('house',n-1).block;
    for(let i=0;i<=end;i++){
     const {col,row}=p?D.block(p,i,currentCity):WorldTerritory.block(currentCity,i,legacyCell,retainedBlocks);
     const index=(shape*529+col+11+(row+11)*23)*4;
     mask[index]=255;mask[index+1]=i*79&255;mask[index+2]=i%32;mask[index+3]=i>>5;
    }
   }
   plan.needsUpdate=map.needsUpdate=skyline.userData.encoded=true;
  }
  skyline.position.set(-cx/range,-.0001,-cz/range);skyline.scale.setScalar(1/range);
  skyline.visible=true;
 }
 function draw(r){
  if(!view)init();
  if(timer){clearTimeout(timer);timer=null;}
  const o=D.origin(districtPage,currentCity),cx=target.x+o.x,cz=target.z+o.z;
  const h=r.domElement.clientHeight||innerHeight;
  const aspect=(r.domElement.clientWidth||innerWidth)/h;
  eye.aspect=aspect;eye.near=distance>900?.06:.007;eye.updateProjectionMatrix();
  const pixels=16*h/distance;
  boxes.visible=count<=D.SIZE||pixels>(boxes.visible?1.65:1.9);
  street.visible=boxes.visible;ground.visible=distance<48000;
  if(ground.visible)land(cx,cz,distance);
  street.position.set(-cx/distance,0,-cz/distance);street.scale.setScalar(1/distance);
  view.background.setHex(ground.visible?0xb9dcf5:0x88af69);
  if(skyline)skyline.visible=false;
  if(count>D.SIZE&&(distance>1900||!boxes.visible))distantSurface(cx,cz,distance);
  if(!boxes.visible){task=null;stamp='';}
  const key=[currentCity.id,count,aspect,districtPage,!!skyline?.visible,distance<540,Math.round(azimuth*5),Math.round(elevation*7)].join('/');
  const drift=Math.max(Math.abs(anchorX-cx),Math.abs(anchorZ-cz))/unit;
  // Finish a pending strip during a swipe. Abandon it on large jumps.
  const advanceView=task?drift>.52||distance<unit*.62||distance>unit*1.55:
    drift>.16||distance<unit*.83||distance>unit*1.18;
  if(boxes.visible&&(stamp!==key||advanceView)){
   anchorX=cx;anchorZ=cz;unit=distance;
   build(cx,cz,unit);stamp=key;
  }
  if(boxes.visible)advance();
  boxes.position.set((anchorX-cx)/distance,0,(anchorZ-cz)/distance);boxes.scale.setScalar(unit/distance);
  const flat=Math.cos(elevation);
  eye.position.set(Math.sin(azimuth)*flat,Math.sin(elevation)+target.y/distance,Math.cos(azimuth)*flat);
  eye.lookAt(0,target.y/distance,0);r.render(view,eye);
 }
 function pick(e){
  if(!eye)return;
  const rect=renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-rect.left)*2/rect.width-1,y:1-(e.clientY-rect.top)*2/rect.height},eye);
  if(boxes.visible){
   const hit=ray.intersectObjects(street.children.filter(mesh=>mesh.visible&&mesh.userData.lodIds),false)[0];
   if(hit)return {id:hit.object.userData.lodIds[hit.instanceId],x:target.x+hit.point.x*distance,z:target.z+hit.point.z*distance};
   const first=ray.intersectObject(boxes,false)[0];
   if(first)return {id:links[first.instanceId],x:target.x+first.point.x*distance,z:target.z+first.point.z*distance};
  }
  if(skyline?.visible){
   const hit=ray.intersectObject(skyline,false)[0];
   if(!hit)return;
   const page=D.index(Math.floor(hit.uv.x*83)-41,Math.floor((1-hit.uv.y)*83)-41,currentCity);
   if(page<0||page*D.SIZE>=count)return;
   return {id:-page-1,x:target.x+hit.point.x*distance,z:target.z+hit.point.z*distance};
  }
 }
 // Keep the adjacent street fronts on screen before the camera crosses a
 // sector boundary. Only occupied plots may produce an instance.
 function* surround(parent){
  if(count<=D.SIZE)return;
  const {x:a,z:b}=D.sector(districtPage,currentCity);
  const pack=WorldLod.current(currentCity);
  const border=pack&&WorldLod.layer(pack,parent,true);
  border?.begin();
  const xLimit=W*.5+720,zLimit=H*.5+580;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   if(!i&&!j)continue;
   const page=D.index(a+i,b+j,currentCity);
   if(page<0||page*D.SIZE>=count)continue;
   const n=D.length(count,page),parts=[];
   for(const tile of D.tiles(currentCity,page)){
    if(tile.first>=n||Math.abs(i*W+tile.x)>xLimit+368||Math.abs(j*H+tile.z)>zLimit+184)continue;
    for(const block of tile.blocks){
     const x=i*W+block.x,z=j*H+block.z;
     if(block.first>=n||Math.abs(x)>xLimit||Math.abs(z)>zLimit)continue;
     parts.push([x,z,184,92,.2,-.19,0x535e6c,0],[x,z,168,76,.045,.01,0x86aa7a,0]);
     for(let index=block.first;index<Math.min(n,block.end);index++){
      border?.home(page,index,x,z,block,ensurePlots('house',index).slot);
     }
    }
    yield;
   }
   if(!parts.length)continue;
   const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial(),parts.length);
   const transform=new THREE.Matrix4(),tone=new THREE.Color();
   mesh.userData.adjacent=[];
   parts.forEach(([x,z,w,d,h,y,color,id],k)=>{
    mesh.setMatrixAt(k,transform.makeScale(w,h,d).setPosition(x,y+h/2,z));
    mesh.setColorAt(k,tone.setHex(color));mesh.userData.adjacent.push(id);
   });
   mesh.computeBoundingSphere();parent.add(mesh);
   parent.userData.pickables.push(mesh);yield;
  }
  if(border){
   yield* border.prepare();border.finish(false);
   for(const mesh of parent.children)if(mesh.userData.lodKey)parent.userData.pickables.push(mesh);
   parent.userData.updateBorder=border.cull;
   border.seal();
  }
 }
 window.WorldBlocks={draw,resetPlaza,pick,surround,park,advance,get pending(){return !!task},reset(){task=null;stamp='';encodedCount=0;layer?.clear()},
  get instances(){return boxes?.visible?boxes.count+(layer?.drawn||0):0},
  get models(){return street?.visible?layer?.drawn||0:0},get triangles(){return street?.visible?layer?.triangles||0:0}};
})();
