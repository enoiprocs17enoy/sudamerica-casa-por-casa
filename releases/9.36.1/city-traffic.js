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
 function create(edges,grid,code,city={countryCode:code}){
  const role=window.WorldVehicles?.selector(city)||(()=> 'car');
  const sign=leftHand.has(code)?-1:1,columns=new Map();
  function junction(c,r){
   let column=columns.get(c);
   if(!column)columns.set(c,column=new Map());
   let node=column.get(r);
   if(!node){
    node={x:grid.x(c),z:grid.z(r),w:grid.width('x',c),h:grid.width('z',r),
     links:[null,null,null,null],incoming:[],owner:null,parallel:null,signal:false,cycle:(2*c+3*r)&3,walkUntil:0};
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
   const lane=a.links[d]={width,head:null,from:a,to:b,d,dx,dz,x:a.x-dz*offset,z:a.z+dx*offset,start,end,
    seed:mix(key+d+863),tail:null,nextSpawn:0,limit:width>10?10.6:width>8?8.7:7.3,busy:false,passing:null,saved:null};
   b.incoming.push(lane);
   // Shuffle candidates inside each neighbourhood before interleaving tiles.
   if(lane.seed%3===0){
    lane.farS=start+(.15+.65*(lane.seed%997)/997)*(end-start);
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
  const cars=[],pool=[],parked=[],phase={value:{x:0,y:2}},axes=['x','y','z','w'];
  const horizontal={value:{x:0,y:0,z:0,w:0}},vertical={value:{x:2,y:2,z:2,w:2}};
  let clock=0,refreshAt=0,lastX=Infinity,lastZ=Infinity,serial=0,lastSpan=0,lastQuota=0;
  let demand=1,pace=1,previousDemand=1,lastMinute=-1,spaces=0;
  let holiday=false,open=true,deliveries=false,occupancy=1;
  function conditions(minute,rain=0,snow=0,restDay=false){
   pace=1-.18*clamp(rain,0,1)-.14*clamp(snow,0,1);
   if((minute===lastMinute&&holiday===restDay)||!Number.isFinite(minute))return;
   holiday=restDay;
   lastMinute=minute;
   const hour=minute/60;
   open=hour>=8&&hour<20;
   deliveries=!holiday&&hour>=5&&hour<9;
   // Residential bays empty during the morning commute and fill at dusk.
   occupancy=.46+.52*clamp(Math.max((9-hour)/3,(hour-16)/4),0,1)+(holiday?.1:0);
   const daylight=clamp(Math.min((hour-5)/2,(24-hour)/4),0,1);
   const rush=clamp(2-Math.min(Math.abs(hour-8),Math.abs(hour-18)),0,1);
   const leisure=clamp(1-Math.abs(hour-15)/5,0,1);
   demand=holiday?.40+.28*daylight+.22*leisure:.44+.40*daylight+.16*rush;
  }
  function shop(c,r,x,z){
   const east=columns.get(c-1)?.get(r)?.links[0],west=columns.get(c)?.get(r)?.links[2];
   if(!east||!west)return;
   east.busy=west.busy=true;
   if(!Number.isFinite(x)||!Number.isFinite(z))return;
   const lane=(z-east.to.z)*sign>0?east:west;
   const slot=(x-lane.x)*lane.dx;
   if(slot>lane.start+16&&slot<lane.end-18)lane.shopAt=slot;
  }
  function landmark(c,r){
   for(const node of [columns.get(c)?.get(r),columns.get(c-1)?.get(r-1)]){
    if(node)for(const lane of node.incoming)lane.poi=true;
   }
  }
  // Both ends are empty, marked spaces on the same side of one service road.
  // Never send a vehicle across the pavement to a disconnected street.
  function park(x,z,side,end=x,roadZ=z){
   const node=columns.get(Math.floor(x/grid.stepX))?.get(Math.floor(z/grid.stepZ));
   if(!node)return;
   spaces++;
   const dir=side*sign,from=dir>0?Math.min(x,end):Math.max(x,end);
   const bay={x:from,z,size:4.24,dx:dir,dz:0,parked:true,id:1000000+spaces,
    from,curb:z,dir,load:(mix(spaces+1023)%100)/100,length:Math.abs(end-x),roadZ,depart:6+mix(spaces)%65,travel:0};
   (node.spaces??=[]).push(bay);return bay;
  }
  function manoeuvre(car){
   if(!car.length||car.done)return;
   if(car.arrival===undefined)car.arrival=clock;
   if(clock<car.arrival+car.depart)return;
   const duration=car.length/3+3,t=clamp((clock-car.arrival-car.depart)/duration,0,1);
   const along=car.length*t*t*(3-2*t);
   const side=Math.min(along,car.length-along),r=clamp(side/11,0,1);
   const offset=car.roadZ-car.curb;
   const slope=(along<car.length/2?1:-1)*offset*6*r*(1-r)/11;
   car.x=car.from+car.dir*along;car.z=car.curb+offset*r*r*(3-2*r);
   car.dx=car.dir/Math.sqrt(1+slope*slope);car.dz=slope*Math.abs(car.dx);
   car.travel=along;car.done=car.parked=t===1;car.braking=t>.77&&t<1;
   car.blink=!car.done&&r<1&&clock%1<.5?(t<.5?sign:-sign):0;
  }
  // An approaching resident closes the junction to new reservations. Let
  // committed turns and their rear bumpers pass before allowing the walk.
  function walk(from,to,walker){
   const c=Math.floor((from.x+to.x)*.5/grid.stepX),r=Math.floor((from.z+to.z)*.5/grid.stepZ);
   const node=columns.get(c)?.get(r);
   if(!node)return true;
   // Gather a small group, then leave a gap for vehicles. A resident
   // already on the crossing keeps priority until reaching the pavement.
   if(walker&&!walker.inRoad){
    if(node.batchEnd===undefined||clock>node.walkUntil+2.2){
     node.batchEnd=clock+.65;node.admitted=0;
    }
    if(node.admitted>=4||node.admitted&&clock>node.batchEnd)return false;
    node.walkUntil=clock+.38;
    if(!node.admitted&&clock<node.batchEnd)return false;
   }
   node.walkUntil=clock+.38;
   if(node.owner)return false;
   for(const lane of node.links)if(lane?.tail&&lane.tail.s<lane.start+2.7)return false;
   if(walker&&!walker.inRoad){
    if(!node.admitted)node.batchEnd=clock+.85;
    node.admitted++;
   }
   return true;
  }
  // A minibus follows a closed, directed block circuit. Missing edges
  // disqualify a route instead of allowing an arbitrary U-turn.
  function loop(lane){
   if(lane.circuit!==undefined)return lane.circuit;
   for(const [w,h] of [[3,2],[2,2],[2,1],[1,1]])for(const step of [sign,-sign]){
    const path=[];
    let at=lane;
    for(let side=0;side<4&&at;side++){
     for(let k=side%2?h:w;k&&at;k--){
      path.push(at);
      at=at.to.links[(at.d+(k===1?step:0))&3];
     }
    }
    if(at===lane)return lane.circuit=path;
   }
   return lane.circuit=null;
  }
  function choose(car){
   const lane=car.lane,links=lane.to.links,d=lane.d;
   car.seed=mix(car.seed+1);
   if(car.route)return car.route[(car.route.indexOf(lane)+1)%car.route.length];
   const straight=links[d],right=links[(d+1)&3],left=links[(d+3)&3];
   if((car.seed%100)<(holiday?67:38)){
    if(straight?.poi)return straight;
    if(right?.poi)return right;
    if(left?.poi)return left;
   }
   const shopping=open||deliveries&&car.kind==='van';
   if(straight&&(!(left||right)||car.seed%100<(!shopping?59:straight.busy?83:right?.busy||left?.busy?32:59)))return straight;
   if(shopping&&right&&left&&right.busy!==left.busy&&car.seed%4!==0)return right.busy?right:left;
   return (car.seed&128?right:left)||right||left;
  }
  function planTurn(car,lane){
   car.turn=car.next.d===lane.d?0:(car.next.d-lane.d+4)%4===1?-1:1;
   const inside=((car.next.d-lane.d+4)%4===1)===(sign>0);
   car.bend=car.next.d===lane.d?car.cruise:(inside?3.1:5.2)*(.55+.45*car.driver);
  }
  function join(car,lane,s){
   if(lane.saved){lane.saved.lane=null;lane.saved=null}
   car.lane=lane;car.s=s;car.ahead=lane.tail;car.behind=null;
   if(car.ahead)car.ahead.behind=car;else lane.head=car;
   lane.tail=car;
   car.next=choose(car);car.crossing=car.diverted=false;
   car.cruise=lane.limit*car.driver;
   const kind=car.kind;
   car.reaction=car.waiting=car.dwell=0;
   const service=kind==='bus'&&!(lane.d&1)||kind==='taxi'&&(open&&lane.busy||lane.poi)||
    kind==='van'&&lane.busy&&(deliveries||open&&car.seed%3===0)&&
    (lane.shopAt||!lane.to.links[lane.d^2]?.shopAt);
   car.slot=kind==='van'&&lane.shopAt||lane.start+(lane.end-lane.start)*.53;
   car.stopAt=service?car.slot:0;
   car.edge=kind==='bike'?Math.min(1.3,lane.width/4-.52):kind==='scooter'?.28:0;
   car.curb=clamp(lane.width/4-1.17,0,.92);
   car.offset=car.blink=0;
   planTurn(car,lane);
   car.x=lane.x+s*lane.dx;car.z=lane.z+s*lane.dz;
   car.dx=lane.dx;car.dz=lane.dz;
  }
  // Lane-local links avoid rescanning the entire fleet for each vehicle
  // retired during a rapid pinch, or when the rendering budget drops.
  function leave(car){
   const {lane,ahead,behind}=car;
   const node=lane.to;
   if(lane.passing===car||lane.passing?.ahead===car)lane.passing=null;
   if(node.owner===car){node.owner=node.parallel;node.parallel=null}
   else if(node.parallel===car)node.parallel=null;
   if(lane.head===car)lane.head=behind;
   if(ahead)ahead.behind=behind;
   if(behind)behind.ahead=ahead;
   else lane.tail=ahead;
  }
  // Cache only independent drivers on clear straights. No references
  // to recycled cars, queues or intersection reservations are retained.
  const memory=[];
  let cursor=0;
  function remove(i){
   const car=cars[i],lane=car.lane;
   if(!car.crossing&&!car.ahead&&!car.behind&&car.s>lane.start+6&&car.s<lane.end-26){
    const saved=memory[cursor]??={};
    cursor=(cursor+1)%96;
    if(saved.lane)saved.lane.saved=null;
    saved.lane=lane;lane.saved=saved;saved.until=clock+24;
    saved.id=car.id;saved.s=car.s;saved.seed=car.seed;saved.initial=car.initial;
    saved.kind=car.kind;saved.speed=car.speed;saved.travel=car.travel;
    saved.next=car.next;saved.route=car.route;saved.dwell=car.dwell;saved.stop=car.stopAt;
    saved.offset=car.offset;saved.paint=car.paint;
   }
   leave(car);
   if(!lane.tail)lane.nextSpawn=clock;
   cars[i]=cars[cars.length-1];cars.pop();pool.push(car);
  }
  function spawn(lane,s,nearStop,saved){
   lane.nextSpawn=clock+10+(lane.seed%7);
   const car=pool.pop()||{u:0,ax:0,az:0,bx:0,bz:0,mx:0,mz:0,focusDist:0};
   car.id=saved?saved.id:++serial;car.paint=saved?.paint;
   car.seed=car.initial=saved?saved.initial:mix(lane.seed+serial);
   car.kind=saved?saved.kind:role(serial);
   if(!saved&&deliveries&&car.kind==='car'&&car.seed%6===0)car.kind='van';
   car.route=saved?saved.route:car.kind==='bus'?loop(lane):null;
   if(car.kind==='bus'&&!car.route)car.kind='van';
   const style=(car.initial%101)/100;
   car.driver=car.kind==='bike'?.48:car.kind==='bus'?.79:car.kind==='ambulance'?1:
    car.kind==='scooter'?.97:.82+.17*style;
   car.handle=.667+.055*style;
   car.twoWheels=car.kind==='bike'||car.kind==='scooter';
   car.size=car.twoWheels?2:car.kind==='bus'?4.60:4.24;
   car.delay=.23+.47*(1-style);
   car.accel=car.kind==='scooter'?3:1.9+.9*style;
   car.spacing=5.75+(1-style)*.94;
   car.speed=(nearStop?3:4)*pace;car.travel=0;
   car.braking=car.simple=car.medium=car.queued=false;
   join(car,lane,s);cars.push(car);
   if(saved){
    car.next=saved.next;car.seed=saved.seed;planTurn(car,lane);
    car.speed=saved.speed;car.travel=saved.travel;car.offset=saved.offset;
    car.x-=lane.dz*car.offset*sign;car.z+=lane.dx*car.offset*sign;
    car.dwell=saved.dwell;car.stopAt=saved.stop;
   }
   car.speed=Math.min(car.speed,car.cruise*pace);
   car.prevX=car.x;car.prevZ=car.z;
   if(!saved&&car.stopAt<s+6)car.stopAt=0;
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
    for(const car of cars){
     car.focusDist=(car.x-x)**2+(car.z-z)**2;
     if(clip){
      bounds.center.set(car.x,1,car.z);
      if(!clip.intersectsSphere(bounds))car.focusDist+=span*span;
     }
    }
    cars.sort((a,b)=>a.focusDist-b.focusDist);
    while(cars.length>keep)remove(cars.length-1);
    local=0;
    for(const car of cars)if((car.x-x)**2+(car.z-z)**2<=margin*margin)local++;
    outer=keep-local;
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
       if((bay.x-x)**2+(bay.z-z)**2>=220*220)continue;
       const occupied=bay.load<occupancy;
       if(bay.present===undefined)bay.present=occupied;
       if(bay.parked&&occupied!==bay.present){
        if(clip)bounds.center.set(bay.x,1,bay.z);
        if(!clip||!clip.intersectsSphere(bounds))bay.present=occupied;
       }
       if(bay.present)parked.push(bay);
       if(parked.length===parkingLimit)break;
      }
     }
     if(local>=limit||cars.length>=limit+quota)continue;
     for(const lane of node.links){
      if(local>=limit||cars.length>=limit+quota)break;
      if(!lane||lane.tail||clock<lane.nextSpawn)continue;
      const seed=lane.seed;
      const nearStop=lane.to.signal&&lane.d%2===0;
      const saved=lane.saved?.until>clock?lane.saved:null;
      const s=saved?saved.s:nearStop?lane.end-5-seed%18:lane.start+(.09+.79*(seed%997)/997)*(lane.end-lane.start);
      const px=lane.x+s*lane.dx-x,pz=lane.z+s*lane.dz-z;
      const dist=px*px+pz*pz;
      if(dist>margin*margin)continue;
      if(!saved&&!reset&&!filling&&(dist<(range+12)**2||px*lane.dx+pz*lane.dz>=0))continue;
      if(!saved&&reset&&!lane.poi&&!nearStop&&seed%4===0&&!(lane.busy&&(open||deliveries)))continue;
      // Preserve the inspected street when the driver pool refills.
      if(filling&&!reset&&clip&&dist<120*120){
       bounds.center.set(px+x,1,pz+z);if(clip.intersectsSphere(bounds))continue;
      }
      spawn(lane,s,nearStop,saved);local++;
     }
    }
   }
   // Cars cross the two zones in either direction without changing
   // driver, lane, signal reservation or paint. No second simulation.
   if(!span||outer>=quota)return;
   for(const lane of outskirts){
    if(cars.length>=limit+quota||outer>=quota)break;
    if(lane.tail||clock<lane.nextSpawn)continue;
    const saved=lane.saved?.until>clock?lane.saved:null;
    const s=saved?saved.s:lane.farS;
    const px=lane.x+s*lane.dx,pz=lane.z+s*lane.dz;
    const d=(px-x)**2+(pz-z)**2;
    if(d<=margin*margin||d>span*span)continue;
    if(clip){
     bounds.center.set(px,1,pz);
     if(!clip.intersectsSphere(bounds))continue;
    }
    spawn(lane,s,false,saved);outer++;
   }
  }
  function green(lane){
   return !lane.to.signal||(lane.d&1?vertical:horizontal).value[axes[lane.to.cycle]]===2;
  }
  function mayEnter(car,node,lane){
   if(clock<node.walkUntil||!green(lane))return false;
   // Only two opposing through movements have disjoint swept paths
   // even with the longest vehicle in the narrowest pair of lanes.
   const owner=node.owner;
   if(owner)return !node.parallel&&!owner.turn&&!car.turn&&owner.lane.d===(lane.d^2);
   if(!node.signal&&car.waiting<3.2&&car.kind!=='ambulance'){
    for(const other of node.incoming){
     if(other===lane||!other.head)continue;
     const leader=other.head;
     if((other.width>lane.width||leader.kind==='ambulance')&&other.end-leader.s<5+leader.speed*1.65)return false;
    }
   }
   return true;
  }
  function clearExit(lane,gap){
   return !lane.passing&&(!lane.tail||lane.tail.s>lane.start+gap+1);
  }
  // The passing pair owns the entire half of a wide boulevard. Exchange
  // queue links only after the rear bumper is safely ahead of the leader.
  function completePass(lane,car){
   const leader=car.ahead,third=car.behind;
   lane.head=car;car.ahead=null;car.behind=leader;
   leader.ahead=car;leader.behind=third;
   if(third)third.ahead=leader;else lane.tail=leader;
   lane.passing=null;
  }
  function move(car,dt){
   const lane=car.lane,node=lane.to;
   const before=lane.end-car.s;
   let speed=car.cruise*pace;
   // Most unobserved vehicles cruise alone on a straight road. Integrate
   // those exactly, without any intersection, signal or steering work.
   if(before>26&&car.speed===speed&&!car.ahead&&!car.behind&&!car.stopAt&&
      !car.edge&&!car.offset&&!car.dwell&&!car.blink){
    const step=speed*dt;
    car.s+=step;car.travel+=step;car.x+=lane.dx*step;car.z+=lane.dz*step;
    return;
   }
   let next=car.next,space=Infinity;
   let signal=car.turn&&(car.crossing||before<21)?car.turn:0;
   if(!car.crossing){
    const front=car.ahead;
    if(front&&!front.ahead&&!car.behind&&!lane.passing&&lane.width>=11.4&&pace>.9&&
       !car.stopAt&&lane.from.owner?.next!==lane&&lane.from.parallel?.next!==lane&&
       car.kind!=='bike'&&car.s>lane.start+12&&front.s<lane.end-48&&
       front.s-car.s<17&&(front.kind==='bike'||front.stopAt&&front.dwell>0||car.kind==='ambulance')){
     lane.passing=car;
    }
    if(lane.passing===car){
     signal=sign;
     if(car.s>front.s+7){completePass(lane,car);signal=-sign}
    }else if(lane.passing?.ahead===car){
     signal=-sign;speed=Math.min(speed,2.1);
    }
    if(!lane.passing&&!signal&&car.offset<-.12)signal=-sign;
    if(car.ahead&&!(lane.passing===car&&front.offset-car.offset>=2.4)){
     space=Math.max(0,car.ahead.s-car.s-car.spacing);
     const headway=car.speed*(.75+(1-pace));
     if(space<headway+6)speed=Math.min(speed,Math.max(0,car.ahead.speed+(space-headway)*.7));
    }
    // Even at 10.6 m/s the longest stopping approach is under 25 m.
    // Skip reservation and turn-speed calculations along the open street.
    if(car.stopAt){
     const left=car.stopAt-car.s;
     if(left<.01&&car.speed<.05){
      car.dwell+=dt;
      if(car.dwell>=(car.kind==='bus'?4:car.kind==='van'?5:2.6))car.stopAt=0;
     }
     if(car.stopAt)space=Math.min(space,Math.max(0,left));
    }
    if(before<25&&node.owner!==car&&node.parallel!==car){
     const stop=before-3;
     if(stop<1&&car.speed<.1)car.waiting+=dt;
     // Choose another free street before committing to a blocked exit.
     // Scheduled buses wait for their own route to clear.
     if(!car.ahead&&!car.route&&!car.diverted&&!clearExit(next,car.spacing)&&(before>18||car.waiting>4)){
      for(const exit of node.links){
       if(!exit||exit.d===(lane.d^2)||!clearExit(exit,car.spacing))continue;
       car.next=next=exit;planTurn(car,lane);car.diverted=true;signal=before<21?car.turn:0;break;
      }
     }
     if(!car.ahead&&!lane.passing&&stop<2+car.speed*car.speed/6&&
        clearExit(next,car.spacing)&&mayEnter(car,node,lane)){
      if(node.owner)node.parallel=car;else node.owner=car;
     }else space=Math.min(space,Math.max(0,stop));
    }
    if(car.turn&&before<20){
     const bend=car.bend*pace;
     speed=Math.min(speed,Math.sqrt(bend*bend+6*before));
    }
   }else speed=car.bend*pace;
   car.blink=signal&&(clock*1.52+car.id*.27)%1<.52?signal:0;
   if(space<21)speed=Math.min(speed,Math.sqrt(6*space));
   if(car.speed<.04&&speed<.1)car.queued=true;
   if(car.queued&&speed>.1){
    car.queued=false;car.reaction=car.delay;
   }
   if(car.reaction>0){car.reaction-=dt;speed=0}
   car.braking=speed<car.speed-.18||space<.35||car.reaction>0;
   // Ease the last part of acceleration, keep a hard stop at the line.
   const delta=speed-car.speed;
   if(delta<0)car.speed=Math.max(speed,car.speed-4.2*dt);
   else if(delta>0)car.speed=delta<.01?speed:car.speed+Math.min(car.accel*pace,delta*1.6)*dt;
   const step=Math.min(space,car.speed*dt);
   if(step===space)car.speed=0;
   car.travel+=step;
   let travel=step;
   if(!car.crossing){
    car.s+=step;
    if(car.s<lane.end){
     let side=0;
     if(car.edge)side=car.edge*clamp(Math.min(car.s-lane.start,lane.end-car.s)/9,0,1);
     if(car.stopAt||car.dwell){
      const offset=car.s-car.slot;
      side=car.curb*clamp(1-Math.abs(offset)/10,0,1);
     }
     if(lane.passing===car)side=-1.32;
     else if(lane.passing?.ahead===car)side=1.32;
     else if(car.behind?.kind==='ambulance'&&car.s-car.behind.s<24){
      const room=clamp(Math.min(car.s-lane.start,lane.end-car.s)/12,0,1);
      side=Math.max(side,Math.min(1.3,lane.width/4-1.14)*room);
     }
     if(side||car.offset)side=car.offset+=clamp(side-car.offset,-dt*1.5,dt*1.5);
     car.x=lane.x+lane.dx*car.s-lane.dz*side*sign;
     car.z=lane.z+lane.dz*car.s+lane.dx*side*sign;return;
    }
    car.crossing=true;car.u=0;travel=car.s-lane.end;
    car.ax=lane.x+lane.dx*lane.end;car.az=lane.z+lane.dz*lane.end;
    car.bx=next.x+next.dx*next.start;car.bz=next.z+next.dz*next.start;
    const turn=lane.d!==next.d;
    car.mx=turn?(lane.dx?car.bx:car.ax):(car.ax+car.bx)*.5;
    car.mz=turn?(lane.dz?car.bz:car.az):(car.az+car.bz)*.5;
   }
   // Cubic with control points along both road axes. Longer handles
   // turn later. A straight crossing keeps constant parameter speed.
   const dx=car.mx-car.ax,dz=car.mz-car.az,ex=car.bx-car.mx,ez=car.bz-car.mz;
   const h=car.turn?3*car.handle:2,k=h-2,t=car.u;
   const f=h+t*(6-4*h+3*k*t),g=t*(6-2*h+3*k*t);
   const vx=f*dx+g*ex,vz=f*dz+g*ez;
   const u=car.u+=travel/Math.sqrt(vx*vx+vz*vz);
   if(u>=1){
    leave(car);
    join(car,next,next.start+(u-1)*h*Math.sqrt(ex*ex+ez*ez));return;
   }
   const a=u*(h+u*(3-2*h+k*u)),b=u*u*(3-h+k*u);
   car.x=car.ax+a*dx+b*ex;car.z=car.az+a*dz+b*ez;
   const p=h+u*(6-4*h+3*k*u),q=u*(6-2*h+3*k*u);
   const fx=p*dx+q*ex,fz=p*dz+q*ez,inv=1/Math.sqrt(fx*fx+fz*fz);
   car.dx=fx*inv;car.dz=fz*inv;
  }
  function tick(dt,x,z,span=0,quota=0,clip,bounds){
   clock+=dt;
   // Both approaches get an amber interval and a clearance interval.
   for(let i=0;i<4;i++){
    // At 10 m/s the next 184 m block is half a cycle away. A north-south
    // block measures 92 m, so the southbound wave advances by a quarter.
    const half=18.4,t=(clock+i*9.2)%(half*2),key=axes[i];
    vertical.value[key]=t<half-3.5?2:t<half-2?1:0;
    horizontal.value[key]=t<half?0:t<2*half-3.5?2:t<2*half-2?1:0;
   }
   phase.value.x=horizontal.value.x;phase.value.y=vertical.value.x;
   if(clock>=refreshAt||span!==lastSpan||quota!==lastQuota||Math.abs(x-lastX)>40||Math.abs(z-lastZ)>40)
    populate(x,z,span,quota,clip,bounds);
   for(let i=0;i<cars.length;i++){
    const car=cars[i];car.prevX=car.x;car.prevZ=car.z;move(car,dt);
   }
   for(let i=0;i<parked.length;i++)manoeuvre(parked[i]);
  }
  return {cars,parked,phase,horizontal,vertical,tick,conditions,sign,walk,park,shop,landmark,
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
 // Recycled tyre impressions or small spray ribbons, in a single draw.
 // A fixed ring holds recent tracks even when a car moves out of view.
 function roadMarks(T,root,y){
  const count=96,life=6200;
  const mat=new T.MeshBasicMaterial({transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide});
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,count*2);
  mesh.name='traffic-weather';mesh.raycast=()=>{};mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.visible=false;
  root.add(mesh);
  const buffer=new Float32Array(count*6),time=new Float64Array(count);
  const m=new T.Matrix4();
  let next=0,mode=0;
  function stripe(x,z,dx,dz,side,width,len,lift){
   if(mesh.count>=count*2)return;
   m.set(dz*width,-dx*len,0,x+dz*side, 0,lift,1,y+.017+lift*.5,
    -dx*width,-dz*len,0,z-dx*side, 0,0,0,1);
   mesh.setMatrixAt(mesh.count++,m);
  }
  function begin(snow){
   mesh.count=0;
   const style=snow?1:2;
   if(style!==mode){time.fill(0);mat.color.setHex(snow?0x72829c:0xdbf3ff);mode=style}
  }
  function stamp(car,now){
   if(car.speed<.4)return;
   const narrow=car.kind==='bike'||car.kind==='scooter';
   const {dx,dz}=car,side=narrow?0:.74;
   const rear=narrow?.62:1.28,x=car.x-dx*rear,z=car.z-dz*rear;
   if(mode===1){
    const dist=car.travel-car.markAt;
    if(car.markId===car.id&&dist<.95)return;
    const len=car.markId===car.id&&dist<2.1?dist+.07:1;
    car.markId=car.id;car.markAt=car.travel;
    const i=next*6;
    buffer[i]=x-dx*len*.5;buffer[i+1]=z-dz*len*.5;buffer[i+2]=dx;
    buffer[i+3]=dz;buffer[i+4]=side;buffer[i+5]=len;time[next]=now;
    next=(next+1)%count;
   }else if(car.speed>2){
    const force=Math.min(1,car.speed*.1);
    for(let i=0;i<6;i++){
     const a=i%2?1:-1,t=(now*.0037+i*.37+car.id*.2)%1;
     const back=t*force*1.12;
     stripe(x-dx*back,z-dz*back,dx,dz,a*(side+.06+t*.44*force),.048+.073*t,
      (.19+.29*t)*force,.25*force*(1-t*t));
    }
   }
  }
  function finish(now){
   if(mode===1)for(let k=0;k<count;k++){
    if(!time[k]||now-time[k]>=life)continue;
    const i=k*6,side=buffer[i+4],width=.16*Math.min(1,(life-now+time[k])*.0006);
    stripe(buffer[i],buffer[i+1],buffer[i+2],buffer[i+3],side,width,buffer[i+5],0);
    if(side)stripe(buffer[i],buffer[i+1],buffer[i+2],buffer[i+3],-side,width,buffer[i+5],0);
   }
   mesh.visible=mesh.count>0;
   if(mesh.visible){mesh.instanceMatrix.updateRange.count=mesh.count*16;mesh.instanceMatrix.needsUpdate=true}
  }
  return {mesh,begin,stamp,finish};
 }
 // A single, reusable draw for passengers and couriers. Coordinates are
 // measured along the road and outwards from its centre, on either side.
 function streetPeople(T,root,y,sign){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),64);
  mesh.name='traffic-people';mesh.raycast=()=>{};mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;
  const m=new T.Matrix4(),color=new T.Color();
  mesh.setColorAt(0,color);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  root.add(mesh);
  let road,x,z;
  function box(along,out,h,w,d,height,tint){
   const wx=x+road.dx*along-road.dz*sign*out,wz=z+road.dz*along+road.dx*sign*out;
   m.set(w*road.dx,0,-d*road.dz,wx, 0,height,0,y+h,
    w*road.dz,0,d*road.dx,wz, 0,0,0,1);
   mesh.setMatrixAt(mesh.count,m);mesh.setColorAt(mesh.count++,color.setHex(tint));
  }
  function person(a,b,coat,progress,facing,parcel=false){
   const wave=progress>0&&progress<1?Math.sin(progress*18):0;
   const lift=.05+.035*Math.abs(wave);
   const hair=0x38293a,skin=coat===0xf6a735?0xb6744c:0xedb487;
   for(let i=-1;i<=1;i+=2){
    box(a+i*.11,b+i*.135*wave,lift+.31,.166,.19,.50,0x293d62);
    box(a+i*.11,b+i*.135*wave+facing*.035,lift+.065,.18,.27,.13,0x252232);
    box(a+i*.09*sign,b+facing*.215,lift+1.36,.046,.026,.07,hair);
    box(a+i*.246,b-(parcel?-.16:i*.13*wave),lift+.78,.114,parcel?.36:.18,parcel?.15:.43,coat);
   }
   box(a,b,lift+.83,.41,.32,.6,coat);
   box(a,b,lift+1.36,.43,.42,.45,skin);
   box(a,b,lift+1.58,.46,.45,.17,hair);
   box(a,b-facing*.185,lift+1.43,.45,.11,.21,hair);
   if(coat===0xf6a735)box(a,b-facing*.21,lift+.84,.32,.16,.42,0x2d687e);
   if(parcel){
    box(a,b+.41,lift+.82,.52,.45,.43,0xbb7439);
    box(a,b+.41,lift+.82,.085,.46,.44,0xffd68c);
   }
  }
  function add(car){
   // Reserve enough slots for the complete group before writing.
   if(mesh.count+(car.kind==='bus'?32:15)>64)return;
   road=car.lane;x=road.x+road.dx*car.slot;z=road.z+road.dz*car.slot;
   const curb=road.width/4+.7,door=(car.dwell?car.offset:car.curb)+1.15,time=car.dwell;
   if(car.kind==='bus'){
    box(2.5,curb,.99,.1,.1,2,0x445470);
    box(2.5,curb,2.1,.62,.12,.62,0x1569b9);
    box(2.5,curb,2.12,.4,.14,.26,0xfff8de);
    box(2.5,curb,2.16,.31,.16,.11,0x1569b9);
    for(let i=-1;i<=1;i+=2)box(2.5+i*.12,curb,1.98,.075,.14,.09,0xfff8de);
    for(let i=0;i<2;i++){
     const t=clamp((time-.25-i*1.52)/1.44,0,1);
     if(t<1)person(1.34-(.3+i*1.04)*(1-t),curb+(door-curb)*t,i?0xf6a735:0xb34b86,t,-1);
    }
   }else if(car.kind==='taxi'){
    const pickup=car.seed&1;
    if((!pickup&&!time)||(pickup&&time>=2.2))return;
    const t=clamp(time/2.2,0,1),p=pickup?1-t:t;
    person(-.62+p*1.5,door+(curb-door)*p,0x139180,t,pickup?-1:1);
   }else if(time>0){
    const t=clamp(time/2.5,0,2),p=t<=1?t:2-t;
    person(-1.35+p,door+(curb+1.05-door)*p,0x267ac4,p,t<1?1:-1,t<1);
   }
  }
  function finish(){
   mesh.visible=mesh.count>0;
   if(!mesh.visible)return;
   mesh.instanceMatrix.updateRange.count=mesh.count*16;mesh.instanceMatrix.needsUpdate=true;
   mesh.instanceColor.updateRange.count=mesh.count*3;mesh.instanceColor.needsUpdate=true;
  }
  return {mesh,add,finish};
 }
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 function mount(T,root,net,city,y){
  const fleet=WorldVehicles.build(T,city,capacity+extra+parkingLimit);
  for(const batch of fleet.all)root.add(batch.mesh);
  const clip=new T.Frustum(),pv=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),4);
  const buffer=new T.Sphere(new T.Vector3(),115);
  const view=new T.Matrix4(),projection=new T.Matrix4();
  let previous=null,lastDraw=null,lastLimited=false,marks=null,people=null;
  let lastZoom=0,gestureUntil=0,previousInterval=0;
  let frameAt=0,pressure=0,throttle=false;
  root.streetTraffic=(now,minInterval=0)=>{
   if(root.motionProbe?.trafficOff||distance>3200||!v4.motion||still.matches){
    if(previous!==null)for(const batch of fleet.all){batch.mesh.visible=false;batch.mesh.count=0}
    if(marks)marks.mesh.visible=false;
    if(people)people.mesh.visible=false;
    frameAt=0;previous=lastDraw=null;return;
   }
   const eye=camera.position,wide=distance>420;
   // Compare submitted frames with the requested cadence. Ignore idle
   // caps, single spikes and tab resumes. Recover more slowly than we shed.
   const gap=now-frameAt;
   if(frameAt&&minInterval>0&&minInterval<25&&gap>0&&gap<500){
    pressure=clamp(pressure+(gap>minInterval*1.75?3:-1),0,64);
    if(pressure>=48)throttle=true;
    if(pressure<=6)throttle=false;
   }
   frameAt=now;
   const limited=!!root.panorama?.limited||throttle;
   const current=camera.matrixWorldInverse,old=view.elements,next=current.elements;
   const elapsed=previous===null?0:now-previous;
   // Ignore isolated teleports, including the first frame after a pause.
   if(lastDraw&&elapsed>0&&elapsed<120&&
    (Math.abs(distance-lastZoom)>lastZoom*.045||old[2]*next[2]+old[6]*next[6]+old[10]*next[10]<.999))
    gestureUntil=now+145;
   lastZoom=distance;
   const fast=now<gestureUntil;
   const glide=limited&&root.panorama?.moving;
   const interval=wide?(glide?76:limited?65:46):minInterval>=40?40:glide&&distance>175?42:limited?(distance<85?24:33):fast&&distance>110?33:0;
   const advance=previous===null||limited!==lastLimited||elapsed>=interval||elapsed<0||interval!==previousInterval;
   // Blend the last two poses in the vertex shader. On a stationary camera
   // only uniforms change between steps, with no new instance-buffer upload.
   fleet.lag.value=interval?(advance?1:clamp(1-elapsed/interval,0,1)):0;
   fleet.flash.value=still.matches?0:.5+.5*Math.sin(now*.009);
   if(!advance&&lastDraw.equals(current)&&projection.equals(camera.projectionMatrix))return;
   lastDraw=view.copy(current);projection.copy(camera.projectionMatrix);
   clip.setFromProjectionMatrix(pv.multiplyMatrices(projection,lastDraw));
   const sky=window.CityStreets,weather=sky?.weather;
   if(advance){
    const focus=typeof target==='undefined'?eye:target;
    const span=distance<185?0:distance<490?850:distance<980?1550:2650;
    net.conditions(window.CityLight?.trafficMinute,weather?.precipitation,weather?.snow,window.CityLight?.restDay);
    net.tick(clamp(elapsed*.001,0,.1),focus.x,focus.z,span,span?(limited?56:extra):0,clip,buffer);
    previous=now;lastLimited=limited;previousInterval=interval;
   }
   const light=window.CityLight?.weights.value;
   fleet.lamps.value=light?Math.min(1.48,light.y*1.14+.58*light.x+(weather?.precipitation||0)*.9+
    (weather?.dark||0)*.44+(sky?.fog||0)*1.24):0;
   fleet.gloss.value=.021-.018*(light?.y||0)+.009*(weather?.precipitation||0);
   const snow=weather?.snow>.12;
   const close=distance<145&&!limited&&!fast;
   const decorate=close&&(snow||weather?.precipitation>.35);
   if(people)people.mesh.count=0;
   if(decorate){
    marks??=roadMarks(T,root,y);marks.begin(snow);
   }else if(marks)marks.mesh.visible=false;
   for(const batch of fleet.all)batch.count=0;
   const moving=net.cars.length,visibleBays=wide?0:net.parked.length;
   const pixels=(window.innerHeight||740)*projection.elements[5]*.5;
   const detail=fast?1.26:limited?1.09:1;
   for(let i=0;i<moving+visibleBays;i++){
    const car=i<moving?net.cars[i]:net.parked[i-moving];
    bounds.center.set(car.x,y+1,car.z);
    if(!clip.intersectsSphere(bounds))continue;
    // Project the vehicle into CSS pixels. Hysteresis keeps the same model
    // around a threshold even when the phone's browser toolbar moves.
    const depth=-(next[2]*car.x+next[6]*(y+1)+next[10]*car.z+next[14]);
    const size=pixels*car.size/Math.max(1,depth);
    // A readable wheel is about a third of a scooter's projected length.
    // Keep the full rider at ~7 px per wheel, even while pinching to zoom.
    if(car.twoWheels){
     car.simple=size<(car.simple?11:9)*detail;
     car.medium=size<(car.medium?21:17);
    }else{
     car.simple=size<(car.simple?19:16)*detail;
     car.medium=size<(car.medium?40:33)*detail;
    }
    const scale=car.simple?clamp(.96+depth*depth*.00000042,1,1.36):0;
    fleet.draw(car,i>=moving?y+.006:y,scale,car.medium,interval>0&&i<moving);
    if(close&&i<moving&&depth<88){
     if(decorate)marks.stamp(car,now);
     if((car.stopAt&&car.stopAt-car.s<34)||(car.kind==='bus'&&car.dwell&&car.s-car.slot<18)){
      people??=streetPeople(T,root,y,net.sign);people.add(car);
     }
    }
   }
   if(people)people.finish();
   if(decorate)marks.finish(now);
   fleet.finish();
  };
  root.streetTraffic.walk=(from,to,walker)=>previous===null||net.walk(from,to,walker);
 }
 window.CityTraffic=Object.freeze({create,signalMaterial,mount});
})();
