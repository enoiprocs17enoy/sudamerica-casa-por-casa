// Small loops around actual occupied blocks. One batch only at street range.
(()=>{
 'use strict';
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 const leftHand=new Set(['GB','IE','JP','AU','NZ','ZA','IN','SG','ID','MY','TH','KE']);
 function carBody(T){
  const pos=[],norm=[],colors=[],idx=[],paint=new T.Color(),cube=new T.BoxGeometry();
  function box(x,y,z,w,h,d,c){
   const start=pos.length/3,vertex=cube.attributes.position,normal=cube.attributes.normal;
   paint.setHex(c);
   for(let j=0;j<vertex.count;j++){
    pos.push(x+vertex.getX(j)*w,y+vertex.getY(j)*h,z+vertex.getZ(j)*d);
    norm.push(normal.getX(j),normal.getY(j),normal.getZ(j));
    colors.push(paint.r,paint.g,paint.b);
   }
   for(const i of cube.index.array)idx.push(start+i);
  }
  box(0,.42,0,1.8,.34,4.12,0x29354a);
  box(0,.77,0,1.86,.55,4.06,0xffffff);
  box(0,1.22,-.19,1.66,.47,2.42,0x496b8c);
  box(0,1.49,-.19,1.71,.12,2.32,0xfffcf4);
  for(const a of [-1,1]){
   box(a*.843,1.23,-.33,.06,.47,.12,0x17293b);
   box(a*.58,.8,2.04,.45,.22,.07,0xfff9c5);
   box(a*.65,.82,-2.04,.4,.22,.07,0xfe3830);
   for(const z of [-1.34,1.34])box(a*.89,.33,z,.18,.65,.68,0x1b1b2b);
  }
  cube.dispose();
  const g=new T.BufferGeometry();
  for(const [key,data] of [['position',pos],['normal',norm],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  g.setIndex(idx);return g;
 }
 function prepare(T,root,cells,code){
  const loops=new Map(),left=leftHand.has(code);
  for(const [x,z] of cells){
   // Nonadjacent routes keep cars on separate junctions and sidewalks free.
   if((x&1)||(z&1))continue;
   loops.set(x*65536+z,{x:x*BLOCK_X,z:z*BLOCK_Z,phase:Math.abs(41*x+71*z+17)%125,paint:Math.abs(7*x+z+3)%6});
  }
  if(!loops.size)return;
  const mesh=new T.InstancedMesh(carBody(T),new T.MeshLambertMaterial({vertexColors:true}),9);
  mesh.name='neighborhood-cars';mesh.frustumCulled=false;mesh.visible=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.raycast=()=>{};
  const palette=[0xff8375,0xaed1ff,0xffde74,0xfff7f0,0x67d2af,0xe7beff].map(c=>new T.Color(c));
  const transform=new T.Object3D();
  const halfX=BLOCK_X*.5-1.72,halfZ=BLOCK_Z*.5-1.72,R=4.4;
  const lengths=[(halfX-R)*2,(halfZ-R)*2];
  const arc=Math.PI*R/2,total=2*(lengths[0]+lengths[1])+4*arc;
  const turns=[[halfX-R,-halfZ+R],[halfX-R,halfZ-R],[-halfX+R,halfZ-R],[-halfX+R,-halfZ+R]];
  const dir=[[1,0],[0,1],[-1,0],[0,-1]];
  function position(loop,time){
   // Smooth periodic acceleration and gradual cornering. Direction follows
   // the local driving side, using the inside lane in both directions.
   const phase=time+loop.phase;
   let s=(phase*6.4+3.1*Math.sin(.53*phase))%total;
   if(left)s=total-s;
   for(let j=0;j<4;j++){
    const [cx,cz]=turns[j],len=lengths[j];
    if(s<=len+arc||j===3){
     const theta=j*Math.PI/2+Math.max(0,s-len)/R;
     const back=Math.min(0,s-len);
     transform.position.set(loop.x+cx+R*Math.sin(theta)+dir[j][0]*back,CITY_STREET_TOP+.01,
      loop.z+cz-R*Math.cos(theta)+dir[j][1]*back);
     transform.rotation.y=Math.PI/2-theta+(left?Math.PI:0);
     transform.updateMatrix();return;
    }
    s-=len+arc;
   }
  }
  let elapsed=0,previous=0;
  root.streetTraffic=now=>{
   if(distance>215||!v4.motion||still.matches){mesh.visible=false;previous=0;return}
   if(previous)elapsed+=Math.min(.075,(now-previous)*.001);
   previous=now;
   const x=Math.round(target.x/(2*BLOCK_X))*2,z=Math.round(target.z/(2*BLOCK_Z))*2;
   let count=0;
   for(let i=x-2;i<=x+2;i+=2)for(let k=z-2;k<=z+2;k+=2){
    const loop=loops.get(i*65536+k);if(!loop)continue;
    position(loop,elapsed);
    if(transform.position.distanceToSquared(camera.position)>280*280)continue;
    mesh.setMatrixAt(count,transform.matrix);mesh.setColorAt(count,palette[loop.paint]);count++;
   }
   mesh.count=count;mesh.visible=count>0;
   if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  };
  root.add(mesh);
 }
 window.CityStreets={prepare};
})();
