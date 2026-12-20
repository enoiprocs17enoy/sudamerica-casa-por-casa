'use strict';
// Dish cards use the same local photos and flags as the tournament. The
// practice draw never calls the vote, reward or save handlers.
window.GuidaSapori=(catalog,dishLabel)=>{
  for(const mode of ['solo','guest'])Impara.register(mode,()=>{
    const solo=mode==='solo';
    const pairs=[[0,3],[6,15]];
    const film=Impara.story({pair:pairs[0]},(state,key)=>({...state,pick:key,winner:solo?key:'b'}));
    film.scene('La prima semifinale',0,
      {text:solo?'Qui decidi *tu* chi passa.':'Ai Mondiali voti *con le altre case*.'},
      {text:'Sotto le foto leggi *nome e Paese*.',path:['a','b'],gap:850},
      {text:'Scegliamo la *pizza*. Basta un tocco.',key:'a',taps:1,
        task:'Per provare questa mossa tocca la pizza.'});
    film.scene('Chi va in finale?',1,
      {text:solo?'Passa la *pizza*. Il sushi è fuori.':'Pizza 4, sushi *6*. Passa il sushi!',key:solo?'a':'b'},
      {text:solo?'Hai cambiato idea? Puoi *annullare* la scelta.':
        'Tutti vedono il risultato. Il tuo voto è *privato*.',key:solo?'a':'b'});
    function draw(stage,controls,state){
      const card=(key,i)=>{
        const selected=state.pick===key,won=state.winner===key;
        let label='Vota';
        if(state.pick)label=solo?(won?'✓ Passa':'Eliminato'):(won?'✓ 6 voti':'4 voti');
        return '<button class="dish-card'+(won?' chosen-dish':'')+'" data-key="'+key+'" type="button">'+dishLabel(catalog[i])+
          '<span class="vote-action">'+label+'</span>'+(selected?'<small>La tua scelta</small>':'')+'</button>';
      };
      const title=state.final?'Finale':state.pair===pairs[0]?'Semifinale 1':'Semifinale 2';
      stage.innerHTML='<div class="taste-round"><strong>'+title+' · Prova</strong><div class="duel">'+
        card('a',state.pair[0])+card('b',state.pair[1])+'</div></div>';
    }
    function practice(){
      const state={pair:pairs[1]};
      const task='Seconda semifinale. *Tocca il piatto* che preferisci.';
      function play([key]){
        if(!state.final){
          const chosen=state.pair[key==='a'?0:1];
          state.pair=[solo?0:3,chosen];state.final=true;
          return {text:solo?'La tua scelta arriva in *finale*. Tocca il tuo campione.':
            'Stavolta il tuo piatto passa con 6 voti a 4. Ora *vota in finale*.'};
        }
        state.pick=state.winner=key;
        return {won:true};
      }
      const hint=()=>({text:'Entrambe le scelte vanno bene. Tocca una delle due foto.'});
      return {state,task,play,hint};
    }
    return {name:solo?'Il mio torneo':'Mondiali dei sapori',theme:'tastes',icon:'taste-icon',scenes:film.scenes,draw,practice,
      tips:['Un tocco per votare',solo?'Decidi tu chi passa':'Contano tutti i voti','Chi vince va avanti'],
      win:solo?'Hai scelto il tuo *campione*! Puoi iniziare un torneo con i tuoi piatti.':
        'Il tuo piatto ha vinto *6 a 4* in questa prova. Il voto di allenamento resta qui.',
      rules:solo?[
        ['Prepara il torneo','Scegli da 8 a 64 piatti. Con “Aggiungi un piatto” inserisci anche i tuoi prima di iniziare.'],
        ['Scegli il vincitore','Tocca il piatto che preferisci. Passa al turno successivo. Puoi annullare la tua ultima scelta.'],
        ['Segui il tabellone','Tocca “Tabellone completo” per vedere gli abbinamenti. Vince il piatto che scegli in finale. Il torneo resta in questa scheda fino al ricaricamento.']
      ]:[
        ['Qualificazioni','Scegli un piatto o candidane uno nuovo. Il codice della casa identifica il tuo Paese.'],
        ['Eliminatorie','Tocca una sfida aperta nel tabellone, poi vota un piatto. Contano anche gli altri voti. Il risultato è visibile, la tua scelta è privata.'],
        ['Fino alla finale','Chi passa affronta un nuovo piatto. Puoi ingrandire e spostare il tabellone con le dita. In questa versione voti e premi sono simulati.']
      ]};
  });
};
