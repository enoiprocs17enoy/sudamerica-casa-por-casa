'use strict';
Impara.register('grattacieli',()=>{
  const answer=[2,1,3, 3,2,1, 1,3,2];
  const given=[2,1,3, 0,2,1, 1,0,0];
  const edges=Grattacieli.board(3,[],given).lines.flatMap(line=>{
    const houses=line.map(i=>answer[i]);
    return [Grattacieli.count(houses),Grattacieli.count(houses.reverse())];
  });
  const town={...Grattacieli.board(3,edges,given),answer};
  const built=given.slice();built[3]=3;
  const lessons=[
    {title:'Guarda i tetti',why:'Ogni casa ha un numero al centro. Dice quanti piani ha. Più è grande, più la casa è alta.',
      watch:{path:[1,0,2],text:'Segui la mano dalla casa più bassa alla più alta.'},
      task:'Tocca la casa più alta delle tre.',
      ok:'Tre piani! Vedi le tre file di finestre? La casa da 3 è la più alta.',
      targets:[2],strip:true,heights:true,hint:'Guarda il tetto che arriva più in alto, a destra.'},
    {title:'Parti da sinistra',why:'Immagina di stare sul punto interrogativo. Guarda le case da sinistra verso destra.',
      watch:{path:['vista0',0,1],text:'Dal punto interrogativo guarda prima il 2, poi l’1.'},
      task:'Tocca la prima casa che incontri.',
      ok:'Vedi la casa da 2 piani. Quella da 1 è dietro, nascosta. Per questo ha l’occhio barrato.',
      targets:[0],strip:true,show:2,trace:['vista0',0,1,2],hint:'Tocca la casa accanto al punto interrogativo giallo.'},
    {title:'Quale tetto spunta?',why:'La casa da 2 piani copre quella da 1. Per vedere un altro tetto deve essere più alto del 2.',
      watch:{path:[0,2,'vista0'],text:'Il tetto da 3 supera quello da 2. Conta anche questa casa.'},
      task:'Tocca la seconda casa che riesci a vedere.',
      ok:'Vedi il 2 e il 3. Due occhi aperti, due case visibili. Per questo sul bordo compare 2.',
      targets:[2],strip:true,seen:2,show:3,reveal:true,hint:'Il tetto da 3 piani supera quello da 2. Tocca il 3.'},
    {title:'Cambia lato',why:'Il numero sul bordo conta le case che vedi da quel lato. Ora parti da destra.',
      watch:{path:['vista1'],taps:1,text:'Un tocco sull’1 a destra cambia il punto di vista.'},
      task:'Tocca l’1 sul bordo destro.',
      ok:'Da destra vedi solo la casa da 3. È davanti a tutte e copre i due tetti più bassi.',
      targets:['vista1'],cue:['vista1'],strip:true,seen:3,reveal:true,turn:true,
      retry:'Cerca l’1 fuori dalle case, a destra del tetto più alto.'},
    {title:'Dove costruire?',why:'Riempi i posti vuoti. In ogni riga, da sinistra a destra, usa 1, 2 e 3 una volta sola.',
      watch:{path:[3],taps:1,text:'Un tocco sul posto vuoto sceglie dove costruire.'},
      task:'Tocca il solo posto vuoto della riga gialla.',
      ok:'Il + indica dove costruirai. Il lucchetto sulle altre case indica che sono fisse.',
      targets:[3],focus:[3,4,5,'vista2'],cue:[3],hint:'Nella riga di mezzo, tocca il posto subito a sinistra della casa da 2.'},
    {title:'Quale numero manca?',why:'Nella riga gialla ci sono già 2 e 1. Devi usare ogni numero una volta sola.',
      watch:{path:[3,'piano3'],taps:1,text:'Dal + scendi ai tasti. Un tocco sul 3 costruisce la casa.'},
      task:'Scegli il numero mancante con i tasti sotto la città.',
      ok:'Mancava 3. Anche il bordo è giusto. Da sinistra vedi solo il 3, che copre il 2 e l’1.',
      targets:['piano3'],focus:[3,4,5,'vista2'],keys:true,hint:'Hai già 1 e 2. Premi 3 sotto la griglia.'},
    {title:'Guarda in colonna',why:'Una colonna va dall’alto in basso. Anche qui i numeri 1, 2 e 3 vanno usati una volta sola.',
      watch:{path:['vista8'],taps:1,text:'Un tocco sul 3 in alto evidenzia la colonna di mezzo.'},
      task:'Tocca il 3 in cima alla colonna di mezzo.',
      ok:'Il 3 sul bordo dice che devi vedere tutte le case. Dall’alto le altezze devono salire.',
      targets:['vista8'],cue:['vista8'],focus:[1,4,7,'vista8'],column:true,hint:'Tocca il 3 sul bordo in alto, sopra la casa da 1.'}
  ];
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
    const cells=s.column||s.keys&&passed?built:given;
    const edge=s.strip?Number(!!s.turn&&passed):s.column&&passed?8:2;
    const pick=s.keys&&!passed||!s.strip&&!s.keys&&!s.column&&passed?3:undefined;
    stage.innerHTML='<div class="meadow-board sky-map little-town" style="--n:3">'+Viale.map(town,{
      cells,edge,pick,given,last:s.keys&&passed?3:undefined
    })+'</div>';
    if(s.strip){
      const grid=stage.firstElementChild;
      grid.classList.add('one-street');
      for(const el of [...grid.children]){
        if(!(Number(el.dataset.edge)<2||Number(el.dataset.cell)<3))el.remove();
      }
      if(!s.heights){
        const direction=document.createElement('span');
        direction.className='street-direction';
        direction.textContent=edge?'← Vista da destra':'Vista da sinistra →';
        stage.append(direction);
      }
      if(!s.reveal||!s.turn&&!passed){
        const clue=grid.querySelector('[data-edge="0"]');
        clue.querySelector('b').textContent='?';clue.setAttribute('aria-label','Guarda da sinistra');
      }
    }
    if(s.keys)controls.innerHTML=Viale.keys(3);
    const count=passed?s.show||s.seen:s.seen;
    if(count)eyes(stage,edge,count,cells);
    if(passed&&s.keys)eyes(stage,edge,3,cells);
    if(s.strip)for(const lot of stage.querySelectorAll('.sky-lot')){
      const h=cells[lot.dataset.cell];
      const caption=lot.classList.contains('tutor-visible')?'Visibile':lot.classList.contains('tutor-hidden')?'Nascosta':h===1?'1 piano':h+' piani';
      lot.insertAdjacentHTML('beforeend','<span aria-hidden="true" class="street-label">'+caption+'</span>');
    }
  }
  function practice(){
    const cells=built.slice();
    const task='Tocca un posto vuoto e poi il numero che manca.';
    let pick,edge=8;
    function draw(stage,controls){
      stage.innerHTML='<div class="meadow-board sky-map little-town" style="--n:3">'+
        Viale.map(town,{cells,edge,pick,given})+'</div>';
      if(cells.includes(0))controls.innerHTML=Viale.keys(3,pick===undefined);
    }
    function play([key]){
      if(typeof key==='number'){
        if(given[key])return {wrong:'Il lucchetto indica una casa fissa. Tocca un posto vuoto in basso.'};
        if(cells[key])return {wrong:'Questa casa è giusta. Tocca un posto vuoto in basso.'};
        pick=key;
        edge=6+2*(key%3);
        return {text:'Sopra hai '+cells[key-6]+' e '+cells[key-3]+'. Quale numero manca? Premi il suo tasto.'};
      }
      if(key.startsWith('vista')){
        edge=Number(key.slice(5));pick=undefined;
        return {text:'Hai cambiato lato. Ora tocca un posto vuoto in basso.'};
      }
      const h=Number(key.slice(5));
      if(pick===undefined)return {wrong:task};
      if(h!==answer[pick])return {wrong:'Il '+h+' c’è già nella colonna. Scegli il numero che manca fra 1, 2 e 3.'};
      cells[pick]=h;pick=undefined;
      return {won:!cells.includes(0),text:'Bene! Tocca l’ultimo posto vuoto e scegli i piani.'};
    }
    function hint(){
      if(pick===undefined)return {key:cells.indexOf(0),text:'Tocca questo posto libero. Poi guarda i due numeri sopra.'};
      return {key:'piano'+answer[pick],text:'Nella colonna manca il '+answer[pick]+'. Premi il tasto indicato.'};
    }
    return {task,draw,play,hint};
  }
  return {name:'Grattacieli',theme:'towers',icon:'tower-icon',lessons,draw,practice,
    explain(s,key){
      if(s.keys)return typeof key==='number'||key.startsWith('vista')?'Il posto è già scelto. Usa i tasti sotto la griglia.':'Quel numero c’è già. Guarda i due tetti accanto al +.';
      if(s.seen===2&&key===1)return 'Il tetto da 1 piano rimane nascosto dietro il 2. Cerca un tetto più alto.';
      if(s.strip&&typeof key==='string'&&!s.turn)return 'Hai toccato il bordo. Ora scegli una delle case.';
    },
    challenge:'Completa le due case in basso. Guarda i numeri sopra ogni posto vuoto.',
    finish:'Hai finito! Nella prima partita avrai quattro altezze al posto di tre. Anche lì ogni numero si usa una sola volta per fila.',
    win:'In partita puoi sbagliare senza avvisi. Tocca una tua casa e cambia numero per correggerla.',
    rules:'La freccia mostra dove guardare. Se manca il numero sul bordo, da quel lato non hai vincoli. Con Matita annoti più numeri. Toccala ancora per costruire. La gomma cancella, ↶ annulla e ↷ ripete. Ogni altezza errata costa 10 punti, fino a un minimo di 10. Aiuto e Controlla attivano l’allenamento.'};
});
