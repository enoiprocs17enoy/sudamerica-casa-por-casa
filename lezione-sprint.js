'use strict';
Impara.register('sprint',()=>{
  const film=Impara.story(0,step=>step+1);
  // The first upward gesture starts the run. Only subsequent ones jump.
  const gestures=[null,'left','up','down','right'];
  const action=(text,swipe,gesture,hold)=>({text,key:'strada',swipe,gesture,hold});
  film.scene('Parti e cambia corsia',0,
    action('*Scorri in su* per partire. Segui le stelle!','up','Su',1830),
    action('Barriera! *Scorri a sinistra* verso la stella.','left','Sinistra',2340));
  film.scene('Salta la fioriera',1,
    action('Fioriere in ogni corsia! *Scorri in su* per saltare.','up','Su',2020));
  film.scene('Passa sotto la tenda',2,
    action('Sotto la tenda c’è spazio. *Scorri in giù*!','down','Giù',1690));
  // Rehearse the same opening route with the game's own camera, movement
  // and collisions. A fixed sequence of inputs makes each scene seekable.
  const stops=[0,20.8,47.8,70.8,89.8,105];
  let Run,scene,run,container,observer,disposed=false,at=0,started,goal=0;
  function paint(){
    if(!scene||!run||disposed)return;
    scene.resize();
    scene.draw(run,0,run.clock,false);
  }
  function advance(distance){
    while(!run.dead&&run.distance<distance-.0001)
      run.tick(Math.min(1/120,(distance-run.distance)/run.speed),event=>{if(event==='star'&&distance<goal)scene.burst(run);});
  }
  function seek(step){
    if(!scene)return;
    run=new Run(false,()=>.2);
    goal=stops[step];started=null;
    for(let i=1;i<step;i++){advance(stops[i]);run.input(gestures[i]);}
    advance(goal);
    scene.reset();paint();
  }
  function fallback(){
    container.innerHTML='<img alt="Mundo Sprint" src="sprint/sprint.svg"><strong>Il 3D richiede WebGL. Segui i gesti.</strong>';
  }
  async function load(canvas){
    try{
      const [logic,graphics]=await Promise.all([import('./sprint/corsa.js?v=7'),import('./sprint/disegno.js?v=9')]);
      if(disposed)return;
      Run=logic.Run;scene=new graphics.Scene(canvas);
      seek(at);
      observer=new ResizeObserver(paint);observer.observe(container);
      canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
      canvas.addEventListener('webglcontextrestored',()=>{if(!disposed){scene.stage.init();paint();}});
    }catch{if(!disposed)fallback();}
  }
  function draw(stage,controls,state){
    if(run&&at===state&&run.distance>=goal-.0001)return;
    at=state;
    if(!container){
      container=document.createElement('div');container.className='tutorial-road';
      container.dataset.key='strada';container.setAttribute('aria-label','Scorri sulla strada per provare il gesto.');
      const canvas=document.createElement('canvas');container.append(canvas);stage.append(container);
      load(canvas);
    }
    seek(state);
  }
  function onContact(stage,b){
    // Continue from the visible frame. Only a jump or replay needs seek().
    at=b.frames[0];goal=stops[at];started=null;
    if(at>1)run?.input(b.swipe);
  }
  function animate(stage,time,b,contact){
    if(!run||!b.swipe||contact<0||run.distance>=goal-.0001)return;
    started??=time;
    const from=stops[at-1],progress=Math.min(1,(time-started)/(b.hold-110));
    advance(from+(goal-from)*progress);paint();
  }
  function practice(){
    const task='La stella è a *destra*. Scorri a destra sulla strada per evitare la barriera.';
    return {state:film.end,task,
      play([dir]){
        if(dir!=='right')return {wrong:'Scorri da sinistra a destra, verso la corsia libera.'};
        this.state=stops.length-1;return {won:true};
      },
      hint:()=>({text:'Appoggia il dito al centro della strada e fallo scorrere verso destra.'})};
  }
  return {name:'Mundo Sprint',theme:'race',icon:'race-icon',swipes:true,scenes:film.scenes,draw,practice,onContact,animate,
    dispose(){disposed=true;observer?.disconnect();scene?.dispose();},
    tips:['Di lato · cambia corsia','In su · salta','In giù · scivola'],
    win:'*Barriera superata!* Sei pronto per correre a MundoCity.',
    rules:[
      ['Partenza','Scorri di lato per cambiare città. Scorri in su per partire.'],
      ['Ostacoli','Scorri a destra o sinistra per cambiare corsia. Scorri in su per saltare le fioriere, in giù per passare sotto le tende. Se urti un ostacolo, la corsa finisce.'],
      ['Stelle e velocità','Segui le stelle. Ogni 230 metri cambi città, corri più veloce e le stelle valgono di più. I record restano su questo dispositivo senza EXP.']
    ]};
});
