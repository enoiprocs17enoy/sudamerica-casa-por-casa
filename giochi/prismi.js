import {scene,clamp,mix,rect,poly,oval,dot,path,grad,star,reward,pick,seeded} from './arte.js?v=1';

export const hint='Tocca il vetro per romperlo';
export const rules='Tocca un punto della lastra per lanciare una sfera. Se centri la stella incisa ne recuperi tre. Rompi ogni lastra prima di passarci attraverso o perderai tre sfere.';
export const demo=[
  {text:'Tocca un punto del vetro. La sfera spacca la lastra.',x:150,y:301,after:.88},
  {text:'Mira alla stella dorata per recuperare tre sfere.',x:180,y:280,wait:.32,after:1.04}
];
export const info=s=>(s.notice>0?s.change+'   ·   ':'')+s.lights+(s.lights===1?' sfera':' sfere');
const horizon=271;

function gate(s){
  const n=s.n;
  s.z=n?0:.53;
  const pair=n>=4&&n%3===1;
  const w=pair?104:n>1&&n%4===2?126:214;
  const first=n<2?0:pick(s,2)?1:-1;
  s.panes=Array.from({length:pair?2:1},(_,i)=>({
    x:pair?(i?56:-56):first*(w<180?48:15),
    w,h:pair?(i?150:205):n%4===2?198:174,
    prize:n%2===1&&i===0,
    swing:n>=3&&!pair?1:0
  }));
  s.wait=0;
}
export function create(rng){
  const s=scene({lights:12,n:0,z:0,chain:0,shots:[],shards:[],active:false,travel:0},rng);
  gate(s);return s;
}
function location(s,p){
  const k=.58/(1-s.z*.79)*(s.n?Math.min(1,.27+s.z*5):1);
  const x=180+k*(p.x+p.swing*Math.sin(2.4*s.time)*32);
  return {x,y:horizon+(96-p.h/2)*k,w:p.w*k,h:p.h*k,k};
}
export function act(s,x,y){
  if(s.wait||!s.lights||s.shots.length>=3)return;
  s.active=true;
  const shot={x,y,t:0};
  for(const p of s.panes){
    const a=location(s,p);
    if(Math.abs(x-a.x)>a.w*.5+3||Math.abs(y-a.y)>a.h*.5+3)continue;
    if(s.shots.some(b=>b.p===p))return;
    shot.p=p;
    shot.u=clamp((x-a.x)/a.w,-.46,.46);
    shot.v=clamp((y-a.y)/a.h,-.46,.46);
    shot.bonus=p.prize&&Math.hypot(x-a.x,y-a.y)<Math.max(21,27*a.k);
    break;
  }
  s.lights--;s.shots.push(shot);s.tone=1;
}
// Subdivide the actual rectangle around the impact. Neighbouring fragments
// share their original edges, then spin independently in perspective.
function fracture(s,a,x,y){
  const left=a.x-a.w/2,top=a.y-a.h/2;
  const edge=[],inner=[],hit=[x,y];
  const corners=[[left,top],[left+a.w,top],[left+a.w,top+a.h],[left,top+a.h]];
  for(let i=0;i<4;i++){
    const [u,v]=corners[i],[r,t]=corners[(i+1)%4];
    for(let n=0;n<3;n++){
      const f=n?(n+s.rng()*.52-.26)/3:0;
      const ex=mix(u,r,f),ey=mix(v,t,f),q=.21+s.rng()*.39;
      edge.push([ex,ey]);inner.push([mix(x,ex,q),mix(y,ey,q)]);
    }
  }
  function chip(points){
    const cx=points.reduce((sum,p)=>sum+p[0],0)/points.length;
    const cy=points.reduce((sum,p)=>sum+p[1],0)/points.length;
    s.shards.push({x:cx,y:cy,t:0,pts:points.map(p=>[p[0]-cx,p[1]-cy]),
      vx:(cx-x)*1.62+(s.rng()-.5)*140,vy:(cy-y)*1.36-80-s.rng()*140,
      spin:(s.rng()-.5)*14,tilt:(s.rng()-.5)*17,depth:s.rng()*1.23-.43});
  }
  for(let i=0;i<edge.length;i++){
    const j=(i+1)%edge.length;
    chip([hit,inner[i],inner[j]]);
    chip([inner[i],edge[i],edge[j],inner[j]]);
  }
  if(s.shards.length>56)s.shards.splice(0,s.shards.length-56);
}
function impact(s,b){
  const i=s.panes.indexOf(b.p);
  if(i<0){s.chain=0;return;}
  const a=location(s,b.p),x=a.x+b.u*a.w,y=a.y+b.v*a.h;
  fracture(s,a,x,y);
  s.panes.splice(i,1);s.chain++;
  if(b.bonus){s.lights+=3;s.change='+3';s.notice=.75;}
  reward(s,2+Math.min(4,s.chain),'',b.bonus?5:3);
  if(!s.panes.length)s.wait=.48;
}
export function update(s,d){
  if(!s.active)return;
  if(s.notice>0)s.notice-=d;
  s.travel+=d*(.66+Math.min(.6,s.n*.023));
  for(let i=s.shards.length-1;i>=0;i--){
    const f=s.shards[i];
    f.t+=d;f.x+=f.vx*d;f.vy+=d*840;f.y+=f.vy*d;
    if(f.t>.84||f.y>800)s.shards.splice(i,1);
  }
  for(let i=s.shots.length-1;i>=0;i--){
    const b=s.shots[i];
    b.t+=d*5.8;
    if(b.t>=1){s.shots.splice(i,1);impact(s,b);}
  }
  if(s.wait){
    s.wait=Math.max(0,s.wait-d);
    if(!s.wait){s.n++;gate(s);}
  }else{
    s.z=Math.min(1,s.z+d*Math.min(.9,.35+s.n*.02));
    if(s.z>=1&&!s.shots.length){
      s.lights=Math.max(0,s.lights-3);s.chain=0;
      if(!s.lights)s.over='Hai urtato il vetro. Rompi tutte le lastre prima di raggiungerle.';
      s.change='Urto −3';s.notice=.75;
      s.n++;gate(s);
    }
  }
  if(!s.over&&!s.lights&&!s.shots.length&&!s.wait)
    s.over='Sfere finite. Mira alle stelle dorate sul vetro per ricaricarti.';
}

