/* Private Campidoglio: source-checked types, mapped river anchors, approximate sculpture. */
(()=>{'use strict';
function build(T,{root,profile,transform,monument,part,mat}){
 const n=profile.landmarks.find(p=>p.name==='Nilo'),t=profile.landmarks.find(p=>p.name==='Tevere');if(!n||!t)throw Error('Both reviewed river anchors are required');
 const np=transform.point(n),tp=transform.point(t),dx=tp.x-np.x,dz=tp.z-np.z,separation=Math.hypot(dx,dz),centre={x:(np.x+tp.x)/2,z:(np.z+tp.z)/2},angle=Math.atan2(-dz,dx),g=new T.Group();g.name='dea-roma-fountain-study';g.position.set(centre.x,.243,centre.z);g.rotation.y=angle;root.add(g);
 const marble=0xdccdb5,light=0xeadcc7,relief=0xcebea4,porphyry=0x77504c,waters=[];
 const put=(p,type,c,x,y,z,w,h,d)=>part(p,type,c,x,y,z,w,h,d,false);
 function beam(p,a,b,r,c=marble){const av=new T.Vector3(...a),bv=new T.Vector3(...b),axis=bv.clone().sub(av),mid=av.clone().add(bv).multiplyScalar(.5),m=put(p,'pole',c,mid.x,mid.y,mid.z,r*2,axis.length(),r*2);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());return m;}
 function stadium(w,d){const r=d/2,s=new T.Shape();s.moveTo(-w/2+r,-r);s.lineTo(w/2-r,-r);s.absarc(w/2-r,0,r,-Math.PI/2,Math.PI/2,false);s.lineTo(-w/2+r,r);s.absarc(-w/2+r,0,r,Math.PI/2,Math.PI*1.5,false);s.closePath();return s;}
 function stoneShape(shape,height,y,z){const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:12}),mat(marble));mesh.rotation.x=-Math.PI/2;mesh.position.set(0,y,z);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);return mesh;}
 function basin(w,d,y,z){
  stoneShape(stadium(w,d),.20,y,z);const rim=stadium(w,d);rim.holes.push(stadium(w-.40,d-.40));stoneShape(rim,.45,y+.20,z);
  const waterShape=new T.ShapeGeometry(stadium(w-.46,d-.46));waterShape.rotateX(-Math.PI/2);const waterMaterial=new T.MeshStandardMaterial({color:0x79b5bf,roughness:.18,metalness:.03,envMapIntensity:.65});waterMaterial.userData.romanSurfaceRole='water';window.MundoRomanWater?.finish(waterMaterial);
  const water=new T.Mesh(waterShape,waterMaterial);water.position.set(0,y+.57,z);water.receiveShadow=true;g.add(water);waters.push(water);
  return {width:w,depth:d,bottom:y,waterY:y+.57,rimTop:y+.65,z};
 }
 const width=separation-5.3,basins=[basin(width,4.1,0,2.0),basin(width-1.2,2.15,.83,.20)];
 put(g,'box',marble,0,.80,-.80,width+1,1.6,1.0);
 for(let i=0;i<5;i++){const x=(i-2)*(width-1.8)/4;put(g,'sphere',light,x,1.16,1.28,.19,.25,.065);put(g,'cone',light,x,1.45,1.27,.22,.14,.08);}
 // Recessed central niche; the back closes the aperture instead of showing sky.
 const wall=new T.Mesh(window.MundoRomanFacade.build(T,{width:7.0,height:7.1,thickness:.65,openings:[{x:0,y:3.90,w:3.7,h:5.3,arch:true}]}),mat(light));wall.position.z=-1.35;wall.castShadow=wall.receiveShadow=true;g.add(wall);
 put(g,'box',relief,0,3.55,-2.05,7.0,7.1,.45);
 for(const side of [-1,1]){put(g,'box',light,side*3.15,3.55,-1.23,.52,7.1,.45);put(g,'box',light,side*3.15,.20,-1.10,.80,.40,.82);put(g,'box',light,side*3.15,6.9,-1.12,.80,.24,.80);}
 put(g,'box',light,0,7.18,-1.50,7.65,.30,1.45);
 for(let i=0;i<3;i++)put(g,'box',i%2?relief:light,0,1.34+i*.43,-1.42,1.75-i*.25,.43,1.45-i*.10);
 const goddess=new T.Group();goddess.name='dea-roma-seated-study';goddess.position.set(0,2.39,-1.35);g.add(goddess);
 put(goddess,'box',marble,0,.65,-.18,.88,1.25,.62);put(goddess,'sphere',porphyry,0,1.08,.10,.32,.60,.26);put(goddess,'cone',porphyry,0,.48,.30,.75,.80,.69);put(goddess,'sphere',light,0,1.85,.10,.20,.25,.20);
 for(const side of [-1,1]){beam(goddess,[side*.18,.65,.12],[side*.24,.40,.52],.13,porphyry);beam(goddess,[side*.24,.40,.52],[side*.24,.05,.58],.10,porphyry);put(goddess,'sphere',light,side*.24,.05,.65,.13,.065,.20);}
 beam(goddess,[-.22,1.40,.1],[-.55,1.45,.27],.09,porphyry);beam(goddess,[.22,1.40,.1],[.55,1.18,.28],.09,porphyry);put(goddess,'sphere',light,.55,1.32,.28,.19,.19,.19);beam(goddess,[-.61,.10,.22],[-.61,2.35,.22],.025,relief);
 const riverModels=[];
 for(const [anchor,point,side]of [[n,np,-1],[t,tp,1]]){
  const p=new T.Group();p.name=anchor.name+'-river-study';p.position.x=side*separation/2;g.add(p);const inward=-side;
  put(p,'box',light,0,.18,0,5.2,.36,1.9);put(p,'box',relief,0,.43,-.12,4.8,.14,1.6);
  put(p,'sphere',marble,inward*.45,1.23,0,.78,.42,.44);put(p,'sphere',marble,-inward*.53,.84,.03,.74,.31,.44);
  put(p,'sphere',light,inward*1.24,1.90,.01,.26,.32,.27);put(p,'sphere',relief,inward*1.28,2.08,-.04,.28,.18,.28);put(p,'sphere',marble,inward*1.14,1.70,.20,.19,.20,.15);
  beam(p,[inward*.72,1.45,.04],[inward*1.58,.70,-.03],.18);beam(p,[inward*1.58,.70,-.03],[inward*.97,.62,.43],.13);
  beam(p,[inward*.40,1.40,.33],[-inward*.65,1.23,.52],.16);beam(p,[-inward*.65,1.23,.52],[-inward*1.44,1.44,.47],.12);
  for(const z of [-.20,.26]){put(p,'sphere',marble,-inward*1.16,.77,z,.72,.25,.27);beam(p,[-inward*.9,.77,z],[-inward*1.96,.54,z],.18);put(p,'sphere',light,-inward*2.08,.53,z+.08,.18,.12,.26);}
  // Broad drapery masses remain attached to the legs rather than thin floating cards.
  put(p,'sphere',relief,-inward*.95,.92,.05,.97,.25,.48);
  if(anchor.name==='Nilo'){
   const horn=put(p,'cone',relief,-inward*1.58,1.31,.39,.58,1.25,.50);horn.rotation.z=inward*.32;
   const sphinx=new T.Group();sphinx.position.set(-inward*.35,.49,.65);p.add(sphinx);put(sphinx,'sphere',marble,0,.20,0,.40,.16,.18);put(sphinx,'sphere',light,inward*.34,.44,0,.14,.19,.14);for(const z of [-.12,.12])put(sphinx,'box',light,inward*.12,.08,z,.65,.13,.09);
  }else{
   const wolf=new T.Group();wolf.position.set(inward*.45,.49,.65);p.add(wolf);put(wolf,'sphere',marble,0,.35,0,.40,.16,.14);put(wolf,'sphere',light,inward*.38,.50,0,.18,.12,.13);for(const x of [-.24,.24])for(const z of [-.09,.09])put(wolf,'pole',marble,x,.16,z,.055,.30,.055);for(const x of [-.12,.12]){put(wolf,'sphere',light,x,.11,.17,.09,.10,.09);put(wolf,'sphere',marble,x,.02,.19,.12,.06,.09);}
  }
  p.userData.riverStudy={name:anchor.name,mappedAnchor:point,source:anchor.source,reference:profile.fountainStudy.reference,shape:'source-checked-stylized',orientation:'derived-from-pair',documentedLength:4.5,plinthTop:.50};riverModels.push(p);
 }
 // Two real stair masses: each tread extends down to the civic ground.
 // The flights and railing proportions are a photo-guided study, not a survey.
 const treadPoints=[],steps=36,rise=7/steps,run=.305,outer=14.35;
 for(const side of [-1,1]){
  for(let i=0;i<steps;i++){
   const x=side*(outer-(i+.5)*run),height=(i+1)*rise;
   // Touch the neighboring riser without overlapping the coplanar side faces.
   put(g,'box',marble,x,height/2,-3.5,run,height,2.2);treadPoints.push(new T.Vector3(x,height,-3.5));
   if(i%3===0||i===steps-1)for(const z of [-2.60,-4.40]){
    put(g,'baluster',light,x,height,z,1,1.02,1);put(g,'box',light,x,height+.05,z,.36,.10,.36);
   }
  }
  for(const z of [-2.39,-4.61])beam(g,[side*(outer-.5*run),rise+1.02,z],[side*(outer-(steps-.5)*run),7+1.02,z],.085,light);
 }
 put(g,'box',light,0,7.05,-3.35,7.1,.30,3.2);
 root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(g);
 return {root:g,waters,metadata:{reference:profile.fountainStudy.reference,centre,centreEvidence:'derived-midpoint-of-mapped-river-anchors',angle,separation,basins,rivers:riverModels.map(p=>p.userData.riverStudy),goddess:'seated-porphyry-study-with-spear-and-globe',nicheHeight:5.3,stairs:{stepsPerFlight:steps,rise,run,shape:'photo-guided-not-surveyed',treads:treadPoints.map(p=>g.localToWorld(p).toArray())},shape:'source-checked-stylized',bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},missing:['architectural enclosure','measured sculptural surfaces']}};
}
window.MundoRomeCampidoglioFountain=Object.freeze({build});
})();
