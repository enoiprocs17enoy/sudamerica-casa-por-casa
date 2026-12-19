'use strict';
// The entire lesson uses one town. Derive the clues just like a real match.
window.ScuolaGrattacieli=(()=>{
  function town(){
    const answer=[4,1,2,3, 1,2,3,4, 2,3,4,1, 3,4,1,2];
    const given=[4,1,2,3, 0,0,0,4, 0,3,4,0, 3,0,0,0];
    const edges=[];
    for(let k=0;k<8;k++){
      const line=Array.from({length:4},(_,j)=>answer[k<4?k*4+j:k-4+j*4]);
      edges.push(Grattacieli.count(line),Grattacieli.count(line.reverse()));
    }
    return {...Grattacieli.board(4,edges,given),answer};
  }

  // Each response changes the next question on the same board. In particular
  // notes are chosen by the player and may be entered in either order.
  function path(b){
    const steps=[],cells=b.given.slice();
    let part=1,edge=0;
    function ask(target,title,why,task,retry,options={}){
      steps.push({part,edge,cells:cells.slice(),target,title,why,task,retry,...options});
    }
    function choose(i,title,why,task,retry,options={}){
      ask('piano'+b.answer[i],title,why,task,retry,{pick:i,keys:true,...options});
      cells[i]=b.answer[i];
    }
    ask(0,'Quanto è alta una casa?',
      'Il numero dentro la casa indica i piani. Sui terreni vuoti costruirai case da 1 a 4 piani.',
      'Tocca la casa più alta della prima riga.',
      'Più grande è il numero nella casa, più alta è la casa.');
    ask('vista0','Un numero sul bordo',
      'Hai trovato il 4. Ora guarda il bordo. Il numero vicino alla freccia dice quante case vedi da lì.',
      'Tocca l’1 sul bordo sinistro.',
      'Cerca il numero fuori dalle case, a sinistra della riga gialla.',{point:true});
    ask(0,'Parti dalla freccia',
      'Immagina di essere sulla freccia gialla. Guarda lungo la strada verso destra.',
      'Tocca la prima casa che incontri.',
      'Parti dal lato sinistro. Davanti a te c’è la casa da 4 piani.');
    ask('vista1','Una casa copre le altre',
      'Vedi solo la casa da 4 piani. Copre le tre case più basse dietro di sé. Le riconosci dall’occhio barrato.',
      'Cambia lato. Tocca il punto interrogativo.',
      'Cerca il punto interrogativo a destra della prima riga.',{scan:4,point:true});

    part=2;edge=1;
    ask(3,'Ora guarda da destra',
      'Le case sono le stesse. Questa volta parti da destra e vai verso sinistra.',
      'Tocca la casa più vicina a te.',
      'Segui la freccia gialla da destra. Quale casa incontri per prima?');
    ask(0,'Quale tetto spunta?',
      'Vedi già la casa da 3 piani. Per vederne un’altra, il suo tetto deve superare i 3 piani.',
      'Tocca l’altra casa che riesci a vedere.',
      'Oltre la prima casa vedi soltanto un tetto più alto del suo.',{scan:1});
    ask('piano2','Quante case vedi?',
      'Il 3 copre il 2 e l’1. Il 4 spunta dietro al 3. Conta solo gli occhi aperti.',
      'Che numero metteresti sul bordo a destra?',
      'Conta le case visibili, una per ogni occhio. I piani servono a confrontare le altezze.',
      {scan:4,quiz:true,keys:true});
    ask('vista0','Confronta i due lati',
      'Da destra vedi due case, quella da 3 e quella da 4 piani. Le altre sono in ombra.',
      'Tocca l’1 a sinistra e guarda cosa cambia.',
      'Resta sulla prima riga. Tocca il numero sul lato opposto al 2.',{scan:4,reveal:true});

    part=3;edge=0;
    ask('vista2','Costruisci la strada',
      'Da sinistra vedi solo il 4. Ora cerca una strada dove devi vedere tutte e quattro le case.',
      'Tocca il 4 a sinistra della seconda riga.',
      'Il numero sul bordo indica quante case devi vedere. Cerca il 4 a sinistra.',{scan:4});
    edge=2;
    ask(4,'Come una scala',
      'Per vederle tutte, ogni casa deve essere più alta della precedente. La più bassa va davanti.',
      'Tocca il terreno più vicino alla freccia.',
      'La freccia è a sinistra. Parti dal primo terreno della riga gialla.');
    choose(4,'Il primo gradino',
      'In ogni riga usa 1, 2, 3 e 4 una volta ciascuno. Quale casa deve venire per prima?',
      'Scegli quanti piani costruire.',
      'Se inizi più in alto, dove metterai la casa da 1 piano senza nasconderla?');
    ask(5,'Un passo più in alto',
      'Hai iniziato con 1. Il 4 è già in fondo. Il lucchetto significa che quella casa è fissa.',
      'Tocca il terreno subito dopo l’1.',
      'Segui la riga da sinistra a destra, senza saltare terreni.');
    choose(5,'Quale viene prima?',
      'Ti restano il 2 e il 3. Devi poter vedere entrambe le case da sinistra.',
      'Quale delle due costruisci vicino all’1?',
      'Se metti il 3 prima del 2, il 2 scompare dietro al 3.');

    part=4;
    ask('vista10','Adesso in verticale',
      'La riga sale da 1 a 2. Lascia libero il prossimo terreno. Ora guarda la colonna del 2 appena messo.',
      'Tocca la freccia sopra quella colonna.',
      'Segui il 2 appena costruito verso l’alto, fino al bordo.',{point:true,scan:2});
    edge=10;
    ask(13,'Una volta per colonna',
      'Anche in verticale ogni altezza compare una volta sola. Qui hai già 1, 2 e 3.',
      'Tocca il terreno vuoto della colonna gialla.',
      'Scendi lungo la colonna fino al terreno sotto il 3.',{scan:3});
    ask('vista11','Un indizio dal basso',
      'Dall’alto devi vedere tutte le case. Guarda lo stesso terreno dal lato opposto.',
      'Tocca la freccia sotto il terreno scelto.',
      'Scendi di una casella, fino al numero sul bordo.',{pick:13,scan:3});
    edge=11;
    choose(13,'Se sul bordo c’è 1',
      'Dal basso devi vedere solo la prima casa. Deve coprire tutte le altre, anche quella da 3 piani.',
      'Quanti piani le servono?',
      'Per coprire il 3 devi costruire una casa ancora più alta.');
    ask('vista6','Davanti a tutte',
      'Il 4 copre il 3, il 2 e l’1. Quando il bordo indica 1, la casa più alta va sempre davanti.',
      'Ora tocca il 2 a sinistra dell’ultima riga.',
      'Cerca il numero fuori dalla griglia in basso a sinistra.',{scan:4});

    part=5;edge=6;
    ask(14,'Prova la matita',
      'Nell’ultima riga hai 3 e 4. Puoi prendere appunti sulle altezze che mancano.',
      'Tocca il terreno subito a destra del 4.',
      'Nell’ultima riga scegli il primo dei due terreni vuoti.');
    const pad=(mask,pencil=true)=>({keys:true,pick:14,pad:true,pencil,mask});
    ask('pencil','Annota le possibilità',
      'Con la matita puoi scrivere più numeri nello stesso terreno senza costruire.',
      'Tocca Matita per attivarla.',
      'Prima di scegliere un numero, attiva Matita.',pad(0,false));
    ask(['piano1','piano2'],'Cosa manca nella riga?',
      'Guarda solo la riga gialla. Hai già 3 e 4. Annota le altre due altezze, in qualsiasi ordine.',
      'Tocca i due numeri mancanti, uno alla volta.',
      'Il 3 e il 4 sono già in questa riga. Annota le altre due altezze.',pad(0));
    ask('vista12','Controlla la colonna',
      'Nella riga andrebbero bene sia 1 sia 2. Guarda ora quali case hai sopra gli appunti.',
      'Tocca la freccia in cima a questa colonna.',
      'Sali in verticale dal terreno con i numeri piccoli.',{...pad(3),point:true});
    edge=12;
    ask('piano2','Elimina un’ipotesi',
      'In cima alla colonna c’è già un 2. Per togliere un appunto, premi di nuovo il suo tasto.',
      'Togli l’appunto che si ripete nella colonna.',
      'Il 2 è già in alto. Togli il 2 e conserva l’1.',pad(3));
    ask('pencil','Dagli appunti alla casa',
      'Rimane solo 1. È ancora un appunto. Per costruire devi uscire dalla modalità Matita.',
      'Tocca di nuovo Matita.',
      'Il tasto giallo indica che la matita è ancora attiva.',pad(1));
    choose(14,'Conferma la tua scelta',
      'Il 2 è escluso dalla colonna. Il 3 e il 4 sono già nella riga. Resta un solo numero possibile.',
      'Costruisci la casa al posto dell’appunto.',
      'L’appunto che hai conservato è il numero di piani da scegliere.',pad(1,false));
    return {steps,cells};
  }
  function open(parent,inGame,leave,finger){
    const board=town(),{steps,cells}=path(board);
    // The last four lots are a playable game, entirely separate from saved games.
    let trial,game;
    function resetTrial(){
      trial={cells:cells.slice(),errors:0,helps:0};
      game=Viale.create(board,trial);
    }
    resetTrial();
    const dialog=document.createElement('dialog');
    dialog.className='learn sky-school';
    dialog.setAttribute('aria-label','Impara a giocare a Grattacieli');
    dialog.innerHTML='<div class="cup-window meadow towers">'+
      '<div class="cup-head"><span class="bloom-icon" aria-hidden="true"><span class="tower-icon"></span></span>'+
      '<div><small>IMPARA A GIOCARE</small><strong>Grattacieli</strong></div>'+
      '<button data-learn="close" class="exit" aria-label="Chiudi tutorial"><span>Chiudi</span></button></div>'+
      '<div class="school-body"><section class="school-card">'+
        '<div class="school-progress"><strong></strong><div class="learn-track" aria-hidden="true"></div></div>'+
        '<div class="school-copy" aria-live="polite" aria-atomic="true"><h2 tabindex="-1"></h2><p></p></div>'+
        '<div class="school-board"></div>'+
        '<div class="school-task" role="status"></div><div class="school-input"></div>'+
        '<div class="school-nav"><button data-learn="prev">← Indietro</button><button data-learn="next"></button></div>'+
      '</section></div></div>';
    parent.append(dialog);
    const find=selector=>dialog.querySelector(selector);
    const boardBox=find('.school-board'),input=find('.school-input'),title=find('h2'),copy=find('.school-copy p');
    const task=find('.school-task'),prev=find('[data-learn=prev]'),next=find('[data-learn=next]');
    const past=[];
    let index=0,mask=0;
    const step=()=>steps[index];
    const targets=()=>Array.isArray(step().target)?
      step().target.filter(key=>!(mask&bit(key))):[step().target];
    const bit=key=>1<<(Number(key.slice(5))-1);
    const tile=key=>typeof key==='number'?find('[data-cell="'+key+'"]'):
      key==='pencil'?find('[data-tower=pencil]'):find('[data-check="'+key+'"]');
    function progress(part){
      find('.school-progress strong').textContent=part===6?'Prova finale':'Lezione '+part+' di 6';
      const track=find('.learn-track');
      track.innerHTML=Array.from({length:6},(_,i)=>'<i class="'+(i<part?'lit':'')+'"></i>').join('');
      if(part<6){
        const group=steps.filter(s=>s.part===part);
        const percent=Math.round(100*(group.indexOf(step())+1)/group.length);
        track.children[part-1].style.background='linear-gradient(to right,var(--trim) '+percent+'%,#e6d9fc '+percent+'%)';
      }
    }
    function clearMarks(){
      for(const el of dialog.querySelectorAll('.show-touch,.school-miss'))el.classList.remove('show-touch','school-miss');
      find('.learn-finger')?.remove();
      task.classList.remove('retry');
    }
    function showTarget(){
      clearMarks();
      task.textContent=instruction();
      const el=tile(targets()[0]);
      el.classList.add('show-touch');
      el.insertAdjacentHTML('beforeend',finger);
    }
    // Sweep across the actual row in reading order. Count only new highs.
    function scan(s){
      const ids=board.road(s.edge).slice(0,s.scan);
      const visible=Grattacieli.visible(ids.map(i=>s.cells[i]));
      ids.forEach((i,j)=>{
        const el=tile(i),seen=visible[j];
        el.classList.add(seen?'school-seen':'school-hidden');
        el.style.setProperty('--delay',j*155+'ms');
        el.setAttribute('aria-label',el.getAttribute('aria-label')+(seen?', visibile':', coperta'));
        el.insertAdjacentHTML('beforeend','<span aria-hidden="true" class="school-eye"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3" fill="currentColor"/>'+
          (seen?'':'<path d="M4 3l16 18"/>')+'</svg></span>');
      });
    }
    function instruction(){
      return mask?'Quale altra altezza manca nella riga?':step().task;
    }
    function guide(){
      const s=step(),collect=Array.isArray(s.target),notes=collect?mask:s.mask||0;
      progress(s.part);
      title.textContent=s.title;
      copy.textContent=collect&&mask?'Il numero piccolo è un appunto. Aggiungine un altro sullo stesso terreno.':s.why;
      task.textContent=instruction();
      boardBox.innerHTML='<div class="meadow-board sky-map" style="--n:4">'+Viale.map(board,{
        cells:s.cells,edge:s.edge,pick:s.pick,notes:{14:notes},given:board.given
      })+'</div>';
      for(const el of boardBox.querySelectorAll('.sky-lot:not(.in-view)'))el.classList.add('learn-past');
      if(s.part<3&&!s.reveal){
        const clue=tile('vista1');
        clue.querySelector('b').textContent='?';
        clue.setAttribute('aria-label','Da destra, quante case vedi nella prima riga?');
      }
      if(s.scan)scan(s);
      const built=steps[index-1]?.pick;
      if(built!==undefined&&s.cells[built]&&!steps[index-1].cells[built])tile(built).classList.add('rising');
      // The instructions and the board stay in place as the controls change.
      if(s.keys){
        input.innerHTML=Viale.keys(4);
        const row=input.firstElementChild;
        if(s.quiz){
          row.setAttribute('aria-label','Numero di case visibili');
          for(const el of row.children)el.setAttribute('aria-label',el.dataset.floor+(el.dataset.floor==='1'?' casa':' case'));
        }
        if(s.pad){
          row.insertAdjacentHTML('beforeend','<button data-tower="pencil" aria-pressed="'+s.pencil+'">Matita</button>');
          for(const el of row.querySelectorAll('[data-floor]')){
            el.setAttribute('aria-pressed',!!(notes&bit(el.dataset.check)&&s.pencil));
          }
        }
      }else input.replaceChildren();
      prev.textContent=index?'← Indietro':'Prova finale';
      prev.dataset.learn=index?'prev':'skip';
      next.textContent='Mostrami dove';
      if(s.point)showTarget();
    }
    function practice(){
      progress(6);
      const done=trial.done;
      title.textContent=done?'Città completata!':'Finisci la città';
      copy.textContent=done?'Hai usato ogni altezza una sola volta per strada. Da ogni lato vedi il numero giusto di case.':
        'Completa la città. Come in partita, gli errori restano nascosti. Qui non perdi punti.';
      input.replaceChildren();
      boardBox.innerHTML=game.play();
      if(done){
        task.textContent='In partita, se una freccia è senza numero puoi vedere quante case vuoi da quel lato.';
      }else{
        const status=boardBox.querySelector('.sky-note');
        task.textContent=status.textContent;
        task.classList.toggle('retry',status.classList.contains('sky-error'));
        status.remove();
        input.append(boardBox.querySelector('.sky-keys'),boardBox.querySelector('.tower-tools'));
      }
      prev.dataset.learn='prev';
      prev.textContent=done?'Ricomincia':'← Ripassa';
      next.textContent=done?(inGame?'Torna alla partita':'Vai al gioco'):'Come si corregge?';
    }
    function render(focus='h2'){
      clearMarks();
      dialog.classList.toggle('school-final',!step());
      dialog.classList.toggle('school-done',!!trial.done&&!step());
      if(step())guide();else practice();
      // A move replaces the tapped button. Keep keyboard input inside the dialog.
      (find(focus)||title).focus({preventScroll:true});
    }
    function retry(key,el){
      const s=step(),target=targets()[0];
      let text=s.retry;
      if(typeof target==='number'&&typeof key==='number'){
        if(!board.road(s.edge).includes(key))text='Hai toccato un’altra strada. Segui la freccia gialla.';
        else if(s.scan===1&&key===3)text='Hai già contato il 3. Cerca una casa che spunti oltre il suo tetto.';
        else if(s.scan===1)text='La casa da '+s.cells[key]+' '+(s.cells[key]===1?'piano è coperta':'piani è coperta')+' da quella da 3.';
        else if(!index)text=(s.cells[key]===1?'Questa casa ha 1 piano.':'Questa casa ha '+s.cells[key]+' piani.')+' Cerca un numero più grande nella stessa riga.';
        else if(board.given[key]&&!s.cells[target])text='Il lucchetto indica una casa fissa. Cerca il terreno libero lungo la freccia gialla.';
      }else if(typeof key==='string'&&key.startsWith('piano')&&typeof target==='string'&&target.startsWith('piano')){
        const h=Number(key.slice(5));
        if(s.quiz)text=h===1?'Si vede anche il tetto da 4 piani, oltre quello da 3.':'Il 3 copre l’1 e il 2. Conta solo i tetti con l’occhio aperto.';
        else if(s.pencil&&s.edge===6&&mask&bit(key))text='Questo numero è già tra i tuoi appunti. Scegli l’altro che manca.';
        else if(s.pencil&&s.edge===12&&h!==1)text='Scegli fra i due appunti. Quale numero c’è già in cima alla colonna?';
        else if(!s.pencil){
          const line=board.road(s.edge);
          const duplicate=line.find(i=>s.cells[i]===h);
          if(duplicate!==undefined){
            tile(duplicate).classList.add('school-miss');
            text='Il '+h+' è già nella '+(s.edge<8?'riga':'colonna')+' gialla. Usa ogni numero una volta sola.';
          }
        }
      }else if(typeof key==='string'&&key.startsWith('vista')&&typeof target==='string'&&target.startsWith('piano')){
        text=s.quiz?'Usa i tasti sotto la griglia per rispondere.':'Scegli i piani con i numeri sotto la griglia.';
      }
      el.classList.add('school-miss');
      task.classList.add('retry');
      task.textContent=text;
    }
    function act(el){
      clearMarks();
      const {learn,cell,edge,floor,tower,meadow,check}=el.dataset;
      if(learn==='close'){leave();return;}
      if(learn==='next'){
        if(step()){showTarget();return;}
        if(trial.done){leave();return;}
        task.textContent='Tocca una tua casa e cambia il numero o cancellala. Controlla mostra gli errori.';
        return;
      }
      if(learn==='skip'){past.push({index,mask});index=steps.length;render();return;}
      if(learn==='prev'){
        if(!step()&&trial.done){
          index=0;mask=0;past.length=0;
          resetTrial();
        }else if(past.length)({index,mask}=past.pop());
        render();return;
      }
      if(!step()){
        if(trial.done)return;
        const command=cell!==undefined?'cell':edge!==undefined?'edge':floor?'floor':tower||meadow;
        const focus=game.move(command,Number(cell??edge??floor));
        if(game.won())trial.done=true;
        render(focus);
        return;
      }
      const key=cell!==undefined?Number(cell):tower||check;
      if(!targets().includes(key)){retry(key,el);return;}
      past.push({index,mask});
      if(Array.isArray(step().target)){
        mask|=bit(key);
        if(targets().length){render();return;}
        mask=0;
      }
      index++;
      render();
    }
    dialog.onclick=e=>{
      const el=e.target.closest('button');
      if(el&&!el.disabled)act(el);
    };
    dialog.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const key=e.key.toLowerCase();
      const selector=/^[1-4]$/.test(key)?'[data-floor="'+key+'"]':
        key==='m'?'[data-tower=pencil]':['backspace','delete'].includes(key)?'[data-tower=erase]':null;
      if(!selector)return;
      const el=find(selector);
      if(el&&!el.disabled){e.preventDefault();if(!e.repeat)act(el);}
    };
    dialog.oncancel=e=>{e.preventDefault();leave();};
    dialog.showModal();
    render();
    return {close(){dialog.close();dialog.remove();}};
  }
  return {open};
})();
