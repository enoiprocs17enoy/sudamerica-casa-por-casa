// Read the v1 public draw in isolation. Keep the saved arrays unchanged:
// one incomplete edition must not make unrelated results disappear.
function decode(entry,lookup,codes){
  if(!entry||!Number.isSafeInteger(entry.date)||!Number.isFinite(new Date(entry.date).getTime())||
    !Array.isArray(entry.dishes)||entry.dishes.length!==64||!Array.isArray(entry.games)||entry.games.length!==63)return null;
  let pool=[];
  for(const dish of entry.dishes){
    if(!Array.isArray(dish))return null;
    const [name,code]=dish;
    if(!codes.has(code)||typeof name!=='string'||!/^\p{L}[\p{L}\p{M}\p{N} ’'()-]{1,47}$/u.test(name))return null;
    pool.push(lookup.get(code+':'+name)||{name,code,state:'approved'});
  }
  const history=[];
  let i=0;
  while(pool.length>1){
    const row=[];
    for(let j=0;j<pool.length;j+=2){
      const game=entry.games[i++];
      if(!Array.isArray(game))return null;
      const [left,right,first]=game;
      if(!Number.isSafeInteger(left)||!Number.isSafeInteger(right)||left<0||right<0||typeof first!=='boolean'||
        (left!==right&&first!==(left>right)))return null;
      const a=pool[j],b=pool[j+1];
      row.push({a,b,left,right,winner:first?a:b});
    }
    history.push(row);
    pool=row.map(m=>m.winner);
  }
  return {history,round:7,matches:[],date:entry.date};
}

export function records(rows,catalog,regions){
  const lookup=new Map(catalog.map(d=>[d.code+':'+d.name,d])),codes=new Set(regions);
  const read=row=>decode(row,lookup,codes);
  const editions=[],titles=new Map();
  let best=null,skipped=0;
  if(!Array.isArray(rows))throw Error('archive');
  for(const [index,row] of rows.entries()){
    const source=read(row);
    if(!source){skipped++;continue;}
    const final=source.history[5][0],dish=final.winner;
    const id=dish.code+':'+dish.name.normalize('NFC').toLowerCase();
    if(!titles.has(id))titles.set(id,{dish,count:0});
    titles.get(id).count++;
    // Materialize the full bracket again only when it is requested.
    const edition={number:rows.length-index,date:source.date,final,open:()=>read(row)};
    editions.push(edition);
    source.history.forEach((matches,round)=>matches.forEach((m,slot)=>{
      const total=m.left+m.right;
      if(!best||total>best.total)best={edition,round,slot,total,m};
    }));
  }
  const leaders=[...titles.values()].sort((a,b)=>b.count-a.count).slice(0,3);
  return {editions,leaders,best,skipped};
}

// Follow the winning side back through the fixed bracket. A tie, including
// 0–0, is decided by the stored winner, never guessed from the vote count.
export function route(source){
  const steps=[];
  let slot=0;
  for(let round=5;round>=0;round--){
    const m=source.history[round][slot],first=m.a===m.winner;
    steps.unshift({round,slot,opponent:first?m.b:m.a,won:first?m.left:m.right,other:first?m.right:m.left});
    slot=slot*2+(first?0:1);
  }
  return steps;
}

const name=d=>'<bdi data-i18n-skip>'+d.name+'</bdi>';
const score=(a,b)=>'<b dir="ltr" data-i18n-skip>'+a+' – '+b+'</b>';
const pathTitle='Percorso del campione';

export function journey(box,source,{rounds,dishLabel,photo,origin,openTree}){
  const steps=route(source);
  box.innerHTML='<div class="cup-lead">'+dishLabel(source.history[5][0].winner,true)+'</div>'+
    '<p class="note">Il primo punteggio è del campione. Tocca una sfida per vederla sul tabellone.</p>'+
    steps.map(({round,opponent,won,other},i)=>
      '<button class="cup-leg" data-leg="'+i+'"><span class="cup-stop" aria-hidden="true">'+(i+1)+'</span>'+
      '<span class="cup-opponent">'+photo(opponent,true)+origin(opponent)+'</span>'+
      '<span><small>'+rounds[round+1]+'</small>'+name(opponent)+'</span><span>'+score(won,other)+
      (won===other?'<small>Pareggio</small>':'')+'</span><span aria-hidden="true">›</span></button>').join('');
  box.onclick=e=>{
    const button=e.target.closest('[data-leg]');
    if(button)openTree(source,steps[button.dataset.leg]);
  };
}

let dates,dateLocale;
export function mount(box,rows,tools){
  const {editions,leaders,best,skipped}=records(rows,tools.catalog,tools.regions);
  const perPage=4;
  const lang=document.documentElement.lang||'it';
  if(dateLocale!==lang){
    dates=new Intl.DateTimeFormat(lang,{dateStyle:'medium'});
    dateLocale=lang;
  }
  box.innerHTML=(skipped?'<p role="status">Alcune edizioni sono illeggibili. I salvataggi originali sono rimasti intatti.</p>':'')+
    (!best?(skipped?'':'<p>Salva la prima edizione dal podio.</p>'):
      '<details class="cup-leaders"><summary>Statistiche delle edizioni</summary><div></div></details>'+
      '<div class="cup-editions"></div>');
  if(!best)return;
  const stats=box.querySelector('.cup-leaders');
  stats.ontoggle=()=>{
    if(!stats.open||stats.lastElementChild.childElementCount)return;
    stats.lastElementChild.innerHTML='<h3>Piatti con più titoli</h3>'+
      leaders.map(({dish,count})=>'<div class="cup-lead">'+tools.dishLabel(dish,true)+'<b>× '+count+'</b></div>').join('')+
      '<button class="cup-best"><small>Record di voti</small><span>'+name(best.m.a)+' '+score(best.m.left,best.m.right)+' '+name(best.m.b)+'</span></button>';
    stats.querySelector('.cup-best').onclick=()=>tools.openTree(best.edition.open(),best);
  };
  const page=box.querySelector('.cup-editions');
  function show(start){
    const current=editions.slice(start,start+perPage);
    page.innerHTML=current.map(({number,date,final})=>{
      const first=final.a===final.winner;
      return '<article class="cup-edition"><div class="cup-date"><strong><span>Edizione</span> '+number+'</strong>'+
        '<span data-i18n-skip>'+dates.format(date)+'</span></div>'+
        '<div class="cup-lead">'+tools.dishLabel(final.winner,true)+'<span aria-hidden="true">🏆</span></div>'+
        '<div class="cup-final"><small>Finale</small>'+score(first?final.left:final.right,first?final.right:final.left)+
        name(first?final.b:final.a)+'</div>'+
        '<details class="cup-path"><summary>'+pathTitle+'</summary><div></div></details>'+
        '<button class="past-tree">Apri tabellone</button></article>';
    }).join('')+(editions.length<=perPage?'':'<div class="cup-pages">'+
      (start?'<button data-page="newer">Più recenti</button>':'')+
      (start+perPage<editions.length?'<button data-page="older">Più vecchie</button>':'')+'</div>');
    page.querySelectorAll('.cup-edition').forEach((card,i)=>{
      const details=card.querySelector('details');
      let source;
      const open=()=>source??=current[i].open();
      details.ontoggle=()=>{
        if(details.open&&!details.lastElementChild.childElementCount)journey(details.lastElementChild,open(),tools);
      };
      card.querySelector('.past-tree').onclick=()=>tools.openTree(open());
    });
    for(const button of page.querySelectorAll('[data-page]'))button.onclick=()=>{
      show(start+(button.dataset.page==='older'?perPage:-perPage));
      const top=page.firstElementChild;
      top.tabIndex=-1;top.focus({preventScroll:true});top.scrollIntoView({block:'start'});
    };
  }
  show(0);
}
