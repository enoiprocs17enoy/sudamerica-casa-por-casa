import {ramp,scene,badge,star,rect,poly,oval,dot,path,sky,ink,milk,gold,burst,reward,pick,robot,progress,at,grad} from './arte.js?v=11';
export const hint='Tocca il lato senza vaso';
export const rules='Tocca il lato con la spunta nella fascia gialla. Ogni tocco toglie un piano e ti dà tempo. La barra in alto si svuota sempre più in fretta. In basso gareggi per 20 piani. Il fulmine sul percorso del rivale indica lo scatto. Arriva prima del robot per ricaricare il tempo e ricevere un bonus. Se arriva prima lui, continua!\nOgni 60 piani, se hai battuto tutti e tre i robot, vinci una corona.';
export const demo=[
 {text:'Il vaso scende a destra. Tocca a sinistra.',x:88,y:419,wait:0,after:.3},
 {text:'Adesso il vaso è a sinistra. Vai a destra!',x:270,y:415,wait:.12,after:.4},
 {text:'Due lati liberi. Tocca dove preferisci per guadagnare tempo.',eitherSide:true,x:270,y:410,wait:.15,after:.4}
];
export function create(rng){
  return scene({pieces:[1,-1,0,1,1,-1,0,-1,1],side:-1,count:0,enemy:0,battery:1,swing:0,active:false,debris:[],
    wins:[0,0,0],marks:[0,0,0],crowns:0,finishUntil:0,alert:0},rng);
}
export const pace=s=>1+2.55*ramp(s.count,65);
// The race strip and the simulation use the same pace changes.
const styleAt=n=>Math.floor(n/20)%3;
export function rivalPace(style,progress){
  if(style===1)return progress<12 ? .90:1.28;
  if(style===2)return progress<6 ? 1.26:.96;
  return 1;
}
// A duel ends as soon as either racer crosses. The scaffold still
// changes at the player's 20th tap, even if the robot got there first.
function lost(s,style){
  s.marks[style]=-1;
  s.tip='Duello perso · Continua!';s.ttl=1.2;s.alert=s.ttl;
}
export function update(s,d){
  if(s.alert>0)s.alert-=d;
  if(s.finishUntil&&s.time>=s.finishUntil){
    s.marks.fill(0);s.finishUntil=0;
  }
  const rate=pace(s);
  s.swing=Math.max(0,s.swing-d*(7+2*(rate-1)));
  if(!s.active)return;
  const style=styleAt(s.count),before=s.enemy;
  const factor=rivalPace(style,before);
  s.enemy+=d*(1.45+.97*(rate-1))*factor;
  if(before<20&&s.enemy>=20)lost(s,style);
  s.battery-=d*.165*rate;
  if(s.battery<=0)s.over='Tempo finito. Ogni tocco sul lato libero ricarica il tempo.';
}
export function act(s,x){
  s.side=x<180?-1:1;
  s.active=true;
  if(s.pieces[0]===s.side){s.over='C’era un vaso sul lato '+(s.side<0?'sinistro':'destro')+'. Guarda la fascia gialla prima di toccare.';return;}
  s.swing=1;
  s.pieces.shift();s.pieces.push(s.rng()<.20-.16*ramp(s.count,45)?0:pick(s,2)?1:-1);
  s.battery=Math.min(1,s.battery+.115);
  s.count++;
  if(!s.reduced){
    if(s.debris.length===3)s.debris.shift();
    s.debris.push({side:s.side,at:s.time,last:s.count%20===0});
  }
  reward(s,1,'',1+s.count%3);
  burst(s,180+s.side*49,432,'#ffb548',7);
  if(s.count%20===0){
    const style=styleAt(s.count-1);
    // Extremely quick taps can complete 20 floors before the previous
    // summary fades. Never carry the old set of medals into this round.
    if(s.finishUntil){s.marks.fill(0);s.finishUntil=0;}
    if(s.enemy<20){
      reward(s,10,'Duello vinto! +10',5);s.battery=1;s.alert=s.ttl;
      s.wins[style]++;s.marks[style]=1;
    }else if(!s.marks[style])lost(s,style);
    if(style===2){
      if(s.marks.every(mark=>mark===1))s.crowns++;
      s.finishUntil=s.time+1.4;
    }
    s.enemy=0;
  }
}
const names=['Robot','Saetta','Turbo'];
export const info=s=>'Tu '+s.count%20+'/20   ·   '+names[styleAt(s.count)]+' '+Math.min(20,Math.floor(s.enemy))+'/20';
function segment(c,side,style){
  const front=['#ffd596','#ffd7d9','#a3ecea'][style];
  rect(c,56,0,119,72,front,0,ink,1.6);
  rect(c,156,1,18,70,'#66327130');
  if(style===1)for(let y=1;y<61;y+=12){
    rect(c,61,y,94,1.8,'#da897b');
    for(let j=69+y%24;j<150;j+=24)rect(c,j,y,2,12,'#da897b');
  }
  for(const x of [72,119]){
    if(style===2)for(const edge of [x-7,x+29]){
      rect(c,edge,15,7,34,'#238f90',1,ink,1);
      for(let y=20;y<46;y+=6)rect(c,edge,y,6,2,'#64d5c4');
    }
    rect(c,x,11,29,44,'#4a376e',8,ink,2);
    rect(c,x+3,14,23,30,['#82c4ef','#ffb761','#ffdf8a'][style],6);
    if(style===2){
      rect(c,x-4,6,37,7,'#12626f',2,ink,1.6);
      rect(c,x+11,16,6,26,'#934347',2);
    }
    if(style===1)path(c,[x-3,11,x+14,4,x+32,11],'#ffeec7',4);
    if(style!==2){
      path(c,[x+7,34,x+20,17],milk,2);
      rect(c,x+12,12,4,36,milk);rect(c,x+2,31,26,3,milk);
    }else rect(c,x+3,28,23,3,'#934347');
    rect(c,x-4,51,37,5,milk,2,ink);
    if(!style){
      for(let j=0;j<6;j++)rect(c,x-3+j*6,10,6,10,j%2?'#ec435d':milk,2,ink,.5);
    }
  }
  for(const x of [51,170])rect(c,x,0,9,71,'#a99dcb',2,ink,1.5);
  path(c,[57,63,174,3,174,63,57,3],'#50336999',3);
  if(style===2){
    rect(c,103,10,14,30,'#f95946',7,ink,1.8);
    for(const y of [10,38])rect(c,105,y,10,4,ink,1);
    rect(c,109,42,2,7,'#c03835');
    dot(c,110,24,4,'#ffe091');
  }
  rect(c,43,61,144,11,'#cc7441',3,ink,2);
  if(side){
    const x=115+side*87;
    rect(c,x-28,57,56,11,'#b96349',2,ink,2);
    for(let i=-1;i<=1;i++)dot(c,x+12*i,29+Math.abs(i)*3,12,'#339574',ink,1);
    for(const [u,v] of [[-12,26],[4,17],[16,29]]){
      dot(c,x+u,v,7,'#eb385b',ink,1.2);dot(c,x+u,v,3,'#ffdd57');
    }
    poly(c,[x-18,38,x+18,38,x+14,58,x-14,58],'#f45143',ink,2);
    rect(c,x-21,35,42,7,'#ff7755',2,ink,1.8);
    rect(c,x-13,45,26,4,'#ffe9b0',1);
  }
}
function skyline(c,style){
  sky(c,['day','dusk','night'][style]);
  const pavement=['#f9c39b','#e2a8b2','#8476b5'][style];
  rect(c,0,453,360,240,pavement);rect(c,0,454,360,6,'#ffe3bd');
  for(let x=-100;x<460;x+=61)path(c,[x+50,460,x-24,693],'#4c1e6136',2);
  for(let y=482;y<694;y+=40)rect(c,0,y,360,3,'#4c1e612b');
}
function rival(c,style){
  // Square visor, lightning fins and twin turbines identify the three racers.
  const color=['#f1696c','#16ddce','#ed68a9'][style];
  for(const i of [-1,1]){
    const x=31+i*10;
    rect(c,x-6,43,12,10,ink,4);
    if(style===1)poly(c,[x,24,x+18*i,6,x+15*i,22,x+20*i,21,x,37],gold,ink,2);
    if(style===2){
      rect(c,x+10*i-6,23,12,18,'#8e81d6',4,ink,2);
      path(c,[x+10*i-3,35,x+10*i+3,35],milk,2);
    }
  }
  rect(c,17,29,28,17,color,5,ink,2);
  rect(c,12,10,38,25,color,style===2?12:7,ink,2);
  rect(c,16,16,30,15,'#211334',7);
  for(const i of [-1,1])path(c,[31+10*i,21,31+6*i,24],milk,3.8);
  if(style===0){
    path(c,[31,10,31,5],ink,2);dot(c,31,5,3.5,'#ff7789',ink,1.8);
  }else if(style===1)poly(c,[31,2,38,2,33,8,37,8,28,16,30,10,26,10],gold,ink,1.5);
  else rect(c,26,7,10,5,milk,2,ink,1.5);
  rect(c,25,38,12,3,ink,1);
}
function crown(c,x,y){
  poly(c,[x-12,y-6,x-5,y-2,x,y-10,x+5,y-2,x+12,y-6,x+9,y+7,x-9,y+7],gold,ink,2);
  path(c,[x-7,y+3,x+7,y+3],milk,2);
  dot(c,x,y-2,2,'#ac1867');
}
function medals(c,s,style,tile){
  // A single backing canvas, including for every combination of wins.
  const [a,b,d]=s.marks;
  tile(c,'medals',123,405,114,42,t=>{
    rect(t,1,1,112,40,'#25103d',11,gold,2);
    for(let i=0;i<3;i++){
      const x=21+36*i,mark=s.marks[i];
      dot(t,x,21,15,mark===1?'#824217':'#472865',i===style&&!s.finishUntil?milk:'#8c67a7',2);
      if(mark===1)star(t,x,21,13,gold,'#fff6b8',1.6);
      else if(mark===-1){
        for(const k of [-1,1])path(t,[x-7,21+k*7,x+7,21-k*7],'#ff9baf',5);
      }else at(t,x-14,9,.45,t=>rival(t,i));
    }
  },style*27+a*9+b*3+d);
  if(s.finishUntil&&a+b+d===3)crown(c,180,400);
}
export function resultArt(s){
  const n=Math.floor(s.count/20)+(s.enemy>=20?1:0);
  if(!n)return;
  // Freeze this run for both the panel and its optional postcard.
  const rows=s.wins.map((wins,i)=>{
    const played=Math.floor((n+2-i)/3);
    return played?wins+'/'+played:'–';
  });
  const won=s.wins.reduce((a,b)=>a+b,0)+'/'+n,cups=s.crowns;
  function paint(c){
    c.save();c.lineJoin=c.lineCap='round';
    rect(c,0,0,320,132,grad(c,0,132,'#55258e','#22123e'));
    c.textAlign='center';c.textBaseline='middle';
    // Cap widths for long runs, translated robot names and fallback fonts.
    function label(x,y,word,size,color,width){
      c.font='900 '+size+'px Nunito,system-ui,sans-serif';
      c.fillStyle=color;c.fillText(globalThis.GameI18n?.t(word)??word,x,y,width);
    }
    label(80,18,'Duelli vinti',16,milk,144);
    label(198,18,won,18,'#8effe4',80);
    crown(c,257,18);label(294,18,'×'+cups,16,'#ffe493',42);
    for(let i=0;i<3;i++){
      const x=58+i*102;
      rect(c,x-47,35,94,90,'#fff7e2',12);
      at(c,x-21,38,.68,t=>rival(t,i));
      label(x,85,names[i],14,ink,88);
      rect(c,x-34,96,68,24,ink,12);
      label(x,109,rows[i],17,milk,61);
    }
    c.restore();
  }
  paint.label=['Duelli vinti',won,...names.flatMap((name,i)=>[name,rows[i]]),'Corone',cups].join(' · ');
  return paint;
}
function raceStrip(c,tile,s,style){
  const y=520+Math.min(s.tail*.38,28);
  const sprint=rivalPace(style,s.enemy)>1&&s.enemy<20;
  const x0=67,dx=10.6;
  // No colour alone carries meaning. The player's round marker is
  // always on top. The opponent's square runs on the lower track.
  tile(c,'race'+style,7,y,346,66,t=>{
    rect(t,2,3,342,60,'#2b114a',17,'#ffefcc',2);
    rect(t,6,6,334,53,'#432170',14);
    for(const lane of [21,44]){
      rect(t,x0-12,lane-6,223,12,'#230f41',6);
      for(let j=1;j<20;j++){
        const tall=j%5===0;
        rect(t,x0-8+j*dx,lane-(tall?5:2),2,tall?10:4,'#a394c6');
      }
    }
    for(let i=0;i<2;i++)for(let j=0;j<8;j++)
      rect(t,277+5*i,13+5*j,5,5,(i+j)%2?milk:'#160932');
    robot(t,29,56,.92,1);
    if(style){
      // Show in advance which stretch the rival will sprint through.
      const boost=style===1?x0+12*dx:x0;
      const length=(style===1?8:6)*dx;
      rect(t,boost-7,52,length,3,gold,1);
      const x=boost-6+length/2;
      poly(t,[x,46,x+7,46,x+2,52,x+6,52,x-5,61,x-2,55,x-7,55],'#ffec49',ink,1.2);
    }
  });
  const a=dx*(s.count%20),b=dx*Math.min(20,s.enemy),white='#fff';
  const player=s.contrast?white:'#60f5e5',other=s.contrast?'#fff16c':'#ff829e';
  if(a>0)rect(c,x0,y+17,a,8,player,4);
  if(b>0)rect(c,x0,y+40,b,8,other,4);
  dot(c,x0+a,y+21,7,player,ink,2);dot(c,x0+a,y+21,3,ink);
  rect(c,x0+b-7,y+37,14,14,other,3,ink,2);
  if(sprint){
    const x=x0+b+1;
    poly(c,[x-1,y+38,x+4,y+38,x,y+43,x+4,y+43,x-4,y+50,x-2,y+45,x-5,y+45],ink);
  }
  const bounce=!s.reduced&&s.enemy<20?Math.sin(s.enemy*Math.PI)*3:0;
  if(sprint)for(let i=0;i<2;i++){
    const x=303+i*21;
    poly(c,[x-5,y+48,x,y+(s.reduced?60:57+4*bounce/3),x+5,y+48],gold);
  }
  tile(c,'challenger'+style,283,y+4-bounce,62,54,t=>rival(t,style));
}
function falling(c,s,tile){
  // Debris belongs to the removed scaffold. The next playable row is
  // never displaced, even on a tap before the hammer has settled.
  if(s.reduced)return;
  for(const hit of s.debris){
    const t=(s.time-hit.at)/(hit.last ? .53:.28);
    if(t>=1)continue;
    const slats=hit.last&&!s.low?4:2;
    for(let i=0;i<slats;i++){
      const side=i%2?1:-1,k=i<2?1:.64;
      const x=180+side*(31+126*t*k)-hit.side*17*t;
      const y=400+i*3-36*t+130*t*t;
      c.save();c.globalAlpha=Math.min(1,(1-t)*3);
      c.translate(x,y);c.rotate(side*t*3.1*k);
      tile(c,hit.last?'last-board':'board',-31,-7,62,14,b=>{
        rect(b,1,1,60,12,hit.last?'#ae9ddc':'#cf7943',2,ink,2);
        rect(b,3,2,56,3,hit.last?milk:'#ffbd65',1);
        for(const x of [7,55])dot(b,x,8,1.6,ink);
      });
      c.restore();
    }
  }
}
export function draw(c,s,tile){
  const style=styleAt(s.count);
  // One backing image for all districts, with overscan for tall phones.
  tile(c,'sky',0,0,360,693,t=>skyline(t,style),style);
  if(s.pad)rect(c,0,-s.pad,360,s.pad+1,grad(c,-s.pad,0,['#1f76bb','#443099','#100930'][style],['#40bbed','#674de0','#191255'][style]));
  rect(c,0,313,360,77,'#ffde61aa');
  for(let i=8;i>=0;i--){
    const side=s.pieces[i],facade=styleAt(s.count+i);
    tile(c,'floor'+side+'/'+facade,65,315-i*72,230,73,t=>segment(t,side,facade));
  }
  for(const x of [83,277]){
    const safe=!s.pieces[0]||Math.sign(x-180)!==s.pieces[0];
    rect(c,x-33,314,66,74,safe?'#ffe878a6':'#ff516232',10,'#ffe950',3);
    if(s.contrast)badge(c,tile,safe?x:x+Math.sign(x-180)*25,safe?351:325,safe?'check':'!',safe?35:30);
    else if(safe){
      dot(c,x,351,22,'#1c154c',milk,2);
      path(c,[x-11,351,x-3,359,x+12,342],'#62ffdd',5.5);
    }
  }
  tile(c,'base',114,386,132,78,t=>{
    rect(t,2,2,128,73,'#995461',3,ink,2);
    for(let y=5;y<73;y+=17)rect(t,3,y,126,4,'#e79555');
  });
  falling(c,s,tile);
  medals(c,s,style,tile);
  const swing=s.reduced?0:s.swing;
  const kick=Math.sin(Math.PI*swing);
  const x=180+s.side*(100-9*swing-6*kick);
  oval(c,x,460,37,9,'#30115442');
  const step=Math.round(swing*3);
  c.save();
  c.translate(x,460-6*kick);c.scale(-s.side,1);
  tile(c,'worker'+step,-32,-77,65,80,t=>robot(t,32,77,1.45,1,2*step));
  c.restore();
  if(kick>.15){
    path(c,[x-s.side*13,381,x-s.side*25,390,x-s.side*32,405],'#fff4ad',3);
    path(c,[x-s.side*18,380,x-s.side*35,395],'#ffaf1a',2);
  }
  at(c,x-s.side*16,428,1,c=>{
    c.rotate(-s.side*(.48+swing*.94));
    rect(c,-4,-27,8,35,gold,3,ink,2);rect(c,-15,-34,30,15,'#99dbf1',4,ink,2);
  });
  for(const ix of [-1,1]){
    const x=180+ix*95;
    const pressed=ix===s.side&&s.swing>.1;
    oval(c,x,494,51,19,pressed?'#ffd143':'#fff5cfab',ink,pressed?3:1.5);
    path(c,[x-ix*6,485,x+ix*5,494,x-ix*6,503],ink,4);
  }
  const y=73-s.pad;
  progress(c,51,y,258,s.battery,s.battery>.32?gold:'#ff4767');
  tile(c,'clock',32,y-8,28,28,t=>{
    dot(t,14,14,11,ink,milk,2);
    path(t,[14,7,14,14,19,16],milk,2.4);
  });
  if(s.active)raceStrip(c,tile,s,style);
}
