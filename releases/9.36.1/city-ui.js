// Mobile presentation. City data, camera and the 3D render loop stay in app.js.
(() => {
 'use strict';
 const locales = ['it','en','es','fr','pt-BR','de','ar','ja','zh-Hans','id'];
 const labels = {
  expand: 'Mostra i comandi|Show controls|Mostrar controles|Afficher les commandes|Mostrar controles|Steuerung anzeigen|عرض الأدوات|操作を表示|显示控件|Tampilkan kontrol',
  collapse: 'Nascondi i comandi|Hide controls|Ocultar controles|Masquer les commandes|Ocultar controles|Steuerung ausblenden|إخفاء الأدوات|操作を隠す|隐藏控件|Sembunyikan kontrol',
  save: 'Salva casa|Save home|Guardar casa|Enregistrer|Salvar casa|Haus merken|حفظ المنزل|家を保存|收藏房屋|Simpan rumah',
  saved: 'Salvata|Saved|Guardada|Enregistrée|Salva|Gemerkt|محفوظ|保存済み|已收藏|Tersimpan',
  savedNote: 'Aprila da “La mia casa” su questo dispositivo.|Open it from My home on this device.|Ábrela desde Mi casa en este dispositivo.|Retrouvez-la dans Ma maison sur cet appareil.|Abra em Minha casa neste dispositivo.|Hier unter Mein Haus öffnen.|افتحه من منزلي على هذا الجهاز.|この端末の「自分の家」から開けます。|可在本设备的“我的家”中打开。|Buka dari Rumah saya di perangkat ini.',
  failed: 'Operazione non riuscita. Riprova.|Could not complete. Try again.|Vuelve a intentarlo.|Veuillez réessayer.|Tente novamente.|Bitte erneut versuchen.|حاول مجددًا.|もう一度お試しください。|请重试。|Coba lagi.',
  profile: 'Profilo|Profile|Perfil|Profil|Perfil|Profil|الملف الشخصي|プロフィール|个人资料|Profil',
  level: 'Livello|Level|Nivel|Niveau|Nível|Stufe|المستوى|レベル|等级|Level',
  points: 'punti|points|puntos|points|pontos|Punkte|نقاط|ポイント|积分|poin',
  copied: 'Link copiato|Link copied|Enlace copiado|Lien copié|Link copiado|Link kopiert|تم نسخ الرابط|リンクをコピーしました|链接已复制|Tautan disalin',
  new: 'Nuove opere|New landmarks|Nuevas obras|Nouvelles constructions|Novas obras|Neue Bauwerke|معالم جديدة|新しい建造物|新地标|Bangunan baru',
  population: 'abitanti virtuali|virtual residents|habitantes virtuales|habitants virtuels|habitantes virtuais|virtuelle Einwohner|سكان افتراضيون|仮想住民|虚拟居民|penduduk virtual',
  high: 'Altitudine|Elevation|Altitud|Altitude|Altitude|Höhe|الارتفاع|標高|海拔|Ketinggian',
  london: 'Big Ben è il nome della grande campana della torre.|Big Ben is the name of the tower’s great bell.|Big Ben es la gran campana de la torre.|Big Ben désigne la grande cloche de la tour.|Big Ben é o nome do grande sino da torre.|Big Ben heißt die große Glocke des Turms.|بيغ بن هو اسم الجرس الكبير في البرج.|ビッグ・ベンは塔の大鐘の名前です。|大本钟是塔内大钟的名字。|Big Ben adalah nama lonceng besar di menara.',
  distance: 'Distanza dall’equatore|Distance from the equator|Distancia al ecuador|Distance à l’équateur|Distância do equador|Abstand zum Äquator|المسافة من خط الاستواء|赤道からの距離|距赤道|Jarak dari khatulistiwa'
 };
 const locale = () => window.GameI18n?.locale || 'it';
 const text = key => labels[key].split('|')[Math.max(0, locales.indexOf(locale()))];
 const fmt = n => n.toLocaleString(locale());
 const flag = WorldAtlas.flag;
 const make = (tag, cls, value) => {
  const item = document.createElement(tag);
  item.className = cls;
  if (value != null) item.textContent = value;
  return item;
 };
 const reduce = matchMedia('(prefers-reduced-motion: reduce)');
 const mobile = matchMedia('(max-width: 780px), (max-height: 520px) and (pointer: coarse)');
 const pulse = () => window.CityJourney?.pulse();
 const key = 'mc.favorite.home.v1';
 let saved;
 try {
  const data = JSON.parse(localStorage.getItem(key));
  if (typeof data?.city === 'string' && /^[A-Z]{2}$/.test(data.country) && Number.isSafeInteger(data.lot) && data.lot > 0) saved = data;
 } catch {}
 // A demo address has no persistent owner. Keep its saved shortcut
 // available in the demo only, never attach it to a paired home.
 const bookmarkRef=()=>saved?.houseId||!window.CommunityHomes?.paired?saved:null;
 function savedLot(){
  const target=bookmarkRef();
  if(!target||target.city!==currentCity.id)return null;
  const resident=window.CommunityHomes?.at(target.city,target.lot);
  return (target.houseId?target.houseId===resident?.id:!resident)?target.lot:null;
 }
 async function followPublic(id){
  if(!id||!visitHome)return;
  const pending=saved;
  const located=await visitHome(id);
  // A dismissed request or a temporary outage returns undefined. Only
  // a definitive negative lookup can retire this particular shortcut.
  if(located===null&&pending===saved&&pending?.houseId===id){
   try{
    const stored=JSON.parse(localStorage.getItem(key));
    if(stored?.houseId===id)localStorage.removeItem(key);
   }catch{}
   saved=null;
   refreshCityMarkers();
  }
  return located;
 }
 function syncBookmark(city,lot,id){
  if(!id||saved?.houseId!==id||saved.city===city.id&&saved.lot===lot&&saved.country===city.countryCode)return;
  const value={city:city.id,country:city.countryCode,lot,houseId:id};
  saved=value;
  try{
   if(JSON.parse(localStorage.getItem(key))?.houseId===id)localStorage.setItem(key,JSON.stringify(value));
  }catch{}
  refreshCityMarkers();
 }
 let stage, toggle, works, tr, find, visitHome, moving = false, expanded = false, timer, lastCity, wasActive = false;
 const seen = new Map(), visited = new Set();
 function controls(open) {
  expanded = open;
  stage.classList.toggle('mc-expanded',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.title = text(open ? 'collapse' : 'expand');
  toggle.setAttribute('aria-label', toggle.title);
 }
 function restore() {
  clearTimeout(timer);
  moving = false;
  stage?.classList.remove('mc-moving');
 }
 function explore() {
  if (!stage || !mobile.matches || moving) return;
  moving = true;
  clearTimeout(timer);
  controls(false);
  stage.classList.add('mc-moving','mc-explored');
 }
 function endGesture() {
  if (!moving) return;
  moving = false;
  timer = setTimeout(restore,380);
 }
 function milestones() { return PUBLIC_STEPS.filter(s => s.at <= count).length; }
 function sync() {
  if (!stage) return;
  if (!active || currentCity.id !== lastCity) {
   restore();
   stage.classList.remove('mc-explored');
   lastCity = currentCity.id;
  }
  if (active) visited.add(lastCity);
  if (!active && wasActive) refreshCityMarkers();
  wasActive = active;
  controls(active && expanded);
  if (!seen.has(lastCity)) seen.set(lastCity,milestones());
  works.classList.toggle('mc-news',seen.get(lastCity)<milestones());
  if (works.classList.contains('mc-news')) works.setAttribute('aria-label',tr('Opere')+' · '+text('new'));
  else works.removeAttribute('aria-label');
 }
 function init(options) {
  ({stage,tr,showFind:find,visitHome}=options);
  stage.classList.add('mc-live');
  toggle = make('button','mc-tools-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-controls','earthControls');
  toggle.innerHTML = '<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 7h18M3 17h18"/><circle fill="#ffc731" cx="9" cy="7" r="3"/><circle fill="#ffc731" cx="15" cy="17" r="3"/></svg>';
  toggle.onclick = () => { controls(!expanded); pulse(); };
  stage.append(toggle);
  controls(false);
  document.addEventListener('pointerdown', e => {
   if (expanded && !e.target.closest('#earthControls,.mc-tools-toggle')) controls(false);
  },{capture:true,passive:true});
  document.addEventListener('keydown', e => {
   if (e.key==='Escape' && expanded) { controls(false); toggle.focus(); }
   if (e.key==='Tab') restore();
  });
  window.addEventListener('blur',restore);
  document.addEventListener('visibilitychange',restore);
  works = options.nav.querySelector('[data-v4="works"]');
  const read = () => { seen.set(currentCity.id,milestones()); sync(); };
  works.addEventListener('click',read,true);
  stage.querySelector('.hub-next')?.addEventListener('click',read,true);
  options.nav.addEventListener('click',e => { if (e.target.closest('button')) pulse(); },true);
  refreshCityMarkers();
 }
 function choose(city,nearby) {
  const preview = c => {
   pulse();
   selectCity(c.id,false,true);
   cityMarkers.get(c.id)?.closeTooltip();
   const launch=stage.querySelector('.hub-launch');
   launch?.querySelector('.mc-return')?.focus({preventScroll:true});
  };
  if(!nearby?.length)return preview(city);
  const panel=MundoExplore.page(tr('Scegli una città')+' · '+fmt(nearby.length+1));
  const list=[city,...nearby],batch=make('div','mc-nearby');
  panel.append(batch);
  let offset=0;
  const more=make('button','mj-btn','…');
  more.type='button';
  const append=()=>{
   const start=offset;
   for(const c of list.slice(start,start+24)){
    const b=make('button','mj-btn');
    b.type='button';
    const name=make('strong','',GameI18n.city(c));name.prepend(flag(c.countryCode),' ');
    name.dir='auto';
    b.append(name,make('small','',GameI18n.region(c.countryCode,c.region,c.adminCode)||GameI18n.country(c.countryCode,c.country)));
    b.onclick=()=>{MundoExplore.close();preview(c)};
    batch.append(b);offset++;
   }
   if(start)batch.children[start].focus();
   more.hidden=offset>=list.length;
   more.textContent='＋ '+fmt(Math.min(list.length-offset,24))+'  ·  '+fmt(offset)+' / '+fmt(list.length);
  };
  more.onclick=append;panel.append(more);append();
 }
 function arrival(visible,launch,showCity) {
  if(!stage)return;
  stage.classList.toggle('mc-arrived',visible);
  const resume=launch.querySelector('.mj-resume');
  if(resume)resume.classList.toggle('mj-here',resume.dataset.city===currentCity.id);
  let tile=launch.querySelector('.mc-arrival');
  if(!visible){tile?.remove();return}
  if(!tile){
   tile=make('button','mc-arrival');
   tile.type='button';tile.dataset.i18nSkip='true';
   tile.onclick=showCity;
   launch.append(tile);
  }
  const key=currentCity.id+'/'+locale()+'/'+GameI18n.city(currentCity)+'/'+count;
  if(tile.dataset.place===key)return;
  tile.dataset.place=key;
  const caption=make('span','mc-place');
  const name=make('strong','',GameI18n.city(currentCity));name.prepend(flag(currentCity.countryCode),' ');
  name.dir='auto';
  caption.append(name,make('small','',GameI18n.country(currentCity.countryCode,currentCity.country)+' · '+fmt(count)+' '+tr('Case')));
  tile.replaceChildren(landscape(currentCity),caption,make('b','','›'));
 }
 function pin(el,city,nearby) {
  if (!stage) return;
  const size = cityZoomLevel(city);
  if (!el.dataset.mcSize) el.dataset.mcSize = size <= 3 ? 'large' : size <= 6 ? 'medium' : 'small';
  el.classList.toggle('mc-visited',visited.has(city.id));
  el.classList.toggle('mc-city-fav',!!window.MundoExplore?.favorite(city.id));
  el.classList.toggle('mc-saved',bookmarkRef()?.city===city.id);
  const n=nearby?.length?nearby.length+1:0;
  if(n)el.dataset.group=n>99?'99+':fmt(n);
  else delete el.dataset.group;
  el.setAttribute('aria-label',n?tr('Scegli una città')+' · '+fmt(n)+' · '+GameI18n.city(city):el.title);
  if(n)el.title=el.getAttribute('aria-label');
  if (bookmarkRef()?.city===city.id) el.style.zIndex='10001';
 }
 async function openLot(city,lot,request=null,{demoOnly=false}={}) {
  if (!Number.isSafeInteger(lot) || lot < 1 || lot > 34000000 || city.id!==currentCity.id) return false;
  if(window.WorldStream?.enabled&&!await WorldStream.resolve(city,lot,request))return false;
  if (!active && !await enter()) return false;
  if (city.id!==currentCity.id || !active) return false;
  const h = localHome(lot);
  if (!h || h.id!==lot) return false;
  // A verified occupant may arrive while resolve() is loading another city.
  if(demoOnly&&(h.verifiedHouseId||window.CommunityHomes?.paired||window.CommunityHomes?.at(city.id,lot)))return false;
  if (request) {
   const record=CommunityHomes.at(city.id,lot);
   if (!request.live() || !record || record.id!==request.houseId) return false;
   h.verifiedHouseId=record.id;h.user=record.username;h.points=HouseShowcase.styleFor(h)?.points??record.points;
  }
  const view = romanPropertyView(h);
  if(request&&window.WorldStream?.enabled&&innerWidth<520&&innerHeight>innerWidth){
   // Aim a verified link above the collapsed sheet in its very first
   // pose. Never adjust the camera when models arrive or the sheet closes.
   const opts=view?.options??{distance:82,elevation:.63,azimuth:facadeAngle(h)-.26};
   const a=opts.azimuth,e=opts.elevation;
   const rise=.14*WorldCamera.screen;
   const offset=opts.distance*rise/(Math.sin(e)-rise*Math.cos(e));
   const point=view?.point??h;
   flyToWorld({x:point.x+Math.sin(a)*offset,z:point.z+Math.cos(a)*offset,y:point.y},
    {...opts,azimuth:a-(WorldStream.ref(city).turn||0)});
  }
  else if (view) flyToWorld(view.point,view.options);
  else if(request)flyToWorld(h,{distance:innerWidth<520?82:60,elevation:.63,azimuth:facadeAngle(h)-.26});
  else flyToWorld(h,{distance:62,elevation:1.05});
  showCard(h);
  return true;
 }
 function goSaved() {
  const target=bookmarkRef();
  if(!target)return false;
  if(target.houseId){
   if(!visitHome)return false;
   void followPublic(target.houseId);
   return true;
  }
  (async () => {
   if (!WorldAtlas.byId.has(target.city)) await WorldAtlas.loadCountry(target.country);
   const city = WorldAtlas.byId.get(target.city);
   if (!city) return find();
   if (currentCity.id!==city.id || !active) {
    const visit=selectCity(city.id,false);
    if(currentCity.id!==city.id)await visit;
   }
   if(target!==bookmarkRef())return;
   if (!await openLot(city,target.lot,null,{demoOnly:true})&&target===saved&&city.id===currentCity.id) find();
  })().catch(find);
  return true;
 }

 // Illustration made from the lot's paint and storeys. All SVG inputs are numbers or internal constants.
 function landscape(city,h,mini=false) {
  const box = make('div','mc-art');
  box.setAttribute('aria-hidden','true');
  const london = city.id==='gn-2643743';
  const tropical = Math.abs(city.lat)<24;
  const paris=city.countryCode==='FR'&&city.name==='Paris';
  const mountain=city.elevationMeters>=700;
  const seed = Number.isFinite(city.lng)?Math.round(Math.abs(city.lng)*90):
   Array.from(city.id).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,1);
  let svg = '<svg viewBox="0 0 320 144" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="248" cy="43" r="31" fill="#fff19b"/><circle cx="248" cy="43" r="35" stroke="#fff9cd" stroke-width="2"/><path fill="#fff" opacity=".8" d="M17 53q1-12 17-11a17 17 0 0 1 32-1q20-2 23 12ZM260 72q0-9 12-9a13 13 0 0 1 25 0q13-1 16 9Z"/>';
  if(mountain)svg+='<path d="M0 93 76 8l33 38 27-23 44 43 40-27 53 36 47-18v70H0Z" fill="#6d83bf"/><path d="m49 38 27-30 20 23-22-9-6 10-5-4Z" fill="#fffae8"/>';
  for (let i=0;i<(mini?0:18);i++) {
   const y = 55+((seed+i*23+i*i*9)%51);
   svg += '<path fill="#5855ad" opacity=".28" d="M'+i*18+' '+y+'h18v72h-18z"/>';
  }
  if (london && !h) {
   svg += '<g stroke="#fff4e8" stroke-width="3"><circle cx="91" cy="85" r="39"/><path d="M91 46v78M52 85h78m-67-28 56 56m0-56-56 56M78 129l13-44 13 44"/></g><path fill="#ffd079" d="M169 134V51h31v83"/><path fill="#8a4985" d="M188 51h12v83h-12z"/><path fill="#4a337f" d="M165 52l16-30 3-16 4 16 16 30zM167 83h35v6h-35z"/><circle cx="184" cy="67" r="13" fill="#fff6d8" stroke="#602d71" stroke-width="3"/><path stroke="#412679" stroke-width="3" d="M184 57v10l7 4M175 93v34m8-34v34m8-34v34"/>';
  }
  if(paris&&!h){
   svg+='<path fill="#623a77" fill-rule="evenodd" d="M162 8h4q5 71 42 110h-15a31 31 0 0 0-58 0h-15Q157 79 162 8Zm2 39-12 38h24Z"/><path stroke="#522866" stroke-width="5" d="M139 85h50M150 59h28M164 2v12"/><path stroke="#ffce6b" stroke-width="2" d="M141 83h46m-36-26h26"/>';
  }else if(!london&&!h){
   const y=city.pop>=1000?24:56;
   svg+='<path d="M152 117V'+y+'h32v93M139 117V65h13" fill="#6f629e"/><path stroke="#ffdf91" stroke-width="15" stroke-dasharray="4 6" d="M166 '+(y+6)+'V110"/>';
  }
  svg += '<path d="M0 111Q65 94 160 114T320 98v46H0Z" fill="'+(tropical?'#22b88e':'#55939a')+'"/>';
  function building(x,width,n,wall,roof) {
   const height = Math.min(93,20+10*n), y = 129-height;
   let b = '<g transform="translate('+x+' '+y+')"><path fill="'+wall+'" d="M0 0h'+width+'v'+height+'H0z"/><path fill="#481c76" fill-opacity=".29" d="M'+width*.7+' 0h'+width*.3+'v'+height+'h-'+width*.3+'z"/>';
   const apex = n<=4 ? 20 : 6;
   b += '<path fill="'+roof+'" d="M-5 2L'+width*.35+' -'+apex+'H'+width*.72+'L'+(width+5)+' 2Z"/>';
   if(mini)return b+'<path stroke="#624e91" stroke-width="8" stroke-dasharray="7 8" d="M8 11h34M8 25h34"/></g>';
   const rows = Math.min(n,7);
   for(let j=0;j<rows;j++) {
    for(let i=0;i<3;i++) {
     const door = i===1 && j===rows-1;
     b += '<rect x="'+(width*(.09+i*.32))+'" y="'+(5+j*height/rows)+'" width="'+(width*.17)+'" height="'+(door?height/rows-5:Math.min(height/rows-6,13))+'" rx="1" fill="'+(door?'#553082':i===2?'#414d89':'#678bc6')+'" stroke="#fff4d6" stroke-width="1.6"/>';
    }
   }
   return b+'</g>';
  }
  const walls=tropical?['#44c4ae','#fa8176','#ffce54','#83bcff']:mountain?['#ecaa82','#d6735b','#ffd69c','#dca58e']:['#ffaf72','#ee786b','#ffdd88','#a594f5'];
  for(const [i,x] of [2,48,103,212,267].entries()) svg += building(x,47,1+(seed+i*7)%4,walls[(i+seed)%4],'#784589');
  if (h) {
   const paint = housePaint(h);
   const hex = n => '#'+(Number(n)&0xffffff).toString(16).padStart(6,'0');
   svg += building(112,96,h._romanFloors||HOUSE_TIERS[houseTier(h.points)].levels,hex(h.architecturePaint??paint.wall),hex(paint.roof));
  }
  svg += '<path d="M0 127h320v17H0Z" fill="#5b428e"/><path d="M0 136h320" stroke="#fff2b0" stroke-dasharray="14 12" stroke-width="2"/>';
  for(const x of mini?[]:[25,100,219,292]){
   const crown=tropical?'<path fill="#118573" d="M0-12Q-10-28-24-11L-6-10Q-21-9-18 6L0-8 15 4Q17-5 9-9L23-8Q19-24 0-12Z"/><path fill="#9ad951" d="M0-11Q-14-26-5-29L2-17Q10-29 17-22Z"/>':'<ellipse cy="-3" rx="13" ry="19" fill="#188c7d"/><ellipse cx="-4" cy="-9" rx="10" ry="13" fill="#75d365"/>';
   svg+='<g transform="translate('+x+' 101)"><path stroke="#6b3f71" stroke-width="5" d="M0 27V-11"/>'+crown+'</g>';
  }
  box.innerHTML = svg+'</svg>';
  return box;
 }
 function loading(overlay,ticket) {
  const city = ticket.city;
  const enabled = !!(stage && city && ticket.phase==='city');
  overlay.classList.toggle('mc-trip',enabled);
  if (!enabled) return;
  const place = document.getElementById('loadingPlace');
  place.replaceChildren(flag(city.countryCode),' '+GameI18n.city(city));
  document.getElementById('loadingTitle').textContent = fmt(city.residents)+' '+text('population');
  document.getElementById('loadingDetail').textContent = city.id==='gn-2643743' ? text('london') :
   Number.isFinite(city.elevationMeters) ? text('high')+' · '+fmt(city.elevationMeters)+' m' :
    text('distance')+' · ≈ '+fmt(Math.round(Math.abs(city.lat)*111.2))+' km';
  if (overlay.dataset.mcCity!==city.id) {
   overlay.querySelector('.mc-art')?.remove();
   place.before(landscape(city));
   overlay.dataset.mcCity = city.id;
  }
 }
 window.GameI18n?.onPlaces?.(()=>{
  const title=document.querySelector('#card.mc-house #username');
  if(!title||title.dataset.place!==currentCity.id||title.lastChild?.nodeType!==3)return;
  title.lastChild.textContent=' '+GameI18n.city(currentCity)+' · #'+title.dataset.house;
  title.title=title.textContent;
 });
 function card(h,kind,details,info,heading,links) {
  if (!stage) return;
  const sheet = document.getElementById('card');
  sheet.classList.toggle('mc-house',kind==='casa');
  if (kind!=='casa') { document.getElementById('username').removeAttribute('title'); return; }
  const city = currentCity, index = houseTier(h.points), tier = HOUSE_TIERS[index], next = HOUSE_TIERS[index+1];
  const rank = 1+homes.reduce((total,row) => total+Number(row.points>h.points || row.points===h.points && row.id<h.id),0);
  const resident = window.CommunityHomes?.at(city.id,h.id);
  syncBookmark(city,h.id,resident?.id);
  const head = make('div','mc-summary');
  head.dataset.i18nSkip='true';
  const art = active ? null : landscape(city,h);
  const title = document.getElementById('username');
  title.replaceChildren(flag(city.countryCode),' '+GameI18n.city(city)+' · #'+h.id);
  title.title = title.textContent;
  title.dataset.place=city.id;
  title.dataset.house=h.id;
  const person = make('div','mc-person');
  const initials = make('span','mc-initials',Array.from(h.user||'?').slice(0,2).join('').toLocaleUpperCase(locale()));
  const lines = make('div','mc-identity');
  const name = make('strong','','@'+h.user);
  name.dir='auto';
  lines.append(name,make('span','',text('level')+' '+fmt(index+1)+' · '+tr(tier.name)+(resident?'':' · Demo')));
  const palette=make('span','mc-swatches');
  palette.setAttribute('aria-hidden','true');
  const paint=housePaint(h);
  for(const hex of [h.architecturePaint??paint.wall,h.architectureRoof??paint.roof,houseLawnColor(h)]){
   const dot=make('i','');
   dot.style.backgroundColor='#'+(Number(hex)&0xffffff).toString(16).padStart(6,'0');
   palette.append(dot);
  }
  initials.append(palette);
  const badge=make('b','mc-rank','#'+fmt(rank));
  badge.title=tr('Classifica')+' · '+fmt(rank)+' / '+fmt(homes.length);
  person.append(initials,lines,badge);
  const progress = make('div','mc-track');
  const fill = make('div','mc-fill');
  fill.style.width = (next?Math.max(0,100*h.points/next.min):100)+'%';
  progress.append(fill);
  const points = make('div','mc-points',fmt(h.points)+(next?' / '+fmt(next.min):'')+' '+text('points'));
  points.dir='ltr';
  if (Number.isFinite(resident?.exp)) points.append(' · '+fmt(resident.exp)+' EXP');
  const actions = make('div','mc-actions');
  const profile = make('div','mc-profile');
  profile.hidden=true;
  const achievements = make('div','mc-medals');
  achievements.dataset.i18nSkip='true';
  const standing=make('b','',badge.title);
  achievements.append(standing);
  if(resident||count>homes.length){
   // A local sort among demo neighbours cannot infer a city-wide position.
   badge.textContent='';badge.title=standing.textContent=tr('Classifica');badge.setAttribute('aria-label',badge.title);
   if(resident&&window.CityJourney?.standing)void CityJourney.standing(city.id,resident.id).then(row=>{
    if(!row||!badge.isConnected||!Number.isSafeInteger(row.position_now))return;
    badge.textContent='#'+fmt(row.position_now);
    badge.title=standing.textContent=tr('Classifica')+' · '+fmt(row.position_now)+' / '+fmt(row.total);badge.setAttribute('aria-label',badge.title);
   }).catch(()=>{});
  }
  for (let i=0;i<=index;i++) achievements.append(make('span','','★ '+tr(HOUSE_TIERS[i].name)));
  profile.append(achievements,info,heading,links);
  const note = make('div','mc-note');
  note.setAttribute('role','status');
  let clearNote;
  function confirm(message){
   clearTimeout(clearNote);
   note.textContent=message;
   if(message)clearNote=setTimeout(()=>{note.textContent=''},2600);
  }
  const button = (label,fn) => {
   const btn = make('button','',label);
   btn.type='button';
   btn.onclick=fn;
   actions.append(btn);
   return btn;
  };
  const more = button(text('profile'),()=>{
   profile.hidden=!profile.hidden;
   more.setAttribute('aria-expanded',String(!profile.hidden));
   details.scrollTop=profile.hidden ? 0 : actions.offsetTop-details.offsetTop-8;
  });
  more.setAttribute('aria-expanded','false');
  const isSaved = () => saved?.houseId ? saved.houseId===resident?.id : !resident&&bookmarkRef()?.city===city.id&&saved.lot===h.id;
  const bookmark = button('',()=>{
   const value = isSaved()?null:{city:city.id,country:city.countryCode,lot:h.id,houseId:resident?.id};
   try {
    if(value) localStorage.setItem(key,JSON.stringify(value));
    else localStorage.removeItem(key);
   } catch { note.textContent=text('failed'); return; }
   saved=value;
   if(value&&window.CityJourney){
    const snapshot=CityJourney.ref(h);
    CityJourney.observeHome(snapshot);CityJourney.milestone(snapshot,document.getElementById('card'));
   }
   setBookmark();
   if (value && !reduce.matches) {
    const spark = make('span','mc-spark','✦');
    spark.setAttribute('aria-hidden','true');
    bookmark.append(spark);
    setTimeout(()=>spark.remove(),500);
   }
   confirm(value?text('savedNote'):'');
   pulse();
   refreshCityMarkers();
  });
  function setBookmark() {
   bookmark.textContent = isSaved()?'✓ '+text('saved'):text('save');
   bookmark.setAttribute('aria-pressed',String(isSaved()));
  }
  setBookmark();
  button(tr('Condividi'),async()=>{
   const url = new URL(location.pathname,location.origin);
   url.searchParams.set('city',city.id);
   url.searchParams.set('country',city.countryCode);
   url.searchParams.set('lang',locale());
   url.searchParams.set(resident?.id?'home':'lot',resident?.id||h.id);
   try {
    if (navigator.share) await navigator.share({title:'MundoCity · '+GameI18n.city(city),url:url.href});
    else { await navigator.clipboard.writeText(url.href); confirm(text('copied')); }
   } catch(e) {
    if(e.name!=='AbortError') {
     clearTimeout(clearNote);
     const field = make('input','');
     field.readOnly=true;
     field.value=url.href;
     note.replaceChildren(field);
     field.select();
    }
   }
  });
  if(art)head.append(art);
  head.append(person,points,progress,actions,note);
  details.prepend(head,profile);
  details.scrollTop=0;
  // A short, bounded count-in. Reading the label always gives the final value.
  if (!reduce.matches && h.points>0 && !Number.isFinite(resident?.exp)) {
   const final = points.textContent, suffix = final.slice(fmt(h.points).length);
   points.setAttribute('aria-label',final);
   const started = performance.now();
   const tick = () => {
    if (!points.isConnected) return;
    const t = Math.min(1,(performance.now()-started)/280);
    points.textContent = t===1 ? final : fmt(Math.floor(h.points*(1-(1-t)**3)))+suffix;
    if (t<1) setTimeout(tick,42);
   };
   tick();
  }
 }
 window.CityUI={init,sync,explore,endGesture,pin,choose,arrival,loading,card,goSaved,openLot,landscape,flag,get ready(){return !!stage},followPublic,get favorite(){return bookmarkRef()?.city;},get bookmark(){return bookmarkRef()},get savedLot(){return savedLot();}};
})();
