'use strict';
window.Viale=(()=>{
  const rules='<p>Tocca un terreno, poi scegli i piani della casa. In ogni riga e colonna usa tutte le altezze una volta sola. Da tastiera usa i numeri per costruire, M per la matita e Canc per cancellare.</p>'+
    '<p>I numeri sul bordo dicono quante case devi vedere da quel lato. Una casa alta nasconde quelle più basse dietro di sé. Tocca una freccia per evidenziare la riga o la colonna. Se manca il numero, da quel lato non hai vincoli.</p>'+
    '<p>Puoi cambiare o cancellare ogni casa senza lucchetto. Con Matita annoti più altezze su un terreno. Tocca di nuovo Matita per scegliere quella definitiva. Le due frecce sotto i numeri annullano e ripetono le mosse.</p>'+
    '<p>Gli errori restano nascosti. Se la griglia è piena ma non è corretta, puoi ancora modificarla. Solo alla vittoria scopri il punteggio. Ogni altezza sbagliata costa 10 punti, fino a un minimo di 10. Appunti, annullamenti e ripetizioni sono gratuiti.</p>'+
    '<p>Controlla mostra le case da correggere. Aiuto spiega una mossa. Se usi uno dei due, giochi in allenamento senza premi.</p>';
  const floors=h=>h===1?'1 piano':h+' piani';
  const from=(b,e)=>e<2*b.n?(e%2?'Da destra':'Da sinistra'):(e%2?'Dal basso':'Dall’alto');
  const home=h=>'<span class="sky-home" aria-hidden="true"><b>'+h+'</b></span>';
  function map(b,v){
    const {n,edges}=b,{cells,edge,pick,errors,cross}=v;
    const line=b.road(edge);
    const corner='<span aria-hidden="true"></span>';
    function flag(e){
      const target=edges[e],axis=e<n*2?'riga':'colonna',num=Math.floor(e/2)%n+1;
      const active=e===edge;
      const label=from(b,e)+', '+axis+' '+num+(target?', devi vedere '+target+(target===1?' casa':' case'):', senza indizio');
      return '<button type="button" class="sky-edge side-'+(e<n*2?'h':'v')+(e%2?' reverse':'')+(active?' watching':'')+
        '" data-check="vista'+e+'" data-edge="'+e+'" aria-label="'+label+'" aria-pressed="'+active+'">'+
        '<b>'+(target||'')+'</b><i style="--turn:'+((e<n*2?0:90)+(e%2)*180)+'deg"></i></button>';
    }
    const ids=Array.from({length:n},(_,i)=>i);
    const border=side=>corner+ids.map(i=>flag(2*(n+i)+side)).join('')+corner;
    function lot(i){
      const h=cells[i],selected=pick===i,err=errors?.includes(i),mask=v.notes?.[i],given=v.given?.[i];
      const watched=line.includes(i)||cross&&i%n===pick%n;
      const style=(watched?' in-view':'')+(selected?' chosen':'')+(err?' invalid':'')+
        (given?' sky-fixed':'')+(v.last===i?' rising':'');
      const label='Riga '+(1+Math.floor(i/n))+', colonna '+(1+i%n)+', '+(h?floors(h):mask?'appunti '+candidates(mask,n).filter(Boolean).join(', '):'terreno libero')+(given?', casa iniziale fissa':'')+(err?', altezza errata':'');
      return '<button type="button" class="sky-lot'+style+'" data-cell="'+i+'" aria-pressed="'+selected+'" aria-label="'+label+'">'+
        (h?home(h):mask?notesHTML(mask,n):selected?'<span aria-hidden="true">+</span>':'')+'</button>';
    }
    return border(0)+ids.map(r=>flag(2*r)+ids.map(c=>lot(n*r+c)).join('')+flag(2*r+1)).join('')+border(1);
  }
  function keys(n,locked=false,edit){
    const digits=Array.from({length:n},(_,j)=>{
      const h=j+1,active=edit&&(edit.pencil?!!(edit.notes&(1<<j)):edit.h===h);
      return '<button type="button" '+(locked?'disabled ':'')+'data-floor="'+h+'" data-check="piano'+h+
        '" aria-label="'+floors(h)+'"'+(edit?' aria-pressed="'+active+'"':'')+'><b>'+h+'</b></button>';
    }).join('');
    const erase=edit?'<button type="button" data-tower="erase" aria-label="Cancella casa o appunti" title="Cancella" '+
      (locked||!(edit.h||edit.notes)?'disabled':'')+'><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M9 5h13v14H9l-7-7zM12 9l6 6m0-6-6 6"/></svg></button>':'';
    return '<div class="sky-keys" role="group" aria-label="Scegli quanti piani costruire">'+digits+erase+'</div>';
  }
  function candidates(mask,n){
    return Array.from({length:n},(_,j)=>mask&(1<<j)?j+1:'');
  }
  function notesHTML(mask,n){
    return '<span class="sky-notes" aria-hidden="true">'+candidates(mask,n).map(h=>'<b>'+h+'</b>').join('')+'</span>';
  }
  function create(b,state){
    const {n,edges}=b;
    const {cells}=state;
    state.notes??=cells.map(()=>0);
    state.undo??=[];
    state.redo??=[];
    const {notes,undo,redo}=state;
    let edge=edges.findIndex((v,e)=>v&&b.road(e).some(i=>cells[i])&&b.road(e).some(i=>!cells[i]));
    if(edge<0)edge=0;
    let pick,help,last,pencil=false,fixed=false;
    const cellFocus=i=>'[data-cell="'+i+'"]';
    const editable=i=>i!==undefined&&!state.done&&!b.given[i];
    const won=()=>cells.every((v,i)=>v===b.answer[i]);
    function select(i){
      edge=2*(edge<n*2?Math.floor(i/n):n+i%n)+edge%2;
      fixed=!!b.given[i];
      pick=editable(i)?i:undefined;
    }
    function tools(){
      const action=(id,label,disabled,title,pressed)=>'<button type="button" data-tower="'+id+'"'+
        (disabled?' disabled':'')+(title?' aria-label="'+title+'" title="'+title+'"':'')+
        (pressed!==undefined?' aria-pressed="'+pressed+'"':'')+'>'+label+'</button>';
      return '<div class="tower-tools">'+
        action('undo','↶',!undo.length,'Annulla')+action('redo','↷',!redo.length,'Ripeti')+
        action('pencil','Matita',false,'Matita',pencil)+
        action('check',help?.check?'Chiudi':'Controlla',!cells.some((v,i)=>v&&!b.given[i]))+
        '<button type="button" data-meadow="explain" aria-label="'+(help&&!help.check?'Chiudi aiuto':'Spiega una mossa')+'">'+(help&&!help.check?'Chiudi':'Aiuto')+'</button></div>';
    }
    function status(){
      if(help)return help.why;
      if(fixed)return 'È una casa iniziale. Puoi cambiare solo quelle senza lucchetto.';
      if(!cells.includes(0))return 'Griglia piena, ma qualcosa non torna. Tocca una casa per correggerla.';
      if(pencil&&pick===undefined)return 'Matita attiva. Tocca un terreno per prendere appunti.';
      if(pencil)return cells[pick]?'Cancella prima la casa per prendere appunti.':
        'Matita attiva. Segna i piani possibili. Tocca di nuovo Matita per costruire.';
      if(pick===undefined)return 'Tocca un terreno o una casa per scegliere i piani.';
      return cells[pick]?'Scegli un’altra altezza o usa la gomma.':'Usa ogni altezza una sola volta per riga e colonna.';
    }
    function play(){
      const view={cells,edge,pick,last,notes,given:b.given,errors:help?.errors,cross:help?.cross};
      const grid='<div class="meadow-board sky-map" style="--n:'+n+'">'+map(b,view)+'</div>';
      if(state.done)return grid;
      const style=help?' sky-help':!cells.includes(0)?' sky-error':'';
      return grid+'<div role="status" class="sky-note'+style+'">'+status()+'</div>'+
        keys(n,!editable(pick)||pencil&&!!cells[pick],{pencil,h:cells[pick],notes:notes[pick]})+tools();
    }
    // A snapshot stores only the edited lot. Redo never repeats a scoring event.
    const snapshot=i=>[i,cells[i],notes[i]];
    function restore(source,destination){
      if(!source.length)return;
      const [i,h,mask]=source.pop();
      destination.push(snapshot(i));
      cells[i]=h;notes[i]=mask;select(i);
      return cellFocus(i);
    }
    function write(h,mask){
      if(!editable(pick)||cells[pick]===h&&notes[pick]===mask)return;
      undo.push(snapshot(pick));
      redo.length=0;
      cells[pick]=h;notes[pick]=mask;
      if(h){
        last=pick;
        // The tally stays private until the finished game. No live score oracle.
        if(h!==b.answer[pick])state.errors++;
      }
      return cellFocus(pick);
    }
    function assistance(check){
      if(help&&!!help.check===check){help=null;return;}
      pencil=false;fixed=false;
      const errors=cells.flatMap((h,i)=>h&&h!==b.answer[i]?[i]:[]);
      if(check){
        help={check,errors,why:!errors.length?'Fin qui le case sono corrette.':errors.length===1?
          'La casa evidenziata va corretta.':'Le '+errors.length+' case evidenziate vanno corrette.'};
        if(errors.length)select(errors[0]);
      }else if(errors.length){
        // Never feed inconsistent player entries to the deduction engine.
        const i=errors[0],other=b.lines.find(line=>line.includes(i)&&line.some(j=>j!==i&&cells[j]===cells[i]));
        select(i);
        if(other)edge=2*b.lines.indexOf(other);
        help={errors:[i],why:other?'Questa altezza si ripete nella strada gialla. Rivedi la casa segnata.':
          'Questa casa impedisce di completare la città. Cancellala e riparti dagli indizi.'};
      }else{
        help=Grattacieli.hint(b,cells);
        if(help){pick=help.i;edge=help.edge;}
      }
      if(help)state.helps++;
    }
    function move(command,value){
      last=undefined;fixed=false;
      if(state.done&&command!=='edge'&&command!=='cell')return;
      if(command==='explain'||command==='check'){
        assistance(command==='check');
        return command==='check'?'[data-tower="check"]':'[data-meadow="explain"]';
      }
      help=null;
      if(command==='edge'){
        edge=value;
        if(!b.road(edge).includes(pick))pick=undefined;
        return '[data-edge="'+edge+'"]';
      }
      if(command==='cell'){select(value);return cellFocus(value);}
      if(command==='pencil'){pencil=!pencil;return '[data-tower="pencil"]';}
      if(command==='undo')return restore(undo,redo);
      if(command==='redo')return restore(redo,undo);
      if(command==='erase')return write(0,0);
      if(command==='floor'&&editable(pick)&&value>=1&&value<=n){
        if(pencil&&pick===undefined)return 'Matita attiva. Tocca un terreno per prendere appunti.';
      if(pencil)return cells[pick]?cellFocus(pick):write(0,notes[pick]^(1<<(value-1)));
        return write(value,0);
      }
    }
    return {play,move,won};
  }
  function tutorial(){
    // One city from the first look down a street to the last house.
    const cells=[3,1,2,0,0,0,0,0,0];
    const b=Grattacieli.board(3,[1,2,3,1,2,2,1,2,3,1,2,2],cells.slice());
    const view=(edge,pick)=>({edge,pick,cells:cells.slice()});
    const tap=(target,rule,v,tip,wrong)=>({targets:[target],rule,view:v,tip,wrong});
    function build(i,h,edge,rule,tip){
      const pair=[
        tap(i,rule,view(edge),'Tocca il terreno nella strada gialla.','Guarda la strada gialla. Prova un altro terreno.'),
        tap('piano'+h,tip,view(edge,i),'Scegli i piani della casa.','Conta le altezze nella strada gialla e riprova.')
      ];
      cells[i]=h;
      return pair;
    }
    function practice(){
      const sketch=(pencil,mask)=>({...view(6,6),pencil,notes:{6:mask}});
      const trial={...view(6),cells:[...cells.slice(0,6),1,0,0]};
      const notes={
        title:'Usa la matita',
        steps:[
          tap(6,'Proviamo a prendere appunti. Tocca il terreno in basso a sinistra.',view(6),'Cerca il terreno libero nella colonna gialla.'),
          tap('matita','Se hai un dubbio, puoi segnare più altezze. Tocca Matita.',sketch(false,0),'Gli appunti sono gratuiti.'),
          tap('piano1','Per fare pratica, annota 1 piano.',sketch(true,0),'Tocca il tasto 1.'),
          tap('piano2','Aggiungi anche 2 piani sullo stesso terreno.',sketch(true,1),'Tocca il tasto 2.'),
          tap('matita','I numeri piccoli sono appunti. Tocca Matita per tornare a costruire.',sketch(true,3),'I numeri piccoli non valgono come case.')
        ],result:sketch(false,3),summary:'Quando scegli i piani della casa, il numero prende il posto degli appunti.'
      };
      const steps=[
        tap('piano1','Prova a costruire una casa da 1 piano, anche se ce n’è già una nella colonna.',sketch(false,3),'In partita gli errori restano nascosti.'),
        tap(6,'Ci sono due 1 nella colonna gialla. Tocca la casa che hai appena messo.',trial,'Puoi cambiare le case senza lucchetto.'),
        tap('piano2','Nella colonna ci sono già 3 e 1. Quale altezza manca?',{...trial,pick:6},'Scegli una nuova altezza.')
      ];
      cells[6]=2;
      return [notes,{title:'Correggi una casa',steps,result:view(6),summary:'Ogni altezza si usa una sola volta per riga e colonna. Puoi correggere le case fino alla vittoria.'}];
    }
    const lessons=[
      {title:'Guarda dalla strada',steps:[
        {...tap('vista0','Il bordo conta le case che vedi. Tocca l’1 a sinistra della prima riga.',view(1),'Le frecce indicano dove guardare.','Tocca il numero a sinistra della casa da 3 piani.'),finger:true},
        tap(0,'La casa più alta copre le altre due. Tocca la casa che vedi da sinistra.',view(0),'Parti dalla freccia gialla.','Da sinistra incontri prima la casa da 3 piani.')
      ],result:view(0),summary:'Vedi una sola casa. Quelle da 1 e 2 piani restano dietro la più alta.'},
      {title:'Cambia punto di vista',steps:[
        tap('vista1','Stesse case, lato opposto. Tocca il 2 a destra della prima riga.',view(0),'Ora leggi la riga da destra a sinistra.','Tocca il bordo destro della prima riga.'),
        tap(2,'Da destra incontri prima la casa da 2 piani. Toccala sulla griglia.',view(1),'La casa da 1 piano è nascosta.','Parti dalla casa a destra.'),
        tap(0,'Una seconda casa spunta oltre il tetto da 2 piani. Quale? Toccala.',view(1),'Cerca la casa più alta.','Deve avere più di 2 piani.')
      ],result:view(1),summary:'Da destra vedi due case. Prima quella da 2 piani, poi quella da 3.'},
      {title:'Costruisci la strada',steps:[
        tap('vista2','Il 3 a sinistra della seconda riga chiede di vedere tutte le case. Toccalo.',view(1),'Cerca il 3 sul bordo sinistro.','Guarda la seconda riga.'),
        ...build(3,1,2,'Le case devono salire come gradini. Tocca il primo terreno a sinistra.','Parti dalla più bassa. Tocca il tasto con 1 piano.'),
        ...build(4,2,2,'Ora tocca il terreno al centro della stessa strada.','Sali di un piano. Scegli la casa da 2.'),
        ...build(5,3,2,'Tocca l’ultimo terreno della seconda riga.','Quale altezza manca per vedere tutte e tre le case?')
      ],result:view(2),summary:'Le altezze salgono da 1 a 3. Nessuna casa ne copre un’altra.'},
      ...practice(),
      {title:'Ora tocca a te!',steps:[
        ...build(7,3,8,'Completa la colonna centrale. Tocca il terreno libero.','Quale casa manca nella colonna centrale?'),
        ...build(8,1,4,'Tocca l’ultimo terreno libero della città.','Scegli l’altezza che manca sia in riga sia in colonna.')
      ],result:{...view(4),all:true},summary:'Tutte le strade rispettano gli indizi e ogni altezza compare una sola volta per strada.'}
    ];
    return {board:b,lessons};
  }
  function teach(grid,b,v,step,demo){
    grid.innerHTML='<div class="sky-map" style="--n:3">'+map(b,v)+'</div>'+keys(3);
    if(v.pencil!==undefined){
      grid.querySelector('.sky-keys').insertAdjacentHTML('beforeend',
        '<button type="button" data-check="matita" aria-pressed="'+v.pencil+'">Matita</button>');
    }
    const target=step?.targets[0];
    for(const el of grid.querySelectorAll('button')){
      const key=el.dataset.check||Number(el.dataset.cell);
      const relevant=step&&(typeof target==='number'?el.hasAttribute('data-cell'):
        target==='matita'?key===target:target.startsWith('vista')?el.hasAttribute('data-edge'):el.hasAttribute('data-floor'));
      el.disabled=!!demo||!relevant;
      if(el.classList.contains('sky-lot')&&!v.all&&!el.classList.contains('in-view'))el.classList.add('learn-past');
      if(el.dataset.floor&&!relevant)el.classList.add('learn-dim');
      if(key===target&&typeof key==='string'&&key.startsWith('vista'))el.classList.add('look-here');
    }
  }
  return {create,tutorial,teach,rules};
})();
