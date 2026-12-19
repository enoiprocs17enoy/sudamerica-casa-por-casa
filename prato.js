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
    let date=day(),level=0,board,state,tool=1,screen='home',message='',logic,step;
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
        '<h3>Sfide avanzate</h3><p>'+advancedGuide+'</p><p class="note">Ogni schema si risolve per deduzione. Le posizioni con un bordo dorato sono indizi di partenza.</p>'+
        [3,4,0,1,2].map(i=>{
          const label=levels[i],size=5+i+(city&&i>=3?1:0);
          const r=entries[date+'/'+i];
          return (i===0?'<h3>Classici</h3>':'')+btn('level'+i,'<span>'+label+' · '+size+' × '+size+'<small>'+(r?.done?r.xp+' EXP · '+r.points+' punti':(i+1)*10+' EXP · fino a '+(i+1)*100+' punti')+'</small></span><b>'+(r?.done?'✓ Rivedi':r?'Riprendi →':'Gioca →')+'</b>','difficulty');
        }).join('')+btn('today','🏆 Classifiche','primary')+
        '<details><summary>Come si gioca e come si vince</summary>'+rules()+
        '<p>Completa lo schema per ottenere il premio. Le mosse non dimostrate vengono bloccate senza penalità.</p></details>'+
        '<p class="note">Premi simulati una volta per livello al giorno. Nuovi schemi a mezzanotte UTC. Classifiche locali a questo browser.</p>';
    }
    function rules(){
      const intro=screen==='home'?'':board.advanced?advancedGuide:city?guide:'Un fiore per riga e colonna. Ogni numero conta i fiori nelle caselle adiacenti, anche in diagonale.';
      return '<p>'+intro+'</p><p>Segna con × le caselle che puoi escludere. Ogni segno aiuta a dimostrare la mossa successiva. Le posizioni dorate sono già certe e non si spostano.</p>'+
        '<p>Se una mossa richiede passaggi intermedi, segnali prima sulla griglia. “Spiega una mossa” evidenzia una deduzione possibile senza giocare al tuo posto. R indica la riga, C la colonna.</p>';
    }
    function explain(proof){
      const what=proof.value===2?'Escludi con ×':city?'Posiziona una casa in':'Posiziona un fiore in';
      if(proof.targets.length>2)return proof.why+' '+(proof.value===2?'Escludi le caselle tratteggiate con ×.':'Occupa tutte le caselle tratteggiate.');
      return proof.why+' '+what+' '+proof.targets.map(logic.label).join(', ')+'.';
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
        '<div class="meadow-msg" role="status">'+(message||'Segna le esclusioni con × per ricavare altre certezze.')+'</div>'+
        '<div class="meadow-tools reasoning">'+(placed<board.flowers.length?btn('explain','Spiega una mossa'):'')+btn('undo','Annulla mossa')+'</div>'+
        (placed===board.flowers.length?btn('check','Completa lo schema','primary'):'')+
        '<p class="note">In palio '+points()+' punti e '+10*(level+1)+' EXP · Nessuna penalità per le mosse bloccate.</p><details><summary>Come si gioca</summary>'+rules()+'</details>');
    }
    const points=()=>Math.max(10,100*(level+1)-10*state.errors-20*state.hints);
    function render(focus){
      root.innerHTML=(screen==='home'?home():screen==='play'?play():ranking())+
        (temporary?'<p>Memoria del browser non disponibile. Risultati temporanei.</p>':'');
      if(screen==='play'&&!state.done){
        root.querySelectorAll('[data-cell]').forEach(el=>{
          const i=Number(el.dataset.cell);
          if(logic.fixed.has(i)){
            el.classList.add('given');
            el.disabled=true;
            el.setAttribute('aria-label',el.getAttribute('aria-label')+', indizio iniziale');
          }
          if(step?.targets.includes(i))el.classList.add('deduced');
          else if(step?.context.includes(i))el.classList.add('premise');
        });
        if(step)root.querySelector('[data-meadow=explain]').textContent='Nascondi spiegazione';
        if(!state.undo?.length)root.querySelector('[data-meadow=undo]').disabled=true;
      }
      if(focus)root.querySelector(focus)?.focus({preventScroll:true});
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const action=b.dataset.meadow;
      if(day()!==date){date=day();screen='home';render();return;}
      message='';
      if(b.dataset.cell===undefined&&!['flower','exclude','explain'].includes(action))step=null;
      if(['home','today','total'].includes(action)){
        screen=action;root.scrollTop=0;render();return;
      }
      if(action?.startsWith('level')){
        level=Number(action.at(-1));board=level>=3?SfideLogiche.puzzle(date,level,city):city?Quartieri.puzzle(date,level):puzzle(date,level);
        state=record()||{cells:board.ids.map(()=>0),errors:0,hints:0};
        if(!state.done){
          logic=Deduzioni.prepare(board);
          if(!state.deduction){
            // Preserve correct progress from the former free-play mode.
            state.cells=board.ids.map(i=>logic.fixed.has(i)?1:state.cells[i]===(board.flowers.includes(i)?1:2)?state.cells[i]:0);
            delete state.trial;state.undo=[];state.deduction=true;
          }
          if(logic.fixed.size)message='Il bordo dorato indica le posizioni iniziali già certe.';
        }
        screen='play';tool=1;root.scrollTop=0;render();return;
      }
      if(screen!=='play'||state.done)return;
      const slot=Number(b.dataset.cell);
      if(Number.isInteger(slot)){
        if(logic.fixed.has(slot))return;
        const proof=step?.targets.includes(slot)?step:logic.moves(state.cells).get(slot);
        if(step&&step.value!==tool)step=null;
        if(state.cells[slot]){
          message='Per correggere l’ultima mossa usa Annulla mossa.';
        }else if(!proof||proof.value!==tool){
          message='Mossa non dimostrata. Segna prima le esclusioni oppure chiedi una spiegazione.';
        }else{
          state.undo.push(slot);
          state.cells[slot]=tool;
          message=proof.why;
          if(step?.targets.includes(slot)){
            step.targets=step.targets.filter(i=>i!==slot);
            if(!step.targets.length)step=null;
            else message='Continua con le caselle tratteggiate.';
          }else step=null;
        }
      }else if(action==='flower'||action==='exclude'){
        tool=action==='flower'?1:2;
        if(step&&step.value!==tool)step=null;
        if(step)message=explain(step);
      }else if(action==='explain'){
        step=step?null:logic.moves(state.cells,true).values().next().value;
        if(step){
          tool=step.value;
          message=explain(step);
        }
      }else if(action==='undo'){
        const last=state.undo.pop();
        if(last!==undefined)state.cells[last]=0;
      }else if(action==='check'&&board.flowers.every(i=>state.cells[i]===1)&&state.cells.filter(v=>v===1).length===board.flowers.length){
        delete state.undo;state.done=true;state.points=points();state.xp=10*(level+1);root.scrollTop=0;
      }
      if(!state.done&&board.flowers.every(i=>state.cells[i]===1)){
        step=null;message='Tutte le posizioni sono certe. Completa lo schema per ricevere il premio.';
      }
      persist();
      state=record()||state;
      render(Number.isInteger(slot)?'[data-cell="'+slot+'"]':'[data-meadow="'+action+'"]');
    };
    render();
  }
  return {mount};
})();
