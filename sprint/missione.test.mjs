import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LEG,Run} from './corsa.js';
import {cityGoal} from './passaporto.js';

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
