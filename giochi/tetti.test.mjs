import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded} from './arte.js';
import * as roofs from './tetti.js';
import {step} from './traccia.js';

function game(seed=73){
  const s=roofs.create(seeded(seed));
  s.comboWindow=.65;
  roofs.act(s);
  return s;
}
function play(s,taps){
  for(let n=0;n<350&&!s.over;n++){
    if(taps.includes(n))roofs.act(s);
    step(roofs,s,1/60);
  }
  return s;
}

test('Tetti · la spiegazione distingue anticipo, curva superata e doppio tocco',()=>{
  for(const [inputs,kind,goal] of [
    [[18],'early',4],[[88],'early',4],[[],'late',4],[[105,109],'twice',4],[[105],'late',7],
    // The projected centre lies either side of the same visible edge.
    [[118],'late',7],[[119],'late',4]
  ]){
    const s=play(game(),inputs);
    assert.equal(s.miss.reason,kind);
    assert.equal(s.miss.corner.i,goal);
    assert.ok(s.over);
    assert.equal(typeof roofs.resultArt(s),'function');
    s.won=true;
    assert.equal(roofs.resultArt(s),undefined);
  }
  assert.equal(roofs.resultArt(game()),undefined);
});

function follow(s,offset,limit){
  for(let n=0;n<limit&&!s.over;n++){
    const t=s.tiles.find(t=>t.turn&&!t.done&&Math.abs(t.i-s.i)<.85);
    if(t){
      const gap=s.tiles.find(v=>v.i===t.i+2)?.gap;
      const along=t.i-s.i+(t.x-s.x)*s.dir;
      if(along<=2.28*roofs.pace(s)/60-(gap?offset:0))roofs.act(s);
    }
    step(roofs,s,1/60);
  }
  return s;
}

test('Tetti · le tre stelline richiedono una svolta sul bordo, senza spostare la sfera',()=>{
  const centre=follow(game(),0,340),edge=follow(game(),.73,340);
  assert.equal(centre.arcs,undefined);
  assert.equal(edge.arcs,1);
  assert.ok(Math.abs(edge.x-centre.x)>.5);
  assert.ok(Math.abs(edge.steps-centre.steps)<=1);
  assert.ok(edge.time<edge.goldUntil);
  assert.ok(edge.tiles.find(t=>t.i===12).hits===3);
  assert.equal(edge.tiles.find(t=>t.i===12).light,3);
  assert.equal(edge.trail.length,10);
  assert.ok(edge.trail.some(t=>t.lift>0));
  assert.ok(follow(game(),1.15,340).over);
});

test('Tetti · a velocità alta i salti restano raggiungibili, anche con movimenti ridotti',()=>{
  for(let seed=1;seed<=12;seed++){
    const a=follow(game(seed),.73,7200);
    const b=follow(Object.assign(game(seed),{low:true,reduced:true}),.73,7200);
    assert.ok(!a.over&&a.steps>450&&a.arcs>=2);
    for(const k of ['score','steps','dir','x','i','arcs','goldUntil','bestMultiplier'])
      assert.equal(a[k],b[k]);
    assert.ok(a.taps.length<=3&&a.trail.length<=10);
    assert.equal(b.trail.length,0);
  }
});
