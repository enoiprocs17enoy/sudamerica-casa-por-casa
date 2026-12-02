/* Roma-only mapped civic frontages; depth/elevation remain stylized game studies. */
(()=>{'use strict';
function build(T,{root,profile,transform,monument,part,mat}){
 const results=[],stone=0xe1d2b8,wall=0xc9ac87;
 const glass=new T.MeshStandardMaterial({color:0x77959e,roughness:.22,metalness:.1,envMapIntensity:.7});glass.userData.romanSurfaceRole='glass';glass.userData.environmentIntensity=.7;window.MundoRomanMaterials.finish(glass,'glass',{skyReflection:true,windowVariation:true,paneUV:true});
 for(const [name,indices,reference]of [
  ['Palazzo Nuovo',[8,10],'https://www.museicapitolini.org/it/sede/piazza_e_palazzi/palazzo_nuovo'],
  ['Palazzo dei Conservatori',[39,40],'https://www.museicapitolini.org/sede/piazza_e_palazzi/palazzo_dei_conservatori']]){
  const a=transform.point(profile.outline[indices[0]]),b=transform.point(profile.outline[indices[1]]),cx=(a.x+b.x)/2,cz=(a.z+b.z)/2,w=Math.hypot(b.x-a.x,b.z-a.z),d=5.8;
  let nx=-(b.z-a.z)/w,nz=(b.x-a.x)/w;if(nx*(monument.x-cx)+nz*(monument.z-cz)<0){nx=-nx;nz=-nz;}
  const g=new T.Group();g.name=name==='Palazzo Nuovo'?'palazzo-nuovo-study':'palazzo-conservatori-study';g.position.set(cx,.243,cz);g.rotation.y=Math.atan2(nx,nz);root.add(g);
  const put=(type,c,x,y,z,sx,sy,sz)=>part(g,type,c,x,y,z,sx,sy,sz,false),box=(c,x,y,z,sx,sy,sz)=>put('box',c,x,y,z,sx,sy,sz);
  const bays=7,pitch=w/bays,windows=[],porticos=[],upper=[],figures=[];
  for(let i=0;i<bays;i++){const x=-w/2+(i+.5)*pitch;upper.push({x,y:3.15,w:i===3?2.8:1.82,h:i===3?2.75:2.55},{x,y:6.10,w:.88,h:.80});}
  // Actual upper shell openings, on front and back; an open corridor below.
  const shell=new T.Mesh(window.MundoRomanFacade.boxGeometry(T,{width:w,depth:d,height:7.4,thickness:.35,openings:[upper,[],upper.map(o=>({...o,x:-o.x})),[]]}),mat(wall));shell.position.set(0,5.1,-d/2);shell.castShadow=shell.receiveShadow=true;g.add(shell);
  const lowerOpenings=Array.from({length:bays},(_,i)=>({x:-w/2+(i+.5)*pitch,y:2.65,w:1.65,h:2.6})),backWall=new T.Mesh(window.MundoRomanFacade.build(T,{width:w,height:5.1,thickness:.35,openings:lowerOpenings}),mat(wall));backWall.position.z=-d;backWall.castShadow=backWall.receiveShadow=true;g.add(backWall);
  box(stone,0,.09,-d/2,w+.22,.18,d+.28);
  for(const side of [-1,1])box(wall,side*(w/2-.175),2.65,-d/2,.35,4.9,d);
  function opening(x,y,ww,hh,z,angle=0){
   const f=new T.Group();f.position.set(x,y,z);f.rotation.y=angle;g.add(f);const pane=new T.Mesh(new T.BoxGeometry(ww,hh,.025),glass);pane.receiveShadow=true;f.add(pane);
   for(const side of [-1,1])part(f,'box',stone,side*(ww/2+.10),0,.34,.20,hh+.35,.30,false);
   for(const side of [-1,1])part(f,'box',stone,0,side*(hh/2+.10),.34,ww+.40,.20,.30,false);
   part(f,'box',stone,0,-hh/2-.18,.44,ww+.67,.14,.50,false);
   if(hh>2)part(f,'box',stone,0,hh/2+.25,.40,ww+.72,.16,.46,false);
   part(f,'box',stone,0,0,.045,.06,hh,.07,false);part(f,'box',stone,0,0,.045,ww,.06,.07,false);
   windows.push({x,y,z,w:ww,h:hh,angle});
  }
  for(const o of upper){opening(o.x,o.y+5.1,o.w,o.h,-.31);opening(-o.x,o.y+5.1,o.w,o.h,-d+.31,Math.PI);}
  for(const o of lowerOpenings)opening(o.x,o.y,o.w,o.h,-d+.31,Math.PI);
  for(let i=0;i<=bays;i++){
   const x=-w/2+i*pitch;
   box(stone,x,6.44,.12,.65,11.90,.36);box(stone,x,.34,.16,1.0,.32,.66);box(stone,x,12.37,.18,1.05,.28,.66);
   for(const offset of [-.72,.72]){
    if(i===0&&offset<0||i===bays&&offset>0)continue;
    box(stone,x+offset,.31,.33,.66,.26,.66);put('pole',stone,x+offset,2.67,.33,.36,4.46,.36);box(stone,x+offset,4.97,.33,.77,.20,.77);
   }
   for(const side of [-1,1])put('sphere',stone,x+side*.30,12.17,.18,.22,.16,.22);
  }
  for(const [y,h,depth]of [[5.10,.24,d+.50],[12.60,.30,d+.68],[12.92,.24,d+.94]])box(stone,0,y,-d/2,w+.55,h,depth);
  // The courtyard-facing portico has no fake dark front wall.
  for(let i=0;i<bays;i++){
   const x=-w/2+(i+.5)*pitch;porticos.push({x,y:2.2,z:.7});
   // A coffer grid is supported by the floor slab above, not suspended cards.
   for(const z of [-1.1,-2.8,-4.5])box(stone,x,4.94,z,pitch-.45,.08,.10);
  }
  const roof=window.MundoRomanRoof.build(T,{w:d+.35,d:w+.4,base:13.05,rise:.85,color:0xa85339,seed:31,step:.70,maxTriangles:1800,ridgeFraction:.85,filteredClay:true});roof.rotation.y=Math.PI/2;roof.position.z=-d/2;g.add(roof);
  box(stone,0,13.10,.12,w+.5,.20,.52);box(stone,0,13.25,.12,w+.5,.18,.52);box(stone,0,14.29,.12,w+.5,.18,.52);
  for(let i=0;i<bays*8;i++)put('baluster',stone,-w/2+(i+.5)*w/(bays*8),13.34,.12,1,.90,1);
  for(let i=0;i<=bays;i++){
   const x=-w/2+i*pitch;box(stone,x,13.82,.12,.58,1.15,.62);box(stone,x,14.42,.12,.85,.16,.85);
   // Eight anonymous decorative figures; identities/anatomy are not claimed.
   const firstFigurePart=g.children.length;
   for(const side of [-1,1]){put('sphere',stone,x+side*.11,14.58,.13,.11,.08,.18);put('sphere',stone,x+side*.09,14.83,.12,.10,.24,.11);}
   put('cone',stone,x,15.06,.12,.42,.62,.34);put('sphere',stone,x,15.38,.12,.25,.30,.18);put('sphere',stone,x,15.78,.12,.15,.19,.15);
   for(const side of [-1,1]){put('sphere',stone,x+side*.25,15.32,.12,.09,.20,.10);put('sphere',stone,x+side*.25,15.04,.17,.08,.17,.09);}
   figures.push(g.children.slice(firstFigurePart));
  }
  root.updateMatrixWorld(true);
  function ray(p,depth){const direction=new T.Vector3(0,0,-1).applyAxisAngle(new T.Vector3(0,1,0),g.rotation.y+p.angle),origin=g.localToWorld(new T.Vector3(p.x+Math.cos(p.angle??0)*(p.w??0)*.22+Math.sin(p.angle??0)*depth,p.y+(p.h??0)*.20,p.z-Math.sin(p.angle??0)*(p.w??0)*.22+Math.cos(p.angle??0)*depth));return {origin:origin.toArray(),direction:direction.toArray()};}
  const bounds=new T.Box3().setFromObject(g),metadata={name,reference,source:profile.source,sourceOutlineIndices:indices,frontageEndpoints:[a,b],frontageLength:w,angle:g.rotation.y,depth:d,shape:'mapped-frontage-source-guided-elevation',bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},windowRays:windows.map(p=>ray(p,1)),porticoRays:porticos.map(p=>ray({...p,angle:0},0)),anonymousRoofFigures:8,figureContacts:figures.map(pieces=>{const b=new T.Box3();for(const piece of pieces)b.union(new T.Box3().setFromObject(piece));return {bottom:b.min.y,supportTop:.243+14.50};}),measuredElevation:false};results.push(metadata);
 }
 return results;
}
window.MundoRomeCampidoglioWings=Object.freeze({build});
})();
