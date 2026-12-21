// Run from the repository root with Node 22.7+ via node --test sprint/corsa.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,speedForLeg,reconstruct} from './corsa.js';
import {cities} from './citta.js';
import {street} from './strada.js';
import {Athlete} from './atleta.js';
import {beginPoses} from './spazio.js?v=5';

const advance=(r,n)=>{
  for(let i=0;i<n;i++)r.tick(1/120,()=>{});
};
test('Due giri degli stessi dodici Paesi con città e monumenti diversi',()=>{
  const countries=['Francia','Marocco','Italia','Cina','Inghilterra','Giappone',
    'Emirati Arabi Uniti','Stati Uniti','Argentina','Australia','Grecia','Brasile'];
  assert.deepEqual(cities.map(c=>c.country),countries.concat(countries));
  assert.equal(new Set(cities.map(c=>c.name)).size,24);
  assert.equal(new Set(cities.map(c=>c.landmark)).size,24);
  for(const [i,city] of cities.entries()){
    assert.equal(typeof city.landmark,'function');
    for(let n=0;n<8;n++){
      const {data}=street(i,n%4,n>=4);
      assert(data.length>0&&data.every(Number.isFinite),city.name);
    }
  }
});
test('Cambio di velocità soltanto alla frontiera, senza azzeramento al giro successivo',()=>{
  const r=new Run();
  assert.equal(r.speed,10);
  r.items=[];
  r.next=Infinity;
  for(let leg=1;leg<=cities.length*2;leg++){
    const previous=r.speed;
    r.distance=LEG*leg-.3;
    advance(r,1);
    assert.equal(r.speed,previous);
    advance(r,4);
    assert.equal(r.leg,leg);
    assert.equal(r.speed,speedForLeg(leg));
    assert(r.speed>previous&&r.speed<34);
    assert.equal(r.starValue,Math.round(100*r.speed/10));
  }
});
test('Le stelle mantengono il valore che avevano al momento della raccolta',()=>{
  const r=new Run();
  r.distance=LEG-2;
  r.items=[LEG-1.6,LEG+1.3].map(z=>({kind:'star',x:0,z}));
  r.next=2*LEG;
  advance(r,12);
  assert.deepEqual([r.stars,r.score,r.speed],[1,100,10]);
  advance(r,28);
  assert.deepEqual([r.stars,r.score,r.speed],[2,220,12]);
  advance(r,120);
  assert.equal(r.score,220);
});
test('La prima corsa si ferma a ogni gesto e riparte solo dopo il gesto',()=>{
  const r=new Run(true);
  for(const dir of ['left','up','down']){
    advance(r,650);
    assert.equal(r.cue,dir);
    const before=r.distance;
    advance(r,100);
    assert.equal(r.distance,before);
    r.input(dir);
  }
  advance(r,100);
  assert(!r.learn&&!r.dead&&r.distance>77);
});
test('Un solo cambio per gesto, con salto e scivolata interrompibili',()=>{
  const r=new Run();
  for(const dir of ['right','right','left']){
    r.input(dir);advance(r,40);
    assert.equal(r.x,dir==='right'?1:0);
  }
  r.input('up');advance(r,15);
  assert(r.height>0);
  r.input('down');assert(r.duck>0&&!r.jump);
  r.input('up');assert(r.jump>0&&!r.duck);
});
test('Ogni ostacolo termina la corsa senza la mossa corretta',()=>{
  for(const kind of ['barrier','pot','awning']){
    for(const dir of ['',{barrier:'left',pot:'up',awning:'down'}[kind]]){
      const r=new Run();
      r.items=[{kind,x:0,z:4}];
      if(dir)r.input(dir);
      advance(r,100);
      assert.equal(r.dead,dir?'':kind);
    }
  }
});
test('Raccogliere stelle non modifica i movimenti e non evita le collisioni',()=>{
  const r=new Run();
  r.items=Array.from({length:12},(_,i)=>({kind:'star',x:0,z:1+i}));
  r.items.push({kind:'barrier',x:0,z:14});
  advance(r,150);
  assert.equal(r.stars,12);
  assert.equal(r.height,0);
  advance(r,30);
  assert.equal(r.dead,'barrier');
});
test('Seguendo le stelle si superano tutte e 24 le città anche a velocità elevata',()=>{
  for(let seed=1;seed<=10;seed++){
    let state=seed;
    const r=new Run(false,()=>((state=(state*1664525+1013904223)>>>0)/4294967296));
    let lastZ=-1;
    for(let i=0;i<45000;i++){
      const row=r.items.find(t=>t.kind!=='star'&&!t.done);
      if(!row||row.z-r.distance>12.5){advance(r,1);continue;}
      if(lastZ!==row.z){
        const trail=r.items.find(t=>t.kind==='star'&&t.z>row.z-9&&t.z<row.z);
        assert(trail&&Math.abs(trail.x-r.lane)<=1);
        if(trail.x!==r.lane)r.input(trail.x>r.lane?'right':'left');
        lastZ=row.z;
      }
      const obstacle=r.items.find(t=>t.z===row.z&&t.x===r.lane);
      if(obstacle&&row.z-r.distance<r.speed*.42&&!r.jump&&!r.duck){
        assert.notEqual(obstacle.kind,'barrier');
        r.input(obstacle.kind==='pot'?'up':'down');
      }
      advance(r,1);
      assert(!r.dead);
    }
    assert(r.distance>LEG*cities.length);
  }
});

