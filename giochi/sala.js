import {FrameBudget,idleSave,stepsDue,progressSlot,localJournal,maxLocalTicks,maxLocalMoves,heldStick,captionWait} from './fluidita.js?v=10';
import {step,gesture,apply,watch,playback} from './traccia.js?v=7';
import {clamp,sheet,seeded,confetti} from './arte.js?v=11';

const number=new Intl.NumberFormat('it');
const fmt=n=>number.format(n);
const hand='<svg aria-hidden="true" viewBox="0 0 52 62"><path d="M17 51 3 32q-3-7 4-7l7 6V7c0-7 10-7 10 0v15q5-7 10 0 5-4 9 2 7-1 7 7l-4 20Z" fill="#fffdf3" stroke="#351263" stroke-width="3"/><rect x="15" y="48" width="32" height="11" rx="3" fill="#ffbe24" stroke="#351263" stroke-width="3"/></svg>';
const btn=(action,label,cls='')=>'<button type="button" class="'+cls+'" data-arc="'+action+'">'+label+'</button>';
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
const speaker='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path fill="currentColor" d="M3 9h4l5-5v16l-5-5H3z"/><path class="off" d="m16 10 5 5m0-5-5 5"/><path class="on" d="M16 8q4 4 0 8"/><path class="on wave" d="M19 5q7 7 0 14"/></svg>';
const rate=(game,s)=>game.pace(s).toFixed(2).replace('.',',')+'×';
const daily=()=>new Date().toISOString().slice(0,10);
function read(key){
  try{
    const v=JSON.parse(localStorage.getItem(key));
    if(Number.isSafeInteger(v?.best)&&v.best>=0)return v;
  }catch{}
  return {best:0};
}
// The exercise matches a gesture, never the training board's guessed answer.
// Positions are normalized to the same 360-unit canvas as the real controls.
export function follows(id,move,x,y,dx=0,dy=0){
  if(!move||move.skip||![x,y,dx,dy].every(Number.isFinite))return false;
  const u=move.dx||0,v=move.dy||0;
  if(u||v){
    const long=Math.hypot(dx,dy);
    if(long<16||long<=(move.minLength??0)||(u*dx+v*dy)<.75*long*Math.hypot(u,v))return false;
    return id!=='borghi'||Math.abs(x-move.x-u)<=49;
  }
  if(Math.hypot(dx,dy)>20)return false;
  if(id==='prismi')return Math.hypot(x-move.x,y-move.y)<=29;
  if(id==='ponteggi')return move.eitherSide===true||(x<180)===(move.x<180);
  return true;
}
export function advance(game,s,dt){
  step(game,s,dt);
}
// Reconstruct from gestures only. Work in short tasks so that a large
// restore can use the time between frames without monopolising input.
export function recoverRun(run,end,progress,done,host=globalThis){
  const samples=[];
  const channel=host.MessageChannel?new host.MessageChannel():null;
  let stopped=false,timer;
  function cancel(){
    if(stopped)return;
    stopped=true;
    if(channel){channel.port1.close();channel.port2.close();}
    else host.clearTimeout(timer);
  }
  function queue(){
    if(channel)channel.port2.postMessage(0);
    else timer=host.setTimeout(chunk,0);
  }
  function chunk(){
    if(stopped)return;
    const until=host.performance.now()+4;
    do{
      run.play(Math.min(end,run.tick+12));
      if(run.tick>0&&run.tick%60===0&&samples.length<180)samples.push(run.s.score);
    }while(run.tick<end&&!run.s.over&&host.performance.now()<until);
    if(run.tick===end||run.s.over){
      cancel();done(samples);return;
    }
    progress(Math.floor(100*run.tick/end));
    if(!stopped)queue();
  }
  if(channel)channel.port1.onmessage=chunk;
  queue();
  return cancel;
}
// Borgo's collision solver is costly on a long return from the lobby.
// Hand off just one unmounted board in this tab, never a DOM node, a
// serialized state supplied by storage, or a competitive run. The whole
// journal must still match. Reloading always falls back to replay.
export function villageReturn(){
  let last;
  return {
    leave(key,log,board,samples){
      if(!key||!log||board.over)return;
      last={key,log,board,samples};
    },
    take(key,log){
      if(!last||last.key!==key)return;
      const saved=last;
      last=undefined;
      if(saved.log===log)return saved;
    },
    forget(key){
      if(last?.key===key)last=undefined;
    }
  };
}
const village=villageReturn();

