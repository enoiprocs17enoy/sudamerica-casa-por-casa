import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const worker=readFileSync(new URL('../giochi-offline.js',import.meta.url),'utf8');
const page=readFileSync(new URL('../mondiali.html',import.meta.url),'utf8');

async function upgrade(ids){
  const events={},requests=[],removed=[];
  const old='mundocity-games-74.1';
  const previous={match:async()=>Response.json({ids,langs:['en']})};
  let saved;
  const next={
    keys:async()=>[],
    addAll:async files=>requests.push(...files.map(file=>new URL(file.url).pathname)),
    match:async key=>key.endsWith('/mondiali.html')?new Response(page):undefined,
    async put(key,value){
      assert.ok(key.endsWith('/giochi/saved-packs'));
      saved=await value.json();
    }
  };
  const caches={
    keys:async()=>[old],
    open:async name=>name===old?previous:next,
    delete:async name=>removed.push(name)
  };
  const self={location:{href:'https://example.org/giochi-offline.js'},clients:{claim(){}},
    addEventListener(name,fn){events[name]=fn;}};
  runInNewContext(worker,{URL,Request,Response,caches,self});
  for(const name of ['install','activate']){
    let work;
    events[name]({waitUntil(task){work=task;}});
    await work;
    if(name==='install')assert.ok(!removed.includes(old));
  }
  assert.ok(removed.includes(old));
  return {saved,requests};
}

test('Aggiornamento offline da Sprint e Passi conserva Passi e la lingua',async()=>{
  const {saved,requests}=await upgrade(['sprint','passi']);
  assert.deepEqual(saved,{ids:['passi'],langs:['en']});
  assert.ok(requests.includes('/giochi/passi.js'));
  assert.ok(requests.includes('/locales/giochi/en.json'));
  assert.ok(requests.includes('/giochi/clip.js'));
  assert.ok(!requests.some(path=>path.includes('sprint')||path.includes('undefined')));
});

test('Il ritiro dell’unico gioco scaricato non installa altri giochi al suo posto',async()=>{
  const {saved,requests}=await upgrade(['sprint']);
  assert.equal(saved,undefined);
  assert.deepEqual(requests,[]);
});
