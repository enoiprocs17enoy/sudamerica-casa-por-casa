import {ramp,scene,badge,clamp,mix,mod,rect,poly,oval,dot,path,grad,jewel,star,burst,reward,pick} from './arte.js?v=11';
export const hint='Tocca per saltare in avanti';
export const rules='Tocca per saltare in avanti. Scorri di lato o indietro per saltare in quella direzione. Ogni stella vale due punti. Più avanzi, più accelerano il traffico e la corrente. Ai binari aspetta la spunta, poi tocca due volte per raggiungere la neve. Sul fiume salta su un tronco o una barca e raggiungi la neve prima del bordo. Il ponte è al centro. Salta sulla spunta verde. Se vedi la clessidra, aspetta. Sul ghiaccio azzurro scivoli di due caselle di lato. Il ghiaccio si rompe quando salti via.';
export const railRule='Quando compare il lucchetto, la combo è al sicuro. Resta fermo sulla neve. Alla spunta, tocca due volte.';
export const demo=[
 {text:'Un tocco fa saltare il pinguino in avanti.',x:157,y:369,wait:0,after:.4},
 {text:'Scorri a destra per spostarti di una casella.',x:122,y:413,dx:65,dy:19,wait:.2,after:.42},
 {text:'Il tram è passato. Tocca per attraversare.',x:174,y:375,wait:.35,after:.46}
];
// Oblique orthographic camera. X, Y and Z are world distances in tiles.
const angle=.423,size=53,tilt=.735;
const dx=Math.cos(angle)*size,dy=Math.sin(angle)*size;
const height=size*Math.sqrt(1-tilt*tilt),base=403;
const screenX=(x,y)=>dx*x+dy*y;
const screenY=(x,y,z=0)=>(dy*x-dx*y)*tilt-height*z;
const originX=s=>137-screenX(s.pan,s.cam);
const originY=s=>base-screenY(s.pan,s.cam);
const intro=['park','park','road','park','car','car','park','water','park','rail','park','water','park'];
export const pace=s=>1+1.07*ramp(s.top,36);
function accelerate(s){
  const rate=pace(s);
  for(const a of s.lanes){
    // Leave at least 1.15 seconds of warning on the railway.
    a.speed=a.baseSpeed*(a.type==='rail'?1+(rate-1)*.28:rate);
  }
}
const traffic=a=>a.type==='road'||a.type==='car';
function lane(s,i){
  const prev=s.lanes.at(-1);
  let type=intro[i];
  if(!type){
    if(prev.type==='rail'||prev.type==='water'||(traffic(prev)&&traffic(s.lanes.at(-2))))type='park';
    else if(traffic(prev))type=s.rng()<.64+.27*ramp(i,42)?'car':'park';
    else type=['water','rail','car','car','road','water','road'][pick(s,7)];
  }
  const water=type==='water',rail=type==='rail',car=type==='car',park=type==='park';
  const dir=i===2||i===4||i===9?1:i===5?-1:pick(s,2)?1:-1;
  const wood=water&&(i===7||i>12&&pick(s,3)!==0);
  const speed=rail?8.16:water ? .77:i===2?1.38:(car?2:1.55)+pick(s,6)*.17;
  const density=1-.08*ramp(Math.max(0,i-12),40);
  const gap=rail?39:water?4.3:density*(car?4.85+pick(s,3)*.52:6.4+pick(s,3)*.65);
  const offset=({2:1,4:-1.6,5:.75,7:-1.26,9:-2,11:-2.3})[i]??pick(s,7)-3;
  return {i,type,bridge:water&&i>12&&i%3===0,ice:park&&i>12&&Math.floor(i/4)%3===1,offset,baseSpeed:dir*speed,speed:dir*speed,gap,wood,color:i===4?0:i===5?1:pick(s,4)%3,
    star:park&&i>0?(i===1?0:pick(s,5)-2):null};
}
const distance=(a,x)=>mod(x-a.offset+a.gap/2,a.gap)-a.gap/2;
// A retracting bridge stays down while occupied. Planks and logs remain
// independently usable, so the river always has more than one crossing.
function bridge(a,t){
  if(!a.bridge)return 0;
  if(a.held)return 1;
  const phase=(t+a.i)%4.8;
  return Math.max(0,Math.min(1,phase*2,(3.2-phase)*2));
}
// Reserve the landing time, including a queued jump after a sideways
// slide, before showing the tick. The bridge itself keeps its old physics.
export function bridgeSignal(a,time){
  const level=bridge(a,time),later=bridge(a,time+.55);
  if(level===1&&later===1)return 'open';
  return later<level?'closing':'closed';
}
const railEdge=7.15,leadTime=1.15;
function trainWarning(a){
  // The train clears the crossing when the last carriage leaves the playable lane.
  const approach=distance(a,0)*Math.sign(a.speed);
  return approach>=-railEdge&&approach<=railEdge+Math.abs(a.speed)*leadTime;
}
function sideLanding(here,x,side){
  return x+side*(here.ice&&Math.abs(x+side*2)<=3?2:1);
}
// Re-entering the same crossing can leave a hole on the far bank.
// Check both the sideways landing and the exit before suggesting a swipe.
function detour(here,exit,x){
  const first=x>0?-1:1;
  for(let n=0;n<2;n++){
    const side=n?-first:first;
    const landing=sideLanding(here,x,side);
    if(Math.abs(landing)<=3&&!here.broken?.includes(landing)&&!exit.broken.includes(landing))
      return side>0?'right':'left';
  }
  return here.type==='rail'?'side':'blocked';
}
// The next tap can be queued in the air. Use the landing tile, not the
// take-off tile. A green check always covers both hops to the far bank.
function crossing(s){
  const row=s.jump?.row??s.row;
  const i=row-s.lanes[0].i;
  const here=s.lanes[i],next=s.lanes[i+1];
  const x=s.jump?.x??s.x;
  if(here?.type!=='rail'){
    if(next?.type!=='rail')return '';
    if(trainWarning(next))return 'wait';
    const exit=s.lanes[i+2];
    if(exit?.broken?.includes(x))return detour(here,exit,x);
    // While approaching the bank only one further jump fits the input
    // buffer. Wait for touchdown before asking for two taps.
    return s.jump?'':'clear';
  }
  if(next?.broken?.includes(x)){
    const behind=s.lanes[i-1];
    if(behind&&row-1>=Math.max(0,s.top-3)&&!behind.broken?.includes(x))return 'back';
    return detour(here,next,x);
  }
  if(s.queue)return 'queued';
  return trainWarning(here)?'urgent':'exit';
}
// Keep the previous warning through a step back or a resize. A different
// crossing or a new red phase is allowed to sound again.
export function alarm(s,previous){
  const i=s.row-s.lanes[0].i;
  const here=s.lanes[i];
  const at=(s.jump?.row??s.row)-s.lanes[0].i;
  const rail=here?.type==='rail'?here:s.lanes[at]?.type==='rail'?s.lanes[at]:s.lanes[at+1];
  if(rail?.type==='rail'&&trainWarning(rail))return rail;
  if(previous&&s.lanes[previous.i-s.lanes[0].i]===previous&&trainWarning(previous))return previous;
  return null;
}
export function alarmSound(context){
  // Two short, soft whistle notes from the existing effects bus.
  const now=context.currentTime;
  for(let i=0;i<2;i++){
    const t=now+i*.165,osc=context.createOscillator(),gain=context.createGain();
    osc.type='triangle';osc.frequency.value=i?466:370;
    osc.frequency.exponentialRampToValueAtTime(i?440:349,t+.135);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.065,t+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.16);
    osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+.165);
  }
}
export function create(rng){
  const s=scene({lanes:[],row:0,top:0,x:0,cam:0,pan:0,jump:null,queue:null,tracks:[],stars:0},rng);
  for(let i=0;i<20;i++)s.lanes.push(lane(s,i));
  return s;
}
// Only new local courses opt in. Old invitations, saved games and daily
// competitions keep their original scoring and can still be replayed.
export function crossings(rng){
  const s=create(rng);
  s.protectRail=true;
  return s;
}
const hop=.176;
// The combo is awarded on landing. Do not promise protection if even an
// immediate hop could no longer reach the track in the remaining time.
export function protectedCombo(s,now=s.time){
  if(!s.protectRail||s.jump||s.over||s.row!==s.top||!s.comboWindow||!s.combo||
    now-s.lastPoint+hop>s.comboWindow)return 0;
  const i=s.row-s.lanes[0].i;
  const rail=s.lanes[i+1];
  return s.lanes[i].type==='park'&&rail.type==='rail'&&trainWarning(rail)?s.multiplier:0;
}
export function act(s,x,y,dx=0,dy=0){
  if(s.jump){s.queue=[x,y,dx,dy];return;}
  const side=Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>15?Math.sign(dx):0;
  let row=s.row+(side?0:dy>15?-1:1);
  if(row<Math.max(0,s.top-3)||Math.abs(Math.round(s.x)+side)>3)return;
  const here=s.lanes[s.row-s.lanes[0].i];
  if(here.ice){
    (here.broken??=[]).push(Math.round(s.x));
  }
  const landing=sideLanding(here,Math.round(s.x),side);
  if(side&&Math.abs(landing-Math.round(s.x))===2){
    s.jump={from:s.x,start:s.row,x:landing,row,t:0,slide:true};
    s.tone=2;return;
  }
  if(here.type==='park'){
    s.tracks.push({x:s.x,row:s.row});
    if(s.tracks.length>6)s.tracks.shift();
  }
  s.jump={from:s.x,start:s.row,x:landing,row,t:0};s.tone=1;
}
export function info(s){
  switch(crossing(s)){
    case 'wait':return 'Treno in arrivo · Aspetta';
    case 'clear':return 'Attraversa · 2 tocchi';
    case 'queued':return 'Salto in corso';
    case 'blocked':return 'Ghiaccio rotto · Non saltare';
    case 'left':return 'Ghiaccio rotto · Scorri a sinistra';
    case 'right':return 'Ghiaccio rotto · Scorri a destra';
    case 'urgent':return 'Treno! Tocca subito';
    case 'exit':return 'Tocca per uscire dai binari';
    case 'back':return 'Ghiaccio rotto · Scorri indietro';
    case 'side':return 'Esci dai binari';
  }
  const next=s.lanes[s.row+1-s.lanes[0].i];
  if(next?.bridge){
    const status=bridgeSignal(next,s.time);
    if(status==='open')return 'Ponte al centro ✓';
    if(status==='closing')return 'Aspetta · Il ponte si chiude';
  }
  if(s.lanes[s.row-s.lanes[0].i]?.ice)return 'Ghiaccio · 2 passi di lato';
  if(next&&traffic(next)){
    const vehicle=next.type==='car'?'Auto':'Tram';
    return next.speed>0?vehicle+' da sinistra →':'← '+vehicle+' da destra';
  }
  if(next?.type==='water')return next.wood?'Salta sul tronco':'Salta sulla barca';
  return s.top+(s.top===1?' fila':' file')+'   ·   '+s.stars+(s.stars===1?' stella':' stelle');
}
export function update(s,d){
  // The clock has advanced, but the train still has its previous position.
  // Exclude exactly the time spent standing at red from the combo clock.
  // Traffic, race time, scores and the player's other timers keep running.
  if(s.protectRail&&protectedCombo(s,s.time-d))s.lastPoint+=d;
  for(const a of s.lanes)a.offset=mod(a.offset+a.speed*d,a.gap);
  const j=s.jump;
  if(j){
    j.t+=d/(j.slide ? .285:hop);
    if(j.t>=1){
      const old=s.lanes[j.start-s.lanes[0].i];
      if(old)old.held=false;
      s.jump=null;s.x=j.x;s.row=j.row;
      const at=s.lanes[j.row-s.lanes[0].i];
      if(at?.bridge&&Math.abs(j.x)<.45&&bridge(at,s.time)===1)at.held=true;
      if(s.row>s.top){
        s.top=s.row;reward(s,1,'',0);
        s.lanes.push(lane(s,s.lanes.at(-1).i+1));
        if(s.lanes[0].i<s.top-8){
          // Keep the landscape below the playable rows through a backstep.
          // Retired terrain never participates in traffic or collisions.
          const row=s.lanes.shift();
          (s.behind??=[])[row.i%16]={i:row.i,type:row.type,ice:row.ice};
        }
        accelerate(s);
      }
    }
  }
  s.cam=mix(s.cam,s.row,Math.min(1,d*10));
  s.pan=mix(s.pan,s.x*.68,Math.min(1,d*9));
  if(s.jump)return;
  const a=s.lanes[s.row-s.lanes[0].i];
  if(a.ice&&a.broken?.includes(Math.round(s.x)))s.over='Il ghiaccio qui si era rotto. Evita i buchi blu.';
  if(a.type==='water'&&!a.held)s.x+=a.speed*d;
  const gap=Math.abs(distance(a,s.x));
  if(a.type==='car'&&gap<.81)s.over='Ti ha preso un’auto. Attraversa dopo il suo passaggio.';
  if(a.type==='rail'&&gap<3.72)s.over=j?
    'Sei atterrato davanti al treno. Aspetta la spunta prima di saltare.':
    'Il treno ti ha preso sui binari. Al primo salto, tocca ancora per uscire.';
  if(a.type==='water'&&!a.held&&(gap>1.15||Math.abs(s.x)>3.55))s.over='Sei finito nel fiume. Salta su '+(a.wood?'un tronco':'una barca')+' e raggiungi la riva prima del bordo.';
  if(a.type==='road'&&gap<1.09)s.over='Il tram ti ha preso. Puoi aspettare sulla neve finché la strada è libera.';
  if(a.star!==null&&Math.abs(a.star-s.x)<.45){
    a.star=null;s.stars++;burst(s,originX(s)+screenX(s.x,s.row),originY(s)+screenY(s.x,s.row,1));reward(s,2,'Stella! +2',3);
  }
  if(s.queue&&!s.over){const q=s.queue;s.queue=null;act(s,...q);}
}

