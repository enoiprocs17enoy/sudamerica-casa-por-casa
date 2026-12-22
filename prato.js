'use strict';
window.Prato=(()=>{
  const levels=['Facile','Medio','Difficile','Esperto','Maestro'];
  const day=()=>new Date().toISOString().slice(0,10);
  const memory=new Map();
  let temporary=false;
  function serialized(key){
    if(temporary&&memory.has(key))return memory.get(key);
    try{return localStorage.getItem(key)||memory.get(key);}
    catch{return memory.get(key);}
  }
  function read(key){
    try{return JSON.parse(serialized(key)||'null');}
    catch{return JSON.parse(memory.get(key)||'null');}
  }
  function write(key,text){
    memory.set(key,text);
    try{localStorage.setItem(key,text);}catch{temporary=true;}
  }
  function save(key,value){write(key,JSON.stringify(value));}
  const icon='<span class="site-icon" aria-hidden="true"></span>';
  function siteCells(board,state,field){
    const {n,ids,clues,rows,cols}=board;
    const quota=(v,label,key)=>'<span role="img" data-check="'+key+'" class="quota" aria-label="'+label+', '+v+(v===1?' bomba':' bombe')+'">'+v+'</span>';
    const top='<span class="road-corner" aria-hidden="true"></span>'+cols.map((v,x)=>quota(v,'Colonna '+(x+1),'Colonna'+x)).join('');
    return top+ids.map(i=>{
      const prefix=i%n===0?quota(rows[i/n],'Riga '+(1+i/n),'Riga'+i/n):'';
      const position='Riga '+(1+Math.floor(i/n))+', colonna '+(i%n+1);
      if(clues.has(i))return prefix+'<span role="img" data-check="numero'+i+'" class="clue" aria-label="'+position+', indizio '+clues.get(i)+'">'+clues.get(i)+'</span>';
      const v=state.cells[i],site=board.flowers.includes(i);
      if(v===2){
        const number=field.count(i);
        return prefix+'<span role="img" data-check="numero'+i+'" class="clue opened" aria-label="'+position+', aperta, '+number+'">'+number+'</span>';
      }
      const hit=state.hit===i,wrong=state.done&&v===1&&!site;
      const show=state.done?site:v===1;
      const description=hit?'bomba esplosa':wrong?'segno errato':show?(state.done?'bomba':'segno'):'coperta';
      const style=hit?' hit':wrong?' mistaken':show?' occupied':'';
      return prefix+'<button type="button" data-cell="'+i+'" aria-label="'+position+', '+description+'" class="lot'+style+'" '+(state.done?'disabled':'')+'>'+(wrong?'×':show?icon:'')+'</button>';
    }).join('');
  }
  function mount(root,house,houses,mode,challenge){
    const city=mode==='quartieri',sky=mode==='grattacieli';
    const keyFor=h=>'mc-'+mode+'-v1-'+h.number;
    const districtRule=()=>(board.advanced?'Due case':'Una casa')+' per riga, colonna e colore. Le case non si toccano, nemmeno per un angolo.';
    const controls='Tocca per mettere o togliere una ×. Trascina per segnare più caselle. Doppio tocco per una casa.';
    const key=keyFor(house);
    let date=day(),level=0,board,state,stored,lastTap,screen='play',message='',logic,step,field,review;
    const btn=(id,label,style='')=>'<button type="button" data-meadow="'+id+'" class="'+style+'">'+label+'</button>';
    const book=h=>read(keyFor(h))||{};
    const gamesKey=key+'-partite';
    const games=()=>read(gamesKey)||[];
    let archive,historyTail;
    // Import games from the daily-only version without touching awarded scores.
    if(!sky&&!read(gamesKey)){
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
    const gameName=sky?'Grattacieli':city?'Quartieri':'Miccia corta';
    const dailySeed=()=>Math.floor(Date.now()/86400000);
    function revision(difficulty){return !city&&difficulty<2?2:1;}
    function startChallenge(difficulty,seed,version=revision(difficulty)){
      const existing=games().find(s=>s.seed===seed&&s.level===difficulty&&(s.version||1)===version);
      if(existing)openGame(existing.id,true);
      else openGame(difficulty,false,seed,version);
    }
    function openGame(index,resume,seed,version=revision(index)){
      const list=games();
      message='';archive=historyTail=undefined;
      if(resume){
        state=list.find(s=>s.id===index);
        if(!state){render();return;}
        stored=JSON.stringify(state);
        level=state.level;
        board=sky?Grattacieli.decode(state.layout):PartiteLogiche.decode(state.layout,city);
        if(!sky)logic=Deduzioni.prepare(board);
      }else{
        stored=undefined;
        level=index;
        const seen=new Set(list.map(s=>s.layout)),invited=seed!==undefined;
        let game;
        for(let attempt=0;attempt<20;attempt++){
          if(!invited)seed=100000+Math.floor(Math.random()*4294800000);
          game=sky?Grattacieli.generate(level,seed,version):PartiteLogiche.generate(level,city,new Set(),seed,version);
          if(invited||game&&!seen.has(game.layout))break;
          game=null;
        }
        if(!game){alert('Non ho trovato uno schema nuovo. Riprova.');return;}
        board=game.board;logic=game.logic;
        state={id:list.length+1,level,seed,...(version===2?{version}:{}),layout:game.layout,cells:sky?board.given.slice():board.ids.map(()=>0),errors:0,helps:0};
      }
      if(history.state?.challenge&&(state.seed!==history.state.challenge.seed||level!==history.state.challenge.level||(state.version||1)!==(history.state.challenge.version||1))){
        history.replaceState({gameEntry:mode},'','#competitivi');
      }
      if(city&&!state.gestures){
        state.undo=[];state.errors=0;state.gestures=true;
      }
      if(city&&!state.done&&board.flowers.every(i=>state.cells[i]===1)){
        win();
        if(!persist())return;
      }
      if(!state.done){
        state.replayOnly=!!book(house)[date+'/'+level]?.done;
        if(!sky&&!state.deduction){
          state.cells=board.ids.map(i=>logic.fixed.has(i)?1:state.cells[i]===(board.flowers.includes(i)?1:2)?state.cells[i]:0);
          state.undo=[];state.deduction=true;
        }
        if(!sky&&logic.fixed.size&&(city||!board.cols.includes(0)))message=city?'Le case col bordo dorato sono fisse.':'Le bombe col lucchetto sono già confermate.';
      }
      if(sky)field=Viale.create(board,state);
      else if(!city){
        field=Cantieri.create(board,logic,state);
        if(!state.done&&field.won()){
          win();
          if(!persist())return;
        }
      }
      screen='play';lastTap=null;step=null;
      if(!state.done&&!persist())return;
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
    function restoreLatest(id){
      activeGame=null;
      openGame(id,true);
      const notice=document.createElement('div');
      notice.className='meadow-sync';
      notice.setAttribute('role','status');
      root.append(notice);
      const text='Griglia aggiornata da un’altra scheda. L’ultimo tocco non è stato applicato.';
      const close=document.createElement('button');
      close.type='button';
      close.setAttribute('aria-label',window.GameI18n?.t('Chiudi')??'Chiudi');
      close.textContent='×';
      notice.append(window.GameI18n?.t(text)??text,close);
      // Keep taps off the menu behind the notice.
      notice.onclick=e=>{e.stopPropagation();notice.remove();};
      setTimeout(()=>notice.remove(),5000);
      return false;
    }
    function persist(){
      // Most moves change only the first entry. Reuse the serialized history
      // only while the whole storage value still matches our last write.
      if(archive===undefined||serialized(gamesKey)!==archive){
        const list=games(),previous=list.find(s=>s.id===state.id);
        // Compare the entire save, even when two writes shared a timestamp.
        if(previous&&JSON.stringify(previous)!==stored)return restoreLatest(previous.id);
        const others=list.filter(s=>s.id!==state.id);
        historyTail=others.length?','+JSON.stringify(others).slice(1):']';
      }
      const entries=book(house),id=date+'/'+level;
      state.replayOnly=!!entries[id]?.done;
      if(state.done&&(assisted(state)||state.replayOnly))state.points=state.xp=0;
      else if(state.done&&state.hit===undefined){
        entries[id]={done:true,points:state.points,xp:state.xp};
        save(key,entries);
      }
      const next=JSON.stringify(state);
      if(next!==stored){
        state.updated=Date.now();
        stored=JSON.stringify(state);
      }
      archive='['+stored+historyTail;
      write(gamesKey,archive);
      return true;
    }
    function savedGames(list){
      const active=list.filter(s=>!s.done&&s.id!==state.id);
      const resume=s=>{
        if(sky)return btn('resume'+s.id,'<span>'+levels[s.level]+(assisted(s)?' · Allenamento':'')+' · #'+s.id+'<small>'+s.cells.filter(Boolean).length+' / '+s.cells.length+' case</small></span><b>Continua →</b>','difficulty resume-game');
        const placed=s.cells.filter(v=>v===1).length,excluded=s.cells.filter(v=>v===2).length;
        const unit=city?(placed===1?'casa':'case'):(placed===1?'segno':'segni');
        return btn('resume'+s.id,'<span>'+levels[s.level]+(assisted(s)?' · Allenamento':'')+' · #'+s.id+'<small>'+placed+' '+unit+' · '+excluded+(city?(excluded===1?' esclusione':' esclusioni'):(excluded===1?' casella aperta':' caselle aperte'))+'</small></span><b>Continua →</b>','difficulty resume-game');
      };
      if(!active.length)return '';
      return '<h3>Riprendi una partita</h3>'+resume(active[0])+(active.length>1?
        '<details><summary>Altre partite in corso ('+(active.length-1)+')</summary>'+active.slice(1).map(resume).join('')+'</details>':'');
    }
    function shareButton(){
      if(!Number.isInteger(state.seed))return '';
      return btn('share','Sfida un amico','challenge-share')+'<div class="share-feedback" role="status"></div>';
    }
    function resultText(){
      const helps=state.helps||state.hints||0;
      return (city||sky?state.errors+(state.errors===1?' errore':' errori')+' · ':'')+(helps===0?'Senza aiuti':helps+(helps===1?' aiuto':' aiuti'));
    }
    async function share(button){
      const url=new URL(location.pathname,location.origin);
      url.hash='sfida-'+(state.version||1)+'-'+(mode==='prato'?'miccia':mode)+'-'+level+'-'+state.seed.toString(16).padStart(8,'0');
      const result=!state.done?'Ti sfido sulla mia griglia!':state.hit===undefined?'Completata! '+resultText()+'. Riesci anche tu?':'Ho fatto esplodere una bomba. Riesci a finire questa griglia?';
      const text=gameName+' · '+levels[level]+' · MundoCity\n'+result;
      const feedback=button.nextElementSibling;
      if(navigator.share){
        try{await navigator.share({title:gameName+' · MundoCity',text,url:url.href});return;}
        catch(error){if(error.name==='AbortError')return;}
      }
      try{
        await navigator.clipboard.writeText(text+'\n'+url.href);
        feedback.textContent='Sfida copiata! Incollala in chat.';
      }catch{
        const input=document.createElement('input');
        input.readOnly=true;input.value=url.href;input.setAttribute('aria-label','Link alla sfida');
        feedback.textContent='Copia questo link';feedback.append(input);input.select();
      }
    }
    function assisted(game){return game.helps>0||game.hints>0;}
    function win(){
      state.done=true;state.finishedOn=date;
      state.points=assisted(state)?0:points();
      state.xp=assisted(state)?0:10*(level+1);
    }
    function reward(){
      if(assisted(state)&&(!state.done||!state.points))return 'Allenamento · 0 punti · 0 EXP';
      if(state.replayOnly)return 'Premio di oggi già assegnato';
      if(sky&&!state.done)return 'Fino a '+100*(level+1)+' punti e '+10*(level+1)+' EXP';
      return state.done?'+'+state.xp+' EXP · +'+state.points+' punti':'In palio '+points()+' punti e '+10*(level+1)+' EXP';
    }
    function victory(){
      return '<div class="meadow-win" role="status"><strong>'+(city||sky?'Città completata!':'Hai vinto!')+'</strong><span>'+
        reward()+'</span>'+
        (state.seed!==undefined?'<small>'+resultText()+'</small>':'')+'</div>';
    }
    function finish(){
      return '<div class="finish-actions">'+btn('level'+level,'Nuova partita','primary')+(!city&&!sky&&review?.steps.length?btn('review','Rivedi l’errore','wide'):'')+btn('today','Record locali','wide')+'</div>';
    }
    function menu(counter){
      const daily=state.seed===dailySeed()&&level===dailySeed()%5&&(state.version||1)===revision(level);
      const label=daily?'Sfida del giorno':history.state?.challenge?'Tra amici':'';
      const total=sky?state.cells.length:city?board.flowers.length:board.ids.length-board.flowers.length-board.clues.size;
      const solved=sky?state.cells.filter(Boolean).length:state.cells.filter(v=>v===(city?1:2)).length;
      return '<details class="game-options"><summary><span>☰ Menu</span><strong>'+(label?'<small>'+label+'</small>':'')+levels[level]+' ▾</strong>'+counter+'</summary><div class="game-choices"></div></details>'+
        '<div class="arc-progress" role="progressbar" aria-label="'+(sky?'Case costruite':city?'Case trovate':'Caselle sicure aperte')+'" aria-valuenow="'+solved+'" aria-valuemax="'+total+'"><i style="width:'+100*solved/total+'%"></i></div>';

    }
    function choices(){
      const totals=scores(house,false),entries=book(house),list=games();
      const seed=dailySeed(),difficulty=seed%5;
      const daily=list.find(s=>s.seed===seed&&s.level===difficulty&&(s.version||1)===revision(difficulty));
      const action=daily?.done?'Rivedi':daily?'Continua':'Gioca';
      return '<div class="game-score">Casa '+house.number+' · '+totals.xp+' EXP · '+totals.points+' punti</div>'+
        Impara.button+MundoPlay.settings()+btn('daily','<span>Sfida del giorno<small>'+levels[difficulty]+' · Stessa griglia per tutti</small></span><b>'+action+' →</b>','daily-game')+
        '<div class="social-tools">'+btn('today','Record locali','wide')+shareButton()+'</div>'+
        '<h3>Nuova partita</h3><p class="note">Scegli la difficoltà. La partita in corso resta salvata.</p>'+
        [0,1,2,3,4].map(i=>{
          const label=levels[i],size=sky?Grattacieli.sizes[i]:5+i;
          const r=entries[date+'/'+i];
          const last=list.find(s=>s.done&&s.level===i);
          const prize=r?.done?'Premio di oggi ottenuto':(i+1)*10+' EXP · fino a '+(i+1)*100+' punti';
          return btn('level'+i,'<span>'+label+' · '+size+' × '+size+'<small>'+prize+'</small></span><b>Nuova partita</b>','difficulty')+
            (last?btn('resume'+last.id,(last.hit!==undefined?'Rivedi sconfitta · ':'Rivedi ultima partita · ')+label,'review-game'):'');
        }).join('')+savedGames(list)+
        '<details><summary>Come si gioca e come si vince</summary>'+rules()+'</details>'+
        '<p class="note">Premi simulati una volta per livello al giorno. Il premio si rinnova a mezzanotte UTC. Le partite restano sul dispositivo. Puoi inviare i risultati validi alla gara demo.</p>';
    }
    function rules(){
      const helpRule='<p>'+(sky?'':'“Spiega una mossa” passa la partita in allenamento. ')+'Puoi usare tutti gli aiuti che vuoi. La partita non dà punti o EXP e non entra in classifica. Il premio giornaliero resta disponibile se non lo hai già vinto.</p>';
      if(sky)return Viale.rules+helpRule;
      if(!city)return '<p><b>Apri tutte le caselle sicure.</b> Se apri una bomba perdi subito.</p>'+
        '<p>Due tocchi rapidi aprono una casella. Un tocco mette o toglie un segno. Prima di aprire togli il segno.</p>'+
        '<p>Tocca un numero per vedere le caselle che conta. In alto leggi quante bombe ci sono sotto. A sinistra leggi quante ce ne sono a destra. I numeri su fondo bianco contano le bombe vicine, anche in diagonale.</p>'+
        '<p>Se apri uno 0 si aprono anche le caselle vicine. Le bombe col lucchetto sono certe.</p>'+
        '<p>Se i conti non tornano, guarda il numero cerchiato. Il tratteggio indica le caselle da controllare.</p>'+
        '<p>Da tastiera usa Spazio per segnare e Invio per aprire.</p>'+helpRule;
      return '<p>'+districtRule()+'</p><p>'+controls+'</p>'+
        '<p>Se vedi posti numerati, la casa è solo una prova. Cambia posto e guarda quali × restano cerchiate. Premi “Ora tocca a te” per segnarle sulla griglia.</p>'+
        '<p>Parti da una × per cancellare trascinando. Da tastiera usa Spazio per la × e Invio per la casa. Le case dorate sono indizi iniziali.</p>'+
        '<p>Le × sono gratuite. Ogni casa sbagliata costa 10 punti, fino a un minimo di 10. Puoi continuare. Trova tutte le case per vincere.</p>'+helpRule;
    }
    function advice(action,why){
      return '<div class="game-tip"><div><strong id="meadow-action">'+action+'</strong>'+
        '<button type="button" data-why aria-expanded="false">Perché?</button></div>'+
        '<span hidden>'+why+'</span></div>';
    }
    function explain(proof){
      if(proof.trial)return proof.targets.length===1?
        'Tocca la × cerchiata. Vale in ogni prova.':
        'Tocca le × cerchiate. Valgono in ogni prova.';
      const [a,b]=proof.sources||[];
      let why=proof.why.replace(/ in R[0-9]+ C[0-9]+/g,' evidenziata').replace(/Riga [0-9]+/g,'La riga evidenziata').replace(/Colonna [0-9]+/g,'La colonna evidenziata');
      if(!board.advanced&&a){
        const area=a.name.startsWith('Riga')?'La riga':a.name.startsWith('Colonna')?'La colonna':'Il quartiere';
        const common=g=>g.name.startsWith('Riga')?'nella riga':g.name.startsWith('Colonna')?'nella colonna':'nel quartiere '+g.name.slice(-1);
        why=b?'La casa deve stare sia '+common(a)+' sia '+common(b)+'.':
          area+(area==='Il quartiere'?' evidenziato':' evidenziata')+(a.left?' ha un solo posto libero.':' ha già la sua casa.');
      }
      return why;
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
        '<p class="note">Conta il totale dei punti. A parità prevalgono le EXP.</p>'+btn('play','← Torna alla partita','wide');
    }
    let progressTimer;
    function clearProgress(){
      clearTimeout(progressTimer);
      const box=root.querySelector('.mine-progress');
      if(!box.firstChild)return;
      box.className='mine-progress';box.textContent='';
      for(const item of root.querySelectorAll('.check-mark,.check-number')){
        item.classList.remove('check-mark','check-number');
        item.removeAttribute('aria-describedby');
      }
    }
    function checkMarks(last){
      clearTimeout(progressTimer);
      const box=root.querySelector('.mine-progress');
      const show=()=>{
        if(!root.contains(box)||inspecting)return;
        const result=field.progress(state.cells.filter(v=>v===1).length,last);
        if(!result)return;
        if(result.ok){
          box.classList.add('correct');
          box.innerHTML='<strong>'+result.title+'</strong> '+result.detail;
          return;
        }
        const target=root.querySelector('[data-check="'+result.focus+'"]');
        target.classList.add('check-number');
        target.setAttribute('aria-describedby',box.id);
        for(const i of result.marks){
          const tile=root.querySelector('[data-cell="'+i+'"]');
          tile.classList.add('check-mark');
          tile.setAttribute('aria-describedby',box.id);
        }
        box.classList.add('incorrect');
        box.innerHTML='<div class="mine-tally"><b><span>Segni</span> '+result.found+'</b><b><span>Bombe</span> '+result.limit+'</b></div>'+
          '<span>'+result.detail+'</span>';
        // A screen reader also needs the location of the circled clue.
        const source=document.createElement('span');
        source.className='mine-location';
        source.textContent=target.getAttribute('aria-label');
        box.prepend(source);
      };
      // A double tap temporarily adds a mark. Wait for the second tap.
      if(lastTap)progressTimer=setTimeout(show,410);
      else show();
    }
    function sitePlay(){
      const marked=state.cells.filter(v=>v===1).length;
      const lost=state.hit!==undefined;
      const clear=board.ids.some(i=>board.cols[i%board.n]===0&&!board.clues.has(i)&&!state.cells[i]);
      const start=clear?'Vedi lo 0 in alto? Sotto puoi aprire senza rischi.':
        'Apri le caselle senza bombe. Se apri una bomba, perdi.';
      review=lost?field.loss():null;
      const status=lost?review.html:state.done?victory():
        '<div class="meadow-guide tap-guide"><span><b>1 tocco</b> Segna o togli</span><span><b>2 tocchi</b> Scopri</span></div>';
      return menu('<b aria-label="Bombe segnate sul totale">'+icon+' '+marked+' / '+board.flowers.length+'</b>')+
        status+'<div class="meadow-board advanced" style="--n:'+(board.n+1)+'">'+siteCells(board,state,field)+'</div>'+
        (state.done?finish():
        '<div id="mine-progress" class="mine-progress" role="status" aria-atomic="true"></div>'+
        '<div class="meadow-msg'+(step?' hint-active':'')+'" role="status">'+
          (step?advice(step.action,step.why):
            message||start)+'</div>'+
        btn('explain','Spiega una mossa','wide')+
        '<p class="note">'+reward()+'</p>'+
        '<details><summary>Come si gioca</summary>'+Impara.button+rules()+'</details>');
    }
    function play(){
      if(sky){
        const counter='<b><span class="tower-icon" aria-hidden="true"></span>'+state.cells.filter(Boolean).length+' / '+state.cells.length+'</b>';
        return menu(counter)+(state.done?victory():'')+field.play(advice)+(state.done?finish():
          '<p class="note">'+reward()+'</p>');
      }
      if(!city)return sitePlay();
      const placed=state.cells.filter(v=>v===1).length;
      const lost=state.hit!==undefined;
      const tip=step&&!step.error&&!step.trial?
        advice(step.remove?'Tocca la × per toglierla.':step.value===1?'Due tocchi nel cerchio per la casa.':'Un tocco nel cerchio per la ×.',message):
        message||'Metti una × dove sai che non può stare una casa.';
      const status=lost?'<div class="meadow-win" role="alert">Partita conclusa con le regole precedenti. '+state.reason.replaceAll('<','&lt;')+' Le case chiare mostrano quelle che mancavano. Nessun premio.</div>':
        state.done?victory():
        '<div class="meadow-guide tap-guide"><span><b>1 tocco</b> Metti o togli ×</span><span><b>2 tocchi</b> Metti casa</span></div>'+
        '<div class="district-rule">'+districtRule()+'</div>';
      return menu('<b><span class="villa" aria-hidden="true"></span> '+placed+' / '+board.flowers.length+'</b>')+
        status+'<div class="meadow-board'+(board.n>=8?' advanced':'')+'" style="--n:'+board.n+'">'+Quartieri.cells(board,state)+'</div>'+
        (state.done?finish():
        '<div class="meadow-msg" role="status">'+tip+'</div>'+
        '<div class="meadow-tools reasoning">'+btn('explain','Spiega una mossa')+btn('undo','Annulla ×')+'</div>'+
        '<p class="note">'+reward()+'</p><details><summary>Come si gioca</summary>'+Impara.button+rules()+'</details>');
    }
    // The DOM may already be translated. Rebuild the source label from play state.
    function updatePlotLabel(tile){
      const i=Number(tile.dataset.cell);
      tile.setAttribute('aria-label',Quartieri.cellLabel(board,state,i)+(logic.fixed.has(i)?', indizio iniziale':''));
    }
    function mark(path,value,tap=false){
      const simple=!step&&!temporary;
      const changed=path.filter(i=>state.cells[i]!==value&&state.cells[i]!==1);
      if(!changed.length)return;
      MundoPlay.cue(mode,1);
      state.undo.push({changed,value});
      for(const i of changed)state.cells[i]=value;
      const followed=step?.trial&&value===2&&changed.every(i=>step.targets.includes(i));
      if(followed)step.targets=step.targets.filter(i=>!state.cells[i]);
      if(!followed||!step.targets.length)step=null;
      message=step?explain(step):followed?'Esatto! Nessuna casa può stare lì.':'';
      if(!persist())return;
      if(simple&&!temporary){
        for(const i of changed){
          const tile=root.querySelector('[data-cell="'+i+'"]');
          tile.querySelector('.mark').textContent=value?'×':'';
          updatePlotLabel(tile);
        }
        root.querySelector('[data-meadow=undo]').disabled=false;
        root.querySelector('.meadow-msg').textContent='Tocca di nuovo una × per toglierla.';
        return;
      }
      if(!tap){render();return;}
      // Preserve pointer handlers between the two taps.
      const el=root.querySelector('[data-cell="'+path[0]+'"]');
      updatePlotLabel(el);
      root.querySelector('[data-meadow=undo]').disabled=false;
      root.querySelector('.meadow-msg').textContent=message||'Tocca di nuovo una × per toglierla.';
      if(step){el.classList.remove('deduced','trial-cross');return;}
      root.querySelectorAll('.premise,.deduced,.bad-choice').forEach(b=>{
        if(b!==el&&b.matches('.plot.deduced,.plot.bad-choice'))updatePlotLabel(b);
        b.classList.remove('premise','deduced','bad-choice','trial-cross');
      });
      root.querySelector('[data-meadow=explain]').textContent='Spiega una mossa';
    }
    function place(i,double=false){
      if(state.done||state.cells[i]===1)return;
      date=day();step=null;message='';
      if(double)state.undo.pop();
      if(board.flowers.includes(i)){
        state.cells[i]=1;
        if(board.flowers.every(j=>state.cells[j]===1)){
          win();
        }
      }else{
        state.errors++;state.cells[i]=2;
        const {n,zones}=board,row=j=>Math.floor(j/n);
        const placed=board.ids.filter(j=>state.cells[j]===1);
        const neighbor=placed.find(j=>Math.abs(row(i)-row(j))<=1&&Math.abs(i%n-j%n)<=1);
        const quota=board.advanced?2:1;
        const full=test=>placed.filter(test).length===quota;
        const proof=logic.moves(state.cells.map((v,j)=>v===1||v===2&&j!==i&&!board.flowers.includes(j)?v:0)).get(i);
        const reason=neighbor!==undefined?'Toccherebbe la casa evidenziata.':
          full(j=>row(j)===row(i))?'La riga è già completa.':
          full(j=>i%n===j%n)?'La colonna è già completa.':
          full(j=>zones[i]===zones[j])?'Il quartiere è già completo.':
          (proof?.trial?proof.why:proof?explain(proof):'Con una casa qui non puoi completare la griglia. Prova “Spiega una mossa”.');
        step={error:true,targets:[i],context:neighbor!==undefined?[neighbor]:proof?.context||placed.filter(j=>row(j)===row(i)||i%n===j%n||zones[i]===zones[j])};
        message='Casa errata. '+reason;
      }
      for(const op of state.undo)op.changed=op.changed.filter(j=>j!==i);
      state.undo=state.undo.filter(op=>op.changed.length);
      if(state.done){delete state.undo;root.scrollTop=0;}
      if(!persist())return;
      render();
      if(!state.done)MundoPlay.cue(mode,step?.error?6:3,true);
      if(!step?.error)root.querySelector('[data-cell="'+i+'"] .villa')?.classList.add('mc-built');
    }
    const points=()=>Math.max(10,100*(level+1)-10*state.errors);
    function highlightSources(proof){
      for(const [j,source] of proof.sources.entries()){
        const el=root.querySelector('[data-check="'+source.key+'"]');
        el.classList.add('proof-source');
        if(j)el.classList.add('mine-second');
      }
    }
    function reviewStep(index){
      const proof=review.steps[index];
      review.index=index;
      root.querySelectorAll('.proof-source,.proof-target').forEach(el=>el.classList.remove('proof-source','proof-target','mine-second'));
      for(const node of root.querySelectorAll('.proof-before'))node.classList.remove('proof-before');
      for(const prior of review.steps.slice(0,index)){
        for(const i of prior.targets)root.querySelector('[data-cell="'+i+'"]')?.classList.add('proof-before');
      }
      highlightSources(proof);
      const targets=proof.sources.length===1?proof.sources[0].free:proof.targets;
      for(const i of targets)root.querySelector('[data-cell="'+i+'"]').classList.add('proof-target');
      if(window.Salone?.settings.moves!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        for(const el of root.querySelectorAll('.proof-source,.proof-target')){
          el.animate?.([{transform:'scale(1)'},{transform:'scale(.89)'},{transform:'scale(1)'}],
            {duration:420,delay:el.classList.contains('proof-source')?0:340});
        }
      }
      const final=index===review.steps.length-1;
      root.querySelector('.site-reason').textContent=field.explain(proof)+(final?
        ' La casella rossa andava segnata.':proof.value===1?' Le caselle tratteggiate contengono bombe.':' Le caselle tratteggiate sono sicure.');
      const nav=root.querySelector('.proof-nav');
      if(nav){
        nav.querySelector('b').textContent=(index+1)+' / '+review.steps.length;
        nav.firstElementChild.disabled=index===0;
        nav.lastElementChild.disabled=final;
      }
    }
    let activeGame,reviewTimer;
    function stopReview(){
      clearTimeout(reviewTimer);reviewTimer=null;
      const button=root.querySelector('[data-meadow=review]');
      if(button)button.textContent='Rivedi l’errore';
    }
    function replayLoss(button){
      if(reviewTimer){stopReview();return;}
      const loss=review;
      function advance(i){
        if(!button.isConnected||review!==loss||document.hidden||i>=loss.steps.length){stopReview();return;}
        reviewStep(i);
        button.textContent='Ferma';
        const words=root.querySelector('.site-reason').innerText.split(/\s+/).length;
        reviewTimer=setTimeout(()=>advance(i+1),Math.max(2300,Math.min(6000,words*245)));
      }
      advance(0);
    }
    function render(focus){
      if(reviewTimer)stopReview();
      clearTimeout(progressTimer);inspecting=null;
      if(sky&&activeGame===state&&!state.done&&screen==='play'&&!temporary){
        field.play(advice,root.querySelector('.sky-map'));
        const built=state.cells.filter(Boolean).length;
        const progress=root.querySelector('.arc-progress');
        if(progress.getAttribute('aria-valuenow')!==String(built)){
          progress.setAttribute('aria-valuenow',built);
          progress.firstElementChild.style.width=100*built/state.cells.length+'%';
          root.querySelector('.game-options summary b').lastChild.textContent=built+' / '+state.cells.length;
        }
        const note=root.querySelector(':scope > .note'),value=reward();
        if(note.textContent!==value)note.textContent=value;
        if(focus)root.querySelector(focus)?.focus({preventScroll:true});
        return;
      }
      const finished=screen==='play'&&state.done&&activeGame===state;
      activeGame=screen==='play'&&!state.done?state:null;
      root.innerHTML=(screen==='play'?play():ranking())+
        (temporary?'<p>Memoria del browser non disponibile. Risultati temporanei.</p>':'');
      if(screen==='play'&&state.done){
        const valid=!assisted(state)&&!state.replayOnly&&state.hit===undefined&&state.points>0;
        const path=Number.isInteger(state.seed)?'#sfida-'+(state.version||1)+'-'+(mode==='prato'?'miccia':mode)+'-'+level+'-'+state.seed.toString(16).padStart(8,'0'):'';
        const mission=valid&&finished?Circuito.finish(house.number,mode,state.seed,state.points):'';
        MundoPlay.actions(root.querySelector('.finish-actions'),{mission,id:mode,title:gameName,rank:true,team:house.number,
          result:state.hit!==undefined?'Da riprovare':valid?state.points+' punti':assisted(state)?'Allenamento':'Completato',
          detail:levels[level]+' · '+(board.n||0)+' × '+board.n,value:valid?state.points:0,noMedal:!valid,date:state.finishedOn,path});
        if(finished)MundoPlay.cue(mode,state.hit===undefined?5:6,true);
      }
      if(finished){
        focus=null;
        window.FinePartita(root.closest('.cup-window')||root);
      }
      const options=root.querySelector('.game-options');
      // Keep landscape layout on browsers without the CSS :has() selector.
      root.classList.toggle('mc-board-layout',screen==='play');
      if(options)options.ontoggle=()=>{
        if(!root.contains(options))return;
        root.classList.toggle('mc-board-layout',screen==='play'&&!options.open);
        lastTap=null;
        if(options.open){
          date=day();
          options.querySelector('.game-choices').innerHTML=choices();
          root.scrollTop=0;
        }
      };
      if(sky){
        if(focus)root.querySelector(focus)?.focus({preventScroll:true});
        return;
      }
      if(screen==='play'&&review?.steps.length)reviewStep(review.steps.length-1);
      if(screen==='play'&&!state.done){
        root.querySelectorAll('[data-cell]').forEach(el=>{
          const i=Number(el.dataset.cell);
          if(logic.fixed.has(i)){
            el.classList.add('given');
            el.disabled=true;
            el.setAttribute('aria-label',el.getAttribute('aria-label')+', indizio iniziale');
          }
          if(step?.targets.includes(i)){
            el.classList.add(step.error?'bad-choice':'deduced');
            el.setAttribute('aria-label',el.getAttribute('aria-label')+(step.error?', errore':', mossa suggerita'));
          }
          else if(step?.context.includes(i))el.classList.add('premise');
        });
        if(step&&!step.error)root.querySelector('[data-meadow=explain]').textContent=city?'Chiudi aiuto':'Nascondi spiegazione';
        if(step?.trial){
          if(step.trial.index<step.context.length){
            Quartieri.preview(root,step);
            root.querySelector(focus||'.trial-next')?.focus({preventScroll:true});
            return;
          }
          root.querySelectorAll('.deduced').forEach(el=>el.classList.add('trial-cross'));
        }
        if(city){
          const grid=root.querySelector('.meadow-board');
          Quartieri.gestures(grid,state,board.n,place,mark);
          grid.onkeydown=e=>{
            if(e.key==='Enter'&&e.target.matches('[data-cell]')){
              e.preventDefault();if(!e.repeat)place(Number(e.target.dataset.cell));
            }
          };
        }
        if(!city){
          if(step){
            highlightSources(step);
            const grid=root.querySelector('.meadow-board');
            grid.classList.add('mine-guide');
            const [a,b]=step.sources;
            for(const i of step.focus){
              const el=grid.querySelector('[data-cell="'+i+'"],[data-check="numero'+i+'"]');
              el.classList.add('mine-context');
              if(b&&a.free.includes(i)&&b.free.includes(i))el.classList.add('mine-shared');
            }
            const target=grid.querySelector('.deduced');
            target.classList.add(step.open?'mine-open':step.remove?'mine-remove':'mine-flag');
            target.setAttribute('aria-describedby','meadow-action');
          }else checkMarks();
        }
        if(!city)root.querySelector('.meadow-board').onkeydown=e=>{
          if(e.key==='Enter'&&e.target.matches('[data-cell]')){
            e.preventDefault();
            if(!e.repeat)mineMove(Number(e.target.dataset.cell),true);
          }
        };
        if(city&&!state.undo?.length)root.querySelector('[data-meadow=undo]').disabled=true;
      }
      if(!city&&!state.done&&!step&&screen==='play'){
        for(const hint of root.querySelectorAll('.meadow-board span[data-check]')){
          hint.tabIndex=0;hint.setAttribute('role','button');hint.setAttribute('aria-pressed','false');
        }
      }
      if(focus)root.querySelector(focus)?.focus({preventScroll:true});
    }
    function mineMove(slot,open,time){
      date=day();
      clearInspection();
      const simple=!step&&!temporary;
      const opening=step?.open&&step.targets[0]===slot&&!open&&time!==undefined;
      if(!opening)step=null;
      // The first tap toggles the mark immediately. Restore the original
      // value before opening so an already marked cell stays protected.
      if(time!==undefined&&lastTap?.slot===slot&&time-lastTap.time<=400){
        state.cells[slot]=lastTap.before;
        step=null;open=true;
      }
      lastTap=!open&&time!==undefined?{slot,time,before:state.cells[slot]}:null;
      message=field.move(slot,!open);
      if(!state.done)MundoPlay.cue(mode,open?3:1,open);
      if(opening&&step){
        // The intermediate mark is real. If the second tap doesn't come,
        // explain how to remove the mark before trying again.
        const first=lastTap;
        step=null;
        if(!first.before)setTimeout(()=>{
          if(lastTap!==first||screen!=='play'||!root.isConnected)return;
          message='Un tocco ha messo un segno. Toglilo con un tocco, poi fai due tocchi rapidi per aprire.';
          const box=root.querySelector('.meadow-msg');
          if(box)box.textContent=message;
        },420);
      }
      if(!state.done&&field.won()){
        win();
      }
      if(state.done){lastTap=null;root.scrollTop=0;}
      if(!persist())return;
      // A single tap only toggles a mark. Keep the same target under the
      // finger for the second tap, including when a warning was visible.
      if(simple&&!open&&!state.done&&!temporary){
        const el=root.querySelector('[data-cell="'+slot+'"]'),marked=state.cells[slot]===1;
        el.classList.toggle('occupied',marked);
        el.innerHTML=marked?icon:'';
        el.setAttribute('aria-label','Riga '+(1+Math.floor(slot/board.n))+', colonna '+(slot%board.n+1)+(marked?', segno':', coperta'));
        const count=state.cells.filter(v=>v===1).length;
        root.querySelector('.game-options summary b').lastChild.textContent=' '+count+' / '+board.flowers.length;
        clearProgress();
        root.querySelector('.meadow-msg').textContent=message;
        checkMarks(slot);
        return;
      }
      render('[data-cell="'+slot+'"]');
    }
    function towerMove(command,value){
      date=day();
      const before=state.undo?.length;
      let focus=field.move(command,value);
      if(before!==state.undo?.length)MundoPlay.cue(mode,command==='floor'?3:1,true);
      if(!state.done&&!['cell','edge','pencil'].includes(command)){
        if(!state.cells.includes(0)&&field.won()){
          win();root.scrollTop=0;focus=null;
          delete state.undo;delete state.redo;
        }
        if(!persist())return;
      }
      render(focus);
    }
    let inspecting,oldMessage;
    function clearInspection(){
      if(!inspecting)return;
      inspecting.setAttribute('aria-pressed','false');
      for(const el of root.querySelectorAll('.mc-source,.mc-counted'))el.classList.remove('mc-source','mc-counted');
      const box=root.querySelector('.meadow-msg');
      if(box&&inspecting.isConnected)box.textContent=oldMessage;
      inspecting=null;
    }
    function inspect(el){
      const same=inspecting===el;
      clearInspection();
      if(step||state.done)return;
      if(same){checkMarks();return;}
      clearProgress();
      const {area:ids,limit:total}=field.reading(el.dataset.check);
      const marked=ids.filter(i=>state.cells[i]===1).length;
      const box=root.querySelector('.meadow-msg');
      oldMessage=box.textContent;inspecting=el;
      el.setAttribute('aria-pressed','true');el.classList.add('mc-source');
      for(const i of ids)root.querySelector('[data-cell="'+i+'"],[data-check="numero'+i+'"]')?.classList.add('mc-counted');
      box.textContent='Nelle caselle blu '+(total===0?'non ci sono bombe':total===1?'c’è 1 bomba':'ci sono '+total+' bombe')+
        '. '+(marked===0?'Nessun segno.':marked===1?'Hai messo 1 segno.':'Hai messo '+marked+' segni.');
      lastTap=null;
    }
    root.onkeydown=e=>{
      if(e.target.matches('[role=button][data-check]')&&['Enter',' '].includes(e.key)){
        e.preventDefault();if(!e.repeat)inspect(e.target);return;
      }
      if(e.key==='Escape'){
        const menu=root.querySelector('.game-options[open]');
        if(menu){menu.open=false;menu.querySelector('summary').focus();root.scrollTop=0;}
      }
      if(sky&&screen==='play'&&!state.done&&!root.querySelector('.game-options[open]')&&
        !e.altKey&&!e.target.matches('input')){
        const key=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
        const command=ctrl?(key==='z'?(e.shiftKey?'redo':'undo'):key==='y'?'redo':null):
          ['backspace','delete','0'].includes(key)?'erase':key==='m'?'pencil':
          /^[1-6]$/.test(key)&&Number(key)<=board.n?'floor':null;
        if(command){
          e.preventDefault();
          if(!e.repeat)towerMove(command,Number(key));
          return;
        }
      }
      const tile=e.target.closest('[data-cell]');
      if(!tile||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      const n=board.n,start=Number(tile.dataset.cell);
      const delta={ArrowUp:-n,ArrowDown:n,ArrowLeft:-1,ArrowRight:1}[e.key];
      for(let i=start+delta;i>=0&&i<n*n;i+=delta){
        if(Math.abs(delta)===1&&Math.floor(i/n)!==Math.floor(start/n))break;
        const next=root.querySelector('[data-cell="'+i+'"]:enabled');
        if(next){if(sky)towerMove('cell',i);else next.focus();break;}
      }
    };
    root.onclick=e=>{
      if(e.target.matches('[role=button][data-check]')){inspect(e.target);return;}
      const b=e.target.closest('button');
      if(!b||b.disabled||b.dataset.do==='learn')return;
      if(b.hasAttribute('data-why')){
        if(step?.example){
          step=step.example;
          step.trial.index=0;
          step.trial.example=Quartieri.comparison(board,state.cells,step.context);
          step.targets=step.trial.example.common;
          message=explain(step);
          render('.trial-next');
          return;
        }
        const reason=b.closest('.game-tip').querySelector('span');
        reason.hidden=!reason.hidden;
        b.setAttribute('aria-expanded',String(!reason.hidden));
        b.textContent=reason.hidden?'Perché?':'Nascondi';
        return;
      }
      if(b.hasAttribute('data-trial')&&step?.trial){
        step.trial.index=Number(b.dataset.trial);
        if(step.trial.index===step.context.length){
          delete step.trial.show;
          render('.deduced');
        }else{
          step.trial.show(step.trial.index);
          if(!b.hasAttribute('data-cell'))root.querySelector('.trial-next').focus({preventScroll:true});
        }
        return;
      }
      if(b.dataset.meadow==="review"){replayLoss(b);return;}
      if(b.dataset.proof){stopReview();reviewStep(review.index+Number(b.dataset.proof));return;}
      const action=b.dataset.meadow;
      date=day();
      if(action==='share'){share(b);return;}
      if(action==='daily'){message='';startChallenge(dailySeed()%5,dailySeed());return;}
      if((action==='explain'||sky&&b.dataset.tower==='check')&&!state.done&&(!step||step.error)&&!assisted(state)){
        const localize=t=>window.GameI18n?.t(t)??t;
        if(!confirm(localize('Passare in allenamento? Con gli aiuti questa partita vale 0 punti e 0 EXP e non entra in classifica.')+
          (book(house)[date+'/'+level]?.done?'':localize(' Potrai ancora vincere il premio di oggi in una nuova partita senza aiuti.'))))return;
      }
      message='';
      if(action){lastTap=null;if(action!=='explain')step=null;}
      if(['play','today','total'].includes(action)){
        screen=action;root.scrollTop=0;render();return;
      }
      if(action?.startsWith('level')){openGame(Number(action.at(-1)),false);return;}
      if(action?.startsWith('resume')){openGame(Number(action.slice(6)),true);return;}
      if(sky&&screen==='play'){
        if(b.dataset.edge!==undefined)towerMove('edge',Number(b.dataset.edge));
        else if(b.dataset.cell!==undefined)towerMove('cell',Number(b.dataset.cell));
        else if(!state.done&&b.dataset.tower)towerMove(b.dataset.tower);
        else if(!state.done&&b.dataset.floor)towerMove('floor',Number(b.dataset.floor));
        else if(!state.done&&action==='explain')towerMove('explain');
        return;
      }
      if(screen!=='play'||state.done)return;
      const slot=Number(b.dataset.cell);
      if(!city){
        if(Number.isInteger(slot))mineMove(slot,false,e.detail?e.timeStamp:undefined);
        else if(action==='explain'){
          step=step?null:field.hint();
          if(step){
            state.helps=(state.helps||state.hints||0)+1;
            if(!persist())return;
          }
          message=step?step.why:'';
          render('[data-meadow="explain"]');
        }
        return;
      }
      if(Number.isInteger(slot)){
        if(e.detail===0)mark([slot],state.cells[slot]===2?0:2);
        return;
      }
      if(action==='explain'){
        if(step&&!step.error)step=null;
        else{
          const wrong=board.flowers.find(i=>state.cells[i]===2);
          if(wrong!==undefined){
            step={targets:[wrong],context:[],remove:true};
            message='Su questo terreno serve una casa.';
          }else{
            const proof=logic.moves(state.cells,true).values().next().value;
            // Show one move first. Keep all alternatives for the optional preview.
            step=proof&&{...proof,targets:proof.targets.slice(0,1),trial:null,example:proof.trial&&proof};
            if(step)message=explain(step);
          }
          if(step)state.helps=(state.helps||state.hints||0)+1;
        }
      }else if(action==='undo'){
        const op=state.undo.pop();
        if(op)for(const i of op.changed)state.cells[i]=op.value?0:2;
      }else return;
      if(!persist())return;
      render(step?.trial?'.trial-next':'[data-meadow="'+action+'"]');
    };
    const list=games(),current=list.find(s=>!s.done);
    if(challenge)startChallenge(challenge.level,challenge.seed,challenge.version||1);
    else if(current)openGame(current.id,true);
    else openGame(list[0]?.level??0,false);
  }
  return {mount,levels,siteCells};
})();
