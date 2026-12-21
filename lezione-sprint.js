'use strict';
Impara.register('sprint',()=>{
  const film=Impara.story(0,step=>step+1);
  // The first upward gesture starts the run. Only subsequent ones jump.
  const stops=[0,20.8,47.8,70.8,86.8,109.2,119.5,138.9,145.8,163];
  const gestures=[null,'left','up','down','right','up','left','right','up'];
  const action=(text,swipe,gesture,hold)=>({text,key:'strada',swipe,gesture,hold});
  film.scene('Parti e cambia corsia',0,
    action('*Scorri in su* per partire. Segui le stelle!','up','Su',1830),
    action('Arriva un tram. *Scorri a sinistra* verso le stelle.','left','Sinistra',2340));
  film.scene('Salta la fioriera',1,
    action('Fioriere in ogni corsia! *Scorri in su* per saltare.','up','Su',2020));
  film.scene('Passa sotto la tenda',2,
    action('Sotto la tenda c’è spazio. *Scorri in giù*!','down','Giù',1690));
  // Rehearse the same opening route with the game's own camera, movement
  // and collisions. A fixed sequence of inputs makes each scene seekable.
  film.scene('Segui le stelle',0,
    action('La via libera è al centro. *Scorri a destra*.','right','Destra',1840),
    action('C’è una cassetta. *Scorri in su* per saltarla.','up','Su',1250));
  film.scene('Il portico',0,
    action('Puoi passare sotto. Per salire, *scorri a sinistra*.','left','Sinistra',1940),
    action('Ora *scorri a destra*. Il cristallo vale due stelle.','right','Destra',1270));
  let Run,scene,run,container,observer,disposed=false,at=0,started,goal=0;
  let finalFrame=0;
  function paint(){
    if(!scene||!run||disposed)return;
    scene.resize();
    scene.draw(run,0,run.clock,false);
  }
  function advance(distance){
    while(!run.dead&&run.distance<distance-.0001)
      run.tick(Math.min(1/120,(distance-run.distance)/run.speed),event=>{if((event==='star'||event==='gem')&&distance<goal)scene.burst(run);});
  }
  function seek(step){
    if(!scene)return;
    if(finalFrame){cancelAnimationFrame(finalFrame);finalFrame=0;}
    run=new Run(false,()=>.2,'musica');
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
      const [logic,graphics]=await Promise.all([import('./sprint/corsa.js?v=11'),import('./sprint/disegno.js?v=15')]);
      if(disposed)return;
      Run=logic.Run;scene=new graphics.Scene(canvas,true);
      seek(at);
      observer=new ResizeObserver(paint);observer.observe(container);
      canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
      canvas.addEventListener('webglcontextrestored',()=>{if(!disposed){scene.stage.init();paint();}});
    }catch{if(!disposed)fallback();}
  }
  function draw(stage,controls,state){
    if(run&&at===state&&(finalFrame||run.distance>=goal-.0001))return;
    if(scene&&at===film.end&&state===film.end+1&&!scene.reduced){
      // A real upward swipe completes the same live run. Keep the final
      // jump in motion so the player sees why the crystal was earned.
      seek(film.end);
      run.input('up');at=state;goal=stops[state];
      const start=performance.now(),from=stops[film.end];
      const finish=now=>{
        finalFrame=0;
        if(disposed||at!==state)return;
        const t=Math.min(1,(now-start)/1340);
        advance(from+(goal-from)*t);paint();
        if(t<1)finalFrame=requestAnimationFrame(finish);
      };
      finalFrame=requestAnimationFrame(finish);return;
    }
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
    const task='Salta la cassetta e prendi il *cristallo*.';
    return {state:film.end,task,
      play([dir]){
        if(dir!=='up')return {wrong:'Per saltare, scorri dal basso verso l’alto.'};
        this.state=stops.length-1;return {won:true};
      },
      hint:()=>({key:'strada',swipe:'up',gesture:'Su',text:'Appoggia il dito sulla strada e scorri verso l’alto.'})};
  }
  return {name:'Mundo Sprint',theme:'race',icon:'race-icon',swipes:true,scenes:film.scenes,draw,practice,onContact,animate,
    dispose(){disposed=true;if(finalFrame)cancelAnimationFrame(finalFrame);observer?.disconnect();scene?.dispose();},
    tips:['Di lato · cambia corsia','In su · salta','In giù · scivola'],
    win:'*Cristallo preso!* Hai superato il portico.',
    rules:[
      ['Partenza','Scorri di lato per cambiare città. Scorri in su per partire.'],
      ['Ostacoli','Scorri a destra o sinistra per cambiare corsia. Scorri in su per saltare le fioriere, in giù per passare sotto le tende. Se urti un ostacolo, la corsa finisce.'],
      ['Il portico','La rampa porta sul tetto. Puoi anche restare in strada. Sul tetto il cristallo vale due stelle e ti fa guadagnare due metri.'],
      ['Scudo','Segui le tre note cambiando corsia. Se le prendi tutte, lo scudo assorbe un urto. Se hai già lo scudo, guadagni 5 stelle extra.'],
      ['Calamita','Per 3,5 secondi attiri le stelle e ricevi una stella extra al secondo. I cristalli li prendi solo nella loro corsia.'],
      ['Passaporto','Prendi un cristallo per il timbro. Supera l’arco nella stessa corsa per farlo diventare d’oro.'],
      ['Serie di stelle','Prendi una stella per fila. Dopo 5 il valore raddoppia, dopo 10 triplica. Se salti una fila, la serie ricomincia.'],
      ['Stelle e velocità','Segui le stelle. Ogni 230 metri cambi città, corri più veloce e le stelle valgono di più. I record restano su questo dispositivo senza EXP.']
    ]};
});
