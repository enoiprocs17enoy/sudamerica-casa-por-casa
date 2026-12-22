import test from 'node:test';
import assert from 'node:assert/strict';
import './circuito.js';
import {board,scoreResponse} from './coppe.js';
import {gesture,playback,verify} from './traccia.js?v=2';
import * as ponteggi from './ponteggi.js';
import * as attico from './attico.js';
import * as tetti from './tetti.js';
import * as prismi from './prismi.js';
import * as passi from './passi.js';
const games={ponteggi,attico,tetti,prismi,passi};
test('UTC challenge lasts a day and visits all five competitive arcades',()=>{
  const now=Date.parse('2026-03-29T23:59:59.999Z');
  assert.equal(Circuito.day(now)+1,Circuito.day(now+1));
  assert.equal(new Set([0,1,2,3,4].map(d=>Circuito.current(d).id)).size,5);
});
for(let d=20000;d<20005;d++){
  const {id,seed}=Circuito.current(d),game=games[id];
  test(id+' · replay independently confirms the score and rejects altered or outdated submissions',()=>{
    const events=id==='ponteggi'?[[0,90,0],[12,270,0],[24,90,0],[36,270,0]]:
      id==='attico'?[[33,0,0],[45,0,0]]:
      id==='prismi'?[[0,180,271],[29,180,271],[72,180,271],[114,180,271]]:
      [gesture(id,0,180,330)];
    const b=playback(game,id,seed,events);
    const end=b.play(Circuito.ticks),score=b.s.score;
    const r={id,seed,events,end,score};
    assert.ok(score>0);
    assert.ok(verify(game,r,d));
    assert.ok(!verify(game,r,d+1));
    assert.ok(!verify(game,{...r,end:end-1},d));
    assert.ok(!verify(game,{...r,score:score+1},d));
    assert.ok(!verify(game,{...r,events:[...events,[end+1,60,0]]},d));
    assert.ok(!verify(game,{...r,events:[[0,Infinity,0]]},d));
  });
}
test('Only competitive results complete missions. Repeat games give no duplicate mission stars.',()=>{
  const store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const {id,seed}=Circuito.current();
  Circuito.finish(27,'vortice',seed,900);
  Circuito.finish(27,'solo',seed,20);
  Circuito.finish(27,id,seed,0);
  assert.equal(Circuito.progress(27).stars,0);
  for(let i=0;i<8;i++)Circuito.finish(27,id,seed,10);
  assert.equal(Circuito.progress(27).stars,3);
  assert.equal(Circuito.progress(27).run,1);
  assert.equal(Circuito.progress(27,Circuito.day()+2).run,0);
  assert.equal(Circuito.progress(12).stars,0);
  Circuito.wear(27,3);assert.equal(Circuito.progress(27).skin,0);
  Circuito.wear(27,1);assert.equal(Circuito.progress(27).skin,1);
  delete globalThis.localStorage;
});
test('National league takes an average including inactive cities',()=>{
  const roster=[{number:27,city:'Bologna',code:'IT'},{number:53,city:'Torino',code:'IT'},{number:12,city:'Kyoto',code:'JP'}];
  const rows=[{team_id:27,weekly:3,monthly:24},{team_id:12,weekly:2,monthly:15}];
  assert.deepEqual(board(roster,rows,'monthly'),[{name:'Giappone',points:15},{name:'Italia',points:12}]);
  assert.equal(board(roster,rows,'weekly')[0].name,'Bologna');
});

