import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sheet,seeded} from './arte.js';
import * as tower from './attico.js';

function setup(t){
  const noop=()=>{};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(target,key)=>target[key]??noop});
  const canvases=[];
  const old=globalThis.document;
  globalThis.document={createElement(type){
    assert.equal(type,'canvas');
    const el={getContext:()=>ctx};canvases.push(el);
    return el;
  }};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document;});
  return {ctx,canvases};
}

test('A changed revision clears the backing image and reuses the same canvas',t=>{
  const {ctx,canvases}=setup(t);
  let count=0,clear=0;
  ctx.clearRect=()=>clear++;
  const tile=sheet(1.75),layer={},revision={};
  const paint=(rev,w=53)=>tile(ctx,layer,0,0,w,70,()=>count++,rev);
  paint(revision);paint(revision);paint({});paint({},65);
  assert.equal(clear,2);
  assert.equal(count,3);
  assert.equal(canvases.length,1);
  assert.equal(canvases[0].width,114);
});

test('Even after 300 floors, the tower keeps 15 detailed floors, one moving layer and a bounded overview',t=>{
  const {ctx,canvases}=setup(t);
  const s=tower.create(seeded(73)),tile=sheet(1.75);
  s.pad=78;s.tail=42;s.reduced=true;
  for(let i=0;i<300;i++){
    s.lock=0;s.offset=0;s.time=i;tower.act(s);s.lock=0;s.rise=0;tower.draw(ctx,s,tile);
  }
  assert.equal(s.n,300);
  assert.equal(canvases.filter(c=>c.width===371&&c.height===228).length,16);
  const before=canvases.length;
  s.over='fine';
  for(let i=1;i<=35;i++){s.endingView=i/35;tower.draw(ctx,s,tile);}
  assert.equal(canvases.length,before+1);
  assert.ok(canvases.at(-1).height<=1470);
  assert.ok(canvases.at(-1).width<=770);
});
