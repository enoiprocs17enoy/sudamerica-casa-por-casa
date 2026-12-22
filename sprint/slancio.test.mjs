import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Run,WING_BONUS,reconstruct,courses} from './corsa.js';
import {launchTiles} from './pezzi.js';
import {vertices} from './spazio.js';

const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
const seed=i=>Math.imul(i,2246822519)>>>0;
const start=n=>new Run(false,rng(n),'slancio',n%24);
const side=r=>r.launch.x<0?'left':'right';
function go(r,until,events=[]){
  while(!r.dead&&r.clock*120<until-.001)r.tick(1/120,e=>events.push(e));
}

test('la stella alata indica sempre una corsia aperta e non cambia i primi ostacoli',()=>{
  const ways=new Set();
  for(let i=0;i<240;i++){
    const n=seed(i),r=start(n),original=new Run(false,rng(n),'accordi',n%24);
    const obstacles=run=>run.items.filter(o=>o.kind!=='star');
    assert.deepEqual(obstacles(r),obstacles(original));
    assert.deepEqual(r.firstFork,original.firstFork);
    assert.equal(r.firstMove,original.firstMove);
    assert.equal(r.launch.x,original.exitLane||(original.opening==='left'?-1:1));
    assert.ok(!obstacles(r).some(o=>o.z===24&&o.x===r.launch.x));
    assert.equal(r.launchHint,r.launch.x===-1?'launchLeft':'launchRight');
    ways.add(side(r)+r.launch.wing);
    assert.equal(r.random(),original.random());
    go(r,60);r.input(side(r));go(r,135);r.input(r.launch.wing);go(r,322);
    assert.equal(r.wings,1);assert.equal(r.chain,6);assert.equal(r.multiplier,2);
  }
  assert.equal(ways.size,4);
  for(const course of courses)if(course!=='slancio'&&course!=='portale'&&course!=='rilancio'&&course!=='risposta'&&course!=='campane'){
    const run=new Run(true,rng(73),course);
    assert.equal(run.launch,undefined);assert.equal(run.launchHint,'');
  }
});

test('la freccia verticale compare solo quando il gesto può ancora prendere la stella',()=>{
  for(const n of [73,1401181216]){
    const up=start(n).launch.wing==='up';
    for(let t=70;t<185;t++){
      const r=start(n);go(r,60);r.input(side(r));go(r,t);
      const cue=r.launchHint;
      if(t<112)assert.equal(cue,'launchReady');
      if(t>=112&&t<=161)assert.equal(cue,up?'wingUp':'wingDown');
      if(t>=163)assert.equal(cue,'launchReady');
      if(cue!=='wingUp'&&cue!=='wingDown')continue;
      r.input(up?'up':'down');go(r,200);
      assert.equal(r.wings,1,'tocco al passo '+t);
      assert.equal(r.launchHint,'');
    }
  }
});

test('il gesto corretto paga una volta sola e la corsia resta sicura anche sbagliando',()=>{
  for(const n of [73,1401181216,seed(2),seed(8)])for(const move of ['up','down','skip','early']){
    const r=start(n),events=[];
    go(r,40);r.input(side(r));
    if(move==='early')r.input(r.launch.wing);
    go(r,134);
    if(move==='up'||move==='down')r.input(move);
    go(r,202,events);
    const won=Number(move===r.launch.wing);
    assert.equal(r.wings,won);
    assert.equal(events.filter(e=>e==='wing').length,won);
    assert.equal(r.stars,4+won*WING_BONUS);
    assert.equal(r.chain,4);
    assert.equal(r.score,100*r.stars);
    go(r,322);
    assert.equal(r.chain,6);assert.equal(r.multiplier,2);
    assert.equal(r.dead,'');assert.equal(r.saves,0);assert.equal(r.grazes,0);
  }
});

test('attraversare una doppia fila non raddoppia le stelle e restare al centro mantiene i 300 punti',()=>{
  for(let t=0;t<=170;t++){
    const r=start(73);
    go(r,t);r.input(side(r));go(r,180);
    assert.equal(r.chain,3);assert.equal(r.stars,3);assert.equal(r.score,300);
  }
  const straight=start(73);go(straight,180);
  assert.equal(straight.score,300);
  assert.equal(straight.wings,0);
  assert.equal(straight.launchHint,'');
});

test('la rivincita conserva le istruzioni della bandiera, il gesto resta disponibile',()=>{
  const r=start(73);
  r.ghost=[12,10,8,7,5];
  assert.equal(r.launchHint,'');
  go(r,70);r.input('left');go(r,124);
  assert.equal(r.launchHint,'wingDown');
  r.input('down');go(r,196);assert.equal(r.wings,1);
});

test('il salvataggio ricrea la corsia e il bonus dai soli gesti',()=>{
  const inputs=[[60,'left'],[135,'down']];
  for(const tick of [91,155,192,300]){
    const job=reconstruct({learning:false,seed:73,course:'slancio',city:1,tick,
      inputs:inputs.filter(([t])=>t<tick),score:999999,wings:8},rng);
    while(!job.advance()){}
    const r=start(73);
    go(r,60);r.input('left');go(r,Math.min(135,tick));
    if(tick>135){r.input('down');go(r,tick);}
    for(const k of ['launchHint','wingAt','wings','chain','distance','score','stars','dead'])assert.equal(job.run[k],r[k]);
  }
});

test('la corsia usa un modello sotto 5 kB e la regola è presente nelle dieci lingue',()=>{
  for(const contrast of [false,true]){
    const m=launchTiles(contrast);
    assert.ok(m.data.every(Number.isFinite)&&Math.max(...m.indices)<m.data.length/6);
    assert.ok(vertices(m.data).byteLength+m.indices.length*2<5000);
  }
  const lesson=readFileSync(new URL('../lezione-sprint.js',import.meta.url),'utf8');
  const rule=lesson.match(/\['Stella alata','([^']+)'\]/)[1];
  for(const lang of ['en','es','fr','id','ar','de','ja','zh-Hans','pt-BR']){
    const {messages}=JSON.parse(readFileSync(new URL('../locales/giochi/'+lang+'.json',import.meta.url)));
    for(const k of ['Stella alata',rule,'Sinistra','Destra','In su · salta','In giù · scivola'])assert.ok(messages[k]?.trim(),lang+' '+k);
  }
});
