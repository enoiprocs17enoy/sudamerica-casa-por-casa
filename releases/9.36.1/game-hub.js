/* A player-facing hub, backed by the existing city and property flows. */
(function(){'use strict';
 if(!window.WorldAtlas||typeof currentCity==='undefined')return;
 const $=id=>document.getElementById(id),aside=document.querySelector('.layout>aside'),stage=document.querySelector('.mapwrap');
 aside.dataset.i18nSkip='true';
 const codes=['en','es','fr','pt-BR','de','ar','ja','zh-Hans','id'];
 const translations={
  'abitanti':['residents','habitantes','habitants','habitantes','Einwohner','نسمة','人','人','penduduk'],
  'Città, paese o @nome':['City, country or @name','Ciudad, país, @usuario','Ville, pays ou @nom','Cidade, país, @nome','Stadt, Land, @Name','مدينة أو بلد أو @اسم','都市・国・@名前','城市、国家或@名称','Kota, negara, @nama'],
 'Nascondi i comandi':['Hide controls','Ocultar controles','Masquer les commandes','Ocultar controles','Steuerung ausblenden','إخفاء أدوات التحكم','操作ボタンを隠す','隐藏控件','Sembunyikan kontrol'],
 'Mostra i comandi':['Show controls','Mostrar controles','Afficher les commandes','Mostrar controles','Steuerung einblenden','إظهار أدوات التحكم','操作ボタンを表示','显示控件','Tampilkan kontrol'],
 'Come funziona?':['How does it work?','¿Cómo funciona?','Comment ça marche ?','Como funciona?','Wie funktioniert es?','كيف تعمل؟','遊び方','怎么玩？','Bagaimana cara bermain?'],
 'Trova la tua casa':['Find your home','Encuentra tu casa','Trouve ta maison','Encontre sua casa','Finde dein Haus','اعثر على منزلك','自分の家を探そう','寻找你的家','Temukan rumahmu'],
 '@nomeutente, città o paese':['@username, city or country','@usuario, ciudad o país','@pseudo, ville ou pays','@usuário, cidade ou país','@Benutzername, Stadt oder Land','@اسم المستخدم، مدينة أو بلد','@ユーザー名、都市、国','@用户名、城市或国家','@pengguna, kota, atau negara'],
 'Impostazioni':['Settings','Ajustes','Paramètres','Configurações','Einstellungen','الإعدادات','設定','设置','Pengaturan'],
 'Navigazione del gioco':['Game navigation','Navegación del juego','Navigation du jeu','Navegação do jogo','Spielnavigation','التنقل في اللعبة','ゲームのナビゲーション','游戏导航','Navigasi gim'],
 'Condividi':['Share','Compartir','Partager','Compartilhar','Teilen','مشاركة','共有','分享','Bagikan'],
 'La città in un colpo d’occhio':['Your city at a glance','Tu ciudad de un vistazo','Ta ville en un coup d’œil','Sua cidade em um olhar','Deine Stadt auf einen Blick','مدينتك في لمحة','街の様子をひと目で','城市一览','Sekilas kotamu'],
 'Link copiato!':['Link copied!','¡Enlace copiado!','Lien copié !','Link copiado!','Link kopiert!','تم نسخ الرابط!','リンクをコピーしました！','链接已复制！','Tautan disalin!'],
 'Città in anteprima: dati di gioco dimostrativi.':['Preview city: demonstration game data.','Ciudad de prueba: datos de juego demostrativos.','Ville en aperçu : données de démonstration.','Cidade em prévia: dados demonstrativos.','Vorschaustadt: Spieldaten zur Demonstration.','مدينة تجريبية: بيانات اللعبة توضيحية.','プレビューの街：ゲームデータはデモ用です。','城市预览：游戏数据为演示数据。','Pratinjau kota: data permainan demonstrasi.'],
 'Condividi questa città':['Share this city','Comparte esta ciudad','Partage cette ville','Compartilhe esta cidade','Diese Stadt teilen','شارك هذه المدينة','この街をシェア','分享这座城市','Bagikan kota ini']
 };
 function tr(text){const i=codes.indexOf(window.GameI18n?.locale||'it');return translations[text]?(i<0?text:translations[text][i]):window.GameI18n?.t(text)||text;}
 function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
 function label(node,text){node.dataset.hubText=text;node.textContent=tr(text);return node;}
 function button(text,action,cls=''){const n=label(el('button',cls),text);n.type='button';n.onclick=action;return n;}
 const shell=el('section','hub-shell');shell.dataset.i18nSkip='true';shell.setAttribute('aria-label','MundoCity');
 const brand=el('button','hub-brand'),name=el('span','hub-brand-name','MundoCity');brand.type='button';brand.onclick=goHome;const logo=el('img','mundocity-brand-logo');logo.src='assets/brand/mundocity-logo-v18.png';logo.alt='MundoCity';logo.width=1200;logo.height=279;logo.decoding='async';brand.append(logo);name.hidden=true;shell.append(brand);
 const searchArea=el('div','hub-search-area'),form=el('form','hub-search-form'),input=el('input');input.type='search';input.autocomplete='off';input.maxLength=80;input.id='hubSearch';input.setAttribute('aria-controls','hubSearchResults');input.setAttribute('aria-expanded','false');form.setAttribute('role','search');
 const search=button('Cerca',()=>{}),searchIcon=el('span','hub-search-icon','');searchIcon.setAttribute('aria-hidden','true');search.type='submit';form.append(searchIcon,input,search);const results=el('div','hub-results');results.id='hubSearchResults';results.hidden=true;searchArea.append(label(el('h1','hub-visually-hidden'),'Trova la tua casa'),form,results);shell.append(searchArea);
 const tools=el('div','hub-tools'),help=button('?',showHelp,'hub-round'),menu=button('☰',openDrawer,'hub-round hub-menu-trigger');tools.append(help,menu);shell.append(tools);
 const strip=el('div','hub-city-strip'),cityButton=button('',showCity,'hub-city-pill'),cityName=el('strong'),cityCount=el('small'),nextButton=button('',()=>openPublicWorks(),'hub-city-pill hub-next'),nextText=el('span');cityButton.append(el('span','','📍'),cityName,cityCount,el('span','','⌄'));nextButton.append(el('span','','🏛'),nextText);strip.append(cityButton,nextButton);shell.append(strip);
 const launch=el('div','hub-launch'),enterButton=button('Entra nel 3D',activateMainAction),shareButton=button('Condividi',shareCity);enterButton.classList.add('mc-return');shareButton.classList.add('mc-send');launch.append(enterButton,shareButton);shell.append(launch);stage.append(shell);
 // Leave the entire street available for two-finger gestures. The exit
 // stays outside the hidden HUD, including in browsers without fullscreen.
 const panorama=el('button','mc-panorama'),findButton=el('button','hub-round mc-find');
 panorama.type=findButton.type='button';
 panorama.dataset.i18nSkip='true';
 if(!location.pathname.endsWith('/laboratorio.html')){stage.append(panorama);tools.prepend(findButton)}
 searchArea.id='mc-search-area';
 findButton.setAttribute('aria-controls',searchArea.id);
 const smallView=matchMedia('(max-width:720px)');
 let requestedPanel=null,arrival=null;
 function cancelPanel(){
  if(!requestedPanel&&!arrival)return;
  requestedPanel=null;arrival=null;
  input.placeholder=tr('Città, paese o @nome');
 }
 function searchOpen(show){
  const expanded=show&&active&&smallView.matches;
  shell.classList.toggle('mc-search-open',expanded);
  stage.classList.toggle('mc-finding',show&&active);
  findButton.setAttribute('aria-expanded',String(expanded));
 }
 function setPanorama(enabled){
  stage.classList.toggle('mc-clear-view',enabled);
  panorama.setAttribute('aria-pressed',String(enabled));
  const title=tr(enabled?'Mostra i comandi':'Nascondi i comandi');
  panorama.title=title;panorama.setAttribute('aria-label',title);
 }
 function syncView(){
  if(!active||!smallView.matches)searchOpen(active&&searchArea.contains(document.activeElement)&&!results.hidden);
  setPanorama(active&&stage.classList.contains('mc-clear-view'));
  findButton.title=tr('Cerca');findButton.setAttribute('aria-label',findButton.title);
 }
 panorama.onclick=()=>{
  const enable=!stage.classList.contains('mc-clear-view');
  if(enable){closeResults();searchOpen(false);$('v4Panel').hidden=true;$('card').style.display='none'}
  setPanorama(enable);
 };
 findButton.onclick=()=>{
  if(shell.classList.contains('mc-search-open')){cancelPanel();searchOpen(false);closeResults()}
  else showFind();
 };
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  // A native search input clears itself *after* keydown and fires input
  // again. That would reopen results over the dock on landscape phones.
  if(searchArea.contains(e.target))e.preventDefault();
  cancelPanel();
  if(stage.classList.contains('mc-clear-view'))setPanorama(false);
  if(shell.classList.contains('mc-search-open'))findButton.focus();
  searchOpen(false);
 });
 document.addEventListener('pointerdown',e=>{
  if(!searchArea.contains(e.target)){
   cancelPanel();
   if(!findButton.contains(e.target))searchOpen(false);
  }
 });
 const reveal=new MutationObserver(()=>{
  if(stage.classList.contains('mc-clear-view')&&(!$('v4Panel').hidden||$('card').style.display==='block'))setPanorama(false);
 });
 reveal.observe($('card'),{attributes:true,attributeFilter:['style']});
 reveal.observe($('v4Panel'),{attributes:true,attributeFilter:['hidden']});
 if(smallView.addEventListener)smallView.addEventListener('change',syncView);
 else smallView.addListener(syncView);
 function privacyAnchor(className){const link=el('a',className);link.dataset.i18nSkip='true';const update=()=>{const url=new URL('privacy.html',location.href);url.searchParams.set('lang',GameI18n.locale);link.href=url.href;link.textContent=SitePrivacy.ui('title');};update();window.GameI18n?.onChange(update);return link;}
 shell.append(privacyAnchor('hub-privacy-link'));
 const dialog=el('dialog','hub-dialog');dialog.dataset.i18nSkip='true';document.body.append(dialog);let returnFocus=null,currentDialog=null;
 const backdrop=el('button','hub-drawer-backdrop');backdrop.hidden=true;backdrop.type='button';backdrop.tabIndex=-1;backdrop.onclick=closeDrawer;document.body.append(backdrop);
 const isLaboratory=location.pathname.endsWith('/laboratorio.html');
 const closeDrawerButton=button('✕',closeDrawer,'hub-drawer-close'),languageSlot=el('div','hub-language-slot'),drawerTitle=label(el('h2','hub-drawer-title'),'Impostazioni'),languageLabel=label(el('label','hub-language-label'),'Lingua');
 aside.id||='hubDrawer';drawerTitle.id='hubDrawerTitle';menu.setAttribute('aria-controls',aside.id);menu.setAttribute('aria-expanded','false');languageLabel.htmlFor='languagePicker';languageSlot.append(languageLabel);
 const drawerLinks=el('div','hub-drawer-links'),exploreLink=button('',showExplore);const cupLink=el('a','hub-drawer-privacy','Minigiochi · IT');cupLink.href='mondiali.html';cupLink.hreflang='it';cupLink.dataset.i18nSkip='true';drawerLinks.append(exploreLink,cupLink,privacyAnchor('hub-drawer-privacy'));
 aside.prepend(closeDrawerButton,drawerTitle,languageSlot,drawerLinks);aside.inert=true;aside.hidden=true;
 let citySelectLabel,showSelectedCity,chooseCityMode=false;
 if(!isLaboratory){
  const publicSelectors=new Set(['worldDirectory','citySelect']);
  for(const child of aside.children){if([closeDrawerButton,drawerTitle,languageSlot,drawerLinks].includes(child)||publicSelectors.has(child.id)||child.htmlFor==='citySelect')continue;child.classList.add('hub-legacy-field');}
  const citySelect=$('citySelect');
  if(citySelect){
   citySelectLabel=aside.querySelector('label[for="citySelect"]')||el('label');citySelectLabel.classList.add('hub-city-label');label(citySelectLabel,'Scegli una città');citySelectLabel.htmlFor=citySelect.id;
   showSelectedCity=button('Vai alla città selezionata',()=>{if(!citySelect.value)return;closeDrawer();selectCity(citySelect.value,true);},'hub-show-selected-city');
   citySelect.before(citySelectLabel);citySelect.after(showSelectedCity);
   citySelect.addEventListener('change',()=>closeDrawer());
  }
 }
 function attachSettings(){const language=$('languageSwitcher');if(language&&language.parentNode!==languageSlot)languageSlot.append(language);const owner=$('ownerAccessButton');if(isLaboratory&&owner&&owner.parentNode!==aside)aside.append(owner);}
 function closeResults(){searchRequest++;clearTimeout(timer);results.hidden=true;results.removeAttribute('aria-busy');input.setAttribute('aria-expanded','false');searchStatus.textContent='';}
 function closeDialog(){if(dialog.open)dialog.close();}
 dialog.addEventListener('close',()=>{if(!dialog.open){currentDialog=null;if(returnFocus?.isConnected&&!aside.contains(returnFocus)&&!stage.inert)returnFocus.focus();}});dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();});
 function openDialog(kind,heading){closeDrawer();closeResults();if(!dialog.open)returnFocus=document.activeElement;dialog.replaceChildren();const close=button('✕',closeDialog,'hub-close');close.setAttribute('aria-label',tr('Chiudi'));dialog.append(close,el('h2','',heading));dialog.setAttribute('aria-label',heading);if(!dialog.open)dialog.showModal();currentDialog=kind;}
 let drawerFocus=null,previousStageInert=false;
 function openDrawer(focusCity=false){
  closeDialog();closeResults();attachSettings();
  if(!document.body.classList.contains('hub-drawer-open')){drawerFocus=document.activeElement;previousStageInert=stage.inert;}
  chooseCityMode=!isLaboratory&&focusCity===true;
  aside.classList.toggle('hub-city-picker',chooseCityMode);
  aside.classList.toggle('hub-only-settings',!isLaboratory&&!chooseCityMode);
  label(drawerTitle,chooseCityMode?'Scegli una città':'Impostazioni');
  document.body.classList.add('hub-drawer-open');stage.inert=true;aside.inert=false;aside.hidden=false;
  aside.setAttribute('role','dialog');aside.setAttribute('aria-modal','true');aside.setAttribute('aria-labelledby',drawerTitle.id);
  backdrop.hidden=false;menu.setAttribute('aria-expanded','true');
  (chooseCityMode?$('citySelect'):closeDrawerButton)?.focus();
 }
 function closeDrawer(){
  if(!document.body.classList.contains('hub-drawer-open'))return;
  document.body.classList.remove('hub-drawer-open');aside.inert=true;aside.hidden=true;stage.inert=previousStageInert;
  aside.removeAttribute('role');aside.removeAttribute('aria-modal');backdrop.hidden=true;menu.setAttribute('aria-expanded','false');
  if(!stage.inert)(stage.contains(drawerFocus)?drawerFocus:menu).focus();
  requestAnimationFrame(()=>map.invalidateSize());
 }
 function showWelcome(){
  openDialog('home',tr('Come funziona?'));
  dialog.append(el('p','',ShowcaseUI.t('welcome')),el('p','showcase-home-note',tr('Città in anteprima: dati di gioco dimostrativi.')));
  const actions=el('div','showcase-home-actions'),more=el('div','showcase-home-more');
  actions.append(button(ShowcaseUI.t('find'),showFind,'showcase-primary'),button(ShowcaseUI.t('explore'),showExplore,'showcase-secondary'));
  more.append(button(ShowcaseUI.t(window.CommunityContact?.instagram?'request':'pending'),()=>{closeDialog();ShowcaseUI.openRequest();}));
  dialog.append(actions,more);
 }
 function showFind(){
  returnFocus=input;closeDialog();searchOpen(true);input.focus();input.select();
  if(input.value.trim())void renderSearch();
 }
 // Resolve a requested service against the city the player actually picked.
 // A tap elsewhere cancels it, including during a slow directory response.
 function chooseFor(tab){
  $('v4Panel').hidden=true;
  requestedPanel={tab};input.value='';input.placeholder=tr('Scegli una città');
  showFind();
 }
 function presentService(){
  const target=arrival;
  if(!target||WorldStream.caption?.id!==target.id)return;
  arrival=null;
  WorldStream.menu();
  if(target.tab==='shop')openCityDirectory('shop');
  else openPublicWorks();
 }
 function showExplore(){
  openDialog('explore',ShowcaseUI.t('explore'));
  dialog.append(el('p','',SitePrivacy.ui('explore_help')));
  const field=el('input','start-country-filter');
  field.type='search';field.placeholder=SitePrivacy.ui('country_search');field.setAttribute('aria-label',field.placeholder);
  const list=el('div','start-country-list'),notice=el('p','showcase-status');
  list.setAttribute('aria-label',field.placeholder);notice.setAttribute('role','status');
  const locale=GameI18n.locale;
  const countries=[...WorldAtlas.countries.values()]
   .map(c=>({code:c.code,name:GameI18n.country(c.code,c.name)}))
   .sort((a,b)=>a.name.localeCompare(b.name,locale));
  function render(){
   const matches=field.value.trim()?new Set(WorldSearch.searchCountries(field.value,300).map(c=>c.code)):null;
   const visible=matches?countries.filter(c=>matches.has(c.code)):countries;
   list.replaceChildren();
   for(const country of visible){
    const choice=button(country.name,async()=>{
     if(list.getAttribute('aria-busy')==='true')return;
     list.setAttribute('aria-busy','true');notice.textContent=WorldSearch.t('loading');
     try{
      await WorldSearch.showCountry(country.code);
      if(!dialog.open||currentDialog!=='explore'||!field.isConnected)return;
      returnFocus=enterButton;closeDialog();openDrawer(true);
     }
     catch{notice.textContent=WorldSearch.t('error');}
     finally{list.removeAttribute('aria-busy');}
    });
    choice.dir='auto';list.append(choice);
   }
   if(!visible.length)list.append(el('p','',WorldSearch.t('empty')));
  }
  field.oninput=render;
  field.addEventListener('keydown',event=>{if(event.key==='Enter'&&list.childElementCount===1)list.querySelector('button')?.click();});
  dialog.append(field,list,notice);render();field.focus();
 }
 function goHome(){previewCityId=null;closeDrawer();closeDialog();closeResults();input.value='';$('v4Panel').hidden=true;$('card').style.display='none';if(active)back();WorldSearch.clearCountry();manualCityNavigation=true;suppressMapEntry=true;try{map.setView([18,0],2);}finally{manualCityNavigation=false;suppressMapEntry=false;}const url=new URL(location.href);url.searchParams.delete('city');url.searchParams.delete('country');url.searchParams.delete('home');url.searchParams.delete('lot');history.replaceState(history.state,'',url);setActiveTab('world');sync();}
 function hasCityContext(){
  if(window.WorldStream?.enabled)return !!WorldStream.caption;
  if(active)return true;
  if(WorldSearch.getSelectedCountry())return false;
  return previewCityId===currentCity.id||manualCityNavigation||(map.getZoom()>=8&&map.getBounds().contains([currentCity.lat,currentCity.lng]));
 }
 function activateMainAction(){if(window.WorldStream?.enabled)return WorldStream.overview();if(!hasCityContext()){if(WorldSearch.getSelectedCountry())openDrawer(true);else showExplore();return;}$('v4Panel').hidden=true;closeResults();$(active?'back':'enter').click();}
 function showCity(){openDialog('city',GameI18n.city(currentCity));window.MundoExplore?.cityStar(dialog);dialog.append(label(el('p'),'La città in un colpo d’occhio'));const stats=el('div','hub-dashboard-stats');for(const [value,text]of [[count,'Case'],[cityStates.get(currentCity.id)?.shops??shopPurchases.length,'Attività'],[PUBLIC_STEPS.filter(s=>count>=s.at).length,'Opere']]){const box=el('div');box.append(el('strong','',value.toLocaleString(window.GameI18n?.locale||'it')),label(el('small'),text));stats.append(box);}dialog.append(stats);
  if(window.CityJourney?.dailyButton)dialog.append(CityJourney.dailyButton(currentCity,closeDialog));
  const next=PUBLIC_STEPS.find(s=>s.at>count),progress=el('div','hub-progress');progress.append(el('strong','',tr(next?.name||'Strutture e obiettivi')));if(next){progress.append(el('p','',count.toLocaleString()+' / '+next.at.toLocaleString()+' '+tr('Case')));const bar=el('progress');bar.max=next.at;bar.value=count;bar.setAttribute('aria-label',tr(next.name));progress.append(bar);}dialog.append(progress);
  const cards=el('div','hub-action-grid');for(const [tab,text,sub,action]of [['home','La mia casa','Nome utente',()=>openV4('home')],['shop','Attività','Esplora le attività',()=>openCityDirectory('shop')],['works','Opere','Strutture e obiettivi',()=>openPublicWorks()],['ranking','Classifica','Classifica',()=>openV4('ranking')],['avatar','Il mio personaggio','Nome utente',()=>openV4('avatar')],['world','Scegli una città','Esplora il mondo',openDrawer]]){const b=el('button');b.type='button';const icon=document.querySelector('[data-v4="'+tab+'"] .mc-symbol');if(icon)b.append(icon.cloneNode(true));b.append(label(el('strong'),text),label(el('small'),sub));b.onclick=()=>{closeDialog();action();};cards.append(b);}dialog.append(cards,label(el('p','hub-guide-note'),'Città in anteprima: dati di gioco dimostrativi.'));
 }
 function showHelp(){showWelcome();}
 let timer,searchRequest=0;
 const searchStatus=el('span','hub-visually-hidden');searchStatus.setAttribute('role','status');searchArea.append(searchStatus);
 results.setAttribute('role','region');
 function showSearchMessage(key){const message=WorldSearch.t(key);results.replaceChildren(el('p','',message));searchStatus.textContent=message;results.hidden=false;input.setAttribute('aria-expanded','true');}
 function openResult(type,item){
  if(window.CityJourney)return CityJourney.chosen(type,item);
  if(type==='person')return WorldSearch.openResident(item);
  if(type==='country')return WorldSearch.showCountry(item.code);
  return WorldSearch.openCity(item);
 }
 async function runSearchAction(action){const fromResults=results.contains(document.activeElement);closeResults();try{
   const request=requestedPanel;
   const result=await action();
   if(request!==requestedPanel)return;
   if(request){
    cancelPanel();
    if(result?.type==='city'){
     arrival={id:result.id,tab:request.tab};
     presentService();
    }
   }
   searchOpen(false);if(fromResults&&document.activeElement===document.body)(hasCityContext()?cityButton:enterButton).focus({preventScroll:true});}catch(e){console.warn('Ricerca',e);showSearchMessage('error');if(fromResults)input.focus();}}
 async function renderSearch(submit=false){
  const request=++searchRequest,raw=input.value.trim(),q=raw.replace(/^@/,'');
  if(!q){
   closeResults();
   if(!raw&&window.CityJourney?.suggestions(results,runSearchAction,renderSearch)){
    results.hidden=false;input.setAttribute('aria-expanded','true');
   }
   return;
  }
  showSearchMessage('loading');results.setAttribute('aria-busy','true');
  try{
   const onlyPeople=raw.startsWith('@');
   const [remote,cities]=await Promise.all([
    (window.CommunityHomes?.search(q)||Promise.resolve([])).catch(()=>[]),
    onlyPeople||(!submit&&[...q].length<2&&!/\p{Script=Han}/u.test(q))?[]:WorldSearch.searchCities(q,6)
   ]);
   const people=[...new Map([...remote,...WorldSearch.searchResidents(q)].map(h=>[h.user.toLowerCase(),h])).values()];
   const countries=onlyPeople?[]:WorldSearch.searchCountries(q,3);
   if(request!==searchRequest||input.value.trim()!==raw)return;
   let choose=false;
   if(submit===true){
    const person=people.find(h=>h.user.toLowerCase()===q.toLowerCase());
    if(person)return runSearchAction(()=>openResult('person',person));
    const country=countries.find(c=>WorldSearch.countryExact(c,q));
    if(country)return runSearchAction(()=>openResult('country',country));
    const exact=cities.filter(c=>WorldSearch.cityExact(c,q));
    if(exact.length===1)return runSearchAction(()=>openResult('city',exact[0]));
    choose=exact.length>1;
   }
   // Show exact names above partial matches (e.g. Roma before Romania).
   const items=[],partial=[];
   function add(exact,...row){(exact?items:partial).push(row);}
   for(const h of people)add(h.user.toLowerCase()===q.toLowerCase(),'🏡','@'+h.user,GameI18n.city(h),()=>openResult('person',h));
   for(const c of countries)add(WorldSearch.countryExact(c,q),WorldAtlas.flag(c.code),GameI18n.country(c.code,c.name),WorldSearch.t('country'),()=>openResult('country',c));
   for(const c of cities){
    const country=GameI18n.country(c.countryCode,WorldAtlas.countries.get(c.countryCode)?.name||c.countryCode);
    const title=GameI18n.city(c),area=GameI18n.region(c.countryCode,c.region);
    const extra=c.tie&&c.population?c.population.toLocaleString(GameI18n.locale)+' '+tr('abitanti'):'';
    const subtitle=[area!==title&&area,country,extra].filter(Boolean).join(' · ');
    add(WorldSearch.cityExact(c,q),WorldAtlas.flag(c.countryCode),title,subtitle,()=>openResult('city',c),c);
   }
   items.push(...partial);
   results.replaceChildren();results.removeAttribute('aria-busy');
   results.scrollTop=0;
   searchStatus.textContent=choose?tr('Scegli una città'):'';
   if(choose)results.append(el('h3','xp-kicker',tr('Scegli una città')));
   for(const [icon,title,subtitle,action,city] of items){
    const row=el('button'),glyph=el('span'),text=el('span');
    glyph.append(icon);
    row.type='button';glyph.setAttribute('aria-hidden','true');text.dir='auto';
    text.append(el('strong','',title),el('small','',subtitle));
    row.append(glyph,text);
    if(city&&window.CityUI?.landscape){
     row.className='mj-result';
     row.append(CityUI.landscape(WorldAtlas.byId.get(city.id)||city,null,true));
    }
    row.onclick=()=>void runSearchAction(action);results.append(row);
   }
   if(!items.length)showSearchMessage([...q].length<2&&!onlyPeople?'hint':'empty');
  }catch{
   if(request===searchRequest){results.removeAttribute('aria-busy');showSearchMessage('error');}
  }
 }
 input.addEventListener('focus',()=>{searchOpen(true);if(!input.value.trim())void renderSearch()});
 input.addEventListener('click',()=>{searchOpen(true);if(results.hidden)void renderSearch()});
 input.addEventListener('input',()=>{searchOpen(true);searchRequest++;clearTimeout(timer);timer=setTimeout(()=>void renderSearch(),160);});input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&!results.hidden&&results.querySelector('button')){e.preventDefault();results.querySelector('button').focus();}if(e.key==='Escape'){e.preventDefault();closeResults();searchOpen(false);if(smallView.matches)findButton.focus()}});
 results.addEventListener('keydown',e=>{const buttons=[...results.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);if(e.key==='Escape'){e.stopPropagation();closeResults();input.focus();}if(e.key==='ArrowDown'&&buttons.length){e.preventDefault();buttons[(index+1)%buttons.length]?.focus();}if(e.key==='ArrowUp'){e.preventDefault();if(index===0)input.focus();else buttons[index-1]?.focus();}});
 form.addEventListener('submit',event=>{
  event.preventDefault();clearTimeout(timer);
  if(!input.value.trim().replace(/^@/,'')){input.focus();return}
  void renderSearch(true);
 });
 document.addEventListener('pointerdown',e=>{if(!searchArea.contains(e.target))closeResults();});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeResults();closeDrawer();}if(e.key==='Tab'&&document.body.classList.contains('hub-drawer-open')){const nodes=[...aside.querySelectorAll('button,input,select,a[href]')].filter(n=>!n.disabled&&n.getClientRects().length),first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
 const nav=document.querySelector('.v4Nav'),tabs=[...nav.querySelectorAll('[data-v4]')];nav.dataset.i18nSkip='true';nav.setAttribute('role','navigation');
 const tabLabels=tabs.map(tab=>tab.querySelector('span')).filter(Boolean);
 for(const node of tabLabels)node.dataset.hubText=node.textContent;
 function setActiveTab(tab){for(const node of tabs){const selected=node.dataset.v4===tab;node.classList.toggle('hub-selected',selected);node.setAttribute('aria-pressed',String(selected));}}
 for(const tab of ['world','home','shop','works','ranking','avatar','directory']){const node=tabs.find(n=>n.dataset.v4===tab);if(node)nav.append(node);}
 for(const node of tabs){const tab=node.dataset.v4;if(!isLaboratory&&tab==='directory')node.hidden=true;node.addEventListener('click',event=>{
  cancelPanel();closeDialog();closeDrawer();closeResults();setActiveTab(tab);
  if(tab==='world'){event.stopImmediatePropagation();goHome();}
  else if(!isLaboratory&&(tab==='home'||(!hasCityContext()&&tab==='avatar'))){event.stopImmediatePropagation();$('v4Panel').hidden=true;if(tab!=='home'||!window.CityUI?.goSaved())showFind();}
  else if(!isLaboratory&&tab==='ranking'&&!hasCityContext()&&window.CityJourney){event.stopImmediatePropagation();CityJourney.boards('world');}
  else if(!isLaboratory&&!hasCityContext()){
   event.stopImmediatePropagation();
   if(window.WorldStream?.enabled&&(tab==='shop'||tab==='works'))chooseFor(tab);
   else activateMainAction();
  }
  else if(!isLaboratory&&tab==='shop'){event.stopImmediatePropagation();openCityDirectory('shop');}
 },true);}
 setActiveTab('world');
 let copiedTimer;
 async function shareCity(){const url=new URL('./',location.href);url.searchParams.set('city',currentCity.id);url.searchParams.set('country',currentCity.countryCode||'AR');url.searchParams.set('lang',window.GameI18n?.locale||'it');if(navigator.share){try{await navigator.share({title:GameI18n.city(currentCity)+' · MundoCity',url:url.href});return;}catch(error){if(error.name==='AbortError')return;}}try{await navigator.clipboard.writeText(url.href);clearTimeout(copiedTimer);shareButton.textContent=tr('Link copiato!');shareButton.dataset.copied=shareButton.textContent;searchStatus.textContent=tr('Link copiato!');copiedTimer=setTimeout(()=>{delete shareButton.dataset.copied;shareButton.textContent=tr('Condividi');searchStatus.textContent='';},2400);}catch{openDialog('share',tr('Condividi questa città'));const field=el('input');field.readOnly=true;field.value=url.href;field.setAttribute('aria-label',tr('Condividi questa città'));dialog.append(field);field.focus();field.select();}}
 function sync(){syncView();window.CityUI?.sync();window.MundoExplore?.update();const locale=GameI18n.locale,format=n=>n.toLocaleString(locale),cityContext=hasCityContext(),place=window.WorldStream?.caption||currentCity,n=cityStates.get(place.id)?.count??place.pop;strip.hidden=!cityContext;shareButton.hidden=!cityContext;cityName.textContent=GameI18n.city(place);cityName.dir='auto';cityCount.textContent=format(n)+' '+tr('Case');const next=PUBLIC_STEPS.find(s=>s.at>n);nextText.textContent=next?tr(next.name)+' · '+format(n)+'/'+format(next.at):tr('Strutture e obiettivi');enterButton.textContent=window.WorldStream?.enabled?tr('Mondo'):active&&cityContext?tr('Torna alla mappa'):cityContext?tr('Entra nel 3D'):WorldSearch.getSelectedCountry()?tr('Scegli una città'):ShowcaseUI.t('explore');
  enterButton.title=enterButton.textContent;shareButton.title=tr('Condividi');
  enterButton.setAttribute('aria-label',enterButton.title);
  shareButton.setAttribute('aria-label',shareButton.title);
  window.CityUI?.arrival(cityContext&&!active,launch,showCity);
  attachSettings();
 }
 const compactDock=matchMedia('(max-width:385px)');
 const shortTabs={
  it:['Mondo','Casa','Attività','Opere','Classifica','Avatar'],
  en:['World','Home','Shops','Works','Ranks','Avatar'],
  es:['Mundo','Casa','Tiendas','Obras','Ranking','Avatar'],
  fr:['Monde','Maison','Boutiques','Projets','Top','Avatar'],
  'pt-BR':['Mundo','Casa','Lojas','Obras','Ranking','Avatar'],
  de:['Welt','Haus','Läden','Bauten','Rang','Avatar'],
  ar:['العالم','بيتي','متاجر','مشاريع','الترتيب','شخصيتي'],
  ja:['世界','家','お店','施設','順位','アバター'],
  'zh-Hans':['世界','家','商店','设施','排名','角色'],
  id:['Dunia','Rumah','Toko','Proyek','Peringkat','Avatar']
 };
 function fitDock(){
  const titles=shortTabs[GameI18n.locale];
  for(const node of tabLabels){
   const b=node.closest('[data-v4]'),full=tr(node.dataset.hubText);
   const i=['world','home','shop','works','ranking','avatar'].indexOf(b.dataset.v4);
   b.setAttribute('aria-label',full);
   node.textContent=compactDock.matches&&!isLaboratory&&titles?.[i]?titles[i]:full;
  }
 }
 compactDock.addEventListener?.('change',fitDock);
 function refresh(){
  for(const node of [...shell.querySelectorAll('[data-hub-text]'),drawerTitle,languageLabel,citySelectLabel,showSelectedCity,...tabLabels]){
   if(node&&node!==cityButton&&node!==nextButton&&node!==help&&node!==menu)node.textContent=tr(node.dataset.hubText);
  }
  input.placeholder=tr(requestedPanel?'Scegli una città':'Città, paese o @nome');
  input.setAttribute('aria-label',tr('@nomeutente, città o paese'));
  results.setAttribute('aria-label',tr('Cerca'));
  for(const [button,key] of [[help,'Come funziona?'],[menu,'Impostazioni']]){
   button.title=tr(key);button.setAttribute('aria-label',button.title);
  }
  closeDrawerButton.setAttribute('aria-label',tr('Chiudi'));
  backdrop.setAttribute('aria-label',tr('Chiudi'));
  exploreLink.textContent=ShowcaseUI.t('explore');
  nav.setAttribute('aria-label',tr('Navigazione del gioco'));
  fitDock();
  brand.title=ShowcaseUI.t('home_label');
  brand.setAttribute('aria-label',brand.title);
  sync();
  if(currentDialog==='home')showWelcome();
  else if(currentDialog==='explore')showExplore();
  else if(currentDialog==='city')showCity();
  if(!results.hidden)void renderSearch();
 }
 const observer=new MutationObserver(sync);for(const id of ['counter','currentCityName'])observer.observe($(id),{childList:true,subtree:true,characterData:true});new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});window.GameI18n?.onChange(refresh);
 map.on('moveend',sync);
 if(!isLaboratory){
  window.CityUI?.init({stage,nav,tr,showFind});
  window.MundoExplore?.init({stage,setPanorama,searchOpen,closeResults,closeDialog,closeDrawer});
 }
 document.body.classList.add('game-hub');refresh();requestAnimationFrame(()=>map.invalidateSize());
 const probe=new URLSearchParams(location.search).get('prova');
 if(!isLaboratory&&(probe==='fluidita'||probe==='traffico'||probe==='c16')){
  const check=document.createElement('script');
  check.src=probe==='c16'?'releases/9.36.1/world-frame-check.js?v=c16.9':probe==='traffico'?'releases/9.36.1/city-traffic-check.js?v=traffic-live1':'releases/9.36.1/city-motion-check.js?v=places1';
  document.head.append(check);
 }
 const params=new URL(location.href).searchParams,cityId=params.get('city'),country=params.get('country');if(!isLaboratory&&window.WorldStream){
  window.addEventListener('world-view',sync);
  window.addEventListener('world-view',presentService);
  // Resolve a panel's administrative address on demand, without moving the map.
  document.addEventListener('click',event=>{
   if(event.target.closest?.('.hub-city-strip,[data-v4],.hub-launch .mc-send'))WorldStream.menu();
  },true);
  void WorldStream.start();
 }else if(!isLaboratory&&!cityId&&!country)requestAnimationFrame(goHome);
 if(cityId&&country&&WorldAtlas.countries.has(country))void WorldAtlas.loadCountry(country).then(()=>{if(WorldAtlas.byId.has(cityId)){const city=WorldAtlas.byId.get(cityId);selectCity(cityId,!params.has('home')&&!params.has('lot'));if(params.has('lot')&&!params.has('home'))void window.CityUI?.openLot(city,Number(params.get('lot')));else if(params.has('home'))void CommunityHomes.byKey(city,params.get('home')).then(ref=>ref&&WorldSearch.openResident(ref)).catch(()=>{});}}).catch(()=>{});else if(country&&WorldAtlas.countries.has(country))void WorldSearch.showCountry(country).catch(()=>{});
 window.CityLoading?.markReady();
})();

