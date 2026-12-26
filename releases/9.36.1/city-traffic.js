/* One local driving simulation for the city's actual road graph.
   WorldVehicles supplies the models independently of the lane rules. */
(()=>{
 'use strict';
 const leftHand=new Set(('AG AI AU BB BD BM BN BS BT BW CK CY DM FJ FK GB GD GG GY HK ID IE IM IN IO JE JM JP KE KI KN KY LC LK LS MO MS MT MU MV MW MY MZ NA NF NP NR NU NZ PG PK PN SB SC SG SH SR SZ TC TH TK TL TO TT TV TZ UG VC VG VI WS ZA ZM ZW CX CC').split(' '));
 const DX=[1,0,-1,0],DZ=[0,1,0,-1];
 const capacity=72,extra=96,range=285,margin=385,gap=6.6;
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
  const outskirts=[];
  let lanes=0;
  function connect(a,b,d,key){
   lanes++;
   const dx=DX[d],dz=DZ[d],vertical=!!dz;
   const offset=sign*(vertical?a.w:a.h)/4;
   // Stop behind the painted line. Start steering only at the zebra.
   const start=(vertical?a.h:a.w)*.5+1.9;
   const end=(b.x-a.x)*dx+(b.z-a.z)*dz-(vertical?b.h:b.w)*.5-1.9;
   const lane=a.links[d]={to:b,d,dx,dz,x:a.x-dz*offset,z:a.z+dx*offset,start,end,
    seed:mix(key+d+863),tail:null,nextSpawn:0,limit:(vertical?a.w:a.h)>10?10.6:8.2};
   // Sparse, deterministic candidates from actual streets. Shuffle on
   // insertion so the first blocks built never monopolise the panorama.
   if(lane.seed%3===0){
    const i=mix(lane.seed)%(outskirts.length+1);
    outskirts.push(outskirts[i]||lane);outskirts[i]=lane;
   }
  }
  for(const {vertical,c,r} of edges){
   const a=junction(c-(vertical?0:1),r-(vertical?1:0)),b=junction(c,r);
   const key=Math.imul(c,73856093)^Math.imul(r,19349663);
   const d=vertical?1:0;
   connect(a,b,d,key);connect(b,a,d+2,key);
  }
  const limit=Math.min(capacity,lanes),cars=[],phase={value:{x:0,y:2}};
  let clock=0,refreshAt=0,lastX=Infinity,lastZ=Infinity,serial=0,lastSpan=0,lastQuota=0;
  function choose(car){
   const lane=car.lane,links=lane.to.links,d=lane.d;
   car.seed=mix(car.seed+1);
   const straight=links[d],right=links[(d+1)&3],left=links[(d+3)&3];
   if(straight&&(!(left||right)||car.seed%100<59))return straight;
   return (car.seed&128?right:left)||right||left;
  }
  function join(car,lane,s){
   car.lane=lane;car.s=s;car.ahead=lane.tail;car.behind=null;
   if(car.ahead)car.ahead.behind=car;
   lane.tail=car;
   car.next=choose(car);car.crossing=false;
   car.cruise=lane.limit*(.82+.17*(car.seed%101)/100);
   const inside=((car.next.d-lane.d+4)%4===1)===(sign>0);
   car.bend=car.next.d===lane.d?car.cruise:inside?3.1:5.2;
   car.x=lane.x+s*lane.dx;car.z=lane.z+s*lane.dz;
   car.dx=lane.dx;car.dz=lane.dz;
  }
  // Lane-local links avoid rescanning the entire fleet for each vehicle
  // retired during a rapid pinch, or when the rendering budget drops.
  function leave(car){
   const {lane,ahead,behind}=car;
   if(lane.to.owner===car)lane.to.owner=null;
   if(ahead)ahead.behind=behind;
   if(behind)behind.ahead=ahead;
   else lane.tail=ahead;
  }
  function remove(i){
   const car=cars[i];
   leave(car);
   if(!car.lane.tail)car.lane.nextSpawn=clock;
   cars[i]=cars[cars.length-1];cars.pop();
  }
  function spawn(lane,s,nearStop){
   lane.nextSpawn=clock+10+(lane.seed%7);
   const car={id:++serial,seed:mix(lane.seed+serial),speed:nearStop?3:4,braking:false};
   join(car,lane,s);cars.push(car);
  }
  function populate(x,z,span,quota,clip,bounds){
   const reset=(x-lastX)**2+(z-lastZ)**2>range*range;
   lastX=x;lastZ=z;refreshAt=clock+2;lastSpan=span;lastQuota=quota;
   let local=0,outer=0;
   for(let i=cars.length-1;i>=0;i--){
    const car=cars[i],d=(car.x-x)**2+(car.z-z)**2;
    if(d<=margin*margin)local++;
    else if(d>span*span)remove(i);
    else outer++;
   }
   // On a budget change keep cars closest to the point being inspected.
   // The list is bounded, and normal frames never sort or allocate here.
   const keep=Math.min(limit+quota,local+Math.min(outer,quota));
   if(cars.length>keep){
    for(const car of cars)car.focusDist=(car.x-x)**2+(car.z-z)**2;
    cars.sort((a,b)=>a.focusDist-b.focusDist);
    while(cars.length>keep)remove(cars.length-1);
    local=Math.min(local,keep);outer=keep-local;
   }
   // Look up only the blocks surrounding the focus. Once running, seed
   // new local traffic at the perimeter.
   const cx=Math.floor(x/grid.stepX),cz=Math.floor(z/grid.stepZ);
   const cols=Math.ceil(margin/grid.stepX)+1,rows=Math.ceil(margin/grid.stepZ)+1;
   // Start at the centre so a full pool never empties the eastern streets.
   nearby:for(let i=0;i<=cols*2;i++){
    const c=cx+(i%2?(i+1)/2:-i/2);
    const column=columns.get(c);if(!column)continue;
    for(let j=0;j<=rows*2;j++){
     const r=cz+(j%2?(j+1)/2:-j/2);
     const node=column.get(r);if(!node)continue;
     for(const lane of node.links){
      if(local>=limit||cars.length>=limit+quota)break nearby;
      if(!lane||lane.tail||clock<lane.nextSpawn)continue;
      const seed=lane.seed;
      const nearStop=lane.to.signal&&lane.d%2===0;
      const s=nearStop?lane.end-5-seed%18:lane.start+(.09+.79*(seed%997)/997)*(lane.end-lane.start);
      const px=lane.x+s*lane.dx-x,pz=lane.z+s*lane.dz-z;
      const dist=px*px+pz*pz;
      if(dist>margin*margin||(!reset&&dist<(range+12)**2))continue;
      if(!reset&&px*lane.dx+pz*lane.dz>=0)continue;
      if(reset&&!nearStop&&seed%4===0)continue;
      spawn(lane,s,nearStop);local++;
     }
    }
   }
   // Cars cross the two zones in either direction without changing
   // driver, lane, signal reservation or paint. No second simulation.
   if(!span||outer>=quota)return;
   for(const lane of outskirts){
    if(cars.length>=limit+quota||outer>=quota)break;
    if(lane.tail||clock<lane.nextSpawn)continue;
    const s=lane.start+(.15+.65*(lane.seed%997)/997)*(lane.end-lane.start);
    const px=lane.x+s*lane.dx,pz=lane.z+s*lane.dz;
    const d=(px-x)**2+(pz-z)**2;
    if(d<=margin*margin||d>span*span)continue;
    if(clip){
     bounds.center.set(px,1,pz);
     if(!clip.intersectsSphere(bounds))continue;
    }
    spawn(lane,s,false);outer++;
   }
  }
  function green(lane){
   return !lane.to.signal||(lane.d&1?phase.value.y:phase.value.x)===2;
  }
  function move(car,dt){
   const lane=car.lane,node=lane.to,next=car.next;
   let speed=car.cruise,space=Infinity;
   if(!car.crossing){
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
    leave(car);
    join(car,next,next.start+(u-1)*2*Math.sqrt(ex*ex+ez*ez));return;
   }
   car.x=car.ax+u*(2*dx+u*(ex-dx));car.z=car.az+u*(2*dz+u*(ez-dz));
   const fx=dx+(ex-dx)*u,fz=dz+(ez-dz)*u,inv=1/Math.sqrt(fx*fx+fz*fz);
   car.dx=fx*inv;car.dz=fz*inv;
  }
  function tick(dt,x,z,span=0,quota=0,clip,bounds){
   clock+=dt;
   // Both approaches get an amber interval and a clearance interval.
   const t=clock%24;
   phase.value.y=t<8.5?2:t<10?1:0;
   phase.value.x=t<12?0:t<20.5?2:t<22?1:0;
   if(clock>=refreshAt||span!==lastSpan||quota!==lastQuota||Math.abs(x-lastX)>40||Math.abs(z-lastZ)>40)
    populate(x,z,span,quota,clip,bounds);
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
  const fleet=WorldVehicles.build(T,city,capacity+extra);
  for(const batch of fleet.all)root.add(batch.mesh);
  const clip=new T.Frustum(),pv=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),4);
  const buffer=new T.Sphere(new T.Vector3(),115);
  const view=new T.Matrix4(),projection=new T.Matrix4();
  let previous=null,lastDraw=null,lastLimited=false;
  root.streetTraffic=now=>{
   // Beyond this point a car projects to roughly one pixel on a phone.
   if(distance>3200||!v4.motion||still.matches){
    if(previous!==null)for(const batch of fleet.all){batch.mesh.visible=false;batch.mesh.count=0}
    previous=lastDraw=null;return;
   }
   const eye=camera.position,wide=distance>420;
   const limited=!!root.panorama?.limited;
   const interval=wide?(limited?65:46):0;
   const elapsed=previous===null?0:now-previous;
   // Refresh the frustum on every camera change, even between traffic ticks.
   const advance=previous===null||limited!==lastLimited||elapsed>=interval||elapsed<0;
   if(!advance&&lastDraw.equals(camera.matrixWorldInverse)&&projection.equals(camera.projectionMatrix))return;
   lastDraw=view.copy(camera.matrixWorldInverse);projection.copy(camera.projectionMatrix);
   clip.setFromProjectionMatrix(pv.multiplyMatrices(projection,lastDraw));
   if(advance){
    // The point under the camera target stays fixed during a pinch or orbit.
    const focus=typeof target==='undefined'?eye:target;
    const span=distance<185?0:distance<490?850:distance<980?1550:2650;
    net.tick(clamp(elapsed*.001,0,.1),focus.x,focus.z,span,span?(limited?56:extra):0,clip,buffer);
    previous=now;lastLimited=limited;
   }
   const light=window.CityLight?.weights.value,sky=window.CityStreets;
   fleet.lamps.value=light?Math.min(1.35,light.y*1.14+.58*light.x+(sky?.weather?.precipitation||0)*.9+
    (sky?.weather?.dark||0)*.44+(sky?.fog||0)*.8):0;
   for(const batch of fleet.all)batch.count=0;
   for(let i=0;i<net.cars.length;i++){
    const car=net.cars[i];
    bounds.center.set(car.x,y+1,car.z);
    if(!clip.intersectsSphere(bounds))continue;
    const d2=bounds.center.distanceToSquared(eye);
    // Hysteresis prevents flicker near a model change. Keep small roofs
    // readable as they approach pixel size, within the lane's width.
    car.simple=d2>(car.simple?170*170:200*200);
    fleet.draw(car,y,car.simple?clamp(.96+d2*.00000042,1,1.36):0);
   }
   fleet.finish();
  };
 }
 window.CityTraffic=Object.freeze({create,signalMaterial,mount});
})();
