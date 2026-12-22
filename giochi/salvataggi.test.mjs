import test from 'node:test';
import assert from 'node:assert/strict';
import {merge,vault} from './salvataggi.js';

test('Sync is limited to the six demo teams and explicitly supported games',()=>{
  const data={'mc.vault.key':'private','mc.club.team':'27','votes':1,'mc.club.1.1':{},'mc-prato-v1-28':{},'mc-prato-v1-27-voti':{},'mondo.arcade.unknown.27':{}};
  assert.deepEqual(merge(data,data),{});
  assert.deepEqual(merge({'sprint.score.27':8},{'sprint.score.27':4,'sprint.record.84':30}),{'sprint.score.27':8,'sprint.record.84':30});
});
test('Puzzle sync preserves notes, training and completed games',()=>{
  const key='mc-grattacieli-v1-27-partite';
  const base={seed:42,layout:'A',level:0,id:1,helps:1,updated:1,done:false};
  const move={...base,id:2,updated:2,helps:0,notes:[2,4,0]};
  const other={...base,id:1,seed:43};
  const merged=merge({[key]:[base]},{[key]:[move,other]})[key];
  assert.deepEqual(merged,[{...move,id:1,helps:1},{...other,id:2}]);
  const complete={...base,done:true};
  assert.deepEqual(merge({[key]:[complete]},{[key]:[move]})[key],[complete]);
});
test('Merging local and remote demo scores never adds rewards twice',()=>{
  const k='mondo.arcade.passi.12';
  const a={[k]:{day:'2026-03-19',exp:10,best:71}},b={[k]:{day:'2026-03-20',exp:20,best:20}};
  const expected={[k]:{day:'2026-03-20',exp:20,best:71}};
  assert.deepEqual(merge(a,b),expected);
  assert.deepEqual(merge(expected,b),expected);
});
test('Encrypted saves can be opened on a second device with the matching key only',async()=>{
  const key=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  const first=await vault(key),another=await vault(key),other=await vault('A'.repeat(43));
  assert.equal(another.token,first.token);
  const data={label:'Città 🏠',cells:[4,3,2]},a=await first.seal(data);
  assert.notEqual(a,await first.seal(data));
  assert.deepEqual(await another.read(a),data);
  await assert.rejects(other.read(a));
  await assert.rejects(vault('demo'));
  await assert.rejects(first.seal('a'.repeat(172001)));
});

import {sync} from './salvataggi.js';

test('Un risultato della sfida su un altro telefono non si perde e le stelle non si sommano',()=>{
  const k='mc.club.1.27',a={[k]:{count:4,day:19,stars:10,run:2,best:3,arc:0,skin:1}};
  const b={[k]:{count:2,day:19,stars:10,run:3,best:3,arc:47,skin:2}};
  const both=merge(a,b);
  assert.deepEqual(both[k],{...a[k],arc:47,run:3,won:0});
  assert.deepEqual(merge(both,b),both);
  assert.equal(merge(a,{[k]:{...b[k],day:18}})[k].arc,0);
  assert.deepEqual(merge({'mc.cup.retry.1.27':{events:[]}},{}),{});
});
test('Una griglia chiusa e le versioni diverse sopravvivono ai conflitti',()=>{
  const k='mc-quartieri-v1-27-partite';
  const base={seed:9,layout:'A',level:0,id:3,updated:1,helps:0};
  const newBoard={...base,id:1,version:2,updated:2};
  const complete={...base,id:2,done:true,updated:3};
  const merged=merge({[k]:[base]},{[k]:[newBoard,complete]});
  assert.deepEqual(merged[k],[{...complete,id:3},{...newBoard,id:4}]);
  assert.deepEqual(merge(merged,{[k]:[newBoard,complete]}),merged);
});
test('Se manca spazio durante il ripristino vengono ripristinati dati e collegamento precedenti',async()=>{
  const key=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  const box=await vault(key),payload=await box.seal({'sprint.record.27':88,'sprint.score.27':11});
  const old=globalThis.fetch;
  try{
    const original=[['sprint.record.27','7'],['other','untouched']];
    const store=new Map(original);
    globalThis.localStorage={
      get length(){return store.size;},key:i=>[...store.keys()][i],getItem:k=>store.get(k)??null,
      removeItem:k=>store.delete(k),setItem:(k,v)=>{if(k==='mc.vault.key')throw new Error('quota');store.set(k,v);}
    };
    globalThis.fetch=async()=>Response.json([{rev:1,payload}]);
    await assert.rejects(sync(key,false),/quota/);
    assert.deepEqual([...store],original);
    // A concurrent game changed a score while the server was responding.
    globalThis.fetch=async(_,args)=>{
      if(JSON.parse(args.body).p_sealed)store.set('sprint.record.27','99');
      return Response.json([{rev:1,payload}]);
    };
    await assert.rejects(sync(key,false),/Partita cambiata/);
    assert.equal(store.get('sprint.record.27'),'99');
    assert.equal(store.has('sprint.score.27'),false);
    assert.equal(store.has('mc.vault.key'),false);
  }finally{globalThis.fetch=old;delete globalThis.localStorage;}
});

test('Sync retains previous mistakes and legacy hints on an unfinished board without adding them twice',()=>{
  const key='mc-grattacieli-v1-27-partite';
  const base={seed:42,layout:'A',level:0,id:1,version:2,updated:1,hints:2,errors:3,cells:[2,0],undo:[[0,0,0]]};
  const move={...base,id:8,updated:2,errors:1,hints:0,helps:1,cells:[0,1],undo:[[1,0,0]]};
  for(const [a,b] of [[base,move],[move,base]]){
    const first=merge({[key]:[a]},{[key]:[b]});
    assert.deepEqual(first[key],[{...move,id:a.id,helps:2,errors:3}]);
    assert.deepEqual(merge(first,{[key]:[b]}),first);
  }
  const done={...move,done:true,points:90};
  assert.equal(merge({[key]:[done]},{[key]:[base]})[key][0].errors,1);
  assert.equal(merge({[key]:[base]},{[key]:[{...move,version:1}]})[key].length,2);
});
