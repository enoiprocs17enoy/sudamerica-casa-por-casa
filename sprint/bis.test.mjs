import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,BIS_ROWS,LEG,speedForLeg,reconstruct,hasGuidedStart} from './corsa.js';
import {token} from './musica.js';
import {twinStar} from './pezzi.js';
import {vertices} from './spazio.js';
const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
function street(course='bis'){
  const r=new Run(false,rng(13),course);
  r.items=[];r.bridges=[];r.songs=[];r.next=Infinity;
  return r;
}
function finishSong({course='bis',shield=true,jump=.4,hits=2}={}){
  const r=street(course),events=[];
  r.ward=shield;r.jump=jump;
  r.songs=[{city:0,z:-16,at:[-16,-8,.6],step:2,mask:hits===2?3:1,hits,lanes:[0,1,0]}];
  const offered=r.bisOffer;
  r.tick(1/120,e=>events.push(e));
  return {r,offered,events};
}
test('Bis · si sceglie solo sulla terza nota, con due prese e scudo già attivo',()=>{
  assert.equal(hasGuidedStart('bis-guida'),true);
  assert.equal(hasGuidedStart('bis'),false);
  for(const course of ['lampo','lampo-guida','ritmo','anelli']){
    const {r,events,offered}=finishSong({course});
    assert.equal(offered,false);assert.equal(r.bisLeft,0);
    assert.deepEqual(events,['note','encore']);assert.equal(r.stars,6);
  }
  for(const course of ['bis','bis-guida']){
    const {r,offered,events}=finishSong({course});
    assert.ok(offered&&r.ward);assert.equal(r.bisLeft,10);
    assert.equal(r.stars,1);assert.deepEqual(events,['note','bis']);
    for(const jump of [0,.068,.84]){
      const normal=finishSong({course,jump});
      assert.equal(normal.r.bisStarts,0);assert.equal(normal.r.stars,6);
      assert.equal(normal.r.score,600);assert.ok(normal.r.ward);
    }
    const first=finishSong({course,shield:false});
    assert(!first.offered&&first.r.ward);assert.deepEqual(first.events,['note','shield']);
    const missed=finishSong({course,hits:1});
    assert(!missed.offered);assert.equal(missed.r.bisStarts,0);assert.equal(missed.r.stars,1);
  }
});
test('Bis · la finestra utile per il salto vale nelle 24 città anche al ritmo più veloce',()=>{
  for(const n of [0,1,5,158])for(let city=0;city<24;city++){
    const r=street();r.startCity=city;r.ward=true;r.lastMove='jump';
    r.leg=n;r.distance=n*LEG;r.speed=speedForLeg(n);r.addMusic(r.distance+1.4*r.speed,0);r.next=Infinity;
    const s=r.songs[0];
    let ticks=0,steps=0,jumped=false;
    while(!r.dead&&s.step<3&&ticks++<600){
      const dt=(s.at[s.step]-r.distance)/r.speed;
      if(dt<.47&&r.lane!==s.lanes[s.step]){
        r.input(s.lanes[s.step]<r.lane?'left':'right');steps++;
      }
      if(s.step===2&&!jumped&&dt<.29){r.input('up');jumped=true;}
      r.tick(1/120,()=>{});
    }
    assert.ok(jumped&&steps===3&&!r.dead&&r.ward);
    assert.equal(r.bisLeft,BIS_ROWS);assert.equal(r.saves,0);
  }
});
test('Bis · due corsie, cristallo, calamita e combo non duplicano la stessa fila',()=>{
  const r=street(),old=street('lampo'),events=[];
  for(const race of [r,old]){
    race.bisLeft=race===r?BIS_ROWS:0;
    for(let i=1;i<=13;i++){
      race.items.push({kind:'star',x:0,z:i*2,paired:true,partner:1,gem:i===3});
      race.items.push({kind:'star',x:1,z:i*2,paired:true,partner:0});
    }
    for(let t=0;t<330;t++)race.tick(1/120,(e,n)=>{if(e==='bisEnd')events.push(n)});
  }
  assert.equal(r.bisLeft,0);assert.equal(r.bisClears,1);
  assert.deepEqual(events,[10]);assert.equal(r.bisStars,10);
  assert.equal(r.stars-old.stars,10);assert.equal(r.chain,13);
  assert.equal(r.score-old.score,100*(4+2*5+3));
  assert.equal(r.bonus,old.bonus);assert.ok(r.bonus>0);
});
test('Bis · una fila saltata, uno sfioramento o lo scudo interrompono la serie',()=>{
  for(const why of ['miss','shield','graze']){
    const r=street(),events=[];
    r.bisLeft=8;r.bisStars=2;r.chain=6;r.multiplier=2;r.ward=true;
    const o={kind:why==='miss'?'star':'barrier',x:why==='miss'?1:0,z:why==='graze'?.47:1};
    r.items=[o,{kind:'star',x:why==='graze'?1:0,z:3}];
    if(why==='graze')r.input('right');
    for(let t=0;t<50;t++)r.tick(1/120,(e,v)=>{if(e==='bisEnd')events.push(v)});
    assert.equal(r.bisLeft,0);assert.equal(r.bisStars,2);assert.deepEqual(events,[2]);
    assert.ok(r.bisEnding);assert.equal(r.bisEarned,2);
    for(let i=0;i<150;i++)r.tick(1/120,()=>{});
    assert.equal(r.bisEnding,false);
    assert.equal(r.saves,Number(why==='shield'));assert.equal(r.grazes,Number(why==='graze'));
    assert.equal(r.chain,1);assert.equal(r.dead,'');
  }
});
test('Bis · la ripresa ricostruisce le stelle anche nel mezzo della serie',()=>{
  const inputs=[[144,'left'],[448,'down'],[695,'right'],[818,'right'],[1029,'up'],[1121,'left'],
    [1206,'up'],[1307,'right'],[1615,'left'],[1655,'up'],[1964,'up'],[2058,'left'],[2341,'up'],
    [2538,'up'],[2623,'right'],[2691,'down'],[2801,'left'],[3040,'right'],[3143,'right'],
    [3245,'left'],[3263,'up'],[3449,'down'],[3797,'up'],[3966,'up']];
  function at(course,tick,jump=true){
    const moves=inputs.filter(([i])=>i<tick&&(jump||i!==3263));
    const job=reconstruct({learning:false,seed:73,inputs:moves,course,city:0,tick},rng);
    while(!job.advance()){}
    return job.run;
  }
  const mid=at('bis',3600);
  assert.ok(mid.bisLeft>0&&mid.bisLeft<10);assert.equal(mid.bisLeft+mid.bisStars,10);
  const end=at('bis',4000),ground=at('bis',4000,false),prior=at('lampo',4000);
  assert.ok(end.bisEnding);assert.equal(end.bisEarned,10);
  assert.equal(ground.bisEnding,false);assert.equal(end.bisClears,1);assert.equal(end.stars-ground.stars,5);
  assert.equal(end.score-ground.score,1800);assert.equal(ground.score,prior.score);
  for(const key of ['ward','chain','distance','speed','notes','stamps','crowns','x','saves','dead'])
    assert.equal(end[key],prior[key],key);
});
test('Bis · segnale riconoscibile anche senza il colore e modelli compatti',()=>{
  const maxY=m=>Math.max(...m.data.filter((_,i)=>i%6===1));
  assert.ok(maxY(token(true))>maxY(token())+.6);
  for(const mesh of [token(true),twinStar()]){
    const bytes=vertices(mesh.data).byteLength+mesh.indices.length*2;
    assert.ok(bytes<14000);
    assert.ok(Math.max(...mesh.indices)<mesh.data.length/6);
    assert.ok(mesh.data.every(Number.isFinite));
  }
});
