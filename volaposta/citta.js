// Painted scenery is built locally, in layers. One design unit is 1/1000
// of the distance from the top of the sky to the horizon.
export const cities=[
  {name:'Parigi',sky:['#478de6','#8fe4fd','#ffe2ae'],sun:'#fff8ca',mist:'#edb6aa',far:'#b390ad',mid:'#897aa4',ink:'#504377',roof:'#485088',walls:['#ffc492','#fff0bc','#e58b77'],road:['#ffe5ac','#e9a47f','#ae6b79']},
  {name:'Venezia',sky:['#257ec4','#6fdbec','#fdf8ca'],sun:'#fff8d6',mist:'#e8baa2',far:'#b88f8a',mid:'#ae6a66',ink:'#583765',roof:'#b24842',walls:['#f4b655','#ffe6ab','#dd7461'],road:['#fff0c0','#efaa76','#b56162']},
  {name:'New York',sky:['#9559d4','#ff9285','#ffdc9b'],sun:'#ffefa5',mist:'#fca486',far:'#bb6486',mid:'#734a85',ink:'#33295c',roof:'#403061',walls:['#af5671','#e68368','#8e5e9d'],road:['#ffce94','#c88183','#864b71']},
  {name:'Tokyo',sky:['#262165','#704ad5','#fe86bc'],sun:'#fff7ed',mist:'#ed80bf',far:'#a453ad',mid:'#573483',ink:'#292258',roof:'#351b59',walls:['#583a86','#443c8b','#a34279'],road:['#d49cdd','#8d65b7','#563887']},
  {name:'Londra',sky:['#386da1','#6aaec5','#ffeaad'],sun:'#ffffd6',mist:'#dbada5',far:'#9886a3',mid:'#63557a',ink:'#34355a',roof:'#354062',walls:['#ad5661','#fcbb7a','#ce7964'],road:['#ffe5b8','#d99a82','#966379']}
];
export function surface(w,h){
  const c=document.createElement('canvas');
  c.width=Math.ceil(w);c.height=Math.ceil(h);
  return c;
}
export function line(g,color,w,...p){
  g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.strokeStyle=color;g.lineWidth=w;g.stroke();
}
export function poly(g,color,...p){
  g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.closePath();g.fillStyle=color;g.fill();
}
export function oval(g,color,x,y,w,h=w){
  g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=color;g.fill();
}
export function rect(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h);}
export function gradient(g,y,h,colors){
  const f=g.createLinearGradient(0,y,0,y+h);
  colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));
  return f;
}
function random(seed){
  return ()=>((seed=(seed*1664525+1013904223)>>>0)>>>8)/16777216;
}
function cloud(g,x,y,w,color){
  g.save();g.translate(x,y);g.scale(w,w);g.fillStyle=color;
  g.beginPath();g.moveTo(-1,0);
  g.bezierCurveTo(-.92,-.07,-.83,-.06,-.67,-.07);
  g.bezierCurveTo(-.57,-.27,-.38,-.22,-.33,-.18);
  g.bezierCurveTo(-.19,-.56,.26,-.46,.32,-.17);
  g.bezierCurveTo(.47,-.25,.67,-.16,.71,-.07);
  g.bezierCurveTo(.85,-.06,.92,-.04,1,0);g.fill();g.restore();
}
function eiffel(g,c){
  const a=c.ink,light='#a46271';
  // The lattice is open all the way to the observation decks.
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    const width=t=>7+18*t+150*t*t*t;
    for(let i=0;i<20;i++){
      const t=i/20,x=width(t),X=width(t+.05),y=192+i*38,k=7+32*t;
      line(g,a,6,x,y,X,y+39);line(g,a,5,x+k,y,X+k+2,y+39);
      line(g,a,3,x,y,X+k,y+38);line(g,a,3,x+k,y,X,y+39);
      line(g,light,2,x+k,y,X+k+2,y+38);
    }
    g.restore();
  }
  g.beginPath();g.arc(0,974,135,Math.PI*1.04,Math.PI*1.96);g.strokeStyle=a;g.lineWidth=17;g.stroke();
  for(const [w,y] of [[22,188],[91,617],[154,788]]){
    rect(g,a,-w,y,w*2,22);rect(g,'#f8ab75',-w,y,w*2,5);
    for(let x=-w+5;x<w-4;x+=12)rect(g,'#ffd9a1',x,y+9,5,8);
  }
  rect(g,a,-4,120,8,76);rect(g,a,-12,166,24,26);oval(g,'#fff78f',0,120,6);
}
function stepped(g,x,y,width,h,color,windows){
  for(let j=0;j<4;j++){
    const w=width*(1-.18*j),top=y-h*j/4;
    rect(g,color,x-w/2,top,w,h/4+3);rect(g,'#ffffff28',x-w/2,top,w*.44,h/4+3);
    for(let k=4;k<w-2;k+=10)rect(g,windows,x-w/2+k,top+7,3,h/4-10);
  }
}
function empire(g,c){
  stepped(g,-175,785,196,400,c.mid,'#ffb384');
  stepped(g,178,870,215,455,c.mid,'#ffb384');
  rect(g,c.ink,-102,850,204,120);
  rect(g,c.ink,-62,381,124,531);rect(g,'#a05585',-55,383,44,522);
  for(let i=-54;i<55;i+=10)for(let y=398;y<903;y+=17)rect(g,(i+y)%3?'#fbad7e':'#ffe99a',i,y,4,10);
  stepped(g,0,820,204,170,c.ink,'#f7a16d');
  stepped(g,0,359,110,115,c.ink,'#ffe898');
  rect(g,c.ink,-12,211,24,76);rect(g,c.ink,-3,122,6,104);oval(g,'#fffba5',0,128,6);
  // A second art deco spire.
  g.save();g.translate(-329,0);
  rect(g,c.mid,-55,666,110,260);
  for(let i=0;i<6;i++)poly(g,i%2?'#f0a070':c.ink,-68+i*10,680-i*25,0,547-i*25,68-i*10,680-i*25);
  rect(g,c.ink,-2,352,4,155);g.restore();
}
function campanile(g,c){
  rect(g,'#bd5e47',-48,423,96,544);rect(g,'#f9a369',-44,425,57,539);
  for(let i=-40;i<11;i+=16)rect(g,'#d6784f',i,429,8,534);
  rect(g,'#fff1c8',-57,321,114,105);rect(g,c.ink,12,322,40,103);
  for(let i=-49;i<=46;i+=19){
    rect(g,i<10?'#734760':'#452950',i,353,13,48);oval(g,'#75445a',i+6,355,6.5,12);
  }
  for(const y of [318,411])rect(g,'#ffda92',-61,y,122,9);
  rect(g,'#fff1d2',-37,262,74,57);poly(g,'#199896',-49,270,0,97,46,270);
  poly(g,'#18677a',0,97,46,270,9,270);oval(g,'#f7b624',0,99,10);
  for(const [x,y,r] of [[212,793,118],[90,828,59],[345,840,71]]){
    rect(g,'#ffe2ac',x-r,y,2*r,170);
    oval(g,'#62aea8',x,y,r,r*1.15);oval(g,'#b3dacc',x-r*.15,y,r*.58,r*1.14);
    rect(g,'#fff1cd',x-r-4,y,2*r+8,137);
    rect(g,c.ink,x-4,y-r*1.15-43,8,44);oval(g,c.ink,x,y-r*1.15-47,8);
    for(let j=-2;j<3;j++){const v=x+j*r*.37;rect(g,c.mid,v-7,y+37,14,60);oval(g,c.mid,v,y+38,7,10);}
  }
}
function clocktower(g,c){
  g.save();g.translate(-275,724);g.strokeStyle=c.mid;g.lineWidth=10;g.beginPath();g.arc(0,0,195,0,7);g.stroke();
  for(let i=0;i<28;i++){g.rotate(Math.PI/14);line(g,c.mid,2,0,0,195,0);oval(g,c.mid,200,0,10,7);}
  line(g,c.ink,11,-77,212,0,0,77,212);g.restore();
  for(let x=-148;x<=300;x+=38){rect(g,c.mid,x,790,34,152);poly(g,c.mid,x,790,x+17,718,x+34,790);}
  rect(g,'#d28c55',-74,363,148,600);rect(g,'#8e5660',31,365,45,590);
  for(let x=-68;x<74;x+=15)rect(g,c.ink,x,540,6,410);
  rect(g,c.ink,-76,384,152,146);
  for(let i=-1;i<=1;i++){rect(g,c.ink,i*66-7,297,14,105);poly(g,c.ink,i*66-11,310,i*66,252,i*66+11,310);}
  poly(g,'#325a6c',-73,356,0,138,73,356);poly(g,'#25375a',0,138,73,356,17,356);
  rect(g,c.ink,-36,217,72,24);line(g,c.ink,5,0,100,0,186);
  for(const y of [358,379,520,536,716])rect(g,'#ffce7e',-84,y,168,10);
  oval(g,'#e9984a',0,449,65);oval(g,'#fff7c0',0,449,58);
  for(let i=0;i<12;i++){
    g.save();g.translate(0,449);g.rotate(i*Math.PI/6);rect(g,c.ink,-3,42,6,10);g.restore();
  }
  line(g,c.ink,6,-29,430,0,449,19,413);
}
function tokyo(g,c){
  g.save();g.translate(-268,236);g.scale(.59,.72);
  for(let i=0;i<9;i++){
    let w=15+1.55*i*i,b=16+1.55*(i+1)**2;
    line(g,i%2?'#fff5b0':'#ff5168',12,-w,i*79,b,(i+1)*79,w,i*79,-b,(i+1)*79,-w,i*79);
    if(i===5||i===2)rect(g,'#fff2ad',-w-20,i*79,2*w+40,26);
  }
  rect(g,'#f75c79',-5,-125,10,150);oval(g,'#ffe392',0,-126,11);g.restore();
  line(g,c.ink,7,0,116,0,433);
  for(let j=0;j<8;j++)oval(g,'#ffda89',0,185+j*15,6+j*2,4);
  for(let i=4;i>=0;i--){
    const y=347+i*119,w=108+i*21;
    rect(g,'#c43e72',-w*.56,y,w*1.12,157);
    rect(g,c.ink,-w*.54,y+33,w*1.08,37);
    for(let x=14-w*.55;x<w*.55-7;x+=25)rect(g,'#ffdb86',x,y+46,13,24);
    const path=new Path2D();path.moveTo(0,y-76);path.quadraticCurveTo(-w*.8,y+7,-w,y-18);path.lineTo(-w+23,y+16);
    path.lineTo(w-23,y+16);path.lineTo(w,y-18);path.quadraticCurveTo(w*.8,y+7,0,y-76);
    g.fillStyle=c.ink;g.fill(path);g.lineWidth=5;g.strokeStyle='#ff9986';g.stroke(path);
    rect(g,'#ffad52',-w*.77,y+22,w*1.54,8);
  }
}
const landmarks=[eiffel,campanile,empire,tokyo,clocktower];
export function paintSky(city,w,h){
  const canvas=surface(w,h),g=canvas.getContext('2d',{alpha:false}),c=cities[city];
  const r=random(city+19),scale=h/1000,half=w/scale/2;
  g.translate(w/2,0);g.scale(scale,scale);
  rect(g,gradient(g,0,1000,c.sky),-half,0,2*half,1000);
  const x=-Math.min(half*.56,337),y=city===3?394:485;
  const glow=g.createRadialGradient(x,y,50,x,y,350);
  glow.addColorStop(0,c.sun+'ab');glow.addColorStop(1,c.sun+'00');
  oval(g,glow,x,y,350);oval(g,c.sun,x,y,city===3?79:98);
  if(city===3){
    for(let i=0;i<88;i++)oval(g,'#fffbe6',half*(r()*2-1),r()*665,1+r()*2);
    poly(g,'#86579a',-620,820,-30,398,33,398,640,820);
    poly(g,'#ffd3ec',-193,516,-30,398,33,398,189,506,75,470,98,506,6,467,-37,495,-51,470);
  }
  for(let i=0;i<17;i++)cloud(g,(r()*2-1)*half,210+r()*560,85+r()*197,city===3?'#ffabd636':'#fffbe89c');
  for(let k=0;k<2;k++){
    const color=k?c.far:c.mist;
    for(let i=-half;i<half;){
      const a=22+r()*77,b=90+r()*(city===2?260:147)+Math.abs(i/half)*85+(k?0:80);
      rect(g,color,i,1010-b,a,b);rect(g,color,i+9,999-b,a*.48,20);
      if(r()<.4)rect(g,color,i+14,958-b,3,68);
      i+=a-1;
    }
  }
  g.save();g.translate(Math.min(half*.25,169),35);g.scale(.88,.9);landmarks[city](g,c);g.restore();
  for(let i=-half;i<half;){
    const a=36+r()*89,b=66+r()*96+Math.min(100,Math.abs(i)*.12),top=1000-b;
    rect(g,c.mid,i,top,a,b+1);rect(g,'#ffffff38',i,top,a*.42,b+1);
    if(city===0||city===4)poly(g,c.ink,i-2,top,i+12,top-30,i+a-15,top-30,i+a+2,top);
    else rect(g,c.ink,i,top-8,a,10);
    for(let j=i+6;j<i+a-6;j+=16)for(let k=top+13;k<999;k+=26)
      rect(g,r()<.25?'#ffe196':c.ink,j,k,7,13);
    i+=a;
  }
  rect(g,gradient(g,688,320,['#ffdcc900',c.sky[2]+'99']),-half,688,half*2,315);
  return canvas;
}

