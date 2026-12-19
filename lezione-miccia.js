'use strict';
Impara.register('prato',()=>{
  const board=PartiteLogiche.decode('#.*'+'.##'+'*##',false,3);
  const example=PartiteLogiche.decode('*##'+'.#.'+'##*',false,3);
  const engine=(state,layout=board)=>Cantieri.create(layout,{fixed:new Set()},state);
  const empty=()=>board.ids.map(()=>0);
  const row=r=>['Riga'+r,...board.ids.filter(i=>Math.floor(i/board.n)===r)];
  const column=c=>['Colonna'+c,...board.ids.filter(i=>i%board.n===c)];
  const lessons=[],chapters=[];
  function chapter(name){
    chapters.push({name,start:lessons.length});
  }
  // Both the isolated tile and the short match use real moves. A double
  // tap briefly shows the mark before opening the original unmarked tile.
  function move(state,title,focus,cues,key,mark,ok){
    const cells=state.cells.slice(),between=cells.slice();
    if(!mark)engine({cells:between}).move(key,true);
    const field=engine(state);
    field.move(key,mark);
    const gesture=state===sample;
    const task=mark?(cells[key]?'Tocca il segno per toglierlo.':'Tocca una volta per segnare la bomba.'):
      'Tocca due volte di fila per aprire.';
    lessons.push({title,why:task,task,focus,targets:[key],twice:!mark,ok,gesture,
      cells,between,after:state.cells.slice(),won:field.won(),
      hint:cues.at(-1)[1],retry:'Guarda la casella evidenziata. '+task,
      watch:{cues,path:cues.map(c=>c[0]),taps:mark?1:2}});
  }
  chapter('Gesti');
  const sample={cells:empty()};
  move(sample,'Un tocco per segnare',[1],[[1,'Pensi che ci sia una bomba?']],
    1,true,'Hai messo un segno. La casella resta chiusa.');
  move(sample,'Un tocco per togliere',[1],[[1,'Hai cambiato idea? Tocca il segno.']],
    1,true,'Il segno è sparito. Ora puoi aprire.');
  move(sample,'Due tocchi per aprire',[1],[[1,'Due tocchi rapidi nello stesso punto.']],
    1,false,'È uscito un numero. La casella era sicura!');

  chapter('Regole');
  const marked=example.ids.map(i=>Number(example.flowers.includes(i)));
  function rule(title,focus,cues,ok){
    lessons.push({title,focus,ok,example:true,targets:[],cells:marked,after:marked,
      watch:{cues,path:cues.map(c=>c[0]),taps:0}});
  }
  rule('I numeri sul bordo',null,[
    ['Riga0','A sinistra si contano le bombe della riga.'],
    [0,'Qui ce n’è una.'],
    ['Colonna2','In alto si contano quelle della colonna.'],
    [8,'Anche qui ce n’è una.']
  ],'Se sul bordo leggi 0, tutta la fila è sicura.');
  rule('I numeri dentro la griglia',[4,...example.neighbors[4]],[
    [4,'Il 2 sul bianco conta due bombe vicine.'],
    [0,'Una qui, in alto a sinistra.',true],
    [8,'E una qui. Conta anche la diagonale.',true]
  ],'Apri tutte le caselle sicure. Se apri una bomba perdi.');

  chapter('Partita');
  const game={cells:empty()};
  move(game,'Partiamo dallo zero',column(1),[
    ['Colonna1','Zero bombe in questa colonna.'],
    [1,'Possiamo aprire qui.']
  ],1,false,'Una casella sicura è aperta.');
  move(game,'La prima bomba',row(0),[
    ['Riga0','Una bomba in questa riga.'],
    [2,'Resta un solo posto lilla. Segniamolo.']
  ],2,true,'Prima bomba segnata!');
  move(game,'La seconda bomba',row(2),[
    ['Riga2','Anche qui serve una bomba.'],
    [6,'Può stare solo a sinistra.']
  ],6,true,'Due bombe segnate. Resta una casella.');
  move(game,'L’ultima casella',[4,...board.neighbors[4]],[
    [4,'Il 2 al centro conta due bombe.'],
    [2,'Ecco la prima.',true],
    [6,'E la seconda.',true],
    [3,'Non può essercene una terza. Apriamo!']
  ],3,false,'Vittoria! Abbiamo aperto tutti i posti sicuri.');

  function grid(stage,state,layout=board){
    const size=layout.n+1;
    stage.innerHTML='<div class="meadow-board lesson-field" style="--n:'+size+'">'+Prato.siteCells(layout,state,engine(state,layout))+'</div>';
    for(const el of stage.querySelectorAll('[data-check]')){
      el.dataset.key=el.classList.contains('clue')?el.dataset.check.slice(6):el.dataset.check;
    }
  }
  function annotate(stage,s,index){
    if(s.gesture)return;
    const cues=s.watch.cues;
    const tile=k=>stage.querySelector('[data-key="'+k+'"]');
    const border=s.example&&typeof cues[0][0]==='string';
    const source=border&&index>=2?'Colonna2':cues[0][0];
    if(border){
      const focus=source==='Riga0'?row(0):column(2);
      for(const el of stage.querySelectorAll('[data-key]')){
        el.classList.remove('film-source');
        el.classList.toggle('tutor-muted',!focus.some(k=>String(k)===el.dataset.key));
      }
    }
    tile(source).classList.add('film-source');
    // Keep each link visible while the hand counts the next bomb.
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
    grid(stage,{cells:passed?s.after:between?s.between:s.cells},s.example?example:board);
    if(s.gesture){
      const box=stage.firstElementChild;
      const tile=box.querySelector('[data-cell="1"],[data-key="1"]');
      box.replaceChildren(tile);
      box.classList.add('gesture-tile');
    }
    if(passed&&s.won)stage.firstElementChild.classList.add('film-won');
  }
  function practice(){
    const state={cells:empty()},field=engine(state);
    const task='Apri le due caselle sicure con due tocchi rapidi su ciascuna.';
    let before;
    function play([i],twice,repeat){
      if(state.cells[i]===2||board.clues.has(i))return {wrong:'Questa casella è già aperta.'};
      if(repeat)state.cells[i]=before;
      before=state.cells[i];
      const text=field.move(i,!twice);
      if(state.done)return {lost:true,text:i===2?'L’1 a destra in alto indica una bomba nella colonna. Qui era l’unico posto possibile.':
        'L’1 a sinistra indica una bomba nell’ultima riga. Era l’unico posto coperto.'};
      if(state.cells[i]===1&&!board.flowers.includes(i))return {bad:true,text:'Un tocco mette un segno. Toglilo con un tocco, poi fai due tocchi rapidi per aprire.'};
      if(board.flowers.includes(i))return {text:state.cells[i]===1?'Bomba segnata! Ora cerca una casella sicura.':'Hai tolto il segno. Qui c’è una bomba.'};
      return {won:field.won(),text:twice?'Bene! Resta una casella sicura da aprire.':text};
    }
    function hint(){
      const key=[1,3].find(i=>state.cells[i]!==2);
      if(state.cells[key]===1)return {key,text:'Questa casella è sicura. Togli il segno con un tocco.'};
      return {key,twice:true,text:key===1?'Sotto lo 0 non ci sono bombe. Apri qui con due tocchi.':'La riga con lo 0 non ha bombe. Apri qui con due tocchi.'};
    }
    return {task,reason:'Hai aperto una bomba. Puoi riprovare senza perdere punti.',play,hint,gestures:true,draw:stage=>grid(stage,state)};
  }
  return {name:'Miccia corta',theme:'worksites',icon:'site-icon',chapters,lessons,draw,practice,annotate,
    challenge:'Rigioca la stessa partita. Sul bordo cerca gli zeri.',
    finish:'Hai aperto tutti i posti sicuri. Hai vinto!',
    win:'Puoi usare quello che hai imparato nella tua partita.',
    rules:[
      ['Come si vince','Apri tutte le caselle senza bombe. Se apri una bomba, perdi. Segnare le bombe è facoltativo.'],
      ['Un tocco','Metti o togli un segno. È un promemoria. Solo una bomba con il lucchetto è già confermata dal gioco.'],
      ['Due tocchi rapidi','Apri una casella lilla. Se è segnata, togli prima il segno con un tocco.'],
      ['Sul bordo viola','Il numero a sinistra conta le bombe in tutta la riga. Quello in alto conta le bombe sotto di lui, in tutta la colonna. Con uno 0 puoi aprire tutta la fila.'],
      ['Su fondo bianco','Il numero conta le bombe che toccano la casella, anche in diagonale. Se esce 0, il gioco apre anche le caselle sicure vicine.'],
      ['Quando aprire','Se il 2 tocca già due bombe certe, tutte le altre caselle vicine sono sicure. Se in una riga manca una bomba e resta un solo posto chiuso, la bomba è lì.'],
      ['Contatore e aiuti','Il contatore confronta i segni con il totale delle bombe. “Spiega una mossa” passa la partita in allenamento, senza punti, EXP o classifica. Il tutorial lascia intatta la tua partita.']
    ]};
});
