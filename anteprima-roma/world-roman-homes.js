/* Compiled Roma study models in the real game's unchanged parcel allocator. */
(()=>{'use strict';const raw=new Map(),pending=new Map(),decoded=new WeakMap(),thresholds=[0,100,500,1500,4000,10000,25000,60000];
function supports(city){return city?.countryCode==='IT'&&/^(rome|roma)$/i.test(city.name||'')&&typeof DecompressionStream==='function';}
function key(tier,premium){return tier+'-'+(premium?'premium':'standard');}
const lowRoofKeys=['2-standard-low-roof','2-premium-low-roof','4-standard-low-roof','4-premium-low-roof','5-standard-low-roof','5-premium-low-roof'];
function tier(points){let n=1;for(let i=1;i<8;i++)if(points>=thresholds[i])n=i+1;return n;}
async function load(city){
 if(!supports(city))return;
 const keys=Array.from({length:16},(_,i)=>key((i>>1)+1,Boolean(i%2)));
 keys.push(...lowRoofKeys);
 await Promise.all(keys.map(k=>{
  if(raw.has(k))return;
  if(!pending.has(k))pending.set(k,(async()=>{
   const response=await fetch('/anteprima-roma/assets/roman-studio/'+k+'.json.gz?v=solai-roma-20261204');
   if(!response.ok||!response.body)throw Error('Roma model '+response.status);
   const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
   raw.set(k,await new Response(stream).json());
  })().finally(()=>pending.delete(k)));
  return pending.get(k);
 }));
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
function indexArray(part){
 const Type=part.indexBytes===2?Uint16Array:Uint32Array;
 if(part.indexCount===undefined)return array(part.i,Type);
 if(!Number.isSafeInteger(part.indexCount)||part.indexCount<0||part.indexCount%3!==0)
  throw Error('Invalid Roma index count');
 return decodeDeltas(part.i,new Type(part.indexCount),1,1,part.vertices);
}
function templates(T){if(decoded.has(T))return decoded.get(T);const result=new Map();const keys=[...raw.keys()].filter(k=>!lowRoofKeys.includes(k));keys.push(...lowRoofKeys.filter(k=>raw.has(k)));for(const k of keys){const data=raw.get(k),layers={};layers.near=data.near.map(part=>{
 if(data.lowRoof&&Number.isInteger(part))return result.get(key(data.tier,data.premium)).near[part];
 const packed=data.encoding==='delta-10000';
 const geometry=new T.BufferGeometry();
 for(const [name,field,stride] of [['position','p',3],['normal','n',3],['uv','uv',2],['color','c',3]]){
  geometry.setAttribute(name,new T.BufferAttribute(vertexArray(part[field],part.vertices,stride,packed),stride));
 }
 geometry.setIndex(new T.BufferAttribute(indexArray(part),1));
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 let distantGeometry;
 if(part.farIndex!==undefined){
  distantGeometry=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(geometry.attributes))distantGeometry.setAttribute(name,attribute);
  distantGeometry.setIndex(new T.BufferAttribute(indexArray({...part,i:part.farIndex,indexCount:part.farIndexCount}),1));
  distantGeometry.boundingBox=geometry.boundingBox;
  distantGeometry.boundingSphere=geometry.boundingSphere;
 }
 const pane=part.role==='residentialPane',glass=pane||part.role==='glass';
 const m=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:part.roughness,metalness:part.metalness,transparent:part.transparent,opacity:part.opacity,depthWrite:!part.transparent,envMapIntensity:glass?.72:.25});m.userData.romanSurfaceRole=part.role;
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
 return {geometry,material:m,tint:part.tint,roof:part.roofBacking||part.role==='roofTile'||part.role==='hipClay',cast:part.cast,close:part.close,mid:part.mid,distantGeometry};});
 // The structure stays visible at every range. Only hardware, relief and
 // small garden details use a distance threshold.
 for(const part of layers.near){
  const close=part.close??['flower','plant'].includes(part.material.userData.romanSurfaceRole);
  part.material.userData.romanCloseDetail=close;
  part.layer=close?'near':part.mid?'detail':'structure';
 }
 result.set(k,{...data,...layers});}decoded.set(T,result);return result;}
function* buildStages(T,{city,homes,group,pickables,points,premium,paint,parcel,facing,recordBuilding,lawnTop=.064}){
 const library=templates(T),chunks=new Map(),dummy=new T.Object3D(),cameraBuildings=new Map();
 const baseClay=new T.Color(0xb9623e);
 for(const home of homes){const k=Math.floor(home.x/164)+','+Math.floor(home.z/164);if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(home);}
 for(const list of chunks.values()){
  const centre=new T.Vector3(list.reduce((s,h)=>s+h.x,0)/list.length,0,list.reduce((s,h)=>s+h.z,0)/list.length),structure=new T.Group(),near=new T.Group(),detail=new T.Group(),distanceBatches=[],batches=new Map();
  for(const h of list){
   const modelKey=key(tier(points(h)),premium(h));
   const alternate=(h.slot+h.blockIndex)%2===1?library.get(modelKey+'-low-roof'):null;
   const model=alternate||library.get(modelKey);if(!model)throw Error('Roma model not loaded');const b=parcel(h),angle=facing(h),modelW=model.max[0]-model.min[0],modelD=model.max[2]-model.min[2],height=model.max[1]-model.min[1];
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
   for(const part of model.near){const level=part.layer,k=cell+':'+part.geometry.id;if(!batches.has(k))batches.set(k,{part,level,entries:[]});batches.get(k).entries.push({home:h,matrix:placement,color:part.tint?wall:part.roof?roof:null});}
   yield;
  }
  for(const {part,level,entries}of batches.values()){const mesh=new T.InstancedMesh(part.geometry,part.material,entries.length);mesh.castShadow=part.cast;mesh.receiveShadow=true;mesh.userData.romanLocalCaster=level!=='structure';mesh.userData.homes=entries.map(e=>e.home);for(let i=0;i<entries.length;i++){mesh.setMatrixAt(i,entries[i].matrix);if(entries[i].color)mesh.setColorAt(i,entries[i].color);}mesh.computeBoundingSphere();(level==='near'?near:level==='detail'?detail:structure).add(mesh);pickables.push(mesh);if(part.distantGeometry){mesh.romanBroadShadowGeometry=part.distantGeometry;distanceBatches.push({mesh,part});}}
  const lod=new T.LOD();lod.position.copy(centre);lod.add(structure);
  lod.addLevel(near,0);lod.addLevel(new T.Group(),260,.15);
  if(distanceBatches.length){
   const cameraPosition=new T.Vector3(),chunkPosition=new T.Vector3();
   let distant=false;
   lod.update=function(camera){
    T.LOD.prototype.update.call(this,camera);
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    chunkPosition.setFromMatrixPosition(this.matrixWorld);
    const next=cameraPosition.distanceTo(chunkPosition)/camera.zoom>=(distant?340*.88:340);
    if(next===distant)return;
    distant=next;
    for(const {mesh,part} of distanceBatches)mesh.geometry=distant?part.distantGeometry:part.geometry;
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
 group.userData.cameraBuildings=cameraBuildings;group.userData.romanHomes={count:homes.length,models:16};
}
window.MundoRomanHomes=Object.freeze({supports,load,buildStages,tier});})();
