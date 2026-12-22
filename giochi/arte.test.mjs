import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sheet,seeded} from './arte.js';
import * as plaza from './vortice.js';
import * as tower from './attico.js';
import * as glass from './prismi.js';
import {step} from './traccia.js';

function setup(t){
  const noop=()=>{};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(target,key)=>target[key]??noop});
  const canvases=[];
  const old=globalThis.document;
  globalThis.document={createElement(type){
    assert.equal(type,'canvas');
    const el={getContext:()=>ctx};canvases.push(el);
    return el;
  }};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  return {ctx,canvases};
}

test('A changed revision clears the backing image and reuses the same canvas',t=>{
  const {ctx,canvases}=setup(t);
  let count=0,clear=0;
  ctx.clearRect=()=>clear++;
  const tile=sheet(1.75),layer={},revision={};
  const paint=(rev,w=53)=>tile(ctx,layer,0,0,w,70,()=>count++,rev);
  paint(revision);paint(revision);paint({});paint({},65);
  assert.equal(clear,2);
  assert.equal(count,3);
  assert.equal(canvases.length,1);
  assert.equal(canvases[0].width,114);
});

test('Il cambio di risoluzione mantiene le immagini e ne aggiorna una per fotogramma, senza duplicarle',t=>{
  const {ctx,canvases}=setup(t);
  const tile=sheet(1),keys=['sky',{},'tree',{}];
  let paints=0;
  function paint(scale,revision=1){
    const initial=paints;
    tile.frame(scale);
    for(const [i,key] of keys.entries()){
      for(let j=0;j<3;j++)tile(ctx,key,10,5,100,60,()=>paints++,i<2?revision:1);
    }
    return paints-initial;
  }
  assert.equal(paint(1),4);assert.equal(paint(1),0);
  for(const scale of [.7,1.75,1]){
    assert.equal(paint(scale),0);
    for(let i=1;i<=keys.length;i++){
      assert.equal(paint(scale),1);
      assert.equal(canvases.filter(c=>c.width===100*scale).length,i);
    }
    assert.equal(paint(scale),0);assert.equal(canvases.length,4);
  }
  // Real content changes may never wait for the adaptive refresh.
  assert.equal(paint(.84,2),2);
  assert.equal(canvases[0].width,84);assert.equal(canvases[1].width,84);
  assert.equal(paint(.84,2),1);assert.equal(paint(.84,2),1);
  assert.equal(paint(.84,2),0);assert.equal(canvases.length,4);
});

test('Oggetti nidificati e ritorni di qualità conservano il limite di un solo aggiornamento',t=>{
  const {ctx,canvases}=setup(t);
  const tile=sheet(1);
  let count=0;
  const roof=()=>tile(ctx,'roof',0,0,50,30,()=>count++);
  function city(scale){
    const old=count;tile.frame(scale);
    tile(ctx,'block',0,0,100,100,()=>{count++;roof();});roof();
    return count-old;
  }
  assert.equal(city(1),2);assert.equal(city(.7),0);
  assert.equal(city(.7),1);
  assert.deepEqual(canvases.map(c=>c.width),[100,35]);
  assert.equal(city(.7),1);assert.equal(city(.7),0);
  assert.deepEqual(canvases.map(c=>c.width),[70,35]);
  assert.equal(city(1),0);assert.equal(city(1),1);
  assert.deepEqual(canvases.map(c=>c.width),[70,50]);
  assert.equal(city(1),1);assert.equal(city(1),0);
  assert.deepEqual(canvases.map(c=>c.width),[100,50]);
});

test('Durante il cambio un nuovo quartiere è subito visibile e poi recupera i dettagli interni',t=>{
  const {ctx,canvases}=setup(t);
  const tile=sheet(1),layer={},seen=[];
  function render(scale,revision){
    tile.frame(scale);
    tile(ctx,layer,0,0,120,90,()=>{
      seen.push('street-'+revision);
      for(const child of ['snow','tree'])tile(ctx,child,0,0,40,30,()=>seen.push(child));
    },revision);
    return seen.splice(0);
  }
  assert.deepEqual(render(1,1),['street-1','snow','tree']);
  assert.deepEqual(render(1.5,2),['street-2']);
  assert.deepEqual(render(1.5,2),['snow']);
  assert.deepEqual(render(1.5,2),['tree']);
  assert.deepEqual(render(1.5,2),['street-2']);
  assert.deepEqual(render(1.5,2),[]);
  assert.deepEqual(canvases.map(c=>c.width),[180,60,60]);
});

