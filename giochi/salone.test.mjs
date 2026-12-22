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

function localMenu(records={}){
  const reads=[],work=[];
  const env={
    navigator:{},document:{documentElement:{classList:{toggle(){}}}},addEventListener(){},
    Circuito:{teams:[27,95]},ArcadeCity:{get:id=>id==='passi'},
    requestIdleCallback:fn=>work.push(fn),
    localStorage:{getItem:key=>{
      reads.push(key);
      if(records[key]===false)throw Error('Storage disabled');
      return records[key]??null;
    }}
  };
  env.window=env;
  runInNewContext(script,env);
  reads.length=0;
  return {menu:env.Salone,work,reads};
}

test('Recent games only read local demo progress and skip tournaments and unrelated houses',()=>{
  const game={id:1,level:2,cells:[0,1],layout:'saved'};
  const records={'mc-quartieri-v1-95-partite':JSON.stringify([{...game,done:true},game])};
  const {menu,reads}=localMenu(records);
  for(const id of ['guest','solo','dev','unknown'])assert.equal(menu.unfinished(id,95),false);
  assert.equal(menu.unfinished('passi',13),false);
  assert.deepEqual(reads,[]);
  assert.equal(menu.unfinished('quartieri',95),true);
  assert.deepEqual(reads,Object.keys(records));
  for(const entry of [[{...game,done:true}],[{...game,cells:null}],[{...game,level:8}],{},[]]){
    records['mc-quartieri-v1-95-partite']=JSON.stringify(entry);
    assert.equal(menu.unfinished('quartieri',95),false);
  }
  records['mc-prato-v1-27-partite']=false;
  assert.equal(menu.unfinished('prato',27),false);
});

test('Local arcade indicators ignore incomplete or oversized saves',()=>{
  const key='mondo.arcade.passi.27.continue2';
  const save={seed:42,score:1,events:[[0,20,20]],tick:40};
  const records={[key]:JSON.stringify(save)};
  const {menu}=localMenu(records);
  assert.equal(menu.unfinished('passi',27),true);
  for(const fields of [{tick:-1},{tick:216001},{events:[]},{events:[[0,1,null]]},
    {events:Array(24001).fill([0,2,2])},{events:[[0,0]]},{score:-1},{seed:'bad'}]){
    records[key]=JSON.stringify({...save,...fields});
    assert.equal(menu.unfinished('passi',27),false);
  }
  records[key]='{';
  assert.equal(menu.unfinished('passi',27),false);
});

test('Progress lookup yields between cards and stops when the lobby closes',()=>{
  const {menu,work,reads}=localMenu({
    'mc.sala.recent':'["prato","prato","solo","passi","guest"]',
    'mc-prato-v1-95-partite':'[{"id":2,"level":2,"cells":[0],"layout":"saved"}]'
  });
  const games=['prato','passi','guest','solo'].map(action=>({action}));
  const cards=Array.from(menu.recent(games),game=>{
    const small={};
    return {small,isConnected:true,dataset:{do:game.action},querySelector:()=>small,
      classList:{toggle:(name,value)=>small[name]=value}};
  });
  assert.deepEqual(cards.map(c=>c.dataset.do),['prato','solo','passi']);
  reads.length=0;
  menu.markRecent({querySelectorAll:()=>cards});
  assert.deepEqual(reads,[]);
  work.shift()();
  assert.equal(cards[0].small.textContent,'In corso');
  assert.equal(cards[0].small['has-save'],true);
  work.shift()();
  assert.equal(cards[1].small.textContent,'Gioca');
  cards[2].isConnected=false;
  work.shift()();
  assert.deepEqual(reads,['mc-prato-v1-27-partite','mc-prato-v1-95-partite']);
  assert.equal(work.length,0);
});
