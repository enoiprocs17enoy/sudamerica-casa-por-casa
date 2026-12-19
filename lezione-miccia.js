'use strict';
Impara.register('prato',()=>{
  // The film is one legal game. Replaying a move restores its starting board.
  const board=PartiteLogiche.decode('#.*#'+'.##.'+'*###'+'#.#*',false,4);
  const engine=state=>Cantieri.create(board,{fixed:new Set()},state);
  const game={cells:board.ids.map(()=>0)},field=engine(game);
  const lessons=[];
  const row=r=>['Riga'+r,...board.ids.filter(i=>Math.floor(i/board.n)===r)];
  const column=c=>['Colonna'+c,...board.ids.filter(i=>i%board.n===c)];
  function move(title,why,focus,cues,key,mark,ok){
    const cells=game.cells.slice(),between=cells.slice();
    if(!mark)engine({cells:between}).move(key,true);
    field.move(key,mark);
    const task=mark?'Un tocco per segnare la bomba.':'Due tocchi rapidi per aprire la casella sicura.';
    lessons.push({title,why,focus,targets:[key],twice:!mark,task,ok,
      cells,between,after:game.cells.slice(),won:field.won(),
      hint:cues.at(-1)[1],retry:'Guarda il numero evidenziato. '+task,
      watch:{cues,path:cues.map(c=>c[0]),taps:mark?1:2}});
  }

  move('Da dove partiamo?','Dobbiamo aprire tutte le caselle sicure. Se apriamo una bomba, perdiamo.',column(1),[
    ['Colonna1','Il numero in alto conta le bombe della colonna, dall’alto in basso.'],
    [13,'Lo 0 in alto ci dice che tutta la colonna è sicura.'],
    [1,'La prima casella lilla è sicura. La apriamo con due tocchi rapidi.']
  ],1,false,'È uscito 1. La casella è sicura e in una delle caselle vicine c’è una bomba.');

  move('La prima bomba','I numeri a sinistra contano le bombe di tutta la riga, da sinistra a destra.',row(0),[
    ['Riga0','L’1 a sinistra ci dice che in questa riga c’è una bomba.'],
    [1,'Il posto appena aperto è bianco. Anche gli altri posti bianchi sono sicuri.'],
    [2,'Resta un solo posto lilla. La bomba è qui. Un tocco per segnarla.']
  ],2,true,'Abbiamo segnato la prima bomba. Per togliere il segno basta un altro tocco.');

  move('La seconda bomba','Con un tocco mettiamo un segno. La casella rimane chiusa.',row(2),[
    ['Riga2','Anche qui il bordo dice 1. Cerchiamo l’unico posto ancora chiuso.'],
    [11,'A destra ci sono tre caselle bianche. Nessuna può nascondere la bomba.'],
    [8,'È rimasto solo il posto a sinistra. Segniamo la bomba con un tocco.']
  ],8,true,'Ora abbiamo due bombe segnate. Guardiamo il 2 che sta fra loro.');

  move('Il 2 ci indica dove aprire','Su fondo bianco il numero conta le bombe nelle caselle vicine. Contano anche gli angoli.',[5,...board.neighbors[5]],[
    [5,'Questo 2 ci dice che due bombe toccano la sua casella. Cerchiamole.'],
    [2,'Una è in alto a destra. Le due caselle hanno un angolo in comune.',true],
    [8,'L’altra è in basso a sinistra. Anche questa è in diagonale.',true],
    [4,'Le abbiamo contate entrambe. A sinistra del 2 non può esserci una terza bomba. Apriamo!']
  ],4,false,'Il 2 è circondato da due bombe e sei caselle sicure. Possiamo andare avanti.');

  move('Una bomba basta','Guardiamo l’1 in basso a sinistra. Anche qui contiamo le bombe vicine.',[12,...board.neighbors[12]],[
    [12,'Vicino a questo 1 ci può essere una sola bomba.'],
    [8,'È quella che abbiamo segnato proprio sopra. Abbiamo già trovato l’unica bomba.',true],
    [13,'A destra dell’1 non può essercene un’altra. Due tocchi per aprire.']
  ],13,false,'Adesso nell’ultima riga resta un solo posto chiuso.');

  move('L’ultima bomba','A sinistra si contano le bombe di tutta la riga. Sul bianco solo quelle vicine.',row(3),[
    ['Riga3','In questa riga deve esserci una bomba.'],
    [13,'Con la mossa precedente abbiamo aperto il secondo posto. I primi tre sono sicuri.'],
    [15,'La bomba è per forza in fondo a destra. La segniamo con un tocco.']
  ],15,true,'Tre bombe segnate su tre. Manca ancora una casella sicura da aprire.');

  move('Apriamo l’ultima casella','Per vincere bisogna aprire tutti i posti sicuri. Segnare tutte le bombe non basta.',row(1),[
    ['Riga1','A sinistra leggiamo 0. In questa riga non ci sono bombe.'],
    [7,'L’ultima casella lilla è proprio in questa riga. Due tocchi e abbiamo finito!']
  ],7,false,'Vittoria! Tutte le caselle sicure sono aperte. Le tre bombe sono rimaste chiuse.');

  function grid(stage,state){
    stage.innerHTML='<div class="meadow-board lesson-field" style="--n:5">'+Prato.siteCells(board,state,engine(state))+'</div>';
    for(const el of stage.querySelectorAll('[data-check]')){
      el.dataset.key=el.classList.contains('clue')?el.dataset.check.slice(6):el.dataset.check;
    }
  }
  // Link a white clue to each counted bomb in the order the hand visits them.
  // Both endpoints are inside adjacent squares, clear of the number and fuse.
  function annotate(stage,s,index){
    const cues=s.watch.cues,source=cues[0][0];
    const tile=k=>stage.querySelector('[data-key="'+k+'"]');
    tile(source).classList.add('film-source');
    const links=cues.slice(0,index+1).filter(c=>c[2]);
    for(const [key] of links)tile(key).classList.add('film-counted');
    if(links.length){
      const xy=i=>[i%board.n+1.5,Math.floor(i/board.n)+1.5];
      const [x,y]=xy(source);
      const lines=links.map(([key])=>{
        const [u,v]=xy(key);
        return 'M'+(x+(u-x)*.29)+' '+(y+(v-y)*.29)+' L'+(u+(x-u)*.3)+' '+(v+(y-v)*.3);
      }).join(' ');
      stage.querySelector('.film-links')?.remove();
      stage.insertAdjacentHTML('beforeend','<svg class="film-links" viewBox="0 0 5 5" aria-hidden="true" stroke-linecap="round">'+
        '<path d="'+lines+'" stroke="#37115f" stroke-width=".114"/><path d="'+lines+'" stroke="#ffda3a" stroke-width=".064"/></svg>');
    }
    if(index===cues.length-1)tile(s.targets[0]).classList.add(s.twice?'film-open':'film-mark');
  }
  function draw(stage,controls,s,answers,passed,between){
    grid(stage,{cells:passed?s.after:between?s.between:s.cells});
    if(passed&&s.won)stage.firstElementChild.classList.add('film-won');
  }
  function practice(){
    // Start just before the last three moves. Allow either safe opening first.
    const state={cells:lessons[4].cells.slice()},field=engine(state);
    const task='Ritrova le due caselle sicure. Aprile con due tocchi rapidi su ciascuna.';
    let before;
    function play([i],twice,repeat){
      if(state.cells[i]===2||board.clues.has(i))return {wrong:'Questa casella è già aperta.'};
      if(repeat)state.cells[i]=before;
      before=state.cells[i];
      const text=field.move(i,!twice);
      if(state.done)return {lost:true,text:'La terza bomba era nell’ultima colonna. La riga con lo 0 esclude il posto più in alto.'};
      if(state.cells[i]===1&&i!==15)return {bad:true,text:'Un tocco mette un segno. Toglilo con un tocco, poi fai due tocchi rapidi per aprire.'};
      if(i===15)return {text:state.cells[i]===1?'Hai segnato la terza bomba. Apri le caselle sicure.':'Hai tolto il segno. Qui c’è la bomba.'};
      return {won:field.won(),text:twice?'Bene! Resta una casella sicura da aprire.':text};
    }
    function hint(){
      const key=[13,7].find(i=>state.cells[i]!==2);
      if(state.cells[key]===1)return {key,text:'Questa casella è sicura. Togli il segno con un tocco.'};
      return {key,twice:true,text:key===13?'L’1 in basso a sinistra ha già la sua bomba sopra. Apri alla sua destra.':'La riga con lo 0 non ha bombe. Apri qui con due tocchi.'};
    }
    return {task,reason:'Hai aperto una bomba. Puoi riprovare senza perdere punti.',play,hint,gestures:true,draw:stage=>grid(stage,state)};
  }
  return {name:'Miccia corta',theme:'worksites',icon:'site-icon',lessons,draw,practice,annotate,
    challenge:'Ripartiamo dalle ultime tre mosse. Ci sono due caselle sicure e una bomba nascosta.',
    finish:'Hai aperto tutti i posti sicuri. Hai vinto!',
    win:'In partita cerca lo 0 sul bordo o una riga con una sola casella lilla.',
    rules:'Un tocco mette o toglie il segno. Due tocchi veloci aprono una casella libera. Se apri una bomba perdi. Un lucchetto indica una bomba certa. Il contatore mostra i segni e il totale.'};
});
