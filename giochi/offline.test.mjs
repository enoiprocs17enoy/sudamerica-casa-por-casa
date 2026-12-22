import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const worker=readFileSync(new URL('../giochi-offline.js',import.meta.url),'utf8');
const page=readFileSync(new URL('../mondiali.html',import.meta.url),'utf8');

async function upgrade(ids,legacy=false){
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
  runInNewContext((legacy?'delete Object.hasOwn;\n':'')+worker,{URL,Request,Response,caches,self});
  for(const name of ['install','activate']){
    let work;
    events[name]({waitUntil(task){work=task;}});
    await work;
    if(name==='install')assert.ok(!removed.includes(old));
  }
  assert.ok(removed.includes(old));
  return {saved,requests};
}

test('I browser senza Object.hasOwn conservano solo i pacchetti validi durante un aggiornamento',async()=>{
  const {saved,requests}=await upgrade(['constructor','toString','quartieri','__proto__'],true);
  assert.deepEqual(saved,{ids:['quartieri'],langs:['en']});
  assert.ok(requests.includes('/quartieri.js'));
});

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

test('Sala · gli stili delle griglie e il lettore delle lezioni restano fuori dal primo caricamento',()=>{
  const entry=[...page.matchAll(/<(?:script|link)\b[^>]*\s(?:href|src)="([^"?]+)/g)].map(m=>m[1]);
  for(const name of ['mondiali.js','mondiali.css','giochi/sala.css','voce-guida.js'])assert.ok(entry.includes(name));
  for(const name of ['prato.css','quartieri.css','grattacieli.css','scuola.js','scuola.css','arcade.css'])
    assert.ok(!entry.includes(name),name);
  assert.deepEqual([...page.matchAll(/data-style="([^"]+)"/g)].map(m=>m[1]),
    ['prato','quartieri','arcade','grattacieli','scuola']);
});

test('Offline · scaricare un arcade conserva la voce senza scaricare il lettore delle griglie',async()=>{
  for(const id of ['passi','attico','prismi','ponteggi','tetti','borghi','vortice']){
    const {requests}=await upgrade([id]);
    assert.ok(requests.includes('/voce-guida.js'));
    assert.ok(requests.includes('/giochi/'+id+'.js'));
    assert.ok(!requests.some(r=>/^\/(scuola\.|lezione-|(?:quartieri|prato|arcade|grattacieli)\.css)/.test(r)),id);
  }
});

test('Offline · ogni griglia e torneo include il proprio tutorial anche scaricato da solo',async()=>{
  for(const [id,lesson] of Object.entries({prato:'miccia',quartieri:'quartieri',grattacieli:'grattacieli',guest:'sapori',solo:'sapori'})){
    const {requests}=await upgrade([id]);
    for(const file of ['scuola.js','scuola.css','voce-guida.js','prato.css','arcade.css','lezione-'+lesson+'.js'])
      assert.ok(requests.includes('/'+file),id+' / '+file);
    for(const game of ['quartieri','grattacieli'])assert.equal(requests.includes('/'+game+'.css'),game===id);
    assert.ok(!requests.includes('/giochi/sala.js'));
  }
  const {requests}=await upgrade(['prato','quartieri','grattacieli','guest','solo','passi']);
  assert.equal(new Set(requests).size,requests.length);
});

test('Le funzioni di compatibilità precedono gli script della sala e rispettano quelle native',()=>{
  const code=page.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.ok(page.indexOf(code)<page.indexOf('src="locale-runtime.js'));
  assert.ok(runInNewContext('const own=Object.hasOwn,a=Array.prototype.at,s=String.prototype.at;\n'+code+
    '\nObject.hasOwn===own&&Array.prototype.at===a&&String.prototype.at===s'));
  assert.ok(runInNewContext('delete Object.hasOwn;delete Array.prototype.at;delete String.prototype.at;\n'+code+`
    const inherited=Object.create({foo:1});
    const empty=Object.create(null);empty.foo=1;
    Object.hasOwn(empty,"foo")&&!Object.hasOwn(inherited,"foo")&&
      [5,8,2].at(-2)===8&&[4].at(-2)===undefined&&[4].at(1)===undefined&&
      [4].at()===4&&"level3".at(-1)==="3"&&
      !Object.keys(Array.prototype).includes("at")&&!Object.keys(String.prototype).includes("at")
  `));
});
