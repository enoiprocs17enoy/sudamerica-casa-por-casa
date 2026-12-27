/* C7 addresses: a city owns one immutable territory cell. The 83 x 83
   subgrid is virtual, never allocated. The central page is the legacy town.
   Every next page opens against an already inhabited edge. */
(function(){
 'use strict';
 const SIZE=5000, MAX=34000000, SIDE=83, WIDTH=23*184, DEPTH=23*92;
 const valid=n=>Number.isSafeInteger(n)&&n>=1&&n<=MAX;
 const page=id=>Math.floor((id-1)/SIZE);
 const local=id=>(id-1)%SIZE+1;
 const length=(count,p)=>Math.max(0,Math.min(SIZE,count-SIZE*p));
 // Precomputed, side-connected orders. Decode one 27 KiB typed
 // table per shape, shared by every country, only after core capacity.
 const layouts=[],byCity=new WeakMap();
 function layout(city){
  let value=byCity.get(city);
  if(value)return value;
  const code=WorldGrowth.code(city),kind=code>>2;
  let plan=layouts[kind];
  if(!plan){
   const bytes=atob(WorldGrowth.plans[kind]),cells=new Uint16Array(MAX/SIZE);
   const inverse=new Int16Array(SIDE*SIDE).fill(-1);
   for(let p=0;p<cells.length;p++){
    const i=bytes.charCodeAt(2*p)+256*bytes.charCodeAt(2*p+1);
    cells[p]=i;inverse[i]=p;
   }
   layouts[kind]=plan={cells,inverse};
  }
  const rotation=kind?code%4:(WorldTerritory.address(city,{}).x&3);
  value={...plan,c:[1,0,-1,0][rotation],s:[0,1,0,-1][rotation]};
  byCity.set(city,value);return value;
 }
 function sector(p,city){
  if(!Number.isInteger(p)||p<0||p>=MAX/SIZE)throw RangeError('C7 sector');
  if(!p)return {x:0,z:0};
  const {cells,c,s}=layout(city),k=cells[p],x=k%SIDE-41,z=(k/SIDE|0)-41;
  return {x:c*x-s*z,z:s*x+c*z};
 }
 function index(x,z,city){
  if(!Number.isInteger(x)||!Number.isInteger(z)||Math.max(Math.abs(x),Math.abs(z))>41)return -1;
  if(!x&&!z)return 0;
  if(!window.WorldGrowth)return -1;
  const {inverse,c,s}=layout(city);
  return inverse[41+c*x+s*z+(41+c*z-s*x)*SIDE];
 }
 function origin(p,city){
  const {x,z}=sector(p,city);
  return {x:x*WIDTH,z:z*DEPTH};
 }
 // Anchor a new residential district at the middle of a shared street.
 // Blocks are filled in Manhattan-distance order, side-connected to the gate.
 const plans=new Map();
 function gates(city,p,count){
  const {x,z}=sector(p,city),out=[];
  for(const [a,b] of steps){
   const q=index(x+a,z+b,city);
   if(q<0||q*SIZE>=count)continue;
   const gate=block(Math.max(p,q),0,city),sign=p>q?1:-1;
   if(gate.col===sign*a*11&&gate.row===sign*b*11)out.push({col:a*11,row:b*11});
  }
  return out;
 }
 let lastCity,lastPage,lastBlocks;
 function block(p,n,city){
  if(lastCity===city&&lastPage===p)return lastBlocks[n];
  const {x,z}=sector(p,city);
  let a=0,b=0,best=p;
  for(const [dx,dz] of steps){
   const q=index(x+dx,z+dz,city);
   if(q>=0&&q<best){best=q;a=dx;b=dz;}
  }
  lastCity=city;lastPage=p;lastBlocks=blocks(a,b);
  return lastBlocks[n];
 }
 const steps=[[-1,0],[1,0],[0,-1],[0,1]];
 function blocks(a,b){
  const k=a+3*b;
  if(!plans.has(k)){
   const cells=[];
   for(let col=-11;col<=11;col++)for(let row=-11;row<=11;row++){
    const dx=Math.abs(col-a*11),dz=Math.abs(row-b*11);
    cells.push({col,row,cost:dx+dz+.01*(dx*dx+dz*dz)/(dx+dz+1)});
   }
   cells.sort((u,v)=>u.cost-v.cost);
   plans.set(k,cells.map(({col,row})=>({col,row})));
  }
  return plans.get(k);
 }
 // A 4 x 4 group has at most 192 residential slots (16 x 12).
 // Store a block once, with its interval in the permanent allocation.
 const micro=(col,row)=>Math.floor((col+11)/4)*6+Math.floor((row+11)/4);
 const templates=new Map();
 let core,coreCity,ranges;
 function tiles(city,p){
  const gate=p&&block(p,0,city),key=gate&&gate.col+gate.row*3;
  if(p&&templates.has(key))return templates.get(key);
  if(!p&&coreCity===city)return core;
  if(!ranges){
   ranges=[];
   for(let i=0;i<SIZE;i++){
    const {block:k}=ensurePlots('house',i);
    if(!ranges[k])ranges[k]={first:i,end:i+1};
    else ranges[k].end=i+1;
   }
  }
  const out=[],byCell=[],plan=p&&blocks(Math.sign(gate.col),Math.sign(gate.row));
  for(let k=0;k<ranges.length;k++){
   if(!ranges[k])continue;
   const cell=p?plan[k]:WorldTerritory.block(city,k,legacyCell,retainedBlocks);
   const id=micro(cell.col,cell.row);
   if(!byCell[id]){
    const tile={x:(Math.floor(id/6)*4-9.5)*184,z:(id%6*4-9.5)*92,blocks:[],first:ranges[k].first};
    out.push(tile);byCell[id]=tile;
   }
   byCell[id].blocks.push({k,x:cell.col*184,z:cell.row*92,...ranges[k]});
  }
  if(p)templates.set(key,out);
  else {coreCity=city;core=out;}
  return out;
 }
 function address(city,id){
  if(!valid(id))throw RangeError('C6 address');
  const p=page(id),cell=WorldTerritory.address(city),s=sector(p,city);
  return {x:cell.x*SIDE+s.x,z:cell.z*SIDE+s.z,slot:local(id)};
 }
 window.WorldDistricts=Object.freeze({SIZE,MAX,SIDE,WIDTH,DEPTH,valid,page,local,length,sector,index,origin,block,address,micro,tiles,gates});
})();
