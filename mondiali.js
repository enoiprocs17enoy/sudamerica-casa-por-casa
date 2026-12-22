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
const fallbackCountries=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['it'],{type:'region'}):{of:code=>code};
const country={of:code=>window.GameI18n?.country?.(code,fallbackCountries.of(code))||fallbackCountries.of(code)};
const catalog = foods.flatMap(([code,...names],index)=>names.map(name=>({name,code,index})));
const rounds=['Qualificazioni','Trentaduesimi','Sedicesimi','Ottavi','Quarti','Semifinali','Finale','Podio'];
const scenarios=['Voti casuali','Pareggio nazionale','Nessun voto automatico'];
const $=id=>document.getElementById(id);
const app=$('sim');
const owner=()=>window.OwnerAccess?.isOwner()===true;
const random=n=>Math.floor((game?.roll||Math.random)()*n);
function shuffle(list){
  const copy=list.slice();
  for(let i=copy.length-1;i>0;i--){
    const j=random(i+1);
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
function create(seed=MundoPlay.seed()){
  return {seed,roll:MundoPlay.random(seed),deadline:Date.now()+6*86400000,sequence:0,round:0,limit:32,scenario:0,home:null,seeds:[],history:[],matches:[],xp:0,publicXp:0,votes:0,slot:0};
}
// These local aliases are deliberately incompatible with real house credentials.
const houses=[
  {key:'DEMO-4821',city:'Bologna',code:'IT',number:27},
  {key:'DEMO-7316',city:'Mar del Plata',code:'AR',number:84},
  {key:'DEMO-2594',city:'Kyoto',code:'JP',number:12},
  {key:'DEMO-7053',city:'Torino',code:'IT',number:53},
  {key:'DEMO-8961',city:'Córdoba',code:'AR',number:61},
  {key:'DEMO-3195',city:'Osaka',code:'JP',number:95}
];
MundoPlay.setTeams(houses);
Circuito.setTeams(houses);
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
  if(game.round===7){
    game.finishedOn=new Date().toISOString().slice(0,10);
    if(mode==='guest')game.mission=Circuito.finish(game.house.number,mode,game.seed,game.publicXp);
  }
  if(['guest','solo'].includes(mode))MundoPlay.cue(mode,game.round===7?5:3,true);
  game.deadline=Date.now()+4*86400000;
  game.boardRound=null;
}
function qualify(pick){
  if(game.proposal?.state==='pending')throw Error('Candidatura in attesa');
  // Synthetic ballots. Random order models the manager's last tie decision.
  const pool=candidates();
  const rows=shuffle(pool).map(tally);
  for(const t of rows){
    for(let n=1+random(25);n>0;n--)add(t,foods[random(32)][0]);
    if(t.food===pick)add(t,game.home);
  }
  rows.sort(compare);
  const totals=new Map();
  for(const t of rows)totals.set(t.food.code,(totals.get(t.food.code)??0)+t.total);
  const seeded=shuffle([...totals.keys()]).sort((a,b)=>totals.get(b)-totals.get(a)).slice(0,32);
  game.seeds=seeded.map(code=>rows.find(t=>t.food.code===code).food);
  const selected=[...game.seeds,...rows.map(t=>t.food).filter(d=>!game.seeds.includes(d))].slice(0,64);
  game.extra=64-selected.length;
  selected.push(...shuffle(catalog.filter(d=>!selected.includes(d))).slice(0,game.extra));
  if(pick){game.pick=pick;game.qualified=selected.includes(pick);reward(6,false);}
  // Offset country groups to avoid domestic pairs, then randomize the bracket.
  const order=shuffle([...new Set(selected.map(d=>d.code))]);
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
  Object.assign(m,{order:++game.sequence,round:game.round,left:a.total,right:b.total,winner:diff>0?m.a:m.b,reason,choice});
  if(choice){
    if(mode==='guest')MundoPlay.cue(mode,2,true);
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
const label=d=>d.code?d.name+' · '+country.of(d.code):d.name;
const options=(items,current)=>items.map((item,i)=>'<option value="'+i+'" '+(i===current?'selected':'')+'>'+item+'</option>').join('');
function result(m){
  return '<div class="result">'+m.a.name+' <b>'+m.left+' – '+m.right+'</b> '+m.b.name+
    '<small>Passa '+m.winner.name+(m.reason?' · '+m.reason:'')+'</small>'+
    (mode!=='dev'&&m.choice?'<small>Hai votato '+m.choice.name+' · +'+m.xp+' EXP · +'+m.xp/2+' crediti</small>':'')+'</div>';
}
// Adjacent winners feed the same slot in the next round.
function fixtureData(round,slot,source=game){
  const m=(source.history[round-1]??(round===source.round?source.matches:[]))[slot];
  const previous=source.history[round-2]??(round-1===source.round?source.matches:[]);
  return {m,previous};
}
function votable(round,m){
  return signedIn&&(mode==='guest'||mode==='preview'||mode==='solo')&&round===game.round&&m&&!m.winner;
}
function bracketMatch(round,slot){
  const {m,previous}=fixtureData(round,slot);
  const participant=(side,n)=>{
    const from=2*slot+n;
    const d=m?.[side]??previous[from]?.winner;
    if(!d)return '<div class="contender waiting"><span aria-hidden="true">?</span>'+
      (round===1?'Da qualificare':'Vincitore sfida '+(from+1))+'</div>';
    const won=m?.winner===d;
    const points=n?m?.right:m?.left;
    return '<div class="contender'+(won?' won':'')+'">'+dishLabel(d)+
      '<span class="tally" aria-label="'+(points==null?'In attesa':points+' voti')+'">'+(points??'–')+'</span></div>';
  };
  const status=m?.winner?(round===6?'🏆 Campione':'✓ Passa')+' · '+m.winner.name:
    (m?'Da votare':'In attesa');
  const action=votable(round,m)?' data-ballot="'+slot+'"':'';
  return '<article class="fixture"'+action+' id="match-'+slot+'"><div class="match-heading">'+
    (round===6?'Finale':'Sfida '+(slot+1))+'</div>'+participant('a',0)+participant('b',1)+
    (action?'<button class="vote-match" aria-label="Vota la sfida '+(slot+1)+'">Vota questa sfida →</button>':
    '<div class="verdict">'+status+(m?.reason?'<small>'+m.reason+'</small>':'')+'</div>')+'</article>';
}
// Lay out both halves from the outside in. Each parent sits midway
// between its two feeders, including the two semifinals at centre height.
function fullBracket(sheet,source=game,spot){
  const first=source.first||1, columns=13-2*first;
  const stride=320, pitch=160, width=columns*stride, height=Math.max(1060,2**(5-first)*pitch+90);
  const centre={x:width/2,y:(height+90)/2};
  function position(r,i){
    if(r===6)return centre;
    const half=32/2**r;
    const column=i<half?r-first:columns-1-(r-first);
    return {x:(column+.5)*stride,y:centre.y+(i%half+.5-half/2)*pitch*2**(r-first)};
  }
  const champion=source.history[5]?.[0].winner;
  let paths='',nodes='';
  for(let r=first;r<=6;r++){
    const half=32/2**r;
    for(let i=0;i<2*half;i++){
      const {x,y}=position(r,i);
      if(i===0||i===half)nodes+='<div class="tree-title" style="left:'+x+'px">'+rounds[r]+'</div>';
      const {m,previous}=fixtureData(r,i,source);
      if(r<6){
        const parent=position(r+1,Math.floor(i/2));
        const bend=(x+parent.x)/2;
        const toY=parent.y+(r===5?0:i%2?24:-24);
        const kind=!m?.winner?'pending':m.winner===champion?'gold':'played';
        paths+='<path class="'+kind+'" d="M'+x+' '+y+' H'+bend+' V'+toY+' H'+parent.x+'"/>';
      }
      const side=n=>{
        const d=m?.[n?'b':'a']??previous[2*i+n]?.winner;
        if(!d)return '<span class="tree-side unknown">'+(r===1?'Da qualificare':'Vincitore sfida '+(2*i+n+1))+'</span>';
        const wins=m?.winner===d;
        return '<span class="tree-side'+(wins?' wins':'')+'">'+dishLabel(d)+
          '<b>'+(wins?'✓ ':'')+(source.first?'':((n?m?.right:m?.left)??'–'))+'</b></span>';
      };
      const title=rounds[r]+(r===6?'':' · '+(i+1));
      const action=source===game&&votable(r,m)?' data-ballot="'+i+'" role="button" tabindex="-1"':'';
      const selected=spot?.round===r-1&&spot.slot===i;
      nodes+='<div class="tree-node'+(selected?' tree-spot':'')+(r===6?' tree-final':'')+'"'+action+' style="left:'+x+'px;top:'+y+'px">'+
        '<div class="tree-caption">'+title+(action?' · Vota':'')+'</div>'+side(0)+side(1)+'</div>';
    }
  }
  const centrepiece='<div class="tree-prize" style="left:'+centre.x+'px;top:'+(centre.y-116)+'px">'+trophy+
    '<strong>'+(source.first?'Il mio torneo':'Mondiali dei sapori')+'</strong></div>'+
    (champion?'<div class="tree-champion" style="left:'+centre.x+'px;top:'+(centre.y+120)+'px">Campione'+dishLabel(champion)+'</div>':'');
  sheet.style.width=width+'px';
  sheet.style.height=height+'px';
  sheet.innerHTML='<svg class="tree-lines" width="'+width+'" height="'+height+'" aria-hidden="true">'+paths+'</svg>'+nodes+centrepiece;
  const firstOpen=sheet.querySelector('[data-ballot]');
  if(firstOpen)firstOpen.tabIndex=0;
  for(const arrow of sheet.closest('.tree-dialog').querySelectorAll('.tree-step'))arrow.hidden=!firstOpen;
}

function openTree(source=game,spot){
  const dialog=document.createElement('dialog');
  dialog.className='tree-dialog';
  dialog.setAttribute('aria-label','Tabellone completo dei Mondiali');
  dialog.innerHTML='<div class="tree-top"><strong>Tabellone completo</strong><button data-view="close" autofocus>Chiudi ×</button></div>'+
    '<div class="tree-view" tabindex="0" aria-label="Trascina per spostarti. Usa due dita o i tasti più e meno per lo zoom."><div class="tree-sheet"></div></div>'+
    '<div class="tree-controls"><div class="tree-tools"><button data-view="less" aria-label="Riduci">−</button><button data-view="more" aria-label="Ingrandisci">+</button>'+
    '<button data-view="fit" aria-label="Vedi tutto il tabellone">Tutto</button><button data-view="final">🏆 Finale</button></div>'+
    '<div class="tree-nav"><button class="tree-step" data-view="previous" aria-label="Sfida aperta precedente">‹</button>'+
    '<div class="tree-hint" role="status">'+(source===game&&source.matches.some(m=>votable(game.round,m))?'Usa le frecce per trovare una sfida da votare.':'Tocca una sfida per ingrandirla. Trascina per spostarti.')+'</div>'+
    '<button class="tree-step" data-view="next" aria-label="Sfida aperta successiva">›</button></div></div>';
  document.body.append(dialog);
  dialog.showModal();
  const view=dialog.querySelector('.tree-view'),sheet=view.firstElementChild;
  fullBracket(sheet,source,spot);
  const w=sheet.offsetWidth,h=sheet.offsetHeight;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  let scale=1,fit=1,x=0,y=0,focused=null;
  function paint(){
    const dx=Math.max(0,(w*scale-view.clientWidth)/2+12);
    const dy=Math.max(0,(h*scale-view.clientHeight)/2+12);
    x=clamp(x,-dx,dx);
    y=clamp(y,-dy,dy);
    sheet.style.transform='translate('+x+'px,'+y+'px) scale('+scale+') translate(-50%,-50%)';
    dialog.querySelector('[data-view=less]').disabled=scale<=fit;
    dialog.querySelector('[data-view=more]').disabled=scale>=2.5;
  }
  const fitScale=()=>Math.max(.01,Math.min((view.clientWidth-24)/w,(view.clientHeight-24)/h));
  function reset(){
    focused=null;fit=fitScale();
    scale=fit;x=y=0;paint();
  }
  // Coordinates use the viewport centre as the origin. Preserve the point
  // under the fingers while translating and zooming in one gesture.
  function zoom(next,from={x:0,y:0},to=from){
    focused=null;
    const value=clamp(next,fit,2.5);
    x=to.x-(from.x-x)*value/scale;
    y=to.y-(from.y-y)*value/scale;
    scale=value;
    if(scale===fit)x=y=0;
    paint();
  }
  function focusMatch(node){
    focused=node;
    scale=clamp(Math.min((view.clientWidth-36)/node.offsetWidth,(view.clientHeight-30)/node.offsetHeight),fit,1.6);
    x=(w/2-node.offsetLeft)*scale;
    y=(h/2-node.offsetTop)*scale;
    paint();
  }
  function point(e){
    const rect=view.getBoundingClientRect();
    return {x:e.clientX-rect.left-rect.width/2,y:e.clientY-rect.top-rect.height/2};
  }
  const fingers=new Map();
  let tap=null,selection=null,lastSlot=null,lastRound;
  function remember(node){
    const current=sheet.querySelector('[data-ballot][tabindex="0"]');
    if(current)current.tabIndex=-1;
    node.tabIndex=0;
    lastSlot=Number(node.dataset.ballot);lastRound=game.round;
  }
  function visit(direction,keyboard){
    const open=Array.from(sheet.querySelectorAll('[data-ballot]'));
    if(!open.length)return;
    if(direction<0)open.reverse();
    const node=lastRound===game.round?open.find(n=>direction*(Number(n.dataset.ballot)-lastSlot)>0)||open[0]:open[0];
    remember(node);focusMatch(node);
    dialog.querySelector('.tree-hint').textContent='Tocca la sfida per votare.';
    if(keyboard)node.focus({preventScroll:true});
  }
  // One stop in the Tab order, even with 32 open pairings. Never recenter
  // a pointer press or the match behind a ballot that is being closed.
  view.onfocusin=e=>{
    const node=e.target.closest('[data-ballot]');
    if(!node||fingers.size||app.querySelector('.match-dialog'))return;
    view.scrollTop=view.scrollLeft=0;
    remember(node);focusMatch(node);
  };
  function gesture(){
    const [a,b]=fingers.values();
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:1};
  }
  view.onpointerdown=e=>{
    if(e.button!==0)return;
    selection=null;
    view.setPointerCapture(e.pointerId);
    const p=point(e);
    fingers.set(e.pointerId,p);
    tap=fingers.size===1?{...p,node:e.target.closest('.tree-node')}:null;
  };
  view.onpointermove=e=>{
    if(!fingers.has(e.pointerId))return;
    const before=gesture(),p=point(e);
    if(tap&&Math.hypot(tap.x-p.x,tap.y-p.y)>5)tap=null;
    fingers.set(e.pointerId,p);
    const after=gesture();
    zoom(scale*after.d/before.d,before,after);
  };
  view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
    if(!fingers.delete(e.pointerId))return;
    selection=e.type==='pointerup'?tap?.node:null;
    if(selection&&!selection.hasAttribute('data-ballot')){focusMatch(selection);selection=null;}
    tap=null;
  };
  // Wait for the touch-generated click so it cannot land on a dish underneath.
  view.onclick=e=>{
    const node=selection||(e.detail===0?e.target.closest('[data-ballot]'):null);
    selection=null;
    if(!node||!sheet.contains(node))return;
    remember(node);openBallot(lastSlot);
  };
  view.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom(scale*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-180,180)*.002),point(e));
  },{passive:false});
  dialog.onclick=e=>{
    switch(e.target.dataset.view){
      case 'close':dialog.close();break;
      case 'more':zoom(scale*1.6);break;
      case 'less':zoom(scale/1.6);break;
      case 'fit':reset();break;
      case 'final':focusMatch(sheet.querySelector('.tree-final'));break;
      case 'next':visit(1,e.detail===0);break;
      case 'previous':visit(-1,e.detail===0);break;
    }
  };
  dialog.onkeydown=e=>{
    if((e.key==='Enter'||e.key===' ')&&e.target.matches('.tree-node[data-ballot]')){
      e.preventDefault();
      if(!e.repeat){remember(e.target);openBallot(lastSlot);}
      return;
    }
    switch(e.key){
      case 'ArrowLeft':x+=80;break;
      case 'ArrowRight':x-=80;break;
      case 'ArrowUp':y+=80;break;
      case 'ArrowDown':y-=80;break;
      case '+':case '=':zoom(scale*1.6);break;
      case '-':zoom(scale/1.6);break;
      case 'Home':reset();break;
      default:return;
    }
    focused=null;e.preventDefault();paint();
  };
  reset();
  const selected=sheet.querySelector('.tree-spot');
  if(selected)focusMatch(selected);
  // Ignore the initial ResizeObserver delivery so it cannot undo the
  // requested close-up or a pinch immediately after opening the sheet.
  let width=view.clientWidth,height=view.clientHeight;
  const observer=new ResizeObserver(()=>{
    if(width===view.clientWidth&&height===view.clientHeight)return;
    width=view.clientWidth;height=view.clientHeight;
    if(scale===fit){reset();return;}
    fit=fitScale();
    // Portrait to landscape: refit a selected match. After a manual pan
    // or pinch keep the point in the middle instead of jumping to the final.
    if(focused?.isConnected)focusMatch(focused);
    else zoom(scale);
  });
  observer.observe(view);
  dialog.onclose=()=>{observer.disconnect();dialog.remove();};
}

