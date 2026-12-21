// Distances are in metres, lateral positions in lanes. The renderer never
// determines the outcome of a collision.
export const LEG=230, JUMP=.84, DUCK=.78;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const cues=['left','up','down'];
// Only the leg of this run matters, even when starting midway through the route.
// Strong first steps, then successively smaller increases towards 34 m/s.
export function speedForLeg(leg){
  return leg<=5?10+2*leg:20+14*(leg-5)/(leg+9);
}

export class Run {
  constructor(learn=false,random=Math.random,course=''){
    this.course=course;
    this.chain=this.longest=0;this.multiplier=1;
    this.random=random;
    this.learn=learn;
    this.distance=this.clock=this.x=this.lane=this.jump=this.duck=this.lean=this.follow=this.stride=this.settle=0;
    this.leg=0;
    this.speed=speedForLeg(0);
    this.motion=this.slide=this.landing=0;
    this.stars=this.score=0;
    this.dead='';
    this.items=(course?[4.5,8,11.5]:[8,15]).map(z=>({z,x:0,kind:'star'}));
    this.wave=0;
    this.next=course==='festa'?24:29;
    this.route=0;
    this.cue='';
    this.fill();
  }
  get starValue(){return Math.round(this.speed*10);}
  // One reachable line per wave. A fork offers a more demanding second
  // line with a crystal AFTER the obstacle. Its lane is always adjacent.
  festivalWave(){
    const i=this.wave++,d=this.next,rand=this.random,prev=this.route;
    const guide=this.course==='debutto'&&i<3?cues[i]:'';
    const row=['','',''];
    let lane=prev,alternate=-1;
    const adjacent=()=>prev===0?(rand()<.5?-1:1):0;
    let move;
    if(guide)move=['turn','jump','slide'][i];
    else if(i===0)move='turn';
    else if(i%4===1)move='fork';
    else{
      const moves=['turn','jump','slide','turn'];
      move=moves[Math.floor(rand()*moves.length)];
      if(move===this.lastMove)move=move==='turn'?(rand()<.5?'jump':'slide'):'turn';
    }
    this.lastMove=move;
    if(move==='turn'){
      lane=guide?-1:adjacent();
      row.fill('barrier');row[lane+1]='';
    }else if(move==='fork'){
      // The crystal is on the other side of a jump or slide, while the
      // regular lane is always open and needs no last-second lateral swipe.
      lane=adjacent();
      alternate=prev+1;
      row[alternate]=rand()<.5?'pot':'awning';
      row[1-lane-prev]='barrier';
    }else{
      row.fill(move==='jump'?'pot':'awning');
      if(!guide&&i>1&&rand()<.55)row[adjacent()+1]='';
    }
    for(let j=0;j<3;j++){
      const kind=row[j];if(!kind)continue;
      this.items.push({z:d,x:j-1,kind,guide,dir:Math.sign(lane-j+1),
        tram:kind==='barrier'&&j===prev+1&&(i===0||i%3!==0),festival:!guide&&(i+j)%3!==1});
    }
    const lead=d-8;
    this.items.push({z:lead,x:lane,kind:'star',route:true});
    this.items.push({z:d-4.3,x:lane,kind:'star',rise:move==='jump',low:move==='slide'});
    this.items.push({z:d+2.6,x:lane,kind:'star',rise:move==='jump',low:move==='slide'});
    if(alternate>=0){
      this.items.push({z:lead,x:prev,kind:'star',option:true});
      this.items.push({z:d-4.3,x:prev,kind:'star',option:true,rise:row[alternate]==='pot',low:row[alternate]==='awning'});
      this.items.push({z:d+2.6,x:prev,kind:'star',gem:true,shortcut:true,rise:row[alternate]==='pot',low:row[alternate]==='awning'});
    }
    this.route=lane;
    const leg=Math.floor(d/LEG);
    this.next+=guide?23:speedForLeg(leg)*(1.07+.42*Math.pow(.79,leg)+rand()*.23);
  }
  fill(){
    // Every row has a route that can be reached from the previous one.
    // The opening lessons stop at the action, not at a countdown.
    while(this.next<this.distance+96){
      if(this.course){this.festivalWave();continue;}
      const i=this.wave++,d=this.next,rand=this.random;
      let lane=this.route,kind='',row=['','',''];
      if(i<3){
        if(!i){lane=-1;row[1]=row[2]='barrier';}
        else {kind=i===1?'pot':'awning';row.fill(kind);}
      }else{
        const r=rand(),prev=lane;
        lane=clamp(lane+(rand()<.5?-1:1),-1,1);
        if(prev===lane)lane=0;
        if(r<.42){
          row[prev+1]='barrier';
          if(rand()<.7)row[3-(prev+1)-(lane+1)]=rand()<.5?'pot':'barrier';
        }else if(r<.72){
          kind=rand()<.5?'pot':'awning';
          row.fill(kind);
          lane=prev;
          if(rand()<.55)row[(lane+2)%3]='';
        }else{
          row[prev+1]=rand()<.5?'pot':'awning';
          row[3-(prev+1)-(lane+1)]='barrier';
        }
      }
      const guide=i<3?cues[i]:'';
      for(let j=0;j<3;j++)if(row[j])this.items.push({z:d,x:j-1,kind:row[j],guide,dir:Math.sign(lane-j+1),festival:i>=3&&(i+j)%3===1});
      // Stars trace a safe line. They are never inside scenery.
      const lead=kind?d-8.5:d-6;
      this.items.push({z:lead,x:lane,kind:'star'});
      // A riskier second line leads through another open lane. The original
      // star trail is always viable and has priority for the guided run.
      if(i>=4&&i%3===1){
        const alt=row.findIndex((kind,j)=>!kind&&Math.abs(j-1-lane)===1);
        if(alt>=0)this.items.push({z:lead,x:alt-1,kind:'star',gem:true,shortcut:true});
      }
      if(i>2&&rand()<.68)this.items.push({z:d+4,x:lane,kind:'star'});
      this.route=lane;
      // Tighten the rhythm as well as accelerating. The minimum interval
      // still lets a jump finish before a second jump is needed.
      const leg=Math.floor(d/LEG);
      const delay=.91+1.15*Math.pow(.78,leg)+rand()*.28;
      this.next+=i<3?23:speedForLeg(leg)*delay;
    }
    this.items.sort((a,b)=>a.z-b.z);
  }
  input(dir){
    if(this.dead)return;
    if(dir==='left'||dir==='right'){
      this.lane=clamp(this.lane+(dir==='left'?-1:1),-1,1);
    }else if(dir==='up'&&this.jump<=0){
      this.jump=JUMP;this.duck=0;
    }else if(dir==='down'&&this.duck<=0){
      this.settle=this.height;this.duck=DUCK;this.jump=0;
    }
  }
  get height(){
    const t=this.jump/JUMP;
    return 4.5*t*(1-t)+this.settle;
  }
  tick(dt,signal){
    if(this.dead)return;
    this.clock+=dt;
    const dx=this.lane-this.x;
    this.lean+=(clamp(dx*2,-1,1)-this.lean)*(1-Math.exp(-dt*13));
    // Soften the last third of a lane change without queuing swipes.
    this.x+=clamp(dx*(1-Math.exp(-dt*30)),-dt*7,dt*7);
    if(Math.abs(this.x-this.lane)<.003)this.x=this.lane;
    this.duck=Math.max(0,this.duck-dt);
    this.landing=this.jump>0&&this.jump<=dt?1:Math.max(0,this.landing-6*dt);
    this.jump=Math.max(0,this.jump-dt);
    this.slide=clamp(this.slide+(this.duck>.105?9:-9)*dt,0,1);
    this.settle=Math.max(0,this.settle-10*dt);
    this.follow+=(this.x-this.follow)*(1-Math.exp(-dt*9));
    this.cue='';
    const step=this.speed*dt;
    if(this.learn){
      for(const o of this.items){
        const ahead=o.z-this.distance;
        if(!o.guide||o.done||ahead<0)continue;
        const turn=o.guide==='left';
        if(ahead>(turn?12.5:6.5))break;
        const eta=ahead/this.speed;
        const ready=o.guide==='left'?this.lane===-1:o.guide==='up'?this.jump>eta+.055:this.duck>eta;
        if(!ready)this.cue=o.guide;
        if(!ready&&ahead<=(turn?8.2:4.2)){
          this.motion=Math.max(0,this.motion-dt*5);
          return;
        }
        break;
      }
    }
    this.motion=Math.min(1,this.motion+dt*6);
    // A quick two-metre cut through a marked open lane. Integrate the extra
    // distance across several ticks so collisions, pickups and replay all agree.
    const cut=Math.min(this.cut||0,step*.42);
    this.cut=(this.cut||0)-cut;
    this.distance+=step+cut;
    if(this.distance>=(this.leg+1)*LEG){
      this.leg=Math.floor(this.distance/LEG);
      this.speed=speedForLeg(this.leg);
    }
    this.stride+=dt*(1.72+(this.speed-10)*.042)*Math.PI*2;
    if(this.distance>77)this.learn=false;
    for(const o of this.items){
      const gap=o.z-this.distance;
      if(gap>1.3)break;
      if(o.done)continue;
      if(o.kind==='star'){
        if(gap<-.65){
          if(this.course){o.done=true;this.chain=0;this.multiplier=1;}
          continue;
        }
        if(gap>.6||Math.abs(this.x-o.x)>.57)continue;
        o.done=true;
        if(this.course){
          // Two stars abreast are one choice. Neither the unchosen prize nor
          // crossing the lane boundary can change the chain a second time.
          for(const other of this.items)if(other.kind==='star'&&other.z===o.z)other.done=true;
          this.chain++;
          this.longest=Math.max(this.longest,this.chain);
          this.multiplier=this.chain>=10?3:this.chain>=5?2:1;
        }
        this.stars++;
        this.score+=this.starValue*(o.gem?2:1)*this.multiplier;
        if(o.shortcut)this.cut=2;
        signal(o.gem?'gem':'star',o.x);
      }else if(gap<=0){
        o.done=true;
        if(Math.abs(this.x-o.x)>.51)continue;
        if(o.kind==='pot'&&this.jump>.055&&this.jump<JUMP-.025)continue;
        if(o.kind==='awning'&&this.duck>0)continue;
        this.tram=!!o.tram;
        this.fruit=o.festival&&o.kind==='pot';
        this.dead=o.kind;
        signal('hit',o.x);
        break;
      }
    }
    while(this.items.length&&this.items[0].z<this.distance-9)this.items.shift();
    if(this.next<this.distance+81)this.fill();
  }
}

