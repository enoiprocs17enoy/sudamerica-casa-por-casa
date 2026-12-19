'use strict';
Impara.register('prato',()=>{
  const board=PartiteLogiche.decode(['*....','####*','*####','*##*#','#*..*'].join(''),false);
  const fixed=new Set([0]);
  const work={cells:board.ids.map(i=>fixed.has(i)?1:0)};
  const engine=state=>Cantieri.create(board,{fixed},state);
  const field=engine(work),lessons=[];
  function add(title,why,task,ok,targets,focus,effect,other={}){
    const cells=work.cells.slice();
    if(effect)for(const i of targets)field.move(i,effect==='mark');
    lessons.push({title,why,task,ok,targets,focus,cells,effect,...other});
  }
  const row=['Riga0',0,1,2,3,4],col=['Colonna0',0,5,10,15,20];
  add('Evita le bombe',
    'Ogni quadratino è una casella. Per vincere apri tutte quelle senza bomba. Se apri una bomba perdi.',
    'Tocca la bomba con il lucchetto. Qui puoi fare pratica senza rischi.',
    'Il lucchetto indica una bomba certa. In partita è già segnata e non puoi aprirla.',[0],null,null,
    {cue:[0],retry:'Cerca la pallina viola sul fondo giallo in alto a sinistra. Il lucchetto è in un angolo.'});
  add('Leggi una riga',
    'Una riga va da sinistra a destra. Il numero viola a sinistra conta tutte le bombe di quella riga.',
    'Segui la prima riga. Tocca il suo numero viola.',
    'È 1. La bomba con il lucchetto è già quella che cerchi. Le altre quattro caselle sono sicure.',
    ['Riga0'],row,null,{trace:row,hint:'Tocca l’1 viola appena a sinistra del lucchetto.'});
  add('Un tocco mette un segno',
    'Una casella lilla è coperta. Un tocco disegna una bomba per ricordarti di non aprirla.',
    'Facciamo apposta un segno sbagliato. Tocca una volta la casella cerchiata.',
    'Qui manca il lucchetto. Questo è solo il tuo segno. La bomba vera della riga è già a sinistra.',[2],row,'mark',{cue:[2]});
  add('Un tocco lo toglie',
    'La riga vuole una bomba e ora ne hai segnate due. Solo il segno senza lucchetto si può togliere.',
    'Tocca una volta il segno che hai aggiunto.',
    'È tornata lilla. Ora puoi aprirla. Una casella segnata resta protetta finché non togli il segno.',
    [2],row,'mark',{hint:'Tocca la bomba al centro della prima riga.'});
  add('Due tocchi per aprire',
    'Hai già trovato la sola bomba della riga. Apri la casella sicura al centro con due tocchi rapidi.',
    'Tocca due volte di fila la casella cerchiata, senza spostare il dito.',
    'Hai trovato 0. Non ci sono bombe a contatto. Il gioco ha aperto anche le caselle sicure vicine.',
    [2],row,'open',{twice:true,cue:[2],afterFocus:[2,...board.neighbors[2]]});
  add('I numeri chiari',
    'Un numero su fondo chiaro è già aperto. Dice quante bombe ci sono nelle caselle che lo toccano.',
    'Tocca l’1 chiaro cerchiato nella seconda riga.',
    'Guarda le otto caselle intorno all’1. Contano le quattro sui lati e le quattro che toccano solo un angolo.',
    [8],[3,8],null,{cue:[8],afterFocus:[8,...board.neighbors[8]],retry:'Segui il cerchio sotto la prima riga. Cerca il numero sul fondo chiaro.'});
  add('Anche gli angoli',
    'Due caselle in diagonale si toccano solo per un angolo. Intorno all’1 ci sono quattro angoli.',
    'Tocca le quattro caselle agli angoli del quadrato evidenziato.',
    'Anche una bomba in uno di questi angoli conta per l’1. Le caselle più lontane non contano.',
    [2,4,12,14],[8,...board.neighbors[8]],null,
    {center:8,more:'Cerca gli altri angoli.',retry:'Guarda il quadrato attorno all’1. Scegli i suoi angoli, senza toccare i lati.'});
  add('Apri senza indovinare',
    'Vicino all’1 restano due caselle coperte. Quella in alto è sicura perché la prima riga ha già la sua bomba.',
    'Apri l’ultima casella della prima riga con due tocchi veloci.',
    'Hai aperto un altro 1. Accanto all’1 col bordo arancione resta una sola casella coperta.',
    [4],[...row,8,9],'open',{twice:true,center:8,afterFocus:[8,...board.neighbors[8]],hint:'Tocca due volte in alto a destra, sopra la casella ancora coperta.'});
  add('Una sola possibilità',
    'L’1 col bordo arancione vuole una bomba. Sette caselle vicine sono già aperte. La bomba può stare solo nell’ottava.',
    'Metti un segno con un tocco sulla sola vicina coperta.',
    'Esatto. La bomba è a destra dell’1. L’hai capito dal numero, anche se il tuo segno non ha il lucchetto.',
    [9],[8,...board.neighbors[8]],'mark',{center:8,hint:'Tocca una sola volta la casella lilla subito a destra dell’1.'});
  add('Leggi una colonna',
    'Una colonna va dall’alto in basso. Il numero viola in cima conta le bombe di tutta la colonna.',
    'Tocca il numero viola sopra la colonna del lucchetto.',
    'È 3. Una bomba è già fissata. Ne mancano due perché 1 più 2 fa 3.',
    ['Colonna0'],col,null,{trace:col,hint:'Cerca il 3 viola in alto, proprio sopra la bomba con il lucchetto.'});
  add('Due posti, due bombe',
    'Nella prima colonna mancano due bombe. Le caselle chiare sono sicure. Restano solo due caselle coperte.',
    'Metti un segno su ciascuna delle due caselle lilla della colonna.',
    'Tre segni per tre bombe. Per vincere devi ancora aprire tutti i posti sicuri.',
    [10,15],col,'mark',{more:'Continua nella colonna del 3.',hint:'Tocca una volta ciascuna delle due caselle lilla sotto il lucchetto.'});

  function grid(stage,state){
    stage.innerHTML='<div class="meadow-board" style="--n:6">'+Prato.siteCells(board,state,engine(state))+'</div>';
    for(const label of stage.querySelectorAll('span[data-check]')){
      const b=document.createElement('button');
      b.className=label.className;b.textContent=label.textContent;
      b.setAttribute('aria-label',label.getAttribute('aria-label'));
      b.dataset.key=label.classList.contains('clue')?label.dataset.check.slice(6):label.dataset.check;
      label.replaceWith(b);
    }
    const locked=stage.querySelector('[data-cell="0"]');
    locked.classList.add('given');
    locked.setAttribute('aria-label','Bomba certa con lucchetto');
  }
  function draw(stage,controls,s,answers,passed){
    const state={cells:s.cells.slice()};
    if(s.effect)for(const i of answers)engine(state).move(i,s.effect==='mark');
    grid(stage,state);
    if(s.center)stage.querySelector('[data-key="'+s.center+'"]').classList.add('tutor-source');
  }
  function practice(){
    const state={cells:work.cells.slice()},field=engine(state);
    const task='Un tocco mette o toglie un segno. Due tocchi rapidi aprono una casella.';
    let before,reason;
    function play([i],twice,repeat){
      if(typeof i!=='number')return {wrong:'I numeri viola danno i totali della riga o della colonna. Scegli una casella lilla.'};
      if(i===0)return {wrong:'Il lucchetto è un indizio fisso. Lascia la bomba al suo posto.'};
      if(state.cells[i]===2||board.clues.has(i))return {wrong:'È già aperta. Questo numero conta le bombe che la toccano.'};
      if(repeat)state.cells[i]=before;
      before=state.cells[i];
      const text=field.move(i,!twice);
      if(state.done){
        reason='La casella rossa nascondeva una bomba. In partita avresti perso. Qui puoi riprovare.';
        const hints={9:'Nella seconda riga era l’unica coperta.',10:'Il 3 a sinistra in alto richiede entrambe le bombe sotto il lucchetto.',
          15:'Nella prima colonna tutti i posti coperti servono per arrivare a 3.',18:'Questa riga vuole due bombe. Con quella a sinistra ne manca una proprio qui.',
          21:'La seconda colonna vuole una bomba e qui è l’unico posto possibile.',24:'Nell’ultima colonna servono due bombe. Una è in alto e l’altra qui.'};
        return {lost:true,text:hints[i]+' Riprova segnandola con un tocco.'};
      }
      const result=field.progress(state.cells.filter(v=>v===1).length);
      return {won:field.won(),text:result?.detail||text,bad:result&&!result.ok};
    }
    function hint(){
      const missing=[9,10,15].find(i=>!state.cells[i]);
      if(missing!==undefined)return {key:missing,text:missing===9?'La seconda riga vuole una bomba e ha solo una casella coperta. Segnala.':'Nella prima colonna servono tre bombe. Rimetti il segno con un tocco.'};
      const wrong=board.ids.find(i=>state.cells[i]===1&&!board.flowers.includes(i));
      if(wrong!==undefined)return {key:wrong,text:'Qui hai messo un segno su un posto sicuro. Toglilo con un tocco.'};
      const next=[
        [22,'La colonna con lo 0 non contiene bombe. Apri in basso con due tocchi.'],
        [21,'La seconda colonna vuole una bomba. Solo il posto in fondo è coperto. Metti un segno.'],
        [18,'Il 2 viola di questa riga vuole due bombe. Una è a sinistra. Segna il solo posto coperto.'],
        [23,'La colonna ha già la sua bomba. Apri l’ultimo posto con due tocchi.'],
        [24,'Il 2 sopra l’ultima colonna dice che ci sono due bombe. Segna quella in fondo.']
      ];
      const [key,text]=next.find(([i])=>!state.cells[i])||[];
      return {key,text,twice:!board.flowers.includes(key)};
    }
    return {task,get reason(){return reason;},play,hint,gestures:true,draw:stage=>grid(stage,state)};
  }
  return {name:'Miccia corta',theme:'worksites',icon:'site-icon',lessons,draw,practice,
    explain(s,i){
      if(i===0)return 'La bomba con il lucchetto è fissa. Lasciala al suo posto.';
      if(s.center&&i===s.center)return 'Parti dal numero con il bordo arancione. Cerca fra le caselle che lo toccano.';
      if(s.effect&&typeof i==='string')return 'Il bordo viola mostra i totali. Scegli una casella dentro la griglia.';
      if(s.twice&&board.flowers.includes(i))return 'Qui c’è una bomba. Cerca un posto nella prima riga, dove la bomba è già segnata.';
      if(s.effect&&(s.cells[i]===2||board.clues.has(i)))return 'Questa casella è chiara. È già aperta. Cerca una casella coperta.';
    },
    challenge:'Apri tutti i posti sicuri. Parti dallo 0 viola. Significa che in quella colonna non ci sono bombe.',
    finish:'Hai aperto tutte le caselle sicure lasciando le bombe coperte. È così che si vince!',
    win:'In partita, “Spiega una mossa” ti aiuta ma disattiva i premi. Qui puoi provare gratis.',
    rules:'Il contatore mostra quanti segni hai messo e quante bombe ci sono. Se apri una bomba perdi subito. “Spiega una mossa” attiva gli aiuti.'};
});
