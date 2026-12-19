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
    const bombs=n=>n===1?'1 bomba':n+' bombe';
    function explain(proof){
      const [a,b]=proof.sources;
      if(b){
        // A needs more bombs than can fit in the overlap. In the equal
        // case all of A lies inside B and already accounts for B's quota.
        const need=bombs(b.left);
        if(a.left===b.left)return 'Entrambi gli indizi richiedono ancora '+need+'. Servono i posti in comune. Fuori è sicuro.';
        const extra=a.left-b.left;
        const spaces=extra===1?'il posto fuori dal blu':'i '+extra+' posti fuori dal blu';
        if(proof.value===1)return 'Il giallo richiede ancora '+bombs(a.left)+'. Nel blu ne entrano solo '+b.left+'. '+(extra===1?'Serve anche ':'Servono anche ')+spaces+'.';
        return 'Il giallo richiede ancora '+bombs(a.left)+'. Anche usando '+spaces+', deve mettere '+need+' in comune. Il resto del blu è sicuro.';
      }
      const near=a.key.startsWith('numero');
      const area=near?'Intorno al '+a.total:a.key.startsWith('Riga')?'In questa riga':'In questa colonna';
      if(!a.total)return area+' non ci sono bombe.';
      if(!a.left){
        if(state.done)return area+' ci sono già tutte le bombe richieste.';
        if(a.free.some(i=>cells[i]===1))return area+' hai messo un segno in più. La casella nel cerchio è sicura.';
        return area+' '+(a.total===1?'la sola bomba è già segnata.':'le '+a.total+' bombe sono già segnate.');
      }
      const left=state.done?a.left:a.free.filter(i=>cells[i]!==1).length;
      return area+(left===1?' manca 1 bomba. Resta un solo posto.':
        ' mancano '+bombs(left)+' e restano '+left+' posti.');
    }
    function hint(){
      // Reconstruct from facts. A player's mark is never proof on its own.
      for(const proof of trace()){
        const targets=proof.targets.filter(i=>cells[i]!==proof.value);
        if(!targets.length)continue;
        const wrong=targets.find(i=>cells[i]===1);
        const i=wrong??targets[0],open=proof.value===2&&wrong===undefined;
        const action=wrong!==undefined?'Tocca una volta per togliere il segno.':
          open?'Due tocchi rapidi nel cerchio per aprire.':'Un tocco nel cerchio per segnare la bomba.';
        const [a,b]=proof.sources;
        const scope=g=>g.key.startsWith('numero')?neighbors[Number(g.key.slice(6))]:
          ids.filter(i=>g.key.startsWith('Riga')?Math.floor(i/n)===Number(g.key.slice(4)):i%n===Number(g.key.slice(7)));
        const focus=b?[...new Set([...scope(a),...scope(b)])]:scope(a);
        return {...proof,targets:[i],focus,open,remove:wrong!==undefined,action,why:explain(proof)};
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
