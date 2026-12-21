import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameBudget} from './fluidita.js';
function sample(clock,ms,n){
  for(let i=0;i<n;i++)clock.sample(ms);
}
test('Display pacing on 60, 90, 120 and 144 Hz screens, including battery saving',()=>{
  for(const hz of [60,90,120,144])for(const battery of [true,false]){
    const clock=new FrameBudget([1,.86],battery);
    let count=0;
    for(let i=0;i<hz*15;i++)if(clock.due(i*1000/hz))count++;
    assert.ok(Math.abs(count-15*(battery?30:60))<=1,hz+' Hz, '+count+' frames');
  }
});
test('Sustained pressure lowers resolution before pacing, with gradual recovery',()=>{
  const clock=new FrameBudget([1,.84,.7]);
  sample(clock,40,25);assert.equal(clock.scale,.84);
  sample(clock,40,25);assert.equal(clock.scale,.7);
  assert.equal(clock.half,false);
  sample(clock,40,50);assert.equal(clock.half,true);
  sample(clock,16,63*8);assert.equal(clock.half,false);
  assert.equal(clock.scale,.7);
  sample(clock,16,63*20);assert.equal(clock.scale,.84);
  sample(clock,16,63*20);assert.equal(clock.scale,1);
});
test('User settings win after long runs and input redraws immediately',()=>{
  const clock=new FrameBudget([.84,.7],true);
  sample(clock,16,120000);
  assert.equal(clock.scale,.84);assert.equal(clock.half,true);
  assert.ok(clock.due(0));assert.equal(clock.due(10),false);
  assert.ok(clock.due(12,true));assert.ok(clock.due(33.34));
});
test('Short pauses do not change quality. Suspended time stays out of the report',()=>{
  const clock=new FrameBudget([1,.8]);
  for(let i=0;i<60;i++)clock.sample(i===4?120:16);
  assert.equal(clock.scale,1);
  for(let i=0;i<=120;i++)clock.painted(i*1000/60);
  assert.equal(clock.report(),null);
  clock.reset();
  for(let i=0;i<=120;i++)clock.painted(800000+i*1000/60);
  assert.equal(clock.report().fps,60);
  assert.equal(clock.report().seconds,4);
  clock.painted(802086);assert.equal(clock.report().gaps,1);
  clock.clear();assert.equal(clock.report(),null);
});

import {idleSave} from './fluidita.js';
test('Salvataggi in pausa fra i fotogrammi, senza code o scritture dopo la fine',()=>{
  for(const idle of [true,false]){
    let writes=0,job;
    const schedule=fn=>{assert.equal(job,undefined);job=fn;return 0;};
    const cancel=id=>{assert.equal(id,0);job=undefined;};
    const host=idle?{requestIdleCallback:schedule,cancelIdleCallback:cancel}:{setTimeout:schedule,clearTimeout:cancel};
    const saver=idleSave(()=>writes++,host);
    saver.tick(1.95);assert.equal(job,undefined);
    saver.tick(2);saver.tick(3);assert.equal(writes,0);
    job();job=undefined;
    saver.tick(9);assert.equal(job,undefined);
    saver.tick(10);saver.reset();
    assert.equal(job,undefined);assert.equal(writes,1);
    // Half an hour at 120 Hz, fewer than one save per eight seconds on average.
    for(let i=0;i<216000;i++){
      saver.tick(i/120);
      if(job){job();job=undefined;}
    }
    assert.equal(writes,226);
  }
});
