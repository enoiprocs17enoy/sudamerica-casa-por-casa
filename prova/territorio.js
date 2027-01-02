// Standalone sample for /prova/. Resolve game reads in this tab, including
// when storage is disabled. Only static resources can go to the server.
(()=>{
 'use strict';
 const load=window.fetch.bind(window);
 const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'
 }});
 window.fetch=async(input,options={})=>{
  const request=input instanceof Request?input:null;
  const url=new URL(request?request.url:input,document.baseURI);
  if((options.signal??request?.signal)?.aborted)throw new DOMException('Aborted','AbortError');
  if((options.method??request?.method??'GET').toUpperCase()!=='GET')return response([],405);
  if(url.protocol==='data:'||url.protocol==='blob:')return load(input,options);
  if(url.origin!==location.origin||url.username||url.password)return response([],403);
  if(url.pathname==='/rest/v1/c23_public_lots')return response(registry(url.searchParams));
  if(url.pathname==='/world/standings')return response(standings(url.searchParams));
  if(!/^\/(?:releases\/|world-cities\/|world-[\w-]+\.)/.test(url.pathname)||
     !/\.(?:json|geojson|bin|gz|png|webp|jpg|svg|js)$/i.test(url.pathname))return response([],404);
  return load(url.href,{signal:options.signal??request?.signal,priority:options.priority,
   credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',mode:'same-origin'});
 };

 const houseId='11111111-2222-4333-8444-555555555555';
 const places=[
  ['gn-3173435','Milano','IT','milano',416],
  ['gn-3169070','Roma','IT','roma',352],
  ['gn-3172394','Napoli','IT','napoli',208],
  ['gn-3165524','Torino','IT','torino',192],
  ['gn-3178197','Conegliano','IT','conegliano',64],
  ['ar-mar-del-plata','Mar del Plata','AR','plata',368],
  ['gn-2661567','Bellinzona','CH','bellinzona',96]
 ].map(([city_id,city_name,country_code,slug,last],index)=>({
  city_id,city_name,country_code,slug,last,index,
  prefix:'7000000'+(index+1)+'-6d63-4370-80be-'
 }));
 const byCity=new Map(places.map(p=>[p.city_id,p]));
 const params=new URLSearchParams(location.search);
 const shapes=['garden','court','urban'];
 const languages=['it','en','es','fr','pt-BR','de','ar','ja','zh-Hans','id'];
 const lang=languages.includes(params.get('lang'))?params.get('lang'):'it';
 const bounded=(n,max,fallback=0)=>Number.isInteger(n)&&n>=0&&n<=max?n:fallback;
 const direct=params.get('home')===houseId&&byCity.get(params.get('city'));
 const fallback=direct&&shapes.includes(params.get('shape'))&&/^[0-7]$/.test(params.get('paint'))&&/^[0-3]$/.test(params.get('lawn'));
 function preference(){
  if(fallback)return {city:direct.city_id,shape:params.get('shape'),paint:Number(params.get('paint')),lawn:Number(params.get('lawn'))};
  try{
   const encoded=localStorage.getItem('mc-prova-v43-casa');
   if(encoded&&encoded.length<512){
    const saved=JSON.parse(encoded);
    if(byCity.has(saved?.city))return saved;
   }
  }catch{}
  return {city:(direct||places[0]).city_id};
 }
 const choice=preference(),place=byCity.get(choice.city);
 const home=Object.freeze({
  id:houseId,city_id:place.city_id,city_name:place.city_name,country_code:place.country_code,
  home_id:1,username:'prova_mondo',points:bounded(choice.points,1000000),
  house_shape:shapes.includes(choice.shape)?choice.shape:'court',
  settings:Object.freeze({paint:bounded(choice.paint,7,1),lawn:bounded(choice.lawn,3),premium:false})
 });
 const linkParams=new URLSearchParams({lang,city:home.city_id,country:home.country_code,home:home.id});
 if(fallback)for(const key of ['shape','paint','lawn'])linkParams.set(key,params.get(key));
 // Only the sample player can occupy #1. All other addresses and links
 // stay stable even when the player chooses another town in Direct.
 const towns=Object.freeze(places.map(p=>Object.freeze(p===place?
  [p.city_id,p.last]:[p.city_id,p.last-1,Object.freeze([2,p.last])])));
 const foundations=document.createElement('script');
 foundations.type='application/json';
 foundations.id='mc-foundations';
 foundations.dataset.lots='c23';
 foundations.textContent=JSON.stringify(towns);
 document.body.append(foundations);

 // Deterministic scenery. Expand just the requested block or sector.
 const username=(p,n)=>'mc_'+p.slug+'_'+String(n).padStart(3,'0');
 function score(p,n){
  if(n===1)return home.points;
  const seed=(Math.imul(n+500*p.index,2654435761)>>>0)%10000;
  if(n<=16)return seed%1450;
  return seed<7000?seed%3700:seed<9500?seed:seed<9960?seed+6500:seed+23000;
 }
 function lot(city,n){
  const p=byCity.get(city);
  if(!p||!Number.isInteger(n)||n<1||n>p.last)return;
  if(n===1)return p===place?home:undefined;
  const style=n+11*p.index;
  return {
   id:p.prefix+String(n).padStart(12,'0'),city_id:city,city_name:p.city_name,country_code:p.country_code,
   home_id:n,username:username(p,n),points:score(p,n),house_shape:shapes[style%3],
   settings:{paint:(style*5)%8,lawn:Math.floor(style/3)%4,premium:false}
  };
 }
 function find(id){
  if(id===houseId)return home;
  if(!/^7000000[1-7]-6d63-4370-80be-\d{12}$/.test(id))return;
  const row=lot(places[Number(id[7])-1].city_id,Number(id.slice(-12)));
  if(row?.id===id)return row;
 }
 function registry(q){
  const city=q.get('city_id')?.slice(3);
  if(q.has('id')){
   const row=find(q.get('id').slice(3));
   return row&&(!city||city===row.city_id)?[row]:[];
  }
  const rows=[];
  if(q.has('username')){
   const prefix=q.get('username').slice(6,-1).replace(/\\_/g,'_');
   if(!/^[a-z0-9._]{2,30}$/.test(prefix))return rows;
   if(home.username.startsWith(prefix))return [home];
   for(const p of alphabetical){
    const start='mc_'+p.slug+'_';
    if(!start.startsWith(prefix)&&!prefix.startsWith(start))continue;
    for(let n=2;n<=p.last;n++)if(username(p,n).startsWith(prefix)){
     rows.push(lot(p.city_id,n));
     if(rows.length===6)return rows;
    }
   }
   return rows;
  }
  const p=byCity.get(city);
  if(!p)return rows;
  if(q.get('order')==='home_id.desc')return [lot(city,p.last)];
  const [lo,hi]=q.getAll('home_id');
  const first=Number(lo?.slice(3))+1,last=Math.min(Number(hi?.slice(4)),p.last);
  const limit=bounded(Number(q.get('limit')),1000);
  if(!Number.isSafeInteger(first)||first<1||!Number.isInteger(last))return rows;
  for(let n=first;n<=last&&rows.length<limit;n++){
   const row=lot(city,n);
   if(row)rows.push(row);
  }
  return rows;
 }
 const alphabetical=places.slice().sort((a,b)=>a.slug<b.slug?-1:1);

 // As in the gallery, return the top ten plus the selected house. Keep
 // just the leading scores and a rank counter, never a global resident list.
 function standings(q){
  const city=q.get('city'),country=q.get('country'),weekly=q.get('week')==='1';
  const focus=find(q.get('home'));
  const leaders=[];
  const includes=p=>(!city||p.city_id===city)&&(!country||p.country_code===country);
  function value(p,n){
   const points=score(p,n);
   return weekly?Math.min(points,(n*61+13*p.index)%440):points;
  }
  const selected=focus&&includes(focus)?byCity.get(focus.city_id):null;
  const chosen=selected?value(selected,focus.home_id):0;
  let total=0,rank=1;
  for(const p of places){
   if(!includes(p))continue;
   for(let n=p===place?1:2;n<=p.last;n++){
    total++;
    const v=value(p,n);
    if(selected&&(v>chosen||v===chosen&&(p.index<selected.index||p===selected&&n<focus.home_id)))rank++;
    if(leaders.length===10&&v<=leaders[9].value)continue;
    let k=leaders.length;
    while(k&&leaders[k-1].value<v)k--;
    leaders.splice(k,0,{p,n,value:v});
    if(leaders.length>10)leaders.pop();
   }
  }
  if(selected&&rank>10)leaders.push({p:selected,n:focus.home_id,value:chosen});
  return leaders.map(({p,n,value},i)=>{
   const {id,city_id,city_name,country_code,home_id,username,points}=lot(p.city_id,n);
   return {id,city_id,city_name,country_code,home_id,username,points,
    position_now:i===10?rank:i+1,total,gain:weekly?value:0};
  });
 }
 window.MundoProvaTerritorio=Object.freeze({home,towns,lot,link:'/prova/?'+linkParams});
})();
