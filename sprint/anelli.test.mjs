import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,MAGNET,RING_BONUS,speedForLeg,reconstruct} from './corsa.js';
import {roofRing} from './pezzi.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
// Isolate a portico at the speed of a given city. Only use normal
// steering inputs once the two routes have been built.
function portico(city,side,leg=0,street=false){
  const r=new Run(false,rng(73),'anelli',(city+24-leg%24)%24);
  r.items=[];r.bridges=[];r.bands=[];r.songs=[];r.bridgeIndex=0;
  r.leg=leg;r.speed=speedForLeg(leg);r.distance=leg*LEG+30;
  r.x=r.lane=street?0:side;
  r.addBridge(r.distance,r.speed/10,side);
  r.next=Infinity;
  const b=r.bridges[0],events=[];
  const to=phase=>{
    while((r.distance-b.z)/b.size<phase-1e-6&&!r.dead)
      r.tick(1/120,e=>events.push(e));
    assert.equal(r.dead,'');
  };
  const turn=x=>{
    if(r.lane!==x)r.input(r.lane<x?'right':'left');
    assert.equal(r.lane,x);
  };
  return {r,b,to,turn,events};
}

test('Anelli · sei percorsi, due lati e quattro velocità, un solo premio dopo il gesto giusto',()=>{
  const patterns=new Set();
  for(let city=0;city<24;city++)for(const side of [-1,1])for(const leg of [0,5,45,300]){
    const {r,b,to,turn,events}=portico(city,side,leg);
    patterns.add([b.enter*side,b.prize*side,b.slide].join('/'));
    assert.equal(Math.abs(b.enter-b.prize),1);
    to(6);
    assert.equal(r.bridgeHint,b.enter===side?'ringReady':side>0?'ringLeft':'ringRight');
    turn(b.enter);
    assert.equal(r.bridgeHint,'ringReady');
    to(13.6);
    assert.ok(b.hitRing);
    assert.equal(r.bridgeHint,b.prize>b.enter?'roofRight':'roofLeft');
    turn(b.prize);
    to(17);
    assert.equal(r.bridgeHint,b.slide?'roofDown':'roofUp');
    r.input(b.slide?'down':'up');
    to(22);
    assert.equal(r.pairs,0);
    const {score,stars}=r;
    to(29);
    assert.equal(r.pairs,1);
    assert.equal(r.stars-stars,1+RING_BONUS);
    assert.equal(r.score-score,(2+RING_BONUS)*r.starValue*r.multiplier);
    assert.deepEqual(events.filter(e=>e.startsWith('ring')||e==='gem'),['ring','gem','rings']);
  }
  assert.equal(patterns.size,6);
});

test('Anelli · il cristallo resta accessibile senza il primo anello e la calamita non completa la coppia',()=>{
  for(let city=0;city<6;city++)for(const side of [-1,1]){
    const {r,b,to,turn,events}=portico(city,side);
    r.magnet=MAGNET;
    to(6);
    turn(0);turn(b.prize);
    to(17);
    r.input(b.slide?'down':'up');
    to(29);
    assert.equal(r.pairs,0);
    assert.ok(events.includes('gem')&&!events.includes('ring'));
    assert.equal(r.stamps,1);
  }
});

test('Anelli · lo scudo e un ingresso di lato dopo l’ostacolo non sostituiscono il salto o la scivolata',()=>{
  for(let city=0;city<6;city++)for(const shield of [true,false]){
    const {r,b,to,turn,events}=portico(city,-1);
    r.ward=shield;
    to(6);turn(b.enter);to(13.6);
    if(shield)turn(b.prize);
    to(21.3);
    turn(b.prize);to(29);
    assert.equal(r.saves,Number(shield));
    assert.ok(events.includes('ring')&&events.includes('gem'));
    assert.equal(r.pairs,0);
  }
});

test('Anelli · i due biglietti restano sotto il portico',()=>{
  for(const side of [-1,1])for(const leg of [0,5,300]){
    const {r,b,to,turn,events}=portico(2,side,leg,true);
    to(12);turn(-side);to(19);
    assert.equal(b.tickets,2);
    turn(0);to(30);
    assert.equal(r.passes,1);assert.equal(r.pairs,0);
    assert.ok(!events.includes('ring')&&events.includes('express'));
  }
});

test('Anelli · inviti precedenti senza anelli, stessi ostacoli e biglietti in strada',()=>{
  for(const suffix of ['','-guida'])for(let i=0;i<48;i++){
    const make=course=>{
      const r=new Run(false,rng(Math.imul(2654435761,i+1)),course+suffix,i%24);
      while(r.next<LEG*6)r.festivalWave();
      return r;
    };
    const a=make('nastri'),b=make('anelli');
    const street=r=>r.items.filter(o=>!o.level).map(o=>[o.kind,o.x,o.z,o.ticket]);
    assert.deepEqual(street(a),street(b));
    assert.ok(!a.items.some(o=>o.ring));
    assert.equal(b.items.filter(o=>o.ring).length,b.bridges.length);
    assert.equal(a.bridges[0].prize,0);
    assert.equal(a.bridges[0].slide,false);
  }
});

test('Anelli · la corsa salvata nella 46.1 mantiene distanza, punti e scudo',()=>{
  const inputs=[[265,"left"],[448,"down"],[695,"right"],[818,"right"],[1029,"up"],[1121,"left"],[1206,"down"],[1307,"right"],[1547,"left"],[1655,"up"],[1964,"up"],[2058,"left"],[2341,"up"],[2538,"up"],[2623,"right"],[2691,"down"],[2801,"left"],[3040,"right"],[3143,"right"],[3245,"left"],[3449,"down"]];
  const job=reconstruct({seed:73,city:0,tick:3600,learning:false,course:'nastri',inputs},rng);
  while(!job.advance()){}
  const r=job.run;
  assert.equal(r.dead,'');
  assert.equal(Math.floor(r.distance),325);
  assert.deepEqual([r.score,r.stars,r.roofs,r.notes,r.ward,r.chain,r.pairs],[21460,71,1,6,true,44,0]);
});

test('Anelli · geometria limitata con e senza contrasto alto',()=>{
  for(const contrast of [false,true]){
    const m=roofRing(contrast);
    assert.ok(m.indices.length/3<=180&&m.indices.length>0);
    assert.ok(m.data.every(Number.isFinite));
    assert.ok(m.indices.every(x=>x>=0&&x<m.data.length/6));
  }
});
