'use strict';
Impara.register('sprint',()=>{
  const film=Impara.story(0,step=>step+1);
  const gestures=['left','up','down','right'];
  const action=(text,swipe,gesture)=>({text,key:'strada',swipe,gesture,hold:2380});
  film.scene('Cambia corsia',0,
    {text:'Per partire *scorri in su*. La corsa prosegue da sé. Le stelle ti mostrano una strada sicura.'},
    action('La barriera blocca il centro. *Scorri a sinistra* per prendere la stella.','left','Sinistra'));
  film.scene('Salta la fioriera',1,
    {text:'Ecco le *fioriere*. Occupano tutte le corsie. Puoi saltarle!'},
    action('Poco prima della fioriera, *scorri in su* per saltare.','up','Su'));
  film.scene('Passa sotto la tenda',2,
    {text:'La *tenda* è in alto. Guarda lo spazio libero sotto.'},
    action('Ora *scorri in giù*. La ragazza si abbassa e passa sotto la tenda.','down','Giù'));
  // Rehearse the same opening route with the game's own camera, movement
  // and collisions. A fixed sequence of inputs makes each scene seekable.
  const stops=[20.8,47.8,70.8,89.8,105];
  let Run,scene,run,container,observer,disposed=false,at=0,previousTime,goal=0;
  function paint(){
    if(!scene||!run||disposed)return;
    scene.resize();
    scene.draw(run,0,run.clock,false);
  }
  function advance(distance){
    while(!run.dead&&run.distance<distance-.0001)
      run.tick(Math.min(1/120,(distance-run.distance)/run.speed),event=>{if(event==='star'&&distance<goal)scene.burst(run);});
  }
  function seek(step,play){
    if(!scene)return;
    run=new Run(false,()=>.2);
    goal=stops[step];previousTime=null;
    for(let i=0;i<step;i++){advance(stops[i]);run.input(gestures[i]);}
    if(!play)advance(goal);
    scene.reset();paint();
  }
  function fallback(){
    container.innerHTML='<img alt="Mundo Sprint" src="sprint/sprint.svg"><strong>Il 3D richiede WebGL. Segui i gesti.</strong>';
  }
  async function load(canvas){
    try{
      const [logic,graphics]=await Promise.all([import('./sprint/corsa.js?v=2'),import('./sprint/disegno.js?v=2')]);
      if(disposed)return;
      Run=logic.Run;scene=new graphics.Scene(canvas);
      seek(at,false);
      observer=new ResizeObserver(paint);observer.observe(container);
      canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
      canvas.addEventListener('webglcontextrestored',()=>{if(!disposed){scene.stage.init();paint();}});
    }catch{if(!disposed)fallback();}
  }
  function draw(stage,controls,state){
    at=state;
    if(!container){
      container=document.createElement('div');container.className='tutorial-road';
      container.dataset.key='strada';container.setAttribute('aria-label','Scorri sulla strada per provare il gesto.');
      const canvas=document.createElement('canvas');container.append(canvas);stage.append(container);
      load(canvas);
    }
    seek(state,false);
  }
  function onContact(stage,b){if(b.swipe)seek(at,true);}
  function animate(stage,time,b,contact){
    if(!run||!b.swipe||contact<0||run.distance>=goal-.0001)return;
    const dt=(time-(previousTime??time))*.001;previousTime=time;
    advance(Math.min(goal,run.distance+dt*run.speed));paint();
  }
  function practice(){
    const task='La stella è a *destra*. Scorri a destra sulla strada per evitare la barriera.';
    return {state:film.end,task,
      play([dir]){
        if(dir!=='right')return {wrong:'Scorri da sinistra a destra, verso la corsia libera.'};
        this.state=4;return {won:true};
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