// Project solid meshes once at the device resolution. Moving the orthographic
// camera only translates these projections, so the geometry can be reused.
function model(c){
  function face(color,...points){
    const xy=[];
    for(const [x,y,z] of points)xy.push(screenX(x,y),screenY(x,y,z));
    poly(c,xy,color,color,.48);
  }
  function box(x,y,z,w,d,h,front,side,top){
    const l=x-w/2,r=x+w/2,f=y-d/2,b=y+d/2,t=z+h;
    face(front,[l,f,z],[r,f,z],[r,f,t],[l,f,t]);
    face(side,[r,f,z],[r,b,z],[r,b,t],[r,f,t]);
    face(top,[l,f,t],[l,b,t],[r,b,t],[r,f,t]);
  }
  const shade=(x,y,w,d)=>face('#17274a36',[x-w*.5,y+d*.5,0],[x+w*.48,y+d*.5,0],[x+w*.76,y-d*.77,0],[x-w*.31,y-d*.77,0]);
  return {c,face,box,shade};
}
function tram(m,i){
  const {box,shade}=m;
  const [col,dark,roof]=[
    ['#f74451','#ac2441','#ff8271'],['#ffb32a','#c65522','#ffe881'],['#9061f7','#4c329c','#cdbbff']
  ][i];
  shade(0,0,1.81,.77);
  box(0,0,.03,1.5,.57,.17,'#243055','#181a42','#3b3e60');
  box(0,0,.16,1.79,.65,.29,col,dark,roof);
  box(0,0,.36,1.8,.66,.07,'#fffada','#ffe5b8','#ffeed0');
  box(0,0,.42,1.77,.64,.38,'#182548','#112441','#5bb4ce');
  for(let n=0;n<5;n++){
    const x=(n-2)*.34;
    box(x,-.326,.46,.276,.012,.27,'#28618d','#5a9eb2','#a5deda');
    m.face('#a9e3ed',[x-.126,-.34,.49],[x+.07,-.34,.72],[x+.117,-.34,.72],[x-.08,-.34,.49]);
  }
  box(.89,0,.46,.02,.51,.27,'#a6dfea','#327ca4','#9cd8e4');
  for(const a of [-1,1])box(.898,a*.21,.22,.025,.11,.08,'#fff3af','#fff9bd','#ffee81');
  box(0,0,.78,1.82,.69,.085,col,dark,roof);
  box(0,0,.86,1.53,.5,.055,'#e1dbd6','#abb1ca','#fff8e6');
  box(-.22,0,.92,.46,.28,.068,'#8e98b5','#70819f','#c6d1de');
  const pole=(x1,z1,x2,z2)=>m.face('#333659',[x1,-.05,z1],[x1+.06,-.05,z1],[x2+.06,-.05,z2],[x2,-.05,z2]);
  pole(.25,.91,.08,1.17);pole(.08,1.17,.29,1.39);
  box(.41,.016,.92,.44,.429,.062,'#ccddff','#b3ceef','#fff');
  box(.31,-.05,1.39,.08,.42,.038,'#293157','#28345b','#636777');
  for(let i=0;i<3;i++)box(-.35+i*.13,0,.99,.049,.26,.008,'#919fb3','#919fb3','#919fb3');
}
function boat(m){
  const {box,shade,face}=m;
  shade(0,0,2.24,.67);
  box(0,0,.02,2.22,.7,.14,'#71374a','#86372b','#bc6240');
  box(0,0,.16,2.26,.74,.1,'#ed8037','#a34228','#ffd77a');
  for(let j=0;j<8;j++)box(j*.27-.95,0,.27,.25,.68,.01,'#cb6d2e','#d98039',j%2?'#ffbf6b':'#f6a350');
  for(const i of [-1,1]){
    box(i*1.07,0,.26,.11,.75,.11,'#aa4129','#b35231','#ff8955');
    face('#dcfffc',[i*1.22,-.29,0],[i*1.72,-.14,0],[i*1.22,-.18,0]);
  }
}
function tree(m,i){
  const {box,shade}=m;
  shade(0,0,.73,.85);
  box(0,0,.01,.17,.17,.54,'#974d39','#633542','#ae7547');
  const snow=['#c8e8fa','#90b3de','#ffffff'];
  const needles=['#218985','#165275','#3bb799'];
  const tiers=i===1?2:3;
  for(let n=0;n<tiers;n++){
    const w=.76-n*.17,z=.29+n*.32;
    box(0,0,z,w,w,.23,...needles);
    box(0,0,z+.19,w+.02,w+.02,.14,...snow);
  }
  box(0,0,.29+tiers*.32,.23,.23,.13,...snow);
}
function home(m,i){
  const {face,box,shade}=m;
  const [color,dark,light]=[['#fa564b','#ab344a','#ff8971'],['#7847ce','#472f99','#b596f1'],['#109eb0','#265381','#68dcde']][i];
  shade(0,0,1.16,.94);
  box(0,0,.02,1.02,.76,.83,'#ffecbb','#ef996e','#ffc47f');
  face('#fff2c8',[-.52,-.38,.85],[.52,-.38,.85],[0,-.38,1.26]);
  for(const k of [-1,1]){
    box(k*.31,-.39,.33,.2,.04,.32,'#ffad2e','#b46034','#ffeaca');
    box(k*.31,-.407,.31,.26,.07,.07,'#fff7e6','#e68b51','#ffcd72');
    box(.52,k*.18,.36,.02,.18,.29,'#27537d','#347091','#154460');
    face(k===1?color:light,[0,-.455,1.31],[k*.6,-.455,.8],[k*.6,.455,.8],[0,.455,1.31]);
    face(dark,[0,-.455,1.31],[0,-.455,1.23],[k*.6,-.455,.72],[k*.6,-.455,.8]);
  }
  for(const k of [-1,1]){
    face(k===1?'#e6f4ff':'#fff',[0,-.47,1.38],[k*.59,-.47,.875],[k*.59,.47,.875],[0,.47,1.38]);
    face('#b1d1ee',[0,-.47,1.31],[0,-.47,1.38],[k*.59,-.47,.875],[k*.59,-.47,.798]);
    face(k===1?color:dark,[0,-.48,1.31],[0,-.48,1.24],[k*.6,-.48,.73],[k*.6,-.48,.804]);
  }
  box(0,-.397,.03,.24,.05,.51,'#6d4475','#53355d','#45295a');
  box(.23,.18,1.09,.12,.15,.3,'#ffbd91','#c26865','#ffe6ae');
  box(.23,.18,1.39,.16,.19,.07,'#bcdbef','#91b2d8','#fff');
}
// Small landmarks outside the seven playable columns. They are drawn
// into the existing tile cache, including in the low-resolution scenery.
function station({c,box,face,shade}){
  shade(0,0,.94,.9);
  box(0,0,.05,.92,.78,.13,'#494c76','#302d57','#9796b4');
  box(0,0,.71,.83,.68,1.22,'#bb5543','#933447','#ff9874');
  for(const s of [-1,1]){
    box(s*.32,-.35,.69,.072,.054,1.17,'#ffd9a1','#c16f54','#fff2c6');
    box(.42,s*.14,.73,.02,.15,.68,'#ffe1a1','#304870','#fff9da');
    box(.43,s*.14,.76,.03,.11,.5,'#fde1b2','#ffbd5c','#fff0ad');
  }
  box(0,-.35,.44,.43,.038,.61,'#304873','#593048','#ffffbe');
  box(0,-.38,.54,.32,.034,.29,'#ffe581','#ef9f51','#fffeb8');
  box(0,0,.92,1.03,.86,.085,'#ffaa57','#c05942','#ffd58a');
  box(0,0,1.32,.93,.84,.12,'#ffd674','#ec8151','#ffdc90');
  box(0,0,1.42,.98,.91,.08,'#d4ecff','#a2c2e7','#ffffff');
  face('#30558b',[-.49,-.45,1.46],[.49,-.45,1.46],[0,0,1.96]);
  face('#203562',[.49,-.45,1.46],[.49,.45,1.46],[0,0,1.96]);
  face('#fcfdff',[-.42,-.39,1.54],[.42,-.39,1.54],[0,0,1.99]);
  face('#cce9fa',[.42,-.39,1.54],[.42,.39,1.54],[0,0,1.99]);
  c.save();
  c.transform(1,dy*tilt/dx,0,.84,screenX(0,-.462),screenY(0,-.462,1.18));
  dot(c,0,0,14.4,'#372144','#ffcb5c',2.4);
  dot(c,0,0,11.3,'#fffada');
  path(c,[-6,-4,0,0,4,-7],'#25224a',2.9);
  dot(c,0,0,2.1,'#e9513a');c.restore();
}
function kiosk({c,box,face,shade}){
  shade(0,0,1.08,.94);
  box(0,0,.27,.87,.61,.48,'#713859','#522646','#d66445');
  box(0,-.11,.54,.96,.89,.10,'#ffaa43','#d87932','#ffe6ab');
  box(0,.27,.83,.86,.13,.61,'#61324c','#4f2457','#f59c4f');
  for(const s of [-1,1])box(s*.4,-.23,.87,.09,.11,.6,'#ac4135','#813045','#ffe49a');
  for(let i=0;i<5;i++){
    const x=(i-2)*.2;
    const color=i%2?'#fff5ce':'#f33952';
    face(color,[x-.1,-.53,1.14],[x+.1,-.53,1.14],[x+.1,.33,1.49],[x-.1,.33,1.49]);
    box(x,-.525,1.07,.197,.025,.14,color,'#b13238',color);
    dot(c,screenX(x,-.55),screenY(x,-.55,.97),2.3,i%2?'#2ffbd3':'#ffce17','#652036',.8);
    box(x*.72,-.29,.68,.124,.168,.17,i%2?'#26b59c':'#f45333','#85184b','#ffb43d');
  }
  box(0,.28,1.49,1.04,.24,.086,'#d7eaff','#b5d8fb','#fff');
  for(const s of [-1,1])box(.25*s,-.34,.32,.086,.055,.18,'#ffb837','#b22744','#fff7a4');
}
function port({c,box,shade,face}){
  shade(0,0,.96,.87);
  box(0,0,.14,.95,.77,.24,'#415580','#3a2a5b','#ffd9ab');
  for(let i=0;i<4;i++){
    const w=.69-i*.057;
    box(0,0,.4+.29*i,w,w,.295,...(i%2?
      ['#f5433c','#ad2947','#ff7968']:['#fff6d8','#bfd9f3','#ffffff']));
  }
  box(0,0,1.46,.79,.78,.116,'#254877','#253359','#f7fcff');
  box(0,0,1.72,.52,.52,.4,'#ffdf67','#f6952c','#ffe65f');
  for(const side of [-1,1])box(.23*side,-.26,1.73,.064,.064,.41,'#364275','#28244e','#ffcc54');
  box(0,0,1.96,.72,.72,.09,'#cf253a','#881942','#fe6767');
  face('#ffffff',[-.39,-.39,2.01],[.39,-.39,2.01],[0,0,2.34]);
  face('#c6e7ff',[.39,-.39,2.01],[.39,.39,2.01],[0,0,2.34]);
  const x=screenX(0,-.36),y=screenY(0,-.36,.62);
  oval(c,x,y,5,8,'#253464','#fdd47c',1.8);
  dot(c,screenX(0,0),screenY(0,0,2.36),3.7,'#eb4848','#8e2548',1.2);
}
const landmarks=['home','station','kiosk','port'];
function district(i){return Math.floor(Math.max(0,i+4)/12)%4;}

