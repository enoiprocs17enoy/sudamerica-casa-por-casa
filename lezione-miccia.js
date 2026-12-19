'use strict';
Impara.register('prato',()=>{
  // The purple totals, revealed numbers and flood from a zero are calculated
  // by the same code as the real game. Only the size is different.
  const board=PartiteLogiche.decode('*#.'+'.#.'+'.#*',false,3);
  const fixed=new Set([0]);
  const start=board.ids.map(i=>fixed.has(i)?1:0);
  const engine=state=>Cantieri.create(board,{fixed},state);
  const firstTap=start.slice();
  engine({cells:firstTap}).move(2,true);
  const opened=start.slice();
  engine({cells:opened}).move(2,false);
  const marked=opened.slice();marked[8]=1;
  const row=['Riga0',0,1,2],column=['Colonna2',2,5,8];
  const lessons=[
    {title:'Evita le bombe',why:'Apri le caselle lilla senza far scoppiare le bombe. La bomba con il lucchetto è già segnata.',
      watch:{path:[0],text:'Segui la mano. Cerca la bomba con il lucchetto.'},
      task:'Tocca la bomba nel cerchio. Qui sei al sicuro.',
      ok:'In partita non puoi spostarla. Il lucchetto ti dice che la bomba è proprio lì.',
      targets:[0],cue:[0],focus:[0],retry:'Cerca la pallina viola con il lucchetto sul fondo giallo.'},
    {title:'Quante in questa riga?',why:'Una riga va da sinistra a destra. Il numero sul bordo viola a sinistra conta le bombe della riga.',
      watch:{path:['Riga0',0,2],text:'Dall’1 sul bordo segui la riga fino al posto libero.'},
      task:'Tocca l’1 sul bordo viola accanto alla bomba.',
      ok:'Una bomba in tutta la riga. È quella col lucchetto. La casella a destra è sicura!',
      targets:['Riga0'],focus:row,trace:row,cue:['Riga0'],retry:'L’1 bianco su fondo viola è a sinistra della bomba.'},
    {title:'Due tocchi per aprire',why:'La bomba è già a sinistra. Puoi aprire la casella a destra senza rischi.',
      watch:{path:[2],taps:2,text:'Il primo tocco mette un segno. Il secondo, subito dopo, apre la casella.'},
      task:'Tocca due volte di fila dentro il cerchio, come un veloce “toc toc”.',
      ok:'È uscito 0. Nessuna bomba lo tocca. Il gioco ha aperto anche il posto sicuro sotto.',
      targets:[2],cue:[2],focus:row,afterFocus:[2,5],twice:true,between:firstTap,after:opened,
      retry:'Resta nella prima riga. Fai due tocchi rapidi sulla casella lilla a destra.'},
    {title:'Guarda dall’alto',why:'Una colonna va dall’alto in basso. Il numero sul bordo viola in cima conta le bombe della colonna.',
      watch:{path:['Colonna2',2,5,8],text:'Dall’1 in alto scendi fino all’unico posto ancora coperto.'},
      task:'Tocca l’1 sul bordo viola sopra lo 0.',
      ok:'Qui c’è una bomba. Le due caselle chiare sono già aperte. La bomba può stare solo in fondo.',
      targets:['Colonna2'],cue:['Colonna2'],focus:column,trace:column,cells:opened,
      retry:'Parti dallo 0 chiaro. Sali di una casella e tocca l’1 viola.'},
    {title:'Un tocco per segnare',why:'In questa colonna rimane un solo posto per la bomba. Con un tocco puoi segnarlo senza aprirlo.',
      watch:{path:[8],taps:1,text:'Un tocco segna la bomba senza aprire la casella.'},
      task:'Tocca una volta la casella lilla in fondo alla colonna.',
      ok:'La bomba senza lucchetto è un tuo appunto. Per toglierlo basta un altro tocco.',
      targets:[8],cue:[8],focus:column,cells:opened,after:marked,
      retry:'In alto c’è l’1 viola. Scendi fino all’ultima casella, poi fai un solo tocco.'},
    {title:'E il 2 al centro?',why:'Un numero su fondo bianco conta solo le bombe che lo toccano, anche agli angoli.',
      watch:{path:[4,0,4,8],text:'Dal 2 al centro segui i due angoli fino alle bombe.'},
      task:'Tocca il 2 al centro per vedere quali bombe conta.',
      ok:'Una in alto a sinistra, una in basso a destra. Entrambe toccano il 2 per un angolo.',
      targets:[4],cue:[4],focus:[0,4,8],cells:marked,neighbors:true,
      retry:'Cerca il 2 su fondo chiaro tra le due bombe.'},
    {title:'Parti dallo zero',why:'Lo 0 a sinistra dice che in tutta la riga non ci sono bombe. Anche la casella lilla è sicura.',
      watch:{path:['Riga1',3],text:'Dallo 0 segui la riga. Anche il posto lilla è sicuro.'},
      task:'Tocca lo 0 sul bordo viola a sinistra.',
      ok:'Puoi aprire la casella accanto allo 0. Nella prova finale cerca anche l’altra casella sicura.',
      targets:['Riga1'],cue:['Riga1'],focus:['Riga1',3,4,5],trace:['Riga1',3,4,5],cells:marked,
      retry:'Cerca lo 0 bianco sul bordo viola, a sinistra della casella lilla.'}
  ];
  function drawGrid(stage,state){
    stage.innerHTML='<div class="meadow-board little-field" style="--n:4">'+Prato.siteCells(board,state,engine(state))+'</div>';
    for(const label of stage.querySelectorAll('span[data-check]')){
      const button=document.createElement('button');
      button.className=label.className;button.textContent=label.textContent;
      button.setAttribute('aria-label',label.getAttribute('aria-label'));
      button.dataset.key=label.classList.contains('clue')?label.dataset.check.slice(6):label.dataset.check;
      label.replaceWith(button);
    }
    const locked=stage.querySelector('[data-cell="0"]');
    locked.classList.add('given');
    locked.setAttribute('aria-label','Bomba certa con lucchetto');
  }
  function draw(stage,controls,s,answers,passed,between){
    drawGrid(stage,{cells:between?s.between:passed&&s.after||s.cells||start});
    if(s.neighbors&&passed)for(const el of stage.querySelectorAll('.occupied'))el.classList.add('tutor-source');
  }
  function practice(){
    const state={cells:marked.slice()},field=engine(state);
    const task='Apri le due caselle lilla. Due tocchi rapidi su ciascuna.';
    let before;
    function play([i],twice,repeat){
      if(typeof i!=='number')return {wrong:'I numeri viola danno i totali. Apri le caselle lilla.'};
      if(i===0)return {wrong:'Il lucchetto indica una bomba certa. Non si può aprire.'};
      if(state.cells[i]===2||board.clues.has(i))return {wrong:'Questa è già aperta. Cerca i posti lilla sotto il lucchetto.'};
      if(repeat)state.cells[i]=before;
      before=state.cells[i];
      const text=field.move(i,!twice);
      if(state.done)return {lost:true,text:'Nell’ultima colonna l’1 viola indica una bomba. Era proprio nell’unico posto coperto.'};
      if(state.cells[i]===1&&i!==8)return {bad:true,text:'Un tocco mette un segno. Toglilo con un tocco, poi fai due tocchi veloci per aprire.'};
      if(i===8)return {text:state.cells[i]===1?'Lascia la bomba segnata. Apri i posti sotto il lucchetto.':'Qui c’è la bomba. Rimettila con un tocco.'};
      return {won:field.won(),text:twice?'Bene, resta solo una casella sicura. Aprila con due tocchi.':text};
    }
    function hint(){
      const key=[3,6].find(i=>state.cells[i]!==2);
      if(state.cells[key]===1)return {key,text:'Qui non serve il segno. Un tocco per toglierlo.'};
      return {key,twice:true,text:'Il lucchetto è la sola bomba della colonna. Apri qui con due tocchi rapidi.'};
    }
    return {task,reason:'La casella rossa nascondeva una bomba. Qui puoi riprovare.',play,hint,gestures:true,draw:stage=>drawGrid(stage,state)};
  }
  return {name:'Miccia corta',theme:'worksites',icon:'site-icon',lessons,draw,practice,
    challenge:'Sopra il lucchetto leggi 1. La colonna ha già la sua bomba. Sotto puoi aprire tutto.',
    finish:'Hai aperto tutti i posti sicuri. Hai vinto! Segnare le bombe da solo non basta.',
    win:'Se vedi uno 0 sul bordo viola, puoi aprire tutta la sua riga o colonna.',
    rules:'Un tocco mette o toglie il segno. Due tocchi veloci aprono una casella libera. Se apri una bomba perdi. Il contatore mostra i segni e il totale. “Spiega una mossa” attiva gli aiuti.'};
});
