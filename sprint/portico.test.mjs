import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,MAGNET,WING_BONUS,speedForLeg} from './corsa.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
// Isolate a portico at the speed of a given city. Only use normal
// steering inputs once the two routes have been built.
function portico(city,side,leg=0,street=false,course='portale'){
  const r=new Run(false,rng(73),course,(city+24-leg%24)%24);
  r.items=[];r.bridges=[];r.bands=[];r.songs=[];r.bridgeIndex=0;
  r.leg=leg;r.speed=speedForLeg(leg);r.distance=leg*LEG+30;
  r.x=r.lane=street?0:side;
  r.addBridge(r.distance,r.speed/10,side);
  r.items.sort((a,b)=>a.z-b.z);
  r.next=Infinity;
  const b=r.bridges[0],events=[];
  const to=phase=>{
    while((r.distance-b.z)/b.size<phase-1e-6&&!r.dead)
      r.tick(1/120,e=>events.push(e));
    assert.equal(r.dead,'');
  };
  const turn=x=>{
    if(r.lane!==x)r.input(r.lane<x?'right':'left');
    assert.equal(r.lane,x);
  };
  return {r,b,to,turn,events};
}

test('Portico · la stella lascia il tempo per gli anelli sul tetto o il tram lampo in strada',()=>{
  for(let city=0;city<24;city++)for(const side of [-1,1])for(const leg of [0,5,45,300])for(const street of [false,true]){
    const {r,b,to,turn,events}=portico(city,side,leg,street);
    assert.equal(r.porticoHint,'');
    to(2.5);
    assert.equal(r.porticoHint,street?'wingDown':'wingUp');
    r.input(street?'down':'up');
    assert.equal(r.porticoHint,'launchReady');
    to(8);
    assert.equal(r.porticoHint,'');
    assert.equal(r.wings,1);
    assert.equal(r.porticoAt,r.wingAt);
    if(street){
      to(11.1);turn(-side);
      to(24.5);turn(0);
    }else{
      turn(b.enter);
      to(13.7);turn(b.prize);
      to(17);r.input(b.slide?'down':'up');
    }
    to(30);
    assert.equal(street?r.flashes:r.pairs,1);
    assert.equal(events.filter(e=>e==='wing').length,1);
  }
});

test('Portico · la freccia suggerisce solo gesti che funzionano anche al primo e ultimo istante',()=>{
  for(const leg of [0,5,45,300])for(const street of [false,true]){
    let frames=0;
    for(let i=1;i<=86;i++){
      const {r,to}=portico(2,-1,leg,street);
      to(i/12);
      if(!r.porticoHint.startsWith('wing'))continue;
      frames++;
      r.input(street?'down':'up');to(8);
      assert.equal(r.wings,1,'passo '+i+' alla tappa '+leg);
    }
    assert.ok(frames>=41);
  }
});

test('Portico · il premio è facoltativo e le vecchie sfide conservano i punti',()=>{
  for(const street of [false,true])for(const move of ['up','down','']){
    const now=portico(0,1,0,street),old=portico(0,1,0,street,'slancio');
    for(const {r,to} of [now,old]){
      to(2.5);
      if(move)r.input(move);
      to(8);
    }
    const won=Number(move===(street?'down':'up'));
    assert.equal(old.r.porticoHint,'');
    assert.equal(old.r.wings,0);
    assert.equal(now.r.wings,won);
    assert.equal(now.r.chain,old.r.chain);
    assert.equal(now.r.stars,old.r.stars+won*WING_BONUS);
    assert.equal(now.r.score,old.r.score+won*WING_BONUS*old.r.multiplier*old.r.starValue);
  }
});

test('Portico · la calamita raccoglie la stella normale ma non guadagna il bonus da lontano',()=>{
  const {r,to,turn}=portico(0,1,0,true);
  to(1.5);r.magnet=MAGNET;turn(-1);r.input('down');
  assert.equal(r.porticoHint,'');
  to(8);assert.ok(r.pulled);assert.equal(r.wings,0);
  assert.equal(r.porticoAt,undefined);
});
