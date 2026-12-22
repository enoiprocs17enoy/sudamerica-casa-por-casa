import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,follows} from './sala.js';
import {seeded} from './arte.js?v=8';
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
test('Borgo · la prima freccia porta su una casa uguale anche se si rilascia poco prima o dopo',()=>{
  const move=borghi.opening;
  for(const delta of [-18,0,18]){
    const s=borghi.create(seeded(7123));
    const x=move.x+move.dx+delta;
    borghi.aim(s,x);
    assert.equal(borghi.landing(s).match,true);
    assert.equal(s.drops,0);
    assert.equal(s.score,0);
    borghi.act(s,x);
    run(borghi,s,100);
    assert.equal(s.drops,1);
    assert.ok(s.score>0);
    assert.equal(s.over,'');
  }
  // Following the arrow is optional. Releasing in the middle must still
  // put the first house there, without a free merge or any aim assist.
  const center=borghi.create(seeded(7123));
  borghi.act(center,180);
  run(borghi,center,100);
  assert.equal(center.score,0);
});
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
  s.lanes[9].offset=10;assert.equal(passi.info(s),'Attraversa · 2 tocchi');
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
function aim(s,index=0){
  const g=s.gates[index],p=g.panes[0];
  const pt=prismi.target(p,index+1-s.z);
  prismi.act(s,pt.x,pt.y);
}
test('Galleria · meno schegge sui telefoni lenti, stessi fori e stesso passaggio',()=>{
  const standard=prismi.create(seeded(5)),mobile=prismi.create(seeded(5));
  mobile.low=true;
  for(const s of [standard,mobile]){aim(s);run(prismi,s,13);}
  assert.ok(standard.shards.length>mobile.shards.length);
  assert.deepEqual(standard.gates[0].panes[0].holes,mobile.gates[0].panes[0].holes);
  assert.equal(!!prismi.blocked(standard),!!prismi.blocked(mobile));
  assert.equal(standard.rng(),mobile.rng());
});
test('Galleria · un foro laterale resta locale e non protegge da un urto',()=>{
  const s=prismi.create(seeded(46));prismi.act(s,110,200);
  assert.equal(s.lights,11);assert.equal(s.shots.length,1);
  run(prismi,s,13);assert.ok(s.shards.length>0);
  const a=s.gates[0].panes[0],h=a.holes[0];
  assert.ok(prismi.blocked(s));
  assert.ok(!prismi.solid(a,h.x,h.y)&&prismi.solid(a,0,0));
  run(prismi,s,68);
  assert.ok(s.crash>0);assert.equal(s.loss,3);assert.equal(s.lights,8);
  run(prismi,s,1200);assert.match(s.over,/urtato/);assert.equal(s.lights,0);
});
test('Galleria · il bersaglio si sposta sul vetro rimasto e un secondo tiro allarga il varco',()=>{
  const s=prismi.create(seeded(5)),p=s.gates[0].panes[0];
  const before=p.mark;
  prismi.act(s,185,231);run(prismi,s,13);
  assert.equal(prismi.blocked(s),p);
  assert.ok(!prismi.solid(p,before.x,before.y)&&prismi.solid(p,p.mark.x,p.mark.y));
  aim(s);run(prismi,s,14);
  assert.equal(p.holes.length,2);
  assert.equal(prismi.blocked(s),null);
  run(prismi,s,57);assert.equal(s.n,1);
  s.lights=1;aim(s);run(prismi,s,20);assert.equal(s.lights,3);
  run(prismi,s,132);assert.equal(s.n,2);assert.equal(prismi.blocked(s),null);
  run(prismi,s,141);assert.equal(s.n,3);assert.equal(s.lights,3);
  assert.ok(!s.over);
});
test('Galleria · un tiro al centro apre un foro che ruota via dal passaggio',()=>{
  const s=prismi.create(seeded(17)),p=s.gates[0].panes[0];
  const pt=prismi.target(p,1-s.z);
  prismi.act(s,180,271);run(prismi,s,13);
  assert.equal(p.holes.length,1);
  assert.equal(prismi.blocked(s),p);
  run(prismi,s,45);
  const next=prismi.target(p,1-s.z);
  assert.ok(Math.hypot(next.x-pt.x,next.y-pt.y)>15);
  assert.equal(prismi.blocked(s),p);
  run(prismi,s,25);assert.equal(s.loss,3);
});
test('Galleria · un tiro fra le lastre può raggiungere la stella in lontananza',()=>{
  const s=prismi.create(seeded(9));
  aim(s);run(prismi,s,106);aim(s);run(prismi,s,158);
  assert.equal(s.n,2);run(prismi,s,47);
  const preview=s.gates[1];
  aim(s,1);run(prismi,s,10);
  assert.equal(preview.panes[0].holes.length,0);
  run(prismi,s,14);
  assert.equal(preview.panes[0].holes.length,1);
  assert.equal(s.lights,15);
  assert.ok(s.gates[0].panes.every(p=>!p.holes.length));
  run(prismi,s,56);
  assert.equal(s.gates[0],preview);
  assert.equal(prismi.blocked(s),null);
  run(prismi,s,129);assert.equal(s.n,4);assert.equal(s.chain,4);
});
test('Galleria · un foro ha meno tempo per aprirsi se si tira troppo tardi',()=>{
  const early=prismi.create(seeded(5)),late=prismi.create(seeded(5));
  late.z=.94;
  for(const s of [early,late]){aim(s);run(prismi,s,8);}
  assert.equal(prismi.blocked(early),null);
  assert.ok(prismi.blocked(late));
  assert.ok(late.gates[0].panes[0].holes[0].r<early.gates[0].panes[0].holes[0].r);
});
test('Galleria · i tocchi fissi al centro falliscono anche aspettando l’ultimo momento',()=>{
  for(const interval of [6,12,24,36,60,90,120,0]){
    const s=prismi.create(seeded(11));
    let turn=-1;
    for(let i=0;i<1800&&!s.over;i++){
      if(interval?i%interval===0:turn!==s.n&&(s.z>=.88||!s.n)&&prismi.blocked(s)){
        prismi.act(s,180,271);turn=s.n;
      }
      run(prismi,s,1);
    }
    assert.ok(s.over&&s.score<40);
  }
});
test('Galleria · le rotazioni restano superabili anticipando il movimento anche ad alta velocità',()=>{
  for(const seed of [8,20,91]){
    const s=prismi.create(seeded(seed));
    s.low=seed===8;
    let turn=-1;
    for(let i=0;i<5000&&s.n<40&&!s.over;i++){
      if(turn!==s.n&&s.z>=.43&&prismi.blocked(s)){
        const d=1-s.z;
        const ahead=(.38*prismi.pace(s))*(.05+.14*d);
        const pt=prismi.target(s.gates[0].panes[0],d-ahead);
        const k=(.08+.92*(d-ahead))/(.08+.92*d);
        prismi.act(s,180+(pt.x-180)*k,271+(pt.y-271)*k);
        turn=s.n;
      }
      run(prismi,s,1);
      assert.equal(s.gates.length,4);
    }
    assert.equal(s.chain,40);assert.ok(!s.over);
  }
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
test('Borgo · la guida anticipa solo il primo contatto e distingue le coppie',()=>{
  const s=borghi.create(seeded(5));
  s.pieces=[];
  assert.deepEqual(borghi.landing(s),{y:557,r:18,match:false});
  s.pieces.push({x:180,y:330,r:18,k:0});
  assert.deepEqual(borghi.landing(s),{y:294,r:18,match:true});
  s.pieces.push({x:180,y:240,r:23,k:1});
  assert.deepEqual(borghi.landing(s),{y:199,r:18,match:false});
  borghi.aim(s,221);
  assert.deepEqual(borghi.landing(s),{y:557,r:18,match:false});
  assert.equal(s.drops,0);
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
test('Borgo · una sequenza salvata conserva l’ordine delle fusioni successive',()=>{
  // First three releases from a 91.1 session. A new bubble must join
  // the following collision pass, never the one that created it.
  const s=borghi.create(seeded(47));
  s.reduced=true;
  for(const x of [180,76]){
    borghi.act(s,x);
    run(borghi,s,480);
  }
  assert.equal(s.score,5);
  borghi.act(s,284);
  run(borghi,s,120);
  assert.equal(s.score,19);
  assert.deepEqual(s.pieces.map(p=>[p.k,Math.round(p.x),Math.round(p.y)]),
    [[2,133,546],[0,179,557],[2,53,546],[3,248,539]]);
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

test('Arcade · il ritmo cresce, resta controllabile e si azzera a ogni partita',()=>{
  for(const [g,key] of [[passi,'top'],[attico,'n'],[prismi,'n'],[ponteggi,'count'],[tetti,'steps'],[borghi,'drops'],[vortice,'time']]){
    const s=g.create(seeded(4));
    let rate=g.pace(s);
    assert.equal(rate,1);
    for(const n of [10,30,80,200,600,10000]){
      s[key]=n;
      const next=g.pace(s);
      assert.ok(next>rate&&next<3.6,key+' '+n);
      rate=next;
    }
    assert.equal(g.pace(g.create(seeded(4))),1);
  }
});
test('Passi · cresce la velocità di ogni corsia e tornare indietro non la riduce',()=>{
  const s=passi.create(seeded(55));
  const road=s.lanes[4],river=s.lanes[7],rail=s.lanes[9];
  const initial=[road,river,rail].map(a=>Math.abs(a.speed));
  passi.act(s);run(passi,s,12);
  for(const [i,a] of [road,river,rail].entries())assert.ok(Math.abs(a.speed)>initial[i]);
  const rate=passi.pace(s);
  passi.act(s,0,0,0,40);run(passi,s,12);
  assert.equal(s.row,0);assert.equal(passi.pace(s),rate);
  for(let i=0;i<350;i++){
    s.lanes.find(a=>a.i===s.row+1).type='park';
    passi.act(s);run(passi,s,12);
    const lane=s.lanes.at(-1);
    if(lane.type==='rail')assert.ok(7.15+1.15*Math.abs(lane.speed)<lane.gap/2);
    if(lane.type==='car')assert.ok((lane.gap-1.62)/Math.abs(lane.speed)>.46);
  }
});
test('Piani, tetti e galleria · a parità di tempo avanzano di più nelle fasi avanzate',()=>{
  for(const [g,key,field] of [[attico,'n','offset'],[tetti,'steps','i'],[prismi,'n','z']]){
    const displacement=n=>{
      const s=g.create(seeded(22));
      if(g===prismi){
        for(let i=0;i<n;i++){
          s.z=.999;s.active=true;s.lights=99;s.crash=0;run(g,s,1);
        }
        s.crash=0;s.active=true;s.z=0;
      }else if(g===tetti){tetti.act(s);s.steps=n;}
      else s.n=n;
      const start=s[field];
      run(g,s,12);
      return s[field]-start;
    };
    assert.ok(displacement(40)>displacement(0)*1.4);
  }
});
test('Ponteggi · il rivale accelera e il tempo si consuma più in fretta',()=>{
  const a=ponteggi.create(seeded(6)),b=ponteggi.create(seeded(6));
  a.active=b.active=true;b.count=85;
  run(ponteggi,a,60);run(ponteggi,b,60);
  assert.ok(b.enemy>a.enemy&&b.battery<a.battery);
});
test('Borgo · aumenta la velocità di caduta e si può sempre mirare prima di rilasciare',()=>{
  const a=borghi.create(()=>.99),b=borghi.create(()=>.99);
  b.drops=40;
  for(const s of [a,b]){
    borghi.aim(s,180);run(borghi,s,180);assert.equal(s.pieces.length,6);
    borghi.act(s,180);run(borghi,s,12);
  }
  assert.ok(b.pieces.at(-1).y>a.pieces.at(-1).y);
  assert.ok(b.next>a.next&&b.cool<a.cool);
});
test('Vortice · dopo un minuto di gioco i rivali corrono e reagiscono più in fretta',()=>{
  const before=vortice.create(seeded(36)),after=vortice.create(seeded(36));
  after.time=60;
  for(const s of [before,after]){vortice.steer(s,50,0);run(vortice,s,1);}
  const speed=p=>Math.hypot(p.vx,p.vy);
  assert.ok(speed(after)>speed(before));
  for(const [i,b] of after.bots.entries()){
    assert.ok(speed(b)>speed(before.bots[i]));
    assert.ok(b.think<before.bots[i].think);
  }
});

test('Passi · il ponte verde resta sotto il pinguino finché non raggiunge la riva',()=>{
  const s=passi.create(seeded(501));
  Object.assign(s.lanes[1],{type:'water',bridge:true,speed:1,offset:2,gap:20});
  Object.assign(s.lanes[2],{type:'park'});
  passi.act(s);run(passi,s,12);
  assert.equal(s.lanes[1].held,true);
  run(passi,s,300);
  assert.equal(s.over,'');assert.equal(s.x,0);
  passi.act(s);run(passi,s,12);
  assert.equal(s.lanes[1].held,false);assert.equal(s.row,2);
});
test('Passi · un buco nel ghiaccio resta pericoloso al ritorno',()=>{
  const s=passi.create(seeded(118));
  Object.assign(s.lanes[0],{ice:true,type:'park'});
  Object.assign(s.lanes[1],{type:'park'});
  passi.act(s);run(passi,s,12);
  assert.deepEqual(s.lanes[0].broken,[0]);
  passi.act(s,0,0,0,60);run(passi,s,12);
  assert.match(s.over,/ghiaccio/);
});
test('Piano su piano · archivio limitato, tagli e caduta finale',()=>{
  const s=attico.create(seeded(50));
  for(let i=0;i<320;i++){s.lock=0;s.offset=0;attico.act(s);}
  assert.equal(s.tower.length,256);assert.equal(s.tower.at(-1).i,320);
  assert.equal(s.floors.length,15);
  s.lock=0;s.offset=132;attico.act(s);assert.ok(s.over);assert.ok(s.drop.length);
});
test('Tetti · i salti automatici lasciano libero il punto di svolta',()=>{
  let found=0;
  for(let i=0;i<32;i++){
    const s=tetti.create(seeded(i+4));
    for(const t of s.tiles.filter(t=>t.gap)){
      assert.ok(t.i>8&&!t.turn);found++;
      s.i=t.i;s.x=t.x+.22;s.moving=true;
      const before=s.x;tetti.act(s);assert.equal(s.x,before);
    }
  }
  assert.ok(found>0);
});
test('La pratica aspetta la direzione, la mira e la distanza del gesto mostrato',()=>{
  const move=(id,g,i,x,y,dx,dy)=>follows(id,g.demo[i],x,y,dx,dy);
  for(const [id,g] of Object.entries({passi,attico,prismi,ponteggi,tetti,borghi,vortice})){
    for(const a of g.demo){
      const {x=0,y=0,dx=0,dy=0}=a;
      assert.equal(follows(id,a,x+dx,y+dy,dx,dy),!a.skip);
      assert.equal(follows(id,a,NaN,y,dx,dy),false);
      if(dx||dy)assert.equal(follows(id,a,x+dx,y+dy,-dx,-dy),false);
      else assert.equal(follows(id,a,x,y,90,0),false);
    }
  }
  assert.equal(move('ponteggi',ponteggi,0,290,315),false);
  assert.equal(move('ponteggi',ponteggi,2,63,315),true);
  assert.equal(move('prismi',prismi,0,100,208),false);
  assert.equal(move('borghi',borghi,0,307,336,88,0),false);
  assert.equal(move('vortice',vortice,2,110,395,-88,0),false);
  assert.equal(move('vortice',vortice,2,110,395,-89,0),true);
});

test('Piano su piano · attesa breve sul primo centro, primo tocco riproducibile',()=>{
  const s=attico.create(seeded(42)),copy=attico.create(seeded(42));
  let t=0;
  while(t<600&&!attico.rest(s)){run(attico,s,1);t++;}
  assert.ok(t>=480&&t<600);
  assert.equal(s.n,0);assert.equal(s.score,0);
  run(attico,copy,t);
  attico.act(s);attico.act(copy);
  assert.equal(s.n,1);assert.equal(s.streak,1);
  assert.deepEqual(s.floors,copy.floors);
  assert.equal(s.score,copy.score);
});

test('Piano su piano · tagli e terrazze dopo il passaggio in archivio',()=>{
  const s=attico.create(seeded(7)),history=s.tower.slice();
  s.reduced=true;
  for(let i=1;i<=1800;i++){
    s.lock=0;s.offset=i%12===1?10.375:i%12===2?-9.125:0;
    attico.act(s);history.push(s.tower.at(-1));
  }
  for(const [i,expected] of history.entries()){
    const f=attico.floorAt(s,i);
    assert.equal(f.i,i);
    for(const key of ['x','z','w','d'])assert.equal(f[key],expected[key]);
    assert.equal(f.style||0,expected.style||0);
  }
  for(const i of [1,128,255,256,1544,1777,1800]){
    const view=attico.cutaway(s,i);
    assert.equal(view.n,i);
    assert.equal(view.floors.at(-1).i,i);
    assert.deepEqual(view.floors.at(-1),history[i]);
    assert.ok(view.floors.length<=22);
  }
  for(const i of [-1,.5,1801,NaN])assert.equal(attico.floorAt(s,i),null);
  for(const i of [0,-1,.3,1801,NaN])assert.equal(attico.cutaway(s,i),null);
  assert.equal(s.n,1800);assert.equal(s.tower.length,256);assert.equal(s.floors.length,15);
});

test('Piano su piano · oltre 33.000 piani l’archivio resta entro 256 KiB',()=>{
  const s=attico.create(seeded(5)),sample=[];
  s.reduced=true;
  for(let i=1;i<=33500;i++){
    s.lock=0;s.offset=i%16===0?8:0;attico.act(s);
    if(i%128===0)sample.push(s.tower.at(-1));
  }
  assert.equal(s.n,33500);assert.equal(s.stride,4);
  assert.equal(s.archive.reduce((n,block)=>n+block.byteLength,0),256*1024);
  assert.equal(attico.floorAt(s,0).w,112);
  for(const expected of sample)assert.deepEqual(attico.floorAt(s,expected.i),expected);
  for(const floor of s.tower)assert.equal(attico.floorAt(s,floor.i),floor);
});
