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
  return {round:0,limit:32,scenario:0,home:'IT',seeds:[],history:[],matches:[],xp:0,publicXp:0,votes:0,slot:0};
}
let game=create(),mode='',guest=create(),developer=create();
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
    return '<p>La tua casa ha una preferenza. La residenza scelta vale per tutto il torneo.</p>'+
      '<label>Paese della casa<select id="home">'+options(foods.map(f=>country.of(f[0])),0)+'</select></label>'+
      '<label>Quale piatto vuoi in gara?<select id="food">'+options(pool.map(label),0)+'</select></label>'+
      button('qualify','Conferma voto','primary');
  }
  const m=game.matches[game.slot];
  if(m.winner){
    return result(m)+button('next',game.slot+1<game.matches.length?'Prossimo incontro':game.round===6?'Vai al podio':'Vai al turno successivo','primary');
  }
  const card=(d,key)=>button(key,d.name+'<span>'+country.of(d.code)+'</span>','versus');
  return '<p>Incontro '+(game.slot+1)+' di '+game.matches.length+' · Tocca un piatto per votarlo una sola volta.</p>'+
    '<div class="grid">'+card(m.a,'a')+card(m.b,'b')+'</div>';
}
function controls(){
  let html='';
  if(!game.round)html+='<label>Paesi con partecipanti in qualificazione<select id="limit">'+[32,31,24,16,8].map(n=>'<option '+(game.limit===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
  html+='<label>Voti delle case virtuali nelle eliminatorie<select id="scenario">'+options(scenarios,game.scenario)+'</select></label>'+
    '<p class="note">Le qualificazioni generano voti casuali. Nelle eliminatorie puoi provare un 5–5 con soli voti nazionali o uno 0–0. A parità irrisolta il gestore simulato sorteggia il vincitore.</p>';
  return html+'<div class="row">'+button('advance',game.round?'Simula turno':'Simula qualificazioni','primary')+button('all','Simula tutto il Mondiale','gold')+'</div>';
}
function draw(){
  if(!mode){
    app.innerHTML='<div class="grid roles"><div class="panel"><h2>Ospite</h2><p>Vota il tuo piatto preferito e segui i tuoi premi fino alla finale.</p>'+
      button('guest',guest.round?'Riprendi come ospite':'Entra come ospite','primary')+'</div>'+
      '<div class="panel"><h2>Sviluppatore</h2><p>Prova diversi scenari o simula tutti i 63 incontri. Accesso proprietario.</p>'+
      button('dev','Entra come sviluppatore')+'</div></div>';
    return;
  }
  const dev=mode==='dev',done=game.round===7;
  const count=game.history.flat().length+game.matches.filter(m=>m.winner).length;
  let html='<div class="row">'+button('back','← Ingressi')+'<strong>'+(dev?'Sviluppatore':mode==='preview'?'Prova ospite':'Ospite')+'</strong>'+
    (mode==='preview'?button('return','Torna ai comandi'):dev?button('account','Account'):'')+'</div>';
  if(!dev)html+='<div class="score">'+game.votes+' voti · '+game.xp+' EXP · '+game.xp/2+' crediti<small>EXP pubbliche simulate · '+game.publicXp+'</small></div>';
  html+='<div class="panel"><div class="row"><h2>'+rounds[game.round]+'</h2><span class="meta">'+count+' / 63 incontri</span></div><progress aria-label="Incontri conclusi" max="63" value="'+count+'"></progress>';
  if(done){
    const m=game.history[5][0],silver=m.winner===m.a?m.b:m.a;
    html+='<div class="crown"><h2>🏆 '+label(m.winner)+'</h2>Argento · '+label(silver)+'</div>'+result(m);
    if(game.votes&&!dev){
      const medals=[m.winner.code===game.home?'Oro':'',silver.code===game.home?'Argento':''].filter(Boolean);
      html+='<p>Medaglie nazionali · '+(medals.join(' e ')||'Nessuna')+'</p>';
    }
  }else html+=dev?controls():voting();
  html+='</div><div class="row">';
  if(dev&&!done)html+=button('preview','Prova il voto da ospite');
  if(!dev&&!done&&game.round)html+=button('advance',game.round===6?'Vai al podio':'Completa turno con voti virtuali');
  if(mode!=='preview'&&game.round)html+=button('reset','Nuovo Mondiale');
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
  if(mode==='dev'||mode==='preview'){mode='';game=guest;draw();}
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
  if(mode!=='dev'||!owner())return;
  if(e.target.id==='scenario')game.scenario=Number(e.target.value);
  if(e.target.id==='limit'&&!game.round)game.limit=Number(e.target.value);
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
  switch(action){
    case 'back':mode='';game=guest;break;
    case 'guest':mode='guest';game=guest;break;
    case 'preview':mode='preview';break;
    case 'return':mode='dev';break;
    case 'qualify':
      game.home=foods[Number($('home').value)][0];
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
      game=create();
      if(mode==='dev')developer=game;else guest=game;
      break;
    default:return;
  }
  draw();
  app.scrollIntoView({block:'start'});
});
$('rules').onclick=()=>{$('guida').open=true;};
draw();
if(location.hash==='#sviluppatore'){
  history.replaceState(null,'',location.pathname+location.search);
  app.querySelector('[data-do=dev]').click();
}
})();
