import {Run,LEG} from './corsa.js?v=3';
import {cities} from './citta.js?v=2';
import {Scene} from './disegno.js?v=4';
import {styles} from './stile.js?v=3';

const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const arrows=Object.fromEntries(['left','up','right','down'].map((dir,i)=>[dir,icon('<path transform="rotate('+90*i+' 12 12)" d="M20 12H4m7-7-7 7 7 7"/>')]));
const star=icon('<path d="M12 1 15 8 23 9 17 15 19 23 12 19 5 23 7 15 1 9 9 8Z" fill="#ffcb1a" stroke="#fff195" stroke-width="1.5"/>');
const finger=icon('<path fill="#ffcf85" stroke="#351253" stroke-width="1.6" d="M7 16V4a2 2 0 0 1 4 0v7a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0q3-1 3 3l-2 7H9l-7-8q0-3 3-1Z"/>');
const hints={left:'Scorri a sinistra',up:'Scorri in su per saltare',down:'Scorri in giù per passare'};
const reason={market:'Hai urtato la cassetta di frutta. Scorri in su per saltarla.',pot:'Hai urtato la fioriera. Scorri in su per saltarla.',barrier:'Hai urtato la barriera. Scorri di lato per evitarla.',awning:'Hai urtato la tenda. Scorri in giù per passarci sotto.'};
const number=new Intl.NumberFormat('it-IT');
const points=value=>number.format(value);
const rate=value=>'×'+number.format(value/100);
const actions={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',' ':'up',a:'left',d:'right',w:'up',s:'down'};
function read(key){
  try{return localStorage.getItem('sprint.'+key)??localStorage.getItem('posta.'+key);}catch{return null;}
}
function save(key,value){
  try{localStorage.setItem('sprint.'+key,value);}catch{/* Storage is optional. */}
}
const markup='<style>'+styles+'</style><div class="sprint-run">'+
  '<canvas aria-label="Corsa nelle strade di MundoCity. Scorri sullo schermo per correre, saltare e scivolare."></canvas>'+
  '<div class="pr-home"><div class="pr-top"><button data-do="back">Esci</button>'+
    '<div class="pr-best"></div><button data-pr="sound" class="pr-icon"></button></div>'+
    '<div class="pr-title">Mundo <span>Sprint</span></div>'+
    '<div class="pr-choice"><div class="pr-cities">'+
      '<button data-pr="prev" aria-label="Città precedente">'+arrows.left+'</button><div aria-live="polite"><div class="pr-city"></div><div class="pr-country"></div></div>'+
      '<button data-pr="next" aria-label="Città successiva">'+arrows.right+'</button></div>'+
      '<div class="pr-start"><span>'+finger+'</span>Scorri in su per partire</div></div></div>'+
  '<div class="pr-game" hidden><div class="pr-bar">'+
    '<div class="pr-pill pr-meter"><span class="pr-name"></span><span class="pr-distance"></span><span class="pr-speed"></span><div class="pr-track"></div></div>'+
    '<div class="pr-pill pr-stars">'+star+'<span class="pr-total"></span><span class="pr-value"></span></div>'+
    '<button data-pr="pause" class="pr-icon" aria-label="Pausa">'+icon('<path d="M8 5v14m8-14v14" stroke-width="5"/>')+'</button>'+
    '</div><div class="pr-tip" role="status" hidden></div>'+
    '</div>'+
  '<div class="pr-cover" hidden><div class="pr-sheet">'+
    '<div aria-live="polite"><div class="pr-head"></div><div class="pr-score"></div><div class="pr-stat"></div><div class="pr-records"></div></div>'+
    '<div class="pr-info"></div><div class="result-menu"><div><button class="pr-go" data-pr="again"></button>'+
    '<div class="pr-share"></div><div class="pr-row"><button data-pr="home">Cambia città</button><button data-do="back">Esci</button></div></div></div>'+
  '</div></div></div>';

export function mount(root,house){
  root.classList.add('running');
  root.innerHTML=markup;
  const get=selector=>root.querySelector(selector);
  const el=name=>get('.pr-'+name);
  const canvas=get('canvas'),bestKey='record.'+house.number;
  let scene;
  try{scene=new Scene(canvas);}
  catch(error){
    console.warn('Mundo Sprint 3D',error);
    root.innerHTML='<div class="cup-body"><h2>Mundo Sprint</h2><p>Il browser non ha avviato il 3D. Per giocare serve WebGL. Prova a chiudere le altre schede e riprova.</p>'+
      '<button data-do="retrySprint">Riprova</button> <button data-do="back">Esci</button></div>';
    return;
  }
  const home=el('home'),panel=el('cover'),hud=el('game'),sound=get('[data-pr=sound]');
  const resume=get('[data-pr=again]');
  const meters=el('distance'),name=el('name'),count=el('total'),tip=el('tip');
  const speed=el('speed'),value=el('value'),track=el('track');
  const scoreKey='score.'+house.number;
  let highScore=Number(read(scoreKey))||0;
  const cleanup=[];
  function on(node,type,callback){
    node.addEventListener(type,callback);
    cleanup.push(()=>node.removeEventListener(type,callback));
  }
  let run,seed,city=history.state?.invite?.extra??0,state='home',startSwipe,frame,last=0,clock=0,slow=0,samples=0;
  let best=Number(read(bestKey))||0,learn=!read('imparato'),enabled=MundoPlay.enabled&&read('audio')!=='0',audio;
  let lastMeter=-1,lastCount=-1,lastCue,notice='',expires=0,previousLeg=-1;
  const setText=(node,s)=>{if(node.textContent!==s)node.textContent=s;};
  function showSound(){
    sound.setAttribute('aria-label',enabled?'Disattiva suoni':'Attiva suoni');
    sound.innerHTML=icon('<path fill="currentColor" d="M4 10h3l5-5v14l-5-5H4z"/>'+(enabled?'<path d="M16 8q4 4 0 8M19 5q7 7 0 14" stroke-width="2"/>':'<path d="m16 10 5 5m0-5-5 5" stroke-width="2"/>'));
  }
  function unlock(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!enabled||!Audio)return;
    try{if(!audio)audio=new Audio();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{enabled=false;showSound();}
  }
  function note(hz,duration=.11,delay=0){
    if(!audio||!enabled)return;
    const time=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
    osc.frequency.value=hz;
    gain.gain.setValueAtTime(.001,time);
    gain.gain.exponentialRampToValueAtTime(.08,time+.012);
    gain.gain.exponentialRampToValueAtTime(.001,time+duration);
    osc.connect(gain);gain.connect(audio.destination);osc.start(time);osc.stop(time+duration);
  }
  function message(text,seconds){
    notice=text;expires=run.clock+seconds;
  }
  function signal(event){
    if(event==='hit'){MundoPlay.pulse(36);note(116,.29);return;}
    if(run.stars%5===0)MundoPlay.pulse();
    if(run.score>highScore&&highScore&&run.score-run.starValue<=highScore)message('Nuovo record!',1.1);
    scene.burst(run);
    note([523,659,784,880,1046][(run.stars-1)%5]);
  }
  function updateHud(){
    if(run.leg!==previousLeg){
      const place=cities[(city+run.leg)%cities.length];
      previousLeg=run.leg;
      setText(name,place.name);
      setText(speed,rate(run.starValue));
      setText(value,'+'+run.starValue+' per stella');
      if(run.leg>0){
        MundoPlay.pulse(22);note(784);note(1046,.15,.08);
        message(place.name+' · '+place.country+'\nVelocità '+rate(run.starValue)+'  ·  ★ +'+run.starValue,1.65);
      }
    }
    if(learn&&!run.learn){learn=false;save('imparato','1');}
    if(Math.floor(run.distance)!==lastMeter){
      lastMeter=Math.floor(run.distance);
      setText(meters,points(lastMeter)+' m');
      track.style.transform='scaleX('+(lastMeter%LEG/LEG)+')';
    }
    if(lastCount!==run.score){
      lastCount=run.score;
      setText(count,points(run.score));
    }
    const cue=run.cue||(run.clock<expires?notice:'');
    if(cue!==lastCue){
      tip.hidden=!cue;
      tip.dataset.cue=cue;
      if(hints[cue])tip.innerHTML='<span>'+finger+'</span>'+hints[cue];
      else tip.textContent=cue;
      lastCue=cue;
    }
  }
  function paint(){scene.draw(run,city,clock,state==='home');}
  function animate(now){
    const elapsed=last?now-last:0;
    // Cap the idle preview and avoid drawing the full 3D city 120 times a
    // second on high-refresh phones. Physics still uses the entire elapsed time.
    if(elapsed>0&&elapsed<(state==='home'?40:9)){frame=requestAnimationFrame(animate);return;}
    const dt=Math.min(.085,elapsed*.001);
    last=now;clock+=dt;
    if(state==='play'){
      if(elapsed>24)slow++;
      if(++samples===32){
        if(slow>10&&scene.quality>.74){scene.quality*=.81;scene.resize();}
        slow=samples=0;
      }
      const steps=Math.ceil(dt*120);
      for(let i=0;i<steps;i++)run.tick(dt/steps,signal);
      updateHud();
    }
    paint();
    if(run.dead){show('end');return;}
    frame=requestAnimationFrame(animate);
  }
  function show(next){
    cancelAnimationFrame(frame);
    startSwipe=null;last=0;
    state=next;
    if(next==='play')slow=samples=0;
    home.hidden=next!=='home';hud.hidden=next!=='play';panel.hidden=!hud.hidden||!home.hidden;
    if(!panel.hidden){
      const ended=!!run.dead,distance=Math.floor(run.distance);
      const record=ended&&distance>best;
      if(record){best=distance;save(bestKey,best);}
      const high=ended&&run.score>highScore;
      if(high){highScore=run.score;save(scoreKey,highScore);}
      el('head').textContent=ended?(record||high?'Nuovo record!':'Corsa finita'):'In pausa';
      el('score').textContent=points(distance)+' m';
      el('stat').textContent=run.stars+(run.stars===1?' stella':' stelle')+' · Punteggio '+points(run.score);
      el('records').textContent='Record '+points(best)+' m · '+points(highScore)+' punti';
      el('info').textContent=reason[run.fruit?'market':run.dead]||'Scorri di lato per spostarti, in su per saltare, in giù per scivolare.';
      resume.textContent=ended?'Riprova':'Riprendi';
      el('share').replaceChildren();
      if(ended){
        MundoPlay.actions(el('share'),{id:'sprint',title:'Mundo Sprint',value:distance,result:points(distance)+' m',
          detail:cities[city].name+' · '+points(run.score)+' punti',path:MundoPlay.link('sprint',seed,city)});
        panel.scrollTop=0;
        window.FinePartita(panel);
      }
      return;
    }
    if(next==='home'){
      run=new Run();scene.reset();
      el('city').textContent=cities[city].name;
      el('country').textContent=cities[city].country;
      el('best').textContent=best?'Record '+best+' m':'MundoCity';
    }else updateHud();
    paint();frame=requestAnimationFrame(animate);
  }
  function start(){
    if(scene.stage.gl.isContextLost())return;
    unlock();
    seed=history.state?.invite?.seed??MundoPlay.seed();
    run=new Run(learn,MundoPlay.random(seed));previousLeg=-1;lastCue=null;
    scene.reset();
    message('Segui le stelle · +'+run.starValue+' ciascuna',1.35);
    show('play');
  }
  function pause(){if(state==='play')show('paused');}
  function move(dir){if(state==='play')run.input(dir);}
  // Some mobile browsers discard the synthesized click just after WebGL recovery.
  on(resume,'touchend',e=>{
    if(resume.disabled||e.touches.length||!e.cancelable)return;
    const {clientX,clientY}=e.changedTouches[0];
    if(document.elementFromPoint(clientX,clientY)!==resume)return;
    e.preventDefault();
    resume.click();
  });
  on(root,'click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    switch(button.dataset.pr){
      case 'sound':
        enabled=!enabled;unlock();note(880);save('audio',enabled?'1':'0');showSound();break;
      case 'prev':case 'next':
        city=(city+cities.length+(button.dataset.pr==='prev'?-1:1))%cities.length;
        show('home');break;
      case 'home':show('home');break;
      case 'pause':pause();break;
      case 'again':if(state==='paused'){unlock();show('play');}else if(state==='end')start();break;
    }
  });
  on(root,'pointerdown',e=>{
    if((state!=='play'&&state!=='home')||e.button!==0||!e.isPrimary)return;
    if(e.target.closest('[data-pr=pause]')){e.preventDefault();pause();return;}
    if(e.target.closest('button'))return;
    startSwipe={x:e.clientX,y:e.clientY,id:e.pointerId,threshold:Math.min(21,canvas.clientWidth*.045)};
    root.setPointerCapture(e.pointerId);
  });
  function swipe(e){
    if(!startSwipe||e.pointerId!==startSwipe.id)return;
    const dx=e.clientX-startSwipe.x,dy=e.clientY-startSwipe.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>=startSwipe.threshold){
      const direction=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
      startSwipe=null;
      if(state==='home'){
        if(direction==='up')start();
        else if(direction==='left'||direction==='right')get(direction==='left'?'[data-pr=next]':'[data-pr=prev]').click();
      }else move(direction);
    }
    if(e.type==='pointerup')startSwipe=null;
  }
  on(root,'pointermove',swipe);on(root,'pointerup',swipe);
  on(root,'pointercancel',()=>{startSwipe=null;});
  on(window,'keydown',e=>{
    if(e.target.closest?.('.mc-dialog'))return;
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(state==='play'&&actions[e.key]){
      e.preventDefault();if(!e.repeat)move(actions[e.key]);
    }else if(!e.repeat&&(e.key==='Escape'||e.key==='p')){
      if(state==='paused')resume.click();else pause();
    }else if(state==='home'&&!e.repeat&&(e.key==='ArrowUp'||(e.key==='Enter'&&!root.contains(document.activeElement)))){
      e.preventDefault();start();
    }
  });
  on(window,'blur',pause);
  on(document,'visibilitychange',()=>{if(document.hidden)pause();});
  on(canvas,'webglcontextlost',event=>{
    event.preventDefault();
    pause();
    cancelAnimationFrame(frame);
    resume.disabled=true;
    resume.textContent='Ripristino 3D…';
  });
  on(canvas,'webglcontextrestored',()=>{
    scene.stage.init();
    resume.disabled=false;
    show(state);
    paint();
  });
  function resize(){
    const {w,h}=scene;scene.resize();
    if((scene.w!==w||scene.h!==h)&&state!=='play')paint();
  }
  on(window,'resize',resize);
  showSound();scene.resize();show('home');
  return ()=>{
    cancelAnimationFrame(frame);
    for(const clear of cleanup)clear();
    if(audio)audio.close().catch(()=>{});
    canvas.width=canvas.height=0;
    scene.dispose();
  };
}
