import {ramp,scene,clamp,rect,poly,path,sky,balloon,star,ink,milk,burst,reward} from './arte.js?v=7';
export const hint='Tocca quando i piani combaciano';
export const rules='L’ombra indica dove atterrerà il piano giallo. La parte che sporge cade. Più sali, più il piano corre. Ogni centro accende una stella. Tre di fila allargano il terrazzo. Se manchi del tutto la base, la torre si ferma.';
export const demo=[
 {text:'Guarda l’ombra. Tocca quando copre tutta la terrazza.',x:181,y:322,wait:.56,after:.3},
 {text:'Qui tocchiamo prima. La parte fuori dal bordo cade.',x:133,y:300,wait:.44,after:.7},
 {text:'La base è più piccola. Punta di nuovo al centro.',x:173,y:300,wait:.28,after:.6}
];
export const ambient=true;
export const pace=s=>1+1.62*ramp(s.n,17);
const colors=[
 ['#ffe593','#ffbe3d','#cb642a'],['#ffb48c','#fc765e','#b13561'],['#ffafe0','#ed60aa','#a72c87'],
 ['#d6a5ff','#9755ef','#5a2eac'],['#97c9ff','#4385e4','#4d3eaa'],['#85f0e2','#21beb5','#137683']
];
export function create(rng){
  const floors=[];
  for(let i=-11;i<=0;i++)floors.push({x:0,z:0,w:112,d:112,i});
  return scene({floors,style:Math.floor(rng()*5),axis:0,offset:-76,dir:1,streak:0,drop:[],rise:0,lock:0,n:0},rng);
}
export function update(s,d){
  if(s.lock<.07)s.rise*=Math.exp(-17*d);s.lock-=d;
  s.offset+=d*s.dir*136*pace(s);
  const limit=s.n?136:85;
  if(Math.abs(s.offset)>=limit){s.offset=limit*Math.sign(s.offset);s.dir=-Math.sign(s.offset);}
  for(const p of s.drop)p.t+=d;
  if(s.drop[0]?.t>.84)s.drop.shift();
}
export function act(s){
  if(s.lock>0)return;
  const prev=s.floors.at(-1),a=s.axis?'z':'x',b=s.axis?'d':'w';
  const n={...prev,i:prev.i+1,style:s.style,movingKey:null},drift=Math.abs(s.offset),sign=Math.sign(s.offset);
  if(drift>=prev[b]){s.over='Il piano è caduto fuori dalla base. Aspetta che si sovrappongano.';return;}
  if(drift<6){
    s.streak++;
    if(s.streak%3===0){
      n.w=Math.min(125,n.w+13);n.d=Math.min(125,n.d+13);
      reward(s,5,'Terrazzo più largo!',5);
    }else reward(s,3,'In centro! +3',3);
    burst(s,180,295);s.centered=s.time;
  }else{
    s.streak=0;
    n[a]+=s.offset/2;n[b]-=drift;
    const piece={...n,t:0,sign:s.axis?-sign:sign};
    piece[b]=drift;piece[a]=prev[a]+sign*(prev[b]+drift)/2;
    s.drop.push(piece);reward(s,1);
  }
  s.floors.push(n);if(s.floors.length>15)s.floors.shift();
  s.n++;
  if(s.n===10||s.n===24){s.tip=s.n===10?'Tramonto in città':'Si accendono le luci';s.ttl=1.1;}
  s.rise=1;s.lock=.16;s.axis^=1;
  s.dir=s.n%4<2?1:-1;s.offset=-136*s.dir;
}
export const info=s=>s.n+(s.n===1?' piano':' piani')+(s.streak?' · '+s.streak+(s.streak===1?' centro':' centri di fila'):'');
function floor(c,x,y,f,live=false){
  const [cap,left,right]=colors[live?0:1+((Math.floor(f.i/3)+60+(f.style||0))%5)];
  const w=f.w*.83,h=f.d*.83;
  c.save();c.translate(x+(h-w)*.5,y-(w+h)*.225);
  const pts=[0,0,w,.45*w,w-h,.45*(w+h),-h,.45*h];
  for(let i=0;i<2;i++){
    const length=i?h:w;
    c.save();c.translate(i?w:-h,i ? .45*w:.45*h);
    c.transform(i?-1:1,.45,0,1,0,0);
    rect(c,0,0,length,26,i?right:left);
    rect(c,0,2,length,2,'#fff0ae6e');rect(c,0,22,length,4,'#3b0d553c');
    for(let j=5;j<length-9;j+=15){
      rect(c,j,6,9,13,ink,1);rect(c,j+1,7,7,9,(j+f.i)%4===0||f.i>=10&&(j+f.i)%3||f.i>=24?'#fff095':'#87d9fa');
      rect(c,j,17,10,2,milk);
    }
    path(c,[0,0,0,26,length,26,length,0],ink,1.3);c.restore();
  }
  poly(c,pts,cap,ink,1.6);
  if(Math.min(w,h)>24){
    c.translate((w-h)/2,(w+h)*.225);c.scale(1,.52);
    star(c,0,0,Math.min(w,h)*.29,live?'#fffbd9':'#ffffff77',live?'#da8333':'',2);
  }
  c.restore();
}
const lift=22;
function projection(f,x,y){
  const w=f.w*.415,d=f.d*.415;
  return [x+d-w,y-(d+w)*.45,x+d+w,y+(w-d)*.45,x+w-d,y+(d+w)*.45,x-w-d,y+(d-w)*.45];
}
function shadow(c,base,x,y,u,v,aligned){
  const corners=projection(base,u,v);
  // Only the part falling on the actual rooftop casts a shadow.
  c.save();
  poly(c,projection(base,x,y),null);
  c.clip();
  poly(c,corners,aligned?'#17655ab8':'#281347a6');
  c.restore();
  poly(c,corners,aligned?'#58ffde38':'#4b2d7322',aligned?'#50ffcd':'#fff5b9',aligned?3:1.55);
  c.setLineDash([3,3]);
  for(let i=2;i<=6;i+=2){
    const x=corners[i],y=corners[i+1];
    path(c,[x,y-lift,x,y],'#36135399',2.4);
    path(c,[x,y-lift,x,y],'#fffadd',1.25);
  }
  c.setLineDash([]);
}
export function draw(c,s,tile){
  const period=s.n<10?'day':s.n<24?'dusk':'night';
  tile(c,'sky'+period,0,-s.pad,360,600+s.pad+s.tail,t=>{
    t.scale(1,(600+s.pad+s.tail)/600);sky(t,period);
  });
  const bx=49+(s.reduced?0:Math.sin(s.time*.32)*25),by=157+(s.reduced?0:Math.cos(s.time)*6);
  tile(c,'balloon',bx-21,by-26,42,59,t=>balloon(t,21,26,1));
  if(s.n){
    const filled=s.streak%3||(s.streak&&s.ttl>0?3:0);
    rect(c,131,82-s.pad,98,32,'#22134bba',16);
    for(let i=0;i<3;i++)star(c,152+i*28,98-s.pad,11,i<filled?'#ffcd32':'#6d648c',i<filled?'#fff4c2':'#c6bfe6',1.4);
  }
  const base=s.floors.at(-1),y=336-s.rise*26;
  const falling=clamp((s.lock-.065)/.095,0,1);
  function show(f,live=false){
    const dx=f.x-base.x,dz=f.z-base.z;
    const elevation=live?lift:f===base||'t' in f?lift*falling*falling:0;
    const u=180+(dx-dz)*.83,v=y+(dx+dz)*.3735+(base.i-f.i)*26-elevation;
    if(v>657+s.tail)return;
    const key=live?(base.movingKey??={}):f;
    if(live){
      const aligned=Math.abs(s.offset)<6;
      shadow(c,base,180,y,u,v+26+lift,aligned);
      if(aligned)poly(c,projection(f,u,v+26),'#61ffde88','#94ffed',3);
    }
    tile(c,key,u-106,v-52,212,130,t=>floor(t,106,52,f,live));
  }
  for(const f of s.floors)show(f);
  if(s.centered!==undefined&&s.time-s.centered<.4&&!s.reduced){
    const t=(s.time-s.centered)*2.5;
    c.save();c.globalAlpha=1-t;
    const ring={w:base.w+t*44,d:base.d+t*44};
    poly(c,projection(ring,180,y),null,s.streak%3?'#fffbd3':'#63ffde',3);
    c.restore();
  }
  for(const p of s.drop){
    const t=Math.max(0,p.t-.06);
    c.save();c.translate(180+p.sign*t*100,300+t*t*790);
    c.rotate(p.sign*t*t*1.35);c.translate(-180,-300);
    c.globalAlpha=clamp(1.7-p.t*2,0,1);show(p);c.restore();
  }
  if(!s.over&&!falling){
    const moving={...base,i:base.i+1};
    moving[s.axis?'z':'x']+=s.offset;
    show(moving,true);
  }
}
