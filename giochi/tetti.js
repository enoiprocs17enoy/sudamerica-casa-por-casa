import {scene,clamp,poly,oval,dot,path,sky,jewel,ink,milk,burst,reward,pick} from './arte.js?v=1';
export const hint='Tocca per partire. Ritocca per svoltare';
export const rules='La sfera avanza da sola. Tocca sulla piazzola dorata per cambiare diagonale. Le stelle valgono tre punti. Se esci dalla passerella, la corsa finisce.';
export const demo=[
 {text:'Un tocco fa partire la sfera.',x:131,y:395,wait:0,after:1},
 {text:'Sul tetto giallo, tocca per girare a sinistra.',x:206,y:395,wait:.75,after:.7},
 {text:'Tocca alla prossima curva per tornare a destra.',x:153,y:397,wait:.59,after:.6}
];
function extend(s){
  while(s.tiles.at(-1).i<s.i+22){
    const from=s.tiles.at(-1);
    let len=from.i===0?4:from.i===4?3:2+pick(s,4);
    if(Math.abs(from.x+s.turn*len)>4)len=Math.max(2,4-from.x*s.turn);
    for(let i=1;i<=len;i++)s.tiles.push({i:from.i+i,x:from.x+i*s.turn,turn:i===len,star:len>2&&i===len-1});
    s.turn*=-1;
  }
}
export function create(rng){
  const s=scene({tiles:[{i:0,x:0}],turn:1,camera:2.6,dir:1,x:0,i:0,steps:0,moving:false,trail:[]},rng);extend(s);return s;
}
export function act(s){
  if(!s.moving){s.moving=true;return;}
  const corner=s.tiles.find(t=>t.turn&&Math.abs(t.i-s.i)<.61&&!t.done);
  if(corner){
    corner.done=true;
    if(Math.abs(corner.i-s.i)<.17){reward(s,2,'Curva perfetta!',3);burst(s,180,405);}
    s.x=corner.x;s.i=corner.i;
  }
  s.dir*=-1;
}
export const info=s=>s.steps+(s.steps===1?' tetto':' tetti')+'   ·   '+(1+Math.min(1.25,s.steps*.008)).toFixed(2).replace('.',',')+'×';
export function update(s,d){
  if(!s.moving)return;
  const delta=d*2.28*(1+Math.min(1.25,s.steps*.008));
  s.i+=delta;s.x+=s.dir*delta;
  if(s.tiles[0].i<s.i-7)s.tiles.shift();
  extend(s);
  // Anticipate the next corner without snapping the camera on a turn.
  const look=s.i+2.6,k=Math.floor(look)-s.tiles[0].i;
  const aim=s.tiles[k].x+(s.tiles[k+1].x-s.tiles[k].x)*(look%1);
  s.camera+=(aim-s.x-s.camera)*Math.min(1,d*5);
  s.trail.push({x:s.x,i:s.i});if(s.trail.length>11)s.trail.shift();
  let on=false;
  for(const t of s.tiles){
    const reach=Math.max(Math.abs((s.i-t.i)+(s.x-t.x)),Math.abs((s.i-t.i)-(s.x-t.x)));
    if(reach<=1.26)on=true;
    if(t.i>s.steps&&s.i>=t.i&&reach<1.26){
      s.steps=t.i;reward(s,t.star?3:1,'',t.star?4:0);
      if(t.star){t.star=false;burst(s,180,400);}
    }
  }
  if(!on)s.over='La sfera è uscita dal percorso. Tocca sul tetto giallo per girare.';
}
function roof(c,corner){
  const edge=corner?'#fb9642':'#8767f2';
  poly(c,[1,24,44,47,44,94,1,71],edge,ink,1.4);
  poly(c,[87,24,44,47,44,94,87,71],corner?'#bd4851':'#4628aa',ink,1.4);
  for(const i of [-1,1])for(let n=0;n<3;n++)for(let r=0;r<2;r++){
    const x=44+i*(8+n*12),y=51-n*6+r*15;
    poly(c,[x,y,x+i*6,y-3,x+i*6,y+5,x,y+8],r===n?'#ffeb7a':'#cbc5ff');
  }
  poly(c,[1,24,44,1,87,24,44,47],corner?'#ffcc39':'#80f2ee',ink,1.4);
  poly(c,[10,24,44,6,78,24,44,42],corner?'#ffdb68':'#3ccad7',milk,1.6);
  if(corner)oval(c,44,24,16,8,'#ffb737',milk,2);
}
export function draw(c,s,tile){
  tile(c,'sky',0,0,360,600,c=>sky(c,'night'));
  const cx=180-clamp(s.camera*19,-59,59);
  const x=t=>cx+41*(t.x-s.x),y=t=>410-22*(t.i-s.i);
  for(let i=s.tiles.length-1;i>=0;i--){
    const t=s.tiles[i],xx=x(t),yy=y(t)+Math.max(0,s.i-t.i-2)**2*16;
    if(xx< -48||xx>408||yy>628)continue;
    tile(c,'roof'+!!t.turn,xx-44,yy-24,88,96,c=>roof(c,t.turn));
    if(t.star)jewel(c,xx,yy-10+Math.sin(s.time*4)*2,.9);
  }
  s.trail.forEach((v,i)=>dot(c,x(v),y(v)-13,1+i*.7,'#fffada60'));
  oval(c,cx,411,15,7,'#19094886');
  const g=c.createRadialGradient(cx-5,390,1,cx,396,16);
  g.addColorStop(0,'#fff6fb');g.addColorStop(.4,'#ff75b1');g.addColorStop(1,'#be1d69');
  dot(c,cx,396,15,g,ink,1.8);
  dot(c,cx-5,389,3,milk);
  if(!s.moving)path(c,[cx+23,381,cx+45,369,cx+37,367,cx+45,369,cx+43,377],milk,3);
}
