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
  function mount(root,house,houses,city=false){
    const keyFor=h=>(city?'mc-quartieri-v1-':'mc-prato-v1-')+h.number;
    const advancedGuide=city?'Due case per riga, colonna e quartiere. Non devono toccarsi, nemmeno in diagonale.':'I numeri viola indicano i cantieri di ogni riga e colonna. Quelli chiari contano i cantieri vicini, anche in diagonale.';
    const guide='Una casa per riga, colonna e quartiere colorato. Le case non possono toccarsi, nemmeno in diagonale.';
    const controls='Tocca per mettere o togliere una ×. Trascina per segnare più caselle. Doppio tocco per una casa.';
    const key=keyFor(house);
    let date=day(),level=0,board,state,tool=1,screen='home',message='',logic,step,field;
    const btn=(id,label,style='')=>'<button type="button" data-meadow="'+id+'" class="'+style+'">'+label+'</button>';
    const book=h=>read(keyFor(h))||{};
    const gamesKey=key+'-partite';
    const games=()=>read(gamesKey)||[];
    // Import games from the daily-only version without touching awarded scores.
    if(!read(gamesKey)){
      const imported=[];
      for(const [id,entry] of Object.entries(book(house)).sort()){
        if(!/^\d{4}-\d{2}-\d{2}\/[0-4]$/.test(id))continue;
        const [stamp,index]=id.split('/'),i=Number(index);
        const old=city||i>=3||entry.sites?entry:entry.replay;
        if(!old?.cells)continue;
        const original=city&&i<3?Quartieri.puzzle(stamp,i):SfideLogiche.puzzle(stamp,i,city);
        imported.unshift({...old,id:imported.length+1,level:i,layout:PartiteLogiche.encode(original)});
      }
      save(gamesKey,imported);
    }
    function openGame(index,resume){
      const list=games();
      if(resume){
        state=list.find(s=>s.id===index);
        if(!state){render();return;}
        level=state.level;
        board=PartiteLogiche.decode(state.layout,city);
        logic=Deduzioni.prepare(board);
      }else{
        level=index;
        const game=PartiteLogiche.generate(level,city,new Set(list.map(s=>s.layout)));
        if(!game){alert('Non ho trovato uno schema nuovo. Riprova.');return;}
        board=game.board;logic=game.logic;
        state={id:list.length+1,level,layout:game.layout,cells:board.ids.map(()=>0),errors:0,hints:0};
      }
      if(city&&!state.gestures){
        state.undo=[];state.errors=0;state.gestures=true;
      }
      if(city&&!state.done&&board.flowers.every(i=>state.cells[i]===1)){
        state.done=true;state.points=points();state.xp=10*(level+1);persist();
      }
      if(!state.done){
        state.replayOnly=!!book(house)[date+'/'+level]?.done;
        if(!state.deduction){
          state.cells=board.ids.map(i=>logic.fixed.has(i)?1:state.cells[i]===(board.flowers.includes(i)?1:2)?state.cells[i]:0);
          state.undo=[];state.deduction=true;
        }
        if(logic.fixed.size)message=city?'Il bordo dorato indica le posizioni iniziali già certe.':'Le barriere dorate sono certe. I numeri viola indicano i totali, quelli chiari i cantieri vicini.';
      }
      if(!city){
        field=Cantieri.create(board,logic,state);
        if(!state.done&&field.won()){
          state.done=true;state.points=points();state.xp=10*(level+1);
          persist();
        }
      }
      screen='play';tool=state.tool||(city?1:2);step=null;
      if(!state.done)persist();
      root.scrollTop=0;render();
    }
    function scores(h,today){
      const result={points:0,xp:0,wins:0};
      for(const [id,r] of Object.entries(book(h))){
        if(!r?.done||(today&&!id.startsWith(date+'/'))||!Number.isInteger(r.points)||!Number.isInteger(r.xp))continue;
        result.points+=r.points;result.xp+=r.xp;result.wins++;
      }
      return result;
    }
    function persist(){
      const list=games(),previous=list.find(s=>s.id===state.id);
      if(previous?.done){state=previous;return;}
      const entries=book(house),id=date+'/'+level;
      state.replayOnly=!!entries[id]?.done;
      if(state.done&&state.hit===undefined&&!state.replayOnly){
        entries[id]={done:true,points:state.points,xp:state.xp};
        save(key,entries);
      }
      state.tool=tool;
      save(gamesKey,[state,...list.filter(s=>s.id!==state.id)]);
    }
    function savedGames(list){
      const active=list.filter(s=>!s.done);
      const resume=s=>{
        const placed=s.cells.filter(v=>v===1).length,excluded=s.cells.filter(v=>v===2).length;
        const unit=city?(placed===1?'casa':'case'):(placed===1?'barriera':'barriere');
        return btn('resume'+s.id,'<span>'+levels[s.level]+' · #'+s.id+'<small>'+placed+' '+unit+' · '+excluded+(city?(excluded===1?' esclusione':' esclusioni'):(excluded===1?' lotto aperto':' lotti aperti'))+'</small></span><b>Continua →</b>','difficulty resume-game');
      };
      if(!active.length)return '';
      return '<h3>Partita in corso</h3>'+resume(active[0])+(active.length>1?
        '<details><summary>Altre partite in corso ('+(active.length-1)+')</summary>'+active.slice(1).map(resume).join('')+'</details>':'');
    }
    function home(){
      const totals=scores(house,false),entries=book(house),list=games();
      return '<div class="meadow-banner"><small>CASA '+house.number+' · '+house.city+'</small><h2>'+(city?'Quartieri di MundoCity':'Cantieri di MundoCity')+'</h2>'+
        '<strong>'+totals.xp+' EXP · '+totals.points+' punti</strong></div>'+
        savedGames(list)+'<h2>Nuova partita</h2>'+
        (city?'<p><b>'+guide+'</b></p><p>'+controls+' Hai tre vite.</p>':'<p><b>Scopri tutti i lotti liberi. Se apri un cantiere, perdi.</b></p><p>'+advancedGuide+'</p>')+'<p class="note">Ogni schema si risolve per deduzione. Le posizioni con un bordo dorato sono indizi di partenza.</p>'+
        [0,1,2,3,4].map(i=>{
          const label=levels[i],size=5+i;
          const r=entries[date+'/'+i];
          const last=list.find(s=>s.done&&s.level===i);
          const prize=r?.done?'Premio di oggi ottenuto':(i+1)*10+' EXP · fino a '+(i+1)*100+' punti';
          return btn('level'+i,'<span>'+label+' · '+size+' × '+size+'<small>'+prize+'</small></span><b>Nuova partita</b>','difficulty')+
            (last?btn('resume'+last.id,(last.hit!==undefined?'Rivedi sconfitta · ':'Rivedi ultima partita · ')+label,'review-game'):'');
        }).join('')+btn('today','🏆 Classifiche','primary')+
        '<details><summary>Come si gioca e come si vince</summary>'+rules()+'</details>'+
        '<p class="note">Premi simulati una volta per livello al giorno. Il premio si rinnova a mezzanotte UTC. Partite e classifiche restano in questo browser.</p>';
    }
    function rules(){
      if(!city)return '<p>'+advancedGuide+'</p><p>Scopri apre un lotto. Se contiene un cantiere perdi subito, anche alla prima mossa. Uno zero apre automaticamente i lotti liberi vicini.</p>'+
        '<p>Con Segna puoi mettere o togliere una barriera. Le barriere dorate sono indizi fissi. Vinci quando tutti i lotti liberi sono aperti. Se hai un dubbio, scegli “Spiega una mossa”. R indica la riga, C la colonna.</p>';
      return '<p>'+(screen==='play'&&board.advanced?advancedGuide:guide)+'</p><p>'+controls+'</p>'+
        '<p>Parti da una × per cancellare trascinando. Da tastiera usa Spazio per la × e Invio per la casa. Le case dorate sono indizi iniziali.</p>'+
        '<p>Le × sono appunti liberi. Una casa nel posto sbagliato costa una vita e 10 punti. Al terzo errore perdi. Trova tutte le case per vincere.</p>';
    }
    function explain(proof){
      const what=proof.value===2?'Escludi con ×':city?'Posiziona una casa in':'Segna un cantiere in';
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
    const icon='<span class="site-icon" aria-hidden="true"></span>';
    function siteCells(){
      const {n,ids,clues,rows,cols}=board;
      const quota=(v,label)=>'<span class="quota" aria-label="'+label+', '+v+(v===1?' cantiere':' cantieri')+'">'+v+'</span>';
      const top='<span class="road-corner" aria-hidden="true"></span>'+cols.map((v,x)=>quota(v,'Colonna '+(x+1))).join('');
      return top+ids.map(i=>{
        const prefix=i%n===0?quota(rows[i/n],'Riga '+(1+i/n)):'';
        const position='Riga '+(1+Math.floor(i/n))+', colonna '+(i%n+1);
        if(clues.has(i))return prefix+'<span class="clue" aria-label="'+position+', indizio '+clues.get(i)+'">'+clues.get(i)+'</span>';
        const v=state.cells[i],site=board.flowers.includes(i);
        if(v===2){
          const number=field.count(i);
          return prefix+'<span class="clue opened" aria-label="'+position+', aperto, '+number+'">'+number+'</span>';
        }
        const hit=state.hit===i,wrong=state.done&&v===1&&!site;
        const show=state.done?site:v===1;
        const description=hit?'cantiere aperto':wrong?'barriera errata':show?(state.done?'cantiere':'barriera'):'coperto';
        const style=hit?' hit':wrong?' mistaken':show?' occupied':'';
        return prefix+'<button type="button" data-cell="'+i+'" aria-label="'+position+', '+description+'" class="lot'+style+'" '+(state.done?'disabled':'')+'>'+(wrong?'×':show?icon:'')+'</button>';
      }).join('');
    }
    function sitePlay(){
      const marked=state.cells.filter(v=>v===1).length;
      const lost=state.hit!==undefined;
      const status=lost?field.loss():state.done?'<div class="meadow-win" role="status">Hai vinto! Tutti i lotti liberi sono aperti.<br>'+(state.replayOnly?'Premio di oggi già assegnato':'+'+state.xp+' EXP · +'+state.points+' punti')+'</div>':
        '<div class="meadow-guide">Scopri i lotti liberi. <b>Se apri un cantiere, perdi.</b></div>'+
        '<div class="meadow-tools">'+btn('exclude','Scopri',tool===2?'gold':'')+btn('flower',icon+' Segna',tool===1?'gold':'')+'</div>';
      return '<div class="row">'+btn('home','← Livelli')+'<strong>'+levels[level]+'</strong><b aria-label="Barriere su cantieri totali">'+icon+' '+marked+' / '+board.flowers.length+'</b></div>'+
        status+'<div class="meadow-board advanced" style="--n:'+(board.n+1)+'">'+siteCells()+'</div>'+
        (state.done?btn('level'+level,'Nuova partita','primary')+btn('today','🏆 Classifiche','wide'):
        '<div class="meadow-msg" role="status">'+(message||(tool===1?'Tocca un lotto per mettere o togliere la barriera.':advancedGuide))+'</div>'+
        btn('explain','Spiega una mossa','wide')+
        '<p class="note">'+(state.replayOnly?'Premio di oggi già assegnato':'In palio '+points()+' punti e '+10*(level+1)+' EXP')+'</p>'+
        '<details><summary>Come si gioca</summary>'+rules()+'</details>'+btn('level'+level,'Nuova partita','wide'));
    }
    function play(){
      if(!city)return sitePlay();
      const placed=state.cells.filter(v=>v===1).length;
      const lost=state.hit!==undefined;
      const status=lost?'<div class="meadow-win" role="alert">Hai perso le tre vite. '+state.reason.replaceAll('<','&lt;')+' Le case chiare mostrano quelle che mancavano. Nessun premio.</div>':
        state.done?'<div class="meadow-win" role="status">Città completata!<br>'+(state.replayOnly?'Premio di oggi già assegnato':'+'+state.xp+' EXP · +'+state.points+' punti')+'</div>':
        '<div class="meadow-guide">'+(board.advanced?advancedGuide:guide)+'<br><b>'+controls+'</b></div>';
      return '<div class="row">'+btn('home','← Livelli')+'<strong>'+levels[level]+'</strong><span class="lives">♥ '+(3-state.errors)+'/3</span><b>🏠 '+placed+'/'+board.flowers.length+'</b></div>'+
        status+'<div class="meadow-board'+(board.n>=8?' advanced':'')+'" style="--n:'+board.n+'">'+Quartieri.cells(board,state)+'</div>'+
        (state.done?btn('level'+level,'Nuova partita','primary')+btn('today','🏆 Classifiche','wide'):
        '<div class="meadow-msg" role="status">'+message+'</div>'+
        '<div class="meadow-tools reasoning">'+btn('explain','Spiega una mossa')+btn('undo','Annulla ×')+'</div>'+
        '<p class="note">'+(state.replayOnly?'Premio di oggi già assegnato':'In palio '+points()+' punti e '+10*(level+1)+' EXP')+' · Una casa errata costa una vita.</p><details><summary>Come si gioca</summary>'+rules()+'</details>'+btn('level'+level,'Nuova partita','wide'));
    }
    function mark(path,value,tap=false){
      const changed=path.filter(i=>state.cells[i]!==value&&state.cells[i]!==1);
      if(!changed.length)return;
      state.undo.push({changed,value});
      for(const i of changed)state.cells[i]=value;
      step=null;message='';
      persist();
      if(!tap){render();return;}
      // Preserve pointer handlers between the two taps.
      const el=root.querySelector('[data-cell="'+path[0]+'"]');
      el.setAttribute('aria-label',el.getAttribute('aria-label').replace(/, (libera|esclusa)$/,value?', esclusa':', libera'));
      root.querySelectorAll('.premise,.deduced').forEach(b=>b.classList.remove('premise','deduced'));
      root.querySelector('.meadow-msg').textContent='';
      root.querySelector('[data-meadow=explain]').textContent='Spiega una mossa';
      root.querySelector('[data-meadow=undo]').disabled=false;
    }
    function place(i,double=false){
      if(state.done||state.cells[i]===1)return;
      date=day();step=null;message='';
      if(double)state.undo.pop();
      if(board.flowers.includes(i)){
        state.cells[i]=1;
        if(board.flowers.every(j=>state.cells[j]===1)){
          state.done=true;state.points=points();state.xp=10*(level+1);
        }
      }else{
        state.errors++;state.cells[i]=2;
        const {n,zones}=board,row=j=>Math.floor(j/n);
        const placed=board.ids.filter(j=>state.cells[j]===1);
        const neighbor=placed.find(j=>Math.abs(row(i)-row(j))<=1&&Math.abs(i%n-j%n)<=1);
        const quota=board.advanced?2:1;
        const full=test=>placed.filter(test).length===quota;
        const proof=logic.moves(state.cells.map((v,j)=>v===1||v===2&&j!==i&&!board.flowers.includes(j)?v:0)).get(i);
        const reason=neighbor!==undefined?'Toccherebbe la casa in '+logic.label(neighbor)+'.':
          full(j=>row(j)===row(i))?'La riga è già completa.':
          full(j=>i%n===j%n)?'La colonna è già completa.':
          full(j=>zones[i]===zones[j])?'Il quartiere è già completo.':
          proof?.why||(state.errors>=3?'In questa riga la soluzione richiede '+board.flowers.filter(j=>row(j)===row(i)).map(logic.label).join(' e ')+'.':'Con una casa qui non puoi completare la griglia. Prova “Spiega una mossa”.');
        message='Casa errata in '+logic.label(i)+'. '+reason;
        if(state.errors>=3){state.done=true;state.hit=i;state.reason=message;}
      }
      for(const op of state.undo)op.changed=op.changed.filter(j=>j!==i);
      state.undo=state.undo.filter(op=>op.changed.length);
      if(state.done){delete state.undo;root.scrollTop=0;}
      persist();render();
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
        if(city){
          const grid=root.querySelector('.meadow-board');
          Quartieri.gestures(grid,state,board.n,place,mark);
          grid.onkeydown=e=>{
            if(e.key==='Enter'&&e.target.matches('[data-cell]')){
              e.preventDefault();if(!e.repeat)place(Number(e.target.dataset.cell));
            }
          };
        }
        if(city&&!state.undo?.length)root.querySelector('[data-meadow=undo]').disabled=true;
      }
      if(focus)root.querySelector(focus)?.focus({preventScroll:true});
    }
    root.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      const action=b.dataset.meadow;
      date=day();
      message='';
      if(b.dataset.cell===undefined&&!['flower','exclude','explain'].includes(action))step=null;
      if(['home','today','total'].includes(action)){
        screen=action;root.scrollTop=0;render();return;
      }
      if(action?.startsWith('level')){openGame(Number(action.at(-1)),false);return;}
      if(action?.startsWith('resume')){openGame(Number(action.slice(6)),true);return;}
      if(screen!=='play'||state.done)return;
      const slot=Number(b.dataset.cell);
      if(!city){
        if(Number.isInteger(slot)){
          step=null;message=field.move(slot,tool===1);
        }else if(action==='flower'||action==='exclude'){
          step=null;tool=action==='flower'?1:2;
        }else if(action==='explain'){
          step=step?null:field.hint();
          if(step){tool=step.value;message=step.why;}
        }
        if(!state.done&&field.won()){
          state.done=true;state.points=points();state.xp=10*(level+1);
        }
        if(state.done){step=null;root.scrollTop=0;}
        persist();render();return;
      }
      if(Number.isInteger(slot)){
        if(e.detail===0)mark([slot],state.cells[slot]===2?0:2);
        return;
      }
      if(action==='explain'){
        if(step)step=null;
        else{
          const wrong=board.flowers.find(i=>state.cells[i]===2);
          if(wrong!==undefined){
            step={targets:[wrong],context:[]};
            message='Togli la × in '+logic.label(wrong)+'. Questa esclusione impedisce di completare lo schema.';
          }else{
            step=logic.moves(state.cells,true).values().next().value;
            if(step)message=explain(step);
          }
        }
      }else if(action==='undo'){
        const op=state.undo.pop();
        if(op)for(const i of op.changed)state.cells[i]=op.value?0:2;
      }else return;
      persist();
      render(Number.isInteger(slot)?'[data-cell="'+slot+'"]':'[data-meadow="'+action+'"]');
    };
    render();
  }
  return {mount};
})();
