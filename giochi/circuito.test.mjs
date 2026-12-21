import test from 'node:test';
import assert from 'node:assert/strict';
import './circuito.js';
import {board} from './coppe.js';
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
  Circuito.finish(27,'sprint',seed,900);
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
