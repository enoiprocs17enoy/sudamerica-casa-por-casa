/* Far woodland uses two instanced impostors per grove, culled in regional tiles. */
(function(){
'use strict';
const canopyColors=['#36633a','#486f3d','#587541','#3c663c'];
let groveCanvas, canopyCanvas;
const forestLayers=new WeakMap();

function updateView(group,camera){
 const layers=forestLayers.get(group);
 if(!layers)return;
 const angle=Math.abs(camera.getWorldDirection(layers.direction).y);
 // Pans at a fixed pitch do not change the canopy blend.
 const reduced=!!(group.panorama?.moving&&group.panorama.limited);
 if(layers.reduced===reduced&&Math.abs(layers.lastAngle-angle)<.001)return;
 layers.reduced=reduced;
 layers.lastAngle=angle;
 const side=1-smoothStep((angle-.3)/.5),top=smoothStep((angle-.15)/.55);
 // Drop only the almost transparent side of the cross-fade in motion.
 const cutoff=reduced?.085:layers.groveMaterial.alphaTest;
 layers.groveMaterial.opacity=side;layers.groves.visible=side>=cutoff;
 layers.canopyMaterial.opacity=top;layers.canopies.visible=top>=cutoff;
}

function random(seed){
 const value=Math.sin(seed*12.9898+78.233)*43758.5453;
 return value-Math.floor(value);
}

function smoothStep(value){
 const t=Math.max(0,Math.min(1,value));
 return t*t*(3-2*t);
}

function foliage2D(context,x,y,width,height,color){
 context.fillStyle=color;
 context.beginPath();
 context.ellipse(x,y,width,height,0,0,Math.PI*2);
 context.fill();
 context.fillStyle='#789753';
 context.beginPath();
 context.ellipse(x-width*.25,y-height*.27,width*.47,height*.42,-.27,0,Math.PI*2);
 context.fill();
}

function groveTexture(){
 if(!groveCanvas){
  groveCanvas=document.createElement('canvas');
  groveCanvas.width=512;
  // Power-of-two dimensions keep trilinear minification available on WebGL 1.
  groveCanvas.height=128;
  const context=groveCanvas.getContext('2d');
  const yScale=groveCanvas.height/96;
  for(let i=0;i<12;i++){
   const x=20+i*42+(random(i+30)-.5)*16,base=(91-random(i+9)*9)*yScale;
   const h=(22+random(i+7)**2*60)*yScale,w=8+random(i+18)*9;
   context.fillStyle='#66583d';
   context.fillRect(x-1,base-h*.53,3,h*.53);
   foliage2D(context,x,base-h*.59,w,h*.39,canopyColors[i%canopyColors.length]);
  }
 }
 return forestTexture(groveCanvas);
}

function canopyTexture(){
 if(!canopyCanvas){
  canopyCanvas=document.createElement('canvas');
  canopyCanvas.width=canopyCanvas.height=256;
  const context=canopyCanvas.getContext('2d');
  for(let i=0;i<25;i++){
   const x=26+(i%5)*51+(random(i+41)-.5)*24,y=26+Math.floor(i/5)*51+(random(i+63)-.5)*24;
   const r=4+random(i+32)**1.65*10;
   foliage2D(context,x,y,r,r*(.75+random(i+78)*.5),canopyColors[i%canopyColors.length]);
  }
 }
 return forestTexture(canopyCanvas);
}

function forestTexture(canvas){
 const texture=new THREE.CanvasTexture(canvas);
 texture.colorSpace=THREE.SRGBColorSpace;
 texture.minFilter=THREE.LinearMipmapLinearFilter;
 texture.magFilter=THREE.LinearFilter;
 return texture;
}

function build(options){
 const steps=buildSteps(options);
 let result;
 do{result=steps.next();}while(!result.done);
 return result.value;
}

function* buildSteps({group,region,plan,height,city,bounds}){
 const foliage=window.CityStreets?.foliage(city);
 const extent=region?.extent||50000,spacing=200,tileSize=12000,tiles=new Map();
 let groveCount=0;
 const originX=city.lng*111320*Math.max(.02,Math.cos(city.lat*Math.PI/180));
 const originNorth=city.lat*111320;
 for(let row=Math.floor((originNorth-extent)/spacing);row<=Math.ceil((originNorth+extent)/spacing);row++){
  if((row&3)===0)yield;
  for(let col=Math.floor((originX-extent)/spacing);col<=Math.ceil((originX+extent)/spacing);col++){
   const seed=col*73856093^row*19349663;
   const x=(col+.13+random(seed)*.74)*spacing-originX;
   const z=originNorth-(row+.13+random(seed+47)*.74)*spacing;
   const axis=Math.max(Math.abs(x),Math.abs(z)),radius=Math.hypot(x,z);
   if(radius<4700||axis>extent)continue;
   const edgeDensity=1-.55*smoothStep((axis/extent-.53)/.47);
   const nearDensity=smoothStep((radius-4700)/1900);
   const cover=region?.vegetation?region.vegetation(x,z):
    (1-(region?.aridity?.(x,z)||0)*.99)*(1-(region?.coldness?.(x,z)||0)*.97);
   if(random(seed+101)>nearDensity*edgeDensity*.90*cover)continue;
   const width=135+random(seed+9)*44;
   if(region&&region.landDistance(x,z)<width*.5+18)continue;
   if(x>bounds.minX-60&&x<bounds.maxX+60&&z>bounds.minZ-60&&z<bounds.maxZ+60)continue;
   if(WorldRoads.nearSettlement(x,z,plan,100)||WorldRoads.distanceToRoad(x,z,plan)<80)continue;
   const y=height(x,z),treeLine=1-smoothStep((y-650)/600);
   if(random(seed+17)>treeLine)continue;
   const tileKey=Math.floor(x/tileSize)+':'+Math.floor(z/tileSize);
   let tile=tiles.get(tileKey);
   if(!tile){tile=[];tiles.set(tileKey,tile);}
   tile.push({x,z,y,w:width,h:13+random(seed+31)*9,color:random(seed+61)});
   groveCount++;
  }
 }

 group.userData.forestHorizon=extent;
 group.userData.farForestGroves=groveCount;
 if(!groveCount)return;

 const options={alphaTest:.012,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,fog:true};
 const material=new THREE.MeshBasicMaterial({...options,map:groveTexture()});
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
   '#include <uv_vertex>\nif(instanceMatrix[0].x<0.)vMapUv.x=1.-vMapUv.x;');
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
   'vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); mvPosition.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)); gl_Position=projectionMatrix*mvPosition;');
  window.CityStreets?.surface?.(shader,'grove');
 };
 material.customProgramCacheKey=()=> 'far-woodland-groves-v2';
 const groveGeometry=new THREE.PlaneGeometry(1,1);
 const canopyGeometry=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const canopyMaterial=new THREE.MeshBasicMaterial({...options,map:canopyTexture()});
 canopyMaterial.onBeforeCompile=shader=>window.CityStreets?.surface?.(shader,'grove');
 const groves=new THREE.Group(),canopies=new THREE.Group();
 const dummy=new THREE.Object3D(),color=new THREE.Color();
 for(const tile of tiles.values()){
  const mesh=new THREE.InstancedMesh(groveGeometry,material,tile.length);
  const top=new THREE.InstancedMesh(canopyGeometry,canopyMaterial,tile.length);
  for(const [index,p] of tile.entries()){
   dummy.position.set(p.x,p.y+p.h*.46,p.z);
   dummy.rotation.y=p.color>.5?Math.PI:0;
   dummy.scale.set(p.w,p.h,1);
   dummy.updateMatrix();
   color.setHSL(.23,.12,.78+p.color*.15);
   foliage?.tint(color,p.color,false);
   mesh.setMatrixAt(index,dummy.matrix);
   mesh.setColorAt(index,color);
   dummy.position.set(p.x,p.y+4+p.h*.27,p.z);
   dummy.rotation.y=p.color*Math.PI*2;
   dummy.scale.set(p.w,1,p.w);
   dummy.updateMatrix();
   top.setMatrixAt(index,dummy.matrix);
   top.setColorAt(index,color);
  }
  top.computeBoundingSphere();
  top.userData.farForestCanopies=true;
  mesh.computeBoundingSphere();
  mesh.userData.farForest=true;
  canopies.add(top);groves.add(mesh);
  yield;
 }
 group.add(canopies,groves);
 forestLayers.set(group,{groves,canopies,groveMaterial:material,canopyMaterial,direction:new THREE.Vector3()});
 return groves;
}

