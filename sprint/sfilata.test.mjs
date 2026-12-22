import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,speedForLeg,reconstruct} from './corsa.js';
import {paradeDrum} from './musica.js';

const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
function play(r,n,events=[]){
  for(let i=0;i<n&&!r.dead;i++)r.tick(1/120,e=>events.push(e));
}
function exercise(city,prev,leg=0){
  const r=new Run(false,rng(13),'sfilata',city);
  r.items=[];r.songs=[];r.bridges=[];
  r.distance=LEG*leg+50;r.speed=speedForLeg(leg);r.leg=leg;
  r.x=r.lane=prev;
  r.lastMove='turn';
  r.addMusic(r.distance+1.5*r.speed,prev);r.next=Infinity;
  return r;
}

test('Sfilata · sempre una corsia vicina e un solo tamburo per melodia nelle 24 città',()=>{
  for(const mode of ['banda','sfilata'])for(let city=0;city<24;city++){
    const r=new Run(false,rng(city*9547),mode,city);
    r.distance=LEG*80;r.fill();
    const drums=r.items.filter(o=>o.drum);
    assert.equal(drums.length,r.songs.length);
    assert.ok(drums.length>=80);
    for(const [i,s] of r.songs.entries()){
      const leg=Math.floor(s.z/LEG),speed=speedForLeg(leg),d=drums[i];
      assert.equal(s.drum,d);
      assert.ok(s.readyAfter<=d.z-.82*speed);
      assert.ok(r.items.every(o=>o.kind==='star'||o.z>=d.z||o.z<=s.readyAfter));
      assert.equal(d.kind,'barrier');
      assert.equal(Math.abs(d.dir),1);assert.equal(d.x+d.dir,s.lanes[0]);
      assert.equal(Math.floor(d.z/LEG),leg);
      assert.ok(Math.abs((s.z-d.z)/speed-.1)<1e-10);
      assert.ok(s.at[1]-s.z>speed*.54);
      assert.ok(r.items.every(o=>o.kind==='star'||o===d||o.z<d.z-.82*speed||o.z>s.at[2]+speed*1.3));
    }
  }
});

test('Sfilata · due colpi, tre cambi di corsia e scudo anche a velocità elevata',()=>{
  for(const leg of [0,1,6,40,234])for(const city of [0,1,2])for(const prev of [-1,0,1]){
    for(const reaction of [0,24,47]){
      const r=exercise(city,prev,leg),s=r.songs[0],events=[];
      play(r,90+reaction,events);
      for(let j=0;j<3;j++){
        r.input(s.lanes[j]>r.lane?'right':'left');
        while(!r.dead&&s.step===j)play(r,1,events);
      }
      assert.equal(r.dead,'');assert.equal(r.saves,0);assert.ok(r.ward);
      assert.deepEqual(events,['drum','drum','note','note','note','shield']);
    }
  }
});

test('Sfilata · la corsia opposta resta libera anche ignorando le note',()=>{
  const r=exercise(1,0);
  r.x=r.lane=-r.songs[0].lanes[0];
  play(r,450);
  assert.equal(r.notes,0);assert.equal(r.dead,'');assert.equal(r.ward,false);
});

test('Sfilata · lo scudo assorbe un urto, senza scudo si perde anche saltando',()=>{
  for(const dir of ['up','down',null])for(const shield of [true,false]){
    const r=exercise(2,1),events=[];
    r.ward=shield;
    play(r,140,events);if(dir)r.input(dir);
    play(r,62,events);
    assert.equal(r.dead,shield?'':'barrier');
    assert.equal(r.saves,Number(shield));assert.equal(r.ward,false);
    assert.equal(events.filter(e=>e===(shield?'save':'hit')).length,1);
    if(!shield)assert.equal(r.drum,true);
  }
});

test('Sfilata · ripresa fra i due colpi e stesso percorso del collegamento precedente',()=>{
  const record={seed:73,learning:false,course:'sfilata',city:0,tick:580,inputs:[[144,'left'],[349,'right']]};
  const job=reconstruct(record,rng);
  while(!job.advance()){}
  assert.equal(job.run.songs[0].beats,1);
  const events=[];
  play(job.run,40,events);
  job.run.input('left');play(job.run,70,events);
  assert.deepEqual(events,['drum','note']);
  const old=reconstruct({...record,course:'incroci',tick:690},rng);
  while(!old.advance()){}
  assert.equal(old.run.dead,'');assert.equal(old.run.songs[0].drum,undefined);
  assert.deepEqual(old.run.songs[0].at,job.run.songs[0].at);
  for(const name of ['guida','binari','incroci','ritmo','musica']){
    const r=new Run(false,rng(73),name);
    r.distance=LEG*5;r.fill();
    assert.ok(r.items.every(o=>!o.drum));
  }
});

test('Sfilata · un solo modello reversibile e ingombro limitato a una corsia',()=>{
  for(const contrast of [false,true]){
    const model=paradeDrum(contrast);
    assert.ok(model.data.every(Number.isFinite));
    assert.ok(model.data.length*4+model.indices.length*2<24*1024);
    assert.ok(model.indices.every(n=>n>=0&&n<model.data.length/6));
    for(let i=0;i<model.data.length;i+=6)assert.ok(Math.abs(model.data[i])*1.035<.72);
  }
});

test('Sfilata · la direzione appare solo dopo aver superato la barriera precedente',()=>{
  const r=exercise(1,0,90);
  r.songs=[];r.items=[];
  const old=r.distance+r.speed*.2;
  r.items.push({z:old,x:-1,kind:'barrier'},{z:old,x:1,kind:'barrier'},{z:old+2.6,x:0,kind:'star'});
  r.addMusic(old+r.speed*1.08,0);
  assert.equal(r.promptedSong,undefined);
  play(r,23);
  assert.equal(r.promptedSong,undefined);
  play(r,2);
  assert.equal(r.promptedSong,r.songs[0]);
  r.input(r.promptedSong.drum.dir>0?'right':'left');
  play(r,140);
  assert.equal(r.dead,'');assert.equal(r.notes,1);
});
