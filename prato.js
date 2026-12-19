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
        (city?'<h3>Sfide avanzate</h3>':'<p><b>Scopri tutti i lotti liberi. Se apri un cantiere, perdi.</b></p>')+'<p>'+advancedGuide+'</p><p class="note">Ogni schema si risolve per deduzione. Le posizioni con un bordo dorato sono indizi di partenza.</p>'+
        (city?[3,4,0,1,2]:[0,1,2,3,4]).map(i=>{
          const label=levels[i],size=5+i+(city&&i>=3?1:0);
          const r=entries[date+'/'+i];
          const last=list.find(s=>s.done&&s.level===i);
          const prize=r?.done?'Premio di oggi ottenuto':(i+1)*10+' EXP · fino a '+(i+1)*100+' punti';
          return (city&&i===0?'<h3>Classici</h3>':'')+btn('level'+i,'<span>'+label+' · '+size+' × '+size+'<small>'+prize+'</small></span><b>Nuova partita</b>','difficulty')+
            (last?btn('resume'+last.id,(last.hit!==undefined?'Rivedi sconfitta · ':'Rivedi ultima partita · ')+label,'review-game'):'');
        }).join('')+btn('today','🏆 Classifiche','primary')+
        '<details><summary>Come si gioca e come si vince</summary>'+rules()+
        (city?'<p>Completa lo schema per ottenere il premio. Le mosse non dimostrate vengono bloccate senza penalità.</p>':'')+'</details>'+
        '<p class="note">Premi simulati una volta per livello al giorno. Il premio si rinnova a mezzanotte UTC. Partite e classifiche restano in questo browser.</p>';
    }
    function rules(){
      if(!city)return '<p>'+advancedGuide+'</p><p>Scopri apre un lotto. Se contiene un cantiere perdi subito, anche alla prima mossa. Uno zero apre automaticamente i lotti liberi vicini.</p>'+
        '<p>Con Segna puoi mettere o togliere una barriera. Le barriere dorate sono indizi fissi. Vinci quando tutti i lotti liberi sono aperti. Se hai un dubbio, scegli “Spiega una mossa”. R indica la riga, C la colonna.</p>';
      const intro=screen==='home'?'':board.advanced?advancedGuide:guide;
      return '<p>'+intro+'</p><p>Segna con × le caselle che puoi escludere. Ogni segno aiuta a dimostrare la mossa successiva. Le posizioni dorate sono già certe e non si spostano.</p>'+
        '<p>Se una mossa richiede passaggi intermedi, segnali prima sulla griglia. “Spiega una mossa” evidenzia una deduzione possibile senza giocare al tuo posto. R indica la riga, C la colonna.</p>';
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
      const {n}=board;
      const cells=Quartieri.cells(board,state).html;
      const placed=state.cells.filter(v=>v===1).length;
      return '<div class="row">'+btn('home','← Livelli')+'<strong>'+levels[level]+'</strong><b>'+'🏠'+' '+placed+' / '+board.flowers.length+'</b></div>'+
        (state.done?'<div class="meadow-win" role="status">'+'Città completata!'+'<br>'+(state.replayOnly?'Premio di oggi già assegnato':'+'+state.xp+' EXP · +'+state.points+' punti')+'</div>':
        '<div class="meadow-guide">'+(board.advanced?advancedGuide:guide)+'</div><div class="meadow-tools">'+btn('flower','🏠 Casa',tool===1?'gold':'')+btn('exclude','× Escludi',tool===2?'gold':'')+'</div>')+
        '<div class="meadow-board'+(board.advanced?' advanced':'')+'" style="--n:'+(board.rows?n+1:n)+'">'+cells+'</div>'+
        (state.done?btn('level'+level,'Nuova partita','primary')+btn('today','🏆 Classifiche','wide'):
        '<div class="meadow-msg" role="status">'+(message||'Segna le esclusioni con × per ricavare altre certezze.')+'</div>'+
        '<div class="meadow-tools reasoning">'+(placed<board.flowers.length?btn('explain','Spiega una mossa'):'')+btn('undo','Annulla mossa')+'</div>'+
        (placed===board.flowers.length?btn('check','Completa lo schema','primary'):'')+
        '<p class="note">'+(state.replayOnly?'Premio di oggi già assegnato':'In palio '+points()+' punti e '+10*(level+1)+' EXP')+' · Nessuna penalità per le mosse bloccate.</p><details><summary>Come si gioca</summary>'+rules()+'</details>'+btn('level'+level,'Nuova partita','wide'));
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
      render(Number.isInteger(slot)?'[data-cell="'+slot+'"]':'[data-meadow="'+action+'"]');
    };
    render();
  }
  return {mount};
})();
