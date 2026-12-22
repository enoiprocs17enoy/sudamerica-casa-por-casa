import {ramp,scene,clamp,mix,rect,poly,oval,dot,path,grad,star,reward,pick,seeded,text} from './arte.js?v=11';

export const anchor=.46;
export const hint='Tocca il bersaglio arancione sul vetro';
export const rules='Il bersaglio indica il punto che passerà davanti a te. Anche il foro gira col vetro. A ogni arcata acceleri. Tira in anticipo. Se aspetti troppo, il foro resta piccolo. La spunta verde indica che passerai. Una stella restituisce tre sfere, un urto ne costa tre.';
export const demo=[
  {text:'Tocca il cerchio arancione. Guarda come il foro gira fino a passare davanti a te.',x:152,y:208,after:1.55},
  {text:'La stella gira insieme al vetro. Mira appena davanti per riprendere tre sfere.',x:212,y:211,wait:.55,after:2.09},
  {text:'Spunta verde! Passi tra le due lastre senza sprecare sfere.',skip:true,after:2.25}
];
export const info=s=>s.lights+(s.lights===1?' sfera':' sfere')+'  ·  '+(s.n+1)+'ª arcata';
const horizon=271,TAU=Math.PI*2;
// Retain the timing of the first gates. Beyond them leave time for
// a precisely aimed shot to arrive and for the opening to spread.
const tempo=s=>.38+.022*Math.min(s.n,20)+.16*ramp(Math.max(0,s.n-20),8);
export const pace=s=>tempo(s)/.38;
const zoom=depth=>.64/(.08+.92*depth);
const distance=(s,g)=>g.n-s.n+1-s.z;
const flight=depth=>.05+.14*depth;
const sightRadius=depth=>clamp(20*zoom(depth),15,32);
const spreadTime=.55;

