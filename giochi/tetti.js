import {ramp,scene,badge,clamp,poly,oval,dot,path,rect,grad,star,burst,reward,pick,seeded,mod} from './arte.js?v=11';
export const hint='Tocca per partire. Ritocca per girare';
export const rules='Ogni tocco cambia direzione nel punto esatto in cui si trova la sfera. Le curve si avvicinano e la sfera accelera. Mira al centro della curva illuminata. Se sei sul bordo, puoi correggere la traiettoria con due tocchi ravvicinati.\nPrima di un salto, gira un po’ dopo il centro. Prendi le tre stelline sul bordo per una scia dorata.';
export const demo=[
 {text:'Un tocco fa partire la sfera.',x:135,y:398,after:1},
 {text:'Ora gira. La sfera cambia direzione proprio qui.',x:206,y:395,wait:.72,after:.7},
 {text:'Al centro della curva tocca per tornare a destra.',x:153,y:397,wait:.56,after:.6}
];
const X=36,Y=21,H=415;
// Cover the tallest viewport, including the facades beyond its top edge
// and seven tiles of travel before the next strip is needed.
const ahead=42,behind=16,origin=(ahead+1)*Y+2;
function extend(s){
  while(s.tiles.at(-1).i<s.i+ahead){
    const from=s.tiles.at(-1);
    let len=from.i===0?4:from.i===4?3:2+pick(s,4);
    // Keep at least two tiles between turns, even at full speed.
    if(from.i>=24&&len>3&&s.rng()<ramp(from.i-24,60))len-=2;
    if(Math.abs(from.x+s.turn*len)>4)len=Math.max(2,4-from.x*s.turn);
    for(let i=1;i<=len;i++)s.tiles.push({i:from.i+i,x:from.x+i*s.turn,turn:i===len,gap:from.i>=8&&len>=4&&i===2,side:s.turn,star:len>2&&i===len-1});
    s.turn*=-1;
  }
}
export function create(rng){
  const s=scene({tiles:[{i:0,x:0}],turn:1,camera:2.6,dir:1,x:0,i:0,steps:0,moving:false,trail:[],taps:[],fall:0},rng);
  extend(s);return s;
}
export function act(s){
  if(s.fall)return;
  if(!s.moving){s.moving=true;return;}
  // A turn only changes the velocity. Never move the centre onto a waypoint.
  if(s.taps.length===3)s.taps.shift();
  s.taps.push({i:s.i,x:s.x});
  s.dir*=-1;s.tone=2;s.turnedAt=s.time;
  for(const t of s.tiles){
    if(!t.turn||t.done||Math.abs(t.i-s.i)+Math.abs(t.x-s.x)>.999)continue;
    t.done=true;
    if(Math.abs(t.i-s.i)+Math.abs(t.x-s.x)>.8){s.tip='Sul filo!';s.ttl=.48;}
    if(Math.hypot(t.i-s.i,t.x-s.x)<.22)reward(s,2,'Curva perfetta!',4);
    break;
  }
}
export const info=s=>s.steps+(s.steps===1?' tetto':' tetti');
export const pace=s=>1+1.5*ramp(Math.max(0,s.steps-6),48);
const approach=[1.11,.63,.15];
// Lateral error stays constant on a straight run. Keep an optional line
// on the outside of the bend, clear of the normal star and jump arrows.
function checkLights(s,t){
  const n=t.light||0;
  if(n===3||t.i-s.i>approach[n])return;
  t.light=n+1;
  const offset=(t.x-s.x)*t.side-(t.i-s.i);
  if(offset<.50||offset>1+1e-8||s.dir!==t.side)return;
  t.hits=(t.hits||0)+1;
  if(t.hits===3){
    s.goldUntil=s.time+4;s.arcs=(s.arcs||0)+1;
    s.ttl=.86;s.tip='Scia dorata!';s.tone=5;
  }else s.tone=3;
}
function bead(b,x,y){
  dot(b,x,y,8,'#542073','#fff9da',1.2);
  star(b,x,y,6.6,'#ffe352');
}
function lights(c,tile,t,u,v){
  const x=u-t.side*(approach[1]+.73)*X,y=v+approach[1]*Y;
  if(!t.light){
    // All distant triples use just one stamp in either direction.
    tile(c,t.side>0?'stars-r':'stars-l',x-27,y-20,54,40,b=>{
      for(let j=-1;j<=1;j++)bead(b,27-t.side*j*.48*X,20+j*.48*Y);
    });
    return;
  }
  for(let n=t.light;n<3;n++){
    const offset=approach[n]-approach[1];
    tile(c,'edge-star',x-9-t.side*offset*X,y-9+offset*Y,18,18,b=>bead(b,9,9));
  }
}
export function update(s,d){
  if(!s.moving)return;
  if(s.fall){
    s.fall+=d;
    if(s.fall>.43)s.over=reasons[s.miss.reason];
    return;
  }
  const delta=d*2.28*pace(s);
  s.i+=delta;s.x+=s.dir*delta;
  // Roll the painted seam by the actual distance travelled along each roof.
  s.roll=((s.roll||0)+s.dir*delta*Math.hypot(X,Y)/16)%(2*Math.PI);
  if(s.tiles[0].i<s.i-behind)s.tiles.shift();
  extend(s);
  const look=s.i+2.6,k=Math.floor(look)-s.tiles[0].i;
  const aim=s.tiles[k].x+(s.tiles[k+1].x-s.tiles[k].x)*(look%1);
  s.camera+=(aim-s.x-s.camera)*Math.min(1,d*5);
  s.lift=0;
  let on=false;
  // A roof reaches one tile either side. The jump and its lights
  // extend a little farther, so only check the four nearest roofs.
  const near=Math.floor(s.i)-s.tiles[0].i;
  for(let j=Math.max(0,near-1);j<=near+2;j++){
    const t=s.tiles[j];
    if(t.gap){
      const left=t.i-s.i;
      if(left<=approach[0]&&left>=0)checkLights(s,t);
      if(Math.abs(left)<1.1)s.lift=1-(left/1.1)**2;
    }
    // Exact diamond footprint in the same isometric coordinates as the renderer.
    if(!inside(s,t))continue;
    on=true;s.support=t;
    if(t.i>s.steps&&s.i>=t.i-.45){
      s.steps=t.i;
      const bonus=t.star&&Math.abs(t.x-s.x)<.51;
      reward(s,bonus?3:1,'',bonus?4:0);
      if(bonus){t.star=false;burst(s,center(s),H-12,'#ffc752',6);}
    }
  }
  if(!s.reduced){
    // Sample by distance, keeping the trail attached to the arc of a jump.
    // Recycle points even during long runs at full speed.
    if(!s.trail.length||s.i-s.trail.at(-1).i>=.144){
      const p=s.trail.length<10?{}:s.trail.shift();
      p.x=s.x;p.i=s.i;p.lift=s.lift;s.trail.push(p);
    }
  }
  if(!on){s.fall=d;s.tone=1;s.miss=miss(s);}
}

