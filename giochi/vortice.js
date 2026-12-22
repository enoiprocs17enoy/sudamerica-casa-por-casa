import {sheet,ramp,scene,badge,mix,clamp,rect,oval,dot,poly,ink,milk,gold,burst,reward,pick,text,tree,house,jewel,star} from './arte.js?v=11';
export const hint='Trascina verso le stelle. Evita chi ha più punti.';
export const rules='Resta l’ultimo vortice. Raccogli stelle e oggetti sempre più grandi. Insegui i verdi con il + e scappa dai rossi con il punto esclamativo. Con lo stesso punteggio rimbalzate. Col tempo i rivali diventano più veloci e ti inseguono da più lontano. Per scattare trascina più lontano quando il cerchio dorato è pieno.';
const boostThreshold=88;
export const demo=[
 {text:'Trascina verso le stelle. Quando cresci puoi prendere oggetti più grandi.',x:124,y:405,dx:65,hold:.86,after:.32},
 {text:'Raccogli altre stelle. Scappa da chi ha più punti di te. Cerca il punto esclamativo.',x:194,y:415,dy:-63,hold:.95,after:.22},
 {text:'Trascina più lontano per scattare. Insegui chi ha meno punti di te.',x:203,y:395,dx:-116,minLength:boostThreshold,hold:.59,after:.25}
];
// Same starting board in the movie and in practice. Stop on the taxi lane
// for the fourth move so the player sees the taxi come to them.
export const districtDemo=[
 {...demo[0],text:'Trascina a destra per prendere le stelle. Lo scudo azzurro ti protegge per 5 secondi.'},
 {...demo[1],hold:.7,text:'Sali lungo la fila di stelle. A 12 punti puoi prendere alberi e taxi.'},
 {...demo[2],hold:1.43,after:.23,text:'Trascina più lontano a sinistra per scattare. Il cerchio dorato si ricarica.'},
 {x:192,y:397,dy:-60,hold:.32,after:.98,text:'Sali un poco e fermati sulla strada. Il taxi arriverà da te.'},
 {x:221,y:396,dx:-65,hold:1.35,after:.2,text:'Vai a sinistra al mercato. Ora lo scudo è finito. Evita i rivali con il punto esclamativo.'}
];
const need=[0,12,48,124,275,540],size=[19,26,34,44,56,71],cost=[1,3,6,9,14,22];
const types=['Stelle','Alberi','Chioschi','Casette','Palazzi','Torri'];
const unit=104,N=16,edge=N*unit,mid=edge/2;
function vortex(x,y,score){
  let rank=0;while(score>=need[rank+1])rank++;
  return {x,y,vx:0,vy:0,score,rank,r:size[rank],total:0,dead:false,think:0,dx:0,dy:0};
}
const shore=j=>j===4||j===11;
const market=(i,j)=>j>=6&&j<10&&(i>=2&&i<6||i>=10&&i<14);
const shield=5;
export const districts=rng=>create(rng,true);
export const districtRules='Hai 5 secondi di scudo. Cerca le stelle al mercato. Dal livello 2 prendi i taxi, dal 3 anche le barche. Se compaiono le frecce davanti a un rivale, spostati di lato prima dello scatto.\nSe vedi un lucchetto, torna quando hai raggiunto il numero di stelle a destra.';
// The rising pickup notes and the falling double warning work offline.
const pitches=[0,196,247,294,392,523,147,587];
export function districtSound(ctx,n){
  const at=ctx.currentTime;
  const count=n===7||n===5?2:1;
  for(let i=0;i<count;i++){
    const t=at+i*.096,osc=ctx.createOscillator(),gain=ctx.createGain();
    const hz=pitches[n]*(i?(n===7?.75:1.5):1);
    osc.type='triangle';osc.frequency.value=hz;
    osc.frequency.exponentialRampToValueAtTime(hz*(n===7?.72:1.16),t+.084);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(n===7?.054:.038,t+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.155);
    osc.connect(gain);gain.connect(ctx.destination);
    osc.start(t);osc.stop(t+.16);
  }
}
export function create(rng,zoned=false){
  const s=scene({...vortex(mid,mid,0),items:[],bins:Array.from({length:N*N},()=>[]),
    active:false,steering:false,dx:0,dy:0,boost:0,cool:0,knockouts:0,falling:[],ending:0},rng);
  s.bots=[[.13,.14,9],[.87,.17,34],[.13,.86,0],[.88,.86,24],[.19,.51,50]].map(
    ([x,y,p],i)=>({...vortex(x*edge,y*edge,p),id:i}));
  if(zoned){
    s.zoned=true;s.guard=shield;s.cars=[];s.rides=0;
    s.contact=null;s.lock=null;s.lockAfter=new Float64Array(8);
    for(const bot of s.bots){
      bot.wind=bot.dash=0;bot.cool=4.8+bot.id*.73;
    }
  }
  function add(x,y,k){
    const a={x,y,k};
    s.items.push(a);s.bins[Math.floor(y/unit)*N+Math.floor(x/unit)].push(a);
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=(i+.5)*unit,y=(j+.5)*unit;
    if(Math.abs(x-mid)<210&&Math.abs(y-mid)<165)continue;
    if(zoned&&shore(j))continue;
    if(zoned&&market(i,j)){
      add(x,y,pick(s,4)?2:1);
      for(const dx of [-32,0,32])for(const dy of [-34,34])add(x+dx,y+dy,0);
      continue;
    }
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
  if(zoned){
    // Split the central rewards across all four exits. The moving objects
    // are not baked into city blocks and never invalidate a cached street.
    for(const i of [-1,1])for(const j of [-1,1]){
      add(mid+i*168,mid+j*160,3);
      add(mid+i*75,mid+j*144,2);
    }
    function lane(axis,at,v,k,count){
      const offset=s.rng()*edge;
      for(let n=0;n<count;n++){
        const pos=(offset+n*edge/count)%edge;
        s.cars.push({x:axis?at:pos,y:axis?pos:at,vx:axis?0:v,vy:axis?v:0,k,wait:0});
      }
    }
    for(const sign of [-1,1]){
      lane(false,mid+sign*3.5*unit,-sign*54,2,3);
      lane(false,mid+sign*3.16*unit,sign*78,1,3);
      lane(true,mid+sign*(2*unit+7),-sign*72,1,3);
    }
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
const unlock=rank=>rank===1?'Alberi e taxi':rank===2?'Chioschi e barche':types[rank];
function power(s,p,n){
  if(p===s)reward(s,n,'',1+p.rank%5);else p.score+=n;
  while(p.score>=need[p.rank+1]){
    p.rank++;
    if(p===s){reward(s,0,s.zoned&&p.rank<=2?unlock(p.rank):'Ora anche '+types[p.rank].toLowerCase()+'!',5);burst(s,180,314);}
  }
}
function traffic(s,dt){
  for(const a of s.cars){
    if(a.wait>0){a.wait=Math.max(0,a.wait-dt);continue;}
    if(a.vx)a.x=(a.x+a.vx*dt+edge)%edge;
    else a.y=(a.y+a.vy*dt+edge)%edge;
  }
}
function takeVehicle(s,p){
  for(const a of s.cars){
    if(a.wait||Math.abs(a.x-p.x)>p.r||dist2(a,p)>p.r*p.r)continue;
    if(a.k>p.rank){
      if(p===s)notice(s,a);
      continue;
    }
    s.falling.push({...a,ride:true,owner:p,fall:1});
    a.wait=9;
    if(a.vx)a.x=a.vx>0?0:edge;
    else a.y=a.vy>0?0:edge;
    p.total++;
    power(s,p,a.k===1?7:14);
    if(p===s){s.rides++;s.tone=4;}
  }
}
// Track the nearest inaccessible object in the existing pickup pass. This
// is presentation only. Never change what falls, its value or its owner.
function notice(s,a){
  if(!s.contact||dist2(a,s)<dist2(s.contact,s))s.contact=a;
}
function trackLock(s){
  const a=s.contact;
  if(s.lock&&(s.lock.k<=s.rank||s.lock.gone||s.lock.fall||s.lock.wait||s.time>s.lockUntil))s.lock=null;
  if(!a||a.k<=s.rank||a.gone||a.fall||a.wait){s.holding=null;return;}
  if(s.holding!==a){s.holding=a;s.since=s.time;return;}
  if(s.time-s.since<.16)return;
  if(s.lock!==a){
    // A lap by the same kind of object should not give the same reminder
    // every second. If the player stops over it, answer even on a revisit.
    const kind=a.k+(a.vx||a.vy?5:0);
    if(s.time<s.lockAfter[kind]&&s.time-s.since<.55){s.lock=null;return;}
    s.lockAfter[kind]=s.time+6;
    s.lock=a;
    s.lockSide=s.vy< -20?1:-1;
  }
  s.lockUntil=s.time+.85;
}
function collect(s,p){
  const player=s.zoned&&p===s;
  if(player)s.contact=null;
  nearby(s,p,p.r,a=>{
    if(a.k>p.rank){
      if(player&&dist2(a,p)<=p.r*p.r)notice(s,a);
      return;
    }
    if(dist2(a,p)>p.r*p.r)return;
    a.fall=1;a.owner=p;s.falling.push(a);p.total++;
    if(s.map)invalidate(s.map,a);
    if(p===s&&a.k>=3&&!s.low)burst(s,180,290,'#ffd680',7,94);
    power(s,p,cost[a.k]);
  });
  if(s.zoned&&(p.rank||player))takeVehicle(s,p);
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
// Five rivals with different priorities. They move on the same board,
// take the same objects as the player and cannot steer during a charge.
function choose(s,b,rate){
  let prey=null,threat=null,preyDist=Infinity,danger=Infinity;
  for(let i=-1;i<s.bots.length;i++){
    const o=i<0?s:s.bots[i];
    if(o===b||o.dead)continue;
    const d=dist2(b,o);
    if((o.score>b.score||o===s&&s.guard>0)&&d<danger){danger=d;threat=o;}
    else if(o.score<b.score&&d<preyDist){preyDist=d;prey=o;}
  }
  let x=0,y=0;
  const fleeing=threat&&danger<(170+threat.r*.6)**2;
  const hunt=(b.id===0?245:b.id===3?310:191)+b.r+Math.min(96,s.time*2);
  if(fleeing){
    x=b.x-threat.x;y=b.y-threat.y;
    // Slide along the boundary instead of running back into the hunter.
    if(b.x<86&&x<0||b.x>edge-86&&x>0){x*= -.18;y=(b.y<mid?1:-1)*145;}
    if(b.y<86&&y<0||b.y>edge-86&&y>0){y*= -.18;x=(b.x<mid?1:-1)*145;}
    b.intent='evade';
  }else if(prey&&(s.duel||preyDist<hunt*hunt)){
    const lead=Math.min(.57,Math.sqrt(preyDist)/520)*(b.id===3?1.32:b.id===0?1:.48);
    x=prey.x+prey.vx*lead-b.x;
    y=prey.y+prey.vy*lead-b.y;
    b.intent='hunt';
    if(!b.cool&&s.time>9&&preyDist>115**2&&preyDist<(225+b.r)**2&&(s.duel||b.id===0||b.id===3)){
      b.wind=.62;b.cool=6.4-(rate-1)*2;b.intent='charge';
      if(prey===s){s.tone=7;s.alert=b.wind;}
    }
  }else{
    let best=Infinity,food;
    nearby(s,b,246,a=>{
      if(a.k>b.rank)return;
      const weight=b.id===4?.84:b.id===2?.18:.44;
      const d=dist2(b,a)/(1+cost[a.k]*weight);
      if(d<best){best=d;food=a;}
    });
    if(b.rank)for(const car of s.cars){
      if(car.wait||car.k>b.rank)continue;
      const d=dist2(b,car)/(b.id===1?13:3);
      if(d<best){best=d;food=car;}
    }
    if(food){
      const predict=Math.min(.55,Math.sqrt(best)/155);
      x=food.x-b.x+(food.vx||0)*predict;y=food.y-b.y+(food.vy||0)*predict;
      b.intent=food.vx||food.vy?'traffic':'collect';
    }else if(prey){
      x=prey.x-b.x;y=prey.y-b.y;b.intent='hunt';
    }else{
      const lane=b.id===1?3.5*unit:0;
      x=mid+(b.x<mid?-410:410)-b.x;y=mid+(b.y<mid?-lane:lane)-b.y;
      b.intent='return';
    }
  }
  const length=Math.hypot(x,y)||1;
  b.dx=x/length;b.dy=y/length;b.think=(.14+s.rng()*.13)/rate;
}
function rival(s,b,d,rate){
  b.cool=Math.max(0,b.cool-d);
  if(b.wind){
    b.wind=Math.max(0,b.wind-d);
    if(!b.wind){b.dash=.43;b.think=0;}
  }else if(b.dash)b.dash=Math.max(0,b.dash-d);
  else if((b.think-=d)<=0)choose(s,b,rate);
}
function move(s,p,d,rate){
  let speed=p===s?((s.boost?409:186)+s.rank*4)*(1+.37*(rate-1)):(100+7*p.id+5*p.rank)*rate;
  if(s.zoned&&p!==s){
    if(p.wind)speed=12;
    else if(p.dash)speed=370;
    else speed*=Math.min(1.02,.76+s.time*.011);
  }
  p.vx=mix(p.vx,p.dx*speed,Math.min(1,d*14));
  p.vy=mix(p.vy,p.dy*speed,Math.min(1,d*14));
  const i=p.rank,f=i===5?Math.min(1,(p.score-need[5])/900):(p.score-need[i])/(need[i+1]-need[i]);
  p.r=mix(p.r,mix(size[i],size[i+1]||85,f),Math.min(1,d*9));
  p.x=clamp(p.x+p.vx*d,p.r*.36,edge-p.r*.36);
  p.y=clamp(p.y+p.vy*d,p.r*.36,edge-p.r*.36);
  collect(s,p);
}
function duel(s,a,b){
  if(s.guard>0&&(a===s||b===s))return;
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
  if(s.zoned){
    s.guard=Math.max(0,shield-s.time);
    s.alert=Math.max(0,(s.alert||0)-d);
    traffic(s,d);
  }
  let remaining=0;for(const b of s.bots)if(!b.dead)remaining++;
  if(remaining===1&&!s.duel){s.duel=true;s.tip='Ultimo duello!';s.ttl=1.5;s.tone=4;}
  move(s,s,d,rate);
  for(const b of s.bots){
    if(b.dead)continue;
    if(s.zoned)rival(s,b,d,rate);
    else if((b.think-=d)<=0){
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
  if(s.zoned)trackLock(s);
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
// Two fixed overlays shared by all city blocks, including the low-memory map.
function bazaar(c){
  rect(c,0,0,208,208,'#ad6962');
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
    const x=i*unit,y=j*unit;
    rect(c,x+3,y+3,98,98,'#ffc980',8,'#753953',2);
    rect(c,x+11,y+10,82,84,'#ee945e',6,'#ffe8ae',2);
    for(let n=0;n<6;n++)rect(c,x+18+n*13,y+11,1,80,'#ffd89566');
    rect(c,x+18,y+28,68,45,'#9b4860',8);
    rect(c,x+22,y+24,60,44,'#ffd989',4);
    for(const dir of [-1,1]){
      const tx=x+52+dir*42;
      rect(c,tx-3,y+33,6,40,'#5d3155',2);
      for(let n=0;n<4;n++){
        const color=(i+j)%2?'#00a599':'#fb4765';
        rect(c,tx-6,y+32+n*10,12,10,n%2?'#fff5ce':color,2);
      }
    }
    for(const sign of [-1,1])for(const q of [-1,1]){
      const a=x+52+40*sign,b=y+52+40*q;
      dot(c,a,b,5,'#73364a');dot(c,a,b-1,3,'#fffada');
    }
  }
}
function canal(c){
  rect(c,0,0,416,104,'#514970');
  rect(c,0,20,416,64,'#036280');
  rect(c,0,24,416,56,'#15a7c7');
  rect(c,0,29,416,45,'#32c6d9');
  for(let i=0;i<49;i++){
    const x=i*97%408,y=26+i*13%52;
    rect(c,x,y,6+(i*7)%21,1.8,i%4?'#0c8cc2a0':'#adf7ff');
  }
  for(const sign of [-1,1]){
    const y=52+sign*32;
    rect(c,0,y-3,416,6,'#f8cb8c');
    rect(c,0,y-2,416,2,'#fff6c1');
    for(let j=0;j<4;j++){
      const x=j*104;
      rect(c,x+34,y-6,36,13,'#b07556',2,ink,1);
      for(let n=0;n<6;n++)rect(c,x+35+n*5.8,y-5,4.5,11,'#ffd591',1);
      for(const post of [35,69])dot(c,x+post,y,3,'#ffecc7',ink,1);
      for(const mark of [3,20,87])rect(c,x+mark,y+sign*12,12,2,'#ffecac');
    }
  }
}
function sea(c){
  rect(c,0,0,416,416,'#26abcf');
  for(let i=0;i<56;i++){
    const x=18+i*103%382,y=9+(i*61)%397;
    rect(c,x-10,y,21,3,i%3?'#1a9bc6':'#50d5de',1.5);
    rect(c,x-6,y+5,9,2,'#58d8db',1);
  }
  for(const [x,y] of [[85,75],[280,341]]){
    oval(c,x,y,15,7,'#8eeeff','#eeffff',2);
    dot(c,x,y-4,9,'#fe6a52',ink,2);
    dot(c,x,y-4,5,'#fff7dd');
  }
}
function scenery(c,s,tile,x,y){
  if(!s.zoned||y!==chunk&&y!==2*chunk)return;
  tile(c,'canal',x,y===chunk?y:y+3*unit,416,104,canal);
  tile(c,'bazaar',x+(x%832?0:208),y+(y===chunk?208:0),208,208,bazaar);
}
function taxi(c){
  rect(c,9,13,39,19,'#21194377',7);
  for(const x of [15,39])rect(c,x,6,5,25,ink,2);
  rect(c,7,8,43,21,'#ffaa11',6,ink,1.6);
  rect(c,8,10,40,16,'#ffe543',5);
  rect(c,14,9,25,19,'#143667',4);
  rect(c,16,11,21,15,'#68e6fc',4);
  rect(c,20,9,13,19,'#ffd131',2,ink,1);
  rect(c,23,13,7,11,'#fdf8e3',2,ink,1);
  for(const y of [11,21])rect(c,46,y,3,5,'#fff7cc',1);
  rect(c,8,12,3,4,'#ff4a49',1);
  rect(c,8,21,3,4,'#ff4a49',1);
}
function ferry(c){
  poly(c,[2,14,18,16,18,22,2,24,9,19],'#f0ffffbc');
  poly(c,[9,8,39,8,49,12,57,19,49,26,39,30,9,30,6,19],'#d4ffff',ink,1.8);
  poly(c,[11,10,39,10,49,15,54,19,49,23,39,28,11,28],'#fc7252');
  rect(c,15,9,26,20,'#125080',4,ink,1);
  rect(c,17,10,21,18,'#8deaff',2);
  rect(c,20,9,15,20,'#fff7dd',3);
  dot(c,27,19,6,'#ff6a33');dot(c,27,19,3,'#ffedcd');
}
function vehicle(c,s,tile,a){
  const k=a.fall||1;
  c.save();
  if(a.fall){
    c.translate(mix(a.owner.x,a.x,k),mix(a.owner.y,a.y,k));
    c.rotate((1-k)*2.1);c.scale(k,k);
  }else{
    c.translate(a.x,a.y);
    if(a.k<=s.rank)oval(c,0,0,25,18,'#26f1fc66',s.contrast?'#fff':'#3ffff8',2.4);
  }
  if(a.vy)c.rotate(Math.sign(a.vy)*Math.PI/2);
  else if(a.vx<0)c.scale(-1,1);
  const boat=a.k===2;
  tile(c,boat?'ferry':'cab',-30,-19,60,38,boat?ferry:taxi);
  c.restore();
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
const widths=[22,38,80,80,80,80],heights=[16,44,44,96,96,96];
function drawItem(c,s,a){
  const k=a.fall||1;
  if(a.fall){
    c.save();c.translate(mix(a.owner.x,a.x,k),mix(a.owner.y,a.y,k));
    c.rotate((1-k)*(a.k>=3?2.5:1.6));c.scale(k,a.k>=3?k*k:k);c.translate(-a.x,-a.y);
  }
  const ring=a.k<=s.rank&&a.k&&!a.fall;
  const w=widths[a.k],h=heights[a.k],total=h+(ring?19:8);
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
// The cached map runs at 7/8 or 3/4 scale. Align the clip with physical
// pixels in both modes. Keep one flat list per block, even on a busy street.
function patch(block,a,ring){
  const half=ring?13+4*a.k:widths[a.k]/2;
  const left=Math.max(block.x,Math.floor((a.x-half)/8)*8);
  const right=Math.min(block.x+chunk,Math.ceil((a.x+half)/8)*8);
  const top=Math.max(block.y,Math.floor((a.y-(ring?20:heights[a.k]))/8)*8);
  const bottom=Math.min(block.y+chunk,Math.ceil((a.y+(a.k?19:8))/8)*8);
  if(left<right&&top<bottom)block.cuts.push(left,top,right,bottom);
}
function crosses(cuts,a){
  const half=widths[a.k]/2;
  for(let i=0;i<cuts.length;i+=4){
    if(a.x+half>cuts[i]&&a.x-half<cuts[i+2]&&
      a.y+19>cuts[i+1]&&a.y-heights[a.k]<cuts[i+3])return true;
  }
  return false;
}
function skyline(s,c,x,y){
  const ratio=s.zoned?.875:.75;
  // Always rasterize pavement at the block's own pixel density, even when
  // the screen changes resolution halfway through a pickup.
  const tile=s.mapTiles??=sheet(ratio);
  s.map??=[];
  const i=x/chunk,j=y/chunk,key=j*side+i;
  let block=s.map[key];
  if(!block){
    const map=document.createElement('canvas');
    map.width=map.height=chunk*ratio;
    const ctx=map.getContext('2d',{alpha:false});
    ctx.scale(ratio,ratio);ctx.translate(-x,-y);
    const pieces=[];
    for(let b=Math.max(0,j*4-1);b<Math.min(N,j*4+5);b++)for(let a=Math.max(0,i*4-1);a<Math.min(N,i*4+5);a++)
      for(const obj of s.bins[b*N+a]){
        const half=widths[obj.k]/2;
        if(obj.x+half>x&&obj.x-half<x+chunk&&obj.y+19>y&&obj.y-heights[obj.k]<y+chunk)pieces.push(obj);
      }
    block=s.map[key]={ctx,x,y,pieces,changes:[],cuts:[],rank:-1};
  }
  const {ctx,pieces,changes,cuts}=block;
  const dirty=block.rank!==s.rank||changes.length>0;
  if(dirty){
    const fresh=block.rank<0;
    if(!fresh){
      cuts.length=0;
      for(const a of changes)patch(block,a,false);
      // A promotion changes only the halo at the base of each new target.
      // Include skipped levels when the camera returns to an old district.
      if(block.rank!==s.rank)for(const a of pieces){
        if(!a.fall&&!a.gone&&a.k>block.rank&&a.k<=s.rank)patch(block,a,true);
      }
    }
    if(fresh||cuts.length){
      const partial=!fresh&&cuts.length<=4*32;
      if(partial){
        ctx.save();ctx.beginPath();
        for(let n=0;n<cuts.length;n+=4)ctx.rect(cuts[n],cuts[n+1],cuts[n+2]-cuts[n],cuts[n+3]-cuts[n+1]);
        ctx.clip();
      }
      tile(ctx,'district',x,y,chunk,chunk,district);
      scenery(ctx,s,tile,x,y);
      if((i===1||i===2)&&(j===1||j===2))tile(ctx,'square',mid-208,mid-208,416,416,square);
      for(const obj of pieces){
        if(obj.fall||obj.gone||partial&&!crosses(cuts,obj))continue;
        drawItem(ctx,s,obj);
      }
      if(partial)ctx.restore();
    }
    block.rank=s.rank;changes.length=0;
  }
  if(c)c.drawImage(ctx.canvas,x,y,chunk+.5,chunk+.5);
  return dirty;
}
function threat(c,b,scale,reduced){
  c.save();c.translate(b.x,b.y);
  c.rotate(Math.atan2(b.dy,b.dx));
  if(b.wind>0||b.dash>0){
    const from=b.r+10;
    const length=b.wind?132:92*b.dash;
    rect(c,from,-10,length,20,'#83143890',8);
    for(let i=0;i<3;i++){
      const x=from+15+i*36;
      if(x>from+length)break;
      const arrow=[x-10,-12,x,-12,x+11,0,x,12,x-10,12,x,0];
      poly(c,arrow,'#ffec9c',ink,3.8);
      poly(c,arrow,'#ffe371','#fff',1.3);
    }
    if(!reduced&&b.wind)dot(c,0,0,b.r+15*b.wind,'#ff4a433a','#ffe8cb',3);
  }
  for(const sign of [-1,1]){
    const x=b.r*.8,y=sign*b.r*.54;
    poly(c,[x-4,y-8,x+13,y,x-5,y+8],'#fff4d3',ink,1.8/scale);
  }
  c.restore();
}
function radar(c){
  rect(c,0,0,78,78,'#181637ed',14,'#fcf2ce',2);
  rect(c,7,7,64,64,'#524870',7);
  for(const y of [23,51])rect(c,7,y,64,4,'#43cfe7');
  for(const x of [15,47])rect(c,x,31,16,16,'#e88d54',2);
  rect(c,32,32,14,14,'#ffe7a9',3);
}
function zone(s){
  if(Math.abs(Math.abs(s.y-mid)-3.5*unit)<unit*.66)return 'Canale';
  if(Math.abs(s.x-mid)<2*unit&&Math.abs(s.y-mid)<2*unit)return 'Piazza';
  if(market(Math.floor(s.x/unit),Math.floor(s.y/unit)))return 'Mercato';
  return 'Viali';
}
// Leave the path ahead, dash warnings, other scores and the thumb clear.
function pickupLock(c,s,tile,scale){
  const a=s.lock;
  if(!a||s.alert||s.over||s.ending||s.boost)return;
  const dy=s.lockSide*(s.r*scale+47),y=312+dy;
  if(s.stick&&(Math.abs(s.stick.x-180)<119&&Math.abs(s.stick.y-y)<65||
    Math.abs(s.stick.x+s.stick.dx-180)<119&&Math.abs(s.stick.y+s.stick.dy-y)<65))return;
  for(const b of s.bots){
    if(b.dead)continue;
    const r=b.r*scale;
    if(b.wind||b.dash||Math.abs(b.x-s.x)*scale<84+r&&Math.abs((b.y-s.y)*scale-dy)<49+r)return;
  }
  const k=a.k,limit=need[k];
  rect(c,102,y-18,156,36,'#1b153a',18,milk,2);
  dot(c,125,y,15,'#fff2cd');
  if(a.vx||a.vy){
    const boat=k===2;
    c.save();c.translate(110,y-9.5);c.scale(.5,.5);
    tile(c,boat?'ferry':'cab',0,0,60,38,boat?ferry:taxi);
    c.restore();
  }else{
    const {sheet,ratio}=s.sprites;
    const h=k<3?48:k===3?60:k===4?76:98,w=Math.min(h,84),width=w*26/h;
    c.drawImage(sheet,(k*84+42-w/2)*ratio,(100-h)*ratio,w*ratio,h*ratio,125-width/2,y-13,width,26);
  }
  rect(c,150,y-8,8,12,null,4,gold,2.4);
  rect(c,147,y-2,14,10,gold,2);
  dot(c,154,y+2,1.6,ink);
  text(c,201,y+1,s.score+' / '+limit,14,milk,'');
  star(c,243,y,8,gold,ink,1);
}
function streetPanel(c,s,tile){
  const y=600+s.tail-52;
  const dim=s.stick&&s.stick.y>y-78;
  if(dim)c.globalAlpha=.6;
  c.save();c.translate(13,y-39);
  tile(c,'radar',0,0,78,78,radar);
  for(const b of s.bots){
    if(b.dead)continue;
    const x=7+64*b.x/edge,z=7+64*b.y/edge;
    if(b.score>s.score)poly(c,[x,z-5,x+4,z+3,x-4,z+3],'#ff5b67','#100d20',1.4);
    else dot(c,x,z,3.6,b.score===s.score?gold:'#72fcad','#0b1539',1.5);
  }
  const x=7+64*s.x/edge,z=7+64*s.y/edge;
  dot(c,x,z,5,'#00e7f2',ink,2);dot(c,x,z,4,null,milk,1.7);
  c.restore();
  const next=need[s.rank+1];
  rect(c,98,y-32,250,64,'#181632ef',16,'#fff2dc',1.5);
  text(c,159,y-15,zone(s),13,'#fff2cc','');
  const label=s.guard?'Scudo':s.boost?'Scatto!':s.cool?'Ricarica':'Scatto pronto';
  text(c,s.guard?264:279,y-15,label,13,s.guard?'#83fbff':gold,'');
  if(s.guard)text(c,319,y-15,Math.ceil(s.guard),15,'#83fbff','');
  rect(c,114,y+1,216,6,'#675787',3);
  rect(c,114,y+1,216*(next?(s.score-need[s.rank])/(next-need[s.rank]):1),6,'#54ffde',3);
  if(next){
    text(c,184,y+19,unlock(s.rank+1),13,milk,'');
    text(c,297,y+19,s.score+' / '+next,13,'#89ffe5','');
  }else text(c,222,y+19,'Dimensione massima',13,milk,'');
  if(dim)c.globalAlpha=1;
  if(s.alert>0){
    const yy=76-s.pad;
    rect(c,94,yy-17,172,34,'#5e1231',17,milk,2);
    text(c,180,yy,'Schiva di lato!',15,milk,'');
  }
}
export const anchor=.5;
export function draw(c,s,tile){
  if(!s.sprites||s.sprites.low!==s.low)s.sprites=sprites(s.low);
  const scale=1.035-s.r*.0046;
  const vw=185/scale,vh=(320+s.pad)/scale;
  c.save();c.translate(180,312);c.scale(scale,scale);c.translate(-s.x,-s.y);
  if(s.x<vw+14||s.x>edge-vw-14||s.y<vh+14||s.y>edge-vh-14){
    if(s.zoned){
      for(let x=Math.floor((s.x-vw)/chunk)*chunk;x<s.x+vw;x+=chunk)
        for(let y=Math.floor((s.y-vh)/chunk)*chunk;y<s.y+vh;y+=chunk)
          if(x<0||y<0||x>=edge||y>=edge)tile(c,'sea',x,y,chunk+.5,chunk+.5,sea);
    }else rect(c,s.x-vw,s.y-vh,vw*2,vh*2,'#26abcf');
    rect(c,-14,-14,edge+28,edge+28,'#ffe997',16,ink,3);
  }
  // Build the visible blocks before the first drag on compact devices.
  // Markets contain many small stars even at level one.
  const cached=s.low&&(s.zoned||s.rank>=2);
  // A turn near the canal can expose a whole row of districts at once.
  // Prepare at most one on a quiet frame, looking 0.2 s ahead.
  let busy=false,nextX=-1,nextY=0;
  const ahead=cached&&s.zoned&&s.active&&!s.dead&&!s.over;
  const px=s.x+s.vx*.2,py=s.y+s.vy*.2;
  for(let x=0;x<edge;x+=chunk)for(let y=0;y<edge;y+=chunk){
    if(x>=s.x+vw||x+chunk<=s.x-vw||y>=s.y+vh||y+chunk<=s.y-vh){
      if(ahead&&!busy&&nextX<0&&x<px+vw&&x+chunk>px-vw&&y<py+vh&&y+chunk>py-vh&&
        !s.map?.[y/chunk*side+x/chunk]){
        nextX=x;nextY=y;
      }
      continue;
    }
    if(cached){
      if(skyline(s,c,x,y))busy=true;
    }
    else{
      tile(c,'district',x,y,chunk+.4,chunk+.4,district);
      scenery(c,s,tile,x,y);
    }
  }
  if(!busy&&nextX>=0)skyline(s,null,nextX,nextY);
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
  if(s.zoned){
    for(const a of s.cars)if(!a.wait&&Math.abs(a.x-s.x)<vw+32&&Math.abs(a.y-s.y)<vh+32)vehicle(c,s,tile,a);
  }else if(!s.low&&!s.reduced){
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
  let danger,prey;
  for(const b of s.bots){
    if(b.dead)continue;
    const dx=(b.x-s.x)*scale,dy=(b.y-s.y)*scale;
    const mark=b.score>s.score?'!':b.score===s.score?'=':'+';
    const color=b.score>s.score?'#ff3656':b.score===s.score?'#ffdd55':'#66ff9a';
    const k=Math.max(Math.abs(dx)/147,dy>0?dy/((s.zoned?169:252)+s.tail):-dy/(204+s.pad));
    // Keep an on-screen rival's score clear. Point only to opponents beyond
    // the playable window and reserve the lower strip for the map.
    const visible=s.zoned&&Math.abs(dx)<172&&dy>=-236-s.pad&&dy<=187+s.tail;
    if(k>1&&!visible){
      const arrow=[180+dx/k,312+dy/k,color,Math.atan2(dy,dx),mark,s.contrast];
      if(!s.zoned)signs.push(arrow);
      else if(mark==='!'&&(!danger||danger.k>k))danger={k,arrow};
      else if(mark==='+'&&(!prey||prey.k>k))prey={k,arrow};
    }
    if(s.zoned){
      const margin=b.r*scale+((b.wind||b.dash)?150:30);
      if(Math.abs(dx)>180+margin||dy< -312-s.pad-margin||dy>288+s.tail+margin)continue;
    }else if(k>1.55)continue;
    // The target can overtake a charging rival while collecting stars.
    // Keep the locked trajectory visible even if the score colours flip.
    if(s.zoned&&(mark==='!'||b.wind||b.dash))threat(c,b,scale,s.reduced);
    vortexArt(c,b.x,b.y,b.r,color,s.reduced?0:s.time);
    text(c,b.x,b.y,b.score,13/scale,milk,ink,2);
    if(visible||!s.zoned&&s.contrast&&k<=1){
      const offset=b.r+12/scale;
      const below=s.zoned&&dy-offset*scale< -242-s.pad;
      badge(c,tile,b.x,b.y+(below?offset:-offset),mark,25/scale);
    }else if(!s.zoned&&!s.contrast&&b.score>s.score){
      poly(c,[b.x-9,b.y-b.r-10,b.x,b.y-b.r-28,b.x+9,b.y-b.r-10],color,ink,2);
      text(c,b.x,b.y-b.r-17,'!',11,milk,'');
    }
  }
  const r=s.dead?s.r*s.ending/.54:s.r;
  if(s.boost&&!s.reduced)for(let i=5;i>0;i--)dot(c,s.x-s.vx*.028*i,s.y-s.vy*.028*i,r*(1-i*.11),'#fff9a152');
  if(r>0){
    if(s.guard&&s.active){
      dot(c,s.x,s.y,r+13,'#36e8ff59',ink,5);
      dot(c,s.x,s.y,r+13,null,'#97ffff',3);
    }
    vortexArt(c,s.x,s.y,r,'#44faff',s.reduced?0:s.time);
    c.beginPath();c.arc(s.x,s.y,r+6,-Math.PI/2,tau*(1-s.cool/3.6)-Math.PI/2);
    c.strokeStyle=gold;c.lineWidth=3;c.stroke();
    if(!s.zoned&&!s.dead)text(c,s.x,s.y,s.score,13/scale,milk,ink,2);
  }
  for(const a of s.falling)if(Math.abs(a.x-s.x)<vw+60&&Math.abs(a.y-s.y)<vh+110){
    if(a.ride)vehicle(c,s,tile,a);else drawItem(c,s,a);
  }
  if(s.zoned&&!s.dead)text(c,s.x,s.y,s.score,13/scale,milk,ink,2);
  c.restore();
  if(prey&&(!danger||Math.hypot(prey.arrow[0]-danger.arrow[0],prey.arrow[1]-danger.arrow[1])>42))signs.push(prey.arrow);
  if(danger)signs.push(danger.arrow);
  if(s.active)for(const sign of signs)pointer(c,tile,...sign);
  const next=need[s.rank+1];
  if(s.zoned&&s.active&&!s.dead){
    pickupLock(c,s,tile,scale);
    streetPanel(c,s,tile);
  }
  else if(s.active&&!s.dead){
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
