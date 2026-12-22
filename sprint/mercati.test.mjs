import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Run,LEG,MARKET_BONUS,speedForLeg,hasGuidedStart,reconstruct} from './corsa.js';
import {prizeStall} from './pezzi.js';
import {vertices} from './spazio.js';

const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
function build(city=0,course='mercati',seed=73){
  const r=new Run(false,rng(seed),course,city);
  r.distance=LEG*3;r.fill();
  return r;
}
test('Mercato · il percorso classico, le lezioni, le corsie libere e i bivi restano percorribili',()=>{
  const seen=new Set(),gestures=new Set();
  for(const suffix of ['','-guida'])for(let city=0;city<24;city++){
    const current=build(city,'mercati'+suffix,city+42),old=build(city,'bis'+suffix,city+42);
    assert.equal(hasGuidedStart(current.course),!!suffix);
    assert.equal(old.markets,undefined);assert.equal(old.marketHint,undefined);
    assert.equal(current.next,old.next);
    const route=r=>r.items.filter(o=>o.kind==='star'&&o.route).map(o=>[o.z,o.x]);
    assert.deepEqual(route(current),route(old));
    const blocks=r=>r.items.filter(o=>o.kind!=='star');
    const before=blocks(old),now=blocks(current);
    assert.equal(now.length,before.length);
    for(let i=0;i<now.length;i++){
      const a=before[i],b=now[i];
      assert.equal(a.z,b.z);assert.equal(a.x,b.x);
      if(!b.market||b.x!==b.market.x){assert.equal(b.kind,a.kind);continue;}
      assert.ok(i>=2&&!b.guide&&!b.ribbon&&!b.bridge&&!b.crystalLane);
      assert.equal(b.kind,b.market.slide?'awning':'pot');
      assert.equal(a.kind,b.market.slide?'pot':'awning');
      seen.add(city);gestures.add(b.kind);
    }
    for(const m of current.markets){
      const row=now.filter(o=>o.z===m.z);
      assert.equal(row.length,m.bypass===-2?3:2);
      assert.ok(!row.some(o=>o.x===m.bypass));
      const pairs=current.items.filter(o=>o.paired&&o.z>=m.z-8.01&&o.z<=m.z+2.61);
      assert.equal(pairs.length,6);
      for(let i=0;i<6;i+=2){
        const [a,b]=pairs.slice(i,i+2);
        assert.equal(a.z,b.z);assert.equal(a.partner,b.x);assert.equal(b.partner,a.x);
        assert.equal(Math.abs(a.x-b.x),1);
      }
    }
  }
  assert.equal(seen.size,24);assert.equal(gestures.size,2);
});
function approach(leg=0,bonus=true){
  const r=build(),m=r.markets[0];
  const offset=leg*LEG;
  r.items=r.items.filter(o=>o.z===m.z);
  for(const o of r.items)o.z+=offset;
  m.z+=offset;
  r.bridges=[];r.bands=[];r.songs=[];r.markets=[m];r.next=Infinity;
  r.leg=leg;r.speed=speedForLeg(leg);r.distance=m.z-r.speed*.38;
  r.lane=r.x=bonus?m.x:0;
  return r;
}
function cross(r,dir){
  const events=[];
  if(dir)r.input(dir);
  for(let i=0;i<50&&!r.dead;i++)r.tick(1/120,e=>events.push(e));
  return events;
}
test('Mercato · premio unico alla velocità della città, anche con lo scudo intatto',()=>{
  for(const leg of [0,1,7,128])for(const bonus of [true,false]){
    const r=approach(leg,bonus);
    assert.ok(r.marketHint?.slide);
    r.ward=true;r.multiplier=3;r.bisLeft=6;r.chain=12;
    const events=cross(r,bonus?'down':'up');
    assert.equal(r.stalls,Number(bonus));assert.equal(r.stars,bonus?MARKET_BONUS:0);
    assert.equal(r.score,r.stars*3*r.starValue);
    assert.equal(r.chain,12);assert.equal(r.bisLeft,6);
    assert.equal(events.filter(e=>e==='market').length,Number(bonus));
    assert.ok(r.ward&&!r.dead&&!r.marketHint);
  }
});
test('Mercato · né urto né scudo danno il bonus e il varco resta libero',()=>{
  for(const ward of [false,true]){
    const r=approach();r.ward=ward;
    assert.ok(!cross(r,'up').includes('market'));
    assert.equal(r.stalls,0);assert.equal(r.dead,ward?'':'awning');assert.equal(r.saves,Number(ward));
  }
  const cart=build(5,'mercati',0x171560be),stand=cart.markets[0];
  assert.ok(!stand.slide);
  cart.items=cart.items.filter(o=>o.z===stand.z);cart.markets=[stand];
  cart.bands=[];cart.bridges=[];cart.songs=[];cart.next=Infinity;
  cart.distance=stand.z-cart.speed*.38;cart.lane=cart.x=stand.x;
  cross(cart,'down');
  assert.ok(cart.stallHit&&!cart.fruit&&!cart.stalls&&cart.dead==='pot');
  const r=build(6,'mercati',0xb54cda6f),m=r.markets.find(m=>m.bypass!==-2);
  r.items=r.items.filter(o=>o.z===m.z);r.markets=[m];r.bands=[];r.bridges=[];r.songs=[];r.next=Infinity;
  r.distance=m.z-r.speed*.38;r.lane=r.x=m.bypass;
  assert.equal(r.marketHint,undefined);
  cross(r);assert.ok(!r.dead&&!r.stalls);
});
test('Mercato · a cavallo di due corsie conta soltanto quella più vicina',()=>{
  for(const x of [-.505,-.495]){
    const r=approach();
    r.distance=r.markets[0].z-.01;
    r.x=x+7/120;
    if(x<-.5)r.duck=.4;else r.jump=.4;
    cross(r);
    assert.equal(r.dead,'');assert.equal(r.stalls,Number(x<-.5));
  }
});
test('Mercato · la ripresa con calamita mantiene i punti e conta ogni fila una volta sola',()=>{
  const common=[[144,'left'],[448,'down'],[695,'right'],[818,'right'],[1029,'up'],[1121,'left'],
    [1206,'up'],[1307,'right'],[1615,'left'],[1655,'up']];
  function resume(course,bonus=false){
    const inputs=common.concat(bonus?[[1864,'left'],[1964,'down']]:[[1964,'up']]);
    const job=reconstruct({learning:false,seed:73,inputs,course,city:0,tick:2027},rng);
    while(!job.advance()){}
    return job.run;
  }
  const old=resume('bis'),street=resume('mercati'),stall=resume('mercati',true);
  assert.ok(stall.magnet>0&&street.magnet>0);assert.equal(street.score,old.score);
  assert.equal(stall.stalls,1);assert.equal(street.stalls,0);
  assert.equal(stall.stars-street.stars,3);assert.equal(stall.score-street.score,900);
  for(const key of ['chain','saves','distance','speed','multiplier','bonus','dead','ward']){
    assert.equal(old[key],street[key],key);assert.equal(street[key],stall[key],key);
  }
});
test('Mercato · modelli sotto 10 kB, sagome distinte e regola nelle dieci lingue',()=>{
  for(const slide of [true,false])for(const contrast of [false,true]){
    const m=prizeStall(slide,contrast);
    assert.ok(vertices(m.data).byteLength+m.indices.length*2<10000);
    assert.ok(Math.max(...m.indices)<m.data.length/6&&m.data.every(Number.isFinite));
    const top=Math.max(...m.data.filter((_,i)=>i%6===1));
    assert.ok(slide?top>2.5:top<1.3);
  }
  const rule='Guarda le frecce. Salta il banco o scivola sotto la tenda. Il passaggio con le tre stelle dorate ti dà 3 stelle extra.';
  assert.ok(readFileSync(new URL('../lezione-sprint.js',import.meta.url),'utf8').includes(rule));
  for(const lang of ['en','es','fr','id','ar','de','ja','zh-Hans','pt-BR']){
    const {messages}=JSON.parse(readFileSync(new URL('../locales/giochi/'+lang+'.json',import.meta.url)));
    assert.ok(messages.Mercato&&messages[rule]&&messages['Hai urtato il banco con le tre stelle. Scorri in su per saltarlo.'],lang);
  }
});