// Reusable facades along the viaduct. They pass the player in depth order.
export function facade(city,variant){
  const c=cities[city],night=city===3,modern=night||city===2;
  const canvas=surface(224,460),g=canvas.getContext('2d'),r=random(city*5+variant+7);
  const wall=c.walls[variant%3];
  rect(g,wall,3,90,218,370);
  rect(g,'#27135625',151,90,70,370);
  for(let j=0;j<5;j++){
    const y=111+j*78;
    rect(g,c.roof,2,y+55,218,6);rect(g,night?'#ff72ca':'#ffebb1',1,y+51,220,4);
    for(let i=0;i<4;i++){
      const x=15+i*52;
      if(city===1)oval(g,c.ink,x+16,y+11,16,16);
      rect(g,c.ink,x,y+9,32,42);
      rect(g,(night||city===2)&&r()<.65?'#ffdb83':'#85c5cd',x+4,y+12,24,32);
      rect(g,c.ink,x+14,y+11,3,36);rect(g,c.ink,x+3,y+22,26,3);
      if(!modern){
        rect(g,c.roof,x-3,y+35,38,4);
        for(let l=0;l<=4;l++)rect(g,c.roof,x-2+l*9,y+36,2,15);
        if(r()<.37){oval(g,'#369888',x+13,y+31,16,8);oval(g,'#ff596b',x+8,y+30,5);}
      }
    }
  }
  if(modern){
    rect(g,c.roof,2,79,220,15);rect(g,c.mid,27,56,89,23);
    rect(g,c.ink,176,20,5,59);rect(g,'#ff8670',176,17,5,6);
    if(city===2){
      line(g,c.ink,6,90,88,103,54,130,54,143,88);
      rect(g,'#904457',86,19,63,46);poly(g,c.ink,79,20,117,0,158,20);
      rect(g,'#ffc075',88,35,60,4);
    }else{
      rect(g,'#ff6599',12,98,45,156);rect(g,'#3d285b',16,102,37,148);
      for(let j=0;j<3;j++){oval(g,'#ffe39b',34,130+j*45,15,19);rect(g,c.ink,25,109+j*45,18,4);}
      rect(g,'#56efff',162,85,54,6);
    }
  }else{
    const roof=city===1?'#cf5947':c.roof;
    poly(g,roof,0,88,25,20,192,20,224,88);
    poly(g,'#341d5a40',140,88,122,20,192,20,224,88);
    rect(g,c.ink,0,84,224,10);rect(g,'#fff0be',0,92,224,6);
    for(let x=18;x<213;x+=55){
      rect(g,'#ffe0ab',x,54,25,28);rect(g,c.ink,x+5,58,15,24);
      poly(g,c.ink,x-4,56,x+12,41,x+29,56);
    }
    rect(g,'#a0474c',145,4,26,41);rect(g,c.ink,140,1,34,7);
  }
  return canvas;
}
