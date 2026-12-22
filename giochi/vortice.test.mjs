import test from 'node:test';
import assert from 'node:assert/strict';
import * as plaza from './vortice.js';
import {seeded} from './arte.js';
import {gesture,playback,step} from './traccia.js';
import './circuito.js';

const version={...plaza,create:plaza.districts};
const city=(seed=12)=>plaza.districts(seeded(seed));
function advance(s,n=1){
  for(let i=0;i<n&&!s.over;i++)step(version,s,1/60);
}
function isolate(){
  const s=city();
  s.bins.forEach(cell=>cell.length=0);
  for(const b of s.bots)b.dead=b.id!==3;
  const b=s.bots[3];
  b.think=100;
  plaza.steer(s,0,0);
  return {s,b};
}

test('Vortice · il primo gesto avvia scudo, rivali e traffico',()=>{
  const s=city();
  const start=s.cars.map(a=>[a.x,a.y]);
  assert.equal(s.cars.filter(a=>a.k===1).length,12);
  assert.equal(s.cars.filter(a=>a.k===2).length,6);
  for(let n=0;n<360;n++)plaza.update(s,1/60);
  assert.equal(s.guard,5);
  assert.deepEqual(start,s.cars.map(a=>[a.x,a.y]));
  plaza.steer(s,60,0);
  advance(s,60);
  assert.ok(Math.abs(s.guard-4)<1e-8);
  assert.ok(s.cars.every((a,i)=>a.wait||a.x!==start[i][0]||a.y!==start[i][1]));
});

test('Vortice · lo scudo impedisce di assorbire e di essere assorbiti per 5 secondi',()=>{
  for(const bigger of [false,true]){
    const {s,b}=isolate();
    b.x=s.x;b.y=s.y;
    if(bigger)s.score=39;
    advance(s,299);
    assert.ok(!s.dead&&!b.dead&&s.guard>0);
    advance(s,2);
    assert.equal(s.guard,0);
    assert.equal(s.dead,!bigger);
    assert.equal(b.dead,bigger);
    advance(s,33);
    assert.ok(s.over);
    assert.equal(!!s.won,bigger);
  }
});

test('Vortice · taxi e barche richiedono il livello giusto, poi ripartono dopo 9 secondi',()=>{
  for(const [k,value] of [[1,7],[2,14]]){
    const {s}=isolate();
    const a=s.cars.find(o=>o.k===k&&o.vx);
    s.cars=[a];
    s.x=a.x=830;s.y=a.y;
    s.rank=k-1;s.score=[0,12][k-1];
    advance(s);
    assert.equal(s.rides,0);
    const points=s.score=k===1?12:48;
    s.rank=k;
    advance(s);
    assert.equal(s.rides,1);
    assert.equal(s.score,points+value);
    assert.equal(s.falling[0].owner,s);
    assert.equal(s.falling[0].ride,true);
    assert.equal(a.wait,9);
    advance(s,539);
    assert.ok(a.wait>0);
    assert.equal(s.rides,1);
    advance(s,3);
    assert.equal(a.wait,0);
    assert.ok(a.x>0&&a.x<1664);
  }
});

test('Vortice · un taxi preso dal rivale non può essere raccolto due volte',()=>{
  const {s,b}=isolate();
  const a=s.cars.find(o=>o.k===1);
  b.x=a.x=710;b.y=a.y=832;
  advance(s);
  assert.equal(b.score,31);
  assert.equal(a.wait,9);
  s.x=b.x;s.y=b.y;s.rank=1;s.score=12;
  advance(s);
  assert.equal(s.rides,0);
  assert.equal(s.score,12);
});

test('Vortice · il rivale annuncia lo scatto e non può sterzare durante la schivata',()=>{
  for(const dodge of [false,true]){
    const {s,b}=isolate();
    s.time=11;s.x=700;s.y=830;
    Object.assign(b,{x:850,y:830,think:0,cool:0});
    advance(s);
    assert.ok(s.alert>.6&&b.wind>.6&&b.intent==='charge');
    assert.equal(s.tone,7);
    assert.equal(b.dy,0);
    if(dodge)plaza.steer(s,0,110);
    advance(s,36);
    assert.ok(!s.dead&&b.wind>0&&!b.dash);
    advance(s,3);
    assert.ok(b.dash>0&&b.wind===0&&b.dy===0);
    advance(s,22);
    assert.equal(b.dy,0);
    assert.equal(s.dead,!dodge);
  }
});

