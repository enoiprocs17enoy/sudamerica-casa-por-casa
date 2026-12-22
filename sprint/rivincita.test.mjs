import test from 'node:test';
import assert from 'node:assert/strict';
import {routeMark,savedMark} from './gioco.js';
import {Run,reconstruct,nextStart} from './corsa.js';

const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

test('Stessa strada · si alza il traguardo solo dopo un metro intero e un replay non aggiunge bandiere',()=>{
  const trail=Object.freeze([12,12,12,12,12]);
  const first=Object.freeze(routeMark(24.08,trail));
  assert.deepEqual(first,{metres:24,path:trail,flags:0});
  assert.equal(routeMark(24.99,[0],first),first);
  assert.equal(routeMark(21,[24],first),first);
  const win=routeMark(25,[12,12,12,0,0],first);
  assert.equal(win.metres,25);
  assert.equal(win.flags,1);
  assert.deepEqual(routeMark(25,win.path,first),win);
  assert.equal(routeMark(24,trail,win),win);
  assert.equal(routeMark(40,[12,12,0,0,0,12,12],win).flags,2);
  assert.equal(routeMark(40,[12,12,0,0,0,12,12]).flags,0);
});

test('Stessa strada · una traccia danneggiata si scarta senza cambiare la corsa',()=>{
  const valid={metres:53000,path:Array(180).fill(12),flags:4};
  assert.deepEqual(savedMark({...valid,other:7}),valid);
  for(const path of [null,{},'ciao',[],Array(181).fill(0),[-1],[25],[1.1],[null],['2']])
    assert.equal(savedMark({...valid,path}),undefined);
  for(const metres of [-1,0,1.1,10000000,null,Infinity,'34'])
    assert.equal(savedMark({...valid,metres}),undefined);
  for(const flags of [-1,0.5,null,53000,Infinity,'3'])
    assert.equal(savedMark({...valid,flags}),undefined);
});

test('Stessa strada · si riparte davanti allo stesso ostacolo in tutte le città. Nuova strada cambia gesto',()=>{
  const openings=new Set();
  for(let city=0;city<24;city++)for(let i=0;i<8;i++){
    const seed=((i%4)*0x40000000+Math.imul(i>>2,2654435761)+city+73)>>>0;
    const a=new Run(false,random(seed),'accordi',city),trace=[];
    const b=new Run(false,random(seed),'accordi',city);
    openings.add(a.firstMove);
    assert.deepEqual(a.items,b.items);
    const fresh=new Run(false,random(nextStart(seed,a.firstMove,random)),'accordi',city);
    assert.notEqual(fresh.firstMove,a.firstMove);
    for(let n=0;n<800&&!a.dead;n++){
      a.tick(1/120,()=>{});
      if(trace.length<180&&a.distance>=trace.length*6)trace.push(Math.round((a.x+1)*12));
    }
    const rival=routeMark(a.distance,trace);
    assert.ok(a.dead&&rival);
    const saved=JSON.parse(JSON.stringify({seed,city,tick:165,course:'accordi',learning:false,inputs:[],rematch:rival}));
    const job=reconstruct(saved,random);
    while(!job.advance()){}
    assert.deepEqual(savedMark(saved.rematch),rival);
    for(let n=0;n<800&&!job.run.dead;n++)job.run.tick(1/120,()=>{});
    for(const k of ['dead','distance','stars','score','firstMove'])assert.equal(job.run[k],a[k]);
  }
  assert.equal(openings.size,4);
});