function penguin({c},back,pose){
  const high=pose===2,up=pose===1;
  const navy='#14274d',sun='#ffb81b';
  function round(x,y,w,h,top,bottom){
    const fill=c.createRadialGradient(x-w*.28,y-h*.55,1,x,y,h*1.14);
    fill.addColorStop(0,top);fill.addColorStop(1,bottom);
    oval(c,x,y,w,h,fill,navy,1.1);
  }
  for(const k of [-1,1]){
    oval(c,k*7+(back?2:-2),high?-2:1,6.6,3.8,'#ff912a','#be4e21',1.2);
    c.save();c.translate(k*10,-15);c.rotate(k*(high?1.86:up?1.06:.48));
    round(0,5,4.7,10,'#43609a','#162854');c.restore();
  }
  round(0,-12,13,14,'#335c83','#102547');
  if(!back)oval(c,-2,-10,9,10,'#fff6df');
  round(0,-28,16,15.4,'#325684','#13203c');
  if(!back){
    for(const k of [-1,1]){
      const x=-2+k*5.4;
      oval(c,x,-25,7.5,9.3,'#fffbe8');
      oval(c,x,-26,2,2.9,'#171c41');
      dot(c,x-.5,-27,.82,'white');
      oval(c,x+k*2,-22.6,2.4,1.28,'#ffad94');
    }
    poly(c,[-6,-23,-2,-25,2,-23,-2,-20],sun,'#db6715',.8);
  }
  c.beginPath();c.arc(0,-27,16.9,Math.PI,2*Math.PI);
  c.lineWidth=4.2;c.strokeStyle='#ffcb31';c.stroke();
  for(const k of [-1,1]){
    round(k*15,-26,4.7,7.1,'#ffed76','#ffa111');
    oval(c,k*16,-26,2.3,4.4,'#7b33c7');
  }
  if(back){
    rect(c,-10,-20,20,19,'#412178',6,navy,1.4);
    rect(c,-10,-20,19,16,'#a962f5',5);
    rect(c,-8,-14,16,10,'#6434bb',4);
    star(c,0,-11,5,'#ffcf32','#ffe68c',.8);
  }
}
function car({box,shade,face,c},key){
  const {color:i,dir}=key;
  const [col,dark,roof]=[
    ['#ffb316','#df6825','#ffe04d'],['#ff5554','#b02248','#ff9081'],['#27baba','#176098','#69eee8'],['#fff4ea','#8493bd','#f2f5ff']
  ][i];
  shade(0,0,1.28,.73);
  box(0,0,.08,1.29,.62,.08,'#272e48','#45475a','#e5e0dc');
  box(0,0,.14,1.26,.65,.23,col,dark,roof);
  if(!i)for(let k=-2;k<=2;k++)box(k*.13,-.33,.22,.07,.012,.07,'#272e48','#45475a','#383557');
  const x=-dir*.07;
  face('#1e3455',[x-.45,-.291,.36],[x+.45,-.291,.36],[x+.29,-.25,.65],[x-.29,-.25,.65]);
  face('#477da5',[x+.45,-.291,.36],[x+.45,.291,.36],[x+.29,.25,.65],[x+.29,-.25,.65]);
  face('#88d8ec',[x-.37,-.3,.39],[x-.05,-.3,.39],[x-.05,-.26,.61],[x-.26,-.26,.61]);
  face('#5fa5cc',[x+.03,-.3,.39],[x+.38,-.3,.39],[x+.26,-.26,.61],[x+.03,-.26,.61]);
  box(x,0,.65,.6,.51,.048,col,dark,roof);
  box(x-.034,0,.698,.46,.452,.04,'#cce2f7','#a1bfe0','#fff');
  if(i===3){
    box(x,-.1,.74,.36,.19,.12,'#e4204f','#b60b50','#ff7183');
    box(x,.1,.74,.36,.19,.12,'#176df0','#2652cb','#40cfff');
    box(0,-.331,.21,1.08,.025,.085,'#dc3444','#ff4353','#fc9090');
  }
  if(!i)box(x,0,.73,.14,.26,.09,'#fdf2d1','#f5d6a4','#fff9ec');
  for(const k of [-1,1]){
    const xx=screenX(k*.4,-.33),yy=screenY(k*.4,-.33,.16);
    oval(c,xx,yy,6.5,6.1,'#17213b');dot(c,xx,yy,3,'#d4e4eb');
    const light=dir===1?'#fffbd1':'#ff203c';
    box(.638,.203*k,.19,.025,.129,.105,light,light,light);
  }
}
function train({box,shade},key){
  const {engine,dir}=key;
  const blue=engine?'#136fb3':'#275e95';
  shade(0,0,2.35,.8);
  box(0,0,.02,2.43,.57,.21,'#21233d','#1b284d','#404968');
  box(0,0,.19,2.34,.81,.19,blue,'#173c64','#8bd7ff');
  box(0,0,.38,2.34,.8,.09,'#ffbe31','#fd9319','#ffdc56');
  box(0,0,.47,2.34,.8,.55,'#eff8ff','#b3ccdf','#fff');
  for(let n=0;n<6;n++){
    const x=(n-2.5)*.371;
    box(x,-.409,.61,.298,.03,.29,'#142d52','#284773','#92b6d2');
    box(x,-.426,.68,.276,.014,.19,'#57a6c2','#75bbd5','#9ad6ee');
  }
  box(0,0,1.03,2.31,.8,.071,'#c6d9e3','#94baca','#f1f5ff');
  box(0,0,1.105,2.1,.67,.06,'#c2d7ee','#99b7d4','#fff');
  for(const x of [-.61,.51])box(x,0,1.16,.51,.52,.06,'#91a7bc','#7694ac','#d5edff');
  box(1.175,0,.55,.04,.68,.4,blue,'#1c3554','#67b8d7');
  if(engine){
    for(const k of [-1,1])box(dir*1.18,.25*k,.33,.06,.13,.09,'#ffefa9','#fff1a7','#ffe88c');
    box(dir*.84,0,1.18,.32,.76,.048,'#0795d6','#05498b','#37c8e8');
  }
}
function log({c,face,box}){
  // The cut end faces the viewer, with two rings and a short branch.
  const length=1.13;
  for(let i=0;i<7;i++){
    const point=(x,n)=>[x,-Math.cos(n*.48)*.35,.13+Math.sin(n*.48)*.27];
    face(['#82452c','#9e5129','#b5662e','#d98036','#da8b40','#eca856','#faaf56'][i],
      point(-length,i),point(length,i),point(length,i+1),point(-length,i+1));
  }
  face('#f0fcff',[-1.12,-.06,.405],[-.65,-.13,.37],[-.25,-.06,.407],[.04,-.11,.398],[.48,0,.415],[.72,-.09,.39],[1.12,-.05,.402],[1.12,.25,.31],[-1.12,.25,.31]);
  const u=screenX(length,0),v=screenY(length,0,.15);
  c.save();c.translate(u,v);c.rotate(.52);
  oval(c,0,0,8.5,15,'#ffcc7b','#8b4329',2);
  oval(c,0,0,4.9,9.6,'#eaa65e','#af632d',1.4);
  oval(c,0,0,2.2,5.3,'#b76734');c.restore();
  for(const x of [-.6,.15,.65])box(x,-.17,.354,.31,.046,.026,'#954b29','#934026','#ae582a');
  box(-.67,.09,.38,.16,.17,.14,'#984626','#793823','#f3ac52');
  box(-.6,.1,.48,.22,.2,.072,'#c3daea','#8faad2','#fff');
  for(const k of [-1,1])face('#aefffe',[k*1.24,.08,0],[k*1.57,.14,0],[k*1.35,.19,0]);
}
function deck(c,x,y,ext,light){
  c.save();c.transform(dx/size,dy*tilt/size,-dy/size,dx*tilt/size,x,y);
  for(const side of [-1,1]){
    const top=side<0?-28:28-29*ext;
    if(ext>0)rect(c,-22,top,44,29*ext,'#d99849',1,'#563049',1.8);
    for(let l=0;l<3*ext;l++)rect(c,-20,top+9*l,40,1.3,'#ffdea2');
    for(const z of [-19,19])dot(c,z,side*27,4,light,'#2a224e',1.6);
  }
  c.restore();
}

