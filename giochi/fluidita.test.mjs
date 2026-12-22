import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameBudget,progressSlot,captionWait} from './fluidita.js';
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
test('Una raffica prolungata riduce prima i pixel, senza reagire a pochi scatti isolati',()=>{
  const b=new FrameBudget([1,.83,.67,.58]);
  sample(b,50,5);assert.equal(b.level,0);
  b.sample(50);assert.equal(b.level,1);
  sample(b,50,19);assert.equal(b.level,1);
  b.sample(50);assert.equal(b.level,2);
  assert.equal(b.half,false);
  const c=new FrameBudget([1,.8]);
  for(let i=0;i<20;i++){
    sample(c,16,50);sample(c,100,2);
    assert.equal(c.level,0);
  }
  c.sample(2000);assert.equal(c.level,0);
});

test('Il primo recupero richiede quattro finestre sane, i tentativi falliti allungano la pausa',()=>{
  const b=new FrameBudget([.67]);
  for(const wait of [4,8,16,32,32]){
    sample(b,50,40);assert.equal(b.half,true);
    sample(b,16,63*(wait-1));assert.equal(b.half,true);
    sample(b,16,63);assert.equal(b.half,false);
  }
  // Twenty healthy windows remove the penalty for a short-lived slowdown.
  sample(b,16,63*20);sample(b,50,40);
  assert.equal(b.half,true);sample(b,16,63*4);assert.equal(b.half,false);
});

test('Un telefono a 30 Hz con risparmio scelto non perde risoluzione e continua a reagire ai tocchi',()=>{
  const b=new FrameBudget([.84,.7],true);
  sample(b,1000/30,30*90);
  assert.equal(b.level,0);assert.equal(b.half,true);
  sample(b,1000/20,30);assert.equal(b.level,1);
  sample(b,1000/60,60*90);assert.equal(b.level,1);assert.equal(b.half,true);
  assert.equal(b.due(500),true);assert.equal(b.due(510),false);assert.equal(b.due(510,true),true);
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
    saver.reset();writes=0;
    for(let i=1;i<90*60;i++){
      saver.tick(i/60,2);
      if(job){job();job=undefined;}
    }
    assert.equal(writes,44);
  }
});

import {stepsDue} from './fluidita.js';
test('Timestamps rounded by mobile browsers do not create alternating missed and double frames',()=>{
  const noisy=[16.6,16.7,16.7,16.6,16.8,16.6,16.5,16.8,16.7];
  for(const hz of [60,120]){
    let debt=0;
    for(let i=0;i<18000;i++){
      const delta=noisy[i%noisy.length]/1000;
      debt+=delta;
      const n=stepsDue(debt,delta,hz);
      assert.equal(n,hz/60);
      debt-=n/hz;
    }
  }
});
test('Trenta minuti a circa 30 Hz senza saltare un aggiornamento per pochi millisecondi',()=>{
  for(const [hz,noise] of [[29.97,1.2],[29.97,2.4],[30,-1.2],[30.2,0]]){
    const b=new FrameBudget([.84,.7],true);
    let last=0,acc=0,ticks=0;
    for(let i=0;i<=Math.floor(1800*hz);i++){
      const now=i*1000/hz+(i%2?noise:0);
      const ms=now-last;last=now;
      acc+=ms/1000;b.sample(ms);
      assert.ok(b.due(now));
      const n=stepsDue(acc,acc,60,b.half);
      if(hz===30&&i)assert.equal(n,2);
      ticks+=n;acc-=n/60;
      assert.ok(acc>=-.003501&&acc<1/60+.000851);
      b.painted(now);
    }
    assert.equal(ticks,108000);
    assert.equal(b.gaps,0);
    assert.equal(b.level,0);
  }
});
test('Con gesti ravvicinati il limite a 30 fps resta attivo anche dopo una pausa',()=>{
  const b=new FrameBudget([1],false);
  sample(b,50,40);assert.ok(b.half);
  assert.ok(b.due(500));
  assert.equal(b.due(516),false);
  assert.ok(b.due(517,true));
  assert.equal(b.due(530),false);
  assert.ok(b.due(533.3));
  b.reset();
  assert.ok(b.due(10000));
  assert.equal(b.due(10016),false);
  assert.ok(b.due(10033.3));
  const uncapped=new FrameBudget([1]);
  assert.ok(uncapped.due(0));assert.equal(uncapped.due(14),false);
  assert.equal(stepsDue(.032,.032,60),1);
  assert.equal(stepsDue(.032,.032,60,true),2);
  assert.equal(stepsDue(.025,.025,60,true),1);
});
test('Simulation time tracks elapsed time at variable refresh rates, including missed callbacks',()=>{
  for(const hz of [60,120]){
    let last=0,ticks=0,acc=0,now=0;
    for(const refresh of [30,59.94,60,60.1,75,90,120,144,165]){
      for(let i=0;i<refresh*30;i++){
        now+=(i%211===0?2:1)*1000/refresh;
        const stamp=Math.round(now*10)/10;
        const elapsed=(stamp-last)/1000;last=stamp;acc+=elapsed;
        const n=stepsDue(acc,elapsed,hz);
        assert.ok(Number.isInteger(n)&&n>=0);
        ticks+=n;acc-=n/hz;
        const lag=stamp-ticks*1000/hz;
        assert.ok(lag>=-.851&&lag<1000/hz+.851,refresh+' Hz '+lag+' ms');
      }
    }
    assert.equal(stepsDue(acc,0,hz),0);
    assert.ok(Math.abs(ticks-hz*now/1000)<1.11);
  }
});

