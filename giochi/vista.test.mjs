import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const env={};
env.window=env;
for(const file of ['grattacieli','grattacieli-ui','scuola'])runInNewContext(read(file+'.js'),env);
let lesson;
env.Impara.register=(_,build)=>lesson=build;
runInNewContext(read('lezione-grattacieli.js'),env);
const {Viale,Grattacieli}=env;
const game=()=>Grattacieli.generate(0,0xdf7ddd29).board;
const seen=v=>Array.from(v.steps.filter(s=>s.visible),s=>s.i);

test('Vista · cambiando lato cambiano sia i tetti visibili sia quelli che coprono gli altri',()=>{
  const b=game(),cells=b.given.slice();
  assert.deepEqual(Array.from(cells.slice(0,8)),[2,1,4,3,1,3,2,0]);
  const left=Viale.sight(b,cells,0),right=Viale.sight(b,cells,1);
  assert.deepEqual(seen(left),[0,2]);assert.deepEqual(seen(right),[3,2]);
  assert.equal(Viale.explain(left),'2 copre 1 · 4 copre 3');
  assert.equal(Viale.explain(right),'4 copre 1, 2');
  cells[7]=4;
  assert.deepEqual(seen(Viale.sight(b,cells,2)),[4,5,7]);
  assert.deepEqual(seen(Viale.sight(b,cells,3)),[7]);
  assert.equal(Viale.explain(Viale.sight(b,cells,3)),'La prima casa copre tutte le altre.');
  assert.deepEqual(seen(Viale.sight(b,cells,14)),[3,7]);
  assert.deepEqual(seen(Viale.sight(b,cells,15)),[7]);
});

test('Vista · regola del massimo su ogni fila possibile, inclusi vuoti e ripetizioni',()=>{
  for(const n of [3,4,5,6]){
    const b={n,road:()=>Array.from({length:n},(_,i)=>i)};
    for(let id=0;id<(n+1)**n;id++){
      const values=Array.from({length:n},(_,i)=>Math.floor(id/(n+1)**i)%(n+1));
      const view=Viale.sight(b,values,0);
      for(const step of view.steps){
        const i=step.i,before=Math.max(0,...values.slice(0,i));
        if(!values[i]){assert.equal(step.visible,undefined);continue;}
        assert.equal(step.visible,values[i]>before);
        assert.equal(step.blocker,values[i]<=before?before:0);
      }
      assert.equal(view.groups.length,Grattacieli.count(values));
    }
  }
});