// A missed corner and a premature turn can both end one tile from the
// target. Use the last roof in contact, not the nearest corner by distance.
const inside=(p,t)=>Math.abs(t.i-p.i)+Math.abs(t.x-p.x)<=1+1e-8;
const reasons={
  early:'Hai girato troppo presto. Aspetta che la sfera arrivi sul cerchio.',
  late:'Hai superato la curva. Tocca quando la sfera è sul cerchio.',
  twice:'Hai toccato di nuovo nella stessa curva. Basta un tocco per girare.'
};
function miss(s){
  const last=s.support??s.tiles[0];
  const corner=s.tiles.find(t=>t.turn&&t.i>=last.i);
  const two=s.taps.length>=2&&inside(s.taps.at(-1),corner)&&inside(s.taps.at(-2),corner);
  return {corner,reason:two?'twice':last.turn?'late':'early'};
}

// Retain only the little map. No game state, input log or identifiers are
// needed to draw the result in the panel or on an optional scorecard.
export function resultArt(s){
  if(!s.miss||s.won)return;
  const {corner}=s.miss;
  const midX=(corner.x+s.x)/2,midY=(corner.i+s.i)/2;
  const unit=Math.min(53,155/(1+Math.abs(corner.i-s.i)));
  const at=t=>[160+(t.x-midX)*unit,66-(t.i-midY)*unit*.58];
  const road=s.tiles.filter(t=>Math.abs(t.i-midY)<7).map(at);
  const track=s.taps.map(at);
  track.push(at(s));
  const first=s.taps[0]??s;
  track.unshift(at({x:first.x-(s.taps.length%2?-1:1)*s.dir*6,i:first.i-6}));
  return drawTurn.bind(null,{road,track,target:at(corner),unit});
}
function drawTurn({road,track,target,unit},c){
  c.save();
  c.beginPath();c.rect(0,0,320,132);c.clip();c.lineJoin=c.lineCap='round';
  rect(c,0,0,320,132,grad(c,0,132,'#f77c77','#694087','#26164d'));
  for(let i=0;i<16;i++){
    const x=i*21-5,y=17+(i*29+12)%72;
    rect(c,x,y,20,132,'#35275f');
    rect(c,x+3,y-4,9,4,'#35275f');
    for(let n=0;n<9;n++)if((i+n)%3)
      rect(c,x+4+n%2*8,y+5+(n>>1)*9,4,5,(n+i)%5?'#7763a5':'#ffd489');
  }
  c.save();c.scale(1,.58);
  const line=(points,color,width,drop=0)=>path(c,points.flatMap(([x,y])=>[x,(y+drop)/.58]),color,width);
  const width=unit*Math.SQRT2;
  line(road,navy,width+6,10);line(road,'#685084',width,9);
  line(road,navy,width+5);line(road,'#acfff6',width);line(road,'#1995a4',width-9);
  line(track,'#4e224b',8);line(track,'#fff6bb',4);
  c.restore();
  const [x,y]=target,[u,v]=track.at(-1);
  oval(c,x,y,14,9,'#432077','#fffdf2',2);
  oval(c,x,y,9,5.6,'#ffcb32','#ffe499',1.5);
  dot(c,u,v,11,'#bc2143','#fff',2);
  for(const a of [-1,1])path(c,[u-4.1,v-a*4.1,u+4.1,v+a*4.1],'#fff',3.3);
  c.restore();
}
const center=s=>180-clamp(s.camera*19,-59,59);
const navy='#181c47',rim='#79f9ed';
function block(c,x,y,r,h,lit,rand){
  const b=r*Y/X;
  for(const side of [-1,1]){
    c.save();c.translate(x,y+b);c.transform(side,-Y/X,0,1,0,0);
    rect(c,0,-h,r+.4,h,side<0?'#423e77':'#292e5c');
    for(let i=5;i<r-4;i+=9)for(let j=6;j<h-5;j+=12){
      const on=rand()<.42;
      rect(c,i,-h+j,5,7,on?(lit?'#ffb488':'#60d9ea'):'#1c2a52');
    }
    c.restore();
  }
  poly(c,[x-r,y-h,x,y-h-b,x+r,y-h,x,y-h+b],lit?'#856796':'#535488','#a393be',1);
  poly(c,[x-r+6,y-h,x,y-h-b+4,x+r-6,y-h,x,y-h+b-4],'#494975');
  if(h>60){
    path(c,[x,y-h,x,y-h-25],'#d7c6de',1.8);
    dot(c,x,y-h-25,2,'#ff8366');
  }
}
// Periodic city blocks, waterways and the rooftops share the same ground plane.
const W=X*12,B=Y*20;
function city(c){
  rect(c,0,0,W,B,'#163850');
  for(let i=-6;i<28;i+=2){
    for(let j=-4;j<16;j+=4){
      const x=(j+mod(i,4))*X,y=i*Y;
      const rand=seeded(9128+mod(j,12)*3248+mod(i,20)*122);
      const r=62,b=r*Y/X;
      poly(c,[x-r,y,x,y-b,x+r,y,x,y+b],'#81769a','#183051',4);
      poly(c,[x-r+5,y,x,y-b+3,x+r-5,y,x,y+b-3],'#303860');
      if(rand()<.21){
        for(let l=-1;l<=1;l++){
          const tx=x+l*22;
          oval(c,tx,y+3,11,6,'#111936');
          rect(c,tx-1,y-12,3,14,'#9689b0');
          dot(c,tx,y-14,10,'#127d81');dot(c,tx-3,y-17,7,'#3fb091');
        }
      }else block(c,x,y,32+rand()*19,32+rand()*69,rand()>.42,rand);
      for(const sign of [-1,1]){
        const a=x+sign*35;
        path(c,[a,y+21,a,y+33],'#d07d7150',2);
        dot(c,a,y+21,1.9,'#ffd9a8');
      }
    }
  }
}
function facade(c){
  for(const side of [-1,1]){
    c.save();c.translate(37,Y);c.transform(side,-Y/X,0,1,0,0);
    rect(c,0,0,X+.4,118,grad(c,0,118,...(side<0?['#625491','#322658','#29254a']:['#39305a','#121d42','#151b37'])));
    for(let j=13;j<111;j+=18){
      rect(c,0,j-3,X,15,'#201e45');
      for(let i=3;i<34;i+=8){
        rect(c,i,j,5,9,(i+j)%3?'#746295':'#ffb071');
        rect(c,i,j,5,2,'#ffeabd6b');
      }
    }
    rect(c,0,2,X,4,'#ed8278');rect(c,0,6,X,2,'#ffd6a9');
    c.restore();
  }
}
function marble(c){
  const g=c.createRadialGradient(13,10,.5,20,20,18);
  g.addColorStop(0,'#fff');g.addColorStop(.24,'#ffedab');g.addColorStop(.5,'#ffab3c');
  g.addColorStop(.78,'#f75838');g.addColorStop(1,'#932551');
  dot(c,20,20,16,g,'#fffadc',1.7);oval(c,15,12,4,2.4,'#fff');
  path(c,[27,29,30,26,32,21],'#ff9b80',2);
}
export function draw(c,s,tile){
  const cx=center(s),sx=cx-X*s.x,sy=H+Y*s.i;
  // Lean about the marble, leaving collision coordinates untouched.
  c.save();
  if(!s.reduced&&!s.low&&s.turnedAt!=null&&s.time-s.turnedAt<.52){
    const t=(s.time-s.turnedAt)/.52;
    c.translate(cx,H);c.rotate(s.dir*.022*Math.sin(t*Math.PI)*(1-t));c.translate(-cx,-H);
  }
  const x=t=>sx+t.x*X,y=t=>sy-t.i*Y;
  for(let u=mod(sx*.8,W)-W;u<375;u+=W)for(let v=mod(sy*.74+126+s.pad,B)-B-s.pad;v<620+s.tail;v+=B)
    if(v+B>=-s.pad)tile(c,'city',u,v,W+.3,B+.3,city);
  if(!s.low&&!s.reduced){
    const u=mod(s.time*11+sx*.17,488)-64;
    tile(c,'clouds',u,137-s.pad,112,36,t=>{
      for(const x of [22,43,61,83])oval(t,x,20,21,9+x%7,'#ffd7bcac');
    });
  }
  tile(c,'mist',0,-s.pad,360,600+s.pad+s.tail,t=>{
    const h=600+s.pad+s.tail;
    rect(t,0,0,360,h,grad(t,0,h,'#fa988bcd','#9b6eb599','#37275c85','#15154299','#20162c99'));
  });
  // The roofline stays rigid in world space. Keep just the current strip.
  const key=Math.floor(s.i/7)*7;
  if(s.roof?.key!==key)s.roof={key};
  // A new strip repaints the same backing canvas. Its revision belongs to
  // this run, so a replay with a different course never reuses stale roofs.
  tile(c,'roofline',sx-185,sy-key*Y-origin,370,origin+behind*Y+142,t=>{
    const visible=s.tiles.filter(p=>p.i>=key-behind&&p.i<=key+ahead);
    roofline(t,s,tile,visible,p=>185+p.x*X,p=>origin-(p.i-key)*Y);
  },s.roof);
  // A single beacon marks the next turn. It never steers the marble.
  const next=s.tiles.find(t=>t.turn&&!t.done&&t.i>=s.i-.5);
  for(const t of s.tiles){
    const u=x(t),v=y(t);
    if(u< -24||u>384||v< -s.pad-12||v>620+s.tail)continue;
    if(next===t&&!s.fall){
      const k=s.reduced?0:clamp((t.i-s.i)/3,0,1);
      oval(c,u,v,14+10*k,8+6*k,'#fcf49d50','#fffac2',2);
      if(s.contrast){
        const after=s.tiles.find(p=>p.i===t.i+1);
        if(after)badge(c,tile,u,v,after.x<t.x?'left':'right',26);
      }else oval(c,u,v,6,3.8,'#ffb32b','#884726',1.2);
    }
    if(t.gap)lights(c,tile,t,u,v);
    if(t.star){
      tile(c,'prize',u-14,v-24+(s.reduced?0:Math.sin(s.time*4)*2),28,37,t=>{
        oval(t,14,27,10,5,'#28386063');star(t,14,14,11,'#ffca4e','#803635',1.7);
      });
    }
  }
  const gold=s.goldUntil>s.time;
  const lift=s.reduced||s.fall?0:s.lift||0;
  if(!s.reduced&&!s.fall){
    const trail=s.trail;
    for(let i=0;i<trail.length;i++){
      const p=trail[i],u=x(p),v=y(p)-14-29*p.lift;
      if(gold){
        if(i===1||i===4)star(c,u,v,3+i,'#fffabb','#f69315',1.7);
        else dot(c,u,v,1+i,'#ffb913','#fff396',1.5);
      }else if(i>4)dot(c,u,v,i*.53,'#fffada88');
    }
  }
  if(!s.fall)oval(c,cx+3,H+1,15-6*lift,7-3*lift,'#19094899');
  const f=s.fall;
  c.save();c.translate(cx+s.dir*55*f,H-14-29*lift+f*f*880);
  c.scale(1-f,1-f);c.globalAlpha=clamp(1.6-f*3.7,0,1);
  if(gold){
    tile(c,'comet',-29,-21,58,42,b=>{
      dot(b,29,21,19,'#ffb627','#fffcce',2);
      for(const sign of [-1,1])star(b,29+sign*22,12,5,'#ffeb52',navy,1.3);
      b.translate(9,1);marble(b);
    });
  }else tile(c,'ball',-20,-20,40,40,marble);
  if(!s.reduced){
    c.rotate(.49*s.dir);
    const bend=Math.sin(s.roll||0)*13;
    c.beginPath();c.moveTo(0,-14);c.bezierCurveTo(bend*1.25,-8,bend*1.25,8,0,14);
    c.strokeStyle='#fff9b9be';c.lineWidth=2;c.stroke();
  }
  c.restore();c.restore();
}

