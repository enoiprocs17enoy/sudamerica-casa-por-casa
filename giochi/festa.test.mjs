import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {scene,reward,seeded} from './arte.js?v=6';
import {places} from './premi.js';
import {Run} from '../sprint/corsa.js';
import {cities} from '../sprint/citta.js';

const window={};
runInNewContext(readFileSync(new URL('./festa.js',import.meta.url),'utf8'),{
  window,matchMedia:()=>({matches:false}),document:{addEventListener(){}},navigator:{}
});
const play=window.MundoPlay;
test('challenge links reproduce the initial state and reject extra data',()=>{
  for(const id of ['passi','attico','prismi','ponteggi','tetti','borghi','vortice','guest','sprint','solo']){
    const extra=id==='solo'?8:id==='sprint'?cities.length-1:0;
    for(const seed of [0,123,0xffffffff]){
      const path=play.link(id,seed,extra,id==='solo');
      assert.deepEqual({...play.invite(path)},{id,seed,extra,sweets:id==='solo'});
      assert.equal(play.invite(path+'-DEMO-4821'),undefined);
    }
  }
  for(const args of [['solo',0,4],['solo',0,16,true],['sprint',1,cities.length],
    ['guest',0,0,true],['passi',0,3],['dev',1]]){
    assert.equal(play.invite(play.link(...args)),undefined);
  }
});
test('Mundo Sprint uses the same obstacles and stars over several cities',()=>{
  function items(seed){
    const run=new Run(false,play.random(seed));
    run.distance=1570;
    run.fill();
    return run.items;
  }
  const link=play.link('sprint',77,5);
  assert.deepEqual(items(play.invite(link).seed),items(77));
  assert.notDeepEqual(items(77),items(78));
});
test('only rapid consecutive rewards multiply and a long gap breaks the sequence',()=>{
  const s=scene({comboWindow:.75},seeded(77));
  for(let n=0;n<8;n++){s.time+=.45;reward(s,1);}
  assert.equal(s.score,14);
  assert.equal(s.multiplier,3);
  s.time+=1;reward(s,1);
  assert.equal(s.score,15);
  assert.equal(s.multiplier,1);
  assert.equal(s.bestMultiplier,3);
  const practice=scene({},seeded(77));
  for(let n=0;n<8;n++)reward(practice,1);
  assert.equal(practice.score,8);
});
test('standings count only the selected period and known demo teams',()=>{
  const teams=[{number:27,city:'Bologna',code:'IT'},{number:53,city:'Torino',code:'IT'},{number:12,city:'Kyoto',code:'JP'}];
  const rows=[[27,1,7],[53,1,2],[12,1,9],[12,7,30],[53,0,80],[77,0,90]]
    .map(([team_id,period_id,best_score])=>({team_id,period_id,best_score}));
  assert.deepEqual(places(teams,rows,1,false),[['Kyoto',9],['Bologna',7],['Torino',2]]);
  assert.deepEqual(places(teams,rows,1,true),[['Italia',9],['Giappone',9]]);
  assert.deepEqual(places(teams,rows,7,true),[['Giappone',30],['Italia',0]]);
  assert.deepEqual(places(teams,rows,0,true),[['Italia',80],['Giappone',0]]);
});