// The ecological raster chooses the community. These silhouettes illustrate
// growth habits, not a botanical inventory or surveyed tree locations.
function treeFamily(biome,profile,latitude,dry,cold,height,u){
 if(cold>.68||biome===11)return 'scrub';
 if(dry>.58)return 'scrub';
 if(height>810)return 'fir';
 if(biome===6||biome===5||biome===3)return u<.8?'fir':'broad';
 if(biome===10)return u<.66?'scrub':'fir';
 if(biome===12){
  if(profile==='italy'||profile==='mediterranean'||profile==='iberian')
   return u<.46?'stonePine':u<.68?'cypress':'olive';
  if(profile==='maghreb')return u<.68?'olive':u<.87?'stonePine':'cypress';
  return u<.5?'olive':'broad';
 }
 if(biome===7||biome===13)return u<.32?'scrub':'acacia';
 if(biome===8||biome===9)return u<.6?'broad':'scrub';
 if(biome===1||biome===14||biome===2)return biome===2&&u<.54?'acacia':'tropical';
 if(Math.abs(latitude)>54)return u<.74?'fir':'broad';
 if(biome===4){
  if(profile==='japanese'||profile==='korean'||profile==='chinese')
   return u<.36?'cedar':u<.55?'fir':'broad';
  return u<.14?'fir':'broad';
 }
 return Math.abs(latitude)<23?'tropical':'broad';
}

