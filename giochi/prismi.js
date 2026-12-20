import {scene,clamp,mix,rect,poly,oval,dot,path,grad,star,reward,pick,seeded,text} from './arte.js?v=3';

export const anchor=.46;
export const hint='Tocca il centro per aprire un varco';
export const rules='Attraversi il centro del mirino. Colpisci lì per aprire un foro. Se la strada è libera risparmia il tiro. Una stella restituisce tre sfere, un urto ne costa tre.';
export const demo=[
  {text:'Mira al centro. La sfera apre un foro soltanto dove colpisce.',x:180,y:271,after:1.55},
  {text:'Questa stella è sul percorso. Colpiscila per recuperare tre sfere.',x:180,y:271,wait:.35,after:2.29},
  {text:'Il centro è libero. Lascia passare i vetri laterali senza tirare.',skip:true,after:2.25}
];
export const info=s=>s.lights+(s.lights===1?' sfera':' sfere')+'  ·  '+(s.n+1)+'ª arcata';
const horizon=271,TAU=Math.PI*2;
function gate(s){
  const n=s.n;
  s.z=n?0:.51;
  const side=pick(s,2)?1:-1;
  function pane(x,w,h,prize=false,swing=0){
    return {x,w,h,prize,swing,holes:[],key:{},y:96-h/2};
  }
  if(n%5===2)s.panes=[pane(-94,107,178),pane(94,107,198,n>3)];
  else if(n%7===4)s.panes=[pane(-side*108,62,165),pane(side*28,132,191,true)];
  else if(n%7===6)s.panes=[pane(0,218,58),pane(-side*98,64,200,true)];
  else s.panes=[pane(n<2?0:side*18,n<2?220:176,192,n%2===1,n>=5?26:0)];
  s.touched=false;
}
export function create(rng){
  const s=scene({lights:12,n:0,z:0,chain:0,shots:[],shards:[],active:false,travel:0,crash:0,loss:0,flash:0,ending:''},rng);
  gate(s);return s;
}
const scale=s=>.56/(1-.909*s.z);
const position=(s,p)=>p.x+p.swing*Math.sin(s.time*2.15);
const tempo=s=>.38+Math.min(.57,s.n*.022);
function location(s,p){
  const k=scale(s);
  return {x:180+k*position(s,p),y:horizon+p.y*k,w:p.w*k,h:p.h*k,k};
}
function inside(h,x,y){
  if(Math.abs(x-h.x)>h.r||Math.abs(y-h.y)>h.r)return false;
  let result=false;
  for(let i=0,j=h.edge.length-1;i<h.edge.length;j=i++){
    const [u,v]=h.edge[i],[a,b]=h.edge[j];
    if((v>y)!==(b>y)&&x<u+(a-u)*(y-v)/(b-v))result=!result;
  }
  return result;
}
// Coordinates are local to the moving pane. The outline tested here is the
// very same polygon cut out of its texture, including overlapping holes.
export function solid(p,x,y){
  if(Math.abs(x)>p.w/2||Math.abs(y)>p.h/2)return false;
  return !p.holes.some(h=>inside(h,x,y));
}
export function blocked(s){
  for(const p of s.panes){
    const x=-position(s,p),y=-p.y;
    if(solid(p,x,y))return p;
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      if(solid(p,x+Math.cos(a)*10,y+Math.sin(a)*10))return p;
    }
  }
  return null;
}
export function act(s,x,y){
  if(s.ending||!s.lights||s.shots.length>=4||s.crash>.54)return;
  s.active=true;
  const k=scale(s);
  // Fixed ray and time of flight. A moving target can escape a shot.
  const shot={u:(x-180)/k,v:(y-horizon)/k,t:0,duration:.056+.21*(1-.909*s.z)};
  s.lights--;s.shots.push(shot);s.tone=1;
}
function fracture(s,p,x,y,r){
  const a=location(s,p),edge=[],rays=[];
  const count=s.low?12:18;
  for(let i=0;i<count;i++){
    const angle=(i+s.rng()*.52)*TAU/count;
    const dx=Math.cos(angle)*r,dy=Math.sin(angle)*r,q=.78+s.rng()*.22;
    const u=clamp(x+dx*q,-p.w/2,p.w/2),v=clamp(y+dy*q,-p.h/2,p.h/2);
    edge.push([u,v]);
    if(i%2===0)rays.push([u,v,u+dx*.32,v+dy*.39,u+dx*.57+4,v+dy*.63-4]);
  }
  p.holes.push({x,y,r,edge,rays});p.key={};
  for(let i=0;i<count;i++){
    const [u,v]=edge[i],[b,d]=edge[(i+1)%count];
    const cx=(u+b+x)/3,cy=(v+d+y)/3;
    const dx=(cx-x)*a.k,dy=(cy-y)*a.k;
    s.shards.push({x:a.x+cx*a.k,y:a.y+cy*a.k,t:0,
      pts:[[-dx,-dy],[(u-cx)*a.k,(v-cy)*a.k],[(b-cx)*a.k,(d-cy)*a.k]],
      vx:dx*2.4+(s.rng()-.5)*140,vy:dy*1.6-65-s.rng()*125,
      spin:(s.rng()-.5)*16,tilt:(s.rng()-.5)*18,depth:s.rng()*1.14-.52});
  }
  const max=s.low?32:60;
  if(s.shards.length>max)s.shards.splice(0,s.shards.length-max);
}
function impact(s,b){
  for(const p of s.panes){
    const x=b.u-position(s,p),y=b.v-p.y;
    if(!solid(p,x,y))continue;
    const bonus=p.prize&&Math.hypot(x,y)<24;
    if(bonus){s.lights+=3;s.flash=.75;p.prize=false;}
    fracture(s,p,x,y,34);
    if(p.prize&&!solid(p,0,0))p.prize=false;
    reward(s,s.touched?0:1,'',bonus?5:3);
    s.touched=true;return;
  }
}
function cross(s){
  const p=blocked(s);
  if(p){
    fracture(s,p,-position(s,p),-p.y,49);
    s.chain=0;s.crash=.86;s.loss=Math.min(s.lights,3);
    s.lights-=s.loss;s.tone=6;
    if(!s.lights)s.ending='Hai urtato il vetro. Apri un foro davanti a te, nel centro del mirino.';
  }else{
    s.chain++;reward(s,2+Math.min(4,Math.floor(s.chain/3)),'',4);
  }
  s.n++;gate(s);
}
export function update(s,d){
  if(!s.active)return;
  s.flash=Math.max(0,s.flash-d);s.crash=Math.max(0,s.crash-d);
  for(let i=s.shards.length-1;i>=0;i--){
    const f=s.shards[i];
    f.t+=d;f.x+=f.vx*d;f.vy+=d*840;f.y+=f.vy*d;
    if(f.t>.84||f.y>690+s.tail)s.shards.splice(i,1);
  }
  if(s.ending){if(!s.crash)s.over=s.ending;return;}
  const dt=d*(s.crash>.54 ? .17:1);
  s.travel+=dt*(1.16+Math.min(2.9,s.n*.13));
  s.z=Math.min(1,s.z+dt*tempo(s));
  for(let i=s.shots.length-1;i>=0;i--){
    const b=s.shots[i];
    b.t+=d/b.duration;
    if(b.t>=1){s.shots.splice(i,1);impact(s,b);}
  }
  if(s.z>=1){
    s.shots.length=0;
    if(s.lights)cross(s);
  }
  if(!s.ending&&!s.lights&&!s.shots.length)s.over='Sfere finite. Mira alle stelle dorate e lascia stare i vetri fuori dal percorso.';
}

