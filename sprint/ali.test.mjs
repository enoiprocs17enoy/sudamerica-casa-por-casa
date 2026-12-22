import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,speedForLeg,reconstruct,WING_BONUS} from './corsa.js';
import {wingStar} from './pezzi.js';
import {LANE} from './strada.js';

const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
const noop=()=>{};

test('Ali · la stella segue ogni melodia senza cambiare strada, ostacoli o cristalli',()=>{
  const geometry=r=>r.items.map(o=>[o.kind,o.x,o.z,o.gem,o.drum,o.tram,o.guide]);
  for(const [course,base] of [['ali','sfilata'],['ali-guida','banda']]){
    for(let city=0;city<24;city++){
      const route=name=>{
        const r=new Run(false,rng(821*city+392),name,city);
        r.distance=LEG*26;r.fill();return r;
      };
      const a=route(course),b=route(base);
      assert.deepEqual(geometry(a),geometry(b));
      assert.ok(b.items.every(o=>!o.wing));
      const prizes=a.items.filter(o=>o.wing);
      assert.ok(prizes.length>=26);
      for(const [i,w] of prizes.entries()){
        const song=a.songs[i];
        assert.equal(w.partner,song.lanes[2]);
        assert.equal(Math.abs(w.partner-w.x),1);
        assert.ok(w.z-song.at[2]>1.35*speedForLeg(i));
        const obs=a.items.filter(o=>o.kind!=='star'&&Math.abs(o.z-w.z+2.6)<.001);
        assert.ok(!obs.some(o=>o.x===w.x));
        assert.equal(obs.find(o=>o.x===w.partner).kind,w.wing==='up'?'awning':'pot');
        assert.ok(a.items.some(o=>o.z===w.z&&o.x===w.partner&&o.gem));
      }
    }
  }
});

// Isolate a generated pair and keep its gesture, physics, combo and scoring.
function approach(seed,leg,choice='free',chain=0){
  const r=new Run(false,rng(seed),'ali');
  r.distance=30;r.fill();
  const w=r.wingStar,z=w.z;
  r.items=r.items.filter(o=>o.z===z);
  r.bridges=[];r.songs=[];r.next=Infinity;r.leg=leg;r.speed=speedForLeg(leg);
  r.distance=leg*LEG+98;r.chain=chain;
  for(const o of r.items)o.z=r.distance+r.speed*1.5+.6;
  r.x=r.lane=choice==='free'?w.x:choice==='gem'?w.partner:-w.x-w.partner;
  const events=[];
  function play(seconds){
    for(let i=0;i<Math.round(seconds*120);i++)r.tick(1/120,e=>events.push(e));
  }
  return {r,w,play,events};
}

test('Ali · la finestra suggerita permette il gesto a tutte le velocità',()=>{
  for(const seed of [0,73,708,1527])for(const leg of [0,2,5,21,128])for(const delay of [.2,.31,.52,.63]){
    const {r,w,play,events}=approach(seed,leg,'free',9);
    play(.3);assert.equal(r.wingHint,w.x<w.partner?'wingLeft':'wingRight');
    play(1.2-delay);
    assert.equal(r.wingHint,w.wing==='up'?'wingUp':'wingDown');
    r.input(w.wing);assert.equal(r.wingHint,'');
    play(1);
    assert.equal(r.wings,1);assert.equal(r.chain,10);assert.equal(r.multiplier,3);
    assert.equal(r.stars,1+WING_BONUS);
    assert.equal(r.score,3*r.starValue*(1+WING_BONUS));
    assert.deepEqual(events,['star','wing']);
    assert.equal(r.magnet,0);assert.equal(r.stamps,0);assert.equal(r.wingHint,'');
  }
});

test('Ali · nessun bonus per un gesto anticipato, tardivo o errato e nessuna penalità',()=>{
  for(const seed of [0,73])for(const mode of ['none','wrong','early','late']){
    const {r,w,play,events}=approach(seed,0,'free',4);
    play(mode==='early' ? .4:mode==='late'?1.47:1.04);
    if(mode!=='none')r.input(mode==='wrong'?(w.wing==='up'?'down':'up'):w.wing);
    play(1.5);
    assert.equal(r.dead,'');assert.equal(r.wings,0);assert.equal(r.chain,5);
    assert.equal(r.score,r.starValue*2);assert.deepEqual(events,['star']);
  }
});

test('Ali · la calamita raccoglie il valore ordinario, il cristallo esclude la stella',()=>{
  for(const seed of [0,73])for(const side of ['far','gem']){
    const {r,w,play,events}=approach(seed,12,side);
    play(1.07);
    if(side==='gem')assert.equal(r.wingHint,w.wing==='up'?'down':'up');
    else assert.equal(r.wingHint,'');
    r.magnet=.8;r.input(w.wing);play(.66);
    assert.equal(r.wings,0);assert.equal(r.chain,1);
    assert.equal(r.stars,1);assert.equal(r.pulled,+(side==='far'));
    assert.equal(r.stamps,+(side==='gem'));
    assert.deepEqual(events,[side==='gem'?'gem':'star']);
  }
});

test('Ali · una ripresa prima del salto conserva il premio e il vecchio link resta invariato',()=>{
  const record={course:'ali',seed:73,city:0,learning:false,tick:1069,
    inputs:[[144,'left'],[348,'right'],[612,'left'],[954,'right']]};
  const job=data=>{const j=reconstruct(data,rng);while(!j.advance()){}return j.run;};
  const r=job(record);
  assert.equal(r.wingHint,'wingDown');
  r.input('down');for(let i=0;i<100;i++)r.tick(1/120,noop);
  const end={...record,inputs:[...record.inputs,[1069,'down']],tick:1169};
  const same=job(end),legacy=job({...end,course:'sfilata'});
  assert.equal(r.wings,1);assert.equal(same.wings,1);assert.equal(legacy.wings,0);
  for(const k of ['score','stars','chain','distance','wingAt'])assert.equal(same[k],r[k]);
  assert.equal(legacy.distance,r.distance);assert.equal(legacy.chain,r.chain);
  assert.equal(r.score-legacy.score,WING_BONUS*r.starValue*r.multiplier);
});

test('Ali · frecce e piume restano nella corsia e usano al massimo 12 KiB per modello',()=>{
  for(const high of [true,false])for(const contrast of [true,false]){
    const m=wingStar(high,contrast);
    assert.ok(m.data.length*4+m.indices.length*2<12288);
    assert.ok(m.indices.every(i=>i>=0&&i<m.data.length/6));
    assert.ok(m.data.every(Number.isFinite));
    for(let i=0;i<m.data.length;i+=6)assert.ok(Math.abs(m.data[i])+.055*Math.abs(m.data[i+1])<LANE/2);
  }
});
