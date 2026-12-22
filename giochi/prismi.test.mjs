import test from 'node:test';
import assert from 'node:assert/strict';
import * as glass from './prismi.js';
import {gesture,playback,step} from './traccia.js';
import {seeded} from './arte.js';
import './circuito.js';

const paired={...glass,create:glass.tandem};
const point=(s,p)=>{
  const d=1-s.z,delay=.38*glass.pace(s)*(.05+.14*d);
  const a=glass.target(p,d-delay),k=(.08+.92*(d-delay))/(.08+.92*d);
  return {x:180+(a.x-180)*k,y:271+(a.y-271)*k};
};
function launch(s,q){
  const [,x,y]=gesture('prismi',0,q.x,q.y);
  glass.act(s,x,y);
}
function play(s,frames){while(frames-->0&&!s.over)step(glass,s,1/60);}
function atPair(seed,n=3){
  const s=glass.tandem(seeded(seed));
  s.active=true;
  // Skip to the requested gate using ordinary queue turnover.
  while(s.n<n){
    s.lights=12;s.z=.999;
    play(s,1);
  }
  s.crash=0;s.lights=12;s.chain=0;
  assert.equal(s.gates[0].pair,1);assert.equal(s.gates[1].pair,2);
  return s;
}

test('Galleria · il doppio tiro attraversa la prima lastra e arriva sulla seconda più tardi',()=>{
  const s=atPair(5),[front,rear]=s.gates;
  s.z=.5;
  const shot=glass.alignment(s);
  assert.ok(shot.ready&&shot.gap<1e-6);
  assert.ok(Math.hypot(shot.aim.x-180,shot.aim.y-271)>45);
  launch(s,shot.aim);
  play(s,9);
  assert.equal(glass.blocked(s,front),null);
  assert.ok(glass.blocked(s,rear));assert.equal(s.doubles,0);
  assert.equal(s.shots.length,1);
  play(s,9);
  assert.equal(glass.blocked(s,rear),null);
  assert.equal(s.shots.length,0);assert.equal(s.doubles,1);
  assert.equal(s.lights,14);
  assert.equal(s.tone,7);
  assert.equal(front.panes[0].holes.length,1);
  assert.equal(rear.panes[0].holes.length,1);
  play(s,200);assert.equal(s.chain,2);
});
test('Galleria · due tiri separati restano validi, sparare in mezzo non garantisce il doppio',()=>{
  const s=atPair(8);
  s.z=.21;
  const early=glass.alignment(s);
  assert.equal(early.ready,false);launch(s,early.aim);play(s,26);
  assert.equal(glass.blocked(s),null);
  assert.ok(glass.blocked(s,s.gates[1]));
  while(s.n===3)play(s,1);
  s.z=.44;launch(s,point(s,glass.blocked(s)));play(s,25);
  assert.equal(glass.blocked(s),null);
  assert.equal(s.lights,13);assert.equal(s.doubles,0);
  const mid=atPair(8);
  mid.z=.5;launch(mid,{x:180,y:271});play(mid,25);
  assert.ok(glass.blocked(mid));assert.ok(glass.blocked(mid,mid.gates[1]));
  assert.equal(mid.doubles,0);
});
test('Galleria · il mirino è affidabile per tutta la finestra, anche al ritmo massimo e a 30 fps',()=>{
  for(const n of [3,8,18,38,108]){
    for(const seed of [8,45]){
      const template=atPair(seed,n);let visible=0;
      for(let z=.12;z<.85;z+=.38*glass.pace(template)/60){
        template.z=z;const link=glass.alignment(template);
        if(!link?.ready)continue;
        visible++;
        const s={...template,gates:structuredClone(template.gates),shards:[],shots:[],low:seed===8};
        launch(s,link.aim);play(s,20);
        assert.equal(s.doubles,1,'arcata '+n+' istante '+z);
      }
      assert.ok(visible>=9);
    }
  }
});
test('Galleria · replay lungo e cambi di qualità conservano sfere, punteggio e doppi tiri',()=>{
  const seed=508,s=glass.tandem(seeded(seed)),events=[];
  let tick=0,last=-1;
  for(;tick<26000&&!s.over&&s.n<300;tick++){
    const p=glass.blocked(s);
    s.low=s.n%2===0;s.reduced=!!(s.n%3);
    if(p&&s.n!==last&&s.z>=.49){
      const q=glass.alignment(s)?.aim??point(s,p);
      events.push(gesture('prismi',tick,q.x,q.y));launch(s,q);last=s.n;
    }
    play(s,1);
  }
  assert.equal(s.chain,300);assert.ok(s.doubles>=40);
  const movie=playback(paired,'prismi',seed,events);
  assert.equal(movie.play(tick),tick);
  for(const key of ['n','score','chain','lights','doubles'])assert.equal(movie.s[key],s[key],key);
  assert.equal(glass.create(seeded(seed)).gates[3].pair,undefined);
});

