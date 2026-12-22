import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded} from './arte.js';
import {act,create,precision,update,landing,cutaway} from './attico.js';

function wait(s,ticks){
  for(let n=0;n<ticks;n++)update(s,1/60);
}

test('A real sequence of three cuts leaves a landing on the narrow axis at either 30 Hz phase',()=>{
  for(const start of [create,precision]){
    const s=start(seeded(73));
    for(const t of [72,10,61]){
      wait(s,t);
      assert.equal(landing(s),'cut');
      act(s);
    }
    const {d}=s.floors.at(-1);
    assert.ok(d>0&&d<1);
    const phases=new Set();
    for(let i=0;i<300;i++){
      wait(s,1);
      const mode=landing(s);
      if(Math.abs(s.offset)<6)phases.add(i%2);
      if(s.lock>0)continue;
      const copy=structuredClone({...s,rng:null,reduced:true});
      act(copy);
      assert.equal(!!copy.over,mode==='miss');
      assert.equal(!!copy.streak,mode==='center');
      if(start===create)assert.equal(mode,'miss');
      else assert.equal(mode,Math.abs(s.offset)<6?'center':'miss');
    }
    assert.equal(phases.size,2);
  }
});

test('Even at maximum speed, a subpixel roof has a fair target and a strict boundary',()=>{
  for(const n of [3,40,10000])for(const axis of [0,1])for(const dir of [-1,1]){
    const s=precision(seeded(73));
    Object.assign(s,{axis,n,dir,offset:-136*dir});
    Object.assign(s.floors.at(-1),{w:.1,d:.1});
    const phases=new Set();
    for(let i=0;i<65&&s.offset*dir<6;i++){
      wait(s,1);
      if(landing(s)==='center')phases.add(i%2);
    }
    assert.equal(phases.size,2);
    s.offset=6*dir;
    assert.equal(landing(s),'miss');
    act(s);
    assert.ok(s.over);
  }
});

test('The review preserves the largest lost area even after a drop and archive compaction',()=>{
  const s=precision(seeded(73));
  s.reduced=true;
  const place=v=>{s.lock=0;s.offset=v;act(s);};
  place(30);
  const piece={x:71,z:0,w:30,d:112};
  const cut={area:3360,level:1,top:{x:15,z:0,w:82,d:112,i:1,style:s.style},removed:piece};
  assert.deepEqual(s.largest,cut);
  place(-36);
  assert.deepEqual(s.largest,cut); // 36 × 82 < 30 × 112
  assert.ok(!cutaway(s,2).showCut);
  wait(s,100);
  assert.equal(s.drop.length,0);
  for(let i=0;i<17000;i++)place(0);
  assert.ok(s.stride>1);
  const top=s.tower.at(-1);
  const view=cutaway(s,1);
  assert.ok(view.showCut);
  assert.deepEqual(view.floors.at(-1),cut.top);
  assert.deepEqual(view.largest,cut);
  assert.equal(s.floors.at(-1),top);
  place(-60);
  assert.equal(s.largest.level,17003);
  assert.equal(s.largest.area,7500);
});

test('Three perfect landings announce an expansion only if the roof grows',()=>{
  const s=precision(seeded(73));
  for(let n=0;n<6;n++){
    s.lock=0;s.offset=0;act(s);
    if(n===2)assert.equal(s.tip,'Terrazzo più largo!');
  }
  assert.equal(s.tip,'Tre centri!');
  assert.equal(s.floors.at(-1).w,125);
  assert.equal(s.score,22);
  s.lock=0;s.offset=14;act(s);
  assert.equal(s.ttl,0);
  assert.equal(s.tip,'');
});