// A fall, absorption or final glass impact has a fixed score before
// the last frame. An ordinary crash with balls left is still playable.
export function finalImpact(s){
  return !s.over&&!!(s.fall||s.dead||s.ending);
}
export function mount(root,g,game,{house,houses,leave}){
  const id=g.action;
  // Old links, saved runs and the verified daily event retain their own
  // rules. The same module instance is passed on to replay and clip export.
  const standard=game;
  const doubleGlass=id==='prismi'&&game.tandem?{...game,create:game.tandem,demo:[...game.demo,game.pairDemo],rules:[game.rules,game.pairRule,game.reserveRule].join('\n')}:null;
  const city=id==='vortice'&&game.districts?{...game,create:game.districts,demo:game.districtDemo,sound:game.districtSound,rules:[game.rules,game.districtRules].join('\n')}:null;
  const tower=id==='attico'&&game.precision?{...game,create:game.precision}:null;
  const snow=id==='passi'&&game.crossings?{...game,create:game.crossings,rules:game.rules+'\n'+game.railRule}:null;
  const version=extra=>extra===1?(doubleGlass||city||tower||snow||standard):standard;
  const edition=()=>game!==standard?1:0;
  const fromLink=race=>version(race?0:history.state?.invite?.extra??1);
  if(!house)game=fromLink(Circuito.daily(id,history.state?.invite?.seed));
  root.classList.add('running');
  root.dataset.game=id;
  const title=(window.GameI18n?.t(g.title)??g.title).split(' '),accent=title.pop();
  root.innerHTML='<div class="arc-stage">'+
    '<div class="arc-head">'+btn('exit',icon('M15 5l-7 7 7 7'),'arc-icon')+'<div class="arc-name">'+g.title+'<div class="arc-stats"></div></div>'+
      btn('help','?','arc-icon')+btn('pause',icon('M8 5v14m8-14v14'),'arc-icon')+
      btn('voice',speaker+'<span>Audio<span data-audio-status></span></span>')+'</div>'+
    '<div class="arc-view"><canvas tabindex="0" dir="ltr"></canvas>'+
      '<div class="arc-hud"><b></b><span></span><small class="arc-pace" title="Ritmo di gioco">'+icon('M4 5l7 7-7 7m9-14 7 7-7 7')+'<strong></strong></small></div>'+
      '<div class="mc-call" hidden></div>'+
      '<div class="arc-title" data-i18n-skip>'+title.join(' ')+' <em>'+accent+'</em></div>'+
      '<div class="arc-tip">'+game.hint+'</div>'+
      '<i class="arc-trace" hidden aria-hidden="true"></i>'+
      '<div class="arc-hand">'+hand+'</div>'+
    '</div><div class="arc-caption"><div role="status"></div><div>'+btn('replay','↻ Rivedi')+btn('practice','Fai pratica')+btn('done','Gioca','arc-go')+'</div></div>'+
    '<div class="arc-overlay" hidden><div class="arc-sheet"></div></div></div>';
  const $=q=>root.querySelector(q),control=a=>$('[data-arc="'+a+'"]');
  const stage=$('.arc-stage'),view=$('.arc-view'),canvas=$('canvas'),c=canvas.getContext('2d',{alpha:false});
  const modal=$('.arc-overlay'),box=$('.arc-sheet'),hint=$('.arc-tip'),info=$('.arc-hud span'),value=$('.arc-hud b'),stats=$('.arc-stats');
  const gauge=$('.arc-pace strong'),finger=$('.arc-hand'),caption=$('.arc-caption [role=status]');
  for(const [a,title] of Object.entries({pause:'Pausa',help:'Come si gioca',exit:'Esci'}))control(a).setAttribute('aria-label',title);
  stage.classList.toggle('glass',id==='prismi');
  hint.classList.toggle('lift',id==='borghi');
  // Keep each instruction independently translatable for screen readers.
  canvas.setAttribute('aria-label',[g.title,game.hint,game.rules].join('\n'));
  const storage=h=>'mondo.arcade.'+id+'.'+h.number;
  const record=house?read(storage(house)):{best:0};
  const light=!!window.Salone?.settings.light,contrast=!!window.Salone?.settings.contrast;
  const reduced=window.Salone?.settings.moves===false||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const slow=navigator.hardwareConcurrency<=4||navigator.deviceMemory<=3||navigator.connection?.saveData;
  let height=600,pad=0,dirty=true,lastScore=-1,lastBest=-1,gestureBounds,lastArch=0;
  let scale=light ? .84:slow?1:1.75,tiles,mounted=true,frame=0,last,acc=0;
  const localized=text=>window.GameI18n?.t(text)??text;
  let lastDesc,lastAlarm,s,active=false,paused=false,pointer,keyStick,guide,voice,earned=false,oldBest=record.best,seed,lastCall=0,passed=false;
  const call=$('.mc-call');
  let protection,shownProtection=0;
  if(snow){
    const sign=document.createElement('div');
    sign.className='arc-rail';
    info.replaceWith(sign);sign.append(info);
    protection=document.createElement('small');
    protection.hidden=true;
    protection.setAttribute('role','status');
    protection.innerHTML=icon('M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z')+
      '<strong>Combo protetta</strong><bdi dir="ltr"></bdi>';
    sign.append(protection);
  }
  const firstKey='mc.gesto.'+id;
  let aiming=false,first=!history.state?.invite&&!record.best;
  try{if(localStorage.getItem(firstKey))first=false;}catch{}
  const trainer=document.createElement('div');
  trainer.className='arc-first';trainer.setAttribute('aria-hidden','true');
  trainer.innerHTML=hand;trainer.hidden=true;view.append(trainer);
  const trace=$('.arc-trace');
  // Positions, the swipe arrow and the hand share the same 360-unit field.
  // Compute CSS pixels only when the target or the viewport changes.
  function showTrace(move,el){
    const dx=(move.dx||0)*canvas.clientWidth/360,dy=(move.dy||0)*canvas.clientHeight/height;
    if(!dx&&!dy){
      trace.hidden=true;
      el.style.removeProperty('--shift-x');el.style.removeProperty('--shift-y');
      return;
    }
    trace.style.left=move.x/3.6+'%';trace.style.top=(pad+move.y)*100/height+'%';
    trace.style.width=Math.hypot(dx,dy)+'px';
    trace.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
    el.style.setProperty('--shift-x',(el===trainer?dx:-dx)+'px');
    el.style.setProperty('--shift-y',(el===trainer?dy:-dy)+'px');
    trace.hidden=false;
  }
  function prompt(){
    trace.hidden=true;
    if(guide?.waiting)showTrace(game.demo[guide.index],finger);
    if(!first||active||guide||race||!s){
      if(!trainer.hidden)trainer.hidden=true;
      return;
    }
    const point=id==='ponteggi'?{x:83,y:351}:id==='prismi'?game.target(s.gates[0].panes[0],1-s.z):game.opening??game.demo[0];
    trainer.style.left=point.x/3.6+'%';
    trainer.style.top=(pad+point.y)*100/height+'%';
    trainer.classList.toggle('drag',!!(point.dx||point.dy));
    if(point.dx||point.dy)showTrace(point,trainer);
    trainer.hidden=false;
  }
  const invited=!!history.state?.invite;
  const key=house&&!invited&&storage(house)+'.continue2';
  const progress=progressSlot(key);
  let journal;
  const autosave=idleSave(()=>{
    if(mounted&&!paused&&!guide&&active&&!s.over)checkpoint();
  });
  // Rebuild from gestures instead of accepting an arbitrary score or serialized game.
  function checkpoint(){
    if(guide||!active||s.endedOn)return;
    if(session){
      if(s.over||finalImpact(s)){session.clear();return;}
      if(session.save({id,seed,events,end:tick,score:s.score,revision:2}))return 'saved';
      return session.current()?'unavailable':'daily';
    }
    if(!key||race)return;
    if(s.over||finalImpact(s)){
      if(id==='borghi')village.forget(key);
      progress.write(null);return;
    }
    return journal(seed,tick,events,s.score,edition(),game.steer);
  }
  let cancelRecovery=null;
  function refreshOffer(){
    progress.refresh();
    if(paused&&!active&&box.querySelector('.arc-continue')){
      box.replaceChildren();closePanel();
    }
    offer();
  }
  function offer(){
    if(!key&&!session)return;
    box.classList.remove('arc-panel');
    const saved=session?.saved;
    let data,button;
    if(session){
      if(!saved)return;
      data={...saved,tick:saved.end};
      box.innerHTML='<div class="arc-kicker">Sfida del giorno · 90 s</div><h2>'+g.title+'</h2>'+
        '<div class="arc-count"><span>Tempo rimasto</span> '+Math.ceil((Circuito.ticks-saved.end)/60)+' s</div>'+
        '<p role="status">Riparti dall’ultimo salvataggio. La sfida cambia a mezzanotte UTC.</p>'+
        btn('continueCup','Riprendi','arc-go')+'<div class="arc-row">'+btn('again','Nuova partita')+btn('exit','Esci')+'</div>';
      button=control('continueCup');
    }else{
      try{data=JSON.parse(progress.value);}catch{return;}
      if(!window.Salone.localRun(data,maxLocalTicks,maxLocalMoves))return;
      // Keep input off the board until the player explicitly chooses.
      // No saved state is cleared on entry, Back or a cancelled restore.
      box.innerHTML='<div class="arc-kicker">'+g.title+'</div><h2>Partita in corso</h2>'+
        '<div class="arc-count"><span data-i18n-skip>'+house.city+'</span><bdi dir="ltr">★ '+fmt(data.score)+'</bdi></div>'+
        btn('continueLocal','Riprendi','arc-go arc-continue')+
        '<div class="arc-row">'+btn('fresh','Nuova partita')+btn('exit','Esci')+'</div>';
      button=control('continueLocal');
    }
    paused=true;modal.hidden=false;modal.scrollTop=0;view.inert=true;$('.arc-head').inert=true;
    window.FinePartita(modal,true);
    const heading=box.querySelector('h2');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    button.onclick=()=>{
      if(!mounted||document.hidden||active||!paused||guide||button.disabled||cancelRecovery)return;
      if(!saved&&!progress.current()){refreshOffer();return;}
      const previous=s,slot=session;
      const selected=version(saved?0:data.extra);
      function startRun(board,samples){
        game=selected;
        canvas.setAttribute('aria-label',[g.title,game.hint,game.rules].join('\n'));
        s=board;s.tone=0;events=data.events;tick=data.tick;seed=data.seed;
        journal=localJournal(progress);
        active=true;race=!!saved;split=samples;hint.hidden=true;stage.classList.add('live');
        prompt();closePanel();paint();
      }
      if(!saved&&id==='borghi'&&key){
        const recent=village.take(key,progress.value);
        if(recent&&recent.board.score===data.score){
          button.remove();
          startRun(recent.board,recent.samples);
          return;
        }
      }
      const run=playback(selected,id,data.seed,data.events);
      run.s.reduced=true;
      const start=performance.now();
      let mask,percent=-1;
      const head=$('.arc-head');
      release();cancelAnimationFrame(frame);frame=0;
      view.inert=head.inert=modal.inert=true;
      button.disabled=true;button.setAttribute('aria-busy','true');
      function update(n){
        if(!mounted||document.hidden){cancelRecovery();return;}
        if(n===percent||performance.now()-start<160)return;
        if(!mask){
          mask=document.createElement('div');
          mask.className='arc-restore';mask.setAttribute('data-i18n-skip','');
          mask.setAttribute('role','dialog');mask.setAttribute('aria-modal','true');
          mask.setAttribute('aria-label',localized('Riprendi')+' · '+localized(g.title));
          mask.innerHTML='<div><b dir="ltr">★ '+fmt(data.score)+'</b>'+
            '<strong></strong><progress max="100"></progress>'+
            '<span dir="ltr"></span>'+btn('cancelRestore','')+'</div>';
          mask.querySelector('strong').textContent=localized('Caricamento…');
          mask.querySelector('button').textContent=localized('Annulla');
          mask.querySelector('progress').setAttribute('aria-label',localized('Caricamento…'));
          stage.append(mask);
          mask.querySelector('button').focus({preventScroll:true});
        }
        percent=n;
        mask.querySelector('progress').value=n;
        mask.querySelector('span').textContent=n+'%';
      }
      function finish(){
        cancelRecovery=null;
        mask?.remove();
        modal.inert=false;view.inert=head.inert=true;
        button.disabled=false;button.removeAttribute('aria-busy');
      }
      const stop=recoverRun(run,data.tick,update,samples=>{
        if(!mounted||document.hidden||s!==previous||active||!paused||guide){
          cancelRecovery();return;
        }
        finish();
        if(!saved&&!progress.current()){refreshOffer();return;}
        button.remove();
        if(run.s.over||run.index!==data.events.length||run.s.score!==data.score||
           saved&&(!slot.current()||run.s.fall||run.s.dead)){
          if(saved){
            slot.clear();
            box.querySelector('[role=status]').textContent='Questa sfida non è più disponibile.';
          }else{
            closePanel();hint.hidden=false;hint.textContent=localized('Partita non recuperabile. Inizia una nuova partita.');
          }
          return;
        }
        startRun(run.s,samples);
      });
      cancelRecovery=()=>{
        stop();finish();
        if(!mounted)return;
        if(!document.hidden)button.focus({preventScroll:true});
      };
    };
  }
  let race,events,tick,ghost,split,duel,cupDay,session;
  const floorScale=id==='vortice'||id==='passi' ? .78:.86;
  const scales=light?[.84,.7]:[scale,1,.86,floorScale].filter((v,i,items)=>items.indexOf(v)===i);
  const battery=!!window.Salone?.settings.battery;
  const budget=new FrameBudget(scales,battery,
    window.Salone?.trial?.channel(g.action,window.Salone.settings));
  const report=()=>window.Salone?.measure?.(g.title,budget.report());
  let inputFrame=false;
  const clock=document.createElement('span');
  clock.className='club-clock';clock.hidden=true;view.append(clock);
  const listeners=[];
  function listen(el,name,fn){el.addEventListener(name,fn);listeners.push(()=>el.removeEventListener(name,fn));}
  function unlock(){if(!guide)MundoPlay.unlock();}
  function flash(label){
    call.hidden=false;call.textContent=label;lastCall=s.time+.85;
    if(!reduced&&!s.low)call.animate?.([{transform:'scale(.84)'},{transform:'scale(1.05)'},{transform:'scale(1)'}],{duration:220});
  }
  function save(){
    if(!house||!active||guide)return;
    const status=checkpoint();
    const previous=read(storage(house));
    record.best=Math.max(s.score,record.best,previous.best);
    if(g.goal){
      record.exp=Math.max(record.exp||0,previous.exp||0);
      if(s.score>=g.goal&&previous.day!==daily()&&record.day!==daily()){
        record.day=daily();record.exp+=10;earned=true;
      }
    }
    if(previous.day===daily())record.day=previous.day;
    try{localStorage.setItem(storage(house),JSON.stringify(record));}catch{}
    return status;
  }
  function saveNotice(status){
    const messages={
      saved:'Partita salvata su questo dispositivo.',
      limit:'Limite di salvataggio raggiunto. Puoi continuare, ma le nuove mosse non saranno salvate.',
      conflict:'Partita modificata in un’altra scheda. Le mosse di questa scheda non saranno salvate.',
      unavailable:'Salvataggio non riuscito. Se esci, puoi perdere le ultime mosse.',
      daily:'La sfida è cambiata o è aperta in un’altra scheda. Le ultime mosse non sono state salvate.'
    };
    return messages[status]?'<div role="status" class="arc-save" data-save="'+status+'"><b aria-hidden="true">'+
      (status==='saved'?'✓':'!')+'</b><span>'+messages[status]+'</span></div>':'';
  }
  function leaderboard(){
    if(!g.goal)return '';
    const ranks=houses.map(h=>({h,score:h===house?record.best:read(storage(h)).best})).sort((a,b)=>b.score-a.score);
    return '<details class="mc-local"><summary>Record sul dispositivo</summary><div class="arc-ranking">'+
      ranks.map(({h,score})=>'<div'+(h===house?' class="me"':'')+'><span>'+h.city+(h===house?' · Tu':'')+'</span><b>'+fmt(score)+'</b></div>').join('')+'</div></details>';
  }
  function recordResult(){
    if(s.endedOn)return;
    save();
    s.endedOn=daily();
    s.mission=Circuito.finish(house.number,id,seed,s.score);
  }
  function finishImpact(){
    if(guide||!active||s.endedOn||!finalImpact(s))return;
    // The animation can finish after a tab switch. Retire the save now
    // and leave the result menu locked until its usual reveal on screen.
    autosave.reset();release();
    view.inert=$('.arc-head').inert=true;
    recordResult();
  }
  function panel(end){
    if(guide||finalImpact(s))return;
    end=!!(end||s.over);
    autosave.reset();paused=true;release();
    const status=end?recordResult():save();
    report();
    if(end&&!s.announced){
      s.announced=true;
      MundoPlay.cue(id,s.won||s.score>oldBest?5:6,true);
    }
    call.hidden=true;
    const prize=!g.goal?'':record.day===daily()?(earned?'★ +10 EXP demo oggi':'Premio demo già ottenuto oggi'):'Raggiungi '+g.goal+' punti per 10 EXP demo al giorno.';
    box.classList.add('arc-panel');
    const primary=end?icon('M4 10a8 8 0 1 1 1 7M4 4v6h6')+'Rigioca':icon('M6 4v16l13-8Z')+'Riprendi';
    box.innerHTML='<div class="arc-scroll"><div class="arc-summary"><div class="arc-kicker">'+g.title+' · Ritmo '+rate(game,s)+'</div><h2>'+(end?s.won?'Hai vinto!':s.score>oldBest?'Nuovo record!':'Partita finita':'In pausa')+'</h2>'+
      '<div class="arc-count">★ '+fmt(s.score)+' <span>Record '+fmt(record.best)+'</span></div>'+
      (end?'':saveNotice(status))+
      '<p>'+(end?s.over:game.rules+(s.comboWindow?'\nFai punti in rapida successione. Dal quarto bonus i punti raddoppiano, dall’ottavo triplicano.':''))+'</p></div><div class="result-menu"><div>'+
      (prize?'<p class="arc-prize">'+prize+'</p>':'')+
      '<div class="mc-results"></div>'+MundoPlay.settings()+
      '<div class="arc-row">'+btn('help','Come si gioca')+(end?'':btn('again','Nuova partita'))+'</div>'+leaderboard()+'</div></div></div>'+
      '<div class="arc-primary finish-actions">'+btn(end?'again':'resume',primary,'arc-go')+
      btn('exit',icon('M10 3H4v18h6M10 12h11m-5-5 5 5-5 5')+'Esci')+'</div>';
    const resultArt=end&&game.resultArt?.(s);
    if(resultArt){
      const picture=document.createElement('canvas');
      picture.width=640;picture.height=264;picture.className='arc-result-art';
      if(resultArt.label){
        picture.setAttribute('role','img');
        picture.setAttribute('aria-label',resultArt.label);
      }else picture.setAttribute('aria-hidden','true');
      const ctx=picture.getContext('2d');
      if(ctx){
        ctx.scale(2,2);resultArt(ctx);
        box.querySelector('.arc-count').after(picture);
      }
    }
    if(end||g.goal){
      const combo=s.bestMultiplier>1?' · Combo ×'+s.bestMultiplier:'';
      MundoPlay.actions($('.mc-results'),{id,title:g.title,team:house.number,rank:!!g.goal,
        mission:s.mission,resultArt,race:race&&end&&events&&s.score&&cupDay===Circuito.day()?{id,seed,events,end:tick,score:s.score,revision:2}:null,
        value:end?s.score:0,noMedal:!end,date:s.endedOn,result:end?fmt(s.score)+' ★':'',
        detail:(s.won?'Vittoria':'Record '+fmt(record.best))+combo,path:MundoPlay.link(id,seed,edition())+MundoPlay.splitLink(split||[])});
    }
    modal.hidden=false;modal.scrollTop=0;view.inert=true;$('.arc-head').inert=true;
    if(end){
      if(game.finalFrame&&s.n>0){
        const see=document.createElement('button');see.className='club-watch';
        see.textContent='La mia torre';
        see.onclick=()=>{
          const d=document.createElement('dialog');d.className='mc-dialog club-replay';
          d.innerHTML='<header><h2></h2><button aria-label="Chiudi">✕</button></header><canvas></canvas>';
          const tower=d.querySelector('canvas'),context=tower.getContext('2d',{alpha:false});
          d.querySelector('h2').textContent=game.info(s);
          tower.width=360;tower.height=600;context.lineJoin='round';
          const final={...s,drop:[],rise:0,lock:0,pad:0,tail:0,endingView:1,reduced:true};
          const gallery=sheet(1);
          game.draw(context,final,gallery);
          const close=()=>d.close();
          window.addEventListener('popstate',close);
          d.onclose=()=>{window.removeEventListener('popstate',close);d.remove();};
          d.querySelector('button').onclick=close;
          document.body.append(d);d.showModal();
          if((s.n>1||s.largest)&&game.cutaway){
            // The complete still remains usable on a slow or interrupted download.
            import('./torre.js?v=2').then(module=>{
              if(d.open&&mounted)module.explore(d,game,final,gallery,context);
            },()=>{});
          }
        };
        $('.mc-results').append(see);
      }
      if(events&&tick>8){
        const highlight=game.highlight?.(s,tick);
        if(highlight){
          const best=document.createElement('button');best.className='club-watch';
          best.textContent='↻ Rivedi la cascata migliore';
          best.onclick=()=>watch(game,id,seed,events,highlight,s,tiles,g.title,budget.half);
          $('.mc-results').prepend(best);
        }
        const replay=document.createElement('button');replay.className='club-watch';
        replay.textContent='↻ Rivedi il finale';
        replay.onclick=()=>watch(game,id,seed,events,tick,s,tiles,g.title,budget.half);
        $('.mc-results').append(replay);
      }
      window.FinePartita(modal);
      const title=box.querySelector('h2');
      title.tabIndex=-1;
      title.focus({preventScroll:true});
    }else control('resume').focus({preventScroll:true});
  }
  function resetClock(){last=undefined;acc=0;budget.reset();dirty=true;}
  function closePanel(){
    modal.hidden=true;view.inert=false;$('.arc-head').inert=false;
    if(!stage.classList.contains('teaching')&&document.activeElement?.matches('button'))canvas.focus({preventScroll:true});
    paused=false;resetClock();finishImpact();schedule();
  }
  function restart(){
    autosave.reset();oldBest=record.best;earned=false;active=false;lastAlarm=null;budget.clear();
    stage.classList.remove('live');
    seed=history.state?.invite?.seed??MundoPlay.seed();
    cupDay=Circuito.day();
    race=Circuito.daily(id,seed,cupDay);
    game=fromLink(race);
    canvas.setAttribute('aria-label',[g.title,game.hint,game.rules].join('\n'));
    s=game.create(seeded(seed));
    // Only the competitive live run has a multiplier. Never change bot size, physics or training demos.
    s.comboWindow=Circuito.windows[id];
    aiming=false;tick=0;events=[];split=[];journal=localJournal(progress);
    session=race&&house?Circuito.session(house.number,cupDay):null;
    ghost=history.state?.invite?.ghost;duel=-1;
    clock.hidden=!race&&!ghost;
    hint.textContent=race&&game.ambient?'Tocca per iniziare i 90 secondi':game.hint;
    if(race)clock.textContent='90 s';else if(ghost)clock.textContent='Sfida tra amici';
    passed=false;call.hidden=true;lastCall=0;
    hint.hidden=false;closePanel();prompt();paint();
  }
  function resize(redraw=true){
    if(!mounted)return;
    gestureBounds=null;
    const w=view.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const px=Math.min(scale,devicePixelRatio||1,750/w,1270/h);
    const width=Math.round(w*px),pixels=Math.round(h*px);
    // Subtitles take height on small phones. In the two centred games
    // crop the scene instead of flattening the targets and the vortices.
    const nextHeight=clamp(360*h/w,guide&&(id==='prismi'||id==='vortice')?350:600,860);
    const recrop=height!==nextHeight;
    if(tiles&&!recrop&&canvas.width===width&&canvas.height===pixels)return;
    canvas.width=width;canvas.height=pixels;
    height=nextHeight;
    pad=(height-600)*(game.anchor??.65);
    if(guide?.waiting){
      const move=game.demo[guide.index];
      finger.style.top=(pad+(move.y??0)+(move.dy??0))*100/height+'%';
    }
    c.setTransform(canvas.width/360,0,0,canvas.height/height,0,pad*canvas.height/height);
    c.lineJoin=c.lineCap='round';
    // An adaptive scale change keeps the same playfield. A viewport
    // change can alter the crop and requires new composition instead.
    if(redraw||!tiles||recrop)tiles=sheet(canvas.width/360);
    prompt();if(redraw)paint();else dirty=true;
  }
  function paint(){
    if(!tiles)return;
    const a=guide?.board??s;
    if(!a)return;
    if(id==='attico'&&first&&!active&&!guide&&!race){
      const on=game.landing(s)==='center';
      if(on!==trainer.classList.contains('aligned'))trainer.classList.toggle('aligned',on);
    }
    a.pad=pad;a.tail=height-600-pad;a.reduced=reduced;a.low=scale<=1.12;a.contrast=contrast;
    tiles.frame(canvas.width/360);
    const intro=!active&&!guide&&game.opening?(aiming?'aim':first?'opening':undefined):undefined;
    c.save();game.draw(c,a,tiles,intro);if(!reduced||a.ttl>0)confetti(c,a,reduced);c.restore();
    dirty=false;
    const desc=game.info(a);
    if(lastDesc!==desc)info.textContent=lastDesc=desc;
    if(protection){
      const locked=!guide&&active?snow.protectedCombo(a):0;
      if(locked!==shownProtection){
        shownProtection=locked;
        stage.classList.toggle('rail-locked',!!locked);
        protection.hidden=!locked;
        protection.lastElementChild.textContent=locked>1?'×'+locked:'';
      }
    }
    if(lastScore!==a.score){
      if(!guide&&active&&a.score>lastScore){
        if(!passed&&oldBest&&a.score>oldBest){passed=true;flash('Nuovo record!');MundoPlay.pulse([12,36,24]);}
        else if(a.multiplier>1&&a.combo%4===0)flash('Combo ×'+a.multiplier);
        else if(id==='prismi'&&lastArch!==a.n&&a.chain&&a.chain%3===0)flash(a.chain+' varchi di fila!');
        if(!reduced&&!a.low)value.animate?.([{transform:'scale(1.13)'},{transform:'none'}],{duration:155});
      }
      lastScore=a.score;value.textContent='★ '+fmt(lastScore);
    }
    if(!guide&&id==='prismi')lastArch=a.n;
    if(!call.hidden&&(guide||a.alert>0||a.time>=lastCall))call.hidden=true;
    const hideClock=!!guide||!race&&!ghost;
    if(clock.hidden!==hideClock)clock.hidden=hideClock;
    if(!guide){
      if(!clock.hidden&&duel!==Math.floor(tick/60)){
        duel=Math.floor(tick/60);
        const them=ghost?.[duel-1];
        clock.textContent=(race?(90-duel)+' s':'')+(them!=null?(race?' · ':'')+'Amico ★ '+them:race?'':'Sfida tra amici');
      }
      const speed=rate(game,a);
      if(gauge.textContent!==speed)gauge.textContent=speed;
    }
    const best=guide?null:record.best;
    if(lastBest!==best){lastBest=best;stats.textContent=guide?'Impara a giocare':'Record '+fmt(best);}
    if(!guide&&active&&!paused&&game.alarm&&!a.over&&!document.hidden){
      const warning=game.alarm(a,lastAlarm);
      if(warning&&warning!==lastAlarm){
        MundoPlay.music(0,game.alarmSound);
        MundoPlay.pulse([14,54,14]);
      }
      lastAlarm=warning;
    }
    if(!guide&&active&&game.music&&!a.over){
      const beat=Math.floor((a.n+a.z)*4);
      if(beat!==a.beat){a.beat=beat;MundoPlay.music(beat,game.music);}
    }
    if(a.tone){
      if(!guide)MundoPlay.cue(id,a.tone,a.tone>=4,game.sound);
      a.tone=0;
    }
  }
  const reading=captionWait(()=>voice.busy,()=>{
    if(!guide||!mounted||document.hidden)return;
    nextStep();last=undefined;acc=0;
    if(guide.done)paint();else schedule();
  });
  function schedule(){if(!frame&&mounted&&!document.hidden)frame=requestAnimationFrame(loop);}
  // Stop repainting a waiting demo after a few sweeps. The first actual
  // tap still goes through the normal simulation and the saved input log.
  function resting(){return !active&&!guide&&game.ambient&&!race&&game.rest?.(s);}
  function loop(now){
    frame=0;if(!mounted||paused||document.hidden)return;
    const raw=(now-(last??now))/1000;
    // Slow the final impact only after the outcome is fixed. Never change playable time.
    const impact=!guide&&!reduced&&(s?.fall>0||s?.dead&&s.ending>0);
    const elapsed=Math.min(5/60,raw)*(impact ? .62:1);
    last=now;acc+=elapsed;
    if(active&&!guide){
      budget.sample(raw*1000);
      if(scale!==budget.scale){scale=budget.scale;resize(false);}
    }
    // At 30 fps keep each tap tied to the last position on screen. Defer
    // fixed steps until the next draw, retaining all elapsed time in acc.
    // Only the live joystick samples continuously. The lesson and the
    // opening tower sweep can group steps just like a tap-controlled run.
    const paired=budget.half&&(!!guide||!game.steer&&(active||game.ambient&&!race));
    if(paired&&!budget.due(now,dirty||!guide&&(inputFrame||!!s.over))){schedule();return;}
    // On 90/120 Hz displays, don't redraw identical fixed-step frames.
    // Always display fresh input, even before the next simulation tick.
    for(let n=stepsDue(acc,paired?acc:elapsed,60,budget.half);n>0&&(guide||!s.over);n--){
      acc-=1/60;
      if(guide)teach(1/60,n===1);
      else if(active||game.ambient&&!race&&!resting()){
        dirty=true;
        advance(game,s,1/60);tick++;
        if(tick%60===0){
          if(split&&split.length<180)split.push(s.score);
          if(active&&!s.endedOn&&(key||session))autosave.tick(tick/60,session?2:8);
        }
        if(race&&tick===Circuito.ticks&&!s.over){s.won=true;s.over='Tempo scaduto! Sfida del giorno completata.';}
      }
      if(guide?(guide.waiting||reading.pending):s.over)break;
    }
    finishImpact();
    if(dirty&&(guide||!active||paired||!budget.half||budget.due(now,inputFrame||!!s.over))){
      paint();inputFrame=false;
      if(active&&!guide)budget.painted(now);
    }
    if(guide){if(!guide.done&&!guide.waiting&&!reading.pending)schedule();return;}
    if(s.over){
      panel(true);
      if(game.finalFrame){
        const ended=s;
        function finish(t){
          if(!mounted||ended!==s||guide||!paused)return;
          const part=reduced?1:Math.min(1,(t-now)/740);
          s.endingView=part*part*(3-2*part);paint();
          if(part<1)requestAnimationFrame(finish);
        }
        requestAnimationFrame(finish);
      }
      return;
    }
    if(resting()){last=undefined;acc=0;return;}
    if(active||game.ambient&&!race)schedule();
  }
  // The hand drives an isolated copy through the real controls and physics.
  function lesson(manual=false){
    reading.cancel();trace.hidden=true;
    const muted=voice?.muted;
    dirty=true;
    if(guide)voice.close();
    else{
      release();save();hint.hidden=true;
      stage.classList.add('teaching');
    }
    closePanel();
    stage.classList.remove('arc-await-gesture');
    control('practice').hidden=manual;
    guide={board:game.create(seeded(7123)),index:-1,manual};
    voice=VoceGuida(window.GameI18n?.locale||'it',control('voice'),message=>{caption.textContent=message;},muted);
    nextStep();resize();
  }
  function nextStep(){
    const a=game.demo[++guide.index];
    guide.t=0;guide.tapX=null;guide.pressed=false;guide.released=false;guide.waiting=false;guide.matched=false;
    finger.hidden=!a;
    if(!a){
      control('practice').hidden=false;
      guide.done=true;guide.board.ttl=0;guide.board.fx.length=0;
      caption.textContent=localized('Tocca a te!')+' '+localized(game.hint);
    }else caption.textContent=(guide.index+1)+' / '+game.demo.length+' · '+a.text;
    voice.say(localized(a?.text||game.hint));
  }
  function teach(dt,lastStep){
    if(guide.done||guide.waiting)return;
    const a=game.demo[guide.index],b=guide.board;
    const {x=0,y=0,dx=0,dy=0,wait=0,after=.5,hold=0}=a;
    const t=guide.t+=dt;
    const hit=wait+.48,slide=(dx||dy) ? .4 : 0;
    const fraction=clamp((t-hit+slide)/.4,0,1);
    const u=x+dx*fraction,v=y+dy*fraction;
    const ask=t>=hit&&!guide.pressed&&guide.manual&&!guide.matched&&!a.skip;
    const finished=t>=hit+hold+Math.max(after,.53);
    // Write the hand position once per frame, including a stop mid-pair.
    if(lastStep||ask||finished){
      finger.style.left=u/3.6+'%';finger.style.top=(v+pad)*100/height+'%';
      finger.style.opacity=a.skip?0:clamp((t-.05)*5,0,1)*clamp((hit+hold+.53-t)*4,0,1);
      finger.classList.toggle('press',t>hit-.1&&t<hit+hold+.14);
    }
    if(t<hit&&t>=.48){advance(game,b,dt);dirty=true;}
    if(slide&&t>hit-slide&&t<hit&&game.aim){game.aim(b,u);dirty=true;}
    if(t>=hit&&!guide.pressed){
      if(ask){
        guide.waiting=true;guide.touch=null;
        stage.classList.add('arc-await-gesture');
        showTrace(a,finger);
        caption.textContent=localized('Tocca a te!')+' '+localized(a.text);
        return;
      }
      guide.pressed=true;
      if(!a.skip){game.act(b,guide.tapX??x+dx,y+dy,dx,dy);dirty=true;}
    }
    if(t>=hit+hold&&!guide.released){guide.released=true;game.steer?.(b,0,0);dirty=true;}
    if(t>=hit&&t<hit+hold+after){advance(game,b,dt);dirty=true;}
    // Wait until both the real game motion and the finger fade are over.
    if(finished){
      const until=Math.max(2.4,a.text.length*.05,hit+hold+after+.12);
      reading.start((until-t)*1000);
    }
  }
  function attempt(x,y,dx,dy){
    if(!guide?.waiting)return;
    const a=game.demo[guide.index];
    if(!follows(id,a,x,y,dx,dy)){
      caption.textContent=localized('Riprova')+' · '+localized(a.text);
      voice.say(localized(a.text));
      return;
    }
    // Continue the same deterministic example. No progress, rewards or replay
    // events are ever written to the live run by this interaction.
    stage.classList.remove('arc-await-gesture');
    trace.hidden=true;
    caption.textContent='✓ '+localized(a.text);
    if(a.eitherSide)guide.tapX=x;
    guide.matched=true;guide.waiting=false;guide.t-=1/60;
    last=undefined;acc=0;dirty=true;schedule();
  }
  function finishLesson(){
    reading.cancel();trace.hidden=true;
    voice.close();guide=null;stage.classList.remove('teaching','arc-await-gesture');
    if(!house){leave();return;}
    hint.hidden=active;resize();prompt();
    if(s.over){paint();panel(true);}else closePanel();
  }
  function input(x,y,dx=0,dy=0){
    if(guide||paused||s.over||s.endedOn)return;
    if(!active&&(!game.ambient||race))resetClock();
    if(!active){
      stage.classList.add('live');
      if(first&&!race){
        first=false;trainer.hidden=true;trace.hidden=true;
        try{localStorage.setItem(firstKey,'1');}catch{}
      }
    }
    const start=!active&&race&&game.ambient;
    active=true;hint.hidden=true;inputFrame=!game.steer;
    if(!start){
      if(race&&events.length&&tick-events.at(-1)[0]<2)return;
      const entry=gesture(id,tick,x,y,dx,dy);
      if(events){
        const last=!race&&game.steer&&events.at(-1);
        // Repeated samples at the same displacement do not change the
        // heading or re-arm a dash. Still apply every real input below.
        if(!last||last[1]!==entry[1]||last[2]!==entry[2]){
          if(!race&&(events.length>=maxLocalMoves||tick>maxLocalTicks))events=null;
          else{
            events.push(entry);
            // After the opening move, keep battery mode and large journals
            // on the regular interval. Never write a friend's practice link.
            if((key||session)&&(events.length===1||!battery&&events.length<=2048))autosave.move(tick/60);
          }
        }
      }
      apply(game,s,id,entry);
    }
    dirty=true;schedule();
  }
  function aimAt(x){
    game.aim(s,x);
    if(!active&&!aiming){
      aiming=true;hint.hidden=true;stage.classList.add('live');
    }
    dirty=true;schedule();
  }
  function release(){
    pointer=null;keyStick=null;gestureBounds=null;
    if(s?.stick)s.stick=null;
    if(aiming){
      aiming=false;
      // A cancelled first drag must restore the illustration and avoid
      // leaving the drop line at the last accidental touch position.
      if(!active&&!guide&&game.opening){game.aim(s,game.opening.x);schedule();}
    }
    if(!active&&!guide&&s){stage.classList.remove('live');hint.hidden=false;}
    if(s&&active&&game.steer&&!s.dead){
      if(!s.over&&events&&(race||heldStick(events)))events.push([tick,0,0]);
      game.steer(s,0,0);
    }
    dirty=true;
    if(game.steer&&!active&&!guide&&!paused)schedule();
  }
  function coords(e){
    // The full-screen play area stays fixed for the duration of a drag.
    const r=gestureBounds||(gestureBounds=canvas.getBoundingClientRect());
    return [(e.clientX-r.left)*360/r.width,(e.clientY-r.top)*height/r.height-pad];
  }
  listen(canvas,'pointerdown',e=>{
    if(cancelRecovery||!e.isPrimary||e.button!==0||paused||pointer)return;
    if(guide){
      if(!guide.waiting||guide.touch)return;
      e.preventDefault();canvas.setPointerCapture(e.pointerId);
      gestureBounds=null;
      const [x,y]=coords(e);
      guide.touch={x,y,id:e.pointerId};
      return;
    }
    e.preventDefault();unlock();canvas.setPointerCapture(e.pointerId);
    gestureBounds=null;
    const [x,y]=coords(e);pointer={id:e.pointerId,x,y};
    if(game.aim)aimAt(x);
    else if(game.steer){
      s.stick={x,y,dx:0,dy:0};
      dirty=true;schedule();
    }else if(id!=='passi')input(x,y);
  });
  listen(canvas,'pointermove',e=>{
    if(!pointer||pointer.id!==e.pointerId)return;
    const [x,y]=coords(e);
    if(game.aim)aimAt(x);
    if(game.steer){
      const dx=x-pointer.x,dy=y-pointer.y;
      s.stick={...pointer,dx,dy};input(x,y,dx,dy);
    }
  });
  listen(canvas,'pointerup',e=>{
    if(guide?.touch?.id===e.pointerId){
      const [x,y]=coords(e),from=guide.touch;
      guide.touch=null;gestureBounds=null;
      attempt(x,y,x-from.x,y-from.y);return;
    }
    if(!pointer||pointer.id!==e.pointerId)return;
    const [x,y]=coords(e);
    if(game.aim||id==='passi')input(x,y,x-pointer.x,y-pointer.y);
    release();
  });
  for(const k of ['pointercancel','lostpointercapture'])listen(canvas,k,e=>{
    if(guide){if(guide.touch?.id===e.pointerId)guide.touch=null;return;}
    if(pointer?.id===e.pointerId)release();
  });
  listen(canvas,'contextmenu',e=>e.preventDefault());
  listen(window,'keydown',e=>{
    if(cancelRecovery){
      if(e.key==='Escape'){e.preventDefault();cancelRecovery();}
      return;
    }
    if(e.target.closest?.('.mc-dialog'))return;
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
    if(e.key==='Escape'){
      if(paused&&!active&&(session||box.querySelector('.arc-continue'))){leave();return;}
      if(guide)finishLesson();else if(!paused)panel(false);else if(!s.over)closePanel();return;
    }
    if(paused||e.target.closest?.('button'))return;
    const dir={ArrowUp:[0,-60],ArrowDown:[0,60],ArrowLeft:[-60,0],ArrowRight:[60,0],' ':[0,0],Enter:[0,0]}[e.key];
    if(!dir)return;
    if(guide){
      if(guide.waiting){
        const move=game.demo[guide.index];
        e.preventDefault();
        if(id==='ponteggi'&&dir[0])attempt(180+dir[0],move.y,0,0);
        else {
          const scale=move.minLength?2:1;
          attempt(move.x+(move.dx||0),move.y+(move.dy||0),dir[0]*scale,dir[1]*scale);
        }
      }
      return;
    }
    e.preventDefault();unlock();
    const [dx,dy]=dir;
    if(game.aim&&dx){aimAt(s.x+dx/3);return;}
    if(game.steer)keyStick=e.key;
    input(game.aim?s.x:180+dx,285+dy,dx,dy);
  });
  listen(window,'keyup',e=>{if(e.key===keyStick)release();});
  // Mobile browsers can drop the synthetic click immediately after a swipe.
  // A release inside Pause must still stop the clock. Keep click for keyboards.
  listen(control('pause'),'pointerup',e=>{
    if(paused||guide||!active||e.pointerType==='mouse')return;
    const r=control('pause').getBoundingClientRect();
    if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)panel(false);
  });
  listen(root,'click',e=>{
    const action=e.target.closest('button')?.dataset.arc;
    if(!action)return;
    if(cancelRecovery){
      if(action==='cancelRestore')cancelRecovery();
      return;
    }
    if(action==='exit'){save();leave();}
    else if(action==='pause'&&!paused)panel(false);
    else if(action==='resume')closePanel();
    else if(action==='fresh'&&!active&&paused&&box.querySelector('.arc-continue')){
      if(!progress.current()){refreshOffer();return;}
      box.replaceChildren();restart();
    }
    else if(action==='again'){
      if(session&&!session.current()){
        if(cupDay!==Circuito.day()){leave();return;}
        restart();offer();return;
      }
      session?.clear();
      if(key&&!race){
        if(id==='borghi')village.forget(key);
        progress.write(null);
      }
      restart();
    }
    else if(action==='help'||action==='replay')lesson();
    else if(action==='practice')lesson(true);
    else if(action==='done')finishLesson();
    else if(action==='voice')voice.toggle(localized(guide.done?game.hint:game.demo[guide.index].text));
  });
  listen(document,'visibilitychange',()=>{
    if(document.hidden){
      cancelRecovery?.();
      if(guide){
        reading.cancel();voice.stop();guide.touch=null;
      }else if(!paused&&active)panel(false);
    }else{
      resetClock();if(guide&&!guide.done)voice.say(localized(game.demo[guide.index].text));
      if(!paused&&!guide?.waiting)schedule();
    }
  });
  const observer=new ResizeObserver(resize);observer.observe(view);
  listen(window,'pagehide',()=>{cancelRecovery?.();checkpoint();});
  listen(window,'storage',e=>{
    if(!key||race||guide||e.key!==key&&e.key!==null||progress.current())return;
    if(paused&&active){
      const notice=box.querySelector('.arc-save');
      if(notice)notice.outerHTML=saveNotice(progress.state());
    }
    if(active||paused&&!box.querySelector('.arc-continue'))return;
    cancelRecovery?.();refreshOffer();
  });
  if(house){restart();offer();}else lesson();
  resize();
  return ()=>{
    mounted=false;reading.cancel();cancelRecovery?.();autosave.reset();
    const status=save();
    if(id==='borghi'&&key&&!race&&active&&!guide){
      if(status==='saved')village.leave(key,progress.value,s,split);
      else village.forget(key);
    }
    report();cancelAnimationFrame(frame);observer.disconnect();voice?.close();
    listeners.forEach(remove=>remove());
  };
}
