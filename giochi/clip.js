// Export the local simulation only. No microphone, screen capture or account data.
import {playback} from './traccia.js?v=2';

export function clip(dialog,make,game,id,seed,events,end,view,tile,title){
  const tr=k=>window.GameI18n?.t(k)??k;
  const type=['video/mp4;codecs=avc1.42E01E','video/webm;codecs=vp8','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  let stream,recorder,frame,link,finished=false;
  const release=()=>{
    cancelAnimationFrame(frame);
    if(recorder?.state==='recording')recorder.stop();
    stream?.getTracks().forEach(t=>t.stop());
    document.removeEventListener('visibilitychange',hide);
  };
  const cancel=()=>{
    finished=true;
    release();
    if(link)URL.revokeObjectURL(link);
    if(dialog.open)make.textContent=tr('Clip non disponibile');
  };
  function hide(){if(document.hidden)cancel();}
  dialog.addEventListener('close',cancel,{once:true});
  document.addEventListener('visibilitychange',hide);
  try{
    if(!type)throw Error();
    const parts=[],run=playback(game,id,seed,events),s=run.s;
    s.pad=view.pad;s.tail=view.tail;s.reduced=view.reduced;s.low=true;
    const start=Math.max(0,end-300),height=600+s.pad+s.tail;
    const out=document.createElement('canvas'),c=out.getContext('2d',{alpha:false});
    out.width=360;out.height=640;
    const scale=534/height,left=(360-360*scale)/2;
    c.lineJoin=c.lineCap='round';c.textAlign='center';
    function paint(){
      c.fillStyle='#280740';c.fillRect(0,0,360,640);
      c.fillStyle='#ffda47';c.font='900 22px system-ui';c.fillText('MundoCity',180,32);
      c.save();c.beginPath();c.rect(left,48,360*scale,534);c.clip();
      c.translate(left,48+s.pad*scale);c.scale(scale,scale);
      game.draw(c,s,tile);c.restore();
      c.fillStyle='#ffcf34';c.fillRect(0,46,360,2);c.fillRect(0,582,360,2);
      c.fillStyle='#fff9ee';c.font='800 16px system-ui';c.fillText(tr(title)+'   ★ '+s.score,180,616,336);
    }
    function ready(){
      release();
      if(finished||!dialog.open)return;
      if(!parts.length){cancel();return;}
      finished=true;
      const mime=type.split(';')[0],name='MundoCity-'+id+(mime==='video/mp4'?'.mp4':'.webm');
      const file=new File(parts,name,{type:mime});
      link=URL.createObjectURL(file);
      const save=document.createElement('a');
      save.href=link;save.download=name;save.textContent=tr('Salva clip');
      save.className='mc-go';make.replaceWith(save);
      const files=[file];
      if(navigator.canShare?.({files})){
        const share=document.createElement('button');
        share.textContent=tr('Condividi clip');
        share.onclick=()=>navigator.share({files}).catch(()=>{});
        save.after(share);
      }
    }
    let base=0,previous=-100;
    function tick(now){
      if(finished||!dialog.open)return;
      try{
        if(run.tick<start&&!s.over){
          const t=performance.now();
          do{run.play(Math.min(start,run.tick+12));}while(!s.over&&run.tick<start&&performance.now()-t<4);
        }else{
          if(!base){
            base=now;
            stream=out.captureStream(24);
            recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:1100000});
            recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
            recorder.onerror=cancel;recorder.onstop=ready;recorder.start();
          }
          if(now-previous>=38){
            previous=now;
            run.play(Math.min(end,start+Math.floor((now-base)*.06)));
            paint();
          }
          if(now-base>(end-start)*1000/60+700){recorder.stop();return;}
        }
        frame=requestAnimationFrame(tick);
      }catch{cancel();}
    }
    frame=requestAnimationFrame(tick);
  }catch{cancel();}
}