test('Even after 300 floors, the tower keeps 15 detailed floors, one moving layer and a bounded overview',t=>{
  const {ctx,canvases}=setup(t);
  const s=tower.create(seeded(73)),tile=sheet(1.75);
  s.pad=78;s.tail=42;s.reduced=true;
  for(let i=0;i<300;i++){
    s.lock=0;s.offset=0;s.time=i;tower.act(s);s.lock=0;s.rise=0;tower.draw(ctx,s,tile);
  }
  assert.equal(s.n,300);
  // Day, dusk and night use the same full-screen texture.
  assert.equal(canvases.filter(c=>c.width===630&&c.height===1260).length,1);
  assert.equal(canvases.filter(c=>c.width===371&&c.height===228).length,16);
  const before=canvases.length;
  s.over='fine';
  for(let i=1;i<=35;i++){s.endingView=i/35;tower.draw(ctx,s,tile);}
  assert.equal(canvases.length,before+1);
  assert.ok(canvases.at(-1).height<=1470);
  assert.ok(canvases.at(-1).width<=770);
});

test('Falling pieces reuse at most six surfaces for a long series of cuts',t=>{
  const {ctx,canvases}=setup(t),tile=sheet(1);
  const s=tower.precision(seeded(73));
  s.reduced=true;
  const place=v=>{
    s.offset=v;tower.act(s);tower.draw(ctx,s,tile);
    assert.equal(new Set(s.drop.map(p=>p.slot)).size,s.drop.length);
    for(let i=0;i<10;i++)tower.update(s,1/60);
  };
  for(let i=0;i<12;i++)place(7);
  for(let i=0;i<300;i++){
    place(0);place(0);place(0);place(-10);
  }
  assert.equal(s.n,1212);
  assert.ok(canvases.filter(c=>c.width===212&&c.height===130).length<=15+1+6);
});

test('Galleria · la spunta segue anche il secondo colpo e il foro viene ridisegnato sullo stesso supporto',t=>{
  const {ctx,canvases}=setup(t),tile=sheet(1);
  const s=glass.create(seeded(5));
  let clear=false;
  ctx.fillText=word=>{if(word==='Via libera')clear=true;};
  const paint=expected=>{
    clear=false;
    glass.draw(ctx,s,tile);
    assert.equal(clear,expected);
    assert.equal(clear,!glass.blocked(s));
  };
  paint(false);
  glass.act(s,185,231);
  for(let i=0;i<13;i++)step(glass,s,1/60);
  paint(false);
  const count=canvases.length;
  const pt=glass.target(s.gates[0].panes[0],1-s.z);
  glass.act(s,pt.x,pt.y);
  for(let i=0;i<14;i++)step(glass,s,1/60);
  paint(true);
  assert.equal(canvases.length,count);
  assert.equal(s.gates[0].panes[0].holes.length,2);
});
test('Galleria · invito a correggere solo finché c’è tempo e nessun tiro è in volo',t=>{
  const {ctx}=setup(t),tile=sheet(1);
  const s=glass.tandem(seeded(5)),words=new Set();
  s.contrast=true;s.reduced=true;s.low=true;
  ctx.fillText=word=>words.add(word);
  const paint=n=>{
    for(let i=0;i<n;i++)step(glass,s,1/60);
    words.clear();
    glass.draw(ctx,s,tile);
    assert.equal(words.has('Via libera'),!s.crash&&!glass.blocked(s));
    return words.has('Tocca di nuovo il cerchio');
  };
  glass.act(s,185,231);
  assert.equal(paint(13),true);
  assert.ok(words.has('Resta del vetro'));
  const pt=glass.target(s.gates[0].panes[0],1-s.z);
  glass.act(s,pt.x,pt.y);
  assert.equal(paint(1),false);
  assert.equal(paint(13),false);
  assert.ok(words.has('Via libera')&&!words.has('Resta del vetro'));
  while(s.n<1&&!s.over)step(glass,s,1/60);
  glass.act(s,180,271);
  assert.equal(paint(16),true);
  assert.equal(paint(115),false);
  assert.ok(words.has('Resta del vetro'));
  assert.equal(paint(20),false);
  assert.ok(words.has('Segui il bersaglio!')&&!words.has('Tira prima!'));
});

