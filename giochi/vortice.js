import {ramp,scene,badge,mix,clamp,rect,oval,dot,poly,ink,milk,gold,burst,reward,pick,text,tree,house,jewel,star} from './arte.js?v=10';
export const hint='Trascina verso le stelle. Evita chi ha più punti.';
export const rules='Resta l’ultimo vortice. Raccogli stelle e oggetti sempre più grandi. Insegui i verdi con il + e scappa dai rossi con il punto esclamativo. Con lo stesso punteggio rimbalzate. Col tempo i rivali diventano più veloci e ti inseguono da più lontano. Per scattare trascina più lontano quando il cerchio dorato è pieno.';
const boostThreshold=88;
export const demo=[
 {text:'Trascina verso le stelle. Quando cresci puoi prendere oggetti più grandi.',x:124,y:405,dx:65,hold:.86,after:.32},
 {text:'Raccogli altre stelle. Scappa da chi ha più punti di te. Cerca il punto esclamativo.',x:194,y:415,dy:-63,hold:.95,after:.22},
 {text:'Trascina più lontano per scattare. Insegui chi ha meno punti di te.',x:203,y:395,dx:-116,minLength:boostThreshold,hold:.59,after:.25}
];
const need=[0,12,48,124,275,540],size=[19,26,34,44,56,71],cost=[1,3,6,9,14,22];
const types=['Stelle','Alberi','Chioschi','Casette','Palazzi','Torri'];
const unit=104,N=16,edge=N*unit,mid=edge/2;
function vortex(x,y,score){
  let rank=0;while(score>=need[rank+1])rank++;
  return {x,y,vx:0,vy:0,score,rank,r:size[rank],total:0,dead:false,think:0,dx:0,dy:0};
}
export function create(rng){
  const s=scene({...vortex(mid,mid,0),items:[],bins:Array.from({length:N*N},()=>[]),
    active:false,steering:false,dx:0,dy:0,boost:0,cool:0,knockouts:0,falling:[],ending:0},rng);
  s.bots=[[.13,.14,9],[.87,.17,34],[.13,.86,0],[.88,.86,24],[.19,.51,50]].map(
    ([x,y,p],i)=>({...vortex(x*edge,y*edge,p),id:i}));
  function add(x,y,k){
    const a={x,y,k};
    s.items.push(a);s.bins[Math.floor(y/unit)*N+Math.floor(x/unit)].push(a);
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=(i+.5)*unit,y=(j+.5)*unit;
    if(Math.abs(x-mid)<210&&Math.abs(y-mid)<165)continue;
    add(x,y,1+pick(s,5));
    for(let n=-1;n<=1;n++)add(x+n*35,y+38,pick(s,5)?0:1);
  }
  for(const sign of [-1,1]){
    for(let n=1;n<6;n++)add(mid+n*32*sign,mid,0);
    for(let n=1;n<=4;n++)add(mid+157*sign,mid-33*n,0);
    for(let n=1;n<5;n++)add(mid+sign*33*n,mid-132,0);
    for(let n=1;n<=4;n++)add(mid+sign*34*n,mid+78,0);
    add(mid+sign*95,mid-66,1);
  }
  return s;
}
export function steer(s,dx,dy){
  s.active=true;
  const length=Math.hypot(dx,dy);
  s.dx=dx/Math.max(46,length);s.dy=dy/Math.max(46,length);
  if(length>boostThreshold&&!s.cool&&!s.steering){s.boost=.44;s.cool=3.6;s.tone=5;}
  if(length>boostThreshold)s.steering=true;
  if(length<60)s.steering=false;
}
export function act(s,x,y,dx=0,dy=0){steer(s,dx,dy);}
export const info=s=>'Liv. '+(s.rank+1)+'   ·   Rivali '+s.bots.filter(b=>!b.dead).length;
const dist2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
function nearby(s,p,r,visit){
  const left=Math.max(0,Math.floor((p.x-r)/unit)),right=Math.min(N-1,Math.floor((p.x+r)/unit));
  const top=Math.max(0,Math.floor((p.y-r)/unit)),bottom=Math.min(N-1,Math.floor((p.y+r)/unit));
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++)
    for(const a of s.bins[j*N+i])if(!a.gone&&!a.fall)visit(a);
}
function power(s,p,n){
  if(p===s)reward(s,n,'',1+p.rank%5);else p.score+=n;
  while(p.score>=need[p.rank+1]){
    p.rank++;
    if(p===s){reward(s,0,'Ora anche '+types[p.rank].toLowerCase()+'!',5);burst(s,180,314);}
  }
}
function collect(s,p){
  nearby(s,p,p.r,a=>{
    if(a.k>p.rank||dist2(a,p)>p.r*p.r)return;
    a.fall=1;a.owner=p;s.falling.push(a);p.total++;
    if(s.map)invalidate(s.map,a);
    if(p===s&&a.k>=3&&!s.low)burst(s,180,290,'#ffd680',7,94);
    power(s,p,cost[a.k]);
  });
}
// Only the live simulation clock advances. Give new players time to steer.
export const pace=s=>1+.66*ramp(Math.max(0,s.time-3)+s.knockouts*5+s.rank*1.6,32);
function decide(s,b,rate){
  let nearest=Infinity,target,escape=false;
  for(const other of [s,...s.bots]){
    if(other===b||other.dead||other.score===b.score)continue;
    const d=dist2(b,other);
    if(d<nearest){nearest=d;target=other;}
  }
  if(target&&nearest<((target.score>b.score?160:229+b.r)*(1+.58*(rate-1)))**2){
    escape=target.score>b.score;
    if(!escape&&s.time>5){
      // Aim ahead of a moving rival instead of always following its trail.
      const lead=Math.min(.42,Math.sqrt(nearest)/510)*(1+.4*(rate-1))*(.76+b.id*.11);
      const rival=target;
      target={x:rival.x+rival.vx*lead,y:rival.y+rival.vy*lead};
      // Split only when two hunters would overlap. Leave the other side open.
      if(nearest>10000&&rival===s&&s.time>9){
        const mate=s.bots.find(p=>p!==b&&!p.dead&&p.score>s.score&&dist2(p,b)<125**2);
        if(mate){
          const flank=(b.id<mate.id?-1:1)*Math.min(62,Math.sqrt(nearest)*.3);
          const theta=Math.atan2(s.y-b.y,s.x-b.x);
          target.x-=flank*Math.sin(theta);target.y+=flank*Math.cos(theta);
        }
      }
    }
  }else{
    let best=Infinity,food;
    nearby(s,b,275,a=>{
      if(a.k>b.rank)return;
      const weight=dist2(b,a)/(1+cost[a.k]*.42);
      if(weight<best){best=weight;food=a;}
    });
    if(food)target=food;
    else if(!target||target.score>b.score)target={x:s.rng()*edge,y:s.rng()*edge};
  }
  let x=target.x-b.x,y=target.y-b.y;
  if(escape){
    x=-x;y=-y;
    if(Math.abs(x)<55&&Math.abs(y)<55){
      const turn=b.id%2?1:-1;
      const side=x;x-=y*.44*turn;y+=side*.44*turn;
    }
    if(b.x<120||b.x>edge-120)x=mid-b.x;
    if(b.y<120||b.y>edge-120)y=mid-b.y;
  }
  const d=Math.hypot(x,y)||1;
  b.dx=x/d;b.dy=y/d;b.think=(.12+s.rng()*.13)/rate;
}
function move(s,p,d,rate){
  const speed=p===s?((s.boost?409:186)+s.rank*4)*(1+.37*(rate-1)):(100+7*p.id+5*p.rank)*rate;
  p.vx=mix(p.vx,p.dx*speed,Math.min(1,d*14));
  p.vy=mix(p.vy,p.dy*speed,Math.min(1,d*14));
  const i=p.rank,f=i===5?Math.min(1,(p.score-need[5])/900):(p.score-need[i])/(need[i+1]-need[i]);
  p.r=mix(p.r,mix(size[i],size[i+1]||85,f),Math.min(1,d*9));
  p.x=clamp(p.x+p.vx*d,p.r*.36,edge-p.r*.36);
  p.y=clamp(p.y+p.vy*d,p.r*.36,edge-p.r*.36);
  collect(s,p);
}
function duel(s,a,b){
  if(dist2(a,b)>(a.r+b.r)**2*.36)return;
  if(a.score===b.score){
    const y=b.y-a.y,x=b.x-a.x||(!y?1:0),d=Math.hypot(x,y);
    a.vx-=x*35/d;a.vy-=y*35/d;b.vx+=x*35/d;b.vy+=y*35/d;
    return;
  }
  const winner=a.score>b.score?a:b,loser=winner===a?b:a;
  loser.dead=true;
  power(s,winner,9+Math.floor(loser.score*.28));
  if(loser===s){s.ending=.54;s.tone=1;}
  else if(winner===s){
    s.knockouts++;s.tip='Rivale assorbito!';s.ttl=.83;burst(s,180,311,'#70ffb3',19,179);s.tone=5;
  }
}
export function update(s,d){
  if(!s.active)return;
  if(s.ending){
    s.ending=Math.max(0,s.ending-d);
    if(!s.ending)s.over='Un vortice rosso ti ha assorbito. Cresci prima di affrontarlo o scatta per sfuggirgli.';
    return;
  }
  s.boost=Math.max(0,s.boost-d);s.cool=Math.max(0,s.cool-d);
  for(let i=s.falling.length-1;i>=0;i--){
    const a=s.falling[i];a.fall-=5*d;
    if(a.fall<=0){a.gone=true;a.owner=null;s.falling.splice(i,1);}
  }
  const rate=pace(s);
  let remaining=0;for(const b of s.bots)if(!b.dead)remaining++;
  if(remaining===1&&!s.duel){s.duel=true;s.tip='Ultimo duello!';s.ttl=1.5;s.tone=4;}
  move(s,s,d,rate);
  for(const b of s.bots){
    if(b.dead)continue;
    b.think-=d;
    if(b.think<=0){
      if(s.duel&&b.score>s.score){
        const x=s.x+s.vx*.2-b.x,y=s.y+s.vy*.2-b.y,l=Math.hypot(x,y)||1;
        b.dx=x/l;b.dy=y/l;b.think=.13;
      }else decide(s,b,rate);
    }
    move(s,b,d,rate);
    duel(s,s,b);if(s.dead)return;
    for(const other of s.bots){
      if(other.id>=b.id||b.dead||other.dead)continue;
      duel(s,b,other);
    }
  }
  if(!s.bots.some(b=>!b.dead)){
    s.won=true;s.over='La piazza è tua! Hai assorbito '+s.knockouts+' rivali e raccolto '+s.total+' oggetti.';
  }
}
function plaza(c,index){
  rect(c,0,0,104,104,'#424863');
  rect(c,0,0,104,3,'#313457');
  rect(c,0,0,3,104,'#313457');
  rect(c,14,14,76,76,'#f1d89c',11,ink);
  rect(c,18,18,68,67,index%2?'#72c595':'#85ce92',9,'#ffecb6',4);
  for(let i=0;i<5;i++){
    rect(c,6,6+i*20,2,11,milk);
    rect(c,6+i*20,6,11,2,milk);
  }
  for(let i=0;i<4;i++)rect(c,95,34+i*9,8,5,milk);
  rect(c,26,27,51,50,index%3?'#a1d982':'#f5c680',6);
  rect(c,23,23,5,60,'#4ba5805c',2);
  if(index%3)for(const x of [30,74])for(const y of [26,76]){
    dot(c,x+2,y+2,5,'#468e67');dot(c,x,y,4.5,'#b2e14d');
  }
}
function district(c){
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    c.save();c.translate(i*104,j*104);plaza(c,i*4+j);c.restore();
  }
}
function prop(c,k){
  if(k===0)jewel(c,50,91,.86);
  if(k===1)tree(c,50,96,.86);
  if(k===2){
    rect(c,32,63,36,32,'#ffad25',4,ink,2);
    rect(c,36,71,28,12,ink);
    for(let i=0;i<6;i++)rect(c,29+i*7,60,8,12,i%2?milk:'#ff4768',3,ink);
    rect(c,29,55,43,8,'#fc5d65',3,ink);
  }
  if(k>=3)house(c,50,96,1+(k-3)*.1,k-2,30+(k-3)*15);
}
function square(c){
  rect(c,1,1,414,414,'#b17f79',36,'#413e54',2);
  rect(c,8,8,400,400,'#f1c28d',30,'#ffe9b0',4);
  for(let i=28;i<400;i+=20){
    rect(c,i,12,1,392,'#b9796350');rect(c,12,i,392,1,'#b9796350');
  }
  for(const x of [44,372])for(const y of [44,372]){
    rect(c,x-23,y-23,46,46,'#469579',14,'#fff2c0',4);
    rect(c,x-19,y-17,38,36,'#96d574',11);
    for(const i of [-1,1])for(const j of [-1,1])dot(c,x+i*11,y+j*10,3,'#fffa8a');
  }
  dot(c,208,208,125,'#de9d7d','#fff3ba',7);
  dot(c,208,208,116,'#ffcf92','#b6796f',2);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    dot(c,208+106*Math.cos(a),208+106*Math.sin(a),4,'#de9276');
  }
  star(c,208,208,95,'#f4af79','#ffeeb1',4);
  dot(c,208,208,48,'#d78468','#ffedb9',5);
  dot(c,208,208,38,'#fbb480');
}
const tau=Math.PI*2;
function vortexArt(c,x,y,r,color,time){
  c.save();c.translate(x,y);c.scale(r/32,r/32);
  dot(c,0,0,33,'#171035',color,3.8);
  c.rotate(time*2.7);
  for(let i=0;i<3;i++){
    c.rotate(tau/3);
    c.beginPath();c.moveTo(6,1);
    c.bezierCurveTo(22,-6,32,14,24,19);
    c.bezierCurveTo(31,2,18,-16,6,1);
    c.fillStyle=color;c.fill();
    c.beginPath();c.arc(0,0,28,.76,1.83);c.strokeStyle='#eeeaffb5';c.lineWidth=1.6;c.stroke();
  }
  dot(c,0,0,12,'#080929');c.restore();
}
function pointer(c,tile,x,y,color,angle,k,contrast){
  c.save();c.translate(x,y);c.rotate(angle);
  poly(c,[14,0,-6,-8,-3,0,-6,8],color,ink,2);
  c.restore();
  if(contrast){
    badge(c,tile,x-12*Math.cos(angle),y-12*Math.sin(angle),k,23);
    return;
  }
  tile(c,'sign'+k,x-11*Math.cos(angle)-10,y-11*Math.sin(angle)-10,20,20,t=>{
    dot(t,10,10,8,ink,color,1.3);
    text(t,10,10,k,10,milk,'');
  });
}
// One shared texture for the six sizes, with and without a collection
// ring. Switching between hundreds of individual canvases stalls mobile GPUs.
function sprites(low){
  const sheet=document.createElement('canvas'),ratio=low?1:1.5;
  sheet.width=84*6*ratio;sheet.height=120*2*ratio;
  const t=sheet.getContext('2d');t.scale(ratio,ratio);t.lineJoin=t.lineCap='round';
  for(let k=0;k<6;k++)for(let row=0;row<2;row++){
    t.save();t.translate(k*84-8,120*row+2);
    if(row)oval(t,50,96,12+k*4,7+k*2,'#27f5fb7a','#00fff2',2);
    prop(t,k);t.restore();
  }
  return {sheet,ratio,low};
}
function drawItem(c,s,a){
  const k=a.fall||1;
  if(a.fall){
    c.save();c.translate(mix(a.owner.x,a.x,k),mix(a.owner.y,a.y,k));
    c.rotate((1-k)*(a.k>=3?2.5:1.6));c.scale(k,a.k>=3?k*k:k);c.translate(-a.x,-a.y);
  }
  const ring=a.k<=s.rank&&a.k&&!a.fall;
  const w=a.k>1?80:a.k?38:22,h=a.k>2?96:a.k?44:16,total=h+(ring?19:8);
  const {sheet,ratio}=s.sprites;
  c.drawImage(sheet,(a.k*84+42-w/2)*ratio,((ring?120:0)+98-h)*ratio,w*ratio,total*ratio,
    a.x-w/2,a.y-h,w,total);
  if(a.fall){
    c.restore();
    if(a.k>=3&&!s.low&&!s.reduced){
      for(let j=0;j<4;j++){
        const spread=(j-1.5)*32*(1-k);
        rect(c,mix(a.owner.x,a.x,k)+spread,mix(a.owner.y,a.y,k)-Math.sin(k*3.14)*(21+j*6),7*k,12*k,j%2?'#f8bc60':'#ddd6fc');
      }
    }
  }
}
// Slow phones keep a small texture per visible district. Moving the camera
// never invalidates it. Rivals collecting off screen do no rendering work.
const chunk=unit*4,side=N/4;
function invalidate(map,a){
  const left=Math.max(0,Math.floor((a.x-40)/chunk)),right=Math.min(side-1,Math.floor((a.x+40)/chunk));
  const top=Math.max(0,Math.floor((a.y-96)/chunk)),bottom=Math.min(side-1,Math.floor((a.y+19)/chunk));
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++)map[j*side+i]?.changes.push(a);
}
function skyline(s,c,tile,x,y){
  s.map??=[];
  const i=x/chunk,j=y/chunk,key=j*side+i;
  let block=s.map[key];
  if(!block){
    const map=document.createElement('canvas');
    map.width=map.height=chunk*.75;
    const ctx=map.getContext('2d',{alpha:false});
    ctx.scale(.75,.75);ctx.translate(-x,-y);
    const pieces=[];
    for(let b=Math.max(0,j*4-1);b<Math.min(N,j*4+5);b++)for(let a=Math.max(0,i*4-1);a<Math.min(N,i*4+5);a++)
      for(const obj of s.bins[b*N+a]){
        if(obj.x+40>=x&&obj.x-40<=x+chunk&&obj.y+19>=y&&obj.y-96<=y+chunk)pieces.push(obj);
      }
    block=s.map[key]={ctx,pieces,changes:[],rank:-1};
  }
  const {ctx,pieces,changes}=block;
  if(block.rank!==s.rank||changes.length){
    const partial=block.rank===s.rank&&changes.length===1;
    const a=changes[0];
    if(partial){
      ctx.save();ctx.beginPath();
      ctx.rect(Math.floor((a.x-44)/4)*4,Math.floor((a.y-100)/4)*4,92,124);
      ctx.clip();
    }
    tile(ctx,'district',x,y,chunk,chunk,district);
    if((i===1||i===2)&&(j===1||j===2))tile(ctx,'square',mid-208,mid-208,416,416,square);
    for(const obj of pieces){
      if(obj.fall||obj.gone||partial&&(Math.abs(obj.x-a.x)>90||Math.abs(obj.y-a.y)>124))continue;
      drawItem(ctx,s,obj);
    }
    if(partial)ctx.restore();
    block.rank=s.rank;changes.length=0;
  }
  c.drawImage(ctx.canvas,x,y,chunk+.5,chunk+.5);
}
export const anchor=.5;
export function draw(c,s,tile){
  if(!s.sprites||s.sprites.low!==s.low)s.sprites=sprites(s.low);
  const scale=1.035-s.r*.0046;
  const vw=185/scale,vh=(320+s.pad)/scale;
  c.save();c.translate(180,312);c.scale(scale,scale);c.translate(-s.x,-s.y);
  if(s.x<vw+14||s.x>edge-vw-14||s.y<vh+14||s.y>edge-vh-14){
    rect(c,s.x-vw,s.y-vh,vw*2,vh*2,'#26abcf');
    rect(c,-14,-14,edge+28,edge+28,'#ffe997',16,ink,3);
  }
  const cached=s.low&&s.rank>=2;
  for(let x=0;x<edge;x+=chunk)for(let y=0;y<edge;y+=chunk){
    if(x>=s.x+vw||x+chunk<=s.x-vw||y>=s.y+vh||y+chunk<=s.y-vh)continue;
    if(cached)skyline(s,c,tile,x,y);
    else tile(c,'district',x,y,chunk+.4,chunk+.4,district);
  }
  if(!cached){
    if(Math.abs(s.x-mid)<vw+208&&Math.abs(s.y-mid)<vh+208)
      tile(c,'square',mid-208,mid-208,416,416,square);
    const left=Math.max(0,Math.floor((s.x-vw-40)/unit)),right=Math.min(N-1,Math.floor((s.x+vw+40)/unit));
    const top=Math.max(0,Math.floor((s.y-vh-20)/unit)),bottom=Math.min(N-1,Math.floor((s.y+vh+96)/unit));
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      for(const a of s.bins[j*N+i]){
        if(a.gone||a.fall||Math.abs(a.x-s.x)>vw+40||a.y<s.y-vh-19||a.y>s.y+vh+96)continue;
        drawItem(c,s,a);
      }
    }
  }
  if(!s.low&&!s.reduced){
    for(let i=0;i<4;i++){
      const tx=(s.time*(44+i*4)+i*339)%edge,ty=(3*i+2)*unit;
      if(Math.abs(tx-s.x)<vw&&Math.abs(ty-s.y)<vh)
        tile(c,'taxi'+(i%2),tx-13,ty-6,26,12,t=>{
          rect(t,1,1,24,10,i%2?'#ffda36':'#fe675a',4,ink,1);
          rect(t,7,2,12,8,'#faf9e5',2);rect(t,16,3,3,6,'#6089ae');
        });
    }
  }
  const signs=[];
  for(const b of s.bots){
    if(b.dead)continue;
    const dx=(b.x-s.x)*scale,dy=(b.y-s.y)*scale;
    const mark=b.score>s.score?'!':b.score===s.score?'=':'+';
    const color=b.score>s.score?'#ff3656':b.score===s.score?'#ffdd55':'#66ff9a';
    const k=Math.max(Math.abs(dx)/147,dy>0?dy/(252+s.tail):-dy/(204+s.pad));
    if(k>1)signs.push([180+dx/k,312+dy/k,color,Math.atan2(dy,dx),mark,s.contrast]);
    if(k>1.55)continue;
    vortexArt(c,b.x,b.y,b.r,color,s.time);
    text(c,b.x,b.y,b.score,13/scale,milk,ink,2);
    if(s.contrast&&k<=1){
      badge(c,tile,b.x,b.y-b.r-12/scale,mark,25/scale);
    }else if(!s.contrast&&b.score>s.score){
      poly(c,[b.x-9,b.y-b.r-10,b.x,b.y-b.r-28,b.x+9,b.y-b.r-10],color,ink,2);
      text(c,b.x,b.y-b.r-17,'!',11,milk,'');
    }
  }
  const r=s.dead?s.r*s.ending/.54:s.r;
  if(s.boost)for(let i=5;i>0;i--)dot(c,s.x-s.vx*.028*i,s.y-s.vy*.028*i,r*(1-i*.11),'#fff9a152');
  if(r>0){
    vortexArt(c,s.x,s.y,r,'#44faff',s.time);
    c.beginPath();c.arc(s.x,s.y,r+6,-Math.PI/2,tau*(1-s.cool/3.6)-Math.PI/2);
    c.strokeStyle=gold;c.lineWidth=3;c.stroke();
    if(!s.dead)text(c,s.x,s.y,s.score,13/scale,milk,ink,2);
  }
  for(const a of s.falling)if(Math.abs(a.x-s.x)<vw+60&&Math.abs(a.y-s.y)<vh+110)drawItem(c,s,a);
  c.restore();
  if(s.active)for(const sign of signs)pointer(c,tile,...sign);
  const next=need[s.rank+1];
  if(s.active&&!s.dead){
    const y=561+s.tail-10;
    rect(c,70,y-16,220,43,'#151337e8',18);
    text(c,180,y,next?types[s.rank+1]+' a '+next+' punti':'Dimensione massima',13,milk,'');
    rect(c,90,y+11,180,6,'#665699',3);
    rect(c,90,y+11,180*(next?(s.score-need[s.rank])/(next-need[s.rank]):1),6,'#54ffde',3);
  }
  if(s.stick){
    const {x,y,dx,dy}=s.stick;
    dot(c,x,y,33,'#23093c55',milk,1.5);
    const div=Math.max(1,Math.hypot(dx,dy)/31);
    dot(c,x+dx/div,y+dy/div,13,gold,ink,2);
  }
}
