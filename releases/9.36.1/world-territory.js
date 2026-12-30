/* C6 territory for the original MundoCity scene. Grid coordinates are independent
   of population, viewport, loaded countries, language and order of visits. */
(function(){
 'use strict';
 const WIDTH=558000, SIDE=23, PITCH=184, SPAN=SIDE*PITCH;
 const cache=new WeakMap(),districts=new WeakMap(),limits=new WeakMap();
 let offsets,reading;
 function load(){
  if(offsets)return Promise.resolve();
  if(!reading)reading=fetch('releases/9.36.1/territory-v1.json').then(r=>{
   if(!r.ok)throw Error('Territory atlas');
   return r.json();
  }).then(data=>{
   for(const pair of Object.values(data))if(!Array.isArray(pair)||pair.length!==2||pair.some(v=>!Number.isSafeInteger(v)||Math.abs(v)>96))throw Error('Territory offset');
   offsets=data;
  }).catch(()=>{reading=null}); // The previous scene remains usable offline.
  return reading;
 }
 function address(city,changes=offsets){
  const [dx,dz]=changes?.[city.id]||[0,0];
  return {x:((Math.floor((city.lng-9.08)*1550)+dx)%WIDTH+WIDTH)%WIDTH,
          z:Math.floor((45.825-city.lat)*2224)+dz};
 }
 function anchor(city){
  let a=cache.get(city);
  if(!a){a=address(city);cache.set(city,a)}
  return a;
 }
 // At a given origin all cells use the same planar transform, including
 // across 180 degrees. A cell can hold the widest original street grid.
 function project(city,neighbors){
  if(!offsets)return null;
  const centre=anchor(city),east=111320/1550*Math.cos(city.lat*Math.PI/180),south=111320/2224;
  // The regional renderer exaggerates subpixel towns, like it does
  // individual roofs. Limit this by the nearest OTHER reservation, never
  // the current population. Compute symmetric clearances only in nearby bins.
  const cell=Math.min(east,south);
  const bins=new Map(),centers=new Map();
  function add(id,x,z){
   const a=Math.floor(x/1000),b=Math.floor(z/1000);
   const p={x,z,radius:cell*.5,clearance:960};
   for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
    const bin=bins.get(i*1000+j);if(!bin)continue;
    for(const q of bin){
     const gap=Math.max(Math.abs(x-q.x),Math.abs(z-q.z));
     p.clearance=Math.min(p.clearance,gap);q.clearance=Math.min(q.clearance,gap);
    }
   }
   const key=a*1000+b;
   if(!bins.has(key))bins.set(key,[]);
   bins.get(key).push(p);centers.set(id,p);
  }
  add(city.id,0,0);
  for(const n of neighbors){
   const b=anchor(n.city);
   const dx=(b.x-centre.x+WIDTH*1.5)%WIDTH-WIDTH*.5;
   add(n.city.id,dx*east,(b.z-centre.z)*south);
  }
  for(const p of centers.values())p.displaySpan=Math.max(cell,p.clearance*.83);
  const factor=SPAN/centers.get(city.id).displaySpan;
  return {centers,scale:1,factor,coincidentCenters:0};
 }
 // Freeze every existing block. For new growth a frontage must share a
 // side with the town, with preference for infill and short paths to the plaza.
 // Legacy commercial, civic and private slots stay on their original blocks.
 function district(stop,original,seed,edge=0){
  const list=[],occupied=new Set(),fringe=new Map(),index=(x,z)=>x+11+SIDE*(z+11);
  const steps=[[-1,0],[1,0],[0,-1],[0,1]];
  function insert(p){
   const {col:x,row:z}=p,k=index(x,z);
   occupied.add(k);fringe.delete(k);list.push(p);
   for(const [a,b] of steps){
    const u=x+a,v=z+b,id=index(u,v);
    if(Math.max(Math.abs(u),Math.abs(v))>11||occupied.has(id))continue;
    let q=fringe.get(id);
    if(!q){
     q={col:u,row:v};
     if(edge){
      const cross=Math.abs(edge)===2?u:v;
      const inland=11-Math.sign(edge)*(Math.abs(edge)===2?v:u);
      q.score=Math.hypot(cross*.86,inland)+Math.abs(cross)*.12;
     }else{
      const angle=seed*.163,ca=Math.cos(angle),sa=Math.sin(angle);
      const shape=Math.hypot((u*ca+v*sa)*.86,(v*ca-u*sa)*1.12);
      q.score=shape+.22*(Math.abs(u)+Math.abs(v))+.32*Math.sin(u*.47+v*.29+seed);
     }
     fringe.set(id,q);
    }
    q.score-=edge ? .55 : 1.75;
   }
  }
  for(let i=0;i<=stop;i++)insert(original(i));
  return n=>{
   while(list.length<=n){
    let best;
    for(const q of fringe.values())if(!best||q.score<best.score)best=q;
    insert({col:best.col,row:best.row});
   }
   return list[n];
  };
 }
 // The C16 simulation starts a surveyed town just behind the beach.
 // One connected 23 x 23 order per exposed edge, shared by all LODs.
 // Neither growth nor changes in the viewport can reassign a cell.
 const beachfront=new Map(),centre={col:0,row:0};
 function coastalCell(edge,n){
  let plan=beachfront.get(edge);
  if(!plan){
   const origin=Math.abs(edge)===2?{col:0,row:9*Math.sign(edge)}:{col:9*Math.sign(edge),row:0};
   plan=district(0,()=>origin,0,edge);
   beachfront.set(edge,plan);
  }
  return plan(n);
 }
 function waterfront(city){
  return window.WorldDistricts?WorldDistricts.front(city)?.[5]:window.WorldShores?.[city.id]?.[3][5];
 }
 function square(city){
  const edge=city&&waterfront(city);
  return edge?coastalCell(edge,0):centre;
 }
 function block(city,n,original,stop,plain=false){
  if(!city||n<0||n>=SIDE*SIDE)return original(n);
  const edge=waterfront(city);
  if(edge){
   const cell=coastalCell(edge,n);
   return !plain&&window.WorldDistricts?WorldDistricts.bend(city,0,cell):cell;
  }
  if(!n)return original(n);
  let fn=districts.get(city);
  if(!fn){
   let keep=limits.get(city);
   if(keep===undefined){keep=stop(city);limits.set(city,keep)}
   if(n<=keep)return original(n);
   const a=address(city,{});
   fn=district(keep,original,(a.x+17*a.z)%39);districts.set(city,fn);
  }
  return fn(n);
 }
 // Existing sparse civic reservations occasionally open before their neighbours.
 // Complete a path of public streets without creating any home or shop.
 function connect(cells,origin=centre){
  const streets=new Map();
  for(const {col,row} of cells){
   let x=col,z=row;
   while(x!==origin.col||z!==origin.row){
    const id=x+':'+z;
    if(streets.has(id))break;
    streets.set(id,{col:x,row:z});
    const u=x-origin.col,v=z-origin.row;
    if(Math.abs(u)>Math.abs(v))x-=Math.sign(u);else z-=Math.sign(v);
   }
  }
  streets.set(origin.col+':'+origin.row,origin);
  return [...streets.values()];
 }
 window.WorldTerritory={get ready(){return !!offsets},load,address,project,square,block,connect,district,SPAN};
})();