function roofline(c,s,tile,visible,x,y){
  // Paint walls first, then the continuous surface. A joint is never a gap.
  for(let i=visible.length-1;i>=0;i--){
    const t=visible[i];if(t.gap)continue;
    tile(c,'wall',x(t)-37,y(t),74,142,facade);
  }
  // The border shape depends only on the two neighbours. Stamp each of
  // the few distinct silhouettes instead of tracing every edge on each strip.
  for(const t of visible){
    const u=x(t),v=y(t);
    if(t.gap){
      tile(c,'roof-jump',u-12,v-12,24,26,b=>{
        for(const d of [-1,0,1])path(b,[2,16+d*8,12,10+d*8,22,16+d*8],'#ffda63',2);
      });
      continue;
    }
    const index=t.i-s.tiles[0].i;
    const before=(s.tiles[index-1]?.x??t.x)-t.x,after=(s.tiles[index+1]?.x??t.x)-t.x;
    const key=(t.turn?'corner':'straight')+((before+1)*3+after+1);
    tile(c,key,u-39,v-24,78,48,b=>{
      const x=39,y=24;
      poly(b,[x-X,y,x,y-Y,x+X,y,x,y+Y],t.turn?'#86f9de':'#3cc8cd','#48d4d0',1.4);
      for(const dir of [-1,1])for(const side of [-1,1]){
        if((dir<0?before:after)===side)continue;
        path(b,[x,y-dir*Y,x+side*X,y],navy,4);
        path(b,[x,y-dir*(Y-2),x+side*(X-3),y],rim,2);
      }
      if(t.turn){
        oval(b,x,y,13,7,'#167c9d','#eaffea',2);oval(b,x,y,5,3,rim);
      }
    });
  }
}
