import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const scope={window:{}};
for(const name of ['deduzioni','partite-logiche','cantieri']){
  runInNewContext(readFileSync(new URL('../'+name+'.js',import.meta.url),'utf8'),scope);
  Object.assign(scope,scope.window);
}
const {Cantieri,Deduzioni,PartiteLogiche}=scope;
const first='..#*##**.##*#...#..#.#**.';
function load(layout,marks=[],fixed){
  const board=PartiteLogiche.decode(layout,false,3);
  const logic=fixed?{fixed:new Set(fixed)}:Deduzioni.prepare(board);
  const state={cells:board.ids.map(i=>Number(logic.fixed.has(i)||marks.includes(i)))};
  const field=Cantieri.create(board,logic,state);
  const read=last=>field.progress(state.cells.filter(v=>v===1).length,last);
  return {board,field,state,read};
}

test('two flags near a one warn before the counter fills, without choosing one to remove',()=>{
  const {field,read,state}=load(first);
  field.move(3,true);
  assert.equal(read(3),null);
  field.move(8,true);
  const before=state.cells.slice(),r=read(8);
  assert.equal(r.focus,'numero4');
  assert.equal(r.found,2);
  assert.equal(r.limit,1);
  assert.deepEqual([...r.marks],[3,8]);
  assert.match(r.detail,/Controlla/);
  assert.deepEqual(state.cells,before);
  field.move(8,true);
  assert.equal(read(8),null);
});

test('the last flag selects the affected row or column even if an earlier error remains',()=>{
  const {field,read}=load(first,[3,8]);
  field.move(1,true);
  assert.equal(read(1).focus,'Riga0');
  field.move(1,true);
  field.move(0,true);
  assert.equal(read(0).focus,'Colonna0');
  assert.equal(read(0).limit,0);
  field.move(0,true);
  assert.equal(read(0).focus,'numero4');
});

test('at ten flags the locked neighbor counts but is never suggested for removal',()=>{
  const {field,read}=load('#*#*.'+'#.##*'+'.**.#'+'#***.'+'*..*.',[1,3,6,12,13,16,17,18,20,24]);
  const r=read();
  assert.equal(r.focus,'numero0');
  assert.deepEqual([...r.marks],[6]);
  assert.match(r.detail,/Togli/);
  assert.equal(field.won(),false);
  assert.equal(field.move(1,true),'');
});

test('a shortage alone matters only after using every flag and ignores unopened numbers',()=>{
  const {field,read}=load('..*'+'*..'+'#..',[0],[]);
  assert.equal(read(),null);
  assert.equal(field.reading('numero3'),undefined);
  field.move(5,true);
  const r=read(5);
  assert.equal(r.focus,'numero6');
  assert.equal(r.found,0);
  assert.equal(r.limit,1);
  assert.deepEqual([...r.marks],[3,4,7]);
});

test('swapping the hidden layout without changing visible clues cannot change the warning',()=>{
  const flags=[1,3,6,12,13,16,17,18,20,24];
  const a=load('#*#*.'+'#.##*'+'.**.#'+'#***.'+'*..*.',flags,[]);
  const b=load('#.#**'+'#*##.'+'.*.*#'+'#***.'+'*.*..',flags,[]);
  for(const key of ['clues','rows','cols'])assert.deepEqual(a.board[key],b.board[key]);
  assert.notDeepEqual(a.board.flowers,b.board.flowers);
  assert.deepEqual(a.read(),b.read());
  assert.deepEqual([...a.read().marks],[1,6]);
});

test('newly opened numbers and a restored game expose the same counts',()=>{
  const {field,state,board,read}=load(first);
  field.move(8,false);
  assert.equal(state.cells[8],2);
  assert.equal(field.reading('numero8').limit,field.count(8));
  const resumed=Cantieri.create(board,Deduzioni.prepare(board),state);
  assert.deepEqual(resumed.reading('numero8'),field.reading('numero8'));
  assert.equal(read(),null);
});

test('all flags correct is not a win until safe tiles open and a hit still ends the game',()=>{
  const {board,field,read}=load(first);
  for(const i of board.flowers)field.move(i,true);
  assert.equal(read().ok,true);
  assert.equal(field.won(),false);
  for(const i of board.ids)field.move(i,false);
  assert.equal(field.won(),true);
  const lost=load(first);
  lost.field.move(3,false);
  assert.equal(lost.state.done,true);
  assert.equal(lost.state.points,0);
  assert.equal(lost.read(),null);
  assert(lost.field.loss().steps.length);
});

test('no false alarms along legal solutions on all five difficulties',()=>{
  for(let level=0;level<5;level++)for(let seed=7;seed<13;seed++){
    const {board,logic}=PartiteLogiche.generate(level,false,new Set(),seed,level<2?2:1);
    const state={cells:board.ids.map(i=>Number(logic.fixed.has(i)))};
    const field=Cantieri.create(board,logic,state);
    for(const i of board.flowers){
      field.move(i,true);
      const event=field.progress(state.cells.filter(v=>v===1).length,i);
      if(event)assert.equal(event.ok,true);
    }
    assert.equal(field.progress(board.flowers.length).ok,true);
  }
});
