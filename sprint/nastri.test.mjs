import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,MAGNET,RIBBON_BONUS,reconstruct,speedForLeg} from './corsa.js';
import {ribbonPanel} from './pezzi.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const dt=1/120,noop=()=>{};
const row=(seed=73,course='nastri',city=0)=>{
  const r=new Run(false,rng(seed),course,city);
  while(r.next<LEG)r.festivalWave();
  return r;
};

test('Nastro · stesso tracciato, tutte le vie di fuga e tutti i primi gesti della versione precedente',()=>{
  let split=0,full=0;
  for(let i=0;i<128;i++)for(const suffix of ['','-guida']){
    const seed=Math.imul(i+1,2654435761)>>>0;
    const a=row(seed,'scatto'+suffix,i%24),b=row(seed,'nastri'+suffix,i%24);
    assert.equal(a.firstMove,b.firstMove);
    assert.deepEqual(a.items.map(o=>[o.kind,o.x,o.z]),b.items.map(o=>[o.kind,o.x,o.z]));
    assert.ok(!a.items.some(o=>o.ribbon));
    assert.equal(b.bands.length,1);
    const band=b.bands[0],parts=b.items.filter(o=>o.ribbon);
    assert.ok(band.z>77&&band.z<LEG);
    for(const o of parts){
      assert.equal(o.ribbon,band);assert.equal(o.z,band.z);
      assert(!o.crystalLane&&!o.guide&&!o.bridge&&!o.drum);
      assert.ok(o.kind==='pot'||o.kind==='awning');
    }
    const gap=[-1,0,1].filter(x=>!parts.some(o=>o.x===x));
    if(gap.length){split++;assert.deepEqual(gap,[band.bypass]);}
    else{full++;assert.equal(band.bypass,-2);}
  }
  assert.ok(split>0&&full>0);
});

// Isolate the actual generated row and retain the standard collision loop.
function approach({seed=73,leg=0,eta=.45,course='nastri'}={}){
  const r=row(seed,course);
  const band=r.bands?.[0]??row(seed).bands[0];
  const parts=r.items.filter(o=>o.z===band.z&&o.kind!=='star');
  r.items=parts;r.songs=[];r.bridges=[];r.next=Infinity;
  r.leg=leg;r.speed=speedForLeg(leg);
  band.z=leg*LEG+110;band.after=leg*LEG+40;
  for(const o of parts)o.z=band.z;
  r.x=r.lane=parts[0].x;
  r.distance=band.z-eta*r.speed;
  return r;
}
function cross(r,dir){
  const signals=[];
  if(dir)r.input(dir);
  const z=r.items[0].z;
  while(!r.dead&&r.distance<z+.1)r.tick(dt,e=>signals.push(e));
  return signals;
}

test('Nastro · salto e scivolata danno premi diversi sulla stessa strada, anche alla velocità massima',()=>{
  for(const leg of [0,1,7,400])for(const eta of [.08,.44,.69]){
    const a=approach({leg,eta}),b=approach({leg,eta});
    a.addToChain(10);b.addToChain(10);
    assert.deepEqual(cross(a,'up'),['leap']);assert.deepEqual(cross(b,'down'),['glide']);
    assert.equal(a.leaps,1);assert.equal(b.slides,1);
    assert.equal(a.score,3*RIBBON_BONUS*a.starValue);
    assert.equal(a.magnet,0);assert.equal(b.score,0);
    assert.equal(a.chain,10);assert.equal(b.chain,10);
    assert.ok(b.magnet>MAGNET-.04&&b.magnet<=MAGNET);
    assert.equal(b.stamps,0);assert.equal(b.crystalLeg,-1);assert.equal(b.cut,0);
    assert.equal(b.distance,a.distance);
  }
  const r=approach();cross(r,'down');
  for(let t=0;t<450;t++)r.tick(dt,noop);
  assert.equal(r.magnet,0);assert.equal(r.bonus,3);
  assert.equal(r.stars,3);assert.equal(r.stamps,0);
});

