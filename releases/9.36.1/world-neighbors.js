/* Region-wide city directory, screen-space labels and geographically rebased handoff. */
(function(){'use strict';
let entries=[],callbacks=null,flight=null,busy=false,cooldown=0,labelsRoot=null,labelPool=[];
const messages={
 it:{within:'Centri nell’area urbana',outside:'Altri centri vicini',district:'Quartiere',shared:'Area urbana condivisa',explanation:"Ogni centro ha il proprio spazio di crescita nel mondo 3D. Le distanze si adattano agli ingombri; sulla mappa restano le coordinate reali."},
 en:{within:'Places within the urban area',outside:'Other nearby places',district:'District',shared:'Shared urban area',explanation:"Each place has its own growth space in the 3D world. Distances adapt to city footprints; the map keeps real coordinates."},
 es:{within:'Centros del área urbana',outside:'Otros centros cercanos',district:'Barrio',shared:'Área urbana compartida',explanation:"Cada centro tiene su espacio de crecimiento en el mundo 3D. Las distancias se adaptan al tamaño urbano; el mapa mantiene las coordenadas reales."},
 pt:{within:'Centros na área urbana',outside:'Outros centros próximos',district:'Bairro',shared:'Área urbana compartilhada',explanation:"Cada centro tem espaço próprio para crescer no mundo 3D. As distâncias se adaptam ao tamanho das cidades; o mapa mantém as coordenadas reais."},
 fr:{within:'Localités dans la zone urbaine',outside:'Autres localités proches',district:'Quartier',shared:'Zone urbaine commune',explanation:"Chaque localité dispose de son espace de croissance en 3D. Les distances s’adaptent à la taille des villes ; la carte conserve les coordonnées réelles."},
 de:{within:'Orte im Stadtgebiet',outside:'Weitere Orte in der Nähe',district:'Stadtteil',shared:'Gemeinsames Stadtgebiet',explanation:"Jeder Ort hat im 3D-Modus Platz zum Wachsen. Die Abstände passen sich der Stadtgröße an; die Karte behält die echten Koordinaten."},
 ar:{within:'المراكز داخل المنطقة الحضرية',outside:'مراكز أخرى قريبة',district:'حي',shared:'منطقة حضرية مشتركة',explanation:"لكل مركز مساحة للنمو في العالم ثلاثي الأبعاد. تتكيف المسافات مع حجم المدن، وتحتفظ الخريطة بالإحداثيات الحقيقية."},
 id:{within:'Pusat dalam kawasan perkotaan',outside:'Pusat lain di sekitar',district:'Kawasan',shared:'Kawasan perkotaan bersama',explanation:"Setiap pusat memiliki ruang tumbuh di dunia 3D. Jarak menyesuaikan ukuran kota; peta tetap memakai koordinat asli."},
 ja:{within:'都市圏内の地域',outside:'その他の近隣地域',district:'地区',shared:'共通の都市圏',explanation:"3Dの世界では各都市に成長のための空間を確保します。距離は市街地の大きさに合わせて調整され、地図上の座標は変わりません。"},
 zh:{within:'城区内的地点',outside:'其他附近地点',district:'街区',shared:'共同城区',explanation:"3D世界为每个地点保留生长空间。距离会随城市规模调整；地图保持真实坐标。"}
};
function text(key){const locale=(window.GameI18n?.locale||'it').split('-')[0];return (messages[locale]||messages.en)[key];}
function placeKind(city){const id=Number(city.geonameId||String(city.id).replace(/^gn-/,''));return window.CityPlaceKinds?.districts.has(id)?'district':'place';}
function build({group,plan,height,population,blocks,shade,prepare,getCamera,setCamera,onEnter,camera,container}){
 labelsRoot?.remove();labelsRoot=null;labelPool=[];entries=[];flight=null;lastLabels=-Infinity;lastCameraSignature='';visibleLabelIds.clear();callbacks={factor:plan.territoryFactor,blocks,prepare,getCamera,setCamera,onEnter,camera,container,height};
 if(container&&!document.getElementById('regionalLabelStyle')){const style=document.createElement('style');style.id='regionalLabelStyle';style.textContent='.regional-city-labels button{position:absolute;display:none;pointer-events:auto;background:transparent;color:#18372f;border:0;border-radius:5px;padding:0 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff,1px 1px 0 #fff,0 0 3px #fff,0 0 5px #fff;transform:translate(-50%,-50%);cursor:pointer;touch-action:manipulation;-webkit-text-stroke:3px #fff;paint-order:stroke fill}.regional-city-labels button:focus-visible{outline:2px solid #12685a;outline-offset:2px;background:#fffffff2}.regional-city-labels button:hover{color:#00644b}';document.head.append(style);}
 if(container){labelsRoot=document.createElement('div');labelsRoot.className='regional-city-labels';labelsRoot.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:4';container.append(labelsRoot);}
 // Navigation is anchored to the catalogue, independent of any 3D meshes.
 const neighbors=[...(plan.neighbors||[])].sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)||String(a.city.id).localeCompare(String(b.city.id)));
 entries=neighbors.map(n=>({...n,y:height(n.x,n.z),radius:n.radius||220,label:null,
  integrated:false,representative:true,groupSize:1,groupId:n.city.id,
  groupName:n.city.name,placeKind:placeKind(n.city),buildings:0}));
 group.userData.urbanAreas=[];
 group.userData.neighborPreviewPlacement={candidates:0,placed:0,blockedByActiveCity:0,blockedByRoad:0,blockedByWater:0,blockedByPreview:0,groupedCenters:0};
 group.userData.neighborPreviews=entries.map(e=>({id:e.city.id,name:e.city.name,x:e.x,z:e.z,buildings:0,
  integrated:e.integrated,representative:e.representative,groupId:e.groupId,groupSize:e.groupSize,placeKind:e.placeKind}));
 if(plan.territoryFactor)group.territory=buildTowns(group,plan,population,shade,height,camera);
}
function list(){return entries.map(e=>({...e,distance:Math.hypot(e.geoX??e.x,e.geoZ??e.z)})).sort((a,b)=>a.distance-b.distance);}
// Neighbourhoods use the native house/lot addresses. Keep a single dynamic
// batch, down to one footprint for centres smaller than a few screen pixels.
function buildTowns(root,plan,population,shade,height,camera){
 const limit=6144,geometry=new THREE.BoxGeometry(),mat=new THREE.MeshLambertMaterial();
 const mesh=new THREE.InstancedMesh(geometry,mat,limit);
 mesh.name='territory-blocks';mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.layers.enable(29);
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.count=0;
 const ink=new THREE.Color(),matrix=new THREE.Matrix4(),v=new THREE.Vector3();
 const roofs=[0xbd9780,0xab7861,0xc0ad9a,0x8998a1,0xa8826e];
 const frustum=new THREE.Frustum(),planes=new THREE.Matrix4(),sphere=new THREE.Sphere();
 const factor=plan.territoryFactor;
 const towns=entries,land=root.userData.geography?.landDistance;
 let dirty='',size=0;
 const visible=[],resident=new Map();
 for(const e of towns){
  e.homes=population(e.city);e.ax=e.x*factor;e.az=e.z*factor;
  e.ratio=(e.displaySpan||WorldTerritory.SPAN/factor)*factor/WorldTerritory.SPAN;
  e.box=Math.min(11,Math.ceil(Math.sqrt(e.homes/10)*.5));
  e.range=(e.box*184+92)*e.ratio;
 }
 mat.onBeforeCompile=shader=>{
  shader.uniforms.mcBlockSnow={get value(){return window.CityStreets?.weather?.snow||0}};
  shader.fragmentShader='uniform float mcBlockSnow;\n'+shader.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.83,.94),mcBlockSnow*.85);');
 };
 shade(mat);root.add(mesh);
 function box(x,z,y,w,h,d,color){
  if(size>=limit)return;
  matrix.makeScale(w,h,d);matrix.setPosition(x,y+h/2,z);
  mesh.setMatrixAt(size,matrix);mesh.setColorAt(size++,ink.setHex(color));
 }
 function draw(scale,t,range){
  if(!towns.length)return;
  if(Math.abs(t.x)<2000&&Math.abs(t.z)<2000&&range<3000){
   if(mesh.visible){mesh.visible=false;mesh.count=0;dirty='';visible.length=0}
   return;
  }
  const signature=[...camera.matrixWorld.elements,range,scale,camera.aspect].join(',');
  if(signature===dirty)return;
  dirty=signature;
  frustum.setFromProjectionMatrix(planes.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const reach=range*4+WorldTerritory.SPAN;
  size=0;visible.length=0;
  for(const e of towns){
   const dx=e.ax-t.x,dz=e.az-t.z;
   if(Math.abs(dx)>reach||Math.abs(dz)>reach)continue;
   e.d2=dx*dx+dz*dz;
   const x=e.ax*scale,z=e.az*scale;
   if(Math.abs(x)>49000||Math.abs(z)>49000)continue;
   if(land&&land(x,z)<0)continue;
   const y=height(x,z);
   sphere.center.set(x,y,z);sphere.radius=e.range*scale*1.35;
   if(!frustum.intersectsSphere(sphere))continue;
   e.sx=x;e.sz=z;e.sy=y;
   visible.push(e);
  }
  visible.sort((a,b)=>a.d2-b.d2);
  const hh=camera.view?.height||innerHeight;
  // Bound the cost of the first frame over a dense cluster. Use the same
  // footprint while preparing its roof lines in small, interruptible slices.
  const deadline=performance.now()+1.25;
  let pending=false;
  for(const e of visible){
   if(size>=limit)break;
   const {sx:x,sz:z,sy:y}=e;
   const unit=e.ratio*scale;
   const pixel=e.ratio*hh/Math.max(1,range,Math.sqrt(e.d2));
   const width=(2*e.box+1)*184;
   if(width*pixel<.45)continue;
   let blocks;
   if(width*pixel>=9&&size<limit-1100){
    let cached=resident.get(e);
    if(!cached&&resident.size<40){
     cached={build:callbacks.blocks(e.city,e.homes)};
     resident.set(e,cached);
    }
    if(cached){
     cached.visible=true;
     while(cached.build&&performance.now()<deadline){
      const step=cached.build.next();
      if(step.done){cached.blocks=step.value;cached.build=null;}
     }
     blocks=cached.blocks;
     if(!blocks)pending=true;
    }
   }
   if(!blocks){
    box(x,z,y-.5,width*unit,.5+Math.max(14*unit,.48),width*.5*unit,0xb49b88);
    continue;
   }
   const detail=pixel*184>14&&size+blocks.length*6<=limit;
   for(const b of blocks){
    const bx=x+b.x*unit,bz=z+b.z*unit;
    if(land&&land(bx,bz)<0)continue;
    const floor=height(bx,bz);
    const base=unit<.9?.24:.08;
    box(bx,bz,floor-base,180*unit,base+unit,90*unit,b.vacant?0x7f996f:0x686b70);
    if(b.vacant)continue;
    if(!detail)box(bx,bz,floor+unit,154*unit,b.height*unit,68*unit,roofs[b.tint]);
    else for(const row of b.roofs)
     box(bx+row.x*unit,bz+row.z*unit,floor+unit,row.w*unit,row.h*unit,26*unit,roofs[row.tint]);
   }
  }
  for(const [town,cached] of resident){
   if(!cached.visible&&resident.size>16){resident.delete(town);pending=true;}
   cached.visible=false;
  }
  if(pending)dirty='';
  mesh.count=size;mesh.visible=!!size;
  if(size){
   mesh.instanceMatrix.updateRange.count=size*16;
   mesh.instanceColor.updateRange.count=size*3;
   mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
 }
 function pick(event,r){
  if(!mesh.visible)return false;
  let closest=null,best=Infinity;const distanceToGround=callbacks.getCamera().distance;
  for(const e of visible){
   v.set(e.sx,e.sy,e.sz).project(camera);
   if(v.z< -1||v.z>1)continue;
   const gap=Math.hypot((v.x+1)*r.width*.5+r.left-event.clientX,(1-v.y)*r.height*.5+r.top-event.clientY);
   if(gap<best&&gap<Math.min(86,Math.max(16,r.height*e.range/distanceToGround))){
    closest=e;best=gap;
   }
  }
  if(closest)focus(closest.city.id);
  return !!closest;
 }
 return {draw,pick,mesh};
}
function focus(id){
 const e=entries.find(n=>n.city.id===id);
 if(!e||!callbacks||busy)return;
 const from=callbacks.getCamera();
 if(!callbacks.factor){
  if(Math.hypot(e.x,e.z)>44000)return arrive(e,{...from,target:{x:e.x,y:e.y+6,z:e.z},distance:650,elevation:.73});
  flight={from,to:{target:{x:e.x,y:e.y+6,z:e.z},distance:650,elevation:.73},start:performance.now(),duration:1300};
  return;
 }
 // Warm only the chosen destination during the camera flight.
 callbacks.prepare?.(e.city).catch(()=>{});
 const span=Math.hypot(e.ax-from.target.x,e.az-from.target.z);
 const peak=Math.max(14000,Math.min(span*1.12,24000*callbacks.factor),from.distance);
 flight={from,peak,dest:e,to:{target:{x:e.ax,y:0,z:e.az},distance:Math.min(peak,Math.max(6000,e.range*3)),elevation:1.04},
  start:performance.now(),duration:matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(2100,900+Math.log1p(span/3000)*160)};
}
function arrive(e,state){
 const host=callbacks;
 busy=true;flight=null;
 Promise.resolve().then(()=>host.onEnter(e,state)).catch(error=>console.error('Passaggio città',error))
 .finally(()=>{busy=false;cooldown=performance.now()+650;});
}

function placeLabels(candidates,hud,w,h){
 const boxes=[],shown=[],limit=w<600?8:16;
 for(const c of candidates){
  // Names stay at their geographic anchor. Crowded names appear on closer views.
  const box={l:c.x-c.width/2-9,r:c.x+c.width/2+9,t:c.y-(c.height||28)/2-5,b:c.y+(c.height||28)/2+5};
  if(box.l<12||box.r>w-12||box.t<12||box.b>h-12)continue;
  if([...hud,...boxes].some(b=>box.l<b.r&&box.r>b.l&&box.t<b.b&&box.b>b.t))continue;
  boxes.push(box);shown.push({...c,anchorX:c.x,anchorY:c.y});if(shown.length>=limit)break;
 }return shown;
}

const projected=new THREE.Vector3(),labelMeasureCache=new Map(),visibleLabelIds=new Set();let lastLabels=-Infinity,lastCameraSignature='',measureContext=null;
function labelSize(name,mobile){const font='700 '+(mobile?15:14)+'px/22px system-ui,Arial',key=font+'|'+name;let size=labelMeasureCache.get(key);if(!size){measureContext??=document.createElement('canvas').getContext('2d');measureContext.font=font;size={font,width:Math.min(mobile?248:272,Math.max(64,Math.ceil(measureContext.measureText(name).width)+14)),height:mobile?36:28};labelMeasureCache.set(key,size);}return size;}
function updateLabels(now){
 if(!labelsRoot||!callbacks.camera||now-lastLabels<32)return;
 const camera=callbacks.camera,w=callbacks.container.clientWidth,h=callbacks.container.clientHeight,candidates=[];
 if(callbacks.factor){
  const view=callbacks.getCamera();
  if(Math.abs(view.target.x)<2000&&Math.abs(view.target.z)<2000&&view.distance<3000){
   if(visibleLabelIds.size){visibleLabelIds.clear();for(const label of labelPool)label.style.display='none';lastCameraSignature=''}
   lastLabels=now;return;
  }
 }
 const signature=[...camera.matrixWorld.elements,...camera.projectionMatrix.elements,w,h].join(',');
 if(signature===lastCameraSignature&&now-lastLabels<180)return;lastCameraSignature=signature;lastLabels=now;
 const viewDistance=callbacks.getCamera().distance,scale=camera.userData.territoryScale||1;
 const maxRange=Math.max(5000,viewDistance*scale*6);
 for(const e of entries){if(e.integrated||!e.representative)continue;
  const lx=callbacks.factor?e.ax*scale:e.x,lz=callbacks.factor?e.az*scale:e.z;
  if(Math.abs(lx)>49000||Math.abs(lz)>49000)continue;
  const ly=callbacks.factor?callbacks.height(lx,lz):e.y;
  const d=camera.position.distanceToSquared(projected.set(lx,ly,lz));
  if(d>maxRange*maxRange)continue;
  projected.set(lx,ly+3,lz).project(camera);if(projected.z< -1||projected.z>1)continue;
  const lift=callbacks.factor?Math.min(54,16+e.range*h/Math.max(1,viewDistance)*.5):0;
  const x=(projected.x*.5+.5)*w,y=(-projected.y*.5+.5)*h-lift,name=GameI18n.city(e.city),size=labelSize(name,w<600);
  if(x<8||x>w-8||y<8||y>h-8)continue;candidates.push({e,name,lx,ly,lz,x:Math.round(x),y:Math.round(y),...size,d});
 }

 candidates.sort((a,b)=>a.d*(visibleLabelIds.has(a.e.city.id)?.82:1)-b.d*(visibleLabelIds.has(b.e.city.id)?.82:1)||String(a.e.city.id).localeCompare(String(b.e.city.id)));const origin=candidates.length?callbacks.container.getBoundingClientRect():null,hud=!origin?[]:Array.from(document.querySelectorAll('.hub-brand,.hub-search-area,.hub-city-strip,.hub-launch,.hub-tools,.mc-panorama,#mcLighting,.hub-dialog,.hub-drawer,#v4Panel,#card,.v4Nav,#earthControls')).map(el=>el.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0).map(r=>({l:r.left-origin.left-6,r:r.right-origin.left+6,t:r.top-origin.top-6,b:r.bottom-origin.top+6})),clear=candidates.filter(c=>{for(const t of [.25,.5,.75]){const x=camera.position.x+(c.lx-camera.position.x)*t,z=camera.position.z+(c.lz-camera.position.z)*t,y=camera.position.y+(c.ly+3-camera.position.y)*t;if(callbacks.height(x,z)>y+12)return false;}return true;}),shown=placeLabels(clear,hud,w,h);
 const layout=JSON.stringify({centers:entries.length,candidates:candidates.length,terrainVisible:clear.length,shown:shown.length,range:Math.round(maxRange),nearest:Math.round(Math.min(...entries.map(e=>Math.hypot(e.x,e.z))))});if(labelsRoot.dataset.layout!==layout)labelsRoot.dataset.layout=layout;
 visibleLabelIds.clear();for(const c of shown)visibleLabelIds.add(c.e.city.id);
 for(const label of labelPool)if(!visibleLabelIds.has(label.dataset.cityId))label.style.display='none';
 for(const c of shown){
  let label=labelPool.find(l=>l.dataset.cityId===c.e.city.id);
  if(!label)label=labelPool.find(l=>!visibleLabelIds.has(l.dataset.cityId));
  if(!label){label=document.createElement('button');label.type='button';label.dir='auto';label.dataset.cityId=c.e.city.id;label.onclick=()=>focus(label.dataset.cityId);labelsRoot.append(label);labelPool.push(label);}
  if(label.dataset.cityId!==c.e.city.id)label.dataset.cityId=c.e.city.id;
  if(label.textContent!==c.name)label.textContent=c.name;
  label.title=c.name+' · '+(window.GameI18n?.country(c.e.city.countryCode,c.e.city.country)||c.e.city.country);
  label.setAttribute('aria-label',window.GameI18n?.t('Raggiungi '+c.name)||'Raggiungi '+c.name);
  const styles={left:c.x+'px',top:c.y+'px',width:c.width+'px',height:c.height+'px',font:c.font,display:'block'};
  for(const [key,value]of Object.entries(styles))if(label.style[key]!==value)label.style[key]=value;
 }

}
function update(now){if(!callbacks)return;if(busy){updateLabels(now);return;}
 if(flight){
  const u=flight,p=Math.max(0,Math.min(1,(now-u.start)/u.duration)),t=p*p*(3-2*p),a=u.from,b=u.to;
  const lerp=(x,y,k)=>x+(y-x)*k;
  const zoom=(x,y,k)=>x*(y/x)**k;
  const progress=u.peak?Math.min(1,Math.max(0,(p-.23)/.54)):p;
  const k=progress*progress*(3-2*progress);
  const state={target:{x:lerp(a.target.x,b.target.x,k),y:lerp(a.target.y,b.target.y,k),z:lerp(a.target.z,b.target.z,k)},
   distance:u.peak?(p<.36?zoom(a.distance,u.peak,Math.sin(p/.36*Math.PI/2)):zoom(u.peak,b.distance,Math.max(0,(p-.64)/.36)**2)):lerp(a.distance,b.distance,t),
   azimuth:a.azimuth,elevation:lerp(a.elevation,b.elevation,t)};
  callbacks.setCamera(state);
  if(p>=1){flight=null;if(u.dest)return arrive(u.dest,{...state,explicit:true});}
 }
 updateLabels(now);if(flight||now<cooldown)return;
 const state=callbacks.getCamera();
 if(callbacks.factor){
  const {x,z}=state.target;
  const origin=Math.hypot(x,z);
  if(origin<2000)return;
  const region=origin/callbacks.factor>16500;
  if(!region&&state.distance>37000)return;
  let candidate=null,gap=Infinity;
  for(const e of entries){
   const d=(e.ax-x)**2+(e.az-z)**2;
   if(d<gap){candidate=e;gap=d;}
  }
  if(!candidate)return;
  const radius=Math.min(Math.hypot(candidate.ax,candidate.az)*.47,Math.max(candidate.range+100,Math.min(2000,state.distance*.44)));
  if(!state.dragging&&(gap<radius*radius||region&&gap<origin*origin*.49))arrive(candidate,state);
  return;
 }
 if(state.distance>1800||Math.hypot(state.target.x,state.target.z)<160)return;
 const near=entries.filter(e=>!e.integrated&&e.representative&&Math.hypot(e.x-state.target.x,e.z-state.target.z)<Math.min(240,e.radius)).sort((a,b)=>Math.hypot(a.x-state.target.x,a.z-state.target.z)-Math.hypot(b.x-state.target.x,b.z-state.target.z))[0];if(!near)return;busy=true;flight=null;cooldown=now+4500;Promise.resolve(callbacks.onEnter(near,state)).catch(e=>console.error('Passaggio città',e)).finally(()=>{busy=false;});
}
function cancelFlight(){if(flight)cooldown=performance.now()+400;flight=null;}
function release(){
 cancelFlight();callbacks=null;entries=[];labelsRoot?.remove();labelsRoot=null;
 labelPool=[];visibleLabelIds.clear();labelMeasureCache.clear();
}
window.WorldNeighbors={get traveling(){return busy},release,placeLabels,build,list,focus,update,cancelFlight,text,refreshLabels:()=>{lastLabels=-Infinity;lastCameraSignature='';labelMeasureCache.clear();}};
})();
