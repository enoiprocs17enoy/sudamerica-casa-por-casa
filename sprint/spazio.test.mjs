import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,beginPoses} from './spazio.js';
import {street} from './strada.js';
import {monument,token} from './musica.js';
import {props,finishLine} from './pezzi.js';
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
  new Athlete(stage);new Athlete(stage,true);stage.add(finishLine());stage.add(finishLine(true));
  props(stage,false);props(stage,true);stage.add(token());
  for(const i of cities.keys()){
    stage.add(monument(i));
    for(let n=0;n<8;n++)stage.add(street(i,n%4,n>=4));
  }
  assert.ok(indexed<expanded*.8);
});

test('Il modello leggero riduce i triangoli di almeno un quinto a parità di gesti',()=>{
  function sample(light){
    const poses=[];
    let triangles=0;
    const athlete=new Athlete({
      add(mesh){return mesh;},
      draw(mesh,matrix){
        triangles+=mesh.indices.length/3;
        assert.ok(matrix.every(Number.isFinite));
        poses.push([...matrix]);
      }
    },light);
    for(let i=0;i<60;i++){
      beginPoses();
      const f=i/60;
      athlete.draw({distance:i/6,motion:1,stride:f*10,x:f,lean:Math.sin(f*5),
        height:i<30?Math.sin(f*2*Math.PI):0,slide:i>=30?Math.sin((f-.5)*2*Math.PI):0},f);
    }
    return {poses,triangles};
  }
  const full=sample(false),light=sample(true);
  assert.deepEqual(light.poses,full.poses);
  assert.ok(light.triangles<full.triangles*.8);
});

test('Il traguardo lascia libere tutte e tre le corsie',()=>{
  const mesh=finishLine();
  assert.ok(mesh.indices.length/3<200);
  let left=false,right=false,road=false;
  for(let i=0;i<mesh.data.length;i+=6){
    const x=mesh.data[i],y=mesh.data[i+1];
    if(y<.04){road=true;continue;}
    assert.ok(Math.abs(x)>2.25);
    if(y>3){if(x<0)left=true;else right=true;}
  }
  assert.ok(left&&right&&road);
  const strip=finishLine(true);
  for(let i=0;i<strip.data.length;i+=6)assert.ok(Math.abs(strip.data[i])<.69);
  assert.ok(strip.indices.length/3<=10);
});