test('Le scarpe toccano la strada a ogni passo senza attraversarla',()=>{
  let lowest;
  const body=new Athlete({
    add:mesh=>mesh,
    draw(part,matrix){
      if(part!==body.foot)return;
      for(let j=0;j<part.data.length;j+=6){
        const y=matrix[1]*part.data[j]+matrix[5]*part.data[j+1]+matrix[9]*part.data[j+2]+matrix[13];
        lowest=Math.min(lowest,y);
      }
    }
  });
  for(const action of ['','up','down','right']){
    const r=new Run();
    let contacts=0,above=true;
    for(let i=0;i<300;i++){
      if(i===90&&action)r.input(action);
      advance(r,1);
      beginPoses();
      lowest=Infinity;
      body.draw(r,r.clock);
      assert(Number.isFinite(lowest)&&lowest>=0);
      if(above&&lowest<.022)contacts++;
      above=lowest>=.022;
    }
    assert(contacts>=4);
  }
});

test('Resume after a browser close reconstructs the exact run from gestures',()=>{
  const random=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
  const a=new Run(true,random(272));
  const data={tick:348,learning:true,seed:272,inputs:[[77,'left'],[280,'up'],[348,'down']]};
  for(let i=0;i<=data.tick;i++){
    for(const [t,d] of data.inputs)if(t===i)a.input(d);
    if(i<data.tick)a.tick(1/120,()=>{});
  }
  const job=reconstruct(data,random);
  while(!job.advance()){}
  assert.equal(job.frame,data.tick);
  assert.deepEqual(JSON.parse(JSON.stringify(job.run)),JSON.parse(JSON.stringify(a)));
  assert.equal(reconstruct({...data,tick:1e9},random),undefined);
  assert.equal(reconstruct({...data,inputs:[[100,'left'],[91,'up']]},random),undefined);
});

test('Le frecce a contrasto alto indicano il gesto corretto nelle stesse mesh della corsa',async()=>{
  const {props}=await import('./pezzi.js'),{rgb}=await import('./spazio.js');
  const normal=[],strong=[];
  props({add:m=>normal.push(m)});
  const shapes=props({add:m=>{strong.push(m);return m;}},true);
  assert.equal(normal.length,strong.length);
  for(const [name,dx,dy] of [['left',-1,0],['right',1,0],['market',0,1],['pot',0,1],['awning',0,-1],['festival',0,-1],['lantern',0,-1]]){
    const data=shapes[name].data;
    assert.ok(data.every(Number.isFinite));
    const color=rgb('#ffef4f');
    const tip=data.findIndex((v,i)=>i%6===0&&color.every((c,j)=>data[i+3+j]===c));
    assert.ok(tip>=0,name);
    const delta=axis=>data[tip+axis]-(data[tip+6+axis]+data[tip+12+axis])/2;
    assert.ok(delta(0)*dx+delta(1)*dy>.2,name);
  }
});

