'use strict';
window.Prato=(()=>{
  const levels=['Facile','Medio','Difficile','Esperto','Maestro'];
  const day=()=>new Date().toISOString().slice(0,10);
  const memory=new Map();
  let temporary=false;
  function read(key){
    if(temporary&&memory.has(key))return memory.get(key);
    try{return JSON.parse(localStorage.getItem(key))||memory.get(key);}
    catch{return memory.get(key);}
  }
  function save(key,value){
    memory.set(key,value);
    try{localStorage.setItem(key,JSON.stringify(value));}catch{temporary=true;}
  }
  // One permutation of columns gives one flower per row and column.
  // Eliminate alternative permutations until the numbered clues force a unique garden.
  function puzzle(date,level){
    const n=5+level;
    let seed=Number(date.replaceAll('-',''))*13+level;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function mix(a){
      for(let i=a.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [a[i],a[j]]=[a[j],a[i]];
      }
      return a;
    }
    const ids=Array.from({length:n*n},(_,i)=>i);
    const cols=ids.slice(0,n);
    const answer=mix([...cols]);
    const neighbors=ids.map(i=>ids.filter(j=>i!==j&&Math.abs(i%n-j%n)<=1&&Math.abs(Math.floor(i/n)-Math.floor(j/n))<=1));
    const flower=(p,i)=>p[Math.floor(i/n)]===i%n;
    const count=(p,i)=>neighbors[i].reduce((sum,j)=>sum+Number(flower(p,j)),0);
    let options=[];
    function enumerate(p){
      if(p.length===n){options.push(p);return;}
      for(const c of cols)if(!p.includes(c))enumerate([...p,c]);
    }
    enumerate([]);
    const clues=new Map();
    for(const i of mix(ids.filter(i=>!flower(answer,i)))){
      const value=count(answer,i);
      const rest=options.filter(p=>!flower(p,i)&&count(p,i)===value);
      if(rest.length<options.length||clues.size<n+2-level){
        clues.set(i,value);
        options=rest;
      }
      if(options.length===1&&clues.size>=n+2-level)break;
    }
    return {n,ids,neighbors,clues,flowers:ids.filter(i=>flower(answer,i))};
  }
  function mount(root,house,houses,city=false){
    const keyFor=h=>(city?'mc-quartieri-v1-':'mc-prato-v1-')+h.number;
    const advancedGuide=city?'Due case per riga, colonna e quartiere. Non devono toccarsi, nemmeno in diagonale.':'I numeri viola danno i totali per riga e colonna. Quelli chiari contano solo i fiori nelle otto caselle vicine, diagonali incluse.';
    const guide='Una casa per riga, colonna e quartiere colorato. Le case non possono toccarsi, nemmeno in diagonale.';
    const key=keyFor(house);
    let date=day(),level=0,board,state,tool=1,screen='home',message='';
    const btn=(id,label,style='')=>'<button type="button" data-meadow="'+id+'" class="'+style+'">'+label+'</button>';
    const book=h=>read(keyFor(h))||{};
    const record=()=>book(house)[date+'/'+level];
    function scores(h,today){
      const result={points:0,xp:0,wins:0};
      for(const [id,r] of Object.entries(book(h))){
        if(!r?.done||(today&&!id.startsWith(date+'/'))||!Number.isInteger(r.points)||!Number.isInteger(r.xp))continue;
        result.points+=r.points;result.xp+=r.xp;result.wins++;
      }
      return result;
    }
    function persist(){
      const entries=book(house),id=date+'/'+level;
      if(entries[id]?.done)return;
      entries[id]=state;
      save(key,entries);
    }
    function home(){
      const totals=scores(house,false),entries=book(house);
      return '<div class="meadow-banner"><small>CASA '+house.number+' · '+house.city+'</small><h2>'+(city?'La città del giorno':'Il prato del giorno')+'</h2>'+
        '<strong>'+totals.xp+' EXP · '+totals.points+' punti</strong></div>'+
        '<h3>Sfide avanzate</h3><p>'+advancedGuide+'</p><p class="note">Nessun suggerimento automatico. Puoi provare un’ipotesi e scartarla senza penalità.</p>'+
        [3,4,0,1,2].map(i=>{
          const label=levels[i],size=5+i+(city&&i>=3?1:0);
          const r=entries[date+'/'+i];
          return (i===0?'<h3>Classici</h3>':'')+btn('level'+i,'<span>'+label+' · '+size+' × '+size+'<small>'+(r?.done?r.xp+' EXP · '+r.points+' punti':(i+1)*10+' EXP · fino a '+(i+1)*100+' punti')+'</small></span><b>'+(r?.done?'✓ Rivedi':r?'Riprendi →':'Gioca →')+'</b>','difficulty');
        }).join('')+btn('today','🏆 Classifiche','primary')+
        '<details><summary>Come si gioca e come si vince</summary>'+rules()+
        '<p>Ogni verifica sbagliata costa 10 punti. Solo nei classici puoi chiedere un aiuto per 20 punti. Conservi almeno 10 punti e tutte le EXP del livello.</p></details>'+
        '<p class="note">Premi simulati una volta per livello al giorno. Nuovi schemi a mezzanotte UTC. Classifiche locali a questo browser.</p>';
    }
    function rules(){
      if(screen==='play'&&board.advanced)return '<p>'+advancedGuide+' Usa × per escludere una casella. Con “Ipotesi” salvi la posizione. “Scarta” la ripristina, “Mantieni” conferma le modifiche. I numeri e i confini sono fissi.</p>';
      if(screen==='home')return '<p>Nei livelli avanzati puoi usare × per escludere caselle e “Ipotesi” per provare una catena di mosse. Le regole dei classici sono descritte in ogni livello.</p>';
      if(city)return '<p>'+guide+' Le lettere identificano i quartieri. I puntini indicano le caselle escluse dalle case già piazzate. Usa la × per prendere appunti. Il contorno rosso indica un conflitto.</p>';
      return '<p>Metti un solo fiore in ogni riga e colonna. I numeri indicano quanti fiori toccano quella casella, anche in diagonale. Lo zero esclude tutte le caselle vicine.</p>';
    }
    function ranking(){
      const today=screen==='today';
      const list=houses.map(h=>({h,...scores(h,today)})).filter(r=>r.wins).sort((a,b)=>b.points-a.points||b.xp-a.xp);
      let place=0;
      return '<h2>Classifica delle case</h2><div class="meadow-tools">'+btn('today','Oggi',today?'gold':'')+btn('total','Generale',today?'':'gold')+'</div>'+
        '<p class="note">Case di prova su questo browser · '+(today?date+' UTC':'Tutti i giorni')+'</p>'+
        (list.map((r,i)=>{
          if(!i||r.points!==list[i-1].points||r.xp!==list[i-1].xp)place=i+1;
          return '<div class="meadow-result '+(r.h===house?'mine':'')+'"><b>'+place+'°</b><span>Casa '+r.h.number+' · '+r.h.city+(r.h===house?' (tu)':'')+'<small>'+r.wins+(r.wins===1?' schema completato':' schemi completati')+' · '+r.xp+' EXP</small></span><strong>'+r.points+' pt</strong></div>';
        }).join('')||'<p>Ancora nessun risultato. Completa uno schema per entrare in classifica.</p>')+
        '<p class="note">Conta il totale dei punti. A parità prevalgono le EXP.</p>'+btn('home','← Torna ai livelli','wide');
    }
    function meadowCells(){
      const {n,ids,clues,neighbors}=board;
      const flowers=ids.filter(i=>state.cells[i]===1);
      const conflicts=board.advanced?[]:flowers.filter(i=>flowers.some(j=>j!==i&&(j%n===i%n||Math.floor(j/n)===Math.floor(i/n))));
      const quota=(v,label)=>'<span class="quota" aria-label="'+label+', '+v+' fiori">'+v+'</span>';
      const top=board.advanced?'<span></span>'+board.cols.map((v,x)=>quota(v,'Colonna '+(x+1))).join(''):'';
      const cells=top+ids.map(i=>{
        const prefix=board.advanced&&i%n===0?quota(board.rows[i/n],'Riga '+(1+i/n)):'';
        const position='Riga '+(1+Math.floor(i/n))+', colonna '+(i%n+1);
        if(clues.has(i)){
          const value=clues.get(i),actual=neighbors[i].filter(j=>state.cells[j]===1).length;
          return prefix+'<span class="clue '+(board.advanced?'':actual>value?'bad':actual===value?'met':'')+'" aria-label="'+position+', indizio '+value+'">'+value+'</span>';
        }
        const v=state.cells[i],bad=conflicts.includes(i);
        return prefix+'<button type="button" data-cell="'+i+'" aria-label="'+position+(v===1?', fiore':v===2?', esclusa':', libera')+(bad?', conflitto':'')+'" class="grass '+(bad?'bad':v===1?'flower':'')+'" '+(state.done?'disabled':'')+'>'+(v===1?'🌼':v===2?'×':'')+'</button>';
      }).join('');
      return {html:cells,conflicts};
    }
    function play(){
      const {n}=board;
      const {html:cells,conflicts}=city?Quartieri.cells(board,state):meadowCells();
      const placed=state.cells.filter(v=>v===1).length;
      return '<div class="row">'+btn('home','← Livelli')+'<strong>'+levels[level]+'</strong><b>'+(city?'🏠':'🌼')+' '+placed+' / '+board.flowers.length+'</b></div>'+
        (state.done?'<div class="meadow-win" role="status">'+(city?'Città completata!':'Prato completato!')+'<br>+'+state.xp+' EXP · +'+state.points+' punti</div>':
        '<div class="meadow-guide">'+(board.advanced?advancedGuide:city?guide:'Un fiore per riga e colonna. Ogni numero conta i fiori vicini, anche in diagonale.')+'</div><div class="meadow-tools">'+btn('flower',city?'🏠 Casa':'🌼 Fiore',tool===1?'gold':'')+btn('exclude','× Escludi',tool===2?'gold':'')+'</div>')+
        '<div class="meadow-board'+(board.advanced?' advanced':'')+'" style="--n:'+(board.rows?n+1:n)+'">'+cells+'</div>'+
        (state.done?btn('today','🏆 Classifiche','primary'):
        '<div class="meadow-msg" role="status">'+(message||(conflicts.length?(city?'Sposta una delle case evidenziate in rosso.':'Un solo fiore per riga e colonna.'):'Tocca di nuovo per cancellare.'))+'</div>'+
        (board.advanced?'<div class="meadow-tools trial">'+(state.trial?btn('revert','Scarta')+btn('keep','Mantieni'):btn('trial','Ipotesi'))+btn('undo','Annulla')+'</div>':'')+
        '<div class="meadow-tools">'+(board.advanced?'':btn('hint','Aiuto −20'))+btn('check','Verifica','gold')+'</div>'+
        '<p class="note">Verifica errata −10 · In palio '+points()+' punti e '+10*(level+1)+' EXP</p><details><summary>Come si gioca</summary>'+rules()+'</details>');
    }
    const points=()=>Math.max(10,100*(level+1)-10*state.errors-20*state.hints);
    function render(focus){
      root.innerHTML=(screen==='home'?home():screen==='play'?play():ranking())+
        (temporary?'<p>Memoria del browser non disponibile. Risultati temporanei.</p>':'');
      if(screen==='play'&&state.trial&&!state.done){
        root.querySelectorAll('[data-cell]').forEach(el=>{
          if(state.trial[el.dataset.cell]!==state.cells[el.dataset.cell])el.classList.add('tentative');
        });
        root.querySelector('.meadow-msg').prepend('Ipotesi attiva · ');
      }
      if(focus)root.querySelector(focus)?.focus({preventScroll:true});
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const action=b.dataset.meadow;
      if(day()!==date){date=day();screen='home';render();return;}
      message='';
      if(['home','today','total'].includes(action)){
        screen=action;root.scrollTop=0;render();return;
      }
      if(action?.startsWith('level')){
        level=Number(action.at(-1));board=level>=3?SfideLogiche.puzzle(date,level,city):city?Quartieri.puzzle(date,level):puzzle(date,level);
        state=record()||{cells:board.ids.map(()=>0),errors:0,hints:0};
        screen='play';tool=1;root.scrollTop=0;render();return;
      }
      if(screen!=='play'||state.done)return;
      const slot=b.dataset.cell;
      if(slot!==undefined){
        if(board.advanced){
          state.undo??=[];
          state.undo.push([slot,state.cells[slot]]);
          if(state.undo.length>200)state.undo.shift();
        }
        state.cells[slot]=state.cells[slot]===tool?0:tool;
      }else if(action==='flower'||action==='exclude'){
        tool=action==='flower'?1:2;
      }else if(action==='trial'){
        state.trial=state.cells.slice();state.undo=[];message='Prova le mosse, poi scegli se mantenerle.';
      }else if(action==='revert'||action==='keep'){
        if(action==='revert')state.cells=state.trial;
        delete state.trial;state.undo=[];
      }else if(action==='undo'){
        const last=state.undo?.pop();
        if(last)state.cells[last[0]]=last[1];
        else message='Nessuna mossa da annullare.';
      }else if(action==='hint'&&!board.advanced){
        const missing=board.flowers.find(i=>state.cells[i]!==1);
        if(missing!==undefined){
          state.cells[missing]=1;state.hints++;
          message=(city?'Casa aggiunta':'Fiore aggiunto')+' alla riga '+(1+Math.floor(missing/board.n))+', colonna '+(1+missing%board.n)+'.';
        }else message='Tutte le posizioni corrette sono occupate. Verifica la griglia.';
      }else if(action==='check'){
        if(state.cells.filter(v=>v===1).length!==board.flowers.length)message='Servono esattamente '+board.flowers.length+(city?' case.':' fiori.');
        else if(board.flowers.every(i=>state.cells[i]===1)){
          delete state.undo;delete state.trial;state.done=true;state.points=points();state.xp=10*(level+1);root.scrollTop=0;
        }else{state.errors++;message=board.advanced?'La soluzione non rispetta tutti i vincoli. −10 punti.':city?'Controlla i conflitti in rosso. −10 punti.':'Riprova. Controlla le righe e i numeri. −10 punti.';}
      }
      persist();
      state=record()||state;
      render(slot!==undefined?'[data-cell="'+slot+'"]':'[data-meadow="'+action+'"]');
    };
    render();
  }
  return {mount};
})();