function record(){
  const round=game.boardRound??Math.min(6,Math.max(1,game.round));
  const count=game.history.flat().length+game.matches.filter(m=>m.winner).length;
  const buttons=rounds.slice(1,7).map((name,i)=>'<button type="button" data-do="stage" data-round="'+(i+1)+
    '" aria-pressed="'+(round===i+1)+'">'+name+'</button>').join('');
  const pairs=[];
  for(let i=0;i<64/2**round;i+=2){
    let content=bracketMatch(round,i);
    if(round<6){
      const next=i/2;
      content='<div class="feeders">'+content+bracketMatch(round,i+1)+'</div>'+
        '<button type="button" class="link-match" data-do="stage" data-round="'+(round+1)+'" data-slot="'+next+'">'+
        (round===5?'Vai alla finale':rounds[round+1]+' · Sfida '+(next+1))+' →</button>';
    }
    pairs.push('<div class="pairing">'+content+'</div>');
  }
  return '<section class="bracket" aria-label="Tabellone del Mondiale"><div class="board-head"><div class="row"><h2>Tabellone</h2>'+
    '<span>'+count+' / 63 incontri</span></div>'+button('tree','Vedi tutto il tabellone','tree-open')+'<div class="stages">'+buttons+'</div></div>'+
    (game.round?'':'<p>Al termine delle qualificazioni scoprirai i 64 piatti in gara.</p>')+
    (round===1&&game.round?'<details><summary>'+game.seeds.length+' teste di serie · '+game.extra+' integrazioni dal catalogo</summary>'+
      game.seeds.map(label).join(' • ')+'</details>':'')+
    (game.pick&&mode!=='dev'&&round===1?'<p>La tua scelta · '+game.pick.name+(game.qualified?' passa':' si ferma qui')+' · +6 EXP · +3 crediti</p>':'')+
    pairs.join('')+'</section>';
}
const regions='AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CK CR HR CU CW CY CZ CI CD DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FM FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF KP MK MP NO OM PK PW PA PG PY PE PH PN PL PT PR QA CG RO RU RW RE BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS KR SS ES LK PS SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TM TC TV TR UG UA AE GB UM US UY UZ VU VE VN VG VI WF EH YE ZM ZW'.split(' ').sort((a,b)=>country.of(a).localeCompare(country.of(b),'it'));
function candidates(){
  const pool=catalog.filter(d=>d.index<game.limit);
  if(game.proposal?.state==='approved')pool.push(game.proposal);
  return pool;
}
function nomination(){
  if(game.proposal){
    const status={pending:'In attesa del gestore',approved:'Ammesso alla qualificazione',rejected:'Candidatura respinta'};
    return '<p class="proposal-status">'+status[game.proposal.state]+' · '+game.proposal.name+'</p>';
  }
  return button('nominate','＋ Proponi un piatto','suggest');
}
function nominationForm(){
  const choices=regions.map(code=>'<option value="'+code+'">'+country.of(code)+'</option>').join('');
  return '<form id="proposal">'+(mode==='solo'?'<h2>Aggiungi un piatto</h2>':'<h2>Proponi un piatto</h2><p>Una candidatura per casa. Il voto si esprime a parte.</p>')+
    '<label>Nome del piatto<input name="dish" maxlength="48" required placeholder="Es. Arancini"></label>'+
    '<label>Paese del piatto<select name="region" required><option value="">Scegli il Paese</option>'+choices+'</select></label>'+
    '<label>Foto facoltativa<input type="file" name="picture" accept="image/jpeg,image/png,image/webp"></label>'+
    '<p class="note">Foto fino a 5 MB, visibile solo in questa scheda. Senza foto usiamo un’icona.</p>'+
    '<p class="note">'+(mode==='solo'?'Solo per il tuo torneo.':mode==='preview'?'Torna ai comandi per verificare la proposta.':'In questa simulazione la verifica è automatica.')+'</p>'+
    '<p role="alert" id="proposalError"></p><div class="row"><button class="primary" type="submit">'+(mode==='solo'?'Aggiungi':'Invia candidatura')+'</button>'+button('vote','Annulla')+'</div></form>';
}
function acceptProposal(){
  game.proposal.state='approved';
  game.dish=candidates().length-1;
}
function normalized(s){
  return s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
}
app.addEventListener('input',e=>{
  if(e.target.id==='demoCode'){
    $('codeError').textContent='';
    const key=e.target.value.trim().toUpperCase();
    for(const b of app.querySelectorAll('.sample'))b.setAttribute('aria-pressed',String(b.querySelector('b').textContent===key));
  }
  if(e.target.id==='searchDish'){game.dish=undefined;filterDishes();app.querySelector('.cup-body').scrollTop=0;}
  if(e.target.form?.id==='proposal')$('proposalError').textContent='';
});
app.addEventListener('submit',async e=>{
  if(e.target.id!=='proposal')return;
  e.preventDefault();
  const form=e.target;
  if(!signedIn||game.round||game.proposal||!['guest','preview','solo'].includes(mode))return;
  const data=new FormData(form);
  const name=data.get('dish').normalize('NFC').trim().replace(/\s+/gu,' ');
  const code=data.get('region'),file=data.get('picture'),error=$('proposalError');
  if(!regions.includes(code)||!/^\p{L}[\p{L}\p{M}\p{N} ’'()-]{1,47}$/u.test(name)||normalized(name).length<2){
    error.textContent='Scrivi un nome valido e scegli il Paese del piatto.';return;
  }
  if(catalog.concat(game.extras||[]).some(d=>normalized(d.name)===normalized(name))){
    error.textContent='Questo piatto è già nel catalogo. Puoi votarlo senza proporlo di nuovo.';return;
  }
  let image;
  if(file?.name){
    if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>5*1024*1024){
      error.textContent='Scegli una foto JPG, PNG o WebP fino a 5 MB.';return;
    }
    const submit=form.querySelector('[type=submit]');
    submit.disabled=true;
    try{
      const bitmap=await createImageBitmap(file);
      bitmap.close();
    }catch{
      error.textContent='Impossibile leggere la foto. Scegline un’altra.';return;
    }finally{submit.disabled=false;}
    if(!form.isConnected||game.proposal)return;
    image=URL.createObjectURL(file);
  }
  if(mode==='solo'){
    game.sweets=false;game.theme=null;game.extras.push({name,code,image,state:'approved'});
    if(game.extras.length>game.size)game.size*=2;
    tab='vote';draw();return;
  }
  game.proposal={name,code,image,state:'pending'};
  if(mode==='guest')acceptProposal();
  tab='vote';
  draw();
});
const continents={
  Europa:'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA',
  Asia:'AE AF AM AZ BD BH BN BT CN GE HK ID IL IN IO IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE',
  Africa:'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW',
  America:'AG AI AR AW BB BL BM BO BQ BR BS BZ CA CL CO CR CU CW DM DO EC FK GD GF GL GP GT GY HN HT JM KN KY LC MF MQ MS MX NI PA PE PM PR PY SR SV SX TC TT US UY VC VE VG VI',
  Oceania:'AS AU CC CK CX FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV UM VU WF WS',
  Antartide:'AQ BV GS HM TF'
};
function gallery(){
  return '<div class="gallery-head">'+nomination()+
    '<div class="filters"><input id="searchDish" type="search" aria-label="Cerca piatto o Paese" placeholder="Piatto o Paese">'+
    '<select id="continent" aria-label="Continente"><option value="">Tutti i continenti</option>'+
    Object.keys(continents).map(c=>'<option>'+c+'</option>').join('')+'</select></div>'+
    '<div id="selection"></div></div><div id="plates"></div>';
}
function filterDishes(){
  const pool=candidates(),codes=continents[$('continent').value]?.split(' ');
  const q=normalized($('searchDish').value);
  $('plates').innerHTML=pool.map((d,i)=>{
    if((codes&&!codes.includes(d.code))||!normalized(label(d)).includes(q))return '';
    return '<button class="plate" data-do="select" data-index="'+i+'" aria-pressed="'+(i===game.dish)+'">'+dishLabel(d,true)+'</button>';
  }).join('')||'<p>Nessun piatto trovato. Prova un altro nome o proponi il tuo.</p>';
  selection(pool);
}
function selection(pool){
  $('selection').innerHTML=pool[game.dish]?button('qualify','Conferma voto · '+pool[game.dish].name,'primary'):'Scegli un piatto per votare';
}
function clock(){
  const el=$('clock');
  if(!el)return;
  const seconds=Math.max(0,Math.ceil((game.deadline-Date.now())/1000));
  el.textContent=seconds?'Fine turno fra '+Math.floor(seconds/86400)+' g '+new Date(seconds*1000).toISOString().slice(11,19):'Tempo scaduto · prova libera';
}
setInterval(clock,1000);
function played(){
  return game.history.flat().concat(game.matches).filter(m=>m.winner).sort((a,b)=>b.order-a.order);
}
function home(){
  const open=game.matches.filter(m=>!m.winner).length;
  const tiles=game.round?(game.history[0]||game.matches).flatMap(m=>[m.a,m.b]):candidates();
  const recap=played().slice(0,3).map(m=>'<div class="recap">'+photo(m.winner)+'<div>'+m.a.name+' '+m.left+' – '+m.right+' '+m.b.name+'<strong>Vince '+m.winner.name+'</strong></div></div>').join('');
  return '<div class="arena">'+trophy+'<div><small>MONDIALI DEI SAPORI</small><h2>'+rounds[game.round]+'</h2><strong>'+
    (!game.round?candidates().length+' piatti in gara':game.round===7?game.history[5][0].winner.name+' vince la coppa':open?open+(open===1?' sfida da votare':' sfide da votare'):'Turno completato')+
    '</strong>'+(game.round<7?'<div id="clock"></div>':'')+'</div></div>'+
    '<div class="launch">'+button('vote','<span>🏆</span>'+(game.round===7?'Podio':open||!game.round?'Vota':'Continua'),'gold')+
    button('tree','<span>🌐</span>Tabellone')+button('rewards','<span>⭐</span>Premi')+'</div>'+
    (mode==='guest'?Impara.button:'')+button('archive','Albo d’oro →','wide')+
    (recap?'<h3>Ultimi risultati</h3>'+recap:'')+
    (game.round?'<h3>I 64 qualificati</h3>':'<h3>Scopri i piatti</h3>')+
    '<div class="lineup">'+tiles.map((d,i)=>game.round||game.proposal?.state==='pending'?'<div>'+dishLabel(d,true)+'</div>':
      '<button class="plate" data-do="select" data-index="'+i+'">'+dishLabel(d,true)+'</button>').join('')+'</div>';
}
function personal(){
  const matches=played(),votes=matches.filter(m=>m.choice);
  const out=new Set(matches.map(m=>m.a===m.winner?m.b:m.a));
  const picks=[...new Set([game.pick,...votes.map(m=>m.choice)])].filter(d=>d&&!out.has(d)&&(d!==game.pick||game.qualified));
  const national=matches.filter(m=>[m.a.code,m.b.code].includes(game.home));
  return '<h2>Il mio Mondiale</h2><p>Solo per te · '+game.votes+' voti · '+game.xp+' EXP · '+game.xp/2+' crediti</p>'+
    '<div class="score">'+votes.filter(m=>m.choice===m.winner).length+' pronostici indovinati su '+votes.length+'</div>'+
    '<h3>'+(game.round===7?'Campione che hai votato':'I tuoi preferiti in gara')+'</h3>'+
    (picks.map(d=>'<div class="recap">'+dishLabel(d)+'</div>').join('')||'<p>Nessun piatto</p>')+
    '<details><summary>Il percorso di '+country.of(game.home)+'</summary>'+
    (national.map(m=>'<p>'+rounds[m.round]+' · '+m.a.name+' '+m.left+' – '+m.right+' '+m.b.name+'</p>').join('')||'Nessuna sfida conclusa')+'</details>'+
    '<details><summary>I miei voti ('+game.votes+')</summary>'+(game.pick?'<p>Qualificazioni · '+game.pick.name+'</p>':'')+
    votes.map(m=>'<p>'+rounds[m.round]+' · '+m.choice.name+' · +'+m.xp+' EXP</p>').join('')+'</details>'+
    '<h3>I tuoi premi</h3>';
}
// Store only the public draw and scores. Never serialize the running game.
const archiveKey='mc-cup-results-v1';
function saveCup(){
  if(game.round!==7||game.saved)return;
  try{
    const rows=JSON.parse(localStorage.getItem(archiveKey)||'[]');
    rows.unshift({date:Date.now(),dishes:game.history[0].flatMap(m=>[m.a,m.b]).map(d=>[d.name,d.code]),
      games:game.history.flat().map(m=>[m.left,m.right,m.winner===m.a])});
    localStorage.setItem(archiveKey,JSON.stringify(rows));
    game.saved=true;
  }catch{alert(translateGame('Spazio locale non disponibile. Edizione non salvata.'));}
}
let book;
async function showCupResults(box,finished){
  try{
    if(!book){
      box.textContent=translateGame('Caricamento…');
      book=await import('./giochi/albo.js?v=1');
      if(!box.isConnected)return;
    }
    const tools={catalog,regions,rounds,dishLabel,photo,origin,openTree};
    if(finished)book.journey(box,finished,tools);
    else{
      let rows;
      try{rows=JSON.parse(localStorage.getItem(archiveKey)||'[]');}catch{}
      if(!Array.isArray(rows)){
        box.textContent=translateGame('Alcune edizioni sono illeggibili. I salvataggi originali sono rimasti intatti.');
        return;
      }
      book.mount(box,rows,tools);
    }
  }catch{
    if(!box.isConnected)return;
    box.innerHTML='<button>Riprova con la rete.</button>';
    box.firstElementChild.onclick=()=>showCupResults(box,finished);
  }
}
function archive(){
  return '<h2>Albo d’oro</h2><p class="note">Simulazioni salvate in questo browser. I voti personali e le foto caricate restano fuori dallo storico.</p>'+
    '<div class="cup-book"></div>'+button('home','← Home');
}
app.addEventListener('toggle',event=>{
  const details=event.target;
  if(details.id==='podiumPath'&&details.open&&!details.lastElementChild.hasChildNodes()){
    showCupResults(details.lastElementChild,game);
  }
},true);

