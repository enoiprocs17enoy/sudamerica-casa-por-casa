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
        name:'Indizio '+count(i),key:'numero'+i,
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
    function explain(proof){
      const [a,b]=proof.sources;
      if(b){
        return proof.value===1?
          'Confronta i due numeri evidenziati. Per raggiungere entrambi i totali, le caselle tratteggiate devono contenere bombe.':
          'I due numeri evidenziati condividono alcune caselle. Per rispettare entrambi i totali, le caselle tratteggiate devono essere libere.';
      }
      const area=a.key.startsWith('numero')?'Intorno al numero evidenziato':
        a.key.startsWith('Riga')?'Nella riga evidenziata':'Nella colonna evidenziata';
      if(!a.left)return area+(a.total===0?' non ci sono bombe.':' tutte le bombe sono già individuate.');
      return area+(a.left===1?' manca una bomba e resta una sola casella.':
        ' mancano '+a.left+' bombe e restano esattamente '+a.left+' caselle.');
    }
    function hint(){
      for(const proof of trace()){
        const targets=proof.targets.filter(i=>cells[i]!==proof.value);
        if(!targets.length)continue;
        const wrong=targets.find(i=>cells[i]===1);
        if(wrong!==undefined)return {...proof,targets:[wrong],value:1,why:explain(proof)+' Togli il segno dalla casella tratteggiata. È sicura.'};
        return {...proof,targets,why:explain(proof)+(proof.value===1?' Tocca una volta ogni casella tratteggiata per segnarla.':' Tocca due volte ogni casella tratteggiata per scoprirla.')};
      }
    }
    function loss(){
      const steps=trace(state.hit);
      const wrong=ids.some(i=>cells[i]===1&&!sites.has(i));
      const html='<div class="site-loss" role="status"><strong>Hai perso</strong>Hai aperto la bomba nella casella rossa. Nessun premio.</div>'+
        (wrong?'<p>La × rossa indica un segno su una casella sicura.</p>':'')+
        (steps.length?'<div class="site-reason" role="status"></div>':'')+
        (steps.length>1?'<div class="proof-nav"><button type="button" data-proof="-1">← Indietro</button><b></b><button type="button" data-proof="1">Avanti →</button></div>':'');
      return {steps,html};
    }
    return {move,hint,loss,explain,won,count,progress};
  }
  return {create};
})();