function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'#fffff300');
  dot(c,x,y,r,g);
}
function skyline(c,s){
  const end=600+s.tail;
  rect(c,0,-s.pad,360,end+s.pad,grad(c,-s.pad,392,'#1c527e','#649eca','#bfdedc','#ffdda4','#e1e9d8','#7ebdca'));
  glow(c,232,174,157,'#fff6d0');
  dot(c,232,174,27,'#fffdec');
  const rng=seeded(709);
  for(let i=0;i<3;i++){
    const far=['#9cbbca50','#5587a46b','#225677b0'][i];
    for(let x=-15;x<360;){
      const w=10+rng()*22+i*6;
      const h=21+rng()*72+Math.abs(x-170)*.26;
      const y=315-h;
      if(Math.abs(x-165)>i*54){
        rect(c,x,y,w,h,far);
        if(rng()<.54){
          rect(c,x+w*.25,y-7,w*.48,7,far);
          rect(c,x+w*.44,y-23,1,16,far);
        }else poly(c,[x,y,x+w/2,y-13,x+w,y],far);
        rect(c,x+(x<180?w*.74:0),y,w*.26,h,'#ffecbb5e');
        for(let j=6;j<h;j+=8)rect(c,x+2,y+j,w*.6,1,'#fffff437');
      }
      x+=w+2;
    }
  }
  rect(c,0,203,360,133,grad(c,203,336,'#ffefcf00','#f7f0d7b0','#ffedc8'));
  // The viaduct and its reflection share a single vanishing point.
  rect(c,0,300,360,end-300,grad(c,300,end,'#fdf2d3','#aac8d2','#487f9d','#173e61'));
  for(const sign of [-1,1]){
    c.save();c.translate(180,horizon);c.scale(sign,1);
    const floor=grad(c,28,186,'#eddbbd','#6298ac','#0e4563');
    poly(c,[0,0,181,70,181,151],floor);
    poly(c,[0,0,181,145,181,149],'#fffae7');
    poly(c,[0,0,181,149,181,166],'#3465807a');
    poly(c,[0,0,181,169,181,172],'#e1fffda1');
    poly(c,[0,0,245,520,280,520,180,218],'#2952722d');
    poly(c,[0,0,242,520,235,520],'#eaf6ff46');
    c.restore();
  }
  glow(c,180,276,66,'#fff7dd');
  poly(c,[170,277,187,276,427,780,261,780],'#fff4c921');
  poly(c,[175,272,185,276,314,780,242,780],'#fff5ce2a');
}
function approach(c,s){
  for(let i=0;i<6;i++){
    const w=34/(1-(i+s.travel%1)*.164);
    if(w>620)continue;
    c.globalAlpha=clamp((w-34)/24,0,1);
    const y=horizon+w*.805;
    if(w<204){
      for(const sign of [-1,1]){
        const x=180+sign*w,l=sign*w*.13,h=w*1.72;
        poly(c,[x,y,x,y-h,x+l,y-h*.96,x+l,y-.05*w],'#34607a9c');
        poly(c,[x,y-h,x-l*.13,y-h*.97,x-l*.13,y,x,y],sign>0?'#ffffdd':'#b8e3ee');
        poly(c,[x,y,x+l,y-.05*w,x+l,y+w*.65,x,y+w*.78],'#0954771f');
      }
    }
    path(c,[180-w,y,180+w,y],'#234b652e',.4+w*.005);
    path(c,[180-w,y+1,180+w,y+1],'#fff5d54d',.5+w*.003);
  }
  c.globalAlpha=1;
}
function glass(c){
  const g=c.createLinearGradient(36,0,177,200);
  g.addColorStop(0,'#468cac9e');g.addColorStop(.29,'#b4f4ffc0');g.addColorStop(.6,'#269ec26b');g.addColorStop(1,'#055580be');
  rect(c,0,0,220,180,g);
  rect(c,0,0,220,180,grad(c,0,180,'#ffffff2e','#97ffff0c','#007caa63'));
  poly(c,[0,0,220,0,215,5,5,5],'#e9ffff');
  poly(c,[0,0,5,5,5,175,0,180],'#135c7c');
  poly(c,[215,5,220,0,220,180,215,175],'#075479');
  poly(c,[0,180,5,175,215,175,220,180],'#69dcea');
  rect(c,2,2,216,176,null,0,'#efffff',1.5);
  rect(c,5,5,210,170,null,0,'#0654789e',1);
  poly(c,[5,131,102,5,158,5,28,175,5,175],'#efffff38');
  poly(c,[39,175,169,5,179,5,49,175],'#f4ffff55');
  poly(c,[98,175,215,22,215,75,139,175],'#ffffff13');
  path(c,[4,63,4,4,151,4],'#ffffff',1.3);
  path(c,[9,176,215,176,215,113],'#ffffffae',.95);
}
function pane(c,s,p,tile){
  const a=location(s,p),w=a.w,h=a.h,x=a.x-w/2,y=a.y-h/2;
  if(x>360||x+w<0||y>600+s.tail)return;
  poly(c,[x,y+h,x+w,y+h,x+w*1.24,y+h*1.65,x-w*.24,y+h*1.65],
    grad(c,y+h,y+h*1.65,'#08476591','#1a769900'));
  c.save();c.translate(x,y);c.scale(w/p.w,h/p.h);
  tile(c,p.holes.length?p.key:'pane'+p.w+'x'+p.h,0,0,p.w,p.h,t=>{
    t.save();t.scale(p.w/220,p.h/180);glass(t);t.restore();
    t.translate(p.w/2,p.h/2);
    for(const hole of p.holes){
      for(const line of hole.rays){
        path(t,line,'#095476b0',1.8);path(t,line,'#e2ffff',.76);
      }
      poly(t,hole.edge.flat(),null,'#055078c9',4);
      poly(t,hole.edge.flat(),null,'#f8ffff',2.4);
    }
    t.globalCompositeOperation='destination-out';
    for(const hole of p.holes)poly(t,hole.edge.flat(),'black');
  });
  const sx=7+(s.travel*.32+.68)%1*(p.w-14);
  glow(c,sx,4,13,'#fff');path(c,[sx-9,3,sx+11,3],'#fff',1.4);
  c.restore();
  if(p.prize){
    glow(c,a.x,a.y,35*a.k,'#fff3ad');
    star(c,a.x,a.y,21*a.k,grad(c,a.y-15,a.y+14,'#fff9c6','#ffc236','#ed8e00'),'#fffddf',2);
  }
}
function sphere(c){
  const g=c.createRadialGradient(25,18,1,34,32,34);
  for(const [f,v] of [[0,'#fff'],[.22,'#d7f0f3'],[.47,'#78bbcc'],[.52,'#1d5778'],[.7,'#102845'],[.91,'#77c1d9'],[1,'#fff']])g.addColorStop(f,v);
  dot(c,34,34,32,g,'#e1faff',1);
  oval(c,25,15,7,3,'#ffffff');
  path(c,[13,44,21,51,29,53],'#ffffffab',1.7);
}
function debris(c,s){
  for(const f of s.shards){
    const t=f.t,u=Math.cos(t*f.spin),v=Math.sin(t*f.spin),a=Math.cos(t*f.tilt),b=Math.sin(t*f.tilt);
    c.beginPath();
    for(let j=0;j<f.pts.length;j++){
      const [x,y]=f.pts[j];
      const k=1/Math.max(.35,1-f.depth*t+x*b/475);
      const px=180+(f.x-180+x*a*u-y*v)*k,py=horizon+(f.y-horizon+x*a*v+y*u)*k;
      if(!j)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.closePath();
    c.globalAlpha=clamp((.84-t)*3,0,1);
    c.fillStyle=Math.abs(a)<.29?'#ffffffed':a<0?'#99edffc9':v<0?'#258bb7b0':'#6dcad9ad';
    c.fill();c.strokeStyle='#edffff';c.lineWidth=1.1;c.stroke();
  }
  c.globalAlpha=1;
}
function ball(c,tile,x,y,r){
  c.save();c.translate(x,y);c.scale(r/32,r/32);
  tile(c,'sphere',-34,-34,68,68,sphere);c.restore();
}
function impactView(c,s,tile){
  const t=.86-s.crash;
  const opacity=clamp(s.crash*5,0,1);
  c.save();
  c.globalAlpha=opacity;
  if(t<.32){
    const g=c.createRadialGradient(180,horizon,76,180,horizon,299);
    g.addColorStop(0,'#ff453000');g.addColorStop(1,'#ff502868');
    rect(c,0,-s.pad,360,600+s.pad+s.tail,g);
  }
  for(let i=0;i<s.loss;i++){
    const u=i-(s.loss-1)/2;
    const x=180+u*(31+146*t);
    const y=horizon-5-(225-Math.abs(u)*79)*t+820*t*t;
    ball(c,tile,x,y,15+12*t);
  }
  text(c,180,185-t*32,'−'+s.loss+(s.loss===1?' sfera':' sfere'),28,'#fff8df','#891c31',6);
  c.restore();
}
function atmosphere(c,s){
  if(s.n<3)return;
  const energy=Math.min(1,(s.n-2)/18);
  const zone=Math.floor(s.n/6)%3;
  const pulse=.5+.5*Math.sin(s.travel*5);
  c.globalAlpha=.22+energy*.32;
  rect(c,0,-s.pad,360,600+s.pad+s.tail,grad(c,-s.pad,600+s.tail,...[
    ['#1a377b','#00e6ff10','#106abe'],['#481762','#ff752e33','#5c214e'],['#071847','#194788cc','#081f57']
  ][zone]));
  c.globalAlpha=1;
  if(s.reduced)return;
  for(let i=0;i<10;i++){
    const f=(i*.39+s.travel*.31)%1;
    const x=180+(i%2?1:-1)*220*f,y=horizon+((i%5)-2)*135*f;
    c.globalAlpha=f*energy*(.48+pulse*.44);
    path(c,[x,y,180+(x-180)*.73,horizon+(y-horizon)*.73],zone===1?'#ffde98':'#bdfbff',1+f);
  }
  c.globalAlpha=1;
}
export function draw(c,s,tile){
  c.save();
  const shake=!s.reduced&&s.crash>.64?(s.crash-.64)*25:0;
  if(shake){c.translate(180+shake*Math.sin(s.time*79),horizon+shake*Math.cos(s.time*74));c.scale(1.05,1.05);c.translate(-180,-horizon);}
  tile(c,'city',0,-s.pad,360,600+s.pad+s.tail,t=>{
    t.translate(0,s.pad);
    skyline(t,s);
  });
  approach(c,s);atmosphere(c,s);
  for(const p of s.panes)pane(c,s,p,tile);
  for(const shot of s.shots){
    const t=shot.t,k=scale(s);
    const x=mix(180,180+shot.u*k,t);
    const y=mix(610+s.tail,horizon+shot.v*k,t)-t*(1-t)*154;
    ball(c,tile,x,y,34-24*t);
  }
  debris(c,s);c.restore();
  if(s.crash)impactView(c,s,tile);
  else{
    const closed=blocked(s);
    const color=closed?'#ffffff':'#41ffbc';
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      c.beginPath();c.arc(180,horizon,11,a-.48,a+.48);
      c.strokeStyle='#073855ac';c.lineWidth=4;c.stroke();
      c.strokeStyle=color;c.lineWidth=2;c.stroke();
    }
    if(!closed)path(c,[175,horizon,179,horizon+4,186,horizon-4],'#106351',2.5);
    if(s.flash)text(c,180,174-(.75-s.flash)*46,'+3 sfere',20,'#fff9c9','#815520');
  }
}
// Short inharmonic partials and a dry launch sound. No audio downloads.
export function sound(context,n){
  const hit=n!==1;
  if(n===4||n===6){
    const osc=context.createOscillator(),gain=context.createGain(),now=context.currentTime;
    osc.frequency.value=n===6?116:220;osc.frequency.exponentialRampToValueAtTime(n===6?30:440,now+.22);
    gain.gain.value=.078;gain.gain.exponentialRampToValueAtTime(.0001,now+.26);
    osc.connect(gain);gain.connect(context.destination);osc.start();osc.stop(now+.28);
    if(n===4)return;
  }
  const frequencies=hit?[827,1390,2537,3620,4803]:[217];
  frequencies.forEach((hz,i)=>{
    const start=context.currentTime+i*.012;
    const oscillator=context.createOscillator(),gain=context.createGain();
    const length=hit ? .29-i*.032:.08;
    oscillator.frequency.value=hz*(n===5?1.19:1);
    if(!hit)oscillator.frequency.exponentialRampToValueAtTime(77,start+length);
    gain.gain.setValueAtTime(hit ? .033/(i+1):.034,start);
    gain.gain.exponentialRampToValueAtTime(.0001,start+length);
    oscillator.connect(gain);gain.connect(context.destination);
    oscillator.start(start);oscillator.stop(start+length+.01);
  });
}