test('Le schede inattive lasciano intatto il salvataggio più recente',t=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const records=new Map();
  let writes=0,full=false;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>records.get(key)??null,
    setItem(key,value){if(full)throw Error('quota');writes++;records.set(key,value);},
    removeItem(key){writes++;records.delete(key);}
  }});
  t.after(()=>{
    if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  });
  const a=progressSlot('partita'),b=progressSlot('partita');
  assert.equal(a.state(),'current');
  assert.equal(a.value,null);assert.equal(b.value,null);
  assert.ok(a.write('primo'));assert.ok(a.write('primo'));assert.equal(writes,1);
  assert.equal(b.write(null),false);assert.equal(b.write('secondo'),false);
  b.refresh();assert.equal(b.value,'primo');assert.ok(b.write('secondo'));
  assert.equal(a.state(),'conflict');
  assert.ok(!a.current());assert.equal(a.write(null),false);
  assert.equal(records.get('partita'),'secondo');
  full=true;assert.ok(!b.write('terzo'));assert.equal(b.value,'secondo');
  full=false;assert.ok(b.write(null));assert.equal(records.size,0);
  assert.equal(progressSlot(false).write('invito'),false);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('bloccato');}});
  assert.equal(progressSlot('partita').state(),'unavailable');
  assert.equal(progressSlot('partita').write(null),false);
});

function narration(){
  const queue=new Map(),delays=[];
  let current=0,speaking=false,steps=0;
  const wait=captionWait(()=>speaking,()=>steps++,{
    setTimeout(fn,ms){delays.push(ms);queue.set(current,fn);return current++;},
    clearTimeout(id){queue.delete(id);}
  });
  return {wait,delays,get steps(){return steps;},speak(value){speaking=value;},tick(){
    assert.equal(queue.size,1);
    const [[id,fn]]=queue;
    queue.delete(id);fn();
  }};
}

test('Guide · una scena ferma si risveglia una sola volta dopo il tempo di lettura',()=>{
  const t=narration();
  t.wait.start(1500);t.wait.start(250);
  assert.equal(t.wait.pending,true);
  assert.equal(t.steps,0);
  assert.deepEqual(t.delays,[1500]);
  t.tick();
  assert.equal(t.steps,1);
  assert.equal(t.wait.pending,false);
});

test('Guide · la voce può finire dopo le immagini, anche se il primo timer vale zero',()=>{
  const t=narration();
  t.speak(true);t.wait.start(-10);t.tick();t.tick();
  assert.equal(t.steps,0);
  assert.deepEqual(t.delays,[0,120,120]);
  t.speak(false);t.tick();
  assert.equal(t.steps,1);
  assert.equal(t.wait.pending,false);
});

test('Guide · rivedere, uscire o cambiare scheda annulla sia la lettura sia il controllo della voce',()=>{
  const t=narration();
  t.wait.start(600);t.wait.cancel();
  assert.equal(t.wait.pending,false);
  t.speak(true);t.wait.start(600);t.tick();t.wait.cancel();t.wait.cancel();
  assert.equal(t.wait.pending,false);
  t.speak(false);t.wait.start(300);t.tick();
  assert.equal(t.steps,1);
});

test('Prima mossa · salvataggio differito, gesti ravvicinati riuniti e annullamento anche senza API idle',()=>{
  for(const idle of [true,false]){
    let moves=0,job,queued=0;
    const writes=[];
    const queue=(fn,options)=>{
      queued++;
      assert.equal(idle?options.timeout:options,idle?90:120);
      job=fn;return 0;
    };
    const host=idle?{requestIdleCallback:queue}:{setTimeout:queue,clearTimeout(){}};
    const save=idleSave(()=>writes.push(moves),host);
    assert.equal(queued,0);
    for(let i=0;i<30;i++){moves++;save.move(i/120);}
    assert.deepEqual(writes,[]);
    assert.equal(queued,1);
    const late=job;
    save.reset();moves=1;save.move(0);
    late();
    assert.deepEqual(writes,[]);
    moves++;save.move(.1);job();
    assert.deepEqual(writes,[2]);
    assert.equal(queued,2);
  }
});

test('Salvataggio · dopo una serie di mosse basta una pausa breve senza un timer per tocco',()=>{
  let t=0,job;
  const writes=[];
  const save=idleSave(()=>writes.push(t),{requestIdleCallback(fn){assert(!job);job=fn;return 1;}});
  function flush(){if(job){job();job=null;}}
  save.move(0);flush();
  for(t=1;t<=16;t++){
    if(t===3||t===4)save.move(t-.1);
    if(t===8)save.move(t-1);
    save.tick(t);flush();
  }
  assert.deepEqual(writes,[0,2,5,8,16]);
});

test('Salvataggio · a 60 gesti al secondo una sola scrittura in più in mezz’ora e in una gara',()=>{
  for(const [seconds,period,expected] of [[1800,8,226],[90,2,45]]){
    let job,count=0;
    const save=idleSave(()=>count++,{requestIdleCallback(fn){assert(!job);job=fn;return 1;}});
    for(let tick=0;tick<seconds*60;tick++){
      save.move(tick/60);
      if(tick>0&&tick%60===0)save.tick(tick/60,period);
      if(job){job();job=null;}
    }
    assert.equal(count,expected);
  }
});

test('Prima mossa fra due secondi interi · la torre conserva il controllo al secondo 2',()=>{
  let job,count=0;
  const save=idleSave(()=>count++,{requestIdleCallback(fn){job=fn;return 0;}});
  save.move(.6);job();job=null;
  save.tick(1,2);assert.equal(job,null);
  save.tick(2,2);job();job=null;
  assert.equal(count,2);
});