const seed19=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
test('Sprint · le due nuove corse hanno un itinerario percorribile in tutte le città',()=>{
  for(const course of ['debutto','festa'])for(let seed=1;seed<=8;seed++){
    const r=new Run(false,seed19(seed),course);
    let wave=-1,choices=0,passed=0;
    for(let i=0;i<44500;i++){
      const obstacle=r.items.find(t=>t.kind!=='star'&&!t.done);
      const distance=obstacle.z-r.distance;
      if(distance<12.5&&wave!==obstacle.z){
        const trail=r.items.find(t=>t.route&&Math.abs(t.z+8-obstacle.z)<.001);
        assert.ok(trail&&Math.abs(trail.x-r.lane)<=1);
        if(trail.x!==r.lane)r.input(trail.x>r.lane?'right':'left');
        if(r.items.some(t=>t.shortcut&&Math.abs(t.z-2.6-obstacle.z)<.001))choices++;
        wave=obstacle.z;passed++;
      }
      const here=r.items.find(t=>t.z===obstacle.z&&t.x===r.lane);
      if(here&&distance<r.speed*.4&&!r.jump&&!r.duck){
        assert.notEqual(here.kind,'barrier');r.input(here.kind==='pot'?'up':'down');
      }
      advance(r,1);
      assert.equal(r.dead,'');assert.ok(r.items.length<65);
      if(i===3599){assert.ok(choices>=3);assert.ok(passed>=16);}
    }
    assert.ok(r.distance>LEG*cities.length&&r.longest>=10);
  }
});
test('Sprint · il cristallo sostituisce la stella alla stessa altezza e la serie termina solo su una fila saltata',()=>{
  const r=new Run(false,seed19(7),'festa');
  r.items=[];r.next=Infinity;
  for(let i=1;i<=11;i++){
    r.items.push({z:i*3,x:i===11?1:0,kind:'star'});
    if(i===5)r.items.push({z:i*3,x:-1,kind:'star',gem:true,shortcut:true});
  }
  advance(r,180);
  assert.deepEqual([r.stars,r.score,r.multiplier,r.chain],[5,600,2,5]);
  advance(r,180);
  assert.deepEqual([r.stars,r.score,r.multiplier,r.chain],[10,1700,3,10]);
  advance(r,48);assert.equal(r.chain,0);assert.equal(r.multiplier,1);assert.equal(r.longest,10);
  const a=new Run(false,seed19(19),'festa');
  a.items=[{z:1,x:-1,kind:'star'},{z:1,x:0,kind:'star',gem:true,shortcut:true}];
  a.next=Infinity;advance(a,30);
  assert.deepEqual([a.stars,a.score,a.chain],[1,200,1]);assert.ok(a.distance>2.5);
});
test('Sprint · la guida resta accessibile e i vecchi salvataggi conservano la corsa originale',()=>{
  const guide=new Run(true,seed19(33),'debutto');
  for(const dir of ['left','up','down']){
    advance(guide,670);assert.equal(guide.cue,dir);
    const before=guide.distance;advance(guide,80);assert.equal(guide.distance,before);
    guide.input(dir);
  }
  advance(guide,100);assert.ok(!guide.learn&&!guide.dead);
  const record={seed:98,tick:210,learning:false,inputs:[[120,'left']]};
  for(const course of ['','debutto','festa']){
    const live=new Run(false,seed19(record.seed),course);
    advance(live,120);live.input('left');advance(live,90);
    const job=reconstruct(course?{...record,course}:record,seed19);
    while(!job.advance()){}
    assert.deepEqual(JSON.parse(JSON.stringify(job.run)),JSON.parse(JSON.stringify(live)));
  }
  assert.equal(reconstruct({...record,course:'other'},seed19),undefined);
});