test('Galleria · la riserva ha un limite sulle nuove piste, le precedenti mantengono le sfere',()=>{
  for(const [g,expected] of [[paired,36],[glass,38]]){
    const s=g.create(seeded(5));
    launch(s,point(s,glass.blocked(s)));
    while(s.n===0&&!s.over)play(s,1);
    s.lights=36;
    launch(s,point(s,glass.blocked(s)));play(s,16);
    assert.equal(s.lights,expected);
    assert.equal(!!s.full,g===paired);
  }
});
test('Galleria · la partita guidata conserva i primi tre passaggi e mostra entrambi i fori',()=>{
  const s=glass.tandem(seeded(7123));
  for(const move of [...glass.demo,glass.pairDemo]){
    const hit=.48+(move.wait||0);
    let elapsed=0,pressed=false;
    while(elapsed<hit+move.after+.12){
      elapsed+=1/60;
      if(elapsed<hit&&elapsed>=.48)play(s,1);
      if(elapsed>=hit&&!pressed){
        if(move===glass.pairDemo){
          const link=glass.alignment(s);
          assert.equal(s.n,3);
          assert.ok(link.ready&&Math.hypot(link.aim.x-move.x,link.aim.y-move.y)<4);
        }
        if(!move.skip)glass.act(s,move.x,move.y);
        pressed=true;
      }
      if(elapsed>=hit&&elapsed<hit+move.after)play(s,1);
    }
  }
  assert.equal(s.doubles,1);assert.equal(s.chain,5);assert.equal(s.lights,15);
});

function secondShot(i,center=false,low=false,stock=11){
  const s=glass.tandem(seeded(7123));
  s.low=low;
  launch(s,glass.demo[0]);
  while(!s.n&&!s.over)play(s,1);
  assert.equal(s.lights,11);
  s.lights=stock;
  play(s,i);
  launch(s,center?{x:180,y:271}:glass.target(s.gates[0].panes[0],1-s.z));
  while(s.n===1&&!s.over)play(s,1);
  return s;
}

test('Galleria · il consiglio sul tempo richiede un tiro sul bersaglio, anche in modalità leggera',()=>{
  for(const low of [false,true]){
    const missed=secondShot(134,true,low),tight=secondShot(134,false,low);
    assert.equal(missed.hit,'partial');
    assert.equal(tight.hit,'small');
    assert.equal(tight.loss,3);
    assert.equal(missed.lights,tight.lights);
    assert.equal(secondShot(146,false,low).hit,'flight');
    const clear=secondShot(101,false,low);
    assert.equal(clear.crash,0);
    assert.equal(clear.lights,13);
    assert.equal(clear.hit,undefined);
  }
});

test('Galleria · il riepilogo distingue volo, foro piccolo, mira e vetro mai toccato',()=>{
  for(const [i,center,word] of [[148,false,/in volo/],[134,false,/troppo tardi/],[134,true,/bersaglio/]]){
    const s=secondShot(i,center,false,4);
    play(s,60);
    assert.match(s.over,word);
    assert.equal(s.lights,0);
  }
  const s=glass.create(seeded(5));
  s.active=true;
  play(s,80);
  assert.equal(s.hit,'miss');
  assert.equal(s.loss,3);
});

test('Galleria · i consigli di un urto non si trasferiscono alla lastra seguente',()=>{
  const s=glass.tandem(seeded(4));
  s.z=.94;
  launch(s,glass.target(s.gates[0].panes[0],1-s.z));
  play(s,10);
  assert.equal(s.hit,'small');
  while(s.n<2&&!s.over)play(s,1);
  assert.equal(s.hit,'miss');
  assert.equal(s.lights,5);
});
