'use strict';
// Each frame is a snapshot of a teaching board. No house account, random
// game, scores, or saved moves are needed to play a lesson.
window.Impara=(()=>{
  const button='<button type="button" class="learn-link" data-do="learn"><span aria-hidden="true">▶</span> Impara a giocare</button>';
  const houseMap='aAaaabacCaBddccbbDdcbbbeE';
  const mines=[0,5,7];
  const nearby=(i,j,n)=>Math.max(Math.abs(i%n-j%n),Math.abs(Math.floor(i/n)-Math.floor(j/n)))===1;
  function smallField(){
    const ids=Array.from({length:9},(_,i)=>i);
    return {n:3,ids,flowers:mines,clues:new Map(),
      rows:[0,1,2].map(r=>mines.filter(i=>Math.floor(i/3)===r).length),
      cols:[0,1,2].map(c=>mines.filter(i=>i%3===c).length),
      count:i=>mines.filter(j=>nearby(i,j,3)).length};
  }

  // Each instruction describes the board BEFORE the gesture. The animated
  // example and the player's exercise use the same positions and rules.
  function gestures(city){
    const a=city?16:0,b=city?17:1;
    return {
      title:'Un tocco o due?',
      steps:[
        {rule:city?'Una × vuol dire “qui niente casa”. Tocca una volta la casella indicata.':'Per segnare una bomba, tocca una volta la casella indicata.',
         targets:[a],tip:city?'1 tocco · Metti la ×':'1 tocco · Segna la bomba',finger:true},
        {rule:'Hai cambiato idea? Tocca di nuovo lo stesso posto per togliere il segno.',
         targets:[a],tip:'1 tocco · Togli il segno',finger:true,view:city?{open:[a]}:{marks:[a]}},
        {rule:city?'Ora metti una casa con due tocchi rapidi nello stesso posto.':'Ora apri una casella sicura con due tocchi rapidi nello stesso posto.',
         targets:[b],tip:city?'2 tocchi · Metti la casa':'2 tocchi · Scopri il numero',finger:true,double:true}
      ],
      result:city?{marks:[b]}:{open:[b]},
      summary:city?'Un tocco per la ×, due per la casa.':'Un tocco per segnare, due per aprire.'
    };
  }
  function comparison(board){
    const spots=board.ids.filter(i=>board.zones[i]===4);
    // The row is already forced because both alternatives are in it.
    // Keep these marks separate from the new ones shared by both trials.
    const fixed=board.ids.filter(i=>!spots.includes(i)&&spots.every(j=>Math.floor(i/board.n)===Math.floor(j/board.n)));
    const excluded=spots.map(j=>board.ids.filter(i=>i!==j&&board.conflict(i,j)));
    const common=excluded[0].filter(i=>!fixed.includes(i)&&excluded.every(set=>set.includes(i)));
    function test(house){
      return {marks:[house],open:excluded[spots.indexOf(house)],fixed,spots};
    }
    return {
      title:'E se fosse qui?',
      steps:[
        {rule:'La casa di E va nell’ultima riga. Metti una × nei tre posti fuori da E su quella riga.',
         view:{focus:[...fixed,...spots]},targets:fixed,collect:'mark',wrong:'Lascia liberi i due posti viola di E.'},
        {rule:'Restano due posti per E. Tocca il numero 1 per vedere tutte le × che metteresti.',
         view:{open:fixed,fixed,spots},targets:[spots[0]],tip:'Le tre × grigie sono già sicure.'},
        {rule:'Guarda le × nella riga, nella colonna e intorno alla casa. Ora spostala sul 2.',
         view:test(spots[0]),targets:[spots[1]],tip:'Tocca il 2 per cambiare posto.'},
        {rule:'Cambia posto tra 1 e 2. Quali due × nuove restano sempre? Toccale entrambe.',
         view:test(spots[1]),alternatives:spots.map(test),targets:common,collect:'confirm',
         wrong:'Questa × cambia. Prova a spostare la casa.'}
      ],
      result:{open:[...fixed,...common],fixed,common},
      summary:'In entrambi i posti la casa è troppo vicina alle due × rosse. Puoi tenerle entrambe!'
    };
  }
  function districts(board){
    function group(title,rule,house,area,summary){
      const rest=area.filter(i=>i!==house),view={focus:area,marks:[house]};
      return {title,steps:[{rule,view,targets:rest,collect:'mark',wrong:'Guarda solo le caselle illuminate.'}],
        result:{...view,open:rest},summary};
    }
    const around=board.ids.filter(i=>nearby(i,17,5));
    const sides=around.filter(i=>i%5===2||Math.floor(i/5)===3);
    const corners=around.filter(i=>!sides.includes(i));
    const center={marks:[17],focus:[17,...around]};
    return [
      gestures(true),
      group('Una casa per riga','Guarda da sinistra a destra. Metti una × negli altri posti della riga illuminata.',8,[5,6,7,8,9],'Nella stessa riga c’è posto per una sola casa.'),
      group('Una casa per colonna','Guarda dall’alto in basso. Escludi gli altri posti della colonna illuminata.',1,[1,6,11,16,21],'Anche ogni colonna deve avere una sola casa.'),
      group('Un colore, una casa','Il quartiere B ha già una casa. Segna tutte le altre caselle con la lettera B.',10,
        board.ids.filter(i=>board.zones[i]===1),'Ogni colore è un quartiere. In ogni quartiere va una sola casa.'),
      {title:'Lascia un po’ di spazio',steps:[
        {rule:'Le case non possono toccarsi. Tocca una casella che ha un lato in comune con la casa.',view:center,
         targets:sides,tip:'Sopra, sotto, a destra o a sinistra.',wrong:'Cerca una casella di fianco alla casa.'},
        {rule:'Abbiamo escluso i quattro lati. Ora tocca una casella che sfiora la casa per un angolo.',
         view:{...center,open:sides},targets:corners,tip:'Tocca una delle quattro diagonali.',wrong:'Guarda gli angoli intorno alla casa.'}
      ],result:{...center,open:around},summary:'Tutti gli otto posti sono troppo vicini, anche quelli in diagonale.'},
      comparison(board)
    ];
  }
  function miccia(){
    const row=[0,1,2],col=[0,3,6],safe=[1,2,3,4,6,8];
    const locked={marks:[0],given:[0],focus:row,edge:'Riga0'};
    return [
      gestures(false),
      {title:'I numeri viola',steps:[
        {rule:'I numeri a sinistra contano le bombe di ogni riga. Tocca il primo 1 a sinistra.',
         view:{marks:mines},targets:['Riga0'],tip:'Parti subito sotto il simbolo della bomba.',wrong:'Cerca il primo numero sul bordo sinistro.'},
        {rule:'La prima riga ha una bomba. Ora tocca il numero in alto della prima colonna.',
         view:{marks:mines,focus:row,edge:'Riga0'},targets:['Colonna0'],tip:'È il primo 1 a destra del simbolo.',wrong:'Cerca il primo numero sul bordo in alto.'}
      ],result:{marks:mines,focus:col,edge:'Colonna0'},summary:'In questa colonna c’è una bomba. A sinistra leggi le righe, in alto le colonne.'},
      {title:'I numeri chiari',steps:[
        {rule:'Il 3 al centro conta le bombe vicine. Tocca tutte e tre le bombe che lo circondano.',
         view:{open:[4],marks:mines},targets:mines,collect:'count',wrong:'Cerca i tre simboli della bomba intorno al 3.'}
      ],result:{open:[4],marks:mines,focus:[4,...mines]},summary:'Due di lato e una in diagonale. Anche gli angoli contano!'},
      {title:'Dov’è la bomba?',steps:[
        {rule:'Serve una bomba nella prima riga. È rimasto un solo posto coperto. Segnalo con un tocco.',
         view:{open:[1,2],focus:row,edge:'Riga0'},targets:[0],tip:'1 tocco per segnare la bomba.',wrong:'La bomba deve stare nella prima riga.'}
      ],result:{open:[1,2],marks:[0],focus:row,edge:'Riga0'},summary:'La bomba è proprio lì. Gli altri due posti sono già aperti.'},
      {title:'Qui puoi aprire',steps:[
        {rule:'Il lucchetto indica una bomba certa. In questa riga ne basta una. Apri le altre due caselle.',
         view:locked,targets:[1,2],double:true,collect:'open',wrong:'Resta nella riga con il lucchetto.'}
      ],result:{...locked,open:[1,2]},summary:'La bomba della riga era già nota. Gli altri due posti erano sicuri.'},
      {title:'Come si vince',steps:[
        {rule:'La prima colonna ha una bomba. Tocca una volta il suo unico posto coperto per segnarla.',
         view:{marks:[5,7],open:safe.slice(1),focus:col,edge:'Colonna0'},targets:[0],tip:'Se apri una bomba, perdi la partita.',wrong:'Guarda la colonna illuminata.'},
        {rule:'Le bombe sono segnate. Apri l’ultimo posto sicuro per vincere.',
         view:{marks:mines,open:safe.slice(1)},targets:[1],double:true,tip:'2 tocchi rapidi sulla casella libera.'}
      ],result:{marks:mines,open:safe},summary:'Hai vinto! Per vincere devi aprire tutte le caselle sicure.'}
    ];
  }
  function lastLesson(city,board){
    const target=city?16:0,finish=city?17:3;
    const marks=city?[1,8,10,24]:[5,7],given=city?[]:[5,7];
    const open=board.ids.filter(i=>!marks.includes(i)&&i!==target&&i!==finish);
    const second=city?{marks,open:[...open,target]}:{marks:[...marks,target],open,given};
    return {title:'Ora tocca a te!',steps:[
      {rule:city?'Una delle due caselle libere tocca una casa in diagonale. Metti lì la ×.':'Nella prima riga c’è una bomba. Segnala nella casella ancora coperta.',
       view:{marks,open,given},targets:[target],choices:[target,finish],tip:'1 tocco per segnare',
       wrong:city?'Qui la casa ci sta. Guarda l’altra casella.':'Qui sei al sicuro. Guarda la riga in alto.'},
      {rule:city?'Metti la casa nell’unica casella rimasta.':'La colonna ha già la sua bomba. Apri l’ultima casella sicura.',
       view:second,targets:[finish],choices:[finish],double:true,tip:'2 tocchi rapidi sulla stessa casella'}
    ],result:city?{...second,marks:[...marks,finish]}:{...second,open:[...open,finish]},
      summary:city?'Hai sistemato tutte le case senza farle toccare.':'Hai segnato la bomba e aperto tutte le caselle sicure.'};
  }

  const finger='<svg class="learn-finger" aria-hidden="true" viewBox="0 0 46 52">'+
    '<path d="M12 27V7a4 4 0 0 1 8 0v12c1-5 8-4 8 1 2-4 8-2 8 2 4-2 8 0 8 5v5c0 7-5 11-6 15H18C16 39 5 35 3 28c-1-5 4-7 9-1Z" fill="#fffcf2" stroke="#35116d" stroke-width="2.8" stroke-linejoin="round"/>'+
    '<rect x="16" y="42" width="24" height="8" rx="3" fill="#ffcb36" stroke="#35116d" stroke-width="2.6"/></svg>';

  function open(parent,city,inGame,leave){
    const board=city?PartiteLogiche.decode(houseMap,true):smallField();
    const slides=city?districts(board):miccia();
    const name=city?'Quartieri':'Miccia corta';
    const dialog=document.createElement('dialog');
    dialog.className='learn';
    dialog.setAttribute('aria-label','Impara a giocare a '+name);
    dialog.innerHTML='<div class="cup-window meadow '+(city?'districts':'worksites')+'">'+
      '<div class="cup-head"><span aria-hidden="true" class="bloom-icon"><span class="'+(city?'villa':'site-icon')+'"></span></span>'+
      '<div><small>IMPARA A GIOCARE</small><strong>'+name+'</strong></div><button class="exit" data-learn="close" aria-label="Chiudi tutorial"><span>Chiudi</span></button></div>'+
      '<div class="learn-body"><div class="learn-card">'+
        '<div class="learn-top"><strong></strong><div class="learn-track" aria-hidden="true"></div><button data-learn="play"></button></div>'+
        '<div class="learn-copy"><h2 tabindex="-1" aria-describedby="learn-rule"></h2><p id="learn-rule" aria-live="polite"></p></div>'+
        '<div class="learn-stage"><div class="meadow-board" style="--n:'+(city?5:4)+'"></div></div>'+
        '<div class="learn-tip" role="status"></div></div>'+
        '<div class="learn-nav"><button data-learn="skip">Prova finale</button><button data-learn="prev">← Indietro</button><button data-learn="next"></button></div></div></div>';
    parent.append(dialog);
    const get=selector=>dialog.querySelector(selector);
    const grid=get('.meadow-board'),tip=get('.learn-tip'),title=get('h2'),copy=get('.learn-copy p');
    const play=get('[data-learn=play]'),prev=get('[data-learn=prev]'),next=get('[data-learn=next]'),skip=get('[data-learn=skip]');
    const lessons=[...slides,lastLesson(city,board)];
    let page=0,part=0,chosen=[],position=1,firstTap=null,timer,start,demo=null;
    const final=()=>page===slides.length;
    const lesson=()=>lessons[page];
    const current=()=>lesson().steps[part];
    const tile=i=>typeof i==='string'?get('[data-check="'+i+'"]'):get('[data-cell="'+i+'"],[data-check="numero'+i+'"]');
    const pending=()=>current().targets.filter(i=>!chosen.includes(i));
    const keyOf=el=>el.dataset.check||Number(el.dataset.cell);
    const setTip=text=>{tip.textContent=text;tip.classList.remove('try-again');};
    function cancelTap(){
      clearTimeout(timer);
      firstTap=null;
      get('.learn-ready')?.classList.remove('learn-ready');
    }
    function hand(i,double){
      const el=tile(i);
      if(!el)return;
      el.classList.add('learn-tap');
      el.classList.toggle('twice',!!double);
      if(!el.querySelector('svg'))el.insertAdjacentHTML('beforeend',finger);
    }
    function paint(view={},step,selected=[]){
      const {marks=[],open=[],focus,given=[],edge,fixed=[],spots=[],common=[]}=view;
      const cells=board.ids.map(i=>marks.includes(i)?1:open.includes(i)?2:0);
      if(['mark','open'].includes(step?.collect))for(const i of selected)cells[i]=2;
      grid.innerHTML=city?Quartieri.cells(board,{cells}):Prato.siteCells(board,{cells},board);
      for(const i of given)tile(i).classList.add('given');
      if(focus){
        for(const i of board.ids)tile(i).classList.add(focus.includes(i)?'learn-lit':'learn-dim');
        for(const el of grid.querySelectorAll('.quota'))el.classList.add(el.dataset.check===edge?'learn-edge':'learn-dim');
      }
      if(typeof step?.targets[0]==='string'){
        // The edge numbers are labels in a real match. Here they can be tapped.
        for(const label of grid.querySelectorAll('.quota')){
          const key=document.createElement('button');
          key.type='button';
          for(const attr of label.attributes)key.setAttribute(attr.name,attr.value);
          key.textContent=label.textContent;
          label.replaceWith(key);
        }
      }
      for(const i of fixed){
        tile(i).classList.add('learn-fixed');
        tile(i).setAttribute('aria-label','× già segnata nella riga');
      }
      for(const [k,i] of spots.entries()){
        const el=tile(i);
        el.classList.add('learn-spot');
        el.setAttribute('aria-label','Posto '+(k+1)+(marks.includes(i)?', casa di prova':', prova qui la casa'));
        el.insertAdjacentHTML('beforeend','<b>'+(k+1)+'</b>');
      }
      // Only colour the intersection after seeing both alternatives.
      const certain=step?.alternatives?step.targets:common;
      for(const i of certain){
        tile(i).classList.add('learn-cross');
        tile(i).setAttribute('aria-label',tile(i).getAttribute('aria-label')+', croce presente in entrambi i casi');
      }
      if(spots.length&&marks.length){
        for(const i of open)if(!fixed.includes(i)&&!certain.includes(i))tile(i).classList.add('learn-possible');
        tile(marks[0]).classList.add('learn-house');
      }
      for(const el of grid.querySelectorAll('button')){
        const i=keyOf(el);
        el.disabled=!step||!!demo||given.includes(i)||fixed.includes(i)||selected.includes(i)||
          (step.choices&&!step.choices.includes(i))||
          (city&&cells[i]===1)||(city&&cells[i]===2&&!spots.length&&!step.targets.includes(i));
        if(!el.disabled&&step.choices)el.classList.add('learn-free');
        if(!el.disabled&&step.double)el.setAttribute('aria-description','Due tocchi rapidi oppure Invio');
      }
      if(step?.collect==='count'||step?.collect==='confirm'){
        selected.forEach((i,k)=>{
          const el=tile(i);
          el.classList.add('learn-checked');
          el.insertAdjacentHTML('beforeend','<b>'+(step.collect==='count'?k+1:'✓')+'</b>');
        });
      }
    }
    function prompt(step){
      const n=pending().length;
      if(step.tip)return step.tip;
      if(step.collect==='confirm')return n===1?'Manca una × rossa.':'Tocca le due × rosse.';
      if(step.collect==='count')return chosen.length+' di 3 bombe contate';
      if(step.double)return '2 tocchi rapidi per casella · '+chosen.length+' di '+step.targets.length;
      return n===1?'Manca una ×.':'1 tocco per posto · Mancano '+n+' ×';
    }
    function render(){
      const step=current(),done=!step;
      const view=step?(step.alternatives?.[position]||step.view):lesson().result;
      dialog.classList.toggle('learn-won',done);
      grid.inert=false;
      paint(view,step,chosen);
      title.textContent=done&&final()?'Prova riuscita!':lesson().title;
      copy.textContent=done?lesson().summary:step.rule;
      setTip(done?(final()?'✦ Tutorial completato!':'✓ Esatto!'):prompt(step));
      prev.textContent=done&&final()?'Riprova':'← Indietro';
      next.textContent=!done?'Mostrami dove':final()?(inGame?'Torna alla partita':'Vai al gioco'):
        page===slides.length-1?'Prova finale →':'Avanti →';
      play.hidden=final();
      play.textContent=done?'Riprova':'Guarda';
      if(step?.finger)hand(step.targets[0],step.double);
    }
    function show(index){
      cancelTap();demo=null;
      page=index;part=0;chosen=[];position=1;
      dialog.classList.remove('show-demo','is-paused');
      get('.learn-top strong').textContent=final()?'Prova finale':(page+1)+' / '+lessons.length;
      get('.learn-track').innerHTML=lessons.map((_,i)=>'<i class="'+(i<=page?'lit':'')+'"></i>').join('');
      prev.hidden=!page;skip.hidden=page!==0;
      render();
      title.focus({preventScroll:true});
    }
    function attempt(i,time,keyboard){
      const step=current();
      if(!step||demo)return;
      const spot=step.view?.spots?.indexOf(i)??-1;
      if(step.alternatives&&spot!==-1){
        position=spot;
        render();
        if(keyboard)tile(i).focus({preventScroll:true});
        return;
      }
      if(!pending().includes(i)){
        cancelTap();
        const text=step.alternatives&&!step.alternatives.some(view=>view.open.includes(i))?
          'Cerca le due × presenti in entrambi i casi.':step.wrong||'Prova nella casella indicata.';
        setTip(text);tip.classList.add('try-again');tile(i).classList.add('learn-wrong');
        if(!step.wrong)hand(pending()[0],step.double);
        return;
      }
      if(step.double&&!keyboard&&(firstTap?.i!==i||time-firstTap.time>400)){
        cancelTap();
        firstTap={i,time};
        tile(i).classList.add('learn-ready');
        setTip('Ancora un tocco sullo stesso posto!');
        timer=setTimeout(()=>{cancelTap();setTip('Riprova con due tocchi più vicini.');},410);
        return;
      }
      cancelTap();
      chosen.push(i);
      if(!step.collect||!pending().length){part++;chosen=[];}
      render();
      tile(i)?.classList.add('learn-accepted');
      if(keyboard)(current()?tile(pending()[0]):next).focus({preventScroll:true});
    }
    // A replay has its own cursor. It cannot change the learner's progress.
    function example(){
      clearTimeout(timer);
      const step=lesson().steps[demo.part];
      grid.inert=true;
      paint(step?step.view:lesson().result,step,step?.targets.slice(0,demo.cursor));
      copy.textContent=step?step.rule:lesson().summary;
      if(step){
        hand(step.targets[demo.cursor],step.double);
        setTip(step.tip||(step.double?'Due tocchi rapidi':'Guarda dove toccare.'));
      }else setTip('Ora prova tu!');
      play.textContent=demo.paused?'Riprendi':'Pausa';
      next.textContent='Prova tu';
      if(!demo.paused)timer=setTimeout(()=>{
        if(step?.collect&&demo.cursor+1<step.targets.length)demo.cursor++;
        else{
          demo.part=(demo.part+1)%(lesson().steps.length+1);
          demo.cursor=0;
        }
        example();
      },step?.collect&&!step.double?1450:2400);
    }
    function hint(){
      cancelTap();
      grid.querySelectorAll('.learn-wrong').forEach(el=>el.classList.remove('learn-wrong'));
      const step=current(),i=pending()[0];
      const el=tile(i);
      hand(i,step.double);
      setTip(step.double?'Tocca due volte il cerchio.':'Tocca una volta il cerchio.');
      el.focus({preventScroll:true});
    }
    function activate(e){
      const key=e.target.closest('[data-learn]')?.dataset.learn;
      if(key==='close'){leave();return;}
      if(key==='skip'){show(slides.length);return;}
      if(key==='prev'){show(final()&&!current()?page:page-1);return;}
      if(key==='next'){
        if(demo){
          clearTimeout(timer);demo=null;
          dialog.classList.remove('show-demo','is-paused');
          render();
        }else if(current())hint();
        else if(final())leave();
        else show(page+1);
        return;
      }
      if(key==='play'){
        if(!current()){show(page);return;}
        cancelTap();
        if(!demo)demo={part:0,cursor:0,paused:false};
        else demo.paused=!demo.paused;
        dialog.classList.add('show-demo');
        dialog.classList.toggle('is-paused',demo.paused);
        example();
        return;
      }
      const cell=e.target.closest('.meadow-board button');
      if(cell&&!cell.disabled)attempt(keyOf(cell),e.timeStamp,e.type==='click'&&e.detail===0);
    }
    dialog.onclick=activate;
    dialog.onkeydown=e=>{
      if(e.key==='ArrowRight'&&!final()){e.preventDefault();show(page+1);}
      if(e.key==='ArrowLeft'&&page){e.preventDefault();show(page-1);}
    };
    dialog.ontouchstart=e=>{
      start=e.touches.length===1?e.touches[0]:null;
    };
    dialog.ontouchcancel=()=>{start=null;};
    dialog.ontouchend=e=>{
      if(!start)return;
      const t=e.changedTouches[0],x=t.clientX-start.clientX,y=t.clientY-start.clientY;
      start=null;
      // A quick tap just after a swipe can lose its synthetic click on mobile.
      // Handle a stationary touch here and suppress only its duplicate click.
      const button=e.target.closest('button');
      if(button&&!button.disabled&&e.cancelable&&Math.hypot(x,y)<12){
        e.preventDefault();
        activate(e);
        return;
      }
      if(button?.dataset.learn||Math.abs(x)<48||Math.abs(x)<Math.abs(y)*1.5)return;
      if(x<0&&!final())show(page+1);
      else if(x>0&&page)show(page-1);
    };
    dialog.oncancel=e=>{e.preventDefault();leave();};
    dialog.showModal();
    show(0);
    return {close(){clearTimeout(timer);dialog.close();dialog.remove();}};
  }
  return {button,open};
})();
