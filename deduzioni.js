'use strict';
// A step uses visible constraints only. Values: 0 unknown, 1 placed, 2 excluded.
window.Deduzioni=(()=>{
  function prepare(board){
    const {n,ids,zones,rows,cols,clues,neighbors}=board;
    const groups=[];
    const available=ids.filter(i=>!clues?.has(i));
    const label=i=>'R'+(1+Math.floor(i/n))+' C'+(i%n+1);
    const add=(name,cells,total,key)=>groups.push({name,cells,total,key});
    for(let k=0;k<n;k++){
      const count=zones&&board.advanced?2:1;
      add('Riga '+(k+1),available.filter(i=>Math.floor(i/n)===k),rows?.[k]??count,'Riga'+k);
      add('Colonna '+(k+1),available.filter(i=>i%n===k),cols?.[k]??count,'Colonna'+k);
      if(zones)add('Quartiere '+'ABCDEFGHIJ'[k],ids.filter(i=>zones[i]===k),count);
    }
    if(clues)for(const [i,total] of clues)add('Indizio '+total,neighbors[i].filter(j=>!clues.has(j)),total,'numero'+i);
    const near=zones?ids.map(i=>ids.filter(j=>Math.max(Math.abs(i%n-j%n),Math.abs(Math.floor(i/n)-Math.floor(j/n)))===1)):null;

    function moves(cells,first=false,extra=[]){
      const found=new Map();
      const push=(targets,value,why,context,sources,trial)=>{
        const fresh=targets.filter(i=>!cells[i]&&!found.has(i));
        if(!fresh.length)return;
        const step={targets:fresh,value,why,context,sources};
        if(trial)step.trial=trial;
        for(const i of fresh)found.set(i,step);
      };
      const pending=[];
      for(const g of groups.concat(extra)){
        const free=g.cells.filter(i=>!cells[i]);
        if(!free.length)continue;
        const left=g.total-g.cells.filter(i=>cells[i]===1).length;
        if(!left)push(free,2,g.name+' ha già il totale richiesto ('+g.total+').',g.cells,[{...g,left,free}]);
        else if(left===free.length)push(free,1,g.name+' richiede ancora '+left+' '+(left===1?'posizione e ne resta una sola.':'posizioni e ne restano esattamente '+left+'.'),g.cells,[{...g,left,free}]);
        else pending.push({...g,left,free});
        if(first&&found.size)return found;
      }
      if(near){
        for(const i of ids)if(cells[i]===1){
          push(near[i],2,'Le case non possono toccare la casa in '+label(i)+', nemmeno in diagonale.',[i]);
          if(first&&found.size)return found;
        }
        for(const {name,left,free} of pending){
          if(left===2){
            const pairs=free.flatMap((a,k)=>free.slice(k+1).filter(b=>!near[a].includes(b)).map(b=>[a,b]));
            if(!pairs.length)continue;
            push(free.filter(i=>pairs.every(pair=>pair.includes(i))),1,name+' richiede due case. Questa posizione serve in ogni coppia non adiacente.',free);
            push(free.filter(i=>!pairs.some(pair=>pair.includes(i))),2,name+' richiede due case. Qui non resta spazio per la seconda senza contatto.',free);
          }
          // A square touching every remaining candidate cannot hold a house.
          push(near[free[0]].filter(i=>free.every(j=>near[i].includes(j))),2,'Una casa qui bloccherebbe tutti i posti evidenziati.',free,undefined,{name,left});
          if(first&&found.size)return found;
        }
      }
      // Subtract overlapping quotas. If A needs exactly |A minus B| more
      // than B, all A-only cells are occupied and all B-only cells empty.
      for(const a of pending)for(const b of pending){
        if(a===b||a.left<b.left)continue;
        const only=a.free.filter(i=>!b.free.includes(i));
        if(only.length!==a.left-b.left)continue;
        const outside=b.free.filter(i=>!a.free.includes(i));
        if(!only.length&&!outside.length)continue;
        const reason=a.name+' e '+b.name.toLowerCase()+' richiedono ancora '+a.left+' e '+b.left+' posizioni. ';
        const context=[...a.free,...b.free];
        push(only,1,reason+'La differenza occupa tutte le caselle esclusive del primo gruppo.',context,[a,b]);
        push(outside,2,reason+'Il secondo gruppo deve usare tutti i suoi posti nella parte comune.',context,[a,b]);
        if(first&&found.size)return found;
      }
      return found;
    }
    // Only the puzzle authoring pass can consult the answer. Where a chain
    // stalls, add a visible starting piece, then prune unnecessary givens.
    const fixed=new Set();
    function trace(){
      const cells=ids.map(i=>fixed.has(i)?1:0);
      while(true){
        const deductions=moves(cells,true);
        if(!deductions.size)return cells;
        for(const [i,step] of deductions)cells[i]=step.value;
      }
    }
    for(;;){
      const cells=trace();
      const missing=board.flowers.find(i=>!cells[i]);
      if(missing===undefined)break;
      fixed.add(missing);
    }
    for(const i of [...fixed]){
      fixed.delete(i);
      const cells=trace();
      if(board.flowers.some(j=>!cells[j]))fixed.add(i);
    }
    return {fixed,moves,label};
  }
  return {prepare};
})();
