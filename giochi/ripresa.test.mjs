import test from 'node:test';
import assert from 'node:assert/strict';
import './circuito.js';
import {localJournal,maxLocalMoves,maxLocalTicks,heldStick} from './fluidita.js';
import {recoverRun,villageReturn,finalImpact} from './sala.js';
import {playback} from './traccia.js?v=4';
import * as ponteggi from './ponteggi.js';
import * as borghi from './borghi.js';
import * as tetti from './tetti.js';
import * as vortice from './vortice.js';
import * as prismi from './prismi.js';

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

test('Ripresa · il rilascio del joystick resta nel salvataggio, senza interrompere il gesto in corso',()=>{
  let raw;
  const save=localJournal({write(next){raw=next;return true;}});
  const events=[[0,0,0],[4,-42.5,77]];
  for(const tick of [6,8]){
    assert.equal(save(73,tick,events,9,1,true),'saved');
    assert.equal(raw,JSON.stringify({seed:73,tick,events:[...events,[tick,0,0]],score:9,extra:1}));
    assert.equal(events.length,2);
    assert.ok(heldStick(events));
  }
  events.push([10,32,55],[12,0,0]);
  assert.ok(!heldStick(events));
  assert.equal(save(73,13,events,10,0,true),'saved');
  assert.equal(raw,JSON.stringify({seed:73,tick:13,events,score:10}));
});

test('Ripresa · al limite di tempo o comandi non cancella la partita precedente',()=>{
  let raw;
  const save=localJournal({write(next){raw=next;return true;}});
  const events=Array.from({length:maxLocalMoves},(_,i)=>[i,90,0]);
  assert.equal(save(73,maxLocalTicks,events,900),'saved');
  const before=raw;
  assert.equal(before,JSON.stringify({seed:73,tick:maxLocalTicks,events,score:900}));
  assert.equal(save(73,maxLocalTicks,events,900,0,true),'limit');
  assert.equal(save(73,maxLocalTicks+1,events,900),'limit');
  events.push([maxLocalTicks,270,0]);
  assert.equal(save(73,maxLocalTicks,events,901),'limit');
  assert.equal(save(73,maxLocalTicks,null,901),'limit');
  assert.equal(raw,before);
});

test('Ripresa · distingue il conflitto dalla memoria piena e ritenta senza duplicare mosse',()=>{
  let state='conflict',raw;
  const save=localJournal({state:()=>state,write(next){
    if(state!=='ok')return false;
    raw=next;return true;
  }});
  const events=[[0,90,0]];
  assert.equal(save(73,1,events,1),'conflict');
  state='current';
  assert.equal(save(73,2,events,1),'unavailable');
  events.push([11,270,0]);
  state='ok';
  assert.equal(save(73,12,events,2),'saved');
  assert.deepEqual(JSON.parse(raw).events,events);
});

test('Ripresa · dopo 30 minuti ricostruisce oltre 12.000 gesti e lo stesso punteggio',async()=>{
  const events=[];
  const base=playback(ponteggi,'ponteggi',73,events);
  base.s.reduced=true;
  let data;
  const save=localJournal({write(next){data=next;return true;}});
  for(let i=0;i<12200;i++){
    const tick=i*9;
    base.play(tick);
    if(i&&i%2000===0)assert.equal(save(73,tick,events,base.s.score),'saved');
    events.push([tick,base.s.pieces[0]===1?90:270,0]);
  }
  base.play(109800);
  assert.ok(!base.s.over);
  assert.equal(save(73,base.tick,events,base.s.score),'saved');
  const snapshot=JSON.parse(data);
  const run=await restore(ponteggi,'ponteggi',snapshot.events,snapshot.tick);
  assert.equal(run.index,12200);
  assert.equal(run.tick,109800);
  assert.equal(run.s.score,base.s.score);
});

