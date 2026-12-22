import {FrameBudget,idleSave,stepsDue,progressSlot} from '../giochi/fluidita.js?v=6';
import {Run,LEG,MAGNET,WING_BONUS,DODGE_BONUS,RIBBON_BONUS,FLASH_BONUS,BIS_ROWS,MARKET_BONUS,CHORD_BONUS,BELL_BONUS,reconstruct,courses,hasGuidedStart,nextStart} from './corsa.js?v=28';
import {passport,bookButton,boost,powerIcon,crownIcon,cardIcon,cityGoal,stampArt} from './passaporto.js?v=21';
import {cities} from './citta.js?v=4';
import {Scene} from './disegno.js?v=40';
import {styles} from './stile.js?v=36';
import {pitchFor} from './musica.js?v=11';

const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const arrows=Object.fromEntries(['left','up','right','down'].map((dir,i)=>[dir,icon('<path transform="rotate('+90*i+' 12 12)" d="M20 12H4m7-7-7 7 7 7"/>')]));
const star=icon('<path d="M12 1 15 8 23 9 17 15 19 23 12 19 5 23 7 15 1 9 9 8Z" fill="#ffcb1a" stroke="#fff195" stroke-width="1.5"/>');
const bolt=icon('<path d="M12 2h6l-5 8h6L6 23l4-9H5Z" fill="#ffdf24" stroke="#fff9cd" stroke-width="1.3"/>');
const ring=icon('<circle cx="12" cy="12" r="9" stroke="#ffdc44" stroke-width="4"/><path stroke="#fff" d="M6 6l2-1"/>');
const diamond='<svg aria-hidden="true" viewBox="0 0 28 32"><path fill="#88fff9" stroke="#25114c" stroke-width="2" d="M14 1 27 16 14 31 1 16Z"/><path fill="#3ba8ff" d="m3 16 11 13 11-13Z"/><path fill="#fff" d="M3 16 14 3v13Z"/><path fill="#5636dd" d="M25 16 14 29V16Z"/></svg>';
const arch=icon('<path fill="#fcb338" stroke="#351253" stroke-width="2" d="M2 21V4h20v17h-4v-8a6 6 0 0 0-12 0v8Z"/><path stroke="#fff9ce" stroke-width="1.5" d="M5 6h14"/>');
const closed='<b class="pr-closed" aria-hidden="true">'+icon('<path stroke="white" stroke-width="4" d="M5 5l14 14M19 5 5 19"/>')+'</b>';
const porch='<b>'+arch+'<bdi>Portico</bdi></b>';
const ramp='<b class="pr-prize">'+diamond+'<bdi>Rampa</bdi></b>';
// Show the two poses while choosing a street. A directional arrow
// only appears later, when the swipe can actually earn the bonus.
const routePose=up=>'<svg aria-hidden="true" viewBox="0 0 42 36" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+(up?
  '<path d="M3 32h14l10-6h12" stroke="#7eeed8" stroke-width="3"/><circle cx="23" cy="5.5" r="4" stroke="none" fill="#ffdb58"/>'+
  '<path d="m7 17 7-5 7 1 5 1 6-7M21 12l-4 8-7 4-5-3m12-1 10-2 6 5"/><path d="m20 13-2 5" stroke="#ffdb58" stroke-width="5"/>':
  '<path d="M4 31h34M21 15V9a5 5 0 0 1 5-5h7a5 5 0 0 1 5 5v6" stroke="#d78716" stroke-width="3"/><circle cx="7" cy="12" r="4" stroke="none" fill="currentColor"/>'+
  '<path d="m6 22 6-5 8 8h13l4-3M12 17l11 1m-4 7 8-5 5 3"/><path d="m13 18 5 5" stroke="#922ed1" stroke-width="5"/>')+'</svg>';
const under='<b>'+routePose(false)+'<bdi>Portico</bdi></b>';
const over='<b class="pr-prize">'+routePose(true)+'<bdi>Rampa</bdi></b>';
const routes={rampLeft:over+under+closed,rampRight:closed+under+over};
const option='<b class="pr-prize">'+diamond+'<bdi>Calamita</bdi></b>';
const safe='<b>'+star+'<bdi>Strada libera</bdi></b>';
const bypass=side=>'<b>'+arrows[side]+'<bdi>Strada libera</bdi></b>';
const trio='<b class="pr-prize">'+star.repeat(3)+'</b>';
const wings='<b class="pr-wings">'+star+'+'+WING_BONUS+'</b>';
const forks={rampLeft:ramp+porch+closed,rampRight:closed+porch+ramp,
  wingLeft:wings+option,wingRight:option+wings,safeLeft:safe+option,safeRight:option+safe,
  exitLeft:bypass('left'),exitRight:bypass('right'),
  sideLeft:bypass('left')+trio,sideRight:trio+bypass('right')};
