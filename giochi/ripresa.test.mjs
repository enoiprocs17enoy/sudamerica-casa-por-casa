import test from 'node:test';
import assert from 'node:assert/strict';
import './circuito.js';
import {recoverRun} from './sala.js';
import {playback} from './traccia.js?v=4';
import * as ponteggi from './ponteggi.js';
import * as borghi from './borghi.js';

function restore(game,id,events,tick,seed=73){
  const run=playback(game,id,seed,events);
  run.s.reduced=true;
  const direct=playback(game,id,seed,events);
  direct.s.reduced=true;
  const reference=[];
  for(let n=60;n<=tick&&!direct.s.over;n+=60){
    direct.play(n);
    if(direct.tick===n&&reference.length<180)reference.push(direct.s.score);
  }
  direct.play(tick);
  return new Promise((resolve,reject)=>{
    recoverRun(run,tick,()=>{},samples=>{
      try{
        assert.equal(run.tick,direct.tick);
        assert.equal(run.index,direct.index);
        assert.deepEqual(samples,reference);
        const state=({rng,...rest})=>rest;
        assert.deepEqual(state(run.s),state(direct.s));
        assert.equal(run.s.rng(),direct.s.rng());
        resolve(run);
      }catch(err){reject(err);}
    });
  });
}

test('Ripresa · bolle, rotazioni e prossima casa corrispondono alla sequenza intera',async()=>{
  const moves=Array.from({length:31},(_,i)=>[i*48,50+(i*91)%253,310]);
  const run=await restore(borghi,'borghi',moves,1440);
  assert.equal(run.index,31);
  assert.equal(run.s.drops,31);
  assert.ok(run.s.pieces.some(p=>Math.abs(p.angle)>.1));
});

test('Ripresa · ponteggi e campioni della sfida dopo oltre 180 secondi',async()=>{
  const events=[];
  const base=playback(ponteggi,'ponteggi',73,events);
  base.s.reduced=true;
  for(let i=0;i<1050;i++){
    const tick=i*11;
    base.play(tick);
    events.push([tick,base.s.pieces[0]===1?90:270,0]);
  }
  const run=await restore(ponteggi,'ponteggi',events,11546);
  assert.equal(run.s.count,1050);
  assert.ok(!run.s.over);
});

test('Ripresa · gesto al tempo zero e fine anticipata',async()=>{
  const atStart=await restore(ponteggi,'ponteggi',[[0,90,0]],0);
  assert.equal(atStart.s.count,1);
  const lost=await restore(ponteggi,'ponteggi',[[0,270,0],[56,90,0]],120);
  assert.ok(lost.s.over);
  assert.equal(lost.index,1);
});

test('Ripresa · annullare tra due blocchi impedisce il completamento anche senza MessageChannel',()=>{
  let t=0,job,completed=false;
  const host={performance:{now:()=>t+=5},setTimeout:f=>{job=f;return 0;},clearTimeout:()=>{job=null;}};
  const run=playback(borghi,'borghi',1,[[0,180,0]]);
  const seen=[];
  const cancel=recoverRun(run,120,n=>seen.push(n),()=>{completed=true;},host);
  job();job();
  assert.deepEqual(seen,[10,20]);
  const pending=job;
  cancel();pending();
  assert.equal(job,null);assert.equal(run.tick,24);
  assert.equal(completed,false);
});

test('Ripresa · nessun callback dopo la chiusura prima del primo blocco',async()=>{
  const run=playback(borghi,'borghi',1,[[0,180,0]]);
  const cancel=recoverRun(run,80,()=>assert.fail(),()=>assert.fail());
  cancel();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(run.tick,0);
});
