'use strict';
Impara.register('grattacieli',()=>{
  const answer=[2,1,3, 3,2,1, 1,3,2];
  const given=[2,0,3, 0,2,0, 1,0,0];
  const edges=Grattacieli.board(3,[],given).lines.flatMap(line=>{
    const houses=line.map(i=>answer[i]);
    return [Grattacieli.count(houses),Grattacieli.count(houses.reverse())];
  });
  const town=Grattacieli.board(3,edges,given);
  function put(state,key){
    const cells=state.cells.slice(),edge=state.edge;
    if(typeof key==='number')return {cells,edge,pick:key};
    if(key.startsWith('vista'))return {cells,edge:Number(key.slice(5))};
    cells[state.pick]=Number(key.slice(5));
    return {cells,edge,last:state.pick};
  }
  const film=Impara.story({cells:given.slice(),edge:0},put);
  const top=[0,1,2],mid=[3,4,5],col=[1,4,7];
  film.scene('Conta i piani',0,
    {text:'Il numero sulla casa dice *quanti piani* ha. Qui vedi una casa da 2 e una da 3.',path:[0,2],gap:950,focus:top,box:[0,2]},
    {text:'Ogni riga deve avere *1, 2 e 3*, una volta sola. Quale numero manca?',key:1,box:[0,2],focus:top},
    {text:'Manca *1*. Prima tocca il terreno vuoto in mezzo.',key:1,taps:1,focus:top},
    {text:'Ora tocca *1* sulla tastiera. Ecco la casa da un piano!',key:'piano1',taps:1,focus:top});
  film.scene('Guarda da sinistra',1,
    {text:'Il *2 sulla freccia* conta le case che vedi. Immagina di stare qui, sulla sinistra.',key:'vista0',focus:['vista0',...top]},
    {text:'Vedi la casa da *2 piani*. Quella da 1 è più bassa e resta nascosta dietro.',path:[0,1],gap:1150,eyes:2,focus:['vista0',...top]},
    {text:'Il *3* supera il 2. Vedi anche il suo tetto. In tutto sono *due case*.',key:2,eyes:3,focus:['vista0',...top]});
  film.scene('Cambia lato',1,
    {text:'Tocca la *freccia a destra*. Ora la prima casa è quella da 3 piani.',key:'vista1',taps:1,focus:['vista1',...top]},
    {text:'La casa più alta copre le altre due. Vedi *un solo tetto*. Ecco perché qui c’è 1.',
      path:[2,1,0],eyes:3,focus:['vista1',...top]});
  film.scene('La più alta davanti',1,
    {text:'Tocca la freccia con *1* a sinistra della seconda riga.',key:'vista2',taps:1,focus:['vista2',...mid]},
    {text:'Per vedere una sola casa, la più alta deve stare *davanti*. Tocca il primo terreno.',key:3,taps:1,focus:['vista2',...mid]},
    {text:'Tocca *3*. La casa più alta può nascondere sia il 2 sia l’1.',key:'piano3',taps:1,focus:['vista2',...mid]},
    {text:'Nella riga ora hai 3 e 2. Tocca *il terreno a destra*.',key:5,taps:1,focus:mid,box:[3,5]},
    {text:'Manca *1*. Toccalo per completare la riga.',key:'piano1',taps:1,focus:mid});
  film.scene('Prova in verticale',2,
    {text:'Tocca il *3 in alto*. Guarda la colonna di mezzo dall’alto in basso.',key:'vista8',taps:1,focus:['vista8',...col]},
    {text:'Anche in colonna usi *1, 2 e 3* una volta sola. Hai già 1 e 2. Quale manca?',
      path:[1,4,7],focus:['vista8',...col],box:[1,7]});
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
  function draw(stage,controls,state,b){
    stage.innerHTML='<div class="meadow-board sky-map little-town" style="--n:3">'+Viale.map(town,{given,...state})+'</div>';
    controls.innerHTML=Viale.keys(3,state.pick===undefined);
    if(b?.eyes)eyes(stage,state.edge,state.cells,b.eyes);
  }
  function practice(){
    const state={...film.end,cells:film.end.cells.slice()};
    const task='Completa le *ultime due case*. Tocca un terreno, poi il numero di piani.';
    function play([key]){
      if(typeof key==='number'){
        if(state.cells[key])return {wrong:'Questa casa è già al suo posto. Tocca un terreno libero.'};
        state.pick=key;state.edge=key===7?8:4;state.last=undefined;
        return {text:key===7?'Nella colonna hai già *1 e 2*. Quanti piani scegli?':'Controlla i numeri nella riga e nella colonna. Quale altezza manca?'};
      }
      if(key.startsWith('vista')){
        state.edge=Number(key.slice(5));state.pick=undefined;
        const n=town.edges[state.edge];
        return {text:'Da qui devi vedere '+(n===1?'una casa sola.':n+' case.')+' Scegli un terreno libero.'};
      }
      if(state.pick===undefined)return {wrong:task};
      const h=Number(key.slice(5));
      if(h!==answer[state.pick]){
        const line=town.lines.findIndex(row=>row.includes(state.pick)&&row.some(i=>state.cells[i]===h));
        return {wrong:line>=0?'C’è già un '+h+' nella stessa '+(line<3?'riga':'colonna')+'. Prova un altro numero.':'Riconta i tetti visibili dalla freccia.'};
      }
      state.cells[state.pick]=h;state.last=state.pick;state.pick=undefined;
      return {won:!state.cells.includes(0),text:'Giusto! Ora tocca l’ultimo terreno libero.'};
    }
    function hint(){
      if(state.pick===undefined)return {key:state.cells.indexOf(0),text:'Tocca questo terreno. Poi scegli quanti piani costruire.'};
      return state.pick===7?{key:'piano3',text:'Dopo 1 e 2, per vedere tre case serve il 3.'}:
        {key:'piano2',text:'Nella colonna ci sono 3 e 1. Manca il 2.'};
    }
    return {state,task,play,hint};
  }
  return {name:'Grattacieli',theme:'towers',icon:'tower-icon',scenes:film.scenes,draw,practice,
    tips:['Numero sulla casa · piani','Freccia · case visibili','Mai due altezze uguali in fila'],
    win:'*Città completata!* Ogni riga e colonna contiene 1, 2 e 3. In partita usi anche il 4.',
    rules:[
      ['Costruisci','Tocca un terreno e scegli il numero di piani. Il + indica il terreno selezionato. Le case con il lucchetto sono fisse.'],
      ['Una volta sola','Usa ogni altezza una sola volta in ogni riga e in ogni colonna. In una griglia da quattro, usa 1, 2, 3 e 4.'],
      ['Le frecce','Guarda nella direzione della freccia. Il numero sul bordo dice quante case devi vedere. Se manca, da quel lato puoi vederne quante vuoi.'],
      ['Conta i tetti','Vedi sempre la prima casa. Poi conti soltanto quelle più alte di tutte le precedenti. L’occhio barrato indica una casa nascosta.'],
      ['In partita','Puoi correggere le tue case e usare Matita per annotare più possibilità. Gli errori restano nascosti e ogni altezza sbagliata costa 10 punti. Con Aiuto e Controlla ti alleni senza premi.']
    ]};
});