// The entire queue uses one distance axis. A preview becomes the actual
// obstacle, with the same rotation, holes and prizes when it reaches us.
// A pair is built from the same random draws as two ordinary panes. Only
// consecutive solid gates may pair. The first three lessons stay unchanged.
const startsPair=n=>n%5===3&&n%7<5;
const joinDepth=.5;
function pairPane(p,n,frontPane){
  const front=!frontPane;
  const v=tempo({n:front?n:n-1}),d=front?joinDepth:joinDepth+1;
  // Both centres rotate around their own off-axis mounts. At the second
  // beat the projected impact points share one launch ray, taking both
  // flight times into account. No snapping, even on a slow device.
  const dir=Math.sign(p.spin),turn=.95;
  const a=front?Math.atan2(p.y,p.x):Math.atan2(frontPane.y,frontPane.x);
  const alpha=front?a:a+Math.sign(frontPane.spin)*(Math.PI-turn)/2;
  const r=front?50:50*Math.sin(turn/2)*zoom(joinDepth)/zoom(d);
  p.x=r*Math.cos(alpha);p.y=r*Math.sin(alpha);p.rest=alpha;
  p.spin=front?dir*turn/(d-v*flight(d)):-Math.sign(frontPane.spin)*Math.PI/(d-v*flight(d));
  p.mark=local(p,0,0,0);
  p.prize=front;
}
function gate(s,n){
  const rand=s.course;
  const sign=n===0?1:n===1?-1:rand()<.5?1:-1;
  const speed=n===0?2.45:n===1?2.72:2.52+rand()*.58+Math.min(.78,n*.041);
  const panes=[];
  function add(x,y,w,h,spin,rest,passage,prize){
    const p={x,y,w,h,spin,rest,passage,prize,holes:[],key:{}};
    // Mark the point on the *material* that will cover the camera at arrival.
    p.mark=passage?local(p,0,0,0):{x:0,y:0};
    panes.push(p);
  }
  if(n%5===2){
    for(const dir of [-1,1])add(dir*105,dir*12,68,158,dir*speed*.74,dir*.14,false,n>2&&dir===sign);
  }else if(n%7===6){
    add(0,84,216,54,sign*speed*.62,0,false,false);
    add(-sign*98,-45,60,106,-sign*speed*.86,.13,false,true);
  }else{
    const angle=n===0?Math.PI+.12:n===1?-.3:rand()*TAU;
    const r=n<2?50:48+rand()*12;
    const rest=n===0?.12:n===1?-.48:angle+.6*(rand()-.5);
    add(r*Math.cos(angle),r*Math.sin(angle),n<2?206:192,n<2?154:124+Math.floor(rand()*3)*14,sign*speed,rest,true,n%2===1);
  }
  if(s.paired&&(startsPair(n)||startsPair(n-1))){
    const first=startsPair(n);
    pairPane(panes[0],n,first?null:s.gates.at(-1).panes[0]);
    return {n,panes,touched:false,pair:first?1:2};
  }
  return {n,panes,touched:false};
}
export const pairRule='Quando il rombo entra nel cerchio, tocca il centro del cerchio. Una sfera può aprire due vetri.';
// Continue the same 7123 practice run. This tap falls on the second beat
// of the fourth gate, after the two shots and the free opening.
export const pairDemo={text:pairRule,x:177,y:217,wait:.80,after:3.34};
export const tandem=rng=>create(rng,true);
export const reserveRule='Puoi tenere fino a 36 sfere.';
const capacity=36;
export function create(rng,paired=false){
  const s=scene({lights:12,n:0,z:.51,chain:0,shots:[],shards:[],active:false,travel:0,crash:0,loss:0,flash:0,ending:''},rng);
  s.course=seeded(pick(s,4294967296));
  if(paired){s.paired=true;s.doubles=0;s.echo=0;}
  s.gates=Array.from({length:4},(_,i)=>gate(s,i));
  return s;
}
function rotation(p,depth){return p.rest-p.spin*depth;}
function local(p,depth,u,v){
  const a=rotation(p,depth),cos=Math.cos(a),sin=Math.sin(a);
  return {x:(u-p.x)*cos+(v-p.y)*sin,y:(v-p.y)*cos-(u-p.x)*sin};
}
function project(p,depth,x,y){
  const k=zoom(depth),a=rotation(p,depth),cos=Math.cos(a),sin=Math.sin(a);
  return {x:180+k*(p.x+x*cos-y*sin),y:horizon+k*(p.y+x*sin+y*cos)};
}
export function target(p,depth){
  return project(p,depth,p.mark.x,p.mark.y);
}
// Position on screen where a shot launched now will intercept the mark.
function lead(p,d,v){
  const a=rotation(p,d-v*flight(d)),cos=Math.cos(a),sin=Math.sin(a),k=zoom(d);
  return {x:180+k*(p.x+p.mark.x*cos-p.mark.y*sin),y:horizon+k*(p.y+p.mark.x*sin+p.mark.y*cos)};
}
export function alignment(s){
  const [a,b]=s.gates;
  if(a.pair!==1||a.touched||b.touched||s.ending||s.crash>.54)return;
  const d=1-s.z,v=tempo(s);
  if(d<v*(flight(d)+.35))return;
  const front=lead(a.panes[0],d,v),rear=lead(b.panes[0],d+1,v);
  const gap=Math.hypot(front.x-rear.x,front.y-rear.y);
  // The farther glass subtends a smaller angle. Lead the combined
  // sight towards it as the two marks approach. The actual shot still
  // uses the tap coordinates and must fit through both openings.
  const bias=.65*clamp((29-gap)/16,0,1);
  const aim={x:mix(front.x,rear.x,bias),y:mix(front.y,rear.y,bias)};
  return {front,rear,aim,gap,ready:gap<=13};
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
// Check the camera footprint at the moment of passage, not the current
// screen centre. The green check must stay true for the whole approach.
function obstruction(p){
  const center=local(p,0,0,0);
  if(solid(p,center.x,center.y))return center;
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    const x=center.x+Math.cos(a)*10,y=center.y+Math.sin(a)*10;
    if(solid(p,x,y))return {x,y};
  }
  return null;
}
export function blocked(s,g=s.gates[0]){
  return g.panes.find(obstruction)??null;
}
export function act(s,x,y){
  if(s.ending||!s.lights||s.shots.length>=5||s.crash>.54)return;
  s.active=true;
  // A fixed ray. If it misses or goes through a hole, keep tracing it
  // through the next two panes at their actual times of impact.
  const depth=1-s.z;
  const ball={dx:x-180,dy:y-horizon,next:s.n,depth,age:0,first:flight(depth),end:flight(depth+2)};
  // The target can move between launch and impact. Remember what was
  // under the finger only for shots that cannot open a full-sized hole.
  const gate=s.gates[0],pane=gate.panes[0];
  if(pane.passage&&depth<tempo(s)*(ball.first+spreadTime)){
    const aim=target(pane,depth);
    if(Math.hypot(x-aim.x,y-aim.y)<=sightRadius(depth)){
      if(depth<tempo(s)*ball.first)gate.inFlight=true;
      else ball.aimedAt=gate.n;
    }
  }
  const link=s.paired&&alignment(s);
  if(link?.ready&&Math.hypot(x-link.aim.x,y-link.aim.y)<=16)ball.pair=s.n;
  s.shots.push(ball);
  s.lights--;s.tone=1;
}
function fracture(s,p,depth,x,y,r){
  const k=zoom(depth),a=rotation(p,depth),cos=Math.cos(a),sin=Math.sin(a);
  const edge=[],rays=[],count=18,angular=p.spin*tempo(s);
  for(let i=0;i<count;i++){
    const angle=(i+s.rng()*.52)*TAU/count;
    const dx=Math.cos(angle)*r,dy=Math.sin(angle)*r,q=.83+s.rng()*.17;
    const u=clamp(x+dx*q,-p.w/2,p.w/2),v=clamp(y+dy*q,-p.h/2,p.h/2);
    edge.push([u,v]);
    if(i%2===0)rays.push([u,v,u+dx*.32,v+dy*.39,u+dx*.57+4,v+dy*.63-4]);
  }
  // One projected contour feeds the three texture passes and the impact glint.
  p.holes.push({x,y,r,edge,rays,outline:edge.flat(),born:s.time});p.key={};
  const turn=(u,v)=>[k*(cos*u-sin*v),k*(sin*u+cos*v)];
  for(let i=0;i<count;i++){
    const [u,v]=edge[i],[b,d]=edge[(i+1)%count];
    const cx=(u+b+x)/3,cy=(v+d+y)/3;
    // Quality may change mid-flight. Keep the same hole and the same
    // random sequence on all devices, dropping only decorative debris.
    const jitterX=s.rng(),jitterY=s.rng(),spin=s.rng(),tilt=s.rng(),depthNoise=s.rng();
    if((s.low||s.reduced)&&i%3===2)continue;
    const center=project(p,depth,cx,cy),[dx,dy]=turn(cx-x,cy-y);
    s.shards.push({...center,t:0,
      pts:[[-dx,-dy],turn(u-cx,v-cy),turn(b-cx,d-cy)],
      vx:dx*2.4+(jitterX-.5)*140-angular*k*(cy*cos+cx*sin),
      vy:dy*1.6-65-jitterY*125+angular*k*(cx*cos-cy*sin),
      spin:angular+(spin-.5)*16,tilt:(tilt-.5)*18,depth:depthNoise*1.14-.52});
  }
  const max=s.low?32:60;
  if(s.shards.length>max)s.shards.splice(0,s.shards.length-max);
}
function impact(s,b,g,depth){
  const k=zoom(b.depth);
  for(const p of g.panes){
    const {x,y}=local(p,depth,b.dx/k,b.dy/k);
    if(!solid(p,x,y))continue;
    // Shards need time to clear the path. Close-range shots only have time
    // to open a smaller breach before the camera reaches the glass.
    const remaining=depth/tempo(s);
    const radius=39*clamp(remaining/spreadTime,.08,1);
    const bonus=p.prize&&Math.hypot(x-p.mark.x,y-p.mark.y)<=Math.min(18,radius-10);
    if(bonus){
      s.lights+=3;
      // Preserve the uncapped stock in legacy replays and daily events.
      if(s.paired){
        s.full=s.lights>=capacity;
        if(s.full)s.lights=capacity;
      }
      s.flash=.75;p.prize=false;
    }
    fracture(s,p,depth,x,y,radius);
    if(p.prize&&!solid(p,p.mark.x,p.mark.y))p.prize=false;
    // If a glancing hit removed only part of the opening, aim the next
    // shot at the remaining glass instead of the empty centre of a hole.
    const chip=p.passage&&obstruction(p);
    if(chip)p.mark=chip;
    if(chip&&radius<39&&b.aimedAt===g.n){
      // A full fracture covers at least 31 units around impact. Only
      // blame timing for an aimed shot well inside that margin (20+10).
      const center=local(p,0,0,0);
      if(Math.hypot(x-center.x,y-center.y)<=20)p.tight=true;
    }
    reward(s,g.touched?0:1,'',bonus?5:3);
    const clean=!g.touched;
    g.touched=true;
    if(g.pair&&clean&&b.pair!==undefined&&!chip){
      // A charged ball must physically clear BOTH panes. It can miss the
      // rear target or hit the edge and leave a hole too small to pass.
      if(g.pair===1&&b.pair===g.n){b.pierced=true;return false;}
      if(g.pair===2&&b.pierced&&b.pair===g.n-1){
        s.doubles++;s.echo=1.05;s.tone=7;
      }
    }
    return true;
  }
  return false;
}
function cross(s){
  const p=blocked(s);
  if(p){
    // Read the obstruction before adding the fracture from the crash.
    s.hit=s.gates[0].inFlight?'flight':p.tight?'small':p.holes.length?'partial':'miss';
    fracture(s,p,0,p.mark.x,p.mark.y,49);
    s.chain=0;s.crash=.86;s.loss=Math.min(s.lights,3);
    s.lights-=s.loss;s.tone=6;
    if(!s.lights){
      if(s.hit==='flight')s.ending='Hai urtato il vetro mentre la sfera era ancora in volo. Tira prima!';
      else if(s.hit==='small')s.ending='Hai tirato troppo tardi. Le schegge hanno bisogno di tempo per lasciare libero il passaggio.';
      else s.ending='Hai urtato il vetro. Segui il bersaglio arancione. Il foro deve arrivare davanti a te quando passi.';
    }
  }else{
    s.chain++;reward(s,2+Math.min(4,Math.floor(s.chain/3)),'',4);
  }
  s.n++;s.z-=1;s.gates.shift();s.gates.push(gate(s,s.n+3));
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
  const dz=dt*tempo(s);
  if(s.paired){
    s.echo=Math.max(0,s.echo-d);
    const first=s.gates[0];
    if(first.pair===1&&!first.touched&&s.z<.25&&s.z+dz>=.25)s.tone=2;
  }
  s.z+=dz;
  for(let i=s.shots.length-1;i>=0;i--){
    const b=s.shots[i];
    b.age+=d;
    const delay=b.age-flight(b.depth);
    if(delay<0)continue;
    const g=s.gates[b.next-s.n];
    const depth=g?distance(s,g)+delay*(d?dz/d:0):-1;
    if((depth>=0&&impact(s,b,g,depth))||b.age>=b.end)s.shots.splice(i,1);
    else{b.depth++;b.next++;}
  }
  if(s.z>=1){
    if(s.lights||!blocked(s))cross(s);
    else s.shots.length=0;
  }
  if(!s.ending&&!s.lights&&!s.shots.length)s.over='Sfere finite. Mira alle stelle dorate e lascia passare i vetri con la spunta verde.';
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
function beacon(c,s,p,depth,marks,link){
  const k=zoom(depth),pt=link?link.aim:target(p,depth);
  const x=pt.x,y=pt.y;
  if(!marks||!p.passage){
    const r=marks?clamp(18*k,13,28):15*k;
    if(p.prize){
      if(s.contrast&&marks)dot(c,x,y,r+3,'#140c2c','#fff',2);
      star(c,x,y,r,s.contrast?'#ffe529':'#ffb235',s.contrast?'#140c2c':'#fff5ae',1.2);
    }
    return;
  }
  const r=link?21:sightRadius(depth);
  if(!s.reduced&&!link){
    for(let i=1;i<=5;i++){
      const d=depth+i*.045;
      const a=target(p,d);
      dot(c,a.x,a.y,(6-i)*r*.056,'#ffe896');
    }
  }
  c.save();c.translate(x,y);
  if(!s.contrast)glow(c,0,0,r*1.72,'#ff9623a8');
  dot(c,0,0,r,s.contrast?'#140c2ce8':'#ae42185c',s.contrast?'#140c2c':'#75290b',5.5);
  dot(c,0,0,r,null,'#fffbea',3.7);
  dot(c,0,0,r-2.5,null,'#ff7b13',3.6);
  if(p.prize){
    star(c,0,1,r*.79,'#b55400','#7e3411',2);
    star(c,0,-1,r*.79,grad(c,-r*.55,r*.54,'#fff9a3','#ffcc1d','#fd8106'),'#fff8d3',1.5);
  }else{
    dot(c,0,0,r*.39,s.contrast?'#ffeb46':'#ff6819','#922f08',3);
    dot(c,0,0,r*.39,null,'#fffbea',2);
  }
  c.rotate(s.reduced?0:s.travel*.6);
  for(let i=0;i<4;i++){
    c.rotate(TAU/4);
    path(c,[r-4,0,r+6,0],s.contrast?'#140c2c':'#853310',s.contrast?6:4.5);
    path(c,[r-4,0,r+6,0],'#fff4bf',2.2);
  }
  c.restore();
}
// The crossing is fixed in the material's coordinates. Rotation alone cannot
// change it. Every fracture gives the pane a fresh key, even on a second hit.
// Keep this cache local to painting. Collisions always test the actual polygon.
const covered=new WeakMap();
function blocksView(p){
  let blocked=covered.get(p.key);
  if(blocked===undefined){
    blocked=!!obstruction(p);
    covered.set(p.key,blocked);
  }
  return blocked;
}
function pane(c,s,p,depth,tile,first,closed,slot,link){
  const k=zoom(depth),x=180+k*p.x,y=horizon+p.y*k;
  const a=rotation(p,depth);
  const damaged=p.holes.length>0;
  const key=damaged?'cut'+slot:'pane'+p.w+'x'+p.h;
  const version=damaged?p.key:undefined;
  function paintGlass(t){
    t.save();t.scale(p.w/220,p.h/180);glass(t);t.restore();
    t.translate(p.w/2,p.h/2);
    for(const hole of p.holes){
      for(const line of hole.rays){
        const [,,x,y,u,v]=line;
        path(t,[x,y,x+(y-v)*.45,y+(u-x)*.45],'#c9ffff',1);
        path(t,line,'#095476b0',1.8);path(t,line,'#e2ffff',.76);
      }
      poly(t,hole.outline,null,'#055078c9',4);
      poly(t,hole.outline,null,'#f8ffff',2.4);
    }
    t.globalCompositeOperation='destination-out';
    for(const hole of p.holes)poly(t,hole.outline,'black');
  }
  const fade=clamp((4-depth)*.8,0,1);
  const floor=horizon+145*k;
  if(floor<600+s.tail&&!s.low){
    c.save();c.translate(x,2*floor-y);c.scale(k,-k);c.rotate(a);
    c.globalAlpha=.16*fade;
    tile(c,key,-p.w/2,-p.h/2,p.w,p.h,paintGlass,version);
    c.restore();
  }
  c.save();c.translate(x,y);c.scale(k,k);c.rotate(a);
  c.globalAlpha=fade*(first ? .89:.82);
  tile(c,key,-p.w/2,-p.h/2,p.w,p.h,paintGlass,version);
  if(first){
    const sx=(s.travel*.32+.68)%1*(p.w-14)-p.w/2+7;
    if(!s.low)glow(c,sx,4-p.h/2,13,'#fff');
    const fresh=p.holes.at(-1);
    if(fresh&&!s.reduced&&s.time-fresh.born<.19){
      c.save();c.globalAlpha=1-(s.time-fresh.born)/.19;
      poly(c,fresh.outline,null,'#fff',3.3);c.restore();
    }
    if(!s.low&&!s.reduced){
      const glint=(Math.sin(s.travel*.61+a)+1)*.5*(p.h-20)-p.h/2+10;
      path(c,[p.w/2-3,glint-8,p.w/2-3,glint+8],'#eaffffda',2.4);
    }
    path(c,[sx-9,3-p.h/2,sx+11,3-p.h/2],'#fff',1.4);
  }
  c.restore();
  if((p.prize||closed===p)&&!(closed===p&&damaged))beacon(c,s,p,depth,first,link);
}
function doubleMark(c,s,link){
  const {x,y}=link.rear,ready=link.ready;
  const r=ready?11:9;
  const points=[x,y-r,x+r,y,x,y+r,x-r,y];
  poly(c,points,ready?null:'#073764','#11112b',5);
  poly(c,points,null,ready?'#fff':'#60fffa',2.8);
  if(ready){
    const aim=link.aim;
    dot(c,aim.x,aim.y,32,null,'#14223a',6);
    dot(c,aim.x,aim.y,32,null,'#63ffeb',3.3);
    for(const dir of [-1,1]){
      const a=aim.x+dir*37;
      path(c,[a+dir*7,aim.y-7,a,aim.y,a+dir*7,aim.y+7],'#112146',6);
      path(c,[a+dir*7,aim.y-7,a,aim.y,a+dir*7,aim.y+7],'#fff',3);
    }
  }else{
    poly(c,[x,y-6,x+6,y,x,y+6,x-6,y],'#2adce9');
    poly(c,[x,y-6,x,y+4,x-6,y],'#fff');
  }
}
function pairCall(c,s,link){
  const y=Math.min(476+s.tail*.48,600+s.tail-52);
  const win=s.echo>0,ready=link?.ready;
  const word=win?'Due varchi con un tiro!':ready?'Tocca il cerchio!':s.z<.5?'Aspetta il rombo':'Apri il primo vetro';
  const explain=!win&&(ready||s.z<.5);
  const h=explain?56:36;
  rect(c,54,y-h/2,252,h,ready?'#91fff4':'#091d40f5',18,ready?'#11213b':win?'#ffde75':'#7beeff',2);
  text(c,180,y-(explain?10:0),word,15,ready?'#091d40':win?'#ffe984':'#f3ffff','');
  if(explain)text(c,180,y+10,'Un tiro per due vetri',13,ready?'#11213b':'#9ffbf9','');
}
function clearPath(c,s){
  const y=85-s.pad*.82;
  rect(c,124,y-15,112,30,s.contrast?'#140c2c':'#073e4ddd',15,s.contrast?'#fff':'#96ffde',1.3);
  path(c,[136,y,141,y+5,150,y-5],'#62ffc8',3);
  text(c,190,y,'Via libera',14,'#dcfff3','');
}
// Keep both states in the same part of the HUD, away from the tap
// target. A clock and a cracked pane also work without colour or sound.
function warning(c,s,crash){
  const y=96-s.pad*.82;
  const late=crash&&(s.hit==='flight'||s.hit==='small');
  const d=1-s.z;
  const retry=!crash&&s.lights&&d>tempo(s)*(flight(d)+spreadTime)&&!s.shots.some(b=>b.next===s.n);
  const title=crash&&s.hit==='flight'?'Sfera ancora in volo':late?'Foro troppo piccolo':
    crash&&s.hit==='miss'?'Vetro intatto':'Resta del vetro';
  const action=crash?(late?'Tira prima!':'Segui il bersaglio!'):retry?'Tocca di nuovo il cerchio':'';
  const h=action?54:38,accent=s.contrast?'#fff46b':'#ffdd83';
  rect(c,42,y-h/2,276,h,s.contrast?'#140c2c':'#0a2343fa',16,accent,1.8);
  if(late){
    dot(c,67,y,12,null,accent,2.4);
    path(c,[67,y-7,67,y,73,y+3],accent,2.5);
  }else{
    rect(c,56,y-11,22,22,'#a4eeff',4,'#fff',1.8);
    path(c,[69,y-11,63,y,70,y,65,y+11],'#102b46',3.3);
  }
  text(c,197,y-(action?10:0),title,15,'#fff','');
  if(action)text(c,197,y+10,action,15,accent,'');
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
      const x=f.pts[j][0],y=f.pts[j][1];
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
const colors=[
  ['#1a377b','#00e6ff10','#106abe'],['#481762','#ff752e33','#5c214e'],['#071847','#194788cc','#081f57']
];
function tint(c,s,zone,energy){
  c.globalAlpha=.22+energy*.32;
  rect(c,0,-s.pad,360,600+s.pad+s.tail,grad(c,-s.pad,600+s.tail,...colors[zone]));
  c.globalAlpha=1;
}
function atmosphere(c,s,zone,baked){
  if(s.n<3)return;
  const energy=Math.min(1,(s.n-2)/18);
  if(!baked)tint(c,s,zone,energy);
  if(s.reduced)return;
  const pulse=.5+.5*Math.sin(s.travel*5);
  for(let i=0;i<(s.low?6:10);i++){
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
  // At cruising speed the light stays constant for six gates. On a
  // low-power device blend it once into the skyline behind the pillars.
  const zone=Math.floor(s.n/6)%3,baked=s.low&&s.n>=20;
  tile(c,'city',0,-s.pad,360,600+s.pad+s.tail,t=>{
    t.translate(0,s.pad);
    skyline(t,s);
    if(baked)tint(t,s,zone,1);
  },baked?zone:-1);
  approach(c,s);atmosphere(c,s,zone,baked);
  if(!s.reduced&&s.active&&!s.crash){
    const phase=(s.n+s.z)*4%1;
    c.save();c.globalAlpha=.5*(1-phase)**3;
    c.fillStyle=s.n%8<4?'#84f8ff':'#ffbaff';
    for(const x of [0,357])c.fillRect(x,-s.pad,3,600+s.pad+s.tail);
    if(!s.low)for(const sign of [-1,1]){
      const x=180+sign*154,y=horizon+37+phase*23;
      poly(c,[x-7,y,x,y-19,x+7,y,x,y+19],'#bbfbff','#fff',1.4);
      poly(c,[x-7,y,x,y-19,x,y+19],'#5cd8ff');
      path(c,[x,y+22,x+sign*11,y+70],'#a2f9ff',2);
    }
    c.restore();
  }
  const closed=s.gates[0].panes.find(blocksView);
  const link=s.paired&&closed&&alignment(s);
  for(let i=s.gates.length-1;i>=0;i--){
    const g=s.gates[i],depth=distance(s,g);
    // Four consecutive gates, at most two panes each. The slot stays with
    // a gate as it approaches and is recycled only after it has gone past.
    const start=2*(g.n%4);
    for(let j=0;j<g.panes.length;j++)pane(c,s,g.panes[j],depth,tile,!i,closed,start+j,!i&&link);
    if(!i&&link)doubleMark(c,s,link);
    for(const shot of s.shots){
      if(shot.next!==g.n)continue;
      const t=clamp(shot.age/shot.first,0,1);
      const plane=shot.depth+Math.min(0,(shot.age-flight(shot.depth))/.14);
      const k=zoom(Math.max(0,plane+depth-shot.depth))/zoom(Math.max(0,plane));
      const x=180+shot.dx*k*t;
      const y=mix(610+s.tail,horizon+shot.dy*k,t)-t*(1-t)*154;
      if(!s.low&&!s.reduced&&t<.98){
        path(c,[mix(x,180,.055),y+17,x,y],'#d2f9ff8c',5);
      }
      ball(c,tile,x,y,(32-24*t)/(1+Math.max(0,shot.age-shot.first)*6));
    }
  }
  debris(c,s);
  // A glancing hit scatters shards right over the next tap. Paint the
  // existing sight once, above those shards, until the gap is clear.
  if(closed?.holes.length)beacon(c,s,closed,1-s.z,true,link);
  c.restore();
  if(s.crash){impactView(c,s,tile);warning(c,s,true);}
  else{
    if(!closed)clearPath(c,s);
    else if(closed.holes.length)warning(c,s,false);
    if(link||s.echo>0)pairCall(c,s,link);
    if(s.flash){
      const y=s.pad<0?370+s.tail*.35:158;
      text(c,180,y-(.75-s.flash)*(s.pad<0?22:46),s.full?'Riserva piena':'+3 sfere',20,'#fff9c9','#815520');
    }
  }
}
// Short inharmonic partials and a dry launch sound. No audio downloads.
export function music(context,beat){
  const t=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
  const base=[196,220,246.94,293.66,329.63,293.66,246.94,220][Math.floor(beat/4)%8];
  osc.frequency.value=base*[.5,2,1.5,1][beat%4];
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.exponentialRampToValueAtTime(beat%4===0 ? .025:.014,t+.018);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.32);
  osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+.34);
}
export function sound(context,n){
  if(n===2||n===7){
    const now=context.currentTime;
    const chord=n===2?[440,659]:[659,988,1318];
    chord.forEach((hz,i)=>{
      const at=now+i*.055,osc=context.createOscillator(),gain=context.createGain();
      osc.frequency.value=hz;
      gain.gain.setValueAtTime(.0001,at);
      gain.gain.exponentialRampToValueAtTime(.045,at+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,at+.28);
      osc.connect(gain);gain.connect(context.destination);osc.start(at);osc.stop(at+.29);
    });
    return;
  }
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
