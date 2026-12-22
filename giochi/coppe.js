const endpoint='https://hqcsecqbwaxwmaleapse.supabase.co/functions/v1/mundo-cup';
const headers={apikey:'sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI','Content-Type':'application/json'};
const countries={IT:'Italia',JP:'Giappone',AR:'Argentina'};
export function scoreResponse(data,teams,team,race){
  if(!Array.isArray(data?.scores)||data.scores.length>teams.length)return false;
  const seen=new Set(),limits={today_best:300,weekly:2100,monthly:9300,record:300,season:8400,previous:8400,tier:4};
  for(const row of data.scores){
    if(!teams.includes(row?.team_id)||seen.has(row.team_id))return false;
    seen.add(row.team_id);
    for(const [key,max] of Object.entries(limits)){
      if(Object.hasOwn(row,key)&&(!Number.isSafeInteger(row[key])||row[key]<0||row[key]>max))return false;
    }
  }
  if(!race)return true;
  const expected=Math.min(300,Math.max(1,Math.round(race.score*100/Circuito.goals[race.id])));
  // A concurrent better score is valid. An acknowledgement with no matching
  // daily result does not clear a queued submission.
  return data.value===expected&&data.scores.some(r=>r.team_id===team&&r.today_best>=expected);
}
export function board(roster,rows,period){
  const values=new Map();
  for(const t of roster){
    const row=rows.find(r=>r.team_id===t.number);
    const name=period==='monthly'?countries[t.code]:t.city;
    const item=values.get(name)||{name,sum:0,count:0};
    item.count++;item.sum+=row?.[period]||0;values.set(name,item);
  }
  return [...values.values()].map(({name,sum,count})=>({name,points:sum/count})).sort((a,b)=>b.points-a.points);
}
const divisions=['Bronzo','Argento','Oro','Diamante','Leggenda'];
const thresholds=[0,700,1400,2800,4200];
export function weeklyRival(ids,team,day){
  // Circle method. Opponents rotate each Monday, everyone plays once a week.
  const circle=ids.slice(1),week=Math.floor((day-4)/7);
  const pivot=(week%circle.length+circle.length)%circle.length;
  const order=[ids[0],...circle.slice(pivot),...circle.slice(0,pivot)];
  return order[order.length-1-order.indexOf(team)];
}
export function division(points){return thresholds.filter(min=>points>=min).length-1;}
function rivalry(box,team,roster,rows){
  const day=Circuito.day(),until=28-((day-19723)%28+28)%28;
  const opponent=weeklyRival(roster.map(t=>t.number),team,day);
  const find=n=>rows.find(r=>r.team_id===n)||{};
  const row=find(team),now=row.season||0,tier=division(now);
  const side=n=>'<span>'+roster.find(t=>t.number===n).city+'<b>'+(find(n).weekly||0)+'</b></span>';
  const badge=divisions[row.tier||0];
  box.innerHTML='<small>Duello della settimana</small><div>'+side(team)+'<i>VS</i>'+side(opponent)+'</div>'+
    '<small>Divisione attuale</small><strong>'+badge+'</strong>'+
    '<small>Record</small><b>'+(row.record||0)+'</b>'+
    '<small>Fine stagione</small><b>'+until+' <span>giorni</span></b>'+
    '<small>Prossima divisione</small><b>'+divisions[tier]+'</b>'+
    '<progress value="'+now+'" max="'+(thresholds[tier+1]||8400)+'"></progress>'+
    '<span>'+now+(thresholds[tier+1]?' / '+thresholds[tier+1]:'')+'</span>'+
    '<details><summary>Come funziona</summary><p>Ogni stagione dura 28 giorni. Il totale della città determina la divisione successiva. Puoi salire o scendere.</p>'+
    divisions.map((name,i)=>'<div><span>'+name+'</span><b>'+thresholds[i]+'</b></div>').join('')+
    '<div><span>Record giornaliero</span><b>'+(row.record||0)+'</b></div></details>';
}
export function open(team,race,roster,recover=false){
  const d=document.createElement('dialog');d.className='mc-dialog';
  d.innerHTML='<header><h2>Coppe e missioni</h2><button aria-label="Chiudi">✕</button></header>'+
    '<section><div class="club-tabs"><button>Missioni</button><button>Coppe</button><button>Salvataggi</button></div>'+
    '<select aria-label="Casa di prova" class="team-pick"></select><article></article></section><p role="status"></p>';
  const main=d.querySelector('article'),message=d.querySelector('p'),pick=d.querySelector('select');
  const tabs=Array.from(d.querySelectorAll('.club-tabs button'));
  for(const t of roster)pick.add(new Option('Casa '+t.number+' · '+t.city,t.number));
  pick.value=team;pick.disabled=!!race;
  let index=race||recover?1:0,period='weekly',rows=[],sent=false,controller,received=false,checkQueue;
  const close=()=>d.close();
  d.querySelector('header button').onclick=close;
  document.body.append(d);
  function storage(e){
    if(d.open&&checkQueue&&(e.key===null||e.key===Circuito.retryKey(team)))checkQueue();
  }
  window.addEventListener('storage',storage);
  window.addEventListener('popstate',close);
  d.onclose=()=>{
    window.removeEventListener('storage',storage);
    controller?.abort();window.removeEventListener('popstate',close);d.remove();
    const card=document.querySelector('#sim .club');
    if(card)card.outerHTML=Circuito.hub();
  };
  function render(){
    checkQueue=null;
    controller?.abort();
    message.textContent='';
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
    pick.hidden=index===2;
    if(index===0){
      main.innerHTML=Circuito.profile(team);
      for(const b of main.querySelectorAll('[data-skin]'))b.onclick=()=>{
        Circuito.wear(team,+b.dataset.skin);render();
      };
      return;
    }
    if(index===2){
      main.textContent='Caricamento…';
      import('./salvataggi.js?v=3').then(m=>{if(index===2&&d.open)m.mount(main,message);})
        .catch(()=>{if(index===2)main.textContent='Riprova con la rete.';});
      return;
    }
    const queued=Circuito.pending(team),entry=sent?null:race||queued;
    const resuming=!!entry&&!race;
    main.innerHTML='<p><b>Coppa delle città</b> · Demo</p><p>'+Circuito.title()+' · 90 s</p>'+
      (entry?'<div class="mc-submit">'+
        (resuming?'<strong><span>Invio in sospeso</span> · ★ '+entry.score+'</strong>':'')+
        '<p>Invii squadra, risultato e gesti. Il server conserva solo il record della città.</p>'+
        '<small>Se manca la conferma, puoi riprovare dalla sala fino alle 00:00 UTC.</small>'+
        '<button class="mc-go" data-send>'+(resuming?'Riprova l’invio':'Verifica e invia')+'</button>'+
        (resuming?'<button data-discard>Rimuovi dal dispositivo</button>':'')+'</div>':'')+
      '<div class="club-tabs"><button>Oggi</button><button>Settimana</button><button>Paesi</button><button>Stagione</button></div><ol></ol><div class="mc-league" hidden></div>'+
      '<small></small><button data-refresh>Aggiorna</button>';
    const dates=main.querySelectorAll('.club-tabs button'),list=main.querySelector('ol');
    const periods=['today_best','weekly','monthly','season'];
    const send=main.querySelector('[data-send]'),retry=main.querySelector('[data-refresh]');
    const discard=main.querySelector('[data-discard]');
    let posting=false;
    // Never re-create a withdrawn retry or silently substitute another run.
    // Recheck synchronously too, since storage events can be delayed.
    function current(){
      if(!resuming)return true;
      if(!send.isConnected)return false;
      if(Circuito.matchesPending(team,entry))return true;
      const area=send.closest('.mc-submit');
      area.innerHTML='<span role="status">L’invio in sospeso è cambiato. Aggiorna per controllare.</span>'+
        '<button data-reload>Aggiorna</button>';
      area.querySelector('button').onclick=render;
      return false;
    }
    if(resuming)checkQueue=()=>{if(!posting&&!sent)current();};
    if(discard)discard.onclick=()=>{
      if(!current())return;
      if(!confirm(window.GameI18n?.t('Rimuovere il risultato in sospeso da questo dispositivo?')||'Rimuovere il risultato in sospeso da questo dispositivo?'))return;
      if(!current())return;
      Circuito.clearPending(team,entry);
      render();
    };
    function rank(){
      dates.forEach((b,i)=>b.setAttribute('aria-pressed',periods[i]===period));
      list.replaceChildren();
      const mine=roster.find(t=>t.number===team);
      let rank=0,last;
      for(const {name,points} of board(roster,rows,period)){
        if(last!==points)rank=list.childElementCount+1;
        last=points;
        const li=document.createElement('li');
        if(name===(period==='monthly'?countries[mine.code]:mine.city))li.className='mc-mine';
        li.textContent=(points?rank+'º  ':'')+name;
        const b=document.createElement('b');b.textContent=points?points.toLocaleString('it-IT'):'–';
        li.append(b);list.append(li);
      }
      const league=main.querySelector('.mc-league');
      league.hidden=period!=='season'||!received;
      if(!league.hidden)rivalry(league,team,roster,rows);
      main.querySelector('article > small').textContent=(period==='season'?'Stagione di 28 giorni · Miglior punteggio di ogni giorno.':period==='monthly'?'Campionato mensile · Media delle città del Paese, comprese quelle a zero.':
        'Dal lunedì si somma il miglior risultato di ogni giorno. Orario UTC.')+' Oggi '+Circuito.goals[Circuito.current().id]+' punti valgono 100 in coppa. Massimo 300 al giorno. Nessun premio reale.';
    }
    async function request(post){
      if(post?posting||sent:retry.disabled)return;
      const submitting=post?Circuito.receipt(entry,Circuito.day()):null;
      if(post&&!submitting){
        Circuito.pending(team);
        main.querySelector('.mc-submit')?.remove();
        message.textContent='Sfida scaduta. Gioca quella di oggi.';return;
      }
      if(post&&!current())return;
      // A slow leaderboard refresh must not delay a tap on Send or Remove.
      if(post){posting=true;controller?.abort();}
      const target=team;
      // Persist before the request so closing this dialog or the app is safe.
      const saved=post&&(resuming||Circuito.reserve(target,submitting));
      const task=new AbortController();controller=task;
      const timer=setTimeout(()=>task.abort(),9500);
      retry.disabled=true;
      if(send)send.disabled=post;
      if(discard)discard.disabled=post;
      message.textContent=post?'Verifica in corso…':'Caricamento…';
      try{
        const r=await fetch(endpoint,{headers,method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:task.signal,
          body:JSON.stringify(post?{action:'enter',team:target,race:submitting}:{action:'board'})});
        if(task!==controller||!retry.isConnected)return;
        if(r.status===422){message.textContent='Risultato non confermato. Controlla la data della sfida e riprova.';return;}
        if(!r.ok)throw Error();
        const data=await r.json();
        if(!scoreResponse(data,Circuito.teams,target,submitting))throw Error();
        if(task!==controller||!retry.isConnected)return;
        rows=data.scores;received=true;rank();
        if(post){
          Circuito.clearPending(target,submitting);
          sent=true;main.querySelector('.mc-submit')?.remove();
          message.textContent='✓ Verificato · '+data.value+' punti coppa';
        }
        else message.textContent=rows.length?'':'Nessun risultato verificato finora.';
      }catch{
        if(task===controller&&retry.isConnected)message.textContent=post?
          (saved?'Invio da confermare. Riprova dalla sala prima delle 00:00 UTC.':'Invio non riuscito. Riprova prima di chiudere la pagina.'):
          'Connessione non disponibile. Riprova tra poco.';
      }finally{
        clearTimeout(timer);
        if(task===controller){
          posting=false;retry.disabled=false;
          if(send)send.disabled=sent;
          if(discard)discard.disabled=false;
          if(post&&resuming&&!sent&&!current())message.textContent='';
        }
      }
    }
    dates.forEach((b,i)=>b.onclick=()=>{period=periods[i];rank();});
    retry.onclick=()=>request(false);
    if(send)send.onclick=()=>request(true);
    rank();if(!received)request(false);
  }
  pick.onchange=()=>{team=+pick.value;sent=false;render();};
  tabs.forEach((b,i)=>b.onclick=()=>{index=i;render();});
  d.showModal();render();
}
