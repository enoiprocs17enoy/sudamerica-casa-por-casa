// Timestamps at 60 Hz alternate between 16.6 and 16.7 ms. Near 30 Hz
// allow more variation so two ticks don't alternate with one and three.
// The caller retains the full remainder, including any borrowed time.
const halfJitterMs=3.5;
export function stepsDue(accumulated,elapsed,hz,half=false){
  if(elapsed<=0)return 0;
  const span=elapsed*hz,nearest=Math.round(span);
  const due=accumulated*hz;
  const slack=(half&&hz===60&&nearest===2?halfJitterMs:.85)*hz/1000;
  if(nearest>0&&Math.abs(span-nearest)<=slack&&due>=nearest-slack&&due<nearest+1+slack)return nearest;
  return Math.max(0,Math.floor(due+.0003*hz));
}

// An arcade demo can stand still while the caption finishes. In that case
// do not request frames. Only check a long narration after its reading time.
export function captionWait(speaking,next,host=globalThis){
  let timer=null;
  function check(){
    timer=null;
    if(speaking())start(120);
    else next();
  }
  function start(ms){
    if(timer===null)timer=host.setTimeout(check,Math.max(0,ms));
  }
  function cancel(){
    if(timer!==null)host.clearTimeout(timer);
    timer=null;
  }
  return {start,cancel,get pending(){return timer!==null;}};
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
    this.recovery=4;this.probe=0;
    this.reset();
  }
  reset(){
    this.next=0;this.last=null;this.checked=null;
    this.span=this.samples=this.slow=this.good=this.strain=0;
    this.streak=this.pressure=this.cooldown=0;
  }
  sample(ms){
    // Use real animation callbacks, not gaps between intentionally skipped draws.
    if(!(ms>0)||ms>=1000)return;
    this.span+=ms;
    this.samples++;
    this.probe=Math.max(0,this.probe-ms);
    this.cooldown=Math.max(0,this.cooldown-ms);
    // One long task or two missed callbacks are not a reason to resize.
    // A sustained run of slow frames can lower the pixel budget early.
    // A phone already delivering the requested 30 Hz needs no downgrade.
    if(ms>(this.battery?36:23)){
      this.slow++;this.streak++;this.pressure+=ms;
    }else this.streak=this.pressure=0;
    const sustained=this.streak>=6&&this.pressure>=250&&!this.cooldown&&this.level+1<this.scales.length;
    if(!sustained&&this.span<1000)return;
    const slow=this.slow/this.samples,rate=this.samples*1000/this.span;
    this.samples=this.slow=this.span=0;
    this.streak=this.pressure=0;
    if(sustained||slow>.24){
      this.good=0;
      if(this.level+1<this.scales.length){
        this.level++;
        this.cooldown=1000;
        this.strain=0;
        return;
      }
      // At the minimum resolution, only cap after two poor measurement windows.
      if(rate<40){
        if(!this.half&&++this.strain>=2){
          // A phone that slows down again as soon as the cap is lifted
          // needs a longer cooling period before the next attempt.
          if(this.probe)this.recovery=Math.min(32,this.recovery*2);
          this.half=true;this.probe=this.next=0;
        }
      }else this.strain=0;
    }else{
      this.strain=0;
      if(slow>.05||rate<55){this.good=0;return;}
      this.good++;
      if(this.half){
        if(!this.battery&&this.good>=this.recovery){
          this.half=false;this.next=this.good=0;this.probe=8000;
        }
      }else if(this.good>=20){
        // Increase resolution only after a longer stable period.
        if(this.level)this.level--;
        this.good=0;this.recovery=4;
      }
    }
  }
  due(now,immediate=false){
    const interval=1000/(this.half?30:60);
    // If callbacks already arrive at about 30 Hz, a small timestamp
    // wobble must not discard a whole refresh. Keep the original deadline
    // on faster displays and after an extra callback for a gesture.
    const nearCap=this.half&&this.checked!==null&&now-this.checked>=30;
    this.checked=now;
    if(now+(nearCap?halfJitterMs:.55)<this.next){
      // A fresh input gets an immediate frame without delaying the next tick.
      return immediate;
    }
    // Track a slightly faster source without accumulating enough drift
    // to skip a full refresh. At most 0.25 ms of correction per frame.
    if(nearCap&&now+.55<this.next)this.next-=.25;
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
  let next=2,job=null,lastRequest=null,lastMove=null;
  function reset(){
    next=2;lastRequest=lastMove=null;
    if(job){
      if(host.requestIdleCallback)host.cancelIdleCallback?.(job.id);
      else host.clearTimeout(job.id);
      job=null;
    }
  }
  function queue(seconds,timeout){
    lastRequest=seconds;
    const pending={};
    job=pending;
    const run=()=>{
      // A late idle callback from the previous round must never save this one.
      if(job!==pending)return;
      job=null;lastMove=null;
      write();
    };
    pending.id=host.requestIdleCallback?host.requestIdleCallback(run,{timeout}):host.setTimeout(run,120);
  }
  function move(seconds){
    lastMove=seconds;
    if(lastRequest!==null)return;
    // The first real gesture should survive even a very short session.
    // Timer checks are aligned to whole seconds, including in the daily tower.
    next=Math.floor(seconds)+2;
    queue(seconds,90);
  }
  function tick(seconds,period=8){
    if(job)return;
    // Once per second check for a pause in input. Continuous motion keeps
    // the regular cadence. A burst needs no extra timer per gesture.
    if(seconds<next){
      if(lastMove===null||seconds-lastMove<1||seconds-lastRequest<2)return;
    }
    next=seconds+period;
    queue(seconds,1500);
  }
  return {move,tick,reset};
}

