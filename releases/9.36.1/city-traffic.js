/* One local driving simulation for the city's actual road graph.
   WorldVehicles supplies the models independently of the lane rules. */
(()=>{
 'use strict';
 const leftHand=new Set(('AG AI AU BB BD BM BN BS BT BW CK CY DM FJ FK GB GD GG GY HK ID IE IM IN IO JE JM JP KE KI KN KY LC LK LS MO MS MT MU MV MW MY MZ NA NF NP NR NU NZ PG PK PN SB SC SG SH SR SZ TC TH TK TL TO TT TV TZ UG VC VG VI WS ZA ZM ZW CX CC').split(' '));
 const DX=[1,0,-1,0],DZ=[0,1,0,-1];
 const capacity=72,range=285,margin=385,gap=6.6;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function mix(v){
  v=Math.imul(v^(v>>>16),0x7feb352d);
  v=Math.imul(v^(v>>>15),0x846ca68b);
  return (v^(v>>>16))>>>0;
 }
 function create(edges,grid,code){
  const sign=leftHand.has(code)?-1:1,columns=new Map();
  function junction(c,r){
   let column=columns.get(c);
   if(!column)columns.set(c,column=new Map());
   let node=column.get(r);
   if(!node){
    node={x:grid.x(c),z:grid.z(r),w:grid.width('x',c),h:grid.width('z',r),
     links:[null,null,null,null],owner:null,signal:false};
    column.set(r,node);
   }
   return node;
  }
  let lanes=0;
  function connect(a,b,d,key){
   lanes++;
   const dx=DX[d],dz=DZ[d],vertical=!!dz;
   const offset=sign*(vertical?a.w:a.h)/4;
   // Stop behind the painted line. Start steering only at the zebra.
   const start=(vertical?a.h:a.w)*.5+1.9;
   const end=(b.x-a.x)*dx+(b.z-a.z)*dz-(vertical?b.h:b.w)*.5-1.9;
   a.links[d]={to:b,d,dx,dz,x:a.x-dz*offset,z:a.z+dx*offset,start,end,
    seed:mix(key+d+863),tail:null,nextSpawn:0,limit:(vertical?a.w:a.h)>10?10.6:8.2};
  }
  for(const {vertical,c,r} of edges){
   const a=junction(c-(vertical?0:1),r-(vertical?1:0)),b=junction(c,r);
   const key=Math.imul(c,73856093)^Math.imul(r,19349663);
   const d=vertical?1:0;
   connect(a,b,d,key);connect(b,a,d+2,key);
  }
  const limit=Math.min(capacity,lanes),cars=[],phase={value:{x:0,y:2}};
  let clock=0,refreshAt=0,lastX=Infinity,lastZ=Infinity,serial=0;
  function choose(car){
   const lane=car.lane,links=lane.to.links,d=lane.d;
   car.seed=mix(car.seed+1);
   const straight=links[d],right=links[(d+1)&3],left=links[(d+3)&3];
   if(straight&&(!(left||right)||car.seed%100<59))return straight;
   return (car.seed&128?right:left)||right||left;
  }
  function join(car,lane,s){
   car.lane=lane;car.s=s;car.ahead=lane.tail;lane.tail=car;
   car.next=choose(car);car.crossing=false;
   car.cruise=lane.limit*(.82+.17*(car.seed%101)/100);
   const inside=((car.next.d-lane.d+4)%4===1)===(sign>0);
   car.bend=car.next.d===lane.d?car.cruise:inside?3.1:5.2;
   car.x=lane.x+s*lane.dx;car.z=lane.z+s*lane.dz;
   car.dx=lane.dx;car.dz=lane.dz;
  }
  function remove(i){
   const car=cars[i],lane=car.lane;
   if(lane.to.owner===car)lane.to.owner=null;
   const ahead=car.ahead?.lane===lane?car.ahead:null;
   if(lane.tail===car)lane.tail=ahead;
   for(const other of cars)if(other.ahead===car)other.ahead=ahead;
   cars[i]=cars[cars.length-1];cars.pop();
  }
  function populate(x,z){
   const reset=(x-lastX)**2+(z-lastZ)**2>range*range;
   lastX=x;lastZ=z;refreshAt=clock+2;
   for(let i=cars.length-1;i>=0;i--){
    const car=cars[i];
    if((car.x-x)**2+(car.z-z)**2>margin*margin)remove(i);
   }
   // Look up only the blocks surrounding the camera. Once running, seed
   // new traffic out of sight, never in the middle of the visible street.
   const cx=Math.floor(x/grid.stepX),cz=Math.floor(z/grid.stepZ);
   const cols=Math.ceil(margin/grid.stepX)+1,rows=Math.ceil(margin/grid.stepZ)+1;
   // Start at the centre so a full pool never empties the eastern streets.
   for(let i=0;i<=cols*2;i++){
    const c=cx+(i%2?(i+1)/2:-i/2);
    const column=columns.get(c);if(!column)continue;
    for(let j=0;j<=rows*2;j++){
     const r=cz+(j%2?(j+1)/2:-j/2);
     const node=column.get(r);if(!node)continue;
     for(const lane of node.links){
      if(cars.length===limit)return;
      if(!lane||lane.tail||clock<lane.nextSpawn)continue;
      const seed=lane.seed;
      const nearStop=lane.to.signal&&lane.d%2===0;
      const s=nearStop?lane.end-5-seed%18:lane.start+(.09+.79*(seed%997)/997)*(lane.end-lane.start);
      const px=lane.x+s*lane.dx-x,pz=lane.z+s*lane.dz-z;
      const dist=px*px+pz*pz;
      if(dist>margin*margin||(!reset&&dist<(range+12)**2))continue;
      if(!reset&&px*lane.dx+pz*lane.dz>=0)continue;
      lane.nextSpawn=clock+10+(seed%7);
      if(reset&&!nearStop&&seed%4===0)continue;
      const car={id:++serial,seed:mix(seed+serial),speed:nearStop?3:4,braking:false};
      join(car,lane,s);cars.push(car);
     }
    }
   }
  }
  function green(lane){
   return !lane.to.signal||(lane.d&1?phase.value.y:phase.value.x)===2;
  }
  function move(car,dt){
   const lane=car.lane,node=lane.to,next=car.next;
   let speed=car.cruise,space=Infinity;
   if(!car.crossing){
    const ahead=car.ahead;
    if(ahead&&ahead.lane!==lane)car.ahead=null;
    if(car.ahead)space=Math.max(0,car.ahead.s-car.s-gap);
    const stop=lane.end-3-car.s;
    if(node.owner!==car){
     // Reserve one crossing at a time, including the space to clear it.
     if(!car.ahead&&!node.owner&&stop<1+car.speed*car.speed/8&&green(lane)&&
        (!next.tail||next.tail.s>next.start+gap+1)){
      node.owner=car;
     }else space=Math.min(space,Math.max(0,stop));
    }
    const before=Math.max(0,lane.end-car.s);
    speed=Math.min(speed,Math.sqrt(car.bend*car.bend+7*before));
   }else speed=car.bend;
   if(space<16)speed=Math.min(speed,Math.sqrt(8*space));
   car.braking=speed<car.speed-.18||space<.35;
   car.speed=clamp(speed,car.speed-4.8*dt,car.speed+2.6*dt);
   const step=Math.min(space,car.speed*dt);
   if(step===space)car.speed=0;
   let travel=step;
   if(!car.crossing){
    car.s+=step;
    if(car.s<lane.end){
     car.x=lane.x+lane.dx*car.s;car.z=lane.z+lane.dz*car.s;return;
    }
    car.crossing=true;car.u=0;travel=car.s-lane.end;
    car.ax=lane.x+lane.dx*lane.end;car.az=lane.z+lane.dz*lane.end;
    car.bx=next.x+next.dx*next.start;car.bz=next.z+next.dz*next.start;
    const turn=lane.d!==next.d;
    car.mx=turn?(lane.dx?car.bx:car.ax):(car.ax+car.bx)*.5;
    car.mz=turn?(lane.dz?car.bz:car.az):(car.az+car.bz)*.5;
   }
   // A quadratic tangent to the two lanes. Divide by the local derivative
   // so that short turns and long diagonals both travel at road speed.
   const dx=car.mx-car.ax,dz=car.mz-car.az,ex=car.bx-car.mx,ez=car.bz-car.mz;
   const vx=dx+(ex-dx)*car.u,vz=dz+(ez-dz)*car.u;
   const u=car.u+=travel/(2*Math.sqrt(vx*vx+vz*vz));
   if(u>=1){
    node.owner=null;
    if(lane.tail===car)lane.tail=null;
    join(car,next,next.start+(u-1)*2*Math.sqrt(ex*ex+ez*ez));return;
   }
   car.x=car.ax+u*(2*dx+u*(ex-dx));car.z=car.az+u*(2*dz+u*(ez-dz));
   const fx=dx+(ex-dx)*u,fz=dz+(ez-dz)*u,inv=1/Math.sqrt(fx*fx+fz*fz);
   car.dx=fx*inv;car.dz=fz*inv;
  }
  function tick(dt,x,z){
   clock+=dt;
   // Both approaches get an amber interval and a clearance interval.
   const t=clock%24;
   phase.value.y=t<8.5?2:t<10?1:0;
   phase.value.x=t<12?0:t<20.5?2:t<22?1:0;
   if(clock>=refreshAt||Math.abs(x-lastX)>40||Math.abs(z-lastZ)>40)populate(x,z);
   for(let i=0;i<cars.length;i++)move(cars[i],dt);
  }
  return {cars,phase,tick,sign,signal(c,r){columns.get(c).get(r).signal=true}};
 }
 function signalMaterial(T,net){
  const mat=new T.MeshLambertMaterial();
  mat.onBeforeCompile=shader=>{
   shader.uniforms.mcPhase=net.phase;
   shader.vertexShader='uniform vec2 mcPhase;\n'+shader.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    float phase=instanceColor.x>.5?mcPhase.y:mcPhase.x;
    float lamp=instanceColor.y;
    vec3 rgb=lamp<.5?vec3(1.,.045,.02):lamp<1.5?vec3(1.,.43,.015):vec3(.015,.94,.33);
    vColor.xyz=rgb*(abs(lamp-phase)<.25?1.:.065);`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.xyz*.84;');
  };
  return mat;
 }
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 function mount(T,root,net,city,y){
  const fleet=WorldVehicles.build(T,city,capacity);
  for(const batch of fleet.batches)root.add(batch.mesh);
  const clip=new T.Frustum(),pv=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),3);
  let previous=null;
  root.streetTraffic=now=>{
   if(distance>215||!v4.motion||still.matches){
    if(previous!==null)for(const batch of fleet.batches)batch.mesh.visible=false;
    previous=null;return;
   }
   const eye=camera.position;
   net.tick(previous===null?0:clamp((now-previous)*.001,0,.1),eye.x,eye.z);
   previous=now;
   const light=window.CityLight?.weights.value,sky=window.CityStreets;
   fleet.lamps.value=light?Math.min(1.35,light.y*1.14+.58*light.x+(sky?.weather?.precipitation||0)*.9+
    (sky?.weather?.dark||0)*.44+(sky?.fog||0)*.8):0;
   clip.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   for(const batch of fleet.batches)batch.count=0;
   for(let i=0;i<net.cars.length;i++){
    const car=net.cars[i];
    if((car.x-eye.x)**2+(car.z-eye.z)**2>range*range)continue;
    bounds.center.set(car.x,y+1,car.z);
    if(clip.intersectsSphere(bounds))fleet.draw(car,y);
   }
   fleet.finish();
  };
 }
 window.CityTraffic=Object.freeze({create,signalMaterial,mount});
})();
