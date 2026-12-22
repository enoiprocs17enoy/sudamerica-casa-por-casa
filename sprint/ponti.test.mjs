import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,speedForLeg,reconstruct} from './corsa.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const quiet=()=>{};
function course(name,city,legs){
  const r=new Run(false,rng(173*city+31),name,city);
  r.distance=LEG*legs;r.fill();
  return r;
}

test('Ponti · stessi primi quindici tratti, comprese le partenze guidate',()=>{
  const geometry=r=>r.items.filter(o=>o.z<LEG*15).map(o=>[o.kind,o.x,o.z,o.gem,o.wing,o.drum,o.tram,o.guide]);
  for(const [next,old] of [['ponti','ali'],['ponti-guida','ali-guida']]){
    for(let i=0;i<24;i++)assert.deepEqual(geometry(course(next,i,15)),geometry(course(old,i,15)));
  }
});

test('Ponti · il bivio ritorna entro tre città senza sacrificare le tre note e il cristallo',()=>{
  for(const name of ['ponti','ponti-guida'])for(let i=0;i<24;i++){
    const r=course(name,i,256);
    const roofs=r.bridges.map(b=>Math.floor(b.z/LEG));
    const gems=new Set(r.items.filter(o=>o.gem).map(o=>Math.floor(o.z/LEG)));
    const songs=r.songs.filter(s=>s.z<LEG*256);
    assert.equal(songs.length,256);
    assert.ok(r.items.every((o,n)=>!n||r.items[n-1].z<=o.z));
    for(let n=0;n<songs.length;n++){
      const s=songs[n];
      assert.equal(Math.floor(s.z/LEG),n);
      assert.equal(Math.floor(s.at[2]/LEG),n);
      assert.ok(gems.has(n));
      assert.ok(s.drum.z-s.readyAfter>.8*speedForLeg(n));
    }
    const gaps=[];
    assert.equal(roofs[0],0);
    for(let j=1;j<roofs.length;j++){
      const gap=roofs[j]-roofs[j-1];
      assert.ok(gap>=1&&gap<=3);
      if(roofs[j-1]>=14){
        assert.ok(gap>=2);
        if(gaps.length>=2)assert.ok(gap!==gaps.at(-1)||gap!==gaps.at(-2));
        gaps.push(gap);
      }
    }
    assert.ok(roofs.at(-1)>=253);
  }
});

function crossing(side,size,slide=false){
  const r=new Run(false,()=>slide?.2:.8,'ponti');
  r.bridges=[];r.songs=[];r.items=[];r.speed=size*10;
  r.bridgeIndex=1;
  r.addBridge(16*size,size,side);r.next=Infinity;
  r.items.sort((a,b)=>a.z-b.z);
  const b=r.bridges[0];
  const advance=t=>{
    while(!r.dead&&r.distance<b.z+size*t-.0001)r.tick(1/120,quiet);
    assert.equal(r.dead,'');
  };
  return {r,b,advance};
}

test('Ponti · il cartello rispetta la corsia bloccata e aspetta il superamento della fila precedente',()=>{
  for(const side of [-1,1]){
    const {r,b,advance}=crossing(side,3.3);
    b.readyAfter=b.z-9*b.size;
    advance(-11);assert.equal(r.bridgeHint,'');
    advance(-8);assert.equal(r.bridgeHint,side>0?'rampRight':'rampLeft');
    advance(-1.5);assert.equal(r.bridgeHint,'');
    advance(8);assert.equal(b.up,false);
    assert.equal(r.bridgeHint,'');
    advance(22);assert.equal(r.bridgeHint,'');
  }
  assert.equal(course('ali',0,1).bridgeHint,'');
});

test('Ponti · sul tetto si può seguire ogni freccia anche 400 ms dopo il segnale',()=>{
  for(const side of [-1,1])for(const size of [1,2,3.39])for(const slide of [true,false]){
    const {r,b,advance}=crossing(side,size,slide);
    advance(-11);
    r.input(side>0?'right':'left');
    advance(5.1);
    assert.equal(b.up,true);
    if(b.prize===0){
      assert.equal(r.bridgeHint,side===1?'roofLeft':'roofRight');
      advance(9.1);
      r.input(side===1?'left':'right');
    }
    assert.equal(r.bridgeHint,'');
    advance(14.55);
    assert.equal(r.bridgeHint,slide?'roofDown':'roofUp');
    advance(18.55);
    r.input(slide?'down':'up');
    assert.equal(r.bridgeHint,'');
    advance(34);
    assert.equal(r.stamps,1);
    assert.equal(r.bumped,false);
  }
});

test('Ponti · si può riaprire una corsa lunga dai soli gesti anche dopo il cambio di ritmo',()=>{
  const seed=42,inputs=[],run=new Run(false,rng(seed),'ponti',23);
  let tick=0;
  // Follow the centre under each arch and avoid the first lane of each drum.
  while(tick<36000&&!run.dead){
    const row=run.items.find(o=>o.kind!=='star'&&!o.done&&o.level===undefined);
    let direction;
    if(row&&(row.z-run.distance)/run.speed<.5){
      const route=run.items.find(o=>o.route&&o.z<row.z&&o.z>row.z-9);
      const lane=row.entry?0:row.drum?(row.x===run.lane?row.x+row.dir:run.lane):route?.x;
      if(lane!==undefined&&lane!==run.lane)direction=lane>run.lane?'right':'left';
      else if(!row.entry&&!row.drum&&!run.jump&&!run.duck){
        const obstacle=run.items.find(o=>o.z===row.z&&o.x===run.lane);
        if(obstacle)direction=obstacle.kind==='pot'?'up':'down';
      }
    }
    if(direction){inputs.push([tick,direction]);run.input(direction);}
    run.tick(1/120,quiet);tick++;
  }
  assert.equal(run.dead,'');
  assert.ok(run.leg>20);
  const job=reconstruct({seed,inputs,city:23,learning:false,tick,course:'ponti'},rng);
  while(!job.advance()){}
  for(const key of ['distance','score','next','nextBridgeLeg','bridgeGap','repeatedGap','notes','leg','lane','stars','bridges','items']){
    assert.deepEqual(job.run[key],run[key],key);
  }
});
