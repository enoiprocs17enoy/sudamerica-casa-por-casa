// Export the local simulation only. No microphone, screen capture or account data.
const tr=k=>window.GameI18n?.t(k)??k;
export function clip(dialog,make,game,id,seed,events,end,view,tile,title,playback){
  const run=playback(game,id,seed,events),s=run.s;
  s.pad=view.pad;s.tail=view.tail;s.reduced=view.reduced;s.contrast=!!view.contrast;s.low=true;
  const scale=534/(600+s.pad+s.tail),left=(360-360*scale)/2;
  record(dialog,make,id,60,end,run,c=>{
    c.beginPath();c.rect(left,48,360*scale,534);c.clip();
    c.translate(left,48+s.pad*scale);c.scale(scale,scale);
    game.draw(c,s,tile);
    return tr(title)+'   ★ '+s.score;
  });
}

// Render directly from Sprint's existing 3D context at export size. The two
// canvas layers are read in the very same frame, before WebGL swaps buffers.
export function sprintClip(dialog,make,scene,city,run,end,restore){
  const movie=run.s;
  scene.reset();
  record(dialog,make,'sprint',120,end,run,c=>{
    if(scene.stage.gl.isContextLost())throw Error();
    scene.size(360,534);
    scene.draw(movie,city,movie.clock,false);
    c.drawImage(scene.sky,0,48);
    c.drawImage(scene.canvas,0,48);
    return 'Mundo Sprint   '+Math.floor(movie.distance)+' m   ★ '+movie.score;
  },restore);
}

function record(dialog,make,id,hz,end,run,draw,restore){
  let stream,recorder,frame,link,finished=false;
  const release=()=>{
    cancelAnimationFrame(frame);
    if(recorder?.state==='recording')recorder.stop();
    stream?.getTracks().forEach(t=>t.stop());
    document.removeEventListener('visibilitychange',hide);
    const reset=restore;restore=null;reset?.();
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
    const type=['video/mp4;codecs=avc1.42E01E','video/webm;codecs=vp8','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    if(!type||document.hidden)throw Error();
    const parts=[],start=Math.max(0,end-hz*5);
    const out=dialog.querySelector('[data-clip]')||document.createElement('canvas'),c=out.getContext('2d',{alpha:false});
    out.width=360;out.height=640;
    c.lineJoin=c.lineCap='round';c.textAlign='center';
    function paint(){
      c.fillStyle='#280740';c.fillRect(0,0,360,640);
      c.fillStyle='#ffda47';c.font='900 22px system-ui';c.fillText('MundoCity',180,32);
      c.save();
      const result=draw(c);c.restore();
      c.fillStyle='#ffcf34';c.fillRect(0,46,360,2);c.fillRect(0,582,360,2);
      c.fillStyle='#fff9ee';c.font='800 16px system-ui';c.fillText(result,180,616,336);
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
    let base,previous=-100,last=false;
    function tick(now){
      if(finished||!dialog.open)return;
      try{
        if(run.tick<start&&!run.s.over&&!run.s.dead){
          const t=performance.now();
          do{run.play(Math.min(start,run.tick+12));}while(!run.s.over&&!run.s.dead&&run.tick<start&&performance.now()-t<4);
        }else{
          if(base===undefined){
            base=now;
            stream=out.captureStream(24);
            recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:1100000});
            recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
            recorder.onerror=cancel;recorder.onstop=ready;recorder.start();
          }
          if(now-previous>=38){
            previous=now;
            const target=Math.min(end,start+Math.floor((now-base)*hz/1000));
            if(!last){run.play(target);paint();last=target===end;}
            else{c.fillStyle='#280740';c.fillRect(0,0,1,1);}
          }
          if(last&&now-base>(end-start)*1000/hz+700){recorder.stop();return;}
        }
        frame=requestAnimationFrame(tick);
      }catch{cancel();}
    }
    frame=requestAnimationFrame(tick);
  }catch{cancel();}
}
