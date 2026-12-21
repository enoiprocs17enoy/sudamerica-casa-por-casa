import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const script=readFileSync(new URL('./salone.js',import.meta.url),'utf8');

async function load(registration){
  const events={},messages=[];
  const onChange=fn=>events.language=fn;
  const env={
    navigator:{serviceWorker:{register:async()=>registration}},isSecureContext:true,
    document:{documentElement:{classList:{toggle(){}}}},
    GameI18n:{locale:'it',onChange},
    addEventListener:(name,fn)=>events[name]=fn,
    MessageChannel:class{
      port1={close(){messages.push('close1');}};
      port2={close(){messages.push('close2');}};
    }
  };
  env.window=env;
  runInNewContext(script,env);
  events.load();
  await new Promise(resolve=>setImmediate(resolve));
  return {change(lang){env.GameI18n.locale=lang;events.language?.(lang);},messages};
}

test('A blocked service worker cannot interrupt a language switch',async()=>{
  for(const reg of [undefined,null,{}, {active:null}]){
    const fixture=await load(reg);
    assert.doesNotThrow(()=>fixture.change('de'));
  }
});

test('Losing the worker during a language change releases the channel and keeps the UI working',async()=>{
  const fixture=await load({active:{postMessage(){throw Error('worker gone');}}});
  assert.doesNotThrow(()=>fixture.change('fr'));
  assert.deepEqual(fixture.messages,['close1','close2']);
});

test('The offline update gets only the requested language, and waits while a new version installs',async()=>{
  const requests=[];
  const worker={active:{postMessage(value){requests.push(JSON.stringify(value));}}};
  const fixture=await load(worker);
  fixture.change('it');fixture.change('ar');
  worker.installing={};fixture.change('id');
  worker.installing=null;worker.waiting={};fixture.change('de');
  assert.deepEqual(requests,[JSON.stringify({action:'language',lang:'ar'})]);
});
