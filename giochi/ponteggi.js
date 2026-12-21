import {ramp,scene,badge,rect,poly,oval,dot,path,sky,ink,milk,gold,burst,reward,pick,robot,progress,at,grad} from './arte.js?v=10';
export const hint='Tocca il lato senza vaso';
export const rules='Ogni tocco smonta un piano. Guarda i vasi sulla fascia gialla prima di scegliere il lato. Ogni colpo ricarica il tempo. Salendo, il robot accelera e il tempo si consuma più in fretta. Batti il robot rivale ogni 20 piani.';
export const demo=[
 {text:'Il vaso scende a destra. Tocca a sinistra.',x:88,y:419,wait:0,after:.3},
 {text:'Adesso il vaso è a sinistra. Vai a destra!',x:270,y:415,wait:.12,after:.4},
 {text:'Due lati liberi. Tocca dove preferisci per guadagnare tempo.',eitherSide:true,x:270,y:410,wait:.15,after:.4}
];
export function create(rng){
  return scene({pieces:[1,-1,0,1,1,-1,0,-1,1],side:-1,count:0,enemy:0,battery:1,swing:0,active:false},rng);
}
export const pace=s=>1+2.55*ramp(s.count,65);
export function update(s,d){
  const rate=pace(s);
  s.swing=Math.max(0,s.swing-d*(7+2*(rate-1)));
  if(!s.active)return;
  // The second opponent sprints at the end. The third starts fast.
  const rival=Math.floor(s.count/20)%3;
  const factor=rival===0?1:rival===1?(s.enemy<12 ? .90:1.28):(s.enemy<6?1.26:.96);
  s.enemy+=d*(1.45+.97*(rate-1))*factor;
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
  reward(s,1,'',1+s.count%3);
  burst(s,180+s.side*49,432,'#ffb548',7);
  if(s.count%20===0){
    if(s.enemy<20){reward(s,10,'Duello vinto! +10',5);s.battery=1;}
    else{s.tip='Facciata finita!';s.ttl=.8;}
    s.enemy=0;
  }
}
export const info=s=>'Tu '+s.count%20+'/20   ·   '+['Robot','Saetta','Turbo'][Math.floor(s.count/20)%3]+' '+Math.min(20,Math.floor(s.enemy))+'/20';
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
    rect(c,x+3,14,23,30,'#82c4ef',6);
    path(c,[x+7,34,x+20,17],milk,2);
    rect(c,x+12,12,4,36,milk);rect(c,x+2,31,26,3,milk);
    rect(c,x-4,51,37,5,milk,2,ink);
    if(!style){
      for(let j=0;j<6;j++)rect(c,x-3+j*6,10,6,10,j%2?'#ec435d':milk,2,ink,.5);
    }
  }
  for(const x of [51,170])rect(c,x,0,9,71,'#a99dcb',2,ink,1.5);
  path(c,[57,63,174,3,174,63,57,3],'#503369b8',3);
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
export function draw(c,s,tile){
  tile(c,'sky',0,0,360,600,c=>{
    sky(c,'day');
    rect(c,0,453,360,147,'#f9c39b');rect(c,0,454,360,6,'#ffe3bd');
    for(let x=-100;x<420;x+=61)path(c,[x+50,460,x,600],'#dd9886',2);
    for(let y=482;y<610;y+=40)rect(c,0,y,360,3,'#dd9886');
  });
  if(s.pad)rect(c,0,-s.pad,360,s.pad+1,grad(c,-s.pad,0,'#1f76bb','#40bbed'));
  if(s.tail){
    rect(c,0,599,360,s.tail+1,'#f9c39b');
    for(let i=602;i<600+s.tail;i+=40)rect(c,0,i,360,3,'#dd9886');
  }
  const bounce=65*s.swing;
  if(s.swing&&!s.reduced){
    const t=1-s.swing;
    c.save();c.translate(180-s.side*t*200,381-t*51+130*t*t);c.rotate(-s.side*t*2.7);
    rect(c,-58,-6,116,12,'#d57c3e',3,ink,2);
    rect(c,-54,-4,108,3,'#ffb96a');c.restore();
  }
  rect(c,0,315,360,73,'#ffd64c99');
  for(let i=8;i>=0;i--){
    const side=s.pieces[i],style=Math.floor((s.count+i)/20)%3;
    tile(c,'floor'+side+'/'+style,65,315-i*72-bounce,230,73,t=>segment(t,side,style));
  }
  for(const x of [83,277]){
    const safe=!s.pieces[0]||Math.sign(x-180)!==s.pieces[0];
    rect(c,x-33,314-bounce,66,74,safe?'#ffde5270':'#ff516232',10,'#ffe950',3);
    if(s.contrast)badge(c,tile,safe?x:x+Math.sign(x-180)*25,(safe?351:325)-bounce,safe?'check':'!',safe?35:30);
    else if(safe)path(c,[x-13,351-bounce,x-3,360-bounce,x+15,340-bounce],ink,5);
  }
  rect(c,116,388,128,73,'#a76459',3,ink,2);
  for(let y=390;y<450;y+=17)rect(c,117,y,126,4,'#e79555');
  rect(c,124,413,112,22,'#ffce37',3,ink,2);
  for(let x=127;x<226;x+=19)poly(c,[x,432,x+8,416,x+16,416,x+8,432],ink);
  const kick=s.reduced?0:Math.sin(Math.PI*s.swing);
  const x=180+s.side*(100-9*s.swing-6*kick);
  oval(c,x,460,37,9,'#30115442');
  robot(c,x,460-6*kick,1.45,-s.side,6*s.swing);
  if(kick>.15){
    path(c,[x-s.side*13,381,x-s.side*25,390,x-s.side*32,405],'#fff4ad',3);
    path(c,[x-s.side*18,380,x-s.side*35,395],'#ffaf1a',2);
  }
  at(c,x-s.side*16,428,1,c=>{
    c.rotate(-s.side*(.48+s.swing*.94));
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
  if(s.active){
    // Both racers cover exactly twenty floors. The ticks meet at the finish.
    rect(c,53,y+17,254,5,'#342058bf',2);
    const rival=53+254*Math.min(1,s.enemy/20),player=53+254*(s.count%20)/20;
    rect(c,rival-5,y+14,10,11,'#ff4e77',3,ink,1.4);
    dot(c,player,y+19.5,5.5,'#55f9de',ink,1.4);
    const style=Math.floor(s.count/20)%3;
    if(!s.low)tile(c,'runner'+style,rival-13,y+24-(s.reduced?0:Math.abs(Math.sin(s.enemy*4))*3),26,34,t=>{
      robot(t,13,33,.6,-1,0);
      if(style)rect(t,4,6,18,5,style===1?'#09f1ce':'#f74085',2);
    });
  }
}
