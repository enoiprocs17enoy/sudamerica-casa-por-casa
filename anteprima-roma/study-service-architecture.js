/* PRIVATE STUDIES ONLY. Original functional game models, region-specific craft.
   This module is deliberately not loaded by index, laboratory or fused-preview. */
(()=>{'use strict';
function create(T,style){
 const morocco=style==='marrakech',japan=style==='kyoto',countryCode=morocco?'MA':japan?'JP':'IT',city={id:style==='rome'?'gn-3169070':'study-'+style,countryCode},mats=new Map(),geos=new Map();
 const palette=morocco?{wall:0xc58f72,stone:0xefd8b5,wood:0x795537,tile:0x237d73,metal:0x765c38}:japan?{wall:0xe7ddc8,stone:0xa9aaa1,wood:0x684a32,tile:0x425e65,metal:0x374342}:{wall:0xe6c9a0,stone:0xeee0c6,wood:0x755339,tile:0xb86b45,metal:0x38443f};
 const local=morocco?window.MundoMaghrebArchitecture.create(T):japan?window.MundoKyotoArchitecture.create(T):null;
 function mat(color,role='stone'){const key=color+role;if(mats.has(key))return mats.get(key);const m=new T.MeshStandardMaterial({color,roughness:role==='metal'?.43:.78,metalness:role==='metal'?.3:0});window.MundoRomanMaterials?.finish(m,role,{filterGrain:true});m.userData.studyShared=true;mats.set(key,m);return m;}
 function geometry(type){if(!geos.has(type)){const g=type==='pole'?new T.CylinderGeometry(.5,.5,1,10):type==='pot'?new T.CylinderGeometry(.5,.38,1,12):type==='leaf'&&window.MundoRomanVegetation?window.MundoRomanVegetation.clusterGeometry(T,.5,1):type==='leaf'?new T.IcosahedronGeometry(.5,1):new T.BoxGeometry(1,1,1);g.userData.studyShared=true;geos.set(type,g);}return geos.get(type);}
 function part(p,type,c,x,y,z,w,h,d,role='stone'){const o=new T.Mesh(geometry(type),mat(c,role));o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;p.add(o);return o;}
 const box=(p,c,x,y,z,w,h,d,role)=>part(p,'box',c,x,y,z,w,h,d,role);
 const replacement=window.MundoStudyBuildings?.create(T,style,{box,part,mat,palette,local});
 function planter(p,x,y,z,premium){part(p,'pot',palette.tile,x,y+.25,z,.60,.50,.60,'clay');const g=geometry('leaf');g.computeBoundingBox();const sy=.68,yy=y+.47-g.boundingBox.min.y*sy;part(p,'leaf',premium?0x4f8144:0x648b4d,x,yy,z,.82,sy,.82,'leaf');}
 function planeFrame(p,{x=0,y,z,w,h},premium){
  const thick=premium?.14:.10;
  if(morocco){local.archFrame(p,x,y-h/2-.04,z,w+.05,h+.06,palette.stone);if(premium)for(const side of [-1,1]){box(p,palette.tile,x+side*(w/2+.22),y,z+.025,.09,h+.32,.12,'clay');for(let j=0;j<4;j++)box(p,palette.stone,x+side*(w/2+.24),y-h/2+.15+j*(h-.2)/3,z+.10,.16,.09,.12);}}
  else{for(const side of [-1,1]){box(p,japan?palette.wood:palette.stone,x+side*(w/2+thick/2),y,z,thick,h+.24,.17,japan?'wood':'stone');box(p,japan?palette.wood:palette.stone,x,y+side*(h/2+.07),z,w+.30,.14,.20,japan?'wood':'stone');}
   if(japan){const count=premium?7:3;for(let j=0;j<count;j++)box(p,palette.wood,x-w*.43+j*w*.86/(count-1),y,z+.09,.035,h,.045,'wood');if(premium)for(const yy of [-.28,.28])box(p,palette.wood,x,y+yy*h,z+.10,w,.035,.05,'wood');}
   else{box(p,palette.stone,x,y-h/2-.15,z+.08,w+.40,.14,.30);if(premium){box(p,palette.stone,x,y+h/2+.22,z-.02,w+.48,.14,.29);box(p,palette.stone,x,y+h/2+.34,z-.04,w+.28,.10,.21);}}
  }
 }
 function decorateBusiness(result,shop){
  const premium=!!shop.progress.premium,angle=shop.lz===0?Math.PI:0,craft=new T.Group();craft.position.set(shop.x,0,shop.z);craft.rotation.y=angle;result.root.add(craft);
  const body=result.parts.find(p=>p.shop===shop&&p.kind==='body'),frames=result.parts.filter(p=>p.shop===shop&&(p.kind==='displayGlass'||p.kind==='shopUpperGlass'));
  if(body){
   // Grounded corner masonry/timber. Never grow an arcade to the roof of a tower.
   const h=Math.min(body.h,3.35),base=body.y-body.h/2;
   for(const sx of [-1,1])for(const sz of [-1,1]){
    if(japan)box(craft,palette.wood,body.x-shop.x+sx*(body.w/2+.035),base+h/2,body.z-shop.z+sz*(body.d/2+.035),premium?.20:.13,h,.15,'wood');
    else for(let n=0;n<Math.ceil(h/.40);n++){const hh=Math.min(.36,h-n*.40);if(hh>0)box(craft,palette.stone,body.x-shop.x+sx*(body.w/2+.025),base+n*.40+hh/2,body.z-shop.z+sz*(body.d/2+.025),premium?.34:.24,hh,.23);}
   }
   // Local front cornice, safely above the storefront, rather than an added opaque facade.
   box(craft,japan?palette.wood:palette.stone,body.x-shop.x,body.y+body.h/2-.16,body.z-shop.z+body.d/2+.035,body.w+.12,.22,.20,japan?'wood':'stone');
  }
  for(const f of frames){if(f.d>.3||f.w<.6||f.h<.5)continue;planeFrame(craft,{x:f.x-shop.x,y:f.y,z:f.z-shop.z+.075,w:f.w,h:f.h},premium);}
  const door=result.parts.find(p=>p.shop===shop&&p.kind==='entryDoor');if(door&&door.z>shop.z)planeFrame(craft,{x:door.x-shop.x,y:door.y,z:door.z-shop.z+.10,w:door.w,h:door.h},premium);
  const roof=result.parts.filter(p=>p.shop===shop&&p.kind==='roof'&&p.w>=3&&p.d>=3).sort((a,b)=>b.y-a.y)[0];
  if(roof&&morocco){const y=roof.y+roof.h/2;for(const s of [-1,1]){if(!result.root.userData.studyRoofRepairs?.length){box(craft,palette.stone,roof.x-shop.x+s*(roof.w/2-.06),y+.26,roof.z-shop.z,.14,.52,roof.d-.15);box(craft,palette.stone,roof.x-shop.x,y+.26,roof.z-shop.z+s*(roof.d/2-.06),roof.w-.15,.52,.14);}box(craft,palette.tile,roof.x-shop.x,y+.05,roof.z-shop.z+s*(roof.d/2+.02),roof.w-.2,.15,.10,'clay');}}
  if(premium&&body){for(const side of [-1,1])planter(craft,body.x-shop.x+side*(body.w/2+.55),.12,body.z-shop.z-body.d/2+.65,true);const fascia=result.parts.find(p=>p.shop===shop&&p.kind==='signFascia');if(fascia){for(const side of [-1,1])box(craft,morocco?0xc6a365:japan?0xb99359:0xbda76e,fascia.x-shop.x,fascia.y+side*(fascia.h/2+.055),fascia.z-shop.z+.13,fascia.w+.13,.045,.05,'metal');}}
  craft.userData.studyCraft={style,premium,frames:frames.length};return result;
 }
 function business(shop){
  const result=window.MundoGameBusinesses.build(T,{city,shops:[shop],romanMarketCloth:shop.romanMarketCloth}),fit=result.root.userData.shopParcelFits?.find(f=>f.id===shop.id);
  // Native shops fit their complete architecture to the parcel. Recorded part
  // descriptors precede that fit: apply it before attaching any authored craft.
  // Otherwise new roofs and frames would retain the original larger dimensions.
  if(fit){const angle=shop.lz===0?Math.PI:0,ca=Math.cos(angle),sa=Math.sin(angle),dx=fit.dx*ca-fit.dz*sa,dz=fit.dx*sa+fit.dz*ca;result.parts=result.parts.map(p=>({...p,x:shop.x+(p.x-shop.x)*fit.scale+dx,y:p.y*fit.scale,z:shop.z+(p.z-shop.z)*fit.scale+dz,w:p.w*fit.scale,h:p.h*fit.scale,d:p.d*fit.scale}));}
  // The native raised dining roofs had perimeter strips based on the ground
  // floor width/depth, suspended beside a smaller upper storey. Re-seat those
  // native pieces on the real upper roof, rather than hiding the defect.
  const upper=result.parts.filter(p=>['body','shopUpperBody'].includes(p.kind)&&p.w>=3&&p.d>=3&&p.h>1).sort((a,b)=>(b.y+b.h/2)-(a.y+a.h/2))[0],caps=result.parts.filter(p=>p.kind==='roof'&&p.w>=3&&p.d>=3&&(!upper||Math.abs(p.y-upper.y-upper.h/2)<1));
  const score=p=>upper?Math.abs(p.w-upper.w)+Math.abs(p.d-upper.d)+Math.abs(p.x-upper.x)+Math.abs(p.z-upper.z):0,cap=caps.sort((a,b)=>score(a)-score(b))[0],repairs=[];
  if(cap&&(!upper||score(cap)<2))for(let k=0;k<result.parts.length;k++){const p=result.parts[k],thin=p.w<.35||p.d<1.5,oversize=Math.abs(p.x-cap.x)+p.w/2>cap.w/2+.5||Math.abs(p.z-cap.z)+p.d/2>cap.d/2+.5;if(p.kind!=='roof'||p.y<cap.y-.7||p===cap||(!thin&&!oversize))continue;const next={...p};if(p.w<.35){next.x=cap.x+Math.sign(p.x-cap.x)*(cap.w/2-p.w/2-.03);next.z=cap.z;next.d=Math.min(p.d,cap.d-.12);next.y=cap.y+cap.h/2+p.h/2;}else if(p.d<1.5){next.x=cap.x;next.w=Math.min(p.w,cap.w-.08);next.z=cap.z+Math.sign(p.z-cap.z)*(cap.d/2-p.d/2-.03);next.y=cap.y;}else{next.x=cap.x;next.z=cap.z;next.w=Math.min(p.w,cap.w-.08);next.d=Math.min(p.d,cap.d-.08);next.y=cap.y;next.h=Math.min(p.h,cap.h*.85);}
   const angle=shop.lz===0?Math.PI:0,worldPoint=v=>new T.Vector3(shop.x+(v.x-shop.x)*Math.cos(angle)+(v.z-shop.z)*Math.sin(angle),v.y,shop.z-(v.x-shop.x)*Math.sin(angle)+(v.z-shop.z)*Math.cos(angle)),old=worldPoint(p),replacement=worldPoint(next);let found=false;
   for(const mesh of result.root.children){if(!mesh.isInstancedMesh)continue;for(let i=0;i<mesh.count;i++){const matrix=new T.Matrix4(),position=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion();mesh.getMatrixAt(i,matrix);matrix.decompose(position,q,scale);if(position.distanceTo(old)>.00001||Math.abs(scale.x-p.w)+Math.abs(scale.y-p.h)+Math.abs(scale.z-p.d)>.00001)continue;matrix.compose(replacement,q,new T.Vector3(next.w,next.h,next.d));mesh.setMatrixAt(i,matrix);mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();found=true;break;}if(found)break;}
   if(found){result.parts[k]=next;repairs.push({before:p,after:next,cap});}
  }
  result.root.userData.studyRoofRepairs=repairs;result.root.userData.studyNativeFit=fit||{scale:1,dx:0,dz:0};if(replacement)return replacement.business(result,shop);return decorateBusiness(window.MundoFusedBusinesses.decorate(T,result,{city,shops:[shop]}),shop);
 }
 function civic(zone,bounds){
  if(zone.kind==='park'||zone.kind==='monument')return replacement?replacement.landscape(zone,bounds):landscape(zone,bounds);
  if(replacement)return replacement.civic(window.MundoStudyNativeCivic.build(T,{city,zone,bounds}),zone,bounds);
  const result=(zone.kind==='hospital'||zone.kind==='clinic'?window.MundoFusedCivic:window.MundoGameCivic).build(T,{city,zone,bounds}),craft=new T.Group();result.root.add(craft);
  // Glazing coordinates come from the native windows: local details follow the
  // real wall apertures and do not obstruct the accessible entrance or vehicles.
  for(const mesh of result.root.children){if(!mesh.isInstancedMesh||!mesh.geometry.userData.perforatedMasonry)continue;for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,new T.Color(palette.wall));if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  const roofs=result.parts.filter(p=>p.kind==='roof');
  for(const r of roofs){
   const height=r.floors*3.5,W=r.w,D=r.d,columns=Math.max(2,Math.floor(W/4.3));
   for(let floor=0;floor<r.floors;floor++)for(const face of [-1,1])for(let col=0;col<columns;col++){
    const x=r.x+((col+.5)/columns-.5)*W,yy=1.92+floor*3.5;
    // Native entrances may replace central ground-floor windows.
    if(floor===0&&face===1&&Math.abs(x-r.x)<W*.21)continue;
    const panel=new T.Group();panel.position.set(r.x,0,r.z+face*(D/2+.025));panel.rotation.y=face<0?Math.PI:0;craft.add(panel);
    planeFrame(panel,{x:face*(x-r.x),y:yy,z:.02,w:W*.66/columns,h:1.64},true);
   }
   const h=Math.min(height,3.5);for(const side of [-1,1]){
    if(japan)box(craft,palette.wood,r.x+side*(W/2+.035),h/2+.18,r.z+D/2+.04,.17,h,.16,'wood');
    else for(let n=0;n<8;n++)box(craft,palette.stone,r.x+side*(W/2+.025),.18+(n+.5)*h/8,r.z+D/2+.04,.25,h/8-.025,.23);
   }
   if(morocco&&r.floors<=3)for(const face of [-1,1])box(craft,palette.tile,r.x,height+.18,r.z+face*(D/2+.03),W,.18,.10,'clay');
  }
  for(const o of craft.children)o.userData.publicZone=zone;craft.userData.studyCraft={style,public:true};return result;
 }
 function landscape(zone,b){const root=new T.Group(),p=new T.Group();p.position.set(b.x,0,b.z);root.add(p);const w=b.width,d=b.depth;
  box(p,palette.stone,0,.07,0,w,.14,d);box(p,morocco?0xb4b886:0x83a267,0,.15,0,w-2,.08,d-2,'earth');
  box(p,palette.stone,0,.205,0,3.0,.05,d-2);box(p,palette.stone,0,.206,0,w-2,.05,3.0);
  const basin=new T.Mesh(new T.CylinderGeometry(3.3,3.4,.65,48),mat(palette.stone));basin.position.set(0,.50,0);p.add(basin);
  const water=new T.Mesh(new T.CylinderGeometry(2.98,2.98,.035,48),new T.MeshStandardMaterial({color:0x5aa9ad,roughness:.19,metalness:.12}));water.position.y=.84;p.add(water);
  if(zone.kind==='monument'){const column=part(p,'pole',palette.stone,0,2.0,0,.70,2.4,.70);part(p,'pole',palette.stone,0,3.24,0,1.05,.10,1.05);part(p,'pot',palette.stone,0,3.56,0,.85,.54,.85);}else part(p,'pole',palette.stone,0,1.04,0,.5,.40,.5);
  for(const x of [-w*.30,w*.30])for(const z of [-d*.30,d*.30]){planter(p,x,.20,z,true);for(const side of [-1,1]){box(p,palette.wood,x+side*.42,.44,z+2.7,.12,.52,.12,'wood');}box(p,palette.wood,x,.75,z+2.7,1.4,.12,.50,'wood');box(p,palette.wood,x,1.02,z+2.94,1.4,.50,.10,'wood');}
  root.userData.studyLandscape={style,kind:zone.kind,realReconstruction:false};root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.userData.publicZone=zone;}});return {root,parts:[]};
 }
 return {business,civic,palette,part,box,mat,planter};
}
window.MundoStudyServices=Object.freeze({create});})();
