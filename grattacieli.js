'use strict';
// Numbers on the pavement count record heights, starting from the observer.
window.Grattacieli=(()=>{
  const sizes=[4,4,5,5,6];
  const visible=line=>{
    let top=0;
    return line.map(h=>{
      if(h<=top)return false;
      top=h;
      return true;
    });
  };
  const count=line=>visible(line).filter(Boolean).length;
  const cache=new Map();
  function streets(n){
    if(cache.has(n))return cache.get(n);
    const ways=[];
    function append(row){
      if(row.length===n){
        ways.push({row,front:count(row),back:count(row.slice().reverse())});
        return;
      }
      for(let h=1;h<=n;h++)if(!row.includes(h))append([...row,h]);
    }
    append([]);
    const lines=Array.from({length:2*n},(_,k)=>Array.from({length:n},(_,i)=>k<n?k*n+i:k-n+i*n));
    cache.set(n,{ways,lines});
    return cache.get(n);
  }
  // The two directions of street k are numbered 2k and 2k+1.
  function board(n,edges,given){
    const {ways,lines}=streets(n);
    const options=lines.map((_,k)=>ways.filter(w=>
      (!edges[k*2]||w.front===edges[k*2])&&(!edges[k*2+1]||w.back===edges[k*2+1])));
    const road=edge=>{
      const ids=lines[Math.floor(edge/2)];
      return edge%2?ids.slice().reverse():ids;
    };
    return {n,edges,given,lines,options,road};
  }
  function candidates(b,cells,k){
    const line=b.lines[k],bits=line.map(()=>0);
    for(const {row} of b.options[k]){
      if(line.some((i,j)=>cells[i]&&cells[i]!==row[j]))continue;
      for(let j=0;j<b.n;j++)bits[j]|=1<<row[j];
    }
    return bits;
  }
  // Only use what the player can see. Each step must have one possible
  // height, either on a single street or at the crossing of two streets.
  function hint(b,cells,basic=false){
    const {n,lines,edges}=b;
    const heights=Array.from({length:n},(_,i)=>i+1);
    // Prefer counting the missing height over reasoning about the skyline.
    for(const [k,line] of lines.entries()){
      const empty=line.filter(i=>!cells[i]);
      if(empty.length===1){
        const h=heights.find(v=>!line.some(i=>cells[i]===v));
        const values=line.map(i=>cells[i]).filter(Boolean);
        return {i:empty[0],h,edge:k*2,why:(k<n?'Nella riga':'Nella colonna')+' gialla ci sono '+values.join(', ')+'. Manca solo il '+h+'.'};
      }
    }
    for(let edge=0;edge<edges.length;edge++){
      const target=edges[edge];
      if(target!==1&&target!==n)continue;
      const street=b.road(edge),j=street.findIndex(i=>!cells[i]);
      if(j<0||target===1&&j!==0)continue;
      const h=target===1?n:j+1;
      const why=target===1?'Vedi una sola casa. Davanti serve quella da '+n+' piani per coprire tutte le altre.':
        'Per vedere '+n+' case dalla freccia gialla, serve una scala. '+heights.join(' → ')+'.';
      return {i:street[j],h,edge,why};
    }
    if(basic)return;
    for(let i=0;i<cells.length;i++){
      if(cells[i])continue;
      const r=Math.floor(i/n),c=n+i%n;
      const missing=k=>heights.filter(v=>!lines[k].some(j=>cells[j]===v));
      const row=missing(r),col=missing(c),both=row.filter(v=>col.includes(v));
      if(both.length!==1)continue;
      const h=both[0],rowFirst=row.length<=col.length;
      const options=rowFirst?row:col,other=rowFirst?'colonna':'riga';
      const used=options.filter(v=>v!==h);
      return {i,h,edge:2*r,cross:true,why:(rowFirst?'In riga':'In colonna')+' mancano '+options.join(' e ')+
        '. In '+other+' '+(used.length===1?'c’è già il ':'ci sono già ')+used.join(', ')+'. Resta '+h+'.'};
    }
    const masks=lines.map((_,k)=>candidates(b,cells,k));
    const numbers=bits=>Array.from({length:n},(_,j)=>j+1).filter(h=>bits&(1<<h)).join(' o ');
    let cross;
    for(let i=0;i<cells.length;i++){
      if(cells[i])continue;
      const r=Math.floor(i/n),c=i%n,x=masks[r][c],y=masks[n+c][r],both=x&y;
      if(!both||(both&(both-1)))continue;
      const h=Math.log2(both);
      if(x===both||y===both){
        const k=x===both?r:n+c,edge=2*k+Number(!edges[2*k]);
        const order=masks[k].map(numbers);
        const reason=order.every(v=>v.length===1)?
          'Per vedere '+edges[edge]+' case dalla freccia gialla, l’ordine è '+(edge%2?order.reverse():order).join(' → ')+'.':
          'Solo il '+h+' qui rispetta i numeri ai lati della '+(k<n?'riga':'colonna')+' gialla.';
        return {i,h,edge,why:reason};
      }
      if(!cross)cross={i,h,edge:r*2,cross:true,why:'La riga permette '+numbers(x)+'. La colonna permette '+numbers(y)+'. Solo '+h+' va bene in entrambe.'};
    }
    return cross;
  }
  // Successful deduction to a full grid is also a uniqueness certificate.
  function solve(b,basic=false){
    const cells=b.given.slice();
    while(cells.includes(0)){
      const step=hint(b,cells,basic);
      if(!step)return null;
      cells[step.i]=step.h;
    }
    return cells;
  }
  function decode(layout){
    const n=Number(layout[0]),data=layout.slice(1).split('').map(Number);
    const b=board(n,data.slice(0,4*n),data.slice(4*n));
    b.answer=solve(b);
    return b;
  }
  function generate(level,seed,version=2){
    const simple=level<2&&version===2;
    const n=sizes[level],{lines,ways}=streets(n);
    let s=seed>>>0;
    const random=limit=>{
      s=(Math.imul(1664525,s)+1013904223)>>>0;
      return Math.floor(s/4294967296*limit);
    };
    function mixed(length){
      const ids=Array.from({length},(_,i)=>i);
      for(let i=length-1;i>0;i--){
        const j=random(i+1);
        [ids[i],ids[j]]=[ids[j],ids[i]];
      }
      return ids;
    }
    // A Latin rectangle always extends to a square. Choose a legal row
    // at random each time, so layouts aren't rotations of one pattern.
    const answer=[];
    let available=ways;
    for(let r=0;r<n;r++){
      const {row}=available[random(available.length)];
      answer.push(...row);
      available=available.filter(w=>w.row.every((h,j)=>h!==row[j]));
    }
    const edges=lines.flatMap(line=>{
      const values=line.map(i=>answer[i]);
      return [count(values),count(values.reverse())];
    });
    const given=answer.slice();
    function trim(values,min,order){
      let left=values.filter(Boolean).length;
      for(const i of order){
        if(left<=min)break;
        const before=values[i];
        values[i]=0;
        if(solve(board(n,edges,given),simple))left--;
        else values[i]=before;
      }
    }
    // Keep some houses on the larger boards so the street already has a skyline.
    const keep=simple?[9,6][level]:[5,2,4,2,3][level];
    const slots=mixed(n*n);
    trim(given,keep,slots);
    if(level)trim(edges,simple?14:[16,11,13,9,10][level],mixed(4*n));
    const b=board(n,edges,given);
    b.answer=answer;
    return {board:b,layout:n+edges.join('')+given.join('')};
  }
  return {sizes,board,generate,decode,visible,count,hint};
})();
