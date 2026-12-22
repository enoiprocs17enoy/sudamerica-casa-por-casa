// The same UTC calendar runs in the browser and the score verifier.
globalThis.Circuito=(()=>{
  const games=['passi','attico','ponteggi','tetti','prismi'];
  const windows={passi:.86,attico:1.55,ponteggi:.66,tetti:.65};
  const day=(now=Date.now())=>Math.floor(now/86400000);
  const current=(d=day())=>({id:games[d%games.length],seed:(Math.imul(d,2654435761)+731)>>>0,day:d});
  const daily=(id,seed,d=day())=>id===current(d).id&&seed===current(d).seed;
  const ticks=5400;
  const goals={passi:20,attico:15,ponteggi:25,tetti:25,prismi:40};
  const teams=[27,84,12,53,61,95];
  const skins=['Viola','Corallo','Laguna','Oro'];
  const limits=[0,3,8,18];
  const storage=n=>'mc.club.1.'+n;
  const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch{return false;}};
  function progress(n,d=day()){
    let p;
    try{p=JSON.parse(read(storage(n)));}catch{}
    if(!p||!Number.isSafeInteger(p.stars))p={stars:0,run:0,best:0,skin:0};
    if(p.day!==d){
      if(p.day!==d-1||!p.count)p.run=0;
      Object.assign(p,{day:d,count:0,arc:0,won:0});
    }
    return p;
  }
  function missions(p){return [p.count>=1,p.arc>=1,p.count>=3];}
  function finish(team,id,seed,score){
    if(!teams.includes(team)||!score||!games.concat(['guest','quartieri','prato','grattacieli']).includes(id))return;
    const p=progress(team),before=missions(p).filter(Boolean).length;
    if(!p.count++)p.run++;
    if(daily(id,seed))p.arc=Math.max(p.arc,score);
    p.best=Math.max(p.best,p.run);
    const gained=missions(p).filter(Boolean).length-before;
    p.stars+=gained;
    write('mc.club.team',team);
    if(!write(storage(team),JSON.stringify(p)))return 'Progressi temporanei';
    return gained?'★ '+gained+(gained===1?' missione completata':' missioni completate'):'';
  }
  const last=()=>teams.includes(+read('mc.club.team'))?+read('mc.club.team'):27;
  const title=()=>ArcadeCity.get(current().id).title;
  function link(){
    const {id,seed}=current();
    return MundoPlay.link(id,seed);
  }
  function house(p){
    return '<svg class="club-house s'+(skins[p.skin]?Number(p.skin):0)+'" aria-hidden="true" viewBox="0 0 84 78">'+
      '<ellipse cx="42" cy="69" rx="37" ry="7" fill="#351263" opacity=".3"/>'+
      '<g stroke="#321055" stroke-width="3" stroke-linejoin="round"><path d="M13 32L43 9L72 32V65L43 71L13 65Z" fill="#fff5c3"/>'+
      '<path d="M43 32L72 32V65L43 71Z" fill="#fac485"/><path d="M4 33L33 6L65 11L81 35L46 39L33 21L11 40Z" fill="currentColor"/>'+
      '<path d="M21 66V47Q28 39 35 47V69Z" fill="currentColor"/><path d="M51 47L65 45V57L51 59Z" fill="#88edff"/></g>'+
      '<path d="M54 12l3 6 7 1-5 5 1 7-6-4-7 4 2-7-5-5 7-1Z" fill="#fff6ad"/></svg>';
  }
  // One voluntary attempt per demo team. Never send on page load or reconnect.
  // Read only the daily arcade format. Storage and retries exclude codes and votes.
  const retryKey=team=>'mc.cup.retry.1.'+team;
  function receipt(r,d){
    if(!r||!daily(r.id,r.seed,d)||r.revision!==2||!Number.isSafeInteger(r.score)||r.score<1||
      !Number.isInteger(r.end)||r.end<0||r.end>ticks||!Array.isArray(r.events)||
      !r.events.length||r.events.length>2701)return null;
    let previous=-2;
    const events=[];
    for(const entry of r.events){
      if(!Array.isArray(entry)||entry.length!==3||!entry.every(Number.isFinite))return null;
      const [t,x,y]=entry;
      if(!Number.isInteger(t)||t<previous+2||t>r.end||x< -60||x>392||y< -260||y>860)return null;
      previous=t;
      events.push([t,x,y]);
    }
    const clean={id:r.id,seed:r.seed,events,end:r.end,score:r.score,revision:2};
    return JSON.stringify(clean).length<65000?clean:null;
  }
  function pending(team,d=day()){
    if(!teams.includes(team))return null;
    const k=retryKey(team),raw=read(k);
    if(!raw)return null;
    try{
      const data=raw.length<=65536&&JSON.parse(raw);
      const race=data.day===d&&receipt(data.race,d);
      if(race)return race;
    }catch{}
    try{if(read(k)===raw)localStorage.removeItem(k);}catch{}
    return null;
  }
  function reserve(team,r,d=day()){
    const race=receipt(r,d);
    if(!teams.includes(team)||!race)return false;
    const old=pending(team,d);
    if(old&&old.score>race.score)return true;
    return write(retryKey(team),JSON.stringify({day:d,race}));
  }
  // A retry or late acknowledgement belongs only to the exact run shown.
  // Two runs of today's challenge can have the same seed AND the same score.
  function matchesPending(team,r,d=day()){
    const clean=receipt(r,d);
    if(!clean)return false;
    const queued=pending(team,d);
    return !!queued&&JSON.stringify(queued)===JSON.stringify(clean);
  }
  function clearPending(team,r,d=day()){
    if(!matchesPending(team,r,d))return false;
    try{localStorage.removeItem(retryKey(team));return true;}catch{return false;}
  }
  // A local, unfinished demo is separate from the voluntary submission queue.
  // Never deserialize a game state, a team identity, credentials or a ballot.
  function interrupted(r,d){
    if(!r||!daily(r.id,r.seed,d)||r.revision!==2||!Number.isSafeInteger(r.score)||r.score<0||
       !Number.isInteger(r.end)||r.end<0||r.end>=ticks||!Array.isArray(r.events)||
       r.events.length>2700||(!r.events.length&&r.end===0))return null;
    if(r.id!=='attico'&&r.events[0]?.[0]!==0)return null;
    let previous=-2;
    const events=[];
    for(const entry of r.events){
      if(!Array.isArray(entry)||entry.length!==3||!entry.every(Number.isFinite))return null;
      const [t,x,y]=entry;
      if(!Number.isInteger(t)||t<previous+2||t>r.end)return null;
      if(r.id==='passi'){
        if(Math.abs(x)+Math.abs(y)!==60||x*y!==0)return null;
      }else if(r.id==='prismi'){
        if(x< -60||x>392||y< -260||y>860||!Number.isInteger(x*4)||!Number.isInteger(y*4))return null;
      }else if(r.id==='ponteggi'){
        if((x!==90&&x!==270)||y!==0)return null;
      }else if(x!==0||y!==0)return null;
      events.push([t,x,y]);previous=t;
    }
    return {id:r.id,seed:r.seed,events,end:r.end,score:r.score,revision:2};
  }
  function session(team,d=day()){
    if(!teams.includes(team)||d!==day())return null;
    const k='mc.cup.run.1.'+team;
    let raw=read(k),saved=null;
    const current=()=>day()===d&&read(k)===raw;
    function clear(){
      // A stale tab must leave a different, more recent snapshot untouched.
      if(!raw||!current())return false;
      try{localStorage.removeItem(k);raw=saved=null;return true;}catch{return false;}
    }
    if(raw){
      try{saved=raw.length<=65536&&interrupted(JSON.parse(raw),d);}catch{}
      if(!saved)clear();
    }
    function save(run){
      const clean=interrupted(run,d);
      if(!clean)return false;
      const next=JSON.stringify(clean);
      if(next.length>65536||!current())return false;
      if(next!==raw&&!write(k,next))return false;
      raw=next;saved=clean;return true;
    }
    return {get saved(){return saved;},current,clear,save};
  }
  function hub(){
    const p=progress(last()),done=missions(p).filter(Boolean).length;
    const waiting=teams.filter(n=>pending(n));
    const resume=teams.some(n=>session(n)?.saved);
    return '<div class="club"><a class="club-day" href="'+link()+'">'+house(p)+
      '<span><small>Sfida del giorno · 90 s</small><strong>'+title()+'</strong></span><b>'+(resume?'Riprendi':'Gioca')+'</b></a>'+
      '<button data-club="home">Coppe e missioni <span>★ '+done+'/3　›</span></button>'+
      (waiting.length?'<button data-club="retry"><b>Invio in sospeso</b><span>'+waiting.length+'　›</span></button>':'')+'</div>';
  }
  let roster=[];
  function setTeams(list){roster=list.map(({number,city,code})=>({number,city,code}));}
  function profile(team){
    const p=progress(team),done=missions(p);
    const labels=['Fai punti in un gioco competitivo','Fai punti nella sfida di oggi','Fai punti in tre partite oggi'];
    return '<div class="club-profile">'+house(p)+'<div><strong>★ '+p.stars+' · '+p.run+' giorni di fila</strong><small>Serie migliore · '+p.best+' giorni</small></div></div>'+
      '<div class="club-missions">'+labels.map((l,i)=>'<div class="'+(done[i]?'met':'')+'"><b>'+(done[i]?'✓':i===2?Math.min(p.count,3)+'/3':'○')+'</b>'+l+'</div>').join('')+'</div>'+
      '<a class="mc-go" href="'+link()+'">Gioca · '+title()+'</a><strong>Colori della casa di prova</strong>'+
      '<div class="skins">'+skins.map((s,i)=>'<button data-skin="'+i+'" class="s'+i+'" aria-pressed="'+(i===p.skin)+'" '+(p.stars<limits[i]?'disabled':'')+'><i></i>'+s+(p.stars<limits[i]?' ★'+limits[i]:'')+'</button>').join('')+'</div>'+
      '<small>Ogni missione vale una stella. I colori sono solo per la sala giochi. La giornata cambia a mezzanotte UTC.</small>';
  }
  function wear(n,i){
    const p=progress(n);
    if(teams.includes(n)&&Number.isInteger(i)&&skins[i]&&p.stars>=limits[i]){
      p.skin=i;write(storage(n),JSON.stringify(p));write('mc.club.team',n);
    }
  }
  async function show(button,team=last(),race=null){
    if(button.disabled)return;
    button.disabled=true;
    try{
      const m=await import('./coppe.js?v=6');
      const retry=button.dataset.club==='retry';
      if(retry)team=teams.find(n=>pending(n))??team;
      if(button.isConnected)m.open(team,race,roster,retry);
    }
    catch{button.textContent='Riprova con la rete';}
    finally{button.disabled=false;}
  }
  return {current,day,daily,session,pending,reserve,clearPending,matchesPending,retryKey,receipt,windows,ticks,goals,teams,progress,missions,finish,wear,profile,show,hub,setTeams,title,link};
})();
