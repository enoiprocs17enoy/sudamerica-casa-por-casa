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
  // The low level of detail uses the same floor height as the street layer.
  // Windows repeat in object space without a material per building.
  boxes.material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 facade;varying float tower;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    facade=position+.5;
    tower=abs(instanceMatrix[1].y)/max(.000001,abs(instanceMatrix[0].x));
   `);
   shader.fragmentShader='varying vec3 facade;varying float tower;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    if(tower>.24&&facade.y<.999&&facade.y>.001){
     float f=fract(facade.y*max(1.,floor(4.44*tower)));
     float u=fract((facade.x+facade.z)*4.);
     float pane=step(.24,f)*step(f,.82)*step(.18,u)*step(u,.82);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.18,.23),pane*.8);
     diffuseColor.rgb*=1.-.33*step(.91,f);
    }
   `);
  };
  boxes.frustumCulled=false;matrix=new THREE.Matrix4();mat=new THREE.Color();
  ray=new THREE.Raycaster();view.add(boxes);
 }
 // Per-city LRU. The model layer may finish between two coarse frames.
 const palettes=new Map();
 let paletteCity;
 function appearance(p,id,i){
  if(currentCity!==paletteCity){palettes.clear();paletteCity=currentCity;}
  let bucket=palettes.get(p);
  if(!bucket){
   if(palettes.size>=4)palettes.delete(palettes.keys().next().value);
   palettes.set(p,bucket=[]);
  }
  if(bucket[i])return bucket[i];
  const home=p===districtPage?homes[i]:null,cityId=currentCity.id;
  const points=home?.points??scoreOverrides.get(scoreOverrideKey(cityId,id))??
   window.HouseShowcase?.styleFor({cityId,id})?.points??demoResidentPoints(id-1,cityId);
  const height=home?._romanHeight||HOUSE_TIERS[houseTier(points)].levels*3.15+1;
  const lot=home?null:ensurePlots('house',i);
  const color=housePaint(home||{cityId,id,points,slot:lot.slot,blockIndex:lot.block});
  return bucket[i]={wall:color.wall,roof:color.roof,height};
 }
 function build(cx,cz,range){
  let j=0;
  links.length=0;
  const scale=1/range;
  function box(x,z,w,d,h,tone,y=0,id=0){
   if(j===limit)return;
   matrix.makeScale(w*scale,h*scale,d*scale).setPosition((x-cx)*scale,(y+h*.5)*scale,(z-cz)*scale);
   boxes.setMatrixAt(j,matrix);boxes.setColorAt(j,mat.setHex(tone));links[j++]=id;
  }
  const span=range*Math.max(1.45,eye.aspect*1.25);
  const lowX=Math.max(-41,Math.round((cx-span)/W)),highX=Math.min(41,Math.round((cx+span)/W));
  const lowZ=Math.max(-41,Math.round((cz-span)/H)),highZ=Math.min(41,Math.round((cz+span)/H));
  const districts=[];
  for(let a=lowX;a<=highX;a++)for(let b=lowZ;b<=highZ;b++){
   const p=D.index(a,b,currentCity);
   if(p<0||p*D.SIZE>=count)continue;
   const x=a*W,z=b*H;
   districts.push({p,x,z,gap:(x-cx)**2+(z-cz)**2});
  }
  const profile=WorldArchitecture.forCity(currentCity),walls=profile.homeWalls;
  const wide=range>=4600;
  // Always cover the entire visible area. Spend the remaining instances
  // on the closest groups first, even on a diagonal sector crossing.
  const fine=[];
  for(const {p,x,z} of districts){
   const n=D.length(count,p);
   const stride=range<7500?1:Math.max(3,Math.min(23,Math.ceil(Math.sqrt(districts.length/7))));
   if(stride>1&&n===D.SIZE){
    for(let i=0;i<23;i+=stride)for(let l=0;l<23;l+=stride){
     const nx=Math.min(stride,23-i),nz=Math.min(stride,23-l);
     const u=x+(i+nx*.5-11.5)*184,v=z+(l+nz*.5-11.5)*92;
     if(Math.abs(u-cx)>span+92*nx||Math.abs(v-cz)>span+46*nz)continue;
     box(u,v,nx*184-12,nz*92-12,12+(p*37+i+l*11)%47,walls[(i+l+p)%walls.length],0,-p-1);
    }
    continue;
   }
   for(const tile of D.tiles(currentCity,p)){
    const dx=x+tile.x-cx,dz=z+tile.z-cz;
    if(tile.first>=n||Math.abs(dx)>span+368||Math.abs(dz)>span+184)continue;
    for(const block of tile.blocks){
     const u=x+block.x,v=z+block.z,k=block.k;
     if(block.first>=n||Math.abs(u-cx)>span+92||Math.abs(v-cz)>span+46)continue;
     const gap=(u-cx)**2+(v-cz)**2;
     box(u,v,183,91,1,0x69717c,-.9,-p-1);
     if(!wide)fine.push({p,n,u,v,block,gap});
     else box(u,v,170,78,12+k*37%47,walls[k%walls.length],.1,-p-1);
    }
   }
  }
  fine.sort((a,b)=>a.gap-b.gap);
  if(!wide){
   const o=D.origin(districtPage,currentCity);
   for(const shop of shopPurchases){
    const u=o.x+shop.x,v=o.z+shop.z;
    if(Math.abs(u-cx)>span+20||Math.abs(v-cz)>span+20)continue;
    box(u,v,16,18,6,profile.shop.wall,.6,-districtPage-1);
    box(u,v,17,19,.8,profile.shop.trim,6.6,-districtPage-1);
   }
   for(const zone of publicZones()){
    const b=facilityBounds(zone.block),u=o.x+b.x,v=o.z+b.z;
    if(Math.abs(u-cx)>span+184||Math.abs(v-cz)>span+92)continue;
    if(b.width>100)
     box(u,v,183,91,1,0x69717c,-.9,-districtPage-1);
    const square=!zone.block&&citySquareProfile(currentCity);
    box(u,v,b.width,b.depth,.7,square?.stone??0xdac6a0,.18,-districtPage-1);
    if(square?.localDesign){
     box(u,v,10,10,.48,0x5caec1,.88,-1);
     for(const side of [-1,1])for(let i=-3;i<=3;i++)
      box(u+side*68,v+i*7,5,5,5,square.green,1,-1);
    }else if(!square)box(u,v,b.width*.74,b.depth*.65,10,profile.civic.wall,.9,-districtPage-1);
   }
  }
  let remaining=fine.length;
  for(const {p,n,u,v,block} of fine){
   const end=Math.min(n,block.end),roof=range<1450;
   const full=j+remaining+(end-block.first)*(roof?2:1)<=limit;
   remaining--;
   box(u,v,170,78,full?.5:14+block.k*7%25,full?0x9abc84:walls[block.k%walls.length],.1,-p-1);
   if(!full)continue;
   for(let i=block.first;i<end;i++){
    const {slot}=ensurePlots('house',i),id=p*D.SIZE+i+1;
    const x=u+(slot%8-3.5)*20.5,z=v+(slot<8?-22.5:22.5);
    const style=appearance(p,id,i);
    box(x,z,14,16,style.height,style.wall,.6,id);
    if(roof)box(x,z,15,17,1.6,style.roof,.6+style.height,id);
   }
  }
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
   const occupancy=new THREE.DataTexture(new Uint8Array(D.SIDE*D.SIDE*4),D.SIDE,D.SIDE);
   const texture=new THREE.ShaderMaterial({
    uniforms:{occupancy:{value:occupancy}},
    vertexShader:`varying vec2 tile;
     void main(){tile=vec2(uv.x,1.-uv.y)*83.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tile;
     uniform sampler2D occupancy;
     void main(){
      vec4 data=texture2D(occupancy,(floor(tile)+.5)/83.);
      if(data.r<.001)discard;
      vec2 local=fract(tile);
      vec2 offset=(data.gb-.5)*(1.-data.r);
      if(max(abs(local.x-.5-offset.x),abs(local.y-.5-offset.y))>.5*data.r)discard;
      vec2 grid=fract(tile*vec2(3.,2.));
      vec2 edge=min(grid,1.-grid);
      float road=smoothstep(.02,.13,min(edge.x,edge.y));
      vec3 roofs=mix(vec3(.58,.47,.41),vec3(.85,.75,.63),data.a);
      vec3 color=mix(vec3(.48,.53,.47),roofs,.42+.58*road);
      gl_FragColor=vec4(color,1.);
     }`});
   skyline=new THREE.Mesh(new THREE.PlaneGeometry(D.SIDE*W,D.SIDE*H),texture);
   skyline.rotation.x=-Math.PI*.5;view.add(skyline);
  }
  if(encodedCount!==count||encodedCity!==currentCity){
   encodedCity=currentCity;
   const map=skyline.material.uniforms.occupancy.value,bytes=map.image.data;
   bytes.fill(0);
   for(let p=0;p*D.SIZE<count&&(p===0||window.WorldGrowth);p++){
    const {x,z}=D.sector(p,currentCity),k=((z+41)*D.SIDE+x+41)*4;
    const filled=D.length(count,p);
    bytes[k]=Math.round(255*Math.sqrt(filled/D.SIZE));
    if(p&&filled<D.SIZE){
     const gate=D.block(p,0,currentCity);bytes[k+1]=Math.round((gate.col/23+.5)*255);bytes[k+2]=Math.round((gate.row/23+.5)*255);
    }else bytes[k+1]=bytes[k+2]=128;
    bytes[k+3]=(p*113+x*17+z*79)&255;
   }
   map.needsUpdate=true;encodedCount=count;
  }
  skyline.position.set(-cx/range,0,-cz/range);skyline.scale.setScalar(1/range);
  skyline.visible=true;
 }
 function draw(r){
  if(!view)init();
  const o=D.origin(districtPage,currentCity),cx=target.x+o.x,cz=target.z+o.z;
  const h=r.domElement.clientHeight||innerHeight;
  const aspect=(r.domElement.clientWidth||innerWidth)/h;
  eye.aspect=aspect;eye.updateProjectionMatrix();
  boxes.visible=distance<48000;
  ground.visible=boxes.visible;
  view.background.setHex(boxes.visible?0xb9dcf5:0x88af69);
  if(skyline)skyline.visible=false;
  if(!boxes.visible)distantSurface(cx,cz,distance);
  const key=[currentCity.id,count,aspect,districtPage].join('/');
  if(boxes.visible&&(stamp!==key||Math.max(Math.abs(anchorX-cx),Math.abs(anchorZ-cz))>unit*.29||distance<unit*.77||distance>unit*1.27)){
   anchorX=cx;anchorZ=cz;unit=distance;
   build(cx,cz,unit);stamp=key;
  }
  boxes.position.set((anchorX-cx)/distance,0,(anchorZ-cz)/distance);boxes.scale.setScalar(unit/distance);
  const flat=Math.cos(elevation);
  eye.position.set(Math.sin(azimuth)*flat,Math.sin(elevation)+target.y/distance,Math.cos(azimuth)*flat);
  eye.lookAt(0,target.y/distance,0);r.render(view,eye);
 }
 function pick(e){
  if(!eye)return;
  const rect=renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-rect.left)*2/rect.width-1,y:1-(e.clientY-rect.top)*2/rect.height},eye);
  if(skyline?.visible){
   const hit=ray.intersectObject(skyline,false)[0];
   if(!hit)return;
   const page=D.index(Math.floor(hit.uv.x*83)-41,Math.floor((1-hit.uv.y)*83)-41,currentCity);
   if(page<0||page*D.SIZE>=count)return;
   return {id:-page-1,x:target.x+hit.point.x*distance,z:target.z+hit.point.z*distance};
  }
  const first=ray.intersectObject(boxes,false)[0];
  if(first)return {id:links[first.instanceId],x:target.x+first.point.x*distance,z:target.z+first.point.z*distance};
 }
 // Keep the adjacent street fronts on screen before the camera crosses a
 // sector boundary. Only occupied plots may produce an instance.
 function* surround(parent){
  if(count<=D.SIZE)return;
  const {x:a,z:b}=D.sector(districtPage,currentCity);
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
     parts.push([x,z,183,91,.38,-.1,0x535e6c,0],[x,z,169,77,.43,.13,0x86aa7a,0]);
     for(let index=block.first;index<Math.min(n,block.end);index++){
      const {slot}=ensurePlots('house',index),id=page*D.SIZE+index+1;
      const {wall,roof,height:h}=appearance(page,id,index);
      const u=x+(slot%8-3.5)*20.5,v=z+(slot<8?-22.5:22.5);
      parts.push([u,v,14,16,h,.36,wall,id],[u,v,15,17,1.5,h+.36,roof,id]);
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
 }
 window.WorldBlocks={draw,pick,surround,reset(){stamp='';encodedCount=0;palettes.clear();},get instances(){return boxes?.visible?boxes.count:0;}};
})();
