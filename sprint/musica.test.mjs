import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,speedForLeg,reconstruct} from './corsa.js';
import {token,monument,pitchFor} from './musica.js';

const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
function advance(r,n,events=[]){
  for(let i=0;i<n;i++)r.tick(1/120,e=>events.push(e));
}
function practice(){
  const r=new Run(false,rng(13),'ritmo');
  r.songs=[];r.items=[];r.bridges=[];
  r.addMusic(4,0);r.next=Infinity;
  return r;
}
function follow(r,events){
  const [s]=r.songs;
  while(s.step<3){
    assert.ok(!r.dead&&r.distance<30);
    if(r.lane!==s.lanes[s.step])r.input(r.lane<s.lanes[s.step]?'right':'left');
    advance(r,1,events);
  }
  return s;
}
test('Tre note richiedono tre prese distinte e danno al massimo uno scudo',()=>{
  const r=practice(),events=[];
  const song=follow(r,events);
  assert.deepEqual(events,['note','note','note','shield']);
  assert.ok(r.ward);assert.equal(r.score,300);assert.equal(song.mask,7);
  assert.equal(r.perfect,1);assert.equal(r.chain,0);
  advance(r,250,events);assert.equal(r.notes,3);assert.equal(r.songs.length,0);
  const extra=practice();extra.ward=true;extra.multiplier=2;
  follow(extra,events);assert.equal(events.at(-1),'encore');
  assert.equal(extra.stars,8);assert.equal(extra.score,1600);assert.equal(extra.ward,true);
});
test('Nessuna scorciatoia con la calamita e nessun urto se si saltano le note',()=>{
  const r=practice();r.magnet=3.5;r.chain=8;
  advance(r,410);
  assert.ok(r.notes<3);assert.ok(!r.ward);assert.equal(r.perfect,0);
  assert.equal(r.dead,'');assert.equal(r.chain,8);
});
test('Anche a metà corsia lo scudo assorbe una sola fila e la seconda collisione è decisiva',()=>{
  for(const kind of ['pot','barrier','awning']){
    const r=practice(),events=[];
    r.songs=[];r.ward=true;r.chain=11;r.multiplier=3;r.x=.5-7/120;r.lane=1;
    r.items=[{kind,x:0,z:.06},{kind,x:1,z:.06},{kind,x:1,z:2}];
    advance(r,1,events);assert.equal(r.dead,'');assert.equal(r.ward,false);
    assert.deepEqual(events,['save']);assert.ok(r.items[0].broken&&r.items[1].broken);
    assert.equal(r.multiplier,1);assert.equal(r.chain,0);
    advance(r,36,events);assert.equal(r.dead,kind);assert.deepEqual(events,['save','hit']);
  }
});
test('La città e i gesti bastano per riprendere la melodia e ricostruire la protezione',()=>{
  for(const city of [0,1,5,12,23]){
    const r=new Run(false,()=>.2,'musica',city),inputs=[];
    const script=[[20.8,'left'],[47.8,'up'],[70.8,'down'],[86.8,'right'],
      [109.2,'up'],[119.5,'left'],[135,'right'],[145.8,'up']];
    let tick=0;
    for(const distance of [173,181,190,196,215]){
      while(r.distance<distance){
        assert.ok(!r.dead&&tick<3000);
        const fire=d=>{r.input(d);inputs.push([tick,d]);};
        if(script.length&&r.distance>=script[0][0])fire(script.shift()[1]);
        const s=r.songs[0];
        if(s&&s.step<3&&s.at[s.step]-r.distance<4&&s.lanes[s.step]!==r.lane)
          fire(s.lanes[s.step]<r.lane?'left':'right');
        advance(r,1);tick++;
      }
      const job=reconstruct({learning:false,seed:1,city,tick,course:'musica',inputs},()=>()=>.2);
      while(!job.advance()){}
      assert.deepEqual(job.run.songs,r.songs);
      for(const k of ['notes','score','ward','saving','perfect','saves','distance','x','chain'])
        assert.equal(job.run[k],r[k],k);
      if(distance===196)assert.equal(job.run.ward,true);
    }
    assert.equal(r.saves,1);assert.equal(r.notes,3);
  }
});
test('La corsa musicale riserva una melodia raggiungibile per tappa e conserva i tetti ad alta velocità',()=>{
  for(const mode of ['musica','ritmo'])for(let city=0;city<24;city++){
    const r=new Run(false,rng(35+city),mode,city);
    r.distance=LEG*80;r.fill();
    const seen=new Set();
    for(const song of r.songs){
      const leg=Math.floor(song.z/LEG),speed=speedForLeg(leg);
      if(leg>=80)continue;
      assert.ok(!seen.has(leg));seen.add(leg);
      assert.equal(song.city,(city+leg)%24);
      assert.equal(Math.floor(song.at[2]/LEG),leg);
      for(const i of [1,2]){
        assert.equal(Math.abs(song.lanes[i]-song.lanes[i-1]),1);
        assert.ok((song.at[i]-song.at[i-1])/speed>.54);
      }
      const next=r.items.find(o=>o.z>song.z&&o.kind!=='star');
      if(next)assert.ok(next.z-song.at[2]>speed*1.3);
      assert.ok(r.items.some(o=>o.gem&&Math.floor(o.z/LEG)===leg));
    }
    assert.equal(seen.size,80);
    assert.ok(r.bridges.some(b=>b.z>LEG*55));
  }
});
test('Le varianti anteriori mantengono le corse senza spartiti e senza scudi',()=>{
  for(const name of ['','debutto','scuola','portici','festa','passo','viaggio']){
    const r=new Run(false,rng(73),name);
    r.distance=LEG*5;r.fill();
    assert.equal(r.songs.length,0);assert.ok(!r.ward);
  }
});
test('Le architetture e le note sono geometrie finite e leggere in tutte le città',()=>{
  for(let i=0;i<24;i++){
    const m=monument(i);
    assert.ok(m.indices.length/3<600);assert.ok(m.data.every(Number.isFinite));
    assert.equal(new Set([0,1,2].map(n=>pitchFor(i,n))).size,3);
  }
  assert.ok(token().data.every(Number.isFinite));
});
