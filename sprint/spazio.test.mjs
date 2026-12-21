import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh} from './spazio.js';
import {street} from './strada.js';
import {monument,token} from './musica.js';
import {props} from './pezzi.js';
import {Athlete} from './atleta.js';
import {cities} from './citta.js';

test('La diagonale delle facce conserva ordine e colori dei triangoli',()=>{
  const m=new Mesh();
  const corners=[[0,0,0],[0,2,0],[1,2,0],[1,0,0]];
  m.quad('#ff0000',...corners);
  m.triangle('#0000ff',corners[1],corners[2],corners[3]);
  assert.deepEqual(m.indices,[0,1,2,0,2,3,4,5,6]);
  const vertices=m.indices.map(i=>m.data.slice(i*6,i*6+6));
  assert.deepEqual(vertices.slice(0,6),[0,1,2,0,2,3].map(i=>[...corners[i],1,0,0]));
  assert.deepEqual(vertices.slice(6),corners.slice(1).map(p=>[...p,0,0,1]));
});

test('Ogni modello usa indici WebGL a 16 bit e i dati complessivi risparmiano almeno il 20%',()=>{
  let indexed=0,expanded=0;
  const stage={add(m){
    assert.equal(m.data.length%6,0);
    assert.ok(m.indices.length>0&&m.indices.length%3===0);
    const count=m.data.length/6;
    assert.ok(count<=65535);
    assert.ok(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<count));
    indexed+=m.data.length*4+m.indices.length*2;
    expanded+=m.indices.length*24;
    return m;
  }};
  new Athlete(stage);
  props(stage,false);props(stage,true);stage.add(token());
  for(const i of cities.keys()){
    stage.add(monument(i));
    for(let n=0;n<8;n++)stage.add(street(i,n%4,n>=4));
  }
  assert.ok(indexed<expanded*.8);
});
