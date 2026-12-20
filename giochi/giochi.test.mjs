import test from 'node:test';
import assert from 'node:assert/strict';
import {advance} from './sala.js';
import {seeded} from './arte.js?v=1';
import * as passi from './passi.js';
import * as attico from './attico.js';
import * as prismi from './prismi.js';
import * as ponteggi from './ponteggi.js';
import * as tetti from './tetti.js';
import * as borghi from './borghi.js';
import * as vortice from './vortice.js';

function run(g,s,n){
  for(let i=0;i<n&&!s.over;i++)advance(g,s,1/60);
}
for(const [id,g] of Object.entries({passi,attico,prismi,ponteggi,tetti,borghi,vortice})){
  test(id+' · la guida gioca una partita indipendente e riesce nelle mosse',()=>{
    const s=g.create(seeded(7123)),other=g.create(seeded(7123));
    for(const {wait=0,after=.5,hold=0,x,y,dx=0,dy=0} of g.demo){
      run(g,s,Math.round(wait*60));g.act(s,x+dx,y+dy,dx,dy);
      run(g,s,Math.round(hold*60));g.steer?.(s,0,0);
      run(g,s,Math.round(after*60));
      assert.equal(s.over,'');
    }
    assert.ok(s.score>0);assert.equal(other.score,0);
  });
}
test('Passi · sul tram si perde, i tronchi trasportano, il terreno resta limitato',()=>{
  const s=passi.create(seeded(134));
  s.row=2;s.lanes[2].offset=0;
  run(passi,s,1);assert.match(s.over,/tram/);
  const a=passi.create(seeded(98));
  a.row=7;a.lanes[7].offset=0;
  run(passi,a,30);assert.ok(Math.abs(a.x)>.3);assert.equal(a.over,'');
  run(passi,a,300);assert.match(a.over,/fiume/);
  const b=passi.create(seeded(44));
  for(let i=0;i<200;i++){
    b.lanes.forEach(a=>a.type='park');passi.act(b);run(passi,b,12);
  }
  assert.equal(b.top,200);assert.ok(b.lanes.length<=20);
});
test('Passi · treni segnalati in anticipo e automobili distinte dai tram',()=>{
  const s=passi.create(seeded(98));
  s.row=8;s.lanes[9].offset=-12;assert.match(passi.info(s),/Aspetta/);
  s.lanes[9].offset=10;assert.match(passi.info(s),/Via libera/);
  s.row=9;s.lanes[9].offset=0;run(passi,s,1);assert.match(s.over,/treno/);
  const a=passi.create(seeded(98));
  a.row=4;a.lanes[4].offset=0;run(passi,a,1);assert.match(a.over,/auto/);
  const b=passi.create(seeded(41));
  b.row=6;assert.match(passi.info(b),/tronco/);
  b.row=10;assert.match(passi.info(b),/barca/);
  b.row=11;b.lanes[11].offset=0;run(passi,b,30);
  assert.equal(b.over,'');assert.ok(Math.abs(b.x)>.3);
});
test('Passi · le stelle fermano solo auto e tram, le impronte restano limitate',()=>{
  const s=passi.create(seeded(99));
  s.stars=2;passi.act(s);run(passi,s,12);
  assert.equal(s.stars,0);assert.ok(s.freeze>3.9);
  const before=s.lanes.map(a=>a.offset);run(passi,s,50);
  for(const i of [2,4,5])assert.equal(s.lanes[i].offset,before[i]);
  for(const i of [7,9,11])assert.notEqual(s.lanes[i].offset,before[i]);
  run(passi,s,220);assert.equal(s.freeze,0);
  for(let i=0;i<12;i++){passi.act(s,0,0,i%2?40:-40,0);run(passi,s,13);}
  assert.equal(s.tracks.length,6);
});
test('Attico · taglio sui due assi, espansione con tre centri e caduta',()=>{
  const s=attico.create(seeded(23));
  const place=v=>{s.offset=v;attico.act(s);run(attico,s,16);};
  place(30);place(-33);
  assert.equal(s.floors.at(-1).w,82);assert.equal(s.floors.at(-1).d,79);
  place(0);place(1);place(-4);
  assert.equal(s.floors.at(-1).w,95);
  for(let i=0;i<80;i++)place(0);
  assert.equal(s.floors.length,15);
  place(133);assert.ok(s.over);
});
test('Galleria · impatto nel punto scelto, stella sulla seconda lastra e urto',()=>{
  const s=prismi.create(seeded(46));prismi.act(s,108,226);
  assert.equal(s.lights,11);assert.equal(s.shots.length,1);
  run(prismi,s,11);assert.equal(s.shards.length,24);assert.equal(s.panes.length,0);
  assert.equal(s.score,3);run(prismi,s,45);assert.equal(s.n,1);
  prismi.act(s,180,280);run(prismi,s,16);assert.equal(s.lights,13);
  run(prismi,s,1100);assert.match(s.over,/urtato/);assert.equal(s.lights,0);
});
test('Galleria · un tiro a vuoto costa una sfera e due vetri richiedono due tiri',()=>{
  const s=prismi.create(seeded(55));
  prismi.act(s,20,110);run(prismi,s,18);
  assert.equal(s.score,0);assert.equal(s.lights,11);assert.equal(s.panes.length,1);
  s.n=3;prismi.act(s,180,275);run(prismi,s,72);
  assert.equal(s.panes.length,2);
  prismi.act(s,140,278);run(prismi,s,15);assert.equal(s.panes.length,1);
  prismi.act(s,220,278);run(prismi,s,15);assert.equal(s.panes.length,0);
  assert.ok(s.shards.length<=56);
  run(prismi,s,70);assert.equal(s.shards.length,0);
  s.lights=1;prismi.act(s,180,280);run(prismi,s,12);
  assert.equal(s.over,'');assert.equal(s.lights,3);
});
test('Ponteggi · il rivale può vincere e il vaso ferma la sfida',()=>{
  const s=ponteggi.create(seeded(89));
  for(let i=0;i<20;i++){ponteggi.act(s,s.pieces[0]===1?10:300);run(ponteggi,s,9);}
  assert.equal(s.score,30);assert.equal(s.count,20);
  s.enemy=22;
  for(let i=0;i<20;i++)ponteggi.act(s,s.pieces[0]===1?10:300);
  assert.equal(s.score,50);
  run(ponteggi,s,500);assert.match(s.over,/Tempo/);
  const a=ponteggi.create(seeded(1));ponteggi.act(a,300);assert.match(a.over,/vaso/);
});
test('Tetti · ogni curva è giocabile e non girare provoca la caduta',()=>{
  for(let seed=1;seed<=15;seed++){
    const s=tetti.create(seeded(seed));tetti.act(s);
    for(let i=0;i<4000&&!s.over;i++){
      if(s.tiles.some(t=>t.turn&&!t.done&&Math.abs(t.i-s.i)<.05))tetti.act(s);
      run(tetti,s,1);
      assert.ok(s.tiles.length<40);
    }
    assert.equal(s.over,'');assert.ok(s.steps>200);
  }
  const a=tetti.create(seeded(5));tetti.act(a);run(tetti,a,150);assert.ok(a.over);
});
test('Borgo · due uguali si fondono una volta, il limite lascia il tempo di assestarsi',()=>{
  const s=borghi.create(seeded(50));
  borghi.act(s,180);borghi.act(s,180);assert.equal(s.drops,1);run(borghi,s,100);
  borghi.act(s,180);run(borghi,s,100);assert.equal(s.score,1);assert.equal(s.pieces.length,7);
  for(let n=0;n<3;n++){
    const a=borghi.create(seeded(n));
    for(let i=0;i<180&&!a.over;i++){
      borghi.act(a,130+i%3*20);run(borghi,a,47);
      assert.ok(a.pieces.every(p=>Number.isFinite(p.x+p.y)&&p.x>=21+p.r-.01&&p.x<=339-p.r+.01));
    }
    assert.ok(a.over);
  }
});
test('Vortice · crescita per soglie, oggetto troppo grande, bordi e fine della festa',()=>{
  const s=vortice.create(seeded(11));
  s.items=[{x:520,y:520,k:2},...Array.from({length:3},()=>({x:520,y:520,k:0}))];
  vortice.steer(s,0,0);run(vortice,s,5);assert.equal(s.rank,1);assert.equal(s.total,3);
  vortice.steer(s,-60,60);run(vortice,s,5500);
  assert.ok(s.x>=0&&s.y<=1040);assert.ok(s.over);
});
