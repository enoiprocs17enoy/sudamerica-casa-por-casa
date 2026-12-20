import {surface,cities,paintSky,facade,rect,poly,oval,line,gradient} from './citta.js';
import {courier} from './corriere.js';
import {prop} from './pezzi.js';
import {LEG,FLIGHT} from './corsa.js';

const wrap=i=>(i+cities.length)%cities.length;
const perspective=z=>11/(11+z);
const min=Math.min,max=Math.max;

export class Scene {
  constructor(canvas){
    this.canvas=canvas;
    this.g=canvas.getContext('2d',{alpha:false});
    this.assets={};
    for(const kind of ['mail','pot','awning','left','right'])this.assets[kind]=prop(kind);
    this.particles=Array.from({length:28},()=>({life:0}));
    this.cursor=0;
    this.caches=new Map();
    this.quality=1;
    this.strides=[];
    this.idleJob=0;
    this.warm=0;
  }
  resize(){
    const a=this.canvas.clientWidth,b=this.canvas.clientHeight;
    if(!a||!b)return;
    const ratio=min(1.45*this.quality,devicePixelRatio||1,Math.sqrt(435000/(a*b))*this.quality);
    const w=Math.ceil(a*ratio),h=Math.ceil(b*ratio);
    if(w===this.w&&h===this.h)return;
    this.w=this.canvas.width=w;this.h=this.canvas.height=h;
    this.y=h*.398;
    this.foot=h*.773;
    this.pitch=min(w*.276,h*.194);
    for(const [i,data] of this.caches){
      if(Math.abs(data.sky.width/data.sky.height-(w+32)/this.y)>.12)this.caches.delete(i);
      else this.colors(data,i);
    }
  }
  colors(data,i){
    data.fog=gradient(this.g,this.y,this.y*.19,[cities[i].sky[2]+'cc',cities[i].sky[2]+'00']);
    data.road=gradient(this.g,this.y,this.h-this.y,cities[i].road);
  }
  cache(i){
    if(!this.caches.has(i)){
      if(this.caches.size>=3)this.caches.delete(this.caches.keys().next().value);
      this.caches.set(i,{
        sky:paintSky(i,this.w+32,Math.ceil(this.y)+1),
        walls:[0,1,2].map(n=>facade(i,n))
      });
      this.colors(this.caches.get(i),i);
    }
    return this.caches.get(i);
  }
  // Prepare the skyline before its first buildings enter the horizon.
  prepare(i){
    if(this.caches.has(i)||this.idleJob)return;
    const build=()=>{this.idleJob=0;this.cache(i);};
    this.idleJob=window.requestIdleCallback?requestIdleCallback(build,{timeout:900}):setTimeout(build,100);
  }
  dispose(){
    if(window.cancelIdleCallback)cancelIdleCallback(this.idleJob);
    else clearTimeout(this.idleJob);
    this.caches.clear();
    this.strides=[];
  }
  runner(g,r,clock,idle){
    if(idle&&this.warm<24)this.stride(this.warm++);
    if(idle||r.jump||r.duck||r.flight){
      courier(g,r,clock,idle);
      return;
    }
    // Twenty-four different poses are painted only on their first use.
    const n=Math.round(r.distance*1.93*12/Math.PI)%24;
    g.rotate(r.lean*.18);
    g.drawImage(this.stride(n),-66,-146,132,152);
  }
  stride(n){
    if(!this.strides[n]){
      const scale=min(2,Math.ceil(this.pitch/100)),sprite=surface(132*scale,152*scale);
      const ctx=sprite.getContext('2d'),phase=n*Math.PI/12;
      ctx.scale(scale,scale);ctx.translate(66,146);
      courier(ctx,{distance:phase/1.93,lean:0,duck:0,flight:0,height:0},phase*2/11,false);
      this.strides[n]=sprite;
    }
    return this.strides[n];
  }
  burst(r,fly){
    for(let i=0;i<(fly?24:9);i++){
      const a=i*2.4,p=this.particles[this.cursor++%this.particles.length];
      p.x=r.x*.91;p.y=-.72-r.height;
      p.dx=Math.sin(a)*(1+Math.random());p.dy=Math.cos(a)*1.8-1;
      p.start=r.clock;p.life=fly?.88:.5;
    }
  }
  draw(r,city,clock,idle=false){
    const {w,h,y,foot,pitch:p,g}=this;
    const leg=Math.floor(r.distance/LEG),index=wrap(city+leg);
    const t=r.distance%LEG,fade=max(0,(t-LEG+32)/32);
    if(t>65&&t<115)this.prepare(wrap(index+1));
    const a=this.cache(index),b=fade?this.cache(wrap(index+1)):a;
    const c=cities[index];
    const center=w/2,travel=foot-y;
    const cx=k=>center-r.x*.104*p*k;
    const cy=k=>y+travel*k;
    const left=Math.round(-16-r.x*7);
    rect(g,c.mid,0,y,w,h-y);
    g.drawImage(a.sky,left,0,w+32,Math.ceil(y)+1);
    if(fade){
      g.globalAlpha=fade;g.drawImage(b.sky,left,0,w+32,Math.ceil(y)+1);g.globalAlpha=1;
    }
    // A small flock in the sky moves independently of the player.
    for(let i=0;i<4;i++){
      const x=w*.25+Math.sin(clock*.25)*p*.42+i*p*.18,top=y*.61-Math.sin(i)*p*.09;
      const d=Math.sin(i+clock*5)*p*.018;
      line(g,c.ink,p*.012,x-p*.049,top-d,x,top+p*.02,x+p*.049,top-d);
    }
    const distance=r.distance;
    const row=Math.floor(distance/7);
    // A second row fills the wide view beyond the near facades.
    if(w>h*.88){
      for(let j=0;j<2;j++){
        for(let i=0;i<5;i++){
          const m=p*(.73+i*.1),x=(j?w-i*m*1.65:i*m*1.65)-m;
          g.drawImage(a.walls[(i+j)%3],x,y+m*(.35+.32*(i%3)),m*2,m*4.1);
        }
      }
    }
    for(let i=row+12;i>=row;i--){
      const z=7*i-distance,k=perspective(z),m=p*k;
      const block=wrap(city+Math.floor(i*7/LEG));
      // Choose the next district's buildings as they enter the distance.
      const walls=block===index?a.walls:this.cache(block).walls;
      g.globalAlpha=min(1,k*4,(84-z)/7);
      for(let j=0;j<2;j++){
        const s=j?-1:1,variant=(i+2*j)%3;
        const x=cx(k)+s*(1.72+(i%2)*.34)*m;
        if(x<0||x>w)continue;
        const top=cy(k)-(1.16+variant*.44)*m;
        g.drawImage(walls[variant],x-(j?2.45*m:0),top,2.45*m,5.1*m);
      }
    }
    g.globalAlpha=1;
    const end=(h-y)/travel+.03;
    const strip=(color,l,r,k1=0,k2=end)=>{
      const x=cx(k1),u=cx(k2),v=p*k1,q=p*k2;
      poly(g,color,x+l*v,cy(k1),x+r*v,cy(k1),u+r*q,cy(k2),u+l*q,cy(k2));
    };
    strip(a.road,-1.59,1.59);
    if(fade){g.globalAlpha=fade;strip(b.road,-1.59,1.59);g.globalAlpha=1;}
    strip('#ffefbb26',-.49,.49);
    for(const s of [-1,1]){
      strip('#622b6542',s*.49,s*.51);
      strip('#ffeabf8c',s*.51,s*.53);
      strip('#62235444',s*1.36,s*1.53);
      strip(c.ink,s*1.53,s*1.67);
      strip('#f88a3f',s*1.5,s*1.61);
      strip('#fff0ad',s*1.5,s*1.56);
    }
    for(let i=Math.ceil((distance-5)/2.8);i*2.8-distance<72;i++){
      const z=i*2.8-distance,k=perspective(z),u=perspective(z+1.24);
      const v=cy(k),m=p*k;
      rect(g,'#6d305920',cx(k)-m*1.5,v,m*3,m*.015);
      rect(g,'#fff0bb66',cx(k)-m*1.5,v+m*.015,m*3,m*.009);
      for(const s of [-1,1]){
        strip('#fff8d9',s*.479,s*.521,u,k);
        if(i%2)strip('#fffcdf',s*1.515,s*1.61,u,k);
        else if(v<h+m*.25){
          const x=cx(k)+1.62*s*m;
          rect(g,c.ink,x-m*.062,v-m*.21,m*.124,m*.25);
          rect(g,c.roof,x-m*.042,v-m*.19,m*.084,m*.19);
          rect(g,'#ffb62f',x-m*.078,v-m*.24,m*.156,m*.07);
          rect(g,'#fff1c1',x-m*.078,v-m*.24,m*.156,m*.026);
        }
      }
    }
    // A thin layer of haze softens the point where the lanes meet.
    rect(g,a.fog,0,y,w,y*.19);
    for(let i=r.items.length-1;i>=0;i--){
      const o=r.items[i],z=o.z-distance;
      if(z>74||z< -5||o.done&&o.kind==='mail')continue;
      const k=perspective(z),m=p*k,x=cx(k)+o.x*m,v=cy(k);
      const mail=o.kind==='mail';
      const img=this.assets[o.kind==='tower'?(o.dir>0?'right':'left'):o.kind];
      g.globalAlpha=min(1,(74-z)*.08,max(0,1+z*.26));
      oval(g,'#50154b44',x,v,m*(mail?.18:.48),m*(mail?.055:.13));
      const lift=mail?m*(.06*Math.sin(clock*4+o.z)+r.height*min(1,r.flight*3)):0;
      g.drawImage(img,x-.56*m,v-1.8*m-lift,1.12*m,1.8*m);
    }
    g.globalAlpha=1;
    const x=cx(1)+p*r.x;
    const hover=r.height+(r.flight?.033*Math.sin(clock*8):0);
    const v=foot-hover*p;
    oval(g,'#47205152',x,foot+p*.025,p*(.3-hover*.07),p*.092);
    if(r.flight>0){
      g.globalAlpha=min(1,r.flight*3,(FLIGHT-r.flight)*3);
      for(const s of [-1,1]){
        line(g,'#fff9d992',p*.024,x+s*p*.81,v-p*.26,x+s*p*1.48,h);
        for(let i=0;i<7;i++){
          const k=(i*.349+clock*1.25)%1;
          line(g,'#fff8df88',p*.015,center+s*p*(.94+k*1.23),y+travel*k,
            center+s*p*(1.04+k*1.23),y+travel*(k+.08));
        }
      }
      g.globalAlpha=1;
    }
    g.save();g.translate(x,v);
    g.scale(p*.0088,p*.0088);
    this.runner(g,r,clock,idle);
    g.restore();
    for(const part of this.particles){
      const dt=r.clock-part.start;
      if(!part.life||dt<0||dt>part.life)continue;
      const x=center+p*(part.x+dt*part.dx),y=foot+p*(part.y+dt*(part.dy+2*dt));
      const size=p*.058*(1-dt/part.life);
      poly(g,'#fffdd3',x,y-size*1.6,x+size*.3,y-size*.25,x+size,y,x+size*.3,y+size*.25,x,y+size*1.6,x-size*.3,y+size*.25,x-size,y,x-size*.3,y-size*.25);
    }
  }
}
