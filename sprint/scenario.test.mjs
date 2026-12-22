import test from 'node:test';
import assert from 'node:assert/strict';
import {cities,paintSky} from './citta.js';
import {street} from './strada.js';
import {Scene,drawStreet} from './disegno.js';
import {props} from './pezzi.js';
import {beginPoses} from './spazio.js?v=9';
import {stampArt} from './passaporto.js';

test('i limiti di visibilità includono tutte le facciate, i marciapiedi e i tifosi',()=>{
  for(const city of cities.keys())for(let n=0;n<8;n++){
    const m=street(city,n%4,n>=4);
    const c=m.cuts;
    for(const [a,b,sign,near,far] of [
      [0,c.ground,-1,3.15,4.72],[c.leftFurniture,c.rightHouse,-1,2.1,c.leftDepth],
      [c.rightHouse,c.rightFurniture,1,2.32,4.72],[c.rightFurniture,m.indices.length,1,2.1,c.rightDepth]
    ]){
      assert.ok(a%3===0&&b%3===0&&b>=a);
      for(let j=a;j<b;j++){
        const i=m.indices[j]*6;
        assert.ok(sign*m.data[i]>=near&&m.data[i+2]<=far);
      }
    }
  }
  for(const m of props({add:mesh=>mesh},false).fans){
    for(let i=0;i<m.data.length;i+=6){
      // Bound the sideways motion for any roll between -.046 and +.046.
      const x=Math.abs(m.data[i])+.046*Math.abs(m.data[i+1]),z=Math.abs(m.data[i+2]);
      assert.ok(3.13-x*Math.cos(.88)-z*Math.sin(.88)>=2.45);
      assert.ok(1.24+x*Math.sin(.88)+z*Math.cos(.88)<=2);
    }
  }
});

test('la curva e il cambio corsia escludono solo triangoli interamente fuori schermo',()=>{
  const block=street(0,3,false);
  const starts=new Set(),ends=new Set();
  for(const [w,h,lesson] of [[320,720,false],[375,812,false],[568,320,false],[320,568,true]]){
    const f=h*(lesson?.54:.682),pitch=lesson?Math.min(.24*w,.134*h):Math.min(.198*w,.109*h);
    const distance=f/pitch,tangent=w/(2*f);
    for(const eyeX of [-.625,0,.625])for(const bend of [-.0048,.0048]){
      for(let z=-9;z<=9;z+=.5){
        beginPoses();
        let count=0;
        function omitted(start,end){
          for(let j=start;j<end;j++){
            const i=block.indices[j]*6,x=block.data[i],depth=block.data[i+2]+z;
            const projected=x-eyeX+bend*Math.max(0,depth-4)**2;
            assert.ok(Math.sign(x)*projected>(depth+distance)*tangent);
          }
        }
        drawStreet({draw(shape,model,from=0,to=shape.indices.length){
          assert.equal(shape,block);
          assert.equal(model[14],z);
          assert.ok(from>=0&&from<=shape.cuts.ground);
          assert.ok(to>=shape.cuts.leftFurniture&&to<=shape.indices.length);
          omitted(0,from);omitted(to,shape.indices.length);
          starts.add(from);ends.add(to);count++;
        }},block,z,eyeX,distance,tangent,bend);
        assert.equal(count,1);
      }
    }
  }
  assert.deepEqual(starts,new Set([0,block.cuts.ground]));
  assert.deepEqual(ends,new Set([block.cuts.leftFurniture,block.cuts.rightHouse,block.cuts.rightFurniture,block.indices.length]));
});

// Record painting commands without depending on a graphics driver.
function sceneFor(t){
  if(!globalThis.Path2D){
    globalThis.Path2D=class {
      moveTo(){} lineTo(){} bezierCurveTo(){} quadraticCurveTo(){} closePath(){}
    };
    t.after(()=>delete globalThis.Path2D);
  }
  const original=globalThis.document;
  t.after(()=>{
    if(original===undefined)delete globalThis.document;
    else globalThis.document=original;
  });
  globalThis.document={createElement(){
    const calls=[];
    const context=new Proxy({},{
      get(_,name){return (...args)=>{
        calls.push([name,...args]);
        if(name.startsWith('create'))return {addColorStop(...stop){calls.push(stop);}};
      };},
      set(_,name,value){calls.push([name,typeof value==='object'?'gradient':value]);return true;}
    });
    return {calls,getContext:()=>context,setAttribute(k,v){this[k]=v;}};
  }};
  const loaded=new Set();
  const scene=Object.assign(Object.create(Scene.prototype),{
    cache:new Map(),canvas:{},sky:{style:{}},loaded,
    stage:{
      add(mesh){assert.ok(!loaded.has(mesh));loaded.add(mesh);return mesh;},
      drop(mesh){assert.ok(loaded.delete(mesh));}
    }
  });
  scene.size(375,812);
  return scene;
}

test('i timbri si preparano in cinque strati e riutilizzano la stessa miniatura per l’oro',t=>{
  sceneFor(t);
  const draw=stampArt();
  for(let i=0;i<cities.length;i++){
    for(let n=0;n<4;n++)assert.equal(draw(i),undefined);
    const art=draw(i);
    assert.equal(art.width,92);
    assert.equal(art.height,80);
    assert.equal(art['aria-hidden'],'true');
    assert.deepEqual(art.calls,paintSky(i,92,80).calls);
    if(i===0)assert.notDeepEqual(art.calls,paintSky(i,92,80,true).calls);
    assert.equal(draw(i),art);
  }
});

