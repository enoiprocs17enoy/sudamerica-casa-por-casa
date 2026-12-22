import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,beginPoses,Stage,vertices as encodeVertices} from './spazio.js';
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

test('Un vertice occupa sedici byte e i colori di base restano esatti anche alle estremità',()=>{
  const data=[];
  for(let n=0;n<256;n++)data.push(n/1000,-.00001,n-.8,n/255,(255-n)/255,.2);
  const bytes=encodeVertices(data);
  assert.equal(bytes.byteLength,256*16);
  for(let n=0;n<256;n++){
    assert.deepEqual([...bytes.slice(n*16+12,n*16+16)],[n,255-n,51,0]);
  }
});

test('Le coordinate rimangono identiche e i riflessi non vengono tagliati in nessuna città',()=>{
  let original=0,compact=0,bright=0;
  const stage={add(m){
    const bytes=encodeVertices(m.data),positions=new Float32Array(bytes.buffer);
    original+=m.data.length*4+m.indices.length*2;
    compact+=bytes.byteLength+m.indices.length*2;
    for(let i=0,k=0;i<m.data.length;i+=6,k+=16){
      const range=1+bytes[k+15]/255;
      if(range===2)bright++;
      for(let j=0;j<3;j++){
        assert.equal(positions[k/4+j],Math.fround(m.data[i+j]));
        const expected=m.data[i+j+3],actual=range*bytes[k+12+j]/255;
        assert.ok(expected>=0&&expected<=2);
        assert.ok(Math.abs(expected-actual)<=range/510+1e-10);
      }
    }
    return m;
  }};
  for(const city of cities.keys()){
    stage.add(monument(city));
    for(let n=0;n<8;n++)stage.add(street(city,n%4,n>=4));
  }
  for(const light of [false,true]){
    props(stage,light);
    for(let i=0;i<4;i++)new Athlete(stage,light,i);
  }
  assert.ok(bright>0&&compact<original*.72);
});

test('la strada parziale usa gli stessi buffer e converte gli indici in offset di byte',()=>{
  const calls=[];
  const gl={TRIANGLES:4,UNSIGNED_SHORT:5123,
    uniformMatrix4fv(){},drawElements(...args){calls.push(args);}};
  const s=Object.assign(Object.create(Stage.prototype),{
    gl,shapes:new Set(),upload(){},bind(){this.binds++;},binds:0
  });
  const streetMesh=street(0,0,false);
  const shape=s.add(streetMesh),end=shape.indices.length;
  assert.deepEqual(shape.cuts,streetMesh.cuts);
  const {rightHouse:road,ground:left}=shape.cuts;
  s.draw(shape,[],0,road);
  s.draw(shape,[],left);
  s.draw(shape,[]);
  assert.equal(s.binds,1);
  assert.deepEqual(calls,[[4,road,5123,0],[4,end-left,5123,left*2],[4,end,5123,0]]);
});

test('Il formato WebGL compatto usa i colori normalizzati anche senza VAO',()=>{
  const calls=[];
  const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,FLOAT:3,UNSIGNED_BYTE:4,
    bindBuffer(){},vertexAttribPointer(...args){calls.push(args);}};
  const s=Object.assign(Object.create(Stage.prototype),{gl,position:5,color:6});
  s.bind({});
  assert.deepEqual(calls,[[5,3,gl.FLOAT,false,16,0],[6,4,gl.UNSIGNED_BYTE,true,16,12]]);
});
