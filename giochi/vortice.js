import {scene,mix,clamp,rect,oval,dot,ink,milk,gold,burst,reward,pick,tree,house,jewel,progress} from './arte.js?v=1';
export const hint='Trascina per muovere il vortice';
export const rules='Parti dalle stelle. Quando il vortice cresce, raccogli anche alberi, chioschi e case del plastico. Completa la festa in 90 secondi. Il cerchio azzurro indica cosa puoi prendere.';
export const demo=[
 {text:'Trascina verso le stelle. Più sposti il dito, più corri.',x:130,y:404,dx:78,dy:0,hold:.78,wait:0,after:.3},
 {text:'Il vortice cresce. Ora punta agli alberi cerchiati.',x:250,y:408,dx:0,dy:-82,hold:.9,wait:0,after:.3}
];
const need=[0,3,11,26,54,98],size=[19,26,34,43,56,72],cost=[1,3,5,8,12,20];
const types=['Stelle','Alberi','Chioschi','Casette','Palazzi','Torri'];
export function create(rng){
  const s=scene({items:[],x:520,y:520,vx:0,vy:0,rank:0,r:19,left:90,active:false,total:0},rng);
  for(let i=0;i<10;i++)for(let j=0;j<10;j++){
    const x=52+i*104,y=52+j*104;
    if(x>490&&x<730&&y>250&&y<660)continue;
    s.items.push({x,y,k:pick(s,6)});
    for(let n=0;n<3;n++)s.items.push({x:x-39+n*39,y:y+39,k:pick(s,4)?0:1});
  }
  for(let n=1;n<5;n++)s.items.push({x:520+n*39,y:520,k:0});
  for(let n=1;n<=4;n++)s.items.push({x:673,y:520-n*52,k:1});
  s.items.sort((a,b)=>a.y-b.y);
  return s;
}
export function steer(s,dx,dy){
  s.active=true;
  const length=Math.max(54,Math.hypot(dx,dy));
  s.vx=dx/length;s.vy=dy/length;
}
export function act(s,x,y,dx=0,dy=0){steer(s,dx,dy);}
export const info=s=>Math.ceil(s.left)+' s   ·   '+types[s.rank]+'   ·   Raccolti '+s.total;
export function update(s,d){
  if(!s.active)return;
  s.left-=d;
  const v=190+s.rank*11;
  s.x=clamp(s.x+s.vx*d*v,17,1023);s.y=clamp(s.y+s.vy*d*v,17,1023);
  s.r=mix(s.r,size[s.rank],Math.min(1,d*7));
  for(const a of s.items){
    if(a.gone||a.k>s.rank)continue;
    if(a.fall){
      a.fall-=d*4.8;
      if(a.fall<=0)a.gone=true;
      continue;
    }
    const dx=s.x-a.x,dy=s.y-a.y;
    if(Math.abs(dx)>s.r||Math.abs(dy)>s.r||dx*dx+dy*dy>s.r*s.r)continue;
    a.fall=1;s.total++;reward(s,cost[a.k],'',a.k+1);
    if(s.score>=need[s.rank+1]){
      s.rank++;reward(s,0,'Ora anche '+types[s.rank].toLowerCase()+'!',5);burst(s,180,314);
    }
  }
  if(s.left<=0||s.total===s.items.length){
    s.left=Math.max(0,s.left);s.over='Hai raccolto '+s.total+' pezzi del plastico. Livello '+(s.rank+1)+' su 6.';
  }
}
function plaza(c){
  rect(c,0,0,104,104,'#706990');
  rect(c,0,0,104,3,'#555078');
  rect(c,0,0,3,104,'#555078');
  rect(c,14,14,76,76,'#ebbb90',11,ink);
  rect(c,18,18,68,67,'#a2db86',9,'#ffecb6',4);
  for(let i=0;i<5;i++){
    rect(c,6,6+i*20,2,11,milk);
    rect(c,6+i*20,6,11,2,milk);
  }
  for(let i=0;i<4;i++)rect(c,95,34+i*9,8,5,milk);
  rect(c,26,27,51,50,'#cdec89',6);
}
function district(c){
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    c.save();c.translate(i*104,j*104);plaza(c);c.restore();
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
export function draw(c,s,tile){
  const scale=1-s.rank*.069;
  c.save();c.translate(180,312);c.scale(scale,scale);c.translate(-s.x,-s.y);
  rect(c,s.x-380,s.y-535,760,1070,'#31b6d6');
  rect(c,-13,-13,1066,1066,'#ffe997',16,ink,3);
  const vw=185/scale,vh=320/scale;
  for(let x=0;x<1040;x+=520)for(let y=0;y<1040;y+=520)
    if(x<s.x+vw&&x+520>s.x-vw&&y<s.y+vh&&y+520>s.y-vh)
      tile(c,'district',x,y,520,520,district);
  const r=s.r;
  dot(c,s.x,s.y,r+4,ink,milk,2);dot(c,s.x,s.y,r,'#221749','#58fafa',3);
  for(let i=0;i<3;i++){
    const t=i*Math.PI*2/3+s.time*4;
    c.beginPath();c.arc(s.x,s.y,r*.71,t,t+1.55);c.strokeStyle='#9443e4';c.lineWidth=r*.16;c.stroke();
  }
  dot(c,s.x,s.y,r*.27,'#0e0931');
  for(const a of s.items){
    if(a.gone||Math.abs(s.x-a.x)>vw+54||Math.abs(s.y-a.y)>vh+110)continue;
    const k=a.fall||1;
    if(a.fall){c.save();c.translate(mix(s.x,a.x,k),mix(s.y,a.y,k));c.scale(k,k);c.translate(-a.x,-a.y);}
    const ring=a.k<=s.rank&&a.k&&!a.fall;
    const w=a.k>1?80:a.k?38:22,h=a.k>2?96:a.k?44:16;
    tile(c,'object'+a.k+(ring?'lit':''),a.x-w/2,a.y-h,w,h+(ring?19:8),t=>{
      t.translate(w/2-50,h-96);
      if(ring)oval(t,50,96,12+a.k*4,7+a.k*2,'#27f5fb7a','#00fff2',2);
      prop(t,a.k);
    });
    if(a.fall)c.restore();
  }
  c.restore();
  const next=need[s.rank+1];
  progress(c,57,58,246,next?(s.score-need[s.rank])/(next-need[s.rank]):1,'#53f0dc');
  if(s.stick){
    const {x,y,dx,dy}=s.stick;
    dot(c,x,y,33,'#23093c55',milk,1.5);
    const div=Math.max(1,Math.hypot(dx,dy)/31);
    dot(c,x+dx/div,y+dy/div,13,gold,ink,2);
  }
}