// A second tab may already have saved a newer run. Compare only when
// loading, saving or clearing, never during an animation frame.
export function progressSlot(key){
  function read(){
    if(!key)return;
    try{return localStorage.getItem(key);}catch{}
  }
  let raw=read();
  function state(){
    const stored=read();
    if(raw===undefined||stored===undefined)return 'unavailable';
    return stored===raw?'current':'conflict';
  }
  function current(){return state()==='current';}
  function write(next){
    if(!current())return false;
    if(next===raw)return true;
    try{
      if(next===null)localStorage.removeItem(key);
      else localStorage.setItem(key,next);
      raw=next;return true;
    }catch{return false;}
  }
  return {get value(){return raw;},state,current,refresh(){raw=read();},write};
}

// Local practice only. Keep the existing JSON format so old progress stays
// readable. The daily competition has its own time and receipt limits.
export const maxLocalTicks=60*60*60,maxLocalMoves=24000;
export function heldStick(events){
  const last=events?.at(-1);
  return !!last&&(last[1]!==0||last[2]!==0);
}

// A live log only grows. Reuse its encoded prefix across idle saves without
// adding the temporary stick release to the player's real input sequence.
export function localJournal(slot){
  let count=0,prefix='';
  return function save(seed,tick,events,score,extra,steer){
    const held=steer&&heldStick(events);
    // A long run must not erase the last usable checkpoint. Only an
    // explicit restart or a finished round may clear it.
    if(!events||tick>maxLocalTicks||events.length+(held?1:0)>maxLocalMoves)return 'limit';
    if(!events.length||!Number.isSafeInteger(score)||!Number.isInteger(seed))return 'unavailable';
    if(events.length>count){
      const suffix=JSON.stringify(events.slice(count)).slice(1,-1);
      prefix+=(count?',':'')+suffix;
      count=events.length;
    }
    const stop=held?',['+tick+',0,0]':'';
    const meta=JSON.stringify({seed,tick,events:[],score,extra:extra||undefined});
    const at=meta.indexOf('[]')+1;
    const raw=meta.slice(0,at)+prefix+stop+meta.slice(at);
    if(slot.write(raw))return 'saved';
    return slot.state()==='conflict'?'conflict':'unavailable';
  };
}
