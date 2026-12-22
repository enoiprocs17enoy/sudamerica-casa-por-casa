// Practice is loaded on demand, after a loss. Work on the recorded road
// only. Even at top speed the segment below fits in the 81 m look-ahead.
// Keep aliases between a bridge and its items, and between ribbon panels.
const silent=()=>{};
const directions=['left','right','up','down'];
function snapshot(run){
  const seen=new Map();
  function copy(o){
    if(!o||typeof o!=='object')return o;
    if(seen.has(o))return seen.get(o);
    const value=Array.isArray(o)?[]:{};
    seen.set(o,value);
    for(const key of Object.keys(o))value[key]=copy(o[key]);
    return value;
  }
  const s=Object.assign(Object.create(Object.getPrototypeOf(run)),run);
  for(const key of ['items','bridges','songs','bands','markets'])if(run[key])s[key]=copy(run[key]);
  s.next=Infinity;s.random=null;s.target=0;s.ghost=null;
  return s;
}
function advance(r,n){
  for(let i=0;i<n&&!r.dead;i++)r.tick(1/120,silent);
}
function changes(r,d){
  return d==='left'?r.lane>-1:d==='right'?r.lane<1:d==='up'?!r.jump&&!r.drop:!r.duck;
}
function clear(r,base,finish){
  return !r.dead&&r.distance>finish&&r.saves===base.saves&&r.grazes===base.grazes;
}

// Try the real collision rules, including ramp levels, jump windows and
// shields. A brush or a shield save never qualifies as a clean solution.
function* plan(base,steps,end){
  const straight=snapshot(base);
  advance(straight,steps);
  if(clear(straight,base,end.distance))return {base,steps,options:['stay']};
  const order=end.dead==='awning'?['down','left','right','up']:
    end.dead==='pot'||end.dead==='ribbon'?['up','down','left','right']:directions;
  const options=[];
  for(const d of order){
    if(!changes(base,d))continue;
    const trial=snapshot(base);
    trial.input(d);advance(trial,steps);
    if(clear(trial,base,end.distance))options.push(d);
    yield;
  }
  if(options.length)return {base,steps,options};
  // Sometimes the player was two lanes away, or jumped too early.
  const split=24;
  if(steps<=split+36)return;
  for(const d of order){
    if(!changes(base,d))continue;
    const mid=snapshot(base);
    mid.input(d);advance(mid,split);
    if(mid.dead||mid.grazes!==base.grazes||mid.saves!==base.saves)continue;
    const next=[];
    for(const other of order){
      if(!changes(mid,other))continue;
      const trial=snapshot(mid);
      trial.input(other);advance(trial,steps-split);
      if(clear(trial,base,end.distance))next.push(other);
      yield;
    }
    if(next.length)return {base,steps:split,options:[d],then:{base:mid,steps:steps-split,options:next}};
  }
}

// A long replay can be cancelled between small batches. Try later entry
// points when the runner was still landing or changing lanes.
export function* correction(clip,tick,end){
  for(const before of [66,44,26,14]){
    const target=Math.max(0,tick-before);
    while(clip.tick<target&&!clip.s.dead){
      clip.play(Math.min(target,clip.tick+72));
      yield;
    }
    if(clip.s.dead)return;
    const lesson=yield* plan(snapshot(clip.s),tick-clip.tick+36,end);
    if(lesson)return lesson;
  }
}
export function attempt(lesson,dir){
  if(!lesson.options.includes(dir))return;
  const r=snapshot(lesson.base);
  if(dir!=='stay')r.input(dir);
  let frame=0;
  return {r,play(to){
    const limit=Math.min(lesson.steps,Math.max(frame,Math.floor(to)));
    advance(r,limit-frame);
    frame=limit;
    return frame===lesson.steps;
  }};
}