function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'#fffff300');
  dot(c,x,y,r,g);
}
function skyline(c){
  rect(c,0,0,360,600,grad(c,0,392,'#1c527e','#649eca','#bfdedc','#ffdda4','#e1e9d8','#7ebdca'));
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
  rect(c,0,300,360,300,grad(c,300,600,'#fdf2d3','#aac8d2','#487f9d','#173e61'));
  for(const sign of [-1,1]){
    c.save();c.translate(180,horizon);c.scale(sign,1);
    const floor=grad(c,28,186,'#eddbbd','#6298ac','#0e4563');
    poly(c,[0,0,181,70,181,151],floor);
    poly(c,[0,0,181,145,181,149],'#fffae7');
    poly(c,[0,0,181,149,181,166],'#3465807a');
    poly(c,[0,0,181,169,181,172],'#e1fffda1');
    poly(c,[0,0,156,330,180,330,180,218],'#2952722d');
    poly(c,[0,0,154,330,149,330],'#eaf6ff46');
    c.restore();
  }
  glow(c,180,276,66,'#fff7dd');
  poly(c,[170,277,187,276,342,600,233,600],'#fff4c921');
  poly(c,[175,272,185,276,268,600,221,600],'#fff5ce2a');
}
function approach(c,s){
  for(let i=0;i<6;i++){
    const w=34/(1-(i+s.travel%1)*.164);
    if(w>410)continue;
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
  poly(c,[x,y+h,x+w,y+h,x+w*1.19,y+h*1.78,x-w*.19,y+h*1.78],
    grad(c,y+h,y+h*1.78,'#0f577a71','#1a769900'));
  path(c,[x,y+h+1,x+w,y+h+1],'#113f5cac',3);
  c.save();c.translate(x,y);c.scale(w/220,h/180);
  tile(c,'azure',0,0,220,180,glass);
  const sx=12+(s.travel*.84+.68)%1*185;
  glow(c,sx,4,15,'#ffffff');
  path(c,[sx-12,3,sx+17,3],'#ffffff',1.6);
  path(c,[sx,-3,sx,11],'#ffffee',1.4);
  c.restore();
  if(p.prize){
    glow(c,a.x,a.y,35*a.k,'#fff3ad');
    star(c,a.x,a.y,22*a.k,'#f2ac33','#955419',3);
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
export function draw(c,s,tile){
  tile(c,'city',0,0,360,600,skyline);
  approach(c,s);
  for(const p of s.panes)pane(c,s,p,tile);
  for(const shot of s.shots){
    const a=shot.p&&location(s,shot.p),t=shot.t;
    const x=mix(180,a?a.x+shot.u*a.w:shot.x,t);
    const y=mix(615,a?a.y+shot.v*a.h:shot.y,t)-Math.sin(Math.PI*t)*42;
    const k=1-.71*t;
    c.save();c.translate(x,y);c.scale(k,k);tile(c,'sphere',-34,-34,68,68,sphere);c.restore();
  }
  debris(c,s);
}

// Short inharmonic partials and a dry launch sound. No audio downloads.
export function sound(context,n){
  const hit=n!==1;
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
