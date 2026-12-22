// All geometry is in a 360 × 600 playfield. Scenes and repeated sprites
// are painted once at the current backing resolution, never fetched.
export const ink='#341254',gold='#ffbc21',milk='#fff8e4',purple='#7026cc';
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
// The same fraction is reached at the same milestone on every phone.
// Half the increase is reached at "half", then the rise becomes gentler.
export const ramp=(progress,half)=>progress/(progress+half);
export const mix=(a,b,t)=>a+(b-a)*t;
export const mod=(a,b)=>(a%b+b)%b;
export const pick=(s,n)=>Math.floor(s.rng()*n);
export function seeded(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
export function rect(c,x,y,w,h,fill,r=0,line='',lw=1){
  if(!r&&!line){c.fillStyle=fill;c.fillRect(x,y,w,h);return;}
  c.beginPath();
  r=Math.min(w/2,h/2,r);
  c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
  paint(c,fill,line,lw);
}
export function paint(c,fill,line,lw){
  if(fill){c.fillStyle=fill;c.fill();}
  if(line){c.lineWidth=lw;c.strokeStyle=line;c.stroke();}
}
export function poly(c,points,fill,line,lw=1){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();paint(c,fill,line,lw);
}
export function path(c,a,line,lw=1){
  c.beginPath();c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
  c.lineWidth=lw;c.strokeStyle=line;c.stroke();
}
export function oval(c,x,y,rx,ry,fill,line,lw=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);paint(c,fill,line,lw);
}
export function dot(c,x,y,r,...args){oval(c,x,y,r,r,...args);}
export function grad(c,top,bottom,...colors){
  const g=c.createLinearGradient(0,top,0,bottom);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
export function star(c,x,y,r,fill=gold,stroke=ink,width=1.5){
  const p=[];
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,d=r*(i%2 ? .54:1);
    p.push(x+Math.sin(a)*d,y-Math.cos(a)*d);
  }
  poly(c,p,fill,stroke,width);
}
const localizedLabels=new Map();
export function text(c,x,y,word,size=14,color=milk,outline=ink,lw=4){
  const lang=globalThis.GameI18n;
  if(lang&&lang.locale!=='it'&&/[a-zA-Z]/.test(word)){
    const key=lang.locale+' '+word;
    if(!localizedLabels.has(key)){
      if(localizedLabels.size>=64)localizedLabels.clear();
      localizedLabels.set(key,lang.t(word));
    }
    word=localizedLabels.get(key);
  }
  c.font='900 '+size+'px Nunito,system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
  if(outline){c.strokeStyle=outline;c.lineWidth=lw;c.strokeText(word,x,y);}
  c.fillStyle=color;c.fillText(word,x,y);
}
export function at(c,x,y,k,fn){
  c.save();c.translate(x,y);c.scale(k,k);fn(c);c.restore();
}
export function sheet(scale){
  const shared=new Map(),temporary=new WeakMap();
  // A revision lets frequently replaced images reuse one backing canvas.
  // Immutable images still take a single lookup and one draw per frame.
  let migrate=false,parent=null;
  const store=key=>typeof key==='object'?temporary:shared;
  function tileAt(ctx,key,x,y,w,h,fn,revision){
    const cache=store(key);
    let entry=cache.get(key);
    // Warm the components of a street or a roof before resampling the
    // composite. Otherwise the new surface bakes in low-resolution tiles.
    if(migrate&&entry?.parts&&entry.scale!==scale&&entry.revision===revision){
      for(const [k,part] of entry.parts){
        const child=store(k).get(k);
        if(child?.scale===scale||child?.revision!==part.revision)continue;
        tileAt(null,k,0,0,part.w,part.h,part.fn,part.revision);
        break;
      }
    }
    if(!entry||entry.revision!==revision||migrate&&entry.scale!==scale){
      // Always paint new content immediately. Re-rasterize at most one
      // unchanged texture per frame, even when tiles contain other tiles.
      migrate=false;
      const tile=entry?.tile||document.createElement('canvas');
      const width=Math.ceil(w*scale),height=Math.ceil(h*scale);
      if(tile.width!==width)tile.width=width;
      if(tile.height!==height)tile.height=height;
      const c=tile.getContext('2d');
      if(entry)c.clearRect(0,0,width,height);
      c.save();
      c.scale(width/w,height/h);
      entry={tile,revision,scale,parts:null};
      const outer=parent;parent=entry;
      try{c.lineJoin=c.lineCap='round';fn(c);}
      finally{parent=outer;c.restore();}
      cache.set(key,entry);
    }
    if(parent){
      (parent.parts??=new Map()).set(key,{w,h,fn,revision});
      // A new revision may have needed immediate drawing during a resize.
      if(entry.scale!==scale)parent.scale=null;
    }
    if(ctx)ctx.drawImage(entry.tile,x,y,w,h);
  }
  tileAt.frame=next=>{
    // On the resize frame reuse the old images. Keep a single canvas per
    // key and adapt visible ones first, without a queue or a second atlas.
    migrate=scale===next;
    scale=next;
  };
  return tileAt;
}
// A small, fixed set of symbols. The dark keyline and white rim work on
// snow as well as dark streets. Reuse a single bitmap per shape and scale.
export function badge(c,tile,x,y,mark,size=28){
  c.save();
  c.translate(x,y);
  c.scale(size/32,size/32);
  tile(c,'badge-'+mark,-16,-16,32,32,t=>{
    const night='#150e2c',white='#ffffff',yellow='#ffeb46';
    if(mark==='!'){
      const triangle=[16,3,30,28,2,28];
      poly(t,triangle,yellow,white,4);
      poly(t,triangle,null,night,2.4);
      path(t,[16,12,16,18],night,3.8);
      dot(t,16,23,1.9,night);
      return;
    }
    dot(t,16,16,14,night,white,2);
    if(mark==='check')path(t,[8,16,14,22,24,10],white,4);
    else if(mark==='='||mark==='+'){
      if(mark==='+')path(t,[16,8,16,24],white,3.5);
      const offset=mark==='='?4:0;
      path(t,[9,16-offset,23,16-offset],white,3.5);
      if(offset)path(t,[9,20,23,20],white,3.5);
    }else if(mark==='cross'){
      path(t,[10,10,22,22],yellow,4);
      path(t,[10,22,22,10],yellow,4);
    }else{
      const side=mark==='left'?-1:1;
      path(t,[16-5*side,22,16+6*side,11],yellow,3.7);
      path(t,[16-3*side,11,16+6*side,11,16+6*side,20],yellow,3.7);
    }
  });
  c.restore();
}
export function scene(s,rng){
  return Object.assign({pad:0,tail:0,rng,score:0,over:'',time:0,fx:[],tip:'',ttl:0,tone:0},s);
}
export function burst(s,x,y,color=gold,n=9,speed=120){
  if(s.reduced)return;
  if(s.low)n=Math.ceil(n*.55);
  for(let i=0;i<n&&s.fx.length<(s.low?18:38);i++){
    const a=Math.random()*6.28,v=(.45+Math.random())*speed;
    s.fx.push({x,y,vx:Math.sin(a)*v,vy:Math.cos(a)*v-50,life:.5,color:i%3?color:milk});
  }
}
export function reward(s,n,tip='',tone=1){
  if(n>0&&s.comboWindow){
    s.combo=s.time-s.lastPoint<=s.comboWindow?s.combo+1:1;
    s.lastPoint=s.time;
    s.multiplier=Math.min(3,1+Math.floor(s.combo/4));
    s.bestMultiplier=Math.max(s.bestMultiplier||1,s.multiplier);
    if(s.multiplier>1&&tip)tip=tip.replace('+'+n,'+'+n*s.multiplier);
    n*=s.multiplier;
  }
  s.score+=n;s.tone=tone;
  if(tip){s.tip=tip;s.ttl=.86;}
}
export function effects(s,d){
  if(s.ttl>0)s.ttl-=d;
  for(let i=s.fx.length-1;i>=0;i--){
    const f=s.fx[i];f.x+=f.vx*d;f.y+=f.vy*d;f.vy+=380*d;
    if((f.life-=d)<=0)s.fx.splice(i,1);
  }
}
export function confetti(c,s,still=false){
  if(!still)for(const p of s.fx){
    const r=p.life*9;
    poly(c,[p.x-r,p.y,p.x+r,p.y-r,p.x,p.y+r*1.6],p.color);
  }
  if(s.ttl>0){
    c.globalAlpha=clamp(s.ttl*5,0,1);
    text(c,180,still?110:105+s.ttl*13,s.tip,19,'#fff093',ink,5);c.globalAlpha=1;
  }
}
export function clouds(c,x,y,k){
  at(c,x,y,k,c=>{
    dot(c,0,0,19,'#fffafa');dot(c,22,6,13,'#fffafa');dot(c,-20,7,10,'#fffafa');
    rect(c,-38,7,82,12,'#fffafa',6);
  });
}
export function sky(c,theme='day'){
  const night=theme==='night',dusk=theme==='dusk';
  const rand=seeded(47);
  rect(c,0,0,360,600,grad(c,0,550,...(night?['#191255','#6938aa','#fe91b8','#ffcb95']:dusk?
    ['#674de0','#f19ede','#ffe09c','#fa9580']:['#40bbed','#99edff','#fff3c4','#ffcb82'])));
  if(night||dusk)for(let i=0;i<85;i++)dot(c,rand()*360,rand()*330,rand()*1.25,'#fff9ddce');
  for(const r of [77,58,44,37])dot(c,275,146,r,r===37?'#fff5b4':'#fff4c52a');
  c.globalAlpha=night ? .18:.6;
  clouds(c,33,150,1.3);clouds(c,171,214,.77);clouds(c,313,259,1);clouds(c,125,83,.53);c.globalAlpha=1;
  for(let layer=0;layer<3;layer++){
    const l=layer;
    const dark=night?['#8650b1','#512584','#281960'][l]:dusk?['#da83b0','#975499','#5e3286'][l]:['#83c8eb','#6499d3','#6165b2'][l];
    for(let x=-15;x<367;){
      const w=17+rand()*25,y=305+layer*81-rand()*91;
      rect(c,x,y,w,600-y,dark);rect(c,x,y,w*.31,600-y,'#ffffff20');
      if(rand()<.46){rect(c,x+w*.16,y-10,w*.66,11,dark);rect(c,x+w*.37,y-34,2,24,dark);}
      for(let k=x+5;k<x+w-4;k+=7)for(let z=y+9;z<570;z+=12)
        if(rand()<.5)rect(c,k,z,3,6,night||dusk?'#ffde94ad':'#fcffed75');
      x+=w+2;
    }
  }
  rect(c,0,518,360,82,grad(c,518,600,'#4e288800','#301058a6'));
}
export function balloon(c,x,y,k=1){
  at(c,x,y,k,c=>{
    path(c,[-12,6,-5,24,5,24,12,6],ink,1.6);
    rect(c,-6,21,12,8,'#d8833d',2,ink);
    oval(c,0,-4,17,20,'#fd5665',ink,1.6);
    oval(c,0,-4,10,20,'#ffdd61');oval(c,0,-4,4,20,'#fc695a');
    oval(c,-10,-12,2,5,'#fff9e6aa');
  });
}
export function robot(c,x,y,k=1,dir=1,step=0){
  c.save();c.translate(x,y);c.scale(k*dir,k);
  for(const i of [-1,1])rect(c,i*7-5,-9-Math.max(0,i*step),11,9,ink,4);
  rect(c,-11,-22,22,17,'#7f4fea',6,ink,2);
  rect(c,-15,-19,8,11,gold,4,ink,2);rect(c,10,-20-step,8,11,gold,4,ink,2);
  rect(c,-16,-41,33,24,milk,9,ink,2);
  rect(c,-10,-35,26,14,'#2d215e',6);
  for(const i of [-2,9])rect(c,i,-32,4,7,'#66ffeb',2);
  poly(c,[-18,-38,-2,-51,18,-39,15,-36,-2,-44,-15,-35],gold,ink,2);
  star(c,2,-14,5,gold,'');
  c.restore();
}
export function tree(c,x,y,k=1){
  at(c,x,y,k,c=>{
    oval(c,4,-1,14,5,'#34155940');
    rect(c,-3,-26,6,26,'#a15e4d',2,ink);
    dot(c,1,-29,14,'#22897e',ink,1.5);dot(c,-2,-33,12,'#59cb75');
    oval(c,-6,-37,5,3,'#c0f175');
  });
}
export const roofs=['#ef5559','#7041c3','#f48237','#19aeab','#4582e2','#f2559c'];
export function house(c,x,y,k=1,i=0,h=36){
  at(c,x,y,k,c=>{
    const col=roofs[i%roofs.length];
    oval(c,4,0,29,6,'#31124b42');
    rect(c,-20,-h,42,h,'#ffdfae',2,ink,1.6);
    rect(c,11,-h,10,h-1,'#da9a84');
    for(let v=-h+6;v<-10;v+=15)for(const u of [-15,-2,13]){
      rect(c,u,v,6,9,'#432977',1);rect(c,u,v,4,5,'#acf1fa',1);
      rect(c,u-1,v+8,8,2,'#fff3dc');
    }
    rect(c,-8,-14,9,14,'#714477',3,ink);
    rect(c,8,-h-14,6,13,col,1,ink,1.5);
    poly(c,[-26,-h+3,-8,-h-15,12,-h-15,26,-h+3],col,ink,2);
    poly(c,[-24,-h+3,-8,-h-14,8,-h+3],'#fff4ce',ink,1.5);
    dot(c,-8,-h-3,3,col,ink);
    path(c,[-25,-h+2,-8,-h-15,9,-h+2],col,4);
  });
}
export function jewel(c,x,y,k=1){
  at(c,x,y,k,c=>{
    dot(c,0,0,10,'#ff9b0a',ink,1.4);dot(c,0,-1.3,9,'#ffe05c','#fff0ad',1.5);
    star(c,0,-1.2,6,'#ed8304','');
  });
}
export function progress(c,x,y,w,f,color=gold){
  rect(c,x,y,w,11,'#3b145d',6,'#fff5ce',1.3);
  if(f>0)rect(c,x+2,y+2,Math.max(3,(w-4)*Math.min(1,f)),7,color,4);
}
