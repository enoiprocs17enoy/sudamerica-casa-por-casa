// Run from the repository root with Node 22.7+ via node --test sprint/corsa.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,LEG,CLIMB,EDGE,ROOF,rampHeight,speedForLeg,reconstruct} from './corsa.js';
import {cities} from './citta.js';
import {street} from './strada.js';
import {Athlete} from './atleta.js';
import {beginPoses} from './spazio.js?v=6';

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
  for(const course of ['','debutto','festa','scuola','portici']){
    const live=new Run(false,seed19(record.seed),course);
    advance(live,120);live.input('left');advance(live,90);
    const job=reconstruct(course?{...record,course}:record,seed19);
    while(!job.advance()){}
    assert.deepEqual(JSON.parse(JSON.stringify(job.run)),JSON.parse(JSON.stringify(live)));
  }
  assert.equal(reconstruct({...record,course:'other'},seed19),undefined);
});

function crossing(side=1,top=true,variant=0,size=1){
  const run=new Run(false,()=>variant,'portici');
  run.items=[];run.bridges=[];run.speed=size*10;
  run.bridgeIndex=variant?1:0;
  run.addBridge(12,size,side);run.next=Infinity;
  run.items.sort((a,b)=>a.z-b.z);
  run.lane=run.x=top?side:0;
  const bridge=run.bridges[0],events=[];
  const to=t=>{
    while(!run.dead&&run.distance<bridge.z+t*size-1e-5)
      run.tick(1/120,e=>events.push(e));
  };
  return {run,bridge,events,to};
}
test('Portico · la strada e il tetto hanno premi e collisioni separati',()=>{
  for(const size of [1,1.8,3.35])for(const side of [-1,1]){
    for(const variant of [0,.3,.8]){
      const {run,bridge,to,events}=crossing(side,true,variant,size);
      to(5);
      assert.equal(bridge.up,true);
      assert.ok(Math.abs(run.elevation-rampHeight(5))<.05);
      assert.ok(run.slope>0);
      if(bridge.prize===0)run.input(side===1?'left':'right');
      assert.equal(run.x,side);
      to(17.5);
      assert.equal(run.x,bridge.prize);
      assert.equal(run.elevation,ROOF);assert.equal(run.slope,0);
      run.input(bridge.slide?'down':'up');
      to(EDGE+2);
      assert.equal(run.dead,'');
      assert.ok(run.elevation>0&&run.elevation<ROOF);
      assert.equal(events.filter(x=>x==='gem').length,1);
      assert.equal(run.stars,8);assert.equal(run.chain,8);
      to(37);assert.equal(run.bridges.length,0);
      assert.equal(run.elevation,0);assert.equal(run.drop,0);
      const ground=crossing(side,false,variant,size);
      ground.to(11);ground.run.input(side===1?'left':'right');
      ground.to(19);ground.run.input(side===1?'right':'left');
      ground.to(37);
      assert.equal(ground.run.dead,'');assert.equal(ground.run.elevation,0);
      assert.equal(ground.run.stars,8);assert.equal(ground.run.chain,8);
      assert.equal(ground.events.includes('gem'),false);
      assert.ok(ground.run.score<run.score);
    }
  }
});
test('Portico · chi rinuncia al premio può restare di lato, chi urta la cassetta perde',()=>{
  const straight=crossing(1,false);
  straight.to(37);
  assert.equal(straight.run.dead,'');assert.equal(straight.run.stars,6);
  assert.equal(straight.run.chain,1);
  const free=crossing();
  free.to(36);assert.equal(free.run.dead,'');assert.equal(free.run.multiplier,1);
  const hit=crossing();
  hit.to(CLIMB);hit.run.input('left');hit.to(25);
  assert.equal(hit.run.dead,'pot');assert.equal(hit.run.fruit,true);
  assert.equal(hit.events.at(-1),'hit');
  const late=crossing(1,false);
  late.to(1);late.run.input('right');late.to(CLIMB-2);
  assert.equal(late.run.x,0);assert.equal(late.run.elevation,0);
  late.to(CLIMB+3);assert.equal(late.run.x,1);assert.equal(late.run.elevation,0);
});
test('Portico · la ripresa ricostruisce anche la quota e un cambio corsia in attesa',()=>{
  const inputs=[],r=new Run(false,()=>.2,'scuola');
  const script=[[20.8,'left'],[47.8,'up'],[70.8,'down'],[86.8,'right'],
    [109.2,'up'],[119.5,'left'],[135,'right'],[145.8,'up']];
  let tick=0;
  for(const distance of [136,141,148,157,164]){
    while(r.distance<distance){
      if(r.dead)assert.fail(r.dead);
      if(script.length&&r.distance>=script[0][0]){
        const [,key]=script.shift();
        inputs.push([tick,key]);r.input(key);
      }
      advance(r,1);tick++;
    }
    const job=reconstruct({course:'scuola',seed:123,tick,learning:false,inputs},()=>()=>.2);
    while(!job.advance()){}
    for(const k of ['elevation','x','lane','slope','drop','roofs','score','chain','distance','speed'])
      assert.equal(r[k],job.run[k],k);
    assert.deepEqual(r.bridges,job.run.bridges);
  }
  assert.equal(r.roofs,1);assert.equal(r.elevation,0);
});
test('Portico · le due nuove varianti inseriscono la prima scelta dopo i gesti guidati, prima di 15 s',()=>{
  for(const mode of ['scuola','portici'])for(let seed=1;seed<=256;seed++){
    const r=new Run(false,seed19(seed),mode);
    r.distance=70;r.fill();
    const [b]=r.bridges;
    assert.ok(b.z>90&&b.z<150&&b.first&&!b.slide&&b.prize===0);
    assert.equal(Math.abs(b.side),1);
    assert.ok(r.items.every((o,i,items)=>!i||o.z>=items[i-1].z));
  }
});