test('Vista · sul bordo si contano solo le case posate, senza leggere la soluzione o assegnare aiuti',()=>{
  const b=game(),state={cells:b.given.slice(),errors:0,helps:0};
  Object.defineProperty(b,'answer',{get(){throw Error('soluzione consultata');}});
  const play=Viale.create(b,state);
  play.move('cell',7);play.move('pencil');play.move('floor',4);
  const saved=JSON.stringify(state);
  for(let e=0;e<16;e++){
    play.move('edge',e);
    const html=play.play();
    assert.equal((html.match(/class="sky-beam/g)||[]).length,4);
    if(e===2)assert.match(html,/Vedi ora 2/);
    assert.doesNotMatch(html,/invalid|Altezza errata/);
    assert.equal(JSON.stringify(state),saved);
  }
  play.move('cell',7);assert.doesNotMatch(play.play(),/sky-beam|sky-behind|sky-visible/);
});

test('Vista · solo Controlla corregge le altezze, anche dopo più cambi di lato',()=>{
  const b=game(),state={cells:b.given.slice(),errors:0,helps:0};
  const play=Viale.create(b,state);
  play.move('cell',7);play.move('floor',2);
  for(const e of [2,3,15,14,2]){play.move('edge',e);assert.doesNotMatch(play.play(),/invalid/);}
  assert.equal(state.errors,1);assert.equal(state.helps,0);
  play.move('check');assert.match(play.play(),/invalid/);assert.equal(state.helps,1);
  play.move('edge',3);assert.equal(state.helps,1);play.move('undo');assert.equal(state.cells[7],0);
  play.move('redo');assert.equal(state.cells[7],2);assert.equal(state.errors,1);
});

test('Vista · gli occhi seguono la mano, i precedenti restano fermi e la prova finale è indipendente',()=>{
  const guide=lesson(),stage={},controls={};
  let contacts=0;
  for(const beat of guide.scenes.flatMap(s=>s.beats).filter(b=>b.eyes)){
    assert.ok(beat.trace&&!beat.taps);
    const held=beat.eyes-beat.path.length;
    for(let index=-1;index<beat.path.length;index++){
      guide.draw(stage,controls,index<0?beat.before:beat.frames[index],beat,index);
      assert.equal((stage.innerHTML.match(/class="sky-beam/g)||[]).length,held+index+1);
      assert.equal((stage.innerHTML.match(/sky-counted/g)||[]).length,held+Math.max(index,0));
      if(index>=0)contacts++;
    }
  }
  assert.equal(contacts,6);
  const exam=guide.practice(),snapshot=JSON.stringify(exam.state.cells);
  assert.match(exam.play(['vista0']).text,/Vedi ora \*2\*/);
  assert.match(exam.play(['vista1']).text,/Vedi ora \*1\*/);
  assert.equal(JSON.stringify(exam.state.cells),snapshot);
  exam.play([7]);assert.equal(exam.state.looking,false);
  exam.play(['piano3']);exam.play([8]);assert.ok(exam.play(['piano2']).won);
});

test('Vista · didascalie ed etichette della strada nelle dieci lingue',()=>{
  const labels=['La prima casa copre tutte le altre.','{a} copre {b}','La casa da {a} copre quella da {b}.','Coperta dalla casa da {a}',
    'Gli appunti non sono case.','Qui non ci sono ancora case.','Vedi la prima casa.','Ogni casa supera le precedenti.',
    'Vedi ora','Obiettivo','Casa fissa','Appunti','Altezza errata','Visibile','senza indizio','Scegli un terreno libero.'];
  for(const {code} of JSON.parse(read('locales/giochi/manifest.json')).languages){
    if(code==='it')continue;
    const {messages}=JSON.parse(read('locales/giochi/'+code+'.json'));
    for(const source of labels){
      assert.ok(messages[source],code+' '+source);
      const slots=s=>s.match(/\{[ab]\}/g)?.sort()||[];
      assert.deepEqual(slots(source),slots(messages[source]));
    }
  }
});

test('Costruzione · ogni altezza mantiene un solo disegno con il numero corretto di piani',()=>{
  for(const n of [3,4,5,6])for(let h=1;h<=n;h++){
    const html=Viale.home(h,n);
    assert.equal(html,Viale.home(h,n));
    assert.ok(html.includes('--floors:'+h+'"'));
    assert.ok(html.includes('<b>'+h+'</b>'));
    assert.equal(html.match(/<img /g)?.length,1);
    assert.equal(html.includes('<svg'),false);
    const svg=decodeURIComponent(html.match(/src="data:image\/svg\+xml,([^"]+)"/)[1]);
    assert.equal(svg.match(/class="sky-storey"/g)?.length,h);
  }
});

test('Tastiera · con la matita puoi cancellare una casa modificabile e conservi i tasti',()=>{
  const make=h=>{
    const attrs=new Map(),classes=new Set();
    return {dataset:{floor:h},disabled:false,
      setAttribute:(name,value)=>attrs.set(name,String(value)),getAttribute:name=>attrs.get(name),
      classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name),contains:name=>classes.has(name)}};
  };
  const row={children:[make(1),make(2),make(3),make(4),make()]};
  const [a,b,c,d,erase]=row.children;
  Viale.keys(4,false,{h:2,pencil:true,suggest:'erase'},row);
  assert.ok([a,b,c,d].every(el=>el.disabled));
  assert.equal(erase.disabled,false);assert.ok(erase.classList.contains('sky-press'));
  Viale.keys(4,false,{h:0,pencil:true,notes:9},row);
  assert.deepEqual(row.children.slice(0,4).map(el=>el.getAttribute('aria-pressed')),['true','false','false','true']);
  assert.ok(row.children.every(el=>!el.disabled&&!el.classList.contains('sky-press')));
  Viale.keys(4,false,{h:0,pencil:false,suggest:2},row);
  assert.ok(erase.disabled&&b.classList.contains('sky-press'));
  Viale.keys(4,true,{h:1,pencil:false},row);
  assert.ok(row.children.every(el=>el.disabled));
  assert.deepEqual(row.children,[a,b,c,d,erase]);
});
