// Mobile journeys use the existing map, single WebGL context and modal stack.
(()=>{
 'use strict';
 const words={
 welcome:'Da dove partiamo?|Where to first?|¿Por dónde empezamos?|On commence où ?|Por onde começamos?|Wohin zuerst?|من أين نبدأ؟|どこから始める？|先去哪儿？|Mulai dari mana?',
 hint:'Tocca una città sulla mappa|Tap a city on the map|Toca una ciudad en el mapa|Touche une ville sur la carte|Toque em uma cidade no mapa|Tippe auf eine Stadt|اضغط على مدينة على الخريطة|地図上の街をタップ|点按地图上的城市|Ketuk kota di peta',
 flight:'Tour in 3D|3D tour|Tour en 3D|Visite 3D|Tour em 3D|3D-Tour|جولة ثلاثية الأبعاد|3Dツアー|3D 导览|Tur 3D',
 pick:'Scegli una città. Voleremo fino a una casa e potrai esplorarla.|Pick a city. We’ll fly to a house you can explore.|Elige una ciudad. Volaremos hasta una casa que podrás explorar.|Choisis une ville. On ira en volant jusqu’à une maison à explorer.|Escolha uma cidade. Vamos voar até uma casa para você explorar.|Wähle eine Stadt. Wir fliegen zu einem Haus, das du erkunden kannst.|اختر مدينة وسنطير إلى منزل يمكنك استكشافه.|街を選ぶと、見学できる家まで飛んでいきます。|选择一座城市，我们会飞到一栋房子前，带你探索。|Pilih kota. Kita akan terbang ke rumah yang bisa kamu jelajahi.',
 daily:'Case del giorno|Homes of the day|Casas del día|Maisons du jour|Casas do dia|Häuser des Tages|منازل اليوم|今日の家|今日房屋|Rumah hari ini',
 dropin:'Tocca una casa per visitarla. Seguila per vedere come cresce.|Tap a home to visit. Follow it to see it grow.|Toca una casa para visitarla. Síguela para ver cómo crece.|Touche une maison pour la visiter. Suis-la pour voir son évolution.|Toque em uma casa para visitá-la. Siga para acompanhar o crescimento.|Tippe auf ein Haus, um es zu besuchen. Folge ihm und sieh, wie es wächst.|اضغط على منزل لزيارته وتابعه لترى كيف ينمو.|家をタップして訪問。フォローすると成長を見られます。|点按房屋来参观，关注它来了解成长动态。|Ketuk rumah untuk berkunjung. Ikuti untuk melihat perkembangannya.',
 nextHome:'Prossima casa|Next home|Siguiente casa|Maison suivante|Próxima casa|Nächstes Haus|المنزل التالي|次の家|下一栋房屋|Rumah berikutnya',
 copy:'Copia link|Copy link|Copiar enlace|Copier le lien|Copiar link|Link kopieren|نسخ الرابط|リンクをコピー|复制链接|Salin tautan',
 resume:'Riprendi|Resume|Continuar|Reprendre|Continuar|Fortsetzen|متابعة|再開|继续|Lanjutkan',
 away:'Mentre eri via|While you were away|Mientras no estabas|En ton absence|Enquanto você estava fora|In deiner Abwesenheit|أثناء غيابك|留守中の変化|离开期间|Selama kamu pergi',
 updates:'Confronto tra visite su questo dispositivo|Compared across visits on this device|Comparación entre visitas en este dispositivo|Comparaison des visites sur cet appareil|Comparação entre visitas neste aparelho|Vergleich der Besuche auf diesem Gerät|مقارنة بين الزيارات على هذا الجهاز|この端末の訪問を比較|比较本设备上的访问|Perbandingan kunjungan di perangkat ini',
 quiet:'Nessuna novità nelle case che segui e nelle città preferite.|No changes in followed homes or favorite cities.|Sin cambios en casas seguidas ni ciudades favoritas.|Aucun changement des maisons suivies ou des villes favorites.|Sem novidades nas casas seguidas e cidades favoritas.|Keine Änderungen bei gefolgten Häusern oder Lieblingsstädten.|لا تغييرات في المنازل المتابعة أو المدن المفضلة.|フォロー中の家やお気に入りの街に変化はありません。|关注的房屋和收藏城市暂无变化。|Belum ada perubahan di rumah yang diikuti atau kota favorit.',
 square:'Piazza centrale|Central square|Plaza central|Place centrale|Praça central|Hauptplatz|الساحة المركزية|中央広場|中心广场|Alun-alun',
 recent:'Ultime ricerche|Recent searches|Búsquedas recientes|Recherches récentes|Pesquisas recentes|Letzte Suchen|عمليات البحث الأخيرة|最近の検索|最近搜索|Pencarian terakhir',
 suggest:'Da esplorare|Explore next|Por explorar|À découvrir|Para explorar|Entdecken|اكتشف|おすすめ|去探索|Jelajahi',
 reveal:'Prova in città|Try in the city|Probar en la ciudad|Essayer en ville|Ver na cidade|In der Stadt ansehen|جرّب في المدينة|街で試す|在城市中试用|Coba di kota',
 trial:'Anteprima 3D · Le modifiche non vengono salvate|3D preview · Changes are temporary|Vista 3D · Cambios temporales|Aperçu 3D · Modifications temporaires|Prévia 3D · Mudanças temporárias|3D-Vorschau · Temporäre Änderungen|معاينة ثلاثية الأبعاد · تغييرات مؤقتة|3Dプレビュー · 変更は保存されません|3D 预览 · 不会保存更改|Pratinjau 3D · Perubahan sementara',
 palette:'Colore|Color|Color|Couleur|Cor|Farbe|لون|色|颜色|Warna',
 garden:'Giardino|Garden|Jardín|Jardin|Jardim|Garten|حديقة|庭|花园|Taman',
 sunset:'Tramonto|Sunset|Atardecer|Crépuscule|Pôr do sol|Abendrot|الغروب|夕暮れ|日落|Senja',
 lagoon:'Laguna|Lagoon|Laguna|Lagon|Lagoa|Lagune|البحيرة|水辺|潟湖|Laguna',
 party:'Festa|Party|Fiesta|Fête|Festa|Fest|احتفال|お祝い|庆祝|Pesta',
 postcard:'Cartolina|Postcard|Postal|Carte postale|Cartão postal|Postkarte|بطاقة بريدية|ポストカード|明信片|Kartu pos',
 postcardChanged:'La casa è cambiata o non è più disponibile. Scegli una casa per creare una nuova cartolina.|The home has changed or is no longer available. Choose a home to make a new postcard.|La casa ha cambiado o ya no está disponible. Elige una casa para crear otra postal.|La maison a changé ou n’est plus disponible. Choisis une maison pour créer une nouvelle carte postale.|A casa mudou ou não está mais disponível. Escolha uma casa para criar outro cartão postal.|Das Haus hat sich geändert oder ist nicht mehr verfügbar. Wähle ein Haus für eine neue Postkarte.|تغيّر المنزل أو لم يعد متاحًا. اختر منزلًا لإنشاء بطاقة بريدية جديدة.|家が変更されたか、表示できなくなりました。新しいポストカードを作るには家を選んでください。|房屋已变更或不再可用。请选择一栋房屋制作新明信片。|Rumah telah berubah atau tidak lagi tersedia. Pilih rumah untuk membuat kartu pos baru.',
 position:'Posizione in città|City rank|Puesto local|Rang local|Posição na cidade|Stadtplatz|ترتيب المدينة|市内順位|城市排名|Peringkat kota',
 address:'Casa|Home|Casa|Maison|Casa|Haus|المنزل|家|房屋|Rumah',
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
 function illustrated(id,label,action,style){
  const b=btn(label,action,style),ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
  use.setAttribute('href','assets/brand/dock.svg?v=2#'+id);
  svg.setAttribute('aria-hidden','true');svg.setAttribute('class','mc-symbol');
  svg.append(use);b.prepend(svg);
  return b;
 }
 const muted=s=>el('p','mj-muted',s),head=s=>el('h3','xp-kicker',s);
 function flagged(tag,code,label='',cls=''){
  const node=el(tag,cls);
  node.append(WorldAtlas.flag(code));
  if(label)node.append(' '+label);
  return node;
 }
 const key=k=>'mc.journey.'+k;
 let visiting;
 function read(k,d){
  if(visiting?.has(k))return visiting.get(k);
  try{return JSON.parse(localStorage.getItem(key(k)))??d}catch{return d}
 }
 function store(k,data){
  if(visiting){visiting.set(k,data);return true}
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
 function page(name,back,kind){
  const area=ui().page(name,kind);
  if(back)area.append(btn('‹ '+back[0],back[1],sub));
  return area;
 }
 const residentPage=(name,back)=>page(name,back,'resident');
 function forgetProperty(){
  forgetVersion++;
  if(travel?.resident)finishTrip(true);
 }
 const mark=c=>({id:c.id,country:c.countryCode,name:c.name,at:Date.now()});
 const ref=h=>({...mark(currentCity),lot:h.id,user:h.user,points:h.points,real:window.CommunityHomes?.at(currentCity.id,h.id)?.id});
 // The city and civic number belong to the lot. The public home ID
 // follows its occupant when that lot is assigned to another profile.
 const address=h=>h.id+'-'+h.lot;
 const code=h=>h.real?'home:'+h.real:address(h);
 const favorite=h=>{
  const saved=CityUI.bookmark;
  return !!saved&&(h.real?saved.houseId===h.real:!saved.houseId&&saved.city===h.id&&saved.lot===h.lot);
 };
 const showName=h=>'@'+h.user+(h.real?'':' · Demo');
 const follows=()=>read('follows',[]);
 const matches=(a,b)=>a.real===b.real&&a.user===b.user;
 const lastView=()=>{
  const v=read('view',null);
  return v?.id&&Array.isArray(v.pos)&&v.pos.length===6&&v.pos.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6)?v:null;
 };
 let resume,forgetVersion=0;
 function saveView(){
  if(!active||!camera||travel||group?.motionProbe||window.OwnerAccess?.testMode())return;
  store('view',{...mark(currentCity),pos:[target.x,target.y,target.z,distance,azimuth,elevation]});
  updateResume();
 }
 function resumeButton(v){
  const b=btn('↻  '+t('resume')+' · '+GameI18n.city(v),async()=>{
   if(b.disabled)return;
   await go(v,b);b.disabled=false;
   if(active&&currentCity.id===v.id)ui().restore(v.pos);
  },gold);
  return b;
 }
 function updateResume(){
  if(!stage)return;
  resume?.remove();
  const v=lastView();
  if(v){
   starter.hidden=true;
   resume=resumeButton(v);resume.className='mj-start mj-resume';resume.dataset.city=v.id;
   resume.classList.toggle('mj-here',v.id===currentCity.id);
   stage.querySelector('.hub-launch').append(resume);
  }else starter.hidden=!!read('introduced',false);
  starter.parentElement.classList.toggle('mj-first',!starter.hidden);
  stage.querySelector('.xp-places').classList.toggle('mj-new',!!read('unread',0));
 }
 // Only keep the destination of a successful search. Never persist free text.
 function recentSearches(){
  const rows=read('search',[]);
  if(!Array.isArray(rows))return [];
  const paired=!!window.CommunityHomes?.paired;
  return rows.filter(v=>v&&(v.type!=='person'||paired===!!v.houseId));
 }
 async function chosen(type,item,followHome){
  let row=type==='person'?{type,user:item.user,cityName:item.cityName,cityId:item.cityId,countryCode:item.countryCode,residentId:item.residentId}
   :type==='city'?{type,id:item.id,name:item.name,countryCode:item.countryCode,region:item.region}:{type,code:item.code,name:item.name};
  if(type==='person'&&window.CommunityHomes?.paired){
   // Remember the public link, not an address that can be reassigned.
   // Recheck the house even if the visible suggestion was already open.
   if(!item.houseId||!followHome)return;
   const ref=await followHome(item.houseId);
   if(ref===null)store('search',recentSearches().filter(v=>v.houseId!==item.houseId));
   if(!ref)return;
   row={type,user:ref.user,houseId:ref.houseId};
  }
  else if(type==='person')await WorldSearch.openResident(row);
  else if(type==='city')await WorldSearch.openCity(row);
  else await WorldSearch.showCountry(row.code);
  const id=v=>v.type+':'+(v.user||v.id||v.code);
  store('search',[row,...recentSearches().filter(v=>id(v)!==id(row)&&(!row.houseId||row.houseId!==v.houseId))].slice(0,5));
  return row;
 }
 function suggestions(results,select,refresh,followHome){
  const recent=recentSearches(),list=recent.slice();
  if(!list.length){
   const seen=new Set();
   function add(v){
    if(!v.id||seen.has(v.id)||v.geoVerified===false)return;
    seen.add(v.id);list.push({type:'city',id:v.id,name:v.name,countryCode:v.countryCode||v.country});
   }
   for(const v of ui().recent.slice(0,4))add(v);
   if(list.length<4)for(const v of WorldAtlas.byId.values()){
    if(!list.some(c=>c.countryCode===v.countryCode))add(v);
    if(list.length===4)break;
   }
  }
  if(!list.length)return false;
  results.replaceChildren(head(t(recent.length?'recent':'suggest')));
  for(const v of list){
   const b=btn('',()=>select(()=>chosen(v.type,v,followHome)),'mj-pick');
   b.append(v.user?el('span','','⌂'):flagged('span',v.countryCode||v.code),
    el('bdi','',v.user?'@'+v.user+(v.houseId?'':' · '+GameI18n.city(v)):v.code?GameI18n.country(v.code,v.name):[GameI18n.city(v),GameI18n.region(v.countryCode,v.region)].filter(Boolean).join(' · ')));
   results.append(b);
  }
  if(recent.length)results.append(btn(t('remove')+' · '+t('recent'),()=>{store('search',null);refresh()},'mj-reset'));
  return true;
 }
 function note(h,kind,before,after){
  if(before==null||before===after)return;
  const item={h,kind,before,after,at:Date.now()};
  store('changes',[item,...read('changes',[])].slice(0,24));
  store('unread',Math.min(24,read('unread',0)+1));
  stage?.querySelector('.xp-places')?.classList.add('mj-new');
 }
 function record(bucket,k,value){
  const all=read(bucket,{}),prev=all[k];
  delete all[k];all[k]=value;
  store(bucket,Object.fromEntries(Object.entries(all).slice(-64)));
  return prev;
 }
 function observeHome(h){
  if(!active||h.id!==currentCity.id||window.OwnerAccess?.testMode())return;
  const rank=ui().rankOf(localHome(h.lot));
  const old=record('ranks',code(h),{...h,rank});
  if(!old||!matches(old,h))return;
  note(h,'points',old.points,h.points);
  note(h,'level',houseTier(old.points)+1,houseTier(h.points)+1);
  note(h,'position',old.rank,rank);
 }
 function observeHearts(h,total,own=false){
  if(!Number.isSafeInteger(total)||total<0)return;
  if(!favorite(h)&&!follows().some(v=>code(h)===code(v)&&matches(v,h)))return;
  const old=record('hearts',h.real,{h,total});
  if(!own)note(h,'hearts',old?.total,total);
 }
 function observeCity(){
  if(!active||!ui().favorite(currentCity.id)||window.OwnerAccess?.testMode())return;
  const v=mark(currentCity),old=record('works',v.id,count);
  if(old!=null)for(const step of PUBLIC_STEPS)if(step.at>old&&step.at<=count)note(v,'works',step.at,step.name);
 }
 function news(){
  const a=page(t('away'),[ui().tripsLabel(),ui().trips]);
  const feed=box('mj-feed');
  a.append(muted(t('updates')),feed);
  const render=()=>{
   store('unread',0);stage.querySelector('.xp-places').classList.remove('mj-new');
   feed.replaceChildren();
   const list=read('changes',[]);
   if(!list.length){feed.append(muted(t('quiet')));return}
   let last,previous,b;
   for(const {h,kind,before,after,at} of list){
    if(!h.lot||last!==code(h)||previous-at>2000){
     b=h.lot?homeLink(h):link(h,GameI18n.city(h));
     if(kind==='works')b.onclick=async event=>{
      await go(h,event.currentTarget);
      if(active&&currentCity.id===h.id){
       const zone=publicZones().find(v=>v.at===before);
       if(zone)ui().square(zone.block);
      }
     };
     feed.append(b);
    }
    last=code(h);previous=at;
    const label=kind==='works'?GameI18n.t(after):(kind==='hearts'?'♥':kind==='points'?'★':t(kind))+' '+num(before)+' → '+num(after);
    const text=b.querySelector('bdi');
    text.append(el('small','',label+(text.childElementCount?'':' · '+day(at))));
   }
   feed.append(btn(t('remove')+' · '+t('history'),()=>{store('changes',null);render()},sub));
  };
  render();
  // Only an explicit visit to the updates page can refresh a saved home's public count.
  const saved=CityUI.bookmark,old=saved?.houseId&&read('ranks',{})['home:'+saved.houseId];
  if(old?.real&&favorite(old))rpc('guestbook',{p_house:old.real}).then(r=>{
   if(feed.isConnected){observeHearts(old,r.total);render()}
  }).catch(()=>{});
 }

 function stamps(){
  const previous=read('passport',null);
  if(Array.isArray(previous))return previous;
  const recent=ui().recent.map(v=>({...v,at:null}));
  store('passport',recent);
  return recent;
 }
 function entered(){
  if(window.OwnerAccess?.testMode()||group?.motionProbe)return;
  // Up to 48 followed homes can change during one visit. Write each local
  // history at most once, even when an entire city has been updated.
  visiting=new Map();
  try{visitSnapshots()}
  finally{
   const pending=visiting;visiting=null;
   for(const [k,v] of pending)store(k,v);
  }
 }
 function visitSnapshots(){
  observeCity();
  const list=stamps(),city=mark(currentCity);
  if(!list.some(x=>x.id===city.id)){
   store('passport',[city,...list]);pulse();
  }

  const listOfHomes=follows(),saved=CityUI.bookmark;
  if(saved&&CityUI.savedLot&&!listOfHomes.some(h=>h.id===city.id&&h.lot===saved.lot&&favorite(h)))
   listOfHomes.push({id:city.id,lot:saved.lot,real:saved.houseId});
  for(const item of listOfHomes)if(item.id===city.id&&localHome(item.lot)){
   const h=ref(localHome(item.lot));
   if(item.real!==h.real||item.user&&!matches(item,h))continue;
   const prev=remember(h);
   observeHome(h);
   if(prev&&houseTier(prev.points)<houseTier(h.points)){
    const pending=read('pending',{});pending[code(h)]=h.points;store('pending',pending);
   }
  }
 }
 function remember(h){
  const past=read('progress',{}),k=code(h);
  const prior=past[k]??(h.real?past[address(h)]:null);
  const a=prior?.filter?.(p=>matches(p,h))||[];
  const old=a[0];
  if(!old||old.points!==h.points||!past[k]){
   if(!old||old.points!==h.points)a.unshift({at:Date.now(),points:h.points,user:h.user,real:h.real});
   delete past[k];past[k]=a.slice(0,20);
   store('progress',Object.fromEntries(Object.entries(past).slice(-60)));
  }
  return old;
 }
 async function go(v,b){
  b.disabled=true;
  try{
   if(v.lot&&v.real&&CityUI.followPublic){
    if(!b.isConnected)return;
    ui().close();$('#v4Panel').hidden=true;
    await CityUI.followPublic(v.real);
    return;
   }
   if(v.lot&&!v.real&&window.CommunityHomes?.paired)throw Error();
   if(!WorldAtlas.byId.has(v.id))await WorldAtlas.loadCountry(v.country);
   const target=WorldAtlas.byId.get(v.id);
   if(!target||target.geoVerified===false)throw Error();
   if(!b.isConnected)return;
   ui().close();$('#v4Panel').hidden=true;
   if(!active||currentCity.id!==v.id){
    const visit=selectCity(v.id,false);
    if(currentCity.id!==v.id)await visit;
   }
   if(v.lot){
    if(v.real||!await CityUI.openLot(target,v.lot,null,{demoOnly:true}))throw Error();
   }else if(!active)await enter();
  }catch{if(!b.isConnected){const a=page(GameI18n.city(v));a.append(btn(t('retry'),()=>go(v,a)))}else{b.textContent=t('retry');b.disabled=false}}
 }
 function link(v,s){
  const b=btn('',()=>go(v,b),'mj-link');
  b.append(flagged('span',v.country,'','mj-flag'),el('bdi','',s),el('b','','›'));return b;
 }
 function homeLink(v){return link(v,showName(v)+' · '+GameI18n.city(v))}
 function smallMenu(body){
  const pose=lastView();
  if(pose&&!active)body.append(resumeButton(pose));
  const n=read('unread',0);
  body.append(dailyButton(active?currentCity:destination()));
  body.append(btn('✦  '+t('away')+(n?'  ·  '+num(n):''),news,n?gold:sub));
  if(active)body.append(btn('◎  '+t('square'),()=>{ui().close();ui().square()}));
  body.append(box('mj-grid',illustrated('journal',t('passport'),passport,gold),illustrated('heart',t('following'),followPage)));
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
  window.WeeklyTrial?.book(a);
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
    b.append(flagged('span',v.country),el('strong','',GameI18n.city(v)),el('small','',v.at?day(v.at):v.country));grid.append(b);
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
    forgetVersion++;
    for(const k of ['shots','progress','follows','awards','pending','moments','captured','view','unread',
     'changes','hearts','ranks','works','search'])store(k,null);
    updateResume();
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
 function output(a,blob,name,url,valid){
  if(!a.isConnected)return;
  if(!blob){a.append(muted(t('retry')));return}
  const src=URL.createObjectURL(blob),video=blob.type.startsWith('video');
  const cancel=valid&&cleanup;
  cleanup=()=>{cancel?.();URL.revokeObjectURL(src)};
  const pic=el(video?'video':'img','mj-output');pic.src=src;pic.alt='MundoCity';
  if(video){pic.controls=true;pic.playsInline=true}
  const row=box('mj-grid'),dl=el('a',gold,t('download'));dl.href=src;dl.download=name;row.append(dl);
  if(valid)dl.onclick=dl.onauxclick=dl.oncontextmenu=pic.oncontextmenu=e=>{if(!valid())e.preventDefault()};
  try{
   const file=new File([blob],name,{type:blob.type});
   if(navigator.canShare?.({files:[file]}))row.append(btn(t('share'),async()=>{
    if(valid&&!valid())return;
    try{await navigator.share({title:'MundoCity',files:[file],...(navigator.canShare({files:[file],url})?{url}:{})})}catch(e){if(e.name!=='AbortError'&&(!valid||valid()))a.append(muted(t('retry')))}
   }));
  }catch{}
  if(url){
   const copy=btn(t('copy'),async()=>{
    if(valid&&!valid())return;
    try{await navigator.clipboard.writeText(url);copy.textContent='✓ '+t('copy')}
    catch{
     if(valid&&!valid())return;
     const field=el('input','mj-copy');field.value=url;field.readOnly=true;
     field.setAttribute('aria-label',t('copy'));copy.replaceWith(field);field.focus();field.select();
    }
   });
   row.append(copy);
  }
  a.append(pic,row);
 }
 // A single, local 9:16 illustration. No second 3D scene, remote avatar or
 // camera readback is needed to share a public house.
 function postcard(h,style){
  const lagoon=style==='lagoon',party=style==='party';
  const c=el('canvas');c.width=900;c.height=1600;
  const g=c.getContext('2d',{alpha:false}),idx=houseTier(h.points);
  const sky=g.createLinearGradient(0,0,180,1580);
  sky.addColorStop(0,lagoon?'#083d63':party?'#520f66':'#301075');
  sky.addColorStop(.32,lagoon?'#087e91':party?'#b82f85':'#8343de');
  sky.addColorStop(.6,lagoon?'#64eee0':party?'#ff8b76':'#ff9b83');
  sky.addColorStop(1,'#ffdb6e');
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
  disk(450,815,296,lagoon?'#d7ffec':'#ffea9d');
  if(party)for(let i=0;i<58;i++){
   g.save();g.translate((i%2?70:830)+Math.sin(i*4.4)*57,180+i*16);g.rotate(i*2.7);
   g.fillStyle=['#ffd446','#9bf4e2','#f2dfff'][i%3];g.fillRect(-6,-11,12,22);g.restore();
  }
  const logo=$('.mundocity-brand-logo');
  if(logo?.naturalWidth){
   const w=373;
   g.lineCap='round';g.lineWidth=118;g.strokeStyle='#fff9ed';
   g.beginPath();g.moveTo(278,172);g.lineTo(622,172);g.stroke();
   g.drawImage(logo,(900-w)/2,172-w*logo.naturalHeight/logo.naturalWidth/2,w,w*logo.naturalHeight/logo.naturalWidth);
  }else print('MundoCity',450,176,68,'#ffdf59');
  print(GameI18n.city(h),450,318,90,'#fff9ed');
  print('@'+h.user+(h.real?'':' · Demo'),450,419,50,'#ffedab');
  for(let row=0;row<2;row++)for(let i=0;i<16;i++){
   const x=i*66-row*29,y=1055+row*94-((i*73+row*41+h.lot)%211);
   const ink=lagoon?(row?'#12536a':'#258495'):party?(row?'#711e70':'#b84785'):(row?'#4e2292':'#83449e');
   g.fillStyle=ink;g.fillRect(x,y,69,385);g.fillRect(x+11,y-15,47,19);
   if(i%4===0)g.fillRect(x+34,y-63,5,50);
   g.fillStyle='#ffc777';
   for(let v=0;v<8;v++)for(let u=0;u<3;u++)if((v*19+u*5+i)%3)g.fillRect(x+10+u*18,y+15+v*28,9,13);
  }
  g.fillStyle=lagoon?'#062f4d':party?'#45114f':'#310d72';g.fillRect(0,1150,900,450);
  const img=model(h,idx,.54,el('canvas'),758);
  g.drawImage(img,71,448,758,758);img.width=1;
  print(t('level')+' '+num(idx+1)+'   ·   '+GameI18n.t(HOUSE_TIERS[idx].name),450,1209,42,'#fff3cf');
  // A local sector cannot establish city-wide rank.
  const label=h.real||count>homes.length?t('address')+'  #'+num(h.lot):
   t('position')+'  #'+num(ui().rankOf(localHome(h.lot)));
  print(label,450,1291,51,'#ffda56');
  print('★ '+ui().points(h.points),450,1364,41,'#fff9ed');
  print('mundo.city',450,1490,41,'#ffdd72');
  return c;
 }
 // A sector completing in the background may replace an identical public
 // row. Compare its visible values and permanent ID, not object identity.
 function postcardRevision(h){
  if(currentCity.id!==h.id)return;
  const owner=localHome(h.lot),record=window.CommunityHomes?.at(h.id,h.lot);
  if(!owner||owner.id!==h.lot||owner.cityId!==h.id||owner.user!==h.user||owner.points!==h.points||
     owner.verifiedHouseId&&owner.verifiedHouseId!==h.real||record?.id!==h.real||
     window.CommunityHomes?.paired&&!record||
     record&&(record.username!==h.user||record.city_id!==h.id||record.home_id!==h.lot))return;
  return JSON.stringify([forgetVersion,lang(),record?.id,record?.points,record?.shape,record?.appearance,
   window.HouseShowcase?.styleFor(owner)]);
 }
 function preparePostcard(h,style){
  const a=page(t('postcard')),styles=box('mj-styles');
  const revision=postcardRevision(h);
  let cancelled=false,frame,timer,canvas;
  function dispose(){
   cancelled=true;
   cancelAnimationFrame(frame);clearTimeout(timer);
   if(canvas)canvas.width=1;
   window.removeEventListener('world-view',valid);
  }
  function valid(){
   if(cancelled||!a.isConnected||!ui().reading)return false;
   if(revision&&postcardRevision(h)===revision)return true;
   release();
   a.removeAttribute('aria-busy');
   a.removeAttribute('data-postcard');
   a.replaceChildren(muted(t('postcardChanged')));
   return false;
  }
  cleanup=dispose;
  if(!valid())return;
  window.addEventListener('world-view',valid);
  for(const option of ['sunset','lagoon','party']){
   const b=btn(t(option),()=>{if(style!==option&&valid())preparePostcard(h,option)});
   b.setAttribute('aria-pressed',String(style===option));styles.append(b);
  }
  a.append(styles);
  // Reserve the same space before encoding and after a style change.
  a.setAttribute('data-postcard',style);
  a.setAttribute('aria-busy','true');
  // Give the dialog, close button and style choices a paint before the
  // 900 × 1600 illustration. Encoders cannot be cancelled once submitted.
  frame=requestAnimationFrame(()=>{timer=setTimeout(()=>{
   if(!valid())return;
   try{
    canvas=postcard(h,style);
    canvas.toBlob(blob=>{
     canvas.width=1;canvas=null;
     if(!valid())return;
     a.removeAttribute('aria-busy');
     if(!blob)a.removeAttribute('data-postcard');
     output(a,blob,'MundoCity-'+h.id+'-'+h.lot+'.jpg',ui().linkFor(localHome(h.lot)),valid);
    },'image/jpeg',.91);
   }catch{
    if(canvas)canvas.width=1;
    if(valid()){
     a.removeAttribute('aria-busy');a.removeAttribute('data-postcard');
     a.append(muted(t('retry')));
    }
   }
  },0)});
 }
 async function souvenir(rows,h,style='sunset'){
  if(h)return preparePostcard(h,style);
  const a=page(t('passport'),[t('passport'),passport]);
  let c;
  {
   const {count,pct}=tally(rows);
   c=sheetArt(t('passport'),pct+'  /  '+num(count)+' '+t(count===1?'country':'countries')+'  ·  '+num(rows.length)+' '+t(rows.length===1?'single':'city'));
   const g=c.getContext('2d');
   const names=rows.length?rows.slice(0,9):[{country:'',name:t('tour')}];
   const flags=await Promise.all(names.map(async v=>{
    const image=WorldAtlas.flag(v.country);
    if(!image.decode)return null;
    try{await image.decode();return image}catch{return null}
   }));
   if(!a.isConnected)return;
   names.forEach((v,i)=>{
    const x=names.length===1?450:180+270*(i%3),y=names.length===1?730:543+253*Math.floor(i/3);
    g.save();g.translate(x,y);g.rotate(i%2?.07:-.07);
    g.fillStyle='#fff6df';g.beginPath();g.arc(0,0,118,0,Math.PI*2);g.fill();
    g.setLineDash([6,6]);g.lineWidth=4;g.strokeStyle='#8451b4';g.beginPath();g.arc(0,0,106,0,Math.PI*2);g.stroke();
    g.fillStyle='#462184';
    if(flags[i])g.drawImage(flags[i],-44,-67,88,66);
    else{g.font='64px sans-serif';g.fillText('🌍',0,1);}
    g.font='950 29px Nunito,sans-serif';g.fillText(GameI18n.city(v),0,49,179);g.restore();
   });
  }
  const url=new URL('./',location.href).href;
  c.toBlob(b=>{c.width=1;output(a,b,'MundoCity.jpg',url)},'image/jpeg',.91);
 }
 // Anonymous reads never send a visitor identifier. A ticket only travels on sign / withdraw.
 async function rpc(name,args){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),8000);
  try{
   // The private read-only pilot must never send a house or a visitor
   // ticket to the production backend. Weekly history needs its own ledger.
   if(document.getElementById('mc-foundations')?.dataset.lots==='c23'){
    if(name!=='standings'||args.p_week!==false&&!window.MundoProvaTerritorio)throw Error('Servizio non disponibile nella prova');
    const query=new URLSearchParams({city:args.p_city??'',country:args.p_country??'',home:args.p_house??''});
    if(args.p_week===true)query.set('week','1');
    const response=await fetch('/world/standings?'+query,{credentials:'omit',referrerPolicy:'no-referrer',
     redirect:'error',mode:'same-origin',cache:'no-store',signal:stop.signal});
    if(!response.ok)throw Error('Classifica non disponibile');
    return await response.json();
   }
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
  const saved=window.CityUI.bookmark?.houseId;
  for(const [id,title] of [['city',GameI18n.city(currentCity)],['country',GameI18n.country(currentCity.countryCode,currentCity.country)],['world',t('world')],['week',t('week')]]){
   const b=btn(title,()=>boards(id));
   if(id==='country')b.prepend(WorldAtlas.flag(currentCity.countryCode),' ');
   b.setAttribute('aria-pressed',String(scope===id));tabs.append(b);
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
    const delta=Number.isInteger(v.position_then)?v.position_then-v.position_now:0;
    const prefix=['🥇','🥈','🥉'][v.position_now-1]||'#'+num(v.position_now);
    const b=link(entry,prefix+'  @'+v.username);
    b.classList.add('mj-score');if(v===me)b.classList.add('mj-me');
    b.append(el('small','',GameI18n.city(entry)+' · '+(scope==='week'?'+'+num(v.gain):num(v.points))+' ★'+(scope!=='week'&&delta?' · '+(delta>0?'↑':'↓')+num(Math.abs(delta)):'')+(scope!=='week'&&v.gain>0?'  +'+num(v.gain):'')));a.append(b);
   }
  }catch{note.replaceChildren(btn(t('retry'),()=>boards(scope)))}
 }
 const icons=['🐼','🐬','🦋','🐙','🐧','🐨','🐳','🐢'];
 async function guest(h){
  const a=residentPage(t('guest'),[showName(h),()=>details(h)]),id='signature.'+h.real;
  const msg=box('mj-muted','…');msg.setAttribute('role','status');a.append(msg);
  async function load(args={}){
   try{
    const r=await rpc('guestbook',{p_house:h.real,...args});
    observeHearts(h,r.total,!!args.p_ticket);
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
  const owner=localHome(h.lot),paint={...housePaint(owner)},f=HOUSE_TIERS[i].levels;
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
  const shape=window.HouseShowcase?.styleFor(owner)?.shape||owner.architectureLot;
  const court=shape==='court',urban=shape==='urban';
  block(0,0,-1.2,1.2,23,26,court?0xdbc2a4:urban?0xc0c7ca:houseLawnColor(owner));
  surface([[-1,0,0],[1,0,0],[1,13,0],[-1,13,0]],'#ffe0b0');
  if(court||urban){
   // Keep the resident's footprint in the illustration, including the open courtyard.
   const wings=court?[[0,-6,19,6],[-7,2,5,10],[7,2,5,10]]:[[0,0,20,17]];
   wings.sort(([x,z],[a,b])=>(x-a)*sn+(z-b)*cs);
   for(const [x,z,width,depth] of wings){
    block(x,z,0,H,width,depth,paint.wall,true);
    block(x,z,H,.65,width+.35,depth+.35,paint.roof);
    block(x,z,H+.65,.28,width-.7,depth-.7,paint.roof);
   }
  }else{
  block(0,0,0,H,w,d,paint.wall,true);
  block(0,0,H,.65,w+.7,d+.7,paint.roof);
  if(i<3){
   for(let step=0;step<6;step++)block(0,0,H+.62+.45*step,.48,w-step*1.1,d-.14*d*step,paint.roof);
  }else{
   block(0,0,H+.6,1.3,w*.72,d*.73,0xa9bbc5);block(0,0,H+1.9,1,w*.35,d*.3,paint.roof);
  }
  }
  if(size>480&&!urban){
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
 // Read back a crop once the camera settles. No extra WebGL pass or external upload.
 function milestone(h,card){
  if(!active||!renderer||group.motionProbe||window.OwnerAccess?.testMode())return;
  const k=code(h),level=houseTier(h.points),prev=read('captured',{})[k];
  if(prev&&matches(prev,h)&&prev.level===level)return;
  const until=performance.now()+3600,version=forgetVersion;
  group.arrivalShot=()=>{
   if(ui().flying&&performance.now()<until)return;
   group.arrivalShot=null;
   if(!card.isConnected||!card.getClientRects().length||performance.now()>=until||travel||!active||h.id!==currentCity.id)return;
   try{
    const owner=localHome(h.lot);
    if(!owner||!matches(h,ref(owner)))return;
    const src=renderer.domElement,c=el('canvas');
    const p=new THREE.Vector3(owner.x,(owner._romanHeight||HOUSE_TIERS[level].levels*3)*.48,owner.z).project(camera);
    if(Math.abs(p.x)>.38||Math.abs(p.y)>.65||p.z< -1||p.z>1)return;
    const s=Math.min(src.width,src.height),x=(p.x+1)*src.width/2,y=(1-p.y)*src.height/2;
    c.width=c.height=320;
    c.getContext('2d').drawImage(src,Math.max(0,Math.min(src.width-s,x-s/2)),Math.max(0,Math.min(src.height-s,y-s/2)),s,s,0,0,320,320);
    c.toBlob(blob=>{
     if(!blob||blob.size>100000)return;
     const reader=new FileReader();
     reader.onload=()=>{
      if(version!==forgetVersion)return;
      const all=read('moments',[]),item={...h,level,img:reader.result};
      const keep=all.filter(v=>code(v)!==k||!matches(v,h)||v.level!==level);
      if(store('moments',[item,...keep].slice(0,6)))record('captured',k,{level,user:h.user,real:h.real});
     };
     reader.readAsDataURL(blob);
    },'image/jpeg',.78);
   }catch{}
  };
 }
 async function photoPair(h,prior,live){
  const a=residentPage(t('photo'),[showName(h),()=>collection(h,live)]);
  const c=el('canvas');c.width=720;c.height=1280;
  const g=c.getContext('2d');
  g.fillStyle='#351375';g.fillRect(0,0,720,1280);
  g.textAlign='center';g.fillStyle='#ffdf62';g.font='900 38px Nunito,sans-serif';
  g.fillText('MundoCity   ·   '+GameI18n.city(h),360,65,652);
  g.font='900 30px Nunito,sans-serif';g.fillStyle='#fff7e2';g.fillText(showName(h),360,118,666);
  try{
   for(const [item,label,y] of [[prior,t('before'),148],[live,t('today'),702]]){
    const img=new Image();img.src=item.img;await img.decode();
    if(!a.isConnected)return;
    g.drawImage(img,120,y,480,480);
    g.fillText(label+' · '+day(item.at)+' · '+num(item.points)+' ★',360,y+527,676);
   }
   const url=ui().linkFor(localHome(h.lot));
   c.toBlob(b=>{c.width=1;output(a,b,'MundoCity-'+h.lot+'.jpg',url)},'image/jpeg',.9);
  }catch{a.append(muted(t('retry')))}
 }
 function collection(h,live){
  const k=code(h),shots=read('shots',{}),moments=read('moments',[]);
  const legacy=h.real&&!shots[k]&&Object.keys(shots).find(id=>matches(shots[id],h));
  const shotKey=legacy||k;
  const manual=shots[shotKey]&&(!shots[shotKey].user&&!h.real||matches(shots[shotKey],h))?shots[shotKey]:null;
  const prior=manual||moments.find(v=>code(v)===k&&matches(v,h)&&v.level!==houseTier(h.points));
  const a=residentPage(t('photo'),[showName(h),()=>details(h)]);
  if(!live){
   ui().aim(true);ui().outline(false);
   try{
    drawCityFrame();
    const src=renderer.domElement,c=el('canvas'),s=Math.min(src.width,src.height);
    c.width=c.height=480;
    c.getContext('2d').drawImage(src,(src.width-s)/2,(src.height-s)/2,s,s,0,0,480,480);
    live={...h,img:c.toDataURL('image/jpeg',.84)};
   }catch{a.append(muted(t('retry')));return}
   finally{ui().outline(true);ui().aim()}
  }
  const row=box('mj-photos');
  for(const [item,label] of [[prior,t('before')],[live,t('today')]]){
   if(!item)continue;
   const photo=el('img');photo.src=item.img;photo.alt=GameI18n.city(h);
   row.append(box('',el('b','',label),photo,el('small','',day(item.at)+' · '+num(item.points)+' ★')));
  }
  a.append(row,muted(t('local')));
  const save=btn(t('memory'),()=>{
   delete shots[shotKey];shots[k]=live;
   if(store('shots',Object.fromEntries(Object.entries(shots).slice(-8)))){pulse();save.textContent='✓ '+t('memory');save.disabled=true}
   else save.textContent=t('retry');
  },gold);
  a.append(save);
  if(prior){
   a.append(btn(t('share')+' · '+t('photo'),()=>photoPair(h,prior,live)));
   a.append(btn(t('remove')+' · '+t('before'),()=>{
    if(manual){delete shots[shotKey];store('shots',shots)}
    else store('moments',moments.filter(v=>v!==prior));
    collection(h,live);
   },sub));
  }
 }
 function comparison(h){
  const a=residentPage(t('compare'),[showName(h),()=>details(h)]);
  const saved=CityUI.savedLot;
  const items=follows().filter(x=>code(x)!==code(h));
  if(saved&&localHome(saved)&&saved!==h.lot)items.unshift(ref(localHome(saved)));
  const alt=homes.filter(x=>x.id!==h.lot).sort((a,b)=>Math.abs(a.points-h.points)-Math.abs(b.points-h.points)).slice(0,6);
  for(const v of alt)items.push(ref(v));
  const options=[...new Map(items.map(item=>[code(item),item])).values()];
  const pair=box('mj-grid');a.append(pair);
  function paint(other){
   pair.replaceChildren();
   for(const v of [h,other]){
    const owner=v.id===currentCity.id&&localHome(v.lot);
    const current=owner&&matches(v,ref(owner));
    const points=current?owner.points:v.points;
    const i=houseTier(points);
    pair.append(box('mj-stat',el('bdi','',showName(v)),el('small','',GameI18n.city(v)),el('strong','',num(points)+' ★'),el('b','',t('level')+' '+(i+1)),el('small','',num(HOUSE_TIERS[i].levels)+' '+(i===0?t('floor'):ui().floors())),muted((!current?t('saved')+' · ':'')+day(v.at))));
   }
  }
  if(options.length)paint(options[0]);
  for(const v of options){
   const b=btn(showName(v)+' · '+GameI18n.city(v),()=>{paint(v);a.scrollTop=0});a.append(b);
  }
 }
 function tryHome(h,selected){
  if(travel||!active||currentCity.id!==h.id)return;
  const owner=localHome(h.lot),models=group.cityModels;
  if(!models?.preview||!owner?.architectureModel)return;
  const original=ui().pose(),level=houseTier(h.points);
  let tier=selected,paint=-1,garden=false;
  ui().close();ui().outline(false);
  const trip=controls(h.id,showName(h));
  trip.resident=true;
  const version=forgetVersion;
  clearTimeout(trip.limit);
  const {hud,button}=trip;
  hud.classList.add('mj-trial');
  hud.setAttribute('role','dialog');hud.setAttribute('aria-label',t('trial'));
  button.textContent='×';button.setAttribute('aria-label',GameI18n.t('Chiudi'));
  const status=el('b','mj-trial-title');status.setAttribute('aria-live','polite');
  const tabs=box('mj-grid'),options=box('mj-grid');
  const current=btn(t('today'),()=>{tier=level;paint=-1;garden=false;draw()});
  const next=btn(t('next'),()=>{tier=Math.min(level+1,HOUSE_TIERS.length-1);draw()});
  const color=btn('',()=>{paint=paint>=HOUSE_PAINTS.length-1?-1:paint+1;draw()});
  const yard=btn(t('garden'),()=>{garden=!garden;draw()});
  tabs.append(current,next);options.append(color,yard);
  next.disabled=level===HOUSE_TIERS.length-1;
  if(owner.architectureLot==='garden')yard.disabled=true;
  hud.replaceChildren(box('mj-trial-row',status,button),tabs,options,el('small','',t('trial')));
  const close=()=>{
   models.preview();ui().outline(true);
   if(version===forgetVersion&&active&&currentCity.id===h.id&&group.cityModels===models){
    ui().restore(original);
    if(!document.hidden)details(h);
   }
  };
  trip.onend=close;
  function draw(){
   try{
    const height=models.preview(owner,tier,HOUSE_PAINTS[paint],garden);
    const tilt=height>38?.51:.79,angle=facadeAngle(owner)+.42;
    const size=Math.hypot(owner.right-owner.left,owner.bottom-owner.top);
    const d=Math.max(43,(height+size*.66)*1.31,(size+3)*1.04/camera.aspect);
    const shift=d*Math.min(.23,(hud.offsetHeight+22)/innerHeight*.49);
    ui().restore([(owner.left+owner.right)/2+Math.sin(angle)*shift*Math.sin(tilt),
     height*.48-shift*Math.cos(tilt),(owner.top+owner.bottom)/2+Math.cos(angle)*shift*Math.sin(tilt),d,angle,tilt]);
    status.textContent=t('level')+' '+(tier+1)+' · '+GameI18n.t(HOUSE_TIERS[tier].name);
    current.setAttribute('aria-pressed',String(tier===level&&paint<0&&!garden));
    next.setAttribute('aria-pressed',String(tier===level+1));
    yard.setAttribute('aria-pressed',String(garden||yard.disabled));
    color.textContent=paint<0?t('palette'):GameI18n.t(HOUSE_PAINTS[paint].name);
    const sample=el('span','mj-sample');
    sample.style.backgroundColor='#'+(HOUSE_PAINTS[paint]?.wall??owner.architecturePaint??0xf6d89d).toString(16).padStart(6,'0');
    color.prepend(sample);
   }catch{finishTrip(true);$('.xp-content')?.prepend(muted(t('retry')))}
  }
  draw();
 }
 function followButton(h){
  const toggle=btn('',()=>{
   const list=follows(),yes=list.some(x=>code(x)===code(h));
   if(!store('follows',yes?list.filter(x=>code(x)!==code(h)):[h,...list].slice(0,48))){toggle.textContent=t('retry');return}
   if(!yes){
    observeHome(h);
    milestone(h,$('#card'));
   }
   render();
   const walk=$('#card .mj-walk [aria-pressed]');
   if(walk&&walk!==toggle&&walk.dataset.house===code(h)){
    walk.textContent=toggle.textContent;
    walk.setAttribute('aria-pressed',toggle.getAttribute('aria-pressed'));
   }
   pulse();
  });
  function render(){
   const yes=follows().some(x=>code(x)===code(h));
   toggle.textContent=yes?'✓ '+t('unfollow'):'♡ '+t('follow');
   toggle.setAttribute('aria-pressed',String(yes));
  }
  toggle.dataset.house=code(h);
  render();
  return toggle;
 }
 function details(h){
  const a=residentPage(showName(h));
  a.append(box('mj-grid',followButton(h),btn(t('compare'),()=>comparison(h))));
  if(h.real)a.append(btn('♥ '+t('guest'),()=>guest(h),gold));
  preview(a,h);
  if(group?.cityModels?.preview&&localHome(h.lot)?.architectureModel){
   const trial=btn('3D · '+t('reveal'),()=>tryHome(h,Number(a.querySelector('.mj-level').value)),gold);
   trial.classList.add('mj-try');a.append(trial);
  }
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
   illustrated('postcard',t('postcard'),()=>{pulse();souvenir([],h)},'mj-btn mj-postcard'));
  card.querySelector('.mc-summary').append(row);
  if(h.real)row.append(btn('♥ '+t('guest'),()=>guest(h)));
  const idx=houseTier(h.points);
  const pending=read('pending',{}),k=code(h);
  const promoted=prev&&houseTier(prev.points)<idx||pending[k]===h.points;
  const list=follows(),index=list.findIndex(v=>code(v)===k);
  if(h.real&&index>=0){
   const old=list[index];
   if(old.id!==h.id||old.lot!==h.lot||old.user!==h.user){
    list[index]=h;store('follows',list);
   }
  }
  if(promoted||favorite(h)||index>=0&&matches(list[index],h))milestone(h,card);
  if(pending[k]!=null){delete pending[k];store('pending',pending)}
  if(promoted||read('awards',{})[k]){
   const awards=read('awards',{});
   if(promoted){awards[code(h)]=idx;store('awards',awards)}
   if(awards[code(h)]===idx){
    const trophy=btn('🏆 '+t('level')+' '+(idx+1)+' · '+t('share'),()=>souvenir([],h,'party'),'mj-trophy');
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
 function controls(city,title,code){
  const button=btn(t('skip'),()=>finishTrip(true));
  const hud=box('mj-flight',code?flagged('b',code,title):el('b','',title),button);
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
  u.resident=true;
  const version=forgetVersion;
  const a=azimuth,z=distance,v=elevation,url=ui().linkFor(localHome(h.lot));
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
    if(!ok||version!==forgetVersion||!active||currentCity.id!==u.city)return;
    const type=chunks[0]?.type||rec.mimeType;
    const a=residentPage(t('film'));
    if(chunks.length)output(a,new Blob(chunks,{type}),'MundoCity.'+(type.includes('mp4')?'mp4':'webm'),url);
    else a.append(muted(t('retry')));
   };
   u.animate=f=>{azimuth=a-.61+1.23*f;distance=z*(1.15+.23*Math.cos(Math.PI*f));elevation=v+.12*(1-f)};
   u.duration=4000;u.beginRecording=()=>rec.start();
   u.animate(0);updateCamera();
  }catch{finishTrip(true);page(t('film')).append(muted(t('retry')))}
 }
 // Everyone sees the same itinerary on a given UTC day. No visit counters,
 // background polling, extra storage or additional rendering contexts.
 const today=()=>Math.floor(Date.now()/86400000);
 function destination(){
  const seeds=WorldAtlas.meta.seeds;
  for(let i=0;i<seeds.length;i++){
   const row=seeds[(today()+i)%seeds.length];
   const city=WorldAtlas.byId.get('gn-'+row[1]);
   if(city&&city.geoVerified!==false&&city.pop>=300)return city;
  }
  return currentCity;
 }
 function dailyButton(city,close){
  const b=btn('',async()=>{
   if(b.disabled||travel||cityEntryPromise)return;
   b.disabled=true;
   close?.();ui().close();
   try{
    if(active&&currentCity.id!==city.id){if(window.WorldStream?.enabled)await WorldStream.visit(city.id);else back();}
    if(!active){
     selectCity(city.id,false);
     if(!await enter())return;
    }
    if(active&&city.id===currentCity.id)dailyPage();
   }finally{b.disabled=false}
  },'mj-daily');
  b.append(CityUI.landscape(city,null,true),box('',el('strong','',t('daily')),flagged('bdi',city.countryCode,GameI18n.city(city))),el('b','','›'));
  return b;
 }
 function dailyPage(){
  const city=currentCity,n=homes.length,a=page(t('daily'));
  if(!n){a.append(muted(t('empty')));return}
  const date=today(),levels=new Set(),stops=[],seen=new Set();
  const add=owner=>{
   if(!owner?.user||seen.has(owner.id)||stops.length===3)return;
   seen.add(owner.id);levels.add(houseTier(owner.points));stops.push(ref(owner));
  };
  // Use the already public city roster only when this sheet is requested.
  // Rotate through registered homes before filling spare slots with demos.
  const publicHomes=homes.filter(h=>h.verifiedHouseId);
  for(let i=0;i<Math.min(publicHomes.length,3);i++)add(publicHomes[(date+i)%publicHomes.length]);
  const start=date%n;
  for(let i=0;i<Math.min(n,48)&&stops.length<3;i++){
   const owner=homes[(start+i)%n];
   if(!levels.has(houseTier(owner.points)))add(owner);
  }
  for(let i=0;i<Math.min(n,3)&&stops.length<3;i++)add(homes[(start+i)%n]);
  a.append(box('mj-guide',flagged('b',city.countryCode,GameI18n.city(city)),el('span','',t('dropin'))));
  if(!stops.length)a.append(muted(t('empty')));
  const visit=async index=>{
   const h=stops[index];
   if(!active||currentCity.id!==city.id||!localHome(h.lot)||!matches(h,ref(localHome(h.lot))))return ui().close();
   ui().close();
   if(!await CityUI.openLot(city,h.lot))return;
   const card=$('#card .mc-summary');
   if(!card||!active||currentCity.id!==city.id)return;
   const next=index+1<stops.length;
   const step=btn((index+1)+'/'+stops.length+' · '+t(next?'nextHome':'daily')+' ›',
    ()=>next?visit(index+1):dailyPage(),gold);
   const row=box('mj-home mj-walk',followButton(h),step);
   card.prepend(row);
  };
  stops.forEach((h,i)=>{
   const level=houseTier(h.points),b=btn('',()=>visit(i),'mj-btn mj-stop mj-house-stop');
   const picture=model(h,level,.54,el('canvas'),124);
   picture.setAttribute('aria-hidden','true');
   b.append(picture,box('',el('bdi','',showName(h)),el('small','',t('level')+' '+(level+1)+' · '+num(HOUSE_TIERS[level].levels)+' '+(HOUSE_TIERS[level].levels===1?t('floor'):ui().floors()))),el('b','','›'));
   a.append(b);
  });
  a.append(btn('♡ '+t('following'),followPage,sub));
 }
 function tourPage(){
  const a=page(t('tour'));
  a.append(box('mj-guide',el('b','',t('pick'))),head(t('start')));
  const ids=new Set(),places=[destination(),currentCity,...['gn-2643743','gn-1850147','gn-2988507','br-vila-velha','gn-5128581'].map(id=>WorldAtlas.byId.get(id))];
  for(const city of places){
   if(!city||city.geoVerified===false||ids.has(city.id))continue;
   ids.add(city.id);
   const b=btn('',()=>begin(city),'mj-btn mj-stop');
   b.append(CityUI.landscape(city,null,true),box('',el('bdi','',GameI18n.city(city)),flagged('small',city.countryCode,GameI18n.country(city.countryCode,city.country))),el('b','','›'));
   a.append(b);
  }
  a.append(btn(t('skip'),()=>{ui().close();hideStart()},sub));
 }
 function hideStart(){store('introduced',true);starter.hidden=true;starter.parentElement.classList.remove('mj-first')}
 async function begin(city){
  ui().close();hideStart();
  if(travel||cityEntryPromise)return;
  const u=controls(city.id,GameI18n.city(city),city.countryCode);
  try{
   if(window.WorldStream?.enabled){
    if(!await WorldStream.visit(city.id)){finishTrip(true);return;}
   }else{
    if(active)back();
    selectCity(city.id,false);
   }
   if(!window.WorldStream?.enabled&&!noMotion.matches&&v4.motion){
    map.flyTo([city.lat,city.lng],8,{duration:.86});
    await new Promise(resolve=>setTimeout(resolve,910));
   }
   if(u!==travel||currentCity.id!==city.id)return;
   u.button.hidden=true;clearTimeout(u.limit);
   const built=window.WorldStream?.enabled||await enter();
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
   if(noMotion.matches||!v4.motion){u.animate(1);updateCamera();finishTrip(false)}
  }catch{if(travel===u)finishTrip(true)}
 }
 function init(root){
  stage=root;
  window.addEventListener('pagehide',saveView);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)saveView()});
  if(navigator.vibrate){
   const setting=haptics();
   $('.hub-drawer-links')?.prepend(setting);
   GameI18n.onChange(()=>{setting.textContent=t('haptic')});
  }
  starter=btn('',tourPage,'mj-start mj-tour');
  starter.hidden=!!read('introduced',false);
  const welcome=box('mj-hello',el('strong'),el('span'));
  const greet=()=>{
   starter.textContent='▶  '+t('flight');
   starter.title=t('tour');
   welcome.firstChild.textContent=t('welcome');
   welcome.lastChild.textContent=t('hint');
  };
  stage.querySelector('.hub-launch').append(welcome,starter);
  greet();
  updateResume();
  GameI18n.onChange(updateResume);
  GameI18n.onChange(greet);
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
 async function standing(city,house){
  const rows=await rpc('standings',{p_house:house,p_city:city,p_country:null,p_week:false});
  return rows.find(row=>row.id===house&&row.city_id===city);
 }
 window.CityJourney={standing,init,smallMenu,entered,property,forgetProperty,ranking,boards,release,step,passport,details,ref,pulse,
  saveView,observeCity,observeHome,milestone,suggestions,chosen,dailyButton,
  miniature:(owner,i)=>model(ref(owner),i,.54,el('canvas','mj-mini'),144),
  get running(){return !!travel},cancel:()=>finishTrip(true)};
})();