test('Nastro · il momento del gesto, il passaggio libero e lo scudo contano davvero',()=>{
  const r=approach({eta:1.2});assert.equal(r.ribbonHint,'ribbon');
  r.input('up');
  for(let i=0;i<75;i++)r.tick(dt,noop);
  assert.equal(r.ribbonHint,'ribbonOnlyDown');
  r.input('down');assert.equal(r.ribbonHint,'ribbonDown');
  assert.deepEqual(cross(r),['glide']);
  const free=approach({seed:1});free.x=free.lane=free.bands[0].bypass;
  assert.equal(free.lane,0);assert.equal(free.ribbonHint,'');
  assert.deepEqual(cross(free),[]);assert.equal(free.dead,'');
  const late=approach();assert.deepEqual(cross(late),['hit']);assert.equal(late.dead,'ribbon');
  const protectedRun=approach();protectedRun.ward=true;
  assert.deepEqual(cross(protectedRun),['save']);assert.equal(protectedRun.ward,false);
  assert.equal(protectedRun.saves,1);assert.equal(protectedRun.leaps+protectedRun.slides,0);
  assert.equal(protectedRun.ribbonHint,'');
  const legacy=approach({course:'scatto'});assert.deepEqual(cross(legacy,'up'),['hit']);
  assert.equal(legacy.dead,'awning');
});

test('Nastro · un solo premio al confine tra due corsie, anche con una calamita in corso',()=>{
  for(const direction of ['up','down']){
    const r=approach();
    r.magnet=.92;r.pulse=.3;r.input(direction);
    while(r.distance<r.bands[0].z-.1)r.tick(dt,noop);
    r.x=-.5;r.lane=0;
    const before=r.pulse;
    // Use a single collision step where both panel hitboxes are touched.
    r.distance=r.bands[0].z-.001;
    r.tick(.0002,noop);
    assert.equal(r.leaps+r.slides,1);
    assert.equal(r.stars,direction==='up'?RIBBON_BONUS:0);
    assert.ok(r.pulse>before);
    assert.equal(r.magnet===MAGNET,direction==='down');
  }
});

test('Nastro · la ricostruzione accetta una scelta alternativa, senza fidarsi del punteggio',()=>{
  const inputs=[[265,'left'],[348,'right'],[645,'left'],[954,'right'],[1069,'down']];
  const result=dir=>{
    const j=reconstruct({learning:false,tick:1320,course:'nastri',city:0,seed:73,inputs:[...inputs,[1254,dir]],score:99999999},rng);
    while(!j.advance()){}
    assert.equal(j.run.dead,'');assert.equal(j.frame,1320);assert.ok(j.run.score<99999999);
    return j.run;
  };
  const high=result('up'),low=result('down');
  assert.equal(high.leaps,1);assert.equal(low.slides,1);
  assert.equal(high.distance,low.distance);
  assert.equal(high.score-low.score,4*high.starValue*high.multiplier);
});

test('Nastro · il salto premia la traiettoria precisa, la calamita recupera due stelle fuori corsia',()=>{
  function points(direction,detour){
    const inputs=[[265,'left'],[348,'right'],[645,'left'],[954,'right'],[1069,'down'],[1254,direction]];
    if(detour)inputs.push([1310,'left'],[1442,'right']);
    inputs.push([1631,'left'],[1733,'right']);
    const job=reconstruct({learning:false,tick:1840,course:'nastri',city:0,seed:73,inputs},rng);
    while(!job.advance()){}
    const r=job.run;
    assert.equal(r.dead,'');assert.equal(r.passes,1);
    assert.equal(Math.floor(r.distance),153);
    return [r.score,r.pulled,r.chain];
  }
  assert.deepEqual(points('up',false),[10800,0,26]);
  assert.deepEqual(points('down',false),[10500,0,26]);
  assert.deepEqual(points('up',true),[8800,0,7]);
  assert.deepEqual(points('down',true),[10500,2,26]);
});

test('Nastro · dimensioni della geometria con e senza contrasto alto',()=>{
  for(const contrast of [false,true]){
    const m=ribbonPanel(contrast);
    assert.ok(m.indices.length/3<=96);assert.ok(m.data.every(Number.isFinite));
    assert.ok(m.indices.every(x=>x>=0&&x<m.data.length/6));
  }
});
