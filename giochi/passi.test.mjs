import test from 'node:test';
import assert from 'node:assert/strict';
import * as game from './passi.js';
import {seeded} from './arte.js';
import {step,playback} from './traccia.js';
import './circuito.js';
import {readFileSync} from 'node:fs';

function setup(phase){
  const s=game.create(seeded(97));
  s.reduced=true;
  const river=s.lanes[1];
  Object.assign(river,{type:'water',bridge:true,speed:1,offset:8,gap:20});
  // No log near the centre, so a safe landing must be on the bridge.
  s.time=phase+4.8-river.i;
  return s;
}
function advance(s,frames){
  for(let i=0;i<frames&&!s.over;i++)step(game,s,1/60);
}

test('Passi · la spunta lascia il tempo di atterrare, anche con una scivolata in corso',()=>{
  let shown=0;
  for(let f=0;f<288;f++){
    const phase=f/60;
    const s=setup(phase);
    const signal=game.bridgeSignal(s.lanes[1],s.time);
    assert.equal(game.info(s).includes('✓'),signal==='open');
    assert.equal(game.info(s).includes('Aspetta'),signal==='closing');
    if(signal!=='open')continue;
    shown++;
    advance(s,12);
    game.act(s,0,0);advance(s,13);
    assert.equal(s.lanes[1].held,true);
    assert.equal(s.over,'');
    const slide=setup(phase);
    slide.x=-2;slide.lanes[0].ice=true;
    game.act(slide,0,0,60,0);
    assert.ok(slide.jump.slide);
    game.act(slide,0,0);advance(slide,32);
    assert.equal(slide.x,0);assert.equal(slide.row,1);
    assert.equal(slide.lanes[1].held,true);assert.equal(slide.over,'');
  }
  assert.ok(shown>=98&&shown<=100);
});

test('Passi · la clessidra arriva prima del ritiro, il ponte occupato resta fermo',()=>{
  const s=setup(2.6);
  assert.equal(game.bridgeSignal(s.lanes[1],s.time),'closing');
  assert.match(game.info(s),/Aspetta/);
  game.act(s);advance(s,12);
  assert.match(s.over,/fiume/);
  const a=setup(1);
  game.act(a);advance(a,420);
  assert.equal(a.over,'');assert.equal(a.lanes[1].held,true);
  assert.equal(game.bridgeSignal(a.lanes[1],a.time),'open');
});

test('Passi · la segnalazione del treno e dei due salti ha precedenza sul suggerimento del ghiaccio',()=>{
  const s=game.create(seeded(73));
  s.row=8;s.lanes[8].ice=true;
  for(const sign of [-1,1]){
    s.lanes[9].speed=8.16*sign;s.lanes[9].offset=-12*sign;
    assert.match(game.info(s),/Treno in arrivo/);
    s.lanes[9].offset=10*sign;
    assert.equal(game.info(s),'Attraversa · 2 tocchi');
  }
});

function track(offset=-12){
  const s=game.create(seeded(73));
  s.reduced=true;s.top=s.row=8;s.lanes[9].offset=offset;
  return s;
}

test('Passi · due tocchi col via libera attraversano il binario in entrambe le direzioni del treno',()=>{
  let clear=0;
  for(const speed of [8.16,-8.16,10.61,-10.61])for(let n=0;n<156;n++)for(let x=-3;x<=3;x++){
    const s=track(n/4);
    s.x=x;s.lanes[9].speed=speed;
    if(game.alarm(s)){
      assert.match(game.info(s),/Aspetta/);
      continue;
    }
    clear++;
    assert.match(game.info(s),/Attraversa/);
    advance(s,12);
    game.act(s);
    assert.match(game.info(s),/Tocca/);
    advance(s,7);
    game.act(s);
    advance(s,16);
    assert.equal(s.over,'');
    assert.equal(s.row,10);
    assert.equal(s.x,x);
  }
  assert.ok(clear>1400);
});

