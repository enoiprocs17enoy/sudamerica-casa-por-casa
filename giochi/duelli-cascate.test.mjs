import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as p from './ponteggi.js';
import * as b from './borghi.js';
import {seeded} from './arte.js';
import {step} from './traccia.js';

test('Ponteggi · la fascia rimane sul prossimo piano anche prima che finisca il colpo',()=>{
  const noop=()=>{};
  const ctx=new Proxy({},{get:(_,key)=>noop});
  for(const reduced of [true,false]){
    const s=p.create(seeded(23));
    s.reduced=reduced;
    for(let n=0;n<128;n++){
      p.act(s,s.pieces[0]===1?90:270);
      assert.equal(s.count,n+1);
      assert.ok(s.debris.length<=(reduced?0:3));
      for(const dt of [0,1/60,.035,.092]){
        if(dt)step(p,s,dt);
        const before=[s.score,s.count,s.enemy,s.battery,s.side,...s.pieces];
        const shown=[];
        p.draw(ctx,s,(_,key,x,y)=>{
          if(key.startsWith('floor')&&y<=351&&y+73>351)shown.push([key,y]);
        });
        assert.deepEqual(shown,[['floor'+s.pieces[0]+'/'+Math.floor(s.count/20)%3,315]]);
        assert.deepEqual([s.score,s.count,s.enemy,s.battery,s.side,...s.pieces],before);
      }
    }
  }
});
test('Ponteggi · il fulmine annuncia la parte veloce del duello anche se il robot ha già un vantaggio',()=>{
  for(const [count,enemy,expected] of [[1,10,1],[20,11.99,.9],[20,12,1.28],[40,0,1.26],[42,6,.96],[60,8,1]]){
    const s=p.create(seeded(64));
    Object.assign(s,{count,enemy,active:true});
    const v=(1.45+.97*(p.pace(s)-1))*expected;
    step(p,s,1/60);
    assert.ok(Math.abs(s.enemy-enemy-v/60)<1e-8);
  }
  for(const ahead of [true,false]){
    const s=p.create(seeded(83));
    Object.assign(s,{count:19,battery:.1,enemy:ahead?19.99:20});
    p.act(s,90);
    assert.equal(s.score,ahead?11:1);
    assert.equal(s.battery===1,ahead);
    assert.equal(s.over,'');
    assert.equal(s.enemy,0);
    assert.equal(s.debris[0].last,true);
    assert.match(p.info(s),/Saetta/);
  }
});
test('Ponteggi · il rivale arriva prima del ventesimo tocco e la sconfitta compare una volta sola',()=>{
  const s=p.create(seeded(5));
  assert.equal(p.resultArt(s),undefined);
  Object.assign(s,{active:true,count:17,enemy:19.99,reduced:true});
  step(p,s,1/60);
  assert.equal(s.tip,'Duello perso · Continua!');
  assert.deepEqual(s.marks,[-1,0,0]);
  assert.equal(s.over,'');
  const label=p.resultArt(s).label;
  assert.match(label,/Duelli vinti · 0\/1 · Robot · 0\/1/);
  const ttl=s.ttl;
  for(let n=0;n<3;n++){
    step(p,s,1/60);p.act(s,s.pieces[0]===1?90:270);
  }
  assert.equal(s.count,20);
  assert.equal(s.score,3);
  assert.ok(s.ttl<ttl);
  assert.equal(p.resultArt(s).label,label);
});

