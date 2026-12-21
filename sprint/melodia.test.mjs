import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from './disegno.js';
import {beginPoses} from './spazio.js';
import {LANE} from './strada.js';
import {Run} from './corsa.js';

test('La traccia attraversa le tre note in tutte le città e si ritira dopo ogni passaggio',()=>{
  let paths=0;
  const lines=[],notes=[];
  const scene=Object.create(Scene.prototype);
  Object.assign(scene,{
    token:{},reduced:true,district:()=>({gate:{}}),
    stage:{
      add(mesh){
        paths++;
        assert.ok(mesh.indices.length<=36*3);
        assert.ok(mesh.data.every(Number.isFinite));
        return mesh;
      },
      draw(shape,m){
        if(shape===scene.token)notes.push([m[12],m[14]]);
        if(shape===scene.path)lines.push([[m[12],m[14]],[m[12]+m[8],m[14]+m[10]]]);
      }
    }
  });
  const close=(a,b)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<.00001));
  for(let city=0;city<24;city++){
    for(const lane of [-1,0,1]){
      const r=new Run(false,()=>.33,'ritmo',city);
      r.songs=[];r.addMusic(42,lane);
      const song=r.songs[0];
      r.distance=song.at[0]-5;
      for(let step=0;step<=3;step++){
        song.step=step;lines.length=notes.length=0;
        beginPoses();scene.music(r);
        assert.equal(notes.length,3-step);
        assert.equal(lines.length,notes.length);
        for(let i=0;i<notes.length;i++){
          close(lines[i][1],notes[i]);
          assert.equal(Math.round(notes[i][0]/LANE),song.lanes[i+step]);
          if(i)close(lines[i][0],notes[i-1]);
        }
      }
    }
  }
  assert.equal(paths,1);
});