const fingerShape='<path fill="#ffcf85" stroke="#351253" stroke-width="1.6" d="M7 16V4a2 2 0 0 1 4 0v7a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0q3-1 3 3l-2 7H9l-7-8q0-3 3-1Z"/>';
const hints={left:'Scorri a sinistra',up:'Scorri in su per saltare',down:'Scorri in giù per passare'};
const dragHints={left:'Trascina il dito a sinistra',up:'Trascina il dito in su',down:'Trascina il dito in giù'};
// The fingertip starts on the circle. Even at the smallest size its
// demonstration travels farther than the maximum swipe threshold (21 px).
const paths={
  right:[31,27,36,0,'M37 27H67M57 17l10 10-10 10'],
  left:[47,27,-36,0,'M41 27H11m10-10L11 27l10 10'],
  up:[30,41,0,-32,'M30 35V9m-10 10L30 9l10 10'],
  down:[30,9,0,32,'M30 15V41m-10-10 10 10 10-10']
};
function gesture(dir){
  const [x,y,dx,dy,path]=paths[dir];
  return '<svg class="pr-guide" aria-hidden="true" viewBox="0 0 78 68" style="--dx:'+dx+'px;--dy:'+dy+'px">'+
    '<path d="'+path+'" stroke="#ffdb3d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'+
    '<circle cx="'+x+'" cy="'+y+'" r="7" stroke="white" stroke-width="3" fill="#6b32bf"/>'+
    '<g transform="translate('+x+' '+y+')"><g class="pr-hand"><g transform="'+
    (dir==='right'?'scale(-1 1) ':'')+'rotate(-27) scale(1.34) translate(-9 -2)">'+fingerShape+'</g></g></g></svg>';
}
// Filter only new live inputs. Previously saved inputs still play exactly
// as recorded. A wrong swipe must not move the learner two lanes away.
export function acceptsLessonSwipe(run,dir){
  if(!run.learn)return true;
  if(run.cue)return dir===run.cue;
  return dir!=='right'||run.lane<0||!run.items.some(o=>o.guide==='left'&&!o.done&&o.z>=run.distance);
}
const reason={ribbon:'Hai urtato il nastro. Scorri in su per saltarlo o in giù per passarci sotto.',drum:'Hai urtato il tamburo. Scorri di lato verso la prima nota.',tram:'Hai urtato il tram. Scorri di lato per evitarlo.',stall:'Hai urtato il banco con le tre stelle. Scorri in su per saltarlo.',market:'Hai urtato la cassetta di frutta. Scorri in su per saltarla.',pot:'Hai urtato la fioriera. Scorri in su per saltarla.',barrier:'Hai urtato la barriera. Scorri di lato per evitarla.',awning:'Hai urtato la tenda. Scorri in giù per passarci sotto.'};
const actions={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',' ':'up',a:'left',d:'right',w:'up',s:'down'};
function read(key){
  try{return localStorage.getItem('sprint.'+key)??localStorage.getItem('posta.'+key);}catch{return null;}
}
function save(key,value){
  try{localStorage.setItem('sprint.'+key,value);}catch{/* Storage is optional. */}
}
const flag='<svg class="pr-flag" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 23V2h17v13H4" fill="#fff" stroke="#351253" stroke-width="2.6" stroke-linejoin="round"/><path d="M5 3h5v5H5zm10 0h5v5h-5zm-5 5h5v6h-5z" fill="#351253"/></svg>';
const translate=s=>window.GameI18n?.t(s)??s;
const eligible=n=>Number.isSafeInteger(n)&&n>0&&n<10000000;
// A personal rematch stays on the current street. Only the best whole
// metre and its compact footprint trail survive a shorter retry.
const validPath=path=>Array.isArray(path)&&path.length>0&&path.length<=180&&
  path.every(n=>Number.isInteger(n)&&n>=0&&n<=24);
export function savedMark(value){
  if(eligible(value?.metres)&&validPath(value.path)&&Number.isSafeInteger(value.flags)&&
    value.flags>=0&&value.flags<value.metres)return {metres:value.metres,path:value.path,flags:value.flags};
}
export function routeMark(distance,trace,previous){
  const metres=Math.floor(distance);
  if(previous&&metres<=previous.metres)return previous;
  return savedMark({metres,path:trace,flags:previous?previous.flags+1:0});
}
const shirt=icon('<path d="M8 3 2 6l2 5 3-1v11h10V10l3 1 2-5-6-3Q12 10 8 3Z" fill="#822cea" stroke="#311059" stroke-width="1.7"/><path d="m9 13 3-2 3 2m-5 0v3h4v-3" stroke="#ffdb39" stroke-width="1.7"/>');
const markup='<style>'+styles+'</style><div class="sprint-run">'+
  '<canvas aria-label="Corsa nelle strade di MundoCity. Scorri sullo schermo per correre, saltare e scivolare."></canvas>'+
  '<div class="pr-home"><div class="pr-top"><button data-do="back">Esci</button>'+
    '<div class="pr-best"></div><button data-pr="sound" class="pr-icon"></button></div>'+
    '<div class="pr-title">Mundo <span>Sprint</span></div><div class="pr-tools"><div class="pr-collection">'+bookButton+
    '<button data-pr="style" aria-label="Guardaroba" aria-haspopup="dialog">'+shirt+'</button></div>'+
    '<button data-pr="continue" hidden>Riprendi</button></div>'+
    '<div class="pr-choice"><div class="pr-cities">'+
      '<button data-pr="prev" aria-label="Città precedente">'+arrows.left+'</button><div aria-live="polite"><div class="pr-city"></div><div class="pr-country"></div></div>'+
      '<button data-pr="next" aria-label="Città successiva">'+arrows.right+'</button></div>'+
      '<div class="pr-start" role="status">'+gesture('up')+'<bdi>Scorri in su per partire</bdi></div></div></div>'+
  '<div class="pr-weather" hidden></div><div class="pr-game" hidden><div class="pr-bar">'+
    '<div class="pr-pill pr-meter"><span class="pr-name"></span><span class="pr-distance" data-i18n-skip></span><span class="pr-speed"></span><div class="pr-track"></div><div class="pr-race" hidden data-i18n-skip dir="ltr">'+flag+'<bdi></bdi></div></div>'+
    '<div class="pr-pill pr-stars">'+star+'<span class="pr-total" data-i18n-skip></span><span class="pr-value" data-i18n-skip></span><i class="pr-chain" aria-hidden="true"></i></div>'+
    '<div class="pr-skill" hidden role="status" data-i18n-skip><bdi></bdi><i aria-hidden="true">'+crownIcon+'</i><strong dir="ltr">+'+DODGE_BONUS+star+'</strong></div>'+
    '<button data-pr="pause" class="pr-icon" aria-label="Pausa">'+icon('<path d="M8 5v14m8-14v14" stroke-width="5"/>')+'</button>'+
    '</div>'+boost+
    '<div class="pr-ward" hidden><svg viewBox="0 0 32 34" aria-hidden="true"><path fill="#15c6ba" stroke="#fff5a8" stroke-width="2.2" d="M16 2Q23 6 29 6V15Q29 25 16 32Q3 25 3 15V6Q9 6 16 2Z"/><path fill="none" stroke="#2b1957" stroke-width="3.5" d="m9 15 5 5 9-10"/></svg><span>Scudo</span></div>'+
    '<div class="pr-song" hidden role="status"><b data-i18n-skip>Prendi 3 note per uno scudo</b><div dir="ltr" aria-hidden="true"><i>♪</i><i>♪</i><i>♪</i></div></div>'+
    '<div class="pr-tip" role="status" hidden></div>'+
    '</div>'+
  '<div class="pr-cover" hidden><div class="pr-sheet">'+
    '<div aria-live="polite"><div class="pr-head"></div><div class="pr-score"></div><div class="pr-duel" data-i18n-skip hidden>'+flag+'<strong></strong><bdi dir="ltr"></bdi></div><div class="pr-stat"></div><div class="pr-earned" hidden>'+crownIcon+'<span>Corone</span> <b></b></div><div class="pr-records"></div><div hidden class="pr-bis-result" data-i18n-skip></div> <div hidden class="pr-chord-result" data-i18n-skip></div></div>'+
    '<div hidden class="pr-mission"><div>'+crownIcon+'<span></span><b dir="ltr"></b></div>'+
      '<div><span><i></i>1 cristallo</span><span><i></i>3 note</span><span><i></i>Zero urti</span><span><i></i>Supera l’arco</span></div></div>'+
    '<div class="pr-info"></div><div class="result-menu"><div><div class="pr-restart">'+
    '<button data-pr="rematch" class="pr-go" hidden><span>Stessa strada</span><strong dir="ltr">'+flag+'<bdi data-i18n-skip></bdi></strong></button>'+
    '<button class="pr-go" data-pr="again"></button>'+
    '<button data-pr="reward" aria-haspopup="dialog" hidden>'+cardIcon+'<span>Apri la cartolina</span><bdi></bdi></button>'+
    '<button class="pr-trip" data-pr="trip" data-i18n-skip hidden>'+
      '<span class="pr-scene" aria-hidden="true"></span>'+
      '<span class="pr-ticket"><span><i aria-hidden="true"></i><b></b> <bdi dir="ltr"></bdi></span><strong></strong><span></span></span>'+
      arrows.right+'</button>'+
    '<div class="pr-complete" role="status" hidden>'+crownIcon+'<span>Passaporto completo!</span></div>'+
    '<button data-pr="drill" hidden>Rifai la mossa</button>'+
    '<button data-pr="watch">↻ Rivedi</button></div><button hidden data-pr="ghost">Sfida il record</button>'+
    '<button hidden data-pr="style" aria-haspopup="dialog">'+shirt+'<span>Nuovo completo</span></button>'+
    '<div class="pr-share"></div><div class="pr-row"><button data-pr="home">Cambia città</button><button data-do="back">Esci</button></div></div></div>'+
  '</div></div></div>';

export function mount(root,house){
  root.classList.add('running');
  root.innerHTML=markup;
  const get=selector=>root.querySelector(selector);
  const el=name=>get('.pr-'+name);
  // One formatter per game, including shared routes, replays and clips.
  const points=new Intl.NumberFormat(window.GameI18n?.locale||'it').format;
  const rate=value=>'×'+points(value/100);
  const distanceLabel=n=>points(n)+' m';
  const difference=n=>(n<0?'−':n>0?'+':'')+distanceLabel(Math.abs(n));
  const canvas=get('canvas'),bestKey='record.'+house.number;
  const book=passport(root,k=>read(k+'.'+house.number),(k,s)=>save(k+'.'+house.number,s),to=>{
    if(state==='home'){city=to;show('home');}
  });
  let scene,dresser,loading=false,retries=0;
  try{scene=new Scene(canvas,false,book.worn);}
  catch(error){
    console.warn('Mundo Sprint 3D',error);
    root.innerHTML='<div class="cup-body"><h2>Mundo Sprint</h2><p>Il browser non ha avviato il 3D. Per giocare serve WebGL. Prova a chiudere le altre schede e riprova.</p>'+
      '<button data-do="retrySprint">Riprova</button> <button data-do="back">Esci</button></div>';
    return;
  }
  const home=el('home'),panel=el('cover'),hud=el('game'),sound=get('[data-pr=sound]');
  const resume=get('[data-pr=again]'),drill=get('[data-pr=drill]');
  const rematch=get('[data-pr=rematch]'),trip=el('trip'),tripArt=stampArt();
  let destination,tripFrame;
  let lesson,practiceTries=0;
  const duel=el('duel'),race=el('race'),gap=race.querySelector('bdi');
  const meters=el('distance'),name=el('name'),count=el('total'),tip=el('tip');
  const speed=el('speed'),value=el('value'),track=el('track');
  const scoreKey='score.'+house.number;
  let highScore=Number(read(scoreKey))||0;
  const cleanup=[];
  function on(node,type,callback){
    node.addEventListener(type,callback);
    cleanup.push(()=>node.removeEventListener(type,callback));
  }
  let run,seed,city=history.state?.invite?.extra??0,state='home',startSwipe,frame,last=0,clock=0,idle=0,fresh=false;
  let previousOpening,preview,playFrom=0;
  const budget=new FrameBudget([scene.quality,.83,.67,.58].filter((v,i,list)=>v<=scene.quality&&list.indexOf(v)===i),!!window.Salone?.settings.battery,
    window.Salone?.trial?.channel('sprint',window.Salone.settings));
  const report=()=>window.Salone?.measure?.('Mundo Sprint',budget.report());
  const storedBest=Number(read(bestKey));
  let best=eligible(storedBest)?storedBest:0,learn=!read('imparato'),enabled=MundoPlay.sprintEnabled(),audio,output;
  const chain=el('chain'),power=el('power'),charge=power.querySelector('i');
  const skill=el('skill'),seal=el('seal');
  const ward=el('ward'),song=el('song'),beats=song.querySelectorAll('i');
  let lastSong,lastStep=-1,lastLane,lastWarning,lastOffer,lastChord,lastBis=-1,lastEnding=false;
  let trace,inputs,tick,learning,acc=0,lastChain=-1,course='';
  const ghostKey='traccia.'+house.number;
  const progressKey='continua2.'+house.number;
  const continueButton=get('[data-pr=continue]');
  const invited=!!history.state?.invite;
  const progress=progressSlot(!invited&&'sprint.'+progressKey);
  const autosave=idleSave(remember);
  let savedRun,restoring=false,exportDialog;
  function remember(){
    if(invited||tick<1||run.dead||!['play','paused'].includes(state))return;
    if(!inputs||tick>216000){if(savedRun)forget();return;}
    savedRun={seed,city,tick,learning,course,inputs,distance:Math.floor(run.distance)};
    if(run.rematch)savedRun.rematch=run.rematch;
    else if(run.ghost)savedRun.match=true;
    progress.write(JSON.stringify(savedRun));
  }
  function forget(){
    if(invited)return;
    savedRun=null;progress.write('');
  }
  function offer(){
    if(!invited){
      if(!progress.current())progress.refresh();
      try{savedRun=JSON.parse(progress.value??read(progressKey));}catch{savedRun=null;}
    }
    continueButton.hidden=!savedRun||!Number.isInteger(savedRun.city)||!cities[savedRun.city]||!Number.isInteger(savedRun.distance);
    if(!continueButton.hidden)continueButton.textContent=(window.GameI18n?.t('Riprendi')??'Riprendi')+' · '+cities[(savedRun.city+Math.floor(Math.max(0,savedRun.distance)/LEG))%cities.length].name+' · '+savedRun.distance+' m';
  }
  function finishSeek(){
    restoring=false;home.inert=false;continueButton.disabled=false;
    continueButton.removeAttribute('aria-busy');
    continueButton.style.removeProperty('--progress');
  }
  function stopSeek(){
    if(!restoring)return;
    cancelAnimationFrame(frame);
    finishSeek();offer();
  }
  function restore(){
    if(!savedRun||restoring||state!=='home'||scene.stage.gl.isContextLost())return;
    const job=reconstruct(savedRun,MundoPlay.random);
    if(!job){forget();continueButton.hidden=true;return;}
    unlock();restoring=true;home.inert=true;continueButton.disabled=true;
    continueButton.setAttribute('aria-busy','true');
    cancelAnimationFrame(frame);
    function seek(){
      if(state!=='home'||!restoring)return;
      const limit=performance.now()+7;
      scene.prepareResume(savedRun);
      while(!job.advance()){
        if(performance.now()>=limit){
          continueButton.style.setProperty('--progress',job.frame/savedRun.tick);
          frame=requestAnimationFrame(seek);return;
        }
      }
      finishSeek();
      if(job.run.dead||Math.floor(job.run.distance)!==savedRun.distance){
        forget();show('home');return;
      }
      ({seed,city,tick,learning,inputs}=savedRun);
      run=job.run;course=run.course;trace=job.trace;acc=0;budget.clear();
      const savedGhost=savedRun.match&&bestGhost();
      setTarget(savedGhost&&savedGhost.seed===seed&&savedGhost.city===city&&(savedGhost.course||'')===course?savedGhost:null,null,savedMark(savedRun.rematch));
      previousOpening=run.firstMove;
      previousLeg=lastMeter=lastCount=-1;lastCue=null;scene.reset(run.distance);
      show('play');
    }
    frame=requestAnimationFrame(seek);
  }
  function bestGhost(){
    try{
      const data=JSON.parse(read(ghostKey));
      if(Number.isInteger(data?.seed)&&data.seed>=0&&data.seed<=0xffffffff&&
        Number.isInteger(data.city)&&!!cities[data.city]&&courses.includes(data.course??'')&&
        validPath(data.path))return data;
    }catch{}
  }
  let lastMeter=-1,lastCount=-1,lastCue,notice='',expires=0,previousLeg=-1,hasWeather=false;
  // Keep the text node alive between metres instead of removing it and
  // rebuilding the inline content of the score bar on every update.
  function setText(node,s){
    const first=node.firstChild;
    if(!first||first.nodeType!==3||first.nextSibling){node.textContent=s;return;}
    if(first.data!==s)first.data=s;
  }
  // The target belongs to this attempt. A later record, replay, or
  // invitation in another city must not move its finish line.
  function setTarget(ghost,invite,mark){
    const opponent=!ghost&&invite?.extra===city?invite:null;
    run.rematch=opponent||ghost?undefined:mark;
    const path=run.rematch?.path??ghost?.path??opponent?.ghost;
    if(path?.length&&path.every(v=>Number.isInteger(v)&&v>=0&&v<=24))run.ghost=path;
    run.friend=!!opponent&&eligible(opponent.metres);
    // Older links only specify footprints, which may be truncated.
    run.target=opponent?(run.friend?opponent.metres:0):(run.rematch?.metres??best);
    run.passed=!!run.target&&run.distance>=run.target+1;
    lastMeter=-1;
  }
  function showGap(current,live){
    const delta=Math.floor(current.distance)-current.target;
    const visible=!!current.target&&(current.friend||!!current.ghost||delta>=-50&&delta<=current.speed*2);
    if(race.hidden===visible){
      race.hidden=!visible;
      hud.toggleAttribute('data-race',visible);
    }
    if(!visible)return;
    const won=delta>0;
    race.toggleAttribute('data-won',won);
    race.toggleAttribute('data-near',!won&&delta>=-10);
    // On a rematch count down to the actual flag, one metre past a tie.
    setText(gap,won?'✓ '+difference(delta):current.rematch?difference(delta-1):delta?difference(delta):'=');
    if(live&&won&&!current.passed){
      current.passed=true;
      if(current.rematch)message('Bandiera conquistata!',1.25);
      note(784,.14);note(1175,.18,.09);note(1568,.22,.18);
      MundoPlay.pulse([16,45,24]);scene.burst(current);
    }
  }
  function showDuel(ended,distance){
    duel.hidden=!run.target||!run.friend&&!run.ghost&&!ended;
    if(duel.hidden)return;
    const delta=distance-run.target;
    if(run.rematch){
      const flags=run.rematch.flags+Number(delta>0);
      duel.toggleAttribute('data-won',delta>0);
      duel.toggleAttribute('data-near',delta===0);
      const title=delta>0?'Bandiera conquistata!':ended?'Alla bandiera':'Stessa strada';
      setText(duel.querySelector('strong'),translate(title));
      setText(duel.querySelector('bdi'),(flags?'×'+points(flags)+' · ':'')+
        (delta>0?difference(delta):ended?difference(delta-1):distanceLabel(run.target+1)));
      return;
    }
    const status=run.friend?'Amico':'Record';
    const title=!ended?status:delta===0?'Pareggio':run.friend?
      (delta>0?'Sfida vinta':'Sfida persa'):delta>0?status:'Dal record';
    duel.toggleAttribute('data-won',ended&&delta>0);
    duel.toggleAttribute('data-near',ended&&!delta);
    setText(duel.querySelector('strong'),translate(title));
    setText(duel.querySelector('bdi'),!ended||!delta?distanceLabel(run.target):difference(delta));
  }
  function showSound(){
    sound.setAttribute('aria-label',enabled?'Disattiva suoni':'Attiva suoni');
    sound.innerHTML=icon('<path fill="currentColor" d="M4 10h3l5-5v14l-5-5H4z"/>'+(enabled?'<path d="M16 8q4 4 0 8M19 5q7 7 0 14" stroke-width="2"/>':'<path d="m16 10 5 5m0-5-5 5" stroke-width="2"/>'));
  }
  function unlock(){
    if(!enabled)return;
    // The effects context belongs to the room. Sprint owns only its
    // output so that leaving or muting also silences scheduled chords.
    const shared=MundoPlay.effects();
    if(!shared){enabled=false;showSound();return;}
    if(audio!==shared||!output){
      output?.disconnect();
      audio=shared;
      output=audio.createGain();
      output.connect(audio.destination);
    }
  }
  function note(hz,duration=.11,delay=0){
    if(!audio||!enabled)return;
    const time=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
    osc.frequency.value=hz;
    gain.gain.setValueAtTime(.001,time);
    gain.gain.exponentialRampToValueAtTime(.08,time+.012);
    gain.gain.exponentialRampToValueAtTime(.001,time+duration);
    osc.connect(gain);gain.connect(output);osc.start(time);osc.stop(time+duration);
  }
  function message(text,seconds){
    notice=text;expires=run.clock+seconds;
  }
  function signal(event,at){
    if(event==='bell'){
      note(1046,.24);note(1568,.17,.015);note(2093,.23,.09);
      MundoPlay.pulse([14,42,10]);scene.burst(run);return;
    }
    if(event==='ring'){
      note(1175,.12);note(1480,.14,.08);MundoPlay.pulse(12);scene.burst(run);return;
    }
    if(event==='rings'){
      message('ringPair',1.25);
      note(1976,.15,.23);note(2349,.17,.31);
      MundoPlay.pulse([12,36,26,48,15]);return;
    }
    if(event==='leap'||event==='glide'){
      const high=event==='leap';
      note(high?1175:880,.1);note(high?1568:659,.17,.078);
      MundoPlay.pulse(high?[14,30,20]:[23,30,9]);scene.burst(run);return;
    }
    if(event==='dodge'){
      note(1175,.09);note(1568,.11,.056);note(2349,.17,.112);
      MundoPlay.pulse([9,22,15]);scene.burst(run);return;
    }
    if(event==='graze'){
      note(294,.08);note(196,.17,.055);
      MundoPlay.pulse([24,25,9]);return;
    }
    if(event==='wing'){
      // At the portico the next directions already occupy the bottom
      // panel. Keep the bonus in the score area instead.
      if(run.porticoAt!==run.clock)message('★ +'+WING_BONUS+'   ·   '+translate('Punti')+' +'+points(WING_BONUS*run.starValue*run.multiplier),1.1);
      note(1319,.12);note(1661,.12,.064);note(1976,.18,.128);
      MundoPlay.pulse([11,28,11,28,18]);return;
    }
    if(event==='drum'){
      note(at?196:147,.14);note(at?392:294,.075,.012);
      return;
    }
    if(event==='ticket'){
      const second=run.bridges[0].tickets===2;
      note(second?988:740,.16);note(second?1480:1109,.16,.065);
      MundoPlay.pulse(second?[14,32,14]:12);scene.burst(run);return;
    }
    if(event==='charge'){
      note(1175,.075);note(1568,.085,.042);MundoPlay.pulse(14);
      return;
    }
    if(event==='market'){
      message(translate('Mercato')+' · +'+MARKET_BONUS+' ★',1);
      note(880,.11);note(1109,.13,.06);note(1319,.16,.12);
      MundoPlay.pulse([12,28,12]);scene.burst(run);return;
    }
    if(event==='flash'){
      message('railWon',1.18);
      note(988,.11);note(1319,.13,.06);note(1760,.16,.12);note(2349,.17,.19);
      MundoPlay.pulse([14,30,12,30,23]);scene.burst(run);return;
    }
    if(event==='express'){
      const text='Tram superato · +3 stelle';
      message(window.GameI18n?.t(text)??text,1.18);
      note(988,.11);note(1319,.14,.08);note(1760,.19,.16);
      MundoPlay.pulse([12,36,22]);scene.burst(run);return;
    }
    if(event==='note'){
      const hz=pitchFor(run.songs[0].city,at,run.course);
      note(hz,.24);note(hz*2,.09,.028);
      if(at!==1||!run.songs[0].played)MundoPlay.pulse(12);
      scene.burst(run);return;
    }
    if(event==='chord'){
      const hz=pitchFor(at,1,run.course);
      note(hz*1.25,.25,.035);note(hz*1.5,.28,.065);
      MundoPlay.pulse([12,38,18]);return;
    }
    if(event==='bis'){
      message(translate('Bis · Una stella extra per fila'),1.25);
      note(1568,.11,.13);note(1976,.15,.21);
      MundoPlay.pulse([12,36,14]);return;
    }
    if(event==='bisEnd'){
      if(at===BIS_ROWS){
        note(2093,.13,.09);note(2637,.14,.18);
        MundoPlay.pulse([12,35,19,46,16]);
      }
      message(translate(at===BIS_ROWS?'Bis':'Bis interrotto')+' +'+at+' ★',1.22);return;
    }
    if(event==='encore'){
      message('Melodia completa · +5 stelle',1.25);
      note(1175,.18,.13);note(1760,.24,.21);MundoPlay.pulse([12,36,12]);return;
    }
    if(event==='shield'){
      message('Scudo attivo · Ti salva da un urto',1.45);
      note(1046,.17,.13);note(1568,.22,.21);MundoPlay.pulse([14,42,18]);return;
    }
    if(event==='save'){
      message('Scudo usato · Continua a correre!',1.25);
      note(784,.09);note(523,.12,.07);note(392,.14,.13);
      MundoPlay.pulse([32,48,18]);scene.burst(run);return;
    }
    if(event==='gold'){
      // An exit belongs to the city we just crossed, not the incoming one.
      const place=(city+at)%cities.length;
      book.award(place,2,run.cleanSweep);
      note(1319,.18,.165);
      if(run.cleanSweep){
        note(1568,.17,.27);note(2093,.28,.39);
        MundoPlay.pulse([12,55,12,55,28]);
      }
      return;
    }
    if(event==='gem'&&run.travel){
      const place=(city+run.leg)%cities.length;
      book.award(place,1);
      note(1568,.16,.15);
      MundoPlay.pulse([12,36,26]);
    }
    if(event==='ramp'||event==='under'){
      // The route is now fixed. Play the interval in the direction
      // of the swipe, never on a preview, a replay or a missed turn.
      const rise=event==='ramp';
      note(rise?659:988,.1);note(rise?988:659,.11,.08);
      MundoPlay.pulse(rise?16:[9,38,9]);return;
    }
    if(event==='hit'){MundoPlay.pulse(36);note(116,.29);return;}
    if(event==='bonus'){
      if(highScore&&run.score>highScore&&run.score-run.starValue*run.multiplier<=highScore)message('Nuovo record!',1.1);
      note(1175,.085);note(1568,.105,.05);scene.burst(run);
      return;
    }
    if(run.chain===5||run.chain===10){
      // The fifth star follows the launch by just 0.37 s. Leave its
      // reward readable. The multiplier also changes in the score pill.
      if(!run.launch||run.distance>=24||run.clock-run.wingAt>=.7)message('Combo ×'+run.multiplier,1);
      MundoPlay.pulse([12,36,18]);
      note(1047,.13,.06);note(1319,.14,.12);
    }
    if(event==='gem'){message((window.GameI18n?.t('Scorciatoia')??'Scorciatoia')+' · +2 m · ★ +'+run.starValue*run.multiplier*2,1.15);note(1047,.14,.08);}
    if(!(event==='gem'&&run.travel)&&run.stars%5===0&&run.chain!==5&&run.chain!==10)MundoPlay.pulse();
    if(run.score>highScore&&highScore&&run.score-run.starValue*run.multiplier*(event==='gem'?2:1)<=highScore)message('Nuovo record!',1.1);
    scene.burst(run);
    note(run.bisLeft?880*Math.pow(2,(BIS_ROWS-run.bisLeft)/12):[523,659,784,880,1046][(run.stars-1)%5]);
  }
  function showChain(current){
    const remaining=current.bisLeft;
    // A dodge or slide can take priority over the bottom message.
    // Keep the outcome visible on the score until the cue has passed.
    const ending=current.bisEnding,complete=current.bisEarned===BIS_ROWS;
    const badge=value.parentElement;
    badge.toggleAttribute('data-bis',!!remaining||ending);
    badge.toggleAttribute('data-bis-miss',ending&&!complete);
    const level=remaining||ending?'bis':String(current.multiplier);
    if(chain.dataset.multiplier!==level)chain.dataset.multiplier=level;
    if(ending){
      setText(value,(complete?'✓ ':'× ')+translate('Bis')+' \u2066+'+current.bisEarned+' ★\u2069');
      chain.style.transform='scaleX('+current.bisEarned/BIS_ROWS+')';
      return;
    }
    if(remaining){
      const collected=BIS_ROWS-remaining;
      setText(value,translate('Bis')+' \u2066+'+collected+'/'+BIS_ROWS+' ★\u2069');
      chain.style.transform='scaleX('+collected/BIS_ROWS+')';
      return;
    }
    const bonus=current.multiplier>1;
    setText(value,bonus?'★ +'+current.starValue+' ×'+current.multiplier:translate('+'+current.starValue+' per stella'));
    chain.style.transform='scaleX('+Math.min(1,current.chain/10)+')';
  }
  function showPower(current){
    const active=current.magnet>0;
    if(power.hidden===active)power.hidden=!active;
    if(ward.hidden===current.ward)ward.hidden=!current.ward;
    const leap=current.leapAt>current.dodgeAt&&current.clock-current.leapAt<1;
    const wing=current.porticoAt!==undefined&&current.clock-current.porticoAt<.85;
    const bell=current.clock-current.bellAt<.96&&current.bellAt>=current.dodgeAt;
    const showSkill=bell||wing||leap||current.clock-current.dodgeAt<1;
    if(skill.hidden===showSkill)skill.hidden=!showSkill;
    if(showSkill){
      const brushed=!bell&&!wing&&!leap&&!!current.brushSide;
      const label=bell?'Campana':wing?'Stella alata':leap?'Nastro':brushed?'Di striscio!':'All’ultimo!';
      if(skill.dataset.event!==label){
        skill.dataset.event=label;
        skill.toggleAttribute('data-contact',brushed);
        setText(skill.firstChild,translate(label));
        skill.lastChild.firstChild.nodeValue='+'+(bell?BELL_BONUS:wing?WING_BONUS:leap?RIBBON_BONUS:DODGE_BONUS);
      }
      // A stamp and shield can occupy two rows just after the arch.
      const level=!seal.hidden&&current.ward?'2':active||current.ward||!seal.hidden?'1':'0';
      if(skill.dataset.level!==level)skill.dataset.level=level;
    }
    const s=current.promptedSong;
    const visible=!!s;
    if(song.hidden===visible)song.hidden=!visible;
    if(visible){
      const drum=s.drum;
      const warning=!!drum&&!drum.done&&current.lane===drum.x;
      const eta=(s.at[2]-current.distance)/current.speed;
      // Present the two exits in their actual left/right order. The
      // second beat can be taken from either side. Keep the centre
      // drum warning and third-beat Encore directions independent.
      const fork=s.chord&&!warning&&s.step<2;
      const chord=fork?(s.step===0?'preview':!current.lane?'both':
        current.lane!==s.chord?'single':current.duck>0?'sliding':
        s.at[1]-current.distance<=current.speed*.68?'down':'wait'):'';
      const offer=!fork&&!warning&&current.bisOffer?
        (s.step===2&&eta<=.66&&eta>=.19&&!current.jump?'jump':'choice'):'';
      const changed=lastSong!==s||lastStep!==s.step||lastWarning!==warning||offer!==lastOffer||chord!==lastChord;
      if(changed){
        lastOffer=offer;lastChord=chord;
        song.classList.toggle('pr-chord',!!chord);
        song.classList.toggle('pr-bis',!!offer);
        song.classList.toggle('pr-dodge',warning);
        const label=song.querySelector('b');
        if(warning){
          label.dir='auto';
          const alert='Schiva il tamburo';
          label.textContent=window.GameI18n?.t(alert)??alert;
        }else if(chord){
          label.dir='ltr';
          const left=s.chord===-1;
          const choose=chord==='both';
          const plain='<span data-note="plain">'+(!left&&choose?arrows.left:'')+'♪'+(left&&choose?arrows.right:'')+'</span>';
          const extra='<span data-note="gold">'+(left&&choose?arrows.left:'')+'♫ <bdi></bdi> +'+CHORD_BONUS+' ★'+(!left&&choose?arrows.right:'')+'</span>';
          label.innerHTML=left?extra+plain:plain+extra;
          label.querySelector('bdi').textContent=translate('Scivola');
          label.firstElementChild.toggleAttribute('data-selected',s.step===1&&current.lane===-1);
          label.lastElementChild.toggleAttribute('data-selected',s.step===1&&current.lane===1);
        }else if(offer){
          label.dir='auto';
          label.textContent=translate('Terza nota · +5 ★')+'\n'+
            (offer==='jump'?'↑ '+translate('Salta per il Bis'):translate('Salto · fino a 10 ★'));
        }else if(s.chord&&s.step===2&&!(s.mask&2)){
          label.dir='auto';label.textContent=translate('Nota persa');
        }else if(s.hits<s.step){
          label.dir='ltr';
          label.textContent='♪ = ★ +'+current.starValue*current.multiplier;
        }else{
          label.dir='auto';
          const goal=current.ward?'Prendi 3 note per 5 stelle extra':'Prendi 3 note per uno scudo';
          label.textContent=window.GameI18n?.t(goal)??goal;
        }
        for(let i=0;i<3;i++){
          const picked=!!(s.mask&(1<<i));
          beats[i].className=picked?'caught':i<s.step?'miss':i===s.step?'next':'';
          const prize=i===1&&s.played;
          beats[i].classList.toggle('pr-double',!!prize);
          beats[i].textContent=prize?'+'+CHORD_BONUS+'★':picked?'✓':i<s.step?'×':'♪';
        }
      }
      if(changed||lastLane!==current.lane){
        // Never send someone across a central drum from the far side.
        // They can rejoin on the next beat without making a double swipe.
        const dir=s.lanes[s.step]-current.lane;
        const across=drum&&!s.step&&Math.abs(dir)>1;
        beats[s.step].innerHTML=chord&&s.step===1?
          (chord==='down'?arrows.down:chord==='single'?'♪':'♫'):
          dir&&!across?arrows[dir<0?'left':'right']:'♪';
        lastSong=s;lastStep=s.step;lastLane=current.lane;lastWarning=warning;
      }
    }
    if(active)charge.style.transform='scaleX('+(current.magnet/MAGNET)+')';
  }
  function updateHud(){
    book.update(run,(city+run.leg)%cities.length);showPower(run);
    if(run.leg!==previousLeg){
      const place=cities[(city+run.leg)%cities.length];
      previousLeg=run.leg;
      const rain=['manor','brick','loft'].includes(place.style)||place.country==='Inghilterra';
      const petals=place.country==='Giappone'||place.country==='Francia';
      const weather=el('weather');
      hasWeather=rain||petals;
      weather.hidden=scene.reduced||scene.quality<.92||!hasWeather;
      weather.className='pr-weather '+(rain?'rain':'petals');
      setText(name,place.name);
      setText(speed,rate(run.starValue));
      lastChain=-1;
      if(run.leg>0){
        if(!run.crownedAtExit)MundoPlay.pulse(22);
        note(784);note(1046,.15,.08);
        message(place.name+' · '+place.country+'\nVelocità '+rate(run.starValue)+'  ·  ★ +'+run.starValue,1.65);
      }
    }
    if(learn&&learning&&!run.learn){learn=false;save('imparato','1');}
    if(lastChain!==run.chain||lastBis!==run.bisLeft||lastEnding!==run.bisEnding){
      lastChain=run.chain;lastBis=run.bisLeft;lastEnding=run.bisEnding;
      showChain(run);
    }
    if(Math.floor(run.distance)!==lastMeter){
      lastMeter=Math.floor(run.distance);
      showGap(run,true);
      setText(meters,distanceLabel(lastMeter));
      track.style.transform='scaleX('+(lastMeter%LEG/LEG)+')';
    }
    if(lastCount!==run.score){
      lastCount=run.score;
      setText(count,points(run.score));
    }
    const b=run.bridges[0],approach=b&&(b.z-run.distance)/b.size;
    const hint=run.viaducts?run.bridgeHint:b?.first&&approach>0&&approach<16?'Sali sulla rampa per il cristallo':
      b?.first&&b.up&&approach< -5&&approach> -17?'Al centro, poi salta':'';
    const fork=run.leg===0?run.forkHint:'';
    const market=run.marketHint;
    const saved=run.saves&&run.clock-run.saving<1.12;
    const cue=!song.hidden?'':run.cue||run.launchHint||run.openingHint||run.porticoHint||run.railHint||run.ribbonHint||run.wingHint||hint||fork||run.bellHint||(market?'market':'')||(saved?'Scudo usato · Continua a correre!':run.clock<expires?notice:'');
    if(cue!==lastCue){
      tip.hidden=!cue;
      tip.dataset.cue=cue;
      tip.removeAttribute('aria-label');
      tip.removeAttribute('data-lane');
      const teaching=!!(run.learn&&run.cue===cue&&hints[cue]);
      tip.toggleAttribute('data-teaching',teaching);
      if(hints[cue])tip.innerHTML=teaching?gesture(cue)+'<bdi>'+hints[cue]+'</bdi>':arrows[cue]+hints[cue];
      else if(cue==='bell'||cue==='bellUp'){
        const up=cue==='bellUp';
        tip.innerHTML=(up?arrows.up:'')+'<bdi data-i18n-skip></bdi><bdi>+'+BELL_BONUS+'</bdi>'+star;
        tip.querySelector('bdi').textContent=translate(up?'In su · salta':'Campana');
      }else if(cue==='market'){
        tip.innerHTML=[-1,0,1].map(x=>{
          if(x===market.bypass)return '<b class="pr-open">✓</b>';
          const extra=x===market.x;
          const arrow=arrows[extra===market.slide?'down':'up'];
          return extra?'<b class="pr-triple">'+arrow+' +'+MARKET_BONUS+star+'</b>':'<b>'+arrow+'</b>';
        }).join('');
        tip.setAttribute('aria-label',translate('Mercato')+' · '+translate(market.slide?'In giù · scivola':'In su · salta')+' +'+MARKET_BONUS+' ★');
      }else if(cue.startsWith('ribbon')){
        // The rewards are visible first. Only show swipe directions
        // once they will last until the runner reaches the ribbon.
        const ready=cue!=='ribbon';
        const up=cue!=='ribbonOnlyDown'&&cue!=='ribbonDown';
        const down=cue!=='ribbonOnlyUp'&&cue!=='ribbonUp';
        tip.innerHTML=(up?'<b>'+(ready?arrows.up:'')+'<bdi>+'+RIBBON_BONUS+'</bdi>'+star+'</b>':'')+
          (down?'<b class="pr-prize">'+(ready?arrows.down:'')+powerIcon+'<bdi>Calamita</bdi></b>':'');
        const label=ready?[up&&translate('In su · salta')+' +'+RIBBON_BONUS+' ★',
          down&&translate('In giù · scivola')+' · '+translate('Calamita')].filter(Boolean).join(' / '):translate('Nastro');
        tip.setAttribute('aria-label',label);
      }else if(cue.startsWith('ring')){
        const pair=cue==='ringPair';
        const dir=cue==='ringLeft'?arrows.left:cue==='ringRight'?arrows.right:'';
        tip.innerHTML=dir+ring+(pair?ring:'')+'<bdi data-i18n-skip></bdi>';
        tip.lastChild.textContent=pair?translate('Due anelli · +6 stelle'):translate('Segui gli anelli');
      }else if(cue.startsWith('roof')){
        const direction=cue.slice(4).toLowerCase();
        const text=direction==='up'?'In su · salta':direction==='down'?'In giù · scivola':'Cristallo';
        tip.innerHTML=(b?.hitRing?ring:'')+arrows[direction]+'<bdi data-i18n-skip></bdi>'+diamond;
        tip.querySelector('bdi').textContent=translate(text);
      }else if(cue.startsWith('launch')){
        const side=cue==='launchLeft'?'left':cue==='launchRight'?'right':'';
        const title=translate('Stella alata');
        tip.innerHTML=(side?arrows[side]:'')+'<bdi data-i18n-skip></bdi>'+(side?'':wings);
        tip.querySelector('bdi').textContent=title;
        if(side)tip.setAttribute('aria-label',title+' · '+translate(side==='left'?'Sinistra':'Destra'));
      }else if(cue==='wingUp'||cue==='wingDown'){
        const up=cue==='wingUp';
        tip.innerHTML=arrows[up?'up':'down']+'<bdi data-i18n-skip></bdi>'+wings;
        tip.querySelector('bdi').textContent=translate(up?'In su · salta':'In giù · scivola');
      }else if(cue==='railWon'){
        tip.innerHTML=bolt+'<bdi data-i18n-skip></bdi><strong>+'+FLASH_BONUS+star+'</strong>';
        tip.querySelector('bdi').textContent=translate('Tram lampo');
      }else if(cue==='railPreview'||cue.startsWith('railChoice')){
        const preview=cue==='railPreview';
        const dir=cue==='railChoiceRight'?'right':'left';
        const normal=preview?star+star:arrows[dir];
        tip.innerHTML='<strong>'+normal+' +3</strong><strong>'+bolt+' +'+FLASH_BONUS+'</strong><bdi data-i18n-skip></bdi>';
        tip.lastChild.textContent=translate(preview?'Poi al centro':'Al centro');
        tip.setAttribute('aria-label',translate('Prendi le due stelle sui binari. Torna al centro per 3 stelle extra. Se aspetti il fulmine prima di rientrare, ne ottieni 9.'));
      }else if(cue.startsWith('railFlash')){
        tip.innerHTML=bolt+arrows[cue==='railFlashRight'?'right':'left']+'<bdi data-i18n-skip></bdi>';
        tip.lastChild.textContent=translate('Torna al centro!');
      }else if(cue==='railOffer'||cue==='railLeft'||cue==='railRight'){
        const text=cue==='railOffer'?'Due stelle sui binari, poi al centro':'Torna al centro!';
        const symbol=cue==='railOffer'?'<strong dir="ltr">+3'+star+'</strong>':cue==='railLeft'?arrows.left:arrows.right;
        tip.innerHTML=symbol+'<bdi data-i18n-skip></bdi>';
        tip.lastChild.textContent=window.GameI18n?.t(text)??text;
      }else if(run.relay&&routes[cue]){
        tip.innerHTML=routes[cue];
        const roof=translate(cue==='rampLeft'?'Sinistra':'Destra')+' · '+translate('Rampa')+' · '+translate('In su · salta');
        const road=translate('Al centro')+' · '+translate('Portico')+' · '+translate('In giù · scivola');
        tip.setAttribute('aria-label',road+' / '+roof);
      }else if(forks[cue])tip.innerHTML=forks[cue];
      else tip.textContent=cue;
      lastCue=cue;
    }
    if(run.relay&&routes[cue]){
      const lane=String(run.lane+2);
      if(tip.dataset.lane!==lane)tip.dataset.lane=lane;
    }
  }
  function paint(){
    // The preview has already drawn the street at tick zero. Only the DOM
    // changes on the starting swipe, unless a ghost or a new street is shown.
    const homeFrame=state==='home';
    const reuse=state==='play'&&preview===run&&!tick&&!run.ghost;
    preview=homeFrame?run:null;
    if(!reuse)scene.draw(run,city,clock,homeFrame);
  }
  // A tutorial cue can wait indefinitely. Once the runner settles, only the
  // short CSS hand gesture needs to remain visible. Input wakes the 3D scene.
  let waiting=false;
  function waitForGesture(value){
    if(waiting===value)return;
    waiting=value;
    el('weather').style.animationPlayState=value?'paused':'';
    budget.reset();
    last=0;
  }
  function animate(now){
    const elapsed=last?Math.max(0,now-last):0;
    // Cap the idle preview and avoid drawing the full 3D city 120 times a
    // second on high-refresh phones. Physics still uses the entire elapsed time.
    if(state==='home'){
      if(book.open||dresser?.open||scene.reduced||budget.battery||now-idle>5500)return;
      if(now-idle<40||elapsed>0&&elapsed<40){frame=requestAnimationFrame(animate);return;}
      if(now-idle>155&&now-idle<1100&&!continueButton.hidden)scene.prepareResume(savedRun);
    }
    const previous=tick;
    // A queued callback can be stamped before the swipe or even before
    // audio setup. Keep raw frame times for diagnostics, but never charge
    // the runner for time spent in the menu.
    const active=state==='play'&&last&&last<playFrom?Math.max(0,now-playFrom):elapsed;
    const dt=Math.min(.085,active*.001);
    last=now;clock+=dt;
    if(state==='play'){
      budget.sample(elapsed);
      if(budget.scale!==scene.quality){
        scene.quality=budget.scale;scene.resize();fresh=true;
        el('weather').hidden=scene.reduced||scene.quality<.92||!hasWeather;
      }
      acc+=dt;
      // Apply swipes at the last displayed position, even on a capped phone.
      if(!budget.due(now,fresh)){frame=requestAnimationFrame(animate);return;}
      for(let n=stepsDue(acc,acc,120);n>0&&!run.dead;n--){
        run.tick(1/120,signal);tick++;acc-=1/120;
        if(tick%120===0&&!invited&&!run.dead)autosave.tick(tick/120);
        if(trace.length<180&&run.distance>=trace.length*6)trace.push(Math.round((run.x+1)*12));
      }
      fresh=false;updateHud();budget.painted(now,!run.learn);
    }
    paint();
    if(run.dead){show('end');return;}
    if(state==='play'&&tick!==previous&&run.learn&&run.cue&&!run.motion&&!run.jump&&!run.duck&&!run.settle){
      waitForGesture(true);return;
    }
    frame=requestAnimationFrame(animate);
  }
  // The ticket uses the existing passport. No progress, random number
  // or asset is consumed by looking at a suggested departure.
  function showTrip(available){
    const plan=available?book.trip(city,run.leg):null;
    destination=plan?.city;
    el('complete').hidden=plan?.goal!=='complete';
    trip.hidden=destination===undefined;
    if(trip.hidden)return;
    const pair=plan.goal==='pair',gold=pair||plan.goal==='gold',crown=plan.goal==='crown';
    const details=el('ticket'),picture=el('scene');
    trip.dataset.goal=plan.goal;
    details.querySelector('i').innerHTML=pair?cardIcon:crown?crownIcon:gold?arch:diamond;
    details.querySelector('b').textContent=translate(pair?'Cartolina':crown?'Corone':gold?'Timbri d’oro':'Timbri');
    details.querySelector('bdi').textContent=points(plan.done)+' / '+points(pair?2:cities.length);
    details.querySelector('strong').textContent=translate('Parti da {city}').replace('{city}',translate(cities[destination].name));
    details.lastElementChild.textContent=translate(pair?'Prendi il cristallo e supera l’arco per la cartolina.':crown?'Prendi il cristallo e 3 note. Supera l’arco senza urti.':
      gold?'Prendi il cristallo e supera l’arco.':'Prendi il cristallo azzurro per il timbro.');
    // Prepare the small postcard while the result buttons are locked.
    // Keep its space fixed even on a slow phone.
    picture.replaceChildren();
    function drawTrip(){
      const art=tripArt(destination);
      if(art)picture.append(art);
      else tripFrame=requestAnimationFrame(drawTrip);
    }
    tripFrame=requestAnimationFrame(drawTrip);
  }
  function showMission(touring){
    const goal=el('mission');
    goal.hidden=!run.music||touring;
    const earned=el('earned');
    earned.hidden=!run.crowns;
    if(run.crowns)earned.querySelector('b').textContent=run.crowns;
    if(goal.hidden)return '';
    const {missedGem,hint}=cityGoal(run);
    const title=goal.querySelector('span');
    title.textContent='Corona · '+cities[(city+run.leg)%cities.length].name;
    goal.querySelector('b').textContent=run.legNotes+'/3 ♪';
    const passed=[run.crystalLeg===run.leg,run.legNotes===3,!run.bumped,false];
    goal.querySelectorAll('i').forEach((icon,i)=>{
      const missed=i===0&&missedGem||i===1&&run.missedNote;
      const failed=!passed[i]&&(i===2||run.dead||missed);
      icon.textContent=passed[i]?'✓':failed?'×':'○';
      icon.className=passed[i]?'ok':failed?'lost':'';
    });
    return hint;
  }
  function courseFor(mode){
    return mode?(courses.includes(mode.course)?mode.course:''):learn?'accordi-guida':'campane';
  }
  function localSeed(route){
    const candidate=MundoPlay.seed();
    return route==='campane'||route==='risposta'||route==='rilancio'?nextStart(candidate,previousOpening,MundoPlay.random):candidate;
  }
  function show(next){
    cancelAnimationFrame(frame);
    waitForGesture(false);
    startSwipe=null;last=0;
    autosave.reset();
    cancelAnimationFrame(tripFrame);
    if(next==='paused')remember();
    if(next==='end')forget();
    state=next;
    if(next==='play'){budget.reset();fresh=false;}
    else if(next==='home')idle=performance.now();
    else report();
    home.hidden=next!=='home';hud.hidden=next!=='play';panel.hidden=!hud.hidden||!home.hidden;
    if(next!=='play')el('weather').hidden=true;
    if(!panel.hidden){
      const ended=!!run.dead,distance=Math.floor(run.distance);
      const record=ended&&distance>best;
      if(record){best=distance;save(bestKey,best);save(ghostKey,JSON.stringify({seed,city,course,path:trace}));}
      const rival=ended&&!invited?routeMark(distance,trace,run.rematch):null;
      rematch.hidden=!rival;
      resume.classList.toggle('pr-go',!rival);
      if(rival)rematch.querySelector('bdi').textContent=distanceLabel(rival.metres+1);
      const recordRun=ended&&bestGhost();
      // One button suffices when both challenges use the very same trail.
      get('[data-pr=ghost]').hidden=!recordRun||!!(rival&&rival.metres===best&&recordRun.seed===seed&&
        recordRun.city===city&&(recordRun.course??'')===course);
      get('[data-pr=watch]').hidden=!ended||!inputs;
      drill.hidden=!ended||!inputs||tick>216000;
      drill.textContent='Rifai la mossa';
      const high=ended&&run.score>highScore;
      if(high){highScore=run.score;save(scoreKey,highScore);}
      if(ended)run.finishTitle??=record&&high?'Nuovo record!':record?'Record di distanza!':
        high?'Record di punti!':'Corsa finita';
      el('head').textContent=ended?run.finishTitle:'In pausa';
      showDuel(ended,distance);
      el('score').textContent=points(distance)+' m';
      el('stat').textContent=run.stars+(run.stars===1?' stella':' stelle')+' · Punteggio '+points(run.score);
      el('records').textContent='Record '+points(best)+' m · '+points(highScore)+' punti';
      const extra=el('bis-result');
      extra.hidden=!run.bisStarts;
      if(!extra.hidden)extra.textContent=translate('Bis')+' +'+points(run.bisStars)+' ★';
      get('.pr-sheet [data-pr=style]').hidden=!ended||!book.newLook;
      const chords=el('chord-result');
      chords.hidden=!run.chords;
      if(!chords.hidden)chords.textContent='♫ '+translate('Nota doppia')+' \u2066+'+points(run.chords*CHORD_BONUS)+' ★\u2069';
      const touring=!!rival&&run.music;
      const reward=get('[data-pr=reward]');
      reward.hidden=!ended||book.reward===undefined;
      if(!reward.hidden)reward.querySelector('bdi').textContent=cities[book.reward].country;
      showTrip(touring);
      const hint=showMission(touring);
      el('info').textContent=reason[run.drum?'drum':run.tram?'tram':run.stallHit?'stall':run.fruit?'market':run.dead]||hint||
        'Scorri di lato per spostarti, in su per saltare, in giù per scivolare.';
      resume.textContent=ended?(rival?'Nuova strada':run.friend?'Rivincita':'Riprova'):'Riprendi';
      el('share').replaceChildren();
      if(ended){
        MundoPlay.actions(el('share'),{id:'sprint',title:'Mundo Sprint',value:distance,result:points(distance)+' m',
          detail:cities[city].name+' · '+points(run.score)+' punti',path:MundoPlay.link('sprint',seed,city,course)+MundoPlay.splitLink(trace,distance)});
        if(inputs&&canvas.captureStream&&window.MediaRecorder?.isTypeSupported){
          const button=document.createElement('button');
          button.textContent='Crea clip verticale';button.dataset.pr='clip';
          el('share').querySelector('.mc-links').append(button);
        }
        panel.scrollTop=0;
        window.FinePartita(panel);
      }
      return;
    }
    if(next==='home'){
      book.refresh();book.reset();
      el('start').querySelector('bdi').textContent='Scorri in su per partire';
      get('.pr-collection [data-pr=style]').toggleAttribute('data-new',!!book.newLook);
      // Preview the actual first street. No simulation ticks run in the
      // menu, so a swipe can use this exact layout and generator state.
      const invite=history.state?.invite;
      const route=courseFor(invite);
      seed=invite?.seed??localSeed(route);
      run=new Run(false,MundoPlay.random(seed),route,city);
      scene.reset();
      offer();
      el('city').textContent=cities[city].name;
      el('country').textContent=cities[city].country;
      const badge=el('best'),friend=invite?.extra===city&&eligible(invite.metres);
      badge.toggleAttribute('data-match',friend);
      badge.toggleAttribute('data-i18n-skip',friend);
      if(friend){
        badge.innerHTML=flag+'<span></span><bdi dir="ltr"></bdi>';
        badge.querySelector('span').textContent=translate('Amico');
        badge.querySelector('bdi').textContent=distanceLabel(invite.metres);
      }else badge.textContent=best?'Record '+best+' m':'MundoCity';
    }else{
      if(previousLeg===run.leg)el('weather').hidden=scene.reduced||scene.quality<.92||!hasWeather;
      updateHud();
    }
    // The first play frame is drawn by animate. Submitting the same full
    // scene twice on the starting swipe can stall a low-power GPU.
    if(next!=='play')paint();
    else playFrom=performance.now();
    frame=requestAnimationFrame(animate);
  }
  function retryStreet(){
    if(state!=='end'||invited||rematch.hidden||rematch.inert)return;
    const mark=routeMark(run.distance,trace,run.rematch);
    if(mark)start(null,mark);
  }
  function start(ghost,mark,departure){
    if(restoring||scene.stage.gl.isContextLost())return;
    unlock();forget();book.reset();
    if(ghost)city=ghost.city;
    else if(departure!==undefined)city=departure;
    const invite=history.state?.invite;
    const mode=mark?{course,seed}:ghost||invite;
    course=courseFor(mode);
    learning=learn&&hasGuidedStart(course);
    tick=acc=0;trace=[];inputs=[];budget.clear();
    if(state==='home'&&!ghost&&run.course===course&&run.startCity===city){
      run.learn=learning;
    }else{
      seed=mode?.seed??localSeed(course);
      run=new Run(learning,MundoPlay.random(seed),course,city);
    }
    if(!mode||mark)previousOpening=run.firstMove;
    previousLeg=-1;lastCue=null;lastChain=-1;
    setTarget(ghost,invite,mark);
    scene.reset();
    if(run.launch&&!mark&&!run.ghost)message('',0);
    else message(mark?'Supera le tue impronte azzurre e raggiungi la bandiera.':run.ghost?'Impronte azzurre · Traccia da battere':'Stelle +'+run.starValue+' · Cristalli +'+run.starValue*2,1.8);
    show('play');
  }
  function pause(){
    if(restoring)stopSeek();
    else if(state==='play')show('paused');
    else if(state==='watch')show('end');
    else if(state==='practice')closePractice();
  }
  function repeatGesture(){
    if(state==='practice'){lesson?.repeat();return;}
    const first=state==='home';
    if(!first&&(state!=='play'||!run.learn||!run.cue))return;
    const prompt=first?el('start'):tip,guide=prompt.querySelector('.pr-guide');
    if(!guide)return;
    const dir=first?'up':run.cue;
    setText(prompt.querySelector('bdi'),dragHints[dir]);
    // Restart only this finite CSS animation. Keep WebGL and the clock asleep.
    guide.replaceWith(guide.cloneNode(true));
  }
  function move(dir){
    if(state==='practice'){lesson?.move(dir);return;}
    if(state!=='play')return;
    if(!acceptsLessonSwipe(run,dir)){repeatGesture();return;}
    if(inputs){if(inputs.length<8192)inputs.push([tick,dir]);else inputs=null;}
    run.input(dir);fresh=true;
    if(waiting){
      waitForGesture(false);
      last=performance.now();
      frame=requestAnimationFrame(animate);
    }
  }
  function playback(){
    const s=new Run(learning,MundoPlay.random(seed),course,city);
    s.ghost=run.ghost;s.target=run.target;s.friend=run.friend;s.rematch=run.rematch;
    const moves=inputs;
    let cursor=0,i=0;
    function play(to){
      while(cursor<to&&!s.dead){
        while(moves[i]?.[0]===cursor)s.input(moves[i++][1]);
        s.tick(1/120,()=>{});cursor++;
      }
    }
    return {s,play,get tick(){return cursor;}};
  }
  function closePractice(){
    if(state!=='practice')return;
    lesson?.dispose();lesson=null;startSwipe=null;
    state='end';panel.hidden=false;
    if(!scene.stage.gl.isContextLost())paint();
    // Keep the original result, duel and share link. Do not score again.
    window.FinePartita(panel,true);
  }
  async function train(){
    if(state!=='end'||drill.disabled||drill.hidden||scene.stage.gl.isContextLost())return;
    unlock();
    const original=run;
    let failed=false;
    drill.disabled=true;drill.textContent='Caricamento…';
    try{
      const {practice}=await import('./allenamento.js?v=3'+(practiceTries?'&retry='+practiceTries:''));
      if(state!=='end'||run!==original||!canvas.isConnected||document.hidden||scene.stage.gl.isContextLost()||
        dresser?.open||exportDialog||loading)return;
      state='practice';startSwipe=null;
      panel.hidden=true;
      lesson=practice({root:panel.parentElement,clip:playback(),tick,end:run,scene,city,
        place:translate(cities[(city+run.leg)%cities.length].name)+' · \u2066'+distanceLabel(Math.floor(run.distance))+'\u2069',
        translate,gesture,hints,note,pulse:MundoPlay.pulse,exit:closePractice,battery:budget.battery});
    }catch{
      practiceTries++;
      closePractice();
      failed=true;
    }finally{
      drill.disabled=false;
      drill.textContent=failed&&run===original?'Passaggio non disponibile':'Rifai la mossa';
    }
  }
  async function exportRun(){
    if(state!=='end'||!inputs||exportDialog||scene.stage.gl.isContextLost())return;
    const dialog=exportDialog=document.createElement('dialog');
    dialog.className='mc-dialog club-replay';
    dialog.innerHTML='<header><h2>Mundo Sprint</h2><button aria-label="Chiudi">✕</button></header>'+
      '<canvas data-clip width="360" height="640"></canvas><button class="mc-go" disabled>Creo la clip…</button>';
    const close=()=>dialog.close();
    window.addEventListener('popstate',close);
    dialog.onclose=()=>{
      window.removeEventListener('popstate',close);
      dialog.remove();exportDialog=null;
    };
    dialog.querySelector('button').onclick=close;
    document.body.append(dialog);dialog.showModal();
    const make=dialog.querySelector('.mc-go');
    try{
      const {sprintClip}=await import('../giochi/clip.js?v=3');
      if(!dialog.open)return;
      sprintClip(dialog,make,scene,city,playback(),tick,()=>{
        if(!canvas.isConnected||!canvas.width||scene.stage.gl.isContextLost())return;
        scene.resize();paint();
      });
    }catch{make.textContent='Clip non disponibile';}
  }
  function watch(){
    if(state!=='end'||!inputs)return;
    const clip=playback(),movie=clip.s;
    const first=Math.max(0,tick-600);
    let time=0,stamp=0,shownLeg=-1,shownChain=-1,shownBis=-1,shownEnding=false,shownMetre=-1;
    state='watch';panel.hidden=true;hud.hidden=false;book.reset(true);
    tip.hidden=false;tip.dataset.cue='';tip.removeAttribute('data-teaching');tip.textContent='Replay';
    scene.reset();
    function draw(now){
      if(state!=='watch')return;
      const until=performance.now()+5;
      if(clip.tick>=first){time+=stamp?Math.min(70,now-stamp):0;stamp=now;}
      const target=Math.min(tick,first+Math.floor(time*.12));
      while(clip.tick<target&&!movie.dead){
        clip.play(Math.min(target,clip.tick+120));
        if(performance.now()>until)break;
      }
      if(clip.tick>=first){
        scene.draw(movie,city,movie.clock,false);showPower(movie);tip.hidden=!song.hidden;
        if(movie.leg!==shownLeg||movie.chain!==shownChain||movie.bisLeft!==shownBis||movie.bisEnding!==shownEnding){
          shownBis=movie.bisLeft;shownEnding=movie.bisEnding;
          showChain(movie);
          setText(name,cities[(city+movie.leg)%cities.length].name);
          setText(speed,rate(movie.starValue));
          shownLeg=movie.leg;shownChain=movie.chain;
        }
        track.style.transform='scaleX('+(movie.distance%LEG/LEG)+')';
        if(shownMetre!==Math.floor(movie.distance)){
          shownMetre=Math.floor(movie.distance);
          showGap(movie,false);
          setText(meters,distanceLabel(shownMetre));
        }
        setText(count,points(movie.score));
      }
      if(movie.dead||clip.tick>=tick){
        lastMeter=lastCount=lastChain=-1;updateHud();show('end');return;
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  async function dress(button){
    if(restoring||loading||!['home','end'].includes(state)||book.open||scene.stage.gl.isContextLost())return;
    if(!dresser){
      const attempt=run;
      loading=true;
      button.setAttribute('aria-busy','true');
      try{
        // A failed module request can remain cached by the browser. Retry
        // only on another explicit tap and never open over a later run.
        const {wardrobe}=await import('./guardaroba.js?v=3'+(retries?'&retry='+retries:''));
        if(!canvas.isConnected||run!==attempt||!['home','end'].includes(state)||
          restoring||book.open||scene.stage.gl.isContextLost())return;
        delete button.dataset.retry;
        button.setAttribute('aria-label',translate('Guardaroba'));
        dresser=wardrobe(el('home').parentNode,scene,book,()=>{
          get('.pr-collection [data-pr=style]').removeAttribute('data-new');
          get('.pr-sheet [data-pr=style]').hidden=true;
          if(canvas.isConnected)paint();
        });
      }catch{
        retries++;
        button.dataset.retry='';
        button.setAttribute('aria-label',translate('Riprova'));
        return;
      }finally{loading=false;button.removeAttribute('aria-busy');}
    }
    startSwipe=null;
    dresser.show();
  }
  // Some mobile browsers drop the click after a swipe or WebGL recovery.
  // Only accept a short tap that began and ended on the same active button.
  let pressed;
  on(root,'touchstart',e=>{
    const button=e.target.closest('.pr-restart button,.pr-drill button');
    pressed=button&&!button.inert&&!button.disabled&&e.touches.length===1?
      {button,x:e.touches[0].clientX,y:e.touches[0].clientY}:null;
  });
  on(root,'touchcancel',()=>{pressed=null;});
  on(root,'touchend',e=>{
    const start=pressed;pressed=null;
    if(!start||e.touches.length||!e.cancelable)return;
    const {button,x,y}=start,{clientX,clientY}=e.changedTouches[0];
    e.preventDefault();
    if(button.inert||button.disabled||Math.hypot(x-clientX,y-clientY)>12||
      !button.contains(document.elementFromPoint(clientX,clientY)))return;
    button.click();
  });
  on(root,'click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    switch(button.dataset.pr){
      case 'style':dress(button);break;
      case 'book':if(state==='home'&&!restoring)book.show(city);break;
      case 'sound':
        enabled=!enabled;
        if(enabled){unlock();note(880);}
        else{output?.disconnect();output=null;}
        save('audio',enabled?'1':'0');showSound();break;
      case 'prev':case 'next':
        city=(city+cities.length+(button.dataset.pr==='prev'?-1:1))%cities.length;
        show('home');break;
      case 'home':show('home');break;
      case 'continue':restore();break;
      case 'rematch':retryStreet();break;
      case 'reward':
        if(state==='end'&&!button.inert&&!button.hidden)book.openCard(book.reward);
        break;
      case 'trip':
        if(state==='end'&&!invited&&!trip.inert&&!trip.hidden&&cities[destination])start(null,null,destination);
        break;
      case 'ghost':start(bestGhost());break;
      case 'clip':exportRun();break;
      case 'watch':watch();break;
      case 'drill':train();break;
      case 'pause':pause();break;
      case 'again':if(state==='paused'){unlock();show('play');}else if(state==='end')start();break;
    }
  });
  on(root,'pointerdown',e=>{
    if(book.open||dresser?.open||(state!=='play'&&state!=='home'&&state!=='practice')||e.button!==0||!e.isPrimary)return;
    if(e.target.closest('[data-pr=pause]')){e.preventDefault();pause();return;}
    if(e.target.closest('button'))return;
    startSwipe={x:e.clientX,y:e.clientY,id:e.pointerId,onGuide:!!e.target.closest('.pr-start'),threshold:Math.min(21,canvas.clientWidth*.045)};
    root.setPointerCapture(e.pointerId);
  });
  function swipe(e){
    if(!startSwipe||e.pointerId!==startSwipe.id)return;
    const dx=e.clientX-startSwipe.x,dy=e.clientY-startSwipe.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>=startSwipe.threshold){
      const direction=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
      const {onGuide}=startSwipe;
      startSwipe=null;
      if(state==='home'){
        if(direction==='up')start();
        else if(onGuide||direction==='down')repeatGesture();
        else if(direction==='left'||direction==='right')get(direction==='left'?'[data-pr=next]':'[data-pr=prev]').click();
      }else move(direction);
    }
    if(e.type==='pointerup'&&startSwipe){startSwipe=null;repeatGesture();}
  }
  on(root,'pointermove',swipe);on(root,'pointerup',swipe);
  on(root,'pointercancel',()=>{startSwipe=null;});
  on(window,'keydown',e=>{
    if(restoring||book.open||dresser?.open||e.target.closest?.('.mc-dialog'))return;
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(state==='practice'&&e.key===' '&&e.target.closest?.('button'))return;
    if((state==='play'||state==='practice')&&actions[e.key]){
      e.preventDefault();if(!e.repeat)move(actions[e.key]);
    }else if(!e.repeat&&(e.key==='Escape'||e.key==='p')){
      if(state==='paused')resume.click();else pause();
    }else if(state==='home'&&!e.repeat&&(e.key==='ArrowUp'||(e.key==='Enter'&&!root.contains(document.activeElement)))){
      e.preventDefault();start();
    }
  });
  on(window,'blur',pause);
  on(window,'pagehide',remember);
  on(window,'storage',e=>{
    if(!invited&&state==='home'&&(e.key===null||e.key==='sprint.'+progressKey)){
      if(restoring)stopSeek();else offer();
    }
  });
  on(document,'visibilitychange',()=>{if(document.hidden)pause();});
  let resumeText;
  on(canvas,'webglcontextlost',event=>{
    event.preventDefault();
    exportDialog?.close();
    pause();
    cancelAnimationFrame(frame);
    resume.disabled=true;resumeText=resume.textContent;
    resume.textContent='Ripristino 3D…';
  });
  on(canvas,'webglcontextrestored',()=>{
    scene.stage.init();
    resume.disabled=false;
    if(dresser?.open){resume.textContent=resumeText;dresser.paint();return;}
    if(state==='home'){
      cancelAnimationFrame(frame);idle=performance.now();last=0;
      frame=requestAnimationFrame(animate);
    }else show(state);
    paint();
  });
  function resize(){
    const {w,h}=scene;scene.resize();
    if(dresser?.open){dresser.paint();return;}
    if(lesson){lesson.draw();return;}
    if((scene.w!==w||scene.h!==h)&&(state!=='play'||waiting))paint();
  }
  on(window,'resize',resize);
  showSound();scene.resize();show('home');
  return ()=>{
    cancelAnimationFrame(tripFrame);
    exportDialog?.close();
    lesson?.dispose();dresser?.dispose();book.close();autosave.reset();remember();report();restoring=false;cancelAnimationFrame(frame);
    for(const clear of cleanup)clear();
    output?.disconnect();
    canvas.width=canvas.height=0;
    scene.dispose();
  };
}
