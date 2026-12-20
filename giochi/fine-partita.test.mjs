import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const script=readFileSync(new URL('./fine-partita.js',import.meta.url),'utf8');

function screen(t){
  t.mock.timers.enable({apis:['Date','setTimeout']});
  const listeners={};
  const window={addEventListener:(type,fn)=>listeners[type]=fn};
  const button={inert:false};
  const root={isConnected:true,dataset:{},contains:el=>el===button,querySelectorAll:()=>[button]};
  runInNewContext(script,{window,document:window,setTimeout,clearTimeout,performance:{now:Date.now}});
  function send(type,props={}){
    let blocked=false;
    listeners[type]({target:button,preventDefault(){},stopPropagation(){blocked=true;},...props});
    return blocked;
  }
  return {root,button,protect:window.FinePartita,send,tick:ms=>t.mock.timers.tick(ms)};
}

test('Prima il risultato, poi il menu. Un clic esterno resta libero',t=>{
  const {root,button,send,protect,tick}=screen(t);
  protect(root);
  assert.equal(root.dataset.resultLock,'score');
  assert.equal(send('click',{target:{}}),false);
  assert.ok(send('touchend'));
  tick(800);
  assert.equal(root.dataset.resultLock,'waiting');
  tick(299);
  assert.ok(button.inert&&send('click'));
  tick(1);
  assert.equal(root.dataset.resultLock,undefined);
  assert.equal(button.inert,false);
  assert.equal(send('click'),false);
});

test('Contatti iniziati prima della sconfitta, più dita e tocchi ripetuti',t=>{
  const {root,button,send,protect,tick}=screen(t);
  send('pointerdown',{pointerId:1});
  protect(root);
  send('pointerdown',{pointerId:2});
  tick(1600);
  send('pointercancel',{pointerId:2});
  tick(800);
  assert.ok(button.inert);
  send('pointerup',{pointerId:1});
  for(let i=3;i<9;i++){
    tick(280);
    send('pointerdown',{pointerId:i});
    send('pointerup',{pointerId:i});
    assert.ok(send('click'));
  }
  tick(399);
  assert.ok(button.inert);
  tick(1);
  assert.equal(button.inert,false);
});

test('Invio e spazio richiedono un rilascio o la perdita del focus',t=>{
  const {root,button,send,protect,tick}=screen(t);
  for(const key of ['Enter',' ']){
    send('keydown',{key});
    protect(root);
    tick(1500);
    assert.ok(button.inert);
    send(key==='Enter'?'keyup':'blur',{key});
    tick(400);
    assert.equal(button.inert,false);
  }
});

test('Il voto successivo ha solo una breve protezione. Uscire non blocca un altro gioco',t=>{
  const {root,button,send,protect,tick}=screen(t);
  protect(root,true);
  tick(250);
  assert.ok(send('click'));
  tick(70);
  assert.equal(button.inert,false);
  protect(root);
  root.isConnected=false;
  tick(800);
  assert.equal(send('click'),false);
});
