// Painted scenery is built locally, in layers. One design unit is 1/1000
// of the distance from the top of the sky to the horizon.
// Palettes for the layered sky, from the zenith to the distant roofs.
const lights={
  day:['#478de6','#8fe4fd','#ffe2ae','#edb6aa','#b390ad','#897aa4','#504377'],
  lagoon:['#257ec4','#6fdbec','#fdf8ca','#e8baa2','#b88f8a','#ae6a66','#583765'],
  dusk:['#9559d4','#ff9285','#ffdc9b','#fca486','#bb6486','#734a85','#33295c'],
  night:['#262165','#704ad5','#fe86bc','#ed80bf','#a453ad','#573483','#292258'],
  rain:['#386da1','#6aaec5','#ffeaad','#dbada5','#9886a3','#63557a','#34355a'],
  spice:['#db6862','#ffb467','#ffedac','#f69f6b','#ce7061','#9d4e62','#5a3653'],
  sea:['#2473c9','#62caff','#fffbd6','#a8d7dc','#679dc0','#547bb1','#264776'],
  rose:['#5c62cb','#ef9fca','#ffe7ad','#e3b2b1','#b18da8','#726899','#3d346a'],
  blue:['#233578','#547ed7','#ffb38b','#c7819c','#65569c','#44377d','#21194c']
};
function city(name,style,light,facades,roof,road,landmark,leaf='#3aa780'){
  const [a,b,d,mist,far,mid,ink]=lights[light],night=light==='night'||light==='blue';
  return {name,style,sky:[a,b,d],sun:night?'#fff7ed':'#fff8cd',mist,far,mid,ink,
    night,roof,road,landmark,leaf,walls:facades.split(' ').map(hex=>'#'+hex),
    high:['glass','neon','loft','bay'].includes(style),palm:['riad','gulf','coast','tropic'].includes(style)};
}
// Read one column per lap. Starting in any city keeps the same country order.
const itinerary=[
  ['Francia',
    city('Parigi','mansard','day','ffe2ac f5b39a f7dec5 ffca90','#485088','#85859f',eiffel),
    city('Lione','mansard','rose','f3a55d e78d70 fce0a4 ffbe7f','#ad5647','#8f7796',fourviere,'#e27947')],
  ['Marocco',
    city('Marrakech','riad','spice','df8357 f6ab69 ce6045 fac597','#128074','#b5796e',koutoubia),
    city('Casablanca','riad','lagoon','fff7de f5dbbe fffff2 e8e6e2','#128b93','#858d9d',hassan)],
  ['Italia',
    city('Venezia','italy','lagoon','e78062 edb365 e5a099 fff0bb','#b24842','#af8d8c',campanile),
    city('Firenze','italy','day','fab877 e89e61 ffd18b e0876d','#ba513a','#997f82',duomo,'#578258')],
  ['Cina',
    city('Shanghai','glass','blue','37578c 6573af 5a4b95 a15688','#142859','#494674',pearl,'#218099'),
    city('Pechino','temple','spice','cb3937 f1b34c bb4737 f28b54','#1d6c77','#977b88',heaven)],
  ['Inghilterra',
    city('Londra','brick','rain','bc7061 f0c897 bc6461 dda484','#354062','#778895',clocktower,'#6da569'),
    city('Liverpool','brick','day','b54e3a be5f46 e9a574 cd7a5a','#325a74','#716f81',liver,'#ba8542')],
  ['Giappone',
    city('Tokyo','neon','night','84599b 494b87 bb699b 655894','#351b59','#4c4573',tokyo,'#17728b'),
    city('Kyoto','temple','rose','e6ae84 fde7bc c77252 f9c28d','#51456b','#83788b',pavilion,'#ff93b9')],
  ['Emirati Arabi Uniti',
    city('Dubai','gulf','dusk','a7cadb 859ec5 f2bd89 68b3cb','#23416a','#866f82',khalifa),
    city('Abu Dhabi','gulf','day','fff2d6 f2cd93 fffdee e8b878','#296681','#a39187',zayed)],
  ['Stati Uniti',
    city('New York','loft','dusk','b5635e d59369 ac6a72 e4a77b','#403061','#756883',empire,'#f5874c'),
    city('San Francisco','victorian','lagoon','98cfb9 e3a2ad ffd87d 88becf','#56527d','#797e9c',goldenGate)],
  ['Argentina',
    city('Buenos Aires','plaza','day','f4cf97 f6b899 f1eee5 e5a47a','#326f86','#7e809e',obelisco,'#a974d5'),
    city('Rosario','plaza','rose','f9e3b3 fac37b f99788 e3c9af','#397198','#897389',bandera,'#da9bf7')],
  ['Australia',
    city('Sydney','coast','sea','fff0c8 7ecfca f2a578 f6d370','#187ea6','#738598',opera),
    city('Melbourne','victorian','rain','c55843 e0a872 f9d081 b97758','#386972','#777994',flinders,'#cf7d37')],
  ['Grecia',
    city('Atene','island','sea','fff4d8 fffcf0 ffdfb1 f6ead2','#2a71c7','#9793a1',parthenon,'#689d62'),
    city('Salonicco','island','dusk','f5cc8e ffefcf fff7ea f39e7b','#306890','#9f7d8f',whiteTower,'#608c79')],
  ['Brasile',
    city('Rio de Janeiro','tropic','lagoon','ffcb4b f98061 80e2bc f9ac55','#297a8a','#808298',sugarloaf),
    city('Brasilia','bay','blue','7391ae 87a2df c580a2 977ead','#293b84','#565682',cathedral,'#30ae95')]
];
export const cities=[1,2].flatMap(lap=>itinerary.map(entry=>({...entry[lap],country:entry[0]})));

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
// Landmarks are painted once per district. Keep the characteristic silhouette
// near the centre, where it stays visible between buildings in portrait mode.
const ivory='#fff3d4',gold='#ffd272',jade='#168880',brick='#c24b3d';
function windows(g,color,x,y,cols,rows,dx,dy,w,h){
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    rect(g,color,x+i*dx,y+j*dy,w,h);
    oval(g,color,x+i*dx+w/2,y+j*dy,w/2,w/2);
  }
}
function dome(g,x,y,w,h,body,shade){
  oval(g,body,x,y,w,h);
  oval(g,shade,x+w*.35,y,w*.64,h*.94);
  oval(g,body,x-w*.15,y,w*.68,h);
  rect(g,body,x-w-6,y,2*w+12,h+80);
  rect(g,gold,x-w-8,y,2*w+16,10);
}
function dial(g,c,x,y,r){
  oval(g,c.ink,x,y,r+8);oval(g,ivory,x,y,r);
  line(g,c.ink,6,x-r*.6,y-r*.41,x,y,x+r*.23,y-r*.77);
}
function fourviere(g,c){
  rect(g,'#f5c99b',-178,521,356,411);
  poly(g,ivory,-180,522,0,391,180,522);
  for(const s of [-1,1]){
    const x=s*148;
    rect(g,ivory,x-47,352,94,550);rect(g,'#c98471',x+23,352,24,550);
    poly(g,'#407e7c',x-57,356,x,172,x+57,356);
    windows(g,c.ink,x-31,400,3,2,23,92,14,57);
    for(const y of [347,450,552,683])rect(g,gold,x-54,y,108,11);
    line(g,c.ink,5,x,145,x,194);
  }
  oval(g,c.ink,0,595,62);oval(g,gold,0,595,51);
  for(let i=0;i<8;i++)oval(g,c.ink,32*Math.sin(i*.785),595+32*Math.cos(i*.785),11);
  windows(g,c.ink,-72,730,3,1,55,0,36,118);
}
function minaret(g,c,modern){
  const stone=modern?'#ffe9c4':'#e89250',tile=modern?'#118c86':'#963823';
  rect(g,stone,-87,328,174,609);rect(g,modern?'#c29872':'#b8573d',38,320,49,621);
  rect(g,stone,-44,214,85,110);poly(g,tile,-54,225,0,148,54,225);
  line(g,c.ink,5,0,112,0,164);
  for(let i=0;i<3;i++)oval(g,gold,0,120+i*16,6+2*i);
  for(const y of [312,381,654]){
    rect(g,tile,-93,y,186,27);
    for(let i=-83;i<87;i+=17)poly(g,gold,i,y+3,i+7,y+13,i,y+23,i-7,y+13);
  }
  for(let i=-85;i<88;i+=26)rect(g,stone,i,285,17,28);
  windows(g,tile,-64,452,2,2,46,99,31,66);
  windows(g,c.ink,-56,454,2,2,46,99,14,64);
  if(modern){
    rect(g,'#fbdfbf',-321,702,242,208);
    poly(g,jade,-370,702,-248,561,-170,561,-67,702);
    windows(g,c.ink,-303,774,5,1,48,0,31,86);
  }
}
function koutoubia(g,c){minaret(g,c,false);}
function hassan(g,c){minaret(g,c,true);}
function duomo(g,c){
  rect(g,ivory,-185,567,370,353);
  rect(g,ivory,-26,211,52,111);
  poly(g,brick,-37,223,0,139,37,223);oval(g,gold,0,130,13);
  for(const s of [-1,1]){
    const path=new Path2D();
    path.moveTo(0,272);path.bezierCurveTo(89*s,330,167*s,382,189*s,566);
    path.lineTo(0,566);g.fillStyle=s===1?'#a23c34':'#ee633c';g.fill(path);
    for(const v of [.52,1]){
      g.save();g.scale(v,1);g.strokeStyle=ivory;g.lineWidth=11;g.stroke(path);g.restore();
    }
  }
  for(const y of [575,675,759])rect(g,jade,-202,y,404,17);
  for(let i=-3;i<=3;i++)oval(g,c.ink,i*51,630,17);
  windows(g,c.ink,-160,725,7,1,50,0,22,32);
}
function pearl(g,c){
  stepped(g,-196,822,137,503,c.mid,'#ffd3b3');
  for(const s of [-1,1])line(g,'#9cccf7',17,s*142,880,s*29,612,s*19,259);
  line(g,'#ffe9f4',8,0,79,0,815);
  for(const [y,r] of [[238,34],[348,85],[704,119]]){
    oval(g,'#ac316a',0,y,r);oval(g,'#ff6794',-r*.16,y-r*.17,r*.73);
    oval(g,'#ffe5f3',-r*.37,y-r*.45,r*.19);
    for(let i=-1;i<=1;i++)rect(g,i?c.ink:gold,-r-6,y+i*13,2*r+12,7);
  }
  oval(g,'#fff688',0,79,9);
}
function pagodaRoof(g,x,y,w,h,color){
  const path=new Path2D();
  path.moveTo(x,y-h);path.quadraticCurveTo(x-w*.73,y+7,x-w,y-24);
  path.lineTo(x-w+28,y+15);path.lineTo(x+w-28,y+15);path.lineTo(x+w,y-24);
  path.quadraticCurveTo(x+w*.73,y+7,x,y-h);
  g.fillStyle=color;g.fill(path);g.lineWidth=6;g.strokeStyle=gold;g.stroke(path);
}
function heaven(g,c){
  rect(g,ivory,-296,715,592,162);
  for(let i=2;i>=0;i--){
    const w=124+58*i,y=382+119*i;
    rect(g,brick,-w*.78,y,w*1.56,133);
    windows(g,c.ink,-w*.67,y+47,7,1,w*.213,0,w*.112,68);
    pagodaRoof(g,0,y,w,i?68:147,'#1869a0');
    rect(g,jade,-w*.84,y+19,w*1.68,23);
  }
  oval(g,gold,0,213,23);line(g,gold,7,0,167,0,211);
}
function liver(g,c){
  rect(g,ivory,-216,576,432,328);
  windows(g,c.ink,-196,645,10,5,41,61,19,37);
  for(const x of [-128,128]){
    rect(g,'#eed0a6',x-89,383,178,399);
    dome(g,x,390,75,106,'#5aa299','#286979');
    dial(g,c,x,486,62);
    windows(g,c.ink,x-74,615,4,2,41,94,19,55);
    line(g,c.ink,8,x,236,x,299);
    poly(g,c.ink,x-18,247,x-52,213,x-16,216,x-31,148,x+8,211,x+28,180,x+58,195,x+28,199,x+19,248);
  }
}
function pavilion(g,c){
  const x=-30;
  for(let i=2;i>=0;i--){
    const w=148+i*62,y=387+i*160;
    rect(g,'#e99824',x-w*.77,y,w*1.54,159);
    windows(g,c.ink,x-w*.68,y+42,8,1,w*.174,0,w*.125,78);
    rect(g,gold,x-w*.89,y+116,w*1.78,15);
    pagodaRoof(g,x,y,w,i?57:102,'#344166');
  }
  poly(g,gold,x-6,295,x-14,256,x-72,210,x,238,x+74,201,x+12,266,x+6,295);
}
function khalifa(g,c){
  rect(g,ivory,-3,67,6,320);
  for(let i=0;i<10;i++){
    const y=243+65*i,w=16+i*13;
    rect(g,'#426999',-w,y,w*2,940-y);
    rect(g,'#a1f0fa',-w,y,w*.75,940-y);
    for(let k=0;k<6;k++)rect(g,k===0?ivory:'#77bad8',-w,y+11*k,2*w,4);
  }
  stepped(g,220,851,155,395,c.mid,gold);
}
function zayed(g,c){
  for(const x of [-183,183]){
    rect(g,ivory,x-21,323,42,546);
    for(const y of [301,377,492])rect(g,gold,x-33,y,66,15);
    poly(g,ivory,x-21,302,x,184,x+21,302);oval(g,gold,x,185,12);
  }
  for(const x of [-208,208,0]){
    const y=x?692:554,r=x?86:135;
    line(g,gold,7,x,y-r*1.9,x,y);
    oval(g,gold,x,y-r*1.82,13);
    dome(g,x,y,r,r*1.48,'#fff8e4','#d4cacf');
    windows(g,'#84799a',x-r*.83,y+74,5,1,r*.35,0,r*.24,146);
  }
}
function goldenGate(g,c){
  const red='#c13b25',sun='#ff7e3c';
  for(const x of [-88,68]){
    rect(g,red,x-19,245,38,690);rect(g,sun,x-19,245,11,680);
    for(let i=0;i<=6;i++){
      const n=i/6,k=(i+1)/6,u=x<0?-1:1;
      const y=280+374*(2*n-n*n);
      line(g,red,9,x+u*n*410,y,x+u*k*410,280+374*(2*k-k*k));
      line(g,red,4,x+u*n*410,y,x+u*n*410,690);
    }
  }
  for(let i=0;i<5;i++)rect(g,red,-82,275+i*88,156,22);
  rect(g,red,-350,682,700,34);rect(g,sun,-350,680,700,6);
}
function flag(g,x,y){
  line(g,'#59476a',6,x,y,x,y+210);
  for(let i=0;i<3;i++)rect(g,i===1?ivory:'#61cef4',x,y+27*i,133,27);
  oval(g,'#ffaa30',x+65,y+40,11);
}
function obelisco(g,c){
  poly(g,ivory,-78,923,-46,231,0,141,46,231,78,923);
  poly(g,'#c2afad',0,141,46,231,78,923,19,923,10,231);
  rect(g,c.ink,-23,255,14,29);
  flag(g,-212,516);
}
function bandera(g,c){
  rect(g,'#dbb997',-108,342,216,593);
  rect(g,'#a07976',56,342,56,593);
  for(let x=-83;x<54;x+=31)rect(g,ivory,x,364,11,508);
  for(const y of [339,400,631])rect(g,ivory,-125,y,250,15);
  rect(g,c.ink,-38,445,48,136);oval(g,gold,-13,506,17);
  flag(g,-12,158);
}
function opera(g,c){
  rect(g,'#ae6944',-374,748,748,119);
  for(const [x,w,h] of [[-255,178,312],[-164,195,408],[-35,171,322],[237,-187,367],[284,-96,234]]){
    const sail=new Path2D();
    sail.moveTo(x,747-h);sail.quadraticCurveTo(x+w,788-h,x+w,745);
    sail.lineTo(x+w*.21,745);sail.quadraticCurveTo(x+w*.5,677,x,747-h);
    g.fillStyle=ivory;g.fill(sail);g.lineWidth=8;g.strokeStyle='#92b8cf';g.stroke(sail);
    poly(g,'#5077a0',x+w*.21,745,x+w*.78,652,x+w,745);
    line(g,'#f2cfa0',5,x+w*.78,652,x,747-h);
  }
}
function flinders(g,c){
  rect(g,'#ed9a2c',-242,552,484,326);
  dome(g,0,502,147,211,'#329485','#206f77');
  line(g,c.ink,7,0,179,0,294);oval(g,gold,0,277,19);
  rect(g,'#f6b54d',-153,517,306,373);
  windows(g,c.ink,-82,704,1,1,0,0,164,159);
  dial(g,c,0,549,51);
  for(let i=-3;i<=3;i++)oval(g,ivory,25*i,717,10);
}
function parthenon(g,c){
  poly(g,c.mid,-470,906,-214,654,187,639,415,903);
  rect(g,'#936153',-220,431,383,229);
  for(let i=0;i<8;i++){
    const x=-236+54*i;
    rect(g,ivory,x,407,31,265);rect(g,'#edb372',x+22,407,12,265);
    rect(g,ivory,x-7,436,47,19);
  }
  for(const y of [401,665])rect(g,'#ffd698',-265,y,463,28);
  poly(g,ivory,-277,403,-34,265,215,403);
  poly(g,'#de9065',-212,390,-34,290,153,390);
  rect(g,ivory,-279,701,489,17);
}
function whiteTower(g,c){
  rect(g,'#f6c991',-158,459,316,456);
  rect(g,'#be8269',58,455,96,427);
  rect(g,ivory,-91,301,182,155);
  for(const [y,w] of [[269,93],[421,171]]){
    rect(g,ivory,-w,y+29,2*w,33);
    for(let x=-w;x<w-10;x+=41)rect(g,ivory,x,y,23,40);
  }
  for(const y of [523,622,718]){
    windows(g,c.ink,-114,y,5,1,51,0,12,28);
    rect(g,'#deb283',-166,y+52,332,12);
  }
}
function sugarloaf(g,c){
  for(const [x,y,w] of [[172,588,264],[-60,279,179]]){
    oval(g,'#397b7a',x,919,w,934-y);
    oval(g,'#7fa587',x-w*.23,919,w*.72,925-y);
    for(let i=-2;i<=2;i++)line(g,'#51797c',8,x+i*26,y+43+11*i*i,x+i*56,859);
    oval(g,'#267160',x,y+10,60,21);
  }
  line(g,c.ink,5,-56,219,-56,292);
  line(g,c.ink,4,-56,221,411,579);
  line(g,c.ink,4,89,331,89,381);
  rect(g,'#f75239',49,369,82,61);rect(g,c.ink,58,381,64,28);
}
function cathedral(g,c){
  for(let i=-6;i<=6;i++){
    const a=i/6;
    g.beginPath();g.moveTo(-26+a*313,808);g.quadraticCurveTo(-26,504,-26+a*150,266);
    g.strokeStyle=i%2?'#fdf5db':'#9edcf3';g.lineWidth=18;g.stroke();
  }
  line(g,gold,9,-26,194,-26,368);line(g,gold,8,-61,241,9,241);
}

