/* The game retains the mapped pavement and monuments. Add the civic façades. */
(() => {
 'use strict';
 function build(T, profile, fit, bounds, pavingTop) {
  const surveyed = window.MundoRomeCampidoglioProfile;
  if (!surveyed || profile.source !== surveyed.source ||
      profile.outline.length !== surveyed.outline.length ||
      !profile.outline.every((p,i) => Math.hypot(p.x-surveyed.outline[i].x,p.z-surveyed.outline[i].z)<.05)) return null;
  const root = new T.Group();
  root.name = 'campidoglio-civic-architecture';
  function shrubGeometry(detail){
   const shrub=window.MundoRomanVegetation?.clusterGeometry(T,.5,detail);
   if(!shrub)return null;
   const bounds=shrub.boundingBox,size=bounds.getSize(new T.Vector3());
   const centre=bounds.getCenter(new T.Vector3());
   shrub.translate(-centre.x,-centre.y,-centre.z);
   shrub.scale(1/size.x,1/size.y,1/size.z);
   return shrub;
  }
  const shrubs=shrubGeometry(2),distantShrubs=shrubGeometry(1);
  const geometry = {
   box:new T.BoxGeometry(1,1,1), sphere:new T.SphereGeometry(1,12,8),
   pole:new T.CylinderGeometry(.5,.5,1,10), cone:new T.ConeGeometry(.5,1,8),
   foliage:new T.IcosahedronGeometry(.5,1),
   baluster:new T.LatheGeometry([[.16,0],[.18,.07],[.11,.2],[.20,.48],[.12,.75],[.16,.94],[.16,1]].map(([r,y])=>new T.Vector2(r,y)),6)
  };
  const materials = new Map(), batches = new Map();
  const leaves=[0x4f743e,0x67934c,0x729b55],flowers=[0xb86b8e,0xe2ba64];
  geometry.shrub=shrubs??geometry.foliage;
  const plantColors=new Set([...leaves,...flowers]);
  // Keep the study palette as identifiers while giving the playable façades
  // separate plaster and limestone finishes under the outdoor light.
  const plasterTints=new Map([[0xcda580,0xc58b66],[0xc9ac87,0xc2a07a]]);
  const limestone=new Set([0xe3d4b9,0xe1d2b8]);
  function mat(color) {
   if (!materials.has(color)) {
    const plaster=plasterTints.has(color),stoneTrim=limestone.has(color);
    const material = new T.MeshStandardMaterial({color:plasterTints.get(color)??color,
     roughness:plaster?.94:stoneTrim?.76:.82,envMapIntensity:plaster?.22:.35,
     vertexColors:Boolean(shrubs&&leaves.includes(color))});
    material.userData.environmentIntensity=material.envMapIntensity;
    if(leaves.includes(color))window.MundoRomanVegetation?.finishMaterial(T,material,{
     sunDirection:new T.Vector3(155,205,115),strength:.16,leafDetail:true
    });
    else if(!plantColors.has(color))window.MundoRomanMaterials.finish(material,plaster?'plaster':'stone',
     {filterGrain:true,relief:stoneTrim});
    materials.set(color,material);
   }
   return materials.get(color);
  }
  const planterFootprints=[];
  function part(parent,type,color,x,y,z,w,h,d) {
   if(parent.name==='campidoglio-apron-planters'&&color===0xb9a98c)
    planterFootprints.push({x,z,w,d});
   const mesh = new T.Mesh(geometry[type],mat(color));
   mesh.position.set(x,y,z);
   mesh.scale.set(w,h,d);
   parent.add(mesh);
   const key = type+':'+color+':'+(parent.name==='campidoglio-cordonata-approach'?'ground':'architecture');
   if (!batches.has(key)) batches.set(key,[]);
   batches.get(key).push(mesh);
   return mesh;
  }
  const monument = fit.point(surveyed.landmarks.find(p=>p.model==='equestrian'));
  const fountain = window.MundoRomeCampidoglioFountain.build(T,{root,profile:surveyed,transform:fit,monument,part,mat});
  // Follow the outlets already modelled on the basin wall. The five short
  // streams share geometry and use the fountain clock for moving highlights.
  const basin=fountain.metadata.basins[0];
  const jetEnd=new T.Vector3(0,basin.waterY,1.90);
  const jetSpacing=(basin.width-1.8)/4;
  if(window.MundoRomanWater){
   const arc=new T.QuadraticBezierCurve3(new T.Vector3(0,1.16,1.31),
    new T.Vector3(0,1.14,1.62),jetEnd);
   const material=new T.MeshStandardMaterial({color:0xb6dfdf,roughness:.20});
   window.MundoRomanWater.finishStream(material);
   const streams=new T.InstancedMesh(new T.TubeGeometry(arc,9,.042,5,false),material,5);
   streams.name='campidoglio-basin-streams';
   const transform=new T.Matrix4();
   for(let i=0;i<streams.count;i++){
    transform.makeTranslation((i-2)*jetSpacing,0,0);
    streams.setMatrixAt(i,transform);
   }
   streams.computeBoundingSphere();
   fountain.root.add(streams);
  }
  const palace = window.MundoRomeCampidoglioPalace.build(T,{root,fountain,part,mat});
  const wings = window.MundoRomeCampidoglioWings.build(T,{root,profile:surveyed,transform:fit,monument,part,mat});
  // Follow the mapped southwest entrance axis out to the game's perimeter walk.
  // This stylized apron extension suggests the Cordonata with transverse stone bands.
  const approach = surveyed.walkwayDetails.find(path=>path.source==='https://www.openstreetmap.org/way/999270650');
  if(approach){
   const [inner,outer]=approach.points.map(fit.point);
   const dx=outer.x-inner.x,dz=outer.z-inner.z;
   const axisLength=Math.hypot(dx,dz),nx=dx/axisLength,nz=dz/axisLength;
   const width=7.5,edge=3.6;
   const rayLimit=(position,direction,halfSpan)=>Math.abs(direction)<1e-6?Infinity:
    (Math.sign(direction)*halfSpan-position)/direction;
   const length=Math.min(rayLimit(outer.x,nx,bounds.width/2-edge-Math.abs(nz)*width/2),
    rayLimit(outer.z,nz,bounds.depth/2-edge-Math.abs(nx)*width/2));
   if(Number.isFinite(length)&&length>2){
    const entry=new T.Group();
    entry.name='campidoglio-cordonata-approach';
    entry.position.set(outer.x,.33-(pavingTop-.243),outer.z);
    entry.rotation.y=Math.atan2(nx,nz);
    root.add(entry);
    const treadStone=0x938a7e;
    part(entry,'box',treadStone,0,.017,length/2,width,.034,length);
    window.MundoRomanGround?.paving(mat(treadStone),2);
    for(const side of [-1,1])part(entry,'box',0xd6c6ab,side*(width/2-.15),.026,length/2,.27,.030,length);
    const spacing=1.75;
    for(let z=spacing/2;z<length-.35;z+=spacing)part(entry,'box',0xb7a58b,0,.029,z,width-.68,.025,.17);
    if(length>=42){
     // The crosswalks fit between the inner and outer pairs of beds.
     const connectorStone=0xb3a795,connectorZ=length*.52;
     window.MundoRomanGround?.paving(mat(connectorStone),1.4);
     for(const side of [-1,1]){
      const start=width/2,end=18.5,span=end-start,x=side*(start+end)/2;
      part(entry,'box',connectorStone,x,.013,connectorZ,span,.026,2.65);
      for(const rim of [-1,1]){
       part(entry,'box',0xd6c6ab,x,.020,connectorZ+rim*1.23,span,.024,.15);
      }
     }
    }
    if(length>=32){
     // Stylized planting on the game's outer apron, beyond the mapped outline.
     const planters=new T.Group();
     planters.name='campidoglio-apron-planters';
     entry.add(planters);
     for(const side of [-1,1])for(const fraction of [.38,.67]){
      const x=side*(width/2+3.1),z=length*fraction;
      part(planters,'box',0xb9a98c,x,.16,z,2.1,.32,8.6);
      part(planters,'box',0x72624a,x,.337,z,1.94,.035,8.34);
      for(const [offset,tint] of [[-2.52,leaves[1]],[0,leaves[2]],[2.52,leaves[1]]]){
       part(planters,'shrub',tint,x,.55,z+offset,1.82,.45,2.94);
      }
      for(let i=0;i<9;i++){
       const tx=x+(i%2?.28:-.24),tz=z+(i-4)*.88;
       const upright=i%3===1;
       // Taller clipped foliage is rooted in the same planter and leaves the route open.
       part(planters,'shrub',leaves[i%3],tx,upright?1.26:.54,tz,1.18,upright?1.86:.54,1.06);
       if(i%2===0)part(planters,'foliage',flowers[(i/2)%2],tx,.78,tz,.52,.27,.54);
      }
     }
     // Low garden islands fill the outlying apron without screening the stairs.
     const islandX=23.2,islandZ=length*.49,islandWidth=4.6,islandDepth=13.6;
     for(const side of [-1,1]){
      const x=side*islandX;
      const inside=[-1,1].every(across=>[-1,1].every(along=>{
       const lx=x+across*islandWidth/2,lz=islandZ+along*islandDepth/2;
       return Math.abs(outer.x+nz*lx+nx*lz)<bounds.width/2-edge&&
        Math.abs(outer.z-nx*lx+nz*lz)<bounds.depth/2-edge;
      }));
      if(!inside)continue;
      part(planters,'box',0xb9a98c,x,.12,islandZ,islandWidth,.24,islandDepth);
      part(planters,'box',0x72624a,x,.244,islandZ,4.4,.033,13.4);
      for(let i=0;i<5;i++){
       const z=islandZ+(i-2)*2.53;
       part(planters,'shrub',leaves[i%3],x+side*(i%2?-.36:.36),.94,z,3.42,1.43,3.12);
       part(planters,'foliage',flowers[i%2],x-side*1.14,.73,z+.38,.60,.37,.66);
      }
     }
     // The outer beds frame the approach from the street, clear of the stair axis.
     for(const side of [-1,1])for(const fraction of [.30,.68]){
      const x=side*14.1,z=length*fraction;
      part(planters,'box',0xb9a98c,x,.16,z,4.4,.32,9.6);
      part(planters,'box',0x72624a,x,.337,z,4.22,.035,9.37);
      // The tree stays inside its existing bed. Overlapping crowns keep
      // the full silhouette from the street and between the side paths.
      part(planters,'pole',0x79533f,x,1.56,z,.24,2.45,.24);
      part(planters,'shrub',leaves[0],x,3.44,z,3.78,2.72,3.48);
      for(const [across,along,height,w,h,d,tint] of [
       [-.82,.57,3.44,2.20,1.62,2.18,1],
       [.74,-.70,3.73,2.40,1.78,2.27,2],
       [-.41,-.98,3.54,2.08,1.63,2.14,1],
       [.38,1.00,3.79,1.98,1.59,2.09,2],
       [.10,-.18,4.41,2.17,1.28,2.13,1]
      ])part(planters,'shrub',leaves[tint],x+side*across,height,z+along,w,h,d);
      for(const end of [-1,1])for(const lane of [-1,1]){
       const tx=x+lane*.81,tz=z+end*2.88;
       part(planters,'shrub',leaves[lane<0?1:2],tx,.78,tz,1.38,.90,1.47);
       part(planters,'foliage',flowers[end<0?0:1],tx,.98,tz+end*.36,.54,.35,.53);
      }
     }
    }
    if(planterFootprints.length){
     // Bake a soft contact edge into one small mesh at ground level.
     const positions=[],colors=[],indices=[];
     const corners=[[-1,-1],[-1,1],[1,1],[1,-1]];
     for(const {x,z,w,d} of planterFootprints){
      const offset=positions.length/3;
      for(const [spread,opacity] of [[-.015,.23],[.41,0]]){
       for(const [side,end] of corners){
        positions.push(x+side*(w/2+spread),.008,z+end*(d/2+spread));
        colors.push(1,1,1,opacity);
       }
      }
      for(let edge=0;edge<4;edge++){
       const next=(edge+1)%4;
       indices.push(offset+edge,offset+4+edge,offset+4+next,
        offset+edge,offset+4+next,offset+next);
      }
     }
     const contactGeometry=new T.BufferGeometry();
     contactGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
     contactGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
     contactGeometry.setIndex(indices);
     const contactMaterial=new T.MeshBasicMaterial({color:0x493a2b,vertexColors:true,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
     const contact=new T.Mesh(contactGeometry,contactMaterial);
     contact.name='campidoglio-planter-contact';
     entry.add(contact);
    }
    entry.userData.reference='https://www.museicapitolini.org/it/sede/piazza_e_palazzi/piazza_e_cordonata';
    entry.userData.mapping={source:approach.source,extent:'stylized-approach'};
   }
  }
  root.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(root);
  if (box.min.x < -bounds.width/2 || box.max.x > bounds.width/2 ||
      box.min.z < -bounds.depth/2 || box.max.z > bounds.depth/2) return null;
  for (const parts of batches.values()) {
   const first = parts[0];
   const mesh = new T.InstancedMesh(first.geometry,first.material,parts.length);
   mesh.castShadow = first.parent.name!=='campidoglio-cordonata-approach';
   parts.forEach((p,i)=>{mesh.setMatrixAt(i,p.matrixWorld);p.removeFromParent();});
   mesh.computeBoundingSphere();
   mesh.receiveShadow = true;
   if(distantShrubs&&mesh.geometry===shrubs){
    const distant=new T.InstancedMesh(distantShrubs,mesh.material,mesh.count);
    distant.instanceMatrix=mesh.instanceMatrix;
    distant.castShadow=mesh.castShadow;
    distant.receiveShadow=mesh.receiveShadow;
    distant.computeBoundingSphere();
    const lod=new T.LOD(),centre=mesh.boundingSphere.center;
    lod.name='campidoglio-shrub-detail';
    lod.position.copy(centre);
    lod.userData.fullDetailShadow=true;
    mesh.position.copy(centre).negate();
    distant.position.copy(mesh.position);
    lod.addLevel(mesh,0);
    lod.addLevel(distant,145,.12);
    root.add(lod);
   }else root.add(mesh);
  }
  root.position.set(bounds.x,pavingTop-.243,bounds.z);
  const centre=new T.Vector3();
  for(const [index,water] of fountain.waters.entries()){
   water.getWorldPosition(centre);
   const material=water.material;
   material.color.setHex(0x519b9d);
   material.roughness=.24;
   material.userData.environmentIntensity=.78;
   window.MundoRomanWater?.finish(material,{centre:[centre.x,centre.z]});
   // The floor rises toward the limestone rim. Render the shallow shelf
   // within the existing water surface, with no second transparent layer.
   water.geometry.computeBoundingBox();
   const span=water.geometry.boundingBox.getSize(new T.Vector3());
   const shape=new T.Vector2((span.x-span.z)/2,span.z/2);
   const impact=new T.Vector2(index===0?jetSpacing:0,jetEnd.z-water.position.z);
   const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
   material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.civicWaterBasin={value:shape};
    shader.uniforms.civicWaterJet={value:impact};
    shader.vertexShader='varying vec2 civicWaterLocal;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\ncivicWaterLocal=position.xz;');
    shader.fragmentShader='varying vec2 civicWaterLocal;\nuniform vec2 civicWaterBasin,civicWaterJet;\n'+
     shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 rimPoint=vec2(max(0.,abs(civicWaterLocal.x)-civicWaterBasin.x),civicWaterLocal.y);
     float rimDistance=civicWaterBasin.y-length(rimPoint);
     float shallow=1.-smoothstep(.07,.55,rimDistance);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.48,.41),shallow*.38);
     ${shader.uniforms.romanWaterTime?`if(civicWaterJet.x>0.){
       float jetIndex=clamp(floor(civicWaterLocal.x/civicWaterJet.x+.5),-2.,2.);
       float radius=length(civicWaterLocal-vec2(jetIndex*civicWaterJet.x,civicWaterJet.y));
       float ripple=pow(.5+.5*cos(radius*43.-romanWaterTime*8.),6.);
       float detail=1.-smoothstep(.025,.09,fwidth(radius));
       float ring=ripple*(1.-smoothstep(.06,.42,radius))*detail;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.77,.77),ring*.55);
     }`:''}
    `);
   };
   material.customProgramCacheKey=()=>key+'|campidoglio-shallow-rim-ripples';
   material.needsUpdate=true;
  }
  root.userData.campidoglioArchitecture = [palace.metadata,...wings];
  root.userData.campidoglioFountain = fountain.metadata;
  root.userData.squareModels = ['campidoglio-nilo','campidoglio-tevere'];
  return root;
 }
 window.MundoWorldCampidoglio = Object.freeze({build});
})();