// Height of the crown centre, horizontal radius, vertical radius and foliage.
const habits={
 broad:[.70,.41,.35,0x67963c],tropical:[.73,.46,.34,0x409749],
 olive:[.58,.44,.31,0x91a556],acacia:[.73,.58,.21,0x95a53e],
 stonePine:[.78,.53,.23,0x639039],cypress:[.57,.14,.49,0x497737],
 fir:[.58,.29,.49,0x387052],cedar:[.64,.42,.39,0x497e43],
 scrub:[.41,.51,.32,0x989856]
};
function treeGeometry(family,near){
 const T=THREE,[cy,rx,ry,leaf]=habits[family];
 const positions=[],colors=[],normals=[],tint=new T.Color(),up=new T.Vector3(0,1,0);
 const rot=new T.Quaternion(),point=new T.Vector3(),normal=new T.Vector3();
 const needle=family==='fir'||family==='cedar';
 const bark=family==='olive'?0x75634d:0x735239;
 function piece(g,x,y,z,sx,sy,sz,col,amount,rotation){
  const pos=g.attributes.position,n=g.attributes.normal;
  tint.setHex(col);
  for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i);
   const light=amount*(.87+.28*point.y+.05*point.x);
   point.set(point.x*sx,point.y*sy,point.z*sz);
   normal.fromBufferAttribute(n,i).set(normal.x/sx,normal.y/sy,normal.z/sz).normalize();
   if(rotation){point.applyQuaternion(rotation);normal.applyQuaternion(rotation)}
   positions.push(point.x+x,point.y+y,point.z+z);
   normals.push(normal.x,normal.y,normal.z);
   colors.push(tint.r*light,tint.g*light,tint.b*light);
  }
  g.dispose();
 }
 function limb(x,y,z,xx,yy,zz,r,segments){
  const direction=new T.Vector3(xx-x,yy-y,zz-z),length=direction.length();
  rot.setFromUnitVectors(up,direction.normalize());
  piece(new T.CylinderGeometry(.52,1,1,segments,1,true).toNonIndexed(),(x+xx)/2,(y+yy)/2,(z+zz)/2,r,length,r,bark,1,rot);
 }
 // Bury the base and terminate inside the crown, including on the low mesh.
 limb(0,-.085,0,0,cy,0,near?.038:.043,near?7:4);
 if(!near){
  if(needle){
   piece(new T.ConeGeometry(1,2,6).toNonIndexed(),0,cy,0,rx,ry,rx,leaf,1);
  }else piece(new T.IcosahedronGeometry(1,0),0,cy,0,rx,ry,rx*.97,leaf,1);
 }else if(needle){
  for(let j=0;j<4;j++){
   const radius=rx*(1-j*.17),bottom=cy+ry*(-1+.39*j);
   const top=cy+ry*(j===3?1:.13+.29*j);
   piece(new T.CylinderGeometry(j===3?0:.19,1,1,9).toNonIndexed(),0,(bottom+top)/2,0,radius,top-bottom,radius,leaf,.8+.115*j);
  }
 }else{
  const narrow=family==='cypress';
  piece(new T.IcosahedronGeometry(1,1),0,cy,0,rx*.83,ry,rx*.79,leaf,.97);
  const lobes=narrow?6:9;
  for(let j=0;j<lobes;j++){
   const angle=j*2.39996,scale=.42+.14*random(j+161);
   const x=rx*.63*Math.cos(angle),z=rx*.63*Math.sin(angle);
   const y=cy+ry*(narrow?-.48+.92*j/5:(j%2?.28:-.24)+random(j+41)*.19);
   if(j<4&&!narrow)limb(0,Math.max(.15,cy-ry*1.52),0,x,y,z,.024,4);
   piece(new T.IcosahedronGeometry(1,j>=6?0:1),x,y,z,rx*scale,ry*(narrow?.41:.62),rx*scale,leaf,.87+.28*random(j+127));
  }
  if(!narrow)for(let j=0;j<7;j++){
   const angle=j*2.39996+.8,offset=.36+random(j+231)*.31;
   piece(new T.IcosahedronGeometry(1,0),rx*offset*Math.cos(angle),cy+ry*(.68+random(j+61)*.19),rx*offset*Math.sin(angle),
    rx*.34,ry*.41,rx*.34,leaf,1.05+random(j+811)*.14);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.computeBoundingSphere();
 return geo;
}

// Ground contact on the level terrain only. Relief receives the sun shadow.
function treeContacts(group,feet,floor){
 if(!feet.length)return;
 const n=32,pixels=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const r=Math.hypot((x+.5)/n-.5,(y+.5)/n-.5)*2;
  const k=(y*n+x)*4;
  pixels[k]=39;pixels[k+1]=52;pixels[k+2]=21;
  pixels[k+3]=Math.round(140*Math.exp(-15*r*r)+78*Math.max(0,1-r)**2);
 }
 const map=new THREE.DataTexture(pixels,n,n);
 map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,
  polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false});
 const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat,feet.length);
 const m=new THREE.Matrix4();
 feet.forEach(({x,z,d},i)=>mesh.setMatrixAt(i,m.makeScale(d,1,d).setPosition(x,floor+.008,z)));
 mesh.userData={regionalForest:true,treeContact:true};mesh.raycast=()=>{};
 mesh.computeBoundingSphere();group.add(mesh);
}

