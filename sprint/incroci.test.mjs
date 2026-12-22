import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,nextStart,reconstruct} from './corsa.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const run=(seed,course='incroci')=>new Run(false,rng(seed),course);
const advance=(r,n)=>{for(let i=0;i<n&&!r.dead;i++)r.tick(1/120,()=>{});};
const starters=new Map();
for(let i=0;i<512;i++){
  const seed=Math.imul(i+1,0x9e3779b9)>>>0;
  const r=run(seed);
  if(r.exitLane)starters.set(r.opening+r.exitLane,seed);
}

test('Partenze · quattro gesti e nessuna ripetizione fra tentativi locali',()=>{
  const counts={left:0,right:0,up:0,down:0};
  for(let i=0;i<4096;i++){
    const seed=Math.imul(i+1,0x9e3779b9)>>>0;
    const r=run(seed);
    counts[r.opening]++;
    assert.equal(nextStart(seed,undefined,rng),seed);
    const next=nextStart(seed,r.opening,rng);
    assert.ok(next>=0&&next<=0xffffffff);
    assert.notEqual(run(next).opening,r.opening);
    assert.equal(nextStart(next,r.opening,rng),next);
  }
  for(const n of Object.values(counts))assert.ok(n>900&&n<1150);
});

test('Partenze · la via libera prosegue senza sterzare fino a dopo il primo cristallo',()=>{
  assert.equal(starters.size,4);
  for(const seed of starters.values()){
    const r=run(seed);
    assert.equal(r.firstFork.safe,r.exitLane);
    assert.equal(r.firstFork.x,0);
    advance(r,133);
    assert.equal(r.openingHint,r.exitLane<0?'sideLeft':'sideRight');
    r.input(r.exitLane<0?'left':'right');
    assert.equal(r.openingHint,'');
    advance(r,430);
    assert.equal(r.dead,'');assert.equal(r.stars,6);assert.equal(r.score,600);
  }
});

test('Partenze · la mano indica il salto o la scivolata solo quando funzionano',()=>{
  for(const seed of starters.values()){
    for(const delay of [0,18,42,72]){
      const r=run(seed);
      let t=0;
      while(t<300&&r.openingHint!==r.opening){advance(r,1);t++;}
      assert.ok(t>=199&&t<=201);
      advance(r,delay);
      r.input(r.opening);
      assert.equal(r.openingHint,'');
      advance(r,355-t-delay);
      assert.equal(r.dead,'');assert.equal(r.stars,6);assert.equal(r.score,800);
    }
  }
});

test('Partenze · un gesto prematuro mostra come uscire finché resta il tempo di farlo',()=>{
  for(const seed of starters.values()){
    const r=run(seed);
    advance(r,180);
    r.input(r.opening);advance(r,36);
    assert.equal(r.openingHint,r.exitLane<0?'exitLeft':'exitRight');
    r.input(r.exitLane<0?'left':'right');advance(r,145);assert.equal(r.dead,'');
    const missed=run(seed);
    advance(missed,180);missed.input(missed.opening);advance(missed,147);
    assert.equal(missed.dead,r.opening==='up'?'pot':'awning');
  }
});

test('Partenze · pausa a metà gesto, ricostruzione e corsa continua concordano',()=>{
  for(const seed of starters.values()){
    const original=run(seed);
    advance(original,224);
    original.input(original.opening);advance(original,131);
    const job=reconstruct({course:'incroci',learning:false,seed,inputs:[[224,original.opening]],tick:255},rng);
    while(!job.advance()){}
    advance(job.run,100);
    for(const k of ['opening','exitLane','distance','score','stars','jump','duck','chain','dead']){
      assert.equal(original[k],job.run[k]);
    }
  }
});

test('Partenze · le vecchie sfide e il percorso guidato conservano la prima svolta',()=>{
  for(const seed of starters.values()){
    const old=run(seed,'binari');
    assert.equal(old.openingHint,'');
    assert.ok(old.items.find(o=>o.tram&&o.x===0&&o.z===24));
    const guide=run(seed,'guida');
    const actions=guide.items.filter(o=>o.guide).map(o=>o.guide);
    assert.deepEqual([...new Set(actions)],['left','up','down']);
    assert.equal(guide.openingHint,'');
  }
});
