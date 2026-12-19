'use strict';
window.PartiteLogiche=(()=>{
  function shuffle(items,random){
    const bag=items.slice();
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    return bag;
  }
  function encode(b){
    return b.ids.map(i=>{
      if(!b.zones)return b.flowers.includes(i)?'*':b.clues.has(i)?'#':'.';
      const letter='ABCDEFGHIJ'[b.zones[i]];
      return b.flowers.includes(i)?letter:letter.toLowerCase();
    }).join('');
  }
  function decode(layout,city,minSize=5){
    const n=Math.sqrt(layout.length);
    if(!Number.isInteger(n)||n<minSize||n>10)throw Error('Schema non valido');
    const ids=Array.from({length:layout.length},(_,i)=>i);
    const flowers=ids.filter(i=>city?/[A-Z]/.test(layout[i]):layout[i]==='*');
    if(city){
      const zones=ids.map(i=>layout.toUpperCase().charCodeAt(i)-65);
      const conflict=(i,j)=>i%n===j%n||Math.floor(i/n)===Math.floor(j/n)||zones[i]===zones[j]||
        (Math.abs(i%n-j%n)===1&&Math.abs(Math.floor(i/n)-Math.floor(j/n))===1);
      return {ids,n,flowers,zones,advanced:flowers.length===2*n,conflict};
    }
    const neighbors=ids.map(i=>ids.filter(j=>Math.max(Math.abs(i%n-j%n),Math.abs(Math.floor(i/n)-Math.floor(j/n)))===1));
    const clues=new Map(ids.filter(i=>layout[i]==='#').map(i=>[i,neighbors[i].filter(j=>layout[j]==='*').length]));
    const lines=ids.slice(0,n);
    const rows=lines.map(r=>flowers.filter(i=>Math.floor(i/n)===r).length);
    const cols=lines.map(c=>flowers.filter(i=>i%n===c).length);
    return {ids,n,flowers,clues,neighbors,rows,cols,advanced:true};
  }
  function sites(n,random){
    // Give each street at least one construction site, then vary its quota.
    const cols=Array.from({length:n},(_,i)=>i);
    const tiles=Array(n*n).fill('.');
    const rows=cols.map(()=>1),counts=rows.slice();
    shuffle(cols,random).forEach((x,y)=>tiles[y*n+x]='*');
    let left=n;
    for(const i of shuffle(tiles.map((_,i)=>i),random)){
      const y=Math.floor(i/n),x=i%n;
      if(tiles[i]==='*'||rows[y]>=4||counts[x]>=4)continue;
      tiles[i]='*';rows[y]++;counts[x]++;
      if(!--left)break;
    }
    if(new Set(rows).size===1||new Set(counts).size===1)return null;
    const free=shuffle(tiles.map((_,i)=>i).filter(i=>tiles[i]==='.'),random);
    for(const i of free.slice(0,n+2))tiles[i]='#';
    return tiles.join('');
  }
  // Keep the normal board size and gestures. A clear street and a few
  // extra open lots give the first games a starting point without guessing.
  function starter(n,random){
    const tiles=Array(n*n).fill('.');
    const order=shuffle(tiles.map((_,i)=>i),random);
    const clear=order[0]%n,rows=Array(n).fill(0),cols=rows.slice();
    let left=n===5?6:9;
    for(const i of order){
      const r=Math.floor(i/n),c=i%n;
      if(c===clear||rows[r]>=2||cols[c]>=(n===5?2:3))continue;
      tiles[i]='*';rows[r]++;cols[c]++;
      if(!--left)break;
    }
    if(left)return null;
    const free=shuffle(order.filter(i=>tiles[i]==='.'),random);
    for(const i of free.slice(0,n+4))tiles[i]='#';
    if(tiles.every((v,i)=>i%n!==clear||v==='#'))return null;
    return tiles.join('');
  }
  // The beginner levels must be solvable one number at a time. Simulate
  // only deductions from a single visible row, column or neighbourhood.
  function direct(board,logic){
    const cells=board.ids.map(i=>logic.fixed.has(i)?1:0);
    for(;;){
      const move=logic.moves(cells,true).values().next().value;
      if(!move||move.sources.length!==1)return board.ids.every(i=>cells[i]||board.clues.has(i));
      for(const i of move.targets)cells[i]=move.value;
    }
  }
  function districts(level,random){
    // Start from a legal house arrangement and redraw district borders.
    // Only transfer vacant plots if both districts remain connected.
    if(level>=3){
      const n=level+5,ids=Array.from({length:n*n},(_,i)=>i);
      const columns=ids.slice(0,n);
      function arrange(xs){
        if(xs.length===n)return xs;
        for(const x of shuffle(columns,random)){
          if(xs.includes(x)||Math.abs(x-xs.at(-1))===1)continue;
          const result=arrange([...xs,x]);
          if(result)return result;
        }
      }
      const flowers=arrange([]).map((x,y)=>y*n+x);
      const zones=Array(n*n).fill(-1);
      flowers.forEach((i,k)=>zones[i]=k);
      // Growing from each house keeps every region connected.
      const frontier=flowers.slice();
      while(frontier.length){
        const k=Math.floor(random()*frontier.length),i=frontier[k];
        const next=shuffle([i-n,i+n,i-1,i+1],random).find(j=>zones[j]===-1&&Math.abs(i%n-j%n)<=1);
        if(next===undefined)frontier.splice(k,1);
        else{zones[next]=zones[i];frontier.push(next);}
      }
      return encode({ids,zones,flowers});
    }
    const date=new Date(Math.floor(random()*512)*86400000).toISOString().slice(0,10);
    const b=Quartieri.puzzle(date,level);
    const {n,zones,ids,flowers}=b;
    const adj=ids.map(i=>ids.filter(j=>Math.abs(i%n-j%n)+Math.abs(Math.floor(i/n)-Math.floor(j/n))===1));
    let changes=0;
    for(const i of shuffle(ids,random)){
      if(flowers.includes(i))continue;
      const from=zones[i],to=shuffle(adj[i],random).find(j=>zones[j]!==from);
      if(to===undefined)continue;
      const rest=ids.filter(j=>j!==i&&zones[j]===from);
      if(rest.length<(b.advanced?4:2))continue;
      const reached=new Set([rest[0]]);
      for(const j of reached)for(const k of adj[j])if(k!==i&&zones[k]===from)reached.add(k);
      if(reached.size!==rest.length)continue;
      zones[i]=zones[to];
      if(++changes===n)break;
    }
    return encode(b);
  }
  // A challenge URL holds only the generator version, game, level and seed.
  function generate(level,city,seen,seed,version=2){
    const simple=!city&&level<2&&version===2;
    let x=seed;
    function random(){
      if(seed===undefined)return Math.random();
      x=(x+0x6D2B79F5)|0;
      let t=Math.imul(x^(x>>>15),1|x);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    }
    let best;
    for(let k=0;k<40;k++){
      const layout=city?districts(level,random):simple?starter(level+5,random):sites(level+5,random);
      if(!layout||seen.has(layout))continue;
      const board=decode(layout,city),logic=Deduzioni.prepare(board);
      if(simple&&!direct(board,logic))continue;
      if(!best||logic.fixed.size<best.logic.fixed.size)best={layout,board,logic};
      if(logic.fixed.size<=Math.floor(board.flowers.length/4))break;
    }
    return best;
  }
  return {generate,decode,encode};
})();
