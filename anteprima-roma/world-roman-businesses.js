/* Native business identity and progression, with the actual Roma study architecture. */
(()=>{'use strict';const factories=new WeakMap(),pavingMaterials=new WeakMap();
function supports(city){return city?.countryCode==='IT'&&/^(rome|roma)$/i.test(city.name||'');}
const dependencies=[
 ['roman-awning.js','MundoRomanAwning'],['roman-roof.js','MundoRomanRoof'],
 ['game-business-models.js','MundoGameBusinesses','rome-business23'],['study-cinema-entry.js','MundoStudyCinemaEntry','rome-business21'],
 ['study-service-buildings.js','MundoStudyBuildings','rome-business24'],
 ['study-service-architecture.js','MundoStudyServices']
];
let loaded;
async function load(city){
 if(!supports(city))return;
 // These modules register factories. Their cross-references run at build time.
 if(!loaded)loaded=Promise.allSettled(dependencies.map(([file,name,version='rome-business17'])=>{
  if(window[name])return;
  return new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=file+'?v='+version;
   script.onload=()=>{
    if(window[name])resolve();
    else{script.remove();reject(Error('Missing '+name));}
   };
   script.onerror=()=>{script.remove();reject(Error('Unable to load '+file));};
   document.head.append(script);
  });
 })).then(results=>{
  const failed=results.find(result=>result.status==='rejected');
  if(failed)throw failed.reason;
 }).catch(error=>{loaded=null;throw error;});
 return loaded;
}
function build(T,{city,shops,progressFor,parcel,facing}){
 if(!factories.has(T))factories.set(T,window.MundoStudyServices.create(T,'rome'));const S=factories.get(T),root=new T.Group(),batches=new Map(),dummy=new T.Object3D(),white=new T.Color(),fits=[];
 const paints=[0xe6cba0,0xe9e7df,0xd9a99c,0xa0bfc3,0xaec8a4,0xd7a078,0xb4b9b7,0xc28c82];
 const geometryKeys=new WeakMap();
 const slab=new T.BoxGeometry(1,1,1),crown=new T.IcosahedronGeometry(.5,1),bloom=new T.IcosahedronGeometry(.5,0);
 const pavingBottom=.116,accessTop=.156,sidewalkTop=.235,preferredRampLength=1.5,maxRampGrade=.08;
 const ramp=slab.clone(),rampPositions=ramp.attributes.position;
 for(let i=0;i<rampPositions.count;i++){
  if(rampPositions.getY(i)>0&&rampPositions.getZ(i)<0){
   rampPositions.setY(i,(accessTop-pavingBottom)/(sidewalkTop-pavingBottom)-.5);
  }
 }
 ramp.computeVertexNormals();
 const accessMaterial=new T.MeshStandardMaterial({color:0xbda288,roughness:.89});
 accessMaterial.userData.romanShopAccess=true;
 window.MundoRomanGround?.paving(accessMaterial);
 const soilMaterial=new T.MeshStandardMaterial({color:0x665342,roughness:.98});
 const edgeMaterial=S.mat(0xb9ae95),leafMaterial=S.mat(0x578044);
 const flowerLeaves=S.mat(0x6a8c43);
 const flowerColours=[0xd77a8b,0xf0cd75,0xf1dfc1].map(colour=>S.mat(colour));
 function frontage(parent,width,depth,modelDepth,threshold){
  const front=threshold?.z??modelDepth/2,end=depth/2,clearance=end-front;
  const centreX=threshold?.x??0;
  const rampLength=Math.min(preferredRampLength,clearance);
  const approach={front,clearance,hasThreshold:Boolean(threshold)};
  if(rampLength<(sidewalkTop-accessTop)/maxRampGrade)return approach;
  function place(geometry,material,x,y,z,w,h,d){
   const mesh=new T.Mesh(geometry,material);
   mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
   mesh.receiveShadow=true;mesh.castShadow=geometry===crown;
   parent.add(mesh);
  }
  const accessWidth=Math.min(3.2,width*.27,width-2*Math.abs(centreX)),landing=end-rampLength;
  if(landing-front>.001)place(slab,accessMaterial,centreX,(pavingBottom+accessTop)/2,(front+landing)/2,
   accessWidth,accessTop-pavingBottom,landing-front);
  place(ramp,accessMaterial,centreX,(pavingBottom+sidewalkTop)/2,(landing+end)/2,
   accessWidth,sidewalkTop-pavingBottom,rampLength);
  const plantingClearance=end-modelDepth/2;
  if(plantingClearance<3.05)return approach;
  const bedWidth=Math.min(3,width*.19),bedDepth=Math.min(4.5,plantingClearance-.95),bedZ=end-bedDepth/2-.50;
  for(const side of [-1,1]){
   const x=side*width*.34;
   place(slab,edgeMaterial,x,.147,bedZ,bedWidth,.11,bedDepth);
   const soilTop=.223;
   place(slab,soilMaterial,x,soilTop-.025,bedZ,bedWidth-.22,.05,bedDepth-.22);
   for(const offset of [-.25,.25]){
    const z=bedZ+bedDepth*offset,depth=Math.min(1.05,bedDepth*.31);
    place(crown,leafMaterial,x,soilTop+.22,z,bedWidth*.55,.55,depth);
   }
   for(const offset of [-1,0,1]){
    const flowerX=x+offset*bedWidth*.19;
    place(bloom,flowerLeaves,flowerX,soilTop+.11,bedZ,.30,.29,.34);
    place(bloom,flowerColours[offset+1],flowerX,soilTop+.26,bedZ,.22,.16,.22);
   }
  }
  return approach;
 }
 function geometryKey(g){
  let key=geometryKeys.get(g);
  if(key!==undefined)return key;
  const a=g.attributes.position;
  let hash=2166136261;
  for(let i=0;i<a.array.length;i++)hash=Math.imul(hash^Math.round(a.array[i]*100000),16777619);
  key=[a.count,g.index?.count||0,hash,g.attributes.uv?.count||0].join(':');
  geometryKeys.set(g,key);
  return key;
 }
 function collect(mesh,matrix,shop,color){const mat=mesh.material,key=geometryKey(mesh.geometry)+':'+[mat.type,mat.color.getHex(),mat.roughness,mat.metalness,mat.transparent,mat.opacity,mat.side,mat.map?.id,mat.customProgramCacheKey(),mesh.castShadow].join(':');if(!batches.has(key))batches.set(key,{mesh,entries:[]});batches.get(key).entries.push({matrix:matrix.clone(),shop,color:color?.clone()});}
 for(const original of shops){const progress=progressFor(original),bounds=parcel(original),w=bounds.right-bounds.left,d=bounds.bottom-bounds.top,shop={...original,romanClearAccess:true,romanHotelScale:original.business==='Hotel',romanMarketCloth:original.business==='Supermercato'&&progress.premium,romanMarketTier:original.business==='Supermercato'&&!progress.premium?window.MundoRomanHomes.tier(progress.points):0,x:0,z:0,lz:1,left:-w/2,right:w/2,top:-d/2,bottom:d/2,progress:{...progress}};S.palette.wall=paints[progress.paintIndex]??paints[0];
  const built=S.business(shop),owner=built.root;owner.updateMatrixWorld(true);const box=new T.Box3().setFromObject(owner),size=box.getSize(new T.Vector3()),scale=Math.min(1,(w-.4)/size.x,(d-.4)/size.z),centre=box.getCenter(new T.Vector3());owner.scale.multiplyScalar(scale);owner.position.set(-centre.x*scale,.12,-centre.z*scale);const placed=new T.Group();placed.position.set((bounds.left+bounds.right)/2,0,(bounds.top+bounds.bottom)/2);placed.rotation.y=facing(original);placed.add(owner);
  const door=owner.getObjectByName('roman-market-hall-threshold')??
   owner.getObjectByName('roman-shop-door')??owner.getObjectByName('roman-cinema-threshold');
  const threshold=door?.userData.romanThreshold?
   placed.worldToLocal(door.localToWorld(new T.Vector3(...door.userData.romanThreshold))):null;
  const approach=frontage(placed,w,d,size.z*scale,threshold);
  placed.updateMatrixWorld(true);
  const actual=new T.Box3().setFromObject(placed);if(actual.min.x<bounds.left-.001||actual.max.x>bounds.right+.001||actual.min.z<bounds.top-.001||actual.max.z>bounds.bottom+.001)throw Error('Roma business outside parcel');original._romanBusinessHeight=actual.max.y;
  placed.traverse(m=>{if(!m.isMesh)return;if(m.isInstancedMesh){for(let i=0;i<m.count;i++){m.getMatrixAt(i,dummy.matrix);dummy.matrix.premultiply(m.matrixWorld);let color=null;if(m.instanceColor){color=new T.Color();m.getColorAt(i,color);}collect(m,dummy.matrix,original,color);}}else collect(m,m.matrixWorld,original);});
  if(!pavingMaterials.has(T))pavingMaterials.set(T,new Map());const pavingCache=pavingMaterials.get(T),pavingIndex=progress.pavingIndex??0;if(!pavingCache.has(pavingIndex)){const m=new T.MeshStandardMaterial({color:[0xd8c9af,0xc1b59d,0xcba17e][pavingIndex]??0xd8c9af,roughness:.85});window.MundoRomanGround?.paving(m,pavingIndex);pavingCache.set(pavingIndex,m);}const base=new T.Mesh(new T.BoxGeometry(w-.10,.25,d-.10),pavingCache.get(pavingIndex));base.position.set((bounds.left+bounds.right)/2,-.005,(bounds.top+bounds.bottom)/2);base.receiveShadow=true;base.updateMatrixWorld();collect(base,base.matrixWorld,original);fits.push({id:original.id,scale,tier:window.MundoRomanHomes.tier(progress.points),premium:progress.premium,approach,min:actual.min.toArray(),max:actual.max.toArray()});
 }
 // Split only dense opaque groups. The renderer can skip cells entirely
 // outside the camera, keeping every shop, window and prop at every zoom.
 function* spatialBatches(){
  for(const batch of batches.values()){
   const {geometry,material}=batch.mesh;
   const trianglesPerPart=(geometry.index?.count??geometry.attributes.position.count)/3;
   if(material.transparent||batch.entries.length<24||batch.entries.length*trianglesPerPart<22000){
    yield batch;continue;
   }
   const cells=new Map();
   for(const entry of batch.entries){
    const position=entry.matrix.elements;
    const key=Math.floor(position[12]/150)+':'+Math.floor(position[14]/150);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(entry);
   }
   for(const entries of cells.values())yield {mesh:batch.mesh,entries};
  }
 }
 for(const {mesh:source,entries}of spatialBatches()){const mesh=new T.InstancedMesh(source.geometry,source.material,entries.length);mesh.castShadow=source.castShadow;mesh.receiveShadow=true;mesh.userData.shops=entries.map(e=>e.shop);const hasColor=entries.some(v=>v.color);entries.forEach((e,i)=>{mesh.setMatrixAt(i,e.matrix);if(e.color)mesh.setColorAt(i,e.color);else if(hasColor)mesh.setColorAt(i,white.setHex(0xffffff));});mesh.computeBoundingSphere();root.add(mesh);}
 root.userData.romanBusinesses={count:shops.length,fits};return root;
}
window.MundoRomanBusinesses=Object.freeze({supports,load,build});})();