import {weeklyRival,division} from './coppe.js';
test('All teams meet once in five weeks and face the same opponent until Monday',()=>{
  const teams=Circuito.teams;
  for(const id of teams){
    const opponents=new Set();
    for(let i=0;i<teams.length-1;i++){
      const monday=19723+7*i;
      const rival=weeklyRival(teams,id,monday);
      assert.notEqual(id,rival);
      assert.equal(weeklyRival(teams,rival,monday+6),id);
      opponents.add(rival);
    }
    assert.equal(opponents.size,teams.length-1);
  }
});
test('Every division begins at the published season score',()=>{
  assert.deepEqual([0,699,700,1400,2800,4199,4200,8400].map(division),[0,0,1,2,3,3,4,4]);
});
test('Solo il miglior invio richiesto per casa sopravvive e scade al cambio di giorno UTC',()=>{
  const store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  try{
    const d=20002,{id,seed}=Circuito.current(d);
    const r={id,seed,score:42,events:[[0,90,0]],end:20,revision:2};
    assert.equal(Circuito.pending(27,d),null);
    assert.ok(Circuito.reserve(27,{...r,code:'private',votes:[1,2]},d));
    assert.deepEqual(Circuito.pending(27,d),r);
    assert.equal(Circuito.pending(12,d),null);
    assert.ok(Circuito.reserve(27,{...r,score:99},d));
    assert.ok(Circuito.reserve(27,r,d));
    assert.equal(Circuito.clearPending(27,r,d),false);
    assert.equal(Circuito.pending(27,d).score,99);
    assert.ok(Circuito.reserve(12,r,d));
    assert.ok(Circuito.clearPending(12,r,d));
    assert.equal(Circuito.pending(27,d+1),null);
    assert.equal(store.size,0);
    for(const bad of [{id:'guest'},{id:'vortice'},{score:0},{seed:0},{events:[[0,'privato',0]]},{end:5401},{events:Array(2702).fill([0,0,0])}]){
      assert.equal(Circuito.reserve(27,{...r,...bad},d),false);
    }
    assert.equal(Circuito.reserve(28,r,d),false);
    assert.equal(store.size,0);
    localStorage.setItem=()=>{throw Error('quota')};
    assert.equal(Circuito.reserve(27,r,d),false);
  }finally{delete globalThis.localStorage;}
});
test('Un risultato rimosso o sostituito a parità di punti non autorizza il vecchio invio',()=>{
  const store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  try{
    const d=20807,{id,seed}=Circuito.current(d);
    const original={id,seed,score:1,events:[[0,90,0],[12,90,0]],end:12,revision:2};
    assert.ok(Circuito.reserve(27,original,d));
    assert.ok(Circuito.matchesPending(27,original,d));
    assert.ok(!Circuito.matchesPending(84,original,d));
    assert.ok(Circuito.clearPending(27,original,d));
    assert.ok(!Circuito.matchesPending(27,original,d));
    for(const next of [{...original,end:13},{...original,events:[[0,90,0],[12,270,0]]}]){
      assert.ok(Circuito.reserve(27,next,d));
      assert.ok(!Circuito.matchesPending(27,original,d));
      assert.ok(!Circuito.clearPending(27,original,d));
      assert.deepEqual(Circuito.pending(27,d),next);
      assert.ok(Circuito.clearPending(27,next,d));
    }
  }finally{delete globalThis.localStorage;}
});

test('La conferma della Coppa richiede il punteggio atteso e il record della stessa squadra',()=>{
  const race={id:'ponteggi',score:1};
  const ok=(scores,value=4)=>scoreResponse({scores,value},Circuito.teams,27,race);
  const own={team_id:27,today_best:4};
  assert.ok(ok([own]));
  assert.ok(ok([{...own,today_best:300}]));
  assert.ok(!ok([],4));
  assert.ok(!ok([{...own,team_id:12}]));
  assert.ok(!ok([{...own,today_best:3}]));
  assert.ok(!ok([own],90));
  assert.ok(!ok([own,own]));
  assert.ok(!ok([{...own,tier:5}]));
  assert.ok(!ok([{...own,season:'non valido'}]));
  assert.ok(!ok([{...own,weekly:2101}]));
  assert.ok(scoreResponse({scores:[]},Circuito.teams));
});

