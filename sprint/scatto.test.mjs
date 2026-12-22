import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,DODGE_BONUS,reconstruct,speedForLeg,LEG,courses,hasGuidedStart} from './corsa.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const quiet=()=>{};
const dt=1/120;

test('Scatto · anteprime e inviti mantengono le lezioni e i primi gesti di ogni edizione',()=>{
  const guided=courses.filter(hasGuidedStart);
  assert.deepEqual(guided,['','debutto','scuola','passo','musica','guida','banda','ali-guida','ponti-guida','scatto-guida','nastri-guida','anelli-guida','lampo-guida','bis-guida','mercati-guida','accordi-guida']);
  for(const name of ['guida','banda','ali-guida','ponti-guida','scatto-guida','nastri-guida','anelli-guida','lampo-guida','bis-guida','mercati-guida','accordi-guida']){
    assert.equal(new Run(true,rng(708),name).firstMove,'left');
  }
  for(const seed of [0,73,708,1527]){
    const current=new Run(false,rng(seed),'scatto');
    const old=new Run(false,rng(seed),'ponti');
    assert.equal(current.firstMove,old.opening);
    assert.deepEqual(current.items,old.items);
  }
});

function first(seed,swipe,course='scatto',until=330){
  const r=new Run(false,rng(seed),course);
  const events=[];
  for(let i=0;i<until&&!r.dead;i++){
    if(i===swipe)r.input(r.opening);
    r.tick(dt,event=>{if(event!=='star')events.push(event);});
  }
  return {r,events};
}

test('Scatto · il primo tram consente la via tranquilla, la schivata e lo sfioramento da entrambi i lati',()=>{
  for(const seed of [73,708]){
    const early=first(seed,144),clean=first(seed,265),late=first(seed,284),crash=first(seed,287);
    assert.deepEqual(early.events,[]);
    assert.deepEqual(clean.events,['dodge']);
    assert.deepEqual(late.events,['graze']);
    assert.deepEqual(crash.events,['hit']);
    assert.equal(crash.r.dead,'barrier');
    assert.equal(clean.r.score,900);
    assert.equal(early.r.score,800);
    assert.equal(clean.r.chain,DODGE_BONUS+1);
    assert.equal(late.r.chain,1);
    assert.equal(late.r.brushSide,seed===73?-1:1);
    for(const run of [early.r,clean.r,late.r]){
      assert.equal(run.distance,early.r.distance);
      assert.equal(run.x,early.r.lane);
      assert.equal(run.dead,'');
    }
    assert.equal(first(seed,284,'ponti').r.dead,'barrier');
    assert.equal(first(seed,265,'ponti').r.dodges,0);
  }
});

function row({ticks=15,side=1,leg=0,kind='barrier',extra={},other,ward=false,prepare}={}){
  const r=new Run(false,rng(1),'scatto');
  r.leg=leg;r.distance=leg*LEG+33;r.speed=speedForLeg(leg);
  r.songs=[];r.bridges=[];r.next=r.distance+200;
  r.chain=r.longest=8;r.multiplier=2;r.ward=ward;r.legNotes=3;r.crystalLeg=leg;
  const z=r.distance+r.speed*dt*(ticks-.5);
  r.items=[{kind,z,x:0,...extra}];
  if(other)r.items.push({kind:other,z,x:side});
  r.items.sort((a,b)=>a.x-b.x);
  const turn=side>0?'right':'left';
  if(prepare)prepare(r,turn);else r.input(turn);
  const events=[];
  for(let i=0;i<=ticks&&!r.dead;i++)r.tick(dt,e=>events.push(e));
  return {r,events};
}

test('Scatto · gli stessi tempi funzionano alle diverse velocità, una sola ricompensa per fila',()=>{
  for(const leg of [0,1,6,47,251])for(const side of [1,-1]){
    for(let ticks=1;ticks<=48;ticks++){
      const {r,events}=row({ticks,leg,side,ward:true,extra:{drum:true}});
      const hit=ticks<4,graze=ticks>=4&&ticks<=8,skill=ticks>=9&&ticks<=33;
      assert.deepEqual(events,hit?['save']:graze?['graze']:skill?['dodge']:[]);
      assert.equal(r.saves,+hit);
      assert.equal(r.ward,!hit);
      assert.equal(r.cleanSweep,!hit&&!graze);
      assert.equal(r.chain,hit||graze?0:skill?12:8);
      assert.equal(r.multiplier,hit||graze?1:skill?3:2);
      assert.equal(r.stars,skill?4:0);
      assert.equal(r.score,skill?12*r.starValue:0);
      assert.equal(r.longest,skill?12:8);
    }
  }
});

test('Scatto · una seconda corsia occupata esclude sia il bonus sia il salvataggio',()=>{
  for(const side of [-1,1])for(const other of ['awning','barrier','pot']){
    for(const ticks of [6,12]){
      assert.deepEqual(row({ticks,side,other}).events,['hit']);
      assert.deepEqual(row({ticks,side,other,ward:true}).events,['save']);
    }
  }
});

test('Scatto · nessuna scorciatoia con inversioni o cambi continui, in lezione o al portico',()=>{
  for(const ticks of [6,15]){
    const expected=ticks===6?['hit']:[];
    for(const extra of [{guide:'left'},{underpass:false,entry:true}]){
      assert.deepEqual(row({ticks,extra}).events,expected);
    }
    for(const kind of ['pot','awning'])assert.deepEqual(row({ticks,kind}).events,expected);
    for(const prepare of [
      (r,dir)=>{r.input(dir);r.input('left');r.input(dir);},
      (r,dir)=>{r.learn=true;r.input(dir);},
      (r,dir)=>{r.changedAt=r.clock-.29;r.input(dir);},
    ])assert.deepEqual(row({ticks,prepare}).events,expected);
  }
  const into=row({ticks:6,prepare:r=>{r.lane=r.x=1;r.input('left');}});
  assert.equal(into.r.grazes+into.r.dodges,0);
  assert.deepEqual(row({ticks:2,prepare:r=>{r.input('right');r.input('left');}}).events,['hit']);
});

test('Scatto · un salvataggio riproduce il gesto anche se si interrompe durante il cambio di corsia',()=>{
  for(const seed of [73,708])for(const at of [265,284])for(const tick of [at+2,300]){
    const expected=first(seed,at).r;
    const job=reconstruct({learning:false,seed,course:'scatto',inputs:[[at,expected.opening]],tick},rng);
    while(!job.advance()){}
    const r=job.run;
    for(let i=tick;i<330;i++)r.tick(dt,quiet);
    for(const key of ['score','stars','chain','distance','lean','x','longest','brushSide','dodgeAt','dodges','grazes','bumped']){
      assert.equal(r[key],expected[key],key);
    }
  }
});
