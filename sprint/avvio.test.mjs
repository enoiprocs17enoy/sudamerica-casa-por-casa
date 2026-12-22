import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from './disegno.js';
import {Mesh,tone} from './spazio.js';
import {LEG} from './corsa.js';

// Exercise the real model cache without a browser or graphics driver.
function preview(){
  const scene=Object.create(Scene.prototype);
  const loaded=new Set();
  let resources=0;
  Object.assign(scene,{
    visibleCity:13,cache:new Map(),quality:.83,particles:[],
    stage:{
      add(){const key={};loaded.add(key);resources++;return key;},
      drop(key){assert.ok(loaded.delete(key));}
    },
    backdrop(i,music){
      const d=this.district(i),key=music&&i===0?'paris':'sky';
      if(!d[key]){d[key]={};resources++;}
      return d[key];
    }
  });
  const city=scene.district(scene.visibleCity);
  const home=scene.block(scene.visibleCity,0);
  return {scene,loaded,step(record){
    const from=resources;
    scene.prepareResume(record);
    assert.ok(resources-from<=1,'al massimo una risorsa nuova per passaggio');
    assert.ok(scene.cache.size<=3);
    assert.equal(scene.cache.get(scene.visibleCity),city);
    assert.ok(loaded.has(home));
    return resources-from;
  }};
}

test('Ripresa vicino al cambio di città. L’anteprima rimane pronta e la memoria è limitata',()=>{
  const {scene,loaded,step}=preview();
  for(let i=0;i<24;i++){
    const record=Object.freeze({city:i,distance:LEG-5,course:'ritmo'});
    for(let n=0;n<24;n++)step(record);
    assert.equal(step(record),0);
    assert.ok(scene.cache.get(i).gate);
    assert.ok(scene.cache.get((i+1)%24).gate);
    assert.ok(scene.cache.get(i).blocks.some(Boolean));
    assert.ok(scene.cache.get((i+1)%24).blocks.some(Boolean));
    // Three cities with eight blocks and one gate each. The note
    // and its trail are shared by all cities.
    assert.ok(loaded.size<=3*(8+1)+2);
  }
  assert.ok(scene.cache.get(0).paris);
  assert.ok(scene.token&&scene.path);
});
test('Nessuna preparazione per distanze o città non valide. Nessuna nota sulle vecchie corse',()=>{
  const {scene,step}=preview();
  for(const record of [null,{}, {city:-1,distance:0},{city:24,distance:1},
    {city:0,distance:-1},{city:0,distance:Infinity},{city:1,distance:.5}])
    assert.equal(step(record),0);
  assert.equal(scene.cache.size,1);
  const legacy={city:0,distance:14,course:'viaggio'};
  for(let i=0;i<16;i++)step(legacy);
  assert.equal(step(legacy),0);
  const place=scene.cache.get(0);
  assert.ok(place.sky&&!place.paris&&!place.gate&&!scene.token&&!scene.path);
});
test('La ricostruzione delle facce conserva orientamento, luce, tinte e indici',()=>{
  for(const color of ['#ad7f51',tone('#4471ad',.71)]){
    const actual=new Mesh(),expected=new Mesh();
    actual.box(color,0,1,2,2,4,6);
    const a=-1,b=1,u=-1,v=3,k=-1,l=5;
    expected.quad(color,[a,u,k],[b,u,k],[b,v,k],[a,v,k]);
    expected.quad(tone(color,1.1),[a,v,k],[b,v,k],[b,v,l],[a,v,l]);
    expected.quad(tone(color,1.04),[a,u,k],[a,v,k],[a,v,l],[a,u,l]);
    expected.quad(tone(color,.79),[b,u,k],[b,v,k],[b,v,l],[b,u,l]);
    expected.quad(tone(color,.64),[a,u,k],[b,u,k],[b,u,l],[a,u,l]);
    expected.quad(color,[a,u,l],[b,u,l],[b,v,l],[a,v,l]);
    assert.deepEqual(actual.data,expected.data);
    assert.deepEqual(actual.indices,expected.indices);
  }
});

test('Partenza a 30 Hz senza animazione del menu. Gli edifici vicini sono finiti prima di entrare in campo',()=>{
  for(let city=0;city<24;city++){
    const {scene,loaded}=preview();
    const d=scene.district(city);
    scene.block(city,0);scene.block(city,1);
    scene.reset();
    let steps=0;
    for(let frame=1;frame<=60;frame++){
      const metres=frame/3;
      if(metres>=scene.startAfter){
        const prev=loaded.size;
        scene.prepareOpening(city,true);
        scene.startAfter=metres+.65;
        steps++;
        assert.ok(loaded.size-prev<=1);
        if(steps<=6)assert.equal(!!d.blocks[steps<=3?2:3],steps%3===0);
      }
      if(18-metres*.78<=14)assert.ok(d.blocks[2]);
      if(27-metres*.78<=14)assert.ok(d.blocks[3]);
    }
    assert.ok(d.gate&&scene.path&&scene.token);
    assert.ok(!d.sky&&!d.paris);
    assert.equal(d.blocks.filter(Boolean).length,4);
    assert.ok(!d.streetTasks.some(Boolean));
  }
});

test('Una corsa precedente alla musica non prepara archi o note e riutilizza le facciate già pronte',()=>{
  const {scene,loaded}=preview(),i=scene.visibleCity;
  const road=scene.district(i),first=road.blocks[0];
  for(let t=0;t<25;t++)scene.prepareOpening(i,false);
  assert.equal(road.blocks[0],first);
  assert.equal(loaded.size,4);
  assert.ok(!road.gate&&!scene.token&&!scene.path);
});
