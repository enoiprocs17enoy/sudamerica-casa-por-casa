/* One local driving simulation for the city's actual road graph.
   WorldVehicles supplies the models independently of the lane rules. */
(()=>{
 'use strict';
 const leftHand=new Set(('AG AI AU BB BD BM BN BS BT BW CK CY DM FJ FK GB GD GG GY HK ID IE IM IN IO JE JM JP KE KI KN KY LC LK LS MO MS MT MU MV MW MY MZ NA NF NP NR NU NZ PG PK PN SB SC SG SH SR SZ TC TH TK TL TO TT TV TZ UG VC VG VI WS ZA ZM ZW CX CC').split(' '));
 const DX=[1,0,-1,0],DZ=[0,1,0,-1];
 const capacity=72,extra=96,range=285,margin=385,parkingLimit=12;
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
     links:[null,null,null,null],owner:null,signal:false,cycle:(c+3*r)&3,walkUntil:0};
    column.set(r,node);
   }
   return node;
  }
  const outskirts=[],tiles=new Map();
  let lanes=0;
  function connect(a,b,d,key){
   lanes++;
   const dx=DX[d],dz=DZ[d],vertical=!!dz;
   const width=vertical?a.w:a.h,offset=sign*width/4;
   // Stop behind the painted line. Start steering only at the zebra.
   const start=(vertical?a.h:a.w)*.5+1.9;
   const end=(b.x-a.x)*dx+(b.z-a.z)*dz-(vertical?b.h:b.w)*.5-1.9;
   const lane=a.links[d]={to:b,d,dx,dz,x:a.x-dz*offset,z:a.z+dx*offset,start,end,
    seed:mix(key+d+863),tail:null,nextSpawn:0,limit:width>10?10.6:width>8?8.7:7.3,busy:false};
   // Shuffle candidates inside each neighbourhood before interleaving tiles.
   if(lane.seed%3===0){
    const tile=Math.floor((a.x+b.x)/(2*grid.stepX))*65536+Math.floor((a.z+b.z)/(4*grid.stepZ));
    let list=tiles.get(tile);
    if(!list)tiles.set(tile,list=[]);
    const i=mix(lane.seed)%(list.length+1);
    list.push(list[i]||lane);list[i]=lane;
   }
  }
  for(const {vertical,c,r} of edges){
   const a=junction(c-(vertical?0:1),r-(vertical?1:0)),b=junction(c,r);
   const key=Math.imul(c,73856093)^Math.imul(r,19349663);
   const d=vertical?1:0;
   connect(a,b,d,key);connect(b,a,d+2,key);
  }
  // The first pass covers sparse streets too, independent of construction order.
  const order=Array.from(tiles.values()).sort((a,b)=>a[0].seed-b[0].seed);
  for(let i=0,more=true;more;i++){
   more=false;
   for(const tile of order)if(i<tile.length){outskirts.push(tile[i]);more=true}
  }
  tiles.clear();order.length=0;
  const cars=[],parked=[],phase={value:{x:0,y:2}},axes=['x','y','z','w'];
  const horizontal={value:{x:0,y:0,z:0,w:0}},vertical={value:{x:2,y:2,z:2,w:2}};
  let clock=0,refreshAt=0,lastX=Infinity,lastZ=Infinity,serial=0,lastSpan=0,lastQuota=0;
  let demand=1,pace=1,previousDemand=1,lastMinute=-1,spaces=0;
  function conditions(minute,rain=0,snow=0){
   pace=1-.18*clamp(rain,0,1)-.14*clamp(snow,0,1);
   if(minute===lastMinute||!Number.isFinite(minute))return;
   lastMinute=minute;
   const hour=minute/60;
   const daylight=clamp(Math.min((hour-5)/2,(24-hour)/4),0,1);
   const rush=clamp(2-Math.min(Math.abs(hour-8),Math.abs(hour-18)),0,1);
   demand=.44+.40*daylight+.16*rush;
  }
  function shop(c,r){
   const east=columns.get(c-1)?.get(r)?.links[0],west=columns.get(c)?.get(r)?.links[2];
   if(east&&west)east.busy=west.busy=true;
  }
  function park(x,z,side){
   const node=columns.get(Math.floor(x/grid.stepX))?.get(Math.floor(z/grid.stepZ));
   if(!node)return;
   spaces++;
   (node.spaces??=[]).push({x,z,dx:side*sign,dz:0,parked:true,id:1000000+spaces});
  }
  // An approaching resident closes the junction to new reservations. Let
  // committed turns and their rear bumpers pass before allowing the walk.
  function walk(from,to){
   const c=Math.floor((from.x+to.x)*.5/grid.stepX),r=Math.floor((from.z+to.z)*.5/grid.stepZ);
   const node=columns.get(c)?.get(r);
   if(!node)return true;
   node.walkUntil=clock+.38;
   if(node.owner)return false;
   for(const lane of node.links)if(lane?.tail&&lane.tail.s<lane.start+2.7)return false;
   return true;
  }
  function choose(car){
   const lane=car.lane,links=lane.to.links,d=lane.d;
   car.seed=mix(car.seed+1);
   const straight=links[d],right=links[(d+1)&3],left=links[(d+3)&3];
   if(straight&&(!(left||right)||car.seed%100<(straight.busy?77:right?.busy||left?.busy?39:59)))return straight;
   if(right&&left&&right.busy!==left.busy&&car.seed%4!==0)return right.busy?right:left;
   return (car.seed&128?right:left)||right||left;
  }
  function join(car,lane,s){
   car.lane=lane;car.s=s;car.ahead=lane.tail;car.behind=null;
   if(car.ahead)car.ahead.behind=car;
   lane.tail=car;
   car.next=choose(car);car.crossing=false;
   car.cruise=lane.limit*(.82+.17*(car.seed%101)/100);
   car.spacing=5.75+(car.seed%81)*.012;
   car.turn=car.next.d===lane.d?0:(car.next.d-lane.d+4)%4===1?-1:1;
   car.blink=0;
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
   // Keep the same object layout through zoom, sorting and the first turn.
   const car={id:++serial,seed:mix(lane.seed+serial),speed:(nearStop?3:4)*pace,braking:false,
    simple:false,medium:false,focusDist:0,u:0,ax:0,az:0,bx:0,bz:0,mx:0,mz:0};
   join(car,lane,s);cars.push(car);
  }
  function populate(x,z,span,quota,clip,bounds){
   const reset=(x-lastX)**2+(z-lastZ)**2>range*range;
   lastX=x;lastZ=z;refreshAt=clock+2;lastSpan=span;lastQuota=quota;
   // Traffic drains progressively at dusk. Budget cuts still apply immediately.
   if(reset)previousDemand=demand;
   const filling=previousDemand<demand;
   previousDemand=clamp(demand,previousDemand-.09,previousDemand+.09);
   const limit=Math.round(Math.min(capacity,lanes)*previousDemand);
   quota=Math.round(quota*previousDemand);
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
   parked.length=0;
   for(let i=0;i<=cols*2;i++){
    const c=cx+(i%2?(i+1)/2:-i/2);
    const column=columns.get(c);if(!column)continue;
    for(let j=0;j<=rows*2;j++){
     const r=cz+(j%2?(j+1)/2:-j/2);
     const node=column.get(r);if(!node)continue;
     if(node.spaces&&parked.length<parkingLimit){
      for(const bay of node.spaces){
       if((bay.x-x)**2+(bay.z-z)**2<220*220)parked.push(bay);
       if(parked.length===parkingLimit)break;
      }
     }
     if(local>=limit||cars.length>=limit+quota)continue;
     for(const lane of node.links){
      if(local>=limit||cars.length>=limit+quota)break;
      if(!lane||lane.tail||clock<lane.nextSpawn)continue;
      const seed=lane.seed;
      const nearStop=lane.to.signal&&lane.d%2===0;
      const s=nearStop?lane.end-5-seed%18:lane.start+(.09+.79*(seed%997)/997)*(lane.end-lane.start);
      const px=lane.x+s*lane.dx-x,pz=lane.z+s*lane.dz-z;
      const dist=px*px+pz*pz;
      if(dist>margin*margin)continue;
      if(!reset&&!filling&&(dist<(range+12)**2||px*lane.dx+pz*lane.dz>=0))continue;
      if(reset&&!lane.busy&&!nearStop&&seed%4===0)continue;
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
   return !lane.to.signal||(lane.d&1?vertical:horizontal).value[axes[lane.to.cycle]]===2;
  }
  function move(car,dt){
   const lane=car.lane,node=lane.to,next=car.next;
   let speed=car.cruise*pace,space=Infinity;
   car.blink=car.turn&&(car.crossing||lane.end-car.s<21)&&(clock*1.52+car.id*.27)%1<.52?car.turn:0;
   if(!car.crossing){
    if(car.ahead){
     space=Math.max(0,car.ahead.s-car.s-car.spacing);
     const headway=car.speed*(.75+(1-pace));
     if(space<headway+6)speed=Math.min(speed,Math.max(0,car.ahead.speed+(space-headway)*.7));
    }
    // Even at 10.6 m/s the longest stopping approach is under 25 m.
    // Skip reservation and turn-speed calculations along the open street.
    const before=lane.end-car.s;
    if(before<25&&node.owner!==car){
     const stop=before-3;
     // Reserve one crossing at a time, including the space to clear it.
     if(!car.ahead&&!node.owner&&clock>=node.walkUntil&&stop<2+car.speed*car.speed/6&&green(lane)&&
        (!next.tail||next.tail.s>next.start+car.spacing+1)){
      node.owner=car;
     }else space=Math.min(space,Math.max(0,stop));
    }
    if(car.turn&&before<20){
     const bend=car.bend*pace;
     speed=Math.min(speed,Math.sqrt(bend*bend+6*before));
    }
   }else speed=car.bend*pace;
   if(space<21)speed=Math.min(speed,Math.sqrt(6*space));
   car.braking=speed<car.speed-.18||space<.35;
   // Ease the last part of acceleration, keep a hard stop at the line.
   const delta=speed-car.speed;
   if(delta<0)car.speed=Math.max(speed,car.speed-4.2*dt);
   else if(delta>0)car.speed=delta<.01?speed:car.speed+Math.min(2.5*pace,delta*1.6)*dt;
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
   for(let i=0;i<4;i++){
    const half=12+i,t=(clock+i*7)%(half*2),key=axes[i];
    vertical.value[key]=t<half-3.5?2:t<half-2?1:0;
    horizontal.value[key]=t<half?0:t<2*half-3.5?2:t<2*half-2?1:0;
   }
   phase.value.x=horizontal.value.x;phase.value.y=vertical.value.x;
   if(clock>=refreshAt||span!==lastSpan||quota!==lastQuota||Math.abs(x-lastX)>40||Math.abs(z-lastZ)>40)
    populate(x,z,span,quota,clip,bounds);
   for(let i=0;i<cars.length;i++)move(cars[i],dt);
  }
  return {cars,parked,phase,horizontal,vertical,tick,conditions,sign,walk,park,shop,
   signal(c,r){const node=columns.get(c).get(r);node.signal=true;return node.cycle}
  };
 }
 function signalMaterial(T,net){
  const mat=new T.MeshLambertMaterial();
  mat.onBeforeCompile=shader=>{
   shader.uniforms.mcH=net.horizontal;shader.uniforms.mcV=net.vertical;
   shader.vertexShader='uniform vec4 mcH,mcV;\n'+shader.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    vec4 phases=instanceColor.x>.5?mcV:mcH;
    float g=instanceColor.z;
    float phase=g<.5?phases.x:g<1.5?phases.y:g<2.5?phases.z:phases.w;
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
  const fleet=WorldVehicles.build(T,city,capacity+extra+parkingLimit);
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
    const weather=window.CityStreets?.weather;
    net.conditions(window.CityLight?.trafficMinute,weather?.precipitation,weather?.snow);
    net.tick(clamp(elapsed*.001,0,.1),focus.x,focus.z,span,span?(limited?56:extra):0,clip,buffer);
    previous=now;lastLimited=limited;
   }
   const light=window.CityLight?.weights.value,sky=window.CityStreets;
   fleet.lamps.value=light?Math.min(1.35,light.y*1.14+.58*light.x+(sky?.weather?.precipitation||0)*.9+
    (sky?.weather?.dark||0)*.44+(sky?.fog||0)*.8):0;
   for(const batch of fleet.all)batch.count=0;
   const moving=net.cars.length,visibleBays=wide?0:net.parked.length;
   for(let i=0;i<moving+visibleBays;i++){
    const car=i<moving?net.cars[i]:net.parked[i-moving];
    bounds.center.set(car.x,y+1,car.z);
    if(!clip.intersectsSphere(bounds))continue;
    const d2=bounds.center.distanceToSquared(eye);
    // Hysteresis prevents flicker near a model change. Keep small roofs
    // readable as they approach pixel size, within the lane's width.
    car.simple=d2>(car.simple?170*170:200*200);
    car.medium=d2>(car.medium?78*78:94*94);
    fleet.draw(car,car.parked?y+.006:y,car.simple?clamp(.96+d2*.00000042,1,1.36):0,car.medium);
   }
   fleet.finish();
  };
  root.streetTraffic.walk=(from,to)=>previous===null||net.walk(from,to);
 }
 window.CityTraffic=Object.freeze({create,signalMaterial,mount});
})();
