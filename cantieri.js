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
    // Inspection and warnings share the same visible numbers. A flag never
    // becomes a fact, even when the counter at the top reaches its limit.
    const total=board.rows.reduce((a,b)=>a+b,0);
    const readings=new Map();
    function add(key,area,limit){readings.set(key,{key,area,limit});}
    for(const i of ids){
      if(clues.has(i))add('numero'+i,neighbors[i],clues.get(i));
      else if(cells[i]===2)add('numero'+i,neighbors[i],count(i));
    }
    for(let k=0;k<n;k++){
      add('Riga'+k,ids.slice(k*n,k*n+n),board.rows[k]);
      add('Colonna'+k,ids.filter(i=>i%n===k),board.cols[k]);
    }
    function progress(marked,last){
      if(!marked||state.done)return null;
      let conflict,priority=-1;
      for(const rule of readings.values()){
        const {key,area,limit}=rule;
        let found=0,locked=0;
        for(const i of area)if(cells[i]===1){
          found++;
          if(logic.fixed.has(i))locked++;
        }
        // Below the total, a shortage is normal. Once all flags are used
        // a shortage can still be the only visible contradiction.
        const excess=found>limit;
        if(!excess&&(marked!==total||found===limit))continue;
        // Prefer a surplus involving the last flag, then a definite
        // removal, then a nearby clue over a whole row or column.
        const rank=(excess?8:0)+(area.includes(last)?4:0)+(locked===limit?2:0)+(key.startsWith('numero')?1:0);
        if(rank<=priority)continue;
        priority=rank;
        conflict={focus:key,found,limit,
          marks:area.filter(i=>excess?cells[i]===1&&!logic.fixed.has(i):!opened(i)&&!cells[i]),
          detail:!excess?'Qui servono più bombe. Rivedi i segni.':
            locked!==limit?'Controlla i segni tratteggiati.':
            found-locked===1?'Togli il segno tratteggiato.':'Togli i segni tratteggiati.'};
      }
      if(conflict||marked!==total)return conflict||null;
      const left=ids.filter(i=>!opened(i)&&!cells[i]).length;
      return {ok:true,title:'I conti tornano!',detail:left===1?'Apri l’ultima casella libera per vincere.':'Apri le '+left+' caselle libere per vincere.'};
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
        const number=count(i);
        add('numero'+i,neighbors[i],number);
        if(!number)for(const j of neighbors[i])queue.add(j);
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
    return {move,hint,loss,explain,won,count,progress,reading:key=>readings.get(key)};
  }
  return {create};
})();
