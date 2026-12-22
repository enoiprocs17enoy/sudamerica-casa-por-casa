'use strict';
Impara.register('sprint',()=>{
  const film=Impara.story(0,step=>step+1);
  // The first upward gesture starts the run. Only subsequent ones jump.
  const stops=[0,20.8,47.8,70.8,95.8,109.2,119.5,142.5,145.8,166,179,187,198];
  const gestures=[null,'left','up','down','right','up','left','right','up','right','left','left'];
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
  film.scene('All’ultimo!',0,
    action('Puoi spostarti prima. *Scorri a destra* ora per 4 stelle!','right','Destra',2030),
    action('Scorri *in su* per saltare il nastro.','up','Su',1250));
  film.scene('Il portico',0,
    action('Sali a *sinistra*. Passerai nel primo anello.','left','Sinistra',1940),
    action('Primo anello! *Scorri a destra* verso il secondo.','right','Destra',1270),
    action('*Salta* e prendi il cristallo. Due anelli valgono 6 stelle!','up','Su',1720));
  film.scene('La sfilata',0,
    action('Schiva il tamburo. *Scorri a destra* per la prima nota.','right','Destra',1470),
    action('La seconda nota è al centro. *Scorri a sinistra*.','left','Sinistra',1230));
  let Run,bonuses,scene,run,container,observer,disposed=false,at=0,started,goal=0;
  let finalFrame=0,notes,lastNotes=-1,bonus;
  function paint(){
    if(!scene||!run||disposed)return;
    scene.resize();
    scene.draw(run,0,run.clock,false);
    // Show the actual reward during the swerve and keep it visible
    // when the learner pauses on the next gesture or tries it by hand.
    const showBonus=run.dodges>0&&run.clock-run.dodgeAt<1.2;
    const reward=run.pairs&&run.distance<170?bonuses.RING_BONUS:
      run.leaps&&run.distance<122?bonuses.RIBBON_BONUS:showBonus?bonuses.DODGE_BONUS:0;
    bonus.hidden=!reward;
    if(reward&&bonus.dataset.value!==String(reward)){
      bonus.dataset.value=String(reward);bonus.textContent='+'+reward+' ★';
    }
    const count=run.distance>=170?run.notes:-1;
    if(count!==lastNotes){
      notes.hidden=count<0;
      for(let i=0;i<3;i++)notes.children[i].textContent=i<count?'✓':'♪';
      notes.classList.toggle('earned',run.ward);
      lastNotes=count;
    }
  }
  function advance(distance){
    while(!run.dead&&run.distance<distance-.0001)
      run.tick(Math.min(1/120,(distance-run.distance)/run.speed),event=>{if((event==='star'||event==='gem'||event==='ring')&&distance<goal)scene.burst(run);});
  }
  function seek(step){
    if(!scene)return;
    if(finalFrame){cancelAnimationFrame(finalFrame);finalFrame=0;}
    run=new Run(false,()=>.2,'anelli-guida');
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
      const [logic,graphics]=await Promise.all([import('./sprint/corsa.js?v=28'),import('./sprint/disegno.js?v=40')]);
      if(disposed)return;
      bonuses=logic;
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
      // Show the third note lighting up as the player's swipe earns the shield.
      seek(film.end);
      run.input(gestures[film.end]);at=state;goal=stops[state];
      const start=performance.now(),from=stops[film.end];
      const finish=now=>{
        finalFrame=0;
        if(disposed||at!==state)return;
        const t=Math.min(1,(now-start)/930);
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
      notes=document.createElement('div');notes.className='tutorial-notes';notes.hidden=true;
      notes.dir='ltr';notes.setAttribute('aria-hidden','true');
      notes.innerHTML='<i>♪</i><i>♪</i><i>♪</i><svg viewBox="0 0 32 34" width="23" height="24"><path fill="#15c6ba" stroke="#fff5a8" stroke-width="2" d="M16 2Q23 6 29 6V15Q29 25 16 32Q3 25 3 15V6Q9 6 16 2Z"/><path fill="none" stroke="#2b1957" stroke-width="3.5" d="m9 15 5 5 9-10"/></svg>';
      bonus=document.createElement('div');bonus.className='tutorial-dodge';bonus.hidden=true;
      bonus.dir='ltr';bonus.setAttribute('aria-hidden','true');
      container.append(notes,bonus);load(canvas);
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
    const task='Prendi la *terza nota* per lo scudo. È a sinistra.';
    return {state:film.end,task,
      play([dir]){
        if(dir!==gestures[film.end])return {wrong:'Scorri a sinistra verso la nota.'};
        this.state=stops.length-1;return {won:true};
      },
      hint:()=>({key:'strada',swipe:'left',gesture:'Sinistra',text:'Scorri a sinistra verso la nota.'})};
  }
  return {name:'Mundo Sprint',theme:'race',icon:'race-icon',swipes:true,scenes:film.scenes,draw,practice,onContact,animate,
    dispose(){disposed=true;if(finalFrame)cancelAnimationFrame(finalFrame);observer?.disconnect();scene?.dispose();},
    tips:['Di lato · cambia corsia','In su · salta','In giù · scivola'],
    win:'*Scudo preso!* Ti protegge da un urto.',
    rules:[
      ['Partenza','Scorri di lato per cambiare città. Scorri in su per partire.'],
      ['Stella alata','Sulla corsia dorata segui la freccia per 5 stelle extra. Al portico puoi prenderne altre 5. Salta sulla rampa o scivola al centro. Se prendi la stella senza il bonus e le ali passano alla prossima, hai un secondo tentativo. Puoi anche proseguire senza rischiare.'],
      ['Ostacoli','Scorri a destra o sinistra per cambiare corsia. Scorri in su per saltare le fioriere, in giù per passare sotto le tende. Se urti in pieno un ostacolo senza scudo, la corsa finisce.'],
      ['All’ultimo!','Fuori dai portici, cambia corsia all’ultimo per evitare un tram, una barriera o un tamburo e prendi 4 stelle che contano per la serie. Se lo sfiori, continui ma perdi la serie e la corona di questa città.'],
      ['Nastro','Scorri in su per saltare il nastro e prendere 4 stelle. Oppure scorri in giù per passarci sotto e attivare la calamita.'],
      ['Campana','La campana è un bonus. Quando appare la freccia, scorri in su per farla suonare e prendere 5 stelle. Puoi anche passarci sotto.'],
      ['Mercato','Guarda le frecce. Salta il banco o scivola sotto la tenda. Il passaggio con le tre stelle dorate ti dà 3 stelle extra.'],
      ['Il portico','La rampa porta sul tetto. Puoi anche restare in strada. Sul tetto il cristallo vale due stelle e ti fa guadagnare due metri.'],
      ['Segui gli anelli','Attraversa il primo anello. Poi cambia corsia e salta o scivola per prendere il cristallo nel secondo. Guadagni 6 stelle in più.'],
      ['Tram lampo','Prendi le due stelle sui binari. Torna al centro per 3 stelle extra. Se aspetti il fulmine prima di rientrare, ne ottieni 9.'],
      ['La sfilata','Se il tamburo è nella tua corsia, scorri nella direzione della freccia. La prima nota è lì.'],
      ['Scudo','Segui le tre note cambiando corsia. Se le prendi tutte, lo scudo assorbe un urto. Se hai già lo scudo, guadagni 5 stelle extra.'],
      ['Nota doppia','Al bivio scegli una nota. Prendi quella viola come sempre, oppure scivola sulla nota doppia per 6 stelle extra. Se la manchi, perdi solo la nota. Poi torna al centro.'],
      ['Bis','Hai già lo scudo? Prendi tutte le note. Sulla terza resta a terra per 5 stelle o salta per il Bis. Ogni fila raccolta di seguito ti dà una stella extra, fino a 10. Se manchi una fila o urti un ostacolo, il Bis finisce.'],
      ['Calamita','Per 3,5 secondi attiri le stelle e ricevi una stella extra al secondo. I cristalli li prendi solo nella loro corsia.'],
      ['Passaporto','Prendi un cristallo per il timbro. Supera l’arco nella stessa corsa per farlo diventare d’oro.'],
      ['Serie di stelle','Prendi una stella per fila. Dopo 5 il valore raddoppia, dopo 10 triplica. Se salti una fila, la serie ricomincia.'],
      ['Stelle e velocità','Segui le stelle. Ogni 230 metri cambi città, corri più veloce e le stelle valgono di più. I record restano su questo dispositivo senza EXP.']
    ]};
});
