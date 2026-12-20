// Run from the repository root with Node 22.7+ via node --test sprint/corsa.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from './corsa.js';
import {Athlete} from './atleta.js';
import {beginPoses} from './spazio.js';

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
    r.input(dir);advance(r,40);
    assert.equal(r.x,dir==='right'?1:0);
  }
  r.input('up');advance(r,15);
  assert(r.height>0);
  r.input('down');assert(r.duck>0&&!r.jump);
  r.input('up');assert(r.jump>0&&!r.duck);
});
test('Ogni ostacolo termina la corsa senza la mossa corretta',()=>{
  for(const kind of ['barrier','pot','awning']){
    for(const dir of ['',{barrier:'left',pot:'up',awning:'down'}[kind]]){
      const r=new Run();
      r.items=[{kind,x:0,z:4}];
      if(dir)r.input(dir);
      advance(r,100);
      assert.equal(r.dead,dir?'':kind);
    }
  }
});
test('Raccogliere stelle non modifica i movimenti e non evita le collisioni',()=>{
  const r=new Run();
  r.items=Array.from({length:12},(_,i)=>({kind:'star',x:0,z:1+i}));
  r.items.push({kind:'barrier',x:0,z:14});
  advance(r,150);
  assert.equal(r.stars,12);
  assert.equal(r.height,0);
  advance(r,30);
  assert.equal(r.dead,'barrier');
});
test('Le stelle conducono lungo una via percorribile anche alla velocità massima',()=>{
  for(let seed=1;seed<=10;seed++){
    let state=seed;
    const r=new Run(false,()=>((state=(state*1664525+1013904223)>>>0)/4294967296));
    let lastZ=-1;
    for(let i=0;i<45000;i++){
      const row=r.items.find(t=>t.kind!=='star'&&!t.done);
      if(!row||row.z-r.distance>12.5){advance(r,1);continue;}
      if(lastZ!==row.z){
        const trail=r.items.find(t=>t.kind==='star'&&t.z>row.z-9&&t.z<row.z);
        assert(trail&&Math.abs(trail.x-r.lane)<=1);
        if(trail.x!==r.lane)r.input(trail.x>r.lane?'right':'left');
        lastZ=row.z;
      }
      const obstacle=r.items.find(t=>t.z===row.z&&t.x===r.lane);
      if(obstacle&&row.z-r.distance<r.speed*.42&&!r.jump&&!r.duck){
        assert.notEqual(obstacle.kind,'barrier');
        r.input(obstacle.kind==='pot'?'up':'down');
      }
      advance(r,1);
      assert(!r.dead);
    }
    assert(r.distance>6500);
  }
});

test('Le scarpe toccano la strada a ogni passo senza attraversarla',()=>{
  let lowest;
  const body=new Athlete({
    add:mesh=>mesh,
    draw(part,matrix){
      if(part!==body.foot)return;
      for(let j=0;j<part.data.length;j+=6){
        const y=matrix[1]*part.data[j]+matrix[5]*part.data[j+1]+matrix[9]*part.data[j+2]+matrix[13];
        lowest=Math.min(lowest,y);
      }
    }
  });
  for(const action of ['','up','down','right']){
    const r=new Run();
    let contacts=0,above=true;
    for(let i=0;i<300;i++){
      if(i===90&&action)r.input(action);
      advance(r,1);
      beginPoses();
      lowest=Infinity;
      body.draw(r,r.clock);
      assert(Number.isFinite(lowest)&&lowest>=0);
      if(above&&lowest<.022)contacts++;
      above=lowest>=.022;
    }
    assert(contacts>=4);
  }
});