test('Passi · sul binario il messaggio cambia prima del treno, un solo allarme per passaggio',()=>{
  const s=track(12);
  s.lanes[7].type='park';
  assert.equal(game.alarm(s),null);
  game.act(s);advance(s,11);
  assert.equal(game.info(s),'Tocca per uscire dai binari');
  const rail=s.lanes[s.row-s.lanes[0].i];
  rail.offset=-16;
  const first=game.alarm(s);
  assert.equal(first,rail);
  assert.equal(game.info(s),'Treno! Tocca subito');
  game.act(s,0,0,0,60);advance(s,11);
  assert.equal(s.row,8);
  assert.equal(game.info(s),'Treno in arrivo · Aspetta');
  game.act(s,0,0,0,60);advance(s,11);
  assert.equal(game.alarm(s,first),first);
  let prev=first,count=0;
  game.act(s);advance(s,11);
  assert.equal(s.row,8);
  for(let i=0;i<320;i++){
    const next=game.alarm(s,prev);
    if(next&&next!==prev)count++;
    prev=next;advance(s,1);
  }
  assert.equal(count,1);
});

test('Passi · tornando sui binari non si invita a saltare nel ghiaccio rotto o oltre il limite',()=>{
  const s=track(12);
  s.row=s.top=10;s.lanes[10].ice=true;
  game.act(s,0,0,0,60);
  assert.deepEqual(s.lanes[10].broken,[0]);
  assert.match(game.info(s),/Scorri indietro/);
  advance(s,11);
  s.top=12;
  assert.equal(game.info(s),'Ghiaccio rotto · Scorri a destra');
  s.top=10;s.lanes[8].broken=[0];
  assert.equal(game.info(s),'Ghiaccio rotto · Scorri a destra');
  s.lanes[8].broken=[1];
  assert.match(game.info(s),/Scorri indietro/);
  game.act(s,0,0,0,60);advance(s,11);
  assert.equal(s.row,8);
  assert.equal(s.over,'');
});

test('Passi · due tocchi solo se si possono ricevere entrambi, poi resta un salto solo',()=>{
  const s=track(10);
  s.row=7;s.lanes[7].type='park';
  game.act(s);
  assert.doesNotMatch(game.info(s),/2 tocchi/);
  advance(s,11);
  assert.equal(game.info(s),'Attraversa · 2 tocchi');
  game.act(s);advance(s,5);
  assert.equal(game.info(s),'Tocca per uscire dai binari');
  game.act(s);
  assert.equal(game.info(s),'Salto in corso');
  advance(s,18);
  assert.equal(s.row,10);
  assert.equal(s.over,'');
});

test('Passi · il treno è segnalato già mentre si arriva sulla sponda',()=>{
  const s=track(-12);
  s.row=7;s.lanes[7].type='park';
  const rail=s.lanes[9];
  assert.equal(game.alarm(s),null);
  game.act(s);advance(s,1);
  assert.equal(game.alarm(s),rail);
  assert.match(game.info(s),/Aspetta/);
  advance(s,10);assert.equal(game.alarm(s,rail),rail);
});

test('Passi · dopo il ritorno dal ghiaccio rotto si attraversa da un altro punto',()=>{
  const s=track(8);s.row=s.top=10;
  s.lanes[10].ice=true;
  game.act(s,0,0,0,60);advance(s,7);
  game.act(s,0,0,0,60);advance(s,15);
  assert.equal(s.row,8);
  assert.equal(game.info(s),'Ghiaccio rotto · Scorri a destra');
  game.act(s,0,0,60,0);advance(s,11);
  assert.equal(s.x,1);
  assert.equal(game.info(s),'Attraversa · 2 tocchi');
  game.act(s);advance(s,5);game.act(s);advance(s,17);
  assert.equal(s.row,10);assert.equal(s.over,'');
});

test('Passi · il percorso laterale evita bordi e buchi anche dopo una scivolata',()=>{
  for(const ice of [true,false])for(let x=-3;x<=3;x++)for(let mask=0;mask<128;mask++){
    if(!(mask&1<<(x+3)))continue;
    const s=track(8);s.x=x;
    s.lanes[8].ice=ice;
    s.lanes[8].broken=ice&&x!==-1?[-1]:[];
    const holes=s.lanes[10].broken=[];
    for(let i=-3;i<=3;i++)if(mask&1<<(i+3))holes.push(i);
    const msg=game.info(s);
    assert.match(msg,/Ghiaccio rotto/);
    const options=[-1,1].map(side=>x+side*(ice&&Math.abs(x+side*2)<=3?2:1))
      .filter(n=>Math.abs(n)<=3&&!holes.includes(n)&&!s.lanes[8].broken.includes(n));
    if(!options.length){assert.match(msg,/Non saltare/);continue;}
    assert.match(msg,/Scorri a (destra|sinistra)/);
    game.act(s,0,0,msg.endsWith('destra')?60:-60,0);advance(s,18);
    assert.ok(options.includes(s.x));
    assert.equal(s.over,'');
    assert.equal(game.info(s),'Attraversa · 2 tocchi');
  }
});

