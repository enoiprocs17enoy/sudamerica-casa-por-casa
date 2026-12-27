/* A bounded, camera-relative view of C6 districts. The same allocation and
   road axes feed the original street models and the distant instances. */
(function(){
 'use strict';
 const D=WorldDistricts,W=D.WIDTH,H=D.DEPTH;
 const limit=12000;
 let sun,sky,view,groundView,eye,boxes,matrix,mat,ground,links=[],stamp='',ray;
 let anchorX=0,anchorZ=0,unit=1;
 // The four half-widths come from the same crossing graph as traffic.
 // Shade curbs, lane markings and crossings on the existing block tops.
 // No extra road meshes, textures, or per-frame CPU loops.
 const pavement={value:null};
 function roads(){
  boxes.geometry.setAttribute('mcEdges',new THREE.InstancedBufferAttribute(new Float32Array(limit*4),4));
  pavement.value=new THREE.Color(0xc4a99e);
  boxes.material.extensions={derivatives:true};
  boxes.material.onBeforeCompile=shader=>{
   shader.uniforms.mcPaving=pavement;
   const varying='varying vec4 mcWidth; varying vec2 mcPoint;\n';
   shader.vertexShader=varying+'attribute vec4 mcEdges;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nmcPoint=position.xz*vec2(184.,92.);mcWidth=mcEdges;');
   shader.fragmentShader=varying+'uniform vec3 mcPaving;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(mcWidth.x>0.){
     vec2 halfRoad=mix(mcWidth.xz,mcWidth.yw,step(vec2(0.),mcPoint));
     vec2 corner=vec2(92.,46.)-abs(mcPoint);
     vec2 edge=corner-halfRoad;
     float curb=min(edge.x,edge.y);
     float aa=clamp(.5*fwidth(curb),.07,1.6);
     vec3 stone=mcPaving+vec3(.17)*(1.-smoothstep(.0,.44+aa,curb));
     diffuseColor.rgb=mix(vec3(.048,.059,.085),stone,smoothstep(-aa,aa,curb));
     float across=min(corner.x,corner.y),along=max(edge.x,edge.y);
     float paint=1.-smoothstep(.12,.22+aa,across);
     float dash=paint*step(3.,mod(max(corner.x,corner.y),7.))*step(4.,along);
     float bar=1.-smoothstep(.24,.28+aa,abs(mod(across,.9)-.45));
     float zebra=bar*(1.-smoothstep(.52,.67+aa,abs(along-1.08)))*step(curb,-.55);
     float clear=1.-smoothstep(.32,1.35,aa);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.80,.72),clear*(.36*dash+.75*zebra));
    }`);
  };
 }
 function init(){
  view=new THREE.Scene();
  view.background=null;
  view.fog=new THREE.Fog(0xc3deed,2,5);
  eye=new THREE.PerspectiveCamera(53,1,.007,7);
  sun=new THREE.DirectionalLight(0xffeed9,1.55);
  sun.position.set(-.6,.95,.42);
  sky=new THREE.HemisphereLight(0xfff8ec,0x8094ac,1.55);
  view.add(sun,sky);
  ground=new THREE.Mesh(new THREE.PlaneGeometry(18,18),new THREE.MeshLambertMaterial({color:0x79aa69,transparent:true,depthWrite:false}));
  ground.rotation.x=-Math.PI/2;
  ground.userData.region={value:null};
  ground.userData.fields={value:null};
  ground.userData.projection={value:new THREE.Vector3()};
  ground.material.onBeforeCompile=shader=>{
   shader.uniforms.mcRegion=ground.userData.region;
   shader.uniforms.mcCrops=ground.userData.fields;
   shader.uniforms.mcProject=ground.userData.projection;
   shader.vertexShader='varying vec2 mcGrid;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    mcGrid=(modelMatrix*vec4(position,1.)).xz*vec2(1.,-1.);`);
   shader.fragmentShader='varying vec2 mcGrid; uniform sampler2D mcRegion,mcCrops; uniform vec3 mcProject;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
     if(mcProject.z>0.){
      vec2 uv=mcProject.xy+mcGrid*mcProject.z;
      vec3 land=texture2D(mcRegion,uv).rgb;
      float fade=1.-smoothstep(.38,.49,max(abs(uv.x-.5),abs(uv.y-.5)));
      float water=smoothstep(.02,.13,land.b-land.g);
      vec3 field=texture2D(mcCrops,vMapUv).rgb;
      vec3 crop=mix(land,field*field,.52*(1.-water));
      diffuseColor.rgb=mix(diffuseColor.rgb,crop,fade);
     }else if(mcProject.z<0.){
      vec3 field=texture2D(mcCrops,vMapUv).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,field*field,.52);
     }
     diffuseColor.a*=smoothstep(.15,.43,gl_FragCoord.w);`);
  };
  // Draw the terrain under the street mask. Sorting a translucent plane
  // with the lots causes stripes on devices with a 16-bit depth buffer.
  groundView=new THREE.Scene();
  groundView.add(ground,sun.clone(),new THREE.HemisphereLight(0xfff8ec,0x8094ac,1.55));
  boxes=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial(),limit);
  roads();street=new THREE.Group();view.add(street);
  boxes.frustumCulled=false;matrix=new THREE.Matrix4();mat=new THREE.Color();
  ray=new THREE.Raycaster();view.add(boxes);
 }
 // Only the three recurring materials, never a traversal of the whole city.
 function prime(r){
  if(view||!r?.compile||document.hidden)return;
  init();land(0,0,1);
  boxes.setColorAt(0,mat);
  const sample=new THREE.InstancedMesh(boxes.geometry,WorldLod.prime(),1);
  view.add(sample);
  try{r.compile(view,eye);}finally{view.remove(sample);sample.dispose();}
 }
 let layer,street,timer,plaza,plazaCity,layerCity,task;
 let viewport=0,lastX=0,lastZ=0,pressure=0,cartography=false,parcelPixels=Infinity;
 let revisit=false;
 const budgets=[1,1.22,1.50];
 function advance(){
  if(!task)return false;
  const until=performance.now()+(dragging||pressure?1.7:WorldLod.constrained?2.6:4);
  do{
   const next=task.next();
   if(next.done){task=null;if(revisit)stamp='';return true;}
   if(next.value)return true;
  }while(performance.now()<until);
  return false;
 }
 function* fill(lots,cap){
  // First show the closest street. During motion keep the previous
  // neighbourhood in view while the new border is being assembled.
  const cold=!layer.drawn;
  let priority=cold&&lots.length>5;
  const firstStreet=layer.count+32;
  for(const {p,n,u,v,block} of lots){
   if(layer.count>=cap)break;
   for(let i=block.first;i<Math.min(n,block.end)&&layer.count<cap;i++){
    layer.home(p,i,u,v,block,ensurePlots('house',i).slot);
   }
   if(priority&&layer.count>=firstStreet){
    priority=false;yield* layer.prepare();layer.finish();yield true;
   }
   yield;
  }
  yield* layer.prepare();
  layer.finish();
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
  if(ground.visible){
   const proj=ground.userData.projection.value;
   const region=WorldRegion.districtMap(currentCity,cx,cz,range,proj);
   if(!region)proj.z=window.WorldLandscape?-1:0;
   ground.userData.region.value=region;
   if(window.WorldLandscape)ground.userData.fields.value=WorldLandscape.cropTexture();
  }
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
  revisit=false;
  const visible=plan(cx,cz,range);
  const pack=WorldLod.current(currentCity);
  task=null;
  if(layer&&(layer.pack!==pack||layerCity!==currentCity)){layer.dispose();layer=null;}
  layerCity=currentCity;
  if(!layer&&pack&&window.CityModels)layer=WorldLod.layer(pack,street);
  const span=Math.min(cartography?(WorldLod.constrained?1040:1320):Infinity,range*Math.max(1.85,eye.aspect*1.4));
  const sin=Math.sin(azimuth),cos=Math.cos(azimuth);
  const ahead=Math.min(span*.26,range*.22);
  if(!stamp){lastX=cx;lastZ=cz;}
  const offsetX=THREE.MathUtils.clamp((cx-lastX)*1.3,-ahead,ahead);
  const offsetZ=THREE.MathUtils.clamp((cz-lastZ)*1.3,-ahead,ahead);
  lastX=cx;lastZ=cz;
  layer?.begin({x:cx,z:cz,range,flat:Math.cos(elevation),up:Math.sin(elevation),
   margin:Math.max(28,range*.18),half:eye.aspect*.51,sin,cos,h:viewport,
   scale:budgets[pressure]*(cartography&&pressure===2&&parcelPixels<1.6?1.26:1),map:cartography,radius:span});
  if(plaza)plaza.visible=false;
  let j=0;
  links.length=0;
  const scale=1/range;
  const widths=boxes.geometry.attributes.mcEdges;
  function box(x,z,w,d,h,tone,y=0,id=0,localX=x,localZ=z){
   if(j===limit)return;
   if(tone===0x69717c&&w===184&&d===92){
    const c=Math.round(localX/184),r=Math.round(localZ/92);
    widths.setXYZW(j,pedestrianWidth('x',c-1)*.5,pedestrianWidth('x',c)*.5,
     pedestrianWidth('z',r-1)*.5,pedestrianWidth('z',r)*.5);
   }else widths.setXYZW(j,0,0,0,0);
   matrix.makeScale(w*scale,h*scale,d*scale).setPosition((x-cx)*scale,(y+h*.5)*scale,(z-cz)*scale);
   boxes.setMatrixAt(j,matrix);boxes.setColorAt(j,mat.setHex(tone));links[j++]=id;
  }
  // At metropolitan scale draw the street grid behind the 3D focus.
  // Never iterate all the blocks of every district in the camera frustum.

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
  pavement.value.setHex(streetKits[profile.id]?.[1]??0xc4a99e);
  // The roof / garden mixture is used only below the per-lot pixel budget.
  const aggregate=roofs.map(hex=>new THREE.Color(hex).lerp(new THREE.Color(0xa6ac88),.58).getHex());
  const fine=[];
  for(const {p,x,z} of districts){
   const n=D.length(count,p);
   for(const tile of D.tiles(currentCity,p)){
    const dx=x+tile.x-cx,dz=z+tile.z-cz;
    if(tile.first>=n||Math.abs(dx)>span+368||Math.abs(dz)>span+184)continue;
    if(Math.abs(dx*cos-dz*sin)>range*eye.aspect*.66+Math.abs(dx*sin+dz*cos)*eye.aspect*.55+560+range*.22)continue;
    for(const block of tile.blocks){
     const u=x+block.x,v=z+block.z,k=block.k;
     if(block.first>=n||Math.abs(u-cx)>span+92||Math.abs(v-cz)>span+46)continue;
     const gap=(u-cx-offsetX)**2+(v-cz-offsetZ)**2;
     if(!visible(u,v))continue;
     if(!cartography)box(u,v,184,92,.2,0x69717c,-.19,-p-1,block.x,block.z);
     fine.push({p,n,u,v,block,gap});
    }
   }
  }
  fine.sort((a,b)=>a.gap-b.gap);
  {
   const o=D.origin(districtPage,currentCity);
   for(const shop of shopPurchases){
    const u=o.x+shop.x,v=o.z+shop.z;
    if(Math.abs(u-cx)<span&&Math.abs(v-cz)<span&&visible(u,v))layer?.shop(shop,o.x,o.z,-districtPage-1);
   }
   for(const zone of publicZones()){
    const b=facilityBounds(zone.block),u=o.x+b.x,v=o.z+b.z;
    if(Math.abs(u-cx)>span||Math.abs(v-cz)>span||!visible(u,v))continue;
    if(b.width>100&&!cartography)box(u,v,184,92,.2,0x69717c,-.19,-districtPage-1,b.x,b.z);
    const square=!zone.block&&zone.kind==='park'&&citySquareProfile(currentCity);
    if(square)civicPlan(square,b,u,v);
    box(u,v,b.width,b.depth,.065,square?.stone??0xdac6a0,.055,-districtPage-1);
    if(!square&&zone.kind!=='park')layer?.civic(zone,b,o.x,o.z,-districtPage-1);
   }
  }
  const cap=cartography?Math.floor(WorldLod.cap/budgets[pressure]):WorldLod.cap,lots=[];
  let capacity=cap-(layer?.count||0);
  for(const {p,n,u,v,block} of fine){
   const end=Math.min(n,block.end);
   const full=layer&&(cartography||capacity>=end-block.first);
   if(!cartography)box(u,v,168,76,.045,full||!layer?0x9abc84:aggregate[block.k%aggregate.length],.01,-p-1);
   if(full){capacity-=end-block.first;lots.push({p,n,u,v,block});}
  }
  if(layer)task=fill(lots,cap);
  boxes.count=j;
  for(const attr of [boxes.instanceMatrix,boxes.instanceColor,widths])if(attr&&j){
   attr.updateRange.offset=0;attr.updateRange.count=j*attr.itemSize;attr.needsUpdate=true;
  }
  boxes.boundingSphere=null;
 }
 // At this altitude one district is only a few pixels. A single indexed
 // texture carries all 6,800 possible sectors. Refresh only on growth.
 let skyline,encodedCount=0,encodedCity,encodedGrowth,encodedTerritory;
 // One filtered mask per actual district shape. Repeat the texture in world
 // space, so derivatives stay continuous at the borders on WebGL 1 as well.
 function maskTexture(){
  const t=new THREE.DataTexture(new Uint8Array(128*128*4),128,128);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
  return t;
 }
 function makeMasks(u){
  const blocks=u.streets.value.image.data,a=u.gates.value.image.data,b=u.ends.value.image.data;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const px=(x+.5)*23/128,py=(y+.5)*23/128,col=px|0,row=py|0;
   const cell=(row*23+col)*4,i=(128*y+x)*4;
   // Integrate roads into the texture before minification. Unoccupied
   // blocks retain zero coverage even in an incomplete final district.
   const edge=Math.min(px-col,1+col-px,(py-row)*.5,(1+row-py)*.5);
   const tone=edge<.052?.77:.95;
   for(let shape=0;shape<6;shape++){
    const k=shape*529*4+cell;
    const value=blocks[k]?Math.min(255,255*tone+(blocks[k+1]-127)*.1):0;
    if(shape===0||shape===5)b[i+(shape===5?1:0)]=value;
    else a[i+shape-1]=value;
   }
  }
  u.gates.value.needsUpdate=u.ends.value.needsUpdate=true;
 }
 // Once whole blocks are subpixel, one mipmapped 512² lookup replaces
 // the parcel shader. Six samples per axis and sector, including the empty
 // plots in the actual final sector. The buffer is reused between cities.
 let parcelSurface,overviewSurface,overviewMap;
 function overviewMaterial(u){
  if(!overviewMap){
   overviewMap=new THREE.DataTexture(new Uint8Array(512*512*4),512,512);
   overviewMap.generateMipmaps=true;
   overviewMap.minFilter=THREE.LinearMipmapLinearFilter;overviewMap.magFilter=THREE.LinearFilter;
   overviewSurface=new THREE.ShaderMaterial({
    uniforms:{mcLight:WorldCamera.light,mcOffscreen:WorldCamera.offscreen,uOverview:{value:overviewMap},tone:u.ink,grass:u.soil},
    vertexShader:`varying vec2 coord;
     void main(){coord=vec2(uv.x,1.-uv.y)*(498./512.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;
     ${WorldCamera.shadeGLSL}
     uniform sampler2D uOverview;
     uniform vec3 tone,grass;
     void main(){
      float weight=texture2D(uOverview,coord).r;
      vec3 district=tone*.316+vec3(.397,.421,.359);
      gl_FragColor=mcOutput(mcTint(mix(grass,district,weight)));
     }`
   });
  }
  if(!skyline.userData.overview){
   const data=u.occupancy.value.image.data,mask=u.streets.value.image.data;
   const samples=new Uint8Array(216),sizes=new Uint8Array(36);
   for(let y=0;y<23;y++)for(let x=0;x<23;x++){
    const slot=Math.floor(y*6/23)*6+Math.floor(x*6/23);
    sizes[slot]++;
    for(let shape=0;shape<6;shape++)if(mask[(shape*529+y*23+x)*4])samples[shape*36+slot]++;
   }
   const dst=new Uint32Array(overviewMap.image.data.buffer);
   dst.fill(0);
   const shapes=new Uint32Array(6*36*8);
   for(let j=0;j<shapes.length;j++){
    const i=j%216,n=samples[i]/sizes[i%36],tone=227+(j/216|0)*3;
    shapes[j]=Math.round(tone*n)*0x01010101;
   }
   for(let i=0;i<83*83;i++){
    if(!data[i*4])continue;
    let at=(i%83+(i/83|0)*512)*6;
    let src=data[i*4+1]*36+(data[i*4+3]>>5)*216;
    for(let y=0;y<6;y++,at+=512)for(let x=0;x<6;x++)dst[at+x]=shapes[src++];
   }
   overviewMap.needsUpdate=skyline.userData.overview=true;
  }
  return overviewSurface;
 }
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
    uniforms:{mcLight:WorldCamera.light,mcOffscreen:WorldCamera.offscreen,occupancy:{value:occupancy},gates:{value:maskTexture()},ends:{value:maskTexture()},
     soil:{value:new THREE.Color()},tail:{value:-1},parcels:{value:parcels},streets:{value:streets},detail:{value:0},ink:{value:new THREE.Color()}},
    vertexShader:`varying vec2 tile;
     void main(){tile=vec2(uv.x,1.-uv.y)*83.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tile;
     ${WorldCamera.shadeGLSL}
     uniform sampler2D occupancy,streets,parcels;
     uniform sampler2D gates,ends;
     uniform float detail,tail;
     uniform vec3 soil;
     uniform vec3 ink;
     void main(){
      vec2 span=fwidth(tile)*23.;
      vec4 data=texture2D(occupancy,(floor(tile)+.5)/83.);
      if(data.r<.001)discard;
      vec2 local=fract(tile);
      float kind=floor(data.g*255.+.5);
      vec3 road=vec3(.39,.42,.46);
      vec3 roof=mix(ink,vec3(.65,.69,.55),.56+data.a*.10);
      vec3 color=soil;
      float lamps=0.;
      if(detail<1.){
       vec4 m=texture2D(gates,tile);
       vec2 n=texture2D(ends,tile).rg;
       float mask=kind<.5?n.x:kind<1.5?m.x:kind<2.5?m.y:kind<3.5?m.z:kind<4.5?m.w:n.y;
       vec3 district=mix(road,roof,.81);
       float occupancyRatio=smoothstep(.02,.84,mask)*(.83+.19*mask);
       // Soften the repeated layout once a whole district spans a few pixels.
       float subpixel=smoothstep(.9,3.8,max(span.x,span.y));
       if(kind>.5&&kind<4.5)occupancyRatio=mix(occupancyRatio,.81,subpixel*.88);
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
       vec2 blur=min(vec2(.46),aa*lots);
       vec2 edge=smoothstep(vec2(.39,.30)-blur,vec2(.39,.30)+blur,yard);
       vec3 lawn=vec3(.61,.70,.49);
       vec3 home=mix(ink,vec3(.9,.65,.45),.23+useType.a*.55);
       // Derive sun and shadow from each real lot. Fade the ridge out
       // as soon as its faces are too small to resolve individually.
       float clear=1.-smoothstep(.028,.115,max(span.x,span.y));
       float ridge=smoothstep(.35,.65,fract(lot.y));
       home*=1.+clear*(ridge-.5)*.24;
       vec3 blockColor=mix(home,lawn,max(edge.x,edge.y));
       // No house on an unallocated slot of the last block.
       float address=dot(floor(block.ba*255.+.5),vec2(16.,512.))+dot(floor(lot),vec2(1.,8.));
       bool emptyLot=data.b>.5&&useType.r>.5&&address>tail;
       if(emptyLot)blockColor=lawn;
       else lamps=detail*street*useType.r*(1.-max(edge.x,edge.y))*(.04+.18*useType.a);
       blockColor=mix(blockColor,vec3(.78,.74,.62),useType.b);
       blockColor=mix(blockColor,vec3(.62,.67,.53),useType.g*.86);
       float small=smoothstep(.045,.28,max(span.x,span.y));
       vec3 average=mix(roof,lawn,.24)*(.934+.132*block.g);
       vec3 parcel=mix(blockColor,average,small);
       float grid=mix(street,.78,smoothstep(.13,.5,max(span.x,span.y)));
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
      gl_FragColor=mcOutput(mcTint(color)+vec3(1.,.65,.24)*(lamps*mcLight.y));
     }`});
   parcelSurface=texture;
   skyline=new THREE.Mesh(new THREE.PlaneGeometry(D.SIDE*W,D.SIDE*H),texture);
   skyline.rotation.x=-Math.PI*.5;view.add(skyline);
  }
  const u=parcelSurface.uniforms;
  // At subpixel sizes the same real street mask is already integrated
  // and mipmapped. Keep independent projected silhouettes for tall buildings.
  const filtered=pressure>0&&parcelPixels<=(pressure===2?1.6:1);
  u.detail.value=filtered?0:1-THREE.MathUtils.smoothstep(range/viewport,22,58);
  u.soil.value.copy(ground.material.color).convertLinearToSRGB();
  if(encodedCount!==count||encodedCity!==currentCity||encodedGrowth!==window.WorldGrowth||encodedTerritory!==WorldTerritory.ready){
   encodedTerritory=WorldTerritory.ready;
   encodedGrowth=window.WorldGrowth;
   encodedCity=currentCity;
   const roofs=WorldArchitecture.forCity(currentCity).homeRoofs;
   u.ink.value.setHex(roofs[0]).lerp(new THREE.Color(roofs[1]),.5).convertLinearToSRGB();
   const map=u.occupancy.value,bytes=map.image.data;
   const final=ensurePlots('house',(count-1)%D.SIZE);
   u.tail.value=final.block*16+final.slot;
   bytes.fill(0);
   for(let p=0;p*D.SIZE<count&&(p===0||window.WorldGrowth);p++){
    const {x,z}=D.sector(p,currentCity),k=((z+41)*D.SIDE+x+41)*4;
    bytes[k]=255;bytes[k+2]=(p+1)*D.SIZE>=count?255:0;
    bytes[k+3]=Math.imul((p+17)^Math.imul(x,71)^Math.imul(z,971),2654435761)>>>24;
   }
   map.needsUpdate=true;encodedCount=count;skyline.userData.encoded=false;
  }
  if(!skyline.userData.encoded){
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
   skyline.userData.overview=skyline.userData.filtered=false;
   plan.needsUpdate=map.needsUpdate=skyline.userData.encoded=true;
  }
  const small=!ground.visible&&range>viewport*(skyline.material===overviewSurface?100:116);
  skyline.material=small?overviewMaterial(u):parcelSurface;
  if(!small&&u.detail.value<1&&!skyline.userData.filtered){makeMasks(u);skyline.userData.filtered=true;}
  skyline.position.set(-cx/range,-.0001,-cz/range);skyline.scale.setScalar(1/range);
  skyline.visible=true;
 }
 function draw(r,backdrop=false){
  if(!view)init();
  WorldCamera.shadeLights(sun,sky,1.55,1.55);
  if(timer){clearTimeout(timer);timer=null;}
  const o=D.origin(districtPage,currentCity),cx=target.x+o.x,cz=target.z+o.z;
  const h=r.domElement.clientHeight||innerHeight;
  const aspect=(r.domElement.clientWidth||innerWidth)/h;
  viewport=h;
  // Measure on the actual drawing buffer, not the CSS screen. A slow
  // swipe can make a whole plot smaller than a single raster sample.
  parcelPixels=16*r.domElement.height/distance;
  eye.aspect=aspect;eye.near=distance>900?.06:.007;eye.updateProjectionMatrix();
  const pixels=16*h/distance;
  cartography=count>0&&(distance>(cartography?1270:1550)||pixels<(cartography?8.3:7.1)||
   (count>WorldLod.cap&&distance>(cartography?870:1050)));
  boxes.visible=!cartography||pixels>(boxes.visible?1.48:1.72);
  street.visible=boxes.visible;
  const edge=Math.max(Math.abs(cx)/W,Math.abs(cz)/H)/Math.ceil(Math.sqrt(Math.max(1,count/D.SIZE)));
  ground.material.opacity=(1-THREE.MathUtils.smoothstep(distance,1800,6800))*(1-THREE.MathUtils.smoothstep(edge,.45,1.3));
  // The regional terrain already includes the local coastline and fields.
  // Reserve the temporary plane for frames without a geographic tile.
  ground.visible=!backdrop&&!WorldRegion.active&&ground.material.opacity>.001;
  if(ground.visible)WorldCamera.shadeLights(groundView.children[1],groundView.children[2],1.55,1.55);
  land(cx,cz,distance);
  street.position.set(-cx/distance,0,-cz/distance);street.scale.setScalar(1/distance);
  // A low camera sees a longer horizon. Keep foreground palettes
  // intact and let the remote skyline meet the sky in the same colour.
  const haze=1-THREE.MathUtils.smoothstep(elevation,.26,1.08);
  const night=WorldCamera.light.value.y;
  view.fog.color.setRGB(.565-.543*night,.73-.695*night,.84-.76*night);
  view.fog.near=1.86-haze*.69;view.fog.far=4.9-haze*1.85;
  if(skyline)skyline.visible=false;
  if(cartography)distantSurface(cx,cz,distance);
  if(!boxes.visible){
   task=null;stamp='';
   if(layer&&layerCity!==currentCity){layer.dispose();layer=null;resetPlaza();}
  }
  const key=[currentCity.id,count,aspect,h,pressure,pressure===2&&parcelPixels<1.6,districtPage,cartography,Math.round(azimuth*5),Math.round(elevation*7)].join('/');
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
  eye.lookAt(0,target.y/distance,0);
  const auto=r.autoClear;r.autoClear=false;
  try{
   r.clearDepth();
   if(ground.visible)r.render(groundView,eye);
   r.render(view,eye);
  }finally{r.autoClear=auto;}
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
 window.WorldBlocks={prime,draw,resetPlaza,
  // A detail response must not discard a nearly finished street.
  refine(){if(task)revisit=true;else stamp='';},
  pressure(value){pressure=value;},
  get levels(){return layer?.levels.slice()||[]},
  pick,surround,park,advance,get pending(){return !!task},reset(){task=null;stamp='';layer?.clear()},
  get instances(){return boxes?.visible?boxes.count+(layer?.drawn||0):0},
  get models(){return street?.visible?layer?.drawn||0:0},get triangles(){return street?.visible?layer?.triangles||0:0}};
})();