test('la ripartenza in un’altra città interrompe il timbro incompleto',t=>{
  sceneFor(t);
  for(let stop=1;stop<5;stop++){
    const draw=stampArt();
    for(let i=0;i<stop;i++)assert.equal(draw(0),undefined);
    for(let i=0;i<4;i++)assert.equal(draw(1),undefined);
    assert.deepEqual(draw(1).calls,paintSky(1,92,80).calls);
  }
});

test('un percorso senza musica prepara la Parigi tradizionale e un solo panorama',t=>{
  const scene=sceneFor(t);
  for(let i=0;i<21;i++)scene.warm(0,false,true);
  const entry=scene.district(0);
  assert.deepEqual(entry.sky.calls,paintSky(0,375,398).calls);
  assert.equal(entry.paris,undefined);
  assert.equal(entry.blocks.filter(Boolean).length,8);
});

test('la prossima città si prepara a tappe, senza esporre risorse parziali',t=>{
  const scene=sceneFor(t);
  for(let i=0;i<cities.length;i++){
    scene.visibleCity=(i+cities.length-1)%cities.length;
    const d=scene.district(i);
    const skies=5,steps=skies+4+12+1;
    for(let step=1;step<=steps;step++){
      scene.warm(i,true,true);
      assert.equal(!!d.paris,i===0&&step>=5);
      assert.equal(!!d.sky,i!==0&&step>=skies);
      const built=Math.max(0,step-skies);
      const distant=Math.min(4,built);
      const near=Math.max(0,Math.floor((built-4)/3));
      assert.equal(d.blocks.slice(4).filter(Boolean).length,distant);
      assert.equal(d.blocks.slice(0,4).filter(Boolean).length,near);
      assert.equal(!!d.gate,step===steps);
    }
    assert.ok(!d.skyTask&&!d.parisTask&&!d.streetTasks.some(Boolean));
    assert.equal(scene.loaded.size,9*Math.min(3,i+1));
    assert.ok(scene.cache.size<=3);
    if(i>0)assert.ok(scene.cache.has(i-1));
  }
});

test('la ripresa completa subito qualsiasi strato del cielo già in preparazione',t=>{
  for(const near of [false,true])for(let n=1;n<5;n++){
    const scene=sceneFor(t);
    for(let j=0;j<n;j++)assert.equal(scene.backdrop(0,near,true),undefined);
    const canvas=scene.backdrop(0,near);
    assert.deepEqual(canvas.calls,paintSky(0,375,398,near).calls);
    assert.equal(scene.backdrop(0,near),canvas);
  }
});

test('La riduzione dei pixel 3D conserva il cielo e il lavoro già fatto per la prossima città',t=>{
  const scene=sceneFor(t);
  const sky=scene.backdrop(0,true);
  const next=scene.district(1);
  scene.backdrop(1,false,true);
  const pending=next.skyTask;
  for(const [w,h] of [[311,674],[252,545],[218,471],[375,812]]){
    scene.size(w,h,375,812);
    assert.equal(scene.backdrop(0,true),sky);
    assert.equal(scene.sky.width,375);assert.equal(scene.sky.height,447);
    assert.equal(scene.w,w);assert.equal(scene.h,h);
    assert.equal(next.skyTask,pending);
  }
  assert.deepEqual(scene.backdrop(1).calls,paintSky(1,375,398,false).calls);
  // A clip has its own output extent even if WebGL already has that size.
  scene.size(360,534,375,812);scene.size(360,534);
  const clip=scene.backdrop(0,true);
  assert.equal(clip.width,360);assert.equal(clip.height,262);
  scene.size(360,534,375,812);
  assert.deepEqual(scene.backdrop(0,true).calls,sky.calls);
});

test('una rotazione annulla i cieli incompleti e aggiorna quelli già pronti',t=>{
  const scene=sceneFor(t);
  const old=scene.backdrop(1);
  scene.backdrop(0,true,true);
  scene.backdrop(0,false,true);
  const d=scene.district(0);
  assert.ok(d.parisTask&&d.skyTask);
  scene.size(812,375);
  assert.ok(!d.parisTask&&!d.skyTask);
  assert.notEqual(scene.backdrop(1),old);
  for(const near of [false,true]){
    const sky=scene.backdrop(0,near);
    assert.equal(sky.width,812);
    assert.equal(sky.height,184);
    assert.deepEqual(sky.calls,paintSky(0,812,184,near).calls);
  }
});

test('la strada richiesta durante la preparazione viene caricata completa una volta sola',t=>{
  const scene=sceneFor(t);
  for(let n=0;n<4;n++){
    for(let pass=0;pass<=n%2;pass++)assert.equal(scene.block(3,n,true),undefined);
    assert.equal(scene.loaded.size,n);
    const mesh=scene.block(3,n);
    const expected=street(3,n,false);
    assert.deepEqual(mesh.data,expected.data);
    assert.deepEqual(mesh.indices,expected.indices);
    assert.equal(scene.block(3,n,true),mesh);
    assert.equal(scene.loaded.size,n+1);
  }
});

test('espellere una città incompleta libera solo le risorse caricate e conserva quella visibile',t=>{
  const scene=sceneFor(t);
  scene.visibleCity=0;
  const home=scene.block(0,2);
  const distant=scene.block(1,7,true);
  scene.block(1,2,true);
  scene.backdrop(1,false,true);
  scene.warm(2);
  scene.warm(3);
  assert.equal(scene.cache.has(1),false);
  assert.ok(!scene.loaded.has(distant));
  assert.equal(scene.block(0,2),home);
  assert.equal(scene.loaded.size,1);
  assert.equal(scene.district(1).streetTasks,undefined);
});
