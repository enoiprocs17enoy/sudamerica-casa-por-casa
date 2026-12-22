import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeLevel,outfit,collect} from './passaporto.js';
import {Athlete,colours} from './atleta.js';
import {beginPoses,pose} from './spazio.js?v=7';
import {Run} from './corsa.js';

test('I traguardi del passaporto esistente sbloccano i completi in ogni città',()=>{
  const empty='0'.repeat(24);
  for(let i=0;i<24;i++){
    const silver=collect(empty,empty,i,1),gold=collect(empty,empty,i,2);
    assert.equal(wardrobeLevel(empty,empty),0);
    assert.equal(wardrobeLevel(silver,empty),1);
    assert.equal(wardrobeLevel(gold,empty),2);
    assert.equal(wardrobeLevel(gold,silver),3);
    assert.equal(wardrobeLevel(empty,silver),3);
    assert.equal(wardrobeLevel(collect(silver,gold,i,1),empty),2);
  }
  assert.equal(wardrobeLevel('1','2'.repeat(24)),0);
  assert.equal(wardrobeLevel(null,'invalid'),0);
});

test('Un completo non sbloccato o un valore errato ripristina la divisa di partenza',()=>{
  for(let level=0;level<4;level++){
    for(let n=0;n<4;n++)assert.equal(outfit(String(n),level),n<=level?n:0);
    for(const n of [undefined,null,'3.0',-1,'1e0',Infinity,'4','12','2 '])assert.equal(outfit(n,level),0);
  }
});

test('L’anteprima mantiene un solo modello e non modifica la corsa o i gesti',()=>{
  const run=new Run(false,()=>.32,'nastri',7);
  const old=JSON.stringify(run);
  for(const light of [true,false]){
    const live=new Set(),draws=[];
    const athlete=new Athlete({
      add(m){live.add(m);return m;},
      drop(m){assert.ok(live.delete(m));},
      draw(m,transform){
        assert.ok(live.has(m));
        assert.ok(transform.every(Number.isFinite));
        draws.push([...transform]);
      }
    },light);
    const start=live.size;
    const size=()=>[...live].reduce((n,m)=>n+m.indices.length/3,0);
    const initial=size(),tops=new Set();
    beginPoses();
    athlete.draw(run,0,true);
    const original=draws.splice(0);
    for(let i=0;i<40;i++){
      const n=i%colours.length;
      athlete.wear(n);
      const body=athlete.body;
      athlete.wear(n);
      assert.equal(body,athlete.body);
      tops.add(body.data.slice(3,6).join());
      assert.equal(live.size,start);
      assert.ok(size()<initial*1.08);
      beginPoses();
      athlete.draw(run,0,true);
      assert.deepEqual(draws.splice(0),original);
      beginPoses();
      athlete.draw(run,0,true,pose(0,0,0,0,i*.16));
      assert.equal(draws.splice(0).length,original.length);
    }
    assert.equal(tops.size,4);
  }
  assert.equal(JSON.stringify(run),old);
});
