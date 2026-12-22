import test from 'node:test';
import assert from 'node:assert/strict';
import {Run,courses,hasGuidedStart,reconstruct} from './corsa.js';
import {acceptsLessonSwipe} from './gioco.js';

const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const directions=['left','right','up','down'];
const tick=r=>r.tick(1/120,()=>{});

test('Il primo gesto giusto basta anche dopo uno sbaglio in ogni lezione',()=>{
  for(const course of courses.filter(hasGuidedStart)){
    for(let city=0;city<24;city++){
      const seed=city+73,r=new Run(true,rng(seed),course,city);
      let t=0;
      const inputs=[];
      assert.equal(acceptsLessonSwipe(r,'right'),false);
      for(const correct of ['left','up','down']){
        while(!r.dead&&t<1800&&(!r.cue||r.motion)){tick(r);t++;}
        assert.equal(r.cue,correct,course);
        assert.equal(r.motion,0);
        const before=[r.distance,r.lane,r.clock,r.jump,r.duck];
        for(const wrong of directions.filter(d=>d!==correct)){
          assert.equal(acceptsLessonSwipe(r,wrong),false);
        }
        assert.deepEqual([r.distance,r.lane,r.clock,r.jump,r.duck],before);
        assert.ok(acceptsLessonSwipe(r,correct));
        r.input(correct);inputs.push([t,correct]);
        tick(r);t++;
        assert.ok(r.distance>before[0]);
      }
      while(r.learn&&t<1800){tick(r);t++;}
      assert.ok(!r.learn&&!r.dead,course);
      for(const d of directions)assert.ok(acceptsLessonSwipe(r,d));
      const job=reconstruct({learning:true,seed,inputs,city,course,tick:t},rng);
      while(!job.advance()){}
      for(const k of ['lane','score','distance','dead','learn','stars'])assert.equal(job.run[k],r[k]);
    }
  }
});

test('La corsa libera mantiene le quattro direzioni, anche sul percorso della lezione',()=>{
  for(const course of courses){
    const r=new Run(false,rng(73),course,0);
    for(const dir of directions)assert.ok(acceptsLessonSwipe(r,dir));
    r.input('right');assert.equal(r.lane,1);
  }
});

test('Una vecchia partita con un errore già registrato conserva la sua corsia',()=>{
  const job=reconstruct({learning:true,course:'accordi-guida',city:0,seed:73,inputs:[[277,'right']],tick:285},rng);
  while(!job.advance()){}
  assert.equal(job.run.lane,1);
  assert.equal(job.run.cue,'left');
  assert.ok(acceptsLessonSwipe(job.run,'left'));
});
