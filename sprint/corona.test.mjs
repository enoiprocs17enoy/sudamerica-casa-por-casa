import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,reconstruct} from './corsa.js';
import {props} from './pezzi.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const quiet=()=>{};
function straight(course='ritmo'){
  const r=new Run(false,rng(13),course);
  r.items=[];r.bridges=[];r.songs=[];r.next=Infinity;
  return r;
}
function until(r,d,signal=quiet){
  for(let i=0;r.distance<d;i++){
    assert.ok(!r.dead&&i<4000);
    r.tick(1/120,signal);
  }
}
function song(r,z,miss){
  r.addMusic(z,0);r.next=Infinity;
  const s=r.songs[0];
  s.lanes=[0,miss?1:0,0];
  until(r,s.at[2]+9);
}

test('I due segnali seguono il vero bivio, anche con la strada libera a sinistra',()=>{
  const seen=new Set();
  for(let n=0;n<100;n++){
    const r=new Run(false,rng(73+n*3751),'ritmo');
    const f=r.firstFork;
    const row=r.items.filter(o=>o.z===f.z);
    const prize=r.items.find(o=>o.z===f.z+2.6&&o.gem);
    assert.equal(prize.x,f.x);assert.equal(prize.low,f.slide);
    assert.ok(!row.some(o=>o.x===f.safe));
    assert.deepEqual(row.filter(o=>o.crystalLane).map(o=>o.x),[f.x]);
    assert.equal(r.forkHint,'');
    r.distance=f.z-r.speed;
    const side=f.safe<f.x?'safeLeft':'safeRight';
    assert.equal(r.forkHint,side);
    r.distance=f.z-.69*r.speed+.001;r.x=r.lane=f.safe;
    assert.equal(r.forkHint,side);
    r.x=r.lane=f.x;
    const swipe=f.slide?'down':'up';
    seen.add(side+swipe);
    assert.equal(r.forkHint,swipe);r.input(swipe);
    assert.equal(r.forkHint,'');
    until(r,f.z+2.8);
    assert.equal(r.dead,'');assert.equal(r.stamps,1);assert.equal(r.forkHint,'');
  }
  assert.equal(seen.size,4);
});
test('Una corona per tappa richiede cristallo, melodia e arrivo senza urti. Lo scudo non cancella un urto',()=>{
  for(const miss of [false,true])for(const hit of [false,true])for(const gem of [false,true]){
    const r=straight();
    if(gem)r.items.push({kind:'star',gem:true,x:0,z:5});
    song(r,30,miss);
    assert.equal(r.missedNote,miss);
    if(hit){
      r.ward=true;
      r.items.push({kind:'barrier',x:0,z:100});
    }
    const success=!miss&&!hit&&gem;
    until(r,LEG-1);
    assert.equal(r.crowns,0);assert.equal(r.cleanSweep,success);assert.equal(r.bumped,hit);
    const score=r.score;
    until(r,LEG+1);
    assert.equal(r.crowns,+success);assert.equal(r.golds,+gem);
    assert.equal(r.score,score);
    assert.ok(!r.cleanSweep&&!r.bumped&&!r.missedNote&&!r.legNotes);
    r.items.push({kind:'star',gem:true,x:0,z:LEG+5});
    song(r,LEG+35,false);
    until(r,2*LEG+1);
    assert.equal(r.crowns,1+Number(success));
    until(r,3*LEG+1);
    assert.equal(r.crowns,1+Number(success));
  }
});
test('La ricostruzione dalla 26.1 ripete le scelte, senza dipendere dal passaporto o dai fotogrammi',()=>{
  const inputs=[[144,'left'],[448,'down'],[695,'right'],[818,'right'],[1029,'up'],[1121,'left'],[1206,'down'],
    [1307,'right'],[1547,'left'],[1655,'up'],[1964,'up'],[2058,'left'],[2341,'up'],[2538,'up'],[2623,'right'],
    [2691,'down'],[2801,'left'],[3040,'right'],[3143,'right'],[3245,'left'],[3449,'down']];
  const job=reconstruct({learning:false,seed:73,city:0,tick:3590,course:'ritmo',inputs},rng);
  while(!job.advance()){}
  assert.equal(job.run.dead,'');assert.equal(job.run.leg,1);
  assert.equal(job.run.crowns,1);assert.equal(job.run.golds,1);
  assert.equal(Math.floor(job.run.distance),324);assert.equal(job.run.score,21160);
  assert.equal(job.run.legNotes,3);
  assert.equal(job.run.missedNote,false);
});
test('Le versioni precedenti senza note conservano oro e punteggio senza assegnare corone',()=>{
  for(const course of ['viaggio','passo']){
    const r=straight(course);
    r.items.push({kind:'star',gem:true,x:0,z:1});
    until(r,LEG+1);
    assert.equal(r.golds,1);assert.equal(r.crowns,0);
  }
});
test('Le insegne 3D hanno geometrie finite anche con il contrasto elevato',()=>{
  for(const contrast of [false,true]){
    const a=props({add:m=>m},contrast);
    for(const k of ['crown','fork','marker']){
      const m=a[k];
      assert.ok(m.data.every(Number.isFinite));
      assert.ok(m.indices.length>0&&m.indices.length/3<120);
      assert.ok(m.indices.every(i=>i>=0&&i<m.data.length/6));
    }
  }
});
