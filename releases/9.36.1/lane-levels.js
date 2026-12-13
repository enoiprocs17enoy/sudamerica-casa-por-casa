// Loaded only from a shop card or direct comparison link. State is local to this
// view. Never put preview points, tiers or finishes in the progress maps.
window.LaneLevels=(()=>{
 const qs=()=>new URLSearchParams(location.search);
 const words={
  it:['Simulazione','Inquadra','Esci dalla simulazione','Livello','Alimentari','Bar','Ristorante','Libreria'],
  en:['Preview','Focus','Exit preview','Level','Grocer','Café','Restaurant','Bookshop'],
  es:['Simulación','Centrar','Salir de la simulación','Nivel','Supermercado','Café','Restaurante','Librería'],
  fr:['Aperçu','Cadrer','Quitter l’aperçu','Niveau','Épicerie','Café','Restaurant','Librairie'],
  pt:['Simulação','Focar','Sair da simulação','Nível','Mercado','Café','Restaurante','Livraria'],
  de:['Vorschau','Ansicht','Vorschau verlassen','Stufe','Supermarkt','Café','Restaurant','Buchladen'],
  ar:['معاينة','عرض','إغلاق المعاينة','المستوى','بقالة','مقهى','مطعم','مكتبة'],
  ja:['プレビュー','表示','プレビューを終了','レベル','食料品店','カフェ','レストラン','書店'],
  zh:['模拟','查看','退出模拟','等级','超市','咖啡馆','餐厅','书店'],
  id:['Simulasi','Fokus','Keluar dari simulasi','Tingkat','Toko pangan','Kafe','Restoran','Toko buku']
 };
 const views={it:['Retro','Fronte'],en:['Back','Front'],es:['Atrás','Frente'],fr:['Arrière','Façade'],
  pt:['Fundos','Frente'],de:['Hinten','Vorne'],ar:['خلف','واجهة'],ja:['裏','正面'],zh:['后面','正面'],id:['Belakang','Depan']};
 let view;
 function progress(shop,value){
  if(!view||!view.shops.includes(shop))return value;
  return {...value,points:HOUSE_TIERS[view.level-1].min,premium:view.premium};
 }
 function focus(shop,front){
  const portrait=innerWidth<innerHeight,sign=shop.lz?1:-1;
  if(front){
   target={x:shop.x,y:3.1,z:shop.z+sign*17};
   distance=portrait?Math.max(48,27*innerHeight/innerWidth):34;
   azimuth=sign>0?.29:Math.PI+.29;
   elevation=.49;
   return;
  }
  target={x:shop.x-2,y:1,z:blockAxis(shop.row,'z')+sign*11};
  distance=portrait?Math.max(62,34*innerHeight/innerWidth):51;
  azimuth=sign>0?Math.PI-(portrait?.48:1.03):(portrait?.48:1.03);
  elevation=portrait?1.03:.91;
 }
 function clearLink(url){
  for(const key of ['livello','premium','negozio','vista'])url.searchParams.delete(key);
 }
 function leave(resetLink=false){
  if(!view)return;
  if(resetLink){
   const url=new URL(location.href);
   clearLink(url);history.replaceState(history.state,'',url);
  }
  view.language.disconnect();
  view.panel.remove();document.body.classList.remove('mc-level-test');
  view=null;
 }
 function start(site,interactive=false){
  leave();
  const q=qs();
  if(!interactive&&(!/^[1-8]$/.test(q.get('livello'))||q.get('vista')!=='alimentari'))return;
  const initial=shopProgressFor(site.anchor);
  const panel=document.createElement('section');
  panel.id='mcShopTest';panel.dataset.i18nSkip='true';
  panel.innerHTML=`<style>
   .mc-level-test .hub-search-area,.mc-level-test .hub-city-strip{display:none!important}
   #mcShopTest{position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:810;
    width:min(440px,calc(100% - 440px));padding:7px;background:#fffdf6;color:#19352e;
    border-radius:20px;box-shadow:0 3px 14px #20124136;border:1px solid #e6decb;font:700 13px system-ui}
   #mcShopTest>div{display:flex;align-items:center;gap:4px}
   #mcShopTest button,#mcShopTest select{min-width:0;min-height:36px;font:inherit;color:inherit;
    background:#f3efe3;border:0;border-radius:12px;padding:4px 8px;cursor:pointer;box-shadow:none}
   #mcShopTest select{flex:1}
   #mcShopTest button[aria-pressed=true]{background:#ffd450;color:#241140}
   #mcShopTest button:disabled,#mcShopTest select:disabled{opacity:.68}
   #mcShopTest .steps{margin-top:5px}
   #mcShopTest .steps button{padding:0;flex:1;font-size:15px}
   #mcShopTest .close{font-size:21px;min-width:34px}
   #mcShopTest strong{padding:0 5px;color:#562593;font-size:12px}
   @media(max-width:820px){#mcShopTest{top:calc(max(12px,env(safe-area-inset-top)) + 55px);width:min(440px,96%) }}
   @media(max-width:425px){#mcShopTest strong{display:none}}
   @media(max-height:460px){#mcShopTest{top:6px;max-width:calc(100% - 330px);min-width:280px}#mcShopTest strong{display:none}}
  </style>
  <div><strong></strong><select></select><button type="button">Base</button><button type="button">Premium</button><button type="button" class="close">×</button></div>
  <div class="steps"></div>`;
  const select=panel.querySelector('select'),[base,premium,close]=panel.querySelectorAll('button');
  const steps=panel.querySelector('.steps');
  const state=view={shops:site.shops,level:interactive?0:+q.get('livello'),premium:q.get('premium')==='1',panel};
  const items=[site.anchor,...site.shops.filter(s=>s!==site.anchor)];
  function refresh(){
   for(const b of steps.children)b.setAttribute('aria-pressed',String(+b.textContent===state.level));
   base.setAttribute('aria-pressed',String(!state.premium));
   premium.setAttribute('aria-pressed',String(state.premium));
  }
  async function change(level,upgraded){
   if(view!==state||pendingRebuildPromise||cityBuildDepth||state.busy)return;
   if(level===state.level&&upgraded===state.premium)return;
   const url=new URL(location.href);
   $('card').style.display='none';
   if(!level){
    leave();clearLink(url);
   }else{
    state.level=level;state.premium=upgraded;state.busy=true;
    url.searchParams.set('country',currentCity.countryCode);url.searchParams.set('city',currentCity.id);
    url.searchParams.set('vista','alimentari');url.searchParams.set('negozio',site.anchor.id);
    url.searchParams.set('livello',level);url.searchParams.set('premium',upgraded?'1':'0');
    for(const node of panel.querySelectorAll('button,select'))node.disabled=true;
    refresh();
   }
   history.replaceState(history.state,'',url);
   try{await rebuild()}finally{
    state.busy=false;
    for(const node of panel.querySelectorAll('button,select'))node.disabled=false;
   }
  }
  for(let i=1;i<=8;i++){
   const b=document.createElement('button');b.type='button';b.textContent=i;
   b.onclick=()=>change(i,state.premium);steps.append(b);
  }
  function language(){
   const lang=document.documentElement.lang.split('-')[0];
   const [label,center,exit,level,...names]=words[lang]||words.it;
   const value=select.value||'0';
   panel.setAttribute('aria-label',label);panel.querySelector('strong').textContent=label;
   close.title=exit;close.setAttribute('aria-label',exit);
   select.setAttribute('aria-label',center);
   select.replaceChildren(...(views[lang]||views.it).flatMap((side,k)=>
    items.map((s,i)=>{
     const kind=s.id%shopStyles.length;
     const name=s.id%24===14?'Pizzeria':names[kind<2?1-kind:kind]||window.GameI18n?.t(s.business)||s.business;
     return new Option(side+' · '+name,k*items.length+i);
    })));
   select.value=value;
   for(const b of steps.children)b.setAttribute('aria-label',level+' '+b.textContent);
  }
  state.language=new MutationObserver(language);
  state.language.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  select.onchange=()=>{clearResidentFocus();focus(items[+select.value%items.length],+select.value>=items.length);updateCamera()};
  base.onclick=()=>change(state.level,false);premium.onclick=()=>change(state.level,true);
  close.onclick=()=>change(0,false);
  language();refresh();
  document.body.classList.add('mc-level-test');document.body.append(panel);
  if(interactive){
   clearResidentFocus();focus(site.anchor,false);updateCamera();
   return change(houseTier(initial.points)+1,initial.premium);
  }
 }
 return {start,leave,progress,preview:site=>start(site,true)};
})();
