/* Moving regional terrain, shared by every settlement and both sides of a
   border. Keep the last tile while its neighbour is being prepared. */
(function(){
 'use strict';
 const R=6378137,deg=111319.49,rad=Math.PI/180;
 const limit=9500;
 let scene,eye,terrain,towns,material,matrix,tint,center,pending;
 const delta=x=>WorldSurface.wrap(x);
 function init(){
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9accdf);
  eye=new THREE.PerspectiveCamera(53.13,1,.1,150000);
  const sun=new THREE.DirectionalLight(0xffefd9,1.58);sun.position.set(-1,1.5,.45);
  scene.add(sun,new THREE.HemisphereLight(0xfffef9,0xa6c994,1.8));
  material=new THREE.MeshLambertMaterial();
  towns=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,limit);
  towns.frustumCulled=false;matrix=new THREE.Matrix4();tint=new THREE.Color();
  scene.add(towns);
 }
 const radius=49000;
 let active=false,worker;
 function paint(canvas,origin,atlas){
  const c=canvas.getContext('2d');
  c.translate(512,512);c.scale(512/radius,512/radius);
  c.fillStyle='#57aecd';c.fillRect(-radius,-radius,2*radius,2*radius);
  const lat=Math.abs(origin.lat),color=lat>68?'#bed1b7':lat>15&&lat<32?'#b8b272':lat>47?'#83ae71':'#91b86b';
  function line(a){
   c.beginPath();c.moveTo(a[0],a[1]);
   for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
  }
  for(const {type,xy} of atlas.land){
   c.fillStyle=type===1||type===4?color:'#57aecd';line(xy);c.fill('evenodd');
  }
  // A single inexpensive field texture, clipped to the land mask.
  if(typeof document==="undefined"){
   const pixels=c.getImageData(0,0,1024,1024),rgb=pixels.data;
   for(let i=0;i<rgb.length;i+=4){
    if(rgb[i+2]>rgb[i+1])continue;
    const x=(i>>2)%1024,z=i>>12;
    const a=(x+z*.26)>>2,b=(z-x*.26)>>3;
    const d=((Math.imul(a,7321)^Math.imul(b,6007))&15)-7;
    rgb[i]+=d;rgb[i+1]+=d*.8;rgb[i+2]+=d*.35;
   }
   c.putImageData(pixels,0,0);
  }
  c.lineCap=c.lineJoin='round';
  for(const {type,xy} of atlas.rivers){line(xy);c.strokeStyle='#5faed0';c.lineWidth=type===8?185:98;c.stroke();}
  for(const {xy} of atlas.routes){line(xy);c.strokeStyle='#d2c49b';c.lineWidth=82;c.stroke();}
 }
 if(typeof document==='undefined'){
  self.onmessage=({data})=>{
   const canvas=new OffscreenCanvas(1024,1024);
   paint(canvas,data.origin,data);
   const pixels=canvas.getContext('2d').getImageData(0,0,1024,1024).data;
   self.postMessage(pixels,[pixels.buffer]);
  };
  return;
 }
 async function texture(origin,atlas){
  if(window.OffscreenCanvas&&window.Worker){
   try{
    if(!worker)worker=new Worker('releases/9.36.1/world-region.js?v=c8.1');
    const data=await new Promise((resolve,reject)=>{
     worker.onmessage=e=>resolve(e.data);worker.onerror=worker.onmessageerror=reject;
     worker.postMessage({origin,land:atlas.land,rivers:atlas.rivers,routes:atlas.routes});
    });
    const map=new THREE.DataTexture(new Uint8Array(data.buffer),1024,1024);
    map.flipY=map.generateMipmaps=map.needsUpdate=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    return map;
   }catch{worker?.terminate();worker=null;}
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  paint(canvas,origin,atlas);return new THREE.CanvasTexture(canvas);
 }
 function build(origin,atlas,map){
  const n=96;
  const geo=new THREE.PlaneGeometry(radius*2,radius*2,n,n).rotateX(-Math.PI/2);
  const a=geo.attributes.position;
  for(let i=0;i<a.count;i++)a.setY(i,atlas.altitude(a.getX(i),a.getZ(i)));
  geo.computeVertexNormals();
  map.colorSpace=THREE.SRGBColorSpace;
  if(terrain){
   terrain.geometry.dispose();terrain.geometry=geo;
   terrain.material.map.dispose();terrain.material.map=map;
  }else{
   terrain=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map}));
   scene.add(terrain);
  }
  center={...origin,sx:deg*Math.max(.02,Math.cos(origin.lat*rad)),atlas};
 }
 let retry=0;
 function prepare(view,refresh){
  if(!window.WorldLandscape||pending||performance.now()<retry||navigator.onLine===false)return;
  // At most one raster in flight. A refresh after the move requests
  // the latest origin, without a queue of obsolete intermediate tiles.
  const {lat,lng}=view;
  pending={lat,lng};
  WorldLandscape.load(pending).then(async()=>{
   const atlas=WorldLandscape.project(pending);
   if(!atlas){retry=performance.now()+1500;return;}
   const map=await texture(pending,atlas);
   build(pending,atlas,map);
  }).catch(()=>{retry=performance.now()+1500;}).finally(()=>{
   pending=null;refresh();
  });
 }
 // Compress actual occupied sectors into horizontal runs. Split at
 // the magnified axes so that even a large, narrow city keeps its outline.
 const plans=new WeakMap(),palette=new Map();
 function tones(city){
  const profile=WorldArchitecture.forCity(city);
  if(!palette.has(profile.id)){
   const green=new THREE.Color(0xa6ac88);
   palette.set(profile.id,profile.homeRoofs.map(hex=>new THREE.Color(hex).lerp(green,.52).getHex()));
  }
  return palette.get(profile.id);
 }
 function runs(city,pages){
  const old=plans.get(city);
  if(old?.pages===pages)return old.rows;
  const rows=[],lines=new Map();
  for(let i=0;i<pages;i++){
   const {x,z}=WorldDistricts.sector(i,city);
   if(!lines.has(z))lines.set(z,[]);
   lines.get(z).push(x);
  }
  for(const [z,list] of lines){
   list.sort((a,b)=>a-b);
   for(let i=0;i<list.length;){
    const from=list[i++];
    while(i<list.length&&list[i]!==0&&list[i-1]!==0&&list[i]===list[i-1]+1)i++;
    rows.push({z,from,to:list[i-1]});
   }
  }
  plans.set(city,{pages,rows});return rows;
 }
 function draw(view,r,source,refresh){
  active=false;
  if(!scene)init();
  const range=R*view.h;
  let u=center?delta(view.lng-center.lng)*center.sx:Infinity,v=center?(center.lat-view.lat)*deg:Infinity;
  if(Math.max(Math.abs(u),Math.abs(v))>12500)prepare(view,refresh);
  if(!center||Math.max(Math.abs(u),Math.abs(v))+range*Math.max(.95,.65*r.domElement.clientWidth/r.domElement.clientHeight)>radius)return;
  active=true;
  const alt=center.atlas.altitude;
  const exaggeration=Math.min(1.38,range/9500);
  terrain.scale.y=exaggeration;
  const base=alt(u,v)*exaggeration;
  const tilt=Math.min(.59,22000/range);
  eye.aspect=r.domElement.clientWidth/r.domElement.clientHeight;
  eye.near=range*.03;eye.far=range*4;
  eye.position.set(u,base+Math.cos(tilt)*range,v+Math.sin(tilt)*range);
  eye.lookAt(u,base,v);eye.updateProjectionMatrix();eye.updateMatrixWorld();
  const point=new THREE.Vector3(),hits=new Map();
  let n=0;
  function box(x,z,w,d,h,y,color){
   if(n>=limit)return;
   matrix.makeScale(w,h,d).setPosition(x,y+h/2,z);
   towns.setMatrixAt(n,matrix);towns.setColorAt(n++,tint.setHex(color));
  }

  for(const city of source){
   const f=WorldStream.ref(city),x=delta(f.lng-center.lng)*center.sx,z=(center.lat-f.lat)*deg;
   const m=f.unit*deg,W=f.unit*2224/1550*center.sx*WorldDistricts.WIDTH,H=m*WorldDistricts.DEPTH;
   // At regional scale magnify the core cartographically. Outer districts
   // compress into the remaining width, always inside their fixed clearance.
   const lens=Math.max(1,Math.min(43,range*.22/W));
   const outer=(83-lens)/82;
   const shift=a=>a?Math.sign(a)*(.5*lens+(Math.abs(a)-.5)*outer):0;
   if(Math.abs(x-u)>range*Math.max(1,eye.aspect)+W*42||Math.abs(z-v)>range*1.6+H*42)continue;
   const y=alt(x,z)*exaggeration+range*.0004;
   point.set(x,y,z).project(eye);
   hits.set(city.id,{x:(point.x+1)*r.domElement.clientWidth/2,y:(1-point.y)*r.domElement.clientHeight/2});
   const count=cityStates.get(city.id)?.count||city.pop;
   const pages=window.WorldGrowth?Math.ceil(count/WorldDistricts.SIZE):1;
   const maxSide=Math.ceil(Math.sqrt(pages));
   const colors=tones(city);
   if(W*Math.max(lens,maxSide)<range*.003)continue;
   const dx=Math.round((u-x)/W),dz=Math.round((v-z)/H);
   const reach=Math.ceil(range*Math.max(1,eye.aspect)/W)+1;
   if(reach>16&&pages>4){
    for(const {z:row,from,to} of runs(city,pages)){
     const width=(from?outer*(to-from+1):lens)*W;
     const depth=(row?outer:lens)*H;
     const cx=x+(shift(from)+shift(to))*.5*W,cz=z+shift(row)*H;
     box(cx,cz,width*.98,depth*.94,Math.min(.03*depth,.001*range),y,colors[Math.abs(row+from)%colors.length]);
    }
    continue;
   }
   const bound=pages===1?0:Math.min(41,Math.ceil(Math.sqrt(pages)*1.6));
   for(let a=Math.max(-bound,dx-reach);a<=Math.min(bound,dx+reach);a++){
    for(let b=Math.max(-bound,dz-reach*2);b<=Math.min(bound,dz+reach*2);b++){
     const p=pages===1?(a||b?-1:0):WorldDistricts.index(a,b,city);if(p<0||p>=pages)continue;
     const xx=x+shift(a)*W,zz=z+shift(b)*H;
     const extent=Math.sqrt(WorldDistricts.length(count,p)/5000);
     const gate=p?WorldDistricts.block(p,0,city):{col:0,row:0};
     const side=W*(a?outer:lens),deep=H*(b?outer:lens);
     const size=side*extent,depth=deep*extent,cx=xx+gate.col*side/23*(1-extent),cz=zz+gate.row*deep/23*(1-extent);
     if(size>range*.045&&n<limit-530){
      // Use the real C6 street blocks instead of a uniform rectangle.
      const last=ensurePlots('house',WorldDistricts.length(count,p)-1).block;
      for(let k=0;k<=last;k++){
       const lot=p?WorldDistricts.block(p,k,city):WorldTerritory.block(city,k,legacyCell,retainedBlocks);
       const dx=side/23,dz=deep/23;
       const height=k===0?.02:.09;
       box(xx+lot.col*dx,zz+lot.row*dz,dx*.91,dz*.84,height*Math.min(dx,dz),y,k?colors[k%colors.length]:0xdbc699);
      }
      continue;
     }
     box(cx,cz,size*.96,depth*.94,.016*Math.min(size,depth),y,colors[p%colors.length]);
     }
   }
  }
  towns.count=n;
  for(const attr of [towns.instanceMatrix,towns.instanceColor])if(attr&&n){
   attr.updateRange.offset=0;attr.updateRange.count=n*attr.itemSize;attr.needsUpdate=true;
  }
  r.render(scene,eye);
  return hits;
 }
 function prime(view,refresh){
  if(!center||Math.max(Math.abs(delta(view.lng-center.lng)*center.sx),Math.abs((center.lat-view.lat)*deg))>12500)prepare(view,refresh);
 }
 window.WorldRegion={draw,prime,get active(){return active}};
})();
