// Mobile journeys use the existing map, single WebGL context and modal stack.
(()=>{
 'use strict';
 const words={
 postcard:'Cartolina|Postcard|Postal|Carte postale|Cartão postal|Postkarte|بطاقة بريدية|ポストカード|明信片|Kartu pos',
 position:'Posizione in città|City rank|Puesto local|Rang local|Posição na cidade|Stadtplatz|ترتيب المدينة|市内順位|城市排名|Peringkat kota',
 country:'Paese|Country|País|Pays|País|Land|دولة|国|国家|Negara',
 single:'Città|City|Ciudad|Ville|Cidade|Stadt|مدينة|都市|城市|Kota',
 floor:'piano|floor|planta|étage|andar|Etage|طابق|階|层|lantai',
 forget:'Cancella timbri, foto, progressi e case seguite|Clear stamps, photos, progress and followed homes|Borrar sellos, fotos, progreso y casas seguidas|Effacer tampons, photos, progrès et maisons suivies|Apagar carimbos, fotos, progresso e casas seguidas|Stempel, Fotos, Fortschritt und gefolgte Häuser löschen|مسح الأختام والصور والتقدم والمنازل المتابَعة|スタンプ、写真、進捗、フォローを消去|清除印章、照片、进度及关注|Hapus stempel, foto, progres dan rumah diikuti',
 saved:'Ultima visita|Last visit|Última visita|Dernière visite|Última visita|Letzter Besuch|آخر زيارة|前回の訪問|上次访问|Kunjungan terakhir',

 passport:'Passaporto|Passport|Pasaporte|Passeport|Passaporte|Reisepass|جواز السفر|パスポート|护照|Paspor',
 tour:'Il giro della città|City tour|Tour por la ciudad|Tour de la ville|Tour da cidade|Stadttour|جولة في المدينة|街のツアー|城市之旅|Tur kota',
 start:'Inizia il tour|Start tour|Iniciar tour|Démarrer la visite|Iniciar tour|Tour starten|ابدأ الجولة|ツアー開始|开始游览|Mulai tur',
 skip:'Salta|Skip|Saltar|Passer|Pular|Überspringen|تخطَّ|スキップ|跳过|Lewati',
 yours:'E se questa fosse casa tua?|What if you lived here?|¿Y si fuera tu casa?|Et si c’était chez toi ?|E se esta casa fosse sua?|Dein Zuhause?|ماذا لو كان هذا بيتك؟|ここに住んでみませんか？|如果这是你的家呢？|Bagaimana jika ini rumahmu?',
 join:'Come partecipare|How to join|Cómo participar|Participer|Como participar|Mitmachen|كيفية المشاركة|参加方法|如何参与|Cara bergabung',
 city:'Città|Cities|Ciudades|Villes|Cidades|Städte|مدن|都市|城市|Kota',
 countries:'Paesi|Countries|Países|Pays|Países|Länder|دول|国|国家|Negara',
 world:'Mondo|World|Mundo|Monde|Mundo|Welt|العالم|世界|世界|Dunia',
 more:'Mostra ancora|Show more|Ver más|Voir plus|Ver mais|Mehr anzeigen|عرض المزيد|もっと見る|查看更多|Lihat lagi',
 stamps:'Timbri|Stamps|Sellos|Tampons|Carimbos|Stempel|الأختام|スタンプ|印章|Stempel',
 local:'Solo su questo dispositivo|On this device only|Solo en este dispositivo|Sur cet appareil uniquement|Só neste dispositivo|Nur auf diesem Gerät|على هذا الجهاز فقط|この端末のみ|仅在此设备|Hanya di perangkat ini',
 reset:'Cancella timbri|Erase stamps|Borrar sellos|Effacer les tampons|Apagar carimbos|Stempel löschen|مسح الأختام|スタンプを消去|清除印章|Hapus stempel',
 confirm:'Conferma|Confirm|Confirmar|Confirmer|Confirmar|Bestätigen|تأكيد|確認|确认|Konfirmasi',
 haptic:'Vibrazione|Vibration|Vibración|Vibration|Vibração|Vibration|الاهتزاز|振動|振动|Getaran',
 download:'Scarica|Download|Descargar|Télécharger|Baixar|Download|تنزيل|ダウンロード|下载|Unduh',
 share:'Condividi|Share|Compartir|Partager|Compartilhar|Teilen|مشاركة|共有|分享|Bagikan',
 progress:'Evoluzione|Progress|Evolución|Évolution|Evolução|Entwicklung|التطور|成長|成长|Perkembangan',
 before:'Prima|Before|Antes|Avant|Antes|Vorher|قبل|以前|之前|Dulu',
 today:'Adesso|Now|Ahora|Maintenant|Agora|Jetzt|الآن|現在|现在|Kini',
 next:'Prossimo livello|Next level|Próximo nivel|Niveau suivant|Próximo nível|Nächste Stufe|المستوى التالي|次のレベル|下一级|Level berikut',
 history:'Cronologia|History|Historial|Historique|Histórico|Verlauf|السجل|履歴|历史|Riwayat',
 level:'Livello|Level|Nivel|Niveau|Nível|Stufe|المستوى|レベル|等级|Level',
 compare:'Confronta|Compare|Comparar|Comparer|Comparar|Vergleichen|مقارنة|比較|对比|Bandingkan',
 follow:'Segui|Follow|Seguir|Suivre|Seguir|Folgen|تابع|フォロー|关注|Ikuti',
 following:'Case seguite|Followed homes|Casas seguidas|Maisons suivies|Casas seguidas|Gefolgte Häuser|منازل تتابعها|フォロー中の家|关注的房屋|Rumah diikuti',
 unfollow:'Non seguire più|Unfollow|Dejar de seguir|Ne plus suivre|Deixar de seguir|Entfolgen|إلغاء المتابعة|フォロー解除|取消关注|Berhenti ikuti',
 visit:'Visita|Visit|Visitar|Visiter|Visitar|Besuchen|زيارة|訪問|访问|Kunjungi',
 guest:'Libro delle visite|Guest book|Libro de visitas|Livre d’or|Livro de visitas|Gästebuch|سجل الزوار|ゲストブック|访客簿|Buku tamu',
 like:'Lascia un cuore|Leave a heart|Dejar un corazón|Envoyer un cœur|Deixar coração|Herz senden|أرسل قلبًا|ハートを送る|送出爱心|Kirim hati',
 unlike:'Ritira il cuore|Remove heart|Quitar corazón|Retirer le cœur|Retirar coração|Herz entfernen|أزل القلب|ハートを取り消す|收回爱心|Tarik hati',
 public:'Solo il simbolo e un numero saranno pubblici. Puoi ritirarli da qui.|Only a symbol and number are public. Remove them here.|Solo símbolo y número públicos. Retíralos aquí.|Seuls le symbole et un numéro seront publics. Retrait ici.|Só símbolo e número públicos. Retire aqui.|Nur Symbol und Nummer sind öffentlich. Hier entfernbar.|يظهر فقط الرمز والرقم للجميع. يمكنك إزالتهما هنا.|記号と番号だけが公開されます。ここで削除できます。|仅公开标志和编号。可在此撤回。|Hanya simbol dan nomor yang terlihat. Hapus di sini.',
 boards:'Classifiche reali|Player rankings|Clasificación real|Classements réels|Ranking real|Spielerranglisten|ترتيب اللاعبين|参加者ランキング|玩家排名|Peringkat pemain',
 week:'Crescita in 7 giorni|7-day growth|Aumento en 7 días|Gain sur 7 jours|Aumento em 7 dias|Zuwachs in 7 Tagen|النمو في ٧ أيام|7日間の成長|7天增长|Pertumbuhan 7 hari',
 verified:'Solo case dei partecipanti|Player homes only|Solo casas de jugadores|Maisons de joueurs uniquement|Só casas dos jogadores|Nur Spielerhäuser|بيوت اللاعبين فقط|参加者の家のみ|仅玩家房屋|Rumah pemain saja',
 empty:'Nessun risultato per ora|No results yet|Sin resultados aún|Aucun résultat|Sem resultados|Noch keine Ergebnisse|لا نتائج بعد|まだ結果はありません|暂无结果|Belum ada hasil',
 retry:'Riprova|Retry|Reintentar|Réessayer|Tentar novamente|Neu laden|أعد المحاولة|再試行|重试|Coba lagi',
 film:'Giro in video|Video tour|Vídeo|Vidéo|Vídeo|Video|فيديو|動画|视频|Video',
 photo:'Prima e dopo|Before and after|Antes y después|Avant et après|Antes e depois|Vorher und nachher|قبل وبعد|ビフォーアフター|前后对比|Dulu dan kini',
 memory:'Conserva lo scatto|Keep snapshot|Guardar foto|Garder la photo|Salvar foto|Bild speichern|احتفظ بالصورة|写真を保存|保存照片|Simpan foto',
 remove:'Elimina|Remove|Eliminar|Supprimer|Remover|Löschen|إزالة|削除|删除|Hapus',
 move:'Trascina per ruotare|Drag to rotate|Arrastra para girar|Glisser pour tourner|Arraste para girar|Zum Drehen ziehen|اسحب للتدوير|ドラッグで回転|拖动旋转|Geser untuk memutar',
 };
 const langs=['it','en','es','fr','pt-BR','de','ar','ja','zh-Hans','id'];
 const lang=()=>window.GameI18n?.locale||'it';
 const t=k=>words[k].split('|')[Math.max(0,langs.indexOf(lang()))];
 const num=n=>n.toLocaleString(lang());
 const day=d=>new Date(d).toLocaleDateString(lang(),{day:'numeric',month:'short',year:'numeric'});
 const $=s=>document.querySelector(s);
 const ui=()=>window.MundoExplore;
 const noMotion=matchMedia('(prefers-reduced-motion: reduce)');
 const el=(tag,c='',s='')=>{const n=document.createElement(tag);n.className=c;n.textContent=s;n.dataset.i18nSkip='true';return n};
 const box=(c,...nodes)=>{const a=el('div',c);a.append(...nodes);return a};
 const btn=(s,f,c='mj-btn')=>{const a=el('button',c,s);a.type='button';a.onclick=f;return a};
 const gold='mj-btn mj-gold',sub='mj-btn mj-sub';
 const muted=s=>el('p','mj-muted',s),head=s=>el('h3','xp-kicker',s);
 const flag=c=>/^[A-Z]{2}$/.test(c)?String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0))):'🌍';
 const key=k=>'mc.journey.'+k;
 function read(k,d){try{return JSON.parse(localStorage.getItem(key(k)))??d}catch{return d}}
 function store(k,data){
  try{if(data===null)localStorage.removeItem(key(k));else localStorage.setItem(key(k),JSON.stringify(data));return true}catch{return false}
 }
 let vibrate=read('vibrate',false);
 function pulse(){if(vibrate&&!noMotion.matches&&navigator.vibrate&&document.visibilityState==='visible')navigator.vibrate(10)}
 function haptics(){
  const control=btn(t('haptic'),()=>{
   vibrate=!vibrate;
   store('vibrate',vibrate);
   document.querySelectorAll('.mj-haptics').forEach(b=>b.setAttribute('aria-pressed',String(vibrate)));
   pulse();
  },'mj-btn mj-haptics');
  control.setAttribute('aria-pressed',String(vibrate));
  return control;
 }
 let cleanup;
 function release(){const fn=cleanup;cleanup=null;fn?.()}
 function page(name,back){
  const area=ui().page(name);
  if(back)area.append(btn('‹ '+back[0],back[1],sub));
  return area;
 }
 const mark=c=>({id:c.id,country:c.countryCode,name:c.name,at:Date.now()});
 const ref=h=>({...mark(currentCity),lot:h.id,user:h.user,points:h.points,real:window.CommunityHomes?.at(currentCity.id,h.id)?.id});
 const code=h=>h.id+'-'+h.lot;
 const showName=h=>'@'+h.user+(h.real?'':' · Demo');
 const follows=()=>read('follows',[]);

 function stamps(){
  const previous=read('passport',null);
  if(Array.isArray(previous))return previous;
  const recent=ui().recent.map(v=>({...v,at:null}));
  store('passport',recent);
  return recent;
 }
 function entered(){
  if(window.OwnerAccess?.testMode()||group?.motionProbe)return;
  const list=stamps(),city=mark(currentCity);
  if(!list.some(x=>x.id===city.id)){
   store('passport',[city,...list]);pulse();
  }

  const listOfHomes=follows(),saved=CityUI.bookmark;
  if(saved?.city===city.id)listOfHomes.push({id:city.id,lot:saved.lot});
  for(const item of listOfHomes)if(item.id===city.id&&homes[item.lot-1]){
   const h=ref(homes[item.lot-1]),prev=remember(h);
   if(prev&&houseTier(prev.points)<houseTier(h.points)){
    const pending=read('pending',{});pending[code(h)]=h.points;store('pending',pending);
   }
  }
 }
 function remember(h){
  const past=read('progress',{}),k=code(h);
  const a=past[k]?.filter?.(p=>p.real===h.real&&p.user===h.user)||[];
  const old=a[0];
  if(!old||old.points!==h.points){
   a.unshift({at:Date.now(),points:h.points,user:h.user,real:h.real});
   delete past[k];past[k]=a.slice(0,20);
   store('progress',Object.fromEntries(Object.entries(past).slice(-60)));
  }
  return old;
 }
 async function go(v,b){
  b.disabled=true;
  try{
   if(!WorldAtlas.byId.has(v.id))await WorldAtlas.loadCountry(v.country);
   const target=WorldAtlas.byId.get(v.id);
   if(!target||target.geoVerified===false)throw Error();
   if(!b.isConnected)return;
   ui().close();$('#v4Panel').hidden=true;
   if(!active||currentCity.id!==v.id)selectCity(v.id,false);
   else if(v.lot&&!v.real&&homes[v.lot-1]?.verifiedHouseId)throw Error();
   if(v.lot){
    if(!active)await enter();
    if(active&&currentCity.id===v.id&&(!v.real||window.CommunityHomes?.at(v.id,v.lot)?.id===v.real))await CityUI.openLot(target,v.lot);
    else throw Error();
   }else if(!active)await enter();
  }catch{if(!b.isConnected){const a=page(v.name);a.append(btn(t('retry'),()=>go(v,a)))}else{b.textContent=t('retry');b.disabled=false}}
 }
 function link(v,s){
  const b=btn('',()=>go(v,b),'mj-link');
  b.append(el('span','mj-flag',flag(v.country)),el('bdi','',s),el('b','','›'));return b;
 }
 function homeLink(v){return link(v,showName(v)+' · '+v.name)}
 function smallMenu(body){
  body.append(box('mj-grid',btn('✦ '+t('passport'),passport,gold),btn('♡ '+t('following'),()=>followPage())));
  if(!active)body.append(btn('▶  '+t('tour'),tourPage,sub));
 }
 function followPage(){
  const a=page(t('following'),[t('passport'),passport]),list=follows();
  a.append(muted(t('local')));
  if(!list.length)a.append(muted(t('empty')+' · '+t('follow')+' ♡'));
  for(const item of list){
   a.append(box('mj-pair',homeLink(item),btn('×',()=>{store('follows',list.filter(x=>code(x)!==code(item)));followPage()},'mj-x')));
   a.lastChild.lastChild.setAttribute('aria-label',t('unfollow')+' @'+item.user);
  }
  a.append(btn('🏆 '+t('boards'),()=>boards('world'),gold));
 }
 function tally(rows){
  const count=new Set(rows.map(v=>v.country)).size,total=WorldAtlas.countries.size;
  return {count,total,pct:(count/total).toLocaleString(lang(),{style:'percent',maximumFractionDigits:2})};
 }
 function passport(){
  const a=page(t('passport'),[ui().tripsLabel(),ui().trips]),rows=stamps(),{count,total,pct}=tally(rows);
  const book=box('mj-book',el('small','','MUNDOCITY   ✧   '+t('passport').toUpperCase()),el('strong','',pct+' · '+t('world')),el('span','',num(rows.length)+' '+t(rows.length===1?'single':'city')+'  ·  '+t('countries')+' '+num(count)+' / '+num(total)));
  const meter=el('progress');meter.value=count;meter.max=total;meter.setAttribute('aria-label',t('countries'));book.append(meter);
  a.append(book,box('mj-grid',btn(t('share'),()=>souvenir(rows),gold),btn('♡ '+t('following'),followPage)));
  const badges=box('mj-badges');
  for(const [n,s] of [[1,'🌱'],[3,'🧭'],[10,'✈'],[25,'🌍'],[total,'🏆']]){
   const b=el('span',count>=n?'mj-earned':'',s+' '+num(n));
   b.title=num(n)+' '+t('countries');badges.append(b);
  }
  a.append(head(t('countries')),badges,head(t('stamps')));
  const grid=box('mj-stamps');let cursor=0;
  const more=btn(t('more'),add);
  function add(){
   for(const v of rows.slice(cursor,cursor+18)){
    const b=btn('',()=>go(v,b),'mj-stamp');
    b.append(el('span','',flag(v.country)),el('strong','',v.name),el('small','',v.at?day(v.at):v.country));grid.append(b);
   }
   cursor+=18;more.hidden=cursor>=rows.length;
  }
  add();a.append(grid,more);
  if(!rows.length&&!active)a.append(btn('▶ '+t('tour'),tourPage,gold));
  if(navigator.vibrate)a.append(haptics());
  a.append(muted(t('local')));
  if(rows.length){
   const reset=btn(t('reset'),()=>{reset.textContent=t('confirm')+' · '+t('reset');reset.onclick=()=>{store('passport',[]);passport()}},sub);
   a.append(reset);
  }
  const forget=btn(t('forget'),()=>{
   forget.textContent=t('confirm')+' · '+t('forget');
   forget.onclick=()=>{
    for(const k of ['shots','progress','follows','awards','pending'])store(k,null);
    store('passport',[]);passport();
   };
  },sub);
  a.append(forget);
 }


 function sheetArt(name,subtitle){
  const c=el('canvas');c.width=900;c.height=1600;
  const g=c.getContext('2d',{alpha:false}),sky=g.createLinearGradient(0,0,180,1580);
  sky.addColorStop(0,'#2c126a');sky.addColorStop(.63,'#7e39d4');sky.addColorStop(.9,'#fe9277');sky.addColorStop(1,'#ffcb49');
  g.fillStyle=sky;g.fillRect(0,0,900,1600);
  for(let i=1;i<=88;i++){
   const x=i*131%890,y=i*117%1370;
   g.fillStyle='#ffedb9';g.fillRect(x,y,4,4);
  }
  g.fillStyle='#ffdb63';g.beginPath();g.arc(678,1330,149,0,Math.PI*2);g.fill();
  for(let j=0;j<2;j++)for(let i=0;i<15;i++){
   const x=i*68-22*j,y=1440+65*j-((i*73+j*41)%202),ink=j?'#27104c':'#5c2892';
   g.fillStyle=ink;g.fillRect(x,y,73,420);g.fillRect(x+12,y-18,48,20);
   if(i%4===0)g.fillRect(x+34,y-63,5,50);
   g.fillStyle='#ffdf8a';
   for(let v=0;v<6;v++)for(let u=0;u<3;u++)if((v*19+u*5+i)%3)g.fillRect(x+10+u*19,y+15+v*28,9,13);
  }
  g.textAlign='center';g.fillStyle='#ffda47';g.font='1000 63px Nunito,sans-serif';g.fillText('MundoCity',450,151);
  g.fillStyle='#fff9ed';g.font='1000 79px Nunito,sans-serif';g.fillText(name,450,277,814);
  g.fillStyle='#ffedab';g.font='850 40px Nunito,sans-serif';g.fillText(subtitle,450,355,804);
  g.fillStyle='#320f6a';g.fillRect(0,1504,900,96);g.fillStyle='#fff';g.fillText('mundo.city',450,1564);
  return c;
 }
 function output(a,blob,name,url){
  if(!a.isConnected)return;
  if(!blob){a.append(muted(t('retry')));return}
  const src=URL.createObjectURL(blob),video=blob.type.startsWith('video');
  cleanup=()=>URL.revokeObjectURL(src);
  const pic=el(video?'video':'img','mj-output');pic.src=src;pic.alt='MundoCity';
  if(video){pic.controls=true;pic.playsInline=true}
  const row=box('mj-grid'),dl=el('a',gold,t('download'));dl.href=src;dl.download=name;row.append(dl);
  try{
   const file=new File([blob],name,{type:blob.type});
   if(navigator.canShare?.({files:[file]}))row.append(btn(t('share'),async()=>{
    try{await navigator.share({title:'MundoCity',files:[file],...(navigator.canShare({files:[file],url})?{url}:{})})}catch(e){if(e.name!=='AbortError')a.append(muted(t('retry')))}
   }));
  }catch{}
  a.append(pic,row);
 }
 // A single, local 9:16 illustration. No second 3D scene, remote avatar or
 // camera readback is needed to share a public house.
 function postcard(h){
  const c=el('canvas');c.width=900;c.height=1600;
  const g=c.getContext('2d',{alpha:false}),idx=houseTier(h.points);
  const sky=g.createLinearGradient(0,0,180,1580);
  for(const [y,color] of [[0,'#301075'],[.32,'#8343de'],[.57,'#ff9b83'],[.74,'#ffdb6e'],[1,'#ff9770']])sky.addColorStop(y,color);
  g.fillStyle=sky;g.fillRect(0,0,900,1600);
  g.textAlign='center';g.textBaseline='middle';
  const print=(s,x,y,px,ink,max=760)=>{
   g.font='1000 '+px+'px Nunito,sans-serif';g.fillStyle=ink;g.fillText(s,x,y,max);
  };
  const disk=(x,y,r,ink)=>{
   g.fillStyle=ink;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  };
  for(let i=1;i<=53;i++){
   const x=(i*173)%900,y=(i*89)%772;
   if(x>60&&x<840&&y<473)continue;
   disk(x,y,1+i%4,'#fff5ceba');
  }
  disk(450,815,360,'#fff2bf2e');disk(450,815,325,'#fff3c03b');
  disk(450,815,296,'#ffea9d');
  const logo=$('.mundocity-brand-logo');
  if(logo?.naturalWidth){
   const w=373;
   g.lineCap='round';g.lineWidth=118;g.strokeStyle='#fff9ed';
   g.beginPath();g.moveTo(278,172);g.lineTo(622,172);g.stroke();
   g.drawImage(logo,(900-w)/2,172-w*logo.naturalHeight/logo.naturalWidth/2,w,w*logo.naturalHeight/logo.naturalWidth);
  }else print('MundoCity',450,176,68,'#ffdf59');
  print(h.name,450,318,90,'#fff9ed');
  print('@'+h.user+(h.real?'':' · Demo'),450,419,50,'#ffedab');
  for(let row=0;row<2;row++)for(let i=0;i<16;i++){
   const x=i*66-row*29,y=1055+row*94-((i*73+row*41+h.lot)%211);
   const ink=row?'#4e2292':'#83449e';
   g.fillStyle=ink;g.fillRect(x,y,69,385);g.fillRect(x+11,y-15,47,19);
   if(i%4===0)g.fillRect(x+34,y-63,5,50);
   g.fillStyle='#ffc777';
   for(let v=0;v<8;v++)for(let u=0;u<3;u++)if((v*19+u*5+i)%3)g.fillRect(x+10+u*18,y+15+v*28,9,13);
  }
  g.fillStyle='#310d72';g.fillRect(0,1150,900,450);
  const img=model(h,idx,.54,el('canvas'),758);
  g.drawImage(img,71,448,758,758);img.width=1;
  print(t('level')+' '+num(idx+1)+'   ·   '+GameI18n.t(HOUSE_TIERS[idx].name),450,1209,42,'#fff3cf');
  print(t('position')+'  #'+num(ui().rankOf(homes[h.lot-1])),450,1291,51,'#ffda56');
  print('★ '+ui().points(h.points),450,1364,41,'#fff9ed');
  print('mundo.city',450,1490,41,'#ffdd72');
  return c;
 }
 function souvenir(rows,h){
  const a=page(h?t('postcard'):t('passport'),h?null:[t('passport'),passport]);
  let c;
  if(h)c=postcard(h);
  else{
   const {count,pct}=tally(rows);
   c=sheetArt(t('passport'),pct+'  /  '+num(count)+' '+t(count===1?'country':'countries')+'  ·  '+num(rows.length)+' '+t(rows.length===1?'single':'city'));
   const g=c.getContext('2d');
   const names=rows.length?rows.slice(0,9):[{country:'',name:t('tour')}];
   names.forEach((v,i)=>{
    const x=names.length===1?450:180+270*(i%3),y=names.length===1?730:543+253*Math.floor(i/3);
    g.save();g.translate(x,y);g.rotate(i%2?.07:-.07);
    g.fillStyle='#fff6df';g.beginPath();g.arc(0,0,118,0,Math.PI*2);g.fill();
    g.setLineDash([6,6]);g.lineWidth=4;g.strokeStyle='#8451b4';g.beginPath();g.arc(0,0,106,0,Math.PI*2);g.stroke();
    g.fillStyle='#462184';g.font='70px sans-serif';g.fillText(flag(v.country),0,1);
    g.font='950 29px Nunito,sans-serif';g.fillText(v.name,0,49,179);g.restore();
   });
  }
  const url=h?ui().linkFor(homes[h.lot-1]):new URL('./',location.href).href;
  c.toBlob(b=>{c.width=1;output(a,b,h?'MundoCity-'+h.id+'-'+h.lot+'.jpg':'MundoCity.jpg',url)},'image/jpeg',.91);
 }
 // Anonymous reads never send a visitor identifier. A ticket only travels on sign / withdraw.
 async function rpc(name,args){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),8000);
  try{
   const r=await fetch('https://hqcsecqbwaxwmaleapse.supabase.co/rest/v1/rpc/mc_'+name,{
    method:'POST',headers:{apikey:'sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI','Content-Type':'application/json'},
    credentials:'omit',referrerPolicy:'no-referrer',signal:stop.signal,body:JSON.stringify(args)});
   if(!r.ok)throw Error();return await r.json();
  }finally{clearTimeout(timer)}
 }
 function ranking(body,list){
  const picker=btn('🏆 '+t('boards'),()=>boards('city'),gold);
  picker.id='mjRanks';list.before(picker);
 }
 async function boards(scope='world'){
  const a=page(t('boards')),tabs=box('mj-tabs');
  const current=window.CityUI.bookmark;
  const saved=current&&window.CommunityHomes?.at(current.city,current.lot)?.id;
  for(const [id,title] of [['city',currentCity.name],['country',flag(currentCity.countryCode)+' '+GameI18n.country(currentCity.countryCode,currentCity.country)],['world',t('world')],['week',t('week')]]){
   const b=btn(title,()=>boards(id));b.setAttribute('aria-pressed',String(scope===id));tabs.append(b);
  }
  const note=muted('…');note.setAttribute('role','status');
  a.append(tabs,muted(t('verified')+' · '+(scope==='week'?t('week'):'↑↓ '+t('week'))),note);
  try{
   const rows=await rpc('standings',{p_house:saved||null,p_city:scope==='city'?currentCity.id:null,p_country:scope==='country'?currentCity.countryCode:null,p_week:scope==='week'});
   if(!a.isConnected)return;
   note.textContent=rows.length?'':t('empty');
   const me=rows.find(x=>x.id===saved);
   if(me){
    const ahead=rows.find(x=>x.position_now===me.position_now-1);
    const gap=ahead?(scope==='week'?ahead.gain-me.gain:ahead.points-me.points)+1:0;
    a.insertBefore(box('mj-banner',el('b','','#'+num(me.position_now)+' / '+num(me.total)+'   @'+me.username),el('span','',ahead?'+'+num(gap)+' ★ → @'+ahead.username:'🏆')),note);
   }
   for(const v of rows){
    const entry={id:v.city_id,lot:v.home_id,country:v.country_code,name:v.city_name,real:v.id,user:v.username};
    const delta=v.position_then-v.position_now;
    const prefix=['🥇','🥈','🥉'][v.position_now-1]||'#'+num(v.position_now);
    const b=link(entry,prefix+'  @'+v.username);
    b.classList.add('mj-score');if(v===me)b.classList.add('mj-me');
    b.append(el('small','',v.city_name+' · '+(scope==='week'?'+'+num(v.gain):num(v.points))+' ★'+(scope!=='week'&&delta?' · '+(delta>0?'↑':'↓')+num(Math.abs(delta)):'')+(scope!=='week'&&v.gain>0?'  +'+num(v.gain):'')));a.append(b);
   }
  }catch{note.replaceChildren(btn(t('retry'),()=>boards(scope)))}
 }
 const icons=['🐼','🐬','🦋','🐙','🐧','🐨','🐳','🐢'];
 async function guest(h){
  const a=page(t('guest'),[showName(h),()=>details(h)]),id='signature.'+h.real;
  const msg=box('mj-muted','…');msg.setAttribute('role','status');a.append(msg);
  async function load(args={}){
   try{
    const r=await rpc('guestbook',{p_house:h.real,...args});
    if(args.p_badge===-1)store(id,null);
    else if(r.mine)store(id,{ticket:args.p_ticket,badge:args.p_badge,stamp:r.mine});
    if(!a.isConnected)return;
    const mine=read(id,null);let pick=mine?.badge??0;
    const grid=box('mj-symbols');
    function select(i){pick=i;[...grid.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))}
    icons.forEach((v,i)=>grid.append(btn(v,()=>select(i))));
    select(pick);
    const submit=btn(mine?.stamp?t('unlike'):'♥ '+t('like'),async()=>{
     const ticket=mine?.ticket||crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),(b,i)=>{
      if(i===6)b=b%16+64;
      if(i===8)b=b%64+128;
      return ([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0');
     }).join('');
     if(!mine&&!store(id,{ticket,badge:pick})){msg.textContent=t('retry');return}
     submit.disabled=true;
     await load({p_ticket:ticket,p_badge:mine?.stamp?-1:pick});
     submit.disabled=false;
    },gold);
    msg.replaceChildren(el('b','mj-heart','♥ '+num(r.total)),muted(t('public')));
    if(!mine?.stamp)msg.append(grid);else msg.append(el('b','',icons[mine.badge]+' #'+mine.stamp));
    msg.append(submit);
    if(mine?.ticket&&!mine.stamp)msg.append(btn(t('unlike'),()=>load({p_ticket:mine.ticket,p_badge:-1}),sub));
    const guests=box('mj-visitors');
    for(const s of r.stamps)guests.append(el('span','',icons[s.badge]+' #'+s.stamp));
    msg.append(guests);
   }catch{msg.replaceChildren(btn(t('retry'),()=>guest(h)))}
  }
  await load();
 }


 // Project the footprint and each storey of the selected tier onto a small canvas.
 // Only redraw for a changed angle or level. No extra WebGL context or frame loop.
 function model(h,i,yaw,c=el('canvas','mj-model'),size=480){
  if(c.width!==size||c.height!==size)c.width=c.height=size;
  const g=c.getContext('2d');g.setTransform(size/480,0,0,size/480,0,0);g.clearRect(0,0,480,480);
  const owner=homes[h.lot-1],paint={...housePaint(owner)},f=HOUSE_TIERS[i].levels;
  if(owner.architecturePaint!=null)paint.wall=owner.architecturePaint;
  if(owner.architectureRoof!=null)paint.roof=owner.architectureRoof;
  const w=[9.6,12.6,15.2][i]||16,d=[10.5,13.8,16.5][i]||22,H=3.15*f;
  const scale=Math.min(14,390/(H*.94+15)),sn=Math.sin(yaw),cs=Math.cos(yaw);
  const proj=([x,z,y])=>[240+(cs*x-sn*z)*scale,227+((sn*x+cs*z)*.41-(y-H/2)*.91)*scale];
  function surface(pts,ink){
   g.beginPath();for(const p of pts)g.lineTo(...proj(p));g.closePath();g.fillStyle=ink;g.fill();
  }
  function shade(n,m){return 'rgb('+[16,8,0].map(b=>Math.min(255,Math.round(((n>>b)&255)*m))).join(',')+')'}
  function block(x,z,base,height,a,b,col,windows=false){
   const outline=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>[x+u/2,z+v/2]);
   const roof=outline.map(p=>[...p,base+height]);
   for(let j=0;j<4;j++){
    const [u,v]=outline[j],[m,n]=outline[(j+1)%4],dx=m-u,dz=n-v;
    if(dx*cs-dz*sn>=0)continue;
    const at=(k,y)=>[u+dx*k,v+dz*k,base+y];
    const rect=(l,r,b,t,color)=>surface([at(l,b),at(r,b),at(r,t),at(l,t)],color);
    rect(0,1,0,height,shade(col,j%2?.77:1));
    if(!windows)continue;
    const cols=Math.floor(Math.hypot(dx,dz)/3);
    for(let k=0;k<f;k++){
     const y=k*3.15;
     rect(0,1,y+2.94,y+3.15,'#fff6df');
     for(let l=0;l<cols;l++){
      const lo=l/cols,door=k===0&&j===2&&l===Math.floor(cols/2);
      rect(lo+.13/cols,lo+.85/cols,y+(door?0:.65),y+2.66,'#403863');
      rect(lo+.18/cols,lo+.85/cols,y+(door?0:.74),y+2.47,door?'#a95334':(k+l)%4?'#87cee0':'#ffce68');
      if(size>480){
       if(door)rect(lo+.69/cols,lo+.77/cols,1,1.26,'#ffe792');
       else{
        rect(lo+.18/cols,lo+.85/cols,y+2.19,y+2.47,'#ffffff55');
        rect(lo+.49/cols,lo+.53/cols,y+.74,y+2.47,'#fff8df');
        rect(lo+.10/cols,lo+.90/cols,y+.58,y+.74,'#fff3ce');
       }
      }
     }
    }
   }
   surface(roof,shade(col,1.14));
  }
  g.fillStyle='#20074332';g.beginPath();g.ellipse(255,239+H*.455*scale,16*scale,6.6*scale,0,0,2*Math.PI);g.fill();
  block(0,0,-1.2,1.2,23,26,houseLawnColor(owner));
  surface([[-1,0,0],[1,0,0],[1,13,0],[-1,13,0]],'#ffe0b0');
  block(0,0,0,H,w,d,paint.wall,true);
  block(0,0,H,.65,w+.7,d+.7,paint.roof);
  if(i<3){
   for(let step=0;step<6;step++)block(0,0,H+.62+.45*step,.48,w-step*1.1,d-.14*d*step,paint.roof);
  }else{
   block(0,0,H+.6,1.3,w*.72,d*.73,0xa9bbc5);block(0,0,H+1.9,1,w*.35,d*.3,paint.roof);
  }
  if(size>480){
   // Foreground planting stays within the illustrated lot.
   for(const [x,z,r] of [[-8,9,1.6],[8,10,1.25],[9,7,1.05]]){
    const [u,v]=proj([x,z,0]);
    g.fillStyle='#19433744';g.beginPath();g.ellipse(u,v,r*scale,.45*r*scale,0,0,2*Math.PI);g.fill();
    g.fillStyle='#65413b';g.fillRect(u-.2*scale,v-2*scale,.4*scale,2*scale);
    for(const [dx,dy,a,color] of [[0,0,1,'#22775e'],[-.14,-.27,.85,'#49ae67'],[-.33,-.60,.45,'#a8dc59']]){
     g.beginPath();g.fillStyle=color;
     g.arc(u+dx*r*scale,v+(dy*r-2.45)*scale,a*r*scale,0,Math.PI*2);g.fill();
    }
   }
  }
  return c;
 }
 function preview(a,h){
  let angle=.53,i=houseTier(h.points),pointer;
  const c=el('canvas','mj-model'),label=el('b'),bar=el('input','mj-level');
  c.setAttribute('role','img');bar.type='range';bar.min=0;bar.max=HOUSE_TIERS.length-1;bar.value=i;bar.setAttribute('aria-label',t('level'));
  const info=muted('');
  function draw(){
   const value=HOUSE_TIERS[i],now=houseTier(h.points);
   label.textContent=t('level')+' '+(i+1)+' · '+GameI18n.t(value.name);
   c.setAttribute('aria-label',label.textContent);
   info.textContent=(i===now?t('today'):i===now+1?t('next'):num(value.min)+' ★')+' · '+num(value.levels)+' '+(value.levels===1?t('floor'):ui().floors())+(value.min>h.points?' · +'+num(value.min-h.points)+' ★':'');
   model(h,i,angle,c);
  }
  let frame=0;
  function refresh(){
   if(frame)return;
   frame=requestAnimationFrame(()=>{frame=0;if(c.isConnected)draw()});
  }
  bar.oninput=()=>{i=Number(bar.value);refresh()};
  c.onpointerdown=e=>{pointer=e.clientX;c.setPointerCapture(e.pointerId)};
  c.onpointermove=e=>{if(pointer==null)return;angle+=(e.clientX-pointer)*.019;pointer=e.clientX;refresh()};
  c.onlostpointercapture=()=>{pointer=null};
  const v=box('mj-stage',label,c,info,bar,muted('↔ '+t('move')));
  a.append(v);draw();
 }
 function collection(h,live){
  const k=code(h),shots=read('shots',{}),prior=shots[k];
  const a=page(t('photo'),[showName(h),()=>details(h)]);
  if(!live){
   ui().aim(true);ui().outline(false);
   try{
    drawCityFrame();
    const src=renderer.domElement,c=el('canvas'),s=Math.min(src.width,src.height);
    c.width=c.height=480;
    c.getContext('2d').drawImage(src,(src.width-s)/2,(src.height-s)/2,s,s,0,0,480,480);
    live={img:c.toDataURL('image/jpeg',.84),at:Date.now(),points:h.points};
   }catch{a.append(muted(t('retry')));return}
   finally{ui().outline(true);ui().aim()}
  }
  const row=box('mj-photos');
  for(const [item,label] of [[prior,t('before')],[live,t('today')]]){
   if(!item)continue;
   const photo=el('img');photo.src=item.img;photo.alt=h.name;
   row.append(box('',el('b','',label),photo,el('small','',day(item.at)+' · '+num(item.points)+' ★')));
  }
  a.append(row,muted(t('local')));
  const save=btn(t('memory'),()=>{
   delete shots[k];shots[k]=live;
   if(store('shots',Object.fromEntries(Object.entries(shots).slice(-8)))){pulse();save.textContent='✓ '+t('memory');save.disabled=true}
   else save.textContent=t('retry');
  },gold);
  a.append(save);
  if(prior)a.append(btn(t('remove')+' · '+t('before'),()=>{delete shots[k];store('shots',shots);collection(h,live)},sub));
 }
 function comparison(h){
  const a=page(t('compare'),[showName(h),()=>details(h)]);
  const saved=CityUI.bookmark;
  const items=follows().filter(x=>code(x)!==code(h));
  if(saved?.city===currentCity.id&&homes[saved.lot-1]&&saved.lot!==h.lot)items.unshift(ref(homes[saved.lot-1]));
  const alt=homes.filter(x=>x.id!==h.lot).sort((a,b)=>Math.abs(a.points-h.points)-Math.abs(b.points-h.points)).slice(0,6);
  for(const v of alt)items.push(ref(v));
  const options=[...new Map(items.map(item=>[code(item),item])).values()];
  const pair=box('mj-grid');a.append(pair);
  function paint(other){
   pair.replaceChildren();
   for(const v of [h,other]){
    const points=v.id===currentCity.id?homes[v.lot-1].points:v.points;
    const i=houseTier(points);
    pair.append(box('mj-stat',el('bdi','',showName(v)),el('small','',v.name),el('strong','',num(points)+' ★'),el('b','',t('level')+' '+(i+1)),el('small','',num(HOUSE_TIERS[i].levels)+' '+(i===0?t('floor'):ui().floors())),muted((v.id!==currentCity.id?t('saved')+' · ':'')+day(v.at))));
   }
  }
  if(options.length)paint(options[0]);
  for(const v of options){
   const b=btn(showName(v)+' · '+v.name,()=>{paint(v);a.scrollTop=0});a.append(b);
  }
 }
 function details(h){
  const a=page(showName(h));
  const toggle=btn('',()=>{
   const list=follows(),yes=list.some(x=>code(x)===code(h));
   if(!store('follows',yes?list.filter(x=>code(x)!==code(h)):[h,...list].slice(0,48))){toggle.textContent=t('retry');return}
   render();pulse();
  });
  function render(){
   const yes=follows().some(x=>code(x)===code(h));
   toggle.textContent=yes?'✓ '+t('unfollow'):'♡ '+t('follow');
   toggle.setAttribute('aria-pressed',String(yes));
  }
  render();
  a.append(box('mj-grid',toggle,btn(t('compare'),()=>comparison(h))));
  if(h.real)a.append(btn('♥ '+t('guest'),()=>guest(h),gold));
  preview(a,h);
  const row=box('mj-grid',btn(t('photo'),()=>collection(h)),btn(t('share'),()=>souvenir([],h)));
  a.append(row);
  if(canFilm())a.append(btn('▶ '+t('film')+' · 4 s',()=>film(h),gold));
  const log=box('mj-log');
  a.append(head(t('history')+' · '+t('progress')),log,btn(t('following'),followPage,sub));
  function paint(items){
   log.replaceChildren();
   for(const v of items.slice(0,10))log.append(box('mj-line',el('span','',day(v.at)),el('b','',t('level')+' '+(houseTier(v.points)+1)),el('b','',num(v.points)+' ★')));
  }
  paint(read('progress',{})[code(h)]||[h]);
  if(h.real)rpc('timeline',{p_house:h.real}).then(items=>{
   if(log.isConnected&&items.length)paint(items.map(v=>({at:v.noted,points:v.points})));
  }).catch(()=>log.append(muted(t('local'))));
  else log.append(muted(t('local')));
 }
 function property(owner,card){
  const h=ref(owner),prev=remember(h);
  const row=box('mj-home',btn(t('progress'),()=>details(h),'mj-btn mj-grow'),
   btn(t('postcard'),()=>{pulse();souvenir([],h)},'mj-btn mj-postcard'));
  card.querySelector('.mc-summary').append(row);
  if(h.real)row.append(btn('♥ '+t('guest'),()=>guest(h)));
  const idx=houseTier(h.points);
  const pending=read('pending',{}),k=code(h);
  const promoted=prev&&houseTier(prev.points)<idx||pending[k]===h.points;
  if(pending[k]!=null){delete pending[k];store('pending',pending)}
  if(promoted||read('awards',{})[k]){
   const awards=read('awards',{});
   if(promoted){awards[code(h)]=idx;store('awards',awards)}
   if(awards[code(h)]===idx){
    const trophy=btn('🏆 '+t('level')+' '+(idx+1)+' · '+t('share'),()=>souvenir([],h),'mj-trophy');
    card.querySelector('.mc-summary').append(trophy);
    if(promoted){pulse();trophy.classList.add('mj-celebrate')}
   }
  }
 }


 let travel=null,starter,stage;
 const canFilm=()=>!!(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream);
 function finishTrip(cancel){
  const u=travel;
  if(!u)return;
  travel=null;clearTimeout(u.limit);u.hud.remove();stage.classList.remove('mj-travel');
  if(u.onend)u.onend(cancel);
 }
 function controls(city,title){
  const button=btn(t('skip'),()=>finishTrip(true));
  const hud=box('mj-flight',el('b','',title),button);
  stage.classList.add('mj-travel');stage.append(hud);
  travel={city,hud,button,limit:setTimeout(()=>finishTrip(true),18000)};
  button.focus({preventScroll:true});return travel;
 }
 function step(now){
  const u=travel;if(!u?.animate)return;
  if(!active||currentCity.id!==u.city){finishTrip(true);return}
  // Start the clip on the first frame the renderer can actually submit.
  if(u.beginRecording){
   try{u.beginRecording();u.beginRecording=null;u.start=now}
   catch{finishTrip(true);page(t('film')).append(muted(t('retry')));return}
  }
  const p=Math.min(1,Math.max(0,(now-u.start)/u.duration));
  u.animate(p*p*(3-2*p));updateCamera();
  if(p>=1)finishTrip(false);
 }
 function film(h){
  if(travel||!active||!canFilm())return;
  ui().close();ui().aim(true);ui().outline(false);
  const u=controls(currentCity.id,'● '+t('film')+' · 4 s');
  const a=azimuth,z=distance,v=elevation,url=ui().linkFor(homes[h.lot-1]);
  const chunks=[];let stream,rec,ok=false;
  u.onend=cancel=>{
   ok=!cancel;
   if(rec?.state==='recording')rec.stop();
   stream?.getTracks().forEach(x=>x.stop());
   ui().outline(true);
   if(active&&currentCity.id===u.city)ui().aim();
  };
  try{
   stream=renderer.domElement.captureStream(24);
   const mime=['video/mp4','video/webm;codecs=vp8','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
   rec=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:2600000});
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   rec.onerror=()=>{if(travel===u){finishTrip(true);page(t('film')).append(muted(t('retry')))}};
   rec.onstop=()=>{
    if(!ok||!active||currentCity.id!==u.city)return;
    const type=chunks[0]?.type||rec.mimeType;
    const a=page(t('film'));
    if(chunks.length)output(a,new Blob(chunks,{type}),'MundoCity.'+(type.includes('mp4')?'mp4':'webm'),url);
    else a.append(muted(t('retry')));
   };
   u.animate=f=>{azimuth=a-.61+1.23*f;distance=z*(1.15+.23*Math.cos(Math.PI*f));elevation=v+.12*(1-f)};
   u.duration=4000;u.beginRecording=()=>rec.start();
   u.animate(0);updateCamera();
  }catch{finishTrip(true);page(t('film')).append(muted(t('retry')))}
 }
 function tourPage(){
  const a=page(t('tour'));
  const hero=box('mj-book mj-intro',el('span','mj-earth','🌍'),el('strong','',t('yours')),el('small','','MUNDOCITY · 3D'));
  a.append(hero,head(t('start')));
  const ids=new Set(),places=[currentCity,...['gn-2643743','gn-1850147','gn-2988507','br-vila-velha','gn-5128581'].map(id=>WorldAtlas.byId.get(id))];
  for(const city of places){
   if(!city||city.geoVerified===false||ids.has(city.id))continue;
   ids.add(city.id);const b=link(mark(city),city.name);b.onclick=()=>begin(city);a.append(b);
  }
  a.append(btn(t('skip'),()=>{ui().close();hideStart()},sub));
 }
 function hideStart(){store('introduced',true);starter.hidden=true}
 async function begin(city){
  ui().close();hideStart();
  if(travel||cityEntryPromise)return;
  const u=controls(city.id,flag(city.countryCode)+' '+city.name);
  try{
   if(active)back();
   selectCity(city.id,false);
   if(!noMotion.matches){
    map.flyTo([city.lat,city.lng],8,{duration:.86});
    await new Promise(resolve=>setTimeout(resolve,910));
   }
   if(u!==travel||currentCity.id!==city.id)return;
   u.button.hidden=true;clearTimeout(u.limit);
   const built=await enter();
   if(travel!==u)return;
   if(!active||!built||currentCity.id!==city.id){finishTrip(true);return}
   const owner=homes.slice(0,40).find(x=>x.points>=100&&x.points<1500&&!x.verifiedHouseId)||homes[0];
   if(!owner){finishTrip(true);return}
   const face=facadeAngle(owner);
   u.limit=setTimeout(()=>finishTrip(true),9000);u.button.hidden=false;u.start=performance.now();u.duration=1900;
   u.animate=f=>{
    azimuth=face+.39+(1-f)*.94;
    distance=64+(1-f)*142;elevation=.66+.29*(1-f);
    target.x=owner.x*f;target.z=owner.z*f;target.y=4;
   };
   u.onend=cancel=>{
    if(!active||currentCity.id!==city.id)return;
    if(cancel){pulse();return}
    showCard(owner);
    const card=$('#card .mc-summary');
    if(!card)return;
    const welcome=box('mj-welcome',el('b','',t('yours')),btn(t('join')+' ›',e=>ShowcaseUI.openRequest(owner,e.currentTarget),gold));
    card.prepend(welcome);pulse();
   };
   if(noMotion.matches){u.animate(1);updateCamera();finishTrip(false)}
  }catch{if(travel===u)finishTrip(true)}
 }
 function init(root){
  stage=root;
  if(navigator.vibrate){
   const setting=haptics();
   $('.hub-drawer-links')?.prepend(setting);
   GameI18n.onChange(()=>{setting.textContent=t('haptic')});
  }
  starter=btn('▶  '+t('tour'),tourPage,'mj-start');
  starter.hidden=!!read('introduced',false);
  stage.querySelector('.hub-launch').append(starter);
  GameI18n.onChange(()=>{starter.textContent='▶  '+t('tour')});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&travel){e.preventDefault();finishTrip(true)}},true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&travel)finishTrip(true)});
  const resize=()=>{
   const v=window.visualViewport;
   const keyboard=!!v&&innerHeight-v.height>130&&v.scale<1.1&&!!document.activeElement?.matches('input,textarea');
   document.body.classList.toggle('mj-keyboard',keyboard);
   if(keyboard)document.body.style.setProperty('--mj-height',v.height+'px');
   else document.body.style.removeProperty('--mj-height');
  };
  document.addEventListener('focusout',()=>requestAnimationFrame(resize));
  window.visualViewport?.addEventListener('resize',resize,{passive:true});
 }
 window.CityJourney={init,smallMenu,entered,property,ranking,boards,release,step,passport,details,ref,pulse,
  miniature:(owner,i)=>model(ref(owner),i,.54,el('canvas','mj-mini'),144),
  get running(){return !!travel},cancel:()=>finishTrip(true)};
})();
