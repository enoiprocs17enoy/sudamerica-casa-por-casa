// Browser timestamps around 60 Hz alternate between 16.6 and 16.7 ms.
// Near an integral number of ticks keep the same cadence. The caller retains
// the full remainder (including any time borrowed) so rounding cannot accumulate.
export function stepsDue(accumulated,elapsed,hz){
  if(elapsed<=0)return 0;
  const span=elapsed*hz,nearest=Math.round(span);
  const due=accumulated*hz,slack=.00085*hz;
  if(nearest>0&&Math.abs(span-nearest)<=slack&&due>=nearest-slack&&due<nearest+1+slack)return nearest;
  return Math.max(0,Math.floor(due+.0003*hz));
}

// Display pacing only. A simulation must still advance on every elapsed tick.
// The counters are bounded, stay in memory and exclude menus, pauses and replays.
export class FrameBudget{
  constructor(scales,battery=false,trial){
    this.trial=trial;
    this.scales=scales;
    this.level=0;
    this.battery=battery;
    this.half=battery;
    this.clear();
  }
  get scale(){return this.scales[this.level];}
  clear(){
    this.total=this.frames=this.gaps=this.longest=0;
    this.reset();
  }
  reset(){
    this.next=0;this.last=null;
    this.span=this.samples=this.slow=this.good=this.strain=0;
  }
  sample(ms){
    // Use real animation callbacks, not gaps between intentionally skipped draws.
    if(!(ms>0)||ms>=1000)return;
    this.span+=ms;
    this.samples++;
    if(ms>23)this.slow++;
    if(this.span<1000)return;
    const slow=this.slow/this.samples,rate=this.samples*1000/this.span;
    this.samples=this.slow=this.span=0;
    if(slow>.24){
      this.good=0;
      if(this.level+1<this.scales.length){
        this.level++;
        this.strain=0;
        return;
      }
      // At the minimum resolution, only cap after two poor measurement windows.
      if(rate<40){
        if(++this.strain>=2)this.half=true;
      }else this.strain=0;
    }else{
      this.strain=0;
      if(slow>.05||rate<55){this.good=0;return;}
      this.good++;
      if(this.half){
        if(!this.battery&&this.good>=8){this.half=false;this.next=this.good=0;}
      }else if(this.level&&this.good>=20){
        // Recovery is deliberately much slower than downscaling.
        this.level--;this.good=0;
      }
    }
  }
  due(now,immediate=false){
    const interval=1000/(this.half?30:60);
    if(now+.55<this.next){
      // A fresh input gets an immediate frame without delaying the next tick.
      return immediate;
    }
    this.next=(this.next&&now-this.next<interval?this.next:now)+interval;
    return true;
  }
  painted(now,playing=true){
    if(this.last!==null&&now>this.last){
      const gap=now-this.last;
      if(playing&&this.trial)this.trial(gap,this.level,this.half);
      this.total+=gap;this.frames++;
      if(gap>50.5)this.gaps++;
      if(gap>this.longest)this.longest=gap;
    }
    this.last=now;
  }
  report(){
    if(this.total<3000)return null;
    return {seconds:Math.round(this.total/1000),fps:Math.round(this.frames*1000/this.total),
      gaps:this.gaps,longest:Math.round(this.longest),battery:this.battery};
  }
}

// A suspended tab may be killed before pagehide. Keep the existing pause/exit
// saves, and occasionally save in idle time instead of writing on every gesture.
export function idleSave(write,host=globalThis){
  let next=2,job=null;
  function reset(){
    next=2;
    if(job!==null){
      if(host.requestIdleCallback)host.cancelIdleCallback?.(job);
      else host.clearTimeout(job);
      job=null;
    }
  }
  function tick(seconds,period=8){
    if(seconds<next||job!==null)return;
    next=seconds+period;
    const run=()=>{job=null;write();};
    job=host.requestIdleCallback?host.requestIdleCallback(run,{timeout:1500}):host.setTimeout(run,120);
  }
  return {tick,reset};
}

// A second tab may already have saved a newer run. Compare only when
// loading, saving or clearing, never during an animation frame.
export function progressSlot(key){
  function read(){
    if(!key)return;
    try{return localStorage.getItem(key);}catch{}
  }
  let raw=read();
  function current(){return raw!==undefined&&read()===raw;}
  function write(next){
    if(!current())return false;
    if(next===raw)return true;
    try{
      if(next===null)localStorage.removeItem(key);
      else localStorage.setItem(key,next);
      raw=next;return true;
    }catch{return false;}
  }
  return {get value(){return raw;},current,refresh(){raw=read();},write};
}