test('Vortice · replay e grafica leggera mantengono lo stato di entrambe le versioni',()=>{
  for(const g of [plaza,version]){
    const seed=46,s=g.create(seeded(seed)),log=[];
    const state=a=>[a.score,a.rides,a.guard,a.knockouts,a.x,a.y,a.dead,a.bots,a.cars];
    for(let i=0;i<1200&&!s.over;i++){
      if(i%10===0){
        const dx=57*Math.cos(i/60),dy=57*Math.sin(i/60);
        log.push(gesture('vortice',i,0,0,dx,dy));
        g.act(s,0,0,dx,dy);
      }
      step(g,s,1/60);
    }
    const replay=playback(g,'vortice',seed,log);
    replay.s.reduced=true;
    replay.play(240);
    replay.play(1200);
    assert.equal(replay.index,log.length);
    assert.deepEqual(state(replay.s),state(s));
  }
});

test('Vortice · la guida continua fino al taxi e al mercato sulla stessa mappa',()=>{
  const s=city(7123);
  const progress=[];
  for(const a of plaza.districtDemo){
    plaza.act(s,a.x,a.y,a.dx,a.dy);
    const start=Math.ceil(.48*60),release=Math.ceil((.48+a.hold)*60);
    advance(s,release-start);
    plaza.steer(s,0,0);
    advance(s,Math.ceil((.48+a.hold+a.after)*60)-release);
    progress.push([s.rank,s.rides,!!s.guard]);
  }
  assert.deepEqual(progress,[[0,0,true],[0,0,true],[1,0,true],[1,1,false],[1,1,false]]);
  assert.ok(s.x<6*104&&s.x>2*104&&s.y>6*104&&s.y<10*104);
  assert.ok(!s.over&&!s.dead);
});

function obstacle(s,k){
  const a={x:s.x,y:s.y,k};
  s.bins[8*16+8].push(a);
  return a;
}

test('Vortice · un passaggio breve non mostra il lucchetto, la sosta sì',()=>{
  const {s}=isolate();
  const a=obstacle(s,2);
  advance(s,10);
  assert.equal(s.lock,null);
  s.x+=40;advance(s);s.x-=40;
  advance(s,10);
  assert.equal(s.lock,null);
  advance(s);
  assert.equal(s.lock,a);
  assert.equal(s.score,0);
  assert.equal(s.total,0);
  s.x+=40;
  advance(s,48);assert.equal(s.lock,a);
  advance(s,5);assert.equal(s.lock,null);
});

test('Vortice · la stella che sblocca un oggetto toglie subito il lucchetto',()=>{
  const {s}=isolate();
  s.score=11;
  const a=obstacle(s,1);
  advance(s,18);
  assert.equal(s.lock,a);
  obstacle(s,0);
  advance(s);
  assert.equal(s.lock,null);
  assert.equal(s.score,12);
  advance(s);
  assert.equal(s.score,15);
  assert.equal(a.owner,s);
});

test('Vortice · la raccolta del rivale interrompe il segnale nello stesso istante',()=>{
  for(const ride of [false,true]){
    const {s,b}=isolate();
    const a=ride?s.cars.find(o=>o.k===1&&o.vx):obstacle(s,1);
    a.x=s.x;a.y=s.y;
    advance(s,12);
    assert.equal(s.lock,a);
    b.x=s.x;b.y=s.y;
    advance(s);
    assert.equal(s.lock,null);
    assert.equal(s.holding,null);
    assert.equal(b.score,ride?31:27);
    assert.equal(s.rides,0);
    assert.equal(s.score,0);
  }
});

test('Vortice · il lucchetto distingue taxi e barca anche con grafica leggera',()=>{
  for(const k of [1,2]){
    const {s}=isolate();
    s.low=s.reduced=true;
    const a=s.cars.find(o=>o.k===k&&o.vx);
    a.x=s.x;a.y=s.y;
    advance(s,12);
    assert.equal(s.lock,a);
    assert.equal(s.rides,0);
    s.score=k===1?12:48;s.rank=k;
    advance(s);
    assert.equal(s.lock,null);
    assert.equal(s.rides,1);
  }
});

test('Vortice · il giro di ritorno resta libero, fermarsi ripete il segnale',()=>{
  const {s}=isolate();
  const a=obstacle(s,2);
  advance(s,12);
  assert.equal(s.lock,a);
  s.x+=40;advance(s,60);
  s.x-=40;advance(s,20);
  assert.equal(s.lock,null);
  advance(s,16);
  assert.equal(s.lock,a);
  s.x+=40;advance(s,375);
  s.x-=40;advance(s,12);
  assert.equal(s.lock,a);
});
