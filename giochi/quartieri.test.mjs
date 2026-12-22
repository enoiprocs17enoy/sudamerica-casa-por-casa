import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const env={};
env.window=env;
for(const name of ['quartieri','partite-logiche','deduzioni','scuola'])runInNewContext(read(name+'.js'),env);
let lesson;
env.Impara.register=(_,create)=>lesson=create;
runInNewContext(read('lezione-quartieri.js'),env);
const {Quartieri:{comparison},PartiteLogiche:{generate,decode}}=env;
const town=decode('aaCbbAabbbddbBbdDdeeddddE',true);
const {ids}=town;

test('Quartieri · dalle due alternative della lezione restano proprio le due × da segnare',()=>{
  const guide=lesson(),[trial,mark]=guide.scenes.at(-1).beats;
  assert.ok(trial.trace&&trial.above);
  assert.ok(trial.frames.every(frame=>frame===trial.before));
  const {cells}=trial.before;
  const {common,blocked}=comparison(town,cells,trial.path);
  assert.deepEqual([...trial.path],[13,14]);
  assert.deepEqual([...blocked[0]],[14,18,19,23]);
  assert.deepEqual([...blocked[1]],[13,18,19,24]);
  assert.deepEqual([...common],[18,19]);
  assert.deepEqual(mark.path,common);
  const partial=guide.partial(mark,[19]).cells;
  assert.equal(partial[19],2);
  assert.equal(partial[18],0);
  assert.deepEqual([...guide.practice().state.cells],Array.from(cells,(v,i)=>common.includes(i)?2:v));
  assert.equal(guide.practice().hint().key,16);
});

test('Quartieri · una riga o una colonna è completa da entrambi i posti, anche lontano',()=>{
  const {board}=generate(0,true,new Set(),0x516f7927,1);
  const empty=Array(25).fill(0);
  const first=comparison(board,empty,[3,4]);
  assert.equal(first.filled,0);
  assert.deepEqual([...first.common],[0,1,2,8,9]);
  const rotated=generate(0,true,new Set(),0x34e71437,1).board;
  assert.equal(comparison(rotated,empty,[0,5]).filled,1);
  assert.equal(comparison(town,lesson().scenes.at(-1).beats[0].before.cells,[13,14]).filled,-1);
});

test('Quartieri · le case già costruite contano anche nelle vecchie partite con quota due',()=>{
  const zones=Array.from(ids,i=>Math.floor(i/5));
  const grid={n:5,ids,zones,advanced:true};
  const cells=Array(25).fill(0);
  const imagine=()=>comparison(grid,cells,[0,1]);
  assert.deepEqual([...imagine().common],[5,6]);
  cells[4]=1;
  cells[2]=2;
  assert.deepEqual([...imagine().common],[3,5,6]);
  assert.equal(imagine().blocked[0].has(20),false);
  cells[10]=1;
  assert.equal(imagine().blocked[0].has(20),true);
  assert.equal(imagine().blocked[1].has(20),false);
  assert.equal(imagine().blocked[0].has(10),false);
});

test('Quartieri · ogni × comune è sicura e nessuna prova legge la soluzione o modifica le mosse',()=>{
  let trials=0,multiple=0,expanded=0;
  for(let level=0;level<5;level++)for(let k=0;k<16;k++){
    const seed=(Math.imul(k,2654435761)+73)>>>0;
    const {board,logic}=generate(level,true,new Set(),seed,1);
    const {n,zones,ids,flowers}=board;
    const visible={ids,n,zones,get flowers(){assert.fail('Accesso alla soluzione');}};
    const cells=Array.from(ids,i=>logic.fixed.has(i)?1:0);
    for(let turn=0;turn<ids.length;turn++){
      const move=logic.moves(cells,true).values().next().value;
      if(!move)break;
      let {targets,value}=move;
      if(move.trial){
        trials++;
        const spots=Object.freeze(move.context);
        const {blocked,common}=comparison(visible,Object.freeze(cells.slice()),spots);
        if(spots.length>2)multiple++;
        if(common.length>targets.length)expanded++;
        assert.ok(targets.every(i=>common.includes(i)));
        assert.ok(common.every(i=>!cells[i]&&!flowers.includes(i)));
        const expected=spots.map(j=>ids.filter(i=>!cells[i]&&i!==j&&board.conflict(i,j)));
        expected.forEach((xs,k)=>assert.deepEqual([...blocked[k]],[...xs]));
        assert.deepEqual([...common],[...ids.filter(i=>expected.every(xs=>xs.includes(i)))]);
        targets=common;
      }
      for(const i of targets)cells[i]=value;
    }
    assert.ok(flowers.every(i=>cells[i]===1));
  }
  assert.ok(trials&&multiple&&expanded);
});

test('Quartieri · testi della prova, istruzioni e sottotitoli nelle dieci lingue della sala',()=>{
  const course=lesson(),scene=course.scenes.at(-1);
  const words=[scene.title,...scene.beats.map(b=>b.text),course.practice().task,
    '× di prova','Posto {a}, casa di prova','Prova la casa al posto {a}','Prova il posto {a}',
    'Tocca la × cerchiata. Vale in ogni prova.','Tocca le × cerchiate. Valgono in ogni prova.',
    'Le × chiare cambiano. Le × cerchiate restano in ogni prova.','× cerchiata. Qui non può stare una casa.',
    'La stessa riga è sempre completa.','La stessa colonna è sempre completa.','Lo stesso colore è sempre completo.',
    'Nel quartiere {a}','Manca una casa.','Mancano due case.','In questa riga','In questa colonna'];
  for(const {code} of JSON.parse(read('locales/giochi/manifest.json')).languages){
    if(code==='it')continue;
    const {messages}=JSON.parse(read('locales/giochi/'+code+'.json'));
    for(const text of words){
      const tokens=s=>s.match(/\{a\}|\*/g)||[];
      assert.ok(messages[text],code+' '+text);
      assert.deepEqual(tokens(messages[text]),tokens(text));
    }
  }
});
