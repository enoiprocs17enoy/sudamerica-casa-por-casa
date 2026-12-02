/* Actual replacement architecture for the three private studies.
   Keeps functional game props; Standard and Premium have different floor plans. */
(()=>{'use strict';
function create(T,style,{box,part,mat,palette:P,local}){
 const ma=style==='marrakech',jp=style==='kyoto',stats={blocks:0,courts:0,porticoes:0},shells=new Map(),planes=new Map(),glassMat=new T.MeshStandardMaterial({color:jp?0x638281:0x527f8b,roughness:.24,metalness:.10});
 window.MundoRomanMaterials?.finish(glassMat,'glass',{skyReflection:true,windowVariation:true});glassMat.envMapIntensity=.65;glassMat.userData.environmentIntensity=.65;
 function archPath(path,x,y,w,h,arched){const spring=h-w*.18;path.moveTo(x-w/2,y);path.lineTo(x-w/2,y+(arched?spring:h));if(arched){path.bezierCurveTo(x-w*.56,y+h*.90,x-w*.22,y+h,x,y+h);path.bezierCurveTo(x+w*.22,y+h,x+w*.56,y+h*.90,x+w/2,y+spring);}else path.lineTo(x+w/2,y+h);path.lineTo(x+w/2,y);path.closePath();return path;}
 function shell(p,w,h,holes,color,thickness=.22){if(ma){const o=local.wall(p,{w,h,holes,color,depth:thickness});o.userData.regionalPiercedWall=true;return o;}const key=JSON.stringify([w,h,holes,thickness]);let g=shells.get(key);if(!g){const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h);s.lineTo(-w/2,h);s.closePath();for(const a of holes)s.holes.push(archPath(new T.Path(),a.x,a.bottom,a.w,a.h,a.arch));g=new T.ExtrudeGeometry(s,{depth:thickness,steps:1,bevelEnabled:false,curveSegments:10});shells.set(key,g);}const o=new T.Mesh(g,mat(color,'plaster'));o.castShadow=o.receiveShadow=true;p.add(o);o.userData.regionalPiercedWall=true;return o;}
 function floor(p,w,d,y,cw=0,cd=0,cx=0,cz=0){if(!cw){box(p,P.stone,0,y,0,w,.16,d);return;}const back=d/2+cz-cd/2,front=d/2-cz-cd/2,left=w/2+cx-cw/2,right=w/2-cx-cw/2;box(p,P.stone,0,y,-d/2+back/2,w,.16,back);box(p,P.stone,0,y,d/2-front/2,w,.16,front);box(p,P.stone,-w/2+left/2,y,cz,left,.16,cd);box(p,P.stone,w/2-right/2,y,cz,right,.16,cd);}
 let gymVaultGeometry;
 function gymVault(parent,width,depth,wallTop){
  if(!gymVaultGeometry){
   const profile=new T.Shape();
   profile.moveTo(-.5,0);
   profile.absellipse(0,0,.5,1,Math.PI,0,true);
   profile.closePath();
   gymVaultGeometry=new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false,curveSegments:12});
   gymVaultGeometry.translate(0,0,-.5);
  }
  const mesh=new T.Mesh(gymVaultGeometry,mat(0x527f72));
  mesh.name='roman-gym-vault';
  mesh.position.y=wallTop-.015;
  mesh.scale.set(width+.28,Math.min(3.2,width*.18),depth+.28);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
 }
 function roof(p,w,d,y,premium,modern=false,wallTop){
  if(ma||modern){const bearing=Number.isFinite(wallTop)?Math.max(0,y-.11-wallTop):0;for(const side of [-1,1])if(bearing>.01){box(p,P.stone,side*(w/2-.10),wallTop+bearing/2,0,.22,bearing,d);box(p,P.stone,0,wallTop+bearing/2,side*(d/2-.10),w,bearing,.22);}box(p,P.stone,0,y,0,w+.22,.22,d+.22);for(const side of [-1,1]){box(p,P.wall,side*(w/2-.06),y+.35,0,.16,.60,d);box(p,P.wall,0,y+.35,side*(d/2-.06),w,.60,.16);}return;}
  const n=Math.max(1,Math.ceil(w/(jp?14:15))),bay=w/n;
  for(let i=0;i<n;i++){const group=new T.Group();group.position.x=(i+.5-n/2)*bay;p.add(group);if(jp)local.roof(group,bay+.48,d+.64,y+.10,Math.min(3.2,bay*.22),premium,true);
   else group.add(window.MundoRomanRoof.build(T,{w:bay+.40,d:d+.55,base:y+.11,rise:Math.min(2.4,bay*.23),color:premium?0xb26845:0xa9664b,step:.42,maxTriangles:3000,filteredClay:true}));}
 }
 function column(p,x,y,z,h,rich){part(p,'pole',P.stone,x,y+h/2,z,.22,h,.22);box(p,P.stone,x,y+.09,z,.44,.18,.44);box(p,P.stone,x,y+h-.07,z,rich?.50:.36,.14,rich?.50:.36);}
 function arcade(p,width,depth,z,y,rich){
  const h=3.05,n=Math.max(1,Math.round(width/3.6)|1),bay=width/n,group=new T.Group();group.position.set(0,y,z);p.add(group);const holes=[];for(let i=0;i<n;i++)holes.push({x:(i+.5-n/2)*bay,bottom:.10,w:bay-.40,h:2.77,arch:true});shell(group,width,h,holes,P.stone,.30);
  for(let i=0;i<=n;i++)column(group,(i-n/2)*bay,0,.10,2.32,rich);
  box(group,P.stone,0,3.16,-depth/2,width+.32,.22,depth+.4);box(group,P.stone,0,.09,-depth/2,width,.18,depth);stats.porticoes++;return group;
 }
 function engawa(p,width,z,y,premium){const depth=premium?2.45:1.05,h=2.90,group=new T.Group();group.position.set(0,y,z);p.add(group);box(group,P.wood,0,.13,-depth/2,width+.2,.26,depth,'wood');
  const n=premium?5:3;for(let i=0;i<n;i++){const x=-width/2+.18+i*(width-.36)/(n-1);box(group,P.wood,x,h/2,.08,.17,h,.17,'wood');box(group,P.wood,x+Math.sign(x)*.16,h-.24,-.10,.45,.16,.20,'wood');}
  const roofGroup=new T.Group();roofGroup.position.z=-depth/2;roofGroup.rotation.y=Math.PI/2;group.add(roofGroup);local.roof(roofGroup,depth+.55,width+.60,h+.1,.65,premium,true);for(let i=0;i<Math.ceil(width/.35);i++)box(group,0x947150,-width/2+.17+i*.35,.273,-depth/2,.024,.012,depth-.12,'wood');group.userData.engawa={width,depth,premium};return group;
 }
 function courtyard(p,w,d,h,category,plan){const {width:cw,depth:cd,x:cx,z:cz,ground}=plan;floor(p,w,d,.12,cw,cd,cx,cz);
  const levels=Math.max(1,Math.round(h/3.5)),storey=h/levels;for(let level=1;level<levels;level++)floor(p,w,d,level*storey,cw,cd,cx,cz);
  const court=new T.Group();court.position.set(cx,0,cz);p.add(court);for(const [rotation,span,z]of [[0,cw,cd/2],[Math.PI,cw,cd/2],[Math.PI/2,cd,cw/2],[-Math.PI/2,cd,cw/2]]){const face=new T.Group();face.rotation.y=rotation;court.add(face);for(let level=0;level<levels;level++){const layer=new T.Group();layer.position.set(0,level*storey,z);face.add(layer);const n=Math.max(2,Math.round(span/2.4)),holes=Array.from({length:n},(_,i)=>({x:(i+.5-n/2)*span/n,bottom:.13,w:span/n-.27,h:storey-.35,arch:true}));shell(layer,span,storey-.03,holes,P.stone,.20);box(layer,P.stone,0,storey-.10,.10,span,.20,.38);if(level||!ground){box(layer,P.wood,0,1.1,.27,span,.06,.06,'wood');for(let i=0;i<=Math.ceil(span/.22);i++)box(layer,P.wood,-span/2+i*span/Math.ceil(span/.22),.65,.27,.03,.90,.04,'wood');}}}
  if(ground){box(court,P.tile,0,.10,0,cw,.16,cd,'clay');if([0,2,10].includes(category)){const r=Math.min(cw,cd)*.22,basin=new T.Mesh(new T.CylinderGeometry(r,r+.10,.30,8),mat(P.tile,'clay'));basin.position.y=.33;court.add(basin);const water=new T.Mesh(new T.CylinderGeometry(r-.08,r-.08,.025,8),new T.MeshStandardMaterial({color:0x5aaeb0,roughness:.16}));water.position.y=.467;court.add(water);}else{box(court,category===6?0x8d938e:category===8?0x8b3f49:category===9?0x4e6869:P.stone,0,.22,0,cw-.25,.08,cd-.25);if(category===3){for(const side of [-1,1])box(court,P.wood,side*cw*.3,.44,0,.50,.55,cd*.52,'wood');box(court,P.wood,0,.79,0,cw*.35,.12,cd*.30,'wood');box(court,P.wood,0,.455,0,.10,.55,.10,'wood');}}if(category!==6)for(const x of [-1,1])for(const z of [-1,1]){part(court,'pot',P.tile,x*cw*.34,.36,z*cd*.34,.45,.46,.45,'clay');part(court,'leaf',0x557e43,x*cw*.34,.87,z*cd*.34,.65,.75,.65,'leaf');}}
  for(const side of [-1,1]){box(p,P.stone,side*(w/2-.10),h+.19,0,.22,.38,d);box(p,P.stone,0,h+.19,side*(d/2-.10),w,.38,.22);box(p,P.stone,cx+side*(cw/2+.10),h+.19,cz,.22,.38,cd);box(p,P.stone,cx,h+.19,cz+side*(cd/2+.10),cw,.38,.22);}floor(p,w+.20,d+.20,h+.46,cw,cd,cx,cz);p.userData.openCourtyard={width:cw,depth:cd,x:cx,z:cz,ground};stats.courts++;return {cw,cd};
 }
 function windowFace(p,{w,d,h,face,body,panes,premium,civic,category,marketTier=0,romanShopEntry=false,entranceWidth=0}){
  const group=new T.Group(),span=face%2?d:w;group.rotation.y=face*Math.PI/2;group.position.set(face===1?w/2-.22:face===3?-w/2+.22:0,0,face===0?d/2-.22:face===2?-d/2+.22:0);p.add(group);
  const floors=Math.max(1,Math.round(h/3.5)),storey=h/floors,holes=[];
  const firstRegularLevel=0;if(category!==8||!holes.length){const n=Math.max(1,Math.floor(span/(civic?3.6:3.3)));for(let level=firstRegularLevel;level<floors;level++)for(let i=0;i<n;i++){const bottom=level*storey+Math.min(.85,storey*.23),hh=Math.min(1.9,storey-.95);holes.push({x:(i+.5-n/2)*span/n,bottom,w:Math.min(1.65,span/n-.55),h:hh,arch:ma&&(h<=24||level<2)||!jp&&!ma&&premium&&level===0});}}
  const marketFront=marketTier>=5&&face===0&&span>=5&&h>=3.3;
  const marketHall=marketFront&&marketTier>=6;
  if(marketFront){
   // Larger stone-framed display bays replace the ordinary ground-floor windows.
   for(let i=holes.length-1;i>=0;i--)if(holes[i].bottom<storey)holes.splice(i,1);
   const bayWidth=Math.min(span*.24,marketHall?3.7:2.9);
   for(const side of [-1,1])holes.push({x:side*span*.31,bottom:marketHall?.39:.67,w:bayWidth,h:Math.min(storey-.94,marketHall?2.45:1.75),arch:marketHall});
  }
  const shopEntry=romanShopEntry&&face===0&&category!==8;
  let door;
  // A central accessible entrance belongs to the street-facing facade.
  if(face===0){const doorWidth=Math.min(entranceWidth>0?entranceWidth:category===6||category==='fire'?3.8:marketHall?Math.min(3.0,span*.32):1.8,span*.80);for(let i=holes.length-1;i>=0;i--)if(holes[i].bottom<2.9&&Math.abs(holes[i].x)-holes[i].w/2<doorWidth/2+.12)holes.splice(i,1);if(category==='fire'&&span>10){for(let i=holes.length-1;i>=0;i--)if(holes[i].bottom<3.3)holes.splice(i,1);for(const side of [-1,1])holes.push({x:side*span*.30,bottom:.39,w:Math.min(4.4,span*.24),h:3.1,arch:false});}door={x:0,bottom:civic?.39:shopEntry?.045:.12,w:doorWidth,h:Math.min(category===6||category==='fire'?3.1:2.7,h-.4),arch:entranceWidth>0&&['hospital','clinic'].includes(category)||category===6||category==='fire'?false:ma||!jp};holes.push(door);}
  shell(group,span,h,holes,P.wall);
  group.userData.facadeOpenings=holes.map(a=>({...a}));
  for(const a of holes){const medicalEntry=face===0&&entranceWidth>0&&a.x===0&&a.bottom===.39;
   const key=a.w+':'+a.h;if(!planes.has(key))planes.set(key,new T.PlaneGeometry(a.w,a.h));const glazing=new T.Mesh(planes.get(key),category===6||category==='fire'?mat(0x63716e,'metal'):glassMat);glazing.position.set(a.x,a.bottom+a.h/2,.15);glazing.castShadow=false;glazing.userData.facadeGlass=true;group.add(glazing);if((category===6||category==='fire')&&face===0&&a.bottom<.6)for(let y=a.bottom+.15;y<a.bottom+a.h;y+=.20)box(group,0x45524d,a.x,y,.24,a.w,.035,.045,'metal');
   if(!shopEntry||a!==door)box(group,jp?P.wood:P.stone,a.x,a.bottom-.055,.29,a.w+.22,.11,.39,jp?'wood':'stone');
   if(shopEntry&&category===1&&a!==door&&a.bottom>.26&&a.bottom<1.30&&a.w>=.85){
    const display=new T.Group();
    display.name='roman-produce-display';
    display.position.set(a.x,a.bottom,0);
    group.add(display);
    const width=a.w*.76;
    for(const side of [-1,1])box(display,P.metal,side*width*.34,-.16,.41,.075,.22,.46,'metal');
    box(display,P.wood,0,-.015,.48,width,.07,.45,'wood');
    box(display,0xa36c3c,0,.063,.49,width*.92,.096,.37,'wood');
    for(let i=0;i<5;i++){
     const fruit=i%2?0xa9b63b:0xec8b3c;
     part(display,'leaf',fruit,(i-2)*width*.165,.146,.49,.13,.087,.13,'leaf');
    }
   }
   if(jp){const n=medicalEntry?0:premium?7:3;for(let i=0;i<n;i++)box(group,P.wood,a.x-a.w*.44+i*a.w*.88/(n-1),a.bottom+a.h/2,.285,.036,a.h,.065,'wood');for(const side of [-1,1])box(group,P.wood,a.x+side*(a.w/2+.06),a.bottom+a.h/2,.25,.12,a.h+.20,.15,'wood');}
   else if(ma){if(a.arch&&(h<=24||a.bottom<7))local.archFrame(group,a.x,a.bottom,.24,a.w,a.h,P.stone);else{for(let i=0;i<(medicalEntry?0:6);i++)box(group,P.wood,a.x-a.w*.43+i*a.w*.86/5,a.bottom+a.h/2,.31,.05,a.h,.10,'wood');for(const side of [-1,1])box(group,P.stone,a.x,a.bottom+(side>0?a.h+.09:-.09),.27,a.w+.26,.15,.23);}}
   else if(premium){for(const side of [-1,1])box(group,P.stone,a.x+side*(a.w/2+.10),a.bottom+a.h/2,.23,.18,a.h+.25,.24);box(group,P.stone,a.x,a.bottom+a.h+.12,.26,a.w+.50,.20,.34);}
   else if(a.bottom>.8){for(const side of [-1,1]){const shutter=box(group,0x667653,a.x+side*(a.w/2+.24),a.bottom+a.h/2,.30,.35,a.h,.08,'wood');shutter.rotation.y=side*.28;}}
  }
  if(romanShopEntry&&face===0&&category===8){
   const threshold=new T.Object3D();
   threshold.name='roman-cinema-threshold';
   threshold.userData.romanThreshold=[door.x,door.bottom,.15];
   group.add(threshold);
  }
  if(shopEntry){
   const doorFrame=new T.Group();
   doorFrame.name='roman-shop-door';
   doorFrame.userData.romanThreshold=[door.x,door.bottom,.15];
   group.add(doorFrame);
   const leafHeight=door.arch?door.h-door.w*.18:door.h-.08;
   const frameY=door.bottom+leafHeight/2;
   for(const side of [-1,1]){
    box(doorFrame,P.metal,side*(door.w/2-.055),frameY,.25,.10,leafHeight,.09,'metal');
    box(doorFrame,0xa8874d,side*.12,door.bottom+.99,.32,.045,.30,.055,'metal');
   }
   box(doorFrame,P.metal,0,frameY,.25,.075,leafHeight,.09,'metal');
   box(doorFrame,P.metal,0,door.bottom+leafHeight,.25,door.w,.09,.09,'metal');
  }
  if(marketFront){
   const bandY=Math.min(storey-.03,3.16),color=marketHall?P.stone:0xab654b;
   for(const side of [-1,1]){
    for(const x of [span*.163,span*.458])
     box(group,color,side*x,bandY/2,.27,marketHall?.26:.20,bandY,.22);
    if(!marketHall)box(group,color,side*span*.31,bandY-.28,.28,span*.28,.20,.25,'clay');
   }
   box(group,color,0,bandY,.29,span,.22,.35,marketHall?'stone':'clay');
   group.userData.marketFront=marketHall?'arched-market-hall':'brick-market';
  }
  if(face===0&&entranceWidth>0&&['hospital','clinic'].includes(category)){
   const door=holes.find(a=>a.x===0&&a.bottom===.39),frame=jp?P.wood:ma?P.tile:P.metal;
   if(door){const assembly=new T.Group();assembly.name='medical-double-door';assembly.userData.medicalDoor={style,width:door.w,height:door.h,nativeWidth:entranceWidth,threshold:door.bottom};group.add(assembly);
    for(const side of [-1,1]){box(assembly,frame,side*(door.w/2+.045),door.bottom+door.h/2,.32,.09,door.h+.12,.14,jp?'wood':'metal');box(assembly,frame,side*.04,door.bottom+door.h/2,.32,.045,door.h,.10,jp?'wood':'metal');box(assembly,0xc9d9d3,side*door.w*.25,door.bottom+1.10,.335,door.w*.46,.10,.025,'glass');box(assembly,P.metal,side*.15,door.bottom+1.10,.40,.045,.42,.055,'metal');}
    box(assembly,frame,0,door.bottom+door.h+.045,.32,door.w+.18,.09,.14,jp?'wood':'metal');
   }
  }
  if(jp){for(let level=0;level<=floors;level++)box(group,P.wood,0,Math.min(h-.06,level*storey+.10),.25,span,.14,.16,'wood');for(const side of [-1,1])box(group,P.wood,side*(span/2-.12),h/2,.24,.20,h,.18,'wood');}
  else{
   const gap=shopEntry?door.w:0;
   if(gap){
    const baseWidth=(span-gap)/2;
    for(const side of [-1,1])box(group,P.stone,side*(gap+baseWidth)/2,.22,.24,baseWidth,.40,.12);
   }else box(group,P.stone,0,.22,.24,span,.40,.12);
   box(group,P.stone,0,h-.10,.25,span+.16,.22,.32);if(!ma&&premium)for(let level=1;level<floors;level++)box(group,P.stone,0,level*storey+.08,.24,span+.13,.19,.26);}
 }
 function block(parent,b,{premium=false,civic=false,main=false,panes=[],category=0,courtPlan=null,roofHero=false,marketTier=0}={}){
  const p=new T.Group();p.position.set(b.x,b.y-b.h/2,b.z);parent.add(p);const {w,d,h}=b,modern=h>24,medical=civic&&['hospital','clinic'].includes(category),medicalCourt=ma&&medical&&main&&d>5&&w>6,court=ma&&premium&&!modern&&!!courtPlan;
  for(let face=0;face<4;face++)windowFace(p,{w,d,h,face,body:b,panes,premium:premium||civic,civic,category,marketTier,romanShopEntry:style==='rome'&&!civic&&main,entranceWidth:['hospital','clinic'].includes(category)?b.entranceWidth||0:0});
  if(medicalCourt){courtyard(p,w,d,h,category,{width:w*.36,depth:d*.40,x:0,z:-d*.10,ground:true});p.userData.medicalPatio=true;}
  else if(court)courtyard(p,w,d,h,category,courtPlan);else{floor(p,w-.70,d-.70,civic?.31:.08);const floorCount=Math.max(1,Math.round(h/3.5)),floorPitch=h/floorCount;for(let level=1;level<floorCount;level++)floor(p,w-.70,d-.70,level*floorPitch);if(style==='rome'&&category===9&&!premium)gymVault(p,w,d,h);else roof(p,w,d,h+(civic?.25:modern||ma||style==='rome'&&premium||category===10&&premium?.43:.1),premium,modern||style==='rome'&&premium||civic&&h>10||category===10&&premium,h);}
  if(jp&&medical&&h>6){for(let level=1;level<Math.round(h/3.5);level++){const y=level*3.5+.13;for(const side of [-1,1]){const gap=b.medicalCrossGap&&level===3&&side===1?3.3:0;for(const span of gap?[-1,1]:[0]){const width=gap?(w+.50-gap)/2:w+.50,cx=gap?span*(gap/2+width/2):0;box(p,0xa6aba7,cx,y,side*(d/2+.18),width,.10,.62,'metal');box(p,P.wood,cx,y-.06,side*(d/2+.46),width,.08,.07,'wood');}box(p,0xa6aba7,side*(w/2+.18),y,0,.62,.10,d+.50,'metal');box(p,P.wood,side*(w/2+.46),y-.06,0,.07,.08,d+.50,'wood');}}p.userData.medicalEaves={crossGap:!!b.medicalCrossGap,depth:d};}
  if(jp){
   if(main&&!civic&&!(category===8&&window.MundoStudyCinemaEntry))engawa(p,w-.30,d/2+(premium?2.30:.95),.10,premium);if(roofHero&&premium&&(!modern||category===10)){const wing=new T.Group(),pw=w*.48,pd=d*.38,ph=category===10?2.5:1.8;wing.position.set(0,h+(category===10?.54:1.3),-d*.12);p.add(wing);for(const face of [0,1,2,3]){const wall=new T.Group();wall.rotation.y=face*Math.PI/2;wall.position.set(face===1?pw/2-.16:face===3?-pw/2+.16:0,0,face===0?pd/2-.16:face===2?-pd/2+.16:0);wing.add(wall);const span=face%2?pd:pw;shell(wall,span,ph,[{x:0,bottom:.78,w:span*.70,h:ph-1.1,arch:false}],P.wall,.16);box(wall,P.wood,0,ph-.10,.18,span,.18,.15,'wood');}local.roof(wing,pw+.5,pd+.5,ph+.05,.75,true,true);}
   if(main&&premium){const bed=new T.Group();bed.position.set(w/2+.85,.12,-d*.10);p.add(bed);box(bed,0xbfbda9,0,.08,0,1.25,.16,Math.min(4,d*.40));for(let i=0;i<3;i++)part(bed,'pot',0x737c72,(i%2-.5)*.30,.33,-1+i*.95,.58,.48,.73,'stone');for(let i=0;i<5;i++)box(bed,P.wood,.67,.9,-1.7+i*.8,.055,1.8,.055,'wood');}
   if(modern)for(const side of [-1,1])for(let i=0;i<Math.max(3,Math.floor(d/1.6));i++)box(p,P.wood,side*(w/2+.12),h/2,-d/2+.5+i*(d-1)/(Math.max(3,Math.floor(d/1.6))-1),.18,h,.12,'wood');
  }else if(ma){
   if(main&&premium&&!(category===8&&window.MundoStudyCinemaEntry)){const gate=new T.Group();gate.position.set(0,.10,d/2+.20);p.add(gate);const portalW=Math.min(w-.3,6.0),holes=[{x:0,bottom:.1,w:Math.min(3.5,portalW-.7),h:3.90,arch:true}];shell(gate,portalW,4.75,holes,P.stone,.65);box(gate,P.tile,0,4.90,.22,portalW+.38,.22,1.0,'clay');for(let i=0;i<3;i++){const trim=new T.Group();trim.position.set(0,.10,.23+i*.14);gate.add(trim);local.archFrame(trim,0,0,.02,Math.min(3.5,portalW-.7)+i*.15,3.9+i*.12,i%2?P.tile:P.stone);}for(const side of [-1,1])for(let n=0;n<5;n++)box(gate,P.tile,side*(portalW/2-.25),.60+n*.67,.70,.12,.40,.08,'clay');}
   for(const side of [-1,1])box(p,P.stone,side*(w/2-.1),h+.48,0,.22,.55,d);if(roofHero&&premium&&(!modern||category===10)){const pergola=new T.Group();const cd=p.userData.openCourtyard?.depth||0,cz=p.userData.openCourtyard?.z||0;pergola.position.set(0,h+.54,cd?(-d/2+cz-cd/2)/2:-d*.20);p.add(pergola);const pw=w*.58,pd=cd?Math.max(.8,d/2+cz-cd/2-.28):d*.34;for(const x of [-1,1])for(const z of [-1,1])box(pergola,P.wood,x*pw/2,1.15,z*pd/2,.14,2.3,.14,'wood');for(let i=0;i<8;i++)box(pergola,P.wood,-pw/2+i*pw/7,2.38,0,.09,.12,pd+.30,'wood');}
  }else{
   if(main&&!premium&&!civic&&marketTier<5&&![6,8].includes(category)){const awning=new T.Mesh(new T.PlaneGeometry(w*.80,1.1),new T.MeshStandardMaterial({color:0x9e6450,side:T.DoubleSide,roughness:.96}));awning.rotation.x=-Math.PI/2+.10;awning.position.set(0,Math.min(3.12,h-.18),d/2+.60);p.add(awning);for(const x of [-w*.37,w*.37])box(p,P.metal,x,Math.min(3.02,h-.28),d/2+.54,.055,.09,1.08,'metal');}
   if(main&&premium&&!(category===8&&window.MundoStudyCinemaEntry))arcade(p,w-.3,2.4,d/2+2.35,.06,true);if(roofHero&&premium&&(!modern||category===10)){const belvedere=new T.Group(),bw=Math.max(2.8,w*.40),bd=Math.max(2.5,d*.38);belvedere.position.set(0,h+.45,-d*.10);p.add(belvedere);floor(belvedere,bw,bd,.10);for(const face of [0,1,2,3]){const group=new T.Group(),span=face%2?bd:bw;group.rotation.y=face*Math.PI/2;group.position.set(face===1?bw/2-.24:face===3?-bw/2+.24:0,0,face===0?bd/2-.24:face===2?-bd/2+.24:0);belvedere.add(group);shell(group,span,2.6,[{x:0,bottom:.48,w:span*.68,h:1.85,arch:true}],P.stone,.24);box(group,P.metal,0,.98,.27,span*.65,.04,.04,'metal');for(let i=0;i<7;i++)box(group,P.metal,(i-3)*span*.09,.75,.27,.025,.43,.025,'metal');}roof(belvedere,bw,bd,2.68,true);}
   if(premium&&h>6&&!modern){const balconyY=Math.min(4.0,h*.5),bw=w*.70,front=d/2+.55;box(p,P.stone,0,balconyY,front,bw,.22,1.25);for(let i=0;i<=Math.ceil(bw/.24);i++)box(p,P.metal,-bw/2+i*bw/Math.ceil(bw/.24),balconyY+.65,front+.57,.035,1.08,.035,'metal');box(p,P.metal,0,balconyY+1.20,front+.57,bw,.05,.055,'metal');}
   if(civic&&main){if(category!=='hospital'&&category!=='clinic')arcade(p,w*.58,1.8,d/2+1.75,.06,true);const pediment=new T.Shape();pediment.moveTo(-w*.28,0);pediment.lineTo(w*.28,0);pediment.lineTo(0,1.8);pediment.closePath();const o=new T.Mesh(new T.ExtrudeGeometry(pediment,{depth:.30,bevelEnabled:false}),mat(P.stone));o.position.set(0,category==='hospital'||category==='clinic'?3.49:3.33,d/2+(category==='hospital'||category==='clinic'?b.medicalProjection-.40:1.75));p.add(o);}
  }
  p.userData.regionalBuilding={style,premium,civic,courtyard:court,modern,width:w,depth:d,height:h};stats.blocks++;return p;
 }
 function keepInstances(mesh,indices){if(!indices.length)return null;const m=new T.InstancedMesh(mesh.geometry,mesh.material,indices.length);m.castShadow=mesh.castShadow;m.receiveShadow=mesh.receiveShadow;const matrix=new T.Matrix4(),color=new T.Color();for(let j=0;j<indices.length;j++){mesh.getMatrixAt(indices[j],matrix);m.setMatrixAt(j,matrix);if(mesh.instanceColor){mesh.getColorAt(indices[j],color);m.setColorAt(j,color);}}m.computeBoundingSphere();m.userData={...mesh.userData};if(mesh.userData.shops)m.userData.shops=indices.map(i=>mesh.userData.shops[i]);if(mesh.userData.studyNativeParts)m.userData.studyNativeParts=indices.map(i=>mesh.userData.studyNativeParts[i]);return m;}
 const equipmentKind=kind=>/^(book(Shelf|Spine|shopSideShelf)|cafe(Stool|Table)|restaurant(Plant|Planter|Plate|Stand)|evolution(EntrancePlanter))/.test(kind)||/^(garage(Engine|Tool|Vent)|hotel(Pool|RoofGuard|Reception|Pendant)|pharmacyCross|marketCounter|superLoading|cinema(PremiereCarpet|Carpet))/.test(kind)||/^(shop(Dining|Round|Soft|Pergola|Umbrella|PremiumPlant|PremiumLamp|Trade|DisplayStand|FixtureFoot|Forecourt)|restaurant(Chair|Table)|cafe(Cup|Handle|Chalk)|bakery(Loaf|Counter|WindowCounter|Chimney)|market(Produce|Crate)|pharmacyDisplay|fashion(ShowroomDress|DisplayNeck)|cinema(Poster|SidePoster|PremiumBulb|Ticket)|gym(Treadmill|Weight|Barbell)|hotel(Sunbed|PoolWater)|pizza(Disc|Sauce|Topping)|trade|entryHandle)/.test(kind);
 function business(result,shop){
  const native=result.root,root=new T.Group(),brand=new T.Group(),angle=shop.lz===0?Math.PI:0,ca=Math.cos(angle),sa=Math.sin(angle),index=new Map();
  const key=(x,z,w,d)=>[x,z,w,d].map(v=>v.toFixed(4)).join(':');for(const p of result.parts){if((!equipmentKind(p.kind)&&!(shop.romanMarketCloth&&/^romanFabric(Canopy|Valance)$/.test(p.kind)))||p.kind==="tradeBracket")continue;if(style==='rome'&&(shop.id%12!==8&&p.kind==='entryHandle'||shop.id%12===1&&p.kind.startsWith('marketProduce')))continue;if(shop.id%12===8&&window.MundoStudyCinemaEntry&&/^trade/.test(p.kind))continue;if(shop.progress.premium&&p.kind==='shopUmbrellaCanopy')continue;if(shop.progress.premium&&['shopForecourtDetail','shopRoundFurniture'].includes(p.kind)&&p.y>1.1&&result.parts.some(u=>u.kind==='shopUmbrellaCanopy'&&Math.abs(u.x-p.x)+Math.abs(u.z-p.z)<.1))continue;index.set(key(shop.x+(p.x-shop.x)*ca+(p.z-shop.z)*sa,shop.z-(p.x-shop.x)*sa+(p.z-shop.z)*ca,p.w,p.d),p);}
  let kept=0;native.updateMatrixWorld(true);for(const mesh of native.children){if(!mesh.isInstancedMesh)continue;const indices=[],signs=[];for(let i=0;i<mesh.count;i++){const matrix=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();mesh.getMatrixAt(i,matrix);matrix.decompose(pos,q,scale);const descriptor=index.get(key(pos.x,pos.z,scale.x,scale.z));if(descriptor){if(/^trade|^cafe(CupSign|HandleSign)|^pizza.*Sign/.test(descriptor.kind))signs.push(i);else indices.push(i);}}const signCopy=keepInstances(mesh,signs);if(signCopy){brand.add(signCopy);kept+=signs.length;}const copy=keepInstances(mesh,indices);if(copy){root.add(copy);kept+=indices.length;}}
  const architecture=new T.Group();architecture.position.set(shop.x,0,shop.z);architecture.rotation.y=angle;root.add(architecture);const bodies=result.parts.filter(p=>p.kind==='body'&&p.w>2.6&&p.d>2.6&&p.h>1.5),primary=bodies.find(p=>p.w>4)||bodies[0],premium=!!shop.progress.premium;
  if(style==='rome'&&primary&&brand.children.length){
   brand.updateMatrixWorld(true);
   const bounds=new T.Box3().setFromObject(brand),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
   const floorY=primary.y-primary.h/2,wallZ=primary.z-shop.z+primary.d/2;
   const mountX=primary.x-shop.x,mountZ=wallZ+(premium?2.36:-.025);
   const mountY=floorY+(premium?3.11:Math.min(3.21,primary.h-.19));
   const needsLargerMark=[3,6,7].includes(shop.id%12)||shop.id%24===14;
   const scale=Math.min(needsLargerMark?1.65:1,(needsLargerMark?1.32:.80)/Math.max(.01,size.y));
   const badgeZ=mountZ+(premium?.22:.32)+size.z*scale/2;
   const badgeBottom=mountY+.16;
   brand.scale.setScalar(scale);
   brand.position.set(shop.x+mountX*ca+badgeZ*sa-center.x*scale,
    badgeBottom+(size.y/2-center.y)*scale,
    shop.z-mountX*sa+badgeZ*ca-center.z*scale);
   brand.userData.facadeTradeSign=true;
   root.add(brand);
   const support=new T.Group();
   support.name='roman-trade-sign-support';
   support.position.set(mountX,mountY,mountZ);
   architecture.add(support);
   const projection=badgeZ-mountZ;
   box(support,P.metal,0,.03,projection/2,.095,.13,projection+.14,'metal');
   box(support,P.metal,0,.105,projection,.11,.21,.11,'metal');
   box(support,P.metal,0,.17,projection,Math.max(.16,size.x*scale*.72),.075,.11,'metal');
  }else if(brand.children.length){brand.updateMatrixWorld(true);const signBox=new T.Box3().setFromObject(brand),first=result.parts.find(p=>p.kind==='body'&&p.h>2);const signSize=signBox.getSize(new T.Vector3()),signCentre=signBox.getCenter(new T.Vector3()),signScale=Math.min(1,.80/Math.max(.01,signSize.y));brand.scale.setScalar(signScale);brand.position.set(signCentre.x*(1-signScale),3.20+signSize.y*signScale/2-signCentre.y*signScale,signCentre.z*(1-signScale));brand.userData.facadeTradeSign=true;root.add(brand);}
  const top=[...bodies].sort((a,b)=>(b.y+b.h/2)-(a.y+a.h/2))[0],axis=top?{x:top.x,z:top.z}:null,stack=axis?bodies.filter(b=>Math.abs(axis.x-b.x)<b.w/2-1&&Math.abs(axis.z-b.z)<b.d/2-1):[],ground=stack.reduce((a,b)=>!a||b.y-b.h/2<a.y-a.h/2?b:a,null),availableW=stack.length?Math.min(...stack.map(b=>b.w-2*Math.abs(axis.x-b.x))):0,availableD=stack.length?Math.min(...stack.map(b=>b.d-2*Math.abs(axis.z-b.z))):0;
  for(const b of bodies){const courtPlan=ma&&premium&&stack.includes(b)&&availableW>4&&availableD>4?{x:axis.x-b.x,z:axis.z-b.z,width:Math.max(2.1,availableW*.38),depth:Math.max(2.1,availableD*.36),ground:b===ground}:null;const panes=result.parts.filter(p=>p.kind==='displayGlass'&&p.d<.3&&Math.abs(p.z-(b.z+b.d/2))<.40&&Math.abs(p.x-b.x)<b.w/2);block(architecture,{...b,h:b.h-((b.y-b.h/2)>.1?Math.min(.54,Math.max(0,b.h-2.5)):0),y:b.y+((b.y-b.h/2)>.1?Math.min(.54,Math.max(0,b.h-2.5))/2:0),x:b.x-shop.x,z:b.z-shop.z},{premium,main:b===primary,panes:panes.map(p=>({...p,x:p.x-shop.x,y:p.y})),category:shop.id%12,courtPlan,roofHero:b===top,marketTier:b===primary?shop.romanMarketTier:0});}
  if(style==='rome'&&shop.romanClearAccess&&shop.id%12===11&&shop.progress.points>=500&&primary){
   const opening=new T.Object3D();
   opening.name='roman-market-hall-threshold';
   opening.userData.romanThreshold=[0,0,primary.z+primary.d/2-shop.z];
   architecture.add(opening);
  }
  if(shop.id%12===8)window.MundoStudyCinemaEntry?.build(T,architecture,{style,shop,parts:result.parts,box,part,mat,palette:P,local});
  // A refined entrance pavilion is a new Premium space, not extra clutter on
  // the Standard body. Premium adds ten percent of space at the same local scale.
  if(premium)root.scale.setScalar(1.10);root.userData={...native.userData,regionalReplacement:{style,premium,plan:ma?(premium?'riad-court':'souk-shop'):jp?(premium?'engawa-garden':'machiya-shop'):(premium?'palazzo-loggia':'bottega'),nativeEquipment:kept,bodies:bodies.length,premiumScale:premium?1.10:1}};
  return {...result,root};
 }
 function ramp(root,b,kind){const high=.57,low=.12,L=6,start=b.z+(kind==='hospital'?.208:.15)*b.depth+.37,s=new T.Shape();s.moveTo(-L/2,0);s.lineTo(L/2,0);s.lineTo(L/2,high);s.lineTo(-L/2,low);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:1.8,steps:1,bevelEnabled:false});g.translate(0,0,-.9);g.rotateY(Math.PI/2);const m=new T.Mesh(g,mat(P.stone));m.position.set(b.x,0,start+L/2);m.castShadow=m.receiveShadow=true;m.userData.civicRamp={start,end:start+L,high,low,width:1.8};root.add(m);box(root,P.stone,b.x,high-.04,start-.25,1.8,.08,.50);for(const side of [-1,1]){for(let i=0;i<4;i++)part(root,'pole',P.metal,b.x+side*.84,high+(low-high)*i/3+.5,start+L*i/3,.06,1,.06,'metal');const a=new T.Vector3(b.x+side*.84,high+1,start),c=new T.Vector3(b.x+side*.84,low+1,start+L),v=c.clone().sub(a),rail=new T.Mesh(new T.CylinderGeometry(.03,.03,v.length(),8),mat(P.metal,'metal'));rail.position.copy(a).add(c).multiplyScalar(.5);rail.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());root.add(rail);}}
 function civic(result,zone,bounds){const root=new T.Group();let equipment=0;for(const mesh of result.root.children){if(!mesh.isInstancedMesh||!mesh.userData.studyNativeParts){root.add(mesh.clone());continue;}const indices=mesh.userData.studyNativeParts.map((p,i)=>p.studyScope==='architecture'?-1:i).filter(i=>i>=0),copy=keepInstances(mesh,indices);if(copy){root.add(copy);equipment+=indices.length;}}
  const blocks=result.studyBlocks||[],entries=blocks.filter(b=>b.entranceWidth>0),largest=(entries.length?entries:blocks).reduce((a,b)=>!a||b.w*b.d>a.w*a.d?b:a,null);for(const r of blocks)block(root,{...r,y:r.y+r.h/2,medicalProjection:bounds.depth*.0685,medicalCrossGap:Math.abs(r.x-bounds.x)<.01&&r.w>bounds.width*.60},{premium:false,civic:true,main:r===largest,category:zone.kind});
  if(!blocks.length){const gate=new T.Group();gate.position.set(bounds.x,.12,bounds.z+bounds.depth*.44);root.add(gate);if(jp)engawa(gate,5.2,0,0,true);else if(ma){shell(gate,5.5,3.7,[{x:0,bottom:0,w:3.5,h:3.10,arch:true}],P.stone,.45);box(gate,P.tile,0,3.84,.20,5.8,.20,.85,'clay');}else{for(const x of [-2.2,2.2])column(gate,x,0,0,3.1,true);box(gate,P.stone,0,3.26,0,5.2,.32,.70);}}
  if(zone.kind==='hospital'||zone.kind==='clinic'){ramp(root,bounds,zone.kind);for(const side of [-1,1]){const wing=blocks.filter(b=>Math.sign(b.x-bounds.x)===side&&b.d>bounds.depth*.20).sort((a,b)=>b.d-a.d)[0];if(!wing)continue;const walk=new T.Group();walk.position.set(wing.x+side*(wing.w/2),.18,wing.z);walk.rotation.y=side>0?Math.PI/2:-Math.PI/2;root.add(walk);if(jp)engawa(walk,wing.d-.3,2.2,0,true);else arcade(walk,wing.d-.3,1.7,1.65,0,style==='rome');}}
  root.traverse(o=>{if(o.isMesh)o.userData.publicZone=zone;});root.userData.regionalReplacement={style,public:true,kind:zone.kind,nativeEquipment:equipment,bodies:blocks.length};return {...result,root};
 }
 function landscape(zone,bounds){
  const root=new T.Group(),w=bounds.width,d=bounds.depth;root.position.set(bounds.x,0,bounds.z);box(root,P.stone,0,.07,0,w,.14,d);box(root,ma?0x9cac6a:0x7b9866,0,.17,0,w-1.2,.06,d-1.2,'earth');
  if(ma){for(const side of [-1,1]){const sideCourt=new T.Group();sideCourt.position.set(side*(w/2-3.0),.15,0);sideCourt.rotation.y=side<0?Math.PI/2:-Math.PI/2;root.add(sideCourt);arcade(sideCourt,d-3,2.4,0,0,true);}box(root,P.stone,0,.22,0,3,.10,d-2);box(root,P.stone,0,.22,0,w-2,.10,3);const pool=new T.Mesh(new T.CylinderGeometry(3.2,3.2,.36,8),mat(P.tile,'clay'));pool.position.y=.43;root.add(pool);const water=new T.Mesh(new T.CylinderGeometry(2.9,2.9,.025,8),new T.MeshStandardMaterial({color:0x4c9eaa,roughness:.18}));water.position.y=.62;root.add(water);for(const x of [-w*.25,w*.25])for(const z of [-d*.28,d*.28]){box(root,P.stone,x,.28,z,w*.23,.24,d*.20);box(root,0x6d9051,x,.42,z,w*.23-.25,.03,d*.20-.25,'earth');if(local.palm)local.palm(root,x,.45,z,.85);}}
  else if(jp){const pond=new T.Shape();pond.moveTo(-w*.23,-d*.16);pond.bezierCurveTo(-w*.36,d*.12,w*.12,d*.24,w*.24,d*.10);pond.bezierCurveTo(w*.32,-d*.11,0,-d*.25,-w*.23,-d*.16);const g=new T.ShapeGeometry(pond,36);g.rotateX(-Math.PI/2);const water=new T.Mesh(g,new T.MeshStandardMaterial({color:0x578d91,roughness:.20}));water.position.y=.215;root.add(water);const path=new T.CatmullRomCurve3([new T.Vector3(-w*.33,.27,-d*.43),new T.Vector3(-w*.42,.27,-d*.10),new T.Vector3(-w*.38,.27,d*.29),new T.Vector3(0,.27,d*.38),new T.Vector3(w*.32,.27,d*.43)]),ribbon=new T.TubeGeometry(path,48,.85,4,false),walk=new T.Mesh(ribbon,mat(0xc4c1aa));walk.scale.y=.06;walk.position.y=.25;root.add(walk);const bridgeLength=w*.70,planks=Math.ceil(bridgeLength/.34);for(let i=0;i<planks;i++)box(root,P.wood,(i+.5-planks/2)*bridgeLength/planks,.46,0,bridgeLength/planks-.015,.12,1.8,'wood');for(const z of [-.65,.65]){box(root,P.wood,0,.36,z,bridgeLength,.16,.14,'wood');for(let x=-bridgeLength/2+.3;x<=bridgeLength/2;x+=2.7)part(root,'pole',P.wood,x,.24,z,.14,.32,.14,'wood');}for(let i=0;i<9;i++){const a=i*2.4,x=Math.cos(a)*w*.33,z=Math.sin(a)*d*.34;part(root,'pot',0x777e70,x,.50,z,1.7,.75,1.1);if(local.pine&&i%3===0)local.pine(root,x,.22,z,.75);}}
  else{const ring=new T.Mesh(new T.RingGeometry(.68,1,64),mat(P.stone));ring.rotation.x=-Math.PI/2;ring.scale.set(w*.44,d*.42,1);ring.position.y=.235;root.add(ring);for(const side of [-1,1])box(root,P.stone,0,.23,side*d*.27,2.7,.07,d*.45);const basin=new T.Mesh(new T.CylinderGeometry(3.6,3.7,.50,48),mat(P.stone));basin.position.y=.49;root.add(basin);for(const [r,y]of [[3.28,.75],[1.6,1.52],[.85,2.18]]){const water=new T.Mesh(new T.CylinderGeometry(r,r,.045,48),new T.MeshStandardMaterial({color:0x69adb2,roughness:.18}));water.position.y=y;root.add(water);if(r<3)part(root,'pole',P.stone,0,y-.16,0,r*2+.15,.27,r*2+.15);}part(root,'pole',P.stone,0,1.23,0,.45,1.95,.45);for(let i=0;i<8;i++){const a=i*Math.PI/4,p=new T.Group();p.position.set(Math.sin(a)*w*.35,.20,Math.cos(a)*d*.34);p.rotation.y=a;root.add(p);for(const s of [-1,1])box(p,P.metal,s*.6,.26,0,.09,.52,.08,'metal');box(p,P.wood,0,.55,0,1.7,.12,.50,'wood');box(p,P.wood,0,.88,-.22,1.7,.62,.08,'wood');}}
  root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.userData.publicZone=zone;}});root.userData.regionalReplacement={style,public:true,kind:zone.kind,plan:ma?'sahn-citrus':jp?'pond-stroll':'oval-civic-garden',nativeEquipment:0,bodies:0};return {root,parts:[]};
 }
 return {business,civic,landscape,block,stats};
}
window.MundoStudyBuildings=Object.freeze({create});})();