test('Ponteggi · ogni terna perfetta vale una corona, anche con colpi rapidi e movimento ridotto',()=>{
  for(const reduced of [true,false]){
    const s=p.create(seeded(17));
    s.reduced=reduced;
    const play=loss=>{
      for(let j=0;j<20;j++){
        if(j===19&&loss)s.enemy=20;
        p.act(s,s.pieces[0]===1?90:270);
        step(p,s,1/60);
      }
    };
    play(false);play(false);play(false);
    const first=p.resultArt(s);
    assert.deepEqual(s.marks,[1,1,1]);
    assert.equal(s.crowns,1);
    play(false);play(true);play(false);
    assert.equal(s.crowns,1);
    assert.deepEqual(s.marks,[1,-1,1]);
    for(let i=0;i<90;i++)step(p,s,1/60);
    assert.deepEqual(s.marks,[0,0,0]);
    play(false);play(false);play(false);
    assert.deepEqual(s.wins,[3,2,3]);
    assert.equal(s.score,260);
    assert.equal(s.crowns,2);
    assert.equal(s.over,'');
    assert.match(first.label,/3\/3 .*Corone · 1$/);
    assert.equal(p.resultArt(s).label,'Duelli vinti · 8/9 · Robot · 3/3 · Saetta · 2/3 · Turbo · 3/3 · Corone · 2');
  }
});
function village(visit){
  const s=b.create(seeded(1)),rand=seeded(47);
  s.reduced=true;
  for(let t=0;t<3000&&!s.over;t++){
    if(t%38===0)b.act(s,Math.round(45+rand()*270));
    step(b,s,1/60);
    visit(s,t+1);
  }
  return s;
}
test('Borgo · sette fusioni, cinque indicatori al massimo e replay indipendente dalla partita successiva',()=>{
  const end=village((s,t)=>{
    assert.ok(s.chain.length<=5);
    if(t===1)assert.equal(b.highlight(s,t),0);
    if(t===1529){
      assert.deepEqual(s.chain.map(p=>p.n),[3,4,5,6,7]);
      assert.equal(s.chainPoints,124);
      assert.equal(s.score,350);
      assert.equal(b.highlight(s,t),t);
    }
  });
  assert.equal(end.score,645);
  assert.deepEqual(end.bestChain,{count:7,tick:1529});
  assert.equal(b.highlight(end,2851),1559);
  assert.equal(b.highlight(b.create(seeded(1)),2851),0);
});
test('Borgo · il rientro azzera il conto alla rovescia, poi un superamento continuo termina la partita',()=>{
  let last=0;
  const end=village((s,t)=>{
    last=t;
    if(t===2578)assert.ok(s.high>1&&s.high<2);
    if(t===2593)assert.equal(s.high,0);
    if(t<2851)assert.equal(s.over,'');
  });
  assert.equal(last,2851);
  assert.ok(end.high>=2);
  assert.match(end.over,/linea rossa/);
});

test('Ponteggi e Borgo · lato del vaso, bonus e replay disponibili in tutte le lingue della sala',()=>{
  const read=file=>JSON.parse(readFileSync(new URL('../locales/giochi/'+file+'.json',import.meta.url),'utf8'));
  const sides={ar:['اليسار','اليمين'],de:['links','rechts'],en:['left','right'],es:['izquierda','derecha'],
    fr:['gauche','droite'],id:['kiri','kanan'],ja:['左','右'],'pt-BR':['esquerda','direita'],'zh-Hans':['左','右']};
  for(const {code} of read('manifest').languages){
    if(code==='it')continue;
    const {messages:m,templates}=read(code);
    assert.deepEqual([m.sinistro,m.destro],sides[code],code);
    const vase=templates.find(t=>t.source.startsWith('C’era un vaso sul lato {a}'));
    assert.ok(vase.translateSlots.includes('a')&&vase.target.includes('{a}'),code);
    // A numeric slot stops the first /20 from consuming the rival's
    // entire score when both are shown on the same line.
    assert.ok(templates.some(t=>t.source==='Tu {reached}/20'),code);
    for(const name of ['Robot','Saetta','Turbo']){
      const race=templates.find(t=>t.source===name+' {reached}/20');
      assert.equal(race.target,m[name]+' {reached}/20',code+' '+name);
    }
    for(const key of [...p.rules.split('\n'),b.rules,'Duelli vinti','Corone','Robot','Saetta','Turbo','Duello perso · Continua!','↻ Rivedi la cascata migliore','Dopo',
      ...[10,20,30].map(score=>'Duello vinto! +'+score)])assert.ok(m[key]?.trim(),code+' '+key);
  }
});
