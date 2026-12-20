'use strict';
Impara.register('prato',()=>{
  const board=PartiteLogiche.decode('*.#'+'#.*'+'*#.',false,3);
  const fixed=new Set([0,5]);
  const engine=state=>Cantieri.create(board,{fixed},state);
  const mark=(before,key,taps)=>{
    const state={cells:before.cells.slice()};
    engine(state).move(key,taps===1);
    return state;
  };
  const film=Impara.story({cells:board.ids.map(i=>Number(fixed.has(i)))},(state,key,b)=>{
    if(b.taps===2)b.between=mark(state,key,1);
    return mark(state,key,b.taps);
  });
  const col=['Colonna1',1,4,7],left=['Colonna0',0,3,6],row=['Riga2',6,7,8];
  film.scene('Cerca i posti sicuri',0,
    {text:'Apri le caselle sicure. Una *bomba* e perdi!'},
    {text:'Il *lucchetto* indica una bomba certa.',path:[0,5],focus:[0,5]},
    {text:'In alto leggi quante bombe ci sono *sotto*.',path:col,focus:col,box:['Colonna1',7]},
    {text:'Qui c’è *zero*. Apri con *due tocchi*.',
      task:'Fai due tocchi rapidi sulla prima casella sotto lo zero.',key:1,taps:2,focus:col,source:'Colonna1',box:[1]});
  film.scene('Che cosa conta il 2?',1,
    {text:'Sul bianco, il *2* conta le bombe vicine.',
      key:1,source:1,box:[0,5],focus:[0,1,2,3,4,5]},
    {text:'*Una* a sinistra e *una* in diagonale.',path:[0,5],gap:910,source:1,focus:[0,1,5],links:[0,5]});
  film.scene('Apriamo al centro',0,
    {text:'Sotto lo *zero* è sicuro anche il centro.',
      key:4,taps:2,source:'Colonna1',focus:col,box:['Colonna1',7]});
  film.scene('Segna la bomba',2,
    {text:'Qui servono *due bombe*. Una la vedi già.',
      path:['Colonna0',0],focus:left,box:['Colonna0',6]},
    {text:'In mezzo c’è un numero. Resta *solo il fondo*.',
      path:[3,6],focus:left,box:['Colonna0',6]},
    {text:'*Un tocco* segna la bomba. Un altro la toglie.',
      task:'Tocca una volta la casella in basso a sinistra.',key:6,taps:1,box:[6],source:'Colonna0',focus:left});
  film.scene('Guarda da sinistra',0,
    {text:'A sinistra conti le bombe di *tutta la riga*.',
      path:row,focus:row,box:['Riga2',8]},
    {text:'Una sola bomba. L’abbiamo *già segnata*!',
      path:['Riga2',6],focus:row,source:'Riga2'});
  function draw(stage,controls,state){
    stage.innerHTML='<div class="meadow-board lesson-field" style="--n:4">'+Prato.siteCells(board,state,engine(state))+'</div>';
    for(const i of fixed){
      const el=stage.querySelector('[data-cell="'+i+'"]');
      el.classList.add('given');
      el.disabled=true;
      el.setAttribute('aria-label',el.getAttribute('aria-label').replace(', segno',', bomba confermata'));
    }
  }
  function practice(){
    const state={cells:film.end.cells.slice()},field=engine(state);
    const task='Resta un posto sicuro. Fai *due tocchi* per aprirlo.';
    let before;
    function play([i],twice,repeat){
      if(repeat)state.cells[i]=before;
      before=state.cells[i];
      const text=field.move(i,!twice);
      if(state.done)return {lost:true,text:'Il 2 in alto richiede due bombe. Sotto il lucchetto c’era la seconda. Riprova!'};
      if(i===6)return {text:state.cells[6]?'Bomba segnata. Puoi aprire il posto a destra.':'Hai tolto il segno. Per segnare di nuovo tocca qui una volta.'};
      if(state.cells[i]===1)return {bad:true,text:'Hai messo un segno. Toglilo con un tocco, poi fai due tocchi rapidi per aprire.'};
      return {won:field.won(),text:text||task};
    }
    function hint(){
      return state.cells[8]===1?{key:8,text:'Qui non ci sono bombe. Togli il segno con un tocco.'}:
        {key:8,twice:true,text:'La bomba di questa riga è a sinistra. Qui puoi aprire con due tocchi.'};
    }
    return {state,task,play,hint};
  }
  return {name:'Miccia corta',theme:'worksites',icon:'site-icon',scenes:film.scenes,draw,practice,
    tips:['Bordo · tutta la fila','Bianco · bombe vicine','Un tocco per segnare'],
    win:'*Hai vinto!* Hai aperto tutte le caselle sicure.',
    rules:[
      ['Obiettivo','Apri tutte le caselle senza bombe. Se apri una bomba perdi. Non occorre segnare tutte le bombe.'],
      ['Come leggere il bordo','In alto conta le bombe nella colonna sotto il numero. A sinistra conta quelle nella riga alla sua destra. Uno zero rende sicura tutta la fila.'],
      ['Come leggere il bianco','Il numero conta le bombe nelle caselle che lo toccano, anche per un angolo. Se vedi già tutte le bombe richieste, puoi aprire gli altri posti vicini.'],
      ['Un tocco','Metti o togli il segno di una bomba. Solo le bombe con il lucchetto sono già confermate dal gioco.'],
      ['Due tocchi rapidi','Apri una casella. Se è segnata togli prima il segno. Se esce zero si aprono anche i posti vicini sicuri.'],
      ['In partita','Con “Spiega una mossa” ti alleni senza punti, EXP o classifica.']
    ]};
});
