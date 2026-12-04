/* Compiled Roma study models in the real game's unchanged parcel allocator. */
(()=>{'use strict';const raw=new Map(),decoded=new WeakMap(),thresholds=[0,100,500,1500,4000,10000,25000,60000];
function supports(city){
 return typeof DecompressionStream==='function' &&
  window.MundoArchitectureFamilies.forCity(city).generators.homes==='MundoRomanHomes.buildStages';
}
function key(tier,premium){return tier+'-'+(premium?'premium':'standard');}
const lowRoofKeys=['2-standard-low-roof','2-premium-low-roof','4-standard-low-roof','4-premium-low-roof','5-standard-low-roof','5-premium-low-roof'];
function tier(points){let n=1;for(let i=1;i<8;i++)if(points>=thresholds[i])n=i+1;return n;}
const scriptURL=typeof document==='object'?document.currentScript?.src:null;
const pending=new Map();
async function fetchModel(name){
 const response=await fetch('/anteprima-roma/assets/roman-studio-v6/'+name+'.json.gz?v=roma-involucro-esterno');
 if(!response.ok||!response.body)throw Error('Roma model '+response.status);
 return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
async function loadModels(names){
 if(scriptURL&&typeof Worker==='function'){
  let worker;
  try{
   worker=new Worker(scriptURL,{name:'MundoCity Roma'});
   await new Promise((resolve,reject)=>{
    worker.onmessage=({data})=>{
     if(data.error)reject(Error(data.error));
     else if(data.complete)resolve();
     else raw.set(data.name,data.model);
    };
    worker.onmessageerror=()=>reject(Error('Unreadable Roma model'));
    worker.onerror=event=>{event.preventDefault();reject(Error(event.message));};
    worker.postMessage(names);
   });
   return;
  }catch(error){
   console.warn('Roma house worker unavailable, retrying remaining models on the main thread',error);
  }finally{worker?.terminate();}
 }
 const fetched=await Promise.allSettled(names.filter(name=>!raw.has(name)).map(async name=>raw.set(name,await fetchModel(name))));
 const failure=fetched.find(result=>result.status==='rejected');
 if(failure)throw failure.reason;
}
function variantFor(home,points,premium){
 const base=key(tier(points),premium);
 const lowered=base+'-low-roof';
 return (home.slot+home.blockIndex)%2===1 && lowRoofKeys.includes(lowered) ? lowered : base;
}
const storedPoints=home=>home.points;
function requiredKeys(homes,premium,points=storedPoints){
 const keys=new Set();
 for(const h of homes){
  const variant=variantFor(h,points(h),premium(h));
  // Lower roofs reuse indexed parts of the matching full-height pack.
  if(variant.endsWith('-low-roof'))keys.add(variant.slice(0,-'-low-roof'.length));
  keys.add(variant);
 }
 return keys;
}
function ready(homes,premium){
 for(const name of requiredKeys(homes,premium))if(!raw.has(name))return false;
 return true;
}
async function load(city,homes,premium){
 if(!supports(city))return;
 const waits=new Set(),missing=[];
 for(const name of requiredKeys(homes,premium)){
  if(pending.has(name))waits.add(pending.get(name));
  else if(!raw.has(name))missing.push(name);
 }
 if(missing.length){
  const batch=loadModels(missing).finally(()=>{for(const name of missing)pending.delete(name);});
  for(const name of missing)pending.set(name,batch);
  waits.add(batch);
 }
 await Promise.all(waits);
}
function array(text,Type=Float32Array){let b;if(Uint8Array.fromBase64)b=Uint8Array.fromBase64(text);else{const s=atob(text);b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);}return new Type(b.buffer);}
function decodeDeltas(text,values,stride,scale,indexLimit=Infinity){
 const bytes=array(text,Uint8Array),previous=new Int32Array(stride);
 let offset=0;
 for(let i=0;i<values.length;i++){
  let code=0,shift=0,byte;
  do{
   if(offset===bytes.length||shift>28)throw Error('Invalid Roma delta stream');
   byte=bytes[offset++];
   if(shift===28&&(byte&0xf0))throw Error('Invalid Roma delta value');
   code|=(byte&127)<<shift;
   shift+=7;
  }while(byte&128);
  const component=i%stride;
  previous[component]+=(code>>>1)^-(code&1);
  const value=previous[component];
  if(indexLimit!==Infinity&&(value<0||value>=indexLimit))throw Error('Invalid Roma mesh index');
  values[i]=value/scale;
 }
 if(offset!==bytes.length)throw Error('Unexpected Roma delta data');
 return values;
}
function vertexArray(text,vertices,stride,packed){
 if(!packed)return array(text);
 return decodeDeltas(text,new Float32Array(vertices*stride),stride,10000);
}
function expandColorRuns(runs,vertices){
 if(!Array.isArray(runs)||runs.length%4!==0||!Number.isSafeInteger(vertices)||vertices<0)
  throw Error('Invalid Roma vertex colors');
 // A single authored pigment can be fetched from one GPU row for every vertex and instance.
 const uniform=runs.length===4&&runs[0]===vertices&&vertices>1;
 const colors=new Float32Array(uniform?3:vertices*3);
 let offset=0;
 for(let i=0;i<runs.length;i+=4){
  const count=runs[i],red=runs[i+1],green=runs[i+2],blue=runs[i+3];
  const end=offset+(uniform?3:3*count);
  if(!Number.isSafeInteger(count)||count<=0||end>colors.length||
     !Number.isSafeInteger(red)||!Number.isSafeInteger(green)||!Number.isSafeInteger(blue))
   throw Error('Invalid Roma color run');
  const r=red/10000,g=green/10000,b=blue/10000;
  if(r===g&&g===b){
   colors.fill(r,offset,end);
  }else{
   for(let j=offset;j<end;j+=3){colors[j]=r;colors[j+1]=g;colors[j+2]=b;}
  }
  offset=end;
 }
 if(offset!==colors.length)throw Error('Incomplete Roma vertex colors');
 return colors;
}
function indexArray(part){
 const Type=part.indexBytes===2?Uint16Array:Uint32Array;
 if(part.indexCount===undefined)return array(part.i,Type);
 if(!Number.isSafeInteger(part.indexCount)||part.indexCount<0||part.indexCount%3!==0)
  throw Error('Invalid Roma index count');
 return decodeDeltas(part.i,new Type(part.indexCount),1,1,part.vertices);
}
function geometryBuffers(part,packed){
 const buffers={position:vertexArray(part.p,part.vertices,3,packed),normal:vertexArray(part.n,part.vertices,3,packed),
  uv:vertexArray(part.uv,part.vertices,2,packed),color:part.colorRuns!==undefined?expandColorRuns(part.colorRuns,part.vertices):vertexArray(part.c,part.vertices,3,packed),
  index:indexArray(part)};
 if(part.farIndex!==undefined)buffers.farIndex=indexArray({...part,i:part.farIndex,indexCount:part.farIndexCount});
 if(part.skylineIndex!==undefined)buffers.skylineIndex=indexArray({...part,i:part.skylineIndex,indexCount:part.skylineIndexCount});
 return buffers;
}
// Match Three.js bounds using the decoded Float32 positions that will reach the GPU.
function modelBounds(position){
 if(position.length===0)return null;
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<position.length;i+=3){
  for(let axis=0;axis<3;axis++){
   const value=position[i+axis];
   min[axis]=Math.min(min[axis],value);max[axis]=Math.max(max[axis],value);
  }
 }
 const center=min.map((value,axis)=>(value+max[axis])*.5);
 let radiusSq=0;
 for(let i=0;i<position.length;i+=3){
  const x=position[i]-center[0],y=position[i+1]-center[1],z=position[i+2]-center[2];
  radiusSq=Math.max(radiusSq,x*x+y*y+z*z);
 }
 return {min,max,center,radius:Math.sqrt(radiusSq)};
}
// Transfer finished attribute buffers. Only one copy of each array crosses into the scene.
if(typeof window==='undefined'){
 self.onmessage=async({data:names})=>{
  try{
   await Promise.all(names.map(async name=>{
    const model=await fetchModel(name),transfer=[];
    model.near=model.near.map(part=>{
     if(Number.isInteger(part))return part;
     const buffers=geometryBuffers(part,model.encoding==='delta-10000');
     for(const array of Object.values(buffers))transfer.push(array.buffer);
     const {p,n,uv,c,colorRuns,i,farIndex,skylineIndex,...settings}=part;
     return {...settings,buffers,bounds:modelBounds(buffers.position)};
    });
    self.postMessage({name,model},transfer);
   }));
   self.postMessage({complete:true});
  }catch(error){self.postMessage({error:String(error.message||error)});}
 };
 return;
}
function templates(T,keys){
 const result=decoded.get(T)||new Map();
 decoded.set(T,result);
 for(const k of keys){
 if(result.has(k))continue;
 const data=raw.get(k),layers={};layers.near=data.near.map(part=>{
 if(data.lowRoof&&Number.isInteger(part))return result.get(key(data.tier,data.premium)).near[part];
 const buffers=part.buffers||geometryBuffers(part,data.encoding==='delta-10000');
 const geometry=new T.BufferGeometry();
 for(const [name,stride] of [['position',3],['normal',3],['uv',2],['color',3]]){
  const values=buffers[name];
  // A positive divisor makes the GPU fetch the same RGB on all vertices of every legal instance.
  // Keep the original color shader input so the instance tint and colour interpolation are identical.
  const attribute=name==='color'&&values.length===3&&part.vertices>1
   ?new T.InstancedBufferAttribute(values,stride,false,0x7fffffff)
   :new T.BufferAttribute(values,stride);
  geometry.setAttribute(name,attribute);
 }
 geometry.setIndex(new T.BufferAttribute(buffers.index,1));
 if(part.bounds){
  const {min,max,center,radius}=part.bounds;
  geometry.boundingBox=new T.Box3(new T.Vector3().fromArray(min),new T.Vector3().fromArray(max));
  geometry.boundingSphere=new T.Sphere(new T.Vector3().fromArray(center),radius);
 }else{geometry.computeBoundingBox();geometry.computeBoundingSphere();}
 let distantGeometry;
 if(buffers.farIndex){
  distantGeometry=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(geometry.attributes))distantGeometry.setAttribute(name,attribute);
  distantGeometry.setIndex(new T.BufferAttribute(buffers.farIndex,1));
  distantGeometry.boundingBox=geometry.boundingBox;
  distantGeometry.boundingSphere=geometry.boundingSphere;
 }
 let skylineGeometry;
 if(buffers.skylineIndex){
  skylineGeometry=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(geometry.attributes))skylineGeometry.setAttribute(name,attribute);
  skylineGeometry.setIndex(new T.BufferAttribute(buffers.skylineIndex,1));
  skylineGeometry.boundingBox=geometry.boundingBox;
  skylineGeometry.boundingSphere=geometry.boundingSphere;
 }
 const pane=part.role==='residentialPane',glass=pane||part.role==='glass';
 const m=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:part.roughness,metalness:part.metalness,transparent:part.transparent,opacity:part.opacity,depthWrite:!part.transparent,envMapIntensity:glass?.72:.25});m.userData.romanSurfaceRole=part.role;
 // A single exterior skin blocks sunlight from either side.
 if(part.shellCaster)m.shadowSide=T.DoubleSide;
 m.userData.romanRoofBacking=part.roofBacking===true;
 if(part.role==='roofTile')window.MundoRomanRoof?.finish(m);
 else if(part.role==='hipClay'&&data.hipCourseMeters)window.MundoRomanRoof?.finishHip(m,true);
 else if(part.role==='shutter'){
  m.customProgramCacheKey=()=> 'roman-shutter-v1';
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec2 romanShutterUv;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nromanShutterUv=uv+vec2(.5);');
   shader.fragmentShader='varying vec2 romanShutterUv;\n'+shader.fragmentShader.replace(
    '#include <color_fragment>',`#include <color_fragment>
     float row=romanShutterUv.y*8.;
     float footprint=fwidth(row);
     float ridge=smoothstep(.22,.38,fract(row))*(1.-smoothstep(.48,.65,fract(row)));
     float face=smoothstep(.08,.15,romanShutterUv.x)*(1.-smoothstep(.85,.92,romanShutterUv.x));
     diffuseColor.rgb*=1.+ridge*face*.30*(1.-smoothstep(.20,.75,footprint));
    `);
  };
 }
 else window.MundoRomanMaterials?.finish(m,pane?'glass':part.role,{filterGrain:true,relief:part.role==='stone',skyReflection:glass,windowVariation:pane,paneUV:pane});
 return {geometry,material:m,tint:part.tint,roof:part.roofBacking||part.role==='roofTile'||part.role==='hipClay',cast:part.cast,close:part.close,mid:part.mid,continuousSlat:part.continuousSlat,continuousCornerStone:part.continuousCornerStone,distantGeometry,skylineGeometry};});
 // The structure stays visible at every range. Only hardware, relief and
 // small garden details use a distance threshold.
 for(const part of layers.near){
  const close=part.close??['flower','plant'].includes(part.material.userData.romanSurfaceRole);
  part.material.userData.romanCloseDetail=close;
  part.usesNearDetailThreshold=part.continuousSlat||part.continuousCornerStone||Boolean(part.distantGeometry&&['flower','plant'].includes(part.material.userData.romanSurfaceRole));
  part.layer=close&&!part.usesNearDetailThreshold?'near':part.mid?'detail':'structure';
 }
 result.set(k,{...data,...layers});}return result;}
