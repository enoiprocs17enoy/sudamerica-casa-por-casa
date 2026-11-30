/* Compiled Roma study models in the real game's unchanged parcel allocator. */
(()=>{'use strict';const raw=new Map(),pending=new Map(),decoded=new WeakMap(),thresholds=[0,100,500,1500,4000,10000,25000,60000];
function supports(city){return city?.countryCode==='IT'&&/^(rome|roma)$/i.test(city.name||'')&&typeof DecompressionStream==='function';}
function key(tier,premium){return tier+'-'+(premium?'premium':'standard');}
function tier(points){let n=1;for(let i=1;i<8;i++)if(points>=thresholds[i])n=i+1;return n;}
async function load(city){if(!supports(city))return;await Promise.all(Array.from({length:16},(_,i)=>{const k=key((i>>1)+1,Boolean(i%2));if(raw.has(k))return;if(!pending.has(k))pending.set(k,(async()=>{const r=await fetch('assets/roman-homes/'+k+'.json.gz?v=2');if(!r.ok)throw Error('Roma model '+r.status);const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();raw.set(k,data);})().catch(e=>{pending.delete(k);throw e;}));return pending.get(k);}));}
function array(text,Type=Float32Array){let b;if(Uint8Array.fromBase64)b=Uint8Array.fromBase64(text);else{const s=atob(text);b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);}return new Type(b.buffer);}
function templates(T){if(decoded.has(T))return decoded.get(T);const result=new Map();for(const [k,data]of raw){const layers={};layers.near=data.near.map(part=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(array(part.p),3));g.setAttribute('normal',new T.BufferAttribute(array(part.n),3));g.setAttribute('uv',new T.BufferAttribute(array(part.uv),2));g.setAttribute('color',new T.BufferAttribute(array(part.c),3));g.setIndex(new T.BufferAttribute(array(part.i,Uint32Array),1));g.computeBoundingBox();g.computeBoundingSphere();
 const m=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:part.roughness,metalness:part.metalness,transparent:part.transparent,opacity:part.opacity,depthWrite:!part.transparent,envMapIntensity:part.role==='glass'?.72:.25});m.userData.romanSurfaceRole=part.role;
 window.MundoRomanMaterials?.finish(m,part.role,{filterGrain:true,relief:part.role==='stone',skyReflection:part.role==='glass'});
 return {geometry:g,material:m,tint:part.tint,cast:part.cast};});
 // Never replace an arch, roof, wall, balcony or window with its bounding box.
 // Reuse the exact same geometry AND material. Only subpixel petals/sprigs fade.
 layers.mid=layers.near.filter(part=>!['flower','plant'].includes(part.material.userData.romanSurfaceRole));
 result.set(k,{...data,...layers});}decoded.set(T,result);return result;}
function* buildStages(T,{city,homes,group,pickables,points,premium,paint,parcel,facing,recordBuilding,lawnTop=.064}){
 const library=templates(T),chunks=new Map(),dummy=new T.Object3D(),white=new T.Color(0xffffff),cameraBuildings=new Map();
 for(const home of homes){const k=Math.floor(home.x/164)+','+Math.floor(home.z/164);if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(home);}
 for(const list of chunks.values()){
  const centre=new T.Vector3(list.reduce((s,h)=>s+h.x,0)/list.length,0,list.reduce((s,h)=>s+h.z,0)/list.length),near=new T.Group(),mid=new T.Group(),batches=new Map();
  for(const h of list){const model=library.get(key(tier(points(h)),premium(h)));if(!model)throw Error('Roma model not loaded');const b=parcel(h),angle=facing(h),w=model.max[0]-model.min[0],d=model.max[2]-model.min[2],height=model.max[1]-model.min[1];
   // No stretching: every model keeps the study's human and storey scale.
   if(w>b.right-b.left-.30||d>b.bottom-b.top-.30)throw Error('Roma model exceeds parcel');
   const ox=-(model.min[0]+model.max[0])/2,oz=-(model.min[2]+model.max[2])/2,ca=Math.cos(angle),sa=Math.sin(angle);
   dummy.position.set(h.x-centre.x+ox*ca+oz*sa,lawnTop-model.min[1],h.z-centre.z-ox*sa+oz*ca);dummy.rotation.set(0,angle,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
   h._romanFootprint={width:w,depth:d,offsetZ:0,frontFree:(b.bottom-b.top-d)/2,rearFree:(b.bottom-b.top-d)/2};h._romanHeight=lawnTop+height;h._romanFloors=model.tier;
   recordBuilding?.(cameraBuildings,new T.Box3(new T.Vector3(-.5,0,-.5),new T.Vector3(.5,1,.5)),{x:h.x,y:lawnTop,z:h.z,w,height,d,rotation:angle});
   for(const level of ['near','mid'])for(const part of model[level]){const k=level+':'+part.geometry.id;if(!batches.has(k))batches.set(k,{part,level,entries:[]});batches.get(k).entries.push({home:h,matrix:dummy.matrix.clone(),color:part.tint?paint(h).wall:null});}
   yield;
  }
  for(const {part,level,entries}of batches.values()){const mesh=new T.InstancedMesh(part.geometry,part.material,entries.length);mesh.castShadow=part.cast;mesh.receiveShadow=true;mesh.userData.homes=entries.map(e=>e.home);for(let i=0;i<entries.length;i++){mesh.setMatrixAt(i,entries[i].matrix);if(part.tint)mesh.setColorAt(i,white.setHex(entries[i].color));}mesh.computeBoundingSphere();(level==='near'?near:mid).add(mesh);pickables.push(mesh);}
  const lod=new T.LOD();lod.position.copy(centre);lod.addLevel(near,0);lod.addLevel(mid,180,.15);group.add(lod);yield;
 }
 group.userData.cameraBuildings=cameraBuildings;group.userData.romanHomes={count:homes.length,models:16};
}
window.MundoRomanHomes=Object.freeze({supports,load,buildStages,tier});})();
