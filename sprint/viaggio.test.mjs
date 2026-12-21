import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,MAGNET,reconstruct} from './corsa.js';
import {grades,collect} from './passaporto.js';

const star=(z,x=0,extra={})=>({kind:'star',z,x,...extra});
const gem=(z,x)=>star(z,x,{gem:true});
function course(items=[gem(1)],variant='viaggio'){
  const r=new Run(false,()=>.2,variant);
  r.items=items;r.next=Infinity;r.bridges=[];
  return r;
}
function advance(r,n,signal=()=>{}){
  for(let i=0;i<n;i++)r.tick(1/120,signal);
}

test('Il cristallo dà tre stelle in 3,5 secondi, senza alzare la combo',()=>{
  const r=course(),events=[];
  advance(r,5);assert.equal(r.magnet,MAGNET);
  advance(r,MAGNET*120,event=>events.push(event));
  assert.equal(r.magnet,0);assert.equal(r.pulse,0);
  assert.deepEqual(events,['bonus','bonus','bonus']);
  assert.deepEqual([r.bonus,r.score,r.stars,r.chain,r.stamps],[3,500,4,1,1]);
  advance(r,130);assert.equal(r.stars,4);
});
test('Un secondo cristallo ricarica la calamita e conserva la frazione di secondo già percorsa',()=>{
  const r=course([gem(1),gem(6)]);
  advance(r,125);
  assert.deepEqual([r.stamps,r.bonus,r.chain,r.score],[1,1,2,500]);
  assert.ok(r.magnet>2.9);
});
test('La calamita attira stelle normali, mai cristalli o premi su un altro piano',()=>{
  const r=course([gem(1),star(3,1),gem(4,-1),star(5,1,{level:true,bridge:{up:false}}),star(42,-1)]);
  advance(r,530);
  assert.deepEqual([r.stars,r.pulled,r.bonus,r.score],[5,1,3,600]);
});
test('Durante uno swipe il cristallo a portata prevale sulla stella abbinata e paga una sola volta',()=>{
  const r=course([star(1,0,{paired:true,partner:1,partnerGem:true}),gem(1,1)]);
  r.magnet=1;r.x=.5-7/120;r.lane=1;r.distance=.4;
  advance(r,1);assert.equal(r.x,.5);
  assert.deepEqual([r.pulled,r.stars,r.chain,r.stamps,r.score],[0,1,1,1,200]);
  assert.ok(r.items.every(o=>o.done));
});
test('La calamita non protegge dagli urti e il timbro semplice rimane valido',()=>{
  const r=course([gem(1),{z:3,x:0,kind:'barrier'}]);
  advance(r,100);assert.equal(r.dead,'barrier');assert.ok(r.magnet>0);
  assert.equal(r.golds,0);assert.equal(r.stamps,1);
});
test('Solo chi supera l’arco nella stessa corsa ottiene l’oro, una volta per città',()=>{
  const r=course([gem(1),gem(5),gem(LEG+.1)]);
  const gold=[];
  advance(r,5400,(kind,city)=>{if(kind==='gold')gold.push(city);});
  assert.deepEqual(gold,[0,1]);assert.equal(r.stamps,2);
  const empty=course([gem(LEG-.1,1)]);
  empty.distance=LEG-.6;advance(empty,8);empty.x=empty.lane=1;
  advance(empty,20);
  assert.equal(empty.stamps,0);assert.equal(empty.golds,0);
});
test('Le vecchie corse mantengono lo stesso premio e non attivano il passaporto',()=>{
  for(const name of ['','debutto','scuola','portici','festa']){
    const r=course([gem(1),star(3,1)],name);advance(r,421);
    assert.deepEqual([r.stars,r.score,r.stamps,r.pulled,r.bonus],[1,200,0,0,0]);
  }
});
test('Riprendi ricostruisce anche la carica e i bonus sul percorso guidato',()=>{
  const r=new Run(false,()=>.2,'passo'),inputs=[];
  const script=[[20.8,'left'],[47.8,'up'],[70.8,'down'],[86.8,'right'],
    [109.2,'up'],[119.5,'left'],[135,'right'],[145.8,'up']];
  let tick=0;
  while(r.distance<171){
    assert.ok(!r.dead&&tick<2300);
    if(script.length&&r.distance>=script[0][0]){
      const [,key]=script.shift();inputs.push([tick,key]);r.input(key);
    }
    advance(r,1);tick++;
  }
  assert.ok(r.magnet>0&&r.bonus>0);
  const job=reconstruct({learning:false,course:'passo',seed:123,tick,inputs},()=>()=>.2);
  while(!job.advance()){}
  for(const key of ['score','chain','distance','stamps','golds','magnet','pulse','pulled','bonus','crystalLeg'])
    assert.equal(job.run[key],r[key],key);
});
test('Il passaporto unisce i progressi senza perdere oro e ignora dati danneggiati',()=>{
  const blank='0'.repeat(24);
  for(const value of [false,null,{},'2','x'+blank.slice(1),blank+'1'])assert.equal(grades(value),blank);
  const a=collect(null,null,0,2),b=collect(null,null,23,1);
  assert.equal(collect(a,b,0,1),'2'+'0'.repeat(22)+'1');
  assert.equal(collect(b,a,23,2),'2'+'0'.repeat(22)+'2');
});