function voting(){
  if(!game.round){
    if(game.proposal?.state==='pending')return nomination()+'<p>Torna ai comandi per approvare o respingere il piatto.</p>';
    return gallery();
  }
  const m=game.matches[game.slot];
  if(m.winner){
    const feedback=m.choice?'<h3 class="voted">✓ Hai votato '+m.choice.name+'</h3>':'';
    return feedback+'<div class="dish-preview">'+dishLabel(m.choice??m.winner)+'</div>'+
      '<p class="match-outcome">Vince '+m.winner.name+' · '+Math.max(m.left,m.right)+' a '+Math.min(m.left,m.right)+
      (m.reason?' · '+m.reason:'')+'</p>'+
      (m.choice?'<p class="earned">+'+m.xp+' EXP · +'+m.xp/2+' crediti</p>':'')+
      button('next',game.matches.some(item=>!item.winner)?'Prossimo incontro':game.round===6?'Vai al podio':'Vai al turno successivo','primary');
  }
  return ballot(m);
}
function ballot(m){
  const card=(d,key)=>'<button type="button" class="dish-card" data-do="'+key+'" aria-label="Vota '+label(d)+'">'+
    dishLabel(d)+'<span class="vote-action">Vota</span></button>';
  return '<div class="ballot"><p class="question">'+(game.personal?'Quale preferisci?':'Quale piatto preferisci?')+'</p>'+
    '<div class="duel">'+card(m.a,'a')+'<span class="versus-mark" aria-hidden="true">VS</span>'+card(m.b,'b')+'</div></div>';
}
// Keep the bracket mounted behind the ballot so pan and zoom survive a vote.
function openBallot(slot){
  const round=game.round,m=game.matches[slot];
  if(!votable(round,m)||app.querySelector('.match-dialog'))return;
  const dialog=document.createElement('dialog');
  dialog.className='match-dialog';
  dialog.setAttribute('aria-labelledby','match-title');
  dialog.innerHTML='<h2 id="match-title">'+rounds[round]+' · Sfida '+(slot+1)+'</h2>'+
    ballot(m)+button('cancel','← Torna al tabellone','cancel');
  app.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.onclick=e=>{
    e.stopPropagation();
    const key=e.target.closest('button')?.dataset.do;
    if(key==='cancel'){dialog.close();return;}
    if(key!=='a'&&key!=='b')return;
    if(mode==='preview'&&!owner()){checkSession();return;}
    if(game.matches[slot]!==m||!votable(round,m))return;
    const scroll=app.querySelector('.cup-body').scrollTop;
    if(mode==='solo')pickSolo(m,m[key]);
    else{
      play(m,m[key]);
      const next=game.matches.findIndex(item=>!item.winner);
      if(next===-1){
        advance();
        game.boardRound=round;
      }else if(game.matches[game.slot].winner)game.slot=next;
    }
    dialog.close();
    if(mode==='solo')soloScreen();
    else guestHub(game.round===7,game.history.flat().length+game.matches.filter(item=>item.winner).length);
    app.querySelector('.cup-body').scrollTop=scroll;
    const tree=document.querySelector('.tree-dialog[open]');
    const message=mode==='solo'?'✓ '+m.winner.name+(game.round===7?' è il tuo campione!':' passa il turno'):'✓ Hai votato '+m.choice.name+' · +'+m.xp+' EXP · +'+m.xp/2+' crediti';
    if(tree){
      fullBracket(tree.querySelector('.tree-sheet'));
      tree.querySelector('.tree-view').focus({preventScroll:true});
      tree.querySelector('.tree-hint').textContent=message;
    }else{
      const notice=document.createElement('div');
      notice.className='vote-notice';
      notice.setAttribute('role','status');
      notice.textContent=message;
      app.append(notice);
      setTimeout(()=>notice.remove(),3000);
    }
    window.FinePartita(tree||app.firstElementChild,game.round!==7);
  };
  dialog.showModal();
}
function management(){
  const local=new Date(game.deadline-new Date(game.deadline).getTimezoneOffset()*60000).toISOString().slice(0,16);
  return '<div class="panel"><h2>Gestione del turno</h2>'+
    (game.round<7?'<label>Scadenza simulata · ora locale<input type="datetime-local" id="deadline" value="'+local+'"></label><p class="note">Il conto alla rovescia è indicativo. Avanza con i comandi di simulazione.</p>':'')+
    '<h3>Contestazioni · prova privata</h3>'+
    (game.review?'<p>Origine dei crediti da verificare · '+game.review+'</p>':'<p>Nessuna segnalazione</p>')+
    (game.review==='In verifica'?'<label>Motivazione privata<textarea id="reason" maxlength="300" required></textarea></label><div class="row">'+
    button('resolve','Origine verificata')+button('hold','Resta in sospeso')+'</div>':button('report','Simula crediti di origine incerta'))+
    '<p class="note">Nessun saldo viene modificato. La nota resta in questa scheda.</p><div id="privateNote"></div></div>';
}
function controls(){
  if(!game.round&&game.proposal?.state==='pending'){
    return '<h3>Verifica la candidatura</h3><div class="dish-preview">'+dishLabel(game.proposal)+'</div><div class="row">'+
      button('approve','Approva','primary')+button('reject','Respingi')+'</div>';
  }
  let html='';
  if(!game.round)html+='<label>Paesi del catalogo di partenza<select id="limit">'+[32,31,24,16,8].map(n=>'<option '+(game.limit===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
  html+='<label>Voti delle case virtuali nelle eliminatorie<select id="scenario">'+options(scenarios,game.scenario)+'</select></label>'+
    '<p class="note">Le qualificazioni generano voti casuali. Nelle eliminatorie puoi provare un 5–5 con soli voti nazionali o uno 0–0. A parità irrisolta il gestore simulato sorteggia il vincitore.</p>';
  return html+'<div class="row">'+button('advance',game.round?'Simula turno':'Simula qualificazioni','primary')+button('all','Simula tutto il Mondiale','gold')+'</div>';
}
let tab='vote';
const trophy=document.querySelector('header svg').outerHTML;
// Three 6 × 4 sheets in the original catalog order, independent of the draw.
const photoIndex=new Map(catalog.map((dish,i)=>[dish.name,i]));
function photo(d,lazy=false){
  if(!d.code&&!d.image)return '<span class="dish-photo custom initial" aria-hidden="true">'+Array.from(d.name)[0]+'</span>';
  if(d.state)return '<span class="dish-photo custom" aria-hidden="true"><img alt="" src="'+(d.image||'assets/mondiali/coperto.svg')+'"></span>';
  const i=photoIndex.get(d.name);
  const sheet=Math.floor(i/24)+1;
  const x=i%6,y=Math.floor(i/6)%4;
  return '<span class="dish-photo" aria-hidden="true"><img decoding="async" '+(lazy?'loading="lazy" ':'')+'alt="" src="assets/mondiali/piatti-'+sheet+'.webp" style="left:-'+x*100+'%;top:-'+y*100+'%"></span>';
}
function origin(d){
  if(!d.code)return '';
  return '<span class="dish-country"><img alt="" decoding="async" width="28" height="21" src="assets/mondiali/flags/'+d.code.toLowerCase()+'.svg">'+country.of(d.code)+'</span>';
}
function dishLabel(d,lazy=false){
  return photo(d,lazy)+'<span class="dish-label"><strong data-i18n-skip>'+d.name+'</strong>'+origin(d)+'</span>';
}
// The lobby and the game menus only need the button. A lesson can
// register while its player and styles are downloading in parallel.
const courses=new Map();
window.Impara={
  button:'<button type="button" class="learn-link" data-do="learn"><span aria-hidden="true">▶</span> Impara a giocare</button>',
  courses,register:(id,create)=>courses.set(id,create)
};
// Keep the stylesheet slots in document order. Failed loads can be retried.
const sheets=new Map();
function loadStyle(id){
  if(!sheets.has(id)){
    const loading=new Promise((resolve,reject)=>{
      const link=document.querySelector('link[data-style="'+id+'"]');
      link.onload=resolve;
      link.onerror=()=>{
        sheets.delete(id);link.removeAttribute('href');reject(new Error(link.dataset.file));
      };
      link.href=link.dataset.file;
    });
    sheets.set(id,loading);
  }
  return sheets.get(id);
}
function boardStyles(id){
  const files=['prato','arcade'];
  if(id==='quartieri'||id==='grattacieli')files.push(id);
  return Promise.all(files.map(loadStyle));
}
const scripts=new Map();
function loadScript(src){
  if(!scripts.has(src)){
    const loading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.onload=resolve;
      script.onerror=()=>{scripts.delete(src);script.remove();reject(new Error(src));};
      script.src=src;
      document.head.append(script);
    });
    scripts.set(src,loading);
  }
  return scripts.get(src);
}
const logic=['sfide-logiche.js?v=2','deduzioni.js?v=4','partite-logiche.js?v=4'];
const engines={
  prato:[...logic,'cantieri.js?v=9'],
  quartieri:[...logic,'quartieri.js?v=8'],
  grattacieli:['grattacieli.js?v=2','grattacieli-ui.js?v=16']
};
const lessons={
  prato:'lezione-miccia.js?v=9',quartieri:'lezione-quartieri.js?v=5',
  grattacieli:'lezione-grattacieli.js?v=8',
  solo:'lezione-sapori.js?v=2',guest:'lezione-sapori.js?v=2'
};
const readyLessons=new Set();
function preparePuzzle(id){
  return Promise.all(['prato.js?v=33',...engines[id]].map(loadScript));
}
const puzzles={
  quartieri:{title:'Quartieri di MundoCity',theme:'districts',icon:'villa',cover:'district-cover',login:'Entra nei quartieri'},
  prato:{title:'Miccia corta',theme:'worksites',icon:'site-icon',cover:'meadow-cover',login:'Gioca a Miccia corta'},
  grattacieli:{title:'Grattacieli',theme:'towers',icon:'tower-icon',cover:'tower-cover',login:'Gioca a Grattacieli'}
};
const starters={
  prato:['×  ·  2','Un tocco segna una bomba. Due aprono. Il 2 conta due bombe intorno, anche in diagonale.'],
  quartieri:['×  ·  ⌂','Un tocco esclude. Due mettono una casa. Parti da un colore con una sola casella libera.'],
  grattacieli:['1 →','Se una freccia dice 1, metti la casa più alta davanti. Ogni altezza si usa una volta per riga e colonna.'],
  guest:['A  B','Nelle qualificazioni confermi. Nei duelli basta un tocco.'],
  solo:['A  B','Tocca il piatto che vuoi far passare. Puoi annullare una scelta.']
};
// These five examples live on the sign-in card only. They never receive a
// board, house, seed, score or ballot. The real game remains directly accessible.
const samplesSeen=new Set();
const sampleState=new WeakMap();
const sampleFinger='<i class="mc-tip-hand" aria-hidden="true"><svg viewBox="0 0 52 62"><path d="M17 51 3 32q-3-7 4-7l7 6V7c0-7 10-7 10 0v15q5-7 10 0 5-4 9 2 7-1 7 7l-4 20Z" fill="#fffdf3" stroke="#351263" stroke-width="3"/><rect x="15" y="48" width="32" height="11" rx="3" fill="#ffbe24" stroke="#351263" stroke-width="3"/></svg></i>';
const sampleText={
  prato:['Tocca la casella indicata per segnare una bomba.','Tocca due volte di fila l’altra casella per aprirla.','Il numero 1 indica una bomba vicina, anche in diagonale.'],
  quartieri:['Tocca la casella indicata per mettere una ×.','Tocca due volte di fila l’altra casella per mettere la casa.','La × esclude la casella. Le case non possono toccarsi.'],
  grattacieli:['Tocca il terreno indicato.','Tocca il 3 per costruire tre piani.','Tre piani! Ogni altezza va usata una volta per riga e colonna.'],
  guest:['Scegli un simbolo. Il voto è solo di prova.','Ora conferma la tua scelta.','Nelle qualificazioni confermi. Nei duelli basta un tocco.'],
  solo:['Tocca il simbolo che vuoi far passare.','', 'Il tuo preferito passa subito. Puoi annullare la scelta.']
};
function example(id,step=0,pick){
  const cup=id==='solo'||id==='guest',tower=id==='grattacieli',done=step===2;
  const cell=(content,label,action,style='')=>{
    const open=action!==undefined,tag=open?'button':'span';
    return '<'+tag+' class="mc-prop '+style+'" '+(open?'type="button" data-try="'+action+'" aria-label="'+label+'"':'aria-hidden="true"')+'>'+
      content+(open?sampleFinger:'')+'</'+tag+'>';
  };
  let tiles;
  if(cup){
    const symbols=['★','♥'];
    if(!step)tiles=cell(symbols[0],'Stella',0,'star')+cell(symbols[1],'Cuore',1,'heart');
    else if(!done)tiles=cell('<span aria-hidden="true">'+symbols[pick]+'</span><span>Conferma</span>','Conferma',2,'confirm');
    else tiles=cell(symbols[pick]+' ✓','',undefined,'winner');
  }else if(tower){
    const built=window.Viale?.home?.(3,4)||'3';
    tiles=cell(done?built:step?'+':'','Tocca il terreno indicato.',step?undefined:0,done?'built':'plot')+
      cell('3','Tocca il 3 per costruire tre piani.',step===1?1:undefined,'height');
  }else{
    const bomb=id==='prato';
    const mark=bomb?'<span class="site-icon" aria-hidden="true"></span>':'×';
    const result=bomb?'1':'<img alt="" src="quartieri-casa.svg">';
    tiles=cell(step?mark:'',sampleText[id][0],step?undefined:0,step?'marked':'plot')+
      cell(done?result:'',sampleText[id][1],step===1?1:undefined,done?'revealed':'plot');
  }
  return '<div class="mc-try-tiles" dir="ltr">'+tiles+'</div><div class="mc-try-copy"><b>'+
    (done?'✓':'')+'<span>'+(done?'Fatto!':'Prova qui')+'</span></b><span>'+sampleText[id][step]+'</span></div>';
}
function quickStart(id){
  const cue=starters[id];
  if(Object.hasOwn(sampleText,id)&&!samplesSeen.has(id))
    return '<div class="mc-try" data-example="'+id+'" aria-live="polite" aria-atomic="true">'+example(id)+'</div>';
  return cue?'<div class="mc-quick"><b aria-hidden="true">'+cue[0]+'</b><span>'+cue[1]+'</span></div>':'';
}
app.addEventListener('click',e=>{
  const target=e.target.closest('[data-try]');
  if(!target)return;
  const root=target.closest('[data-example]'),id=root.dataset.example;
  const st=sampleState.get(root)||{step:0};
  const action=Number(target.dataset.try);
  if(st.step===0){
    st.step=id==='solo'?2:1;
    st.pick=action;
    st.at=e.timeStamp;
    if(id==='grattacieli'){
      loadScript(engines.grattacieli[1]).then(()=>{
        const built=root.querySelector('.built');
        if(root.isConnected&&built&&window.Viale?.home)built.innerHTML=Viale.home(3,4);
      }).catch(()=>{});
    }
  }else if(st.step===1){
    if(id==='guest'&&e.detail&&e.timeStamp-st.at<400)return;
    if((id==='prato'||id==='quartieri')&&e.detail){
      const time=e.timeStamp;
      if(st.last===undefined||time-st.last>=400){
        st.last=time;
        target.classList.add('once');
        clearTimeout(st.timer);
        st.timer=setTimeout(()=>{
          if(!target.isConnected)return;
          target.classList.remove('once');
          root.querySelector('.mc-try-copy>span').textContent='Riprova con due tocchi rapidi sulla stessa casella.';
        },420);
        return;
      }
    }
    clearTimeout(st.timer);st.step=2;
  }else return;
  if(st.step===2){samplesSeen.add(id);sampleState.delete(root);}
  else sampleState.set(root,st);
  root.dataset.step=String(st.step);
  root.innerHTML=example(id,st.step,st.pick);
  if(!e.detail)root.querySelector('button')?.focus({preventScroll:true});
});
function houseLogin(){
  const examples=mode==='preview'&&game.house?[game.house]:houses;
  const challenge=history.state?.challenge,invited=history.state?.invite;
  const cup=invited&&Circuito.daily(mode,invited.seed);
  const local=!challenge&&!invited&&(ArcadeCity.get(mode)||puzzles[mode]);
  const saved=cup?examples.filter(h=>Circuito.session(h.number)?.saved):
    local?examples.filter(h=>Salone.unfinished(mode,h.number)):[];
  const returning=local&&saved.length&&history.state?.fromRecent;
  const badge=cup?'<small class="cup-saved">Riprendi</small>':
    '<small class="mc-in-progress">'+(returning?'Riprendi':'In corso')+'</small>';
  // Keep the interrupted demo visible even when its city is normally in the second row.
  const ordered=saved.length?saved.concat(examples.filter(h=>!saved.includes(h))):examples;
  const samples=list=>'<div class="demo-houses">'+list.map(h=>'<button type="button" class="sample" data-do="sample" aria-pressed="false"><span data-i18n-skip>'+h.city+'</span><b dir="ltr" data-i18n-skip>'+h.key+'</b>'+(saved.includes(h)?badge:'')+'</button>').join('')+'</div>';
  const intro=challenge&&puzzles[mode]?
    '<div class="invite">Sfida tra amici · <span data-level>'+(window.Prato?.levels[challenge.level]||'Livello '+(challenge.level+1))+'</span></div>':'';
  return intro+(invited?(Circuito.daily(mode,invited.seed)?'<div class="invite">Sfida di oggi · Fino a 90 secondi. Stessa partenza per tutti.</div>':'<div class="invite">Sfida tra amici · Stessa partenza</div>'):'')+(returning?'':quickStart(mode))+(lessons[mode]?Impara.button:'')+
    (returning?'<h2 class="mc-return-title">Riprendi una partita</h2>':'<h2>Scegli una casa di prova</h2>')+
    '<p class="hint">Tocca un codice di prova. Non inserire il tuo codice reale.</p>'+
    samples(ordered.slice(0,3))+(ordered.length>3?'<details class="other-teams"'+(saved.length>3?' open':'')+'><summary>Altre città</summary>'+samples(ordered.slice(3))+'</details>':'')+
    '<label for="demoCode">Codice casa simulato</label>'+
    '<input id="demoCode" maxlength="9" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="Codice di prova" aria-describedby="codeError">'+
    '<div id="codeError" role="alert"></div>'+button('login',puzzles[mode]?.login||(ArcadeCity.get(mode)?'Gioca ora':mode==='solo'?'Entra nel torneo':'Entra nel Mondiale'),'primary');
}
// Solo tournaments live in this tab, independently of competitive house data.
const soloGames=new Map();
let together;
// Download the optional two-player screen only after a request. Leaving
// the game while it loads must not change another tournament.
async function askFriend(target){
  if(game.round!==7||target.disabled)return;
  target.disabled=true;
  const prior=game;
  try{
    together??=await import('./giochi/confronto.js?v=1');
    if(!target.isConnected||mode!=='solo'||game!==prior||game.round!==7)return;
    game.offer=true;
    refreshDuo();
  }catch{
    if(target.isConnected){
      target.disabled=false;target.textContent='Riprova';
      if(!app.querySelector('[data-do=plainDuo]'))target.insertAdjacentHTML('afterend',
        '<p role="alert">Confronto non disponibile.</p>'+button('plainDuo','Gioca senza confronto','wide'));
    }
  }
}
function refreshDuo(final=false){
  draw();
  const heading=app.querySelector('.together h2,.question,.celebrate h2');
  if(heading){
    // Localize before moving focus. The normal observer runs next frame,
    // too late for the initial screen reader announcement.
    heading.textContent=translateGame(heading.textContent);
    heading.tabIndex=-1;heading.focus({preventScroll:true});
  }
  window.FinePartita(app.firstElementChild,!final);
}
function newSolo(house){
  return {house,round:0,history:[],matches:[],extras:[],size:16,steps:[]};
}
function startSolo(original){
  if(game.personal&&game.extras.length!==game.size)return;
  game.seed=original??history.state?.invite?.seed??MundoPlay.seed();
  game.roll=MundoPlay.random(game.seed);
  const pool=game.sweets?catalog.filter(d=>sweets.has(d.name)):game.theme?catalog.filter(themes[game.theme]):catalog;
  const entries=shuffle([...game.extras,...shuffle(pool).slice(0,game.size-game.extras.length)]);
  game.first=7-Math.log2(game.size);
  game.round=game.first-1;
  game.history=Array.from({length:game.round},()=>[]);
  pair(entries);
}
function pickSolo(m,choice){
  if(!m||m.winner||!game.matches.includes(m))return;
  game.steps.push({round:game.round,slot:game.matches.indexOf(m)});
  m.winner=choice;
  MundoPlay.cue('solo',2,true);
  const next=game.matches.findIndex(item=>!item.winner);
  if(next>=0){game.slot=next;return;}
  game.history.push(game.matches);
  pair(game.matches.map(item=>item.winner));
}
function undoSolo(){
  const last=game.steps.pop();
  if(!last)return;
  if(last.round!==game.round){
    game.round=last.round;
    game.matches=game.history.pop();
  }
  game.slot=last.slot;
  delete game.matches[last.slot].winner;
}
const sweets=new Set(['Tiramisù','Alfajores','Crêpes','Brigadeiro','Churros','Pancake','Strudel','Sachertorte','Pastel de nata','Lamington','Butter tart','Kanelbulle']);
const themes={
  asia:d=>['JP','TH','CN','VN','KR','PH','ID','IN'].includes(d.code),
  europa:d=>['IT','ES','FR','GR','DE','PL','AT','PT','GB','HU','SE'].includes(d.code),
  strada:d=>['Pizza','Tacos','Empanadas','Samosa','Bánh mì','Currywurst','Brezel','Hamburger','Poutine','Lumpia','Lángos','Souvlaki','Fish and chips','Churros'].includes(d.name)
};
const titleSolo=()=>game.personal?(game.topic||translateGame('Il mio tema')):'Il mio torneo dei sapori';
const validEntry=value=>/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ’'().-]{0,47}$/u.test(value);
function personalSetup(){
  const ready=game.extras.length===game.size;
  return '<form id="personal-cup"><h2>Il mio tema</h2><label>Nome del torneo<input required maxlength="48" name="topic" value="'+(game.topic||'')+'" placeholder="Es. Le città più belle"></label>'+
    '<label>Un nome per riga<textarea required name="entries" maxlength="3300" rows="8" placeholder="Roma&#10;Londra&#10;Kyoto">'+game.extras.map(d=>d.name).join('\n')+'</textarea></label>'+
    '<p class="note">Inserisci 8, 16, 32 o 64 nomi diversi. Le foto sono facoltative e restano in questa scheda.</p>'+
    '<p role="alert"></p><button class="primary" type="submit">'+(ready?'Aggiorna elenco':'Prepara il torneo')+'</button></form>'+
    (ready?button('startSolo','Inizia il torneo','primary'):'')+
    game.extras.map((d,i)=>'<div class="recap">'+dishLabel(d)+'<label class="solo-camera">＋ Foto<input data-picture="'+i+'" type="file" accept="image/jpeg,image/png,image/webp"></label></div>').join('')+
    button('food','Torna ai piatti','wide');
}
app.addEventListener('input',e=>{
  if(e.target.form?.id==='personal-cup'){
    const start=app.querySelector('[data-do="startSolo"]');
    if(start)start.disabled=true;
  }
});
app.addEventListener('submit',e=>{
  if(e.target.id!=='personal-cup'||mode!=='solo'||!game.personal)return;
  e.preventDefault();
  const data=new FormData(e.target);
  const title=data.get('topic').normalize('NFC').trim();
  const entries=data.get('entries').normalize('NFC').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const error=e.target.querySelector('[role=alert]');
  if(!validEntry(title)||!entries.every(validEntry)){
    error.textContent='Usa lettere e numeri, fino a 48 caratteri per nome.';return;
  }
  if(![8,16,32,64].includes(entries.length)||new Set(entries.map(normalized)).size!==entries.length){
    error.textContent='Servono 8, 16, 32 o 64 nomi diversi.';return;
  }
  const old=game.extras;
  game.extras=entries.map(name=>old.find(d=>name===d.name)||{name,state:'approved'});
  for(const d of old)if(d.image&&!game.extras.includes(d))URL.revokeObjectURL(d.image);
  game.topic=title;game.size=entries.length;draw();
  app.querySelector('[data-do=startSolo]').scrollIntoView({block:'center'});
});
app.addEventListener('change',async e=>{
  const input=e.target;
  if(mode!=='solo'||!game.personal||!input.matches('[data-picture]'))return;
  const file=input.files[0],entry=game.extras[Number(input.dataset.picture)];
  if(!entry||!file)return;
  const error=$('personal-cup').querySelector('[role=alert]');
  try{
    if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>5242880)throw Error();
    const bitmap=await createImageBitmap(file);
    const canvas=document.createElement('canvas'),k=Math.min(1,400/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*k));canvas.height=Math.max(1,Math.round(bitmap.height*k));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
    if(!input.isConnected)return;
    const url=URL.createObjectURL(blob);
    if(entry.image)URL.revokeObjectURL(entry.image);
    entry.image=url;
    input.closest('.recap').querySelector('.dish-photo').outerHTML=photo(entry);
    error.textContent='';
  }catch{error.textContent='Scegli una foto JPG, PNG o WebP fino a 5 MB.';error.scrollIntoView({block:'center'});}
});
function soloSetup(){
  if(game.personal)return personalSetup();
  const sizes=[8,16,32,64].map(size=>'<button data-do="size" data-size="'+size+'" aria-pressed="'+(size===game.size)+'" '+(size<game.extras.length?'disabled':'')+'>'+size+'</button>').join('');
  return '<div class="arena">'+trophy+'<div><small>GIOCHI PER SVAGO</small><h2>Il mio torneo dei sapori</h2>Solo le tue scelte decidono chi passa.</div></div>'+
    Impara.button+button('personal','＋ Crea un torneo su qualsiasi tema','wide')+'<h3>Quanti piatti vuoi in gara?</h3><div class="sizes">'+sizes+'</div>'+
    (game.size===8&&!game.extras.length?'<div class="mc-tabs">'+
      button('variety','Tutti i piatti',game.sweets||game.theme?'':'primary')+
      button('dessert','Solo dolci',game.sweets?'primary':'')+
      Object.entries({asia:'Asia',europa:'Europa',strada:'Cibo di strada'}).map(([id,name])=>button(id,name,game.theme===id?'primary':'')).join('')+'</div>':'')+
    '<p>'+(game.size-1)+' sfide · Nessun punto o premio</p>'+
    button('startSolo','Inizia il torneo','primary')+
    '<p class="note">I tuoi piatti entrano sempre in gara. Gli altri vengono estratti a sorte. La partita resta in questa scheda fino al ricaricamento.</p>'+
    (game.extras.length<64?button('nominate','＋ Aggiungi un piatto','wide'):'')+
    game.extras.map((d,i)=>'<div class="recap">'+dishLabel(d)+'<button data-do="removeDish" data-index="'+i+'">Rimuovi</button></div>').join('')+
    '<div class="solo-art" aria-hidden="true">'+[0,6,3,15].map(i=>photo(catalog[i])).join('')+'</div>';
}
function soloScreen(){
  let content;
  if(!signedIn)content=houseLogin();
  else if(tab==='nominate')content=nominationForm();
  else if(!game.round)content=soloSetup();
  else if(game.offer)content=together.offer(button);
  else if(game.summary)content=together.result(game.summary,game.duel,button,dishLabel);
  else{
    const last=game.steps.at(-1);
    const previous=last&&(game.history[last.round-1]||game.matches)[last.slot].winner;
    const finished=game.round===7;
    const rank='Sfida '+(game.steps.length+1)+' di '+(game.size-1);
    const undo=last?'↶ Annulla la scelta di '+previous.name:'';
    const body=!finished&&last&&app.querySelector('.solo .cup-body');
    const duel=body&&body.querySelector('.ballot');
    if(duel){
      // Keep the frame, title, bracket and controls in place for long
      // tournaments. Give each new choice fresh buttons and tap guards.
      body.querySelector('.row h2').textContent=rounds[game.round];
      body.querySelector('.row strong').textContent=rank;
      body.querySelector('progress').value=game.steps.length;
      duel.outerHTML=ballot(game.matches[game.slot]);
      const cancel=body.querySelector('[data-do=undo]');
      if(cancel)cancel.textContent=undo;
      else body.querySelector('[data-do=configure]').insertAdjacentHTML('beforebegin',button('undo',undo,'wide'));
      body.scrollTop=0;
      return;
    }
    content=button('tree','Tabellone completo','tree-open')+
      (finished?'<div class="celebrate">'+trophy+'<h2>'+(game.personal?'Il tuo campione':'Il tuo piatto campione')+'</h2><div>'+dishLabel(previous)+'</div></div>'+
        (game.pending?together.request(button):'')+
        button('replay','Gioca ancora','primary wide')+button('rematch','Gioca in due','wide'):
        '<div class="row"><h2>'+rounds[game.round]+'</h2><strong>'+rank+'</strong></div>'+
        '<progress aria-label="Scelte fatte" max="'+(game.size-1)+'" value="'+game.steps.length+'"></progress>'+ballot(game.matches[game.slot]))+
      (last?button('undo',undo,'wide'):'')+
      button('configure','Cambia torneo','skip');
  }
  app.innerHTML='<div class="cup-window solo"><div class="cup-head">'+trophy+
    '<div><small>GIOCHI PER SVAGO</small><strong data-i18n-skip="'+(game.personal?'true':'false')+'">'+(game.personal?titleSolo():translateGame(titleSolo()))+'</strong></div>'+button('back','Esci','exit')+'</div>'+
    '<div class="cup-body" aria-live="polite">'+content+'</div></div>';
  if(signedIn&&game.round===7&&!game.offer&&!game.summary){
    const winner=game.history[5][0].winner;
    // A public invitation can contain a catalog champion only. Never
    // show it in a personal cup or a second local player's result.
    const friend=!game.localPair&&!game.extras.length&&catalog[history.state?.invite?.winner];
    if(friend&&game.history[game.first-1].some(m=>m.a===friend||m.b===friend)){
      const comparison=document.createElement('p');
      comparison.textContent=friend===winner?'Stesso campione!':'Il tuo amico ha scelto '+friend.name+'.';
      app.querySelector('.celebrate').append(comparison);
    }
    MundoPlay.actions(app.querySelector('.celebrate'),{winner:catalog.indexOf(winner),title:titleSolo(),id:'solo',result:winner.name,
      detail:game.personal?'Il mio campione':'Il mio campione fra '+game.size+' piatti',path:game.extras.length?'':MundoPlay.link('solo',game.seed,game.size,game.theme||game.sweets)});
  }
}
function soloAction(action,target){
  if(action==='rematch'){askFriend(target);return true;}
  if(game.summary){
    if(action==='closeDuo'){delete game.summary;delete game.duel;}
    else if(action==='runoff'&&!game.duel)game.duel=together.runoff(game.summary.champions);
    else if(action==='againDuo')delete game.duel;
    else if(!game.duel?.act(action))return false;
    const final=game.duel?.stage==='done';
    if(final)MundoPlay.cue('solo',5,true);
    refreshDuo(final);return true;
  }
  switch(action){
    case 'cancelDuo':
      delete game.offer;refreshDuo();return true;
    case 'showDuo':case 'skipDuo':
      if(!game.pending||game.round!==7)return true;
      if(action==='showDuo')game.summary=together.compare(game.pending,game.history);
      delete game.pending;
      refreshDuo();return true;
    case 'personal':case 'food':{
      const previous=game;
      game=game.alternative||{...newSolo(game.house),personal:true,topic:'',size:8};
      previous.alternative=undefined;game.alternative=previous;
      if(!history.state?.invite)soloGames.set(game.house.key,game);
      break;
    }
    case 'asia':case 'europa':case 'strada':
      if(game.size===8&&!game.extras.length){game.theme=action;game.sweets=false;}
      break;
    case 'dessert':case 'variety':game.theme=null;game.sweets=action==='dessert'&&game.size===8&&!game.extras.length;break;
    case 'size':game.theme=null;game.size=Number(target.dataset.size);game.sweets=false;break;
    case 'startSolo':startSolo();break;
    case 'a':case 'b':{
      const m=game.matches[game.slot];
      pickSolo(m,m[action]);break;
    }
    case 'undo':undoSolo();break;
    case 'removeDish':{
      const d=game.extras.splice(Number(target.dataset.index),1)[0];
      if(d.image)URL.revokeObjectURL(d.image);
      break;
    }
    case 'configure':case 'allowDuo':case 'plainDuo':case 'replay':
      if(game.round<7&&!confirm(translateGame('Lasciare la partita e creare un nuovo torneo?')))return true;
      const prior=game;
      game={...newSolo(game.house),extras:prior.extras,size:prior.size,sweets:prior.sweets,theme:prior.theme,personal:prior.personal,topic:prior.topic,alternative:prior.alternative};
      if(action==='allowDuo'||action==='plainDuo'){
        game.localPair=true;
        if(action==='allowDuo')game.pending=together.remember(prior.history);
        startSolo(prior.seed);
      }
      if(!history.state?.invite)soloGames.set(game.house.key,game);
      if(action==='replay')startSolo();
      break;
    default:return false;
  }
  draw();
  if(action==='a'||action==='b'||action==='allowDuo'||action==='plainDuo')window.FinePartita(app.firstElementChild,game.round!==7);
  const focus=app.querySelector('.question,.celebrate h2');
  if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});}
  return true;
}