function* buildStages(T,{city,homes,group,pickables,points,premium,paint,parcel,facing,recordBuilding,lawnTop=.064}){
 const library=templates(T,requiredKeys(homes,premium,points)),chunks=new Map(),dummy=new T.Object3D(),cameraBuildings=new Map();
 const renderCanvas=document.querySelector('#threeLayer canvas');
 const baseClay=new T.Color(0xb9623e);
 const towerBatches=[],cameraHomes=[],cameraSets=[];
 for(const home of homes){const k=Math.floor(home.x/164)+','+Math.floor(home.z/164);if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(home);}
 for(const list of chunks.values()){
  const centre=new T.Vector3(list.reduce((s,h)=>s+h.x,0)/list.length,0,list.reduce((s,h)=>s+h.z,0)/list.length),structure=new T.Group(),near=new T.Group(),detail=new T.Group(),distanceBatches=[],batches=new Map();
  const viewSets=new Map(),homeAreas=new Map();
  for(const h of list){
   const model=library.get(variantFor(h,points(h),premium(h)));if(!model)throw Error('Roma model not loaded');const b=parcel(h),angle=facing(h),modelW=model.max[0]-model.min[0],modelD=model.max[2]-model.min[2],height=model.max[1]-model.min[1];
   const horizontalScale=Math.min(1,(b.right-b.left-.30)/modelW,(b.bottom-b.top-.30)/modelD);
   const w=modelW*horizontalScale,d=modelD*horizontalScale;
   const ox=-(model.min[0]+model.max[0])*horizontalScale/2,oz=-(model.min[2]+model.max[2])*horizontalScale/2,ca=Math.cos(angle),sa=Math.sin(angle);
   dummy.position.set(h.x-centre.x+ox*ca+oz*sa,lawnTop-model.min[1],h.z-centre.z-ox*sa+oz*ca);dummy.rotation.set(0,angle,0);dummy.scale.set(horizontalScale,1,horizontalScale);dummy.updateMatrix();
   h._romanFootprint={width:w,depth:d,offsetZ:0,frontFree:(b.bottom-b.top-d)/2,rearFree:(b.bottom-b.top-d)/2};h._romanHeight=lawnTop+height;h._romanFloors=model.floors??model.tier;h._romanLowRoof=Boolean(model.lowRoof);
   recordBuilding?.(cameraBuildings,new T.Box3(new T.Vector3(-.5,0,-.5),new T.Vector3(.5,1,.5)),{x:h.x,y:lawnTop,z:h.z,w,height,d,rotation:angle});
   // Smaller instance bounds let Three reject off-screen homes without
   // altering the parent chunk's distance threshold or the source geometry.
   const cell=Math.floor(h.x/82)+','+Math.floor(h.z/82);
   const palette=paint(h),wall=new T.Color(palette.wall);
   // Packed vertices already carry the authored terracotta and tile variation.
   const roofColour=palette.explicit?palette.roof:palette.romanRoof;
   const roof=new T.Color(roofColour??0xffffff);
   if(roofColour!==undefined)roof.setRGB(roof.r/baseClay.r,roof.g/baseClay.g,roof.b/baseClay.b);
   // InstancedMesh copies this transform into its own buffer. All parts of one house share it.
   const placement=dummy.matrix.clone();
   // Model bounds enclose every layer, both roof profiles and the authored ornaments.
   // Include a margin for quantized vertices and Float32 instance transforms.
   const bounds=new T.Box3(new T.Vector3(...model.min),new T.Vector3(...model.max))
    .applyMatrix4(placement).translate(centre).expandByScalar(.03);
   const area={bounds,index:cameraHomes.length,inView:true};
   cameraHomes.push(area);homeAreas.set(h,area);
   for(const part of model.near){const level=part.layer,k=cell+':'+part.geometry.id;if(!batches.has(k))batches.set(k,{part,level,entries:[]});batches.get(k).entries.push({home:h,matrix:placement,color:part.tint?wall:part.roof?roof:null});}
   yield;
  }
  for(const {part,level,entries}of batches.values()){const mesh=new T.InstancedMesh(part.geometry,part.material,entries.length);mesh.castShadow=part.cast;mesh.receiveShadow=true;mesh.userData.romanLocalCaster=level!=='structure'||part.usesNearDetailThreshold;mesh.userData.homes=entries.map(e=>e.home);if(part.continuousSlat)mesh.userData.romanSlatBatch=true;if(part.continuousCornerStone)mesh.userData.romanCornerStoneBatch=true;for(let i=0;i<entries.length;i++){mesh.setMatrixAt(i,entries[i].matrix);if(entries[i].color)mesh.setColorAt(i,entries[i].color);}mesh.computeBoundingSphere();if(entries[0].home._romanFloors>=17){mesh.computeBoundingBox();towerBatches.push(mesh);}const areas=entries.map(entry=>homeAreas.get(entry.home));
   const setKey=areas.map(area=>area.index).join(',');
   let set=viewSets.get(setKey);
   if(!set){set={areas,layers:new Map()};viewSets.set(setKey,set);cameraSets.push(set);}
   let layerGroup=set.layers.get(level);
   if(!layerGroup){
    layerGroup=new T.Group();layerGroup.userData.romanFixedHomeGroup=true;
    (level==='near'?near:level==='detail'?detail:structure).add(layerGroup);
    set.layers.set(level,layerGroup);
   }
   layerGroup.add(mesh);pickables.push(mesh);if(part.distantGeometry){mesh.romanBroadShadowGeometry=part.skylineGeometry||part.distantGeometry;if(part.skylineGeometry)mesh.userData.romanSkylineTrim=part.skylineGeometry;distanceBatches.push({mesh,part});}}
  const lod=new T.LOD();lod.position.copy(centre);lod.add(structure);
  lod.addLevel(near,0);lod.addLevel(new T.Group(),260,.15);
  if(distanceBatches.length){
   const cameraPosition=new T.Vector3(),chunkPosition=new T.Vector3();
   let distant=false,plantsDistant=false,skylineDistant=false;
   lod.update=function(camera){
    T.LOD.prototype.update.call(this,camera);
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    chunkPosition.setFromMatrixPosition(this.matrixWorld);
    const range=cameraPosition.distanceTo(chunkPosition)/camera.zoom;
    const next=range>=(distant?340*.88:340);
    const nextPlants=range>=(plantsDistant?260*.85:260);
    // The thin trim returns subtend less than a pixel sooner on a
    // short display. Keep the same outward faces at every distance.
    const referenceHeight=camera.userData.romanTrimReferenceHeight??renderCanvas?.height??900;
    const skylineRange=Math.max(360,referenceHeight*.65);
    const nextSkyline=range>=skylineRange*(skylineDistant?.91:1);
    if(next===distant&&nextPlants===plantsDistant&&nextSkyline===skylineDistant)return;
    distant=next;
    plantsDistant=nextPlants;
    skylineDistant=nextSkyline;
    for(const {mesh,part} of distanceBatches){
     const coarse=part.usesNearDetailThreshold?plantsDistant:distant;
     mesh.geometry=skylineDistant&&part.skylineGeometry?part.skylineGeometry:coarse?part.distantGeometry:part.geometry;
    }
   };
  }
  if(detail.children.length){
   const ornaments=new T.LOD();
   ornaments.name='roman-distance-ornament';
   ornaments.addLevel(detail,0);ornaments.addLevel(new T.Group(),400,.12);
   structure.add(ornaments);
  }
  // The resident batches never change local transforms between rebuilds.
  lod.traverse(object=>{
   object.updateMatrix();
   object.matrixAutoUpdate=false;
  });
  group.add(lod);yield;
 }
 for(const mesh of towerBatches){
  mesh.updateWorldMatrix(true,false);
  mesh.userData.romanTowerWorldBounds=mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
 }
 group.updateWorldMatrix(true,false);
 for(const area of cameraHomes)area.bounds.applyMatrix4(group.matrixWorld);
 group.userData.romanHomeView={homes:cameraHomes,sets:cameraSets};
 group.userData.romanTowerBatches=towerBatches;
 group.userData.cameraBuildings=cameraBuildings;group.userData.romanHomes={count:homes.length,models:16};
}
window.MundoRomanHomes=Object.freeze({supports,load,ready,buildStages,tier});})();
