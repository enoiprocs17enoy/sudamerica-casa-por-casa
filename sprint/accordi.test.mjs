import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Run,LEG,CHORD_BONUS,reconstruct,speedForLeg} from './corsa.js';
import {doubleNote,melodyPath} from './musica.js';
import {vertices} from './spazio.js';

const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
function passage(course='accordi',city=0){
  const r=new Run(false,rng(73),course,city);
  r.items=[];r.bridges=[];r.songs=[];r.next=Infinity;
  return r;
}
test('Nota doppia · bivio facoltativo solo dal secondo arco musicale e mai in due città di fila',()=>{
  for(const suffix of ['','-guida'])for(let city=0;city<24;city++){
    const r=passage('accordi'+suffix,city),old=passage('mercati'+suffix,city);
    for(let i=0;i<32;i++){
      const z=LEG*i+55,side=i%5===2?0:i%4<2?1:-1;
      r.addMusic(z,side);old.addMusic(z,side);
      const s=r.songs.at(-1),a=old.songs.at(-1);
      assert.deepEqual(s.at,a.at);assert.deepEqual(s.lanes,a.lanes);
      assert.equal(a.chord,undefined);
      if(!i||!side||r.songs.at(-2)?.chord)assert.equal(s.chord,undefined);
      if(s.chord){
        assert.deepEqual(s.lanes,[0,-s.chord,0]);
        assert.ok(Math.min(s.at[1]-s.at[0],s.at[2]-s.at[1])/speedForLeg(i)>.54);
      }
    }
    assert.ok(r.songs[1].chord&&r.songs.some(s=>s.chord===1)&&r.songs.some(s=>s.chord===-1));
  }
});

function beat(side,move,ward=true,course='accordi',city=0){
  const r=passage(course,city);
  r.addMusic(LEG+52,side);
  const s=r.songs[0],events=[],signal=e=>events.push(e);
  r.speed=speedForLeg(1);r.leg=1;r.ward=ward;r.multiplier=3;r.chain=13;
  s.beats=2; // The two drum cues precede this isolated sequence.
  r.distance=s.z;r.playMusic(signal);
  r.distance=s.at[1];
  r.x=r.lane=move==='plain'?s.lanes[1]:-s.lanes[1];
  if(move!=='plain'&&move!=='stand')r.input(move);
  r.playMusic(signal);r.playMusic(signal);
  r.distance+=r.speed*.1;r.playMusic(signal);
  r.x=r.lane=0;r.duck=r.jump=0;r.distance=s.at[2];r.playMusic(signal);
  return {r,s,events};
}
test('Nota doppia · sei stelle col moltiplicatore, una sola nota per battuta e scudo invariato',()=>{
  for(const city of [0,1,2])for(const side of [-1,1])for(const shield of [true,false]){
    const {r,s,events}=beat(side,'down',shield,'accordi',city);
    const plain=beat(side,'plain',shield,'accordi',city).r;
    assert.equal(r.chords,1);assert.equal(r.stars-plain.stars,6);
    assert.equal(r.score-plain.score,CHORD_BONUS*120*3);
    assert.equal(s.mask,7);assert.equal(s.hits,3);assert.equal(s.played,true);
    assert.equal(r.legNotes,3);assert.equal(r.ward,true);assert.equal(r.chain,13);
    assert.deepEqual(events,['note','note','chord','note',shield?'encore':'shield']);
  }
});
test('Nota doppia · un salto, un passaggio in piedi o un vecchio invito non danno il premio',()=>{
  for(const move of ['up','stand','down']){
    const {r,s,events}=beat(1,move,true,move==='down'?'mercati':'accordi');
    assert.equal(r.chords,0);assert.equal(s.mask,5);assert.equal(r.notes,2);assert.equal(r.ward,true);
    assert.equal(r.missedNote,true);assert.equal(r.bumped,false);assert.equal(r.saves,0);
    assert.equal(!!s.missedChord,move!=='down');
    assert.deepEqual(events,['note','note']);
  }
});
test('Nota doppia · la ripresa ricostruisce il bivio di Marrakech e il Bis senza accettare punti salvati',()=>{
  const path=[[144,'left'],[448,'down'],[695,'right'],[818,'right'],[1029,'up'],[1121,'left'],
    [1206,'up'],[1307,'right'],[1615,'left'],[1655,'up'],[1864,'left'],[1964,'down'],[2242,'right'],
    [2341,'down'],[2438,'left'],[2538,'up'],[2691,'up'],[3040,'right']];
  const tail=[[3263,'up'],[3449,'down']];
  function resume(course,bonus){
    const inputs=path.concat(bonus?[[3143,'left'],[3163,'down'],[3245,'right']]:[[3143,'right'],[3245,'left']],tail);
    const job=reconstruct({learning:false,seed:73,inputs,course,city:0,tick:3600,score:999999},rng);
    while(!job.advance()){}
    return job.run;
  }
  const old=resume('mercati',false),plain=resume('accordi',false),bonus=resume('accordi',true);
  assert.equal(plain.score,26680);assert.equal(plain.score,old.score);assert.equal(bonus.score,28840);
  assert.equal(bonus.chords,1);assert.equal(bonus.bisStarts,1);
  for(const k of ['notes','clock','distance','saves','stamps','crowns','ward','chain','bisStars','dead']){
    assert.equal(old[k],plain[k],k);assert.equal(plain[k],bonus[k],k);
  }
});
test('Nota doppia · modelli sotto 6 kB e istruzioni presenti in tutte le lingue',()=>{
  let bytes=0;
  for(const m of [melodyPath(true),doubleNote()]){
    bytes+=vertices(m.data).byteLength+m.indices.length*2;
    assert.ok(m.data.every(Number.isFinite)&&Math.max(...m.indices)<m.data.length/6);
  }
  assert.ok(bytes<6000);
  const lesson=readFileSync(new URL('../lezione-sprint.js',import.meta.url),'utf8');
  const rule=lesson.match(/\['Nota doppia','([^']+)'\]/)[1];
  for(const lang of ['en','es','fr','id','ar','de','ja','zh-Hans','pt-BR']){
    const {messages}=JSON.parse(readFileSync(new URL('../locales/giochi/'+lang+'.json',import.meta.url)));
    for(const k of ['Nota doppia','Scivola','Nota persa',rule])assert.ok(messages[k],lang+' '+k);
  }
});
