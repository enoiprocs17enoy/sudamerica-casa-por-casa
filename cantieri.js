'use strict';
window.Cantieri=(()=>{
  // Marks are the player's guesses. Only open lots and initial sites are facts.
  function create(board,logic,state){
    const {ids,flowers,clues,neighbors,n}=board;
    const {cells}=state;
    const sites=new Set(flowers);
    const count=i=>neighbors[i].filter(j=>sites.has(j)).length;
    const opened=i=>cells[i]===2||clues.has(i);
    const won=()=>ids.every(i=>sites.has(i)||opened(i));
    function progress(marked){
      if(marked<sites.size||state.done)return null;
      if(marked>sites.size)return {title:'Troppi segni',detail:'Hai segnato '+marked+' caselle per '+sites.size+' bombe. Togli i segni in più.'};
      if(flowers.every(i=>cells[i]===1)){
        const left=ids.filter(i=>!opened(i)&&!sites.has(i)).length;
        return {ok:true,title:'Bombe tutte corrette!',detail:left===1?'Apri l’ultima casella libera per vincere.':'Apri le '+left+' caselle libere per vincere.'};
      }
      // Point to a visible contradiction without giving away the solution.
      const title='Partita aperta · C’è un errore';
      for(const [name,totals,index] of [['Riga',board.rows,i=>Math.floor(i/n)],['Colonna',board.cols,i=>i%n]]){
        const counts=totals.map(()=>0);
        for(const i of ids)if(cells[i]===1)counts[index(i)]++;
        const k=counts.findIndex((v,j)=>v>totals[j]);
        if(k>=0)return {
          title,focus:name+k,marks:ids.filter(i=>cells[i]===1&&index(i)===k),
          detail:'Controlla la '+name.toLowerCase()+' evidenziata. Hai segnato '+counts[k]+' bombe e il totale è '+totals[k]+'.'
        };
      }
      for(const i of ids)if(opened(i)){
        const marks=neighbors[i].filter(j=>cells[j]===1);
        const limit=count(i);
        if(marks.length>limit)return {
          title,focus:'numero'+i,marks,
          detail:'Attorno al numero '+limit+' evidenziato '+(marks.length===1?'hai messo un segno':'hai messo '+marks.length+' segni')+
            (limit===0?', ma non ci sono bombe.':'. '+(limit===1?'Ci può essere solo una bomba.':'Le bombe sono '+limit+'.'))
        };
      }
      return {title,detail:'Hai segnato almeno una casella sicura. Ricontrolla i numeri o usa “Spiega una mossa”.'};
    }
    function move(slot,mark){
      if(state.done||logic.fixed.has(slot)||opened(slot))return '';
      if(mark){
        cells[slot]=cells[slot]===1?0:1;
        return cells[slot]?'Casella segnata. Un altro tocco rimuove il segno.':'Segno rimosso.';
      }
      if(cells[slot]===1)return 'Casella protetta. Togli il segno con un tocco prima di aprirla.';
      if(sites.has(slot)){
        state.hit=slot;
        state.done=true;
        state.points=state.xp=0;
        return '';
      }
      const queue=new Set([slot]);
      for(const i of queue){
        if(cells[i]||clues.has(i))continue;
        cells[i]=2;
        if(!count(i))for(const j of neighbors[i])queue.add(j);
      }
      return count(slot)===0?'Nessuna bomba vicina. Ho aperto anche le caselle sicure collegate.':'Il numero indica quante bombe circondano la casella, anche in diagonale.';
    }
    function trace(hit){
      const known=ids.map(i=>logic.fixed.has(i)?1:cells[i]===2?2:0);
      const visible=ids.filter(i=>cells[i]===2).map(i=>({
        name:'Indizio '+count(i)+' in '+logic.label(i),
        cells:neighbors[i].filter(j=>!clues.has(j)),total:count(i)
      }));
      const path=[];
      while(true){
        const moves=logic.moves(known,false,visible);
        const step=moves.get(hit)||moves.values().next().value;
        if(!step)break;
        path.push(step);
        if(step.targets.includes(hit))break;
        for(const i of step.targets)known[i]=step.value;
      }
      return path;
    }
    function hint(){
      for(const proof of trace()){
        const targets=proof.targets.filter(i=>cells[i]!==proof.value);
        if(!targets.length)continue;
        const wrong=targets.find(i=>cells[i]===1);
        if(wrong!==undefined)return {...proof,targets:[wrong],value:1,why:proof.why+' Togli il segno in '+logic.label(wrong)+'. La casella è sicura.'};
        return {...proof,targets,why:proof.why+(proof.value===1?' Tocca una volta ogni casella tratteggiata per segnarla.':' Tocca due volte ogni casella tratteggiata per scoprirla.')};
      }
    }
    function loss(){
      const hit=state.hit,steps=trace(hit);
      const place=logic.label(hit);
      const line=s=>s.why+(s.value===1?' Bombe in ':' Caselle sicure in ')+s.targets.map(logic.label).join(', ')+'.';
      const wrong=ids.filter(i=>cells[i]===1&&!sites.has(i));
      const last=steps.at(-1);
      return '<div class="site-loss" role="status"><strong>Hai perso · '+place+'</strong>Hai fatto esplodere una bomba alla riga '+(1+Math.floor(hit/n))+', colonna '+(1+hit%n)+'. Nessun premio.</div>'+
        '<div class="site-reason">'+(last?.targets.includes(hit)?
          (steps.length>1?'Dopo le esclusioni, questa era la deduzione decisiva. ':'')+last.why+' In '+place+' serviva un segno.':
          'La casella rossa nascondeva una bomba.')+
        (wrong.length?'<p>Segni su caselle sicure (× rossa) · '+wrong.map(logic.label).join(', ')+'</p>':'')+
        (steps.length>1?'<details><summary>Come individuare la bomba in '+place+'</summary><ol>'+steps.map(s=>'<li>'+line(s)+'</li>').join('')+'</ol></details>':'')+'</div>';
    }
    return {move,hint,loss,won,count,progress};
  }
  return {create};
})();
