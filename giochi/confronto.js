// Same device, same draw. Keep the optional comparison in memory. Entries
// (including personal photos) are shared by identity, never matched by name.
export function remember(rounds){
  return rounds.flat().map(({a,b,winner})=>({a,b,winner}));
}

export function compare(before,rounds){
  const current=rounds.flat();
  let same=0,common=0,first;
  // A fixed draw preserves each slot even when people play out of order
  // from the big bracket. A new opponent means a different question.
  current.forEach(({a,b,winner},index)=>{
    const prior=before[index];
    if(!prior||!(a===prior.a&&b===prior.b||a===prior.b&&b===prior.a))return;
    common++;
    if(prior.winner===winner)same++;
    else if(!first)first=[prior.winner,winner];
  });
  return {same,common,first,champions:[before.at(-1).winner,current.at(-1).winner]};
}

// One private tap each. Switching hands always goes through a neutral screen.
// The first choice is never part of the rendered state or the tournament.
export function runoff([a,b]){
  if(a===b)return;
  let stage='start',pick,winner;
  return {
    get stage(){return stage;},
    get winner(){return winner;},
    act(key){
      if(key==='ready'&&(stage==='start'||stage==='pass')){
        stage=stage==='start'?'one':'two';return true;
      }
      if(!['one','two'].includes(stage)||!['leftPick','rightPick'].includes(key))return false;
      const choice=key==='leftPick'?a:b;
      if(stage==='one'){pick=choice;stage='pass';}
      else{winner=pick===choice?pick:null;pick=undefined;stage='done';}
      return true;
    }
  };
}

const icon='<svg aria-hidden="true" viewBox="0 0 96 65" width="96" height="65" fill="none" stroke="#35115e" stroke-width="3" stroke-linejoin="round">'+
  '<g transform="rotate(-12 33 33)"><rect x="11" y="6" width="40" height="52" rx="9" fill="#ffcf3b"/><path d="M20 31 30 21 41 31V44H20Z" fill="#fff"/><path d="m17 32 13-13 13 13" stroke="#81248b" stroke-width="5"/></g>'+
  '<g transform="rotate(12 63 33)"><rect x="45" y="6" width="40" height="52" rx="9" fill="#65ece0"/><path d="M65 19 69 27 79 28 72 35 74 45 65 40 56 45 58 35 51 28 61 27Z" fill="white"/></g></svg>';
const panel=(title,body)=>'<div class="together"><h2 tabindex="-1">'+title+'</h2>'+body+'</div>';
const call=(button,key,word)=>button(key,word,'primary wide');
const note='<p>Vedrete i campioni e la prima scelta diversa. Il confronto resta su questo telefono.</p>';

export function offer(button){
  return panel('Giocate sullo stesso telefono',icon+
    '<p>Il tuo amico giocherà lo stesso tabellone senza vedere il tuo risultato.</p>'+note+
    call(button,'allowDuo','Proponi il confronto')+button('plainDuo','Gioca senza confronto','wide')+
    button('cancelDuo','Torna al risultato','skip'));
}

export function request(button){
  return '<div class="duo-request"><h2>Confrontiamo le scelte?</h2>'+note+
    call(button,'showDuo','Mostra il confronto')+button('skipDuo','No, grazie','wide')+'</div>';
}

export function result(summary,duel,button,dishLabel){
  const {champions,first,same,common}=summary;
  const [a,b]=champions;
  const twins=a===b;
  const pair=(items,players=true)=>'<div class="duo-pair">'+items.map((entry,i)=>
    '<div>'+(players?'<b>'+(i?'Giocatore 2':'Giocatore 1')+'</b>':'')+dishLabel(entry)+'</div>').join('')+'</div>';
  const solo=entry=>'<div class="duo-one">'+dishLabel(entry)+'</div>';
  const back=button('closeDuo','Torna al risultato','wide');
  if(duel){
    const summaryButton=button('againDuo','Torna al confronto','wide');
    if(duel.stage==='start')return panel('Passa il telefono al giocatore 1',icon+
      '<p>Scegliete in segreto. Se scegliete lo stesso campione, vince. Altrimenti è un pareggio.</p>'+
      call(button,'ready','Tocca a me')+summaryButton);
    if(duel.stage==='pass')return panel('Passa il telefono al giocatore 2',icon+
      '<p>La prima scelta è nascosta.</p>'+call(button,'ready','Tocca a me')+summaryButton);
    if(duel.stage==='done')return panel(duel.winner?'Avete scelto lo stesso campione!':'Pari merito!',
      (duel.winner?solo(duel.winner):pair(champions,false))+summaryButton+back);
    const card=(entry,key)=>'<button type="button" class="dish-card" data-do="'+key+'">'+dishLabel(entry)+
      '<span class="vote-action">Scegli</span></button>';
    return panel(duel.stage==='one'?'Giocatore 1':'Giocatore 2',
      '<p>Quale preferisci?</p><div class="duel">'+card(a,'leftPick')+card(b,'rightPick')+'</div>'+summaryButton);
  }
  const repeated=first&&first[0]===a&&first[1]===b;
  return panel(twins?'Stesso campione!':'Due campioni diversi',
    (twins?solo(a):pair(champions))+
    '<div class="duo-count"><span>Scelte uguali nelle sfide in comune</span><strong dir="ltr">'+same+' / '+common+'</strong>'+
    '<meter min="0" max="'+common+'" value="'+same+'" aria-hidden="true"></meter></div>'+
    (repeated?'<p>La prima scelta diversa è fra questi due campioni.</p>':
      first?'<h3>Prima differenza nel tabellone</h3>'+pair(first):'')+
    (twins?'':call(button,'runoff','Sfida dei campioni'))+back);
}
