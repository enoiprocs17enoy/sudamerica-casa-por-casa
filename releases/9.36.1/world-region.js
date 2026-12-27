/* Moving regional terrain, shared by every settlement and both sides of a
   border. Keep the last tile while its neighbour is being prepared. */
(function(){
 'use strict';
 const R=6378137,deg=111319.49,rad=Math.PI/180;
 const limit=9500;
 let scene,eye,terrain,towns,material,matrix,tint,center,pending,epoch=0;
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
 function build(origin,atlas){
  const n=128,canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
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
  const pixels=c.getImageData(0,0,1024,1024),rgb=pixels.data;
  for(let i=0;i<rgb.length;i+=4){
   if(rgb[i+2]>rgb[i+1])continue;
   const x=(i>>2)%1024,z=i>>12;
   const a=(x+z*.26)>>2,b=(z-x*.26)>>3;
   const d=((Math.imul(a,7321)^Math.imul(b,6007))&15)-7;
   rgb[i]+=d;rgb[i+1]+=d*.8;rgb[i+2]+=d*.35;
  }
  c.putImageData(pixels,0,0);
  c.lineCap=c.lineJoin='round';
  for(const {type,xy} of atlas.rivers){line(xy);c.strokeStyle='#5faed0';c.lineWidth=type===8?185:98;c.stroke();}
  for(const {xy} of atlas.routes){line(xy);c.strokeStyle='#d2c49b';c.lineWidth=82;c.stroke();}
  const geo=new THREE.PlaneGeometry(radius*2,radius*2,n,n).rotateX(-Math.PI/2);
  const a=geo.attributes.position;
  for(let i=0;i<a.count;i++)a.setY(i,atlas.altitude(a.getX(i),a.getZ(i)));
  geo.computeVertexNormals();
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const next=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map}));
  if(terrain){
   scene.remove(terrain);terrain.geometry.dispose();terrain.material.map.dispose();terrain.material.dispose();
  }
  terrain=next;scene.add(terrain);
  center={...origin,sx:deg*Math.max(.02,Math.cos(origin.lat*rad)),atlas};
 }
 function prepare(view,refresh){
  if(!window.WorldLandscape)return;
  const {lat,lng}=view;
  if(pending&&Math.abs(lat-pending.lat)<.12&&Math.abs(delta(lng-pending.lng))<.12)return;
  pending={lat,lng};const token=++epoch;
  WorldLandscape.load({lat,lng}).then(()=>{
   if(token!==epoch)return;
   const atlas=WorldLandscape.project({lat,lng});
   if(atlas)build({lat,lng},atlas);
   pending=null;
   if(atlas)refresh();
  }).catch(()=>{pending=null;});
 }
 function draw(view,r,source,refresh){
  if(!scene)init();
  const range=R*view.h;
  let u=center?delta(view.lng-center.lng)*center.sx:Infinity,v=center?(center.lat-view.lat)*deg:Infinity;
  if(Math.max(Math.abs(u),Math.abs(v))>12500)prepare(view,refresh);
  if(!center||Math.max(Math.abs(u),Math.abs(v))+range*Math.max(.95,.65*r.domElement.clientWidth/r.domElement.clientHeight)>radius)return;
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
  const colors=[0xd69568,0xf5c580,0xc0ad9b,0xeccba6,0xc06c55];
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
   const pages=Math.ceil(count/WorldDistricts.SIZE);
   const maxSide=Math.ceil(Math.sqrt(pages));
   if(W*Math.max(lens,maxSide)<range*.003)continue;
   const dx=Math.round((u-x)/W),dz=Math.round((v-z)/H);
   const reach=Math.ceil(range*Math.max(1,eye.aspect)/W)+1;
   if(reach>16&&pages>4){
    box(x,z,W*(maxSide-1),H*(maxSide-1),Math.min(22,range*.007),y,0xbda387);continue;
   }
   const bound=Math.min(41,Math.ceil(Math.sqrt(pages)/2));
   for(let a=Math.max(-bound,dx-reach);a<=Math.min(bound,dx+reach);a++){
    for(let b=Math.max(-bound,dz-reach*2);b<=Math.min(bound,dz+reach*2);b++){
     const p=WorldDistricts.index(a,b);if(p<0||p>=pages)continue;
     const xx=x+shift(a)*W,zz=z+shift(b)*H;
     const extent=Math.sqrt(WorldDistricts.length(count,p)/5000);
     const gate=p?WorldDistricts.block(p,0):{col:0,row:0};
     const side=W*(a?outer:lens),deep=H*(b?outer:lens);
     const size=side*extent,depth=deep*extent,cx=xx+gate.col*side/23*(1-extent),cz=zz+gate.row*deep/23*(1-extent);
     const rows=size>range*.16?10:size>range*.035?5:1;
     const w=size/rows,d=depth/rows;
     for(let i=0;i<rows;i++)for(let j=0;j<rows;j++){
      const index=i+rows*j+p;
      const roof=(.15+.62*((index*71%17)/17))*Math.min(w,d);
      box(cx+size*((i+.5)/rows-.5),cz+depth*((j+.5)/rows-.5),w*.93,d*.87,roof,y,colors[(index*37+j)%5]);
     }
    }
   }
  }
  towns.count=n;towns.instanceMatrix.needsUpdate=true;
  if(towns.instanceColor)towns.instanceColor.needsUpdate=true;
  r.render(scene,eye);
  return hits;
 }
 window.WorldRegion={draw};
})();
