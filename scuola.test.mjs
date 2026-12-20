// Run from the repository root with node --test scuola.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {Run} from './sprint/corsa.js';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const sandbox={};
sandbox.window=sandbox;
for(const file of ['scuola','partite-logiche','cantieri','grattacieli','voce-guida'])
  runInNewContext(read(file+'.js'),sandbox);
const guides=new Map();
sandbox.Impara.register=(name,create)=>guides.set(name,create);
for(const file of ['quartieri','miccia','grattacieli','sapori','sprint'])
  runInNewContext(read('lezione-'+file+'.js'),sandbox);
sandbox.GuidaSapori([],()=>{});

test('Le sei guide mostrano una sola partita e nessuna mossa altera le scene precedenti',()=>{
  assert.equal(guides.size,6);
  for(const create of guides.values()){
    const course=create();
    const beats=course.scenes.flatMap(s=>s.beats);
    assert.ok(beats.length);
    let state=beats[0].before;
    for(const beat of beats){
      assert.equal(state,beat.before);
      assert.equal(beat.text.split('*').length%2,1,beat.text);
      for(const frame of beat.frames){
        if(beat.taps||beat.swipe)assert.notEqual(state,frame);
        state=frame;
      }
    }
    const exam=course.practice();
    if(course.theme!=='tastes')assert.deepEqual(exam.state,state);
    assert.ok(exam.task);
  }
});
test('Le guide italiane arrivano alla prova in meno di 35 secondi senza tagliare i gesti',()=>{
  const {timing}=sandbox.Impara;
  for(const [mode,create] of guides){
    let elapsed=0;
    for(const beat of create().scenes.flatMap(s=>s.beats)){
      const {first,gap,repeat,end}=timing(beat);
      assert.ok(end>=1600&&first>=400,beat.text);
      assert.equal(repeat>0,beat.taps===2);
      assert.ok(end>=first+repeat+(beat.path.length-1)*gap+(beat.hold??300),beat.text);
      if(beat.drag){
        assert.ok(gap<300);
        beat.path.slice(1).forEach((key,i)=>{
          const from=beat.path[i];
          assert.equal(Math.abs(from%5-key%5)+Math.abs(Math.floor(from/5)-Math.floor(key/5)),1);
        });
      }
      elapsed+=end;
    }
    assert.ok(elapsed<35000,mode);
  }
  const beat=guides.get('quartieri')().scenes[0].beats[0];
  assert.ok(timing(beat,beat.text.repeat(3)).end>timing(beat).end);
});
test('Quartieri si risolve per esclusione senza dover scegliere tra due posti',()=>{
  const course=guides.get('quartieri')(),exam=course.practice();
  const cells=exam.state.cells;
  const {ids,zones,conflict}=sandbox.PartiteLogiche.decode('aaCbbaabbbddbbedddeedddee',true);
  const rows=ids.map(i=>Math.floor(i/5)),cols=ids.map(i=>i%5);
  const homes=()=>ids.filter(i=>cells[i]===1);
  assert.deepEqual([...homes()],[2,5]);
  for(const expected of [13,16,24]){
    const open=ids.filter(i=>!cells[i]&&!homes().some(j=>conflict(i,j)));
    assert.ok([zones,rows,cols].some(group=>open.filter(i=>group[i]===group[expected]).length===1));
    assert.ok(open.includes(expected));
    exam.play([expected],false);
    assert.equal(!!exam.play([expected],true,true).won,expected===24);
  }
  assert.equal(homes().length,5);
  assert.equal(course.practice().state.cells.filter(v=>v===1).length,2);
});
test('Miccia corta conserva i segni, protegge la bomba e permette di riprovare',()=>{
  const guide=guides.get('prato')();
  const exam=guide.practice();
  assert.equal(exam.state.cells[6],1);
  exam.play([6],false);
  assert.ok(exam.play([6],true,true).text);
  assert.equal(exam.state.cells[6],1);
  exam.play([6],false);
  assert.equal(exam.play([6],true).lost,true);
  const retry=guide.practice();
  retry.play([8],false);
  assert.equal(retry.play([8],true,true).won,true);
});
test('Grattacieli mantiene il punto di vista e consente di correggere un errore',()=>{
  const exam=guides.get('grattacieli')().practice();
  assert.equal(exam.state.edge,8);
  exam.play([7]);
  assert.ok(exam.play(['piano2']).wrong);
  exam.play(['piano3']);
  exam.play([8]);
  assert.ok(exam.play(['piano2']).won);
  assert.deepEqual([...exam.state.cells],[2,1,3,3,2,1,1,3,2]);
});
test('Ai Mondiali contano le altre case, nel torneo personale decide solo il giocatore',()=>{
  for(const mode of ['solo','guest']){
    const course=guides.get(mode)(),exam=course.practice();
    exam.play(['b']);
    assert.deepEqual([...exam.state.pair],[mode==='solo'?0:3,15]);
    assert.ok(exam.play(['a']).won);
    assert.equal(exam.state.winner,'a');
    assert.equal(course.practice().state.pick,undefined);
  }
});
test('La corsa di prova supera le quattro barriere con i gesti mostrati',()=>{
  const run=new Run(false,()=>.2);
  const guide=guides.get('sprint')(),exam=guide.practice();
  const steps=guide.scenes.flatMap(s=>s.beats).map(b=>b.swipe).filter(Boolean);
  assert.ok(exam.play(['left']).wrong);
  assert.ok(exam.play(['right']).won);
  assert.equal(steps.shift(),'up'); // Start running
  const stops=[20.8,47.8,70.8,89.8,105];
  steps.push('right');
  for(const [i,d] of stops.entries()){
    while(!run.dead&&run.distance<d-.0001)run.tick(1/120,()=>{});
    assert.equal(run.dead,'');
    if(steps[i])run.input(steps[i]);
  }
});
test('Solo voci locali nella lingua del testo, cancellazione e ripiego sui sottotitoli',()=>{
  const remote={lang:'it-IT',localService:false},other={lang:'de-DE',localService:true};
  const voices=[remote,other],spoken=[],warnings=[];
  const env={setTimeout,clearTimeout,localStorage:{getItem(){},setItem(){}},
    speechSynthesis:{getVoices:()=>voices,speak:u=>spoken.push(u),cancel:()=>spoken.push('stop')},
    SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}};
  env.window=env;
  runInNewContext(read('voce-guida.js'),env);
  const v=env.VoceGuida('it',{setAttribute(){}},msg=>warnings.push(msg));
  v.toggle('Ciao');
  assert.equal(warnings.length,1);assert.equal(spoken.length,0);
  voices.push({lang:'it-IT',localService:true});
  v.toggle('Un *tocco*');
  assert.equal(spoken[0].text,'Un tocco');
  assert.equal(spoken[0].voice,voices[2]);
  assert.ok(v.busy);
  v.close();
  assert.equal(spoken[1],'stop');
  assert.equal(v.busy,false);
});
test('Il catalogo dei giochi segue le lingue di MundoCity',()=>{
  const languages=file=>JSON.parse(read(file)).languages.map(l=>l.code);
  assert.deepEqual(languages('locales/giochi/manifest.json'),languages('locales/manifest.json'));
});