function arm(c,x,y,side,lower){
  const arc=.11+lower*1.35;
  const reach=side*38*Math.sin(arc),rise=38*Math.cos(arc);
  path(c,[x,y-12,x-reach,y-12-rise],'#fff4e0',6);
  for(let j=0;j<4;j+=2){
    const ax=x-reach*j/4,ay=y-12-rise*j/4;
    path(c,[ax,ay,ax-reach/4,ay-rise/4],'#e3234a',5);
  }
}
function signal({box,c},red){
  box(0,0,0,.14,.14,.75,'#344166','#151f46','#fff');
  box(0,0,.59,.32,.23,.49,'#212646','#17213a','#63788f');
  box(0,0,1.08,.38,.28,.073,'#c8eaff','#91afe1','#fff');
  for(const k of [0,1]){
    const u=screenX(0,-.136),v=screenY(0,-.136,.72+.23*k);
    dot(c,u,v,4.2,k===+red?(red?'#ff3e42':'#36ff9b'):'#0f1835');
    if(k===+red)dot(c,u-1.2,v-1.3,1.35,'#fff');
  }
}
function lamp({box,shade}){
  shade(0,0,.39,.45);
  box(0,0,.01,.25,.25,.19,'#66567b','#362445','#8c8a9d');
  box(0,0,.2,.08,.08,.95,'#495068','#394462','#b8c5cb');
  box(0,0,1.15,.28,.28,.34,'#fffad1','#ffd16b','#fff');
  box(0,0,1.49,.38,.38,.09,'#373456','#202645','#71799e');
  box(0,0,1.58,.36,.36,.09,'#cee5ff','#b6c8e4','#fff');
}
function ground(c,kind){
  const w=size*24,h=size+1;
  if(kind==='park'){
    rect(c,0,0,w,h,'#caddf1');rect(c,0,h-4,w,4,'#a4c5ea');
    for(let i=0;i<24;i++){
      const x=i*size;
      rect(c,x+1,2,size-3,h-7,i%2?'#f3faff':'#eaf6ff',4);
      rect(c,x+(i%3)*8+6,30,7,3,'#ffffff');
      rect(c,x+34,8,4,5,'#cee4fa');
    }
  }else if(kind==='ice'){
    rect(c,0,0,w,h,'#6dcfea');
    for(let i=0;i<24;i++){
      const x=i*size;
      rect(c,x+1,3,size-3,h-6,'#abf5ff',5);
      path(c,[x+7,27,x+22,10,x+27,10,x+12,27], '#ffffffac',2);
      path(c,[x+22,39,x+40,19], '#ffffffae',3);
    }
  }else if(kind==='road'){
    rect(c,0,0,w,h,'#545972');
    for(const y of [12,35]){
      rect(c,0,y,w,5,'#303a59');rect(c,0,y,w,2,'#9babc1');
    }
    for(let i=0;i<w;i+=44)rect(c,i,23,19,3,'#fff3bd');
  }else if(kind==='car'){
    rect(c,0,0,w,h,'#4b5c78');
    for(const y of [10,37])rect(c,0,y,w,7,'#354762');
    for(let i=0;i<w;i+=40)rect(c,i,1,24,2,'#efe7dc');
    for(let i=0;i<5;i++)rect(c,w/2-21+i*9,6,6,h-11,'#d7e5ea');
  }else if(kind==='rail'){
    rect(c,0,0,w,h,'#8298ab');
    for(let i=0;i<w;i+=15)rect(c,i,5,8,h-10,'#54637a');
    for(const y of [10,38]){
      rect(c,0,y,w,7,'#322f48');rect(c,0,y,w,3,'#ccc9c9');
    }
    for(let i=0;i<w;i+=19)rect(c,i,h-4,9,3,'#ffb938');
  }else if(kind==='water'){
    rect(c,0,0,w,h,'#17afd2');rect(c,0,0,w,7,'#1579b9');
    for(let i=12;i<w;i+=83){
      poly(c,[i,0,i+31,0,i+24,10,i+8,12],'#cff9ff');
      poly(c,[i+28,h,i+58,h,i+49,h-7,i+32,h-11],'#b4effb');
    }
    for(let i=1;i<w;i+=33){
      rect(c,i,13+i%20,17,3,'#89e8ed');
      rect(c,i+4,30+i%17,19,3,'#199fd2');
    }
  }else{
    rect(c,0,0,w,h,'#afcce3');
    for(let i=0;i<w;i+=size)rect(c,i,1,size-1,h-3,'#deeffd');
  }
  if(kind!=='park'&&kind!=='village'){
    for(let i=0;i<w;i+=47){
      rect(c,i,0,47,3,'#d0e6fc');
      rect(c,i,h-3,47,3,'#beddfb');
      oval(c,i+12,1,16,3+i%4,'#fff');
      oval(c,i+39,h-1,13,3+i%3,'#e8f6ff');
    }
  }
}
function snowman({c}){
  oval(c,3,-1,18,8,'#3f68a04d');
  dot(c,0,-13,15,'#c0d8f6','#8eb1cd',1);
  dot(c,-2,-16,13,'white');
  for(const y of [-8,-14])dot(c,0,y,1.6,'#274370');
  rect(c,-12,-26,24,7,'#cb285e',4);
  rect(c,6,-23,6,14,'#dc2f69',2);
  dot(c,0,-32,11,'#e8f8ff','#b4cde8',1);
  for(const k of [-1,1])dot(c,k*4,-33,1.4,'#19395f');
  poly(c,[0,-31,-10,-27,1,-27],'#ff8018');
  rect(c,-12,-44,24,5,'#613575',2);rect(c,-8,-53,16,11,'#342450',2);
  rect(c,-8,-54,16,4,'#fff',1);
}
function snowfall(c,s){
  c.beginPath();
  const count=s.low?14:32+Math.round(9*Math.sin(s.time*.65));
  for(let i=0;i<count;i++){
    const y=mod(i*113+s.time*(24+i%8*4),635+s.pad+s.tail)-14-s.pad;
    const x=mod(i*247+11*Math.sin(y*.015+i)-s.time*(7+i%4*2),392)-16;
    const r=i%4===0?2:1.16;
    c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2);
  }
  c.fillStyle='#ffffffbe';c.fill();
}
const models={station,kiosk,port,snowman,tree,home,tram,boat,penguin,car,train,log,signal,lamp};
// Half width, distance above the origin, distance below. Allow a small
// transparent rim for filtering. Long shadows extend farther down the
// street than the penguin or the lamps, especially on the last carriage.
const bounds={
  station:[38,92,40],kiosk:[40,83,43],port:[35,96,39],snowman:[24,57,10],
  tree:[31,60,36],home:[43,70,44],tram:[57,62,47],boat:[90,48,49],
  penguin:[24,49,9],car:[42,46,39],train:[77,77,54],log:[83,42,31],
  signal:[16,53,7],lamp:[18,73,21]
};
function sprite(c,tile,kind,key,x,y,flag=false,edge=360,top=-170,bottom=691){
  const [radius,above,below]=bounds[kind];
  if(x < -radius||x>edge+radius||y<top-below||y>bottom+above)return;
  const variant=kind==='car'?key.color+':'+key.dir:kind==='train'?key.engine+':'+key.dir:key;
  tile(c,kind+variant+flag,x-radius,y-above,2*radius,above+below,t=>{
    t.translate(radius,above);models[kind](model(t),key,flag);
  });
}
function scenery(c,tile,a,i,x,y,width,top,bottom){
  const min=Math.max(-11,Math.floor((-60-x)/dx)),max=Math.min(11,Math.ceil((width+60-x)/dx));
  for(let b=min;b<=max;b++){
    if(a&&Math.abs(b)<=3)continue;
    const ey=y+dy*tilt*b;
    if(!a&&i===-1&&Math.abs(b)<3)continue;
    const k=mod(i*13+b*7,11);
    const quarter=district(i);
    if(a&&quarter&&Math.abs(b)===4&&i%4===(b>0?0:2)){
      sprite(c,tile,landmarks[quarter],0,x+dx*b,ey,false,width,top,bottom);continue;
    }
    if((a&&Math.abs(b)===4&&i%3===0)||(!a&&i===-1&&Math.abs(b)===3)){
      const snowman=(i===0&&b===-4)||(i===-1&&b===3)||(a&&i%9===6);
      sprite(c,tile,snowman?'snowman':'lamp',0,x+dx*b,ey,false,width,top,bottom);continue;
    }
    const building=(k+quarter)%3===0&&(a?Math.abs(b)>=5:i< -1);
    if(k%2===1&&!building)continue;
    sprite(c,tile,building?'home':'tree',k%3===0?mod(b+i,3):k%3,x+dx*b,ey,false,width,top,bottom);
  }
}
// The camera translates in the projected city. Recycle a bounded grid of
// images in that same space, retaining all streets still in view. An extra
// pixel all round prevents seams at a fractional pixel ratio.
// The largest viewport is 360 × 860. Include the advance margin and
// one partial cell on either axis. Visible cells never share a slot.
const W=196,H=177,margin=24;
const cols=Math.ceil((360+margin)/W)+1,rows=Math.ceil((860+margin)/H)+1;
const grade=dy*tilt/dx,rowPitch=size*size*tilt/dx;
function paintGround(t,s,tile,x,y){
  const w=W+2,h=H+2;
  const lane=i=>{
    const a=s.lanes[i-s.lanes[0].i]??s.behind?.[i%16];
    return a?.i===i?a:null;
  };
  // At screen coordinate x the centre of lane i is x*grade-i*rowPitch.
  // Project just the lanes that intersect the tile, including the kerb.
  const low=Math.ceil((x*grade-y-h-24)/rowPitch);
  const high=Math.floor(((x+w)*grade-y+24)/rowPitch);
  rect(t,0,0,w,h,'#deeffd');
  t.save();t.transform(dx/size,dy*tilt/size,-dy/size,dx*tilt/size,-x,-y);
  // Inverse projection at the furthest pan keeps the viewport between
  // -11 and +10 squares. Crop the outer repeats, preserving the centre.
  const width=21*size;
  for(let i=high;i>=low;i--){
    const a=lane(i);
    const kind=a?.ice?'ice':a?.type??'village';
    tile(t,'ground'+kind,-11*size,-(i+.5)*size,width,size+1,b=>{
      b.translate(-size,0);ground(b,kind);
    });
  }
  t.restore();
  // Include neighbouring rows whose eaves or shadows overlap this image.
  for(let i=high+1;i>=low-3;i--){
    const a=lane(i);
    if(!a||a.type==='park')scenery(t,tile,a,i,screenX(0,i)-x,screenY(0,i)-y,w,0,h);
  }
}
function drawGround(c,s,tile,ox,oy){
  const grid=s.ground??={slots:[]},slots=grid.slots;
  if(s.low){ox=Math.round(ox);oy=Math.round(oy);}
  const left=-ox,top=-oy-s.pad,right=left+360,bottom=600+s.tail-oy;
  const last=s.lanes.at(-1).i;
  // Look ahead only in the direction of motion. At rest there is no
  // speculative painting. A fast jump or a replay seek fills all gaps.
  const lookX=Math.sign(left-grid.left),lookY=Math.sign(top-grid.top);
  grid.left=left;grid.top=top;
  let warm=null,nearest=Infinity,changed=false;
  function show(slot,x,y,destination=c){
    tile(destination,slot,ox+x-1,oy+y-1,W+2,H+2,t=>paintGround(t,s,tile,x-1,y-1),slot.version);
  }
  for(let j=Math.floor((top-(lookY<0?margin:0))/H);j*H<bottom+(lookY>0?margin:0);j++){
    const y=j*H,line=mod(j,rows)*cols;
    for(let i=Math.floor((left-(lookX<0?margin:0))/W);i*W<right+(lookX>0?margin:0);i++){
      const x=i*W,index=line+mod(i,cols);
      const slot=slots[index]??={};
      const missing=slot.x!==x||slot.y!==y||slot.pending<=last;
      const outside=Math.max(x-right,left-x-W,y-bottom,top-y-H);
      if(outside>=0){
        if(missing&&outside<nearest){nearest=outside;warm={slot,x,y};}
        continue;
      }
      if(missing){position(slot,x,y,last);changed=true;}
      show(slot,x,y);
    }
  }
  if(warm&&!changed){
    const {slot,x,y}=warm;
    position(slot,x,y,last);
    show(slot,x,y,null);
  }
}
function position(slot,x,y,last){
  slot.x=x;slot.y=y;slot.version={};
  // An edge can initially extend past the last generated lane. Only
  // these tiles need to be reconsidered as the course grows.
  const far=Math.floor(((x+W+1)*grade-y+25)/rowPitch)+1;
  slot.pending=far>last?last+1:Infinity;
}

