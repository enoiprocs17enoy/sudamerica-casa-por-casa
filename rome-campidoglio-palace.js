/* Roma-only civic architecture. Source-guided proportions, not surveyed elevations. */
(()=>{'use strict';
function build(T,{root,fountain,part,mat}){
 if(!fountain)throw Error('Palazzo Senatorio requires the mapped fountain frame');
 const g=new T.Group();g.name='palazzo-senatorio-study';g.position.copy(fountain.root.position);g.rotation.copy(fountain.root.rotation);root.add(g);
 const plaster=0xcda580,stone=0xe3d4b9,roof=0xa65036,bronze=0x4c584d,windows=[];
 const put=(type,c,x,y,z,w,h,d)=>part(g,type,c,x,y,z,w,h,d,false);
 const box=(c,x,y,z,w,h,d)=>put('box',c,x,y,z,w,h,d);
 const front=-5,centreZ=-9.3,height=17;
 const openings=[];for(const x of [-17.5,-12.5,-7.5,7.5,12.5,17.5])for(const y of [7.8,12.6])openings.push({x,y,w:1.65,h:2.55});
 openings.push({x:0,y:8.8,w:3.15,h:3.2});
 const back=openings.filter(o=>o.x!==0).map(o=>({...o}));
 const sides=[-1.8,1.8].flatMap(x=>[7.8,12.6].map(y=>({x,y,w:1.25,h:2.4})));
 const shell=new T.Mesh(window.MundoRomanFacade.boxGeometry(T,{width:42,depth:8.6,height,thickness:.45,openings:[openings,sides,back,sides]}),mat(plaster));
 shell.position.z=centreZ;shell.castShadow=shell.receiveShadow=true;g.add(shell);
 const glazing=new T.MeshStandardMaterial({color:0x77939a,roughness:.22,metalness:.12,envMapIntensity:.7});glazing.userData.romanSurfaceRole='glass';glazing.userData.environmentIntensity=.7;window.MundoRomanMaterials.finish(glazing,'glass',{skyReflection:true,windowVariation:true,paneUV:true});
 function windowFace(x,y,w,h,z,angle=0){
  const face=new T.Group();face.position.set(x,y,z);face.rotation.y=angle;g.add(face);
  const pane=new T.Mesh(new T.BoxGeometry(w,h,.035),glazing);pane.receiveShadow=true;face.add(pane);
  for(const sx of [-1,1])part(face,'box',stone,sx*(w/2+.12),0,.48,.24,h+.40,.34,false);
  for(const sy of [-1,1])part(face,'box',stone,0,sy*(h/2+.12),.48,w+.48,.24,.34,false);
  part(face,'box',stone,0,-h/2-.20,.59,w+.76,.15,.62,false);
  part(face,'box',stone,0,h/2+.28,.55,w+.85,.16,.54,false);
  part(face,'box',stone,0,0,.055,.06,h,.08,false);
  part(face,'box',stone,0,0,.055,w,.06,.08,false);
  windows.push({x,y,z,angle,width:w,height:h});
 }
 for(const o of openings.filter(o=>o.x!==0))windowFace(o.x,o.y,o.w,o.h,front-.40);
 for(const o of back)windowFace(-o.x,o.y,o.w,o.h,centreZ-4.3+.40,Math.PI);
 for(const side of [-1,1])for(const o of sides)windowFace(side*(21-.40),o.y,o.w,o.h,centreZ-side*o.x,side*Math.PI/2);
 // One true doorway meets the existing seven-metre staircase landing.
 box(0x574c3e,0,8.8,front-.42,3.12,3.18,.08);
 box(stone,0,7.12,front+.02,3.55,.16,.30);
 for(const side of [-1,1])box(stone,side*1.78,8.8,front+.17,.40,3.65,.45);
 box(stone,0,10.57,front+.17,3.95,.36,.46);
 // Rusticated lower courses remain below all openings.
 box(stone,0,.22,centreZ,42.7,.44,9.1);
 for(let course=0;course<7;course++)box(course%2?0xd6c5a9:0xddcdb1,0,.65+course*.66,front+.035,42,.61,.12);
 for(const x of [-20.4,-15,-10,-5,5,10,15,20.4]){
  box(stone,x,9.75,front+.18,.52,13.65,.40);
  box(stone,x,3.0,front+.18,.85,.34,.65);
  box(stone,x,16.42,front+.22,1.0,.28,.70);
  for(const side of [-1,1])put('sphere',stone,x+side*.29,16.20,front+.28,.22,.19,.28);
 }
 for(const [y,h,d]of [[5.05,.30,9.02],[10.75,.22,8.98],[16.8,.42,9.4],[17.18,.24,9.8]])box(stone,0,y,centreZ,43,h,d);
 // A low hipped roof is recessed behind the parapet, not a hovering red slab.
 const points=[[-21,0,-4.5],[21,0,-4.5],[21,0,4.5],[-21,0,4.5],[-16,1.35,0],[16,1.35,0]],indices=[0,1,5,0,5,4,1,2,5,2,3,4,2,4,5,3,0,4],roofGeometry=new T.BufferGeometry();
 roofGeometry.setAttribute('position',new T.Float32BufferAttribute(indices.flatMap(i=>points[i]),3));roofGeometry.computeVertexNormals();const roofMesh=new T.Mesh(roofGeometry,mat(roof));roofMesh.position.set(0,17.30,centreZ);roofMesh.castShadow=roofMesh.receiveShadow=true;g.add(roofMesh);
 for(let i=0;i<=42;i++){
  const x=-20.5+i*41/42;put('baluster',stone,x,17.30,front+.16,1,.94,1);
 }
 box(stone,0,18.30,front+.16,42.3,.18,.50);
 for(const x of [-20.5,-15,-10,-5,0,5,10,15,20.5])box(stone,x,17.80,front+.16,.54,1.13,.58);
 // Three superposed tower orders with an open belfry and a visible bell.
 box(plaster,0,21.10,centreZ,8.1,7.6,6.7);
 for(const y of [17.50,21.25,24.93])box(stone,0,y,centreZ,8.65,.34,7.2);
 for(const x of [-3.68,3.68])box(stone,x,21.20,centreZ+3.41,.34,7.2,.28);
 for(const x of [-2.85,2.85])for(const z of [-2.25,2.25])box(stone,x,27.05,centreZ+z,.60,4.0,.60);
 box(plaster,0,29.05,centreZ,6.45,.45,5.35);box(stone,0,29.40,centreZ,7.2,.28,6.05);
 part(g,'cone',bronze,0,26.45,centreZ,1.05,1.2,1.05,true);part(g,'sphere',bronze,0,27.12,centreZ,.48,.25,.48,true);part(g,'box',bronze,0,28.04,centreZ,.09,1.65,.09,true);
 box(stone,0,29.85,centreZ,6.3,.62,5.2);box(stone,0,30.35,centreZ,2.3,.38,2.3);
 put('sphere',stone,0,31.08,centreZ,.29,.56,.28);put('sphere',stone,0,31.84,centreZ,.19,.23,.19);box(stone,0,30.58,centreZ,.9,.18,.9);
 // Authored dial, no downloaded photograph or full-frame texture.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');ctx.fillStyle='#eee3cb';ctx.fillRect(0,0,256,256);ctx.strokeStyle='#655a48';ctx.lineWidth=3;ctx.beginPath();ctx.arc(128,128,119,0,Math.PI*2);ctx.stroke();
 ctx.font='bold 19px Georgia';ctx.fillStyle='#514535';ctx.textAlign='center';ctx.textBaseline='middle';for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.fillText(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i],128+Math.sin(a)*90,128-Math.cos(a)*90);}
 for(const [a,length]of [[-.9,55],[1.0,78]]){ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(128+Math.sin(a)*length,128-Math.cos(a)*length);ctx.stroke();}
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const dialMaterial=new T.MeshStandardMaterial({map:texture,roughness:.8}),dial=new T.Mesh(new T.CircleGeometry(1.30,48),dialMaterial);dial.position.set(0,21.37,centreZ+3.36);g.add(dial);
 root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(g),rays=windows.map(w=>{const a=w.angle,direction=new T.Vector3(-Math.sin(a),0,-Math.cos(a)).transformDirection(g.matrixWorld),origin=g.localToWorld(new T.Vector3(w.x+Math.cos(a)*w.width*.22+Math.sin(a),w.y+w.height*.20,w.z-Math.sin(a)*w.width*.22+Math.cos(a)));return {origin:origin.toArray(),direction:direction.toArray()};});
 return {root:g,metadata:{name:'Palazzo Senatorio',reference:'https://museicapitolini.org/it/sede/piazza_e_palazzi/palazzo_senatorio',proportions:'source-guided-stylized-not-surveyed',frame:'same-mapped-fountain-frame',doorSill:g.localToWorld(new T.Vector3(0,7.2,front+.02)).toArray(),windowRays:rays,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},remaining:['Palazzo dei Conservatori','Palazzo Nuovo','measured architectural elevations']}};
}
window.MundoRomeCampidoglioPalace=Object.freeze({build});
})();
