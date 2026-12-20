'use strict';
// Mute belongs to this open tutorial only. Never send the script to a
// remote service, even when the device has no voice for this language.
window.VoceGuida=function(language,button,notice,muted=false){
  let synth,mode,speaking,timer,pending,closed=false,failed=false;
  try{synth=window.speechSynthesis;}catch{}
  const base=language.split('-')[0];
  const clean=text=>base!=='it'?text.replaceAll('*',''):text.replaceAll('*','').replaceAll('×',' croce ').replaceAll('+',' più ');
  const status=button.querySelector('[data-audio-status]');
  const states={
    on:['Attivo','Audio attivo. Disattiva la voce'],
    off:['Spento','Audio spento. Attiva la voce'],
    loading:['In avvio','Audio in avvio. Disattiva la voce'],
    blocked:['Tocca qui','Audio. Tocca per ascoltare la guida'],
    missing:['Riprova','Audio non disponibile. Riprova']
  };
  function state(next){
    if(mode===next)return;
    mode=next;
    const [label,description]=states[mode];
    button.setAttribute('data-audio',mode);
    button.setAttribute('aria-pressed',String(mode==='on'||mode==='loading'));
    button.setAttribute('aria-label',description);
    status.textContent=label;
  }
  function stop(){
    clearTimeout(timer);
    pending=null;
    if(!speaking)return;
    speaking.onstart=speaking.onend=speaking.onerror=null;
    speaking=null;
    button.removeAttribute('data-speaking');
    try{synth.cancel();}catch{}
  }
  function discover(){
    try{
      const voices=synth?.getVoices().filter(v=>v.localService&&v.lang.split(/[-_]/)[0]===base)||[];
      return voices.find(v=>v.default)||voices[0];
    }catch{return null;}
  }
  function unavailable(reason,byTap){
    // A broken engine must not delay every subsequent caption.
    stop();failed=true;state(reason);
    if(byTap)notice(reason==='blocked'?'Il browser blocca la voce. Segui i sottotitoli.':'Voce locale non disponibile. Segui i sottotitoli.');
  }
  function say(text,byTap=false){
    stop();
    if(closed||mode==='off'||failed)return;
    if(!synth||!window.SpeechSynthesisUtterance){unavailable('missing',byTap);return;}
    const voice=discover();
    if(!voice){
      // Some phones deliver their voice list after the first caption.
      // Let the animation continue and only read the current caption.
      pending=text;
      if(byTap||mode==='missing'){
        state('missing');
        if(byTap)notice('Voce locale non disponibile. Segui i sottotitoli.');
      }else{
        state('loading');
        timer=setTimeout(()=>state('missing'),1100);
      }
      return;
    }
    if(!text)return; // Enabling audio during a pause only arms the next caption.
    try{
      const u=new SpeechSynthesisUtterance(clean(text));
      u.voice=voice;u.lang=voice.lang;u.rate=1.09;
      try{if(localStorage.getItem('mc.lessons.fast')==='1')u.rate=1.34;}catch{}
      speaking=u;
      if(mode==='missing')state('loading');
      u.onstart=()=>{
        if(speaking!==u)return;
        state('on');button.setAttribute('data-speaking','');
        clearTimeout(timer);
        timer=setTimeout(()=>unavailable('missing',byTap),Math.max(8000,text.length*155));
      };
      u.onend=()=>{
        if(speaking!==u)return;
        clearTimeout(timer);speaking=null;
        button.removeAttribute('data-speaking');state('on');
      };
      u.onerror=e=>{
        if(speaking===u)unavailable(e?.error==='not-allowed'?'blocked':'missing',byTap);
      };
      // A direct link can be opened without a user gesture. Some browsers
      // silently ignore speak() instead of reporting "not-allowed".
      timer=setTimeout(()=>{
        if(speaking!==u)return;
        if(synth.speaking)u.onstart();
        else unavailable('blocked',byTap);
      },1400);
      synth.speak(u);
    }catch(error){unavailable(error.name==='NotAllowedError'?'blocked':'missing',byTap);}
  }
  function voicesChanged(){
    if(pending&&discover())say(pending);
  }
  state(muted?'off':'on');
  synth?.addEventListener?.('voiceschanged',voicesChanged);
  return {
    say,stop,get busy(){return !!speaking;},get muted(){return mode==='off';},
    toggle(text){
      if(mode==='on'||mode==='loading'){stop();state('off');}
      else{failed=false;state('on');say(text,true);}
    },
    close(){closed=true;stop();synth?.removeEventListener?.('voiceschanged',voicesChanged);}
  };
};
