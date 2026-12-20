import test from 'node:test';
import assert from 'node:assert/strict';
import {advance} from './sala.js';
import {seeded} from './arte.js?v=3';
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
    for(const {wait=0,after=.5,hold=0,x,y,dx=0,dy=0,skip=false} of g.demo){
      run(g,s,Math.round(wait*60));if(!skip)g.act(s,x+dx,y+dy,dx,dy);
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
  assert.equal(b.top,200);assert.ok(b.lanes.length<=28);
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
test('Passi · le stelle danno punti senza mai fermare il traffico, le impronte restano limitate',()=>{
  const s=passi.create(seeded(99));
  s.stars=2;passi.act(s);run(passi,s,12);
  assert.equal(s.stars,3);assert.equal(s.score,3);
  const before=s.lanes.map(a=>a.offset);run(passi,s,50);
  for(const i of [2,4,5,7,9,11])assert.notEqual(s.lanes[i].offset,before[i]);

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
test('Galleria · un foro laterale resta locale e non protegge da un urto',()=>{
  const s=prismi.create(seeded(46));prismi.act(s,108,226);
  assert.equal(s.lights,11);assert.equal(s.shots.length,1);
  run(prismi,s,13);assert.ok(s.shards.length>0);
  const a=s.panes[0],h=a.holes[0];
  assert.ok(prismi.blocked(s));
  assert.ok(!prismi.solid(a,h.x,h.y)&&prismi.solid(a,0,0));
  run(prismi,s,68);
  assert.ok(s.crash>0);assert.equal(s.loss,3);assert.equal(s.lights,8);
  run(prismi,s,1200);assert.match(s.over,/urtato/);assert.equal(s.lights,0);
});
test('Galleria · aperture sovrapposte, ricarica e passaggio libero senza tiri',()=>{
  const s=prismi.create(seeded(5));
  prismi.act(s,146,271);run(prismi,s,14);
  prismi.act(s,180,271);run(prismi,s,14);
  assert.equal(s.panes[0].holes.length,2);
  assert.equal(prismi.blocked(s),null);
  run(prismi,s,56);assert.equal(s.n,1);
  s.lights=1;prismi.act(s,180,271);run(prismi,s,20);assert.equal(s.lights,3);
  run(prismi,s,132);assert.equal(s.n,2);assert.equal(prismi.blocked(s),null);
  run(prismi,s,141);assert.equal(s.n,3);assert.equal(s.lights,3);
  assert.ok(!s.over);
});
test('Galleria · un foro si sposta con la lastra e può uscire dal mirino',()=>{
  const s=prismi.create(seeded(17));
  const pane=s.panes[0];pane.swing=26;pane.x=18;
  s.time=(1.5*Math.PI)/2.15;
  prismi.act(s,180,271);run(prismi,s,13);
  assert.equal(prismi.blocked(s),null);
  run(prismi,s,51);
  assert.equal(prismi.blocked(s),pane);
  assert.equal(pane.holes.length,1);
});
test('Galleria · l’ultimo tiro in ritardo non segnala una perdita di zero sfere',()=>{
  const s=prismi.create(seeded(25));
  s.lights=1;s.z=.999;prismi.act(s,180,271);run(prismi,s,2);
  assert.match(s.over,/Sfere finite/);assert.equal(s.crash,0);
});
test('Galleria · un urto finale è visibile prima della sconfitta',()=>{
  const s=prismi.create(seeded(7));s.lights=3;s.active=true;
  run(prismi,s,82);assert.equal(s.loss,3);assert.equal(s.lights,0);
  assert.equal(s.over,'');run(prismi,s,56);assert.match(s.over,/urtato/);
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
      if(s.tiles.some(t=>t.turn&&!t.done&&Math.abs(t.i-s.i+(t.x-s.x)*s.dir)<.094&&Math.abs(t.i-s.i)<.4))tetti.act(s);
      run(tetti,s,1);
      assert.ok(s.tiles.length<=64);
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
    for(let i=0;i<300&&!a.over;i++){
      borghi.act(a,130+i%3*20);run(borghi,a,47);
      assert.ok(a.pieces.every(p=>Number.isFinite(p.x+p.y)&&p.x>=21+p.r-.01&&p.x<=339-p.r+.01));
    }
    assert.ok(a.over);
  }
});
test('Tetti · il tocco cambia soltanto la direzione anche a filo del bordo',()=>{
  const s=tetti.create(seeded(4));tetti.act(s);
  s.i=s.x=3.54;tetti.act(s);
  assert.equal(s.i,3.54);assert.equal(s.x,3.54);assert.equal(s.dir,-1);
  run(tetti,s,25);assert.ok(Math.abs(s.i+s.x-7.08)<1e-8);assert.ok(!s.fall);
  const b=tetti.create(seeded(4));tetti.act(b);b.i=b.x=3.47;tetti.act(b);run(tetti,b,60);assert.ok(b.over);
});
test('Borgo · un urto obliquo trasferisce rotazione, le bolle rallentano al suolo',()=>{
  const s=borghi.create(seeded(2));
  s.pieces=s.pieces.slice(0,1);
  const a=s.pieces[0];a.x=160;
  borghi.act(s,184);const b=s.pieces[1];
  run(borghi,s,68);assert.ok(Math.abs(b.omega)>.2);assert.ok(Math.abs(b.angle)>.1);
  const spin=Math.abs(b.omega);
  run(borghi,s,340);
  assert.ok(Math.abs(b.omega)<spin);assert.ok(b.x>b.r+20);
});
test('Vortice · scatto, ricarica e crescita progressiva',()=>{
  const s=vortice.create(seeded(21));
  vortice.steer(s,100,0);run(vortice,s,5);assert.ok(s.boost>0&&s.cool>3);
  run(vortice,s,30);assert.ok(s.total>=3&&s.rank<2);
  vortice.steer(s,0,0);vortice.steer(s,100,0);assert.equal(s.boost,0);
  assert.ok(!('left' in s));assert.equal(s.bots.length,5);
});
test('Vortice · una sconfitta contro un rivale e una vittoria per eliminazione',()=>{
  for(const win of [true,false]){
    const s=vortice.create(seeded(11));
    s.bots=s.bots.slice(0,1);
    Object.assign(s.bots[0],{x:s.x+5,y:s.y,score:34});
    if(win)s.score=50;
    vortice.steer(s,0,0);run(vortice,s,40);
    assert.ok(s.over);assert.equal(!!s.won,win);
    if(win)assert.equal(s.knockouts,1);else assert.match(s.over,/assorbito/);
  }
});
