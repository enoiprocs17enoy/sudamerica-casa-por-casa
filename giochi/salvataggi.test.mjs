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