test('Galleria · le superfici restano limitate dopo 300 arcate, anche cambiando qualità',t=>{
  const {ctx,canvases}=setup(t),tile=sheet(1);
  const s=glass.create(seeded(73));
  let turn=-1,count=0,clear=false;
  ctx.fillText=word=>{if(word==='Via libera')clear=true;};
  for(let i=0;i<25000&&s.n<300&&!s.over;i++){
    if(turn!==s.n&&s.z>=.43&&glass.blocked(s)){
      const d=1-s.z,a=.38*glass.pace(s)*(.05+.14*d);
      const pt=glass.target(s.gates[0].panes[0],d-a);
      const k=(.08+.92*(d-a))/(.08+.92*d);
      glass.act(s,180+(pt.x-180)*k,271+(pt.y-271)*k);
      turn=s.n;
    }
    step(glass,s,1/60);
    if(i%11===0){
      clear=false;s.low=i%2===0;
      glass.draw(ctx,s,tile);
      assert.equal(clear,!glass.blocked(s));
      if(s.n<100)count=canvases.length;
    }
  }
  assert.equal(s.chain,300);
  assert.equal(canvases.length,count);
  assert.ok(count<=18);
});

test('Contrasto alto · segnali distinti per pericolo, direzione, allineamento e parità',async t=>{
  const {ctx}=setup(t);
  const marks=new Set();
  for(const id of ['passi','attico','ponteggi','tetti','borghi','vortice']){
    const g=await import('./'+id+'.js'),s=g.create(seeded(5)),drawTile=sheet(1);
    const tile=(c,key,...args)=>{
      if(typeof key==='string')marks.add(key);
      drawTile(c,key,...args);
    };
    s.low=true;s.reduced=true;s.pad=50;s.tail=80;
    if(id==='passi'){
      Object.assign(s.lanes[1],{type:'rail',speed:2,gap:35,offset:-3,bridge:false});
      Object.assign(s.lanes[2],{type:'park',ice:true,broken:[1],star:null});
    }
    if(id==='attico')s.offset=0;
    if(id==='ponteggi')s.pieces[0]=1;
    if(id==='borghi'){s.drops=3;g.aim(s,66);}
    if(id==='vortice'){
      s.active=true;s.score=25;
      for(let i=0;i<3;i++)Object.assign(s.bots[i],{x:s.x+80*(i-1),y:s.y-78,score:i*25});
    }
    for(const high of [false,true]){
      marks.clear();s.contrast=high;
      const before=[s.score,s.time,s.x,s.y,s.n,s.over];
      g.draw(ctx,s,tile);
      assert.deepEqual([s.score,s.time,s.x,s.y,s.n,s.over],before);
      if(!high){
        const warnings=()=>[...marks].filter(k=>k.startsWith('badge-')||k.startsWith('bold-gloss'));
        // The approaching train and a centred floor need a visible symbol
        // even at normal contrast. Clear it when conditions change.
        const cues={passi:['badge-train'],attico:['badge-check']};
        assert.deepEqual(warnings(),cues[id]||[],id);
        if(id==='attico'){
          for(const [offset,expected] of [[6,[]],[112,['badge-cross']]]){
            marks.clear();s.offset=offset;g.draw(ctx,s,tile);
            assert.deepEqual(warnings(),expected);
            assert.equal(marks.has('stripes'),offset===6);
          }
          s.offset=0;
        }
        if(id==='passi'){
          marks.clear();
          s.lanes[1].offset=12;
          g.draw(ctx,s,tile);
          assert.deepEqual(warnings(),['badge-step','badge-check']);
          marks.clear();s.row=s.cam=1;
          g.draw(ctx,s,tile);
          assert.deepEqual(warnings(),['badge-check']);
          marks.clear();s.row=s.cam=0;s.x=1;
          g.draw(ctx,s,tile);
          assert.deepEqual(warnings(),['badge-detour']);
          marks.clear();s.x=0;s.row=s.cam=2;
          g.draw(ctx,s,tile);
          assert.deepEqual(warnings(),[]);
          s.row=s.cam=0;
          s.lanes[1].offset=-3;
        }
        continue;
      }
      if(id==='tetti')assert.ok(marks.has('badge-left')||marks.has('badge-right'));
      if(id==='borghi')assert.ok(marks.has('bold-gloss0'));
      const expected={passi:['train','cross'],attico:['check'],ponteggi:['check','!'],tetti:[],borghi:['check'],vortice:['!','=','+']};
      for(const mark of expected[id])assert.ok(marks.has('badge-'+mark),id+' '+mark);
    }
  }
});

