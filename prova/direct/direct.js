// Standalone guided tour. Only fixed choices are displayed and only the
// synthetic home's enumerated properties can pass to the 3D preview.
(()=>{
'use strict';
const languages=[
 ['it','it','Italiano'],['en','gb','English'],['es','es','Español'],['fr','fr','Français'],
 ['pt-BR','br','Português'],['de','de','Deutsch'],['ar','sa','العربية'],['ja','jp','日本語'],
 ['zh-Hans','cn','中文'],['id','id','Bahasa Indonesia']
];
const places=[
 ['gn-3173435','IT','Milano','Milan','Milán','ميلانو','ミラノ','米兰'],
 ['gn-3169070','IT','Roma','Rome','Rom','روما','ローマ','罗马'],
 ['gn-3172394','IT','Napoli','Naples','Nápoles','Neapel','نابولي','ナポリ','那不勒斯'],
 ['gn-3165524','IT','Torino','Turin','Turín','Turim','تورينو','トリノ','都灵'],
 ['gn-3178197','IT','Conegliano','كونيليانو','コネリアーノ','科内利亚诺'],
 ['ar-mar-del-plata','AR','Mar del Plata','مار دل بلاتا','マル・デル・プラタ','马德普拉塔'],
 ['gn-2661567','CH','Bellinzona','بيلينزونا','ベッリンツォーナ','贝林佐纳']
];
const countries={
 IT:['Italia','Italy','Italie','Italien','إيطاليا','イタリア','意大利'],
 AR:['Argentina','Argentine','Argentinien','الأرجنتين','アルゼンチン','阿根廷'],
 CH:['Svizzera','Switzerland','Suiza','Suisse','Suíça','Schweiz','سويسرا','スイス','瑞士','Swiss']
};
const layouts=['garden','court','urban'];
const paints=['#e6cba0','#e9e7df','#d9a99c','#a0bfc3','#aec8a4','#d7a078','#b4b9b7','#c28c82'];
const lawns=['#84ac82','#72a56b','#91ad70','#65936b'];
const copy={
 it:[
  'Direct simulato|Inizio|Prova locale · Nessun invio a Instagram|Invia|Scegli una risposta o scrivila qui|Usa solo le opzioni di prova. Evita dati personali e codici.|Scegli un tasto qui sotto o scrivi esattamente il suo testo.',
  'Ciao! Dove vuoi la tua prima casa di prova?|Vuoi creare la tua casa di prova a {city}?|Confermo|Cambia città|Ecco la tua casa di prova a {city}.|Vedi la casa in 3D|Personalizza|Forma della casa|Colore della casa|Prato|Trasloca|Per traslocare ti serve già una casa. Puoi creare la prima scegliendo una città.|Dove vuoi trasferire la tua casa?|Spostare la stessa casa da {from} a {city}?|Annulla',
  'Assistenza|Vuoi provare a chiedere una verifica? È una simulazione sul tuo dispositivo.|Chiedi verifica|Ecco come apparirebbe la tua richiesta. Nessun messaggio è stato inviato al team.|Torna alla casa|Scegli una lingua|Le scelte durano solo in questa pagina.',
  'Con giardino|Corte|Urbana','Crema|Bianco|Rosa|Azzurro|Verde salvia|Ocra|Grigio|Terracotta','Naturale|Intenso|Chiaro|Bosco'
 ],
 en:[
  'Simulated Direct|Start|Local demo · Nothing sent to Instagram|Send|Pick or type a reply|Use the demo options only. Avoid personal details and codes.|Choose a button below or type its exact text.',
  'Hi! Where would you like your first demo home?|Create your demo home in {city}?|Confirm|Change city|Here’s your demo home in {city}.|View home in 3D|Customize|Home layout|House color|Lawn|Move home|You need a home before you can move it. Choose a city to create your first one.|Where would you like to move?|Move the same home from {from} to {city}?|Cancel',
  'Support|Try requesting a review? This is a simulation on your device.|Request review|This is how your request would appear. Nothing was sent to our team.|Back to home|Choose a language|Your choices will only last on this page.',
  'With garden|Courtyard|Urban','Cream|White|Pink|Sky blue|Sage|Ochre|Gray|Terracotta','Natural|Deep green|Light green|Forest'
 ],
 es:[
  'Direct simulado|Inicio|Prueba local · Sin envíos a Instagram|Enviar|Elige o escribe una respuesta|Usa solo las opciones de prueba. Evita datos personales y códigos.|Elige un botón o escribe su texto exacto.',
  '¡Hola! ¿Dónde quieres tu primera casa de prueba?|¿Quieres crear tu casa de prueba en {city}?|Confirmo|Cambiar ciudad|Aquí tienes tu casa de prueba en {city}.|Ver la casa en 3D|Personalizar|Forma de la casa|Color de la casa|Césped|Mudanza|Necesitas una casa para mudarte. Elige una ciudad para crear la primera.|¿Adónde quieres mudarte?|¿Trasladar la misma casa de {from} a {city}?|Cancelar',
  'Asistencia|¿Quieres probar cómo pedir una revisión? Es una simulación en tu dispositivo.|Pedir revisión|Así aparecería tu solicitud. No se envió ningún mensaje al equipo.|Volver a la casa|Elige un idioma|Tus elecciones solo duran en esta página.',
  'Con jardín|Patio|Urbana','Crema|Blanco|Rosa|Celeste|Verde salvia|Ocre|Gris|Terracota','Natural|Intenso|Claro|Bosque'
 ],
 fr:[
  'Direct simulé|Début|Démo locale · Aucun envoi à Instagram|Envoyer|Choisissez ou tapez une réponse|Utilisez les choix proposés. Évitez les codes et données personnelles.|Choisissez un bouton ou tapez son texte exact.',
  'Bonjour ! Où souhaitez-vous votre première maison de démonstration ?|Créer votre maison de démonstration à {city} ?|Je confirme|Changer de ville|Voici votre maison de démonstration à {city}.|Voir la maison en 3D|Personnaliser|Forme de la maison|Couleur de la maison|Pelouse|Déménager|Il faut une maison pour déménager. Choisissez une ville pour créer la première.|Où souhaitez-vous déménager ?|Déplacer la même maison de {from} à {city} ?|Annuler',
  'Assistance|Essayer de demander une vérification ? La simulation reste sur cet appareil.|Demander une vérification|Voici un exemple de demande. Aucun message envoyé à notre équipe.|Revenir à la maison|Choisissez une langue|Vos choix se limitent à cette page.',
  'Avec jardin|Cour|Urbaine','Crème|Blanc|Rose|Bleu ciel|Vert sauge|Ocre|Gris|Terre cuite','Naturelle|Intense|Claire|Forêt'
 ],
 'pt-BR':[
  'Direct simulado|Início|Teste local · Nada enviado ao Instagram|Enviar|Escolha ou digite uma resposta|Use apenas as opções de teste. Evite dados pessoais e códigos.|Escolha um botão ou digite o texto exato dele.',
  'Olá! Onde quer sua primeira casa de teste?|Criar sua casa de teste em {city}?|Confirmo|Mudar de cidade|Aqui está sua casa de teste em {city}.|Ver casa em 3D|Personalizar|Forma da casa|Cor da casa|Gramado|Mudar de casa|Você precisa de uma casa para se mudar. Escolha uma cidade para criar a primeira.|Para onde deseja se mudar?|Transferir a mesma casa de {from} para {city}?|Cancelar',
  'Suporte|Quer testar um pedido de verificação? É uma simulação no seu dispositivo.|Pedir verificação|Seu pedido apareceria assim. Nada foi enviado à equipe.|Voltar à casa|Escolha um idioma|Suas escolhas só valem nesta página.',
  'Com jardim|Pátio|Urbana','Creme|Branco|Rosa|Azul claro|Verde sálvia|Ocre|Cinza|Terracota','Natural|Intenso|Claro|Floresta'
 ],
 de:[
  'Direct-Simulation|Start|Lokale Demo · Kein Versand an Instagram|Senden|Antwort wählen oder eintippen|Nur Testoptionen verwenden. Keine persönlichen Daten oder Codes.|Wähle eine Schaltfläche oder gib ihren genauen Text ein.',
  'Hallo! Wo möchtest du dein erstes Testhaus bauen?|Dein Testhaus in {city} bauen?|Ich bestätige|Stadt ändern|Hier ist dein Testhaus in {city}.|Haus in 3D ansehen|Anpassen|Hausform|Hausfarbe|Rasen|Umziehen|Zum Umziehen brauchst du ein Haus. Wähle eine Stadt für dein erstes Haus.|Wohin möchtest du umziehen?|Dasselbe Haus von {from} nach {city} versetzen?|Abbrechen',
  'Hilfe|Eine Überprüfung ausprobieren? Die Simulation bleibt auf deinem Gerät.|Prüfung anfragen|So würde deine Anfrage aussehen. Das Team erhält keine Nachricht.|Zurück zum Haus|Sprache wählen|Deine Auswahl gilt nur auf dieser Seite.',
  'Mit Garten|Innenhof|Städtisch','Creme|Weiß|Rosa|Hellblau|Salbei|Ocker|Grau|Terrakotta','Natürlich|Kräftig|Hell|Wald'
 ],
 ar:[
  'محاكاة الرسائل|البداية|تجربة محلية · لن نرسل شيئًا إلى إنستغرام|إرسال|اختر ردًا أو اكتبه|استخدم خيارات التجربة فقط وتجنب البيانات الشخصية والرموز.|اختر زرًا أو اكتب نصه بالضبط.',
  'مرحبًا! أين تريد أول منزل تجريبي لك؟|هل تريد إنشاء منزلك التجريبي في {city}؟|أؤكد|تغيير المدينة|هذا منزلك التجريبي في {city}.|عرض المنزل ثلاثي الأبعاد|تخصيص|شكل المنزل|لون المنزل|العشب|نقل المنزل|تحتاج إلى منزل أولًا لنقله. اختر مدينة لإنشاء منزلك الأول.|إلى أين تريد نقل منزلك؟|نقل المنزل نفسه من {from} إلى {city}؟|إلغاء',
  'الدعم|هل ترغب في تجربة طلب مراجعة؟ هذه محاكاة على جهازك.|طلب مراجعة|هكذا سيبدو طلبك. لم يتم إرسال أي رسالة للفريق.|العودة للمنزل|اختر اللغة|خياراتك متاحة في هذه الصفحة فقط.',
  'مع حديقة|فناء|حضري','كريمي|أبيض|وردي|سماوي|أخضر فاتح|مغرة|رمادي|طوبي','طبيعي|داكن|فاتح|غابة'
 ],
 ja:[
  'DMシミュレーション|最初へ|端末内のデモ · Instagramへの送信なし|送信|返信を選択または入力|デモの選択肢のみを使い、個人情報やコードは入力しないでください。|下のボタンを選ぶか、同じ文を入力してください。',
  'こんにちは！最初のデモ用の家はどこに建てますか？|{city}にデモ用の家を建てますか？|確認|都市を変更|{city}のデモ用の家です。|家を3Dで見る|カスタマイズ|家の形|家の色|芝生|引っ越し|引っ越すには家が必要です。都市を選んで最初の家を建てましょう。|どこに引っ越しますか？|今の家を{from}から{city}に移しますか？|キャンセル',
  'サポート|確認依頼を試しますか？この端末内のシミュレーションです。|確認を依頼|依頼の表示例です。チームには送信されていません。|家に戻る|言語を選択|選択内容はこのページ内でのみ有効です。',
  '庭付き|中庭|都市型','クリーム|白|ピンク|水色|セージ|黄土色|グレー|テラコッタ','自然|濃緑|黄緑|森林'
 ],
 'zh-Hans':[
  '私信模拟|开始|本机演示 · 不会发送到 Instagram|发送|选择或输入回复|仅使用演示选项。请勿输入个人信息或代码。|请选择下方按钮或输入按钮上的完整文字。',
  '你好！想在哪里建第一座演示住宅？|在{city}创建演示住宅吗？|确认|更改城市|这是你在{city}的演示住宅。|查看 3D 住宅|个性化|房屋布局|房屋颜色|草坪|搬家|搬家前需要先有住宅。选择城市，创建你的第一座住宅。|想搬去哪里？|将同一座住宅从{from}搬到{city}吗？|取消',
  '帮助|想试试申请核查吗？这只是本机模拟。|申请核查|这是申请示例。没有向团队发送任何消息。|返回住宅|选择语言|所选内容仅在本页有效。',
  '带花园|庭院|城市型','奶油色|白色|粉红色|天蓝色|鼠尾草绿|赭色|灰色|陶土色','自然|深绿|浅绿|森林'
 ],
 id:[
  'Simulasi DM|Mulai|Demo lokal · Tidak dikirim ke Instagram|Kirim|Pilih atau ketik balasan|Gunakan pilihan demo saja. Hindari data pribadi dan kode.|Pilih tombol atau ketik teksnya dengan persis.',
  'Halo! Di mana kamu ingin rumah demo pertamamu?|Buat rumah demo di {city}?|Konfirmasi|Ganti kota|Ini rumah demo kamu di {city}.|Lihat rumah 3D|Sesuaikan|Bentuk rumah|Warna rumah|Rumput|Pindah rumah|Kamu perlu rumah sebelum pindah. Pilih kota untuk rumah pertamamu.|Mau pindah ke mana?|Pindahkan rumah yang sama dari {from} ke {city}?|Batal',
  'Bantuan|Coba minta peninjauan? Ini simulasi di perangkatmu.|Minta peninjauan|Begini tampilan permintaanmu. Tim tidak menerima pesan apa pun.|Kembali ke rumah|Pilih bahasa|Pilihan hanya berlaku di halaman ini.',
  'Dengan taman|Halaman|Perkotaan','Krem|Putih|Merah muda|Biru langit|Hijau sage|Oker|Abu-abu|Terakota','Alami|Pekat|Terang|Hutan'
 ]
};
const $=s=>document.querySelector(s),chat=$('#chat'),log=$('#messages'),answers=$('#answers'),
 input=$('input'),hint=$('#hint'),prefs=new URLSearchParams(location.search);
const store='mc-prova-v43-casa',address='11111111-2222-4333-8444-555555555555';
const place=id=>places.find(row=>row[0]===id);
const normalize=text=>text.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[,，\s]+/g,' ');
function choice(id,shape,paint,lawn){
 if(!place(id)||!layouts.includes(shape)||!Number.isInteger(paint)||paint<0||paint>7||
    !Number.isInteger(lawn)||lawn<0||lawn>3)return null;
 return {city:id,shape,paint,lawn,points:0};
}
function load(){
 try{
  const raw=localStorage.getItem(store);
  if(!raw||raw.length>512)return null;
  const h=JSON.parse(raw);
  return choice(h.city,h.shape,h.paint,h.lawn);
 }catch{return null}
}
let home=load(),saved=!!home;
if(!home&&prefs.has('paint')&&prefs.has('lawn')&&/^[0-7]$/.test(prefs.get('paint'))&&/^[0-3]$/.test(prefs.get('lawn'))){
 home=choice(prefs.get('city'),prefs.get('shape'),Number(prefs.get('paint')),Number(prefs.get('lawn')));
}
function save(value){
 home=value;
 try{localStorage.setItem(store,JSON.stringify(home));saved=true}catch{saved=false}
}
const preferred=languages.find(([code])=>code===prefs.get('lang'));
let lang,ui,flow,help,options,choices=[],version=0,proposed=place(prefs.get('city'));
function localize(code){
 lang=code;
 document.documentElement.lang=lang;
 document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 [ui,flow,help,...options]=copy[lang].map(row=>row.split('|'));
 document.title=ui[0]+' · MundoCity';
 $('#title').textContent=ui[0];$('#restart').textContent=ui[1];
 $('#scope').textContent=ui[2];$('#send').textContent=ui[3];
 input.placeholder=ui[4];input.setAttribute('aria-label',ui[4]);
 $('#back').href='/prova/?lang='+lang;
}
function cityName(row){
 const i=places.indexOf(row);
 if(lang==='ar'||lang==='ja'||lang==='zh-Hans')return row[row.length-({ar:3,ja:2,'zh-Hans':1})[lang]];
 const names={en:['Milan','Rome','Naples','Turin'],es:['Milán','Roma','Nápoles','Turín'],
  fr:['Milan','Rome','Naples','Turin'],de:['Mailand','Rom','Neapel','Turin'],'pt-BR':['Milão','Roma','Nápoles','Turim']};
 return names[lang]?.[i]||row[2];
}
function bubble(text,mine=false){
 const el=document.createElement('div');
 el.className='bubble'+(mine?' me':'');
 el.textContent=text;
 el.lang=lang;el.dir=lang==='ar'?'rtl':'ltr';
 log.append(el);
 while(log.children.length>24)log.firstElementChild.remove();
}
function ask(message,grid=false){
 version++;choices=[];input.value='';
 answers.replaceChildren();answers.className=grid?'grid':'';
 hint.textContent=ui[5];
 bubble(message);
}
function pick(label,fn,{style='',flag,swatch,selected,aliases=[],locale}={}){
 const b=document.createElement('button'),turn=version;
 b.type='button';b.className=style;
 if(locale){b.lang=locale;b.dir=locale==='ar'?'rtl':'ltr'}
 if(flag){
  const icon=document.createElement('img');icon.alt='';
  icon.src='/assets/mondiali/flags/'+flag+'.svg';
  b.append(icon);
 }
 if(swatch){
  const dot=document.createElement('i');dot.style.backgroundColor=swatch;b.append(dot);
 }
 if(selected!==undefined)b.setAttribute('aria-pressed',String(selected));
 const text=document.createElement('span');text.textContent=label;b.append(text);
 b.onclick=()=>{
  if(turn!==version||!b.isConnected)return;
  input.blur();bubble(label,true);fn();
  chat.scrollTop=chat.scrollHeight;
 };
 choices.push({b,words:[label,...aliases].map(normalize)});
 answers.append(b);
}
function language(){
 ask('🌐  '+help[5]+(lang==='en'?'':' · Choose a language'),true);
 for(const [code,flag,label] of languages)pick(label,()=>{
  localize(code);begin();
 },{flag,locale:code});
}
function begin(){
 const city=proposed;proposed=null;
 if(home)return summary();
 if(city)return proposal(city);
 cities();
}
function cities(message){
 ask(message||(home?flow[12]:flow[0]),true);
 for(const row of places){
  if(row[0]===home?.city)continue;
  const names=[cityName(row),...row.slice(2)],countriesForCity=[row[1],...countries[row[1]]];
  const aliases=names.flatMap(name=>[name,...countriesForCity.map(country=>name+' '+country)]);
  pick(names[0],()=>proposal(row),{aliases,flag:row[1].toLowerCase()});
 }
 if(home)pick(flow[14],begin,{style:'secondary wide'});
 else{
  pick(flow[10],()=>cities(flow[11]),{style:'secondary',aliases:lang==='it'?['trasloco','sposta casa']:[]});
  pick(help[0],support,{style:'secondary'});
 }
}
function proposal(row){
 const name=cityName(row);
 const question=(home?flow[13].replace('{from}',cityName(place(home.city))):flow[1]).replace('{city}',name);
 ask(question);
 pick(flow[2],()=>{
  save(home?{...home,city:row[0]}:choice(row[0],'court',1,0));summary();
 },{style:'main'});
 pick(flow[3],()=>cities());
 pick(flow[14],begin,{style:'secondary wide'});
}
function summary(){
 const city=place(home.city);
 const selection=[options[0][layouts.indexOf(home.shape)],options[1][home.paint]];
 if(home.shape==='garden')selection.push(options[2][home.lawn]);
 ask(flow[4].replace('{city}',cityName(city))+'\n'+selection.join(' · '));
 const query=new URLSearchParams({city:city[0],country:city[1],home:address,lang});
 if(!saved){
  for(const key of ['shape','paint','lawn'])query.set(key,home[key]);
  hint.textContent=help[6];
 }
 const link=document.createElement('a');
 link.className='map';link.textContent=flow[5];link.href='/prova/?'+query;
 answers.append(link);
 pick(flow[6],customize,{style:'main'});
 pick(flow[10],()=>cities());
 pick(help[0],support);
 pick(help[5],language,{style:'secondary wide'});
}
function customize(){
 ask(flow[6]+' · '+cityName(place(home.city)));
 pick(flow[7],()=>styles(0));
 pick(flow[8],()=>styles(1));
 if(home.shape==='garden')pick(flow[9],()=>styles(2));
 pick(help[4],begin,{style:'secondary wide'});
}
function styles(field){
 const key=['shape','paint','lawn'][field];
 ask(flow[7+field],true);
 options[field].forEach((label,i)=>{
  const selected=field===0?layouts[i]:i;
  pick(label,()=>{
   save({...home,[key]:selected});summary();
  },{swatch:field===1?paints[i]:field===2?lawns[i]:null,selected:home[key]===selected,aliases:[String(i+1)]});
 });
 pick(flow[14],customize,{style:'secondary wide'});
}
function support(){
 ask(help[1]);
 pick(help[2],()=>{
  ask(help[3]);pick(home?help[4]:ui[1],begin);
 });
 pick(flow[14],begin,{style:'secondary'});
}
$('form').onsubmit=event=>{
 event.preventDefault();
 const value=normalize(input.value);
 input.value='';
 const match=choices.find(c=>c.words.includes(value));
 if(match)match.b.click();
 else{
  input.blur();hint.textContent=ui[6];bubble(ui[6]);
  chat.scrollTop=chat.scrollHeight;
 }
};
function reset(){
 log.replaceChildren();proposed=null;language();chat.scrollTop=0;
}
$('#restart').onclick=reset;
function synchronize(){
 const next=load();
 if((saved||next)&&JSON.stringify(next)!==JSON.stringify(home)){
  home=next;saved=!!next;reset();
 }
}
window.addEventListener('storage',e=>{if(e.key===store||e.key===null)synchronize()});
window.addEventListener('pageshow',e=>{if(e.persisted)synchronize()});
localize(preferred?.[0]||'it');
if(preferred)begin();else language();
})();