// Paint over the train, as both lamps can be off-screen on a phone.
// Anchor the next mark to the snow even while the first hop is in flight.
function drawCrossing(c,s,tile,cue,x,y){
  // Keep the check clear of a star on the landing tile or beside it.
  const i=(s.jump?.row??s.row)-s.lanes[0].i;
  const star=s.lanes[i+(cue==='clear'?2:1)]?.star;
  const beside=star===(s.jump?.x??s.x)+1;
  const u=x+dy+(beside?14:26),v=y-dx*tilt+(beside?-6:1);
  if(cue==='wait'){
    const a=s.lanes[i+1];
    const left=(distance(a,0)*Math.sign(a.speed)+railEdge)/(railEdge*2+Math.abs(a.speed)*leadTime);
    tile(c,'badge-train',u-21,v-21,42,42,t=>{
      dot(t,21,21,19.5,'#261443','#fff',2);
      dot(t,21,21,16.5,null,'#765786',3);
      poly(t,[21,9,32,29,10,29],'#ffe04b');
      path(t,[21,16,21,21],'#321644',2.8);
      dot(t,21,25,1.55,'#321644');
    });
    if(!s.reduced){
      c.beginPath();c.arc(u,v,16.5,-Math.PI/2,Math.PI*(2*left-.5));
      c.strokeStyle='#ffcb29';c.lineWidth=3.3;c.stroke();
    }
  }else if(cue==='clear'||cue==='exit'||cue==='urgent'){
    const go=cue==='clear';
    if(go){
      tile(c,'badge-step',u-16,v-16,32,32,t=>{
        dot(t,16,16,15,'#201436','#fff',2);
        path(t,[10,24,21,7,23,16],'#ffdd38',3.3);
        path(t,[12,10,21,7],'#ffdd38',3.3);
      });
    }
    const bx=go?u+dy:u,by=go?v-dx*tilt:v;
    dot(c,bx,by,18,cue==='urgent'?'#d91c48':'#078459','#fff',2);
    badge(c,tile,bx,by,cue==='urgent'?'right':'check',29);
  }else if(cue==='left'||cue==='right'){
    const d=cue==='left'?-1:1;
    c.save();c.translate(x+d*41,y-50+d*14);c.scale(d,1);
    tile(c,'badge-detour',-20,-17,40,34,t=>{
      rect(t,1.5,1.5,37,31,'#291445',12,'#fff',2.5);
      path(t,[10,17,30,17,22,9],'#ffdd38',4);
      path(t,[30,17,22,25],'#ffdd38',4);
    });
    c.restore();
  }else if(cue==='back'){
    c.save();c.translate(x-28,y+37);c.rotate(Math.PI);
    badge(c,tile,0,0,'right',30);c.restore();
  }else if(cue!=='queued')badge(c,tile,x,y-67,'!',30);
}

