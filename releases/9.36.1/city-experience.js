// Public city tools. The scene and its camera are shared with the main view.
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const langs=['it','en','es','fr','pt-BR','de','ar','ja','zh-Hans','id'];
 const words={
  photo:'Foto|Photo|Foto|Photo|Foto|Foto|صورة|写真|照片|Foto',
  shot:'Scatta|Capture|Capturar|Prendre|Capturar|Aufnehmen|التقاط|撮影|拍照|Ambil',
  clean:'Solo foto|Photo only|Solo foto|Photo seule|Só foto|Nur Foto|صورة فقط|写真のみ|仅照片|Foto saja',
  story:'Storia|Story|Historia|Story|Story|Story|قصة|ストーリー|故事|Cerita',
  post:'Cartolina|Postcard|Postal|Carte postale|Cartão postal|Postkarte|بطاقة بريدية|絵はがき|明信片|Kartu pos',
  save:'Scarica|Download|Descargar|Télécharger|Baixar|Herunterladen|تنزيل|ダウンロード|下载|Unduh',
  share:'Condividi|Share|Compartir|Partager|Compartilhar|Teilen|مشاركة|共有|分享|Bagikan',
  close:'Chiudi|Close|Cerrar|Fermer|Fechar|Schließen|إغلاق|閉じる|关闭|Tutup',
  more:'Dettagli|Details|Detalles|Détails|Detalhes|Details|التفاصيل|詳細|详情|Detail',
  less:'Riduci|Collapse|Reducir|Réduire|Reduzir|Zuklappen|تصغير|閉じる|收起|Tutup',
  next:'Prossimo livello|Next level|Próximo nivel|Niveau suivant|Próximo nível|Nächste Stufe|المستوى التالي|次のレベル|下一级|Level berikut',
  floors:'piani|floors|plantas|étages|andares|Etagen|طوابق|階|层|lantai',
  point:'punto|point|punto|point|ponto|Punkt|نقطة|ポイント|积分|poin',
  points:'punti|points|puntos|points|pontos|Punkte|نقاط|ポイント|积分|poin',
  best:'Livello massimo|Max level|Nivel máximo|Niveau maximum|Nível máximo|Höchste Stufe|أعلى مستوى|最高レベル|最高等级|Level tertinggi',
  trips:'Le mie città|My cities|Mis ciudades|Mes villes|Minhas cidades|Meine Städte|مدني|マイ都市|我的城市|Kota saya',
  saved:'Preferite|Favorites|Favoritas|Favoris|Favoritas|Favoriten|المفضلة|お気に入り|收藏|Favorit',
  recent:'Visitate di recente|Recently visited|Visitas recientes|Visites récentes|Visitas recentes|Zuletzt besucht|زيارات حديثة|最近訪れた都市|最近访问|Terakhir dikunjungi',
  discover:'Da scoprire|Discover|Descubre|À découvrir|Descobrir|Entdecken|اكتشف|おすすめ|发现|Jelajahi',
  star:'Aggiungi alle preferite|Add to favorites|Añadir a favoritas|Ajouter aux favoris|Adicionar aos favoritos|Zu Favoriten hinzufügen|أضف إلى المفضلة|お気に入りに追加|添加到收藏|Tambahkan ke favorit',
  remove:'Rimuovi dalle preferite|Remove from favorites|Quitar de favoritas|Retirer des favoris|Remover dos favoritos|Aus Favoriten entfernen|أزل من المفضلة|お気に入りから削除|取消收藏|Hapus dari favorit',
  clear:'Cancella cronologia|Clear history|Borrar historial|Effacer l’historique|Limpar histórico|Verlauf löschen|مسح السجل|履歴を消去|清除记录|Hapus riwayat',
  install:'Installa MundoCity|Install MundoCity|Instalar MundoCity|Installer MundoCity|Instalar MundoCity|MundoCity installieren|تثبيت MundoCity|MundoCity をインストール|安装 MundoCity|Pasang MundoCity',
  ios:'Dal menu del browser o da Condividi scegli “Aggiungi a schermata Home”.|In the browser menu or Share, choose “Add to Home Screen”.|En el menú o en Compartir, elige “Añadir a pantalla de inicio”.|Dans le menu ou Partager, choisissez « Sur l’écran d’accueil ».|No menu ou em Compartilhar, escolha “Adicionar à tela inicial”.|Im Browsermenü oder unter Teilen „Zum Home-Bildschirm“ wählen.|اختر «إضافة إلى الشاشة الرئيسية» من قائمة المتصفح أو المشاركة.|ブラウザのメニューまたは共有から「ホーム画面に追加」を選択します。|从浏览器菜单或分享中选择“添加到主屏幕”。|Di menu browser atau Bagikan, pilih “Tambahkan ke layar utama”.',
  rank:'Classifica|Ranking|Clasificación|Classement|Classificação|Rangliste|الترتيب|ランキング|排名|Peringkat',
  my:'Casa salvata|Saved home|Casa guardada|Maison enregistrée|Casa salva|Gemerktes Haus|المنزل المحفوظ|保存した家|已收藏的房屋|Rumah tersimpan',
  over:'per superare|to overtake|para superar a|pour dépasser|para superar|zum Überholen von|لتجاوز|で追い越す|可超过|untuk melewati',
  first:'Primo posto|First place|Primer lugar|Première place|Primeiro lugar|Erster Platz|المركز الأول|第1位|第一名|Peringkat pertama',
  choose:'Salva una casa per vedere qui la sua posizione.|Save a home to see its rank here.|Guarda una casa para ver su posición aquí.|Enregistrez une maison pour voir son rang ici.|Salve uma casa para ver sua posição aqui.|Merke ein Haus, um hier seinen Rang zu sehen.|احفظ منزلاً لترى ترتيبه هنا.|家を保存するとここで順位を確認できます。|收藏房屋以在此处查看排名。|Simpan rumah untuk melihat peringkatnya di sini.',
  error:'Riprova|Try again|Reintentar|Réessayer|Tentar novamente|Erneut versuchen|حاول مجددًا|再試行|重试|Coba lagi'
 };
 const lang=()=>window.GameI18n?.locale||'it';
 const t=k=>words[k].split('|')[Math.max(0,langs.indexOf(lang()))];
 const num=n=>n.toLocaleString(lang());
 const points=n=>num(n)+' '+t(n===1?'point':'points');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=matchMedia('(max-width: 720px), (max-height: 540px)');
 const el=(tag,cls,label)=>{
  const node=document.createElement(tag);node.className=cls;
  if(label!=null)node.textContent=label;
  return node;
 };
 const button=(label,fn,cls='')=>{
  const b=el('button',cls,label);b.type='button';b.onclick=fn;b.dataset.i18nSkip='true';return b;
 };
 const title=(b,label)=>{b.title=label;b.setAttribute('aria-label',label)};
 let stage,hub,photoButton,album,photoBar,photoOpen=false,feature,flight,outline,installPrompt;
 let onMap,dialog,content,dialogKind;
 const sheet=()=>$('card');
 const panel=()=>$('v4Panel');
 const shown=n=>n&&!n.hidden&&n.style.display!=='none'&&!!n.getClientRects().length;
 const read=(key)=>{
  try{
   const data=JSON.parse(localStorage.getItem('mc.places.'+key));
   return Array.isArray(data)?data.filter(v=>typeof v?.id==='string'&&typeof v.name==='string'&&/^[A-Z]{2}$/.test(v.country)).slice(0,32):[];
  }catch{return []}
 };
 const places={recent:read('recent'),saved:read('saved')};
 function save(key,rows){
  places[key]=rows;
  try{localStorage.setItem('mc.places.'+key,JSON.stringify(rows))}catch{}
 }
 const place=c=>({id:c.id,name:c.name,country:c.countryCode});
 const favorite=id=>places.saved.some(v=>v.id===id);
 function star(city){
  const b=button('',()=>{
   save('saved',favorite(city.id)?places.saved.filter(x=>x.id!==city.id):[city,...places.saved].slice(0,32));
   if(active&&currentCity.id===city.id)window.CityJourney?.observeCity();
   refresh();refreshCityMarkers();
   if(dialog.open&&dialogKind==='trips')trips();
  },'xp-star');
  function refresh(){
   const selected=favorite(city.id);
   b.setAttribute('aria-pressed',String(selected));b.textContent=selected?'★':'☆';
   title(b,(selected?t('remove'):t('star'))+' · '+GameI18n.city(city));
  }
  refresh();return b;
 }
 function show(kind,name){
  window.CityJourney?.release();dialogKind=kind;
  dialog.classList.toggle('xp-climate',kind==='climate');
  const h=el('h2','xp-caption',name);
  h.id='xpTitle';
  const x=button('×',()=>dialog.close(),'xp-close');title(x,t('close'));
  const top=el('div','xp-heading');top.append(h,x);
  content=el('section','xp-content');dialog.replaceChildren(top,content);
  if(!dialog.open)dialog.showModal();
 }
 async function visit(item,b){
  if(b.disabled)return;
  b.disabled=true;
  try{
   if(!WorldAtlas.byId.has(item.id))await WorldAtlas.loadCountry(item.country);
   if(!dialog.open||!b.isConnected)return;
   if(!WorldAtlas.byId.has(item.id))throw Error();
   dialog.close();
   if(window.WorldStream?.enabled)await WorldStream.focus(item.id);
   else{selectCity(item.id,false);await enter();}
  }catch{b.textContent=t('error');b.disabled=false}
 }
 function trips(){
  const scroll=dialogKind==='trips'?content?.scrollTop:0;
  show('trips',t('trips'));
  window.CityJourney?.smallMenu(content);
  const known=new Set([...places.saved,...places.recent].map(v=>v.id));
  const options=[];
  const countries=new Set();
  for(const c of WorldAtlas.byId.values()){
   if(c.geoVerified===false||known.has(c.id)||c.id===currentCity.id||!c.countryCode||c.pop<500||countries.has(c.countryCode))continue;
   countries.add(c.countryCode);options.push(place(c));
   if(options.length===60)break;
  }
  const start=Math.floor(Date.now()/86400000)%Math.max(1,options.length);
  const discover=options.slice(start).concat(options.slice(0,start)).slice(0,5);
  for(const [key,items] of [['saved',places.saved],['recent',places.recent.slice(0,6)],['discover',discover]]){
   if(!items.length)continue;
   content.append(el('h3','xp-kicker',t(key)));
   for(const c of items){
    const row=el('div','xp-row');
    const go=button('',()=>visit(c,go),'xp-go');
    const badge=el('b','xp-flag');badge.append(WorldAtlas.flag(c.country));
    go.append(badge,el('bdi','',GameI18n.city(c)),el('span','','3D ›'));
    row.append(go,star(c));content.append(row);
   }
   if(key==='recent')content.append(button(t('clear'),()=>{save('recent',[]);trips()},'xp-text'));
  }
  if(!matchMedia('(display-mode:standalone)').matches&&!navigator.standalone){
   const install=button(t('install'),async()=>{
    if(installPrompt){
     const request=installPrompt;installPrompt=null;
     await request.prompt();await request.userChoice;
    }else install.replaceWith(el('p','xp-help',t('ios')));
   },'xp-install');
   content.append(install);
  }
  content.scrollTop=scroll||0;
 }
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event});
 window.addEventListener('appinstalled',()=>{installPrompt=null;dialog?.querySelector('.xp-install')?.remove()});
 function entered(){
  if(!stage)return;
  window.CityJourney?.entered();
  const item=place(currentCity);
  if(places.recent[0]?.id!==item.id)save('recent',[item,...places.recent.filter(x=>x.id!==item.id)].slice(0,6));
  update();
  const query=new URLSearchParams(location.search);
  if(!window.WorldStream?.enabled&&!reduced.matches&&v4.motion&&!group.motionProbe&&!window.CityJourney?.running&&
     !window.OwnerAccess?.testMode()&&!['home','lot','vista','test','benchmark'].some(k=>query.has(k))&&distance<=400){
   const dest=pose(),from=pose();
   from[3]*=1.09;from[4]-=.085;from[5]+=.065;
   flight={from,dest,entry:true,start:0,duration:620};
  }
 }
 function cityStar(container){
  if(!stage)return;
  const row=el('div','xp-row xp-city');
  row.append(button('★ '+t('trips'),()=>{hub.closeDialog();trips()},'xp-go'),star(place(currentCity)));
  container.append(row);
 }
 function update(){
  if(!stage)return;
  title(onMap,t('trips'));title(photoButton,t('photo'));
  if(!active){dropFocus();photoOpen=false;stage.classList.remove('xp-photo')}
  if(!stage.classList.contains('mc-clear-view')){photoOpen=false;stage.classList.remove('xp-photo')}
  if(!photoOpen){photoBar.hidden=true;window.WorldStream?.photoMode(false);}
 }

 // One optional outline in the current scene. No second renderer or render target.
 function dropFocus(){
  cancelTowers?.();
  flight=null;feature=null;
  if(outline){
   scene.remove(outline);outline.geometry.dispose();outline.material.dispose();outline=null;
  }
 }
 function highlight(ref,w,d,angle){
  const path=new THREE.Shape(),hole=new THREE.Path();
  const a=w/2+1,b=d/2+1;
  path.moveTo(-a,-b);path.lineTo(-a,b);path.lineTo(a,b);path.lineTo(a,-b);path.closePath();
  const x=a-.6,z=b-.6;
  hole.moveTo(-x,-z);hole.lineTo(x,-z);hole.lineTo(x,z);hole.lineTo(-x,z);hole.closePath();
  path.holes.push(hole);
  const geo=new THREE.ShapeGeometry(path);geo.rotateX(-Math.PI/2);
  const mat=new THREE.MeshBasicMaterial({color:0xffdd24,transparent:true,opacity:.96,depthWrite:false,depthTest:true,toneMapped:false,fog:false,side:THREE.DoubleSide});
  mat.forceSinglePass=true;
  outline=new THREE.Mesh(geo,mat);outline.rotation.y=angle;
  outline.position.set(ref.x,.42,ref.z);outline.renderOrder=1500;scene.add(outline);
  if(window.WorldStream?.enabled){
   const o=WorldDistricts.origin(districtPage,currentCity);
   outline.userData.anchor={city:currentCity,x:o.x+ref.x,z:o.z+ref.z,angle};
   WorldStream.relight();
  }
 }
 function placeOutline(windows,w){
  const a=outline?.userData.anchor;
  if(!a)return;
  const row=windows.get(a.city);
  outline.visible=!!row&&!photoOpen;
  if(!row)return;
  const unit=w.range/row.distance;
  outline.scale.setScalar(unit);
  const f=row.f,x=a.x-row.x,z=a.z-row.z;
  outline.rotation.y=a.angle-(f.turn||0);
  outline.position.set(w.origin.x+(f.turn?x*f.c-z*f.s:x)*unit,.42*unit,
    w.origin.z+(f.turn?x*f.s+z*f.c:z)*unit);
 }
 function aim(photo=false){
  if(!feature||!active)return;
  const {x,z,height,width,angle}=feature;
  const from=[target.x,target.y,target.z,distance,azimuth,elevation];
  const a=angle+.38;
  const bearing=a-(window.WorldStream?.enabled?WorldStream.ref(currentCity).turn||0:0);
  const d=Math.max(43,(height+14)*1.32,(width+8)*1.35/Math.max(.32,camera.aspect));
  const tilt=height>40?.43:.69;
  // Lift the subject clear of the mobile sheet, leaving the full city behind it.
  const shift=photo||!mobile.matches?0:Math.min(.2,125/innerHeight)*d;
  const dest=[x+Math.sin(a)*shift*Math.sin(tilt),height*.48-shift*Math.cos(tilt),z+Math.cos(a)*shift*Math.sin(tilt),
   d+shift*.18,azimuth+Math.atan2(Math.sin(bearing-azimuth),Math.cos(bearing-azimuth)),tilt];
  const far=Math.hypot(x-target.x,z-target.z)>450;
  flight={from,dest,start:performance.now()};
  if(reduced.matches||far||photo)step(Infinity);
 }
 function pose(){return [target.x,target.y,target.z,distance,azimuth,elevation]}
 function restore(p){
  flight=null;
  [target.x,target.y,target.z,distance,azimuth,elevation]=p;
  updateCamera();
 }
 function square(block=0){
  if(!active)return;
  const c=facilityBounds(block);
  const view=block===0?squareArrivalAzimuth(citySquareProfile(currentCity),c)??.68:.29;
  const side=Math.abs(Math.cos(view))*c.width+Math.abs(Math.sin(view))*c.depth;
  const range=Math.max(94,Math.min(405,side*1.1/camera.aspect),c.depth*1.23);
  const dest=[c.x,block===0?0:4,c.z,range,view,block===0?.64:.58];
  if(reduced.matches||!v4.motion||Math.hypot(target.x-c.x,target.z-c.z)>460)restore(dest);
  else{
   dest[4]=azimuth+Math.atan2(Math.sin(view-azimuth),Math.cos(view-azimuth));
   flight={from:pose(),dest,start:performance.now(),duration:540};
  }
 }
 function step(now){
  if(!flight)return;
  if(flight.entry&&!flight.start){
   if(group.motionProbe||window.CityJourney?.running){flight=null;return}
   if(now!==Infinity&&window.CityLoading?.isBusy())return;
   flight.start=performance.now();
  }
  const {from,dest,start,duration=390}=flight;
  const f=1-Math.pow(1-Math.min(1,Math.max(0,now-start)/duration),3);
  const mix=i=>from[i]+(dest[i]-from[i])*f;
  target.x=mix(0);target.y=mix(1);target.z=mix(2);distance=mix(3);azimuth=mix(4);elevation=mix(5);
  updateCamera();
  if(f===1)flight=null;
 }
 // Only draw the two elevations once their row approaches the visible
 // portion of the sheet. No per-frame scroll reads or second WebGL view.
 let cancelTowers;
 function watchTowers(card,pair){
  const selected=feature,{id,cityId,user}=selected.h;
  let observer,frame,timer;
  function cancel(){
   observer?.disconnect();
   if(frame!=null)cancelAnimationFrame(frame);
   clearTimeout(timer);
   if(cancelTowers===cancel)cancelTowers=null;
  }
  function draw(){
   if(cancelTowers!==cancel)return;
   cancel();
   if(selected!==feature||!active||!pair.isConnected||card.style.display!=='block'||card.classList.contains('xp-small'))return;
   // The live sector may have replaced the initial lightweight roster.
   const h=localHome(id);
   if(!h||h.cityId!==cityId||h.id!==id||h.user!==user)return;
   const i=houseTier(h.points);
   if(!HOUSE_TIERS[i+1])return;
   pair.replaceChildren(CityJourney.miniature(h,i),el('b','','›'),CityJourney.miniature(h,i+1));
  }
  cancelTowers=cancel;
  if(window.IntersectionObserver){
   observer=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting||entry.intersectionRatio>0))draw();
   },{root:$('details'),rootMargin:'96px 0px'});
   observer.observe(pair);
  }else{
   // Older phones can present the buttons before drawing the illustrations.
   frame=requestAnimationFrame(()=>{timer=setTimeout(draw,0)});
  }
 }
 function compact(value){
  const card=sheet(),handle=card.querySelector('.xp-toggle');
  if(!handle)return;
  const changed=card.classList.contains('xp-small')!==value;
  card.classList.toggle('xp-small',value);
  if(value){
   cancelTowers?.();
   // Arrow and swipe both hide the profile. Keep the next tap an open action.
   const profile=feature?.kind==='casa'&&card.querySelector('.mc-profile');
   if(profile&&!profile.hidden){
    profile.hidden=true;
    card.querySelector('.mc-actions').firstElementChild.setAttribute('aria-expanded','false');
   }
  }else if(feature?.kind==='casa'&&!cancelTowers){
   const pair=card.querySelector('.xp-towers');
   if(pair&&window.CityJourney&&!pair.querySelector('canvas'))watchTowers(card,pair);
  }
  if(changed&&!value&&!reduced.matches&&card.animate){
   card.animate([{translate:'0 12px',opacity:.91},{translate:'0 0',opacity:1}],{duration:160,easing:'ease-out'});
  }
  handle.setAttribute('aria-expanded',String(!value));
  title(handle,value?t('more'):t('less'));
  handle.textContent=value?'⌃':'⌄';
  if(value){card.scrollTop=0;$('details').scrollTop=0}
 }
 function elevationPreview(h,idx){
  const item=el('section','xp-evolution');
  item.dataset.i18nSkip='true';
  const next=HOUSE_TIERS[idx+1];
  if(!next){item.append(el('strong','','★ '+t('best')));return item}
  const text=el('div','');
  text.append(el('strong','',t('next')),el('p','',GameI18n.t(next.name)+' · '+num(next.levels)+' '+t('floors')),
   el('b','','+ '+points(next.min-h.points)));
  const pair=el('div','xp-towers');
  pair.setAttribute('aria-hidden','true');
  // Reserve the same two square slots and chevron as the final canvases.
  for(const n of [HOUSE_TIERS[idx].levels,next.levels]){
   if(pair.firstChild)pair.append(el('b','','›'));
   const slot=el('span','mj-mini'),tower=el('i','');
   slot.style.cssText='aspect-ratio:1;display:flex;align-items:center;justify-content:center;overflow:hidden';
   tower.style.height=Math.round(58*n/next.levels)+'px';
   slot.append(tower);pair.append(slot);
  }
  item.append(pair,text);return item;
 }
 function forgetProperty(){
  const photoOfHome=photoOpen&&!!feature;
  property(null,null);
  if(photoOfHome)shootMode(false);
  window.CityJourney?.forgetProperty?.();
  if(dialogKind==='resident'||dialogKind==='photo'&&(album?.h||photoOfHome)){
   window.CityJourney?.release();
   releasePhoto();dialog.close();dialog.replaceChildren();dialogKind=null;
   content=null;
  }
 }
 function property(h,kind,selected){
  if(!stage)return;
  const card=sheet();
  card.querySelectorAll('.xp-toggle,.xp-snap').forEach(n=>n.remove());
  card.classList.remove('xp-small','xp-property');
  dropFocus();
  if(!active||!['casa','negozio'].includes(kind))return;
  const home=kind==='casa',ref=home?h:selected;
  if(!ref)return;
  if(!home&&ref.business){
   const label=card.querySelector('#username');
   label.textContent=(window.GameI18n?.t(ref.business)||ref.business)+' · @'+h.user;
   label.title=label.textContent;
  }
  const idx=houseTier(h.points),angle=facadeAngle(ref);
  const area=home?houseFootprint(h,idx):null;
  const offset=area?.offsetZ||0;
  feature={h,kind,angle,x:ref.x+Math.sin(angle)*offset,z:ref.z+Math.cos(angle)*offset,
   width:area?.width||17,height:home?(h._romanHeight||HOUSE_TIERS[idx].levels*3.15+2):(ref._romanBusinessHeight||8)};
  if(Number.isFinite(ref.left)&&Number.isFinite(ref.top)){
   highlight({x:(ref.left+ref.right)/2,z:(ref.top+ref.bottom)/2},ref.right-ref.left-1,ref.bottom-ref.top-1,0);
  }else highlight(feature,feature.width,area?.depth||22,angle);
  const handle=button('',()=>compact(!card.classList.contains('xp-small')),'xp-toggle');
  handle.setAttribute('aria-controls','details');
  const snap=button('',()=>shootMode(true),'xp-snap');title(snap,t('photo'));
  snap.append(cameraIcon());
  card.prepend(handle,snap);card.classList.add('xp-property');
  if(home){
   const actions=card.querySelector('.mc-actions');
   const preview=elevationPreview(h,idx);
   card.querySelector('.mc-profile').after(preview);
   window.CityJourney?.property(h,card);
   const more=actions.firstElementChild;
   // Expand before CityUI reveals the profile and measures the final scroll position.
   more.addEventListener('click',()=>{
    if(more.getAttribute('aria-expanded')==='false'&&card.classList.contains('xp-small'))compact(false);
   },{capture:true});
  }
  compact(mobile.matches);
  if(!window.WorldStream?.enabled)aim();
 }
 function cameraIcon(){
  const span=el('span','xp-lens');
  span.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h4l2-3h6l2 3h4q1 0 1 2v11q0 2-2 2H4q-2 0-2-2V8q0-2 1-2Z"/><circle cx="12" cy="13" r="4.3"/></svg>';
  return span;
 }
 function shootMode(enabled){
  if(!active)return;
  if(enabled){
   cancelTowers?.();
   if(feature)aim(true);
   if(outline)outline.visible=false;
   sheet().style.display='none';panel().hidden=true;hub.searchOpen(false);hub.closeResults();
   hub.setPanorama(true);
  }else{
   hub.setPanorama(false);
   if(feature){sheet().style.display='block';outline.visible=true;compact(mobile.matches);aim()}
  }
  window.WorldStream?.photoMode(enabled);
  photoOpen=enabled;stage.classList.toggle('xp-photo',enabled);photoBar.hidden=!enabled;
  title(photoBar.firstChild,t('close'));photoBar.lastChild.textContent=t('shot');
  if(enabled)photoBar.lastChild.focus({preventScroll:true});
 }
 function rankOf(h){
  return 1+homes.reduce((n,r)=>n+Number(r.points>h.points||r.points===h.points&&r.id<h.id),0);
 }
 function linkFor(h,city=currentCity){
  const url=new URL('./',location.href);
  url.searchParams.set('city',city.id);url.searchParams.set('country',city.countryCode);
  url.searchParams.set('lang',lang());
  if(h){const id=window.CommunityHomes?.at(currentCity.id,h.id)?.id;url.searchParams.set(id?'home':'lot',id||h.id)}
  return url.href;
 }
 function releasePhoto(){
  if(!album)return;
  if(album.url)URL.revokeObjectURL(album.url);
  album.raw.width=album.raw.height=1;album=null;
 }
 function capture(){
  if(!active||cityBuildDepth||!renderer)return;
  releasePhoto();
  // Read in the same task as the draw. Never enable preserveDrawingBuffer.
  const raw=document.createElement('canvas'),source=renderer.domElement;
  // Use the existing framebuffer for one still. Bound peak memory in
  // portrait and landscape, including tablets and low-memory phones.
  const ratio=renderer.getPixelRatio(),size=renderer.getSize(new THREE.Vector2());
  const low=window.WorldLod?.constrained;
  const target=Math.min(low?1.7:2.4,(low?1440:1920)/Math.max(size.x,size.y),
    Math.sqrt((low?1100000:2200000)/Math.max(1,size.x*size.y)));
  const boost=window.WorldStream?.shooting&&!WorldStream.moving&&target>ratio+.05;
  try{
   if(boost)renderer.setPixelRatio(target);
   drawCityFrame();
   const scale=Math.min(1,1920/Math.max(source.width,source.height));
   raw.width=Math.max(1,Math.round(source.width*scale));raw.height=Math.max(1,Math.round(source.height*scale));
   raw.getContext('2d',{alpha:false}).drawImage(source,0,0,raw.width,raw.height);
  }catch{photoBar.lastChild.textContent=t('error');return}
  finally{
   if(boost){renderer.setPixelRatio(ratio);WorldStream.relight();}
  }
  const subject=window.WorldStream?.enabled?WorldStream.caption:currentCity;
  const globalView=!subject;
  const placeName=globalView?'MundoCity':GameI18n.city(window.WorldStream?.caption||currentCity);
  album={raw,h:subject&&subject.id===currentCity?.id&&feature?.kind==='casa'?feature.h:null,version:0};
  show('photo',t('photo')+' · '+placeName);
  const tabs=el('div','xp-formats'),preview=el('img','xp-print');
  preview.alt=placeName;preview.hidden=true;preview.onload=()=>{preview.hidden=false};
  const note=el('p','xp-help');note.setAttribute('role','status');
  const actions=el('div','xp-row');
  const saveLink=el('a','xp-go',t('save'));
  const share=button(t('share'),async()=>{
   if(!album?.file)return;
   try{
    await navigator.share({files:[album.file],title:globalView?'MundoCity':'MundoCity · '+placeName,url:globalView?new URL('./',location.href).href:linkFor(album.h,subject)});
   }catch(e){if(e.name!=='AbortError')note.textContent=t('error')}
  },'xp-gold');
  share.hidden=true;
  actions.append(saveLink,share);
  content.append(tabs,preview,actions,note);
  function paint(mode){
   const item=album,version=++item.version;
   for(const node of tabs.children)node.setAttribute('aria-pressed',String(node.dataset.mode===mode));
   saveLink.removeAttribute('href');share.disabled=true;note.textContent='';
   const photo=mode==='clean',portrait=mode==='story';
   const out=document.createElement('canvas');
   const w=out.width=photo?raw.width:portrait?900:1080;
   const h=out.height=photo?raw.height:portrait?1600:mode==='portrait'?1350:810;
   const ctx=out.getContext('2d',{alpha:false});
   const ratio=Math.max(w/raw.width,h/raw.height);
   const sw=w/ratio,sh=h/ratio;
   ctx.drawImage(raw,(raw.width-sw)/2,(raw.height-sh)/2,sw,sh,0,0,w,h);
   if(!photo){
    const glow=ctx.createLinearGradient(0,h-380,0,h);
    glow.addColorStop(0,'rgba(38,7,83,0)');glow.addColorStop(1,'#200644');
    ctx.fillStyle=glow;ctx.fillRect(0,h-380,w,380);
    ctx.fillStyle='#ffcb23';ctx.fillRect(0,h-16,w,16);
    ctx.font='1000 43px Nunito, sans-serif';ctx.lineWidth=11;ctx.lineJoin='round';ctx.strokeStyle='#461388';
    ctx.strokeText('MundoCity',48,83);ctx.fillText('MundoCity',48,83);
    ctx.font='900 67px Nunito, sans-serif';ctx.fillStyle='#fff9eb';
    if(!globalView)ctx.fillText(placeName,48,h-136,w-96);
    ctx.font='850 35px Nunito, sans-serif';ctx.fillStyle='#ffdf62';
    const label=item.h?'@'+item.h.user+'   ·   #'+num(rankOf(item.h))+'   ·   '+points(item.h.points)+
     (window.CommunityHomes?.at(currentCity.id,item.h.id)?'':' · Demo'):'mundo.city';
    ctx.fillText(label,48,h-66,w-96);
   }
   // The image may leave the site. Keep attribution on the saved copy.
   const credit='© OpenStreetMap contributors · openstreetmap.org/copyright';
   const size=Math.max(9,Math.min(17,Math.round(w/36)));
   ctx.save();ctx.font='600 '+size+'px sans-serif';ctx.textAlign='right';
   ctx.lineWidth=3;ctx.strokeStyle='rgba(20,18,42,.88)';ctx.fillStyle='#fff';
   ctx.strokeText(credit,w-10,h-(photo?10:26),w-20);
   ctx.fillText(credit,w-10,h-(photo?10:26),w-20);ctx.restore();
   out.toBlob(blob=>{
    out.width=out.height=1;
    if(album!==item||version!==item.version)return;
    if(!blob){note.textContent=t('error');return}
    if(item.url)URL.revokeObjectURL(item.url);
    const name='MundoCity-'+(subject?.id||'world')+'-'+mode+'.jpg';
    item.url=URL.createObjectURL(blob);preview.src=item.url;
    saveLink.href=item.url;saveLink.download=name;
    if(window.File&&navigator.canShare){
     item.file=new File([blob],name,{type:blob.type});
     try{share.hidden=!navigator.canShare({files:[item.file]})}catch{share.hidden=true}
     share.disabled=false;
    }
   },'image/jpeg',.92);
  }
  for(const k of ['clean','post','portrait','story']){
   const b=button(k==='portrait'?'4∶5':t(k),()=>paint(k));b.dataset.mode=k;tabs.append(b);
  }
  paint('clean');
 }

 function ranking(body,list){
  if(!stage)return;
  const podium=el('div','xp-podium');
  podium.dataset.i18nSkip='true';
  const ranked=leaderboardEntries(homes,homes.length);
  for(const i of [1,0,2]){
   const h=ranked[i];if(!h)continue;
   const winner=button('',()=>list.children[i].querySelector('button').click(),'xp-winner');
   winner.dataset.position=i;
   const medal=el('span','xp-medal',['🥇','🥈','🥉'][i]);
   medal.setAttribute('aria-hidden','true');
   const label=el('bdi','');
   const name='@'+h.user,split=name.lastIndexOf('_')+1;
   label.append(name.slice(0,split),document.createElement('wbr'),name.slice(split));
   winner.append(medal,label,el('b','xp-plinth',num(i+1)));
   title(winner,'#'+(i+1)+' · @'+h.user+' · '+points(h.points));
   podium.append(winner);
  }
  const personal=el('div','xp-personal');
  personal.dataset.i18nSkip='true';
  const id=window.CityUI.savedLot;
  const i=ranked.findIndex(r=>r.id===id);
  if(i>=0){
   const h=ranked[i],prev=ranked[i-1];
   const go=button(t('my')+' · #'+num(i+1)+' / '+num(ranked.length),()=>{
    panel().hidden=true;CityUI.goSaved();
   },'xp-go');
   const gap=prev?prev.points-h.points+Number(prev.id<h.id):0;
   const badge=i<3?['🥇','🥈','🥉'][i]:i<10?'🏅':'★';
   personal.append(go,el('div','',badge+' @'+h.user+' · '+points(h.points)),
    el('div','xp-gap',prev?'+'+points(gap)+' '+t('over')+' @'+prev.user:t('first')));
   if(list.children[i])list.children[i].classList.add('xp-mine');
   personal.append(button(t('share'),async()=>{
    const url=linkFor(h);
    const message='MundoCity · '+GameI18n.city(currentCity)+' · @'+h.user+' · #'+num(i+1)+' · '+points(h.points)+
     (window.CommunityHomes?.at(currentCity.id,h.id)?'':' · Demo');
    try{
     if(navigator.share){await navigator.share({text:message,url});return}
    }catch(e){if(e.name==='AbortError')return}
    const field=el('textarea','xp-copy');
    field.readOnly=true;field.value=message+'\n'+url;personal.querySelector('textarea')?.remove();
    personal.append(field);field.select();
    try{await navigator.clipboard.writeText(field.value)}catch{}
   },'xp-rank-share'));
  }else if(CityUI.favorite){
   personal.append(button('🏠 '+t('my')+' ›',()=>{panel().hidden=true;CityUI.goSaved()},'xp-go'));
  }else personal.append(el('div','xp-gap',t('choose')));
  list.before(podium,personal);
  window.CityJourney?.ranking(body,list);
 }
 // History gets one transient entry while any overlay is open. Back dismisses
 // the highest visible layer; a normal close also removes the temporary entry.
 let popping=false,ready=false,returnURL;
 function top(){
  if(window.CityJourney?.running)return stage.querySelector('.mj-flight button');
  const modal=[...document.querySelectorAll('dialog[open]')].pop();
  if(modal)return modal;
  if(document.body.classList.contains('hub-drawer-open'))return document.querySelector('.layout>aside');
  if(!document.querySelector('.hub-results')?.hidden&&shown(document.querySelector('.hub-results')))return document.querySelector('.hub-results');
  if(stage.classList.contains('mc-clear-view'))return photoBar;
  if(!panel().hidden)return panel();
  if(sheet().style.display==='block')return sheet();
  if(stage.classList.contains('mc-expanded'))return stage.querySelector('.mc-tools-toggle');
  if(stage.querySelector('.mc-search-open'))return stage.querySelector('.mc-find');
  return null;
 }
 function closeLayer(n){
  if(!n)return;
  if(n.closest('.mj-flight'))CityJourney.cancel();
  else if(n===sheet())$('close').click();
  else if(n===panel())$('v4Close').click();
  else if(n===photoBar){if(photoOpen)shootMode(false);else hub.setPanorama(false)}
  else if(n.matches('aside'))hub.closeDrawer();
  else if(n.matches('.hub-results'))hub.closeResults();
  else if(n.matches('dialog')){
   const close=n.querySelector('.hub-close,.showcase-close,.xp-close');
   if(close)close.click();else n.close();
  }
  else n.click();
 }
 function track(){
  if(!ready||popping)return;
  const opened=sheet().style.display==='block';
  stage.classList.toggle('xp-card-open',opened);
  if(!opened&&!photoOpen&&feature)dropFocus();
  const layer=top();
  try{
   if(layer&&!history.state?.mcLayer)history.pushState({...history.state,mcLayer:1},'');
   else if(!layer&&history.state?.mcLayer){
    // Retain a language or navigation change made inside the sheet.
    returnURL=location.href;
    popping=true;history.back();
   }
  }catch{popping=false}
 }
 function gestures(){
  let drag;
  const reset=()=>{
   if(drag?.moved)drag.node.style.removeProperty('translate');
   drag=null;
  };
  const surface='#card,#v4Panel,dialog[open],.layout>aside,.hub-results';
  document.addEventListener('touchstart',e=>{
   reset();
   const node=e.target.closest?.(surface);
   if(!node||e.touches.length!==1||!mobile.matches||e.target.closest('input,textarea,select'))return;
   const p=e.touches[0];
   let atTop=true;
   for(let n=e.target;n;n=n.parentElement){
    if(n.scrollTop>1)atTop=false;
    if(n===node)break;
   }
   drag={node,x:p.clientX,y:p.clientY,atTop,small:node.classList.contains('xp-small'),
    handle:atTop&&(node===sheet()||node.matches('#v4Panel,.xp-dialog'))&&p.clientY-node.getBoundingClientRect().top<=62};
  },{passive:true,capture:true});
  document.addEventListener('touchmove',e=>{
   const d=drag;
   if(!d?.handle||e.touches.length!==1)return;
   const p=e.touches[0],dy=p.clientY-d.y;
   if(!d.moved&&(Math.abs(dy)<8||Math.abs(dy)<Math.abs(p.clientX-d.x)*1.5))return;
   d.moved=true;
   d.node.style.translate='0 '+Math.round(Math.max(d.small?-68:0,Math.min(92,dy*.74)))+'px';
  },{passive:true,capture:true});
  document.addEventListener('touchcancel',reset,{passive:true,capture:true});
  const finishSwipe=e=>{
   const d=drag;reset();
   if(!d||e.touches.length||!d.node.isConnected)return;
   const p=e.changedTouches[0],dy=p.clientY-d.y;
   if(Math.abs(dy)<56||Math.abs(dy)<Math.abs(p.clientX-d.x)*1.5)return;
   if(dy<0&&d.small)compact(false);
   else if(dy>0&&d.atTop&&d.node===sheet()&&!d.small&&d.node.classList.contains('xp-property'))compact(true);
   else if(dy>0&&d.atTop)closeLayer(d.node);
   else return;
   window.CityJourney?.pulse();
   if(e.cancelable)e.preventDefault();
  };
  for(const node of document.querySelectorAll('#card,#v4Panel,dialog,.layout>aside,.hub-results')){
   node.addEventListener('touchend',finishSwipe,{capture:true,passive:false});
  }
  window.addEventListener('popstate',()=>{
   const closing=popping;popping=false;
   if(closing&&returnURL!==location.href)history.replaceState(history.state,'',returnURL);
   if(!closing&&!history.state?.mcLayer)closeLayer(top());
   track();
  });
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&photoOpen&&!dialog.open){e.preventDefault();shootMode(false)}
  },true);
  const observer=new MutationObserver(track);
  const watch=(node,...attrs)=>{if(node)observer.observe(node,{attributes:true,attributeFilter:attrs})};
  watch(sheet(),'style');watch(panel(),'hidden');watch(stage,'class');watch(document.body,'class');
  watch(stage.querySelector('.hub-shell'),'class');watch(stage.querySelector('.hub-results'),'hidden');
  for(const n of document.querySelectorAll('dialog'))watch(n,'open');
  ready=true;track();
 }
 function init(options){
  hub=options;stage=options.stage;
  stage.classList.add('xp-live');
  dialog=el('dialog','xp-dialog');dialog.dataset.i18nSkip='true';dialog.setAttribute('aria-labelledby','xpTitle');
  dialog.addEventListener('close',()=>{if(!dialog.open){window.CityJourney?.release();releasePhoto();dialog.replaceChildren();dialogKind=null}});
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  document.body.append(dialog);
  onMap=button('★',trips,'xp-places');
  photoButton=button('',()=>shootMode(true),'xp-camera');
  photoButton.append(cameraIcon());
  photoBar=el('div','xp-photo-bar');photoBar.hidden=true;
  photoBar.append(button('×',()=>shootMode(false),'xp-close'),button(t('shot'),capture,'xp-shutter'));
  stage.append(onMap,photoButton,photoBar);
  const brand=stage.querySelector('.hub-brand');
  brand.setAttribute('aria-label','MundoCity');
  stage.addEventListener('pointerdown',e=>{if(e.target.closest('#threeLayer'))flight=null},{capture:true,passive:true});
  stage.addEventListener('wheel',()=>{flight=null},{passive:true});
  stage.querySelector('.v4Nav').addEventListener('click',()=>{if(sheet().style.display==='block')$('close').click()},true);
  window.CityJourney?.init(stage);gestures();update();
  GameI18n.onChange(()=>{
   update();
   if(dialog.open&&dialogKind==='trips')trips();
  });
 }
 window.MundoExplore={init,property,forgetProperty,placeOutline,ranking,cityStar,update,entered,favorite,step,points,restore,pose,square,
  get recent(){return places.recent},rankOf,linkFor,aim,trips,tripsLabel:()=>t('trips'),floors:()=>t('floors'),
  outline:visible=>{if(outline)outline.visible=visible},
  page:(name,kind='journey')=>{show(kind,name);return content},close:()=>dialog.close(),
  get previewingClimate(){return dialogKind==='climate'&&dialog.open},
  get reading(){return !!dialog?.open},get flying(){return !!flight},get shooting(){return photoOpen}};
})();
