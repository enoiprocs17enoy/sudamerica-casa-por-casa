import {scene,mix,mod,rect,poly,oval,path,grad,jewel,burst,reward,pick} from './arte.js?v=1';
export const hint='Tocca per saltare in avanti';
export const rules='Scorri per saltare di lato o indietro. Evita i tram e salta sulle barche. Ogni tre stelle il traffico si ferma per quattro secondi.';
export const demo=[
 {text:'Un tocco fa avanzare il robot di una fila.',x:157,y:369,wait:0,after:.4},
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
function lane(s,i){
  const first=['park','park','road','park','road','road','park','water','park'];
  const type=first[i]||(s.lanes.at(-1)?.type==='water'||i%3===0?'park':pick(s,5)===0?'water':'road');
  const dir=i===2?1:pick(s,2)?1:-1;
  return {i,type,offset:i===2?1:pick(s,7)-3,speed:dir*(type==='water' ? .77:i===2?1.38:1.55+pick(s,6)*.17+Math.min(i*.025,1.8)),
    gap:type==='water'?4.3:6.4+pick(s,3)*.65,color:pick(s,3),star:type==='park'&&i>0?(i===1?0:pick(s,5)-2):null};
}
export function create(rng){
  const s=scene({lanes:[],row:0,top:0,x:0,cam:0,pan:0,jump:null,queue:null,stars:0,freeze:0},rng);
  for(let i=0;i<15;i++)s.lanes.push(lane(s,i));
  return s;
}
export function act(s,x,y,dx=0,dy=0){
  if(s.jump){s.queue=[x,y,dx,dy];return;}
  const side=Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>15?Math.sign(dx):0;
  let row=s.row+(side?0:dy>15?-1:1);
  if(row<Math.max(0,s.top-3)||Math.abs(Math.round(s.x)+side)>3)return;
  s.jump={from:s.x,start:s.row,x:Math.round(s.x)+side,row,t:0};s.tone=1;
}
export const info=s=>s.freeze>0?'Stop ai tram   ·   '+Math.ceil(s.freeze)+' s':s.top+(s.top===1?' fila':' file')+'   ·   ★ '+s.stars+'/3 per fermare i tram';
export function update(s,d){
  s.freeze=Math.max(0,s.freeze-d);
  for(const a of s.lanes)if(!s.freeze||a.type!=='road')a.offset=mod(a.offset+a.speed*d,a.gap);
  if(s.jump){
    const j=s.jump;j.t+=d/.176;
    if(j.t>=1){
      s.jump=null;s.x=j.x;s.row=j.row;
      if(s.row>s.top){
        s.top=s.row;reward(s,1,'',0);
        s.lanes.push(lane(s,s.lanes.at(-1).i+1));if(s.lanes[0].i<s.top-5)s.lanes.shift();
      }
    }
  }
  s.cam=mix(s.cam,s.row,Math.min(1,d*10));
  s.pan=mix(s.pan,s.x*.68,Math.min(1,d*9));
  if(s.jump)return;
  const a=s.lanes.find(v=>v.i===s.row);
  if(a.type==='water')s.x+=a.speed*d;
  const gap=Math.abs(mod(s.x-a.offset+a.gap/2,a.gap)-a.gap/2);
  if(a.type==='water'&&(gap>1.15||Math.abs(s.x)>3.55))s.over='Sei finito nel canale. Atterra su una barca e salta prima del bordo.';
  if(a.type==='road'&&gap<1.09)s.over='Il tram ti ha preso. Puoi aspettare sul prato finché la strada è libera.';
  if(a.star!==null&&Math.abs(a.star-s.x)<.45){
    a.star=null;s.stars++;burst(s,originX(s)+screenX(s.x,s.row),originY(s)+screenY(s.x,s.row,1));reward(s,2,'Stella! +2',3);
    if(s.stars===3){s.stars=0;s.freeze=4;s.tip='Tram fermi per 4 s!';}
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
  return {face,box,shade};
}
function tram(m,i,frozen){
  const {box,shade}=m;
  const [col,dark,roof]=frozen?['#45c8ea','#167dc7','#defaff']:[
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
  const green=[['#27b081','#167477','#7bde84'],['#359659','#146152','#9edc63'],['#ff9750','#e35b41','#ffd167']][i];
  box(0,0,.36,.61,.62,.56,...green);
  box(-.06,.02,.89,.41,.42,.25,...green);
}
function home(m,i){
  const {face,box,shade}=m;
  const [color,dark,light]=[['#fa564b','#ab344a','#ff8971'],['#7847ce','#472f99','#b596f1'],['#109eb0','#265381','#68dcde']][i];
  shade(0,0,1.16,.94);
  box(0,0,.02,1.02,.76,.83,'#ffecbb','#ef996e','#ffc47f');
  face('#fff2c8',[-.52,-.38,.85],[.52,-.38,.85],[0,-.38,1.26]);
  for(const k of [-1,1]){
    box(k*.31,-.39,.33,.2,.04,.32,'#39769a','#354761','#233d63');
    box(k*.31,-.407,.31,.26,.07,.07,'#fff7e6','#e68b51','#ffcd72');
    box(.52,k*.18,.36,.02,.18,.29,'#27537d','#347091','#154460');
    face(k===1?color:light,[0,-.455,1.31],[k*.6,-.455,.8],[k*.6,.455,.8],[0,.455,1.31]);
    face(dark,[0,-.455,1.31],[0,-.455,1.23],[k*.6,-.455,.72],[k*.6,-.455,.8]);
  }
  box(0,-.397,.03,.24,.05,.51,'#6d4475','#53355d','#45295a');
  box(.23,.18,1.09,.12,.15,.3,'#ffbd91','#c26865','#ffe6ae');
}
function bot(m,back){
  const {box}=m;
  for(const k of [-1,1]){
    box(.14*k,0,.01,.18,.31,.16,'#3f2466','#231649','#7050b9');
    box(.247*k,0,.235,.12,.24,.24,'#ffb624','#dc702b','#ffe785');
  }
  box(0,0,.15,.39,.32,.4,'#8158ed','#482d8e','#b593ff');
  box(0,0,.49,.59,.48,.44,'#fffdf1','#d5caed','#fffbe7');
  if(!back){
    box(0,-.246,.55,.49,.036,.29,'#17224a','#342958','#403969');
    for(const k of [-1,1])box(.116*k,-.27,.63,.064,.023,.14,'#7cffff','#51dcff','#c6fffc');
  }else{
    box(0,-.211,.2,.32,.17,.26,'#6329bb','#401578','#906bef');
    box(0,-.304,.27,.118,.016,.12,'#ffc822','#c27321','#ffe284');
    box(0,-.25,.65,.24,.02,.13,'#986ae6','#714aba','#ceacff');
  }
  const {face}=m;
  for(const k of [-1,1]){
    face(k===1?'#ffac1d':'#ffe34d',[0,-.29,1.19],[.36*k,-.29,.94],[.36*k,.29,.94],[0,.29,1.19]);
    face('#ee731c',[.36*k,-.29,.94],[0,-.29,1.19],[0,-.29,1.12],[.36*k,-.29,.87]);
  }
}
function ground(c,kind){
  const w=size*24,h=size+1;
  if(kind==='park'){
    rect(c,0,0,w,h,'#8bcf62');rect(c,0,h-4,w,4,'#59aa5a');
    for(let i=0;i<24;i++){
      const x=i*size;
      rect(c,x+1,2,size-3,h-7,i%2?'#afe675':'#a2df71',4);
      rect(c,x+(i%3)*8+6,30,7,3,'#c7ee83');
      rect(c,x+34,8,4,5,'#8bce6a');
    }
  }else if(kind==='road'){
    rect(c,0,0,w,h,'#545972');
    for(const y of [12,35]){
      rect(c,0,y,w,5,'#303a59');rect(c,0,y,w,2,'#9babc1');
    }
    for(let i=0;i<w;i+=44)rect(c,i,23,19,3,'#fff3bd');
  }else if(kind==='water'){
    rect(c,0,0,w,h,'#21b3da');rect(c,0,0,w,7,'#258aba');
    for(let i=1;i<w;i+=33){
      rect(c,i,13+i%20,17,3,'#89e8ed');
      rect(c,i+4,30+i%17,19,3,'#199fd2');
    }
  }else{
    rect(c,0,0,w,h,'#e69664');
    for(let i=0;i<w;i+=size)rect(c,i,1,size-1,h-3,'#faca8c');
  }
}
const models={tree,home,tram,boat,bot};
const bounds={tree:[68,92],home:[94,108],tram:[144,124],boat:[160,104],bot:[76,92]};
function sprite(c,tile,kind,key,x,y,flag=false){
  const [w,h]=bounds[kind];
  if(x < -w/2||x>360+w/2||y< -36||y>600+h-36)return;
  tile(c,kind+key+flag,x-w/2,y-h+36,w,h,t=>{
    t.translate(w/2,h-36);models[kind](model(t),key,flag);
  });
}
export function draw(c,s,tile){
  const ox=originX(s),oy=originY(s);
  const j=s.jump,u=j?mix(j.from,j.x,j.t):s.x,v=j?mix(j.start,j.row,j.t):s.row;
  const px=ox+screenX(u,v),py=oy+screenY(u,v);
  const hi=Math.ceil(s.cam)+14,lo=Math.floor(s.cam)-9;
  const laneAt=i=>s.lanes[i-s.lanes[0].i];
  // The projected streets slide as one surface. Refresh only at the
  // edge of the overscan, keeping one small patch per active board.
  let patch=s.ground;
  if(!patch||Math.abs(ox-patch.x)>112||Math.abs(oy-patch.y)>144){
    patch=s.ground={x:ox,y:oy,center:Math.round(s.cam)};
  }
  tile(c,patch,ox-patch.x-114,oy-patch.y-146,588,892,t=>{
    t.transform(dx/size,dy*tilt/size,-dy/size,dx*tilt/size,patch.x+114,patch.y+146);
    const width=24*size;
    for(let i=patch.center+18;i>=patch.center-14;i--){
      const kind=laneAt(i)?.type??'village';
      tile(t,kind,-width/2,-(i+.5)*size,width,size+1,b=>ground(b,kind));
    }
  });
  for(let i=hi;i>=lo;i--){
    const a=laneAt(i),x=ox+screenX(0,i),y=oy+screenY(0,i);
    if(!a||a.type==='park'){
      const min=Math.max(-11,Math.floor((-60-x)/dx)),max=Math.min(11,Math.ceil((420-x)/dx));
      for(let b=min;b<=max;b++){
        if(a&&Math.abs(b)<=3)continue;
        if(!a&&i===-1&&Math.abs(b)<3)continue;
        const k=mod(i*13+b*7,11);
        const building=k%3===0&&(a?Math.abs(b)>=5:i< -1);
        if(k%2===1&&!building)continue;
        sprite(c,tile,building?'home':'tree',k%3===0?mod(b+i,3):k%3,x+dx*b,y+dy*tilt*b);
      }
      if(a&&a.star!==null){
        const xx=x+dx*a.star,yy=y+dy*tilt*a.star;
        oval(c,xx,yy+1,10,5,'#265b423d');
        jewel(c,xx,yy-15+Math.sin(5*s.time)*2,1.09);
      }
    }else{
      const water=a.type==='water',start=mod(a.offset+12,a.gap)-12;
      for(let b=start;b<12;b+=a.gap)
        sprite(c,tile,water?'boat':'tram',a.color,x+dx*b,y+dy*tilt*b,!water&&s.freeze>0);
    }
    if(i===Math.round(v)){
      const air=j?Math.sin(j.t*Math.PI):0;
      const feet=a?.type==='water'?9:0;
      oval(c,px,py-feet+1,17-4*air,10-3*air,'#25285152');
      sprite(c,tile,'bot',s.top>0||!!j,px,py-26*air-feet);
    }
  }
  rect(c,0,0,360,122,grad(c,0,122,'#1d224c64','#22224a00'));
}
