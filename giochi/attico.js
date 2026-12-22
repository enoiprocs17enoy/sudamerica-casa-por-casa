import {ramp,scene,badge,clamp,rect,poly,path,sky,clouds,balloon,star,ink,milk,burst,reward} from './arte.js?v=11';
export const hint='Tocca quando i piani combaciano';
export const rules='Tocca quando vedi la spunta ✓. La parte a righe cade. Se tocchi con la ✕, la partita finisce. Più sali, più il piano corre. Ogni centro accende una stella. Tre di fila allargano il terrazzo fino alla larghezza massima.';
export const demo=[
 {text:'Guarda l’ombra. Tocca quando copre tutta la terrazza.',x:181,y:322,wait:.56,after:.3},
 {text:'Qui tocchiamo prima. La parte fuori dal bordo cade.',x:133,y:300,wait:.44,after:.7},
 {text:'La base è più piccola. Punta di nuovo al centro.',x:173,y:300,wait:.28,after:.6}
];
export const ambient=true,finalFrame=true;
export const rest=s=>s.time>=8&&Math.abs(s.offset)<3;
export const pace=s=>1+1.62*ramp(s.n,17);
const colors=[
 ['#ffe593','#ffbe3d','#cb642a'],['#ffb48c','#fc765e','#b13561'],['#ffafe0','#ed60aa','#a72c87'],
 ['#d6a5ff','#9755ef','#5a2eac'],['#97c9ff','#4385e4','#4d3eaa'],['#85f0e2','#21beb5','#137683']
];
export function create(rng){
  const floors=[];
  for(let i=-11;i<=0;i++)floors.push({x:0,z:0,w:112,d:112,i});
  return scene({floors,tower:[floors.at(-1)],archive:[],stride:1,style:Math.floor(rng()*5),axis:0,offset:-76,dir:1,streak:0,drop:[],rise:0,lock:0,n:0},rng);
}
// The original daily verifier and older challenges require physical overlap
// before applying the six-unit tolerance. New casual towers apply the same
// tolerance to thin floors, where a single step could skip the entire base.
export function precision(rng){
  const s=create(rng);
  s.precision=true;
  return s;
}
export function landing(s){
  const size=s.floors.at(-1)[s.axis?'d':'w'],drift=Math.abs(s.offset);
  if(drift<6&&(s.precision||drift<size))return 'center';
  return drift<size?'cut':'miss';
}
export function update(s,d){
  if(s.lock<.07)s.rise*=Math.exp(-17*d);s.lock-=d;
  s.offset+=d*s.dir*136*pace(s);
  const limit=s.n?136:85;
  if(Math.abs(s.offset)>=limit){s.offset=limit*Math.sign(s.offset);s.dir=-Math.sign(s.offset);}
  for(const p of s.drop)p.t+=d;
  if(s.drop[0]?.t>.84)s.drop.shift();
}
// The top stays editable. Older levels only need four coordinates, never
// a canvas. Allocate in 2 KiB pages as needed. Beyond 16,384 archived levels
// keep every other sample, retaining the ground and the exact summit.
const page=128,capacity=16384;
function archive(s,f){
  if(f.i%s.stride)return;
  let i=f.i/s.stride;
  if(i>=capacity){
    for(let n=0;n<capacity/2;n++){
      const src=s.archive[Math.floor(n*2/page)],dst=s.archive[Math.floor(n/page)];
      for(let j=0;j<4;j++)dst[n%page*4+j]=src[(n*2%page)*4+j];
    }
    s.stride*=2;i/=2;
  }
  const block=s.archive[Math.floor(i/page)]??=new Float32Array(page*4);
  const j=i%page*4;
  block[j]=f.x;block[j+1]=f.z;block[j+2]=f.w;block[j+3]=f.d;
}
export function floorAt(s,i){
  if(!Number.isInteger(i)||i<0||i>s.n)return null;
  const start=s.tower[0].i;
  if(i>=start)return s.tower[i-start];
  const n=Math.floor(i/s.stride),block=s.archive[Math.floor(n/page)],j=n%page*4;
  return {i,x:block[j],z:block[j+1],w:block[j+2],d:block[j+3],style:i?s.style:0};
}
function drop(s,piece){
  // At least .16 s between cuts and at most .84 s on screen. Reuse up to
  // six textures, usually just one, instead of allocating one per cut.
  piece.slot=s.drop.length?(s.drop.at(-1).slot+1)%6:0;
  s.drop.push(piece);
}
export function act(s){
  if(s.lock>0)return;
  const prev=s.floors.at(-1),a=s.axis?'z':'x',b=s.axis?'d':'w';
  const n={...prev,i:prev.i+1,style:s.style},drift=Math.abs(s.offset),sign=Math.sign(s.offset);
  const target=landing(s);
  if(target!=='center'){s.ttl=0;s.tip='';}
  if(target==='miss'){drop(s,{...n,[a]:prev[a]+s.offset,t:0,sign:s.axis?-sign:sign});s.over='Il piano è caduto fuori dalla base. Aspetta che si sovrappongano.';return;}
  if(target==='center'){
    s.streak++;
    if(s.streak%3===0){
      n.w=Math.min(125,n.w+13);n.d=Math.min(125,n.d+13);
      reward(s,5,n.w>prev.w||n.d>prev.d?'Terrazzo più largo!':'Tre centri!',5);
    }else reward(s,3,'In centro! +3',3);
    burst(s,180,295);s.centered=s.time;
  }else{
    s.streak=0;
    n[a]+=s.offset/2;n[b]-=drift;
    const piece={...n,t:0,sign:s.axis?-sign:sign};
    piece[b]=drift;piece[a]=prev[a]+sign*(prev[b]+drift)/2;
    const area=piece.w*piece.d;
    if(!s.largest||area>s.largest.area){
      // Just one exact cross-section, even when old floors are sampled.
      const {x,z,w,d}=piece;
      s.largest={area,level:n.i,top:n,removed:{x,z,w,d}};
    }
    drop(s,piece);reward(s,1);
  }
  s.tower.push(n);if(s.tower.length>256)archive(s,s.tower.shift());
  s.floors.push(n);if(s.floors.length>15)s.floors.shift();
  s.n++;
  if(s.n===10||s.n===24){s.tip=s.n===10?'Tramonto in città':'Si accendono le luci';s.ttl=1.1;}
  s.rise=1;s.lock=.16;s.axis^=1;
  s.dir=s.n%4<2?1:-1;s.offset=-136*s.dir;
}
export const info=s=>s.n+(s.n===1?' piano':' piani')+(s.streak?' · '+s.streak+(s.streak===1?' centro':' centri di fila'):'');
function floor(c,x,y,f,live=false,terrace=false){
  const [cap,left,right]=colors[live?0:1+((Math.floor(f.i/3)+60+(f.style||0))%5)];
  const w=f.w*.83,h=f.d*.83;
  c.save();c.translate(x+(h-w)*.5,y-(w+h)*.225);
  const pts=[0,0,w,.45*w,w-h,.45*(w+h),-h,.45*h];
  for(let i=0;i<2;i++){
    const length=i?h:w;
    c.save();c.translate(i?w:-h,i ? .45*w:.45*h);
    c.transform(i?-1:1,.45,0,1,0,0);
    rect(c,0,0,length,26,i?right:left);
    rect(c,0,2,length,2,'#fff0ae6e');rect(c,0,22,length,4,'#3b0d553c');
    const style=Math.floor(Math.max(f.i,0)/8)%3;
    for(let j=5;j<length-9;j+=15){
      if(style===1){ // Loggia with arched windows
        rect(c,j-1,4,11,16,milk,5);rect(c,j,6,9,13,ink,4);
        rect(c,j+2,7,5,11,'#ffd678',3);rect(c,j-2,18,13,3,'#ec7c42');continue;
      }
      if(style===2){ // Narrow wooden screens
        rect(c,j-1,4,13,16,ink);rect(c,j,5,11,14,'#fce2a8');
        for(let k=2;k<11;k+=4)rect(c,j+k,5,1.3,14,'#8e3851');
        rect(c,j-3,3,16,2,ink);continue;
      }
      rect(c,j,6,9,13,ink,1);rect(c,j+1,7,7,9,(j+f.i)%4===0||f.i>=10&&(j+f.i)%3||f.i>=24?'#fff095':'#87d9fa');
      rect(c,j,17,10,2,milk);
    }
    if(terrace)garden(c,length);
    path(c,[0,0,0,26,length,26,length,0],ink,1.3);c.restore();
  }
  poly(c,pts,cap,ink,1.6);
  if(Math.min(w,h)>24){
    c.translate((w-h)/2,(w+h)*.225);c.scale(1,.52);
    star(c,0,0,Math.min(w,h)*.29,live?'#fffbd9':'#ffffff77',live?'#da8333':'',2);
  }
  c.restore();
}
const lift=22;
function projection(f,x,y){
  const w=f.w*.415,d=f.d*.415;
  return [x+d-w,y-(d+w)*.45,x+d+w,y+(w-d)*.45,x+w-d,y+(d+w)*.45,x-w-d,y+(d-w)*.45];
}
// Cap of the piece that will be cut away, in the same isometric plane
// as its future position in the finished tower.
function stripes(c,tile,points){
  c.save();
  poly(c,points,'#be3d3bd6');
  c.clip();
  const x=(points[0]+points[4])/2,y=(points[1]+points[5])/2;
  tile(c,'stripes',x-106,y-50,212,100,b=>{
    for(let i=-100;i<212;i+=16)path(b,[i,100,i+100,0],'#fff4c4a8',5);
  });
  c.restore();
  poly(c,points,null,'#631637',2.5);
  c.setLineDash([6,4]);poly(c,points,null,'#fff4c4',1.6);c.setLineDash([]);
}
function cutCap(c,tile,s,f,u,v){
  const along=s.axis?'d':'w',amount=Math.abs(s.offset);
  const shift=Math.sign(s.offset)*(f[along]-amount)*.5;
  const cut={w:f.w,d:f.d};
  cut[along]=amount;
  stripes(c,tile,projection(cut,u+shift*(s.axis?-.83:.83),v+shift*.3735));
}
function garden(c,length){
  const mid=length*.5;
  if(length<29)return;
  rect(c,mid-13,11,26,10,'#482956',1);
  rect(c,mid-12,12,24,7,'#ffb346');
  for(let i=-1;i<=1;i++){
    rect(c,mid+i*7-2,9-Math.abs(i),5,7,'#066855',2);
    rect(c,mid+i*7-1.6,7-Math.abs(i),4,5,'#87f687',2);
  }
  rect(c,mid-13,15,26,2,'#fff3b7');rect(c,mid-14,19,28,2,'#ffed91');
}
function shadow(c,base,x,y,u,v,aligned){
  const corners=projection(base,u,v);
  // Only the part falling on the actual rooftop casts a shadow.
  c.save();
  poly(c,projection(base,x,y),null);
  c.clip();
  poly(c,corners,aligned?'#17655ab8':'#281347a6');
  c.restore();
  poly(c,corners,aligned?'#58ffde38':'#4b2d7322',aligned?'#50ffcd':'#fff5b9',aligned?3:1.55);
  c.setLineDash([3,3]);
  for(let i=2;i<=6;i+=2){
    const x=corners[i],y=corners[i+1];
    path(c,[x,y-lift,x,y],'#36135399',2.4);
    path(c,[x,y-lift,x,y],'#fffadd',1.25);
  }
  c.setLineDash([]);
}
// Keep the skyline legible even for thousands of floors. In the postcard
// only, fit the older floors into at most 100 storeys of vertical space.
function delta(f,base,anchor,spacing,axis){
  // Compress lateral drift by the same ratio as height, away from the seam.
  if(spacing===1)return f[axis]-base[axis];
  return anchor[axis]-base[axis]+(f[axis]-anchor[axis])*spacing;
}
function overview(c,s,tile,base,y,spacing){
  let map=s.overview;
  if(!map||map.base!==base){
    const lower=s.n+1-15,step=Math.ceil(lower/241),parts=[];
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    const spans=Math.ceil((lower-1)/step);
    let previous=-1;
    for(let n=0;n<=spans;n++){
      const i=Math.min(n*step,lower-1);
      const f=floorAt(s,i);
      const dx=delta(f,base,s.floors[0],spacing,'x'),dz=delta(f,base,s.floors[0],spacing,'z');
      const x=180+(dx-dz)*.83,v=(dx+dz)*.3735+(15+(base.i-f.i-15)*spacing)*26;
      left=Math.min(left,x-106);top=Math.min(top,v-52);
      right=Math.max(right,x+106);bottom=Math.max(bottom,v+78);
      parts.push({f,x,v,height:26*(i-previous)*spacing});
      previous=i;
    }
    const w=right-left,h=bottom-top,k=Math.min(.8,440/w,840/h);
    map=s.overview={base,parts,left,top,w,h,k};
  }
  const {parts,left,top,w,h,k}=map;
  c.save();c.translate(left,top+y);c.scale(1/k,1/k);
  tile(c,'building-base',0,0,w*k,h*k,t=>{
    t.scale(k,k);t.translate(-left,-top);
    for(const {f,x,v,height} of parts){
      if(k>.35&&spacing===1){floor(t,x,v,f);continue;}
      const [cap,sun,shade]=colors[1+((Math.floor(f.i/3)+60+(f.style||0))%5)];
      const a=projection(f,x,v),[,,rx,ry,bx,by,lx,ly]=a;
      poly(t,[lx,ly,bx,by,bx,by+height,lx,ly+height],sun,ink,1.3);
      poly(t,[bx,by,rx,ry,rx,ry+height,bx,by+height],shade,ink,1.3);
      poly(t,a,cap,ink,1.3);
      if(f.w>12)path(t,[lx+3,ly+12,bx-3,by+9],'#fff4aa',5);
      if(f.d>12)path(t,[bx+3,by+9,rx-3,ry+12],'#ffdc84',5);
    }
  },map);
  c.restore();
}
// The cutaway is a read-only view of the tower at a particular placement.
// Leave the final state untouched for score reporting, clips and replays.
export function cutaway(s,level){
  if(!Number.isInteger(level)||level<1||level>s.n)return null;
  const floors=[];
  for(let i=Math.max(0,level-21);i<=level;i++)floors.push(floorAt(s,i));
  const showCut=s.largest?.level===level;
  if(showCut)floors[floors.length-1]=s.largest.top;
  return {...s,n:level,floors,showCut,closeup:true,drop:[],rise:0,lock:0,pad:0,tail:0,endingView:1,reduced:true,over:true};
}
export function draw(c,s,tile){
  const period=s.n<10?'day':s.n<24?'dusk':'night';
  tile(c,'sky',0,-s.pad,360,600+s.pad+s.tail,t=>{
    t.scale(1,(600+s.pad+s.tail)/600);sky(t,period);
  },period);
  const bx=49+(s.reduced?0:Math.sin(s.time*.32)*25),by=157+(s.reduced?0:Math.cos(s.time)*6);
  tile(c,'balloon',bx-21,by-26,42,59,t=>balloon(t,21,26,1));
  if(s.n&&!s.endingView){
    const filled=s.streak%3||(s.streak&&s.ttl>0?3:0);
    // Short screens leave no room above the score message.
    const starsY=s.pad<36?148:98-s.pad;
    rect(c,131,starsY-16,98,32,'#22134bba',16);
    for(let i=0;i<3;i++)star(c,152+i*28,starsY,11,i<filled?'#ffcd32':'#6d648c',i<filled?'#fff4c2':'#c6bfe6',1.4);
  }
  const end=s.endingView||0;
  if(!s.reduced&&!s.low){
    c.save();c.globalAlpha=.6;
    clouds(c,(s.time*9+270)%470-55,208-s.pad*.5,.85);c.restore();
  }
  const base=s.floors.at(-1),y=336-s.rise*26;
  const spacing=end&&!s.closeup&&s.n>114?100/(s.n-14):1;
  const height=(s.n>14?15+(s.n-14)*spacing:s.n+1)*26;
  let zoom=s.closeup?1:1-(1-Math.min(1,(390+s.tail)/(height+90)))*end;
  c.save();
  const sway=s.reduced?0:Math.min(3,s.n*.13)*Math.sin(s.time*1.25);
  const first=end?floorAt(s,0):base;
  const rx=end?delta(first,base,s.floors[0],spacing,'x'):0;
  const rz=end?delta(first,base,s.floors[0],spacing,'z'):0;
  const ground=height+(rx+rz)*.3735;
  const pan=s.closeup?clamp((590-ground)/150,0,1):1;
  let cx=180+sway-end*pan*zoom*(rx-rz)*.83;
  if(s.showCut){
    // Magnify the cut, keeping both pieces and the supporting roof visible.
    let left=Infinity,right=-Infinity;
    for(const f of [base,s.largest.removed,s.floors.at(-2)]){
      const offset=(f.x-base.x-f.z+base.z)*.83,half=(f.w+f.d)*.415;
      left=Math.min(left,offset-half);right=Math.max(right,offset+half);
    }
    zoom=Math.min(2.4,330/(right-left));
    cx=180-zoom*(left+right)*.5;
  }
  const top=s.showCut?clamp(470-zoom*ground,175,275):
    s.closeup?Math.max(180,474-ground):y+end*(474+s.tail*.55-zoom*ground-y);
  if(end&&top+zoom*ground<675+s.tail){
    c.save();c.globalAlpha=end;
    const px=cx+zoom*(rx-rz)*.83,py=top+zoom*ground;
    rect(c,-2,py-32,364,632+s.tail-py,'#398f89');
    rect(c,-2,py-32,364,6,'#7dc98c');
    rect(c,-2,py+45,364,130+s.tail,'#34305e');
    rect(c,-2,py+49,364,5,'#ffb847');
    for(let i=0;i<360;i+=42)rect(c,i,py+81,26,4,'#fff6c1');
    const w=104+zoom*24;
    poly(c,[px-w,py,px,py-60,px+w,py,px,py+60],'#96e895',ink,2);
    poly(c,[px-w,py,px,py+60,px+w,py,px+w,py+9,px,py+69,px-w,py+9],'#5b61a0',ink,2);
    for(const i of [-1,1]){
      const x=px+i*(w+9);
      rect(c,x-4,py-18,8,35,'#82454c',2);
      for(let j=0;j<3;j++){
        const dy=py-j*13-12,k=19-j*3;
        poly(c,[x-k,dy,x,dy-31,x+k,dy],['#126c69','#169b79','#52d57a'][j],ink,1.3);
      }
    }
    c.restore();
  }
  c.translate(cx,top);c.scale(zoom,zoom);c.translate(-180,-y);
  const falling=clamp((s.lock-.065)/.095,0,1);
  const target=landing(s);
  function show(f,live=false){
    const dx=f.x-base.x,dz=f.z-base.z;
    const elevation=live?lift:f===base||'t' in f?lift*falling*falling:0;
    const u=180+(dx-dz)*.83,v=y+(dx+dz)*.3735+(base.i-f.i)*26-elevation;
    if(!end&&v>657+s.tail)return;
    const fragment='t' in f;
    const key=live?'moving-floor':fragment?'piece'+f.slot:'floor'+(s.closeup?f.i%22:(f.i%15+15)%15);
    if(live){
      const aligned=target==='center'&&s.lock<=0;
      shadow(c,base,180,y,u,v+26+lift,aligned);
      if(aligned)poly(c,projection(f,u,v+26),'#61ffde88','#94ffed',3);
    }
    tile(c,key,u-106,v-52,212,130,t=>{
      const prev=!live&&!fragment&&f.i>0&&floorAt(s,f.i-1);
      floor(t,106,52,f,live,prev&&(f.w>prev.w+.01||f.d>prev.d+.01));
    },live?base:s.closeup?f.i:f);
    if(live&&target==='cut')cutCap(c,tile,s,f,u,v);
    if(live&&s.contrast){
      const shape=projection(f,u,v);
      poly(c,shape,null,'#140c2c',5);
      poly(c,shape,null,'#fff',2);
    }
    if(live&&s.lock<=0&&target!=='cut'){
      badge(c,tile,u,v,target==='center'?'check':'cross',target==='center'?30:24);
    }
  }
  if(end&&!s.closeup&&s.n>=15)overview(c,s,tile,base,y,spacing);
  for(const f of s.floors)if(!end||f.i>=first.i)show(f);
  if(s.showCut){
    const removed=s.largest.removed,dx=removed.x-base.x,dz=removed.z-base.z;
    stripes(c,tile,projection(removed,180+(dx-dz)*.83,y+(dx+dz)*.3735));
  }
  if(s.centered!==undefined&&s.time-s.centered<.4&&!s.reduced){
    const t=(s.time-s.centered)*2.5;
    c.save();c.globalAlpha=1-t;
    const ring={w:base.w+t*44,d:base.d+t*44};
    poly(c,projection(ring,180,y),null,s.streak%3?'#fffbd3':'#63ffde',3);
    c.restore();
  }
  for(const p of s.drop){
    const t=Math.max(0,p.t-.06)+end;
    if(t>=.85)continue;
    c.save();c.translate(180+p.sign*t*100,300+t*t*790);
    c.rotate(p.sign*t*t*1.35);c.translate(-180,-300);
    c.globalAlpha=clamp(1.7-p.t*2,0,1);show(p);c.restore();
  }
  if(!s.over&&!falling){
    const moving={...base,i:base.i+1};
    const tiny=base[s.axis?'d':'w']<6;
    if(!tiny||target!=='center')moving[s.axis?'z':'x']+=s.offset;
    show(moving,true);
  }
  c.restore();
}
