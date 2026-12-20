// Il gesto che ha concluso la partita può essere ancora in corso quando
// appare il risultato. Osserviamo i contatti prima che cambi la schermata.
window.FinePartita=(()=>{
  const held=new Set();
  let lock=null,timer;
  function clear(){
    clearTimeout(timer);
    delete lock.root.dataset.resultLock;
    for(const button of lock.controls)button.inert=false;
    lock=null;
  }
  function check(){
    const {root,showMenu,ready}=lock;
    if(!root.isConnected)return clear();
    const now=performance.now();
    if(now<showMenu){
      timer=setTimeout(check,showMenu-now);
      return;
    }
    if(!lock.brief)root.dataset.resultLock='waiting';
    if(held.size)return; // Riparte all'ultimo rilascio, senza polling.
    if(now<ready)timer=setTimeout(check,ready-now);
    else clear();
  }
  function release(id){
    if(!held.delete(id)||held.size||!lock)return;
    lock.ready=Math.max(lock.ready,performance.now()+(lock.brief?200:400));
    clearTimeout(timer);
    check();
  }
  function reset(){
    for(const id of held)release(id);
  }
  window.addEventListener('pointerdown',e=>held.add(e.pointerId),true);
  for(const type of ['pointerup','pointercancel'])
    window.addEventListener(type,e=>release(e.pointerId),true);
  window.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' ')held.add(e.code||e.key);
  },true);
  window.addEventListener('keyup',e=>release(e.code||e.key),true);
  window.addEventListener('blur',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});

  // Copre anche i click sintetici e i comandi mobili gestiti su touchend.
  function block(e){
    if(!lock?.root.contains(e.target))return;
    if(e.type==='click')e.preventDefault();
    e.stopPropagation();
  }
  window.addEventListener('click',block,true);
  window.addEventListener('touchend',block,{capture:true,passive:true});

  return function protect(root,brief=false){
    if(lock)clear();
    const now=performance.now();
    const controls=root.querySelectorAll('button:not([inert]),summary:not([inert])');
    lock={root,controls,brief,showMenu:now+(brief?0:800),ready:now+(brief?320:1100)};
    root.dataset.resultLock=brief?'brief':'score';
    for(const button of controls)button.inert=true;
    check();
  };
})();
