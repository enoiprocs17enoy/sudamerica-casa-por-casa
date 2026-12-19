'use strict';
// Each course builds a small, isolated puzzle. The lesson runner knows nothing
// about logins, rankings or the storage used by competitive games.
window.Impara=(()=>{
  const button='<button type="button" class="learn-link" data-do="learn"><span aria-hidden="true">▶</span> Impara a giocare</button>';
  const courses=new Map();
  const hand='<svg class="tutor-hand" viewBox="0 0 42 46" aria-hidden="true"><path d="M12 37C10 31 1 24 3 21Q5 17 12 23V6a3.7 3.7 0 0 1 7 0v12c0-6 7-6 7-1 1-4 7-3 7 1 3-2 6 0 6 5 0 7-3 10-5 14Z" fill="#fffaf0" stroke="#351263" stroke-width="2.6" stroke-linejoin="round"/><rect x="11" y="35" rx="3" width="24" height="8" fill="#ffbf23" stroke="#351263" stroke-width="2.6"/></svg>';
  // Only the tutorial board changes. The fingertip follows the actual DOM
  // targets, even when the phone turns or the number pad moves.
  function playClip(modal,find,clip,onContact,player){
    const {path,taps=0,cues,pressAt}=clip;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cursor=document.createElement('div');
    cursor.className='tutor-finger';
    cursor.setAttribute('aria-hidden','true');
    cursor.innerHTML='<svg viewBox="0 0 64 76" stroke="#351263" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">'+
      '<path d="M20 63C15 53 4 46 3 39C2 33 8 31 12 35L16 39V10C16 1 28 1 28 10V27C28 19 39 19 40 27C41 21 51 24 51 31C54 27 61 30 61 37Q62 52 54 63Z" fill="#fffdf3"/>'+
      '<path d="M17 49Q30 56 41 52Q55 48 59 38Q59 52 52 62H22Z" fill="#e1cef3" stroke="none"/>'+
      '<path d="M28 27v7M40 27v8M51 31v6" stroke-width="2.7"/>'+
      '<rect x="17" y="60" width="40" height="13" rx="4" fill="#ffbe24"/>'+
      '<path d="M22 64h21" stroke="#fff4ba" stroke-width="2"/><circle cx="50" cy="66" r="2" fill="#51178e" stroke="none"/></svg>'+
      '<span class="tutor-count" hidden></span>';
    modal.append(cursor);
    const finger=cursor.firstElementChild,badge=cursor.lastElementChild;
    const filmStage=(player||modal.querySelector('.first-game'))&&modal.querySelector('.tutor-stage');
    const clamp=n=>Math.min(1,Math.max(0,n));
    const target=find(path.at(-1));
    const keypadHint=!player&&target.hasAttribute('data-floor');
    const endBox=target.getBoundingClientRect();
    const direction=target.classList.contains('given')||endBox.left+endBox.width/2>modal.clientWidth*.68?-1:1;
    const point=i=>{
      const el=find(path[i]),r=el.getBoundingClientRect();
      // Keep the digit readable while pressing a floor key or a viewpoint.
      const pressing=i===pressAt||i===path.length-1&&taps;
      const offset=el.hasAttribute('data-floor')?direction*.21:0;
      const height=pressing&&!el.hasAttribute('data-edge') ? .5 : .82;
      return {x:r.left+r.width*(.5+offset),y:r.top+r.height*height,above:r.height*height};
    };
    const travel=cues?380:550,interval=350,lead=cues?180:400;
    // A move can include a selection before the final tap, e.g. lot then height.
    let start=lead,selectionTime=Infinity,selected=false;
    const stops=path.map((key,i)=>{
      const at=start;
      // A waypoint without a caption keeps the hand moving along the line.
      const caption=cues?.[i][1];
      const hold=!cues?410:caption?Math.max(650,32*caption.length):0;
      start+=travel+hold;
      if(i===pressAt){selectionTime=start;start+=520;}
      return at;
    });
    const arrive=stops.at(-1)+travel;
    const first=cues?start:arrive+(taps?340:500),last=first+(taps===2?interval:0);
    const end=last+(player?player.readTime:680);
    let frame,previous,time=0,contacts=0,marked,active=-1,paused=false;
    stop.pause=(value,hide=false)=>{
      if(!cursor.isConnected)return;
      cursor.hidden=hide||time>=last+680;
      if(paused===value)return;
      paused=value;
      if(paused)cancelAnimationFrame(frame);
      else{previous=undefined;frame=requestAnimationFrame(tick);}
    };
    function stop(){
      cancelAnimationFrame(frame);
      marked?.classList.remove('tutor-follow');
      cursor.remove();
    }
    function tick(now){
      if(!modal.open){stop();return;}
      // Don't lose a gesture if a browser tab was suspended mid-demonstration.
      time+=Math.min(65,now-(previous??now));previous=now;
      const elapsed=Math.max(0,time-lead);
      let i=0;
      while(i+1<stops.length&&time>=stops[i+1])i++;
      if(player){
        if(i!==active){active=i;player.cue(i);}
        player.progress(time/end);
        if(time>=last+680){
          cursor.hidden=true;
          if(time<end)frame=requestAnimationFrame(tick);
          else{stop();player.finish();}
          return;
        }
      }
      const part=clamp((time-stops[i])/travel);
      const u=reduced?1:part*part*(3-2*part);
      const to=point(i),from=i?point(i-1):{x:to.x-64*direction,y:to.y+(keypadHint?-38:72)};
      const retreat=reduced?0:clamp((time-last-260)/420);
      const x=from.x+(to.x-from.x)*u+direction*28*retreat;
      const tip=from.y+(to.y-from.y)*u-(reduced?0:Math.sin(Math.PI*u)*14);
      // Turn the wrist sideways at the bottom instead of covering the caption.
      const edge=keypadHint?1:filmStage?clamp(1-(filmStage.getBoundingClientRect().bottom-tip)/58):0;
      const y=tip+38*retreat*(1-edge);
      cursor.style.transform='translate('+x+'px,'+y+'px)';
      cursor.style.opacity=reduced?1:Math.min(clamp(elapsed/200),1-retreat);
      const delta=Math.min(Math.abs(time-selectionTime),taps?Math.min(Math.abs(time-first),Math.abs(time-last)):Infinity);
      const press=reduced?0:clamp(1-delta/155);
      finger.style.transform='scaleX('+direction+') rotate('+(-22-56*edge+11*press)+'deg) scale('+(1-.2*press)+')';
      if(part>.72&&time<last){
        const el=find(path[i]);
        if(el!==marked){
          marked?.classList.remove('tutor-follow');
          el.classList.add('tutor-follow');marked=el;
        }
      }
      const selecting=i===pressAt&&part===1&&time>=selectionTime-800;
      if(selecting||taps&&time>=arrive&&(!player||time>=first-800)){
        badge.hidden=false;
        badge.style.bottom=Math.round(to.above+6)+'px';
        badge.style.left=(Math.max(45,Math.min(x,modal.clientWidth-45))-x)+'px';
        const label=selecting||taps===1?'1 tocco':contacts===1?'1 di 2':'2 tocchi';
        if(badge.textContent!==label)badge.textContent=label;
      }else badge.hidden=true;
      if(!selected&&time>=selectionTime){
        selected=true;
        cursor.append(document.createElement('i'));
        player.select(path[pressAt]);
      }
      if(time>=first+contacts*interval&&contacts<Math.max(taps,1)){
        contacts++;
        if(taps){
          const ring=document.createElement('i');
          cursor.append(ring);
        }
        onContact?.(contacts===Math.max(taps,1));
      }
      if(time<end)frame=requestAnimationFrame(tick);
      else stop();
    }
    frame=requestAnimationFrame(tick);
    return stop;
  }
  function open(parent,mode,inGame,leave){
    const course=courses.get(mode)(),{name,theme,icon,lessons}=course;
    const modal=document.createElement('dialog');
    modal.className='learn tutor';
    modal.setAttribute('aria-label','Impara a giocare a '+name);
    modal.innerHTML='<div class="cup-window meadow '+theme+'">'+
      '<div class="cup-head"><span class="bloom-icon" aria-hidden="true"><span class="'+icon+'"></span></span>'+
      '<div><small>IMPARA A GIOCARE</small><strong>'+name+'</strong></div>'+
      '<button class="exit" data-nav="leave" aria-label="Chiudi e torna al gioco"><span>Chiudi</span></button></div>'+
      '<div class="tutor-area"><div class="tutor-page">'+
        '<div class="tutor-intro">'+
          '<div class="tutor-path"><button data-nav="index">☰ Lezioni</button><progress></progress><b></b></div>'+
          '<div class="tutor-idea" aria-live="polite" aria-atomic="true"><h2 tabindex="-1"></h2><p></p></div>'+
        '</div><div class="tutor-stage"></div>'+
        '<div class="tutor-panel"><div class="tutor-controls"></div>'+
          '<div class="tutor-message" role="status" aria-atomic="true"></div>'+
          '<div class="tutor-buttons"><button data-nav="back"></button><button data-nav="action"></button></div>'+
          '<button data-nav="full" hidden>Guida completa →</button>'+
        '</div></div><div class="tutor-index" hidden></div></div></div>';
    parent.append(modal);
    const get=selector=>modal.querySelector(selector);
    const page=get('.tutor-page'),list=get('.tutor-index'),heading=get('h2'),description=get('.tutor-idea p');
    const stage=get('.tutor-stage'),controls=get('.tutor-controls'),message=get('.tutor-message');
    const prev=get('[data-nav=back]'),action=get('[data-nav=action]'),bar=get('progress');
    const tryIt=document.createElement('button'),replay=document.createElement('button');
    tryIt.dataset.nav='try';tryIt.textContent='Prova tu';
    replay.dataset.nav='replay';replay.textContent='↻ Rivedi';
    const hasClips=lessons.some(s=>s.watch);
    if(hasClips){
      get('.tutor-path').append(tryIt);
      action.before(replay);
    }
    const film=!!lessons[0]?.watch?.cues;
    let pause,paused=false;
    if(film){
      page.classList.add('film');
      get('[data-nav=index]').textContent='Leggi le regole';
      const chapters=document.createElement('nav');
      chapters.className='film-chapters';
      chapters.setAttribute('aria-label','Parti del tutorial');
      chapters.innerHTML=course.chapters.map(({name,start},i)=>
        '<button type="button" data-jump="'+start+'"><span>'+(i+1)+'</span>'+name+'</button>').join('');
      get('.tutor-intro').prepend(chapters);
      list.classList.add('film-guide');
      pause=document.createElement('button');
      pause.dataset.nav='pause';
      tryIt.before(pause);
    }
    function playback(value){
      paused=value;
      pause.textContent=value?'Riprendi':'Pausa';
      pause.setAttribute('aria-label',value?'Riprendi la partita guidata':'Metti in pausa');
      page.classList.toggle('paused',value);
    }
    const complete=new Set(),answers=new Set(),last=lessons.length;
    let pos=0,passed=false,pending,exam,stroke,helping=false,failed=false;
    let watching=false,stopClip;
    let quick=!!course.intro;
    const full=get('[data-nav=full]');
    const current=()=>quick?course.intro[pos]:lessons[pos];
    const instruction=()=>answers.size&&current()?.next||current()?.task||exam.task;
    const find=key=>get('[data-key="'+key+'"]');
    const remaining=()=>current().targets.filter(k=>!answers.has(k));
    const keyOf=el=>/^\d+$/.test(el.dataset.key)?Number(el.dataset.key):el.dataset.key;
    function say(text,state=''){
      message.className='tutor-message '+state;
      message.textContent=text;
    }
    function clear(){
      if(!watching)stopClip?.();
      for(const el of modal.querySelectorAll('.tutor-point,.tutor-wrong,.tutor-wait')){
        el.classList.remove('tutor-point','tutor-wrong','tutor-wait');
      }
      get('.tutor-hand')?.remove();
    }
    function point(key,twice){
      const el=find(key);
      if(!el)return;
      el.classList.add('tutor-point');
      el.classList.toggle('tutor-twice',!!twice);
      // A hint repeats the gesture without making the player's move.
      if(hasClips||quick)stopClip=playClip(modal,find,{path:[key],taps:twice?2:1});
      else el.insertAdjacentHTML('beforeend',hand);
    }
    function controlsForStep(){
      replay.hidden=!watching;
      tryIt.hidden=!watching||!!current()?.example;
      prev.hidden=watching&&!pos;
      page.classList.toggle('watching',watching);
      stage.inert=controls.inert=watching;
      if(film){
        pause.hidden=!watching||passed&&pos===last-1;
        const chapter=course.chapters.filter(c=>c.start<=pos).at(-1);
        for(const tab of page.querySelectorAll('.film-chapters button')){
          if(Number(tab.dataset.jump)===chapter.start)tab.setAttribute('aria-current','step');
          else tab.removeAttribute('aria-current');
        }
      }
      if(watching){
        prev.textContent='← Indietro';
        action.textContent=pos===last-1?'Prova finale →':'Successivo →';
        action.classList.remove('helping');
        action.classList.add('ready');
        return;
      }
      prev.textContent=failed?'← Ripassa':passed?'↺ Riprova':current()?.watch?'← Guarda':pos?'← Indietro':'Prova finale';
      action.textContent=failed?'Riprova':passed?(pos===last?(inGame?'Torna alla partita':'Vai al gioco'):
        pos===last-1?'Prova finale →':'Continua →'):helping?'Nascondi aiuto':'Mostrami';
      action.classList.toggle('ready',passed||failed);
      action.classList.toggle('helping',helping);
    }
    function showIndex(){
      if(film&&watching)stopClip.pause(true,true);
      else stopClip?.();
      pending=stroke=null;
      page.hidden=true;list.hidden=false;
      const resume='<button data-nav="resume">← Riprendi</button>';
      const jumps=[...lessons.map(l=>l.title),'Prova finale'].map((title,i)=>
        '<button data-jump="'+i+'" '+(i===pos?'aria-current="step"':'')+'><span>'+
        (complete.has(i)?'✓':i+1)+'</span>'+title+'</button>').join('');
      if(film){
        list.innerHTML='<div class="film-guide-title">'+resume+'<h2 tabindex="-1">Regole</h2></div>'+
          course.rules.map(([title,text])=>'<h3>'+title+'</h3><p>'+text+'</p>').join('')+
          '<h3>Vai a una scena</h3>'+jumps;
      }else{
        list.innerHTML=resume+'<h2 tabindex="-1">Scegli una lezione</h2>'+
          (hasClips?'<p>Segui la mano. Con “Rivedi” ripeti la scena, con “Prova tu” rifai la mossa. La partita resta al sicuro.</p>':
            '<p>Puoi ripetere ogni prova. Qui non perdi punti e la tua partita resta al sicuro.</p>')+
          jumps+'<h3>Quando giochi per i punti</h3><p>'+course.rules+'</p>'+
          '<p>Con gli aiuti la partita diventa un allenamento. Non dà punti o EXP e non entra in classifica. EXP sono i punti esperienza della tua casa.</p>'+
          '<p>Dal Menu puoi cambiare difficoltà, iniziare una partita o riprenderne una salvata. Ogni giorno puoi vincere un premio per difficoltà.</p>';
      }
      list.scrollTop=0;list.querySelector('h2').focus({preventScroll:true});
    }
    function board(between=false){
      clear();controls.replaceChildren();
      if(pos===last)exam.draw(stage,controls);
      else course.draw(stage,controls,current(),answers,passed,between);
      for(const el of page.querySelectorAll('button[data-cell],button[data-check],button[data-tower],button[data-meadow]')){
        el.dataset.key=el.dataset.cell??el.dataset.check??el.dataset.tower??el.dataset.meadow;
      }
      page.classList.toggle('has-keys',!!controls.childElementCount);
      page.classList.toggle('has-tools',!!controls.querySelector('.tower-tools'));
      if(pos<last){
        const s=current();
        if(film&&(passed||between||!watching))course.annotate(stage,s,s.watch.cues.length-1);
        for(const el of page.querySelectorAll('[data-key]')){
          const key=keyOf(el);
          const focus=passed&&s.afterFocus||s.focus;
          if(stage.contains(el)&&focus&&!focus.includes(key)&&!s.targets.includes(key))el.classList.add('tutor-muted');
          if(!watching&&s.trace?.includes(key)){
            el.classList.add('tutor-trace');
            el.style.setProperty('--order',s.trace.indexOf(key));
          }
          if(answers.has(key)&&!s.preview)el.classList.add('tutor-did');
          if(!passed&&s.cue?.includes(key)&&!answers.has(key))el.classList.add('tutor-cue');
        }
      }
    }
    function refresh(){
      const s=current();
      heading.textContent=passed&&pos===last?'Ci sei riuscito!':failed?'Bomba scoperta!':s?.title||'Prova finale';
      description.textContent=passed&&pos===last?course.finish:failed?exam.reason:(
        s?.why||course.challenge);
      const movie=film&&pos<last;
      description.hidden=film&&watching;
      bar.max=movie?last:last+1;
      if(!movie||!watching||!passed)bar.value=pos+(passed?1:0);
      if(movie)bar.setAttribute('aria-label','Scena '+(pos+1)+' di '+last);
      else bar.removeAttribute('aria-label');
      get('.tutor-path b').textContent=movie?(pos+1)+' / '+last:(pos+1)+' di '+(last+1);
      if(film&&pos===last)get('.tutor-path b').textContent=passed?'Completata':'Tocca a te';
      if(watching&&s?.won&&passed){
        heading.textContent='Partita vinta!';
        bar.value=last;
      }
      page.classList.toggle('passed',passed);
      controlsForStep();
    }
    function demonstrate(){
      const s=current();
      if(film)playback(false);
      say(film?s.watch.cues[0][1]:s.watch.text,'demo');
      stopClip=playClip(modal,find,s.watch,done=>{
        if(!done){
          if(s.between)board(true);
          return;
        }
        passed=true;complete.add(pos);
        for(const target of s.targets)answers.add(target);
        board();refresh();say(s.ok,'good');
      },film?{
        readTime:Math.max(1200,s.ok.length*32),
        select(key){
          answers.add(key);
          board();
        },
        cue(i){
          course.annotate(stage,s,i);
          if(i&&s.watch.cues[i][1])say(s.watch.cues[i][1],'demo');
        },
        progress(fraction){
          if((!s.won||!passed)&&pos+fraction-bar.value>.015)bar.value=pos+fraction;
        },
        finish(){if(pos<last-1)lesson(pos+1);}
      }:undefined);
    }
    function lesson(i,manual=false){
      stopClip?.();
      watching=!!lessons[i]?.watch&&!manual;
      pos=i;passed=helping=failed=false;pending=stroke=null;answers.clear();
      if(pos===last)exam=course.practice();
      list.hidden=true;page.hidden=false;
      board();refresh();
      if(watching)demonstrate();else say(instruction());
      heading.focus({preventScroll:true});
    }
    // The short round has no playback clock. Only the player's gesture advances it.
    function firstRound(){
      const s=current();
      pending=null;
      page.classList.add('first-game');
      page.classList.toggle('passed',passed);
      full.hidden=false;
      replay.hidden=true;
      stage.inert=controls.inert=passed;
      board();
      heading.textContent=passed?'Hai vinto!':s.title;
      description.textContent=passed?s.done:s.why;
      if(passed){
        stage.firstElementChild.classList.add('film-won');
        stage.querySelectorAll('.tutor-muted').forEach(el=>el.classList.remove('tutor-muted'));
        prev.textContent='Riprova';
        action.textContent=inGame?'Torna alla partita':'Gioca';
        action.classList.add('ready');
        action.focus({preventScroll:true});
        return;
      }
      const key=remaining()[0];
      say(instruction());
      const el=find(key);
      el.setAttribute('aria-label',el.getAttribute('aria-label')+'. '+instruction());
      point(key,s.twice);
      el.focus({preventScroll:true});
    }
    function firstTap(key,time,enter){
      if(passed)return;
      const s=current(),target=remaining()[0];
      if(key!==target){
        pending=null;
        clear();point(target,s.twice);
        say(instruction(),'demo');
        return;
      }
      if(s.twice&&!enter&&!(pending&&time-pending.time<=400)){
        pending={key,time};
        stopClip?.();
        say('Due tocchi veloci nello stesso punto.','demo');
        return;
      }
      answers.add(key);
      if(!remaining().length){
        if(pos===course.intro.length-1)passed=true;
        else{pos++;answers.clear();}
      }
      firstRound();
    }
    function guide(){
      pending=null;clear();
      helping=!helping;controlsForStep();
      if(!helping){say(instruction());return;}
      if(pos===last){
        const h=exam.hint();
        if(h.key!==undefined)point(h.key,h.twice);
        say(h.text,'demo');return;
      }
      const s=current();
      const todo=remaining();
      point(todo[0],s.twice);
      if(s.drag&&s.trace&&todo.length>1){
        const finger=get('.tutor-hand'),start=find(todo[0]),end=find(todo.at(-1));
        finger.style.setProperty('--dx',(end.offsetLeft-start.offsetLeft)+'px');
        finger.style.setProperty('--dy',(end.offsetTop-start.offsetTop)+'px');
        finger.classList.add('tutor-swipe');
      }
      say(answers.size&&s.next||s.hint||s.task,'demo');
    }
    function wrong(key,text){
      find(key)?.classList.add('tutor-wrong');
      say(text,'retry');
    }
    function solve(keys,twice,repeat=false){
      clear();helping=false;controlsForStep();
      if(pos===last){
        const result=exam.play(keys,twice,repeat);
        if(result.wrong){wrong(keys[0],result.wrong);return;}
        failed=!!result.lost;passed=!!result.won;
        if(passed)complete.add(pos);
        board();refresh();
        say(passed?course.win:result.text||exam.task,passed?'good':failed||result.bad?'retry':'');
        const target=result.focus?get('.tutor-page '+result.focus):find(keys[0]);
        (passed||!target||target.disabled?heading:target).focus({preventScroll:true});
        return;
      }
      const s=current();
      const miss=keys.find(k=>!s.targets.includes(k));
      if(miss!==undefined){
        wrong(miss,course.explain?.(s,miss)||s.retry||s.hint||s.task);
        return;
      }
      if(s.twice&&!twice){
        wrong(keys[0],'Servono due tocchi rapidi. Da tastiera premi Invio.');
        return;
      }
      if(keys.every(k=>answers.has(k))){
        say('Hai già trovato questa casella. Cerca le altre rimaste.','demo');return;
      }
      keys.forEach(k=>answers.add(k));
      const left=remaining().length;
      if(left){
        board();
        say(s.next||(s.more||s.task)+' '+(left===1?'Ne manca una.':'Ne mancano '+left+'.'));
        find(keys.at(-1))?.focus({preventScroll:true});return;
      }
      passed=true;complete.add(pos);
      board();refresh();say(s.ok,'good');action.focus({preventScroll:true});
    }
    function tap(key,time,enter=false){
      if(quick){firstTap(key,time,enter);return;}
      if(passed||failed){action.focus({preventScroll:true});return;}
      const twice=enter||!!(pending&&pending.key===key&&time-pending.time<=400);
      pending=null;
      if(pos===last&&exam.gestures&&typeof key==='number'){
        // Game marks take effect on the first tap. Keep their prior value for
        // a second tap on the same square, as in the actual game.
        if(!twice&&time!==undefined)pending={key,time};
        solve([key],twice,twice&&!enter);
      }else if(!twice&&current()?.twice&&current().targets.includes(key)&&time!==undefined){
        clear();pending={key,time};find(key).classList.add('tutor-wait');
        say('Due tocchi veloci nello stesso punto. Se ti fermi, riparti con due tocchi.','demo');
      }else solve([key],twice);
    }
    function nav(command){
      pending=stroke=null;
      if(command==='leave'){stopClip?.();leave();return;}
      if(quick){
        if(command==='full'){
          quick=false;full.hidden=true;
          page.classList.remove('first-game');
          lesson(0);
        }else if(command==='back'){
          pos=0;passed=false;answers.clear();firstRound();
        }else if(command==='action'&&passed)leave();
        return;
      }
      if(command==='index'){showIndex();return;}
      if(command==='resume'){
        if(film&&watching){
          list.hidden=true;page.hidden=false;stopClip.pause(paused);
          heading.focus({preventScroll:true});return;
        }
        if(watching&&!passed){lesson(pos);return;}
        list.hidden=true;page.hidden=false;heading.focus({preventScroll:true});return;
      }
      if(watching){
        if(command==='pause'&&film){playback(!paused);stopClip.pause(paused);}
        else if(command==='try')lesson(pos,true);
        else if(command==='replay')lesson(pos);
        else if(command==='back'&&pos)lesson(pos-1);
        else if(command==='action')lesson(pos+1);
        return;
      }
      if(command==='back'){
        if(current()?.watch)lesson(pos,passed);
        else if(passed)lesson(pos);
        else lesson(pos?pos-1:last);
        return;
      }
      if(command==='action'){
        if(failed)lesson(pos);
        else if(passed){if(pos===last)leave();else lesson(pos+1);}
        else guide();
      }
    }
    modal.onclick=e=>{
      const el=e.target.closest('button');
      if(!el||el.disabled)return;
      if(el.dataset.nav)return nav(el.dataset.nav);
      if(el.dataset.jump!==undefined)return lesson(Number(el.dataset.jump));
      if(!watching&&el.dataset.key!==undefined)tap(keyOf(el),e.detail?e.timeStamp:undefined);
    };
    // Trace multiple crosses in one stroke, including intermediate squares on
    // screens which coalesce pointer events. An ordinary tap uses click.
    if(mode==='quartieri'){
      stage.onpointerdown=e=>{
        const el=e.target.closest('[data-cell]');
        if(!el||!e.isPrimary||e.button!==0||passed||failed||!(current()?.drag||pos===last))return;
        stroke={id:e.pointerId,keys:[Number(el.dataset.cell)]};
      };
      stage.onpointermove=e=>{
        if(stroke?.id!==e.pointerId)return;
        const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]');
        if(!stage.contains(el))return;
        const i=Number(el.dataset.cell),j=stroke.keys.at(-1);
        if(i===j)return;
        if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);
        const dx=i%5-j%5,dy=Math.floor(i/5)-Math.floor(j/5),steps=Math.max(Math.abs(dx),Math.abs(dy));
        for(let k=1;k<=steps;k++){
          const v=j+Math.round(dx*k/steps)+5*Math.round(dy*k/steps);
          if(!stroke.keys.includes(v))stroke.keys.push(v);
        }
        stroke.keys.forEach(v=>find(v).classList.add('tutor-wait'));
      };
      stage.onpointercancel=()=>{stroke=null;clear();};
      stage.onpointerup=e=>{
        if(stroke?.id!==e.pointerId)return;
        const {keys}=stroke;stroke=null;
        if(keys.length>1){pending=null;solve(keys,false);}
      };
    }
    modal.onkeydown=e=>{
      if(watching||!list.hidden||e.altKey||e.ctrlKey||e.metaKey||passed||failed)return;
      const key=e.key.toLowerCase(),el=e.target.closest('[data-key]');
      if(key==='enter'&&el){
        e.preventDefault();if(!e.repeat)tap(keyOf(el),undefined,true);
      }else if(mode==='grattacieli'){
        const id=/^[1-4]$/.test(key)?'piano'+key:key==='m'?'pencil':['delete','backspace'].includes(key)?'erase':null;
        if(id&&find(id)&&!find(id).disabled){e.preventDefault();if(!e.repeat)tap(id);}
      }
    };
    modal.oncancel=e=>{e.preventDefault();if(!list.hidden)nav('resume');else leave();};
    modal.showModal();
    if(quick)firstRound();else lesson(0);
    return {close(){stopClip?.();modal.close();modal.remove();}};
  }
  return {button,open,register:(mode,create)=>courses.set(mode,create)};
})();
