'use strict';
// Tutorials own all their state. The live game and its reward handlers stay
// outside the dialog, even if the player goes back or replays a scene.
window.Impara=(()=>{
  const courses=new Map();
  const button='<button type="button" class="learn-link" data-do="learn"><span aria-hidden="true">▶</span> Impara a giocare</button>';
  const svg=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
  const icons={
    leave:svg('<path d="M5 5l14 14M5 19 19 5"/>'),
    audio:svg('<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path class="off" d="m16 10 5 5m0-5-5 5"/><path class="on" d="M16 8q4 4 0 8"/><path class="on wave" d="M19 5q7 7 0 14"/>'),
    replay:svg('<path d="M4 5v6h6M4 11a8 8 0 1 1 2 7"/>'),
    back:svg('<path d="m14 5-7 7 7 7"/>'),
    pause:svg('<path d="M8 5v14m8-14v14" stroke-width="4"/>'),
    play:svg('<path d="M6 4v16l14-8z" fill="currentColor"/>'),
    book:svg('<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>')
  };
  // Each beat describes a reason and a gesture. Its immutable snapshots serve
  // both autoplay and hands-on practice, including jumping to a later chapter.
  function story(initial,apply){
    let state=initial;
    const scenes=[];
    function scene(title,topic,...beats){
      for(const b of beats){
        b.before=state;
        b.path=b.path??(b.key===undefined?[]:[b.key]);
        b.frames=b.path.map(key=>{
          if(b.taps||b.swipe)state=apply(state,key,b);
          return state;
        });
      }
      scenes.push({title,topic,beats});
    }
    return {scene,scenes,get end(){return state;}};
  }
  // The gesture plays under the subtitle. Leave enough time for both, even
  // with a longer translation or a long swipe sequence.
  function timing(b,text=b.text){
    const words=text.replaceAll('*','').trim();
    const reading=Math.max(1600,words.length*48+300,words.split(/\s+/).length*225+310);
    const moving=!!(b.taps||b.swipe);
    const gap=b.gap??(b.drag?215:moving?360:430);
    const repeat=b.taps===2?205:0;
    const span=Math.max(0,b.path.length-1)*gap+repeat;
    const first=Math.max(410,reading*(b.swipe ? .4 : moving ? .53 : .27)-span*.42);
    const end=Math.max(reading,first+span+(b.hold??(moving?460:330)));
    return {first,gap,repeat,end};
  }
  function caption(node,text){
    node.replaceChildren();
    for(const [i,t] of text.split('*').entries()){
      if(i%2){const strong=document.createElement('strong');strong.textContent=t;node.append(strong);}
      else node.append(t);
    }
  }
  function open(parent,mode,inGame,leave){
    const course=courses.get(mode)(),{name,theme,icon,scenes}=course;
    const modal=document.createElement('dialog');
    modal.className='learn tutor';
    const language=()=>window.GameI18n?.locale||'it';
    const translate=text=>window.GameI18n?.t(text)??text;
    modal.lang=language();
    modal.setAttribute('aria-label','Impara a giocare a '+name);
    modal.innerHTML='<div class="cup-window meadow '+theme+'">'+
      '<div class="cup-head"><span class="bloom-icon" aria-hidden="true"><span class="'+icon+'"></span></span>'+
      '<div class="tutor-brand"><small>IMPARA A GIOCARE</small><strong>'+name+'</strong></div>'+
      '<button type="button" data-nav="audio">'+icons.audio+'<span>Audio<span data-audio-status></span></span></button>'+
      '<button data-nav="leave" aria-label="Chiudi e torna al gioco">'+icons.leave+'</button></div>'+
      '<div class="tutor-area"><div class="tutor-page">'+
        '<div class="tutor-intro"><div class="tutor-path"><b></b><progress aria-label="Avanzamento"></progress>'+
          '<button data-nav="index">'+icons.book+'Regole</button></div>'+
          '<div class="tutor-rules">'+course.tips.map(label=>'<div>'+label+'</div>').join('')+'</div></div>'+
        '<div class="tutor-stage" dir="ltr"></div>'+
        '<div class="tutor-panel"><div class="tutor-controls" dir="ltr"></div>'+
        '<div class="tutor-message" role="status" aria-atomic="true"><h2 tabindex="-1"></h2><p data-i18n-skip></p></div>'+
        '<div class="tutor-buttons">'+
          '<button data-nav="back" aria-label="Passaggio precedente">'+icons.back+'</button>'+
          '<button data-nav="replay" aria-label="Rivedi questo passaggio">'+icons.replay+'</button>'+
          '<button data-nav="pause"></button><button data-nav="action"></button></div>'+
        '<button data-nav="try">Prova la mossa</button></div></div>'+
        '<div class="tutor-index" hidden><div class="tutor-guide-head"><button data-nav="resume">← Torna</button><h2>Regole</h2></div>'+
        '<button data-nav="speed">Velocità normale</button>'+
        '<button data-nav="quick">Vai subito alla prova senza punti →</button>'+
        course.rules.map(([label,txt])=>'<h3>'+label+'</h3><p>'+txt+'</p>').join('')+
        '<h3>Vai a un passaggio</h3>'+[...scenes.map(s=>s.title),'Tocca a te'].map((title,i)=>
          '<button data-jump="'+i+'"><b>'+(i+1)+'</b>'+title+'</button>').join('')+
        '<p>La prova è separata dalla tua partita. Qui non guadagni e non perdi punti.</p></div></div>'+
        '<div class="tutor-notice" role="status" hidden></div></div>';
    parent.append(modal);
    const get=selector=>modal.querySelector(selector);
    const nav=key=>get('[data-nav="'+key+'"]');
    let fast=false;
    try{fast=localStorage.getItem('mc.lessons.fast')==='1';}catch{}
    function showSpeed(){
      nav('speed').textContent=fast?'Velocità 1,3×':'Velocità normale';
      nav('speed').setAttribute('aria-pressed',String(fast));
    }
    showSpeed();
    const page=get('.tutor-page'),list=get('.tutor-index'),heading=get('.tutor-message h2'),message=get('.tutor-message p');
    const stage=get('.tutor-stage'),controls=get('.tutor-controls'),progress=get('progress'),label=get('.tutor-path b');
    const action=nav('action'),pause=nav('pause'),attempt=nav('try'),note=get('.tutor-notice');
    const last=scenes.length;
    progress.max=last;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let noticeTimer,hintFrame=0;
    const notify=text=>{
      note.textContent=text;note.hidden=false;clearTimeout(noticeTimer);
      noticeTimer=setTimeout(()=>note.hidden=true,3400);
    };
    let voice=VoceGuida(modal.lang,nav('audio'),notify);
    const finger=document.createElement('div');
    finger.className='tutor-finger';finger.hidden=true;
    finger.setAttribute('aria-hidden','true');
    finger.innerHTML='<svg viewBox="0 0 64 76" stroke="#351263" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">'+
      '<path d="M20 63C15 53 4 46 3 39C2 33 8 31 12 35L16 39V10C16 1 28 1 28 10V27C28 19 39 19 40 27C41 21 51 24 51 31C54 27 61 30 61 37Q62 52 54 63Z" fill="#fffdf3"/>'+
      '<path d="M17 49Q30 56 41 52Q55 48 59 38Q59 52 52 62H22Z" fill="#e1cef3" stroke="none"/>'+
      '<path d="M28 27v7M40 27v8M51 31v6" stroke-width="2.7"/>'+
      '<rect x="17" y="60" width="40" height="13" rx="4" fill="#ffbe24"/>'+
      '<path d="M22 64h21" stroke="#fff4ba" stroke-width="2"/><circle cx="50" cy="66" r="2" fill="#51178e" stroke="none"/></svg>'+
      '<span class="tutor-count" hidden></span>';
    modal.append(finger);
    const glove=finger.firstElementChild,badge=finger.lastElementChild;
    badge.dataset.i18nSkip='';
    const find=key=>page.querySelector('[data-key="'+key+'"]');
    const keyOf=el=>/^\d+$/.test(el.dataset.key)?Number(el.dataset.key):el.dataset.key;
    const clamp=n=>Math.min(1,Math.max(0,n));
    const hasAction=b=>!!(b.taps||b.swipe);
    let pos,idx,beat,manual,paused=false,exam,won,lost,helping;
    let pending,stroke,frame,previous,elapsed,plan,lastContact,answers,marked,currentText,depart;
    let origin,pose;
    const targets=new Map();
    const resize=new ResizeObserver(()=>{
      targets.clear();
      // A paused demonstration has no animation frame to reposition the
      // pointer after rotation. Reuse its exact time without replaying taps.
      if(modal.open&&list.hidden&&paused&&!finger.hidden&&beat?.path.length){
        origin=null;
        gesture();
      }
    });
    resize.observe(stage);resize.observe(page);resize.observe(modal);
    function say(text,kind=''){
      currentText=text;
      text=translate(text);
      get('.tutor-message').dataset.kind=kind;
      caption(message,text);
      if(!kind&&!reduced.matches)message.animate?.([{opacity:.55},{opacity:1}],{duration:130});
      if(!paused)voice.say(text);
    }
    function stop(continueHand=false){
      if(hintFrame){cancelAnimationFrame(hintFrame);hintFrame=0;}
      voice.stop();cancelAnimationFrame(frame);
      if(!continueHand)finger.hidden=true;
      marked?.classList.remove('tutor-follow');
      marked=null;frame=0;previous=undefined;pending=stroke=null;
    }
    function showProgress(frac=0){
      const value=pos===last?last:pos+(idx+frac)/scenes[pos].beats.length;
      if(Math.abs(progress.value-value)>.008||!frac||value===last)progress.value=value;
    }
    function update(){
      const practice=pos===last,s=scenes[pos];
      stage.inert=controls.inert=!manual&&!practice||!!won||!!lost;
      label.textContent=practice?(won?'Completato!':lost?'Riprova':'Tocca a te'):(pos+1)+' / '+last;
      heading.textContent=practice?(won?'Ci sei riuscito!':lost?'Bomba scoperta!':'Tocca a te'):s.title;
      get('.tutor-rules').childNodes.forEach((tip,i)=>tip.classList.toggle('active',!practice&&i===s.topic));
      page.classList.toggle('practice',practice);
      page.classList.toggle('passed',!!won);
      page.classList.toggle('manual',!!manual);
      pause.hidden=practice||manual;
      pause.innerHTML=paused?icons.play+'Riprendi':icons.pause+'Pausa';
      nav('back').disabled=pos===0&&!manual;
      nav('replay').hidden=practice;
      if(practice)nav('back').removeAttribute('aria-label');
      else nav('back').setAttribute('aria-label',manual?'Riguarda il passaggio':'Passaggio precedente');
      attempt.hidden=practice||manual||!s.beats.some(hasAction);
      action.textContent=practice?(won?(inGame?'Torna alla partita':'Vai al gioco'):lost?'Riprova':helping?'Nascondi aiuto':'Mostrami'):
        pos===last-1?'Tocca a te':'Avanti →';
      if(practice)nav('back').innerHTML=won?'Rigioca':lost?'Ripassa':'← Rivedi';
      else nav('back').innerHTML=icons.back;
      showProgress();
    }
    function render(state,focus,contactIndex=-1){
      targets.clear();
      course.draw(stage,controls,state,focus,contactIndex);
      for(const el of page.querySelectorAll('[data-cell],[data-check]')){
        el.dataset.key=el.dataset.cell??el.dataset.check;
        if(el.classList.contains('clue'))el.dataset.key=el.dataset.check.slice(6);
      }
      page.classList.toggle('has-keys',!!controls.childElementCount);
      if(focus){
        for(const el of stage.querySelectorAll('[data-key]')){
          if(focus.focus&&!focus.focus.includes(keyOf(el)))el.classList.add('tutor-muted');
        }
        if(focus.box){
          // The dashed outline belongs to the board and scales with it.
          const first=find(focus.box[0]),end=find(focus.box.at(-1)),base=stage.getBoundingClientRect();
          if(first&&end&&base.width){
            const a=first.getBoundingClientRect(),z=end.getBoundingClientRect();
            const r=document.createElement('div');r.className='tutor-box';
            Object.assign(r.style,{left:100*(a.left-base.left)/base.width+'%',top:100*(a.top-base.top)/base.height+'%',
              width:100*(z.right-a.left)/base.width+'%',height:100*(z.bottom-a.top)/base.height+'%'});
            stage.append(r);
          }
        }
        if(focus.source!==undefined)find(focus.source)?.classList.add('tutor-source');
        if(focus.links){
          const base=stage.getBoundingClientRect();
          const center=key=>{
            const r=find(key).getBoundingClientRect();
            return [100*(r.left+r.width/2-base.left)/base.width,100*(r.top+r.height/2-base.top)/base.height];
          };
          const [x,y]=center(focus.source);
          const d=focus.links.map(k=>{
            const [u,v]=center(k);
            return 'M'+(x+(u-x)*.29)+' '+(y+(v-y)*.29)+'L'+(u+(x-u)*.3)+' '+(v+(y-v)*.3);
          }).join(' ');
          stage.insertAdjacentHTML('beforeend','<svg class="tutor-lines" viewBox="0 0 100 100" aria-hidden="true" stroke-linecap="round">'+
            '<path d="'+d+'" stroke="#37115f" stroke-width="2.8"/><path d="'+d+'" stroke="#ffda3a" stroke-width="1.5"/></svg>');
        }
      }
    }
    function hidePointer(){
      if(hintFrame){cancelAnimationFrame(hintFrame);hintFrame=0;}
      finger.hidden=true;
      marked?.classList.remove('tutor-follow');marked=null;
    }
    // Read each target once per layout. In between, the hand only changes
    // transform and opacity. The wrist turns instead of flipping mid-swipe.
    function targetAt(key){
      if(targets.has(key))return targets.get(key);
      const el=find(key);
      if(!el)return;
      const r=(el.querySelector('.vote-action')??el).getBoundingClientRect();
      // Point below a clue while explaining it. Press nearer the centre.
      const explaining=!beat||!hasAction(beat);
      const x=r.left+r.width/2,y=r.top+r.height*(beat?.above ? .22 : explaining||el.hasAttribute('data-floor') ? .79 : .56);
      const edge=clamp(1-(stage.getBoundingClientRect().bottom-y)/70);
      // Approach from above when the lesson is about the cells just below.
      const angle=beat?.above?(x>innerWidth/2?151:-151):-28-34*edge+(88+40*edge)*clamp((x/innerWidth-.51)*3.2);
      const target={el,x,y,angle,width:r.width,height:r.height};
      targets.set(key,target);
      return target;
    }
    function point(target,from,t,press,tag,swipe,drag=false,lift=0){
      if(!target){hidePointer();return;}
      let {x,y,angle,width,height,el}=target;
      const d=reduced.matches?1:clamp(t);
      const a=drag?d:d*d*(3-2*d);
      if(swipe){
        const distance=Math.min(100,width*.33)*(a-.5);
        if(swipe==='left'||swipe==='right')x+=distance*(swipe==='left'?-1:1);
        else y+=distance*(swipe==='up'?-1:1);
      }else{
        const dx=(from?.x??x+24)-x,dy=(from?.y??y+32)-y;
        const arc=drag?0:Math.min(8,Math.hypot(dx,dy)*.14);
        x+=dx*(1-a);
        y+=dy*(1-a)-Math.sin(a*Math.PI)*arc;
        angle+=((from?.angle??angle)-angle)*(1-a);
        // Pull the fingertip away just enough to see the newly placed item.
        const offset=Math.min(height*.32,24)*lift;
        x-=Math.sin(angle*Math.PI/180)*offset;
        y+=Math.cos(angle*Math.PI/180)*offset;
        if(marked!==el&&d>.58){
          marked?.classList.remove('tutor-follow');marked=el;
          if(!drag)el.classList.add('tutor-follow');
        }
      }
      if(reduced.matches)press=0;
      if(!finger.hidden&&pose?.x===x&&pose.y===y&&pose.angle===angle&&pose.press===press&&pose.tag===tag)return;
      pose={x,y,angle,press,tag};
      finger.style.transform='translate3d('+x+'px,'+y+'px,0)';
      glove.style.transform='rotate('+(angle+press*6)+'deg) scale('+(1-press*.2)+')';
      badge.hidden=!tag;
      if(tag){
        const translated=translate(tag);
        if(badge.textContent!==translated)badge.textContent=translated;
        badge.style.bottom=(swipe?62:Math.min(height*.53,46)+6)+'px';
        badge.style.left=(Math.max(44,Math.min(x,innerWidth-44))-x)+'px';
      }
      if(finger.hidden)finger.hidden=false;
    }
    function pulse(key){
      if(reduced.matches)return;
      const target=targetAt(key);
      if(!target)return;
      const ring=document.createElement('i');ring.className='tutor-ring';
      ring.style.left=target.x+'px';ring.style.top=target.y+'px';
      ring.addEventListener('animationend',()=>ring.remove(),{once:true});
      modal.append(ring);
    }
    function contact(i){
      lastContact=i;
      const key=beat.path[i];
      if(course.onContact){
        course.onContact(stage,beat,i);
        targets.delete(key);
      }else render(beat.frames[i],beat,i);
      if(!beat.swipe&&!beat.trace){
        if(!reduced.matches)find(key)?.classList.add('tutor-pop');
        if(!beat.drag||!i)pulse(key);
      }
    }
    function gesture(){
      const {path,taps,swipe,drag}=beat;
      const {first,gap,repeat}=plan;
      const lastStep=path.length-1;
      // Apply every crossed cell, including when a slow frame spans a tap.
      if(repeat&&lastContact===-1&&elapsed>=first){
        lastContact=-.5;
        if(beat.between)render(beat.between,beat);
        else find(path[0])?.classList.add('tutor-wait');
        pulse(path[0]);
      }
      // A tour can reveal a detail as the finger reaches each cell without
      // imitating a tap or asking the player to enter a move.
      if(hasAction(beat)||beat.trace){
        for(let i=Math.floor(lastContact+1);i<=lastStep&&elapsed>=first+repeat+i*gap;i++)contact(i);
      }
      const step=Math.min(lastStep,Math.max(0,Math.ceil((elapsed-first)/gap)));
      const arrival=first+step*gap;
      const delta=elapsed-arrival;
      const travel=swipe?380:step?Math.min(beat.travel??gap,gap*(drag?1:.78)):Math.min(first,650);
      const t=1+delta/travel;
      if(swipe&&(t<-.35||delta>200)){hidePointer();return;}
      const near=Math.min(Math.abs(delta),Math.abs(delta-repeat),step?Math.abs(delta+gap):Infinity);
      // A drag is a single press, held until the last square.
      const distance=drag?Math.max(0,first-elapsed,elapsed-first-lastStep*gap):near;
      const press=taps?clamp(1-distance/112):0;
      let tag=swipe?beat.gesture:'';
      if(taps&&!lastStep&&t>=.72&&delta<=repeat+330)tag=repeat?'2 tocchi':'1 tocco';
      const from=step?targetAt(path[step-1]):origin;
      let lift=0;
      if(taps&&step===lastStep)lift=reduced.matches?Number(delta>=repeat):clamp((delta-repeat)/215);
      const opacity=swipe?Math.min(clamp((t+.35)*3),clamp(1-delta/200)):!from?clamp(t*3):1;
      if(finger.style.opacity!==String(opacity))finger.style.opacity=opacity;
      point(targetAt(path[step]),from,t,press,tag,swipe,drag&&step>0,lift);
    }
    function tick(now){
      if(!modal.open||paused||!list.hidden)return;
      // The gesture finishes before longer voice clips. Leave the final
      // frame still while the narration catches up.
      if(elapsed>=plan.end&&voice.busy){
        frame=requestAnimationFrame(tick);return;
      }
      elapsed+=Math.min(100,now-(previous??now))*(fast?1.3:1);previous=now;
      if(beat.path.length)gesture();
      course.animate?.(stage,elapsed,beat,lastContact);
      showProgress(clamp(elapsed/plan.end));
      if(elapsed>=plan.end&&!voice.busy){
        if(idx+1<scenes[pos].beats.length)begin(idx+1,true);
        else if(pos+1<last){pos++;begin(0,true);}
        else go(last);
      }else frame=requestAnimationFrame(tick);
    }
    function begin(n,flow=false){
      idx=n;beat=scenes[pos].beats[idx];answers=[];
      origin=flow&&!finger.hidden&&beat.path.length&&!beat.swipe?pose:null;
      stop(!!origin);
      elapsed=0;lastContact=-1;
      plan=timing(beat,translate(beat.text));
      render(beat.before,beat);update();
      if(manual){
        say(beat.task||beat.text,'task');
        const el=find(beat.path[0]);
        el?.classList.add('tutor-follow');
      }else{
        say(beat.text);
        frame=requestAnimationFrame(tick);
      }
    }
    function go(i,tryMove=false){
      stop();list.hidden=true;page.hidden=false;
      paused=helping=won=lost=false;pos=i;manual=tryMove;
      if(i===last){
        // Looking back at a scene should not undo progress in the free round.
        beat=null;exam??=course.practice();
        render(exam.state);update();say(exam.resume||exam.task,'task');
      }else begin(tryMove?scenes[i].beats.findIndex(hasAction):0);
      if(!modal.contains(document.activeElement)||!document.activeElement?.offsetWidth||document.activeElement===nav('audio'))heading.focus({preventScroll:true});
    }
    function pauseClip(value){
      if(manual||pos===last||paused===value)return;
      const position=progress.value;
      paused=value;previous=undefined;
      if(paused){cancelAnimationFrame(frame);voice.stop();}
      else{voice.say(translate(currentText));frame=requestAnimationFrame(tick);}
      update();progress.value=position;
    }
    function index(){
      depart=paused;
      pauseClip(true);voice.stop();pending=stroke=null;hidePointer();
      page.hidden=true;list.hidden=false;
      for(const el of list.querySelectorAll('[data-jump]'))el.toggleAttribute('data-current',Number(el.dataset.jump)===pos);
      list.scrollTop=0;nav('resume').focus({preventScroll:true});
    }
    function resume(){
      page.hidden=false;list.hidden=true;nav('index').focus({preventScroll:true});
      if(!depart)pauseClip(false);
      if(exam&&helping&&pos===last)hint();
    }
    function hint(){
      hidePointer();
      const h=exam.hint();
      finger.style.opacity=1;
      if(h.swipe){
        const start=performance.now(),target=targetAt(h.key);
        const show=now=>{
          hintFrame=0;
          if(!helping||!modal.open||pos!==last||!list.hidden)return;
          const t=reduced.matches?1:clamp((now-start)/580);
          point(target,undefined,t,0,h.gesture,h.swipe);
          if(t<1)hintFrame=requestAnimationFrame(show);
        };
        show(start);
      }else if(h.key!==undefined)point(targetAt(h.key),undefined,1,0,h.twice?'2 tocchi':'');
      say(h.text,'task');
    }
    function navigate(command){
      pending=stroke=null;
      switch(command){
        case 'leave':stop();leave();break;
        case 'index':index();break;
        case 'speed':
          fast=!fast;showSpeed();
          try{localStorage.setItem('mc.lessons.fast',fast?'1':'0');}catch{}
          break;
        case 'quick':go(last);break;
        case 'resume':resume();break;
        case 'audio':
          note.hidden=true;clearTimeout(noticeTimer);
          voice.toggle(!paused&&list.hidden?translate(currentText):'');
          break;
        case 'pause':pauseClip(!paused);break;
        case 'back':go(manual||won?pos:Math.max(0,pos-1));break;
        case 'replay':go(pos);break;
        case 'try':go(pos,true);break;
        case 'action':
          if(pos<last)go(pos+1);
          else if(won){stop();leave();}
          else if(lost)go(last);
          else{
            helping=!helping;update();
            if(helping)hint();
            else{hidePointer();say(exam.resume||exam.task,'task');}
          }
          break;
      }
    }
    function solve(keys,twice,repeat){
      if(won||lost||!list.hidden)return;
      hidePointer();helping=false;
      if(pos!==last){
        if(!manual)return;
        if(keys.some(key=>!beat.path.includes(key))){
          pending=null;say(beat.task||beat.text,'retry');return;
        }
        if(beat.taps===2&&!twice){
          find(keys[0])?.classList.add('tutor-wait');say('Ancora un tocco veloce nello stesso punto.','task');return;
        }
        for(const key of keys)if(!answers.includes(key))answers.push(key);
        const left=beat.path.filter(k=>!answers.includes(k));
        if(left.length){
          render(course.partial(beat,answers),beat);find(left[0])?.classList.add('tutor-follow');
          say('Continua con le caselle nel tratteggio.','task');return;
        }
        const next=scenes[pos].beats.findIndex((b,i)=>i>idx&&hasAction(b));
        if(next>=0)begin(next);else go(pos+1);
        if(manual)heading.focus({preventScroll:true});
        return;
      }
      const result=exam.play(keys,twice,repeat);
      if(result.text&&!result.bad)exam.resume=result.text;
      won=!!result.won;lost=!!result.lost;
      render(exam.state);update();
      if(result.wrong||result.bad)find(keys[0])?.classList.add('tutor-wrong');
      if(won)stage.firstElementChild.classList.add('film-won');
      say(won?course.win:result.wrong||result.text||exam.task,won?'good':result.wrong||result.bad||lost?'retry':'task');
      if(won||lost){
        exam=null;
        window.FinePartita(modal);
      }
      const el=find(keys.at(-1));
      (won||lost?heading:el?.matches('button:enabled')?el:heading).focus({preventScroll:true});
    }
    function tap(key,time,enter=false){
      const twice=enter||!!(pending&&pending.key===key&&time-pending.time<=400);
      pending=!twice&&time!==undefined?{key,time}:null;
      solve([key],twice,twice&&!enter);
    }
    // On touchscreens a swipe can suppress the next synthesized click.
    // Handle a tap released on the same navigation button exactly once.
    modal.addEventListener('touchend',e=>{
      const el=e.target.closest('button[data-nav]');
      if(!el||el.disabled||e.touches.length||!e.cancelable)return;
      const {clientX,clientY}=e.changedTouches[0];
      if(!el.contains(document.elementFromPoint(clientX,clientY)))return;
      e.preventDefault();navigate(el.dataset.nav);
    },{passive:false});
    modal.onclick=e=>{
      const el=e.target.closest('button');
      if(!el||el.disabled)return;
      if(el.dataset.nav)return navigate(el.dataset.nav);
      if(el.dataset.jump!==undefined)return go(Number(el.dataset.jump));
      if(el.dataset.key!==undefined&&(manual||pos===last)&&!course.swipes)tap(keyOf(el),e.detail?e.timeStamp:undefined);
    };
    if(mode==='quartieri'||course.swipes){
      stage.onpointerdown=e=>{
        const el=e.target.closest('[data-key]');
        if(!el||!e.isPrimary||e.button!==0||won||lost||(!manual&&pos!==last))return;
        stroke={id:e.pointerId,x:e.clientX,y:e.clientY,keys:[keyOf(el)]};
      };
      stage.onpointermove=e=>{
        if(stroke?.id!==e.pointerId||course.swipes||manual&&beat.taps===2)return;
        const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]');
        if(!stage.contains(el))return;
        const i=keyOf(el),j=stroke.keys.at(-1);
        if(i===j)return;
        if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);
        const n=course.size,dx=i%n-j%n,dy=Math.floor(i/n)-Math.floor(j/n),steps=Math.max(Math.abs(dx),Math.abs(dy));
        for(let k=1;k<=steps;k++){
          const v=j+Math.round(dx*k/steps)+n*Math.round(dy*k/steps);
          if(!stroke.keys.includes(v))stroke.keys.push(v);
        }
        stroke.keys.forEach(v=>find(v).classList.add('tutor-wait'));
      };
      stage.onpointercancel=()=>{stroke=null;stage.querySelectorAll('.tutor-wait').forEach(el=>el.classList.remove('tutor-wait'));};
      stage.onpointerup=e=>{
        if(stroke?.id!==e.pointerId)return;
        const {keys,x,y}=stroke;stroke=null;
        if(course.swipes){
          const dx=e.clientX-x,dy=e.clientY-y;
          if(Math.max(Math.abs(dx),Math.abs(dy))<16)return;
          swipe(Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down');
        }else if(keys.length>1){pending=null;solve(keys,false);}
      };
    }
    function swipe(dir){
      if(manual&&beat.swipe!==dir){say(beat.task||beat.text,'retry');return;}
      solve([manual?beat.key:dir],false);
    }
    modal.onkeydown=e=>{
      if(!list.hidden||e.altKey||e.ctrlKey||e.metaKey||won||lost||(!manual&&pos!==last))return;
      const key=e.key.toLowerCase(),el=e.target.closest('[data-key]');
      if(course.swipes&&key.startsWith('arrow')){
        e.preventDefault();if(!e.repeat)swipe(key.slice(5));
      }else if(key==='enter'&&el){
        e.preventDefault();if(!e.repeat)tap(keyOf(el),undefined,true);
      }else if(mode==='grattacieli'&&/^[1-3]$/.test(key)&&!find('piano'+key).disabled){
        e.preventDefault();if(!e.repeat)tap('piano'+key);
      }
    };
    modal.oncancel=e=>{e.preventDefault();if(!list.hidden)resume();else navigate('leave');};
    function suspend(){if(document.hidden){pauseClip(true);voice.stop();}}
    const unsubscribe=window.GameI18n?.onChange(code=>{
      if(modal.lang===code||!modal.open)return;
      const muted=voice.muted;
      modal.lang=code;voice.close();voice=VoceGuida(code,nav('audio'),notify,muted);
      if(beat&&!manual&&list.hidden&&!paused)begin(idx);
      else caption(message,translate(currentText));
    });
    document.addEventListener('visibilitychange',suspend);
    modal.showModal();go(0);heading.focus({preventScroll:true});
    return {close(){
      stop();resize.disconnect();clearTimeout(noticeTimer);unsubscribe?.();voice.close();course.dispose?.();
      document.removeEventListener('visibilitychange',suspend);modal.close();modal.remove();
    }};
  }
  return {button,open,story,timing,has:mode=>courses.has(mode),register:(mode,create)=>courses.set(mode,create)};
})();
