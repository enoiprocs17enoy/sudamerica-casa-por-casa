'use strict';
window.Viale=(()=>{
  const rules='<p>Tocca un terreno, poi scegli i piani della casa. In ogni riga e colonna usa tutte le altezze una volta sola. Da tastiera usa i numeri per costruire, M per la matita e Canc per cancellare.</p>'+
    '<p>I numeri sul bordo dicono quante case devi vedere da quel lato. Una casa alta nasconde quelle più basse dietro di sé. Tocca una freccia per evidenziare la riga o la colonna. Se manca il numero, da quel lato non hai vincoli.</p>'+
    '<p>Puoi cambiare o cancellare ogni casa senza lucchetto. Con Matita annoti più altezze su un terreno. Tocca di nuovo Matita per scegliere quella definitiva. Le due frecce sotto i numeri annullano e ripetono le mosse.</p>'+
    '<p>Gli errori restano nascosti. Se la griglia è piena ma non è corretta, puoi ancora modificarla. Solo alla vittoria scopri il punteggio. Ogni altezza sbagliata costa 10 punti, fino a un minimo di 10. Appunti, annullamenti e ripetizioni sono gratuiti.</p>'+
    '<p>Controlla mostra le case da correggere. Aiuto spiega una mossa. Se usi uno dei due, giochi in allenamento senza premi.</p>';
  const floors=h=>h===1?'1 piano':h+' piani';
  const from=(b,e)=>e<2*b.n?(e%2?'Da destra':'Da sinistra'):(e%2?'Dal basso':'Dall’alto');
  // Orthographic camera. All vertices use the same local axes (width, height,
  // depth). Cache the six possible models per board size, including the eaves.
  const buildings=new Map();
  function home(h,n){
    const id=n+'-'+h;
    if(buildings.has(id))return buildings.get(id);
    const project=([x,y,z])=>[+(40+x+z*.6).toFixed(2),+(89+x*.12-y-z*.32).toFixed(2)].join(',');
    const face=(color,points,stroke=0)=>
      '<polygon fill="'+color+'" points="'+points.map(project).join(' ')+'"'+
      (stroke?' stroke="#3b1a68" stroke-width="'+stroke+'"':'')+'/>';
    const height=26+40*(h-1)/(n-1),rise=height/h;
    const rect=(x1,y1,x2,y2,z)=>[[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z]];
    const side=(x,y1,y2,z1,z2)=>[[x,y1,z1],[x,y1,z2],[x,y2,z2],[x,y2,z1]];
    let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke-linejoin="round" fill="none">'+
      '<ellipse cx="52" cy="88" rx="43" ry="8" fill="#341351" opacity=".19"/>'+
      face('#fffcdf',rect(-28,0,28,height,0),2.6)+
      face('#b599e5',side(28,0,height,0,31),2.6);
    for(let i=0;i<h;i++){
      const lo=i*rise,hi=lo+rise;
      svg+='<g class="sky-storey">'+
        face('#ffc053',rect(-27,lo+1,27,lo+2.6,0))+
        face('#7655b6',side(28,lo+1,lo+2.6,1,30));
      const bottom=lo+rise*.26,top=hi-rise*.17;
      for(const x of [-24,15]){
        svg+=face('#4c3593',rect(x,bottom,x+9,top,0))+
          face('#78e4ff',rect(x+1.6,bottom,x+9,top-1.6,0));
      }
      svg+=face('#45247e',side(28,bottom,top,7,24))+
        face('#85e0ff',side(28,bottom,top-1.4,9,24))+
        face('#e2faff',side(28,top-2.5,top-1.4,9,24))+'</g>';
    }
    const ridge=height+11;
    svg+=face('#ffda71',[[-30,height,0],[0,ridge,0],[30,height,0]],2)+
      face('#ed7915',[[0,ridge,0],[0,ridge,31],[32,height,31],[32,height,0]],2.5)+
      face('#ffbe23',[[-32,height,0],[-32,height,31],[0,ridge,31],[0,ridge,0]],2.5)+
      face('#ffdc56',[[-33,height,0],[0,ridge+2,0],[33,height,0],[33,height-5,0],[0,ridge-3,0],[-33,height-5,0]],2)+'</svg>';
    // The projected facade is shared, even during construction. Reveal
    // its floors with a stepped clip instead of rebuilding polygons on a tap.
    const picture='<img alt="" src="data:image/svg+xml,'+encodeURIComponent(svg)+'">';
    const html='<span class="sky-home" style="--middle:'+(84-height/2)+'%;--height:'+height+'%;--floors:'+h+
      '" aria-hidden="true">'+picture+'<b>'+h+'</b></span>';
    buildings.set(id,html);
    return html;
  }
  const t=text=>window.GameI18n?.t(text)??text;
  // Read only what has actually been built. A blank or a pencil mark is
  // transparent. A house of equal height stays behind the nearer one.
  function sight(b,cells,edge,limit=b.n){
    const steps=[],groups=[];
    let high=0;
    for(const i of b.road(edge).slice(0,limit)){
      const h=cells[i];
      if(!h){steps.push({i});continue;}
      const visible=h>high;
      if(visible){high=h;groups.push({h,behind:[]});}
      else groups[groups.length-1].behind.push(h);
      steps.push({i,visible,order:groups.length,blocker:visible?0:high});
    }
    return {steps,groups,edge};
  }
  function explain(view,notes){
    const blocks=view.groups.filter(group=>group.behind.length);
    if(blocks.length===1&&blocks[0].behind.length===1){
      return t('La casa da {a} copre quella da {b}.').replace('{a}',blocks[0].h).replace('{b}',blocks[0].behind[0]);
    }
    if(blocks.length&&view.groups.length===1)return t('La prima casa copre tutte le altre.');
    if(blocks.length)return blocks.map(({h,behind})=>t('{a} copre {b}').replace('{a}',h).replace('{b}',behind.join(', '))).join(' · ');
    if(view.steps.some(s=>notes?.[s.i]))return t('Gli appunti non sono case.');
    if(!view.groups.length)return t('Qui non ci sono ancora case.');
    if(view.groups.length===1)return t('Vedi la prima casa.');
    return t('Ogni casa supera le precedenti.');
  }
  function eye(visible){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round">'+
      '<path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3" fill="white"/>'+
      (visible?'':'<path d="M3 2L21 22"/>')+'</svg>';
  }
  function beam(b,view,step){
    if(!step)return '';
    const turn=(view.edge<b.n*2?0:90)+(view.edge%2)*180;
    const pos=view.steps.indexOf(step),held=view.held||0;
    return '<span class="sky-beam'+(pos<held?' sky-counted':'')+'" aria-hidden="true" style="--turn:'+turn+'deg;--delay:'+
      155*Math.max(0,pos-held)+'ms"><i></i>'+
      (step.visible===undefined?'':'<b>'+eye(step.visible)+'</b>')+'</span>';
  }
  function reading(b,view,notes){
    const goal=b.edges[view.edge],count=view.groups.length;
    return '<div class="sky-read" data-i18n-skip><div><span>'+t(from(b,view.edge))+'</span>'+
      '<strong>'+t('Vedi ora')+' '+count+'</strong><span>'+(goal?t('Obiettivo')+' '+goal:t('senza indizio'))+
      '</span></div><b>'+explain(view,notes)+'</b></div>';
  }
  function map(b,v,grid){
    const {n,edges}=b,{cells,edge,pick,errors,cross}=v;
    const line=b.road(edge);
    const corner='<span aria-hidden="true"></span>';
    function flag(e){
      const target=edges[e],axis=e<n*2?'Riga':'Colonna',num=Math.floor(e/2)%n+1;
      const active=e===edge;
      const label=t(from(b,e))+', '+t(axis)+' '+num+', '+(target?t('Obiettivo')+' '+target:t('senza indizio'));
      return '<button type="button" data-i18n-skip class="sky-edge side-'+(e<n*2?'h':'v')+(e%2?' reverse':'')+(active?' watching':'')+
        '" data-check="vista'+e+'" data-edge="'+e+'" aria-label="'+label+'" aria-pressed="'+active+'">'+
        '<b>'+(target||'')+'</b><i style="--turn:'+((e<n*2?0:90)+(e%2)*180)+'deg"></i></button>';
    }
    const ids=Array.from({length:n},(_,i)=>i);
    const border=side=>corner+ids.map(i=>flag(2*(n+i)+side)).join('')+corner;
    function lot(i,el){
      const h=cells[i],selected=pick===i,err=errors?.includes(i),mask=v.notes?.[i],given=v.given?.[i];
      const watched=line.includes(i)||cross&&i%n===pick%n;
      const step=v.sight?.steps.find(s=>s.i===i);
      const mark=step?.visible===undefined?'':step.visible?' sky-visible':' sky-behind';
      const style=(v.hint===i?' sky-target':'')+(watched?' in-view':'')+(selected?' chosen':'')+(err?' invalid':'')+
        (given?' sky-fixed':'')+(v.last===i?' rising':'')+mark;
      const label=t('Riga')+' '+(1+Math.floor(i/n))+', '+t('Colonna')+' '+(1+i%n)+', '+
        (h?t(floors(h)):mask?t('Appunti')+' '+candidates(mask,n).filter(Boolean).join(', '):t('terreno libero'))+
        (given?', '+t('Casa fissa'):'')+(err?', '+t('Altezza errata'):'')+
        (step?.visible?', '+t('Visibile')+' '+step.order:step?.blocker?', '+t('Coperta dalla casa da {a}').replace('{a}',step.blocker):'');
      const content=()=>h?home(h,n):mask?notesHTML(mask,n):selected?'<span aria-hidden="true">+</span>':'';
      const face=h?String(h):mask?String(-mask):selected?'+':'0';
      if(el){
        if(el.className!=='sky-lot'+style)el.className='sky-lot'+style;
        if(el.getAttribute('aria-pressed')!==String(selected))el.setAttribute('aria-pressed',selected);
        if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
        // Keep the 3D building, its floors and keyboard focus intact while
        // inspecting another street. Removing a beam cancels its motion.
        if(el.dataset.face!==face){el.dataset.face=face;el.innerHTML=content();}
        else if(el.lastElementChild?.classList.contains('sky-beam'))el.lastElementChild.remove();
        if(step)el.insertAdjacentHTML('beforeend',beam(b,v.sight,step));
        return;
      }
      return '<button type="button" class="sky-lot'+style+'" data-i18n-skip data-cell="'+i+'" data-face="'+face+
        '" aria-pressed="'+selected+'" aria-label="'+label+'">'+content()+beam(b,v.sight,step)+'</button>';
    }
    if(grid){
      for(const el of grid.querySelectorAll('[data-cell]'))lot(Number(el.dataset.cell),el);
      for(const el of grid.querySelectorAll('[data-edge]')){
        const active=Number(el.dataset.edge)===edge;
        if(active===el.classList.contains('watching'))continue;
        el.classList.toggle('watching',active);
        el.setAttribute('aria-pressed',active);
      }
      return;
    }
    return border(0)+ids.map(r=>flag(2*r)+ids.map(c=>lot(n*r+c)).join('')+flag(2*r+1)).join('')+border(1);
  }
  function pressed(h,edit){
    return edit.pencil?!!(edit.notes&(1<<(h-1))):edit.h===h;
  }
  function buttonState(el,disabled,active,suggest){
    if(el.disabled!==disabled)el.disabled=disabled;
    if(active!==undefined&&el.getAttribute('aria-pressed')!==String(active))el.setAttribute('aria-pressed',active);
    if(suggest!==undefined)el.classList.toggle('sky-press',suggest);
  }
  function keys(n,locked=false,edit,existing){
    const digitsLocked=locked||!!(edit?.pencil&&edit.h);
    const eraseLocked=locked||!(edit?.h||edit?.notes);
    if(existing){
      for(const el of existing.children){
        const h=Number(el.dataset.floor);
        if(h)buttonState(el,digitsLocked,pressed(h,edit),edit.suggest===h);
        else buttonState(el,eraseLocked,undefined,edit.suggest==='erase');
      }
      return;
    }
    const digits=Array.from({length:n},(_,j)=>{
      const h=j+1,active=edit&&pressed(h,edit);
      return '<button type="button" '+(edit?.suggest===h?'class="sky-press" ':'')+(digitsLocked?'disabled ':'')+'data-floor="'+h+'" data-check="piano'+h+
        '" aria-label="'+floors(h)+'"'+(edit?' aria-pressed="'+active+'"':'')+'><b>'+h+'</b></button>';
    }).join('');
    const erase=edit?'<button type="button" '+(edit.suggest==='erase'?'class="sky-press" ':'')+'data-tower="erase" aria-label="Cancella casa o appunti" title="Cancella casa o appunti" '+
      (eraseLocked?'disabled':'')+'><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M9 5h13v14H9l-7-7zM12 9l6 6m0-6-6 6"/></svg></button>':'';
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
    let pick,help,last,looking=false,pencil=false,fixed=false;
    const cellFocus=i=>'[data-cell="'+i+'"]';
    const editable=i=>i!==undefined&&!state.done&&!b.given[i];
    const won=()=>cells.every((v,i)=>v===b.answer[i]);
    function select(i){
      edge=2*(edge<n*2?Math.floor(i/n):n+i%n)+edge%2;
      fixed=!!b.given[i];
      pick=editable(i)?i:undefined;
    }
    function tools(existing){
      const empty=!cells.some((v,i)=>v&&!b.given[i]);
      const check=help?.check?'Chiudi':'Controlla';
      const explain=help&&!help.check?'Chiudi':'Aiuto';
      const description=help&&!help.check?'Chiudi aiuto':'Spiega una mossa';
      if(existing){
        const [back,forward,pen,verify,hint]=existing.children;
        buttonState(back,!undo.length);
        buttonState(forward,!redo.length);
        buttonState(pen,false,pencil);
        buttonState(verify,empty);
        if(verify.textContent!==t(check))verify.textContent=check;
        if(hint.textContent!==t(explain))hint.textContent=explain;
        if(hint.getAttribute('aria-label')!==t(description))hint.setAttribute('aria-label',description);
        return;
      }
      const action=(id,label,disabled,title,pressed)=>'<button type="button" data-tower="'+id+'"'+
        (disabled?' disabled':'')+(title?' aria-label="'+title+'" title="'+title+'"':'')+
        (pressed!==undefined?' aria-pressed="'+pressed+'"':'')+'>'+label+'</button>';
      return '<div class="tower-tools">'+
        action('undo','↶',!undo.length,'Annulla l’ultima mossa')+action('redo','↷',!redo.length,'Rifai la mossa annullata')+
        action('pencil','Matita',false,'Matita',pencil)+
        action('check',check,empty)+
        '<button type="button" data-meadow="explain" aria-label="'+description+'">'+explain+'</button></div>';
    }
    function status(view){
      if(help)return help.why;
      if(view)return reading(b,view,notes);
      if(fixed)return 'È una casa iniziale. Puoi cambiare solo quelle senza lucchetto.';
      if(!cells.includes(0))return 'Griglia piena, ma qualcosa non torna. Tocca una casa per correggerla.';
      if(pencil&&pick===undefined)return 'Matita attiva. Tocca un terreno per prendere appunti.';
      if(pencil)return cells[pick]?'Cancella prima la casa per prendere appunti.':
        'Matita attiva. Segna i piani possibili. Tocca di nuovo Matita per costruire.';
      if(pick===undefined)return 'Tocca un terreno vuoto. Poi scegli quanti piani costruire.';
      return cells[pick]?'Scegli un’altra altezza o usa la gomma.':'Scegli un numero che manca sia in riga sia in colonna.';
    }
    let notice;
    function play(advice,existing){
      const view={cells,edge,pick,last,notes,sight:looking?sight(b,cells,edge):null,given:b.given,errors:help?.errors,cross:help?.cross,hint:help?.i};
      const grid=existing?'':'<div class="meadow-board sky-map" style="--n:'+n+'">'+map(b,view)+'</div>';
      if(existing)map(b,view,existing);
      if(state.done)return grid;
      const style=help?' sky-help':looking?' sky-looking':!cells.includes(0)?' sky-error':'';
      const action=help?.h?'Premi '+help.h+' per costruire nel cerchio.':help?.erase?'Premi la gomma per toglierla.':'';
      const text=action&&advice?advice(action,status()):status(view.sight);
      const message='<div role="status" class="sky-note'+style+'">'+text+'</div>';
      const edit={pencil,h:cells[pick],notes:notes[pick],suggest:help?.erase?'erase':help?.h};
      if(existing){
        // Keep the keyboard in place. Replacing the whole row on every tap
        // invalidates layout, loses focus and repeats the translation pass.
        const note=existing.nextElementSibling,row=note.nextElementSibling;
        keys(n,!editable(pick),edit,row);
        tools(row.nextElementSibling);
        if(notice!==message){
          note.className='sky-note'+style;
          note.innerHTML=text;
        }
      }
      notice=message;
      if(!existing)return grid+message+keys(n,!editable(pick),edit)+tools();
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
    function correction(i){
      const h=cells[i];
      select(i);
      const duplicate=b.lines.findIndex(line=>line.includes(i)&&line.some(j=>j!==i&&cells[j]===h));
      if(duplicate>=0){
        edge=2*duplicate;
        return 'Nella '+(duplicate<n?'riga':'colonna')+' gialla ci sono due '+h+'. La casa rossa va cambiata.';
      }
      // Explain the nearest conflict with a visible clue whenever possible.
      for(const [e,total] of edges.entries()){
        if(!total)continue;
        const street=b.road(e),j=street.indexOf(i);
        if(j<0)continue;
        if(total===1&&j===0&&h<n){
          edge=e;
          return 'Da qui devi vedere una casa sola. Quella rossa è troppo bassa per coprire la casa da '+n+'.';
        }
        if(total===n&&h!==j+1){
          edge=e;
          return 'Per vederle tutte dalla freccia gialla, serve l’ordine '+street.map((_,k)=>k+1).join(' → ')+'.';
        }
      }
      return 'La casa rossa da '+floors(h)+' blocca la soluzione. Libera il posto e chiedi un’altra mossa.';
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
        const i=errors[0];
        help={errors:[i],erase:true,why:correction(i)};
      }else{
        help=Grattacieli.hint(b,cells);
        if(help){pick=help.i;edge=help.edge;}
      }
      if(help)state.helps++;
    }
    function move(command,value){
      last=undefined;fixed=false;looking=command==='edge';
      if(state.done&&command!=='edge'&&command!=='cell')return;
      if(command==='explain'||command==='check'){
        assistance(command==='check');
        return command==='check'?'[data-tower="check"]':'[data-meadow="explain"]';
      }
      if(command==='cell'&&help&&!help.check&&value===pick)return cellFocus(value);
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
        if(pencil)return cells[pick]?cellFocus(pick):write(0,notes[pick]^(1<<(value-1)));
        return write(value,0);
      }
    }
    return {play,move,won};
  }
  return {create,map,keys,rules,home,sight,explain};
})();
