/* C7 addresses: a city owns one immutable territory cell. The reserved
   subgrid is virtual, never allocated. The central page is the legacy town.
   Every next page opens against an already inhabited edge. */
(function(){
 'use strict';
 // Private density experiment. Freeze the scale for the lifetime of the tab.
 // The odd grid keeps the centre sector centred and leaves room at the corners.
 const publicHost=/^(?:www\.)?mundo\.city$/i.test(window.location?.hostname||'');
 const trial=!publicHost&&!!window.location&&new URLSearchParams(location.search).get('prova')==='500k'&&!window.document?.getElementById('mc-foundations');
 const SIZE=5000, MAX=trial?500000:34000000, SIDE=trial?11:83, HALF=(SIDE-1)/2;
 const WIDTH=23*184, DEPTH=23*92;
 // Only the one city under the private slider needs a varying count.
 let sampleId,sampleCount;
 const population=city=>trial?(city.id===sampleId?sampleCount:MAX):(cityStates.get(city.id)?.count??(typeof founded!=='undefined'&&founded?0:city.pop));
 function sample(city,n){
  if(trial&&valid(n)&&(sampleId!==city.id||sampleCount!==n)){
   sampleId=city.id;sampleCount=n;revision++;
  }
 }
 const valid=n=>Number.isSafeInteger(n)&&n>=1&&n<=MAX;
 const page=id=>Math.floor((id-1)/SIZE);
 const local=id=>(id-1)%SIZE+1;
 const length=(count,p)=>Math.max(0,Math.min(SIZE,count-SIZE*p));
 // Residents and physical house numbers diverge after a move. Keep
 // immutable intervals and their cumulative sizes, not a city-sized array.
 let sparse=new Map(),revision=0;
 // Legacy population controls and direct simulation links can update the
 // count without replacing the address ledger.
 function populationChanged(){revision++;}
 // When adjacent lots alternate between residents and gaps, a range list
 // can be larger than the city itself. Keep one bit per lot in that sector
 // and a small rank index every 64 addresses, built once per snapshot.
 function packedPage(encoded){
  if(typeof encoded!=='string'||encoded.length!==836)throw Error('Invalid sector');
  const raw=atob(encoded);
  if(raw.length!==625)throw Error('Invalid sector');
  const bits=new Uint8Array(625),prefix=new Uint16Array(80);
  let total=0,last=0;
  function ones(x){
   x-=(x>>1)&85;x=(x&51)+((x>>2)&51);
   return (x+(x>>4))&15;
  }
  for(let i=0;i<bits.length;i++){
   if(!(i&7))prefix[i>>3]=total;
   const x=bits[i]=raw.charCodeAt(i);
   total+=ones(x);
   if(x)last=8*i+32-Math.clz32(x);
  }
  prefix[79]=total;
  function rank(k){
   const end=k>>3;
   let n=prefix[k>>6];
   for(let i=end&~7;i<end;i++)n+=ones(bits[i]);
   return n+ones(bits[end]&((1<<(k&7))-1));
  }
  function at(k){
   let l=0,r=79;
   while(l+1<r){const i=(l+r)>>1;if(prefix[i]<k)l=i;else r=i}
   k-=prefix[l];
   for(let i=l*8;i<bits.length;i++){
    let b=bits[i];const m=ones(b);
    if(k>m){k-=m;continue}
    while(--k)b&=b-1;
    return 8*i+32-Math.clz32(b&-b);
   }
  }
  return {bits,total,last,rank,at};
 }
 function foundations(rows,removed){
  const result=new Map(),next=new Map();
  for(const [id,n,runs,packed] of rows){
   if(!valid(n)||result.has(id))throw Error('Invalid population');
   result.set(id,n);
   if(!runs&&!packed)continue;
   if(!Array.isArray(runs)||runs.length%2||packed&&(!Array.isArray(packed)||packed.length>6800))throw Error('Invalid sector list');
   const masks=packed?new Map():undefined;
   const ends=new Uint32Array(runs.length/2);
   let last=0,total=0,m=0;
   for(let j=0;j<runs.length;j+=2){
    const a=runs[j],b=runs[j+1];
    if(!valid(a)||!valid(b)||a<=last||b<a)throw Error('Invalid plots');
    if(packed&&m<packed.length&&packed[m][0]===page(a)){
     const mask=packedPage(packed[m++][1]);
     if(local(a)!==1||mask.last!==b-a+1||!mask.total)throw Error('Invalid sector extent');
     masks.set(page(a),mask);total+=mask.total;
    }else{
     if(masks?.has(page(a)))throw Error('Overlapping sector');
     total+=b-a+1;
    }
    ends[j/2]=total;last=b;
   }
   if(total!==n||packed&&m!==packed.length)throw Error('Missing plots');
   // Number of occupied addresses <= k. Inverse lookup by 1-based rank.
   function rank(k){
    let l=0,r=ends.length;
    while(l<r){const i=(l+r)>>1;if(runs[2*i+1]<k)l=i+1;else r=i;}
    if(l===ends.length)return n;
    if(runs[2*l]>k)return ends[l-1]||0;
    const mask=masks?.get(page(k));
    return mask?(ends[l-1]||0)+mask.rank(local(k)):ends[l]-runs[2*l+1]+k;
   }
   function at(k){
    if(k<1||k>n)return;
    let l=0,r=ends.length;
    while(l<r){const i=(l+r)>>1;if(ends[i]<k)l=i+1;else r=i;}
    const mask=masks?.get(page(runs[2*l]));
    return mask?runs[2*l]-1+mask.at(k-(ends[l-1]||0)):runs[2*l+1]-(ends[l]-k);
   }
   next.set(id,{n,last,runs,masks,rank,at,has:k=>at(rank(k))===k,
    size:p=>rank((p+1)*SIZE)-rank(p*SIZE)});
  }
  // A partial return reuses unchanged bitmaps and rank indices. Finish
  // validating all updated lots before touching any live city.
  if(removed){
   for(const id of removed)sparse.delete(id);
   for(const id of result.keys()){
    if(next.has(id))sparse.set(id,next.get(id));else sparse.delete(id);
   }
  }else sparse=next;
  // Only publish after the whole ledger passed validation. An empty
  // initial roster also replaces the population from the catalogue.
  if(!removed||removed.length||result.size)revision++;
  return result;
 }
 const plots=city=>sparse.size?sparse.get(city.id):undefined;
 const span=(city,n)=>plots(city)?.last??n;
 const residents=(city,n)=>plots(city)?.n??n;
 const pageSize=(city,n,p)=>plots(city)?.size(p)??length(n,p);
 // Just the sectors with internal holes need a parcel mask. Pack the two
 // rows of each physical block into two bytes. Visit the minority of
 // occupied or empty lots. Tail clipping stays in the normal shader.
 function parcelBits(city,partial){
  if(!partial.length)return;
  const {runs,masks}=plots(city),cols=Math.min(96,partial.length);
  const width=cols*16,height=Math.ceil(partial.length/cols)*17;
  const bytes=new Uint8Array(width*height*4);
  function flip(start,offset){
   const {block,slot}=ensurePlots('house',offset);
   bytes[start+(block>>5)*width*4+(block%32)*2+(slot>>3)]^=1<<(slot%8);
  }
  let j=0;
  for(let i=0;i<partial.length;i++){
   const base=partial[i].p*SIZE,end=base+SIZE;
   const start=(i%cols)*64+Math.floor(i/cols)*17*width*4;
   const dense=partial[i].size>SIZE/2;
   if(dense)for(let y=0;y<17;y++){
    const row=start+y*width*4;
    bytes.fill(255,row,row+64);
   }
   const mask=masks?.get(partial[i].p);
   if(mask){
    for(let j=0;j<mask.bits.length;j++){
     let diff=mask.bits[j]^(dense?255:0);
     while(diff){
      flip(start,j*8+31-Math.clz32(diff&-diff));
      diff&=diff-1;
     }
    }
    continue;
   }
   while(j<runs.length&&runs[j+1]<=base)j+=2;
   for(let k=j;k<runs.length;k+=2){
    const lo=Math.max(base,dense?(k?runs[k-1]:0):runs[k]-1);
    const hi=Math.min(end,dense?runs[k]-1:runs[k+1]);
    for(let id=lo;id<hi;id++)flip(start,id-base);
    if(runs[k+1]>=end)break;
   }
  }
  return {bytes,width,height};
 }
 // Precomputed, side-connected orders. Decode one 27 KiB typed
 // table per shape, shared by every country, only after core capacity.
 // The geographic origin is the first district. On the coast it occupies
 // the edge (or corner) of the reservation, with all growth on dry land.
 let fronts={},byCity=new WeakMap();
 const layouts=[],zero={x:0,z:0};
 function setFronts(data){
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid shoreline catalogue');
  fronts=data;
  byCity=new WeakMap();
  revision++;
 }
 function front(city){return fronts[city.id];}
 function shift(city){
  const entry=front(city);
  if(!entry)return zero;
  const n=entry[3];
  return {x:(n%3-1)*HALF,z:((n/3|0)-1)*HALF};
 }
 // Bounded, shared orders. Every step has an earlier neighbour and
 // the ordering favours a waterfront before filling the next inland row.
 function compactOrder(kind){
  const metric=k=>{
   const x=k%SIDE-(kind>=0?HALF:0),z=(k/SIDE|0)-(kind===-2?0:HALF);
   // Distance increases strictly along at least one path from sector zero.
   // Keep the coast-facing edge continuous while filling inland rows.
   const terrain=kind===1 ? .35*x*z:kind===2 ? .55*x*x:kind===3 ? .68*x*z:0;
   return ((kind===-1?2:1)*x*x+z*z+terrain)*SIDE+x;
  };
  return Array.from({length:SIDE*SIDE},(_,k)=>k).sort((a,b)=>metric(a)-metric(b));
 }
 // One shared plan per exposed side and starting corner. Alongshore
 // neighbours open first, then the second and subsequent inland rows.
 function waterfront(offset,edge,curved){
  const across=Math.abs(edge)===2;
  // A corner grows in one direction, a central square in both.
  // Favour a long seafront early, then allow compact inland streets.
  const bias=offset.x&&offset.z?22:6;
  const rank=i=>{
   const dx=i%SIDE-HALF+offset.x,dz=Math.floor(i/SIDE)-HALF+offset.z;
   const coast=across?dx:dz,depth=across?dz:dx;
   const d=Math.abs(depth);
   // Once the first three rows have reached the bay, fill the middle
   // of the hinterland before its corners. Each lane stays connected.
   if(trial&&curved&&d>=3){
    const fromMiddle=coast-(across?offset.x:offset.z);
    return 9*bias+4*(d-3)+fromMiddle*fromMiddle+(bias===22?Math.abs(coast)*.55:0);
   }
   return coast*coast+bias*Math.min(9,d*d)+(d>3?(d-3)*(bias===6?2:6):0);
  };
  return Array.from({length:SIDE*SIDE},(_,i)=>i).sort((a,b)=>rank(a)-rank(b)||a-b);
 }
 function layout(city){
  let value=byCity.get(city);
  if(value)return value;
  const offset=shift(city),a=Math.sign(offset.x),b=Math.sign(offset.z);
  const code=WorldGrowth.code(city),kind=a&&b?-2:a||b?-1:code>>2;
  const entry=front(city),edge=entry?.[5],curved=!!entry?.[6];
  const key=edge?(curved?'bay/':'shore/')+entry[3]+'/'+edge:kind;
  let plan=layouts[key];
  if(!plan){
   const order=edge?waterfront(offset,edge,curved):trial||kind<0?compactOrder(kind):null;
   const bytes=order?null:atob(WorldGrowth.plans[kind]),cells=new Uint16Array(MAX/SIZE);
   const inverse=new Int16Array(SIDE*SIDE).fill(-1);
   for(let p=0;p<cells.length;p++){
    const i=order?order[p]:bytes.charCodeAt(2*p)+256*bytes.charCodeAt(2*p+1);
    cells[p]=i;inverse[i]=p;
   }
   // Cache the parent direction once per shape, before any rotation.
   // The lowest earlier rank is the same gate the street grid uses.
   const gates=new Int8Array(cells.length),radii=new Uint8Array(cells.length);
   const startX=cells[0]%SIDE,startZ=cells[0]/SIDE|0;
   for(let p=1;p<cells.length;p++){
    const k=cells[p],col=k%SIDE;
    radii[p]=Math.max(radii[p-1],Math.abs(col-startX),Math.abs((k/SIDE|0)-startZ));
    let best=p,d=0,q;
    if(col&&(q=inverse[k-1])>=0&&q<best){best=q;d=-1;}
    if(col<SIDE-1&&(q=inverse[k+1])>=0&&q<best){best=q;d=1;}
    if((q=inverse[k-SIDE])>=0&&q<best){best=q;d=-3;}
    if((q=inverse[k+SIDE])>=0&&q<best)d=3;
    if(!d)throw Error('Disconnected C15 sector');
    gates[p]=d;
   }
   layouts[key]=plan={cells,inverse,gates,radii,startX,startZ};
  }
  const rotation=edge?0:kind===-2?(a===1?(b===1?0:3):(b===1?1:2)):
    kind===-1?(a===1?0:b===1?1:a===-1?2:3):kind?code%4:(WorldTerritory.address(city,{}).x&3);
  value={...plan,c:[1,0,-1,0][rotation],s:[0,1,0,-1][rotation]};
  byCity.set(city,value);return value;
 }
 function radius(city,pages){
  return pages<=1||!window.WorldGrowth?0:layout(city).radii[pages-1];
 }
 function sector(p,city){
  if(!Number.isInteger(p)||p<0||p>=MAX/SIZE)throw RangeError('C7 sector');
  if(!p)return {x:0,z:0};
  const {cells,c,s,startX,startZ}=layout(city),k=cells[p],x=k%SIDE-startX,z=(k/SIDE|0)-startZ;
  return {x:c*x-s*z,z:s*x+c*z};
 }
 function index(x,z,city){
  if(!Number.isInteger(x)||!Number.isInteger(z)||Math.max(Math.abs(x),Math.abs(z))>=SIDE)return -1;
  if(!x&&!z)return 0;
  if(!window.WorldGrowth)return -1;
  const {inverse,c,s,startX,startZ}=layout(city);
  const u=startX+c*x+s*z,v=startZ+c*z-s*x;
  return u<0||u>=SIDE||v<0||v>=SIDE?-1:inverse[u+v*SIDE];
 }
 // Write occupied sectors directly into a single RGBA texture. Avoid
 // transient objects and repeated lookups for the 6,800-sector overview.
 function occupancy(city,count,bytes,representatives){
  const n=window.WorldGrowth?Math.ceil(count/SIZE):Math.min(1,count);
  const plan=n>1?layout(city):null,offset=shift(city);
  const ledger=plots(city),partial=[];
  bytes.fill(0);representatives.fill(-1);
  for(let p=0;p<n;p++){
   const size=ledger?.size(p);
   if(size===0)continue;
   let x=0,z=0,shape=0;
   if(p){
    const {cells,gates,c,s,startX,startZ}=plan,k=cells[p],u=k%SIDE-startX,v=(k/SIDE|0)-startZ;
    x=c*u-s*v;z=s*u+c*v;
    const d=gates[p],a=Math.abs(d)===1?d:0,b=a?0:d/3,dx=c*a-s*b;
    shape=(p+1)*SIZE>count?5:dx<0?1:dx>0?2:s*a+c*b<0?3:4;
   }
   const at=((z+HALF-offset.z)*SIDE+x+HALF-offset.x)*4;
   bytes[at]=255;bytes[at+1]=shape;bytes[at+2]=(p+1)*SIZE>=count?255:0;
   if(ledger){
    // Keep active and tail in the high bits. A zero index means no gaps.
    const ref=size<length(count,p)?partial.push({p,size,at}):0;
    bytes[at]=128+(ref&127);bytes[at+2]=(bytes[at+2]&128)+(ref>>7);
   }
   bytes[at+3]=Math.imul((p+17)^Math.imul(x,71)^Math.imul(z,971),2654435761)>>>24;
   representatives[shape]=p;
  }
  return partial;
 }
 // The 500k experiment stores offsets in complete city blocks. A strip
 // spans the whole reservation. Alongshore coordinates stay unchanged,
 // so picking uses the same lookup in reverse, without a spatial search.
 const shorePlans=new Map();
 function curve(city){
  const entry=front(city),encoded=entry?.[6];
  if(!encoded)return null;
  let c=shorePlans.get(entry);
  if(c)return c;
  const offset=shift(city),xAxis=Math.abs(entry[5])===1,sign=Math.sign(entry[5]);
  const home=(HALF-(xAxis?offset.z:offset.x))*23+11;
  const source=new Uint8Array(253);
  const values=new Int16Array(SIDE*23);
  let d=encoded.charCodeAt(0)-40,n=1,peak=d;
  source[0]=d;
  for(let i=1;i<encoded.length;i++){
   let word=encoded.charCodeAt(i)-40;
   for(let j=0;j<4;j++){
    d+=word%3-1;word=word/3|0;
    source[n++]=d;
    peak=Math.max(peak,d);
   }
  }
  // Rasterise the same surveyed 253 strips onto the permanent address
  // grid. A block crossing a strip boundary must fit BOTH reservations.
  // Limit changes to one block and keep adjacent sector gates aligned.
  const scale=values.length/source.length;
  for(let i=0;i<values.length;i++){
   const a=Math.floor(i*253/values.length),b=Math.floor(((i+1)*253-1)/values.length);
   values[i]=Math.floor(Math.min(source[a],source[b])*scale);
  }
  values[home]=0;
  // Spread steps across the whole run on the finer grid, rather than
  // creating a row of near-vertical headlands between sample points.
  const incline=trial?1:xAxis?5:3;
  const step=i=>Number(i%23!==0&&i%incline===0);
  for(let i=1;i<values.length;i++)values[i]=Math.min(values[i],values[i-1]+step(i));
  for(let i=values.length-2;i>=0;i--)values[i]=Math.min(values[i],values[i+1]+step(i+1));
  peak=0;
  for(let i=0;i<values.length;i++){peak=Math.max(peak,values[i]);values[i]*=sign;}
  const at=i=>values[home+i]||0;
  c={xAxis,values,at,peak,unit:xAxis?184:92,along:xAxis?92:184};
  if(shorePlans.size>=64)shorePlans.delete(shorePlans.keys().next().value);
  shorePlans.set(entry,c);
  return c;
 }
 // Convert a district-local street relative to its translated centre.
 // Keep the original cells available for the shared, unshifted UV masks.
 function bend(city,p,cell,inverse=false){
  const c=curve(city);
  if(!c)return cell;
  const v=sector(p,city),k=23*(c.xAxis?v.z:v.x);
  const delta=(c.at(k+(c.xAxis?cell.row:cell.col))-c.at(k))*(inverse?-1:1);
  if(!delta)return cell;
  return {col:cell.col+(c.xAxis?delta:0),row:cell.row+(c.xAxis?0:delta)};
 }
 // One whole-block step between two lanes can turn a connected pair
 // into a diagonal. Complete the elbow on the same dry sector. This is
 // a public street, never an address. Only runs for native road builds.
 function streetCells(city,p,roads){
  const c=curve(city);
  if(!c)return roads;
  const v=sector(p,city),base=23*(c.xAxis?v.z:v.x);
  const out=[],used=new Uint8Array(529);
  const key=(a,b)=>a+11+23*(b+11);
  function put(a,b){
   used[key(a,b)]=1;
   const shift=c.at(base+b)-c.at(base);
   out.push(c.xAxis?{col:a+shift,row:b}:{col:b,row:a+shift});
  }
  for(const {col,row} of roads)c.xAxis?put(col,row):put(row,col);
  for(const {col,row} of roads){
   const a=c.xAxis?col:row,b=c.xAxis?row:col;
   if(b===11||!used[key(a,b+1)])continue;
   const step=c.at(base+b+1)-c.at(base+b);
   if(!step)continue;
   const here=Math.abs(a+step)<=11;
   if((here&&used[key(a+step,b)])||(Math.abs(a-step)<=11&&used[key(a-step,b+1)]))continue;
   if(here)put(a+step,b);else put(a-step,b+1);
  }
  return out;
 }
 function transform(city,x,z,inverse=false){
  const c=curve(city);
  if(c){
   const lane=Math.floor((c.xAxis?z:x)/c.along+.5);
   const shift=c.at(lane)*c.unit*(inverse?-1:1);
   if(c.xAxis)x+=shift;else z+=shift;
  }
  return {x,z};
 }
 function origin(p,city){
  const {x,z}=sector(p,city);
  return transform(city,x*WIDTH,z*DEPTH);
 }
 // Anchor a new residential district at the middle of a shared street.
 // Blocks are filled in Manhattan-distance order, side-connected to the gate.
 const plans=new Map();
 function gates(city,p,count){
  const {x,z}=sector(p,city),out=[];
  for(const [a,b] of steps){
   const q=index(x+a,z+b,city);
   if(q<0||q*SIZE>=count)continue;
   const gate=gridBlock(Math.max(p,q),0,city),sign=p>q?1:-1;
   if(gate.col===sign*a*11&&gate.row===sign*b*11)out.push({col:a*11,row:b*11});
  }
  return out;
 }
 // The residential tile list intentionally skips entire public blocks.
 // Include the entrance square on new pages. Complete a short approach
 // if a historic centre ends before a neighbouring residential page.
 // These are public street cells, never new addresses.
 const approaches=new WeakMap();
 function access(city,p,count){
  if(count<=p*SIZE)return [];
  if(p)return window.WorldGrowth?[gridBlock(p,0,city)]:[];
  const prev=approaches.get(city);
  if(prev?.count===count&&prev.ready===WorldTerritory.ready&&prev.plan===window.WorldGrowth)return prev.cells;
  const cells=[],doors=count>SIZE&&window.WorldGrowth?gates(city,0,count):[];
  // A civic milestone can precede its surrounding private homes. Share
  // the native path to the centre, without creating an occupied block.
  const end=ensurePlots('house',Math.min(SIZE,count)-1).block,works=new Map();
  for(let i=0;i<PUBLIC_STEPS.length;i++){
   const k=facilityBlock(i);
   if(k<=end||PUBLIC_STEPS[i].at>residents(city,count))continue;
   const cell=WorldTerritory.block(city,k,legacyCell,retainedBlocks,true);
   doors.push(cell);works.set(cell.col+32*cell.row,k);
  }
  if(doors.length){
   const used=new Set();
   for(let i=0;i<=end;i++){
    const c=WorldTerritory.block(city,i,legacyCell,retainedBlocks,true);
    used.add(c.col+32*c.row);
   }
   for(const {col,row} of WorldTerritory.connect(doors,WorldTerritory.square(city))){
    const k=col+32*row;
    if(!used.has(k))cells.push({col,row,civic:works.get(k)});
   }
  }
  approaches.set(city,{count,ready:WorldTerritory.ready,plan:window.WorldGrowth,cells});
  return cells;
 }
 let lastCity,lastPage,lastBlocks;
 function block(p,n,city){return bend(city,p,gridBlock(p,n,city));}
 function gridBlock(p,n,city){
  if(lastCity===city&&lastPage===p)return lastBlocks[n];
  const {gates,c,s}=layout(city),dir=gates[p];
  const u=Math.abs(dir)===1?dir:0,v=u?0:dir/3;
  const a=c*u-s*v,b=s*u+c*v;
  lastCity=city;lastPage=p;lastBlocks=blocks(a,b);
  return lastBlocks[n];
 }
 const steps=[[-1,0],[1,0],[0,-1],[0,1]];
 // The 500k trial distributes the remaining open land inside each
 // sector. Keep each boundary traversable and flood from the actual
 // gate, postponing small gardens until the streets around them exist.
 // All zoom levels share the same four cached 23x23 allocations.
 function gardenBlocks(a,b){
  const flags=new Uint8Array(529),queue=[],gardens=[];
  let seed=17+a+3*b;
  for(let z=1;z<21;z+=3)for(let x=1;x<21;x+=3){
   seed=Math.imul(seed,1664525)+1013904223|0;
   const start=seed>>>30,size=(seed&3)===0?3:2;
   for(let j=0;j<size;j++){
    const corner=(start+j)&3;
    flags[(z+(corner>>1))*23+x+(corner===1||corner===2?1:0)]=1;
   }
  }
  function visit(col,row){
   if(Math.max(Math.abs(col),Math.abs(row))>11)return;
   const i=(row+11)*23+col+11;
   if(flags[i]===2)return;
   (flags[i]?gardens:queue).push({col,row});
   flags[i]=2;
  }
  visit(11*a,11*b);
  for(const {col,row} of queue)for(const [x,z] of steps)visit(col+x,row+z);
  return queue.concat(gardens);
 }
 function blocks(a,b){
  const k=a+3*b;
  if(trial&&!plans.has(k))plans.set(k,gardenBlocks(a,b));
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
 // The seafront square is off-centre. Fit the smallest LOD and street
 // requests to occupied blocks, not to the unused half of the first page.
 const coastalBounds=new WeakMap();
 function shoreOccupied(ledger,p,k){
  // A reserved civic block on its own does not establish a residential frontage.
  return !!blockRange(k)&&occupiedBlock(ledger,p,k);
 }
 function frontage(city,count){
  const entry=front(city);
  if(!entry?.[5])return null;
  const ledger=plots(city),key=ledger||city;
  const n=Math.min(SIZE,ledger?.last??count),old=coastalBounds.get(key);
  if(old?.n===n&&old.entry===entry)return old.bounds;
  if(!n||ledger&&!ledger.size(0))return null;
  const last=ensurePlots('house',n-1).block;
  let left=11,top=11,right=-11,bottom=-11;
  for(let i=0;i<=last;i++){
   if(ledger&&!shoreOccupied(ledger,0,i))continue;
   const {col,row}=WorldTerritory.block(city,i,legacyCell,retainedBlocks);
   left=Math.min(left,col);right=Math.max(right,col);
   top=Math.min(top,row);bottom=Math.max(bottom,row);
  }
  const bounds={n,x:(left+right)*92,z:(top+bottom)*46,w:(right-left+1)*184,h:(bottom-top+1)*92};
  coastalBounds.set(key,{entry,n,bounds});
  return bounds;
 }
 // A 4 x 4 group has at most 192 residential slots (16 x 12).
 // Store a block once, with its interval in the permanent allocation.
 const micro=(col,row)=>Math.floor((col+11)/4)*6+Math.floor((row+11)/4);
 const templates=new Map();
 // Atlas objects live for the whole session. Bound this cache explicitly.
 const cores=new Map(),coastalTiles=new Map();
 let ranges;
 function blockRange(k){
  if(!ranges){
   ranges=[];
   for(let i=0;i<SIZE;i++){
    const {block:k}=ensurePlots('house',i);
    if(!ranges[k])ranges[k]={first:i,end:i+1};
    else ranges[k].end=i+1;
   }
  }
  return ranges[k];
 }
 function occupiedBlock(ledger,p,k){
  const range=blockRange(k);
  if(!range)return true; // public works have their own reservations
  const base=p*SIZE;
  return ledger.rank(base+range.first)<ledger.rank(base+range.end);
 }
 function tiles(city,p){
  const gate=p&&gridBlock(p,0,city),key=gate&&gate.col+gate.row*3;
  const curvePlan=curve(city),v=curvePlan&&sector(p,city);
  const laneKey=curvePlan&&city.id+'/'+(curvePlan.xAxis?v.z:v.x)+'/'+key;
  const bank=curvePlan?coastalTiles:p?templates:cores;
  const tag=curvePlan?laneKey:p?key:city;
  if(bank.has(tag))return bank.get(tag);
  if(!ranges)blockRange(0);
  const out=[],byCell=[],plan=p&&blocks(Math.sign(gate.col),Math.sign(gate.row));
  for(let k=0;k<ranges.length;k++){
   if(!ranges[k])continue;
   const raw=p?plan[k]:WorldTerritory.block(city,k,legacyCell,retainedBlocks,true);
   const cell=curvePlan?bend(city,p,raw):raw;
   const id=micro(raw.col,raw.row);
   if(!byCell[id]){
    const tile={x:(Math.floor(id/6)*4-9.5)*184,z:(id%6*4-9.5)*92,blocks:[],first:ranges[k].first};
    out.push(tile);byCell[id]=tile;
   }
   byCell[id].blocks.push({k,x:cell.col*184,z:cell.row*92,...ranges[k]});
  }
  if(curvePlan)for(const tile of out){
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
   for(const {x,z} of tile.blocks){
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,z);bottom=Math.max(bottom,z);
   }
   tile.x=(left+right)/2;tile.z=(top+bottom)/2;
  }
  if(bank.size>=(curvePlan?12:8))bank.delete(bank.keys().next().value);
  bank.set(tag,out);
  return out;
 }
 function address(city,id){
  if(!valid(id))throw RangeError('C6 address');
  const p=page(id),cell=WorldTerritory.address(city),s=sector(p,city);
  const offset=shift(city);
  return {x:cell.x*SIDE+s.x-offset.x,z:cell.z*SIDE+s.z-offset.z,slot:local(id)};
 }
 window.WorldDistricts=Object.freeze({get revision(){return revision},populationChanged,foundations,plots,span,residents,pageSize,parcelBits,occupiedBlock,publicHost,trial,population,sample,curve,transform,bend,streetCells,gridBlock,HALF,shift,front,frontage,shoreOccupied,setFronts,SIZE,MAX,SIDE,WIDTH,DEPTH,valid,page,local,length,sector,index,origin,block,address,micro,tiles,gates,access,occupancy,radius});
})();
