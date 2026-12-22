'use strict';
window.Salone=(()=>{
  const read=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem('mc.sala.'+key))??fallback;}catch{return fallback;}};
  const store=(key,value)=>{try{localStorage.setItem('mc.sala.'+key,JSON.stringify(value));return true;}catch{return false;}};
  const settings={battery:read('battery',false),light:read('light',!!navigator.connection?.saveData),contrast:read('contrast',!!globalThis.matchMedia?.('(prefers-contrast: more), (forced-colors: active)').matches),moves:read('moves',true)};
  const savedFavorites=read('favorites');
  const favorites=new Set(Array.isArray(savedFavorites)?savedFavorites:[]);
  const root=document.documentElement;
  function apply(){
    root.classList.toggle('mc-battery',settings.battery);
    root.classList.toggle('mc-easy',settings.light);
    root.classList.toggle('mc-contrast',settings.contrast);
    root.classList.toggle('mc-still',!settings.moves);
  }
  apply();
  let install;
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();install=event;});
  window.addEventListener('appinstalled',()=>{install=null;});
  const icon=path=>'<svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  const shapes={
    star:icon('M12 2.5 15 9l7 1-5 5 1 7-6-3.5L6 22l1-7-5-5 7-1Z'),
    save:icon('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4'),
    tune:icon('M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m7 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0'),
    close:icon('M6 6l12 12M6 18 18 6')
  };
  function tools(){
    return '<div class="mc-tools"><button data-salon="favorites">'+shapes.star+'Preferiti</button>'+
      '<button data-salon="offline">'+shapes.save+'Offline</button>'+
      '<button data-salon="settings" aria-label="Impostazioni">'+shapes.tune+'</button></div>';
  }
  function star(g){
    return '<button class="mc-star" data-favorite="'+g.action+'" aria-label="Preferiti" title="'+g.title+'" aria-pressed="'+favorites.has(g.action)+'">'+shapes.star+'</button>';
  }
  function remember(id){
    const list=read('recent',[]);
    store('recent',[id,...(Array.isArray(list)?list:[]).filter(v=>v!==id)].slice(0,4));
  }
  function recent(games){
    const items=read('recent',[]);
    let last;
    try{last=sessionStorage.getItem('mondo.ultimoGioco');}catch{}
    const ids=Array.isArray(items)&&items.length?items:[last];
    return [...new Set(ids.slice(0,4))].map(id=>games.find(g=>g.action===id)).filter(Boolean);
  }
  // The lobby is available before the simulation modules load. Only
  // accept the journal format and limits used by the arcade player.
  function localRun(run,ticks=216000,moves=24000){
    return !!run&&Number.isInteger(run.seed)&&Number.isSafeInteger(run.score)&&run.score>=0&&
      Number.isInteger(run.tick)&&run.tick>=0&&run.tick<=ticks&&Array.isArray(run.events)&&
      run.events.length>0&&run.events.length<=moves&&
      run.events.every(move=>Array.isArray(move)&&move.length===3&&move.every(Number.isFinite));
  }
  // Only the six demo houses have a local progress list. This is a hint,
  // never an authorization, a score source or a substitute for replaying.
  function unfinished(id,n){
    if(!Circuito.teams.includes(n))return false;
    try{
      if(ArcadeCity.get(id)){
        const run=JSON.parse(localStorage.getItem('mondo.arcade.'+id+'.'+n+'.continue2'));
        return localRun(run);
      }
      if(['prato','quartieri','grattacieli'].includes(id)){
        const games=JSON.parse(localStorage.getItem('mc-'+id+'-v1-'+n+'-partite'));
        const current=Array.isArray(games)&&games.find(g=>g&&!g.done);
        return !!current&&Number.isInteger(current.id)&&current.id>0&&Number.isInteger(current.level)&&
          current.level>=0&&current.level<=4&&typeof current.layout==='string'&&!!current.layout&&
          Array.isArray(current.cells)&&current.cells.length>0;
      }
    }catch{}
    return false;
  }
  function markRecent(app){
    // Leave the first paint free of archive reads. Stop as soon as the
    // tile is gone, including when a player enters a game straight away.
    const cards=[...app.querySelectorAll('.last-game')];
    const idle=fn=>window.requestIdleCallback?requestIdleCallback(fn,{timeout:350}):setTimeout(fn,16);
    function check(){
      const card=cards.shift();
      if(!card?.isConnected)return;
      const saved=Circuito.teams.some(n=>unfinished(card.dataset.do,n));
      card.classList.toggle('has-save',saved);
      card.querySelector('small').textContent=saved?'In corso':'Gioca';
      if(cards.length)idle(check);
    }
    if(cards.length)idle(check);
  }
  function record(id){
    const n=Number(read('team',27));
    if(!Circuito.teams.includes(n))return '';
    try{
      const data=k=>JSON.parse(localStorage.getItem(k));
      let number,unit=' ★',label='Record';
      if(['prato','quartieri','grattacieli'].includes(id)){
        number=Object.values(data('mc-'+id+'-v1-'+n)||{}).reduce((a,v)=>a+(v.done?1:0),0);
        label='Completati';unit='';
      }else if(ArcadeCity.get(id))number=data('mondo.arcade.'+id+'.'+n)?.best;
      if(Number.isSafeInteger(number)&&number>0)return '<small class="mc-record"><span>'+label+'</span> '+number+unit+'</small>';
    }catch{}
    return '';
  }
  // Older WebViews can have <dialog> without showModal. Keep the dialog
  // inside its game so event delegation and tutorial styles still work.
  const overlays=[];
  function dialog(){
    const d=document.createElement('dialog');
    if(typeof d.showModal==='function')return d;
    const shade=document.createElement('div');
    shade.className='mc-shade';
    shade.setAttribute('aria-hidden','true');
    d.dataset.mcModal='';
    d.setAttribute('role','dialog');
    d.setAttribute('aria-modal','true');
    d.tabIndex=-1;
    Object.defineProperty(d,'open',{get:()=>d.hasAttribute('open')});
    // Some older engines also lack the onclose and oncancel properties.
    for(const key of ['close','cancel'])if(!('on'+key in d))
      d.addEventListener(key,event=>d['on'+key]?.(event));
    let parent,previous,observer,oldLayer;
    const top=()=>overlays[overlays.length-1]===d;
    const focus=node=>node.focus({preventScroll:true});
    function controls(){
      return Array.from(d.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]'))
        .filter(el=>el.tabIndex>=0&&!el.disabled&&!el.closest('[inert]')&&el.getClientRects().length);
    }
    function contain(e){
      if(top()&&!d.contains(e.target))focus(d);
    }
    function keyboard(e){
      if(!top()||e.defaultPrevented)return;
      if(e.key==='Escape'){
        e.preventDefault();e.stopPropagation();
        if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();
      }else if(e.key==='Tab'){
        const list=controls(),i=list.indexOf(document.activeElement);
        if(i<0||i===(e.shiftKey?0:list.length-1)){
          e.preventDefault();focus(list[e.shiftKey?list.length-1:0]||d);
        }
      }
    }
    d.showModal=()=>{
      if(d.open)return;
      previous=document.activeElement;
      parent=d.parentElement;
      const z=10000+overlays.length*2;
      overlays.push(d);
      root.classList.add('mc-modal-open');
      // The match lives in the fixed game panel, above a full bracket on body.
      if(parent.id==='sim'){
        oldLayer=parent.style.zIndex;
        parent.style.zIndex=String(z);
      }
      shade.style.zIndex=String(z);d.style.zIndex=String(z+1);
      parent.insertBefore(shade,d);
      d.setAttribute('open','');
      document.addEventListener('focusin',contain,true);
      document.addEventListener('keydown',keyboard,true);
      observer=new MutationObserver(()=>{if(!d.isConnected)d.close();});
      observer.observe(parent,{childList:true});
      const list=controls();
      focus(list.find(el=>el.autofocus)||list[0]||d);
    };
    d.close=()=>{
      if(!d.open)return;
      const restore=top();
      observer.disconnect();
      document.removeEventListener('focusin',contain,true);
      document.removeEventListener('keydown',keyboard,true);
      overlays.splice(overlays.indexOf(d),1);
      shade.remove();d.removeAttribute('open');
      if(parent.id==='sim')parent.style.zIndex=oldLayer;
      if(!overlays.length)root.classList.remove('mc-modal-open');
      if(restore&&previous?.isConnected)focus(previous);
      d.dispatchEvent(new Event('close'));
    };
    return d;
  }
  function panel(title){
    const d=dialog();
    d.className='mc-dialog mc-options';
    d.innerHTML='<header><h2>'+title+'</h2><button aria-label="Chiudi">'+shapes.close+'</button></header><section></section><p role="status"></p>';
    const close=()=>d.close();
    d.querySelector('button').onclick=close;
    window.addEventListener('popstate',close);
    d.onclose=()=>{window.removeEventListener('popstate',close);d.remove();};
    document.body.append(d);
    return {d,body:d.querySelector('section'),message:d.querySelector('[role=status]')};
  }
  // A local, short-lived reading so players can compare settings on their own phone.
  // Never send samples, device identifiers, player codes or performance data.
  const results=new Map();
  function measure(title,stats){
    if(!stats)return;
    results.delete(title);results.set(title,stats);
  }
  let trial=null;
  function trialPanel(details,message){
    const box=document.createElement('aside');
    box.className='mc-trial';
    details.append(box);
    function button(text,action,main=false){
      const el=document.createElement('button');
      if(main)el.className='mc-go';
      el.textContent=text;el.onclick=action;box.append(el);
      return el;
    }
    function render(focus=false){
      box.replaceChildren();
      const info=document.createElement('small');
      info.setAttribute('role','status');
      box.append(info);
      if(!trial){
        info.textContent='Prova fino a 30 minuti. Gioca più partite dello stesso arcade. Le pause non contano. Se ricarichi la pagina, la prova si cancella.';
        button('Avvia la prova',async e=>{
          const el=e.currentTarget;
          el.disabled=true;
          try{
            const {Trial}=await import('./prova.js?v=2');
            if(!box.isConnected)return;
            trial=new Trial();render(true);
          }catch{
            el.disabled=false;
            message.textContent='Connessione non disponibile. Riprova tra poco.';
          }
        },true);
      }else{
        info.textContent=trial.done?'Prova terminata':trial.game?'Prova in corso':'Chiudi le impostazioni e gioca a un arcade. Torna qui per i risultati.';
        const table=trial.view(box);
        if(!trial.done)button('Termina la prova',()=>{
          trial.done=true;
          if(!trial.game)trial=null;
          render(true);
        });
        if(trial.game){
          button('Scarica CSV',()=>trial.download(),true);
          if(trial.done)button('Cancella la prova',()=>{trial=null;render(true);});
          box.append(table);
        }
      }
      if(focus)box.querySelector('button').focus();
    }
    render();
  }
  function preferences(){
    const {d,body,message}=panel('Impostazioni');
    const choices=[
      ['light','Ultra leggera','Meno effetti e meno pixel per ridurre il lavoro del telefono.'],
      ['battery','Risparmio batteria','Limita i giochi d’azione a 30 fps. I comandi restano immediati.'],
      ['contrast','Contrasto alto','Bordi più marcati e simboli per riconoscere i pericoli.'],
      ['moves','Animazioni','Disattiva i movimenti decorativi.']
    ];
    for(const [key,title,desc] of choices){
      const label=document.createElement('label');
      label.innerHTML='<div><b>'+title+'</b><small>'+desc+'</small></div><input type="checkbox">';
      const input=label.lastElementChild;
      input.checked=settings[key];
      input.onchange=()=>{
        settings[key]=input.checked;apply();
        if(!store(key,input.checked))message.textContent='Progressi temporanei';
      };
      body.append(label);
    }
    const audio=document.createElement('div');audio.innerHTML=MundoPlay.settings();body.append(audio);
    const details=document.createElement('details');
    details.className='mc-health';
    details.innerHTML='<summary>Fluidità sul telefono</summary><small>Qui trovi le ultime partite di almeno 3 secondi. I dati restano in questa scheda.</small>';
    trialPanel(details,message);
    for(const [game,stat] of Array.from(results).reverse()){
      const row=document.createElement('div');
      row.innerHTML='<b></b><strong></strong><small><span></span> · <span>Pause oltre 50 ms</span> <b></b></small>';
      row.querySelector('b').textContent=game;
      row.querySelector('strong').textContent=stat.fps+' fps';
      row.querySelector('small span').textContent=Math.floor(stat.seconds/60)+'′ '+stat.seconds%60+'″';
      row.querySelector('small b').textContent=stat.gaps;
      if(stat.battery){
        const note=document.createElement('small');note.textContent='Risparmio batteria';row.append(note);
      }
      details.append(row);
    }
    body.append(details);d.showModal();
  }
  // A single short preview on entry, with no imported engine or idle frame loop.
  let previews;
  function covers(app){
    previews?.disconnect();
    if(settings.light||!settings.moves||!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const items=app.querySelectorAll('.game-art');
    if(!items.length)return;
    previews=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        previews.unobserve(entry.target);
        entry.target.classList.add('mc-preview');
      }
    },{threshold:.72});
    for(const art of items)previews.observe(art);
  }
  function bind(app,games,render){
    app.addEventListener('click',async e=>{
      const star=e.target.closest('[data-favorite]');
      if(star){
        const id=star.dataset.favorite;
        if(favorites.has(id))favorites.delete(id);else favorites.add(id);
        store('favorites',[...favorites]);star.setAttribute('aria-pressed',String(favorites.has(id)));
        if(location.hash==='#preferiti')render();
        return;
      }
      const action=e.target.closest('[data-salon]')?.dataset.salon;
      if(action==='favorites')location.hash='preferiti';
      if(action==='settings')preferences();
      if(action==='offline'){
        const {d,body,message}=panel('Offline');
        d.showModal();message.textContent='Caricamento…';
        try{
          const mod=await import('./offline.js?v=2');
          if(d.open)await mod.open(body,message,games,install);
        }catch{message.textContent='Connessione non disponibile. Riprova tra poco.';}
      }
    });
  }
  if('serviceWorker' in navigator&&isSecureContext){
    window.addEventListener('load',()=>{
      navigator.serviceWorker.register('./giochi-offline.js',{scope:'./mondiali.html',updateViaCache:'none'}).then(reg=>{
        // A browser can block the worker or retire it during a language change.
        // Saving an offline language is optional and cannot veto the live UI.
        if(!reg)return;
        function language(){
          const lang=window.GameI18n?.locale||'it';
          let channel;
          try{
            if(lang==='it'||!reg.active||reg.waiting||reg.installing)return;
            channel=new MessageChannel();
            channel.port1.onmessage=()=>channel.port1.close();
            reg.active.postMessage({action:'language',lang},[channel.port2]);
          }catch{channel?.port1.close();channel?.port2.close();}
        }
        window.GameI18n?.onChange(language);
        if(navigator.serviceWorker.controller)language();
      }).catch(()=>{});
    },{once:true});
  }
  return {dialog,get trial(){return trial;},measure,tools,star,record,covers,recent,markRecent,unfinished,localRun,remember,bind,settings,favorites,store};
})();
