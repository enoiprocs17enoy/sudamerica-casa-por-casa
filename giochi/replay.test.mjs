import test from 'node:test';
import assert from 'node:assert/strict';
import {replayTick} from './traccia.js';

test('Il replay non ripete disegni a 90, 120 e 144 Hz e rispetta il risparmio batteria',()=>{
  for(const hz of [60,90,120,144])for(const half of [false,true]){
    const ticks=new Set();
    for(let i=0;i<=hz*5;i++){
      const now=Math.round(i*10000/hz)/10;
      ticks.add(replayTick(now,111,411,half));
    }
    const step=half?2:1;
    assert.deepEqual([...ticks],Array.from({length:300/step+1},(_,i)=>111+i*step));
  }
});

test('Il replay mostra anche l’ultimo fotogramma dispari e si ferma sul risultato',()=>{
  for(const half of [false,true]){
    assert.equal(replayTick(0,0,0,half),0);
    assert.equal(replayTick(0,0,143,half),0);
    assert.equal(replayTick(2366.6,0,143,half),142);
    assert.equal(replayTick(2383.3,0,143,half),143);
    assert.equal(replayTick(2450,0,143,half),143);
  }
});
