(() => {
'use strict';
const foods = [
 ['IT','Pizza','Lasagne','Tiramisù'],['JP','Sushi','Ramen','Tempura'],
 ['MX','Tacos','Tamales','Pozole'],['AR','Empanadas','Asado','Alfajores'],
 ['IN','Dosa','Biryani','Samosa'],['FR','Crêpes','Ratatouille','Quiche'],
 ['BR','Feijoada','Pão de queijo','Brigadeiro'],['ES','Paella','Gazpacho','Churros'],
 ['PE','Ceviche','Lomo saltado'],['US','Hamburger','Pancake'],
 ['GR','Moussaka','Souvlaki'],['MA','Tajine','Pastilla'],
 ['TH','Pad thai','Tom yum'],['CN','Jiaozi','Anatra alla pechinese'],
 ['VN','Phở','Bánh mì'],['TR','Börek','İskender kebab'],
 ['DE','Brezel','Currywurst'],['AT','Strudel','Sachertorte'],
 ['PT','Pastel de nata','Caldo verde'],['KR','Bibimbap','Kimchi'],
 ['AU','Lamington','Meat pie'],['CA','Poutine','Butter tart'],
 ['PH','Adobo','Lumpia'],['ID','Nasi goreng','Rendang'],
 ['CO','Bandeja paisa','Ajiaco'],['EG','Koshari','Ful medames'],
 ['ET','Injera','Doro wat'],['ZA','Bobotie','Bunny chow'],
 ['PL','Pierogi','Bigos'],['HU','Gulasch','Lángos'],
 ['GB','Fish and chips','Shepherd’s pie'],['SE','Köttbullar','Kanelbulle']
];
const country = new Intl.DisplayNames(['it'],{type:'region'});
const catalog = foods.flatMap(([code,...names],index)=>names.map(name=>({name,code,index})));
const rounds=['Qualificazioni','Trentaduesimi','Sedicesimi','Ottavi','Quarti','Semifinali','Finale','Podio'];
const scenarios=['Voti casuali','Pareggio nazionale','Nessun voto automatico'];
const $=id=>document.getElementById(id);
const app=$('sim');
const owner=()=>window.OwnerAccess?.isOwner()===true;
const random=n=>Math.floor(Math.random()*n);
function shuffle(list){
  const copy=list.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=random(i+1);
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
function create(){
  return {round:0,limit:32,scenario:0,home:null,seeds:[],history:[],matches:[],xp:0,publicXp:0,votes:0,slot:0};
}
// These local aliases are deliberately incompatible with real house credentials.
const houses=[
  {key:'DEMO-4821',city:'Bologna',code:'IT',number:27},
  {key:'DEMO-7316',city:'Mar del Plata',code:'AR',number:84},
  {key:'DEMO-2594',city:'Kyoto',code:'JP',number:12}
];
const guestGames=new Map();
let game=create(),mode='',developer=create(),signedIn=false;
function tally(food){
  return {food,total:0,foreign:0,abroad:new Set()};
}
function add(t,code){
  t.total++;
  if(t.food.code!==code){t.foreign++;t.abroad.add(code);}
}
function compare(a,b){
  return b.total-a.total||b.foreign-a.foreign||b.abroad.size-a.abroad.size;
}
function reward(base,hit){
  game.xp+=base*(hit?2:1);
  game.publicXp+=base;
  game.votes++;
}
function pair(entries){
  game.matches=[];
  game.slot=0;
  for(let i=0;i+1<entries.length;i+=2)game.matches.push({a:entries[i],b:entries[i+1]});
  game.round++;
}
function qualify(pick){
  // Synthetic ballots. Random order models the manager's last tie decision.
  const pool=catalog.filter(d=>d.index<game.limit);
  const rows=shuffle(pool).map(tally);
  for(const t of rows){
    for(let n=1+random(25);n>0;n--)add(t,foods[random(32)][0]);
    if(t.food===pick)add(t,game.home);
  }
  rows.sort(compare);
  game.seeds=[...new Set(rows.map(t=>t.food.code))].map(code=>rows.find(t=>t.food.code===code).food);
  const selected=[...game.seeds,...rows.map(t=>t.food).filter(d=>!game.seeds.includes(d))].slice(0,64);
  game.extra=64-selected.length;
  selected.push(...shuffle(catalog.filter(d=>!selected.includes(d))).slice(0,game.extra));
  if(pick){game.pick=pick;game.qualified=selected.includes(pick);reward(6,false);}
  // Offset country groups to avoid domestic pairs, then randomize the bracket.
  const order=shuffle(foods.map(f=>f[0]));
  const sorted=shuffle(selected).sort((a,b)=>order.indexOf(a.code)-order.indexOf(b.code));
  pair(shuffle(sorted.slice(0,32).map((a,i)=>[a,sorted[i+32]])).flat());
}
function play(m,choice){
  if(m.winner)return;
  const a=tally(m.a),b=tally(m.b);
  for(const t of [a,b]){
    if(game.scenario===0){
      for(let n=random(31);n>0;n--)add(t,foods[random(32)][0]);
    }else if(game.scenario===1){
      for(let n=0;n<5;n++)add(t,t.food.code);
    }
    if(t.food===choice)add(t,game.home);
  }
  const seed=d=>Number(game.seeds.includes(d));
  const tests=[[a.total-b.total,''],[a.foreign-b.foreign,'Voti esteri'],
    [a.abroad.size-b.abroad.size,'Paesi esteri distinti'],[seed(m.a)-seed(m.b),'Testa di serie']];
  const [diff,reason]=tests.find(([v])=>v)||[random(2)?1:-1,'Gestore simulato · sorteggio'];
  Object.assign(m,{left:a.total,right:b.total,winner:diff>0?m.a:m.b,reason,choice});
  if(choice){
    const base=game.round===6?42:6;
    m.xp=base*(choice===m.winner?2:1);
    reward(base,choice===m.winner);
  }
}
function advance(){
  if(!game.round)return qualify();
  if(game.round>=7)return;
  for(const m of game.matches)play(m);
  game.history.push(game.matches);
  pair(game.matches.map(m=>m.winner));
}
function button(action,text,style=''){
  return '<button type="button" class="'+style+'" data-do="'+action+'">'+text+'</button>';
}
const label=d=>d.name+' · '+country.of(d.code);
const options=(items,current)=>items.map((item,i)=>'<option value="'+i+'" '+(i===current?'selected':'')+'>'+item+'</option>').join('');
function result(m){
  return '<div class="result">'+m.a.name+' <b>'+m.left+' – '+m.right+'</b> '+m.b.name+
    '<small>Passa '+m.winner.name+(m.reason?' · '+m.reason:'')+'</small>'+
    (m.choice?'<small>Hai votato '+m.choice.name+' · +'+m.xp+' EXP · +'+m.xp/2+' crediti</small>':'')+'</div>';
}
function record(){
  if(!game.round)return '';
  return '<div class="box"><h2>Tabellone · '+(game.history.flat().length+game.matches.filter(m=>m.winner).length)+' / 63</h2>'+
    '<p class="meta">'+game.seeds.length+' teste di serie · '+game.extra+' integrazioni dal catalogo</p>'+
    (game.pick?'<p>La tua scelta · '+game.pick.name+(game.qualified?' passa':' si ferma qui')+' · +6 EXP · +3 crediti</p>':'')+
    game.history.map((list,i)=>'<details><summary>'+rounds[i+1]+' · '+list.length+'</summary>'+list.map(result).join('')+'</details>').reverse().join('')+
    (game.matches.length?'<details><summary>Incontri del turno</summary>'+game.matches.map(m=>m.winner?result(m):'<p>'+label(m.a)+' — '+label(m.b)+'</p>').join('')+'</details>':'')+
    '<details><summary>Teste di serie</summary>'+game.seeds.map(label).join(' • ')+'</details></div>';
}
function voting(){
  if(!game.round){
    const pool=catalog.filter(d=>d.index<game.limit);
    return '<label for="food">Quale piatto vuoi in gara?</label><select id="food">'+options(pool.map(label),0)+'</select>'+
      '<div class="dish-preview" id="dishPreview">'+dishLabel(pool[game.dish??0])+'</div>'+
      button('qualify','Conferma voto','primary');
  }
  const m=game.matches[game.slot];
  if(m.winner){
    const feedback=m.choice?'<h3 class="voted">✓ Hai votato '+m.choice.name+'</h3>':'';
    return feedback+'<div class="dish-preview">'+dishLabel(m.choice??m.winner)+'</div>'+
      '<p class="match-outcome">Vince '+m.winner.name+' · '+Math.max(m.left,m.right)+' a '+Math.min(m.left,m.right)+
      (m.reason?' · '+m.reason:'')+'</p>'+
      (m.choice?'<p class="earned">+'+m.xp+' EXP · +'+m.xp/2+' crediti</p>':'')+
      button('next',game.slot+1<game.matches.length?'Prossimo incontro':game.round===6?'Vai al podio':'Vai al turno successivo','primary');
  }
  const card=(d,key)=>'<button type="button" class="dish-card" data-do="'+key+'" aria-label="Vota '+d.name+', '+country.of(d.code)+'">'+
    dishLabel(d)+'<span class="vote-action">Vota</span></button>';
  return '<div class="ballot"><p class="question">Quale piatto preferisci?</p>'+
    '<div class="duel">'+card(m.a,'a')+card(m.b,'b')+'</div></div>';
}
function controls(){
  let html='';
  if(!game.round)html+='<label>Paesi con partecipanti in qualificazione<select id="limit">'+[32,31,24,16,8].map(n=>'<option '+(game.limit===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
  html+='<label>Voti delle case virtuali nelle eliminatorie<select id="scenario">'+options(scenarios,game.scenario)+'</select></label>'+
    '<p class="note">Le qualificazioni generano voti casuali. Nelle eliminatorie puoi provare un 5–5 con soli voti nazionali o uno 0–0. A parità irrisolta il gestore simulato sorteggia il vincitore.</p>';
  return html+'<div class="row">'+button('advance',game.round?'Simula turno':'Simula qualificazioni','primary')+button('all','Simula tutto il Mondiale','gold')+'</div>';
}
let tab='vote',mapFrame=null;
const trophy=document.querySelector('header svg').outerHTML;
function fold(hidden){
  app.classList.toggle('folded',hidden);

  app.querySelector(hidden?'[data-do=open]':'[data-do=fold]').focus({preventScroll:true});
}
function setHub(active){
  document.body.classList.toggle('playing',active);
  if(!active){
    mapFrame?.remove();
    mapFrame=null;
    app.classList.remove('folded');
    tab='vote';
    return;
  }
  if(mapFrame)return;
  // Mount the official game only during play. The ballot stays in this page.
  mapFrame=document.createElement('iframe');
  mapFrame.id='worldHub';
  mapFrame.title='MundoCity · Mappa e navigazione';
  mapFrame.src='./?lang=it';

  mapFrame.onload=()=>{
    const doc=mapFrame.contentDocument;
    if(!doc)return;
    // Keep the real search, map and dock clickable with the panel open.
    const minimize=()=>app.classList.add('folded');
    doc.addEventListener('pointerdown',minimize,true);
    doc.addEventListener('focusin',minimize);
    const link=doc.querySelector('a[href="mondiali.html"]');
    link?.addEventListener('click',e=>{
      e.preventDefault();
      doc.querySelector('.hub-drawer-close')?.click();
      fold(false);
    });
  };
  document.body.prepend(mapFrame);
}
// Three 6 × 4 sheets in the original catalog order, independent of the draw.
const photoIndex=new Map(catalog.map((dish,i)=>[dish.name,i]));
function photo(d){
  const i=photoIndex.get(d.name);
  const sheet=Math.floor(i/24)+1;
  const x=i%6,y=Math.floor(i/6)%4;
  return '<span class="dish-photo" aria-hidden="true"><img alt="" src="assets/mondiali/piatti-'+sheet+'.webp" style="left:-'+x*100+'%;top:-'+y*100+'%"></span>';
}
function origin(d){
  return '<span class="dish-country"><img alt="" width="28" height="21" src="assets/mondiali/flags/'+d.code.toLowerCase()+'.svg">'+country.of(d.code)+'</span>';
}
function dishLabel(d){
  return photo(d)+'<span class="dish-label"><strong>'+d.name+'</strong>'+origin(d)+'</span>';
}
function houseLogin(){
  const examples=mode==='preview'&&game.house?[game.house]:houses;
  return '<h2>Entra con la tua casa</h2>'+
    '<p>Usa solo un codice di prova. Il codice reale resta privato.</p>'+
    '<label for="demoCode">Codice casa simulato</label>'+
    '<input id="demoCode" maxlength="9" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="Codice di prova" aria-describedby="codeError">'+
    '<div id="codeError" role="alert"></div>'+button('login','Entra nel Mondiale','primary')+
    '<p class="hint">Tocca un codice per provarlo</p>'+
    examples.map(h=>button('sample','<b>'+h.key+'</b><span>'+h.city+'</span>','sample')).join('');
}
function guestHub(done,count){
  const current=game.matches[game.slot];
  const stats='<div class="points"><b>'+game.votes+(game.votes===1?' voto':' voti')+'</b><b>'+game.xp+' EXP</b><b>'+game.xp/2+' crediti</b></div>';
  const tabs=[['vote',done?'Podio':'Vota'],['draw','Tabellone'],['rewards','Premi']].map(([key,title])=>
    button(key,title,tab===key?'chosen':'')).join('');
  let content='';
  if(!signedIn)content=houseLogin();
  else if(tab==='draw'){
    content=record()||'<h2>Verso la finale</h2><p>Vota in qualificazione per scoprire i 64 piatti in gara.</p>'+
      '<div class="ladder">'+rounds.slice(1,7).map((name,i)=>'<div>'+name+'<b>'+32/(2**i)+' '+(i===5?'incontro':'incontri')+'</b></div>').join('')+'</div>';
  }else if(tab==='rewards'){
    content='<h2>I tuoi premi</h2><p>Le tue scelte e i bonus sono privati.</p>'+
      '<div class="score">'+game.publicXp+' EXP pubbliche simulate</div>'+
      '<p>Qualificazione · 6 EXP e 3 crediti<br>Eliminatorie · 6 EXP e 3 crediti<br>Finale · 42 EXP e 21 crediti</p>'+
      '<p>Se il tuo piatto passa, il premio del singolo incontro raddoppia.</p>'+
      (game.round&&mode==='guest'?button('reset','Nuovo Mondiale'):'');
  }else if(done){
    content=podium();
    if(mode==='guest')content+=button('reset','Nuovo Mondiale','primary');
  }else{
    content='<div class="row"><h2>'+rounds[game.round]+'</h2><span class="meta">'+(game.round?'Incontro '+(game.slot+1)+' di '+game.matches.length:'')+'</span></div>'+
      '<progress aria-label="Incontri conclusi" max="63" value="'+count+'"></progress>'+voting();
    if(game.round&&(!current.winner||game.slot+1<game.matches.length)){
      content+=button('advance',game.round===6?'Simula la finale':'Simula il resto del turno','skip');
    }
  }
  app.innerHTML=button('open','🏆 Mondiali · '+(signedIn?rounds[game.round]:'Accesso'),'resume')+
    '<div class="cup-window" role="region" aria-label="Mondiali">'+
    '<div class="cup-head">'+trophy+'<div><small>'+(mode==='preview'?'ANTEPRIMA':'OSPITE')+' · SIMULAZIONE</small><strong>Mondiali dei sapori</strong></div>'+
    button('fold','Mappa','fold')+'</div>'+
    (signedIn?'<div class="house-id">Casa '+game.house.number+' · '+game.house.city+' · '+country.of(game.home)+'</div>'+stats+
    '<div class="tabs">'+tabs+'</div>':'')+'<div class="cup-body" aria-live="polite">'+content+'</div>'+
    (mode==='preview'?button('return','← Torna ai comandi','leave'):button('back','← Ingressi Mondiali','leave'))+'</div>';
  if(signedIn&&tab==='vote'&&!game.round){
    $('food').value=game.dish??0;
  }
}
function podium(){
  const m=game.history[5][0],silver=m.winner===m.a?m.b:m.a;
  let html='<div class="crown"><h2>🏆 Vince il Mondiale</h2><div class="dish-preview">'+dishLabel(m.winner)+'</div>Argento · '+label(silver)+'</div>'+result(m);
  if(game.votes&&mode!=='dev'){
    const medals=[m.winner.code===game.home?'Oro':'',silver.code===game.home?'Argento':''].filter(Boolean);
    html+='<p>Medaglie nazionali · '+(medals.join(' e ')||'Nessuna')+'</p>';
  }
  return html;
}
function draw(){
  setHub(mode==='guest'||mode==='preview');
  if(!mode){
    signedIn=false;
    app.innerHTML='<div class="grid roles"><div class="panel"><h2>Ospite</h2><p>Vota il tuo piatto preferito e segui i tuoi premi fino alla finale.</p>'+
      button('guest','Entra come ospite','primary')+'</div>'+
      '<div class="panel"><h2>Sviluppatore</h2><p>Prova diversi scenari o simula tutti i 63 incontri. Accesso proprietario.</p>'+
      button('dev','Entra come sviluppatore')+'</div></div>';
    return;
  }
  const dev=mode==='dev',done=game.round===7;
  const count=game.history.flat().length+game.matches.filter(m=>m.winner).length;
  if(!dev)return guestHub(done,count);
  let html='<div class="row">'+button('back','← Ingressi')+'<strong>Sviluppatore</strong>'+button('account','Account')+'</div>';
  html+='<div class="panel"><div class="row"><h2>'+rounds[game.round]+'</h2><span class="meta">'+count+' / 63 incontri</span></div><progress aria-label="Incontri conclusi" max="63" value="'+count+'"></progress>';
  html+=(done?podium():controls())+'</div><div class="row">';
  if(!done)html+=button('preview','Prova il voto da ospite');
  if(game.round)html+=button('reset','Nuovo Mondiale');
  app.innerHTML=html+'</div>'+record();
}
function enterDev(){
  if(!owner())return;
  mode='dev';game=developer;
  $('ownerAccessDialog').close();
  draw();
}
function checkSession(){
  if(owner())return;
  developer=create();
  if(mode==='dev'||mode==='preview'){mode='';game=create();draw();}
}
async function account(){
  if(!window.OwnerAccess){
    const script=document.createElement('script');
    script.src='owner-access.js?v=9.36.1-showcase1';
    const ready=new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;});
    document.head.append(script);
    await ready;
    const enter=document.createElement('button');
    enter.textContent='Apri simulatore Mondiali';
    enter.onclick=enterDev;
    $('ownerVerifiedActions').prepend(enter);
    $('ownerAccessMessage').textContent='Usa l’email del proprietario e apri il link nello stesso browser.';
    $('ownerEmailForm').addEventListener('submit',()=>{
      try{localStorage.setItem('mc-cup-login',String(Date.now()));}catch{}
    });
    new MutationObserver(checkSession).observe($('ownerVerifiedActions'),{attributes:true,attributeFilter:['hidden']});
    window.addEventListener('storage',checkSession);
    window.addEventListener('pageshow',checkSession);
  }
  $('ownerAccessButton').click();
}
app.addEventListener('change',e=>{
  if(e.target.id==='food'){
    game.dish=e.target.value;
    $('dishPreview').innerHTML=dishLabel(catalog.filter(d=>d.index<game.limit)[game.dish]);
  }
  if(mode!=='dev'||!owner())return;
  if(e.target.id==='scenario')game.scenario=Number(e.target.value);
  if(e.target.id==='limit'&&!game.round)game.limit=Number(e.target.value);
});
app.addEventListener('keydown',e=>{
  if(e.target.id==='demoCode'&&e.key==='Enter'){
    e.preventDefault();
    app.querySelector('[data-do=login]').click();
  }
});
app.addEventListener('click',async e=>{
  const target=e.target.closest('button[data-do]');
  if(!target)return;
  const action=target.dataset.do;
  if((mode==='dev'||mode==='preview')&&!owner()){checkSession();return;}
  if(action==='dev'||action==='account'){
    target.disabled=true;
    try{await account();}catch{alert('Accesso non disponibile. Riprova tra poco.');}
    finally{target.disabled=false;}
    return;
  }
  if(!['fold','open'].includes(action))tab='vote';
  switch(action){
    case 'fold':fold(true);return;
    case 'open':fold(false);return;
    case 'vote':case 'draw':case 'rewards':tab=action;break;
    case 'back':mode='';game=create();break;
    case 'guest':mode='guest';game=create();signedIn=false;break;
    case 'preview':mode='preview';signedIn=false;break;
    case 'return':mode='dev';break;
    case 'sample':
      $('demoCode').value=target.querySelector('b').textContent;
      $('codeError').textContent='';
      app.querySelector('[data-do=login]').focus();
      return;
    case 'login':{
      const key=$('demoCode').value.trim().toUpperCase();
      const house=houses.find(h=>h.key===key);
      if(!house||(mode==='preview'&&game.house&&game.house!==house)){
        $('codeError').textContent='Codice non riconosciuto. Usa uno degli esempi qui sotto.';
        $('demoCode').select();
        return;
      }
      if(mode==='guest'){
        if(!guestGames.has(key))guestGames.set(key,create());
        game=guestGames.get(key);
      }
      game.house=house;
      game.home=house.code;
      signedIn=true;
      break;
    }
    case 'qualify':
      qualify(catalog.filter(d=>d.index<game.limit)[Number($('food').value)]);
      break;
    case 'a':case 'b':{
      const m=game.matches[game.slot];
      play(m,m[action]);break;
    }
    case 'next':
      if(game.slot+1===game.matches.length)advance();
      else game.slot++;
      break;
    case 'advance':advance();break;
    case 'all':while(game.round<7)advance();break;
    case 'reset':
      if(!confirm('Eliminare questa simulazione e iniziare un nuovo Mondiale?'))return;
      if(mode==='dev')game=developer=create();
      else{
        game={...create(),house:game.house,home:game.home};
        guestGames.set(game.house.key,game);
      }
      break;
    default:return;
  }
  draw();
  if(mapFrame&&['a','b','next','qualify'].includes(action)){
    const focus=app.querySelector('.question,.voted,.crown h2');
    if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});}
  }
  if(!mapFrame)app.scrollIntoView({block:'start'});
});
$('rules').onclick=()=>{$('guida').open=true;};
draw();
if(location.hash==='#sviluppatore'){
  history.replaceState(null,'',location.pathname+location.search);
  app.querySelector('[data-do=dev]').click();
}
})();