function* buildLocal({group,city,region,trees,height,clear,randomAt,floor=-.12}){
 const foliage=window.CityStreets?.foliage(city);
 const profile=window.WorldArchitecture.forCity(city).id;
 const families={},feet=[],sets=new Map(),placed=new Map();
 const data=group.userData;
 const key=(x,z)=>Math.floor(x/16)*10000+Math.floor(z/16);
 function remember(x,z){
  const cell=key(x,z);
  if(!placed.has(cell))placed.set(cell,[]);
  placed.get(cell).push({x,z});
 }
 function separated(x,z){
  const cell=key(x,z);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
   const points=placed.get(cell+10000*dx+dz);
   if(points)for(const p of points)if((p.x-x)**2+(p.z-z)**2<32)return false;
  }
  return true;
 }
 function add(x,z,y,i,aridity,coldness,near,factor){
  const code=region?.biomeAt?.(x,z)||0;
  const family=treeFamily(code,profile,city.lat,aridity,coldness,y,randomAt(i+411));
  const size=(randomAt(i*21)<.72?3+randomAt(i*21+9)*5:8+randomAt(i*21+9)*5)*factor;
  const scale=size*(family==='scrub'?.31:family==='olive'?.74:1)*(1-aridity*.5);
  const id=family+(near?'-near':'-far');
  if(!sets.has(id))sets.set(id,{family,near,list:[]});
  sets.get(id).list.push({x,z,y,i,scale});
  families[family]=(families[family]||0)+1;
 }
 for(const t of trees)if(t.detailed)remember(t.x,t.z);
 let extra=0;
 for(let j=0;j<trees.length;j++){
  if(j&&j%4096===0)yield;
  const {x,z,i,y,aridity,coldness,detailed}=trees[j];
  add(x,z,y,i,aridity,coldness,detailed,1);
  if(!detailed||aridity>.55||coldness>.65)continue;
  const cover=region?.vegetation?.(x,z)??.6;
  for(let n=0;n<5;n++){
   const seed=i+491*(n+1);
   if(randomAt(seed+17)>cover*.96)continue;
   const angle=randomAt(seed+135)*Math.PI*2,r=7+randomAt(seed+120)*9;
   const xx=x+r*Math.cos(angle),zz=z+r*Math.sin(angle);
   if(!separated(xx,zz)||!clear(xx,zz))continue;
   const yy=height(xx,zz);
   if(Math.abs(yy-y)>2||yy>720)continue;
   if(region&&region.vegetation(xx,zz)<.12)continue;
   add(xx,zz,yy,seed,region?.aridity(xx,zz)||0,region?.coldness(xx,zz)||0,true,.56+randomAt(seed+111)*.30);
   remember(xx,zz);extra++;
  }
 }
 const mat=new THREE.MeshLambertMaterial({vertexColors:true});
 mat.onBeforeCompile=shader=>window.CityStreets?.surface?.(shader,'tree');
 const dummy=new THREE.Object3D(),color=new THREE.Color();
 for(const {family,near,list} of sets.values()){
  const mesh=new THREE.InstancedMesh(treeGeometry(family,near),mat,list.length);
  for(let j=0;j<list.length;j++){
   if(j&&j%4096===0)yield;
   const {x,z,y,i,scale}=list[j];
   if(near&&y===0&&height(x+3,z)===0&&height(x-3,z)===0&&height(x,z+3)===0&&height(x,z-3)===0){
    feet.push({x,z,d:Math.max(.6,scale*Math.max(.31,habits[family][1])*1.42)});
   }
   dummy.position.set(x,y===0?floor:y,z);dummy.rotation.y=randomAt(i*87)*Math.PI*2;
   dummy.scale.set(scale,scale*(.93+.14*randomAt(i+204)),scale*(.91+.18*randomAt(i+953)));
   dummy.updateMatrix();mesh.setMatrixAt(j,dummy.matrix);
   const light=.78+randomAt(i+107)*.38;
   color.setRGB(light*(.85+.30*randomAt(i+22)),light,light*(.82+.31*randomAt(i+35)));
   foliage?.tint(color,randomAt(i+22),false);
   mesh.setColorAt(j,color);
  }
  // Keep the family's crown, trunk, placement and tint on the same transform.
  if(near)mesh.geometry.userData.panoramaShape=()=>treeGeometry(family,false);
  mesh.userData={regionalForest:true,canopyFamily:family,near};
  mesh.computeBoundingSphere();mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 }
 treeContacts(group,feet,floor);
 data.canopyFamilies=families;data.nearForestTrees=trees.length+extra;data.companionTrees=extra;
}

window.WorldForest={build,buildSteps,updateView,buildLocal};
})();
