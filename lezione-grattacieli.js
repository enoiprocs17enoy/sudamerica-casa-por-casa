'use strict';
Impara.register('grattacieli',()=>{
  const answer=[2,1,3, 3,2,1, 1,3,2];
  const given=[2,0,3, 0,2,0, 1,0,0];
  const edges=Grattacieli.board(3,[],given).lines.flatMap(line=>{
    const houses=line.map(i=>answer[i]);
    return [Grattacieli.count(houses),Grattacieli.count(houses.reverse())];
  });
  const town={...Grattacieli.board(3,edges,given),answer};
  const lessons=[],chapters=[],cells=given.slice();
  function chapter(name){
    chapters.push({name,start:lessons.length});
  }
  // Snapshot one city so replay, chapter jumps and practice start on the same lots.
  function scene(title,edge,cues,ok,options={}){
    const {lot,turn,pressAt}=options;
    const before=cells.slice(),targets=[];
    if(lot!==undefined){
      cells[lot]=answer[lot];
      targets.push(lot,'piano'+answer[lot]);
    }else if(turn!==undefined&&pressAt===undefined)targets.push('vista'+turn);
    const example=!targets.length;
    const watch={cues,path:cues.map(c=>c[0]),pressAt,taps:example?0:1};
    const checkView=lot!==undefined&&chapters.length===3&&town.road(edge).every(i=>cells[i]);
    const task=lot!==undefined?'Tocca il terreno vuoto evidenziato.':'Tocca il 3 sopra la colonna di mezzo.';
    lessons.push({title,edge,...options,ok,targets,watch,example,checkView,preview:true,
      before,after:cells.slice(),won:!cells.includes(0),
      why:options.why||task,task,hint:task,
      next:lot!==undefined?cues.at(-1)[1]:undefined});
  }
  function build(title,edge,lot,cues,ok,why){
    scene(title,edge,cues,ok,{lot,pressAt:cues.length-2,why});
  }

  chapter('Gesti');
  build('Terreno e piani',0,1,[
    [0,'Il 2 sulla casa significa 2 piani.'],
    [2,'Qui sono 3. In mezzo manca l’1.'],
    [1,'Tocca il terreno vuoto.'],
    ['piano1','Vedi il +? Premi 1 per costruire un piano.']
  ],'Ecco la tua casa! Quelle col lucchetto sono fisse.','Scegli il terreno e poi i piani della casa.');
  scene('Scegli da dove guardare',0,[
    ['vista8','Tocca il 3 in alto.']
  ],'La colonna si illumina. Guardi dall’alto in basso.',{turn:8});

  chapter('Regole');
  scene('Colonne e righe',8,[
    [1,'In ogni colonna usa 1, 2 e 3 una volta sola.'],
    [4],[7,'Ci sono 1 e 2. Manca il 3.'],
    ['vista0','Guardiamo da sinistra.'],
    [0,'Anche in ogni riga usa 1, 2 e 3 una volta sola.'],
    [1],[2]
  ],'L’ordine può cambiare. Qui hai 2, 1 e 3.',{turn:0,pressAt:3});
  scene('Da sinistra →',0,[
    ['vista0','Sul bordo leggi quante case vedi.'],
    [0,'Vedi la prima casa, da 2 piani.'],
    [1,'Il 2 nasconde la casa da 1.'],
    [2,'La casa da 3 supera il 2. La vedi!']
  ],'Due occhi aperti, due case visibili. Ecco il 2.',{sight:0});
  scene('Da destra ←',0,[
    ['vista1','Ora guarda da destra.'],
    [2,'Il 3 è davanti a tutte.'],
    [1,'Copre la casa da 1…'],
    [0,'…e anche quella da 2.']
  ],'Vedi una sola casa. Per questo a destra c’è 1.',{turn:1,pressAt:0,sight:1});

  chapter('Partita');
  build('Una sola casa visibile',2,3,[
    ['vista2','Da qui devi vedere una sola casa.'],
    [3,'La prima deve coprire le altre.'],
    ['piano3','Serve la più alta. Premi 3.']
  ],'La casa da 3 copre tutta la riga.','Da sinistra si vede una sola casa. Metti la più alta davanti.');
  build('Completa la riga',2,5,[
    [3,'In questa riga hai già il 3 e il 2.'],
    [4],[5,'Tocca il terreno libero.'],
    ['piano1','Manca solo 1. Premi 1.']
  ],'Ora la riga è completa. Da sinistra vedi solo la prima casa.','Nella riga ci sono già 3 e 2. Quale numero manca?');
  build('Tre tetti in vista',8,7,[
    ['vista8','Dall’alto devi vederle tutte e tre.'],
    [1,'Prima 1 piano, poi 2.'],
    [4],[7,'L’ultimo tetto deve superare il 2.'],
    ['piano3','Premi 3 per farlo spuntare.']
  ],'1, 2, 3. Dall’alto vedi tutti e tre i tetti.','Per vedere tutte le case, ogni tetto deve superare il precedente.');
  build('L’ultima casa',4,8,[
    [6,'Hai già 1 e 3.'],
    [7],[8,'Tocca l’ultimo terreno.'],
    ['piano2','In questa riga manca il 2. Premi 2.']
  ],'Vittoria! Tutte le altezze e le visuali sono giuste.','Nell’ultima riga ci sono 1 e 3. Completa la città.');

  function grid(stage,controls,view){
    stage.innerHTML='<div class="meadow-board sky-map little-town" style="--n:3">'+
      Viale.map(town,{given,...view})+'</div>';
    controls.innerHTML=Viale.keys(3,view.pick===undefined);
  }
  function eyes(stage,edge,values,count){
    const road=town.road(edge).slice(0,count);
    Grattacieli.visible(road.map(i=>values[i])).forEach((visible,j)=>{
      const el=stage.querySelector('[data-cell="'+road[j]+'"]');
      if(el.querySelector('.tutor-eye'))return;
      el.classList.add(visible?'tutor-visible':'tutor-hidden');
      el.setAttribute('aria-label',el.getAttribute('aria-label')+(visible?', visibile':', nascosta'));
      el.insertAdjacentHTML('beforeend','<span aria-hidden="true" class="tutor-eye"><svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4"><path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3" fill="white"/>'+
        (visible?'':'<path d="M3 2L21 22"/>')+'</svg></span>');
    });
  }
  function draw(stage,controls,s,answers,passed){
    const edge=s.turn!==undefined&&(passed||answers.has('vista'+s.turn))?s.turn:s.edge;
    const pick=!passed&&answers.has(s.lot)?s.lot:undefined;
    grid(stage,controls,{cells:passed?s.after:s.before,edge,pick,last:passed?s.lot:undefined});
    for(const el of stage.querySelectorAll('.sky-lot:not(.in-view),.sky-edge:not(.watching)')){
      el.classList.add('tutor-muted');
    }
    if(!passed&&s.turn!==undefined)stage.querySelector('[data-edge="'+s.turn+'"]').classList.remove('tutor-muted');
    if(passed&&s.checkView)eyes(stage,edge,s.after,town.n);
    if(passed&&s.won)stage.firstElementChild.classList.add('film-won');
  }
  function annotate(stage,s,index){
    const grid=stage.firstElementChild;
    const edge=Number(grid.querySelector('.sky-edge.watching').dataset.edge);
    if(s.sight!==undefined&&s.sight===edge)eyes(stage,edge,s.before,index);
    if(s.turn!==undefined&&s.turn!==edge&&index>=(s.watch.pressAt??0)){
      grid.querySelector('[data-edge="'+s.turn+'"]').classList.add('sky-next');
    }
    if(s.lot!==undefined&&!grid.querySelector('.chosen,.rising')&&index>=s.watch.pressAt){
      grid.querySelector('[data-cell="'+s.lot+'"]').classList.add('sky-next');
    }
    const road=town.road(edge);
    const start=edge===s.turn?s.watch.pressAt:0;
    for(const key of s.watch.path.slice(start,index+1)){
      if(!road.includes(key))continue;
      const el=grid.querySelector('[data-cell="'+key+'"]');
      el.classList.add('sky-traced');
      if(s.example)el.classList.add(edge>=6?'film-down':edge%2?'film-left':'film-right');
    }
  }
  function practice(){
    const cells=given.slice();
    const task='Tocca un terreno vuoto e poi il numero di piani.';
    let edge=0,pick,last;
    function draw(stage,controls){
      grid(stage,controls,{cells,edge,pick,last});
      if(!cells.includes(0))stage.firstElementChild.classList.add('film-won');
    }
    function play([key]){
      last=undefined;
      if(typeof key==='number'){
        if(given[key])return {wrong:'Il lucchetto indica una casa fissa. Scegli un terreno vuoto.'};
        if(cells[key])return {wrong:'Hai già completato questa casa. Scegli un terreno vuoto.'};
        pick=key;
        if(!town.road(edge).includes(key))edge=lessons.find(s=>s.lot===key).edge;
        return {text:'Il + indica dove costruirai. Scegli i piani con i tasti.'};
      }
      if(key.startsWith('vista')){
        edge=Number(key.slice(5));pick=undefined;
        const n=town.edges[edge];
        return {text:'Da qui devi vedere '+(n===1?'una casa sola.':n+' case.')+' Scegli un terreno libero.'};
      }
      if(pick===undefined)return {wrong:task};
      const h=Number(key.slice(5));
      if(h!==answer[pick]){
        const duplicate=town.lines.findIndex(line=>line.includes(pick)&&line.some(i=>cells[i]===h));
        if(duplicate>=0)return {wrong:'Hai già un '+h+' nella stessa '+(duplicate<town.n?'riga':'colonna')+'. Prova un altro numero.'};
        return {wrong:'Ricontrolla quante case devi vedere dal bordo.'};
      }
      cells[pick]=h;last=pick;pick=undefined;
      return {won:!cells.includes(0),text:'Giusto! Scegli un altro terreno vuoto.'};
    }
    function hint(){
      if(pick===undefined)return {key:cells.indexOf(0),text:'Tocca il terreno indicato dalla mano.'};
      const clue={
        1:'In questa riga ci sono 2 e 3. Manca l’1.',
        3:'Da sinistra si vede una sola casa. Metti il 3 davanti a tutte.',
        5:'Nella riga hai già 2 e nella colonna hai 3. Qui va l’1.',
        7:'Dall’alto si vedono tutte e tre le case. Dopo 1 e 2 serve il 3.',
        8:'Nella riga hai già 1 e nella colonna hai 3. Qui serve il 2.'
      };
      return {key:'piano'+answer[pick],text:clue[pick]};
    }
    return {task,draw,play,hint};
  }
  const intro=[
    {...lessons.at(-2),title:'Costruisci una casa',why:'Nella colonna gialla ci sono 1 e 2. Manca il 3.',
      task:'Tocca il terreno nel cerchio.',next:'Tocca il 3 per fare tre piani.'},
    {...lessons.at(-1),title:'Completa la riga',done:'Ogni riga e ogni colonna ha 1, 2 e 3.',why:'Ora hai 1 e 3. Manca il 2.',
      task:'Tocca l’ultimo terreno libero.',next:'Tocca il 2 per fare due piani.'}
  ];
  return {name:'Grattacieli',theme:'towers',icon:'tower-icon',chapters,lessons,intro,draw,practice,annotate,
    explain(s,key){
      if(s.turn!==undefined)return s.task;
      if(typeof key==='number')return s.before[key]?'Qui c’è già una casa. Tocca il posto evidenziato.':s.task;
      return key.startsWith('piano')?s.next:'Questo è un punto di vista. Per costruire tocca il terreno.';
    },
    challenge:'Rigioca la stessa città. Completa le cinque case mancanti.',
    finish:'Hai completato la città! Nella prima partita userai anche il 4.',
    win:'In partita gli errori restano nascosti. Puoi cambiare le tue case.',
    rules:[
      ['Come si vince','Riempi i terreni vuoti. Ogni riga e ogni colonna deve avere tutte le altezze una volta sola. Controlla anche i numeri sul bordo.'],
      ['Come costruire','Tocca il terreno e poi un numero. Il + indica il terreno scelto. Il numero sulla casa dice quanti piani ha. Le case con il lucchetto sono fisse.'],
      ['Righe e colonne','Leggi le righe da sinistra o da destra e le colonne dall’alto o dal basso. Qui usi 1, 2 e 3. Nella prima partita usi anche il 4.'],
      ['La vista dal bordo','Tocca una freccia. Immagina di essere lì e guarda nella direzione indicata. Il numero sulla freccia conta le case che riesci a vedere. Se manca, da quel lato puoi vederne quante vuoi.'],
      ['Quali case vedi?','Vedi sempre la prima. Poi conta una casa solo se supera tutte quelle davanti. Con 2, 1, 3 vedi il 2 e il 3. Dall’altro lato vedi solo il 3. L’occhio barrato nel tutorial indica una casa nascosta.'],
      ['Due indizi utili','Se sul bordo leggi 1, davanti deve esserci la casa più alta. Se devi vederle tutte, mettile dalla più bassa alla più alta.'],
      ['Correzioni e appunti','Tocca una tua casa e cambia numero, oppure usa la gomma. Con Matita annoti più possibilità. Toccala ancora per costruire. Le frecce sotto i numeri annullano e ripetono le mosse.'],
      ['Quando giochi per i punti','Qui puoi provare liberamente. In partita gli errori restano nascosti e ogni altezza sbagliata costa 10 punti, fino a un minimo di 10. Aiuto e Controlla attivano l’allenamento senza premi. Il tutorial lascia intatta la tua partita.']
    ]};
});
