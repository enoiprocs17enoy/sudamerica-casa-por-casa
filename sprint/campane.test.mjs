import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Run,BELL_BONUS,LEG,reconstruct,speedForLeg} from './corsa.js';
import {streetBell} from './pezzi.js';
import {pitchFor} from './musica.js';

const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
const seed=1466687222;
const inputs=[[60,'left'],[135,'down'],[440,'down'],[708,'right'],[816,'left'],[1027,'up']];
function athens(course,tick,jump=false){
  const job=reconstruct({learning:false,seed,course,city:10,tick,inputs:jump?[...inputs,[1201,'up']]:inputs},rng);
  while(!job.advance()){}
  assert.equal(job.run.dead,'');
  return job.run;
}

test('Campana · lo stesso rettilineo dopo il cristallo è libero sia in salto sia a terra',()=>{
  const base=athens('risposta',1250,true),now=athens('campane',1250,true),skip=athens('campane',1250);
  assert.equal(base.bells,undefined);
  assert.equal(skip.bellsRung,0);
  assert.equal(base.score,skip.score);
  assert.equal(now.bellsRung,1);
  assert.equal(now.stars-skip.stars,BELL_BONUS);
  assert.equal(now.score-skip.score,BELL_BONUS*100*3);
  assert.equal(now.score,6900);
  for(const key of ['distance','lane','stars','chain','ward','magnet','notes','multiplier','bumped']){
    if(key!=='stars')assert.equal(now[key],skip[key]);
    assert.equal(skip[key],base[key]);
  }
  assert.equal(athens('campane',1140).bellHint,'bell');
  assert.equal(athens('campane',1201).bellHint,'bellUp');
  assert.equal(athens('campane',1201,true).bellHint,'');
  assert.equal(athens('campane',1247,true).bellsRung,0);
  assert.equal(athens('campane',1248,true).bellsRung,1);
});

function trial(leg,eta,x=0){
  const r=new Run(false,rng(73),'campane',17);
  r.items=[];r.bridges=[];r.songs=[];r.next=Infinity;
  r.leg=leg;r.distance=leg*LEG+110;r.speed=speedForLeg(leg);
  r.bells=[{z:r.distance+r.speed*eta,x:0}];r.x=r.lane=x;
  return r;
}
function cross(r){
  const messages=[];
  for(let i=0;i<130;i++)r.tick(1/120,e=>messages.push(e));
  return messages.filter(e=>e==='bell');
}
test('Campana · ogni freccia suggerisce un salto che arriva in tempo anche alla velocità massima',()=>{
  for(const leg of [0,1,6,23,1000])for(let i=1;i<=110;i++){
    const r=trial(leg,i/120);
    if(r.bellHint!=='bellUp')continue;
    r.input('up');
    assert.deepEqual(cross(r),['bell']);
    assert.equal(r.score,BELL_BONUS*r.starValue);
    assert.deepEqual(cross(r),[]);
  }
});

test('Campana · una calamita, una scivolata o un salto fuori tempo non bastano',()=>{
  for(const [eta,lane,move] of [[.42,0,'down'],[.42,1,'up'],[.42,-1,'up'],[.055,0,'up'],[.808,0,'up']]){
    const r=trial(4,eta,lane);
    r.magnet=.4;
    if(lane)assert.equal(r.bellHint,'');
    r.input(move);
    assert.deepEqual(cross(r),[]);
    assert.equal(r.bellsRung,0);
    assert.equal(r.dead,'');
    assert.equal(r.stars,0);
  }
});

test('Campana · corso storico, scelte di corsia e melodie restano riproducibili',()=>{
  for(let city=0;city<24;city++){
    const make=course=>new Run(false,rng(73+city),course,city);
    const old=make('risposta'),fresh=make('campane');
    old.distance=fresh.distance=160;
    old.fill();fresh.fill();
    assert.deepEqual(fresh.items,old.items);
    for(const b of fresh.bells){
      const row=fresh.items.filter(o=>o.z===b.z);
      assert.equal(row.length,2);
      assert(row.every(o=>o.kind==='barrier'&&b.x!==o.x));
    }
    for(let i=0;i<3;i++)assert.equal(pitchFor(city,i,'campane'),pitchFor(city,i,'risposta'));
    assert.equal(make('accordi-guida').bells,undefined);
  }
});

test('Campana · un solo modello e una regola tradotta nelle dieci lingue della sala',()=>{
  for(const contrast of [false,true]){
    const mesh=streetBell(contrast);
    assert(mesh.data.every(Number.isFinite));
    assert(mesh.indices.length>0&&mesh.indices.length<=540*3);
    assert(Math.max(...mesh.indices)<mesh.data.length/6);
  }
  const lesson=readFileSync(new URL('../lezione-sprint.js',import.meta.url),'utf8');
  const rule=lesson.match(/\['Campana','([^']+)'\]/)[1];
  for(const lang of ['en','es','fr','id','ar','de','ja','zh-Hans','pt-BR']){
    const {messages}=JSON.parse(readFileSync(new URL('../locales/giochi/'+lang+'.json',import.meta.url)));
    assert(messages.Campana&&messages[rule].includes('5'));
  }
});
