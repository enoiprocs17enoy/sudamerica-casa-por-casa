import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pairFor,countries,collect} from './passaporto.js';
import {cities} from './citta.js';

test('le due città di un Paese portano sempre alla stessa cartolina',()=>{
  const names=new Set();
  for(let i=0;i<countries;i++){
    const {first,second}=pairFor('',i);
    assert.equal(first,i);
    assert.equal(second,i+countries);
    assert.equal(cities[first].country,cities[second].country);
    assert.notEqual(cities[first].name,cities[second].name);
    names.add(cities[i].country);
  }
  assert.equal(names.size,12);
});

test('solo due ori diversi sbloccano la cartolina, anche con i vecchi timbri',()=>{
  for(let i=0;i<cities.length;i++){
    const other=(i+countries)%cities.length;
    for(const a of [0,1,2])for(const b of [0,1,2]){
      const raw=collect(collect('',null,i,a),null,other,b);
      const pair=pairFor(raw,i);
      assert.deepEqual(pair,pairFor(raw,other));
      assert.equal(pair.gold,Number(a===2)+Number(b===2));
      assert.equal(pair.missing,pair.gold!==1?undefined:a===2?other:i);
      assert.deepEqual(pairFor(collect(raw,null,i,a),i),pair);
      assert.equal(pairFor(raw,(i+1)%countries).gold,0);
    }
    const joined=collect(collect('',null,i,2),collect('',null,other,2));
    assert.equal(pairFor(joined,i).gold,2);
  }
});

test('un passaporto incompleto o una città inesistente non sbloccano immagini',()=>{
  for(const raw of [null,{},'2'.repeat(23),'2'.repeat(25),'2'.repeat(23)+'X']){
    for(let i=0;i<cities.length;i++)assert.equal(pairFor(raw,i).gold,0);
  }
  for(const city of [undefined,NaN,'0',-1,24,1.5])assert.equal(pairFor('2'.repeat(24),city),undefined);
});

test('sono presenti le istruzioni della raccolta e del salvataggio nelle lingue di gioco',()=>{
  const file=locale=>JSON.parse(readFileSync(new URL('../locales/giochi/'+locale+'.json',import.meta.url)));
  const texts=['Apri','Cartolina','Apri la cartolina','Due timbri d’oro nello stesso Paese sbloccano la cartolina.',
    'Prendi il cristallo e supera l’arco per la cartolina.','Salva immagine','Come si gioca','Timbri d’oro','Riprova con la rete.','Riprova tra poco.'];
  for(const {code} of file('manifest').languages){
    if(code==='it')continue;
    const {messages}=file(code);
    for(const key of texts)assert.ok(messages[key]?.trim(),code+' '+key);
  }
});
