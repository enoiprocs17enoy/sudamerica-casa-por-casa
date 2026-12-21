import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Trial} from './prova.js';
import {FrameBudget} from './fluidita.js';

test('A trial starts with actual play, excludes pauses and other games, continues across rounds',()=>{
  const trial=new Trial();
  const unused=trial.channel('attico',{});
  const budget=new FrameBudget([1,.85],false,trial.channel('passi',{}));
  budget.painted(155,false);budget.painted(200,false);
  assert.equal(trial.ms,0);
  assert.equal(trial.game,null);
  budget.painted(218);
  unused(2000,0,false);
  assert.equal(trial.channel('sprint',{}),undefined);
  assert.equal(trial.game,'passi');
  budget.reset();budget.painted(2000000);budget.painted(2000062);
  budget.clear();budget.painted(3000000);budget.painted(3000020);
  assert.equal(trial.ms,100);
  assert.deepEqual(trial.rows,[{minute:0,ms:100,frames:3,gaps:1,longest:62,lower:0,half:0,mode:'auto'}]);
  trial.done=true;
  budget.painted(3000033);
  assert.equal(trial.ms,100);
});

test('Thirty simulated minutes stay bounded, including changes in resolution and power saving',()=>{
  const t=new Trial();
  const first=t.channel('sprint',{});
  for(let i=0;i<60*60;i++)first(1000/60,0,false);
  const next=t.channel('sprint',{light:true,battery:true});
  for(let i=0;i<35*60*30;i++)next(1000/30,1,true);
  assert.ok(t.done);
  assert.equal(t.rows.length,30);
  assert.equal(t.rows[0].frames,3600);
  assert.equal(t.rows[1].frames,1800);
  assert.equal(t.rows[29].frames,1800);
  assert.ok(Math.abs(t.ms-1800000)<.0001);
  const csv=t.csv().trim().split('\r\n');
  assert.equal(csv.length,31);
  assert.equal(csv[30],'sprint,30,light+battery,60.000,1800,30.00,0,33.3,60.000,60.000');
});

test('Invalid samples and non-catalog input cannot enter the CSV',()=>{
  const t=new Trial(),capture=t.channel('passi',{});
  for(const gap of [0,-15,NaN,Infinity,1800001])capture(gap,0,false);
  assert.equal(t.csv(),'');
  capture(70,0,false);
  t.channel('passi',{light:true})(20,0,false);
  assert.match(t.csv(),/passi,1,mixed,0.090,2,22.22,1,70.0/);
  t.game='=1+1';
  assert.equal(t.csv(),'');
});
