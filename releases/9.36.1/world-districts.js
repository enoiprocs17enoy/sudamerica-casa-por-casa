/* C6 addresses: a city owns one immutable territory cell. The 83 x 83
   subgrid is virtual, never allocated. The central page is the legacy town.
   Every next page opens against an already inhabited edge. */
(function(){
 'use strict';
 const SIZE=5000, MAX=34000000, SIDE=83, WIDTH=23*184, DEPTH=23*92;
 const valid=n=>Number.isSafeInteger(n)&&n>=1&&n<=MAX;
 const page=id=>Math.floor((id-1)/SIZE);
 const local=id=>(id-1)%SIZE+1;
 const length=(count,p)=>Math.max(0,Math.min(SIZE,count-SIZE*p));
 function sector(p){
  if(!Number.isInteger(p)||p<0||p>=MAX/SIZE)throw RangeError('C6 sector');
  if(!p)return {x:0,z:0};
  const r=Math.ceil((Math.sqrt(p+1)-1)/2),d=4*r*(r+1)-p;
  if(d<2*r)return {x:r-d,z:-r};
  if(d<4*r)return {x:-r,z:d-3*r};
  if(d<6*r)return {x:d-5*r,z:r};
  return {x:r,z:7*r-d};
 }
 function index(x,z){
  const r=Math.max(Math.abs(x),Math.abs(z));
  if(!Number.isInteger(r)||r>41)return -1;
  const p=4*r*(r+1)-(z===-r?r-x:x===-r?3*r+z:z===r?5*r+x:7*r-z);
  return p<MAX/SIZE?p:-1;
 }
 function origin(p){
  const {x,z}=sector(p);
  return {x:x*WIDTH,z:z*DEPTH};
 }
 // Anchor a new residential district at the middle of a shared street.
 // Blocks are filled in Manhattan-distance order, side-connected to the gate.
 const plans=new Map();
 function block(p,n){
  const {x,z}=sector(p);
  const horizontal=Math.abs(x)>Math.abs(z)||(Math.abs(x)===Math.abs(z)&&index(x-Math.sign(x),z)<p);
  const a=horizontal?-Math.sign(x):0,b=a?0:-Math.sign(z);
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
  return plans.get(k)[n];
 }
 function address(city,id){
  if(!valid(id))throw RangeError('C6 address');
  const p=page(id),cell=WorldTerritory.address(city),s=sector(p);
  return {x:cell.x*SIDE+s.x,z:cell.z*SIDE+s.z,slot:local(id)};
 }
 window.WorldDistricts=Object.freeze({SIZE,MAX,SIDE,WIDTH,DEPTH,valid,page,local,length,sector,index,origin,block,address});
})();
