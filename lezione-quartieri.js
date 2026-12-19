'use strict';
Impara.register('quartieri',()=>{
  const b=PartiteLogiche.decode(['Aabbc','aaBbc','aaddC','dDdee','ddeEe'].join(''),true);
  const lessons=[],base=b.ids.map(i=>i===0?1:0);
  const row=i=>Math.floor(i/5),col=i=>i%5;
  const near=(i,j)=>Math.max(Math.abs(row(i)-row(j)),Math.abs(col(i)-col(j)))===1;
  function add(title,why,task,ok,targets,focus,effect,more={}){
    lessons.push({title,why,task,ok,targets,focus,effect,cells:base.slice(),...more});
    if(effect||more.erase)for(const i of targets)base[i]=effect;
  }
  const top=[0,1,2,3,4],left=[0,5,10,15,20],yellow=[0,1,5,6,10,11];
  add('Trova cinque case',
    'Ogni quadratino è un terreno. Trova un posto per una casa in ogni colore. La prima casa ha il bordo dorato.',
    'Tocca la casa già costruita.',
    'La casa dorata è un indizio. Non si sposta. Conta già come una delle cinque case.',[0],null,0,{cue:[0]});
  add('Una casa per riga',
    'Una riga è una fila da sinistra a destra. Dove c’è già una casa, nessun altro terreno della fila può averne una.',
    'Tocca una volta il terreno accanto alla casa, sulla destra.',
    'È comparsa una ×. Significa “qui non può esserci una casa”. È solo un appunto.',[1],top,2,
    {cue:[1],trace:top,hint:'Sulla prima riga, tocca il terreno giallo subito a destra della casa.'});
  add('Correggi una ×',
    'Puoi togliere una × senza perdere punti. Proviamo a cancellare quella appena messa.',
    'Tocca ancora la stessa ×.',
    'Il terreno è di nuovo vuoto. Potrai rimettere la × insieme alle altre.',[1],top,0,
    {cue:[1],erase:true});
  add('Più × con un dito',
    'Tieni il dito sul primo posto vuoto e fallo scorrere fino all’ultimo. Poi sollevalo. Puoi anche toccarli uno per volta.',
    'Segna tutti i terreni vuoti della prima riga.',
    'La riga è completa. Se inizi a scorrere da una × puoi cancellarne più di una.',[1,2,3,4],top,2,
    {drag:true,trace:top,more:'Resta sulla prima riga.',hint:'Parti dal posto dopo la casa. Scorri verso destra fino al bordo.'});
  add('Una casa per colonna',
    'Una colonna è una fila dall’alto in basso. Nella prima colonna c’è già la casa dorata.',
    'Metti le × su tutti i posti sotto la casa.',
    'Bene. Ora la casa è l’unica sia nella sua riga sia nella sua colonna.',[5,10,15,20],left,2,
    {drag:true,trace:left,more:'Continua verso il basso.',hint:'Scorri dal terreno sotto la casa fino al bordo in basso.'});
  add('Vietato toccarsi',
    'Le case non possono toccarsi né con un lato né con un angolo. Due posti che si toccano per un angolo sono in diagonale.',
    'Metti una × nell’unico terreno vuoto che tocca la casa dorata per un angolo.',
    'Hai escluso il terreno in basso a destra della casa. Le case devono restare separate anche se i colori sono diversi.',
    [6],[0,1,5,6],2,{hint:'Guarda il quadratino libero che tocca la punta in basso a destra della casa.'});
  add('Una casa per colore',
    'I terreni con lo stesso colore e la stessa lettera formano un quartiere. La casa dorata è nel quartiere giallo A.',
    'Metti la × sull’ultimo terreno libero con la lettera A.',
    'Anche se è lontano dalla casa, è sempre nel suo quartiere. In A la casa c’è già.',
    [11],yellow,2,{hint:'Segui il giallo verso il basso. Cerca la A senza ×.'});
  add('Due posti possibili',
    'Nel quartiere azzurro B manca una casa. I posti in alto hanno già la ×. Ne restano due, uno di fianco all’altro.',
    'Tocca entrambi i posti liberi di B. Per ora stiamo solo contando.',
    'Ora immaginiamo la casa prima in un posto, poi nell’altro. Nessuna delle due prove cambia la partita.',
    [7,8],[2,3,7,8],0,{more:'Trova l’altro terreno azzurro libero.',hint:'Tocca i due terreni azzurri della seconda riga.'});
  add('La riga è sicura',
    'Qualunque posto di B tu scelga, la casa andrà nella seconda riga. In quella riga non potrà esserci un’altra casa.',
    'Segna con una × il solo posto rosa libero nella stessa riga.',
    'Anche senza sapere dove sarà la casa di B, sai già che il terreno rosa a destra è escluso.',
    [9],[5,6,7,8,9],2,{hint:'Segui la seconda riga fino all’ultimo terreno a destra.'});
  // Calculate ALL exclusions of each imaginary house. Only new exclusions
  // shared by both are kept when the example is removed.
  const excluded=spot=>b.ids.filter(i=>!base[i]&&i!==spot&&b.conflict(i,spot));
  const first=excluded(7),second=excluded(8),both=first.filter(i=>second.includes(i));
  add('Prima prova',
    'I numeri 1 e 2 indicano i posti possibili in B. Proviamo la casa sul numero 1. Le × viola sono solo di prova.',
    'Tocca il posto 1 per vedere tutte le × che causerebbe.',
    'Le × viola mostrano i posti esclusi da questa casa. Guarda soprattutto le due × cerchiate appena sotto B.',
    [7],[7,8],0,{preview:true,spots:true,show:7,afterFocus:[7,...first],hint:'Tocca il primo dei due posti azzurri, quello a sinistra.'});
  add('Sposta la casa',
    'La casa sul posto 1 è immaginaria. Spostala sul 2 e osserva le × che cambiano e quelle che restano.',
    'Tocca il posto 2 per provare l’altra possibilità.',
    'Alcune × si sono spostate. Le due cerchiate restano perché in entrambi i casi toccherebbero la casa di B.',
    [8],[7,...first],0,{preview:true,spots:true,from:7,show:8,afterFocus:[8,...second],hint:'Tocca il secondo posto azzurro, a destra della casa di prova.'});
  add('Tieni solo le × certe',
    'Via la casa di prova. I due posti cerchiati toccano sia il posto 1 sia il 2, di lato o con un angolo.',
    'Tocca una volta ciascuno dei due terreni cerchiati per mettere le × vere.',
    'Hai fatto una mossa sicura senza indovinare. Le due × valgono con entrambe le possibili case di B.',
    both,[7,8,...both],2,{cue:both,keepSpots:true,drag:true,more:'Segna anche l’altro posto sotto B.'});
  add('Costruisci la casa',
    'Nella terza riga tutti i posti hanno la × tranne uno. Una casa deve esserci. Quel posto è sicuro.',
    'Tocca due volte rapidamente lo stesso terreno libero della terza riga.',
    'La casa è nel quartiere rosa C. In partita una casa sbagliata costa 10 punti. Puoi continuare. Le × sono gratuite.',
    [14],[10,11,12,13,14],1,{twice:true,hint:'Tocca due volte di fila l’ultimo terreno della terza riga, a destra.'});
  add('Risolvi il dubbio',
    'La nuova casa rosa tocca un solo posto libero del quartiere azzurro, con un angolo. Una casa lì sarebbe troppo vicina.',
    'Segna con una × il posto azzurro che tocca la casa rosa.',
    'In B resta un solo posto libero. Ora puoi finire la città senza scegliere a caso.',
    [8],[7,8,9,13,14],2,{hint:'Dal tetto della casa rosa guarda in alto a sinistra. Tocca una volta il posto azzurro più vicino.'});
  function grid(stage,cells){
    stage.innerHTML='<div class="meadow-board" style="--n:5">'+Quartieri.cells(b,{cells})+'</div>';
    for(const el of stage.querySelectorAll('button')){
      el.disabled=false;
      if(el.dataset.cell==='0')el.classList.add('given');
    }
  }
  function draw(stage,controls,s,answers,passed){
    const cells=s.cells.slice();
    if(s.effect||s.erase)for(const i of answers)cells[i]=s.effect;
    grid(stage,cells);
    const tile=i=>stage.querySelector('[data-cell="'+i+'"]');
    if(s.keepSpots)for(const i of [7,8])tile(i).querySelector('.mark').innerHTML='<b class="tutor-spot">'+(i-6)+'</b>';
    if(!s.spots)return;
    const here=passed?s.show:s.from;
    for(const i of [7,8]){
      const el=tile(i);
      el.querySelector('.mark').innerHTML='<b class="tutor-spot">'+(i-6)+'</b>';
      el.setAttribute('aria-label','Posto di prova '+(i-6));
    }
    if(!here)return;
    tile(here).querySelector('.mark').innerHTML='<span class="villa"></span>';
    tile(here).classList.add('tutor-ghost');
    for(const i of here===7?first:second){
      const el=tile(i);
      if(![7,8].includes(i))el.querySelector('.mark').textContent='×';
      else el.querySelector('.mark').insertAdjacentHTML('beforeend','<em>×</em>');
      el.classList.add('tutor-possible');
      if(both.includes(i))el.classList.add('tutor-cue');
      el.setAttribute('aria-label',([7,8].includes(i)?'Posto '+(i-6)+', ':'')+'croce di prova');
    }
  }
  function practice(){
    const cells=base.slice();
    const task='Un tocco mette o toglie una ×. Due tocchi rapidi costruiscono una casa.';
    function reason(i){
      const houses=b.ids.filter(j=>cells[j]===1);
      if(houses.some(j=>near(i,j)))return 'Qui toccherebbe un’altra casa di lato o con un angolo.';
      if(houses.some(j=>row(i)===row(j)))return 'Nella stessa riga c’è già una casa.';
      if(houses.some(j=>col(i)===col(j)))return 'Nella stessa colonna c’è già una casa.';
      if(houses.some(j=>b.zones[i]===b.zones[j]))return 'Quel colore ha già una casa.';
      return i===17?'La casa in B dovrà stare nella stessa colonna. Prima completa B.':
        'Prima completa B. La sua casa esclude tutti gli altri posti della sua colonna.';
    }
    function play(keys,twice){
      const [i]=keys;
      if(cells[i]===1&&keys.length===1)return {wrong:'La casa è già al suo posto. Cerca un terreno senza casa.'};
      if(twice){
        if(!b.flowers.includes(i)){cells[i]=2;return {text:reason(i)+' Qui rimane una ×.',bad:true};}
        cells[i]=1;
        return {won:b.flowers.every(j=>cells[j]===1),text:'Casa giusta! Controlla la sua riga, la colonna e il colore.'};
      }
      const value=cells[i]===2?0:2;
      for(const k of keys)if(cells[k]!==1)cells[k]=value;
      return {text:value?'× aggiunta. Per costruire fai due tocchi veloci sullo stesso posto.':'× tolta. Ora il posto è libero.'};
    }
    function hint(){
      const key=b.flowers.find(i=>cells[i]===2);
      if(key!==undefined)return {key,text:'Questa × copre un posto che servirà. Toglila con un tocco.'};
      const i=b.flowers.find(j=>cells[j]!==1);
      return {key:i,twice:true,text:i===7?'In B è rimasto solo questo terreno. Due tocchi per la casa.':
        i===16?'Nella quarta riga la casa di B esclude il centro. La casa rosa esclude gli ultimi due. Tocca due volte qui.':
        'Questa è l’unica colonna senza casa. Tocca due volte il terreno nell’ultima riga.'};
    }
    return {draw:stage=>grid(stage,cells),task,play,hint,gestures:true};
  }
  // Leave two open plots in the last row, one directly below a house.
  const almost=b.ids.map(i=>i===21||i===23?0:b.flowers.includes(i)?1:2);
  const intro=[
    {title:'Metti una ×',why:'Le case non possono toccarsi. Qui ce n’è già una sopra.',
      task:'Tocca il cerchio una volta.',cells:almost,targets:[21],focus:[16,21],effect:2},
    {title:'Metti l’ultima casa',done:'Ogni colore ha una casa. Nessuna casa tocca le altre.',why:'In questa riga è rimasto un solo posto libero.',
      task:'Tocca il cerchio due volte di fila.',cells:almost.map((v,i)=>i===21?2:v),targets:[23],focus:[20,21,22,23,24],twice:true,effect:1}
  ];
  return {name:'Quartieri',theme:'districts',icon:'villa',lessons,intro,draw,practice,
    explain(s,i){
      if(s.cells[i]===1)return 'Questa casa è già al suo posto. Guarda i terreni intorno e riprova.';
      if(s.cells[i]===2&&!s.erase)return 'Qui c’è già una ×. Cerca un terreno ancora libero.';
      if(s.drag&&s.trace)return s.trace[1]===1?'Riparti dalla prima riga. Segui i posti accanto alla casa.':'Riparti dalla prima colonna. Segui i posti sotto la casa.';
      if(s.keepSpots)return 'Questa casella non è tra le due che toccano entrambi i posti. Cerca i cerchi.';
    },
    challenge:'Trova le tre case mancanti. Parti dal quartiere B. Una casa per riga, colonna e colore, senza contatti.',
    finish:'Cinque case separate. Ogni riga, colonna e quartiere ha una casa. Per vincere non servono tutte le ×.',
    win:'Se in partita la regola chiede due case per gruppo, mettine due in ogni riga, colonna e colore. Tienile sempre separate.',
    rules:'Le × sono gratuite. Ogni casa sbagliata toglie 10 punti, fino a un minimo di 10. “Spiega una mossa” attiva gli aiuti.'};
});
