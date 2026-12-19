'use strict';
// Each frame is a snapshot of a teaching board. No house account, random
// game, scores, or saved moves are needed to play a lesson.
window.Impara=(()=>{
  const button='<button type="button" class="learn-link" data-do="learn"><span aria-hidden="true">▶</span> Impara a giocare</button>';
  const houseMap='aAaaabacCaBddccbbDdcbbbeE';
  const mines=[0,5,7];
  const nearby=(i,j,n)=>Math.max(Math.abs(i%n-j%n),Math.abs(Math.floor(i/n)-Math.floor(j/n)))===1;
  function smallField(){
    const ids=Array.from({length:9},(_,i)=>i);
    return {n:3,ids,flowers:mines,clues:new Map(),
      rows:[0,1,2].map(r=>mines.filter(i=>Math.floor(i/3)===r).length),
      cols:[0,1,2].map(c=>mines.filter(i=>i%3===c).length),
      count:i=>mines.filter(j=>nearby(i,j,3)).length};
  }

  function districts(board){
    function group(title,rule,house,area,caption){
      const rest=area.filter(i=>i!==house);
      return [title,rule,[
        {text:caption,focus:area,marks:[house]},
        {text:'Qui la casa c’è già.',focus:area,marks:[house],open:rest.slice(0,1),tap:rest[0]},
        {text:'Metti una × negli altri posti.',focus:area,marks:[house],open:rest}
      ]];
    }
    const around=board.ids.filter(i=>nearby(i,17,5));
    return [
      ['Un tocco o due?','Un tocco esclude un posto con la ×. Due tocchi rapidi mettono una casa.',[
        {text:'1 tocco · Metti la ×',open:[16],tap:16},
        {text:'1 tocco · Togli la ×',tap:16,erase:true},
        {text:'2 tocchi · Metti la casa',marks:[17],tap:17,double:true}
      ]],
      group('Una casa per riga','Guarda da sinistra a destra. In ogni riga va una sola casa.',8,[5,6,7,8,9],'Questa è una riga.'),
      group('Una casa per colonna','Guarda dall’alto in basso. Anche qui ci vuole una sola casa.',1,[1,6,11,16,21],'Questa è una colonna.'),
      group('Un colore, una casa','Le caselle con la stessa lettera formano un quartiere. Ognuno ha una casa.',10,
        board.ids.filter(i=>board.zones[i]===1),'Guarda il quartiere B.'),
      ['Lascia un po’ di spazio','Le case non possono toccarsi, nemmeno per un angolo.',[
        {text:'Guarda le caselle vicine.',focus:[17,...around],marks:[17]},
        {text:'Escludi quelle di lato…',marks:[17],open:[12,16,18,22],focus:[17,...around]},
        {text:'…e anche quelle in diagonale.',marks:[17],open:around,focus:[17,...around]}
      ]],
      ['E se fosse qui?','Nel quartiere E restano due posti. Guarda le × mentre la casa si sposta.',[
        {text:'Prova il primo posto.',marks:[23],open:[18,19],focus:[18,19,23,24],cross:true},
        {text:'Ora prova il secondo.',marks:[24],open:[18,19],focus:[18,19,23,24],cross:true},
        {text:'Le × sono sempre troppo vicine!',open:[18,19],focus:[18,19,23,24],cross:true}
      ]]
    ];
  }
  function miccia(){
    const row=[0,1,2],col=[0,3,6],safe=[1,2,3,4,6,8];
    return [
      ['Un tocco o due?','Un tocco mette o toglie un segno. Due tocchi rapidi aprono una casella libera.',[
        {text:'1 tocco · Segna la bomba',marks:[0],tap:0},
        {text:'1 tocco · Togli il segno',tap:0,erase:true},
        {text:'2 tocchi · Scopri il numero',open:[1],tap:1,double:true}
      ]],
      ['I numeri viola','A sinistra contano le bombe della riga. In alto contano quelle della colonna.',[
        {text:'1 bomba in questa riga',marks:mines,focus:row,edge:'Riga0'},
        {text:'1 bomba in questa colonna',marks:mines,focus:col,edge:'Colonna0'}
      ]],
      ['I numeri chiari','Contano le bombe nelle caselle vicine, anche in diagonale.',[
        {text:'Il 3 al centro indica 3 bombe vicine.',open:[4],focus:[4]},
        {text:'Due sono di lato.',open:[4],marks:[5,7],focus:[4,5,7]},
        {text:'La terza è in diagonale.',open:[4],marks:mines,focus:[4,...mines]}
      ]],
      ['Dov’è la bomba?','Serve una bomba nella prima riga. È rimasta una sola casella coperta.',[
        {text:'Il numero viola dice 1.',open:[1,2],focus:row,edge:'Riga0'},
        {text:'È qui! Segnala con un tocco.',open:[1,2],marks:[0],tap:0,focus:row,edge:'Riga0'}
      ]],
      ['Qui puoi aprire','Il lucchetto indica una bomba certa. In questa riga ne basta una.',[
        {text:'Le altre due caselle sono sicure.',marks:[0],given:[0],focus:row,edge:'Riga0'},
        {text:'Apri con due tocchi rapidi.',marks:[0],given:[0],focus:row,edge:'Riga0',tap:1,double:true,open:[1]},
        {text:'Anche questa è sicura.',marks:[0],given:[0],focus:row,edge:'Riga0',tap:2,double:true,open:[1,2]}
      ]],
      ['Come si vince','Apri tutte le caselle sicure. Se apri una bomba, la partita finisce.',[
        {text:'Una bomba in questa colonna.',marks:[5,7],open:safe.slice(1),focus:col,edge:'Colonna0'},
        {text:'Bomba aperta · Hai perso',marks:mines,open:safe.slice(1),hit:0,tap:0,double:true},
        {text:'Riproviamo. Segna la bomba.',marks:mines,open:safe.slice(1),tap:0},
        {text:'Ultima casella sicura · Vittoria!',marks:mines,open:safe,tap:1,double:true}
      ]]
    ];
  }

  const finger='<svg class="learn-finger" aria-hidden="true" viewBox="0 0 46 52">'+
    '<path d="M12 27V7a4 4 0 0 1 8 0v12c1-5 8-4 8 1 2-4 8-2 8 2 4-2 8 0 8 5v5c0 7-5 11-6 15H18C16 39 5 35 3 28c-1-5 4-7 9-1Z" fill="#fffcf2" stroke="#35116d" stroke-width="2.8" stroke-linejoin="round"/>'+
    '<rect x="16" y="42" width="24" height="8" rx="3" fill="#ffcb36" stroke="#35116d" stroke-width="2.6"/></svg>';

  function open(parent,city,inGame,leave){
    const board=city?PartiteLogiche.decode(houseMap,true):smallField();
    const slides=city?districts(board):miccia();
    const name=city?'Quartieri':'Miccia corta';
    const dialog=document.createElement('dialog');
    dialog.className='learn';
    dialog.setAttribute('aria-label','Impara a giocare a '+name);
    dialog.innerHTML='<div class="cup-window meadow '+(city?'districts':'worksites')+'">'+
      '<div class="cup-head"><span aria-hidden="true" class="bloom-icon"><span class="'+(city?'villa':'site-icon')+'"></span></span>'+
      '<div><small>IMPARA A GIOCARE</small><strong>'+name+'</strong></div><button class="exit" data-learn="close" aria-label="Chiudi tutorial"><span>Chiudi</span></button></div>'+
      '<div class="learn-body"><div class="learn-card">'+
        '<div class="learn-top"><strong></strong><div class="learn-track" aria-hidden="true"></div><button data-learn="play"></button></div>'+
        '<div class="learn-copy"><h2 tabindex="-1" aria-describedby="learn-rule"></h2><p id="learn-rule"></p></div>'+
        '<div class="learn-stage"><div class="meadow-board" style="--n:'+(city?5:4)+'"></div></div>'+
        '<div class="learn-tip"></div></div>'+
        '<div class="learn-nav"><button data-learn="skip">Prova finale</button><button data-learn="prev">← Indietro</button><button data-learn="next"></button></div></div></div>';
    parent.append(dialog);
    const get=selector=>dialog.querySelector(selector);
    const grid=get('.meadow-board'),tip=get('.learn-tip'),title=get('h2'),copy=get('.learn-copy p');
    const play=get('[data-learn=play]'),prev=get('[data-learn=prev]'),next=get('[data-learn=next]'),skip=get('[data-learn=skip]');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let page=0,frame=0,timer,paused=reduced,stage=0,firstTap=null,start;
    const final=()=>page===slides.length;
    const target=city?16:0,finish=city?17:3;
    const tile=i=>get('[data-cell="'+i+'"],[data-check="numero'+i+'"]');

    function paint({marks=[],open=[],focus,given=[],edge,hit,tap,double,cross,erase}){
      const cells=board.ids.map(i=>marks.includes(i)?1:open.includes(i)?2:0);
      grid.innerHTML=city?Quartieri.cells(board,{cells}):Prato.siteCells(board,{cells,hit},board);
      for(const i of given)tile(i).classList.add('given');
      if(focus){
        for(const i of board.ids)tile(i).classList.add(focus.includes(i)?'learn-lit':'learn-dim');
        for(const el of grid.querySelectorAll('.quota'))el.classList.add(el.dataset.check===edge?'learn-edge':'learn-dim');
      }
      if(cross)for(const i of open)tile(i).classList.add('learn-cross');
      if(city&&!final()&&!cross&&open.length>1){
        open.forEach((i,k)=>{
          const mark=tile(i).querySelector('.mark');
          mark.classList.add('learn-new');
          mark.style.animationDelay=(k*75)+'ms';
        });
      }
      if(tap!==undefined){
        const el=tile(tap);
        el.classList.add('learn-tap');
        if(double)el.classList.add('twice');
        const before=erase?(city?'×':'<span class="site-icon"></span>'):'';
        el.insertAdjacentHTML('beforeend','<span class="learn-before'+(erase?' erase':'')+'">'+before+'</span>'+finger);
      }
    }
    function animate(){
      clearTimeout(timer);
      const frames=slides[page][2],f=frames[frame];
      paint(f);tip.textContent=f.text;
      dialog.classList.toggle('is-paused',paused);
      play.textContent=paused?'Riprendi':'Pausa';
      if(!paused)timer=setTimeout(()=>{frame=(frame+1)%frames.length;animate();},2300);
    }
    function practice(){
      const done=stage===2;
      const marks=city?[1,8,10,24]:[5,7];
      if(stage>0&&!city)marks.push(target);
      if(done&&city)marks.push(finish);
      const open=board.ids.filter(i=>!marks.includes(i)&&(i!==target||stage>0)&&(i!==finish||done));
      paint({marks,open,given:city?[]:[5,7]});
      dialog.classList.toggle('learn-won',done);
      for(const el of grid.querySelectorAll('button')){
        const i=Number(el.dataset.cell);
        el.disabled=done||(i!==finish&&(i!==target||stage>0));
        if(!el.disabled)el.classList.add('learn-free');
      }
      title.textContent=done?'Prova riuscita!':'Ora tocca a te!';
      copy.textContent=done?(city?'Hai sistemato tutte le case senza farle toccare.':'Hai segnato la bomba e aperto tutte le caselle sicure.'):
        city?(stage?'Metti la casa nell’unica casella rimasta.':'Una delle due caselle libere tocca una casa in diagonale. Metti lì la ×.'):
        (stage?'La colonna ha già la sua bomba. Apri l’ultima casella sicura.':'Nella prima riga c’è una bomba. Segnala nella casella ancora coperta.');
      tip.textContent=done?'✦ Tutorial completato!':stage?'2 tocchi rapidi sulla stessa casella':'1 tocco per segnare';
      copy.setAttribute('aria-live','polite');
      next.textContent=done?(inGame?'Torna alla partita':'Vai al gioco'):'Mostrami dove';
      prev.textContent=done?'Riprova':'← Indietro';
    }
    function attempt(i,time,keyboard){
      if(stage===2)return;
      if(i!==(stage?finish:target)){
        tip.textContent=city?'Qui la casa ci sta. Guarda l’altra casella.':'Qui sei al sicuro. Guarda la riga in alto.';
        tile(i).classList.add('learn-wrong');
        return;
      }
      if(stage&&!keyboard&&(firstTap===null||time-firstTap>400)){
        firstTap=time;
        tile(i).classList.add('learn-ready');
        tip.textContent='Ancora un tocco!';
        clearTimeout(timer);
        timer=setTimeout(()=>{
          firstTap=null;tile(i).classList.remove('learn-ready');
          tip.textContent='Riprova con due tocchi più vicini.';
        },450);
        return;
      }
      clearTimeout(timer);firstTap=null;stage++;practice();
      if(keyboard)(stage===1?tile(finish):next).focus({preventScroll:true});
    }
    function show(index){
      clearTimeout(timer);firstTap=null;page=index;frame=0;stage=0;
      dialog.classList.toggle('learn-final',final());
      dialog.classList.remove('learn-won');
      get('.learn-top strong').textContent=final()?'Prova finale':(page+1)+' / '+(slides.length+1);
      get('.learn-track').innerHTML=Array.from({length:slides.length+1},(_,i)=>'<i class="'+(i<=page?'lit':'')+'"></i>').join('');
      prev.hidden=!page;skip.hidden=page!==0;
      prev.textContent='← Indietro';
      play.hidden=final();
      grid.inert=!final();
      tip.setAttribute('aria-live',final()?'polite':'off');
      if(final())practice();
      else{
        copy.removeAttribute('aria-live');
        const [heading,body]=slides[page];
        title.textContent=heading;copy.textContent=body;
        next.textContent=page===slides.length-1?'Prova tu →':'Avanti →';
        animate();
      }
      title.focus({preventScroll:true});
    }
    dialog.onclick=e=>{
      const key=e.target.closest('[data-learn]')?.dataset.learn;
      if(key==='close'){leave();return;}
      if(key==='skip'){show(slides.length);return;}
      if(key==='prev'){show(final()&&stage===2?page:page-1);return;}
      if(key==='next'){
        if(!final())show(page+1);
        else if(stage===2)leave();
        else{
          const el=tile(stage?finish:target);
          el.classList.remove('learn-wrong');el.classList.add('learn-point');
          tip.textContent=stage?'Tocca due volte il cerchio.':'Tocca una volta il cerchio.';
          el.focus({preventScroll:true});
        }
        return;
      }
      if(key==='play'){
        paused=!paused;
        dialog.classList.toggle('is-paused',paused);
        if(paused){clearTimeout(timer);play.textContent='Riprendi';}
        else animate();
        return;
      }
      const cell=e.target.closest('button[data-cell]');
      if(final()&&cell&&!cell.disabled)attempt(Number(cell.dataset.cell),e.timeStamp,e.detail===0);
    };
    dialog.onkeydown=e=>{
      if(e.key==='ArrowRight'&&!final()){e.preventDefault();show(page+1);}
      if(e.key==='ArrowLeft'&&page){e.preventDefault();show(page-1);}
    };
    dialog.ontouchstart=e=>{
      start=e.touches.length===1&&!e.target.closest('button[data-learn]')?e.touches[0]:null;
    };
    dialog.ontouchcancel=()=>{start=null;};
    dialog.ontouchend=e=>{
      if(!start)return;
      const t=e.changedTouches[0],x=t.clientX-start.clientX,y=t.clientY-start.clientY;
      start=null;
      if(Math.abs(x)<48||Math.abs(x)<Math.abs(y)*1.5)return;
      if(x<0&&!final())show(page+1);
      else if(x>0&&page)show(page-1);
    };
    dialog.oncancel=e=>{e.preventDefault();leave();};
    dialog.showModal();
    show(0);
    return {close(){clearTimeout(timer);dialog.close();dialog.remove();}};
  }
  return {button,open};
})();
