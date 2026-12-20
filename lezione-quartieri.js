'use strict';
Impara.register('quartieri',()=>{
  // The pink singleton forces yellow, then blue. The final three houses
  // follow from public constraints alone, including the last two rows.
  const town=PartiteLogiche.decode(['aaCbb','Aabbb','ddbBe','dDdee','dddeE'].join(''),true);
  const {ids,n,flowers,zones,conflict}=town;
  const place=(state,i,b)=>{
    const cells=state.cells.slice();
    cells[i]=b.taps===2?1:2;
    return {cells};
  };
  const film=Impara.story({cells:ids.map(()=>0)},place);
  const top=[0,1,2,3,4],column=[2,7,12,17,22],pink=[1,2,3,6,7,8],yellow=[0,1,5,6];
  film.scene('Una casa per colore',0,
    {text:'Ogni colore è un quartiere. In ciascuno va *una sola casa*.'},
    {text:'Guarda il *rosa*. C’è un solo quadratino. La sua casa può stare solo qui.',key:2,focus:[2],box:[2]},
    {text:'Con *due tocchi veloci* sul rosa costruisci la prima casa.',key:2,taps:2,box:[2],focus:[2]});
  film.scene('Lascia un po’ di spazio',1,
    {text:'Le case *non si toccano*, neanche per un angolo. Guarda i cinque posti vicini.',key:2,focus:pink,box:[1,8]},
    {text:'*Un tocco* mette una ×. Vuol dire che qui non può esserci una casa.',key:1,taps:1,focus:pink,box:[1,8]},
    {text:'Segniamo anche gli altri quattro. Puoi *trascinare il dito* da un posto all’altro.',
      task:'Metti le quattro × attorno alla casa. Tocca o trascina il dito.',path:[6,7,8,3],taps:1,focus:pink,box:[1,8]});
  film.scene('Una sola casa in orizzontale',2,
    {text:'Questa fila si chiama *riga*. Ha già la casa rosa. Escludiamo i due posti alle estremità.',
      task:'Metti una × a sinistra e una a destra della prima riga.',path:[0,4],gap:650,taps:1,box:[0,4],focus:top,source:2});
  film.scene('Una sola casa in verticale',2,
    {text:'Questa fila dall’alto in basso è una *colonna*. Anche qui la casa c’è già.',key:2,box:[2,22],focus:column},
    {text:'Mettiamo le × nei *tre posti vuoti* sotto la casa.',path:[12,17,22],taps:1,box:[2,22],focus:column,source:2});
  film.scene('Dove va la casa gialla?',0,
    {text:'Guarda il *giallo*. Tre quadratini hanno la ×. Ne resta libero uno solo!',focus:yellow,box:[0,6],path:[0,1,6,5]},
    {text:'Hai trovato il posto giusto. *Due tocchi* e la seconda casa è pronta.',key:5,taps:2,focus:yellow,box:[5]});
  film.scene('Prima di continuare',1,
    {text:'Sotto la casa gialla ci sono due vicini liberi. *Anche in diagonale* serve spazio.',path:[10,11],taps:1,focus:[5,6,10,11],box:[5,11]},
    {text:'Completiamo la sua *colonna*. In questa fila verticale c’è già la casa gialla.',path:[15,20],taps:1,box:[0,20],focus:[0,5,10,15,20]},
    {text:'E anche la sua *riga*. Mettiamo la × nell’ultimo posto a destra.',key:9,taps:1,box:[5,9],focus:[5,6,7,8,9]},
    {text:'Ora tocca a te! Mancano *tre case*. Inizia dal quartiere azzurro.',focus:ids.filter(i=>zones[i]===1)});
  function draw(stage,controls,state){
    stage.innerHTML='<div class="meadow-board" style="--n:5">'+Quartieri.cells(town,state)+'</div>';
    const count=state.cells.filter(v=>v===1).length;
    stage.closest('.tutor-page').querySelector('.tutor-path b').dataset.count=count+' / 5';
  }
  function partial(b,keys){return keys.reduce((state,i)=>place(state,i,b),b.before);}
  function practice(){
    const state={cells:film.end.cells.slice()},cells=state.cells;
    const task='Trova le *tre case* rimaste. Un tocco per la ×, due per la casa.';
    const near=(a,b)=>Math.max(Math.abs(a%n-b%n),Math.abs(Math.floor(a/n)-Math.floor(b/n)))===1;
    const houses=()=>ids.filter(i=>cells[i]===1);
    function reason(i){
      const built=houses();
      if(built.some(j=>near(i,j)))return 'Qui toccheresti una casa, di lato o per un angolo.';
      if(built.some(j=>Math.floor(i/n)===Math.floor(j/n)))return 'C’è già una casa in questa riga.';
      if(built.some(j=>i%n===j%n))return 'C’è già una casa in questa colonna.';
      if(built.some(j=>zones[i]===zones[j]))return 'Questo colore ha già una casa.';
      if(!cells[13])return 'Prima cerca l’unico posto azzurro. La sua casa escluderà altri posti.';
      return 'Guarda la quarta riga. L’unico posto libero per la casa è verde.';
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
      const key=flowers.find(i=>!cells[i]);
      return {key,twice:true,text:key===13?'Solo qui l’azzurro è libero. Fai due tocchi.':
        key===16?'La quarta riga ha un solo posto libero. Fai due tocchi qui.':'Qui manca la casa viola. Fai due tocchi.'};
    }
    return {state,task,play,hint};
  }
  return {name:'Quartieri',theme:'districts',icon:'villa',size:n,scenes:film.scenes,draw,practice,partial,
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