const style=`
.pr-drill{position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;padding:max(10px,env(safe-area-inset-top)) 3% var(--bottom);background:linear-gradient(#24085380,transparent 23%,transparent 73%,#22074b7a)}
.pr-drill .pr-drill-top,.pr-drill footer{display:flex;align-items:center;gap:8px;justify-content:center;line-height:1.2}
.pr-drill .pr-drill-top{justify-content:space-between}
.pr-drill button{pointer-events:auto}
.pr-drill .pr-drill-top div,.pr-drill footer{border:2px solid #fff9eb;border-radius:20px;box-shadow:0 3px 0 #361166;background:#341668;color:white;padding:7px 12px}
.pr-drill .pr-drill-top div{text-align:start;font-size:clamp(14px,4.2vw,17px)}
.pr-drill .pr-drill-top b{display:block;color:#ffdd4b;font-size:14px}
.pr-drill footer{align-self:center;max-width:min(100%,410px);box-sizing:border-box;min-height:60px;font-size:clamp(15px,4.6vw,19px);padding:10px 14px;overflow-wrap:anywhere}
.pr-drill footer[data-stage=seek]{position:relative;overflow:hidden}
.pr-drill footer[data-stage=seek]::after{content:'';position:absolute;inset:auto 0 0;height:5px;background:#67ffeb;transform:scaleX(var(--part,0));transform-origin:left}
.pr-drill footer svg{width:30px;height:30px;flex-shrink:0}
.pr-drill footer i{display:flex;align-items:center;gap:5px;color:#ffdf36;direction:ltr}
.pr-drill footer svg:first-child{--dx:0px;--dy:-15px;animation:prSwipe 1.15s ease-in-out 4}
.pr-drill [data-dir=right] svg:first-child{--dx:16px;--dy:0px}
.pr-drill [data-dir=left] svg:first-child{--dx:-16px;--dy:0px}
.pr-drill [data-dir=down] svg:first-child{--dy:15px}
.pr-drill footer output{white-space:nowrap;font-size:15px;color:#ffe778}
.pr-drill footer[data-wrong]{border-color:#ffbe38;color:#ffdf68}
.pr-drill footer[data-stage=done]{flex-wrap:wrap;background:#164449;pointer-events:auto}
.pr-drill footer[data-stage=done] strong{width:100%;color:#96ffe5}
#sim .pr-drill footer button{font-size:15px;flex:1;padding:5px;max-width:210px}
#sim .pr-drill footer button:last-child{background:#ffda3c}
#sim .pr-drill .pr-drill-top button{font-size:22px}
.mc-still .pr-drill footer svg,.mc-battery .pr-drill footer svg{animation:none}
@media (prefers-reduced-motion:reduce){.pr-drill footer svg{animation:none}}
@media (max-height:430px){
 .pr-drill{padding-block:5px 8px}
 .pr-drill .pr-drill-top div{font-size:14px;padding-block:4px}
 .pr-drill footer{font-size:15px;min-height:46px;padding:4px 10px}
}
`;