test('Torre completa dal suolo alla cima e dettaglio con un numero fisso di immagini',t=>{
  const {ctx,canvases}=setup(t),tile=sheet(1);
  const s=tower.create(seeded(73));
  s.pad=0;s.tail=0;s.reduced=true;
  for(let i=1;i<=2200;i++){
    s.lock=0;s.offset=0;tower.act(s);
    if(![15,16,112,114,115,255,256,300,2200].includes(i))continue;
    s.endingView=1;s.over='fine';s.rise=0;s.lock=0;
    tower.draw(ctx,s,tile);
    const {parts,w,h,k}=s.overview;
    assert.equal(parts[0].f.i,0);
    assert.equal(parts.at(-1).f.i,i-15);
    assert.equal(s.floors[0].i,i-14);
    assert.ok(parts.length<=242&&w*k<=440.001&&h*k<=840.001);
    for(let j=1;j<parts.length;j++){
      assert.ok(Math.abs(parts[j].v+parts[j].height-parts[j-1].v)<.001);
    }
    const total=parts.reduce((sum,p)=>sum+p.height,0);
    assert.ok(Math.abs(total-26*Math.min(i-14,100))<.001);
    s.endingView=0;s.over='';
  }
  const score=s.score,top=s.floors.at(-1);
  for(let i=2200;i>=1;i-=7)tower.draw(ctx,tower.cutaway(s,i),tile);
  assert.equal(canvases.filter(c=>c.width===212&&c.height===130).length,22);
  assert.equal(s.floors.at(-1),top);assert.equal(s.score,score);
});

test('Tetti · un solo supporto grande anche dopo 500 cambi di tratto',async t=>{
  const game=await import('./tetti.js');
  const {ctx,canvases}=setup(t),tile=sheet(1);
  const s=game.create(seeded(73));
  Object.assign(s,{reduced:true,low:true,pad:130,tail:70});
  game.act(s);
  for(let i=0;i<40500;i++){
    if(s.tiles.some(t=>t.turn&&!t.done&&Math.abs(t.i-s.i)<.35&&t.i-s.i+(t.x-s.x)*s.dir<=2.28*game.pace(s)/60))game.act(s);
    step(game,s,1/60);
    if(!(i%30))game.draw(ctx,s,tile);
  }
  assert.ok(!s.over&&s.steps>3500);
  assert.equal(canvases.filter(c=>c.width===370&&c.height>1150).length,1);
  assert.ok(canvases.length<=22);
});

test('Borgo · le stelle riutilizzano cinque immagini piccole anche nelle catene lunghe',async t=>{
  const {ctx,canvases}=setup(t),tile=sheet(1);
  const game=await import('./borghi.js');
  const s=game.create(seeded(23));
  s.drops=3;s.time=s.lastMerge=2;
  for(let n=2;n<=44;n++){
    s.combo=n;s.chainPoints=n*5;s.ripple={x:180,y:330,r:23,k:1};
    if(s.chain.length===0)s.chain.push({n:1,x:146,y:365,bx:145,by:345});
    if(s.chain.length===5)s.chain.shift();
    s.chain.push({n,x:180,y:373,bx:50+n%5*60,by:350});
    game.draw(ctx,s,tile);
    assert.equal(canvases.filter(c=>c.width===40&&c.height===40).length,Math.min(n,5));
  }
});

