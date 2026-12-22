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

// Prepare only after the user asks. Break long seeks into small work units.
export function watch(game,id,seed,events,end,view,tile,title){
  const replay=playback(game,id,seed,events);
  const {s}=replay;
  s.pad=view.pad;s.tail=view.tail;
  s.reduced=!!view.reduced;s.contrast=!!view.contrast;
  const dialog=document.createElement('dialog');
  dialog.className='mc-dialog club-replay';
  dialog.innerHTML='<header><h2>Preparo il replay…</h2><button aria-label="Chiudi">✕</button></header><canvas></canvas>';
  document.body.append(dialog);
  const cv=dialog.querySelector('canvas'),c=cv.getContext('2d',{alpha:false}),label=dialog.querySelector('h2');
  cv.width=360;cv.height=600+s.pad+s.tail;c.translate(0,s.pad);c.lineJoin=c.lineCap='round';
  let last,frame,clock=0,lastScore;
  const start=Math.max(0,end-300);
  const close=()=>dialog.close();
  function animate(now){
    if(!dialog.open)return;
    if(document.hidden){last=0;frame=requestAnimationFrame(animate);return;}
    if(replay.tick<start&&!s.over){
      const t=performance.now();
      do{replay.play(Math.min(start,replay.tick+24));}
      while(replay.tick<start&&!s.over&&performance.now()-t<5);
      frame=requestAnimationFrame(animate);return;
    }
    clock+=last?Math.min(80,now-last):0;last=now;
    replay.play(Math.min(end,start+Math.floor(clock*.06)));
    c.save();game.draw(c,s,tile);c.restore();
    const done=s.over||replay.tick>=end;
    if(done||lastScore!==s.score){lastScore=s.score;label.textContent=(done?'Fine replay':'Replay')+' · ★ '+s.score;}
    if(!done)frame=requestAnimationFrame(animate);
  }
  dialog.onclose=()=>{
    cancelAnimationFrame(frame);window.removeEventListener('popstate',close);dialog.remove();
  };
  window.addEventListener('popstate',close);
  dialog.querySelector('button').onclick=close;
  if(cv.captureStream&&window.MediaRecorder?.isTypeSupported){
    const make=document.createElement('button');
    make.textContent='Crea clip verticale';make.className='mc-go';
    dialog.append(make);
    make.onclick=async()=>{
      make.disabled=true;make.textContent='Creo la clip…';
      try{
        const {clip}=await import('./clip.js?v=4');
        if(!dialog.open)return;
        cancelAnimationFrame(frame);
        clip(dialog,make,game,id,seed,events,end,view,tile,title,playback);
      }catch{make.textContent='Clip non disponibile';}
    };
  }
  dialog.showModal();frame=requestAnimationFrame(animate);
}
