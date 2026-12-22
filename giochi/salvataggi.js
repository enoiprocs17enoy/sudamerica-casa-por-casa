// User-initiated transfer only. Keep the recovery key out of URLs and requests.
// Only demo records, club progress and puzzle saves are in scope.
const url='https://hqcsecqbwaxwmaleapse.supabase.co/rest/v1/rpc/mundo_demo_sync';
const headers={apikey:'sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI','Content-Type':'application/json'};
const memory='mc.vault.key';
// Keep legacy records readable in existing backups, including the retired
// runner. A sync of another game must not invalidate those backups.
const allowed=/^(?:sprint\.(?:record|score)\.|mc\.club\.1\.|mondo\.arcade\.(?:attico|passi|prismi|tetti|ponteggi|vortice|borghi)\.)(?:27|84|12|53|61|95)$|^mc-(?:quartieri|prato|grattacieli)-v1-(?:27|84|12|53|61|95)(?:-partite)?$/;
const to64=bytes=>{
  let s='';
  for(let i=0;i<bytes.length;i+=4096)s+=String.fromCharCode(...bytes.subarray(i,i+4096));
  return btoa(s);
};
const from64=data=>Uint8Array.from(atob(data),c=>c.charCodeAt(0));
const code=()=>to64(crypto.getRandomValues(new Uint8Array(32))).replaceAll('/','_').replaceAll('+','-').replace(/=/g,'');
export async function vault(key){
  if(!/^[a-zA-Z0-9_-]{43}$/.test(key))throw Error('Chiave non valida.');
  const raw=from64(key.replaceAll('_','/').replaceAll('-','+'));
  const aes=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
  const token=Array.from(digest.subarray(0,16),n=>n.toString(16).padStart(2,'0')).join('');
  return {token,async seal(data){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const text=new TextEncoder().encode(JSON.stringify(data));
    if(text.length>172000)throw Error('Spazio demo esaurito. Le partite restano sul telefono.');
    return to64(iv)+to64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,text)));
  },async read(payload){
    const iv=from64(payload.slice(0,16));
    const data=await crypto.subtle.decrypt({name:'AES-GCM',iv},aes,from64(payload.slice(16)));
    return JSON.parse(new TextDecoder().decode(data));
  }};
}
function snapshot(){
  const data={};
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(allowed.test(k))data[k]=JSON.parse(localStorage.getItem(k));
  }
  return data;
}
function mergeGames(a,b){
  const list=a.slice();
  const identity=e=>JSON.stringify([e.seed,e.layout,e.level,e.version||1]);
  const positions=new Map(list.map((e,i)=>[identity(e),i]));
  let next=list.reduce((n,e)=>Math.max(n,e.id),0);
  for(const entry of b){
    const key=identity(entry),index=positions.get(key);
    if(index===undefined){positions.set(key,list.length);list.push({...entry,id:++next});continue;}
    const local=list[index];
    const latest=(local.done&&!entry.done||!!local.done===!!entry.done&&(local.updated||0)>=(entry.updated||0))?local:entry;
    // Keep the latest board and its undo stack together. Counters on two
    // devices may include the same events, so adding them would double-charge.
    const merged={...latest,id:local.id,helps:Math.max(entry.helps||0,local.helps||0,entry.hints||0,local.hints||0)};
    if(!latest.done&&(entry.errors||local.errors))merged.errors=Math.max(entry.errors||0,local.errors||0);
    list[index]=merged;
  }
  return list.sort((a,b)=>(b.updated||0)-(a.updated||0));
}
export function merge(local,remote){
  const result={};
  for(const k of new Set([...Object.keys(local),...Object.keys(remote)])){
    if(!allowed.test(k))continue;
    const a=local[k],b=remote[k];
    if(a==null||b==null){result[k]=a??b;continue;}
    if(k.startsWith('sprint.'))result[k]=Math.max(a,b);
    else if(k.startsWith('mondo.arcade.')){
      const day=[a.day,b.day].filter(Boolean).sort().pop();
      result[k]={day,best:Math.max(a.best,b.best),exp:Math.max(a.exp||0,b.exp||0)};
    }else if(k.startsWith('mc.club.')){
      const last=a.day>b.day||a.day===b.day&&a.count>=b.count?a:b;
      result[k]={...last,stars:Math.max(a.stars,b.stars),best:Math.max(a.best,b.best),skin:a.skin};
      // Totals overlap. A higher game count must not hide a daily mission unlocked elsewhere.
      if(a.day===b.day)for(const field of ['arc','count','run','won']){
        result[k][field]=Math.max(a[field]||0,b[field]||0);
      }
    }else if(k.endsWith('-partite'))result[k]=mergeGames(a,b);
    else result[k]={...b,...a};
  }
  return result;
}
async function request(body){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12500);
  try{
    const r=await fetch(url,{headers,method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,body:JSON.stringify(body)});
    if(!r.ok)throw Error();
    return await r.json();
  }catch{throw Error('Sincronizzazione non riuscita. Riprova con la rete.');}
  finally{clearTimeout(timer);}
}
function applySnapshot(data,key){
  const writes=Object.entries(data).map(([k,v])=>[k,JSON.stringify(v)]);
  writes.push([memory,key]);
  const undo=[];
  try{
    for(const [k,value] of writes){
      const before=localStorage.getItem(k);
      if(before===value)continue;
      localStorage.setItem(k,value);
      undo.push([k,before,value]);
    }
  }catch(error){
    // Undo successful writes in reverse order when quota runs out mid-import.
    for(const [k,before,value] of undo.reverse()){
      if(localStorage.getItem(k)!==value)continue;
      if(before===null)localStorage.removeItem(k);
      else localStorage.setItem(k,before);
    }
    throw error;
  }
}
export async function sync(key,create){
  const linked=localStorage.getItem(memory);
  if(linked&&(key!==linked||create))throw Error('Scollega il dispositivo prima di cambiare chiave.');
  function unchanged(local){
    if(localStorage.getItem(memory)!==linked||JSON.stringify(local)!==JSON.stringify(snapshot()))throw Error('Partita cambiata. Sincronizza di nuovo.');
  }
  const box=await vault(key),params={p_token:box.token};
  const [backup]=create?[]:await request(params);
  if(!create&&!backup)throw Error('Chiave sconosciuta o copia scaduta.');
  const saved=backup?await box.read(backup.payload):{};
  const local=snapshot(),data=merge(local,saved);
  // Never send values belonging to a different namespace. Reject markup in imports.
  if(/[<>]|"(__proto__|constructor|prototype)"\s*:/.test(JSON.stringify(data)))throw Error('Copia non valida.');
  const sealed=await box.seal(data);
  unchanged(local);
  const [ok]=await request({...params,p_expected:backup?.rev||0,p_sealed:sealed});
  if(!ok)throw Error('Un altro dispositivo ha aggiornato la copia. Premi di nuovo Sincronizza.');
  unchanged(local);
  applySnapshot(data,key);
}
export function mount(main,message){
  if(!globalThis.crypto?.subtle){main.textContent='Sincronizzazione non disponibile su questo browser.';return;}
  let known;
  try{known=localStorage.getItem(memory);}catch{main.textContent='Attiva la memoria del browser per salvare.';return;}
  main.innerHTML='<strong>Gioca su due dispositivi</strong><p>Unisci record, missioni e griglie delle case demo. I voti e i codici casa restano fuori dalla copia. La copia è cifrata e scade dopo 90 giorni di inattività.</p>'+
    '<small>Sincronizza prima di cambiare telefono. Sul secondo incolla la chiave e premi Sincronizza. Tieni la chiave segreta e usa solo la tua. Chi la possiede può leggere e aggiornare la copia.</small>'+
    '<input type="password" maxlength="43" autocomplete="off" spellcheck="false" aria-label="Chiave privata" placeholder="Chiave privata">'+
    '<button data-get class="mc-go">Sincronizza</button>'+
    (known?'<button data-copy>Copia la mia chiave</button><button data-unlink>Scollega il dispositivo</button>':'<button data-new>Crea una copia e una chiave</button>');
  const input=main.querySelector('input'),get=main.querySelector('[data-get]');
  input.value=known||'';
  async function run(create){
    const key=create?code():input.value.trim();
    if(!create&&known&&key!==known){message.textContent='Scollega il dispositivo prima di cambiare chiave.';return;}
    const buttons=main.querySelectorAll('button');
    for(const b of buttons)b.disabled=true;
    message.textContent='Sincronizzazione in corso…';
    try{
      await sync(key,create);
      if(!input.isConnected)return;
      mount(main,message);
      message.textContent=create?'Copia creata. Conserva la chiave.':'✓ Progressi sincronizzati';
    }catch(e){if(input.isConnected)message.textContent=e.name==='Error'?e.message:'Impossibile unire i salvataggi. Controlla la chiave e lo spazio disponibile.';}
    finally{for(const b of buttons)b.disabled=false;}
  }
  get.onclick=()=>run(false);
  if(!known){main.querySelector('[data-new]').onclick=()=>run(true);return;}
  input.readOnly=true;
  main.querySelector('[data-copy]').onclick=async()=>{
    try{await navigator.clipboard.writeText(known);message.textContent='Chiave copiata. Incollala solo sul tuo dispositivo.';}
    catch{input.type='text';input.focus();input.select();message.textContent='Tieni premuto per copiare.';}
  };
  main.querySelector('[data-unlink]').onclick=()=>{
    if(!confirm('Hai conservato la chiave? Verrà rimossa da questo dispositivo. Le partite locali resteranno qui.'))return;
    localStorage.removeItem(memory);mount(main,message);message.textContent='Dispositivo scollegato.';
  };
}
