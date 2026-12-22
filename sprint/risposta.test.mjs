import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,speedForLeg} from './corsa.js';
import {pitchFor} from './musica.js';

function notes(city,prev,course='risposta',leg=0){
  const r=new Run(false,()=>.18,course,city);
  r.items=[];r.bridges=[];r.songs=[];r.lastMove='turn';
  r.addMusic(leg*LEG+62,prev);
  return r.songs[0];
}

test('Sprint · le due tappe di ogni Paese hanno ingressi uguali e svolte diverse',()=>{
  for(let city=0;city<12;city++)for(const prev of [-1,0,1]){
    const first=notes(city,prev),second=notes(city+12,prev);
    const old=notes(city+12,prev,'rilancio');
    assert.deepEqual(old.lanes,first.lanes);
    assert.deepEqual(old.at,first.at);
    assert.deepEqual(first.drum,second.drum);
    assert.equal(first.lanes[0],second.lanes[0]);
    assert.notDeepEqual(first.lanes,second.lanes);
    assert.notEqual(first.at[1],second.at[1]);
    assert.equal(first.at[0],second.at[0]);
    assert.equal(first.at[2],second.at[2]);
    for(const song of [first,second]){
      const path=[prev,...song.lanes];
      for(let j=1;j<path.length;j++)assert.equal(Math.abs(path[j]-path[j-1]),1);
    }
  }
});

test('Sprint · il ritornello segue la città in cui si corre anche dopo il giro del mondo',()=>{
  for(const start of [0,5,11,12,17,23])for(const leg of [1,11,12,22,23,24,25,48,97]){
    const city=(start+leg)%24;
    for(const prev of [-1,0,1]){
      const song=notes(start,prev,'risposta',leg);
      assert.equal(song.city,city);
      assert.deepEqual(song.lanes,notes(city,prev).lanes);
      assert.equal(song.chord,prev?-song.lanes[1]:undefined);
      const short=Math.min(song.at[1]-song.at[0],song.at[2]-song.at[1]);
      assert.ok(short/speedForLeg(leg)>.4);
    }
  }
});

test('Sprint · la seconda città risponde con le note della prima in ordine inverso',()=>{
  const tunes=new Set();
  for(let city=0;city<12;city++){
    const melody=(c,course)=>[0,1,2].map(n=>pitchFor(c,n,course));
    const a=melody(city,'risposta'),b=melody(city+12,'risposta');
    assert.deepEqual(a,melody(city,'rilancio'));
    assert.deepEqual(b,a.slice().reverse());
    assert.deepEqual(melody(city+12,'rilancio'),melody(city+12));
    tunes.add(a.join());tunes.add(b.join());
  }
  assert.equal(tunes.size,24);
});
