import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {remember,compare,runoff,offer,request,result} from './confronto.js';

const entries=Array.from({length:64},(_,i)=>({id:i,name:'Voce '+i}));
function tournament(size,choice){
  const rounds=Array.from({length:6-Math.log2(size)},()=>[]);
  let row=entries.slice(0,size),k=0;
  while(row.length>1){
    const matches=[];
    for(let i=0;i<row.length;i+=2){
      const a=row[i],b=row[i+1];
      matches.push({a,b,winner:choice(k++)?b:a});
    }
    rounds.push(matches);
    row=matches.map(m=>m.winner);
  }
  return rounds;
}

test('Confronto · tutte le 16.384 coppie di tornei da otto, contate per avversari e vincitore',()=>{
  const games=Array.from({length:128},(_,bits)=>tournament(8,i=>bits&(1<<i)));
  // Independent reference by unordered competitor IDs, without slot or round.
  const key=m=>Math.min(m.a.id,m.b.id)+'-'+Math.max(m.a.id,m.b.id);
  for(const a of games){
    const before=remember(a);
    const ids=new Map(a.flat().map(m=>[key(m),m.winner]));
    for(const b of games){
      const common=b.flat().filter(m=>ids.has(key(m)));
      const different=common.filter(m=>ids.get(key(m))!==m.winner);
      const summary=compare(before,b);
      assert.equal(summary.common,common.length);
      assert.equal(summary.same,common.length-different.length);
      const d=different[0];
      assert.deepEqual(summary.first,d?[ids.get(key(d)),d.winner]:undefined);
      assert.deepEqual(summary.champions,[a[5][0].winner,b[5][0].winner]);
    }
  }
});

test('Confronto · i nomi uguali non identificano i partecipanti, le scelte annullate non contano',()=>{
  for(const size of [8,16,32,64]){
    const a=tournament(size,()=>false),b=tournament(size,()=>false);
    const before=remember(a);
    // Same pair, opposite display order, same chosen competitor.
    const m=b.flat()[0];
    [m.a,m.b]=[m.b,m.a];
    a.flat()[0].winner=m.a;
    const identical=compare(before,b);
    assert.equal(identical.common,size-1);
    assert.equal(identical.same,size-1);
    assert.equal(identical.first,undefined);
    m.a={...m.a};
    assert.equal(compare(before,b).common,size-2);
    const opposite=compare(before,tournament(size,()=>true));
    assert.equal(opposite.common,size/2);
    assert.equal(opposite.same,0);
    const split=compare(before,tournament(size,i=>i===1));
    assert.equal(split.champions[0],split.champions[1]);
    assert.deepEqual(split.first,[entries[2],entries[3]]);
    assert.equal(runoff(split.champions),undefined);
  }
});

test('Confronto · niente casa, codici, ordine o dati premio nel promemoria',()=>{
  const game=tournament(16,()=>false);
  for(const m of game.flat())Object.assign(m,{house:'DEMO-0000',xp:88,votes:2,order:42});
  const before=remember(game);
  assert.equal(before.length,15);
  for(const saved of before)assert.deepEqual(Object.keys(saved),['a','b','winner']);
});

const button=(key,s)=>'<button data-do="'+key+'">'+s+'</button>';
const dish=d=>d.name;
test('Finale · la prima scelta resta invisibile, i doppi tocchi non votano due volte',()=>{
  const summary=compare(remember(tournament(8,()=>false)),tournament(8,()=>true));
  const screens=[];
  for(const one of ['leftPick','rightPick'])for(const two of ['leftPick','rightPick']){
    const duel=runoff(summary.champions);
    const view=()=>result(summary,duel,button,dish);
    assert.equal(duel.act(one),false);
    assert.ok(duel.act('ready'));assert.equal(duel.act('ready'),false);
    assert.ok(duel.act(one));assert.equal(duel.stage,'pass');
    assert.equal(duel.act(one),false);
    assert.equal(duel.winner,undefined);
    const neutral=view();
    assert.ok(!neutral.includes('Voce'));
    assert.ok(duel.act('ready'));
    screens.push(neutral+view());
    assert.ok(duel.act(two));assert.equal(duel.stage,'done');
    assert.equal(duel.winner,one===two?summary.champions[Number(one==='rightPick')]:null);
    assert.equal(duel.act(two),false);
  }
  assert.equal(new Set(screens).size,1);
});

test('Confronto · tutti i passaggi sono tradotti, anche il pareggio e il primo disaccordo in finale',()=>{
  const scenes=[offer(button),request(button)];
  const base=remember(tournament(8,()=>false));
  for(const pick of [()=>false,()=>true,i=>i===1,i=>i===6]){
    const snapshot=compare(base,tournament(8,pick));
    const show=d=>scenes.push(result(snapshot,d,button,()=>''));show();
    for(const key of ['leftPick','rightPick']){
      const duel=runoff(snapshot.champions);
      if(!duel)continue;
      show(duel);
      for(const k of ['ready','leftPick','ready',key]){duel.act(k);show(duel);}
    }
  }
  const texts=new Set(scenes.flatMap(h=>h.split(/<[^>]+>/)).filter(s=>/\p{L}/u.test(s)));
  for(const l of ['ar','de','en','es','fr','id','ja','pt-BR','zh-Hans']){
    const {messages}=JSON.parse(readFileSync(new URL('../locales/giochi/'+l+'.json',import.meta.url)));
    for(const text of [...texts,'Gioca in due','Confronto non disponibile.'])assert.ok(messages[text],l+' · '+text);
  }
});
