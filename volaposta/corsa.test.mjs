// Run from the repository root with Node 22.7+ via node --test volaposta/corsa.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from './corsa.js';

const advance=(r,n)=>{
  for(let i=0;i<n;i++)r.tick(1/120,()=>{});
};
test('La prima corsa si ferma a ogni gesto e riparte solo dopo il gesto',()=>{
  const r=new Run(true);
  for(const dir of ['left','up','down']){
    advance(r,650);
    assert.equal(r.cue,dir);
    const before=r.distance;
    advance(r,100);
    assert.equal(r.distance,before);
    r.input(dir);
  }
  advance(r,100);
  assert(!r.learn&&!r.dead&&r.distance>77);
});
test('Un solo cambio per gesto, con salto e scivolata interrompibili',()=>{
  const r=new Run();
  for(const dir of ['right','right','left']){
    r.input(dir);advance(r,20);
    assert.equal(r.x,dir==='right'?1:0);
  }
  r.input('up');advance(r,15);
  assert(r.height>0);
  r.input('down');assert(r.duck>0&&!r.jump);
  r.input('up');assert(r.jump>0&&!r.duck);
});
test('Ogni ostacolo termina la corsa senza la mossa corretta',()=>{
  for(const kind of ['tower','pot','awning']){
    for(const dir of ['',{tower:'left',pot:'up',awning:'down'}[kind]]){
      const r=new Run();
      r.items=[{kind,x:0,z:4}];
      if(dir)r.input(dir);
      advance(r,100);
      assert.equal(r.dead,dir?'':kind);
    }
  }
});
test('Dopo sei lettere si vola e si atterra con spazio per reagire',()=>{
  for(let z=43;z<64;z++){
    const r=new Run();
    r.items=Array.from({length:6},(_,i)=>({kind:'mail',x:0,z:.6*i}));
    r.items.push({kind:'tower',x:0,z});
    advance(r,50);
    assert.equal(r.posted,6);assert.equal(r.mail,0);assert(r.flight>0);
    for(let i=0;i<1000&&r.flight>0;i++)advance(r,1);
    assert.equal(r.flight,0);
    assert(!r.dead);
    assert(r.distance>z||z-r.distance>r.speed*.65);
  }
});
test('Le lettere conducono lungo una via percorribile anche alla velocità massima',()=>{
  for(let seed=1;seed<=10;seed++){
    let state=seed;
    const r=new Run(false,()=>((state=(state*1664525+1013904223)>>>0)/4294967296));
    let lastZ=-1;
    for(let i=0;i<45000;i++){
      const row=r.items.find(t=>t.kind!=='mail'&&!t.done);
      if(!row||row.z-r.distance>12.5){advance(r,1);continue;}
      if(lastZ!==row.z){
        const trail=r.items.find(t=>t.kind==='mail'&&t.z>row.z-9&&t.z<row.z);
        assert(trail&&Math.abs(trail.x-r.lane)<=1);
        if(trail.x!==r.lane)r.input(trail.x>r.lane?'right':'left');
        lastZ=row.z;
      }
      const obstacle=r.items.find(t=>t.z===row.z&&t.x===r.lane);
      if(obstacle&&row.z-r.distance<r.speed*.42&&!r.jump&&!r.duck){
        assert.notEqual(obstacle.kind,'tower');
        r.input(obstacle.kind==='pot'?'up':'down');
      }
      advance(r,1);
      assert(!r.dead);
    }
    assert(r.distance>6500);
  }
});
