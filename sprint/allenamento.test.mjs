import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from './corsa.js';
import {attempt,correction} from './allenamento.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function replay(seed,city,moves,course='lampo'){
  const s=new Run(false,rng(seed),course,city);
  let frame=0,i=0;
  return {s,get tick(){return frame;},play(to){
    while(frame<to&&!s.dead){
      while(moves[i]?.[0]===frame)s.input(moves[i++][1]);
      s.tick(1/120,()=>{});frame++;
    }
  }};
}

function prepare(...args){
  const source=replay(...args),clip=replay(...args);
  source.play(10000);assert.ok(source.s.dead);
  const original=JSON.stringify(source.s);
  const gen=correction(clip,source.tick,source.s);
  let result;
  do{
    const before=clip.tick;
    result=gen.next();
    assert.ok(clip.tick-before<=72);
  }while(!result.done);
  const first=result.value;
  assert.ok(first);
  const prior=JSON.stringify(clip.s);
  for(let lesson=first;lesson;lesson=lesson.then){
    assert.equal(lesson.base.random,null);
    assert.equal(attempt(lesson,'bad'),undefined);
    const frozen=JSON.stringify(lesson.base);
    for(const choice of lesson.options){
      const movie=attempt(lesson,choice);
      assert.equal(movie.play(0),false);
      for(let f=1;f<lesson.steps;f+=7)assert.equal(movie.play(f),false);
      assert.equal(movie.play(lesson.steps),true);
      const r=movie.r;
      assert.equal(r.dead,'');
      assert.equal(r.grazes,first.base.grazes);
      assert.equal(r.saves,first.base.saves);
      if(lesson.then)assert.deepEqual(r,lesson.then.base);
      else assert.ok(r.distance>source.s.distance);
      const again=attempt(lesson,choice);
      assert.ok(again.play(1000));
      assert.deepEqual(again.r,r);
    }
    assert.equal(JSON.stringify(lesson.base),frozen);
  }
  assert.equal(JSON.stringify(clip.s),prior);
  clip.play(source.tick);
  assert.deepEqual(JSON.stringify(clip.s),original);
  assert.equal(JSON.stringify(source.s),original);
  return first;
}

test('Allenamento · stessa barriera, ripartenza indipendente, gesto sbagliato senza conseguenze',()=>{
  const plan=prepare(73,0,[[144,'left'],[348,'right'],[646,'left']]);
  assert.deepEqual(plan.options,['right']);
  assert.equal(attempt(plan,'left'),undefined);
  assert.equal(plan.then,undefined);
});

test('Allenamento · due gesti consecutivi con entrambi i finali possibili',()=>{
  const plan=prepare(103142,1,[[95,'left'],[146,'down'],[215,'right'],[220,'up'],[273,'left'],[376,'up']]);
  assert.deepEqual(plan.options,['right']);
  assert.deepEqual(plan.then.options,['right','down']);
});

test('Allenamento · per il tram basta non sterzare. Le stelle fanno riferimento allo stesso ponte',()=>{
  const plan=prepare(824625,8,[[244,'down'],[334,'right'],[625,'left'],[932,'left'],[1131,'right'],[1467,'left'],[1633,'right'],[1721,'left'],[1782,'right']]);
  assert.deepEqual(plan.options,['stay']);
  const train=plan.base.items.find(o=>o.underpass);
  assert.ok(train);assert.equal(train.bridge,plan.base.bridges[0]);
});

test('Allenamento · il nastro lascia valide entrambe le altezze e la corsia libera',()=>{
  const plan=prepare(2164522,21,[[244,'up'],[449,'up'],[693,'right'],[816,'left'],[1027,'down'],[1304,'right'],[1612,'left'],[1652,'up'],[1850,'right'],[2139,'up'],[2219,'left']]);
  assert.deepEqual(plan.options,['up','down','right']);
  assert.equal(plan.base.items.find(o=>o.ribbon&&!o.done).ribbon,plan.base.bands[0]);
});

test('Allenamento · avvii storici e tutte le città. Nessun premio o mutazione della corsa originale',()=>{
  for(const name of ['','viaggio','lampo','lampo-guida'])for(let i=0;i<24;i++)prepare(i*5311233,i,[],name);
});