function guestHub(done,count){

  const stats='<div class="points"><b>'+game.votes+(game.votes===1?' voto':' voti')+'</b><b>'+game.xp+' EXP</b><b>'+game.xp/2+' crediti</b></div>';
  const tabs=[['home','Home'],['vote',done?'Podio':'Vota'],['draw','Tabellone'],['rewards','Premi']].map(([key,title])=>
    button(key,title,tab===key?'chosen':'')).join('');
  let content='';
  if(!signedIn)content=houseLogin();
  else if(tab==='home')content=home();
  else if(tab==='archive')content=archive();
  else if(tab==='nominate')content=nominationForm();
  else if(tab==='draw')content=record();
  else if(tab==='rewards'){

    content=personal()+'<p>Le tue scelte e i bonus sono privati.</p>'+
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
    if(game.round&&game.matches.some(m=>!m.winner)){
      if(!game.matches[game.slot].winner&&game.matches.filter(m=>!m.winner).length>1)content+=button('later','Salta per ora →','wide');
      content+=button('advance',game.round===6?'Simula la finale':'Simula il resto del turno','skip');
    }
  }
  app.innerHTML=
    '<div class="cup-window" role="region" aria-label="Mondiali">'+
    '<div class="cup-head">'+trophy+'<div><small>'+(mode==='preview'?'ANTEPRIMA':'OSPITE')+' · SIMULAZIONE</small><strong>Mondiali dei sapori</strong></div>'+
    (mode==='preview'?button('return','← Comandi','exit'):button('back','Esci','exit'))+'</div>'+
    (signedIn?'<div class="house-id">Casa '+game.house.number+' · '+game.house.city+' · '+country.of(game.home)+'</div>'+stats+
    '<div class="tabs">'+tabs+'</div>':'')+'<div class="cup-body" aria-live="polite">'+content+'</div>'+
    '</div>';
  if(tab==='archive'&&signedIn)showCupResults(app.querySelector('.cup-book'));
  if(mode==='guest'&&signedIn&&done&&app.querySelector('.celebrate')){
    MundoPlay.actions(app.querySelector('.celebrate'),{title:'Mondiali dei sapori',id:'guest',rank:true,team:game.house.number,
      mission:game.mission,date:game.finishedOn,value:game.publicXp,result:game.history[5][0].winner.name,detail:'Campione del mondo · Demo',
      path:game.proposal?'':MundoPlay.link('guest',game.seed),invite:'Stessa simulazione iniziale. I voti possono cambiare il tabellone e restano privati.'});
  }
  if($('plates'))filterDishes();
  clock();
}
function podium(){
  const m=game.history[5][0],silver=m.winner===m.a?m.b:m.a;
  const semifinalists=game.history[4].map(match=>match.a===match.winner?match.b:match.a);
  const stand=(title,dishes)=>'<div><strong>'+title+'</strong>'+dishes.map(d=>'<div>'+dishLabel(d)+'</div>').join('')+'</div>';
  let html='<div class="celebrate">'+Array.from({length:24},(_,i)=>'<i style="left:'+((i*37)%100)+'%;animation-delay:'+i*.07+'s"></i>').join('')+
    '<div class="mc-fanfare" aria-hidden="true">★　★　★</div>'+trophy+'<h2>🏆 Vince il Mondiale</h2>'+stand('Oro',[m.winner])+
    '<div class="runners">'+stand('Argento',[silver])+stand('Semifinalisti',semifinalists)+'</div></div>'+result(m);
  const matches=game.history.flat(),countries=new Set(game.history[0].flatMap(m=>[m.a.code,m.b.code]));
  const votes=matches.reduce((v,m)=>v+(m.left||0)+(m.right||0),0);
  const close=matches.filter(m=>Math.abs(m.left-m.right)<=1).length;
  html+='<div class="mc-stats"><span><b>'+countries.size+'</b>Paesi</span><span><b>'+votes.toLocaleString('it-IT')+'</b>Voti simulati</span><span><b>'+close+'</b>Sfide decise per un voto o al pareggio</span></div>';
  html+='<details class="cup-path" id="podiumPath"><summary>Percorso del campione</summary><div></div></details>';
  if(mode!=='dev')html+='<p>Il tuo premio totale · '+game.xp+' EXP · '+game.xp/2+' crediti</p>';
  html+=(game.saved?'<p>✓ Salvato nell’albo d’oro locale</p>':button('save','Salva risultati nell’albo d’oro','wide')+
    '<p class="note">In questo browser resteranno nomi e Paesi dei piatti e punteggi, senza foto o voti personali.</p>');
  if(game.votes&&mode!=='dev'){
    const medals=[m.winner.code===game.home?'Oro':'',silver.code===game.home?'Argento':''].filter(Boolean);
    html+='<p>Medaglie nazionali · '+(medals.join(' e ')||'Nessuna')+'</p>';
  }
  return html+button('tree','Vedi tutto il tabellone','tree-open');
}
const categories=[
  {id:'competitivi',name:'Giochi competitivi',icon:'🏆',description:'Sfida le altre case e guadagna premi simulati.',
    games:[{action:'guest',title:'Mondiali dei sapori',cup:true,description:'Vota i piatti di tutto il mondo insieme alle case virtuali, dalle qualificazioni alla finale.'},
      {action:'quartieri',title:puzzles.quartieri.title,description:'Una casa per quartiere, riga e colonna. Riesci a sistemarle tutte senza farle toccare?'},
      {action:'prato',title:puzzles.prato.title,description:'Scopri tutte le caselle sicure. Se trovi una bomba, perdi la partita.'},
      {action:'grattacieli',title:puzzles.grattacieli.title,description:'Quante case vedi dal fondo della strada? Scegli i piani e costruisci la città senza ripetere le altezze.'}]},
  {id:'svago',name:'Giochi per svago',icon:'🎮',description:'Gioca al tuo ritmo, senza EXP o classifiche.',
    games:[{action:'solo',title:'Il mio torneo dei sapori',cup:true,description:'Scegli da 8 a 64 piatti e decidi tu chi passa ogni sfida. Puoi aggiungere anche i tuoi piatti.'}]}
];
for(const category of categories)category.games.push(...ArcadeCity.games.filter(g=>g.category===category.id));
function gameArt(g){
  if(ArcadeCity.get(g.action))return ArcadeCity.art(g);
  if(g.cup)return '<span class="cup-cover '+g.action+'" aria-hidden="true">'+
    (g.action==='solo'?'<img alt="" src="assets/mondiali/coperto.svg" width="90" height="90">':trophy)+'</span>';
  const puzzle=puzzles[g.action];
  return '<span class="'+puzzle.cover+'" aria-hidden="true"><span class="'+puzzle.icon+'"></span></span>';
}
const translateGame=value=>window.GameI18n?.t(value)??value;
const library=categories.flatMap(c=>c.games);
Salone.bind(app,library,draw);
document.querySelector('header p').textContent=library.length+' giochi da scoprire';
const gestures={
  guest:'Vota il tuo piatto',solo:'Decidi chi vince',
  quartieri:'Posiziona le case',grattacieli:'Scegli i piani',prato:'Evita le bombe',
  passi:'Salta e attraversa',attico:'Allinea i piani',prismi:'Mira e colpisci',
  ponteggi:'Scegli il lato',tetti:'Tocca per girare',borghi:'Unisci le bolle',vortice:'Trascina per crescere'
};
function tile(g){
  return '<div class="mc-tile">'+button(g.action,'<span class="game-art">'+gameArt(g)+
    '<b class="play-arrow" aria-hidden="true"></b></span>'+
    '<span class="game-info"><strong>'+g.title+'</strong><span>'+gestures[g.action]+'</span>'+Salone.record(g.action)+'</span>','game-tile')+Salone.star(g)+'</div>';
}
function gameMenu(){
  const favorites=location.hash==='#preferiti';
  const category=favorites?{id:'preferiti',name:'Preferiti',games:library.filter(g=>Salone.favorites.has(g.action))}:
    categories.find(c=>location.hash==='#'+c.id);
  if(!category){
    const games=Salone.recent(library);
    const recent=games.length?'<h2>Giochi recenti</h2><div class="mc-recent">'+games.map(g=>button(g.action,
      '<span class="last-art">'+gameArt(g)+'</span><span class="last-name"><strong>'+g.title+
      '</strong><small>Gioca</small></span>','last-game')).join('')+'</div>':'';
    return Salone.tools()+recent+Circuito.hub()+'<h2>Scegli una categoria</h2><div class="game-categories">'+categories.map((c,i)=>{
      const art=i?['vortice','borghi']:['prismi','passi'];
      return '<a class="portal" href="#'+c.id+'"><span class="portal-art" aria-hidden="true">'+
        art.map(id=>gameArt(library.find(g=>g.action===id))).join('')+'</span>'+
        '<strong>'+c.name+'</strong><span>'+c.description+'</span><b>Vedi i '+c.games.length+' giochi →</b></a>';
    }).join('')+'</div>'+MundoPlay.settings();
  }
  return '<a class="categories-back" href="#minigiochi">← Tutte le categorie</a>'+
    '<h2>'+category.name+'</h2><div class="game-list game-list-'+category.id+'">'+
    category.games.map(tile).join('')+'</div>'+
    (!category.games.length?'<p>Tocca la stella sulla copertina per aggiungere un gioco.</p>':'')+
    (category.id==='competitivi'?button('dev','Sviluppatore · Mondiali','wide'):'');
}
function showMenu(){
  mode='';
  game=create();
  draw();
  window.scrollTo(0,0);
  const heading=app.querySelector('h2');
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
}
let stopArcade,showArcadeGuide=false;
function arcadeScreen(g){
  const basic={passi:'Tocca per saltare. Scorri di lato per spostarti.',attico:'Tocca quando l’ombra copre la base.',prismi:'Tocca il bersaglio prima che arrivi il vetro.',ponteggi:'Tocca il lato senza vaso.',tetti:'Tocca per partire. Ritocca al centro della curva.',borghi:'Trascina e lascia cadere su una bolla uguale.',vortice:'Trascina verso le stelle. Evita chi ha più punti.'};
  const open=signedIn||showArcadeGuide;
  const login=open?'':'<div class="cup-head"><div><small>'+(g.goal?'COMPETITIVI · DEMO':'GIOCHI PER SVAGO')+'</small><strong>'+g.title+'</strong></div>'+
    button('back','Esci','exit')+'</div><div class="cup-body"><div class="arc-intro">'+ArcadeCity.art(g)+'<p>'+g.description+'</p></div>'+
    '<div class="mc-gesture">'+basic[g.action]+'</div>'+button('arcGuide','▶ Impara a giocare','learn-link')+houseLogin()+'</div>';
  app.innerHTML='<div class="cup-window arc-window">'+(open?'<div class="cup-body">Preparo il gioco… '+button('back','Esci')+'</div>':login)+'</div>';
  if(!open)return;
  const root=app.firstElementChild;
  ArcadeCity.load(g).then(mount=>{
    if(!root.isConnected)return;
    stopArcade=mount(root,{house:signedIn?game.house:null,houses,leave:()=>{
      if(signedIn)history.back();
      else{showArcadeGuide=false;draw();}
    }});
  }).catch(()=>{
    if(root.isConnected)root.innerHTML='<div class="cup-body">Gioco non disponibile. '+button('arcRetry','Riprova')+button('back','Esci')+'</div>';
  });
}
function draw(){
  if(stopArcade){stopArcade();stopArcade=null;}
  const arcade=ArcadeCity.get(mode);
  if(!arcade)showArcadeGuide=false;
  document.querySelector('.tree-dialog[open]')?.close();
  const puzzle=puzzles[mode];
  document.body.classList.toggle('playing',mode==='guest'||mode==='preview'||mode==='solo'||!!puzzle||!!arcade);
  if(arcade)return arcadeScreen(arcade);
  if(puzzle){
    const id=mode;
    app.innerHTML='<div class="cup-window"><div class="cup-head"><span class="bloom-icon" aria-hidden="true"><span class="'+puzzle.icon+'"></span></span><div><small>GIOCHI COMPETITIVI · DEMO</small><strong>'+puzzle.title+'</strong></div>'+
      button('back','Esci','exit')+'</div><div class="cup-body"><p role="status">Preparo la griglia…</p></div></div>';
    const body=app.querySelector('.cup-body'),challenge=history.state?.challenge;
    // Keep the first gesture stable while the board sheets arrive. Start
    // the engine in parallel so the sign-in form never waits for it.
    const styled=boardStyles(id).then(()=>{
      if(!body.isConnected)return;
      body.parentElement.classList.add('meadow',puzzle.theme);
      if(!signedIn)body.innerHTML=houseLogin();
    });
    function failed(error){
      if(!body.isConnected)return;
      console.warn('Griglia non disponibile',error);
      body.innerHTML='<p role="alert">Non riesco ad aprire la griglia.</p>'+button('retryPuzzle','Riprova','primary');
    }
    if(!signedIn)styled.catch(failed);
    Promise.all([styled,preparePuzzle(id)]).then(()=>{
      if(!body.isConnected)return;
      if(signedIn)Prato.mount(body,game.house,houses,id,challenge);
      else if(challenge)body.querySelector('[data-level]').textContent=Prato.levels[challenge.level];
    }).catch(error=>{if(signedIn)failed(error);});
    return;
  }
  if(mode==='solo')return soloScreen();
  if(!mode){
    signedIn=false;
    app.innerHTML=gameMenu();Salone.covers(app);Salone.markRecent(app);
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
  app.innerHTML=html+'</div>'+management()+record();
  $('privateNote').textContent=game.note||'';
}
function enterDev(){
  if(!owner())return;
  mode='dev';game=developer;
  $('ownerAccessDialog').close();
  draw();
}
function checkSession(){
  if(owner())return;
  if(developer.proposal?.image)URL.revokeObjectURL(developer.proposal.image);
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
  if(e.target.id==='continent'){game.dish=undefined;filterDishes();app.querySelector('.cup-body').scrollTop=0;}
  if(mode!=='dev'||!owner())return;
  if(e.target.id==='deadline'&&Number.isFinite(Date.parse(e.target.value)))game.deadline=Date.parse(e.target.value);
  if(e.target.id==='scenario')game.scenario=Number(e.target.value);
  if(e.target.id==='limit'&&!game.round){
    game.limit=Number(e.target.value);
    game.dish=game.proposal?.state==='approved'?candidates().length-1:undefined;
  }
});
app.addEventListener('click',e=>{
  const button=e.target.closest('[data-club]');
  if(button)Circuito.show(button);
});
app.addEventListener('keydown',e=>{
  if(e.target.id==='demoCode'&&e.key==='Enter'){
    e.preventDefault();
    app.querySelector('[data-do=login]').click();
  }
});
app.addEventListener('click',async e=>{
  const fixture=e.target.closest('.fixture[data-ballot]');
  if(fixture){openBallot(Number(fixture.dataset.ballot));return;}
  const target=e.target.closest('button[data-do]');
  if(!target)return;
  const action=target.dataset.do;
  const fromRecent=target.classList.contains('last-game');
  if(ArcadeCity.get(action)){
    history.pushState({gameEntry:action,fromRecent},'','#'+action);
    mode=action;game=create();signedIn=showArcadeGuide=false;draw();return;
  }
  if(action==='arcGuide'||action==='arcRetry'){if(action==='arcGuide')showArcadeGuide=true;draw();return;}
  if(action==='learn'){startLesson();return;}
  if((mode==='dev'||mode==='preview')&&!owner()){checkSession();return;}
  if(action==='dev'||action==='account'){
    target.disabled=true;
    try{await account();}catch{alert(translateGame('Accesso non disponibile. Riprova tra poco.'));}
    finally{target.disabled=false;}
    return;
  }
  if(action==='select'){
    game.dish=Number(target.dataset.index);
    if(tab==='home'){tab='vote';draw();}
    else{
      // Selecting one plate must not rebuild the gallery or reset its scroll.
      $('plates').querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      target.setAttribute('aria-pressed','true');
      selection(candidates());
    }
    $('selection').querySelector('button').focus();
    return;
  }
  if(action==='save'){saveCup();draw();return;}
  if(action==='tree'){openTree();return;}
  if(mode==='solo'&&signedIn&&soloAction(action,target))return;
  if(action==='stage'){
    game.boardRound=Number(target.dataset.round);
    const board=target.closest('.bracket');
    board.outerHTML=record();
    const jump=target.dataset.slot;
    const dest=jump===undefined?app.querySelector('.stages [aria-pressed=true]'):$('match-'+jump);
    if(dest){
      if(jump!==undefined)dest.tabIndex=-1;
      dest.focus({preventScroll:true});
      const scroller=dest.closest('.cup-body');
      if(scroller)scroller.scrollTop=jump===undefined?0:dest.offsetTop-app.querySelector('.board-head').offsetHeight;
      else dest.scrollIntoView({block:jump===undefined?'nearest':'center'});
    }
    return;
  }
  if(action==='draw')game.boardRound=null;
  tab='vote';
  switch(action){
    case 'nominate':
      if(signedIn&&!game.round&&!game.proposal)tab='nominate';
      break;
    case 'report':
      if(mode!=='dev')return;
      game.review='In verifica';game.note='';break;
    case 'resolve':case 'hold':
      if(mode!=='dev'||!$('reason'))return;
      if(!$('reason').value.trim()){$('reason').value='';$('reason').reportValidity();return;}
      game.note=$('reason').value.trim();
      game.review=action==='hold'?'In verifica':'Origine verificata';break;
    case 'approve':case 'reject':
      if(mode!=='dev'||!owner()||game.proposal?.state!=='pending')return;
      if(action==='approve')acceptProposal();else game.proposal.state='rejected';
      break;
    case 'home':case 'archive':case 'vote':case 'draw':case 'rewards':tab=action;break;
    case 'back':
      if(history.state?.gameEntry){history.back();return;}
      showMenu();return;
    case 'retryPuzzle':if(puzzles[mode])draw();return;
    case 'grattacieli':case 'quartieri':case 'prato':case 'solo':case 'guest':
      history.pushState({gameEntry:action,fromRecent},'',location.href);
      mode=action;game=create();signedIn=false;break;
    case 'preview':mode='preview';signedIn=false;break;
    case 'return':mode='dev';break;
    case 'sample':{
      for(const b of app.querySelectorAll('.sample'))b.setAttribute('aria-pressed',String(b===target));
      $('demoCode').value=target.querySelector('b').textContent;
      $('codeError').textContent='';
      // A returning player selects the marked demo code explicitly. Always
      // resolve it again through the normal whitelist below.
      const resume=history.state?.fromRecent&&target.querySelector('.mc-in-progress');
      if(resume&&!Salone.unfinished(mode,houses.find(h=>h.key===$('demoCode').value)?.number)){
        draw();return;
      }
      if(!target.querySelector('.cup-saved')&&!resume){
        app.querySelector('[data-do=login]').focus({preventScroll:true});
        app.querySelector('[data-do=login]').scrollIntoView({block:'nearest'});
        return;
      }
      // A marked demo opens the choice to resume. The clock stays paused.
    }
    // fall through
    case 'login':{
      const key=$('demoCode').value.trim().toUpperCase();
      const house=houses.find(h=>h.key===key);
      if(!house||(mode==='preview'&&game.house&&game.house!==house)){
        $('codeError').textContent='Codice non riconosciuto. Tocca un codice di prova.';
        $('demoCode').select();
        return;
      }
      MundoPlay.unlock();
      const invite=history.state?.invite;
      if(mode==='solo'&&invite)game={...newSolo(house),size:invite.extra,sweets:invite.sweets,theme:invite.theme};
      else if(mode==='guest'&&invite)game=create(invite.seed);
      else if(mode==='solo'){
        if(!soloGames.has(key))soloGames.set(key,newSolo(house));
        game=soloGames.get(key);
      }else if(mode==='guest'){
        if(!guestGames.has(key))guestGames.set(key,create());
        game=guestGames.get(key);
      }
      game.house=house;
      game.home=house.code;
      signedIn=true;tab='home';
      if(library.some(g=>g.action===mode)){
        Salone.remember(mode);Salone.store('team',house.number);
      }
      break;
    }
    case 'qualify':
      if(!game.round&&candidates()[game.dish])qualify(candidates()[game.dish]);
      break;
    case 'a':case 'b':{
      const m=game.matches[game.slot];
      play(m,m[action]);break;
    }
    case 'later':{
      const n=game.matches.length;
      for(let i=1;i<n;i++){
        const slot=(game.slot+i)%n;
        if(!game.matches[slot].winner){game.slot=slot;break;}
      }
      break;
    }
    case 'next':
      const next=game.matches.findIndex(m=>!m.winner);
      if(next===-1)advance();
      else game.slot=next;
      break;
    case 'advance':advance();break;
    case 'all':while(game.round<7)advance();break;
    case 'reset':
      if(!confirm(translateGame('Eliminare questa simulazione e iniziare un nuovo Mondiale?')))return;
      if(game.proposal?.image)URL.revokeObjectURL(game.proposal.image);
      if(mode==='dev')game=developer=create();
      else{
        game={...create(),house:game.house,home:game.home};
        if(!history.state?.invite)guestGames.set(game.house.key,game);
      }
      break;
    default:return;
  }
  draw();
  if(signedIn&&['guest','preview'].includes(mode)&&['qualify','a','b','next','advance'].includes(action))
    window.FinePartita(app.firstElementChild,game.round!==7);
  if(signedIn&&['a','b','next','qualify'].includes(action)){
    const focus=app.querySelector('.question,.voted,.crown h2');
    if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});}
  }
  if(!document.body.classList.contains('playing'))app.scrollIntoView({block:'start'});
});
$('rules').onclick=e=>{e.preventDefault();$('guida').open=true;$('guida').scrollIntoView();};
function directEntry(){
  // Old bookmarks, shared races and tutorials now return to the leisure
  // catalogue. Replace the stale entry so Back can leave the page.
  if(/^#(?:sprint|volaposta|tutorial-sprint|gara-1-sprint-.*)$/.test(location.hash)){
    history.replaceState(null,'','#svago');
    signedIn=false;showMenu();return true;
  }
  const invite=MundoPlay.invite(location.hash);
  if(invite){
    const category=categories.find(c=>c.games.some(g=>g.action===invite.id));
    history.replaceState(null,'','#'+category.id);
    history.pushState({gameEntry:invite.id,invite},'',MundoPlay.link(invite.id,invite.seed,invite.extra,invite.theme||invite.sweets)+(invite.winner==null?MundoPlay.splitLink(invite.ghost||[]):'~c'+invite.winner));
    mode=invite.id;signedIn=showArcadeGuide=false;game=create();draw();return true;
  }
  const arcade=ArcadeCity.get(location.hash.slice(1));
  if(arcade){
    history.replaceState(null,'','#'+arcade.category);
    history.pushState({gameEntry:arcade.action},'','#'+arcade.action);
    signedIn=showArcadeGuide=false;mode=arcade.action;game=create();draw();return true;
  }
  if(!['#grattacieli','#quartieri','#prato','#guest','#solo'].includes(location.hash))return false;
  const entry=location.hash.slice(1);
  history.replaceState(null,'',entry==='solo'?'#svago':'#competitivi');
  history.pushState({gameEntry:entry},'','#'+entry);
  signedIn=false;mode=entry;game=create();draw();return true;
}
function openChallenge(){
  const challengeLink=/^#sfida-([12])-(miccia|quartieri|grattacieli)-([0-4])-([0-9a-f]{8})$/.exec(location.hash);
  if(!challengeLink)return false;
  const [,version,type,difficulty,code]=challengeLink;
  if(version==='2'&&(type==='quartieri'||Number(difficulty)>1))return false;
  const gameEntry=type==='miccia'?'prato':type;
  history.replaceState(null,'','#competitivi');
  history.pushState({gameEntry,challenge:{version:Number(version),level:Number(difficulty),seed:parseInt(code,16)}},'',challengeLink[0]);
  signedIn=false;mode=gameEntry;game=create();draw();
  return true;
}
// The tutorial is an overlay. Going back should uncover the exact same
// game, even during a challenge or a move explanation.
let lesson;
function startLesson(){
  if(lesson||!lessons[mode])return;
  const slug=mode==='prato'?'miccia':mode==='guest'?'mondiali':mode;
  history.pushState({...history.state,lesson:true},'','#tutorial-'+slug);
  showLesson();
}
function showLesson(){
  const menu=app.querySelector('.game-options[open]');
  if(menu){menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}
  const id=mode;
  if(readyLessons.has(id)){
    lesson=Impara.open(app,id,signedIn,()=>history.back());
    return;
  }
  const pending=document.createElement('dialog');
  pending.className='tutorial-loading';
  pending.innerHTML='<p role="status">Preparo la lezione…</p>'+button('cancel','Indietro');
  pending.oncancel=e=>{e.preventDefault();history.back();};
  pending.onclick=e=>{
    e.stopPropagation();
    const action=e.target.closest('button')?.dataset.do;
    if(action==='retry'){lesson.close();lesson=null;showLesson();}
    else if(action==='cancel')history.back();
  };
  app.append(pending);pending.showModal();
  const ticket=lesson={close(){pending.close();pending.remove();}};
  Promise.all([boardStyles(id),loadStyle('scuola'),loadScript('scuola.js?v=18'),
    loadScript(lessons[id]),puzzles[id]&&preparePuzzle(id)]).then(()=>{
    if(lesson!==ticket)return;
    if(id==='guest'||id==='solo')GuidaSapori(catalog,dishLabel);
    readyLessons.add(id);
    lesson=Impara.open(app,id,signedIn,()=>history.back());
    ticket.close();
  }).catch(()=>{
    if(lesson===ticket)pending.innerHTML='<p role="alert">Lezione non disponibile.</p>'+
      button('retry','Riprova','primary')+button('cancel','Indietro');
  });
}
function openLessonLink(){
  const link=/^#tutorial-(miccia|quartieri|grattacieli|mondiali|solo)$/.exec(location.hash);
  if(!link)return false;
  mode=link[1]==='miccia'?'prato':link[1]==='mondiali'?'guest':link[1];
  const category=mode==='solo'?'#svago':'#competitivi';
  history.replaceState(null,'',category);
  history.pushState({gameEntry:mode},'',category);
  signedIn=false;game=create();draw();startLesson();
  return true;
}
window.addEventListener('popstate',()=>{
  if(lesson){
    lesson.close();lesson=null;
    if(history.state?.gameEntry===mode&&!history.state.lesson){
      // A retry from a direct tutorial can also restore the failed board
      // styles. Show the login again, without ever rebuilding an active game.
      if(!signedIn&&readyLessons.has(mode)&&app.querySelector('[data-do=retryPuzzle]'))draw();
      return;
    }
  }
  if(history.state?.lesson&&history.state.gameEntry===mode){showLesson();return;}
  if(openLessonLink())return;
  if(location.hash==='#guida')return;
  if(history.state?.gameEntry&&(ArcadeCity.get(history.state.gameEntry)||['guest','solo',...Object.keys(puzzles)].includes(history.state.gameEntry))){
    signedIn=false;mode=history.state.gameEntry;game=create();draw();
  }else if(!directEntry()&&!openChallenge())showMenu();
});
const developerLink=location.hash==='#sviluppatore';
if(developerLink)history.replaceState(null,'','#competitivi');
if(history.state?.gameEntry)history.replaceState(null,'',location.href);
if(!openLessonLink()&&!directEntry()&&!openChallenge())draw();
if(developerLink){
  app.querySelector('[data-do=dev]').click();
}
})();
