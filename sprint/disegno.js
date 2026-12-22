import {cities,skyLayers} from './citta.js?v=4';
import {Stage,pose,rgb} from './spazio.js?v=9';
import {streetLayers,LENGTH,LANE} from './strada.js?v=11';
import {props,express,track,ticket,railBolt,finishLine,wingStar,launchTiles,ribbonPanel,roofRing,twinStar,prizeStall,streetBell} from './pezzi.js?v=34';
import {monument,token,melodyPath,paradeDrum,doubleNote} from './musica.js?v=11';
import {Athlete} from './atleta.js?v=15';
import {LEG,CLIMB,EDGE,BOLT,rampHeight,isMusical} from './corsa.js?v=28';

const wrap=i=>(i+cities.length)%cities.length;
const metres=.78;
const gatewayStyle=index=>index%12===3||index%12===5?1:index%12===1||index%12===6?2:0;
const maxDepth=54;
// Only complete models become drawable. If a resize or restore brings a
// partly prepared resource into view, finish it synchronously before use.
function advance(job,split){
  let part=job.next();
  while(!split&&!part.done)part=job.next();
  return part.value;
}
function blockType(j,z,quality){
  return ((j%4)+4)%4+(z>(quality<.9?14:19)?4:0);
}
// Same horizontal projection as the vertex shader. Take the far edge
// of a group and allow the largest bend in either direction. A small
// margin keeps the test conservative even with float32 rounding.
function halfView(far,distance,tangent,bend){
  const turn=Math.max(0,far-4);
  return (far+distance)*tangent+turn*turn*Math.abs(bend)+.01;
}

// Keep the triangle order of overlapping houses and trees. A street
// still costs one draw even if the camera sees only a strip of road.
export function drawStreet(stage,block,z,eyeX,distance,tangent,bend){
  const model=pose(0,0,z);
  if(z>6){stage.draw(block,model);return;}
  const reach=halfView(z+4.72,distance,tangent,bend),cuts=block.cuts;
  const first=reach-eyeX<3.15?cuts.ground:0;
  let end=block.indices.length;
  if(halfView(z+cuts.rightDepth,distance,tangent,bend)+eyeX<2.1){
    // The right façade shares its range with the curb.
    if(reach+eyeX>=2.32)end=cuts.rightFurniture;
    else if(halfView(z+cuts.leftDepth,distance,tangent,bend)-eyeX>=2.1)end=cuts.rightHouse;
    else end=cuts.leftFurniture;
  }
  stage.draw(block,model,first,end);
}
function layer(canvas){
  const sky=document.createElement('canvas');
  sky.setAttribute('aria-hidden','true');
  canvas.before(sky);
  return sky;
}

