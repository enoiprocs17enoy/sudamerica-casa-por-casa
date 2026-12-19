'use strict';
Impara.register('grattacieli',()=>{
  const answer=[2,1,3,4, 1,2,4,3, 4,3,2,1, 3,4,1,2];
  const given=[2,1,3,4, 0,2,0,3, 0,0,2,0, 0,0,0,2];
  const b={...Grattacieli.board(4,[],given),answer};
  for(let e=0;e<16;e++)b.edges.push(Grattacieli.count(b.road(e).map(i=>answer[i])));
  // Use the ordinary board engine, including its filtered possibilities, for play.
  const town={...Grattacieli.board(4,b.edges,given),answer};
  const cells=given.slice(),lessons=[];
  let edge=0;
  function add(title,why,task,ok,targets,options={}){
    const focus=[...town.road(edge),'vista'+edge,'vista'+(edge^1)];
    if(options.change!==undefined)options.afterFocus=[...town.road(options.change),'vista'+options.change];
    lessons.push({title,why,task,ok,edge,cells:cells.slice(),targets,focus,...options});
    if(options.build!==undefined)cells[options.pick]=options.build;
  }
  add('Quanti piani ha?',
    'Riempi i posti vuoti. Il numero al centro della casa indica i piani. Ogni fila di finestre vale un piano.',
    'Tocca la casa più alta nella prima fila, quella in alto.',
    'Quattro file di finestre, quattro piani. Il lucchetto indica una casa già costruita che non puoi cambiare.',
    [3],{hint:'Confronta i tetti in alto. Tocca la casa con il 4.'});
  add('Da dove guardi?',
    'Una riga va da sinistra a destra. Immagina di stare sulla freccia del bordo e di guardare dove punta.',
    'Tocca il punto interrogativo a sinistra della prima riga.',
    'Guardi verso destra. Il numero sul bordo conta le case che riesci a vedere da qui. Scopriamo quante sono.',
    ['vista0'],{mystery:true,cue:['vista0'],trace:['vista0',0,1,2,3]});
  add('La prima casa',
    'Parti dal punto interrogativo giallo. La prima casa si vede sempre, perché non ha niente davanti.',
    'Segui la freccia e tocca la prima casa che incontri.',
    'Vedi la casa da 2 piani. L’occhio aperto significa che puoi vederla. Per ora conti una casa.',
    [0],{mystery:true,seen:0,show:1,hint:'Parti dal bordo a sinistra, a fianco del 2.'});
  add('Un tetto nascosto',
    'Ora guarda il secondo tetto. La casa da 1 piano è più bassa di quella da 2 che hai davanti.',
    'Tocca la casa da 1 piano per vedere cosa succede.',
    'Il 2 copre l’1. L’occhio barrato indica che la casa è nascosta. Hai ancora una sola casa visibile.',
    [1],{mystery:true,seen:1,show:2,hint:'Tocca la seconda casa a partire da sinistra.'});
  add('Un tetto che spunta',
    'Per vedere un’altra casa il tetto deve superare tutti quelli che hai già incontrato. Il più alto finora è il 2.',
    'Fra le ultime due case, tocca la prima che supera i 2 piani.',
    'Il 3 spunta sopra il 2. Adesso vedi due case. Il tetto più alto incontrato è diventato il 3.',
    [2],{mystery:true,seen:2,show:3,hint:'Leggi da sinistra. Prima del 4 trovi il 3, che è già più alto del 2.'});
  add('Conta le case',
    'Il 4 supera anche il 3. Conta un punto per ogni occhio aperto. Il numero di piani serve solo a confrontare i tetti.',
    'Tocca sotto la griglia il numero di case che vedi da sinistra.',
    'Da sinistra vedi il 2, il 3 e il 4. In tutto sono tre case. Ecco perché sul bordo compare 3.',
    ['piano3'],{mystery:true,reveal:true,seen:4,keys:true,quiz:true,hint:'Ci sono tre occhi aperti. Premi 3 sotto la griglia.'});
  add('Cambia lato',
    'Ora attraversa la strada e guarda le stesse case da destra verso sinistra. La casa da 4 piani si trova davanti a tutte.',
    'Tocca la freccia a destra della prima riga.',
    'Da destra vedi solo la casa da 4. Tutti gli altri tetti sono più bassi e restano dietro. Il numero sul bordo è 1.',
    ['vista1'],{seen:4,change:1,cue:['vista1']});
  edge=4;
  add('Il segreto dell’1',
    'Se sul bordo c’è 1, la prima casa deve coprire tutte le altre. Quindi deve essere la più alta. Prova nella terza riga.',
    'Tocca il primo terreno vuoto accanto all’1 giallo.',
    'Hai scelto il terreno. Il segno + indica dove costruirai. Ora scegli il numero di piani.',
    [8],{choose:8,hint:'Parti dal bordo giallo. Tocca il terreno subito alla sua destra.'});
  add('Scegli i piani',
    'In ogni riga devi usare 1, 2, 3 e 4 una volta ciascuno. Se la prima casa fosse più bassa del 4, vedresti anche il 4.',
    'Quale casa copre tutte le altre? Scegli i piani con i tasti qui sotto.',
    'Il 4 è la casa più alta. Se guardi da sinistra, nessun altro tetto potrà superarla.',
    ['piano4'],{keys:true,pick:8,build:4,hint:'Scegli la casa più alta. Premi 4.'});
  edge=5;
  add('Vederle tutte',
    'Dalla parte destra il bordo dice 4. Per vedere tutte le case, devono salire come gradini. Parti dalla più bassa.',
    'Tocca il terreno più vicino al 4 giallo sulla destra.',
    'Qui metterai il primo gradino. Dopo di lui trovi già la casa da 2 piani.',
    [11],{choose:11,trace:['vista5',11,10,9,8],hint:'Tocca il terreno vuoto fra il 4 del bordo e la casa da 2 piani.'});
  add('Il gradino più basso',
    'La prima casa deve essere più bassa della seconda. La seconda ha 2 piani.',
    'Scegli il numero di piani della casa più bassa.',
    'Leggi da destra. La prima ha 1 piano, la seconda ne ha 2. Le vedi entrambe.',
    ['piano1'],{keys:true,pick:11,build:1,show:2,hint:'Un solo numero è più piccolo di 2. Premi 1.'});
  add('Il posto rimasto',
    'Nella terza riga, da destra, hai 1, 2, un posto vuoto e poi 4. Una sola altezza manca.',
    'Tocca il terreno rimasto vuoto nella riga.',
    'Hai selezionato il terreno tra il 2 e il 4. Qui non puoi ripetere nessuno dei numeri già usati.',
    [9],{choose:9,seen:2,hint:'Cerca il terreno libero tra le due case da 2 e da 4 piani.'});
  add('Completa la scala',
    'Ogni numero da 1 a 4 va usato una volta. Quale numero sta tra il 2 e il 4?',
    'Premi l’altezza che manca.',
    'Da destra vedi 1, 2, 3 e 4. Ogni casa supera la precedente. Ecco i quattro occhi aperti!',
    ['piano3'],{keys:true,pick:9,build:3,seen:2,show:4,hint:'Manca la casa da 3 piani. Premi 3.'});
  edge=2;
  add('Una scelta da verificare',
    'Nella seconda riga ci sono già il 2 e il 3. Restano 1 e 4. La matita ti aiuta a ricordare più possibilità.',
    'Tocca il terreno libero a sinistra del 2 nella seconda riga.',
    'Qui puoi scrivere due appunti prima di costruire. I numeri piccoli non sono ancora una casa.',
    [4],{choose:4,hint:'Scegli il terreno più a sinistra della seconda riga.'});
  const pad={keys:true,pick:4,pad:true};
  add('Attiva la matita',
    'Normalmente un numero costruisce subito la casa. Con Matita attiva puoi segnare tutti i piani possibili.',
    'Tocca il tasto Matita sotto la griglia.',
    'Il giallo indica che la matita è attiva. Ora i tasti scrivono appunti.',
    ['pencil'],{...pad,cue:['pencil'],toggle:true});
  add('Scrivi due appunti',
    'Guarda solo la seconda riga. Sono già presenti 2 e 3. Non puoi ripeterli.',
    'Tocca i due numeri mancanti, uno per volta.',
    'Hai scritto 1 e 4 nello stesso terreno. Per scegliere dobbiamo guardare anche dall’alto.',
    ['piano1','piano4'],{...pad,pencil:true,collect:true,more:'Aggiungi anche l’altro numero.',hint:'Annota 1 e 4. I numeri 2 e 3 sono già nella riga.'});
  add('Guarda in verticale',
    'Una colonna va dall’alto in basso. Anche in ogni colonna usi 1, 2, 3 e 4 una volta ciascuno.',
    'Tocca la freccia sopra la colonna dei tuoi appunti.',
    'Nella colonna c’è già una casa da 4 piani. Uno dei tuoi due appunti è quindi da togliere.',
    ['vista8'],{...pad,pencil:true,mask:9,cue:['vista8'],change:8});
  edge=8;
  add('Cancella un appunto',
    'Per cancellare un numero piccolo basta premere di nuovo il suo tasto. Guarda quale altezza è già costruita nella colonna.',
    'Togli l’appunto che ripete un’altezza della colonna.',
    'Rimane solo 1. La riga esclude 2 e 3. La colonna esclude 4. Adesso sai cosa costruire.',
    ['piano4'],{...pad,pencil:true,mask:9,remove:true,hint:'La casa da 4 piani è sotto i tuoi appunti. Premi 4 per togliere il doppione.'});
  add('Torna a costruire',
    'Finché Matita è gialla, i numeri restano appunti. Spegnila prima di costruire.',
    'Tocca di nuovo Matita.',
    'Adesso il prossimo numero costruirà una casa al posto degli appunti.',
    ['pencil'],{...pad,mask:1,pencil:true,toggle:true});
  add('Conferma la casa',
    'L’unico appunto rimasto indica la casa che rispetta sia la riga sia la colonna.',
    'Premi il numero dei piani da costruire.',
    'La casa da 1 piano è al suo posto. Vediamo anche come rimediare a un errore.',
    ['piano1'],{...pad,mask:1,build:1,hint:'Il piccolo 1 è la tua scelta. Premi 1 sotto la griglia.'});
  edge=2;
  add('Un errore nascosto',
    'In partita puoi mettere un numero sbagliato senza ricevere un avviso. Proviamo qui, senza perdere punti.',
    'Il terreno è già scelto. Metti apposta un altro 2 nella riga.',
    'Ora nella stessa riga ci sono due 2. La griglia li accetta, ma non puoi vincere finché non correggi.',
    ['piano2'],{keys:true,pick:6,build:2,hint:'Solo per fare pratica, premi 2.'});
  add('Correggi con la gomma',
    'Tocca una tua casa e scegli un altro numero, oppure usa la gomma per svuotare il terreno. Qui la casa è già scelta.',
    'Premi la gomma, il tasto con la × a destra dei numeri.',
    'Il terreno è vuoto. Le frecce ↶ e ↷ annullano e ripetono le mosse. In partita un’altezza sbagliata costa 10 punti.',
    ['erase'],{keys:true,pick:6,build:0,erase:true,cue:['erase']});

  function eyes(stage,edge,count,cells){
    const ids=town.road(edge).slice(0,count);
    Grattacieli.visible(ids.map(i=>cells[i])).forEach((visible,j)=>{
      const el=stage.querySelector('[data-cell="'+ids[j]+'"]');
      el.classList.add(visible?'tutor-visible':'tutor-hidden');
      el.style.setProperty('--order',j);
      el.setAttribute('aria-label',el.getAttribute('aria-label')+(visible?', visibile':', nascosta'));
      el.insertAdjacentHTML('beforeend','<span aria-hidden="true" class="tutor-eye"><svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4"><path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3" fill="white"/>'+
        (visible?'':'<path d="M3 2L21 22"/>')+'</svg></span>');
    });
  }
  function draw(stage,controls,s,answers,passed){
    const cells=s.cells.slice(),edge=passed?s.change??s.edge:s.edge;
    const built=passed&&s.build!==undefined;
    if(built)cells[s.pick]=s.build;
    const pick=passed?s.choose??s.pick:s.pick;
    let mask=s.mask||0;
    for(const key of answers)if((s.collect||s.remove)&&typeof key==='string')mask^=1<<(Number(key.slice(5))-1);
    stage.innerHTML='<div class="meadow-board sky-map" style="--n:4">'+Viale.map(town,{
      cells,edge,pick,given,notes:{4:mask},last:built?pick:undefined
    })+'</div>';
    if(s.mystery&&!(passed&&s.reveal)){
      const el=stage.querySelector('[data-edge="0"]');
      el.querySelector('b').textContent='?';el.setAttribute('aria-label','Quante case vedi da sinistra?');
    }
    const count=passed?s.show??s.seen:s.seen;
    if(count)eyes(stage,edge,count,cells);
    if(!s.keys)return;
    const pencil=s.toggle&&passed?!s.pencil:!!s.pencil;
    controls.innerHTML=Viale.keys(4,false,s.erase?{h:cells[6]}:null);
    const line=controls.firstElementChild;
    if(s.quiz){
      line.setAttribute('aria-label','Quante case vedi?');
      for(const key of line.children)key.setAttribute('aria-label',key.dataset.floor+(key.dataset.floor==='1'?' casa':' case'));
    }
    if(s.pad){
      line.insertAdjacentHTML('beforeend','<button data-tower="pencil" aria-pressed="'+pencil+'">Matita</button>');
      for(const key of line.querySelectorAll('[data-floor]'))key.setAttribute('aria-pressed',!!(pencil&&mask&(1<<(Number(key.dataset.floor)-1))));
    }
  }
  function practice(){
    const state={cells:cells.slice(),errors:0,helps:0},game=Viale.create(town,state);
    const task='Tocca un terreno, poi i piani. Puoi cambiare anche le case senza lucchetto.';
    let text=task;
    function draw(stage,controls){
      stage.innerHTML=game.play();
      if(state.done)return;
      const note=stage.querySelector('.sky-note');
      text=note.textContent;note.remove();
      controls.append(stage.querySelector('.sky-keys'),stage.querySelector('.tower-tools'));
    }
    function play([k]){
      const cell=typeof k==='number',arg=cell?k:Number(k.match(/\d+/)?.[0]);
      const cmd=cell?'cell':k.startsWith('vista')?'edge':k.startsWith('piano')?'floor':k;
      const focus=game.move(cmd,arg);
      state.done=game.won();
      return {focus,won:state.done,bad:!state.cells.includes(0),get text(){return text;}};
    }
    function hint(){
      const error=state.cells.findIndex((v,i)=>v&&v!==answer[i]);
      if(error>=0)return {key:error,text:'Questa altezza impedisce di finire. Tocca la casa, poi la gomma.'};
      const h=Grattacieli.hint(town,state.cells);
      return {key:h.i,text:h.why};
    }
    return {task,draw,play,hint};
  }
  return {name:'Grattacieli',theme:'towers',icon:'tower-icon',lessons,draw,practice,
    explain(s,key){
      if(s.quiz)return 'Conta gli occhi aperti e scegli il numero sotto la griglia. Il tetto da 1 piano è nascosto.';
      if(s.keys&&typeof key==='number')return 'Il terreno è già scelto. Usa i tasti sotto la griglia.';
      if(s.choose!==undefined&&given[key])return 'Il lucchetto indica una casa fissa. Tocca un terreno libero lungo la riga gialla.';
      if(s.collect)return 'Vedi già le case da 2 e da 3 piani. Scrivi solo i numeri mancanti.';
      if(s.remove)return 'La casa da 4 piani si trova già nella colonna. Togli il 4 dagli appunti.';
      if(s.build&&typeof key==='string'&&key.startsWith('piano')&&!s.pad&&s.pick!==6){
        const h=Number(key.slice(5));
        if(town.road(s.edge).some(i=>s.cells[i]===h))return 'Il '+h+' è già in questa riga. Usa ciascun numero una volta sola.';
      }
      if(s.seen===2&&key===3)return 'Il 4 è più alto, ma prima di lui trovi un altro tetto che supera il 2.';
    },
    challenge:'Completa le quattro case. Ogni riga e colonna usa 1, 2, 3 e 4. I numeri sul bordo contano le case visibili.',
    finish:'Tutte le altezze sono al posto giusto. Se una freccia non ha un numero, da quel lato puoi vedere quante case vuoi.',
    win:'“Controlla” mostra gli errori. “Aiuto” spiega una mossa. In partita basta usarne uno per giocare senza premi.',
    rules:'Ogni altezza sbagliata costa 10 punti, fino a un minimo di 10. Gli appunti sono gratuiti. Controlla e Aiuto attivano l’allenamento.'};
});