// No rewards, live saves or score events are connected to this scene.
export function practice({root,clip,tick,end,scene,city,place,translate,arrows,finger,hints,note,pulse,exit,battery}){
  const overlay=document.createElement('div');
  overlay.className='pr-drill';
  overlay.dataset.i18nSkip='';
  overlay.innerHTML='<style>'+style+'</style><div class="pr-drill-top"><div><span></span><b></b></div><button aria-label=""></button></div>'+
    '<footer role="status" aria-live="polite"></footer>';
  const footer=overlay.querySelector('footer'),close=overlay.querySelector('button');
  close.setAttribute('aria-label',translate('Torna al risultato'));
  close.textContent='✕';close.onclick=exit;
  overlay.querySelector('.pr-drill-top span').textContent=translate('Allenamento senza punti');
  overlay.querySelector('.pr-drill-top b').textContent=place;
  root.append(overlay);
  close.focus({preventScroll:true});
  footer.dataset.stage='seek';footer.textContent=translate('Caricamento…');
  const job=correction(clip,tick,end);
  let frame,first,part,current,waiting=false,closed=false;
  const draw=()=>{if(current)scene.draw(current,city,current.clock,false);};
  function button(label,fn){
    const b=document.createElement('button');
    b.textContent=translate(label);b.onclick=fn;
    footer.append(b);
  }
  function prompt(lesson){
    part=lesson;current=lesson.base;waiting=true;
    const dir=part.options[0];
    footer.dataset.stage='ready';footer.dataset.dir=dir;
    delete footer.dataset.wrong;
    footer.replaceChildren();
    if(first.then){
      const step=document.createElement('output');
      step.dir='ltr';step.textContent=part===first?'1 / 2':'2 / 2';
      footer.append(step);
    }
    const label=document.createElement('strong');
    if(dir==='stay'){
      label.textContent=translate('Qui bastava aspettare.');
      footer.append(label);
      button('Guarda',()=>move('stay'));
    }else{
      const motion=document.createElement('i');
      motion.setAttribute('aria-hidden','true');
      motion.innerHTML=finger+arrows[dir];
      label.textContent=translate(hints[dir]||'Scorri a destra');
      footer.append(motion,label);
    }
    scene.reset(current.distance);
    draw();
  }
  function finish(){
    note(988,.11);note(1319,.16,.085);note(1568,.18,.17);
    pulse([12,36,19]);
    footer.dataset.stage='done';delete footer.dataset.dir;
    const label=document.createElement('strong');
    label.textContent='✓ '+translate('Ostacolo superato!');
    footer.replaceChildren(label);
    button('Ripeti',()=>prompt(first));
    button('Torna al risultato',exit);
    window.FinePartita(footer,true);
  }
  function move(dir){
    if(!waiting||closed)return;
    const movie=attempt(part,dir);
    if(!movie){
      if(part.options[0]==='stay')return;
      pulse(9);
      footer.dataset.wrong='';
      footer.querySelector('strong').textContent=translate('Segui la freccia')+' · '+translate(hints[part.options[0]]||'Scorri a destra');
      return;
    }
    waiting=false;
    current=movie.r;
    footer.dataset.stage='moving';delete footer.dataset.wrong;
    if(dir==='stay')footer.textContent=translate('Qui bastava aspettare.');
    else footer.textContent='✓ '+translate(hints[dir]||'Scorri a destra');
    note(784,.09);pulse(10);
    let elapsed=0,stamp=0;
    function animate(now){
      if(closed)return;
      if(stamp&&now-stamp<(battery?32:15)){frame=requestAnimationFrame(animate);return;}
      if(stamp)elapsed+=Math.min(70,now-stamp);
      stamp=now;
      const done=movie.play(elapsed*.092);
      draw();
      if(!done)frame=requestAnimationFrame(animate);
      else if(part.then)prompt(part.then);
      else finish();
    }
    frame=requestAnimationFrame(animate);
  }
  // Long runs may need thousands of simulation batches. Yield after
  // 4 ms, but do not wait an entire display refresh between batches.
  const channel=globalThis.MessageChannel?new MessageChannel():null;
  function stopSeek(){
    channel?.port1.close();channel?.port2.close();
    delete footer.dataset.stage;
    footer.style.removeProperty('--part');
  }
  function seek(){
    if(closed)return;
    const stop=performance.now()+4;
    do{
      const result=job.next();
      if(result.done){
        stopSeek();
        first=result.value;
        if(first)prompt(first);
        else footer.textContent=translate('Passaggio non disponibile');
        return;
      }
    }while(performance.now()<stop);
    footer.style.setProperty('--part',clip.tick/tick);
    if(channel)channel.port2.postMessage(0);
    else frame=requestAnimationFrame(seek);
  }
  if(channel)channel.port1.onmessage=seek;
  frame=requestAnimationFrame(seek);
  return {draw,move,dispose(){
    closed=true;cancelAnimationFrame(frame);stopSeek();overlay.remove();
  }};
}
