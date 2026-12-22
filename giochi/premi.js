// Loaded only when a player asks for a scorecard or team standings.
const endpoint='https://hqcsecqbwaxwmaleapse.supabase.co/rest/v1/rpc/mundo_demo_scores';
const key='sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI';
const countries={IT:'Italia',JP:'Giappone',AR:'Argentina'};
const fmt=n=>n.toLocaleString('it-IT');
export function places(teams,rows,period,nations){
  const best=new Map();
  for(const t of teams){
    const row=rows.find(r=>r.team_id===t.number&&r.period_id===period);
    const name=nations?countries[t.code]:t.city;
    best.set(name,(best.get(name)||0)+(row?.best_score||0));
  }
  return [...best].sort((a,b)=>b[1]-a[1]);
}
function card(info,team){
  const cv=document.createElement('canvas');cv.width=900;cv.height=1600;
  const c=cv.getContext('2d'),g=c.createLinearGradient(0,0,810,1570);
  g.addColorStop(0,'#2d086c');g.addColorStop(.63,'#7024c4');g.addColorStop(1,'#ff7382');
  c.fillStyle=g;c.fillRect(0,0,900,1600);
  for(let i=0;i<32;i++){
    c.fillStyle=i%2?'#ffffff61':'#ffce4688';
    c.beginPath();c.arc(22+((131*i)%860),25+((37*i)%1350),i%4+1,0,Math.PI*2);c.fill();
  }
  for(let i=0;i<13;i++){
    const x=i*75-15,y=1360-(i*61%218);
    c.fillStyle=i%2?'#34095e':'#50149c';c.fillRect(x,y,74,1600-y);
    c.beginPath();c.moveTo(x,y);c.lineTo(x+37,y-30);c.lineTo(x+74,y);c.fill();
    c.strokeStyle='#ffcb37';c.lineWidth=5;c.stroke();
    c.fillStyle='#ffce48';
    for(let j=0;j<22;j++)if((j+i)%3)c.fillRect(x+16+26*(j%2),y+9+24*(j>>1),12,16);
  }
  function line(value,y,size,color){
    c.fillStyle=color;c.textAlign='center';c.font='900 '+size+'px system-ui, sans-serif';
    c.fillText(globalThis.GameI18n?.t(value)??value,450,y,810);
  }
  if(info.resultArt){
    c.save();c.translate(66,277);c.scale(2.4,2.4);
    c.fillStyle='#ffdc54';c.fillRect(-3,-3,326,138);
    info.resultArt(c);
    c.restore();
  }else{
    c.save();c.translate(450,441);
    for(let i=0;i<18;i++){
      c.rotate(Math.PI/9);c.fillStyle='#ffefb61b';c.beginPath();c.moveTo(0,0);c.lineTo(-28,250);c.lineTo(28,250);c.fill();
    }
    for(const [r,color] of [[169,'#350459'],[157,'#ffb828'],[149,'#fff0a8'],[137,'#6a21b2']]){
      c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill();
    }
    c.fillStyle='#ffdc54';c.beginPath();
    for(let i=0;i<10;i++){
      const r=i%2?54:113,a=i*Math.PI/5;c.lineTo(r*Math.sin(a),-r*Math.cos(a));
    }
    c.fill();c.restore();
  }
  line('MundoCity',160,74,'#ffde42');line(info.title,766,54,'#ffffff');
  line(info.result,918,110,'#ffde42');
  line(info.detail||'Giochi di MundoCity',1030,36,'#fff9e6');
  c.fillStyle='#2d086c';c.fillRect(0,1400,900,200);
  if(team){
    // Draw the demo city's flag locally, with no request for a remote image.
    const vertical=team.code==='IT';
    const shades=team.code==='JP'?['#fff','#fff','#fff']:vertical?['#119665','#fff','#ed4438']:['#63b5ef','#fff','#63b5ef'];
    shades.forEach((v,i)=>{
      c.fillStyle=v;c.fillRect(385+(vertical?i*44:0),1090+(vertical?0:i*28),vertical?44:132,vertical?84:28);
    });
    c.fillStyle=team.code==='AR'?'#ffb120':'#cc173e';c.beginPath();
    if(!vertical){c.arc(451,1132,team.code==='AR'?10:24,0,Math.PI*2);c.fill();}
    c.fillStyle='#321052';c.fillRect(86,1195,728,68);
    line('⌂  '+team.city+'  ·  '+(globalThis.GameI18n?.t('Casa')??'Casa')+' '+team.number,1242,37,'#fffada');
  }
  const prompt=info.path?'Tocca a te!':'Sala giochi';
  line('mundo.city   ★   '+(globalThis.GameI18n?.t(prompt)??prompt),1490,41,'#fff');
  cv.setAttribute('aria-label',info.title+' · '+info.result);cv.setAttribute('role','img');
  return cv;
}
export function open(info,tab,teams){
  const dialog=document.createElement('dialog');
  dialog.className='mc-dialog';
  dialog.innerHTML='<header><h2></h2><button type="button" aria-label="Chiudi">✕</button></header><section></section><p role="status"></p>';
  const main=dialog.querySelector('section'),message=dialog.querySelector('p');
  dialog.querySelector('h2').textContent=info.title;
  dialog.setAttribute('aria-label',info.title);
  dialog.querySelector('button').onclick=()=>dialog.close();
  document.body.append(dialog);
  const close=()=>dialog.close();
  window.addEventListener('popstate',close);
  const ac=new AbortController();
  let download='';
  dialog.onclose=()=>{
    ac.abort();dialog.remove();window.removeEventListener('popstate',close);
    if(download)URL.revokeObjectURL(download);
  };
  function add(tag,label,container=main){
    const el=document.createElement(tag);el.textContent=label;container.append(el);return el;
  }
  function button(label,action,container){
    const b=add('button',label,container);b.type='button';b.onclick=action;return b;
  }
  dialog.showModal();
  if(tab==='share'){
    const url=new URL(location.pathname,location.origin);url.hash=info.path||'minigiochi';
    const t=v=>globalThis.GameI18n?.t(v)??v;
    const text=t(info.title)+' · '+t(info.result)+(info.path?' · '+t('Prova la stessa sfida!'):'');
    const cv=card(info,teams.find(t=>t.number===info.team));
    main.append(cv);
    const share=async data=>{
      try{await navigator.share(data);}
      catch(e){if(e.name!=='AbortError')message.textContent='Prova a copiare il link o salvare la foto.';}
    };
    if(info.path)add('p',info.invite||(info.path.includes('~')?'Il link include i progressi della partita per sfidare un amico. Il codice resta privato.':'Il link apre la stessa partita iniziale. Il codice casa resta privato.'));
    if(navigator.share)button(info.path?'Sfida un amico':'Condividi risultato',()=>share({title:'MundoCity',text,url:url.href})).className='mc-go';
    const copy=button(info.path?'Copia link della sfida':'Copia risultato',async()=>{
      const content=info.path?url.href:text+' '+url.href;
      try{await navigator.clipboard.writeText(content);message.textContent='Copiato!';}
      catch{
        if(!main.querySelector('input')){
          const input=add('input','');
          input.setAttribute('aria-label',info.path?'Link della sfida':'Risultato');
          input.value=content;
        }
        const field=main.querySelector('input');field.value=content;field.readOnly=true;field.focus();field.select();
        message.textContent='Tieni premuto per copiare.';
      }
    });
    if(!navigator.share)copy.className='mc-go';
    if(info.id==='solo'&&info.path&&info.winner>=0){
      button('Copia la sfida con il mio campione',async()=>{
        const comparison=url.href+'~c'+info.winner;
        try{await navigator.clipboard.writeText(comparison);message.textContent='Copiato! Il tuo campione apparirà alla fine.';}
        catch{
          const field=main.querySelector('input')||add('input','');
          field.value=comparison;field.readOnly=true;field.focus();field.select();
          message.textContent='Tieni premuto per copiare.';
        }
      });
    }
    cv.toBlob(blob=>{
      if(!blob||!dialog.open)return;
      const name='MundoCity-'+info.id+'.png';
      const a=add('a','Salva immagine');a.download=name;a.href=download=URL.createObjectURL(blob);
      if(window.File&&navigator.canShare){
        const files=[new File([blob],name,{type:'image/png'})];
        if(navigator.canShare({files}))button('Invia immagine',()=>share({files,text,url:url.href}));
      }
    });
    return;
  }
  const team=teams.find(t=>t.number===info.team);
  let period=1,nations=false,rows=[],sent=false;
  add('p','Gara demo · Miglior risultato di ogni città. Per i Paesi si sommano i record delle rispettive città.');
  const dates=add('div',''),groups=add('div',''),list=add('ol','');
  for(const [label,n] of [['Oggi',1],['Settimana',7],['Sempre',0]])button(label,()=>{period=n;render();},dates);
  for(const [label,v] of [['Città',false],['Paesi',true]])button(label,()=>{nations=v;render();},groups);
  const eligible=info.value>0&&!info.noMedal&&info.date===new Date().toISOString().slice(0,10);
  let post;
  if(eligible){
    add('p','Invio facoltativo. Condividi solo gioco, squadra e '+(info.id==='guest'?'EXP pubbliche':'punteggio')+'.');
    post=button('Invia '+fmt(info.value)+' per '+team.city,()=>sync(true));post.className='mc-go';
  }
  add('small','Risultati di prova dichiarati dai giocatori, senza premi reali. Il giorno cambia a mezzanotte UTC e la settimana inizia lunedì.');
  const retry=button('Aggiorna',()=>sync(false));
  function render(){
    [...dates.children].forEach((b,i)=>b.setAttribute('aria-pressed',[1,7,0][i]===period));
    [...groups.children].forEach((b,i)=>b.setAttribute('aria-pressed',!!i===nations));
    list.replaceChildren();
    let place=0,last;
    places(teams,rows,period,nations).forEach(([name,v],i)=>{
      if(last!==v)place=i+1;
      last=v;
      const li=add('li','',list);
      if(name===(nations?countries[team.code]:team.city))li.className='mc-mine';
      add('span',(v?place+'º  ':'')+name,li);add('b',v?fmt(v):'–',li);
    });
  }
  async function sync(write){
    if(retry.disabled||sent&&write)return;
    if(write&&info.date!==new Date().toISOString().slice(0,10)){
      post.disabled=true;
      message.textContent='È iniziato un nuovo giorno. Gioca di nuovo per partecipare.';
      return;
    }
    const body={p_game:info.id};
    if(write){body.p_team=info.team;body.p_points=info.value;}
    retry.disabled=true;if(post)post.disabled=true;
    message.textContent=write?'Invio…':'Aggiorno la classifica…';
    const controller=new AbortController(),cancel=()=>controller.abort();
    ac.signal.addEventListener('abort',cancel,{once:true});
    const timer=setTimeout(cancel,7500);
    try{
      const response=await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
        headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(!Array.isArray(data))throw Error();
      rows=data;render();sent||=write;
      if(write)post.textContent='✓ Inviato per '+team.city;
      message.textContent=rows.length?'':'Ancora nessun punteggio.';
    }catch{message.textContent='Connessione non disponibile. Riprova tra poco.';}
    finally{
      clearTimeout(timer);ac.signal.removeEventListener('abort',cancel);
      retry.disabled=false;if(post)post.disabled=sent;
    }
  }
  render();sync(false);
}
