'use strict';
Impara.register('quartieri',()=>{
  // The pink singleton forces yellow, then blue. The final three houses
  // follow from public constraints alone, including the last two rows.
  const town=PartiteLogiche.decode(['aaCbb','Aabbb','ddbBb','dDdee','ddddE'].join(''),true);
  const {ids,n,flowers,zones,conflict}=town;
  const place=(state,i,b)=>{
    const cells=state.cells.slice();
    cells[i]=b.taps===2?1:2;
    return {cells};
  };
  const film=Impara.story({cells:ids.map(()=>0)},place);
  const top=[0,1,2,3,4],column=[2,7,12,17,22],pink=[1,2,3,6,7,8],yellow=[0,1,5,6];
  film.scene('Una casa per colore',0,
    {text:'Ogni colore ha *una sola casa*.'},
    {text:'Vedi il *rosa*? C’è un solo posto.',key:2,focus:[2],box:[2]},
    {text:'*Due tocchi* e la casa è qui!',key:2,taps:2,box:[2],focus:[2]});
  film.scene('Le case non si toccano',1,
    {text:'Neanche per un *angolo*. Guarda i vicini.',key:2,focus:pink,box:[1,8]},
    {text:'Qui niente case. *Un tocco* mette una ×.',key:1,taps:1,focus:pink,box:[1,8]},
    {text:'*Trascina* per escludere anche gli altri.',
      task:'Metti le quattro × attorno alla casa. Tocca o trascina il dito.',path:[6,7,8,3],drag:true,taps:1,focus:pink,box:[1,8]});
  film.scene('Una casa per riga',2,
    {text:'Questa *riga* ha già la casa rosa. Via gli altri due posti!',
      task:'Metti una × a sinistra e una a destra della prima riga.',path:[0,4],gap:750,taps:1,box:[0,4],focus:top,source:2});
  film.scene('Una casa per colonna',2,
    {text:'Lo stesso vale *in verticale*.',key:2,box:[2,22],focus:column},
    {text:'Escludiamo il resto della *colonna*.',path:[12,17,22],drag:true,taps:1,box:[2,22],focus:column,source:2});
  film.scene('Dove va la casa gialla?',0,
    {text:'Guarda il *giallo*. Tre croci e un solo posto libero!',focus:yellow,box:[0,6],path:[0,1,6,5]},
    {text:'*Due tocchi*. Ecco la seconda casa!',key:5,taps:2,focus:yellow,box:[5]});
  film.scene('Facciamolo insieme',1,
    {text:'Via i *vicini*, anche in diagonale.',path:[10,11],drag:true,taps:1,focus:[5,6,10,11],box:[5,11]},
    {text:'Via i posti nella sua *colonna*…',path:[15,20],drag:true,taps:1,box:[0,20],focus:[0,5,10,15,20]},
    {text:'…e l’ultimo nella sua *riga*.',key:9,taps:1,box:[5,9],focus:[5,6,7,8,9]});
  // The only two free blue plots are above the same two neighbours.
  // Show both alternatives without writing a temporary house to the film.
  film.scene('Quali × restano?',1,
    {text:'Due posti azzurri. *Sposta la casa* e guarda le ×.',path:[13,14],trace:true,above:true,travel:440,gap:1300,hold:1120},
    {text:'La casa tocca sempre i *due posti sotto*. Segna le ×.',path:[18,19],taps:1,gap:650,common:true,box:[18,19]});
  let showTrial;
  function draw(stage,controls,state,b){
    stage.innerHTML='<div class="meadow-board" style="--n:5">'+Quartieri.cells(town,state)+'</div>';
    const grid=stage.firstElementChild;
    if(b?.trace)showTrial=Quartieri.overlay(grid,Quartieri.comparison(town,state.cells,b.path));
    if(b?.common)for(const i of b.path){
      if(!state.cells[i])grid.children[i].classList.add('deduced','trial-cross');
    }
    updateCount(stage,state);
  }
  // Keep the board and its highlights mounted while the finger is moving.
  function onContact(stage,b,i){
    if(b.trace){showTrial(i);return;}
    const key=b.path[i],state=b.frames[i];
    const plot=stage.querySelector('[data-cell="'+key+'"]');
    plot.outerHTML=Quartieri.cells({...town,ids:[key]},state);
    stage.querySelector('[data-cell="'+key+'"]').dataset.key=key;
    if(state.cells[key]===1)updateCount(stage,state);
  }
  function updateCount(stage,state){
    const count=state.cells.filter(v=>v===1).length;
    stage.closest('.tutor-page').querySelector('.tutor-path b').dataset.count=count+' / 5';
  }
  function partial(b,keys){return keys.reduce((state,i)=>place(state,i,b),b.before);}
  function practice(){
    const state={cells:film.end.cells.slice()},cells=state.cells;
    const task='Mancano *tre case*. Parti dalla riga con un solo posto libero.';
    const near=(a,b)=>Math.max(Math.abs(a%n-b%n),Math.abs(Math.floor(a/n)-Math.floor(b/n)))===1;
    const houses=()=>ids.filter(i=>cells[i]===1);
    function reason(i){
      const built=houses();
      if(built.some(j=>near(i,j)))return 'Qui toccheresti una casa, di lato o per un angolo.';
      if(built.some(j=>Math.floor(i/n)===Math.floor(j/n)))return 'C’è già una casa in questa riga.';
      if(built.some(j=>i%n===j%n))return 'C’è già una casa in questa colonna.';
      if(built.some(j=>zones[i]===zones[j]))return 'Questo colore ha già una casa.';
      if(!cells[16])return 'Guarda la quarta riga. L’unico posto libero per la casa è verde.';
      return 'Guarda il viola. Solo un posto può avere la casa.';
    }
    function play(keys,twice){
      const i=keys.find(k=>cells[k]!==1);
      if(i===undefined)return {wrong:'La casa è già qui. Cerca un posto senza casa.'};
      if(twice){
        if(!flowers.includes(i)){cells[i]=2;return {bad:true,text:reason(i)};}
        cells[i]=1;
        return {won:flowers.every(j=>cells[j]===1),text:houses().length===4?
          'Ne manca *una*. Cerca la riga e la colonna ancora senza casa.':'Giusto! Segna i posti vicini alla nuova casa, anche in diagonale.'};
      }
      const v=cells[i]===2?0:2;
      for(const k of keys)if(cells[k]!==1)cells[k]=v;
      return {text:v?'Hai messo la ×. *Tocca di nuovo* per toglierla.':'Hai tolto la ×. *Due tocchi veloci* costruiscono la casa.'};
    }
    function hint(){
      const mark=flowers.find(i=>cells[i]===2);
      if(mark!==undefined)return {key:mark,text:'Questa × copre un posto che servirà. Toglila con un tocco.'};
      const next=ids.find(i=>!cells[i]&&houses().some(j=>conflict(i,j)));
      if(next!==undefined)return {key:next,text:reason(next)+' Metti una ×.'};
      const key=[16,24,13].find(i=>!cells[i]);
      return {key,twice:true,text:key===16?'La quarta riga ha un solo posto libero. Fai due tocchi qui.':
        key===24?'Qui manca la casa viola. Fai due tocchi.':'Solo qui l’azzurro è libero. Fai due tocchi.'};
    }
    return {state,task,play,hint};
  }
  return {name:'Quartieri',theme:'districts',icon:'villa',size:n,scenes:film.scenes,draw,practice,partial,onContact,
    tips:['Una casa per colore','Le case non si toccano','Una per riga e colonna'],
    win:'*Cinque case!* Ogni colore ha la sua e nessuna tocca le altre.',
    rules:[
      ['Un colore, un quartiere','Metti una casa per colore. Le lettere aiutano a distinguere i colori.'],
      ['Lascia spazio','Due case non possono toccarsi, nemmeno per un angolo. Una casa al centro esclude gli otto posti intorno.'],
      ['Righe e colonne','In ogni fila orizzontale e in ogni fila verticale metti una sola casa. Se la partita ne chiede due, usane due anche in ogni quartiere.'],
      ['Un tocco o due','Un tocco mette o cancella una ×. Trascina il dito per segnarne di più. Due tocchi rapidi costruiscono la casa. Da tastiera usa Invio per costruire.'],
      ['In partita','Non serve riempire ogni spazio di ×. Le × sono gratuite. Ogni casa sbagliata costa 10 punti. Con gli aiuti ti alleni senza premi.']
    ]};
});