export class Scene {
  constructor(canvas,lesson=false,style=0){
    this.lesson=lesson;
    this.canvas=canvas;
    this.stage=new Stage(canvas);
    this.sky=layer(canvas);
    this.ctx=this.sky.getContext('2d',{alpha:false});
    this.assets=props(this.stage,!!globalThis.Salone?.settings.contrast);
    this.token=null;
    this.cache=new Map();
    this.particles=Array.from({length:18},()=>({life:0}));
    const modest=navigator.hardwareConcurrency<=4||navigator.deviceMemory<=3||navigator.connection?.saveData;
    this.quality=globalThis.Salone?.settings.light ? .67:modest ? .83:1;
    // The static skyline keeps its device budget. A temporary drop in
    // WebGL resolution must not rebuild this city and the next one.
    this.skyQuality=this.quality;
    this.athlete=new Athlete(this.stage,this.quality<.9,style);
    this.reduced=globalThis.Salone?.settings.moves===false||matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.reset();
  }
  reset(distance=0){
    this.warmAfter=distance+6;
    this.startAfter=distance+.65;
    this.cursor=0;
    for(const p of this.particles)p.life=0;
  }
  resize(){
    const a=this.canvas.clientWidth,b=this.canvas.clientHeight;
    if(!a||!b)return;
    const base=Math.min(1.6,devicePixelRatio||1,Math.sqrt(470000/(a*b)));
    const ratio=base*this.quality,sky=base*this.skyQuality;
    this.size(Math.ceil(a*ratio),Math.ceil(b*ratio),Math.ceil(a*sky),Math.ceil(b*sky));
  }
  // Clip export sets both surfaces explicitly. A rotation or return from
  // a clip also invalidates any partially painted sky at the old aspect.
  size(w,h,skyW=w,skyH=h){
    if(w!==this.w)this.w=this.canvas.width=w;
    if(h!==this.h)this.h=this.canvas.height=h;
    if(this.sky.width===skyW&&this.skyH===skyH)return;
    this.skyH=skyH;
    this.sky.width=skyW;this.sky.height=Math.ceil(skyH*.55);
    this.sky.style.height='55%';
    this.lastSky=-1;
    for(const entry of this.cache.values()){
      entry.sky=entry.paris=entry.skyTask=entry.parisTask=null;
    }
  }
  district(index){
    if(!this.cache.has(index)){
      if(this.cache.size===3){
        const keys=this.cache.keys();
        let id=keys.next().value;
        // A saved run near an arch can span two other cities. Keep the
        // street currently on screen resident during preparation.
        if(id===this.visibleCity)id=keys.next().value;
        for(const mesh of this.cache.get(id).blocks)if(mesh)this.stage.drop(mesh);
        if(this.cache.get(id).gate)this.stage.drop(this.cache.get(id).gate);
        this.cache.delete(id);
      }
      this.cache.set(index,{blocks:[]});
    }
    return this.cache.get(index);
  }
  block(i,n,split=false){
    const d=this.district(i);
    if(d.blocks[n])return d.blocks[n];
    const tasks=d.streetTasks??=[];
    const job=tasks[n]??=streetLayers(i,n%4,n>=4);
    const mesh=advance(job,split);
    if(!mesh)return;
    tasks[n]=null;
    return d.blocks[n]=this.stage.add(mesh);
  }
  backdrop(i,near=false,split=false){
    const d=this.district(i),paris=near&&i===0;
    const key=paris?'paris':'sky',task=paris?'parisTask':'skyTask';
    if(d[key])return d[key];
    const job=d[task]??=skyLayers(i,this.sky.width,Math.ceil(this.skyH*.49),paris);
    const sky=advance(job,split);
    if(!sky)return;
    d[task]=null;
    return d[key]=sky;
  }
  // At most 22 small steps. Prepare only the skyline used by the
  // camera, followed by distant buildings and finally the near ones.
  warm(i,music=false,split=false){
    const d=this.district(i);
    const near=music&&i===0;
    if(!(near?d.paris:d.sky)){this.backdrop(i,near,split);return;}
    for(let j=0;j<8;j++){
      const n=(j+4)%8;
      if(!d.blocks[n]){this.block(i,n,split);return;}
    }
    if(music&&!d.gate)d.gate=this.stage.add(monument(i));
  }
  // The preview uses simplified façades beyond the nearest blocks. A
  // battery-saving or reduced-motion preview may never get another frame.
  // Complete the missing near blocks in travel order during the first
  // metres. Avoid building a second, unused skyline for the current city.
  prepareOpening(i,music){
    const d=this.district(i);
    for(let n=0;n<4;n++){
      if(!d.blocks[n]){this.block(i,n,true);return;}
    }
    if(!music)return;
    if(!d.gate){d.gate=this.stage.add(monument(i));return;}
    if(!this.token){this.token=this.stage.add(token());return;}
    if(!this.path)this.path=this.stage.add(melodyPath());
  }
  // Spread the visible part of a saved street across spare preview
  // frames. One resource per call. This never advances or trusts a
  // saved simulation and never schedules a frame on its own.
  prepareResume(record){
    if(!record||!Number.isInteger(record.city)||!cities[record.city]||
      !Number.isSafeInteger(record.distance)||record.distance<0)return;
    const {city,distance,course}=record;
    const index=wrap(city+Math.floor(distance/LEG));
    const music=isMusical(course);
    const d=this.district(index);
    const near=music&&index===0;
    if(!(near?d.paris:d.sky)){this.backdrop(index,music);return;}
    const road=distance*metres;
    for(let j=Math.floor(road/LENGTH);j*LENGTH-road<maxDepth+1;j++){
      const i=wrap(city+Math.floor(j*LENGTH/metres/LEG));
      const n=blockType(j,j*LENGTH-road,this.quality);
      if(!this.district(i).blocks[n]){this.block(i,n);return;}
    }
    if(music&&!d.gate){d.gate=this.stage.add(monument(index));return;}
    if(music&&!this.token){this.token=this.stage.add(token());return;}
    if(music&&!this.path){this.path=this.stage.add(melodyPath());return;}
    if(distance%LEG>145)this.warm(wrap(index+1),music);
  }
  // Shear the unit strip to meet the next pad. Raise the second
  // colour slightly so the two trails do not flicker at their ends.
  trail(from,to,depth,length,gold){
    const lane=pose(from,gold ? .01:0,depth-length);
    lane[8]=to-from;lane[10]=length;
    const g=this.stage;
    g.draw(gold?(this.chordPath??=g.add(melodyPath(true))):(this.path??=g.add(melodyPath())),lane);
  }
  music(r){
    const g=this.stage;
    for(const song of r.songs){
      const z=(song.at[1]-r.distance)*metres;
      if(z>maxDepth+12)break;
      if(z>1.45){
        const d=this.district(song.city);
        if(!d.gate)d.gate=g.add(monument(song.city));
        if(z<maxDepth)g.draw(d.gate,pose(0,0,z));
      }
      if(!this.token)this.token=g.add(token());
      for(let j=song.step;j<3;j++){
        const depth=(song.at[j]-r.distance)*metres;
        if(depth>maxDepth)break;
        const x=song.lanes[j]*LANE;
        if(depth<26||song.chord&&depth<36){
          const from=j?song.lanes[j-1]*LANE:x;
          const length=j?(song.at[j]-song.at[j-1])*metres:5.6;
          // Show both ways back to the middle until the second beat.
          // Afterwards keep the player's side, even on a missed slide.
          const back=j===2&&song.chord;
          const gold=back&&(song.played||song.missedChord);
          if(!gold)this.trail(from,x,depth,length,false);
          if(back&&(song.step<2||gold))this.trail(song.chord*LANE,x,depth,length,true);
          if(j===1&&song.chord){
            const other=song.chord*LANE;
            this.trail(from,other,depth,length,true);
            g.draw(this.doubleNote??=g.add(doubleNote()),pose(other,.69,depth));
          }
        }
        const offer=j===2&&song===r.songs[0]&&r.bisOffer;
        g.draw(offer?(this.bisToken??=g.add(token(true))):this.token,pose(x,.967,depth));
      }
    }
    const age=r.clock-r.saving;
    if(!this.reduced&&age>=0&&age<.4){
      const center=r.x*LANE,t=age/.4;
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,b=.56+t*1.14;
        g.draw(this.assets.spark,pose(center+Math.cos(a)*b,r.elevation+.97+Math.sin(a)*b+t*(1-t),-.6,0,0,t*6));
      }
    }
  }
  // The wardrobe borrows the running canvas, even on a phone that can
  // only sustain one WebGL context. begin() restores the full viewport.
  model(rect,yaw){
    const g=this.stage;
    if(g.gl.isContextLost()||!rect.height)return;
    const frame=this.canvas.getBoundingClientRect(),rx=this.w/frame.width,ry=this.h/frame.height;
    const w=rect.width*rx,h=rect.height*ry;
    const zoom=Math.min(h/2.39,w/1.82);
    g.begin(w,h,zoom*6,.5,0,1.145,6,0,rgb('#ffe0bb'));
    g.gl.viewport((rect.left-frame.left)*rx,(frame.bottom-rect.bottom)*ry,w,h);
    const pivot=pose(0,0,0,0,yaw);
    this.athlete.draw({stride:0,slide:0,motion:0,height:0,x:0,lean:0,distance:0},.68,true,pivot);
  }
  dispose(){
    this.cache.clear();
    this.stage.destroy();
    this.sky.width=this.sky.height=0;
  }
  burst(r){
    if(this.reduced)return;
    for(let i=0;i<8;i+=this.quality<.8?4:this.quality<.9?2:1){
      const p=this.particles[this.cursor++%this.particles.length],a=i*Math.PI*.25;
      p.x=r.x*LANE;p.y=.88+r.height+r.elevation;
      p.dx=Math.sin(a)*1.98;p.dy=Math.cos(a)*2.1+1.5;
      p.start=r.clock;p.life=.37;
    }
  }
  draw(r,city,clock,idle){
    const {w,h,stage:g}=this;
    if(!w||!h||g.gl.isContextLost())return;
    const index=wrap(city+r.leg),next=wrap(index+1);
    this.visibleCity=index;
    const progress=r.distance%LEG,fade=Math.max(0,1-(LEG-progress)/30);
    const sky=this.backdrop(index,r.music);
    if(this.lastSky!==sky||fade||this.faded){
      this.ctx.fillStyle=cities[index].sky[2];this.ctx.fillRect(0,0,this.sky.width,this.sky.height);
      this.ctx.drawImage(sky,0,0);
      if(fade){
        this.ctx.globalAlpha=fade;
        this.ctx.drawImage(this.backdrop(next,r.music),0,0);
        this.ctx.globalAlpha=1;
      }
      this.lastSky=sky;this.faded=fade>0;
    }
    if(!idle&&progress>27&&r.distance>=this.warmAfter){
      this.warm(next,r.music,true);
      this.warmAfter=r.distance+3;
    }else if(idle?this.lastWarmCity===index:r.distance<27&&r.distance>=this.startAfter){
      this.prepareOpening(index,r.music);
      this.startAfter=r.distance+.65;
    }
    this.lastWarmCity=index;
    const pitch=this.lesson?Math.min(.24*w,.134*h):Math.min(.198*w,.109*h);
    const f=h*(this.lesson ? .54:.682);
    const eyeX=r.follow*LANE*.44;
    const bob=this.reduced?0:Math.sin(r.stride*2)*.012*r.motion;
    // Smooth, bounded bends keep all three lanes visible at the next obstacle.
    const slope=this.reduced?0:Math.sin(r.distance/38+city*.5);
    const bend=(this.reduced ? .001:.0048)*Math.sin(r.distance/29+city*.72);
    const lift=this.reduced?0:r.elevation*.020;
    const horizon=(this.lesson ? .342:.422)+.013*slope-lift;
    const eyeY=h*((this.lesson ? .85:.773)-horizon)/pitch+bob+r.height*.12+r.elevation*1.03;
    const distance=f/pitch,tangent=w/(2*f);
    g.begin(w,h,f,horizon,eyeX,eyeY,distance,bend,rgb(cities[index].sky[2]),.00138*slope);
    const travel=r.distance*metres;
    const groundNear=(eyeY-r.elevation*1.03)*f/(h*(1-horizon))-f/pitch;
    const first=Math.floor((travel+groundNear+LENGTH*.5-.25)/LENGTH);
    for(let j=first;j*LENGTH-travel<maxDepth;j++){
      const z=j*LENGTH-travel;
      const i=wrap(city+Math.max(0,Math.floor(j*LENGTH/metres/LEG)));
      const n=blockType(j,z,this.quality);
      drawStreet(g,this.block(i,n),z,eyeX,distance,tangent,bend);
      if(!r.course)continue;
      if(r.music&&r.songs.some(song=>Math.abs(j*LENGTH/metres-song.at[1])<7))continue;
      if(j%4===2&&z>-.5&&z<32&&!r.bridges.some(b=>j*LENGTH/metres>b.z-4&&j*LENGTH/metres<b.z+(EDGE+8)*b.size))g.draw(this.assets.flags,pose(0,0,z,0,0,this.reduced?0:Math.sin(clock*1.6+j)*.02));
      // Spectators stay on the pavement and away from tree boxes and lamps.
      if(z> -4&&z<(this.quality<.8?10:17)){
        const sign=j%2===0?1:-1;
        // Include outstretched arms, the sway and the ground shadow.
        if(halfView(z+2,distance,tangent,bend)+sign*eyeX<2.45)continue;
        const sway=this.reduced?0:Math.sin(clock*5.7+j)*.046;
        g.draw(this.assets.fans[j&1],pose(sign*3.13,.162,z+1.24,0,-sign*.88,sway));
      }
    }
    const a=this.assets;
    if(r.launch&&r.distance<r.launch.z+6){
      const road=a.launchTiles??=g.add(launchTiles(!!globalThis.Salone?.settings.contrast));
      g.draw(road,pose(r.launch.x*LANE,0,r.launch.z*metres-travel));
    }
    if(r.music)this.music(r);
    const gateZ=(LEG-progress)*metres;
    if(gateZ<maxDepth&&gateZ>1.3){
      const shape=gatewayStyle(next);
      const portal=pose(0,0,gateZ);
      g.draw(a.gates[shape],portal);
      if(r.cleanSweep)g.draw(a.crown,portal);
    }
    // Shared across all cities. Prepare at most one new shape per frame
    // before the first track comes into view. Restores can start mid-bridge.
    if(r.rails&&r.bridges.length){
      if(!a.express)a.express=g.add(express(!!globalThis.Salone?.settings.contrast));
      else if(!a.track)a.track=g.add(track());
      else if(!a.ticket)a.ticket=g.add(ticket());
    }
    for(const b of r.bridges){
      const base=(b.z-r.distance)*metres;
      if(base>maxDepth)break;
      const scale=metres*b.size,entry=base+CLIMB*scale,exit=base+EDGE*scale;
      const stretch=pose(0,0,base);
      stretch[10]=scale;
      if(entry> -5){
        const ramp=pose(b.side*LANE,0,base);
        ramp[10]=scale;
        g.draw(a.ramp,ramp);
      }
      g.draw(a.lower,stretch);
      if(r.rails&&!b.up){
        const lane=pose(-b.side*LANE,0,base);
        lane[0]=b.side;lane[10]=scale;
        g.draw(a.track??=g.add(track()),lane);
        if(r.lightning&&b.up===false){
          const t=-base/scale;
          // The bolt is a choice only while both tickets are still in reach.
          // Keep the trolley visible through the open frame.
          const reachable=b.tickets===2?r.lane===-b.side:t<(b.tickets?18:15)+.65/b.size;
          if(t>=3&&t<BOLT&&reachable){
            const height=1.36+(this.reduced?0:.055*Math.sin(clock*6));
            const sign=pose(-b.side*LANE,height,base+BOLT*scale);
            g.draw(a.bolt??=g.add(railBolt(!!globalThis.Salone?.settings.contrast)),sign);
          }
        }
      }
      const upper=a.upper[gatewayStyle(city+Math.floor(b.z/LEG))];
      let lip=entry;
      if(b.up!==false)g.draw(upper,stretch);
      else if(exit>3){
        // Slide the near cutaway with the camera. The roof stays visible
        // ahead on the lower path without concealing the avatar.
        // On the tram route, open the cutaway ahead of the runner so
        // the streetcar is visible before committing to either star.
        const open=r.rails?Math.min(1,Math.max(0,(-base/scale-2)/8)):0;
        lip=Math.max(entry+open*(exit-entry),3);
        const length=(exit-lip)/(EDGE-CLIMB);
        const cover=pose(0,0,lip-CLIMB*length);
        cover[10]=length;
        if(length>0)g.draw(upper,cover);
      }
      if(lip>-.46&&lip<exit-.28)g.draw(a.rim,pose(0,0,lip));
      if(exit>-.46)g.draw(a.rim,pose(0,0,exit));
    }
    if(r.target){
      // A tie is not a win. The first whole metre above the mark is
      // the line, regardless of whether a shortcut carried us over it.
      const line=r.target+1,z=(line-r.distance)*metres;
      if(z>=-3&&z<36){
        const b=r.bridges[0],t=b?(line-b.z)/b.size:-1;
        const roof=b&&b.up!==false&&t>=CLIMB&&t<=EDGE;
        const bridge=t>=0&&t<=EDGE;
        g.draw(a.finish??=g.add(finishLine()),pose(0,(roof?rampHeight(t):0)+(bridge ? .04:0),z));
        if(bridge&&t<CLIMB&&b.up!==false){
          // The ramp occupies just one lane. Shear the small chequered
          // strip to follow the incline, keeping the roadside poles upright.
          const strip=pose(b.side*LANE,rampHeight(t)+.076,z);
          strip[9]=(rampHeight(t+.45)-rampHeight(t-.45))/.9;
          strip[10]=b.size*metres;
          g.draw(a.slopeFinish??=g.add(finishLine(true)),strip);
        }
      }
    }
    g.draw(a.shadow,pose(r.x*LANE,.057+(r.drop?0:r.elevation),-.036,-Math.atan(r.slope)));
    if(r.magnet>0){
      const orbit=pose(r.x*LANE,.109+r.elevation+r.height*.66,-.036,-Math.atan(r.slope),this.reduced||r.slope?0:r.clock*2.7);
      g.draw(a.halo,orbit);
      if(!this.reduced&&r.magnet+r.pulse>=1-.00001&&r.pulse>.38){
        const t=(r.pulse-.38)/.62,u=t*t*(3-2*t);
        const x=(1-u)*(r.bonus%2?-2.29:2.29)+u*r.x*LANE;
        const y=r.elevation+1.24+r.height*u+.68*Math.sin(t*Math.PI);
        const bonus=pose(x,y,3.8*(1-t),0,.38*Math.sin(t*Math.PI),t*2.5);
        const scale=.81*Math.min(1,t*6);
        for(let i=0;i<11;i++)bonus[i]*=scale;
        g.draw(a.star,bonus);
      }
    }
    const age=r.clock-r.wingAt;
    if(!this.reduced&&age>=0&&age<.52){
      // Five small stars fan out and shrink. Never cover the lane ahead.
      const t=age/.52,scale=.51*(1-t*t);
      for(let j=-2;j<=2;j++){
        const spread=j*(.16+t*.57);
        const y=r.elevation+.42+r.height+t*(2.25-Math.abs(j)*.42)-t*t*1.6;
        const m=pose(r.x*LANE+spread,y,-.55-.9*t,0,0,t*3.2);
        for(let i=0;i<11;i++)m[i]*=scale;
        g.draw(a.star,m);
      }
    }
    if(r.bells){
      const bell=r.bells[0],elapsed=r.clock-r.bellAt;
      const struck=!this.reduced&&elapsed>=0&&elapsed<.32;
      // Only the nearest bell can be reached. A hit makes it swing up
      // and fade in size behind the runner. The next lane stays visible.
      if(struck||bell&&(bell.z-r.distance)/r.speed<1.46){
        const t=struck?elapsed/.32:0;
        const x=struck?r.bellLane:bell.x,z=struck?-elapsed*3:(bell.z-r.distance)*metres;
        const swing=this.reduced?0:struck?.64*Math.sin(t*7):.065*Math.sin(clock*4.5);
        const m=pose(x*LANE,3.62+.9*(1-(1-t)**3),z,0,0,swing);
        const scale=.86*(1-t);
        for(let k=0;k<11;k++)m[k]*=scale;
        g.draw(a.bell??=g.add(streetBell(!!globalThis.Salone?.settings.contrast)),m);
      }
    }
    if(r.ghost){
      for(let j=1;j<=3;j++){
        const i=Math.floor(r.distance/6)+j;
        if(r.ghost[i]===undefined)break;
        const x=(r.ghost[i]/12-1)*LANE,z=(i*6-r.distance)*metres;
        if(z<=1)continue;
        // Ghosts store one lane sample every six metres. The ramp is
        // longer than that sample interval, so we can recover its level
        // without changing the links or sending more data to a friend.
        const b=r.bridges[0],t=b?(i*6-b.z)/b.size:-1;
        if(t<0||t>EDGE){g.draw(a.trace,pose(x,0,z));continue;}
        const up=(r.ghost[Math.ceil(b.z/6)]/12-1)*b.side>.48;
        if(b.up!==null&&b.up!==up)continue;
        const y=up?rampHeight(t):0;
        const grade=up?(rampHeight(t+.1)-rampHeight(t-.1))/(.2*b.size*metres):0;
        g.draw(a.trace,pose(x,y+.046,z,-Math.atan(grade)));
      }
    }
    this.athlete.draw(r,clock,this.reduced);
    // At distance, show the entrance of each trail and its prize. The
    // intervening stars come into view well before the swipe, even at speed.
    const light=this.quality<.8;
    const detail=Math.max(light?15:this.quality<.9?20:28,r.speed*metres*1.04);
    let bisRows=r.bisLeft,lastRow=-1;
    for(const o of r.items){
      const z=(o.z-r.distance)*metres;
      if(z>(this.lesson?21:maxDepth-1))break; // Items are ordered by distance.
      if(o.broken||z< -2.35||o.done&&o.kind==='star')continue;
      if((o.kind==='awning'||o.ribbon)&&z<-.45)continue;
      const x=o.x*LANE;
      if(o.bridge&&o.level!==undefined&&o.bridge.up!==null&&o.bridge.up!==o.level)continue;
      const y=o.level?rampHeight((o.z-o.bridge.z)/o.bridge.size):0;
      if(o.kind==='star'){
        // Two lanes at the same distance are one reward. Limit the
        // preview to the rows still eligible for consecutive pickups.
        const twin=bisRows>0||lastRow===o.z;
        if(twin&&lastRow!==o.z){lastRow=o.z;bisRows--;}
        if(r.hoops&&o.bridge?.up&&(o.ring||o.gem&&o.bridge.hitRing)){
          // Perform no extra draw on the street. Both gates share a mesh
          // and remain at their actual contacts, even with a magnet.
          const h=o.low ? .52:1;
          const ring=pose(x,y+(o.rise?1.96:h+.035),z);
          ring[5]=h;
          g.draw(a.hoop??=g.add(roofRing(!!globalThis.Salone?.settings.contrast)),ring);
        }
        const entrance=o.option&&!o.rise&&!o.low;
        if(r.course&&z>detail&&!o.route&&!o.gem&&!entrance)continue;
        if(o.bridge&&z>detail&&!o.gem&&o.z>o.bridge.z+2*o.bridge.size)continue;
        if(r.travel&&o.gem&&!o.bridge){
          // This is the actual prize. It stays above its own obstacle,
          // then descends on the far side instead of showing a second gem.
          const t=Math.max(0,Math.min(1,(z-.46)/1.82));
          const u=t*t*(3-2*t);
          const height=o.low ? .54:1.28;
          g.draw(a.marker,pose(x,height+(3.05-height)*u,z-1.73*t));
          continue;
        }
        if(o.wing){
          const up=o.wing==='up',key=up?'highStar':'lowStar';
          const motion=this.reduced?0:Math.sin(clock*5.2);
          // Hold the low prize above the runner's silhouette until the
          // swipe window, then settle to the slide at the pickup line.
          const remaining=(o.z-.6-r.distance)/r.speed;
          const again=o.bridge?.passedWings;
          const t=Math.max(0,Math.min(1,again&&!up?(remaining-.01)/.18:(remaining-.05)/.43));
          const level=y+(up?2.12:.535)+(up ? .24:again?1.39*(1-r.slide):.93)*t*t*(3-2*t);
          // On the second chance the wings open on the existing star.
          // Keep the pickup in its lane and avoid a second mesh.
          const prize=pose(x,level+motion*.045,z,0,0,motion*.055);
          if(again&&!this.reduced&&remaining>.2){
            const scale=1-.32*Math.min(1,(remaining-.2)*5);
            for(let i=0;i<11;i++)prize[i]*=scale;
          }
          g.draw(a[key]??=g.add(wingStar(up,!!globalThis.Salone?.settings.contrast)),prize);
          continue;
        }
        const t=clock*3.1+o.z;
        if(!r.travel&&(o.shortcut||entrance)&&z<detail&&!o.bridge)g.draw(a.trace,pose(x,0,z));
        const prize=o.gem&&o.level;
        const level=y+(prize&&o.rise?1.96:o.rise?1.29:o.low ? .53:.9);
        // Keep both paths visible until the choice. Only unclaimed
        // ordinary stars on the selected level move towards the runner.
        let u=0;
        if(!this.reduced&&r.magnet&&z>0&&z<10&&r.pulls(o)){
          const range=Math.max(3.9,r.speed*.29);
          u=Math.max(0,Math.min(1,(range-z)/(range-.49)));
          u=u*u*(3-2*u);
        }
        const arc=u*(1-u),lateral=x+(r.x*LANE-x)*u;
        const high=level+(.95+r.height+r.elevation-level)*u+arc*1.65;
        const item=pose(lateral,high+.095*Math.sin(t),z,0,.62*Math.sin(t*1.04),Math.cos(t)*.12+u*1.8);
        if(prize||r.travel&&o.gem)for(let k=0;k<11;k++)item[k]*=1.27;
        g.draw(o.ticket?(a.ticket??=g.add(ticket())):o.gem?a.gem:twin?(a.twin??=g.add(twinStar())):a.star,item);
        if(!light&&z<(this.quality<.9?6:11))g.draw(a.spark,pose(lateral+.288,high+.208+.09*Math.sin(t),z-.11,0,0,clock*2));
      }else{
        if(o.market&&o.market.x===o.x){
          const key=o.market.slide?'prizeTent':'prizeCart';
          g.draw(a[key]??=g.add(prizeStall(o.market.slide,!!globalThis.Salone?.settings.contrast)),pose(x,0,z));
          continue;
        }
        if(o.ribbon){
          const panel=pose(x,0,z);
          if(!this.reduced&&z<2.1&&Math.abs(o.x-r.x)<.75){
            // The pennants fold away from the runner on approach. At
            // contact the actual jump / slide still decides the result.
            const t=Math.max(0,Math.min(1,1-z/2.1));
            const away=r.duck>0 ? .47:r.jump>0?-.54:0;
            panel[5]+=away*t*t*(3-2*t);
          }
          g.draw(a.ribbon??=g.add(ribbonPanel(!!globalThis.Salone?.settings.contrast)),panel);
          continue;
        }
        if(o.drum){
          const drum=pose(x,0,z);
          const age=r.clock-o.beatAt;
          const kick=!this.reduced&&age>=0&&age<.22?Math.sin(age*Math.PI/.22):0;
          drum[0]=o.dir*(1+.035*kick);
          drum[5]=1-.06*kick;
          g.draw(a.drum??=g.add(paradeDrum(!!globalThis.Salone?.settings.contrast)),drum);
          continue;
        }
        if(o.tram){
          // Approach slightly faster than the street. At z=0 the front
          // reaches the player on exactly the simulated collision tick.
          const tram=pose(x,0,this.reduced?z:z*1.18);
          if(o.underpass){
            tram[0]=o.dir*.83;
            g.draw(a.express,tram);
          }else g.draw(a.trams[o.dir>0?1:0],tram);
          continue;
        }
        const district=wrap(city+Math.floor(o.z/LEG))%12;
        const shape=o.kind==='barrier'?(o.dir>0?a.right:a.left):
          o.kind==='awning'&&(district===3||district===5)?a.lantern:
          o.festival?(o.kind==='pot'?a.market:a.festival):a[o.kind];
        g.draw(shape,pose(x,y,z));
        const marked=o.crystalLane&&z>.25&&z<Math.max(14,r.speed*metres*1.12);
        if(marked)g.draw(a.fork,pose(x,0,z));
        if((marked||o.level||o.firstJump&&z<14)&&o.kind==='pot'&&z>.25)g.draw(a.jumpSign,pose(x,y,z));
      }
    }
    for(const p of this.particles){
      if(!p.life)continue;
      const dt=r.clock-p.start;
      if(dt>p.life){p.life=0;continue;}
      g.draw(a.spark,pose(p.x+p.dx*dt,p.y+dt*(p.dy-3*dt),-.24,0,dt*4,dt*9));
    }
  }
}
