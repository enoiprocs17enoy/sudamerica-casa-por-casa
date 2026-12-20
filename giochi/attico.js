import {scene,clamp,rect,poly,path,sky,balloon,star,ink,milk,burst,reward} from './arte.js?v=1';
export const hint='Tocca quando i piani combaciano';
export const rules='La parte che sporge cade. Tre centri di fila allargano il terrazzo. Se manchi del tutto la base, la torre si ferma.';
export const demo=[
 {text:'Guarda il piano giallo. Tocca quando è in centro.',x:181,y:322,wait:.56,after:.3},
 {text:'Qui tocchiamo prima. La parte fuori dal bordo cade.',x:133,y:300,wait:.44,after:.7},
 {text:'La base è più piccola. Punta di nuovo al centro.',x:173,y:300,wait:.28,after:.6}
];
export const ambient=true;
const colors=[
 ['#ffe593','#ffbe3d','#cb642a'],['#ffb48c','#fc765e','#b13561'],['#ffafe0','#ed60aa','#a72c87'],
 ['#d6a5ff','#9755ef','#5a2eac'],['#97c9ff','#4385e4','#4d3eaa'],['#85f0e2','#21beb5','#137683']
];
export function create(rng){
  const floors=[];
  for(let i=-5;i<=0;i++)floors.push({x:0,z:0,w:112,d:112,i});
  return scene({floors,axis:0,offset:-76,dir:1,streak:0,drop:[],rise:0,lock:0,n:0},rng);
}
export function update(s,d){
  s.rise*=Math.exp(-14*d);s.lock-=d;
  s.offset+=d*s.dir*Math.min(292,136+s.n*4);
  const limit=s.n?136:85;
  if(Math.abs(s.offset)>=limit){s.offset=limit*Math.sign(s.offset);s.dir=-Math.sign(s.offset);}
  for(const p of s.drop)p.t+=d;
  if(s.drop[0]?.t>.84)s.drop.shift();
}
export function act(s){
  if(s.lock>0)return;
  const prev=s.floors.at(-1),a=s.axis?'z':'x',b=s.axis?'d':'w';
  const n={...prev,i:prev.i+1,movingKey:null},drift=Math.abs(s.offset),sign=Math.sign(s.offset);
  if(drift>=prev[b]){s.over='Il piano è caduto fuori dalla base. Aspetta che si sovrappongano.';return;}
  if(drift<6){
    s.streak++;
    if(s.streak%3===0){
      n.w=Math.min(125,n.w+13);n.d=Math.min(125,n.d+13);
      reward(s,5,'Terrazzo più largo!',5);
    }else reward(s,3,'In centro! +3',3);
    burst(s,180,295);
  }else{
    s.streak=0;
    n[a]+=s.offset/2;n[b]-=drift;
    const piece={...n,t:0,sign:s.axis?-sign:sign};
    piece[b]=drift;piece[a]=prev[a]+sign*(prev[b]+drift)/2;
    s.drop.push(piece);reward(s,1);
  }
  s.floors.push(n);if(s.floors.length>15)s.floors.shift();
  s.n++;s.rise=1;s.lock=.16;s.axis^=1;
  s.dir=s.n%4<2?1:-1;s.offset=-136*s.dir;
}
export const info=s=>s.n+(s.n===1?' piano':' piani')+'   ·   '+s.streak+(s.streak===1?' centro':' centri di fila');
function floor(c,x,y,f,live=false){
  const [cap,left,right]=colors[live?0:(Math.floor(f.i/3)+60)%6];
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
      rect(c,j,6,9,13,ink,1);rect(c,j+1,7,7,9,(j+f.i)%4===0?'#ffe9a8':'#87d9fa');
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
export function draw(c,s,tile){
  tile(c,'sky',0,0,360,600,c=>sky(c,'day'));
  balloon(c,58+Math.sin(s.time*.32)*25,154+Math.cos(s.time)*6,1);
  const base=s.floors.at(-1),y=332-s.rise*26;
  function show(f,live=false){
    const dx=f.x-base.x,dz=f.z-base.z;
    const u=180+(dx-dz)*.83,v=y+(dx+dz)*.3735+(base.i-f.i)*26-(live?12:0);
    if(v>657)return;
    const key=live?(base.movingKey??={}):f;
    tile(c,key,u-106,v-52,212,130,t=>floor(t,106,52,f,live));
  }
  for(const f of s.floors)show(f);
  for(const p of s.drop){
    c.save();c.translate(p.t*p.sign*100,p.t*p.t*690);c.globalAlpha=clamp(1.7-p.t*2,0,1);show(p);c.restore();
  }
  const moving={...base,i:base.i+1};
  moving[s.axis?'z':'x']+=s.offset;

  if(!s.over)show(moving,true);
}