// The iron tower is on the road in the musical routes. Show the domes
// of Montmartre on the horizon instead of drawing a second tower.
function montmartre(g,c){
  const stone='#ffe6cb',roof='#74607f';
  oval(g,'#879997',0,919,395,241);
  for(const [x,y,r] of [[-127,635,49],[128,635,49],[0,495,82]]){
    rect(g,stone,x-r,y,2*r,845-y);
    rect(g,'#ca988c',x+r*.5,y,r*.54,845-y);
    oval(g,stone,x,y,r*1.03,r*1.53);
    poly(g,stone,x-r*.96,y-r*.55,x,y-r*1.88,x+r*.96,y-r*.55);
    line(g,roof,6,x,y-r*1.73,x,y-r*2.39);
    line(g,roof,6,x-13,y-r*2.18,x+13,y-r*2.18);
    rect(g,'#bb857d',x-r*1.09,y,r*2.18,13);
    for(const i of [-.6,0,.6]){
      oval(g,c.ink,x+r*i,y+45,7,13);
      rect(g,c.ink,x+r*i-7,y+45,14,47);
    }
  }
  rect(g,stone,-184,718,366,125);
  poly(g,'#ffe9d7',-149,739,0,622,149,739);
  oval(g,roof,0,706,21);
  for(const x of [-70,0,70])oval(g,c.ink,x,833,25,76);
}
// The passport needs its postcard immediately. A city still beyond the
// horizon can paint the same layers on separate frames, in the same order.
export function paintSky(city,w,h,near=false){
  const job=skyLayers(city,w,h,near);
  let frame=job.next();
  while(!frame.done)frame=job.next();
  return frame.value;
}
export function* skyLayers(city,w,h,near=false){
  const canvas=surface(w,h),g=canvas.getContext('2d',{alpha:false}),c=cities[city];
  const r=random(city+19),scale=h/1000,half=w/scale/2;
  g.translate(w/2,0);g.scale(scale,scale);
  rect(g,gradient(g,0,1000,c.sky),-half,0,2*half,1000);
  const x=-Math.min(half*.56,337),y=c.night?394:485;
  const glow=g.createRadialGradient(x,y,50,x,y,350);
  glow.addColorStop(0,c.sun+'ab');glow.addColorStop(1,c.sun+'00');
  oval(g,glow,x,y,350);oval(g,c.sun,x,y,c.night?79:98);
  yield;
  if(c.night){
    for(let i=0;i<88;i++)oval(g,'#fffbe6',half*(r()*2-1),r()*665,1+r()*2);
  }
  if(c.style==='neon'){
    poly(g,'#86579a',-620,820,-30,398,33,398,640,820);
    poly(g,'#ffd3ec',-193,516,-30,398,33,398,189,506,75,470,98,506,6,467,-37,495,-51,470);
  }
  for(let i=0;i<17;i++)cloud(g,(r()*2-1)*half,210+r()*560,85+r()*197,c.night?'#ffabd636':'#fffbe89c');
  yield;
  for(let k=0;k<2;k++){
    const color=k?c.far:c.mist;
    for(let i=-half;i<half;){
      const a=22+r()*77,b=90+r()*(c.high?260:147)+Math.abs(i/half)*85+(k?0:80);
      rect(g,color,i,1010-b,a,b);rect(g,color,i+9,999-b,a*.48,20);
      if(r()<.4)rect(g,color,i+14,958-b,3,68);
      i+=a-1;
    }
  }
  yield;
  g.save();g.translate(Math.min(half*.135,110),62);g.scale(.84,.9);(near&&city===0?montmartre:c.landmark)(g,c);g.restore();
  yield;
  for(let i=-half;i<half;){
    const a=36+r()*89,b=66+r()*96+Math.min(100,Math.abs(i)*.12),top=1000-b;
    rect(g,c.mid,i,top,a,b+1);rect(g,'#ffffff38',i,top,a*.42,b+1);
    if(c.style==='mansard'||c.style==='brick')poly(g,c.ink,i-2,top,i+12,top-30,i+a-15,top-30,i+a+2,top);
    else rect(g,c.ink,i,top-8,a,10);
    for(let j=i+6;j<i+a-6;j+=16)for(let k=top+13;k<999;k+=26)
      rect(g,r()<.25?'#ffe196':c.ink,j,k,7,13);
    i+=a;
  }
  rect(g,gradient(g,688,320,['#ffdcc900',c.sky[2]+'99']),-half,688,half*2,315);
  return canvas;
}
