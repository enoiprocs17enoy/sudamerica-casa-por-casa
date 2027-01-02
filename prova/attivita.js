// Public, self-contained sandbox. The only persisted answers are demo city
// IDs and completion flags in the tab. No accounts, receipts or remote calls.
(()=>{
 'use strict';
 if(!document.getElementById('mc-foundations')||!window.MundoProvaTerritorio)return;
 const milan='gn-3173435',rome='gn-3169070';
 const shops=[
  [7,'Panetteria',7,799],[11,'Libreria',3,599],[15,'Pizzeria',14,399]
 ].map(([slot,category,model,monthly],i)=>Object.freeze({
  city:milan,block:1,slot,category,model,monthly,username:'prova_mc_0'+(i+1),
  premium:false,storefront:'milano-'+slot
 }));
 // Read once by the normal scene when it creates the district roster.
 const leases=document.createElement('script');
 leases.type='application/json';leases.id='mc-stores';leases.textContent=JSON.stringify(shops);
 document.head.append(leases);

 let serial=0,visited;
 function dismiss(){
  const card=document.getElementById('card');
  if(card&&card.style.display!=='none')document.getElementById('close')?.click();
  if(window.MundoExplore?.reading)MundoExplore.close();
  const panel=document.getElementById('v4Panel');
  if(panel)panel.hidden=true;
 }
 function passaporto(){
  if(!window.CityJourney?.passport||!window.MundoExplore?.page||!document.querySelector('.xp-dialog'))return false;
  ++serial;dismiss();CityJourney.passport();
  return true;
 }
 // Reuse the game's own camera, 3D sector and directory. A stale completion
 // must not reopen an earlier activity after a different destination was chosen.
 async function visit(id,open){
  const n=++serial;
  try{
   if(!window.WorldAtlas||!window.WorldStream?.visit||!founded?.get(id))return false;
   if(!WorldAtlas.byId.has(id))await WorldAtlas.loadCountry('IT');
   if(serial!==n||!WorldAtlas.byId.has(id))return false;
   dismiss();
   if(!await WorldStream.visit(id,{live:()=>serial===n})||serial!==n||
      !active||currentCity.id!==id||districtPage!==0)return false;
   visited=id;
   try{open()}finally{visited=null}
   return true;
  }catch{return false}
 }
 async function travel(id,open,message){
  const pending=visit(id,open),n=serial;
  if(await pending||serial!==n)return;
  if(!passaporto())return;
  const error=document.querySelector('.demo-weekly [role=status]');
  if(error)error.textContent=message;
 }
 window.AttivitaProva=Object.freeze({passaporto,negozi:()=>visit(milan,()=>openCityDirectory('shop'))});

 // The same two Italian square clues as day 6 of the first practice week.
 // Pick a city first. Only the matching open 3D square can stamp that choice.
 const ids=[rome,milan],key='mc-prova-v43-passaporto';
 const text={
  it:'Passaporto settimanale|Prova · Giorno 6 · Nessun premio|Scegli una città|Scegli|Apri la piazza|Conferma la piazza|Risposta salvata.|Scegli questa città nel Passaporto prima di confermare la piazza.|Piazze trovate|Facile|Difficile|Cerca due piazze italiane.|La città del Colosseo|La città dei Navigli|La piazza non è pronta. Riprova.',
  en:'Weekly passport|Demo · Day 6 · No prizes|Choose a city|Choose|Open the square|Confirm square|Answer saved.|Choose this city in the passport before confirming its square.|Squares found|Easy|Hard|Find two Italian squares.|The city of the Colosseum|The city of the Navigli canals|The square is not ready. Try again.',
  es:'Pasaporte semanal|Prueba · Día 6 · Sin premios|Elige una ciudad|Elegir|Abrir la plaza|Confirmar plaza|Respuesta guardada.|Elige esta ciudad en el pasaporte antes de confirmar su plaza.|Plazas encontradas|Fácil|Difícil|Busca dos plazas italianas.|La ciudad del Coliseo|La ciudad de los canales Navigli|La plaza aún no está lista. Vuelve a intentarlo.',
  fr:'Passeport de la semaine|Test · Jour 6 · Sans prix|Choisis une ville|Choisir|Ouvrir la place|Confirmer la place|Réponse enregistrée.|Choisis cette ville dans le passeport avant de confirmer sa place.|Places trouvées|Facile|Difficile|Trouve deux places italiennes.|La ville du Colisée|La ville des canaux Navigli|La place est indisponible. Réessaie.',
  'pt-BR':'Passaporte semanal|Teste · Dia 6 · Sem prêmios|Escolha uma cidade|Escolher|Abrir a praça|Confirmar praça|Resposta salva.|Escolha esta cidade no passaporte antes de confirmar a praça.|Praças encontradas|Fácil|Difícil|Encontre duas praças italianas.|A cidade do Coliseu|A cidade dos canais Navigli|A praça não está pronta. Tente de novo.',
  de:'Wochenpass|Test · Tag 6 · Keine Preise|Stadt wählen|Wählen|Platz öffnen|Platz bestätigen|Antwort gespeichert.|Wähle die Stadt im Pass, bevor du den Platz bestätigst.|Plätze gefunden|Leicht|Schwer|Finde zwei italienische Plätze.|Die Stadt des Kolosseums|Die Stadt der Navigli-Kanäle|Der Platz ist noch nicht bereit. Versuche es erneut.',
  ar:'جواز السفر الأسبوعي|تجربة · اليوم 6 · بلا جوائز|اختر مدينة|اختر|افتح الساحة|تأكيد الساحة|حُفظت الإجابة.|اختر المدينة في جواز السفر قبل تأكيد الساحة.|الساحات المكتشفة|سهل|صعب|ابحث عن ساحتين في إيطاليا.|مدينة الكولوسيوم|مدينة قنوات نافيلي|الساحة غير جاهزة بعد. حاول ثانية.',
  ja:'週間パスポート|体験 · 6日目 · 賞品なし|都市を選択|選択|広場を開く|広場を確定|回答を保存しました。|広場を確定する前にパスポートで都市を選んでください。|見つけた広場|初級|上級|イタリアの広場を2つ探そう。|コロッセオの街|ナヴィリオ運河の街|広場の準備中です。もう一度お試しください。',
  'zh-Hans':'每周护照|测试 · 第6天 · 无奖品|选择城市|选择|打开广场|确认广场|答案已保存。|请先在护照中选择这座城市，然后确认广场。|已找到的广场|简单|困难|寻找两个意大利广场。|斗兽场所在的城市|纳维利运河所在的城市|广场尚未准备好，请重试。',
  id:'Paspor mingguan|Tes · Hari ke-6 · Tanpa hadiah|Pilih kota|Pilih|Buka alun-alun|Konfirmasi alun-alun|Jawaban disimpan.|Pilih kota ini di paspor sebelum mengonfirmasi alun-alunnya.|Alun-alun ditemukan|Mudah|Sulit|Temukan dua alun-alun Italia.|Kota Koloseum|Kota kanal Navigli|Alun-alun belum siap. Coba lagi.'
 };
 const answers=[null,null];
 try{
  const saved=JSON.parse(sessionStorage.getItem(key));
  for(let i=0;i<2;i++)if(ids.includes(saved?.[i]?.id))
   answers[i]={id:saved[i].id,done:saved[i].done===true};
 }catch{}
 function save(){
  try{sessionStorage.setItem(key,JSON.stringify(answers))}catch{}
 }
 const make=(tag,label='')=>{const el=document.createElement(tag);el.textContent=label;return el};
 const squareVisible=city=>city&&active&&currentCity===city&&!districtPage&&
  WorldProps.lookup(city,0)?.group.children.some(m=>m.visible&&m.userData.publicZone?.block===0);
 function mount(parent,city,placing){
  const lang=GameI18n.locale,w=(text[lang]||text.en).split('|');
  const box=make('section');box.className='demo-weekly';box.dataset.i18nSkip='true';
  box.lang=lang;box.dir=lang==='ar'?'rtl':'ltr';
  box.style.cssText='display:grid;gap:8px;min-width:0;background:#f3edff;border:1px solid #d3baff;border-radius:18px;padding:14px;color:#35195e;font:600 14px/1.45 system-ui;overflow-wrap:anywhere';
  const status=make('span');status.setAttribute('role','status');
  parent.append(box);
  const title=make('strong',w[0]),notice=make('small',w[1]);
  box.append(title,notice);
  if(!ids.every(id=>founded?.get(id))){box.append(make('p',w[14]));return}
  function name(id){
   const town=WorldAtlas.byId.get(id);
   return town?GameI18n.city(town):id===milan?'Milano':'Roma';
  }
  function button(label,fn,primary=false){
   const b=make('button',label);b.type='button';
   b.style.cssText='min-height:44px;padding:9px 5px;border-radius:12px;background:'+(primary?'#50199e;color:white':'white;color:#50199e')+';font:700 14px system-ui;border:1px solid #7543bd;white-space:normal;overflow-wrap:anywhere';
   b.onclick=fn;return b;
  }
  function row(){
   const r=make('div');r.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px';box.append(r);return r;
  }
  const clues=ids.map((_,i)=>make('div'));
  box.append(make('b',w[11]),...clues);
  const showResults=()=>{
   for(const [i,clue] of clues.entries()){
    const pick=answers[i];
    clue.textContent=w[9+i]+' · '+w[12+i]+(pick?' · '+name(pick.id)+(pick.done?' ✓':''):'');
   }
   if(answers.every(a=>a?.done))status.textContent=w[8]+' · '+answers.filter((a,i)=>a.id===ids[i]).length+'/2';
  };
  if(!placing){
   box.append(make('span',w[2]));
   const places=row();
   for(const id of [milan,rome]){
    const b=button(name(id),async()=>{
     b.disabled=true;
     await travel(id,passaporto,w[14]);
     b.disabled=false;
    });
    places.append(b);
   }
  }
  if(city&&ids.includes(city.id)){
   box.append(make('strong',GameI18n.city(city)));
   const actions=row();
   const open=button(w[4],async()=>{
    if(!box.isConnected||currentCity!==city)return;
    open.disabled=true;
    await travel(city.id,()=>{
     if(!squareVisible(city))throw Error('Square unavailable');
     openSquareDetailPanel();
    },w[14]);
    open.disabled=false;
   });
   for(const [i,level] of ['easy','hard'].entries()){
    const b=button(w[placing?5:3]+' · '+w[9+i],()=>{
     if(!box.isConnected||city!==currentCity||!active||!founded?.get(city.id)){status.textContent=w[14];return}
     if(placing){
      if(!squareVisible(city)){status.textContent=w[14];return}
      if(answers[i]?.id!==city.id){status.textContent=w[7];return}
      answers[i].done=true;
      b.disabled=true;
     }else{
      if(answers[i]?.id!==city.id)answers[i]={id:city.id,done:false};
      open.hidden=false;
     }
     save();status.textContent=w[6];showResults();
    },true);
    b.dataset.level=level;
    if(placing&&answers[i]?.id===city.id&&answers[i].done)b.disabled=true;
    actions.append(b);
   }
   if(!placing){
    open.hidden=!answers.some(a=>a?.id===city.id);
    box.append(open);
   }
  }
  box.append(status);showResults();
  if(placing)box.append(button(w[0],passaporto));
 }
 window.WeeklyTrial=Object.freeze({
  book:parent=>mount(parent,active&&(visited||window.WorldStream?.caption?.id)===currentCity.id?currentCity:null,false),
  square(parent,city){if(squareVisible(city))mount(parent,city,true)}
 });
 function ready(){
// Shop comparison and Premium preview use the current 3D scene and its render budget.
(()=>{
 const style=document.createElement('style');
 style.textContent=`
 #trialStore{box-sizing:border-box;position:fixed;inset:auto 0 max(13px,env(safe-area-inset-bottom)) 0;
   background:#fffaf0;color:#30135a;width:min(380px,calc(100vw - 24px));max-width:100%;max-height:90vh;max-height:92dvh;overflow:auto;z-index:50001;
   border:2px solid #5715a3;border-radius:22px;padding:13px;margin:0 auto;
   box-shadow:0 5px #411080,0 12px 32px #27124b44;font:500 15px/1.35 system-ui}
 #trialStore:not([open]){display:none}
 #trialStore::backdrop{background:#24124222}
 #trialStore .retail-title,#trialStore .retail-cost{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
 #trialStore .retail-title{font-size:13px;font-weight:700;color:#6834a4}
 #trialStore button{border:1px solid #763bbc;border-radius:999px;padding:8px 14px;min-height:44px;
  color:#381476;background:white;font:700 14px/1.2 system-ui;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
 #trialStore button:focus-visible{outline:2px solid #552591;outline-offset:1px}
 #trialStore button[data-ig]{width:100%;margin:12px 0;background:#6323bb;color:white}
 #trialStore h2{margin:2px 0;font:800 24px/1.3 system-ui}
 #trialStore p{margin:4px 0 12px}
 #trialStore strong{font:800 16px system-ui;color:#401e6c}
 #trialStore output{display:block;font-size:13px;text-align:center}
 #trialStore small{display:block;text-align:center;color:#684d7d;margin-top:8px}
 #trialStore [hidden]{display:none!important}
 #trialStore [data-compare]{width:100%;margin-top:10px;background:#fff0bf}
 #trialStore .retail-pair{display:flex;gap:6px;margin:6px 0}
 #trialStore .retail-pair button{flex:1;padding:7px}
 #trialStore .retail-pair [aria-pressed=true]{color:white;background:#581ba5}
 #trialStore [data-pair] canvas{display:block;width:100%;max-height:36dvh;object-fit:contain;border-radius:14px}
 #trialStore [data-pair] output{min-height:2.7em;display:grid;place-items:center}
 #trialStore [data-vote] button:first-child{background:#ffde84}
 #trialStore [data-back]{width:100%}
 #trialStore button:disabled{opacity:.58;cursor:default}`;
 document.head.append(style);
 const dialog=document.createElement('dialog');
 dialog.id='trialStore';dialog.setAttribute('aria-labelledby','trialStoreName');
 dialog.lang='it';dialog.dir='ltr';dialog.dataset.i18nSkip='true';
 dialog.innerHTML=`<div class="retail-title">Prova · Milano<button type="button" autofocus>Chiudi</button></div>
 <h2 id="trialStoreName"></h2><div data-shop><p></p><div class="retail-cost"><span></span><strong></strong></div>
 <button type="button" data-ig>Simula tocco Instagram</button><output aria-live="polite"></output>
 <button type="button" data-compare>Confronta le vetrine</button></div>
 <div data-pair hidden>
  <canvas width="1" height="1" role="img"></canvas>
  <div class="retail-pair" data-switch hidden><button type="button">Vetrina A</button><button type="button">Vetrina B</button></div>
  <output aria-live="polite"></output>
  <div class="retail-pair" data-vote hidden><button type="button"></button><button type="button">Pari</button></div>
  <button type="button" data-back>Torna al negozio</button>
 </div>
 <small>Profili fittizi. Nessun invio o addebito.</small>`;
 if(typeof dialog.showModal!=='function'){
  dialog.showModal=()=>{dialog.open=true;dialog.setAttribute('open','')};
  dialog.close=()=>{dialog.open=false;dialog.removeAttribute('open');dialog.dispatchEvent(new Event('close'))};
 }
 document.body.append(dialog);
 const find=q=>dialog.querySelector(q);
 find('.retail-title button').onclick=()=>dialog.close();
 const counter=find('output'),ig=find('[data-ig]');
 // The mutable store list is checked against the three original fixtures.
 const contracts=new Map(shops.map(row=>[row.storefront,row]));
 const counts=new Map(shops.map(row=>[row.storefront,{opens:0,taps:0}]));
 function verified(shop){
  const s=contracts.get(shop?.lease?.storefront);
  if(!s||!active||currentCity.id!==s.city||districtPage)return null;
  const state=cityStates.get(s.city);
  const matches=lease=>lease&&Object.keys(s).every(key=>lease[key]===s[key]);
  const listed=row=>row?.cityId===s.city&&row.block===s.block&&row.slot===s.slot&&
   row.business===s.category&&row.owner===s.username&&matches(row.lease);
  return state?.count&&matches(state.leases?.[shop.id])&&listed(shop)&&listed(shopPurchases[shop.id])?s:null;
 }
 // Render the actual two finishes once, offscreen in the existing context.
 // No changes to the game camera, clock, active sector or lease. The two
 // copies share one palette, light setup, crop and simulation tick.
 function pictures(shop){
  const T=THREE,r=renderer;
  if(!CityModels.active(currentCity)||r.getRenderTarget()||r.getContext().isContextLost())throw Error('Not ready');
  const root=new T.Group(),stage=new T.Scene(),width=480,height=336;
  const target=new T.WebGLRenderTarget(width,height);
  target.texture.colorSpace=T.SRGBColorSpace;
  const pair=[false,true].map(premium=>({...shop,lease:{...shop.lease,premium}}));
  const auto=r.autoClear;
  let models;
  try{
   models=CityModels.start(T,root,currentCity);
   // The game constructor uses the active roster. Isolate this synchronous
   // call exactly like a sector build. No yield or rendering until restored.
   const before=shopPurchases;
   try{shopPurchases=pair;models.shops()}finally{shopPurchases=before}
   for(const step of models.flush())void step;
   const base=CityModels.lod.shopSpec(shop).key.split('/').slice(0,3).join('/');
   if(pair.some((copy,i)=>copy.architectureModel?.split('/').slice(0,4).join('/')!==base+'/'+i)||
      pair[0].architectureModel.slice(base.length+2)!==pair[1].architectureModel.slice(base.length+2))
    throw Error('Incompatible finishes');
   // Start with the entire lot so every layer gets its world transform.
   const yaw=.24,angle=facadeAngle(shop)-yaw,elevation=.18,ratio=width/height;
   const eye=new T.OrthographicCamera(-50,50,50,-50,.1,200);
   const point=new T.Vector3((shop.left+shop.right)/2,0,(shop.top+shop.bottom)/2);
   eye.position.setFromSphericalCoords(65,Math.PI/2-elevation,angle).add(point);
   eye.lookAt(point);eye.updateMatrixWorld();models.update(eye);
   const parts=root.children.filter(m=>m.visible&&m.count&&m.userData.shops);
   // These stores occupy different ends of a plaza. Use the same crop
   // for both finishes, including signs and roof ornaments. The paving and
   // bollards below shoulder height are drawn but don't drive the framing.
   const bounds=new T.Box3(),matrix=new T.Matrix4(),vertex=new T.Vector3();
   for(const mesh of parts){
    mesh.getMatrixAt(0,matrix);
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
     vertex.fromBufferAttribute(p,i).applyMatrix4(matrix);
     if(vertex.y>1.5)bounds.expandByPoint(vertex);
    }
   }
   if(bounds.isEmpty())throw Error('Missing shop walls');
   bounds.min.y=-.3;
   const {x:w,y:h,z:d}=bounds.getSize(vertex);
   const half=.565*Math.max((w*Math.cos(yaw)+d*Math.sin(yaw))/ratio,
    h*Math.cos(elevation)+(d*Math.cos(yaw)+w*Math.sin(yaw))*Math.sin(elevation));
   eye.position.add(bounds.getCenter(vertex).sub(point));
   eye.right=half*ratio;eye.left=-eye.right;eye.top=half;eye.bottom=-half;
   eye.updateProjectionMatrix();eye.updateMatrixWorld();
   const sun=new T.DirectionalLight(0xffefd7,1.45);
   sun.position.setFromSphericalCoords(80,1.02,angle+.48);
   stage.background=new T.Color(0xf1e8de);
   stage.add(root,sun,new T.HemisphereLight(0xdce9ff,0xa69b8a,.44));
   const bytes=new Uint8Array(width*height*4),stride=width*4;
   r.autoClear=true;
   r.setRenderTarget(target);
   const shots=pair.map(copy=>{
    for(const mesh of parts)mesh.visible=mesh.userData.shops[0]===copy;
    if(!parts.some(mesh=>mesh.visible))throw Error('No visible shop');
    r.render(stage,eye);
    r.readRenderTargetPixels(target,0,0,width,height,bytes);
    const image=new ImageData(width,height);
    for(let i=0;i<height;i++)image.data.set(bytes.subarray(i*stride,(i+1)*stride),(height-1-i)*stride);
    return image;
   });
   if(!shots[0].data.some((v,i)=>v!==shots[1].data[i]))throw Error('No visual difference');
   return shots;
  }finally{
   r.setRenderTarget(null);r.autoClear=auto;target.dispose();
   const materials=new Set(models?.materials);
   for(const mesh of root.children){
    mesh.geometry?.dispose();mesh.dispose?.();
    if(mesh.material)materials.add(mesh.material);
   }
   for(const mat of materials){mat.map?.dispose();mat.dispose()}
  }
 }

 const panel=find('[data-pair]'),main=find('[data-shop]'),compare=find('[data-compare]');
 const back=find('[data-back]');
 const canvas=find('canvas'),message=find('[data-pair] output'),choices=find('[data-switch]'),vote=find('[data-vote]');
 let serial=0,pair;
 function endPair(){
  if(!pair)return;
  pair.root?.removeEventListener('sector-dispose',withdraw);
  pair=null;
  for(const button of [...choices.children,...vote.children])button.onclick=null;
  canvas.width=canvas.height=1;
  canvas.removeAttribute('aria-label');
  message.textContent='';
  panel.hidden=true;main.hidden=false;
 }
 function compareShop(shop,s,instance){
  if(pair||!dialog.open||serial!==instance)return;
  if(verified(shop)!==s)return withdraw();
  const sector=WorldProps.lookup(currentCity,0);
  const live=()=>dialog.open&&serial===instance&&currentCity.id===s.city&&!districtPage&&
   verified(shop)===s&&WorldProps.lookup(currentCity,0)===sector;
  const trial=pair={root:sector?.group,live};
  trial.root?.addEventListener('sector-dispose',withdraw);
  main.hidden=true;panel.hidden=false;
  choices.hidden=canvas.hidden=vote.hidden=true;
  message.textContent='Preparo le due vetrine…';
  back.textContent='Annulla';back.focus();
  // Let the controls paint. Closing, changing the store or a registry
  // refresh before the callback invalidates this exact comparison.
  requestAnimationFrame(()=>setTimeout(()=>{
   if(pair!==trial)return;
   if(!live())return withdraw();
   let images;
   try{
    if(!sector)throw Error('Sector unavailable');
    images=pictures(shop);
   }catch{message.textContent='Confronto non disponibile. Torna al negozio e riprova.';return}
   if(pair!==trial)return;
   if(!live())return withdraw();
   const order=new URLSearchParams(location.search).get('vetrine');
   const reverse=order==='BA'||(order!=='AB'&&!!(crypto.getRandomValues(new Uint8Array(1))[0]&1));
   if(reverse)images.reverse();
   canvas.width=images[0].width;canvas.height=images[0].height;
   const ctx=canvas.getContext('2d');
   const [prefer,even]=vote.children;
   let shown=0,current=0,result='';
   function show(i){
    if(pair!==trial)return;
    if(!live())return withdraw();
    current=i;shown|=1<<i;
    ctx.putImageData(images[i],0,0);
    canvas.setAttribute('aria-label',s.category+' · Vetrina '+'AB'[i]);
    for(const [j,b] of [...choices.children].entries())b.setAttribute('aria-pressed',String(j===i));
    if(!result)prefer.textContent='Preferisco '+'AB'[i];
    vote.hidden=false;
    prefer.disabled=even.disabled=shown!==3||!!result;
    message.textContent=result||(shown===3?'Quale vetrina preferisci?':'Guarda anche B per poter scegliere.');
   }
   function reveal(choice){
    if(shown!==3||result)return;
    result=choice+' · '+(reverse?'A Premium, B Base':'A Base, B Premium')+'. La scelta resta qui.';
    back.textContent='Torna al negozio';
    show(current);
   }
   for(const [i,b] of [...choices.children].entries())b.onclick=()=>show(i);
   prefer.onclick=()=>reveal('Hai scelto '+'AB'[current]);
   even.onclick=()=>reveal('Pari');
   canvas.hidden=choices.hidden=false;show(0);choices.children[0].focus();
  },0));
 }
 back.onclick=()=>{if(pair&&!pair.live())return withdraw();endPair();compare.focus()};
 dialog.addEventListener('close',()=>{if(!dialog.open)endPair()});
 window.addEventListener('world-view',()=>{if(pair&&!pair.live())withdraw()});
 function withdraw(){
  serial++;
  endPair();compare.onclick=null;
  ig.disabled=true;ig.onclick=null;
  if(dialog.open)dialog.close();
 }
 function open(shop){
  endPair();
  const s=verified(shop);
  if(!s)return withdraw();
  const instance=++serial;
  compare.onclick=()=>compareShop(shop,s,instance);
  find('h2').textContent=s.category;
  find('p').textContent='Isolato '+s.block+' · Lotto '+s.slot;
  find('span').textContent='@'+s.username;
  find('strong').textContent=(s.monthly/100).toLocaleString('it-IT',{minimumFractionDigits:2})+' USD/mese';
  function record(kind){
   if(instance!==serial||!dialog.open)return;
   if(verified(shop)!==s||find('span').textContent!=='@'+s.username)return withdraw();
   const stats=counts.get(s.storefront);
   stats[kind]++;
   counter.textContent='Aperture '+stats.opens+' · Tocchi Instagram '+stats.taps;
  }
  ig.disabled=false;
  ig.onclick=()=>record('taps');
  if(!dialog.open)dialog.showModal();
  // Keep the storefront above the bottom sheet, in the same geographic camera.
  const top=dialog.getBoundingClientRect().top;
  if(top>=245&&window.WorldStream?.enabled&&currentCity.id===shop.cityId&&!districtPage){
   WorldStream.interrupt();
   flyToWorld(shop,{distance:72,elevation:.78,azimuth:facadeAngle(shop)-.32});
   const x=innerWidth/2;
   WorldStream.pin(WorldStream.ground(x,innerHeight/2),x,top*.58);
  }
  record('opens');
 }
 window.TrialShops=Object.freeze({open});
})();
(()=>{
 'use strict';
 const card=document.getElementById('card');
 const id=window.MundoProvaTerritorio.home?.id;
 if(!card||!id||id!=='11111111-2222-4333-8444-555555555555')return;
 const copy={
  it:['Anteprima gratuita','al mese','Alla scadenza torna Standard. Conservi gli acquisti. Nessun punto in più.'],
  en:['Free preview','per month','Back to Standard at expiry. Keep your purchases. No extra points.'],
  es:['Vista previa gratis','al mes','Al vencer vuelves a Standard. Conservas tus compras. Sin puntos extra.'],
  fr:['Aperçu gratuit','par mois','Retour à Standard à la fin. Achats conservés. Aucun point en plus.'],
  'pt-BR':['Prévia grátis','por mês','Volta ao Standard no fim. Suas compras ficam. Sem pontos extras.'],
  de:['Gratisvorschau','pro Monat','Danach wieder Standard. Käufe bleiben. Keine Extrapunkte.'],
  ar:['معاينة مجانية','شهريًا','تعود إلى Standard عند الانتهاء. تحتفظ بمشترياتك. لا نقاط إضافية.'],
  ja:['無料プレビュー','月額','期限後はStandardに戻ります。購入済みのものは残ります。追加ポイントはありません。'],
  'zh-Hans':['免费预览','每月','到期后恢复为标准版。保留已购买的物品。没有额外积分。'],
  id:['Pratinjau gratis','per bulan','Kembali ke Standard saat berakhir. Pembelian tetap ada. Tanpa poin ekstra.']
 };
 const retry={
  it:'Anteprima non disponibile. Tocca Premium per riprovare.',
  en:'Preview unavailable. Tap Premium to try again.',
  es:'Vista previa no disponible. Toca Premium para volver a intentarlo.',
  fr:'Aperçu indisponible. Appuie sur Premium pour réessayer.',
  'pt-BR':'Prévia indisponível. Toque em Premium para tentar de novo.',
  de:'Vorschau nicht verfügbar. Tippe zum Wiederholen auf Premium.',
  ar:'المعاينة غير متاحة. اضغط على Premium للمحاولة مجددًا.',
  ja:'プレビューを表示できません。Premium をタップして再試行してください。',
  'zh-Hans':'暂时无法预览。请点按 Premium 重试。',
  id:'Pratinjau tidak tersedia. Ketuk Premium untuk mencoba lagi.'
 };
 let session;
 function matches(owner,h){
  return owner?.id===h.id&&owner.cityId===h.cityId&&owner.user===h.user&&owner.points===h.points&&
   (!owner.verifiedHouseId||owner.verifiedHouseId===id);
 }
 // The card, the local lot and the public record must all describe the
 // linked home. Snapshot values because any of these can change in place.
 function selection(){
  if(typeof active==='undefined'||!active||!window.CommunityHomes||!window.HouseShowcase||!window.GameI18n)return;
  if(card.style.display==='none')return;
  const profile=card.querySelector('.mc-profile'),h=localizedOwnerCard?.h;
  if(!profile||!h?.user||localizedOwnerCard.kind!=='casa'||h.cityId!==currentCity?.id||
     profile.parentNode.querySelector('.mc-identity strong')?.textContent.trim()!=='@'+h.user)return;
  const record=CommunityHomes.at(h.cityId,h.id);
  if(record?.id!==id||record.username!=='prova_mondo'||record.city_id!==h.cityId||record.home_id!==h.id||record.username!==h.user||
     h.verifiedHouseId&&h.verifiedHouseId!==id||!matches(localHome(h.id),h))return;
  const style=HouseShowcase.styleFor(h);
  if(designOverrides.has(scoreOverrideKey(h.cityId,h.id))||style?.premium||
     (style?.points??record.points)!==h.points)return;
  const revision=JSON.stringify([GameI18n.locale,h.cityId,h.id,h.user,h.points,record.points,record.shape,record.appearance,style]);
  return {profile,city:currentCity,page:districtPage,size:count,revision,shape:style?.shape,
   home:{id:h.id,cityId:h.cityId,user:h.user,points:h.points}};
 }
 function ready(owner,s){
  return owner?.architectureModel&&matches(owner,s.home)&&(!s.shape||owner.architectureLot===s.shape);
 }
 function liveSector(sector,s){
  return sector&&sector===WorldProps.lookup(s.city,s.page)&&sector.currentCity.id===s.home.cityId&&
   sector.districtPage===s.page&&sector.count===s.size&&sector.group.cityModels?.preview;
 }
 function current(s,next){
  if(!next||next.profile!==s.profile||next.city!==s.city||next.page!==s.page||
     next.size!==s.size||next.revision!==s.revision)return false;
  const sector=s.sector;
  return !sector||liveSector(sector,s)&&sector.group.cityModels===s.models&&ready(sector.homes[s.index],s);
 }
 function release(s){
  const {models,sector}=s;
  s.offDraw?.();s.offDraw=null;
  s.enabled=false;
  if(!sector)return;
  sector.group.removeEventListener?.('sector-dispose',s.onDispose);
  s.models=s.sector=null;
  if((s.paused||!s.restoring)&&models===sector.group.cityModels){
   models.preview();
   if(!s.paused)(WorldStream.refreshSector||WorldStream.relight)(sector);
  }
  s.paused=s.restoring=false;
 }
 function clear(){
  const s=session;
  if(!s)return;
  session=null;
  s.cancel?.();
  s.dismiss();
  release(s);
 }
 function update(){
  const next=selection();
  if(session&&!current(session,next))clear();
  if(!next||session)return;
  const {profile,city,page,size}=next;
  const locale=GameI18n.locale,[title,unit,note]=copy[locale]||copy.en;
  const node=document.createElement('section'),claim=document.createElement('strong');
  const price=new Intl.NumberFormat(locale,{style:'currency',currency:'USD',currencyDisplay:'code'}).format(1.99);
  claim.textContent=title;
  const trial={
   it:'Prova · Nessun addebito',en:'Demo · No charges',es:'Prueba · Sin cargos',fr:'Test · Sans frais',
   'pt-BR':'Teste · Sem cobrança',de:'Test · Keine Abbuchung',ar:'تجربة · بلا رسوم',ja:'体験 · 課金なし',
   'zh-Hans':'试用 · 不收费',id:'Tes · Tanpa biaya'
  };
  // The monthly rate belongs to Premium. A preview never starts a plan.
  const rate=document.createElement('div'),amount=document.createElement('bdi');
  amount.textContent=price;
  rate.style.cssText='font-size:13px;margin-top:3px';
  rate.append('Premium · ');
  if(locale==='ja'||locale==='zh-Hans')rate.append(unit+' ',amount);
  else rate.append(amount,' '+unit);
  node.dir=locale==='ar'?'rtl':'ltr';
  node.dataset.i18nSkip='true';
  node.setAttribute('class','demo-compare');
  node.style.cssText='padding:12px;border-radius:16px;background:#efe9ff;color:#34136a;text-align:center;font-size:14px';
  const actions=document.createElement('div'),detail=document.createElement('div');
  actions.style.cssText='display:flex;gap:6px;margin:9px 0';
  detail.textContent=note;
  detail.setAttribute('role','status');
  node.append(claim,rate,actions,make('strong',trial[locale]||trial.en),detail);
  const dismiss=document.createElement('button');
  dismiss.type='button';dismiss.textContent='×';dismiss.setAttribute('aria-label',GameI18n.t('Chiudi'));
  dismiss.style.cssText='min-height:44px;min-width:44px;border:0;border-radius:16px;background:white;color:#34136a;font-size:23px';
  function exit(){
   if(node.parentNode===document.body)card.style.removeProperty('visibility');
   node.remove();
  }
  const s=session={...next,enabled:false,dismiss:exit};
  s.onDispose=()=>{if(s===session){clear();update()}};
  dismiss.onclick=()=>{
   if(session!==s)return;
   clear();update();
   profile.querySelector('button')?.focus({preventScroll:true});
  };
  const paint=()=>{
   for(const [i,b] of [...actions.children].slice(0,2).entries()){
    const on=i===Number(s.enabled);
    b.setAttribute('aria-pressed',String(on));
    b.style.cssText='min-height:44px!important;flex:1;margin:0!important;border-radius:14px;border:1px solid #6122ae!important;font-weight:850;font-size:14px;background:'+(on?'#5821b0':'white')+'!important;color:'+(on?'white':'#411878')+'!important';
   }
  };
  for(const name of ['Standard','Premium']){
   const b=document.createElement('button');b.type='button';b.textContent=name;actions.append(b);
   b.onclick=async()=>{
    update();
    if(s!==session)return;
    if(s.cancel){
     // Standard can cancel a pending upgrade. Repeated taps while
     // restoring Standard must still wait for the real frame.
     if(name==='Standard'&&!s.enabled)s.cancel();
     return;
    }
    if(node.parentNode!==document.body){
     card.style.visibility='hidden';
     node.style.cssText+=';position:fixed;inset:auto 0 calc(10px + env(safe-area-inset-bottom)) 0;margin:auto;box-sizing:border-box;width:min(94vw,410px);z-index:50000;line-height:1.28;max-height:43dvh;overflow:auto;box-shadow:0 4px 20px #21104642;border:2px solid #6122ae;';
     document.body.append(node);actions.append(dismiss);
    }
    if(s.enabled===(name==='Premium')){detail.textContent=note;return}
    const premium=name==='Premium';
    const cancelled=Symbol();
    let timer,abort;
    const timeout=new Promise((_,reject)=>{
     abort=()=>reject(cancelled);
     timer=setTimeout(()=>reject(Error('Preview timeout')),12000);
    });
    s.cancel=abort;
    actions.setAttribute('aria-busy','true');
    actions.children[1].disabled=true;
    detail.textContent=GameI18n.t('Caricamento in corso')+'…';
    try{
     // Paint the pressed controls first, then prepare only the requested
     // lot. Closing the sheet or changing address cancels this attempt.
     await Promise.race([timeout,new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))]);
     update();
     if(s!==session)return;
     if(premium){
      // The world owns this shared request. Cancel only the preview.
      const sector=s.paused?s.sector:await Promise.race([timeout,WorldProps.request(city,page,size,true)]);
      update();
      if(s!==session)return;
      if(!liveSector(sector,s))throw Error('Unavailable');
      s.index=sector.homes.findIndex(item=>item.id===s.home.id);
      const owner=sector.homes[s.index];
      if(!ready(owner,s))throw Error('Unavailable');
      s.sector=sector;
      s.models=sector.group.cityModels;
      sector.group.addEventListener?.('sector-dispose',s.onDispose);
      s.paused=false;
      s.models.preview(owner,houseTier(owner.points),null,false,true);
     }else{
      s.paused=s.models.pausePreview?.(s.sector.homes[s.index])===true;
      if(!s.paused)s.models.preview();
      s.restoring=true;
     }
     // Keep the controls pending through the first actual sector frame.
     // No polling or second drawing loop, even if the GPU is busy.
     const drawn=new Promise(resolve=>{s.offDraw=WorldStream.afterSectorDraw(s.sector,resolve)});
     (WorldStream.refreshSector||WorldStream.relight)(s.sector);
     await Promise.race([timeout,drawn]);
     update();
     if(s!==session)return;
     if(!premium&&!s.paused)release(s);
     s.restoring=false;
     s.enabled=premium;detail.textContent=note;
    }catch(error){
     if(s!==session)return;
     release(s);
     detail.textContent=error===cancelled?note:retry[locale]||retry.en;
    }finally{
     clearTimeout(timer);
     s.cancel=null;
     actions.removeAttribute('aria-busy');
     for(const child of actions.children)child.disabled=false;
     paint();
     if(s===session)update();
    }
   };
  }
  paint();profile.prepend(node);
 }
 const observer=new MutationObserver(update);
 observer.observe(document.getElementById('details'),{childList:true,subtree:true,characterData:true});
 observer.observe(card,{attributes:true,attributeFilter:['style']});
 window.addEventListener('world-view',update);
 update();
})();

 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});
 else ready();
})();