// Replay the inputs, never a saved score, with a bounded amount of work per frame.
export function reconstruct(record,random){
  const {tick,seed,learning,inputs}=record||{};
  if(!Number.isInteger(tick)||tick<1||tick>216000||!Number.isInteger(seed)||seed<0||seed>4294967295||
    typeof learning!=='boolean'||!Array.isArray(inputs)||inputs.length>8192)return;
  let previous=-1;
  for(const entry of inputs){
    if(!Array.isArray(entry)||entry.length!==2||!Number.isInteger(entry[0])||entry[0]<previous||
      entry[0]>tick||!['up','down','left','right'].includes(entry[1]))return;
    previous=entry[0];
  }
  const course=record.course??'';
  if(!['','debutto','festa'].includes(course))return;
  const run=new Run(learning,random(seed),course),trace=[];
  let i=0,frame=0;
  function advance(){
    const stop=Math.min(tick,frame+72);
    while(!run.dead){
      while(inputs[i]?.[0]===frame)run.input(inputs[i++][1]);
      if(frame===stop)break;
      run.tick(1/120,()=>{});frame++;
      if(trace.length<180&&run.distance>=trace.length*6)trace.push(Math.round((run.x+1)*12));
    }
    return run.dead||frame===tick;
  }
  return {run,trace,advance,get frame(){return frame;},get index(){return i;}};
}
