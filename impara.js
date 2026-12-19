'use strict';
// Each frame is a snapshot of a teaching board. No house account, random
// game, scores, or saved moves are needed to play a lesson.
window.Impara=(()=>{
  const button='<button type="button" class="learn-link" data-do="learn"><span aria-hidden="true">▶</span> Impara a giocare</button>';
  const houseMap='aAaaabacCaBddccbbDdcbbbeE';
  // Only the tutorial uses this board. Build immutable positions in order so
  // a lesson, its animation and the next lesson all agree on previous moves.
  const mines=[0,6,9,15];
  function smallField(){
    const n=4,ids=Array.from({length:n*n},(_,i)=>i);
    return {n,ids,flowers:mines,clues:new Map(),
      rows:ids.slice(0,n).map(r=>mines.filter(i=>Math.floor(i/n)===r).length),
      cols:ids.slice(0,n).map(c=>mines.filter(i=>i%n===c).length),
      count:i=>mines.filter(j=>Math.max(Math.abs(i%n-j%n),Math.abs(Math.floor(i/n)-Math.floor(j/n)))===1).length};
  }
  function path(initial={}){
    let {marks=[],open=[],given=[]}=initial;
    const view=(focus,edge)=>({marks,open,given,focus,edge});
    return {
      view,
      free:area=>area.filter(i=>!marks.includes(i)&&!open.includes(i)),
      mark(i){marks=[...marks,i];},
      reveal(ids){open=[...open,...ids];}
    };
  }
  function gestures(city,path){
    const a=0,b=1;
    const start=path.view([a]);
    // The second tap deliberately removes this one practice mark.
    const temporary=city?{...start,open:[...start.open,a]}:{...start,marks:[...start.marks,a]};
    const place=path.view([b]);
    if(city)path.mark(b);else path.reveal([b]);
    return {
      title:'Un tocco o due?',
      steps:[
        {rule:city?'Una × vuol dire “qui niente casa”. Tocca una volta la casella indicata.':'Per segnare una bomba, tocca una volta la casella indicata.',
         view:start,targets:[a],tip:city?'1 tocco · Metti la ×':'1 tocco · Segna la bomba',finger:true},
        {rule:'Hai cambiato idea? Tocca di nuovo lo stesso posto per togliere il segno.',
         targets:[a],tip:'1 tocco · Togli il segno',finger:true,view:temporary},
        {rule:city?'Ora metti una casa con due tocchi rapidi nello stesso posto.':'Ora apri una casella sicura con due tocchi rapidi nello stesso posto.',
         view:place,targets:[b],tip:city?'2 tocchi · Metti la casa':'2 tocchi · Scopri il numero',finger:true,double:true}
      ],
      result:path.view([b]),summary:city?'Un tocco per la ×, due per la casa.':'Un tocco per segnare, due per aprire.'
    };
  }
  function comparison(board,path){
    const spots=board.ids.filter(i=>board.zones[i]===4);
    const fixed=board.ids.filter(i=>!spots.includes(i)&&spots.every(j=>Math.floor(i/board.n)===Math.floor(j/board.n)));
    const remaining=path.free(fixed),row=path.view([...fixed,...spots]);
    path.reveal(remaining);
    // Only the unmarked cells can change between the two hypotheses.
    const possible=path.free(board.ids);
    const excluded=spots.map(j=>possible.filter(i=>i!==j&&board.conflict(i,j)));
    const common=excluded[0].filter(i=>excluded.every(set=>set.includes(i)));
    const base={...path.view(spots),fixed,spots};
    const alternatives=spots.map((house,k)=>({
      ...base,marks:[...base.marks,house],open:[...base.open,...excluded[k]],
      focus:[...spots,...excluded[k]],trial:house,temporary:excluded[k]
    }));
    path.reveal(common);
    return {
      title:'E se fosse qui?',
      steps:[
        {rule:'La casa di E va in fondo. C’è già una × nella riga. Escludi gli altri posti fuori da E.',
         view:row,targets:remaining,collect:'mark',wrong:'Lascia liberi i due posti viola di E.'},
        {rule:'Restano due posti per E. Tocca il numero 1 per vedere tutte le × che metteresti.',
         view:base,targets:[spots[0]],tip:'Le tre × in fondo sono già sicure.'},
        {rule:'Guarda le × nella riga, nella colonna e intorno alla casa. Ora spostala sul 2.',
         view:alternatives[0],targets:[spots[1]],tip:'Tocca il 2 per cambiare posto.'},
        {rule:'Cambia posto tra 1 e 2. Quali due × nuove restano sempre? Toccale entrambe.',
         view:alternatives[1],alternatives,targets:common,collect:'confirm',
         wrong:'Questa × cambia. Prova a spostare la casa.'}
      ],
      result:{...path.view([...spots,...common]),fixed,common},
      summary:'In entrambi i posti la casa è troppo vicina alle due × rosse. Puoi tenerle entrambe!'
    };
  }
  function districts(board){
    const p=path();
    const row=r=>board.ids.filter(i=>Math.floor(i/5)===r);
    const col=c=>board.ids.filter(i=>i%5===c);
    const zone=z=>board.ids.filter(i=>board.zones[i]===z);
    function group(title,rule,area,summary){
      const targets=p.free(area),view=p.view(area);
      p.reveal(targets);
      return {title,steps:[{rule,view,targets,collect:'mark',wrong:'Guarda i posti liberi nella zona illuminata.'}],
        result:p.view(area),summary};
    }
    const lessons=[
      gestures(true,p),
      group('Una casa per riga','Guarda la casa che hai messo. Metti una × negli altri posti della sua riga.',row(0),'Nella stessa riga c’è posto per una sola casa.'),
      group('Una casa per colonna','Scendi dalla stessa casa. Escludi gli altri posti della sua colonna.',col(1),'Anche ogni colonna deve avere una sola casa.'),
      group('Un colore, una casa','La casa è nel quartiere A. Trova l’ultimo posto libero dello stesso colore e metti la ×.',zone(0),'Le caselle con la stessa lettera formano un quartiere. Basta una casa per colore.'),
      group('Lascia un po’ di spazio','I posti di lato hanno già la ×. Segna anche i due posti che toccano la casa in diagonale.',[0,1,2,5,6,7],'Due case non possono toccarsi, nemmeno per un angolo.'),
      comparison(board,p)
    ];
    // Finish this exact board. Every remaining house has a unique free slot.
    const steps=[];
    function place(area,rule){
      const targets=p.free(area);
      steps.push({rule,targets,view:p.view(area),double:true,tip:'2 tocchi rapidi per la casa.'});
      p.mark(targets[0]);
    }
    function exclude(area,rule){
      const targets=p.free(area);
      steps.push({rule,targets,view:p.view(area),collect:'mark',wrong:'Cerca i posti liberi nella zona illuminata.'});
      p.reveal(targets);
    }
    place(row(1),'Nella seconda riga resta un solo posto libero. Metti lì la casa.');
    exclude([8,12,13,14],'La nuova casa tocca tre posti nella riga sotto. Segnali con la ×.');
    exclude(col(3),'Guarda la colonna della nuova casa. Quale posto di E puoi escludere?');
    place(zone(4),'Ora sai dove va la casa di E. Mettila nell’unico posto rimasto.');
    place(row(2),'Anche nella terza riga resta un solo posto. Metti la casa.');
    exclude(col(0),'Nella prima colonna c’è già una casa. Escludi il posto rimasto libero.');
    place(zone(3),'Manca solo la casa del quartiere D. Dove può stare?');
    lessons.push({title:'Ora tocca a te!',steps,result:p.view(),summary:'Hai sistemato tutte le case senza farle toccare.'});
    return lessons;
  }
  function miccia(){
    const p=path({marks:[6,9],given:[6,9],open:[2,3,5,8,10,12,13]});
    const row=[0,1,2,3],col=[0,4,8,12],second=[4,5,6,7],around=[0,1,2,4,5,6,8,9,10];
    function move(rule,targets,focus,edge,extra={}){
      const view=p.view(focus,edge);
      if(extra.double)p.reveal(targets);else p.mark(targets[0]);
      return {rule,targets,view,...extra};
    }
    return [
      gestures(false,p),
      {title:'I numeri viola',steps:[
        {rule:'I numeri a sinistra contano le bombe di ogni riga. Tocca il primo 1 a sinistra.',
         view:p.view([], 'Riga0'),targets:['Riga0'],tip:'Parti subito sotto il simbolo della bomba.',wrong:'Cerca il primo numero sul bordo sinistro.'},
        {rule:'La prima riga ha una bomba. Ora tocca il numero in alto della prima colonna.',
         view:p.view(row,'Riga0'),targets:['Colonna0'],tip:'È il primo 1 a destra del simbolo.',wrong:'Cerca il primo numero sul bordo in alto.'}
      ],result:p.view(col,'Colonna0'),summary:'In questa colonna c’è una bomba. A sinistra leggi le righe, in alto le colonne.'},
      {title:'Dov’è la bomba?',steps:[
        move('Nella prima riga hai aperto un numero. Segna la bomba nell’unico posto coperto.',[0],row,'Riga0',
          {tip:'1 tocco per segnare la bomba.',wrong:'La bomba deve stare nella prima riga.'})
      ],result:p.view(row,'Riga0'),summary:'La bomba è proprio lì. Gli altri tre posti sono già aperti.'},
      {title:'I numeri chiari',steps:[
        {rule:'Il 3 illuminato conta le bombe vicine. Tocca le tre bombe intorno a quel numero.',
         view:{...p.view(around),tipNumber:5},targets:[0,6,9],collect:'count',wrong:'Cerca le bombe intorno al 3 illuminato.'}
      ],result:{...p.view([5,0,6,9]),tipNumber:5},summary:'Due di lato e una in diagonale. Anche gli angoli contano!'},
      {title:'Qui puoi aprire',steps:[
        move('Il lucchetto indica una bomba certa. In questa riga ne basta una. Apri le altre due caselle.',[4,7],second,'Riga1',
          {double:true,collect:'open',wrong:'Resta nella riga illuminata.'})
      ],result:p.view(second,'Riga1'),summary:'La bomba della riga era già nota. Gli altri posti erano sicuri.'},
      {title:'Come si vince',steps:[
        move('Anche la terza riga ha già una bomba. Apri la casella ancora coperta in quella riga.',[11],[8,9,10,11],'Riga2',
          {double:true,tip:'Se apri una bomba, perdi la partita.',wrong:'Guarda la terza riga.'})
      ],result:p.view([3,7,11,15],'Colonna3'),summary:'Per vincere apri tutti i posti sicuri. Tra le ultime due caselle c’è una bomba.'},
      {title:'Ora tocca a te!',steps:[
        move('Nell’ultima colonna resta un solo posto coperto. Segna la bomba.',[15],[3,7,11,15],'Colonna3',
          {choices:[14,15],tip:'1 tocco per segnare',wrong:'Qui sei al sicuro. Guarda l’ultima colonna.'}),
        move('L’ultima riga ha già la sua bomba. Apri l’ultimo posto sicuro.',[14],[12,13,14,15],'Riga3',
          {double:true,choices:[14],tip:'2 tocchi rapidi sulla stessa casella'})
      ],result:p.view(),summary:'Hai segnato tutte le bombe e aperto ogni casella sicura.'}
    ];
  }
  const finger='<svg class="learn-finger" aria-hidden="true" viewBox="0 0 46 52">'+
    '<path d="M12 27V7a4 4 0 0 1 8 0v12c1-5 8-4 8 1 2-4 8-2 8 2 4-2 8 0 8 5v5c0 7-5 11-6 15H18C16 39 5 35 3 28c-1-5 4-7 9-1Z" fill="#fffcf2" stroke="#35116d" stroke-width="2.8" stroke-linejoin="round"/>'+
    '<rect x="16" y="42" width="24" height="8" rx="3" fill="#ffcb36" stroke="#35116d" stroke-width="2.6"/></svg>';

  function open(parent,mode,inGame,leave){
    const city=mode==='quartieri',sky=mode==='grattacieli'?Viale.tutorial():null;
    const board=sky?sky.board:city?PartiteLogiche.decode(houseMap,true):smallField();
    const lessons=sky?sky.lessons:city?districts(board):miccia();
    const name=sky?'Grattacieli':city?'Quartieri':'Miccia corta';
    const dialog=document.createElement('dialog');
    dialog.className='learn';
    dialog.setAttribute('aria-label','Impara a giocare a '+name);
    dialog.innerHTML='<div class="cup-window meadow '+(sky?'towers':city?'districts':'worksites')+'">'+
      '<div class="cup-head"><span aria-hidden="true" class="bloom-icon"><span class="'+(sky?'tower-icon':city?'villa':'site-icon')+'"></span></span>'+
      '<div><small>IMPARA A GIOCARE</small><strong>'+name+'</strong></div><button class="exit" data-learn="close" aria-label="Chiudi tutorial"><span>Chiudi</span></button></div>'+
      '<div class="learn-body"><div class="learn-card">'+
        '<div class="learn-top"><strong></strong><div class="learn-track" aria-hidden="true"></div><button data-learn="play"></button></div>'+
        '<div class="learn-copy"><h2 tabindex="-1" aria-describedby="learn-rule"></h2><p id="learn-rule" aria-live="polite"></p></div>'+
        '<div class="learn-stage"><div class="meadow-board" style="--n:'+(city?board.n:board.n+1)+'"></div></div>'+
        '<div class="learn-tip" role="status"></div></div>'+
        '<div class="learn-nav"><button data-learn="skip">Prova finale</button><button data-learn="prev">← Indietro</button><button data-learn="next"></button></div></div></div>';
    parent.append(dialog);
    const get=selector=>dialog.querySelector(selector);
    const grid=get('.meadow-board'),tip=get('.learn-tip'),title=get('h2'),copy=get('.learn-copy p');
    if(sky)grid.classList.add('sky-demo');
    const play=get('[data-learn=play]'),prev=get('[data-learn=prev]'),next=get('[data-learn=next]'),skip=get('[data-learn=skip]');
    const last=lessons.length-1;
    const progress=new Map();
    let page=0,part=0,chosen=[],position=1,firstTap=null,timer,start,demo=null;
    const final=()=>page===last;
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
      if(!el.querySelector('.learn-finger'))el.insertAdjacentHTML('beforeend',finger);
    }
    function paint(view={},step,selected=[]){
      if(sky)return Viale.teach(grid,board,view,step,demo);
      const {marks=[],open=[],focus,given=[],edge,fixed=[],spots=[],common=[]}=view;
      const cells=board.ids.map(i=>marks.includes(i)?1:open.includes(i)?2:0);
      if(['mark','open'].includes(step?.collect))for(const i of selected)cells[i]=2;
      grid.innerHTML=city?Quartieri.cells(board,{cells}):Prato.siteCells(board,{cells},board);
      for(const i of given)tile(i).classList.add('given');
      if(focus){
        for(const i of board.ids){
          const el=tile(i);
          el.classList.add(focus.includes(i)?'learn-lit':'learn-dim');
          if(cells[i]&&!focus.includes(i))el.classList.add('learn-past');
        }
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
        const el=tile(i);
        el.setAttribute('aria-label',el.getAttribute('aria-label')+', esclusione già certa');
      }
      for(const [k,i] of spots.entries()){
        const el=tile(i);
        el.classList.add('learn-spot');
        el.setAttribute('aria-label','Quartiere E, posto '+(k+1)+(marks.includes(i)?', casa di prova':', prova qui la casa'));
        el.insertAdjacentHTML('beforeend','<b>'+(k+1)+'</b>');
      }
      // Only colour the intersection after seeing both alternatives.
      const certain=step?.alternatives?step.targets:common;
      for(const i of certain){
        tile(i).classList.add('learn-cross');
        tile(i).setAttribute('aria-label',tile(i).getAttribute('aria-label')+', croce presente in entrambi i casi');
      }
      if(view.tipNumber!==undefined)tile(view.tipNumber).classList.add('learn-number');
      if(view.trial!==undefined){
        for(const i of view.temporary)if(!certain.includes(i))tile(i).classList.add('learn-possible');
        tile(view.trial).classList.add('learn-house');
      }
      for(const el of grid.querySelectorAll('button')){
        const i=keyOf(el);
        el.disabled=!step||!!demo||(given.includes(i)&&step.collect!=='count')||fixed.includes(i)||selected.includes(i)||
          (step.choices&&!step.choices.includes(i))||
          (city&&cells[i]===1)||(city&&cells[i]===2&&!view.temporary?.includes(i)&&!step.targets.includes(i));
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
        page===last-1?'Prova finale →':'Avanti →';
      play.hidden=final();
      play.textContent=done?'Riprova':'Guarda';
      if(step?.finger)hand(step.targets[0],step.double);
    }
    function show(index){
      cancelTap();demo=null;
      if(index!==page)progress.set(page,{part,chosen,position});
      const saved=index===page?null:progress.get(index);
      page=index;part=saved?.part??0;chosen=saved?.chosen??[];position=saved?.position??1;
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
        const text=step.alternatives&&!step.alternatives.some(view=>view.temporary.includes(i))?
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
      const keep=demo.part===part?chosen:[];
      const targets=step?.targets.filter(i=>!keep.includes(i));
      const snapshot=demo.part===part?step?.alternatives?.[position]:null;
      paint(step?(snapshot||step.view):lesson().result,step,step?[...keep,...targets.slice(0,demo.cursor)]:[]);
      copy.textContent=step?step.rule:lesson().summary;
      if(step){
        hand(targets[demo.cursor],step.double);
        setTip(step.tip||(step.double?'Due tocchi rapidi':'Guarda dove toccare.'));
      }else setTip('Ora prova tu!');
      play.textContent=demo.paused?'Riprendi':'Pausa';
      next.textContent='Prova tu';
      if(!demo.paused)timer=setTimeout(()=>{
        if(step?.collect&&demo.cursor+1<targets.length)demo.cursor++;
        else{
          demo.part=step?demo.part+1:part;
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
      if(key==='skip'){show(last);return;}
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
        if(!demo)demo={part,cursor:0,paused:false};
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