export function draw(c,s,tile){
  const ox=originX(s),oy=originY(s);
  const j=s.jump,u=j?mix(j.from,j.x,j.t):s.x,v=j?mix(j.start,j.row,j.t):s.row;
  const px=ox+screenX(u,v),py=oy+screenY(u,v);
  const hi=Math.ceil(s.cam)+19,lo=Math.floor(s.cam)-11;
  const laneAt=i=>s.lanes[i-s.lanes[0].i];
  const top=-s.pad,bottom=600+s.tail;
  drawGround(c,s,tile,ox,oy);
  for(const p of s.tracks){
    if(!laneAt(p.row))continue;
    const tx=ox+screenX(p.x,p.row),ty=oy+screenY(p.x,p.row);
    if(tx< -11||tx>371||ty<top-10||ty>bottom+10)continue;
    tile(c,'tracks',tx-11,ty-10,22,20,t=>{
      for(const side of [-1,1])oval(t,11+side*5,10+side*2,3.8,5.1,'#a4c6e7','#f8fcff',1.25);
    });
  }
  for(let i=hi;i>=lo;i--){
    const a=laneAt(i),x=ox+screenX(0,i),y=oy+screenY(0,i);
    const middle=y+(180-x)*dy*tilt/dx;
    // Reject whole rows outside the view, allowing for the projected slope and roofs.
    if(middle< -125-s.pad||middle>795+s.tail)continue;
    if(!a||a.type==='park'){
      if(a?.broken)for(const col of a.broken){
        const bx=x+dx*col,by=y+dy*tilt*col;
        tile(c,'cracked',bx-26,by-19,52,38,t=>{
          poly(t,[3,14,14,1,39,7,50,21,34,36,10,26],'#207fbb','#efffff',2);
          path(t,[8,17,18,11,30,22,44,19],'#83ddff',2.2);
        });
        if(s.contrast)badge(c,tile,bx,by,'cross',21);
      }
      if(a&&a.star!==null&&Math.abs(x+dx*a.star-180)<197){
        const xx=x+dx*a.star,yy=y+dy*tilt*a.star;
        oval(c,xx,yy+1,10,5,'#265b423d');
        tile(c,'snow-star',xx-16,yy-31+Math.sin(5*s.time)*2,32,32,t=>jewel(t,16,16,1.09));
      }
    }else{
      const dir=Math.sign(a.speed);
      if(a.type==='rail'){
        const red=trainWarning(a);
        // As soon as the lights turn red, bring the arm down over 0.4 s.
        const lower=!red?0:s.reduced?1:clamp((leadTime-(distance(a,0)*dir-railEdge)/Math.abs(a.speed))/.4,0,1);
        for(const k of [-1,1]){
          const tx=x+dx*k*5,ty=y+dy*tilt*k*5;
          if(tx< -53||tx>413)continue;
          tile(c,'tunnel',tx-53,ty-87,106,108,t=>{
            rect(t,4,10,98,93,'#37456b',23,'#142952',3);
            rect(t,14,24,78,79,'#151834',30,'#758ca4',4);
            rect(t,1,6,104,17,'#f3fcff',7);
            for(const a of [14,86])rect(t,a,52,7,9,'#ffec6e',2);
          });
        }
        for(const b of [-3.65,3.65]){
          const sx=x+dx*b+8,sy=y+dy*tilt*b-14;
          if(sx< -44||sx>404)continue;
          sprite(c,tile,'signal',red,sx,sy,false,360,top,bottom);
          const side=Math.sign(b);
          if(lower===0||lower===1){
            tile(c,'arm'+side+lower,sx-44,sy-56,88,50,t=>arm(t,44,56,side,lower));
          }else arm(c,sx,sy,side,lower);
        }
        if(red){
          // Repeated lights along the sleepers stay visible at either edge.
          const radius=s.reduced?3.2:3.2+Math.sin(6*s.time)*.7;
          c.beginPath();
          for(let b=-5;b<=5;b++){
            const cx=x+dx*b-9,cy=y+dy*tilt*b+17;
            if(cx< -5||cx>365)continue;
            c.moveTo(cx+radius,cy);c.arc(cx,cy,radius,0,Math.PI*2);
          }
          c.fillStyle='#ff3039';c.fill();c.strokeStyle='#ffe0c4';c.lineWidth=1;c.stroke();
        }
        if(red&&s.contrast&&i!==s.row+1&&i!==s.row){
          const col=clamp(Math.round((180-x)/dx),-3,3);
          badge(c,tile,x+dx*col+10,y+dy*tilt*col-4,'!',28);
        }
        const center=-distance(a,0);
        for(let k=-1;k<=1;k++){
          const b=center+k*2.39;
          sprite(c,tile,'train',{dir,engine:k===dir},x+dx*b,y+dy*tilt*b,false,360,top,bottom);
        }
      }else{
        const start=mod(a.offset+12,a.gap)-12;
        const kind=a.type==='water'?(a.wood?'log':'boat'):a.type==='car'?'car':'tram';
        // Boats and logs have one model each. A lane colour only changes
        // road vehicles and must not allocate another copy on the river.
        const key=kind==='car'?{color:a.i>7&&a.i%4===0?3:a.color,dir}:kind==='tram'?a.color:0;
        for(let b=start;b<12;b+=a.gap){
          const u=x+dx*b,v=y+dy*tilt*b;
          if(u< -90||u>450||v<top-51||v>bottom+62)continue;
          if(a.type==='water'&&!s.low){
            const wake=u-dir*48;
            tile(c,'foam'+dir,wake-30,v-16*dir-18,60,44,t=>{
              for(const side of [-1,1])path(t,[30,20,30-dir*14,20+side*7-dir*5,30-dir*26,20+side*13-dir*9],'#defcffcd',2);
            });
          }
          sprite(c,tile,kind,key,u,v+(a.type==='water'&&!s.reduced?Math.sin(3*s.time+b)*1.6:0),false,360,top,bottom);
          if(kind==='car'&&key.color===3){
            // A small steady roof beacon replaces the alternating light
            // when reduced motion is enabled. No changes to traffic speed.
            const side=s.reduced?0:Math.sin(s.time*6);
            tile(c,side<0?'blue-light':'amber-light',u-dir*3-14,v-44,28,24,t=>{
              const light=side<0?'#29ebff':'#ffb438';
              oval(t,14,12,13,11,light+'47');
              rect(t,6,9,16,6,light,2,'#211943',1.5);
              rect(t,8,10,9,2,'#ffffff',1);
            });
          }
        }
      }
    }
    if(a?.bridge&&x>=-38&&x<=398&&y>=-s.pad-32&&y<=632+s.tail){
      const ext=bridge(a,s.time),status=bridgeSignal(a,s.time);
      const ready=status==='open',closing=status==='closing';
      const light=ready?'#59f7b3':closing?'#ffc82b':'#fe4c63';
      // Only the moving deck needs fresh geometry. Limit its cache to
      // fully extended, about to retract, and fully retracted.
      if(ext===0||ext===1){
        tile(c,'deck-'+status,x-38,y-32,76,64,t=>deck(t,38,32,ext,light));
      }else deck(c,x,y,ext,light);
      // Project the symbol on the far half of the span, clear of the
      // penguin's headphones when waiting on the near bank.
      const bx=x+8,by=y-8;
      if(ready&&!a.held){
        if(s.contrast)badge(c,tile,bx,by,'check',26);
        else tile(c,'bridge-open',bx-12,by-12,24,24,t=>{
          dot(t,12,12,10,'#078459','#ffffff',2.2);
          path(t,[7,12,11,16,17,8],'#ffffff',3.3);
        });
      }else if(closing){
        tile(c,'bridge-closing',bx-13,by-13,26,26,t=>{
          dot(t,13,13,12,'#201636','#ffffff',1.7);
          poly(t,[7,6,19,6,19,9,14,13,19,17,19,20,7,20,7,17,12,13,7,9],'#ffda45');
          path(t,[10,8,16,8],'#ffffff',1.8);
        });
      }else if(!a.held&&s.contrast)badge(c,tile,bx,by,'cross',23);
    }
    if(i===Math.round(v)){
      const air=j?Math.sin(j.t*Math.PI)*(j.slide ? .17:1):0;
      const feet=a?.type==='water'&&!a.held?9:0;
      oval(c,px,py-feet+1,17-4*air,10-3*air,'#25285152');
      sprite(c,tile,'penguin',j?j.row>=j.start:s.top>0,px,py-26*air-feet,air>.66?2:air>.1?1:0);
    }
  }
  if(!s.over){
    const cue=crossing(s);
    if(cue)drawCrossing(c,s,tile,cue,ox+screenX(j?.x??s.x,j?.row??s.row),oy+screenY(j?.x??s.x,j?.row??s.row));
  }
  tile(c,'fog',0,-s.pad,360,122,t=>rect(t,0,0,360,122,grad(t,0,122,'#669ad684','#b9efff00')));
  if(!s.reduced)snowfall(c,s);
}
