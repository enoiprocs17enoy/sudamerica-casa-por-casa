'use strict';
// A single effects bus per page. Gameplay and the tutorial voice are independent.
window.MundoPlay=(()=>{
  let sound=true,touch=true,ctx,next=0;
  try{
    sound=localStorage.getItem('mc.suoni')!=='0';
    touch=localStorage.getItem('mc.tatto')!=='0';
  }catch{}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seed=()=>Math.floor(Math.random()*4294967296);
  function random(n){
    return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  }
  function link(id,n,extra=0,sweets=false){
    return '#gara-1-'+id+'-'+n.toString(16).padStart(8,'0')+'-'+extra+(sweets?'-'+(typeof sweets==='string'?sweets:'dolci'):'');
  }
  // A Sprint mark is a local challenge, never proof of a result. The
  // footprint list ends at 1,074 m even when the runner kept going.
  function validMark(path,metres){
    return Number.isInteger(metres)&&metres>0&&metres<10000000&&
      path.length===Math.min(180,1+Math.floor(metres/6))&&
      path.every(v=>Number.isInteger(v)&&v>=0&&v<=24);
  }
  function splitLink(values,metres){
    if(values.length<3)return '';
    const path=values.slice(0,180);
    const mark=validMark(path,metres)?'-m'+metres:'';
    return '~'+path.map(n=>n.toString(36)).join('.')+mark;
  }
  function invite(hash){
    if(hash.length>1500)return;
    const parts=hash.split('~');
    if(parts.length>2)return;
    hash=parts[0];
    const m=/^#gara-1-(passi|attico|prismi|ponteggi|tetti|borghi|vortice|sprint|guest|solo)-([0-9a-f]{8})-(\d{1,2})(-(dolci|asia|strada|europa|debutto|festa|scuola|portici|passo|viaggio|musica|ritmo|guida|binari|incroci|banda|sfilata|ali|ali-guida|ponti|ponti-guida|scatto|scatto-guida|nastri|nastri-guida|anelli|anelli-guida|lampo|lampo-guida|bis|bis-guida|mercati|mercati-guida|accordi|accordi-guida|slancio|portale|rilancio|risposta|campane))?$/.exec(hash);
    if(!m)return;
    const id=m[1],extra=+m[3];
    if(id==='solo'?![8,16,32,64].includes(extra):id==='sprint'?extra>=24:(id==='prismi'||id==='vortice'||id==='attico'||id==='passi')?extra>1:extra!==0)return;
    const sprint=['debutto','festa','scuola','portici','passo','viaggio','musica','ritmo','guida','binari','incroci','banda','sfilata','ali','ali-guida','ponti','ponti-guida','scatto','scatto-guida','nastri','nastri-guida','anelli','anelli-guida','lampo','lampo-guida','bis','bis-guida','mercati','mercati-guida','accordi','accordi-guida','slancio','portale','rilancio','risposta','campane'].includes(m[5]);
    if(m[4]&&(sprint?id!=='sprint':id!=='solo'||extra!==8))return;
    const result={id,seed:parseInt(m[2],16),extra,sweets:m[5]==='dolci'};
    if(sprint)result.course=m[5];
    else if(m[5]&&!result.sweets)result.theme=m[5];
    if(id==='solo'&&parts.length===2&&/^c[0-9]{1,2}$/.test(parts[1])){
      result.winner=Number(parts[1].slice(1));return result;
    }
    if(parts.length>1){
      if(id==='guest'||id==='solo')return;
      const mark=id==='sprint'&&/-m([1-9][0-9]{0,6})$/.exec(parts[1]);
      const path=mark?parts[1].slice(0,mark.index):parts[1];
      if(!/^([0-9a-z]{1,5}\.){2,179}[0-9a-z]{1,5}$/.test(path))return;
      result.ghost=path.split('.').map(k=>parseInt(k,36));
      if(mark){
        const metres=Number(mark[1]);
        if(!validMark(result.ghost,metres))return;
        result.metres=metres;
      }
    }
    return result;
  }
  const pitch={guest:440,solo:523,quartieri:494,prato:262,grattacieli:392,passi:659,attico:330,prismi:784,ponteggi:196,tetti:415,borghi:294,vortice:147,sprint:587};
  function sprintEnabled(){
    if(!sound)return false;
    try{return (localStorage.getItem('sprint.audio')??localStorage.getItem('posta.audio'))!=='0';}
    catch{return true;}
  }
  function effects(){
    try{
      if(!ctx||ctx.state==='closed'){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        next=0;
      }
      if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
      return ctx;
    }catch{}
  }
  function unlock(){
    if(sound)return effects();
  }
  function pulse(ms=12){
    if(touch&&!reduced&&!document.hidden&&window.Salone?.settings.moves!==false)navigator.vibrate?.(ms);
  }
  function cue(id,n=1,hit=false,custom){
    if(document.hidden)return;
    if(hit)pulse(n===6?42:n===7?[14,30,14]:n===5?[18,42,24]:n===4?19:10);
    if(!sound||!ctx||ctx.state!=='running'||ctx.currentTime<next&&n<5)return;
    const t=ctx.currentTime,base=pitch[id]||330;
    next=t+.065;
    if(custom){custom(ctx,n);return;}
    const o=ctx.createOscillator(),gain=ctx.createGain(),freq=n===6?152:base*[1,1,1.125,1.25,1.5,2][n];
    o.type=['attico','ponteggi','prato','vortice'].includes(id)?'triangle':'sine';
    o.frequency.value=freq;
    o.frequency.exponentialRampToValueAtTime(freq*(n===6 ? .45:id==='borghi'?1.9:1.16),t+.095);
    gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.044,t+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.17);
    o.connect(gain);gain.connect(ctx.destination);o.start(t);o.stop(t+.18);
  }
  function music(beat,synth){
    if(sound&&!document.hidden&&ctx?.state==='running')synth(ctx,beat);
  }
  function setting(kind){
    const on=kind==='tatto'?touch:sound;
    return '<button type="button" aria-pressed="'+on+'" data-setting="'+kind+'">'+(kind==='tatto'?'Vibrazione':'Suoni')+(on?' sì':' no')+'</button>';
  }
  function options(){
    return '<div class="mc-settings">'+setting('suoni')+(navigator.vibrate&&!reduced?setting('tatto'):'')+'</div>';
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-setting]');
    if(!button)return;
    const kind=button.dataset.setting;
    if(kind==='tatto'){touch=!touch;pulse();}
    else{sound=!sound;if(sound){unlock();cue('guest',3);}}
    try{localStorage.setItem('mc.'+kind,(kind==='tatto'?touch:sound)?'1':'0');}catch{}
    for(const el of document.querySelectorAll('[data-setting="'+kind+'"]')){
      const on=kind==='tatto'?touch:sound;
      el.setAttribute('aria-pressed',on);
      el.textContent=(kind==='tatto'?'Vibrazione':'Suoni')+(on?' sì':' no');
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&ctx?.state==='running')ctx.suspend().catch(()=>{});
    if(!document.hidden&&ctx?.state==='suspended')unlock();
  });
  // Some mobile browsers will resume only during the next user gesture.
  document.addEventListener('pointerdown',()=>{
    if(ctx?.state==='suspended')unlock();
  },{passive:true});
  const targets={passi:[10,20,50,100],attico:[5,15,45,90],prismi:[15,40,100,200],tetti:[10,25,60,120],
    ponteggi:[10,25,50,100],vortice:[48,124,275,540],borghi:[10,50,150,500],sprint:[100,230,690,2300],
    prato:[100,200,300,500],quartieri:[100,200,300,500],grattacieli:[100,200,300,500],guest:[42,126,252,420]};
  function milestone(id,value){
    const goals=targets[id],unit=id==='sprint'?' m':id==='guest'?' EXP':'';
    if(!goals)return '';
    const n=goals.filter(v=>value>=v).length;
    // Keep the medal and the next target independently translatable.
    return (n?'★ '+['','Bronzo','Argento','Oro','Diamante'][n]+' · ':'')+
      (n<goals.length?'Prossima medaglia a '+goals[n]+unit:'Tutte le medaglie!');
  }
  let teams=[];
  // Buttons hold only what a user can choose to share. Never pass a game state or a house code.
  function actions(root,info){
    if(!root)return;
    const active=info.rank&&Number.isInteger(info.team);
    const row=document.createElement('div');row.className='mc-links';
    const progress=[info.mission,info.noMedal?'':milestone(info.id,info.value)].filter(Boolean).join(' · ');
    if(progress){
      const label=document.createElement('small');label.textContent=progress;row.append(label);
    }
    const add=(word,tab)=>{
      const b=document.createElement('button');b.type='button';b.textContent=word;
      b.onclick=async e=>{
        e.stopPropagation();
        if(b.disabled)return;
        b.disabled=true;
        try{
          const mod=await import('./premi.js?v=4');
          if(b.isConnected)mod.open(info,tab,teams);
        }catch{b.textContent='Riprova';}
        finally{b.disabled=false;}
      };
      row.append(b);
    };
    if(info.race){
      const b=document.createElement('button');b.type='button';b.className='club-submit';
      b.textContent='Coppa · Verifica il risultato';
      b.onclick=()=>Circuito.show(b,info.team,info.race);
      row.append(b);
    }
    if(info.result)add('Condividi','share');
    if(active)add('Classifiche','ranks');
    root.append(row);
  }
  return {seed,random,link,invite,splitLink,settings:options,unlock,sprintEnabled,effects,pulse,cue,music,actions,milestone,
    get enabled(){return sound;},get reduced(){return reduced||window.Salone?.settings.moves===false;},
    setTeams(houses){teams=houses.map(({number,city,code})=>({number,city,code}));}};
})();
