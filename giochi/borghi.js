import {ramp,scene,badge,clamp,rect,poly,oval,dot,path,sky,house,ink,milk,gold,burst,reward,pick,text,star} from './arte.js?v=11';
export const anchor=.88;
export const hint='Trascina e rilascia su una casa uguale';
export const rules='Trascina e rilascia. La sagoma mostra il primo contatto. La spunta indica una coppia uguale. Due case uguali si uniscono, due cupole spariscono. Le stelle numerate collegano le fusioni in cascata. Le bolle cadono sempre più veloci. Se superi la linea per due secondi, il borgo è pieno.';
// The lesson builds a pair in the middle over two moves. The opening
// gesture instead lands on the matching house already on the right.
const rightHouse=294;
export const opening={x:180,y:193,dx:rightHouse-180};
export const demo=[
 {text:'Trascina verso il centro e lascia la prima casa.',x:85,y:336,dx:90,wait:0,after:1.4},
 {text:'Fai cadere una casa uguale sulla prima. Ecco un nuovo edificio!',x:270,y:316,dx:-90,wait:0,after:1.65}
];
const radius=[18,23,29,36,43,51,60,70,82,95];
const colors=['#ffc32b','#59e5ca','#ff8570','#66b0ff','#ce8afa','#77ce59','#fd86c9','#ffae52','#8863f0','#41d6ff'];
const names=['Casetta','Villa','Palazzo','Torre','Castello','Giardino','Hotel','Museo','Cattedrale','Cupola'];
const L=21,R=339,B=575,line=162;
export function create(rng){
  const pieces=[[1,45],[2,98],[2,262],[1,315],[0,66],[0,rightHouse]].map(([k,x],i)=>piece(k,x,B-radius[k]-(i>3?38:0)));
  return scene({pieces,x:180,current:0,next:0,cool:0,high:0,best:2,drops:0,chain:[]},rng);
}
export const info=s=>names[s.best]+' · Liv. '+(s.best+1)+'/10';
export function aim(s,x){s.x=clamp(x,L+radius[s.current],R-radius[s.current]);}
function piece(k,x,y){return {k,x,y,vx:0,vy:0,angle:0,omega:0,r:radius[k],age:0,hitAge:-1,squash:0,normal:0};}
export const pace=s=>1+.68*ramp(Math.max(0,s.drops-3),26);
// First contact on the vertical ray. The actual bounce and rolling remain
// entirely in the physics solver, even when the guide touches a moving bubble.
export function landing(s){
  const r=radius[s.current];
  let y=B-r,match=false;
  for(const p of s.pieces){
    const dx=p.x-s.x,span=p.r+r;
    if(Math.abs(dx)>=span)continue;
    const touch=p.y-Math.sqrt(span*span-dx*dx);
    if(touch<y){y=touch;match=p.k===s.current;}
  }
  return {y:Math.max(107,y),r,match};
}
export function act(s,x){
  if(s.cool>0)return;
  aim(s,x);s.pieces.push(piece(s.current,s.x,105));
  s.drops++;s.cool=.43/pace(s);s.current=s.next;
  // The next piece remains visible. Larger pieces enter the pool later.
  s.next=pick(s,s.drops<5?2:s.drops<12?3:s.drops<32?4:5);
  aim(s,s.x);s.tone=1;
}
// Every step in a cascade shares the existing 0.72 s clock. Record
// locations only at a merge, never per frame or as a screenshot.
function trace(s,x,y,points){
  if(s.combo===1){
    s.chain.length=0;
    s.chainPoints=0;
  }
  s.chainPoints+=points;
  if(s.combo>(s.bestChain?.count||1)){
    s.bestChain={count:s.combo,tick:Math.round(s.time*60)};
  }
  // Separate consecutive stars even when two merges occur at the same
  // position in one physics step. Keep only the last five visible.
  if(s.chain.length===5)s.chain.shift();
  let bx,by;
  for(let i=0;i<13;i++){
    const angle=i*2.4,r=22+4*i;
    bx=clamp(x+r*Math.sin(angle),38,322);
    by=clamp(y-r*Math.cos(angle),194,556);
    if(!s.chain.some(p=>(bx-p.bx)**2+(by-p.by)**2<34*34))break;
  }
  s.chain.push({x,y,bx,by,n:s.combo});
}
export function highlight(s,end){
  return s.bestChain?Math.min(end,s.bestChain.tick+30):0;
}
function merge(s,a,b){
  const k=a.k+1;
  a.gone=b.gone=true;
  const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5;
  if(k<radius.length){
    const p=piece(k,clamp(x,L+radius[k],R-radius[k]),Math.min(y,B-radius[k]));
    p.vy=Math.min(-50,(a.vy+b.vy)*.38);p.vx=(a.vx+b.vx)*.43;
    p.omega=clamp(.65*((a.omega+b.omega)*.5+
      ((b.x-a.x)*(b.vy-a.vy)-(b.y-a.y)*(b.vx-a.vx))/(2*p.r*p.r)),-7,7);
    s.pieces.push(p);s.best=Math.max(s.best,k);
  }
  s.combo=s.time-s.lastMerge<.72?s.combo+1:1;
  s.lastMerge=s.time;
  s.ripple={x,y,k,r:a.r,color:colors[a.k]};
  trace(s,x,y,k*k);
  // A powerful fusion nudges nearby houses. The impulse fades with distance.
  if(k>=3){
    for(const p of s.pieces){
      if(p.gone||p.age===0)continue;
      const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy)||1;
      const energy=Math.max(0,1-d/(p.r+2.6*a.r))*Math.min(83,18+10*k);
      p.vx+=dx/d*energy;p.vy+=dy/d*energy*.65;p.omega+=dx/d*energy*.02;
    }
  }
  if(s.combo===1)burst(s,x,y,colors[a.k],9);
  reward(s,k*k,'',2+k%4);
}
function compression(p,speed,nx,ny){
  if(speed<62)return;
  p.squash=Math.min(.16,speed*.00038);p.hitAge=p.age;
  p.normal=Math.atan2(ny,nx);
}
function wall(p,nx,ny){
  // Normal points out of the bin. A solid disk has I = m·r²/2.
  const approach=p.vx*nx+p.vy*ny;
  if(approach<=0)return;
  compression(p,approach,nx,ny);
  const impulse=approach*(approach>55?1.26:1);
  const slip=-ny*p.vx+nx*p.vy+p.omega*p.r;
  const drag=clamp(-slip/3,-.38*impulse,.38*impulse);
  p.vx-=nx*impulse+ny*drag;
  p.vy+=nx*drag-ny*impulse;
  p.omega+=2*drag/p.r;
  if(ny===1){p.vx*=.985;p.omega*=.985;}
}
function walls(p){
  if(p.x-p.r<L){p.x=L+p.r;wall(p,-1,0);}
  if(p.x+p.r>R){p.x=R-p.r;wall(p,1,0);}
  if(p.y+p.r>B){p.y=B-p.r;wall(p,0,1);}
}
// Process a full pass together. Passing separate coordinates, distance
// and radii to a function for every contact creates short-lived numbers
// on some engines. Keep the original pair order for saved replays.
// A merged bubble enters only on the next pass.
function contacts(s){
  const list=s.pieces,n=list.length;
  let changed=false;
  for(let i=0;i<n;i++){
    const a=list[i];if(a.gone)continue;
    for(let j=i+1;j<n;j++){
      const b=list[j];if(b.gone)continue;
      const span=a.r+b.r,dy=b.y-a.y,dx=b.x-a.x;
      if(Math.abs(dy)>=span||Math.abs(dx)>=span)continue;
      const d2=dx*dx+dy*dy;
      if(d2>=span*span)continue;
      if(a.k===b.k){merge(s,a,b);changed=true;break;}
      const dist=Math.sqrt(d2);
      const nx=dist?dx/dist:1,ny=dist?dy/dist:0;
      const alpha=b.r*b.r/(b.r*b.r+a.r*a.r),beta=1-alpha;
      const overlap=span-dist;
      a.x-=nx*overlap*alpha;a.y-=ny*overlap*alpha;
      b.x+=nx*overlap*beta;b.y+=ny*overlap*beta;
      const vx=b.vx-a.vx,vy=b.vy-a.vy;
      const closing=-(vx*nx+vy*ny);
      if(closing<=0)continue;
      compression(a,closing,nx,ny);compression(b,closing,nx,ny);
      const normal=closing*(closing>48?1.23:1);
      // Static friction couples lateral motion and spin until the surfaces slide.
      const slip=-ny*vx+nx*vy-a.omega*a.r-b.omega*b.r;
      const tangent=clamp(-slip/3,-.36*normal,.36*normal);
      const ix=nx*normal-ny*tangent,iy=ny*normal+nx*tangent;
      a.vx-=ix*alpha;a.vy-=iy*alpha;
      b.vx+=ix*beta;b.vy+=iy*beta;
      a.omega-=2*tangent*alpha/a.r;b.omega-=2*tangent*beta/b.r;
    }
  }
  if(changed)s.pieces=list.filter(p=>!p.gone);
}
function integrate(s,d){
  for(const p of s.pieces){
    p.age+=d;p.vy=Math.min(570,p.vy+d*965);
    p.x+=p.vx*d;p.y+=p.vy*d;
    p.angle+=p.omega*d;p.omega*=.997;p.vx*=.999;
    walls(p);
  }
  for(let pass=0;pass<3;pass++){
    contacts(s);
    for(const p of s.pieces)walls(p);
  }
}
export function update(s,d){
  s.cool=Math.max(0,s.cool-d);
  // Run physics faster, keeping the small collision steps. Deliberation
  // and the two-second overflow warning always use real time.
  const dt=d*pace(s);
  const steps=Math.max(2,Math.ceil(dt*120));
  for(let i=0;i<steps;i++)integrate(s,dt/steps);
  const high=s.pieces.some(p=>p.age>.8&&p.y-p.r<line&&Math.abs(p.vy)<80);
  s.high=high?s.high+d:0;
  if(s.high>=2)s.over='Una bolla è rimasta sopra la linea rossa. Unisci le case più in alto per fare spazio.';
}
function bubble(c,k){
  const color=colors[k];
  dot(c,60,60,57,ink);dot(c,60,59,54,color);
  dot(c,60,56,48,'#ffffff50',milk,2);
  if(k<3)house(c,60,84,1.14,k,25+k*6);
  else if(k===3||k===6){
    house(c,43,84,.8,2,47);house(c,76,88,1,k%6,55);
  }else if(k===5){
    for(const i of [35,59,83]){rect(c,i-5,57,9,29,ink);dot(c,i,i===59?38:56,18,'#37aa75',ink,2);}
    house(c,55,89,.74,2,19);
  }else{
    rect(c,30,51,60,37,milk,2,ink,3);
    for(let i=0;i<4;i++)rect(c,34+14*i,58,8,27,'#6950ba',3,ink);
    if(k===9||k===8){
      dot(c,60,46,24,k===9?gold:'#f76c93',ink,3);rect(c,31,45,58,9,milk,2,ink,2);star(c,60,19,10,gold,ink);
    }else if(k===7)poly(c,[21,54,60,24,99,54],'#ee6d45',ink,3);
    else for(const i of [33,86])house(c,i,87,.66,1,65);
  }
}
function lens(c){
  const g=c.createRadialGradient(40,34,12,60,60,56);
  g.addColorStop(0,'#ffffff14');g.addColorStop(.62,'#ffffff00');
  g.addColorStop(.91,'#3417694a');g.addColorStop(1,'#34094599');
  dot(c,60,60,56,g);
  c.beginPath();c.arc(60,60,48,3.54,4.52);c.lineWidth=7;c.strokeStyle='#ffffffa3';c.stroke();
  oval(c,35,23,9,5,'#fff');dot(c,21,39,3,milk);
  c.beginPath();c.arc(60,60,48,.15,.86);c.lineWidth=3;c.strokeStyle='#fffd';c.stroke();
}
// Reuse the painting functions as well as the bitmaps. Small bubbles
// keep enough resolution for the number, even when they rotate.
const sprites=radius.map((r,k)=>{
  const a=Math.max(42,r);
  const base=t=>{t.scale(a/60,a/60);bubble(t,k);};
  const glass=t=>{
    t.scale(a/60,a/60);lens(t);
    dot(t,60,92,16,ink);text(t,60,91,k+1,21,milk,'');
  };
  const bold=t=>{
    t.scale(a/60,a/60);lens(t);
    const large=k<4;
    dot(t,60,large?85:91,large?28:20,'#140c2c','#fff',3.5);
    text(t,60,large?84:90,k+1,large?42:27,'#fff','');
  };
  return {a,base,glass,bold,faceKey:'bubble'+k,glassKey:'gloss'+k,boldKey:'bold-gloss'+k};
});
function show(c,tile,k,x,y,r,angle=0,contrast=false){
  const sprite=sprites[k],a=sprite.a;
  c.save();c.translate(x,y);
  if(r!==a)c.scale(r/a,r/a);
  if(angle)c.rotate(angle);
  tile(c,sprite.faceKey,-a,-a,a*2,a*2,sprite.base);
  // Only the building rolls. The glass and the number remain upright.
  if(angle)c.rotate(-angle);
  tile(c,contrast?sprite.boldKey:sprite.glassKey,-a,-a,a*2,a*2,contrast?sprite.bold:sprite.glass);
  c.restore();
}
function connectors(c,s,tile){
  if(s.chain.length<2)return;
  const age=s.time-s.lastMerge;
  if(age>=.94)return;
  c.save();
  if(!s.reduced)c.globalAlpha=Math.min(1,(.94-age)*5);
  const chain=s.chain;
  for(let i=0;i<chain.length;i++){
    const p=chain[i];
    if(i){
      const prev=chain[i-1];
      const link=[prev.bx,prev.by,p.bx,p.by];
      path(c,link,ink,5);path(c,link,'#ffec6e',2.4);
    }
    path(c,[p.x,p.y,p.bx,p.by],ink,2);
    dot(c,p.x,p.y,3,ink,milk,1);
  }
  // The number and size change only on a merge. Reuse up to five
  // small squares instead of allocating one image for each chain.
  for(let i=0;i<chain.length;i++){
    const p=chain[i];
    tile(c,'pin'+i,p.bx-20,p.by-20,40,40,t=>{
      const large=i===chain.length-1,r=large?20:16;
      const fill=large?'#ffcd26':'#fffbd9';
      star(t,20,21,r-2,fill,ink,2.4);
      dot(t,20,21,r*.56,fill,ink,1.3);
      text(t,20,21,p.n,large?16:13,'#23103b','');
    },s.ripple);
  }
  c.restore();
}
function warning(c,s){
  if(s.high<.12)return;
  // Count only continuous overflow, using the same clock as the loss.
  const left=clamp(1-s.high/2,0,1);
  rect(c,20,line-5,320,10,'#311431',5,'#fff',1.5);
  if(left>0)rect(c,22,line-3,316*left,6,s.contrast?'#fff336':'#ff5169',3);
  // Put the clock above the line, clear of the incoming bubble.
  const x=s.x>180?51:309;
  const y=line-29;
  rect(c,x-27,y-16,54,32,'#8e0b36',16,milk,2);
  dot(c,x-10,y,9,null,milk,2);
  path(c,[x-10,y-5,x-10,y,x-6,y+2],milk,2);
  text(c,x+11,y+1,Math.ceil(2*left),20,milk,'');
}
function summary(c,s,tile){
  if(!s.drops)return;
  const y=Math.max(86-s.pad,52-s.pad*.56);
  // On short screens keep both cards away from the draggable bubble.
  const tight=s.pad<70;
  const left=!tight||s.x>=180;
  const x=left?70:290;
  const next=left?291:69;
  const recent=s.chain.length>0&&s.time-s.lastMerge<.94;
  if(tight&&recent){
    rect(c,x-64,y-18,128,36,'#29104df7',18);
    star(c,x-46,y,15,gold,ink,1.4);dot(c,x-46,y,9,gold);
    text(c,x-46,y+1,s.combo,13,ink,'');
    text(c,x-10,y+1,'+'+s.chainPoints,14,'#ffe16a','');
    path(c,[x+13,y-5,x+18,y,x+13,y+5],milk,2);
    show(c,tile,s.next,x+41,y,15,0,s.contrast);
    return;
  }
  const pos=tight?x:next;
  tile(c,'next',pos-55,y-19,110,38,t=>{
    rect(t,0,0,110,38,'#29104dcb',19);
    text(t,38,19,'Dopo',13,milk,'');
  },globalThis.GameI18n?.locale);
  show(c,tile,s.next,pos+32,y,18,0,s.contrast);
  if(!recent)return;
  rect(c,x-56,y-19,112,38,'#29104df7',19,'#fff3b1',1.6);
  if(s.combo>1){
    star(c,x-31,y,16,gold,ink,1.4);
    dot(c,x-31,y,9,gold);
    text(c,x-31,y+1,s.combo,13,ink,'');
    text(c,x+17,y+1,'+'+s.chainPoints,17,'#ffe16a','');
  }else{
    if(s.ripple.k===10)star(c,x-30,y,16,gold,milk,1.5);
    else show(c,tile,s.ripple.k,x-30,y,16,0,s.contrast);
    text(c,x+15,y+1,'+'+s.chainPoints,17,'#ffe16a','');
  }
}
export function draw(c,s,tile,intro){
  tile(c,'bg',0,-s.pad,360,600+s.pad+s.tail,c=>{
    c.save();c.scale(1,(600+s.pad+s.tail)/600);sky(c,'dusk');c.restore();
    c.translate(0,s.pad);
    rect(c,12,134,336,450,'#f3faffba',19,ink,4);
    rect(c,21,141,318,434,'#fff7ef9e',15,milk,3);
    rect(c,16,563,328,18,'#521f82',8);
    rect(c,16,563,328,7,gold,4);

    path(c,[20,157,20,545,26,559],milk,3);
  });
  if(s.contrast)path(c,[21,line,339,line],'#140c2c',6);
  c.setLineDash([6,5]);path(c,[21,line,339,line],s.contrast?'#fff':s.high?'#f80c3c':'#d74869',s.high?4:2);
  const target=landing(s);
  path(c,[s.x,115,s.x,target.y],'#38126078',2);c.setLineDash([]);
  if((s.drops||intro==='aim')&&!s.cool&&target.y>145){
    dot(c,s.x,target.y,target.r-1,target.match?'#65f0ba5c':'#ffffff41',target.match?'#047455':'#4c337498',2);
    if(s.contrast&&target.match)badge(c,tile,s.x,target.y,'check',25);
    else if(target.match)path(c,[s.x-7,target.y,s.x-2,target.y+5,s.x+8,target.y-6],'#006953',3);
  }
  if(s.ripple&&!s.reduced&&s.time-s.lastMerge<.38){
    const {x,y,r,color}=s.ripple,t=(s.time-s.lastMerge)/.38;
    c.save();c.globalAlpha=1-t;
    dot(c,x,y,r*(1.15+t*1.4),null,color,4);
    if(!s.low&&s.combo>1)for(let i=0;i<6;i++){
      const a=i*Math.PI/3+t*.55;
      star(c,x+Math.cos(a)*r*(1+t),y+Math.sin(a)*r*(1+t),4+2*t,gold,milk,1);
    }
    c.restore();
  }
  for(const p of s.pieces){
    if(!s.low&&!s.reduced&&p.vy>50&&p.y+p.r>B-64){
      const gap=Math.max(0,B-p.y-p.r);
      oval(c,p.x,B,p.r*.86-gap*.12,3,'#45126742');
    }
    const dt=p.age-p.hitAge,soft=!s.reduced&&dt<.24;
    if(soft){
      const ratio=1-p.squash*Math.cos(dt*26)*Math.exp(-dt*12);
      c.save();c.translate(p.x,p.y);c.rotate(p.normal);c.scale(ratio,1/ratio);
      c.rotate(-p.normal);c.translate(-p.x,-p.y);
    }
    show(c,tile,p.k,p.x,p.y,p.r*(p.age<.2&&!s.reduced?1+.1*Math.sin(p.age*15):1),p.angle,s.contrast);
    if(soft)c.restore();
  }
  // Do not superimpose two building numbers during the release.
  if(!s.cool||target.y>=107+target.r){
    if(s.cool)c.globalAlpha=.36;
    show(c,tile,s.current,s.x,107,target.r,0,s.contrast);c.globalAlpha=1;
  }
  connectors(c,s,tile);
  summary(c,s,tile);
  if(intro==='opening'&&!s.drops){
    const p=s.pieces.find(v=>v.k===s.current&&v.x===rightHouse);
    if(p){
      dot(c,p.x,p.y,p.r+5,null,ink,6);
      dot(c,p.x,p.y,p.r+5,null,gold,3);
      badge(c,tile,p.x,p.y-p.r-22,'check',26);
    }
  }
  if(!s.drops&&intro!=='aim'){
    text(c,180,253,'Uguali si uniscono',18,ink,'');
    for(const [x,k] of [[91,0],[176,0],[267,1]])show(c,tile,k,x,309,k?39:28,0,s.contrast);
    text(c,133,310,'+',22,ink,'');text(c,216,310,'=',22,ink,'');
  }
  warning(c,s);
}