test('Ponteggi · tre cieli su un solo supporto, nessuna nuova immagine dopo il secondo giro',async t=>{
  const {ctx,canvases}=setup(t),tile=sheet(1);
  const game=await import('./ponteggi.js');
  const s=game.create(seeded(12));
  s.pad=100;s.tail=54;
  let total=0;
  for(let i=0;i<180;i++){
    s.pieces[0]=[0,-1,1][i%3];
    game.act(s,s.pieces[0]===1?70:260);
    for(let j=0;j<15;j++){
      step(game,s,1/60);
      game.draw(ctx,s,tile);
    }
    if(i===119)total=canvases.length;
  }
  assert.equal(canvases.length,total);
  assert.equal(canvases.filter(c=>c.width===360&&c.height===693).length,1);
});

test('Passi · la strada copre tutto il telefono anche su ghiaccio, al ritorno e ai bordi',async t=>{
  const {ctx}=setup(t),game=await import('./passi.js');
  const s=game.create(seeded(73)),atlas=sheet(1);
  const keys=new Set(),tiles=[];
  const draw=(c,k,x,y,w,h,fn,rev)=>{
    if(typeof k==='object'){
      keys.add(k);
      if(c)tiles.push({x,y,w,h,k});
      assert.ok(w*h<45000,'a tile must not be a full-screen patch');
    }
    atlas(c,k,x,y,w,h,fn,rev);
  };
  for(const height of [600,779.52,860]){
    s.pad=(height-600)*.65;s.tail=height-600-s.pad;
    for(let i=0;i<120;i++){
      s.cam=8+Math.sin(i*.07)*7.5;s.pan=2.41*Math.cos(i*.43);
      s.low=i%2===0;tiles.length=0;atlas.frame(1);game.draw(ctx,s,draw);
      assert.equal(tiles.length,new Set(tiles.map(v=>v.k)).size);
      // Horizontal strips must overlap from one edge to the other.
      const ys=Array.from(new Set(tiles.map(v=>v.y))).sort((a,b)=>a-b);
      let end=-s.pad;
      for(const y of ys){
        const line=tiles.filter(v=>v.y===y).sort((a,b)=>a.x-b.x);
        if(y+line[0].h<=-s.pad||y>=600+s.tail)continue;
        assert.ok(y<=end);
        let x=0;
        for(const v of line){
          if(v.x+v.w<=0||v.x>=360)continue;
          assert.ok(v.x<=x);x=v.x+v.w;
        }
        assert.ok(x>=360);
        end=y+line[0].h;
      }
      assert.ok(end>=600+s.tail);
    }
  }
  assert.ok(keys.size<=18);
});

test('Passi · nessuna ricostruzione completa nel cambio di qualità e nessun lavoro extra da fermo',async t=>{
  const {ctx}=setup(t),game=await import('./passi.js');
  const s=game.create(seeded(37)),atlas=sheet(1);
  s.pad=106;s.tail=66;
  let count;
  function paint(scale){
    count=0;s.low=scale<=1.12;atlas.frame(scale);
    game.draw(ctx,s,(c,k,x,y,w,h,fn,rev)=>atlas(c,k,x,y,w,h,p=>{
      if(typeof k==='object')count++;
      fn(p);
    },rev));
    return count;
  }
  const visible=paint(1);assert.ok(visible>1);
  for(let n=0;n<40;n++)assert.equal(paint(1),0);
  for(const scale of [.86,.78,1,1.56,1]){
    assert.equal(paint(scale),0);
    let sum=0;
    for(let n=0;n<80;n++){
      const changed=paint(scale);assert.ok(changed<=1);sum+=changed;
    }
    assert.equal(sum,visible);
  }
});

