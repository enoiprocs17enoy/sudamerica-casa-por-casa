'use strict';
Impara.register('prato',()=>{
  const board=PartiteLogiche.decode('*.#'+'#.*'+'*#.',false,3);
  const fixed=new Set([0,5]);
  const engine=state=>Cantieri.create(board,{fixed},state);
  const initial=()=>({cells:board.ids.map(i=>Number(fixed.has(i)))});
  const row=r=>['Riga'+r,...board.ids.filter(i=>Math.floor(i/board.n)===r)];
  const column=c=>['Colonna'+c,...board.ids.filter(i=>i%board.n===c)];
  const lessons=[],chapters=[];
  function chapter(name){
    chapters.push({name,start:lessons.length});
  }
  // Build one timeline. Seeking or trying a move restores its exact position.
  const game=initial(),field=engine(game);
  function move(title,focus,cues,key,mark,ok){
    const cells=game.cells.slice(),between=cells.slice();
    if(!mark)engine({cells:between}).move(key,true);
    field.move(key,mark);
    const task=mark?(cells[key]?'Tocca il segno per toglierlo.':'Tocca una volta per mettere un segno.'):
      'Tocca due volte di fila per aprire.';
    lessons.push({title,why:task,task,focus,targets:[key],twice:!mark,ok,
      cells,between,after:game.cells.slice(),won:field.won(),
      hint:cues.at(-1)[1],retry:'Guarda la casella evidenziata. '+task,
      watch:{cues,path:cues.map(c=>c[0]),taps:mark?1:2}});
  }
  function rule(title,focus,cues,ok){
    const cells=game.cells.slice();
    lessons.push({title,focus,ok,example:true,targets:[],cells,after:cells,
      watch:{cues,path:cues.map(c=>c[0]),taps:0}});
  }
  chapter('Gesti');
  move('Un tocco per segnare',[1],[[1,'Proviamo a mettere un segno.']],
    1,true,'È un promemoria. Solo le bombe col lucchetto sono certe.');
  move('Un tocco per togliere',[1],[[1,'Tocchiamo di nuovo il nostro segno.']],
    1,true,'Il segno è sparito. Se apri una bomba, perdi.');
  move('Due tocchi per aprire',column(1),[
    ['Colonna1','Qui sopra c’è 0. Sotto non ci sono bombe.'],
    [1,'Qui è sicuro. Due tocchi rapidi.']
  ],1,false,'È uscito un 2. Cosa conta?');

  chapter('Regole');
  rule('Le bombe vicine',[1,...board.neighbors[1]],[
    [1,'Il 2 conta le bombe che toccano la casella.'],
    [0,'Una a sinistra, lungo il lato.',true],
    [5,'Due! Questa tocca solo un angolo.',true]
  ],'Contano anche le bombe in diagonale.');
  rule('In alto ↓ Colonne',column(1),[
    ['Colonna1','Ogni numero in alto conta le bombe sotto di sé.'],
    [1],[4],[7,'Tutte e tre le caselle formano una colonna.']
  ],'Qui c’è 0. Tutta la colonna è sicura.');
  rule('A sinistra → Righe',row(1),[
    ['Riga1','Ogni numero a sinistra conta le bombe alla sua destra.'],
    [3],[4],[5,'Questa è una riga. Vedi la bomba in fondo?']
  ],'L’1 dice che in questa riga c’è una sola bomba.');

  chapter('Partita');
  move('Apriamo al centro',column(1),[
    ['Colonna1','Ricordi lo 0? Nessuna bomba sotto.'],
    [1],[4,'Al centro possiamo aprire.']
  ],4,false,'Rimangono due caselle lilla.');
  move('La bomba nascosta',column(0),[
    ['Colonna0','In questa colonna ci sono due bombe.'],
    [0,'Una ha il lucchetto.'],
    [3],[6,'Resta un solo posto per la seconda. Segniamola!']
  ],6,true,'Due bombe nella colonna. Ci siamo!');
  move('L’ultima casella',row(2),[
    ['Riga2','In questa riga c’è una sola bomba.'],
    [6,'L’abbiamo appena segnata.'],
    [7],[8,'Qui è sicuro. Apriamo!']
  ],8,false,'Vittoria! Abbiamo aperto tutte le caselle sicure.');

  function grid(stage,state){
    const size=board.n+1;
    stage.innerHTML='<div class="meadow-board lesson-field" style="--n:'+size+'">'+Prato.siteCells(board,state,engine(state))+'</div>';
    for(const i of fixed){
      const el=stage.querySelector('[data-cell="'+i+'"]');
      el.classList.add('given');
      el.disabled=true;
      el.setAttribute('aria-label',el.getAttribute('aria-label').replace(', segno',', bomba confermata'));
    }
    for(const el of stage.querySelectorAll('[data-check]')){
      el.dataset.key=el.classList.contains('clue')?el.dataset.check.slice(6):el.dataset.check;
    }
  }
  function annotate(stage,s,index){
    const cues=s.watch.cues;
    const tile=k=>stage.querySelector('[data-key="'+k+'"]');
    const source=cues[0][0];
    tile(source).classList.add('film-source');
    // Leave a trail along the cells already reached by the hand.
    if(typeof source==='string'){
      const direction=source.startsWith('Colonna')?'film-down':'film-right';
      for(const [key] of cues.slice(1,index+1))tile(key).classList.add(direction);
    }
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
      stage.insertAdjacentHTML('beforeend','<svg class="film-links" viewBox="0 0 4 4" aria-hidden="true" stroke-linecap="round">'+
        '<path d="'+lines+'" stroke="#37115f" stroke-width=".114"/><path d="'+lines+'" stroke="#ffda3a" stroke-width=".064"/></svg>');
    }
    if(!s.example&&index===cues.length-1)tile(s.targets[0]).classList.add(s.twice?'film-open':'film-mark');
  }
  function draw(stage,controls,s,answers,passed,between){
    grid(stage,{cells:passed?s.after:between?s.between:s.cells});
    if(passed&&s.won)stage.firstElementChild.classList.add('film-won');
  }
  function practice(){
    const state=initial(),field=engine(state);
    const task='Apri le tre caselle sicure. Fai due tocchi rapidi su ciascuna.';
    let before;
    function play([i],twice,repeat){
      if(state.cells[i]===2||board.clues.has(i))return {wrong:'Questa casella è già aperta.'};
      if(repeat)state.cells[i]=before;
      before=state.cells[i];
      const text=field.move(i,!twice);
      if(state.done)return {lost:true,text:'Il 2 in alto conta due bombe. Una ha il lucchetto. Questo era l’unico posto per l’altra.'};
      if(state.cells[i]===1&&!board.flowers.includes(i))return {bad:true,text:'Un tocco mette un segno. Toglilo con un tocco, poi fai due tocchi rapidi per aprire.'};
      if(board.flowers.includes(i))return {text:state.cells[i]===1?'Bomba segnata! Ora cerca una casella sicura.':'Hai tolto il segno. Qui c’è una bomba.'};
      const left=safeLeft().length;
      return {won:field.won(),text:twice?(left===1?'Resta una casella sicura da aprire.':'Restano due caselle sicure da aprire.'):text};
    }
    const safeLeft=()=>[1,4,8].filter(i=>state.cells[i]!==2);
    function hint(){
      const key=safeLeft()[0];
      if(state.cells[key]===1)return {key,text:'Questa casella è sicura. Togli il segno con un tocco.'};
      return {key,twice:true,text:key===8?'L’1 in alto a destra conta la bomba col lucchetto. Sotto è sicuro.':'Sotto lo 0 non ci sono bombe. Apri qui con due tocchi.'};
    }
    return {task,reason:'Hai aperto una bomba. Puoi riprovare senza perdere punti.',play,hint,gestures:true,draw:stage=>grid(stage,state)};
  }
  const intro=[
    {...lessons.at(-2),title:'Segna la bomba',why:'In questa colonna ci sono 2 bombe. Ne vedi già una.',task:'Tocca il cerchio una volta.'},
    {...lessons.at(-1),title:'Apri l’ultima casella',done:'Hai aperto tutte le caselle sicure.',why:'In questa riga c’è una sola bomba. L’hai già segnata.',task:'Tocca il cerchio due volte di fila.'}
  ];
  return {name:'Miccia corta',theme:'worksites',icon:'site-icon',chapters,lessons,intro,draw,practice,annotate,
    challenge:'Rigioca la stessa partita. Cerca lo 0 in alto.',
    finish:'Hai aperto tutti i posti sicuri. Hai vinto!',
    win:'Puoi usare quello che hai imparato nella tua partita.',
    rules:[
      ['Come si vince','Apri tutte le caselle senza bombe. Se apri una bomba, perdi. Segnare le bombe è facoltativo.'],
      ['Un tocco','Metti o togli un segno. È un promemoria. Solo una bomba con il lucchetto è già confermata dal gioco.'],
      ['Due tocchi rapidi','Apri una casella lilla. Se è segnata, togli prima il segno con un tocco.'],
      ['Su fondo bianco','Il numero conta le bombe che toccano la casella, anche in diagonale. Se esce 0, il gioco apre anche le caselle sicure vicine.'],
      ['Sul bordo viola','In alto leggi quante bombe ci sono sotto, in tutta la colonna. A sinistra leggi quante ce ne sono a destra, in tutta la riga. Con uno 0 puoi aprire tutta la fila.'],
      ['Quando aprire','Se il 2 tocca già due bombe certe, tutte le altre caselle vicine sono sicure. Se in una riga manca una bomba e resta un solo posto chiuso, la bomba è lì.'],
      ['Contatore e aiuti','Il contatore confronta i segni con il totale delle bombe. “Spiega una mossa” passa la partita in allenamento, senza punti, EXP o classifica. Il tutorial lascia intatta la tua partita.']
    ]};
});
