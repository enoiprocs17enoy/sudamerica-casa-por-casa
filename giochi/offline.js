// Only save public game files. Player data stays in the game's own storage.
export async function open(main,message,games,install){
  const add=(tag,text='')=>{
    const el=document.createElement(tag);el.textContent=text;main.append(el);return el;
  };
  if(!('serviceWorker' in navigator&&globalThis.isSecureContext&&'caches' in globalThis)){
    message.textContent='Questo browser non supporta i giochi offline.';return;
  }
  const route=new URL('./mondiali.html',location.href);
  const scope=await navigator.serviceWorker.getRegistration(route);
  const worker=scope?.active;
  if(!worker||scope.scope!==route.href){message.textContent='Riprova tra poco.';return;}
  if(install){
    const button=add('button','Installa la sala giochi');button.className='mc-go';
    button.onclick=async()=>{button.disabled=true;try{await install.prompt();await install.userChoice;}finally{button.remove();}};
  }else if(!matchMedia('(display-mode: standalone)').matches){
    add('small','Dal menu del browser scegli «Aggiungi alla schermata Home» per aprire i giochi come un’app.');
  }
  add('small','Scarica solo i giochi che vuoi. Le classifiche e la sincronizzazione richiedono Internet.');
  const send=(action,id)=>{
    const channel=new MessageChannel();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{channel.port1.close();reject(Error());},90000);
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();if(e.data.error)reject(Error());else resolve(e.data);};
      worker.postMessage({action,id,lang:window.GameI18n?.locale||'it'},[channel.port2]);
    });
  };
  let saved=await send('list');
  message.textContent='';
  const group=add('div');group.className='mc-packs';
  function paint(){
    group.replaceChildren();
    for(const g of games){
      const ready=saved.includes(g.action);
      const b=document.createElement('button');
      b.innerHTML='<span>'+g.title+'</span><b>'+(ready?'✓ Offline':'↓ Scarica')+'</b>';
      b.setAttribute('aria-pressed',String(ready));
      b.onclick=async()=>{
        for(const el of group.children)el.disabled=true;
        message.textContent=ready?'Rimozione…':'Download in corso…';
        try{
          saved=await send(ready?'remove':'save',g.action);
          message.textContent=ready?'Rimosso dal dispositivo. I progressi restano salvati.':'Pronto per giocare offline.';
        }catch{message.textContent='Download non riuscito. Controlla la rete e lo spazio libero.';}
        paint();
      };
      group.append(b);
    }
  }
  paint();
  add('small','Premi di nuovo un gioco salvato per rimuoverlo. Dopo un aggiornamento potresti doverlo scaricare di nuovo.');
}
