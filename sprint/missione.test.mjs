import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LEG,Run} from './corsa.js';
import {cityGoal,nextTrip} from './passaporto.js';
import {cities} from './citta.js';

function setup(){
  const run=new Run(false,()=>.5,'ali');
  Object.assign(run,{items:[],bridges:[],songs:[],distance:LEG-20,next:LEG+18});
  return run;
}

test('la pausa distingue i cristalli superati, sul tetto e nella città seguente',()=>{
  const run=setup();
  const behind={gem:true,z:LEG-24,done:true};
  const roof={gem:true,z:LEG-3,level:true,bridge:{up:false}};
  run.items=[behind,roof,{gem:true,z:LEG}];
  assert.ok(cityGoal(run).missedGem);
  assert.match(cityGoal(run).hint,/prossima città/);
  roof.bridge.up=true;
  assert.ok(!cityGoal(run).missedGem);
  assert.match(cityGoal(run).hint,/cristallo/);
  roof.bridge.up=null;
  assert.ok(!cityGoal(run).missedGem);
  roof.done=true;
  assert.ok(cityGoal(run).missedGem);
  run.crystalLeg=run.leg;
  assert.ok(!cityGoal(run).missedGem);
});

test('la pausa non anticipa una sconfitta oltre il tratto generato e non modifica il percorso',()=>{
  const run=setup();
  run.distance=31;run.next=120;
  run.random=()=>assert.fail('nessuna generazione in pausa');
  const snapshot=JSON.stringify(run);
  assert.ok(!cityGoal(run).missedGem);
  assert.equal(JSON.stringify(run),snapshot);
});

test('in pausa conta il prossimo obiettivo ancora possibile nella città corrente',()=>{
  const run=setup();
  run.items=[{gem:true,z:226}];
  run.songs=[{z:212,at:[212,217,222],step:0}];
  assert.match(cityGoal(run).hint,/note/);
  run.items[0].z=211;
  assert.match(cityGoal(run).hint,/cristallo/);
  run.crystalLeg=run.leg;
  assert.match(cityGoal(run).hint,/note/);
  run.legNotes=3;run.songs[0].step=3;
  assert.match(cityGoal(run).hint,/senza urti/);
  run.bumped=true;
  assert.match(cityGoal(run).hint,/oro/);
  run.bumped=false;run.missedNote=true;run.legNotes=2;
  assert.match(cityGoal(run).hint,/oro/);
  run.dead='barrier';
  assert.equal(cityGoal(run).hint,'');
});

test('il consiglio sul tram riguarda solo il sottopasso prima del transito',()=>{
  const run=setup();
  run.bridges=[{up:false,z:174,size:2}];
  run.distance=184;
  assert.match(cityGoal(run).hint,/3 stelle/);
  run.distance=215;
  assert.match(cityGoal(run).hint,/sicuro dal tram/);
  run.bridges[0].up=true;
  assert.doesNotMatch(cityGoal(run).hint,/tram/);
  run.bridges[0].up=false;run.distance=228;
  assert.doesNotMatch(cityGoal(run).hint,/tram/);
});

test('tutti i consigli di viaggio hanno una traduzione per ogni lingua della sala',()=>{
  const file=locale=>JSON.parse(readFileSync(new URL('../locales/giochi/'+locale+'.json',import.meta.url)));
  const source=readFileSync(new URL('./passaporto.js',import.meta.url),'utf8').split('// Only a grade')[0];
  const hints=[...source.matchAll(/'([^'\n]+\.)'/g)].map(m=>m[1]);
  assert.ok(hints.length>=8);
  for(const {code} of file('manifest').languages){
    if(code==='it')continue;
    const {messages}=file(code);
    for(const text of hints)assert.ok(messages[text]?.trim(),code+' '+text);
  }
});

test('la prima cartolina cambia città e dopo un arco riparte dalla tappa raggiunta',()=>{
  const n=cities.length;
  assert.equal(n,24);
  for(let start=0;start<n;start++){
    for(const leg of [0,1,2,23,24,49]){
      const city=(start+Math.max(1,leg))%n;
      assert.deepEqual(nextTrip('','',start,leg),{city,goal:'stamp',done:0});
    }
  }
  assert.deepEqual(nextTrip('2'.repeat(n-1),'x'.repeat(n),23,0),{city:0,goal:'stamp',done:0});
});

test('completa i timbri prima degli ori e delle corone, anche facendo il giro del passaporto',()=>{
  const n=cities.length,gold='2'.repeat(n),crowns='1'.repeat(n);
  for(let city=0;city<n;city++){
    const change=(s,grade)=>s.slice(0,city)+grade+s.slice(city+1);
    const start=(city+n-7)%n,won=change(crowns,0);
    for(const [marks,goal] of [[change(crowns,0),'stamp'],[change(gold,1),'gold'],[gold,'crown']]){
      assert.deepEqual(nextTrip(marks,won,start,8),{city,goal,done:n-1});
    }
    assert.deepEqual(nextTrip(gold,crowns,start,0),{goal:'complete',done:n});
  }
});

test('la cartolina apre una corsa normale senza metri, premi o vantaggi iniziali',()=>{
  const normal=new Run(false,()=>.5,'accordi');
  for(let city=0;city<cities.length;city++){
    const trip=nextTrip('',null,city,0);
    const run=new Run(false,()=>.5,'accordi',trip.city);
    assert.equal(run.startCity,trip.city);
    for(const prop of ['leg','distance','score','stars','crowns','stamps','golds','notes'])assert.equal(run[prop],0);
    assert.equal(run.speed,normal.speed);
    assert.equal(run.starValue,normal.starValue);
    assert.equal(run.multiplier,1);
    assert.equal(run.ward,false);
  }
});

test('le cartoline traducono le 24 città e tutti gli obiettivi mantenendo il posto per il nome',()=>{
  const file=locale=>JSON.parse(readFileSync(new URL('../locales/giochi/'+locale+'.json',import.meta.url)));
  const texts=['Parti da {city}','Timbri','Timbri d’oro','Corone','Passaporto completo!',
    'Prendi il cristallo e supera l’arco.','Prendi il cristallo e 3 note. Supera l’arco senza urti.',
    'Prendi il cristallo azzurro per il timbro.',...new Set(cities.flatMap(c=>[c.name,c.country]))];
  for(const {code} of file('manifest').languages){
    if(code==='it')continue;
    const {messages}=file(code);
    for(const text of texts)assert.ok(messages[text]?.trim(),code+' '+text);
    assert.equal(messages[texts[0]].split('{city}').length,2);
  }
});
