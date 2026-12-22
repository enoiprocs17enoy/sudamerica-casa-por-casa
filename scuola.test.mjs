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
test('La corsa guidata segue le stelle fino al cristallo sul portico e allo scudo',()=>{
  const run=new Run(false,()=>.2,'anelli-guida');
  const guide=guides.get('sprint')(),exam=guide.practice();
  const steps=guide.scenes.flatMap(s=>s.beats).map(b=>b.swipe).filter(Boolean);
  for(const dir of ['up','right','down'])assert.ok(exam.play([dir]).wrong);
  assert.equal(exam.hint().swipe,'left');
  assert.ok(exam.play(['left']).won);
  assert.equal(steps.shift(),'up'); // Start running
  const stops=[20.8,47.8,70.8,95.8,109.2,119.5,142.5,145.8,166,179,187,198];
  steps.push('left');
  assert.equal(steps.length,stops.length-1);
  let gems=0;
  for(const [i,d] of stops.entries()){
    while(!run.dead&&run.distance<d-.0001)run.tick(Math.min(1/120,(d-run.distance)/run.speed),event=>{if(event==='gem')gems++;});
    assert.equal(run.dead,'');
    if(d===95.8)assert.equal(run.dodges,0);
    if(d===109.2){
      assert.equal(run.dodges,1);assert.equal(run.grazes,0);
      assert.ok(run.clock-run.dodgeAt<1.2);
    }
    if(d===142.5)assert.equal(run.bridges[0].hitRing,true);
    if(d===166){
      assert.equal(run.promptedSong.drum.dir,1);
      assert.equal(run.pairs,1);assert.equal(run.leaps,1);
    }
    if(d===187){
      assert.equal(run.notes,2);assert.equal(run.ward,false);
    }
    if(steps[i])run.input(steps[i]);
  }
  assert.equal(gems,1);assert.equal(run.roofs,1);assert.equal(run.elevation,0);
  assert.equal(run.notes,3);assert.equal(run.ward,true);
});
function audioDevice(){
  const local={lang:'it-IT',localService:true};
  const voices=[{...local,localService:false},{lang:'de-DE',localService:true}];
  const spoken=[],warnings=[],attrs={},label={};
  let changed,timeout;
  const button={
    setAttribute(name,value){attrs[name]=value;},removeAttribute(name){delete attrs[name];},
    querySelector(){return label;}
  };
  const env={
    setTimeout(fn){timeout=fn;},clearTimeout(){timeout=null;},
    localStorage:{getItem(){return '0';}},
    speechSynthesis:{
      getVoices:()=>voices,speak:u=>spoken.push(u),cancel:()=>spoken.push('stop'),
      addEventListener(type,fn){changed=fn;},removeEventListener(){changed=null;}
    },
    SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}
  };
  env.window=env;
  runInNewContext(read('voce-guida.js'),env);
  return {spoken,warnings,attrs,label,local,voices,
    open:()=>env.VoceGuida('it',button,msg=>warnings.push(msg)),
    update:()=>changed?.(),expire:()=>timeout?.()};
}
test('Ogni tutorial parte con la voce locale attiva, anche dopo averla spenta',()=>{
  const device=audioDevice(),{voices,local,attrs,spoken}=device;
  voices.push(local);
  const v=device.open();
  assert.equal(attrs['aria-pressed'],'true');
  v.say('Un *tocco*');
  assert.equal(spoken[0].text,'Un tocco');
  assert.equal(spoken[0].voice,local);
  spoken[0].onstart();
  assert.ok(v.busy);
  v.toggle('Un tocco');
  assert.equal(spoken[1],'stop');
  assert.ok(v.muted&&!v.busy);
  assert.equal(attrs['aria-pressed'],'false');
  v.say('In silenzio');v.close();
  assert.equal(spoken.length,2);
  const next=device.open();
  next.say('Nuova guida');
  assert.equal(spoken[2].text,'Nuova guida');
  spoken[2].onend();
  assert.equal(next.busy,false);
  next.close();
});
test('Una voce caricata in ritardo legge solo la frase corrente e rispetta il silenzioso',()=>{
  const device=audioDevice(),{voices,local,spoken,attrs}=device;
  const v=device.open();
  v.say('Prima');device.expire();
  assert.equal(attrs['data-audio'],'missing');
  assert.ok(!v.busy);
  v.say('Seconda');assert.equal(spoken.length,0);
  voices.push(local);device.update();
  assert.equal(spoken[0].text,'Seconda');
  spoken[0].onstart();
  assert.equal(attrs['data-audio'],'on');
  v.close();
  voices.pop();
  const next=device.open();
  next.say('Terza');next.toggle('Terza');
  voices.push(local);device.update();
  assert.equal(spoken.length,2); // First utterance and cancellation on close.
  next.close();
});
test('Il blocco automatico non ferma la guida e un tocco riprova la frase attuale',()=>{
  for(const silent of [true,false]){
    const device=audioDevice(),{voices,local,spoken,attrs,label}=device;
    voices.push(local);
    const v=device.open();
    v.say('Prima');
    if(silent)device.expire();
    else spoken[0].onerror({error:'not-allowed'});
    assert.equal(label.textContent,'Tocca qui');
    assert.ok(!v.busy);
    v.say('Seconda');assert.equal(spoken.length,2);
    v.toggle('Seconda');assert.equal(spoken.at(-1).text,'Seconda');
    spoken.at(-1).onstart();
    assert.equal(attrs['aria-pressed'],'true');
    v.close();
  }
});
test('Un motore vocale che si blocca non rallenta le frasi successive',()=>{
  const device=audioDevice(),{voices,local,spoken,attrs}=device;
  voices.push(local);
  const v=device.open();
  v.say('Prima');spoken[0].onstart();device.expire();
  assert.ok(!v.busy);
  assert.equal(attrs['data-audio'],'missing');
  v.say('Seconda');assert.equal(spoken.length,2);
  v.toggle('Seconda');assert.equal(spoken.at(-1).text,'Seconda');
  v.close();
});
test('Il catalogo dei giochi segue le lingue di MundoCity',()=>{
  const languages=file=>JSON.parse(read(file)).languages.map(l=>l.code);
  assert.deepEqual(languages('locales/giochi/manifest.json'),languages('locales/manifest.json'));
});
test('La pratica degli arcade ha istruzioni, gesti e conclusione in ogni lingua',async()=>{
  const keys=['Riprova','Fai pratica','Tocca a te!','Risparmio batteria','Fluidità sul telefono','Aggiornamento pronto'];
  for(const name of ['passi','attico','ponteggi','tetti','borghi','prismi','vortice']){
    const game=await import('./giochi/'+name+'.js');
    keys.push(game.hint,...game.demo.map(move=>move.text));
  }
  for(const {code} of JSON.parse(read('locales/giochi/manifest.json')).languages){
    if(code==='it')continue;
    const {messages}=JSON.parse(read('locales/giochi/'+code+'.json'));
    for(const key of keys)assert.ok(messages[key]?.trim(),code+' · '+key);
  }
});