test('Passi · il riciclo mantiene il terreno già superato fuori dalla simulazione',async t=>{
  const {ctx}=setup(t),game=await import('./passi.js');
  const s=game.create(seeded(146)),tile=sheet(1);
  s.pad=169;s.tail=91;s.low=true;
  const keys=new Set();
  for(let i=0;i<180;i++){
    s.lanes.find(a=>a.i===s.row+1).type='park';
    game.act(s);
    for(let j=0;j<12;j++)step(game,s,1/60);
    tile.frame(1);
    game.draw(ctx,s,(c,k,...args)=>{
      if(typeof k==='object')keys.add(k);
      tile(c,k,...args);
    });
    assert.ok(s.lanes.length<=28);
    assert.ok(keys.size<=18);
  }
  assert.equal(s.top,180);
  assert.equal(s.behind.length,16);
  for(const a of s.behind){
    assert.ok(a.i<s.lanes[0].i);
    assert.deepEqual(Object.keys(a),['i','type','ice']);
  }
  for(let n=0;n<4;n++){
    game.act(s,0,0,0,40);
    for(let j=0;j<12;j++)step(game,s,1/60);
  }
  assert.equal(s.row,177);assert.equal(s.over,'');
});

test('Passi · barche e tronchi condividono un modello per tipo anche se cambia il colore della fila',async t=>{
  const {ctx}=setup(t),game=await import('./passi.js'),atlas=sheet(1);
  const s=game.create(seeded(73)),seen=new Map();
  Object.assign(s,{low:true,pad:120,tail:60,cam:7});
  const river=s.lanes[7];
  assert.equal(river.type,'water');
  const paint=(c,k,x,y,w,h,fn,rev)=>atlas(c,k,x,y,w,h,p=>{
    if(typeof k==='string'&&/^(log|boat)/.test(k))seen.set(k,(seen.get(k)||0)+1);
    fn(p);
  },rev);
  for(const wood of [true,false])for(const color of [2,0,1]){
    river.wood=wood;river.color=color;atlas.frame(1);game.draw(ctx,s,paint);
  }
  assert.equal(seen.size,2);
  assert.deepEqual([...seen.values()],[1,1]);
});

function districtMap(t){
  const {ctx}=setup(t),tile=sheet(1);
  const s=plaza.districts(seeded(46));
  s.bins.forEach(cell=>cell.length=0);
  s.low=true;s.pad=s.tail=0;s.cars=[];
  const add=(x,y,k)=>s.bins[Math.floor(y/104)*16+Math.floor(x/104)].push({x,y,k});
  let clips,items;
  ctx.clip=()=>clips++;
  ctx.drawImage=image=>{if(image===s.sprites.sheet)items++;};
  function render(){
    clips=items=0;
    plaza.draw(ctx,s,tile);
    return {clips,items,blocks:s.map.filter(Boolean).length};
  }
  return {s,add,render};
}

test('Vortice · il cambio di livello aggiorna solo gli aloni sbloccati',t=>{
  const {s,add,render}=districtMap(t);
  add(936,936,1);add(1038,1080,2);add(640,663,3);
  assert.deepEqual(render(),{clips:0,items:3,blocks:4});
  s.rank=1;
  assert.deepEqual(render(),{clips:1,items:1,blocks:4});
  assert.equal(render().items,0);
  s.rank=4;
  assert.deepEqual(render(),{clips:2,items:2,blocks:4});
  s.rank=5;
  assert.equal(render().clips,0);
});

test('Vortice · due raccolte sul confine ripuliscono i quattro isolati',t=>{
  const {s,add,render}=districtMap(t);
  add(828,829,0);add(836,829,0);add(943,945,2);
  render();plaza.steer(s,0,0);step(plaza,s,1/60);
  assert.equal(s.score,2);
  // Only the two falling stars are redrawn. The distant kiosk stays cached.
  assert.deepEqual(render(),{clips:4,items:2,blocks:4});
  assert.equal(render().clips,0);
});

test('Vortice · anticipa un solo isolato per fotogramma libero',t=>{
  const {s,render}=districtMap(t);
  s.x=645;s.pad=s.tail=90;s.vx=-185;s.active=true;
  assert.equal(render().blocks,8);
  assert.equal(render().blocks,9);
  s.rank=1;
  assert.equal(render().blocks,9);
  assert.equal(render().blocks,10);
  s.vx=0;
  assert.equal(render().blocks,10);
  s.x=601;
  assert.equal(render().blocks,12);
});
