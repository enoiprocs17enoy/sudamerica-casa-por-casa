'use strict';
// Each course builds a small, isolated puzzle. The lesson runner knows nothing
// about logins, rankings or the storage used by competitive games.
window.Impara=(()=>{
  const button='<button type="button" class="learn-link" data-do="learn"><span aria-hidden="true">▶</span> Impara a giocare</button>';
  const courses=new Map();
  const hand='<svg class="tutor-hand" viewBox="0 0 42 46" aria-hidden="true"><path d="M12 37C10 31 1 24 3 21Q5 17 12 23V6a3.7 3.7 0 0 1 7 0v12c0-6 7-6 7-1 1-4 7-3 7 1 3-2 6 0 6 5 0 7-3 10-5 14Z" fill="#fffaf0" stroke="#351263" stroke-width="2.6" stroke-linejoin="round"/><rect x="11" y="35" rx="3" width="24" height="8" fill="#ffbf23" stroke="#351263" stroke-width="2.6"/></svg>';
  // Only the tutorial board changes. The fingertip follows the actual DOM
  // targets, even when the phone turns or the number pad moves.
  function playClip(modal,find,clip,onContact){
    const {path,taps=0}=clip;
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
    const clamp=n=>Math.min(1,Math.max(0,n));
    const point=key=>{
      const r=find(key).getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height*(taps ? .5 : .79),height:r.height};
    };
    const target=path.at(-1);
    const direction=find(target).classList.contains('given')||point(target).x>modal.clientWidth*.68?-1:1;
    const travel=550,hold=410,beat=travel+hold,interval=350;
    const arrive=400+(path.length-1)*beat+travel;
    const first=arrive+(taps?340:500),last=first+(taps===2?interval:0);
    const end=last+680;
    let frame,previous,time=0,contacts=0,marked;
    function stop(){
      cancelAnimationFrame(frame);
      marked?.classList.remove('tutor-follow');
      cursor.remove();
    }
    function tick(now){
      if(!modal.open){stop();return;}
      // Don't lose a gesture if a browser tab was suspended mid-demonstration.
      time+=Math.min(65,now-(previous??now));previous=now;
      const elapsed=Math.max(0,time-400);
      const i=Math.min(path.length-1,Math.floor(elapsed/beat));
      const part=clamp((elapsed-i*beat)/travel);
      const u=reduced?1:part*part*(3-2*part);
      const to=point(path[i]),from=i?point(path[i-1]):{x:to.x-64*direction,y:to.y+72};
      const retreat=reduced?0:clamp((time-last-260)/420);
      const x=from.x+(to.x-from.x)*u+direction*28*retreat;
      const y=from.y+(to.y-from.y)*u-(reduced?0:Math.sin(Math.PI*u)*14)+38*retreat;
      cursor.style.transform='translate('+x+'px,'+y+'px)';
      cursor.style.opacity=reduced?1:Math.min(clamp(elapsed/200),1-retreat);
      const delta=Math.min(Math.abs(time-first),Math.abs(time-last));
      const press=taps&&!reduced?clamp(1-delta/155):0;
      finger.style.transform='scaleX('+direction+') rotate('+(-22+11*press)+'deg) scale('+(1-.2*press)+')';
      if(part>.72&&time<last){
        const el=find(path[i]);
        if(el!==marked){
          marked?.classList.remove('tutor-follow');
          el.classList.add('tutor-follow');marked=el;
        }
      }
      if(taps&&time>=arrive){
        badge.hidden=false;
        badge.style.bottom=Math.round(to.height/2+6)+'px';
        badge.style.left=(Math.max(45,Math.min(x,modal.clientWidth-45))-x)+'px';
        const label=taps===1?'1 tocco':contacts===1?'1 di 2':'2 tocchi';
        if(badge.textContent!==label)badge.textContent=label;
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
    const complete=new Set(),answers=new Set(),last=lessons.length;
    let pos=0,passed=false,pending,exam,stroke,helping=false,failed=false;
    let watching=false,stopClip;
    const current=()=>lessons[pos];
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
      if(hasClips)stopClip=playClip(modal,find,{path:[key],taps:twice?2:1});
      else el.insertAdjacentHTML('beforeend',hand);
    }
    function controlsForStep(){
      tryIt.hidden=replay.hidden=!watching;
      prev.hidden=watching&&!pos;
      page.classList.toggle('watching',watching);
      stage.inert=controls.inert=watching;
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
      stopClip?.();
      pending=stroke=null;
      page.hidden=true;list.hidden=false;
      list.innerHTML='<button data-nav="resume">← Riprendi</button><h2 tabindex="-1">Scegli una lezione</h2>'+
        (hasClips?'<p>Segui la mano. Con “Rivedi” ripeti la scena, con “Prova tu” rifai la mossa. La partita resta al sicuro.</p>':
          '<p>Puoi ripetere ogni prova. Qui non perdi punti e la tua partita resta al sicuro.</p>')+
        [...lessons.map(l=>l.title),'Prova finale'].map((title,i)=>
          '<button data-jump="'+i+'" '+(i===pos?'aria-current="step"':'')+'><span>'+
          (complete.has(i)?'✓':i+1)+'</span>'+title+'</button>').join('')+
        '<h3>Quando giochi per i punti</h3><p>'+course.rules+'</p>'+
        '<p>Con gli aiuti la partita diventa un allenamento. Non dà punti o EXP e non entra in classifica. EXP sono i punti esperienza della tua casa.</p>'+
        '<p>Dal Menu puoi cambiare difficoltà, iniziare una partita o riprenderne una salvata. Ogni giorno puoi vincere un premio per difficoltà.</p>';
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
      bar.max=last+1;bar.value=pos+(passed?1:0);
      get('.tutor-path b').textContent=(pos+1)+' di '+(last+1);
      page.classList.toggle('passed',passed);
      controlsForStep();
    }
    function demonstrate(){
      const s=current();
      say(s.watch.text,'demo');
      stopClip=playClip(modal,find,s.watch,done=>{
        if(!done){
          if(s.between)board(true);
          return;
        }
        passed=true;complete.add(pos);
        answers.add(s.targets[0]);
        board();refresh();say(s.ok,'good');
      });
    }
    function lesson(i,manual=false){
      stopClip?.();
      watching=!!lessons[i]?.watch&&!manual;
      pos=i;passed=helping=failed=false;pending=stroke=null;answers.clear();
      if(pos===last)exam=course.practice();
      list.hidden=true;page.hidden=false;
      board();refresh();
      if(watching)demonstrate();else say(current()?.task||exam.task);
      heading.focus({preventScroll:true});
    }
    function guide(){
      pending=null;clear();
      helping=!helping;controlsForStep();
      if(!helping){say(current()?.task||exam.task);return;}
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
      say(s.hint||s.task,'demo');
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
        say((s.more||s.task)+' '+(left===1?'Ne manca una.':'Ne mancano '+left+'.'));
        find(keys.at(-1))?.focus({preventScroll:true});return;
      }
      passed=true;complete.add(pos);
      board();refresh();say(s.ok,'good');action.focus({preventScroll:true});
    }
    function tap(key,time,enter=false){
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
      if(command==='index'){showIndex();return;}
      if(command==='resume'){
        if(watching&&!passed){lesson(pos);return;}
        list.hidden=true;page.hidden=false;heading.focus({preventScroll:true});return;
      }
      if(watching){
        if(command==='try')lesson(pos,true);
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
    modal.showModal();lesson(0);
    return {close(){stopClip?.();modal.close();modal.remove();}};
  }
  return {button,open,register:(mode,create)=>courses.set(mode,create)};
})();
