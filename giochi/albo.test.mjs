import test from 'node:test';
import assert from 'node:assert/strict';
import {records,route} from './albo.js';

const countries=['IT','JP','MX'];
const catalog=Array.from({length:64},(_,i)=>({name:'Piatto '+i,code:countries[i%2],index:i}));
const read=rows=>records(rows,catalog,countries);
function entry(index=0){
  let slot=index;
  const games=[];
  for(let n=64;n>1;n/=2){
    for(let i=0;i<n;i+=2){
      const first=i+1!==slot;
      games.push(n===2?[0,0,first]:first?[8,3,true]:[3,8,false]);
    }
    slot=Math.floor(slot/2);
  }
  return {date:1700000000000,dishes:catalog.map(d=>[d.name,d.code]),games};
}

test('Albo · tutti i 64 percorsi arrivano al campione salvato anche con finale 0–0',()=>{
  for(let index=0;index<64;index++){
    const source=read([entry(index)]).editions[0].open(),path=route(source);
    assert.equal(path.length,6);
    path.forEach(({round,slot,opponent,won,other},i)=>{
      assert.equal(round,i);
      assert.equal(slot,index>>(i+1));
      const m=source.history[round][slot];
      assert.equal(m.winner,catalog[index]);
      assert.equal(opponent,m.winner===m.a?m.b:m.a);
      assert.deepEqual([won,other],i===5?[0,0]:[8,3]);
    });
  }
});

test('Albo · una scheda danneggiata non fa perdere le altre edizioni o la numerazione',()=>{
  const broken=entry();
  broken.games[7]=[1,2,true];
  const rows=[entry(5),null,broken,entry(6),{date:1,dishes:[],games:[]}];
  const copy=structuredClone(rows);
  const a=read(rows);
  assert.equal(a.skipped,3);
  assert.deepEqual(a.editions.map(e=>e.number),[5,2]);
  assert.deepEqual(a.editions.map(e=>e.open().history[5][0].winner.name),['Piatto 5','Piatto 6']);
  assert.deepEqual(rows,copy);
  assert.throws(()=>read({}));
  assert.equal(read([]).best,null);
});

test('Albo · lo stesso nome in due Paesi ha due medaglieri e il record riapre la sfida esatta',()=>{
  const jp=entry(3),it=entry(3);
  it.dishes[3]=['Piatto 3','IT'];
  it.games[41]=[19,18,true];
  const a=read([jp,it,entry(3)]);
  assert.deepEqual(a.leaders.map(r=>[r.dish.code,r.count]),[['JP',2],['IT',1]]);
  assert.equal(a.best.total,37);
  assert.equal(a.best.edition.number,2);
  assert.equal(a.best.round,1);
  assert.equal(a.best.slot,9);
  assert.deepEqual(a.best.edition.open().history[1][9],a.best.m);
});

test('Albo · il tabellone storico riporta solo piatti, Paesi e risultati pubblici',()=>{
  const row=entry(11);
  row.dishes[11]=['Dolce d’estate','MX','foto privata'];
  row.games[62].push('scelta privata');
  row.house='codice privato';
  const a=read([row]),source=a.editions[0].open();
  assert.deepEqual(source.history[5][0].winner,{name:'Dolce d’estate',code:'MX',state:'approved'});
  assert.doesNotMatch(JSON.stringify([a,source,route(source)]),/privat/);
  const invalid=[['<tag>','IT'],['Nome','XX'],['A','JP'],null];
  for(const dish of invalid){
    const bad=entry();
    bad.dishes[9]=dish;
    assert.equal(read([bad]).skipped,1);
  }
  for(const game of [[0,0,1],[0,-1,true],[1.5,2,false],['3',2,true],null]){
    const bad=entry();
    bad.games[41]=game;
    assert.equal(read([bad]).skipped,1);
  }
  assert.equal(read([{...entry(),date:9e15}]).skipped,1);
});