function localRace(t,d){
  const store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  t.after(()=>{delete globalThis.localStorage;});
  let today=d;
  t.mock.method(Date,'now',()=>today*86400000+1);
  return {store,tomorrow:()=>today++};
}
for(let day=20000;day<20005;day++){
  const {id,seed}=Circuito.current(day),game=games[id];
  test(id+' · la ripresa della Coppa conserva tempo e gesti fino al controllo del risultato',t=>{
    localRace(t,day);
    const events=id==='ponteggi'?[[0,90,0],[12,270,0],[24,90,0],[36,270,0]]:
      id==='attico'?[[33,0,0],[45,0,0]]:
      id==='prismi'?[[0,180,271],[29,180,271],[72,180,271],[114,180,271]]:
      [gesture(id,0,180,330)];
    const original=playback(game,id,seed,events);
    const end=original.play(8);
    assert.equal(end,8);
    const data={id,seed,events:events.slice(0,original.index),end,score:original.s.score,revision:2};
    assert.ok(Circuito.session(27).save({...data,votes:[1,2],code:'private',token:'private'}));
    const slot=Circuito.session(27),saved=slot.saved;
    assert.deepEqual(saved,data);
    const resumed=playback(game,id,seed,saved.events);
    resumed.s.reduced=true;
    assert.equal(resumed.play(saved.end),saved.end);
    assert.equal(resumed.s.score,saved.score);
    saved.events.push(...events.slice(resumed.index));
    const final=original.play(Circuito.ticks);
    assert.equal(resumed.play(Circuito.ticks),final);
    assert.equal(resumed.s.score,original.s.score);
    assert.ok(verify(game,{...saved,score:resumed.s.score,end:final},day));
    assert.ok(slot.clear());assert.equal(Circuito.session(27).saved,null);
  });
}
test('La ripresa è isolata per casa demo, scheda, giorno UTC e coda di invio',t=>{
  const {store,tomorrow}=localRace(t,20805);
  const a=Circuito.session(27),b=Circuito.session(27);
  const run={...Circuito.current(),events:[[0,0,-60]],end:120,score:3,revision:2};
  assert.equal(Circuito.session('27'),null);
  assert.equal(Circuito.session(999),null);
  assert.ok(Circuito.reserve(27,run));
  const pending=Circuito.pending(27);
  assert.ok(a.save(run));assert.ok(!b.current());assert.ok(!b.save(run));
  assert.equal(Circuito.session(12).saved,null);
  const c=Circuito.session(27);
  assert.ok(a.save({...run,end:240}));
  assert.ok(!c.clear());assert.ok(!c.save({...run,end:360}));
  assert.equal(Circuito.session(27).saved.end,240);
  assert.deepEqual(Circuito.pending(27),pending);
  tomorrow();
  assert.ok(!a.current());assert.ok(!a.save(run));
  assert.equal(Circuito.session(27,20805),null);
  assert.equal(Circuito.session(27).saved,null);
  assert.equal(store.size,1);
});
test('Nessuna ripresa con movimenti alterati, scadenze errate o memoria bloccata',t=>{
  const {store}=localRace(t,20809),slot=Circuito.session(27);
  const run={...Circuito.current(),events:[[0,28.25,10]],end:33,score:2,revision:2};
  for(const bad of [{seed:0},{id:'guest'},{revision:1},{score:1.5},{score:-1},{end:5400},{end:-1},
      {events:[]},{events:[[0,3.55,0]]},{events:[[0,120,NaN]]},{events:[[0,15,12],[1,15,12]]},
      {events:[[0,15,12],[34,15,12]]},{events:[[2,1,1]]},{events:[[0,393,12]]},{events:Array(2701).fill([0,5,5])}]){
    assert.equal(slot.save({...run,...bad}),false);
  }
  assert.equal(store.size,0);
  assert.ok(slot.save(run));const key=[...store.keys()][0];
  for(const data of ['bad JSON','x'.repeat(65537),JSON.stringify({...run,events:[[0,1,2,3]]})]){
    store.set(key,data);assert.equal(Circuito.session(27).saved,null);assert.equal(store.size,0);
  }
  localStorage.getItem=localStorage.setItem=()=>{throw Error('quota');};
  assert.equal(Circuito.session(27).save(run),false);
});
