// Distances are in metres, lateral positions in lanes. The renderer never
// determines the outcome of a collision.
export const LEG=230, FLIGHT=4.8, JUMP=.84, DUCK=.78;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const cues=['left','up','down'];
const speedAt=d=>10+10*(1-Math.exp(-d/920));
export class Run {
  constructor(learn=false,random=Math.random){
    this.random=random;
    this.learn=learn;
    this.distance=this.clock=this.x=this.lane=this.jump=this.duck=this.lean=this.flight=0;
    this.speed=10;
    this.mail=this.posted=0;
    this.dead='';
    this.items=[8,15].map(z=>({z,x:0,kind:'mail'}));
    this.wave=0;
    this.next=29;
    this.route=0;
    this.cue='';
    this.fill();
  }
  fill(){
    // Every row has a route that can be reached from the previous one.
    // The opening lessons stop at the action, not at a countdown.
    while(this.next<this.distance+96){
      const i=this.wave++,d=this.next,rand=this.random;
      let lane=this.route,kind='',row=['','',''];
      if(i<3){
        if(!i){lane=-1;row[1]=row[2]='tower';}
        else {kind=i===1?'pot':'awning';row.fill(kind);}
      }else{
        const r=rand(),prev=lane;
        lane=clamp(lane+(rand()<.5?-1:1),-1,1);
        if(prev===lane)lane=0;
        if(r<.42){
          row[prev+1]='tower';
          if(rand()<.7)row[3-(prev+1)-(lane+1)]=rand()<.5?'pot':'tower';
        }else if(r<.72){
          kind=rand()<.5?'pot':'awning';
          row.fill(kind);
          lane=prev;
          if(rand()<.55)row[(lane+2)%3]='';
        }else{
          row[prev+1]=rand()<.5?'pot':'awning';
          row[3-(prev+1)-(lane+1)]='tower';
        }
      }
      const guide=i<3?cues[i]:'';
      for(let j=0;j<3;j++)if(row[j])this.items.push({z:d,x:j-1,kind:row[j],guide,dir:Math.sign(lane-j+1)});
      // Letters trace a safe line. They are never inside scenery.
      const lead=kind?d-8.5:d-6;
      this.items.push({z:lead,x:lane,kind:'mail'});
      if(i>2&&rand()<.68)this.items.push({z:d+4,x:lane,kind:'mail'});
      this.route=lane;
      this.next+=i<3?23:speedAt(d)*(1.26+Math.max(0,.63-d/1300)+rand()*.32);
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
      this.duck=DUCK;this.jump=0;
    }
  }
  get height(){
    if(this.flight>0)return 1.36*Math.min(1,this.flight*2.7,(FLIGHT-this.flight)*3);
    const t=this.jump/JUMP;
    return 4.6*t*(1-t);
  }
  tick(dt,signal){
    if(this.dead)return;
    this.clock+=dt;
    this.speed=speedAt(this.distance);
    const dx=this.lane-this.x;
    this.lean+=(clamp(dx*2,-1,1)-this.lean)*(1-Math.exp(-dt*13));
    this.x+=clamp(dx,-dt*7.7,dt*7.7);
    this.duck=Math.max(0,this.duck-dt);
    this.jump=Math.max(0,this.jump-dt);
    // Extend the flight past any obstacle too close to the landing.
    if(this.flight>0&&this.flight<=.38&&this.flight>.38-dt){
      const o=this.items.find(t=>t.kind!=='mail'&&!t.done&&t.z>=this.distance);
      if(o){
        const eta=(o.z-this.distance)/this.speed;
        if(eta<1.12)this.flight=eta+.41;
      }
    }
    this.flight=Math.max(0,this.flight-dt);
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
        if(!ready&&ahead<=(turn?8.2:4.2))return;
        break;
      }
    }
    this.distance+=step;
    if(this.distance>77)this.learn=false;
    for(const o of this.items){
      const gap=o.z-this.distance;
      if(gap>1.3)break;
      if(o.done)continue;
      if(o.kind==='mail'){
        if(gap<-.65||gap>.6||Math.abs(this.x-o.x)>.57)continue;
        o.done=true;
        if(++this.mail===6){
          this.mail=0;this.posted+=6;this.flight=FLIGHT;
          this.jump=this.duck=0;
          signal('fly',o.x);
        }else signal('letter',o.x);
      }else if(gap<=0){
        o.done=true;
        if(Math.abs(this.x-o.x)>.51||this.flight>0)continue;
        if(o.kind==='pot'&&this.jump>.055&&this.jump<JUMP-.025)continue;
        if(o.kind==='awning'&&this.duck>0)continue;
        this.dead=o.kind;
        signal('hit',o.x);
        break;
      }
    }
    while(this.items.length&&this.items[0].z<this.distance-9)this.items.shift();
    if(this.next<this.distance+81)this.fill();
  }
}
