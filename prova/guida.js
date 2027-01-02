// Shortcuts only on the opt-in sample map.
(()=>{
 'use strict';
 const sample=window.MundoProvaTerritorio;
 if(!sample)return;
 const copy={
  it:'Prova|Esplora la demo|Direct simulato|La mia casa|Negozi a Milano|Passaporto|Misura la fluidità|Torna a MundoCity|Le case e gli acquisti sono simulati. Nessun messaggio parte verso Instagram.|Chiudi',
  en:'Demo|Explore the demo|Simulated Direct|My home|Shops in Milan|Passport|Test performance|Back to MundoCity|Homes and purchases are simulated. No messages are sent to Instagram.|Close',
  es:'Prueba|Explora la demo|Direct simulado|Mi casa|Tiendas en Milán|Pasaporte|Medir la fluidez|Volver a MundoCity|Las casas y las compras son simuladas. No se envían mensajes a Instagram.|Cerrar',
  fr:'Démo|Explorer la démo|Direct simulé|Ma maison|Boutiques à Milan|Passeport|Tester la fluidité|Retour à MundoCity|Les maisons et les achats sont simulés. Aucun message envoyé sur Instagram.|Fermer',
  'pt-BR':'Teste|Explorar a demo|Direct simulado|Minha casa|Lojas em Milão|Passaporte|Medir a fluidez|Voltar ao MundoCity|Casas e compras simuladas. Nenhuma mensagem é enviada ao Instagram.|Fechar',
  de:'Demo|Demo erkunden|Direct testen|Mein Haus|Läden in Mailand|Reisepass|Leistung messen|Zurück zu MundoCity|Häuser und Käufe sind simuliert. Keine Nachrichten an Instagram.|Schließen',
  ar:'تجربة|استكشف التجربة|محاكاة الرسائل|منزلي|متاجر ميلانو|جواز السفر|اختبار الأداء|العودة إلى MundoCity|المنازل والمشتريات تجريبية. لن تُرسل رسائل إلى إنستغرام.|إغلاق',
  ja:'体験|デモを探索|DM 体験|マイホーム|ミラノのお店|パスポート|動作を測定|MundoCity に戻る|家や購入はデモ用です。Instagram にメッセージは送信されません。|閉じる',
  'zh-Hans':'体验|探索体验版|模拟私信|我的家|米兰商店|护照|测试流畅度|返回 MundoCity|房屋与购买均为模拟体验。不会向 Instagram 发送消息。|关闭',
  id:'Demo|Jelajahi demo|Simulasi Direct|Rumah saya|Toko di Milan|Paspor|Uji kelancaran|Kembali ke MundoCity|Rumah dan pembelian disimulasikan. Tidak ada pesan yang dikirim ke Instagram.|Tutup'
 };
 const el=(tag,text='')=>{const node=document.createElement(tag);node.textContent=text;return node};
 const launch=el('button'),menu=el('dialog');
 launch.id='sampleLauncher';menu.id='sampleRoutes';
 launch.dataset.i18nSkip=menu.dataset.i18nSkip='true';
 launch.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-labelledby','sampleTitle');
 function render(){
  const lang=GameI18n.locale;
  const [short,title,chat,home,shops,passport,measure,exit,note,close]=(copy[lang]||copy.it).split('|');
  launch.textContent=short;
  menu.lang=lang;menu.dir=lang==='ar'?'rtl':'ltr';
  const heading=el('h2',title),cancel=el('button','×');
  heading.id='sampleTitle';cancel.setAttribute('aria-label',close);cancel.onclick=()=>menu.close();
  const header=el('header');header.append(heading,cancel);
  menu.replaceChildren(header,el('p',note));
  const link=new URL(sample.link,location.href);
  link.searchParams.set('lang',lang);
  const local='/prova/direct/?lang='+encodeURIComponent(lang);
  function row(icon,label,go){
   const item=el(typeof go==='function'?'button':'a');
   if(typeof go==='function')item.onclick=async()=>{menu.close();if(!await go())menu.showModal()};
   else item.href=go;
   const symbol=document.createElementNS('http://www.w3.org/2000/svg','svg');
   const use=document.createElementNS(symbol.namespaceURI,'use');
   use.setAttribute('href','/assets/brand/dock.svg?v=2#'+icon);
   symbol.setAttribute('aria-hidden','true');symbol.append(use);
   item.append(symbol,el('span',label),el('b',menu.dir==='rtl'?'‹':'›'));menu.append(item);
  }
  row('postcard',chat,local);
  row('home',home,link.href);
  row('shop',shops,()=>AttivitaProva.negozi());
  row('journal',passport,()=>AttivitaProva.passaporto());
  link.searchParams.set('misure','1');row('ranking',measure,link.href);
  const leave=el('a',exit);leave.href='/?lang='+encodeURIComponent(lang);menu.append(leave);
 }
 launch.onclick=()=>{render();menu.showModal()};
 menu.addEventListener('click',e=>{if(e.target===menu){const b=menu.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)menu.close()}});
 render();GameI18n.onChange(render);document.body.append(launch,menu);
 const card=document.getElementById('card'),panel=document.getElementById('v4Panel');
 const sync=()=>{launch.hidden=!!(card?.getClientRects().length||panel?.getClientRects().length||
  document.querySelector('dialog[open],.hub-drawer-open,.hub-search-open,.mj-page,.hub-fullscreen'))};
 const observer=new MutationObserver(sync);
 for(const target of [card,panel,document.body])if(target)observer.observe(target,{attributes:true,attributeFilter:['class','style','hidden']});
 observer.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['open']});
 sync();
})();
