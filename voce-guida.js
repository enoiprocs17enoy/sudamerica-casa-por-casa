'use strict';
// A lesson never sends its script to an external speech service. Only a
// matching voice explicitly listed as local by the device is eligible.
window.VoceGuida=function(language,button,notice){
  const pref='mc-tutorial-voce';
  let synth,enabled=false,speaking,voice,timer,waiting=false,closed=false;
  try{synth=window.speechSynthesis;}catch{}
  try{enabled=localStorage.getItem(pref)==='1';}catch{}
  const base=language.split('-')[0];
  const clean=text=>text.replaceAll('*','').replaceAll('×',' croce ').replaceAll('+',' più ');
  function state(){
    button.setAttribute('aria-pressed',String(enabled));
    button.setAttribute('aria-label',enabled?'Disattiva la voce':'Attiva la voce del dispositivo');
  }
  function stop(){
    clearTimeout(timer);
    waiting=false;
    if(!speaking)return;
    speaking.onend=speaking.onerror=null;
    speaking=null;
    try{synth.cancel();}catch{}
  }
  function remember(){
    try{localStorage.setItem(pref,enabled?'1':'0');}catch{}
    state();
  }
  function unavailable(){
    stop();enabled=false;remember();
    notice('Voce locale non disponibile. Segui i sottotitoli.');
  }
  function discover(){
    try{
      const voices=synth?.getVoices().filter(v=>v.localService&&v.lang.split(/[-_]/)[0]===base)||[];
      voice=voices.find(v=>v.default)||voices[0];
    }catch{voice=null;}
  }
  function say(text){
    stop();
    if(!enabled||closed||!text)return;
    discover();
    if(!voice||!window.SpeechSynthesisUtterance){unavailable();return;}
    try{
      const u=new SpeechSynthesisUtterance(clean(text));
      u.voice=voice;u.lang=voice.lang;u.rate=1.09;
      speaking=u;waiting=true;
      u.onend=()=>{if(speaking===u){clearTimeout(timer);speaking=null;waiting=false;}};
      u.onerror=()=>{if(speaking===u)unavailable();};
      timer=setTimeout(()=>{if(speaking===u)unavailable();},Math.max(8000,text.length*155));
      synth.speak(u);
    }catch{unavailable();}
  }
  discover();state();
  synth?.addEventListener?.('voiceschanged',discover);
  return {
    say,stop,get busy(){return waiting;},
    toggle(text){
      enabled=!enabled;remember();
      if(enabled)say(text);else stop();
    },
    close(){closed=true;stop();synth?.removeEventListener?.('voiceschanged',discover);}
  };
};