test('Passi · la sconfitta distingue un salto davanti al treno da una sosta sui binari',()=>{
  const early=track(-1);
  game.act(early);advance(early,12);
  assert.match(early.over,/atterrato davanti al treno/);
  const late=track(9);game.act(late);advance(late,300);
  assert.match(late.over,/treno ti ha preso sui binari/);
});

const guarded={...game,create:game.crossings};
const arrival=[0,11,22,44,55,66,77,88,99,110,121,132];
function atRail(engine=guarded,more=[]){
  const events=[...arrival,...more].map(t=>[t,0,-60]);
  const run=playback(engine,'passi',292,events);
  run.s.reduced=true;
  return run;
}

test('Passi · due salti dopo il treno conservano il ×3 solo nel percorso aggiornato',()=>{
  const classic=atRail(game,[314,325]),now=atRail(guarded,[314,325]);
  for(const t of [143,148,222,313,314,325,336]){
    for(const run of [classic,now])assert.equal(run.play(t),t);
    const {s:a}=classic,{s:b}=now;
    assert.equal(game.protectedCombo(a),0);
    assert.equal(game.protectedCombo(b),t>=148&&t<314?3:0);
    assert.equal(a.time,b.time);
    assert.deepEqual(a.lanes,b.lanes);
    assert.deepEqual(a.jump,b.jump);
    assert.equal(a.row,b.row);
    assert.equal(a.stars,b.stars);
    if(t<325)assert.equal(a.score,b.score);
  }
  assert.deepEqual([classic.s.score,classic.s.combo,classic.s.multiplier],[38,2,1]);
  assert.deepEqual([now.s.score,now.s.combo,now.s.multiplier],[42,16,3]);
});

test('Passi · il rosso sospende solo il tempo della combo ancora raggiungibile',()=>{
  const replay=atRail();
  replay.play(148);
  const s=replay.s,spent=s.time-s.lastPoint;
  assert.equal(s.score,36);
  assert.equal(game.protectedCombo(s),3);
  replay.play(314);
  assert.equal(game.protectedCombo(s),0);
  assert.ok(Math.abs((s.time-s.lastPoint)-spent)<1e-10);
  assert.equal(s.score,36);
  assert.equal(game.info(s),'Attraversa · 2 tocchi');
  replay.play(374);
  game.act(s);advance(s,11);
  assert.equal(s.combo,1);
  assert.equal(s.multiplier,1);
});

test('Passi · la protezione non rianima una serie scaduta, non vale in volo, sui binari o tornando indietro',()=>{
  const run=atRail();run.play(200);
  const s=run.s;
  assert.equal(game.protectedCombo(s),3);
  for(const delta of [{comboWindow:0},{top:s.top+1},{over:'fine'},{lastPoint:s.time-.8},{lastPoint:s.time-1},{jump:{row:s.row+1}}]){
    assert.equal(game.protectedCombo({...s,...delta}),0);
  }
  assert.equal(game.protectedCombo({...s,row:13,top:13}),0);
  const last=s.lastPoint;
  game.act(s,0,0,60,0);
  advance(s,8);
  assert.equal(s.lastPoint,last);
  assert.equal(game.protectedCombo(s),0);
});

test('Passi · il passaggio a livello resta pericoloso anche col lucchetto',()=>{
  const run=atRail();
  run.play(250);
  const s=run.s;
  assert.equal(game.protectedCombo(s),3);
  game.act(s);advance(s,28);
  assert.match(s.over,/treno/);
  assert.equal(game.protectedCombo(s),0);
});

test('Passi · la regola e il lucchetto sono tradotti per tutti i giocatori',()=>{
  const file=locale=>JSON.parse(readFileSync(new URL('../locales/giochi/'+locale+'.json',import.meta.url)));
  for(const {code} of file('manifest').languages){
    if(code==='it')continue;
    const {messages}=file(code);
    for(const key of [game.railRule,'Combo protetta','Treno in arrivo · Aspetta','Attraversa · 2 tocchi']){
      assert.ok(messages[key]?.trim(),code+' '+key);
    }
  }
});