test('Le sfide aperte e i nomi dei turni del tabellone sono disponibili in ogni lingua',()=>{
  const keys=['Tabellone completo','Trentaduesimi','Sedicesimi','Ottavi','Quarti','Semifinali','Finale',
    'Sfida aperta precedente','Sfida aperta successiva','Usa le frecce per trovare una sfida da votare.',
    'Tocca la sfida per votare.','Tocca una sfida per ingrandirla. Trascina per spostarti.'];
  for(const {code} of JSON.parse(read('locales/giochi/manifest.json')).languages){
    if(code==='it')continue;
    const {messages,templates}=JSON.parse(read('locales/giochi/'+code+'.json'));
    for(const key of keys)assert.ok(messages[key]?.trim(),code+' '+key);
    for(const source of ['Sfida {id}','Vota la sfida {id}','Vincitore sfida {id}']){
      const matches=templates.filter(t=>t.source===source);
      assert.equal(matches.length,1,code+' '+source);
      assert.equal(matches[0].target.split('{id}').length,2);
    }
  }
});

test('Sprint · le dieci lingue includono gli inviti alla rampa e tutti i gesti della guida',()=>{
  const guide=guides.get('sprint')(),exam=guide.practice();
  const keys=['Due anelli · +6 stelle','Di striscio!','Sali sulla rampa per il cristallo','Al centro, poi salta',...guide.tips,
    ...guide.rules.flat(),guide.win,exam.task,exam.hint().text,exam.play(['down']).wrong];
  for(const scene of guide.scenes){
    keys.push(scene.title);
    for(const beat of scene.beats)keys.push(beat.text,beat.gesture);
  }
  for(const {code} of JSON.parse(read('locales/giochi/manifest.json')).languages){
    const labels=code==='it'?null:JSON.parse(read('locales/giochi/'+code+'.json')).messages;
    for(const k of keys){
      const label=labels?labels[k]:k;
      assert.ok(label?.trim(),code+' '+k);
      assert.equal(label.split('*').length%2,1,label);
    }
  }
});