test('Borgo · la stessa scheda restituisce il campo una sola volta e solo alla casa corretta',()=>{
  const cache=villageReturn(),board={score:14,over:''};
  const key='mondo.arcade.borghi.27.continue2',samples=[10,14];
  cache.leave(key,'log',board,samples);
  assert.equal(cache.take('mondo.arcade.borghi.12.continue2','log'),undefined);
  const recent=cache.take(key,'log');
  assert.equal(recent.board,board);
  assert.equal(recent.samples,samples);
  assert.equal(cache.take(key,'log'),undefined);
  cache.leave(key,'log',board,samples);
  assert.equal(villageReturn().take(key,'log'),undefined);
  cache.forget(key);
  assert.equal(cache.take(key,'log'),undefined);
});

test('Borgo · una sola mossa diversa invalida la ripresa rapida anche a parità di punteggio',()=>{
  const cache=villageReturn(),key='borghi.27',board={score:1,over:''};
  const log=x=>JSON.stringify({seed:1,tick:60,score:1,events:[[0,x,270]]});
  cache.leave(key,log(112),board,[]);
  assert.equal(cache.take(key,log(113)),undefined);
  assert.equal(cache.take(key,log(112)),undefined);
  cache.leave(key,log(112),board,[]);
  cache.leave('borghi.95',log(100),board,[]);
  assert.equal(cache.take(key,log(112)),undefined);
  assert.equal(cache.take('borghi.95',log(100)).board,board);
  cache.leave(key,log(100),{...board,over:'Fine'},[]);
  assert.equal(cache.take(key,log(100)),undefined);
});

test('Borgo · dopo il rientro la fisica e le nuove fusioni coincidono con la simulazione completa',()=>{
  const cache=villageReturn(),events=Array.from({length:42},(_,i)=>[i*48,50+(i*91)%253,310]);
  const all=playback(borghi,'borghi',73,events);
  all.s.reduced=true;
  const partial=playback(borghi,'borghi',73,events.slice(0,21));
  partial.s.reduced=true;
  partial.play(1007);
  cache.leave('borghi.12','saved',partial.s,[]);
  const {board}=cache.take('borghi.12','saved');
  const rest=events.slice(21);
  for(let t=1008;t<=1980&&!board.over;t++){
    board.time+=1/60;
    borghi.update(board,1/60);
    if(!board.over&&t===rest[0]?.[0])borghi.act(board,rest.shift()[1]);
  }
  all.play(1980);
  assert.equal(board.drops,42);
  const {rng:random,...live}=board,{rng:reference,...full}=all.s;
  assert.deepEqual(live,full);
  assert.equal(random(),reference());
});

for(const [id,game,moves] of [
  ['tetti',tetti,[[0,0,0]]],
  ['prismi',prismi,[[0,180,271]]],
  ['prismi',{...prismi,create:prismi.tandem},[[0,180,271]]],
  ['vortice',{...vortice,create:vortice.districts},[[0,30,0],[32,0,0]]]
]){
  test(id+' · il punteggio è definitivo solo dopo l’ultimo impatto ('+game.create.name+')',()=>{
    const run=playback(game,id,73,moves);
    const s=run.s;
    s.reduced=true;
    let lastScore,impactAt,spared=false;
    for(let i=1;i<=2000&&!s.over;i++){
      run.play(i);
      if(id==='prismi'&&s.crash&&s.lights){
        assert.equal(finalImpact(s),false);
        spared=true;
      }
      if(finalImpact(s)&&impactAt===undefined){
        impactAt=i;
        lastScore=s.score;
      }
      if(impactAt!==undefined){
        assert.equal(finalImpact(s),!s.over);
        assert.equal(s.score,lastScore);
      }
    }
    assert.ok(impactAt>0&&impactAt<run.tick);
    assert.ok(s.over&&lastScore>0);
    if(id==='prismi')assert.ok(spared);
    assert.equal(finalImpact(s),false);
  });
}
