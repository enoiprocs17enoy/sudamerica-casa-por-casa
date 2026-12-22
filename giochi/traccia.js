import {seeded,effects} from './arte.js?v=11';

// Replay normalized gestures on the fixed 60 Hz simulation. No video, audio,
// house identifier or browser coordinates are recorded.
export function gesture(id,t,x,y,dx=0,dy=0){
  if(id==='passi'){
    const side=Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>15;
    return [t,side?Math.sign(dx)*60:0,side?0:dy>15?60:-60];
  }
  if(id==='ponteggi')return [t,x<180?90:270,0];
  if(id==='prismi'||id==='borghi')return [t,Math.round(x*4)/4,Math.round(y*4)/4];
  if(id==='vortice')return [t,dx,dy];
  return [t,0,0];
}
export function apply(game,s,id,entry){
  const [,x,y]=entry;
  if(id==='passi'||id==='vortice')game.act(s,180,300,x,y);
  else game.act(s,x,y);
}
export function step(game,s,d){
  s.time+=d;game.update(s,d);effects(s,d);
}
export function playback(game,id,seed,events){
  const s=game.create(seeded(seed));
  s.comboWindow=Circuito.windows[id];
  s.low=true;
  let index=0,tick=0;
  function play(to){
    while(!s.over){
      while(!s.over&&index<events.length&&events[index][0]===tick)apply(game,s,id,events[index++]);
      if(s.over||tick>=to)break;
      step(game,s,1/60);tick++;
    }
    return tick;
  }
  return {s,play,get index(){return index;},get tick(){return tick;}};
}
// Used by the server with an allowlisted game, never a module chosen by the client.
export function verify(game,receipt,today=Circuito.day()){
  const {id,seed,events,end,score}=receipt;
  if(!Circuito.daily(id,seed,today)||!game||!Array.isArray(events)||!events.length||events.length>2701||
      !Number.isInteger(end)||end<0||end>Circuito.ticks||!Number.isSafeInteger(score)||score<=0)return false;
  let previous=-2;
  for(const entry of events){
    if(!Array.isArray(entry)||entry.length!==3||!entry.every(Number.isFinite))return false;
    const [t,x,y]=entry;
    if(!Number.isInteger(t)||t<previous+2||t>end||x< -60||x>392||y< -260||y>860)return false;
    if(id==='passi'){
      if(Math.abs(x)+Math.abs(y)!==60||x*y!==0)return false;
    }else if(!gesture(id,t,x,y).every((v,i)=>entry[i]===v))return false;
    previous=t;
  }
  if(id!=='attico'&&events[0][0]!==0)return false;
  const replay=playback(game,id,seed,events);
  replay.s.reduced=true;
  return replay.play(end)===end&&replay.index===events.length&&
    (end===Circuito.ticks||!!replay.s.over)&&replay.s.score===score;
}

// A replay still simulates every step. Draw at most once per 60 Hz tick,
// or once per pair in battery mode. Never round away the last odd step.
export function replayTick(ms,start,end,half){
  const elapsed=Math.floor((ms+.55)*.06);
  return start+elapsed>=end?end:start+(half?elapsed-elapsed%2:elapsed);
}

export function watch(game,id,seed,events,end,view,tile,title,half=false){
  const dialog=document.createElement('dialog');
  dialog.className='mc-dialog club-replay club-film';
  dialog.innerHTML='<header><h2></h2><button aria-label="Chiudi">✕</button><i aria-hidden="true"></i></header>'+
    '<canvas></canvas><div class="replay-controls"><button class="replay-toggle" disabled>Pausa</button></div>';
  document.body.append(dialog);
  const cv=dialog.querySelector('canvas'),c=cv.getContext('2d',{alpha:false}),label=dialog.querySelector('h2');
  const line=dialog.querySelector('i'),toggle=dialog.querySelector('.replay-toggle');
  cv.width=360;cv.height=600+view.pad+view.tail;c.translate(0,view.pad);c.lineJoin=c.lineCap='round';
  const start=Math.max(0,end-300);
  let replay,last,frame,clock,lastScore,painted,paused,done;
  const close=()=>dialog.close();
  function schedule(){
    if(!paused&&!done&&dialog.open&&!document.hidden)frame=requestAnimationFrame(animate);
  }
  function stop(){
    cancelAnimationFrame(frame);last=undefined;
  }
  function visibility(){stop();schedule();}
  function startOver(){
    replay=playback(game,id,seed,events);
    const {s}=replay;
    s.pad=view.pad;s.tail=view.tail;
    s.reduced=!!view.reduced;s.contrast=!!view.contrast;
    paused=done=false;clock=0;painted=-1;last=lastScore=undefined;
    label.textContent='Preparo il replay…';
    line.style.transform='scaleX(0)';
    toggle.disabled=true;toggle.textContent='Pausa';
    schedule();
  }
  function animate(now){
    if(!dialog.open||paused||document.hidden)return;
    const {s}=replay;
    if(replay.tick<start&&!s.over){
      const t=performance.now();
      do{replay.play(Math.min(start,replay.tick+24));}
      while(replay.tick<start&&!s.over&&performance.now()-t<5);
      schedule();return;
    }
    if(last!==undefined)clock+=Math.min(80,now-last);
    last=now;
    const target=replayTick(clock,start,end,half);
    if(target!==painted){
      replay.play(target);
      c.save();game.draw(c,s,tile);c.restore();
      done=!!s.over||replay.tick>=end;
      if(painted<0)toggle.disabled=false;
      painted=target;
      line.style.transform='scaleX('+(done?1:(target-start)/(end-start))+')';
      if(done)toggle.textContent='Rivedi';
      if(done||lastScore!==s.score){lastScore=s.score;label.textContent=(done?'Fine replay':'Replay')+' · ★ '+s.score;}
    }
    schedule();
  }
  function pause(){
    paused=true;stop();toggle.textContent='Riprendi';
  }
  toggle.onclick=()=>{
    if(done)startOver();
    else if(!paused)pause();
    else{paused=false;toggle.textContent='Pausa';schedule();}
  };
  dialog.onclose=()=>{
    stop();document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener('popstate',close);dialog.remove();
  };
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('popstate',close);
  dialog.querySelector('header button').onclick=close;
  if(cv.captureStream&&window.MediaRecorder?.isTypeSupported){
    const make=document.createElement('button');
    make.textContent='Crea clip verticale';make.className='mc-go';
    toggle.after(make);
    make.onclick=async()=>{
      make.disabled=true;make.textContent='Creo la clip…';
      try{
        const {clip}=await import('./clip.js?v=5');
        if(!dialog.open)return;
        if(!done)pause();
        toggle.disabled=true;
        clip(dialog,make,game,id,seed,events,end,view,tile,title,playback,()=>{toggle.disabled=false;});
      }catch{make.textContent='Clip non disponibile';toggle.disabled=false;}
    };
  }
  dialog.showModal();startOver();
}
