'use strict';
window.Viale=(()=>{
  const rules='<p>Tocca un terreno, poi scegli i piani della casa. In ogni riga e colonna usa tutte le altezze una volta sola. Puoi anche usare i tasti numerici.</p>'+
    '<p>I numeri sul bordo dicono quante case devi vedere da quel lato. Una casa alta nasconde quelle più basse dietro di sé. Tocca una freccia per guardare da lì. Se manca il numero, la visuale è libera.</p>'+
    '<p>La striscia mostra la strada partendo da te. Le case nascoste sono in ombra. Il conteggio può cambiare quando riempi i terreni vuoti.</p>'+
    '<p>Le case corrette restano in città. Ogni altezza sbagliata costa 10 punti, fino a un minimo di 10. Completa la città per vincere.</p>';
  const floors=h=>h===1?'1 piano':h+' piani';
  const arrow=(b,e)=>e<2*b.n?(e%2?'←':'→'):(e%2?'↑':'↓');
  const from=(b,e)=>e<2*b.n?(e%2?'Da destra':'Da sinistra'):(e%2?'Dal basso':'Dall’alto');
  // One row of windows per floor, on the same scale within a board.
  function house(h,n){
    const windows=Array.from({length:h-1},(_,j)=>
      '<path d="M8 '+(18+12*j)+'h7v7H8zM21 '+(18+12*j)+'h7v7h-7z"/>').join('');
    return '<svg class="sky-home" aria-hidden="true" viewBox="0 0 36 '+(19+12*n)+'" fill="none">'+
      '<g transform="translate(0 '+(n-h)*12+')" stroke-linejoin="round" stroke="#351064" stroke-width="2.4">'+
      '<path fill="#fff4cc" d="M4 13h28v'+(4+12*h)+'H4Z"/><path fill="#ffcd75" stroke="none" d="M28 15h3v'+(1+12*h)+'h-3z"/>'+
      '<path fill="#ffb712" d="M1 13 18 1.5 35 13l-2.5 5L18 8 3.5 18Z"/>'+
      '<path stroke="#fff1a7" stroke-width="1.5" d="m7 11 11-7 6 4"/>'+
      '<g fill="#71e0fa" stroke-width="1.8">'+windows+'<g transform="translate(0 '+12*(h-1)+')"><path d="M7 19h4v6H7zM25 19h4v6h-4z"/>'+
      '<path fill="#9562dd" stroke-width="2" d="M14 29v-7a4 4 0 0 1 8 0v7z"/></g></g></g></svg>';
  }
  const eye='<svg aria-hidden="true" viewBox="0 0 26 18"><path d="M1 9Q13 -6 25 9Q13 24 1 9Z" fill="white" stroke="currentColor" stroke-width="2"/><circle cx="13" cy="9" r="5" fill="currentColor"/><circle cx="15" cy="7" r="1.6" fill="white"/></svg>';
  function map(b,v){
    const {n,edges}=b,{cells,edge,pick,wrong,cross}=v;
    const line=b.road(edge);
    const tree='<span class="sky-tree" aria-hidden="true"></span>';
    function flag(e){
      const target=edges[e],axis=e<n*2?'riga':'colonna',num=Math.floor(e/2)%n+1;
      const active=e===edge,done=target&&b.road(e).every(i=>cells[i]&&i!==wrong?.i);
      const label=from(b,e)+', '+axis+' '+num+(target?', devi vedere '+target+(target===1?' casa':' case'):', senza indizio');
      return '<button type="button" class="sky-edge side-'+(e<n*2?'h':'v')+(e%2?' reverse':'')+(active?' watching':'')+(done?' built':'')+
        '" data-check="vista'+e+'" data-edge="'+e+'" aria-label="'+label+'" aria-pressed="'+active+'">'+
        '<b>'+(target||'')+'</b><i style="--turn:'+((e<n*2?0:90)+(e%2)*180)+'deg"></i></button>';
    }
    const ids=Array.from({length:n},(_,i)=>i);
    const border=side=>tree+ids.map(i=>flag(2*(n+i)+side)).join('')+tree;
    function lot(i){
      const h=cells[i],selected=pick===i,err=wrong?.i===i;
      const watched=line.includes(i)||cross&&i%n===pick%n;
      const style=(watched?' in-view':'')+(selected?' chosen':'')+(err?' invalid':'')+
        (wrong?.other===i?' conflict':'')+(v.last===i?' rising':'');
      const label='Riga '+(1+Math.floor(i/n))+', colonna '+(1+i%n)+', '+(h?floors(h):'terreno libero')+(err?', altezza errata':'');
      return '<button type="button" class="sky-lot'+style+'" data-cell="'+i+'" aria-pressed="'+selected+'" aria-label="'+label+'">'+
        (h?house(h,n)+'<b>'+h+'</b>':'<span aria-hidden="true">'+(selected?'+':'')+'</span>')+'</button>';
    }
    return border(0)+ids.map(r=>flag(2*r)+ids.map(c=>lot(n*r+c)).join('')+flag(2*r+1)).join('')+border(1);
  }
  function street(b,v){
    const {edge,cells}=v,ids=b.road(edge),heights=ids.map(i=>cells[i]);
    const shown=Grattacieli.visible(heights),total=shown.filter(Boolean).length,target=b.edges[edge];
    const parts=heights.map((h,j)=>{
      const state=h?(shown[j]?'seen':'behind'):'empty';
      const text=h?floors(h)+(shown[j]?', visibile':', nascosta'):'terreno libero';
      return '<span class="'+state+(ids[j]===v.pick?' here':'')+'" aria-label="'+text+'">'+
        (h?house(h,b.n):'')+'<b>'+(h||'')+'</b></span>';
    }).join('');
    return '<div class="sky-view"><div class="sky-caption"><strong>'+eye+from(b,edge)+' '+arrow(b,edge)+'</strong><span>'+
      (heights.includes(0)?'Ne vedi ':'Vedi ')+total+(target?' · Obiettivo '+target:' · Vista libera')+'</span></div>'+
      '<div class="sky-profile" aria-label="Dalla più vicina alla più lontana">'+parts+'</div></div>';
  }
  function keys(n,locked=false){
    return '<div class="sky-keys" role="group" aria-label="Scegli quanti piani costruire">'+Array.from({length:n},(_,j)=>
      '<button type="button" '+(locked?'disabled ':'')+'data-floor="'+(j+1)+'" data-check="piano'+(j+1)+'" aria-label="'+floors(j+1)+'">'+house(j+1,n)+'<b>'+(j+1)+'</b></button>').join('')+'</div>';
  }
  // Errors are previews. Never write an attempted height into the city.
  function mistake(b,cells,i,h){
    const {n,edges}=b;
    const streets=[Math.floor(i/n),n+i%n];
    for(const k of streets){
      const other=b.lines[k].find(j=>j!==i&&cells[j]===h);
      if(other!==undefined)return {edge:k*2,other,why:'C’è già una casa da '+floors(h)+' in questa '+(k<n?'riga.':'colonna.')};
    }
    for(const k of streets){
      for(const edge of [2*k,2*k+1]){
        const target=edges[edge];
        if(!target)continue;
        const line=b.road(edge),j=line.indexOf(i);
        if(target===1&&j===0)return {edge,why:'Per vedere solo una casa, la più alta deve stare davanti.'};
        if(target===n)return {edge,why:'Per vederle tutte, le case devono salire da 1 a '+n+'.'};
        if(h>n-target+j+1)return {edge,why:'È troppo alta. Da qui non potresti più vedere '+target+' case.'};
        const heights=line.map(t=>t===i?h:cells[t]),seen=Grattacieli.count(heights);
        if(!heights.includes(0)&&target!==seen)return {edge,why:'Da qui vedresti '+seen+(seen===1?' casa':' case')+'. Il bordo ne chiede '+target+'.'};
      }
      if(!b.options[k].some(w=>b.lines[k].every((t,j)=>t===i?w.row[j]===h:!cells[t]||w.row[j]===cells[t]))){
        return {edge:2*k+Number(!edges[2*k]),why:'Questa altezza non rispetta la vista richiesta dal bordo.'};
      }
    }
    return {edge:streets[0]*2,why:'Questa scelta blocca un altro incrocio. Prova prima un’altra strada.'};
  }
  function create(b,state){
    const {n,edges}=b,{cells}=state;
    let edge=edges.findIndex((v,e)=>v&&b.road(e).some(i=>cells[i])&&b.road(e).some(i=>!cells[i]));
    if(edge<0)edge=0;
    // On the first level, begin at a plot that can already be deduced.
    const start=state.level===0&&cells.every((v,i)=>v===b.given[i])?Grattacieli.hint(b,cells):null;
    if(start)edge=start.edge;
    let pick=start?.i,wrong,help,last;
    function play(){
      const preview=cells.slice();
      if(wrong)preview[pick]=wrong.h;
      const v={cells:preview,edge,pick,wrong,cross:help?.cross,last};
      const status=wrong?wrong.why:help?help.why:
        pick===undefined?'Tocca un terreno, poi scegli i piani. Il bordo conta le case visibili.':
        'Scegli i piani. Usa da 1 a '+n+' una volta per riga e colonna.';
      return '<div class="meadow-board sky-map" style="--n:'+n+'">'+map(b,v)+'</div>'+street(b,v)+
        (state.done?'':'<div role="status" class="sky-note'+(wrong?' sky-error':help?' sky-help':'')+'">'+status+'</div>'+keys(n,pick===undefined));
    }
    function move(command,value){
      last=undefined;wrong=undefined;
      if(command==='explain'){
        help=help?null:Grattacieli.hint(b,cells);
        if(help){state.helps++;pick=help.i;edge=help.edge;}
        return '[data-meadow="explain"]';
      }
      help=null;
      if(command==='edge'){
        edge=value;
        const line=b.road(edge);
        if(!line.includes(pick))pick=undefined;
        return '[data-edge="'+edge+'"]';
      }
      if(command==='cell'){
        const k=edge<n*2?Math.floor(value/n):n+value%n;
        edge=2*k+edge%2;
        pick=cells[value]?undefined:value;
        return '[data-cell="'+value+'"]';
      }
      if(command==='floor'&&pick!==undefined){
        if(b.answer[pick]!==value){
          state.errors++;
          wrong={i:pick,h:value,...mistake(b,cells,pick,value)};
          edge=wrong.edge;
        }else{
          cells[pick]=value;last=pick;
          pick=undefined;
        }
      }
      return !cells.includes(0)?'[data-meadow="level'+state.level+'"]':last!==undefined?'[data-cell="'+last+'"]':'[data-floor="'+value+'"]';
    }
    return {play,move,helping:()=>!!help};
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
    const lessons=[
      {title:'Guarda dalla strada',steps:[
        {...tap('vista0','Il bordo conta le case che vedi. Tocca l’1 a sinistra della prima riga.',view(1),'Le frecce indicano dove guardare.','Tocca il numero a sinistra della casa da 3 piani.'),finger:true},
        tap(0,'La casa più alta copre le altre due. Tocca la casa che vedi da sinistra.',view(0),'Quelle nascoste sono in ombra.','Da sinistra incontri prima la casa da 3 piani.')
      ],result:view(0),summary:'Vedi una sola casa. Quelle da 1 e 2 piani restano dietro la più alta.'},
      {title:'Cambia punto di vista',steps:[
        tap('vista1','Stesse case, lato opposto. Tocca il 2 a destra della prima riga.',view(0),'Guarda come cambia la vista sotto.','Tocca il bordo destro della prima riga.'),
        tap(2,'Da destra incontri prima la casa da 2 piani. Toccala sulla griglia.',view(1),'La casa da 1 piano è nascosta.','Parti dalla casa a destra.'),
        tap(0,'Una seconda casa spunta oltre il tetto da 2 piani. Quale? Toccala.',view(1),'Cerca la casa più alta.','Deve avere più di 2 piani.')
      ],result:view(1),summary:'Da destra vedi due case. Prima quella da 2 piani, poi quella da 3.'},
      {title:'Costruisci la strada',steps:[
        tap('vista2','Il 3 a sinistra della seconda riga chiede di vedere tutte le case. Toccalo.',view(1),'Cerca il 3 sul bordo sinistro.','Guarda la seconda riga.'),
        ...build(3,1,2,'Le case devono salire come gradini. Tocca il primo terreno a sinistra.','Parti dalla più bassa. Tocca il tasto con 1 piano.'),
        ...build(4,2,2,'Ora tocca il terreno al centro della stessa strada.','Sali di un piano. Scegli la casa da 2.'),
        ...build(5,3,2,'Tocca l’ultimo terreno della seconda riga.','Quale altezza manca per vedere tutte e tre le case?')
      ],result:view(2),summary:'Le altezze salgono da 1 a 3. Nessuna casa ne copre un’altra.'},
      {title:'Niente doppioni',steps:[
        ...build(6,2,6,'In ogni colonna usa 1, 2 e 3 una sola volta. Tocca il terreno sotto le due case.','Nella colonna ci sono già 3 e 1. Quale altezza manca?')
      ],result:view(6),summary:'Hai usato ogni altezza una sola volta. Vale anche per ogni riga.'},
      {title:'Ora tocca a te!',steps:[
        ...build(7,3,8,'Completa la colonna centrale. Tocca il terreno libero.','Quale casa manca nella colonna centrale?'),
        ...build(8,1,4,'Tocca l’ultimo terreno libero della città.','Scegli l’altezza che manca sia in riga sia in colonna.')
      ],result:{...view(4),all:true},summary:'Tutte le strade rispettano gli indizi e ogni altezza compare una sola volta per strada.'}
    ];
    return {board:b,lessons};
  }
  function teach(grid,b,v,step,demo){
    grid.innerHTML='<div class="sky-map" style="--n:3">'+map(b,v)+'</div>'+keys(3)+street(b,v);
    const target=step?.targets[0];
    for(const el of grid.querySelectorAll('button')){
      const key=el.dataset.check||Number(el.dataset.cell);
      const relevant=step&&(typeof target==='number'?el.hasAttribute('data-cell'):
        target.startsWith('vista')?el.hasAttribute('data-edge'):el.hasAttribute('data-floor'));
      el.disabled=!!demo||!relevant;
      if(el.classList.contains('sky-lot')&&!v.all&&!el.classList.contains('in-view'))el.classList.add('learn-past');
      if(el.dataset.floor&&!relevant)el.classList.add('learn-dim');
      if(key===target&&typeof key==='string'&&key.startsWith('vista'))el.classList.add('look-here');
    }
  }
  return {create,tutorial,teach,rules};
})();
