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
  const geometry = {
   box:new T.BoxGeometry(1,1,1), sphere:new T.SphereGeometry(1,12,8),
   pole:new T.CylinderGeometry(.5,.5,1,10), cone:new T.ConeGeometry(.5,1,8),
   baluster:new T.LatheGeometry([[.16,0],[.18,.07],[.11,.2],[.20,.48],[.12,.75],[.16,.94],[.16,1]].map(([r,y])=>new T.Vector2(r,y)),6)
  };
  const materials = new Map(), batches = new Map();
  function mat(color) {
   if (!materials.has(color)) {
    const material = new T.MeshStandardMaterial({color,roughness:.82,envMapIntensity:.35});
    window.MundoRomanMaterials.finish(material,'stone',{filterGrain:true});
    materials.set(color,material);
   }
   return materials.get(color);
  }
  function part(parent,type,color,x,y,z,w,h,d) {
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
    part(entry,'box',0x998e7c,0,.017,length/2,width,.034,length);
    for(const side of [-1,1])part(entry,'box',0xd6c6ab,side*(width/2-.15),.026,length/2,.27,.030,length);
    const spacing=1.75;
    for(let z=spacing/2;z<length-.35;z+=spacing)part(entry,'box',0xb7a58b,0,.029,z,width-.68,.025,.17);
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
   root.add(mesh);
  }
  root.position.set(bounds.x,pavingTop-.243,bounds.z);
  const centre=new T.Vector3();
  for(const water of fountain.waters){
   water.getWorldPosition(centre);
   water.material.userData.environmentIntensity=.65;
   window.MundoRomanWater?.finish(water.material,{centre:[centre.x,centre.z]});
  }
  root.userData.campidoglioArchitecture = [palace.metadata,...wings];
  root.userData.campidoglioFountain = fountain.metadata;
  root.userData.squareModels = ['campidoglio-nilo','campidoglio-tevere'];
  return root;
 }
 window.MundoWorldCampidoglio = Object.freeze({build});
})();
