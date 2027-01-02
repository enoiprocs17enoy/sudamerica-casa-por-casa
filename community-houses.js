/* Public, read-only house registry. Instagram IDs and private messages never reach this client. */
(function(){'use strict';
 const base='https://hqcsecqbwaxwmaleapse.supabase.co/rest/v1/community_houses',key='sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI';
 const cities=new Map(),pending=new Map();
 // Gallery timestamps outlive individual cities and lots. Keep coverage
 // with the actual store so a new single-lot read cannot revive a page.
 const coverage=new WeakMap();
 function hasPage(city,page){return coverage.get(cities.get(city))?.has(page)===true;}
 // Scope invalidation to live reads, without retaining a history of cities.
 // An unscoped UUID or username can move, so invalidate it conservatively.
 const reading=new Set();
 function forget(city){
  for(const read of reading)if(!read.city||read.city===city)read.changed=true;
  cities.delete(city);maximum.delete(city);
  for(const key of pending.keys())if(key.startsWith(city+':'))pending.delete(key);
 }
 function valid(h){return h&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(h.city_id)&&/^[A-Z]{2}$/.test(h.country_code)&&/^[a-z0-9._]{1,30}$/.test(h.username)&&Number.isInteger(h.home_id)&&h.home_id>=1&&h.home_id<=34000000&&Number.isInteger(h.points)&&h.points>=0&&typeof h.id==='string';}
 const foundations=typeof document!=='undefined'&&document.getElementById('mc-foundations');
 const protocol=foundations?.dataset?.lots,compact=protocol==='1',c23=protocol==='c23',paired=compact||c23;
 const fields=c23?'id,city_id,city_name,country_code,home_id,points,username,house_shape,settings':
  'id,city_id,city_name,country_code,home_id,username,points'+(foundations?',house_shape':'');
 const isUUID=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
 function cityKey(city){
  const code=city?.id;
  if(c23&&(typeof code!=='string'||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(code)))throw Error('Invalid registry city');
  return code;
 }
 function normalize({id,city_id,city_name,country_code,home_id,username,points,house_shape,settings}){
  return {id,city_id,city_name,country_code,home_id,username,points,shape:['garden','court','urban'].includes(house_shape)?house_shape:null,
   appearance:paired&&settings?window.HouseShowcase.appearance(settings):null};
 }
 function unpack(data){
  if(!Array.isArray(data?.places)||!Array.isArray(data.lots)||data.lots.length>1000||data.places.length>data.lots.length)throw Error('Invalid lot batch');
  return data.lots.map(item=>{
   if(!Array.isArray(item)||item.length<6||item.length>7)throw Error('Invalid public lot');
   const [key,home_id,id,username,points,house_shape,settings]=item;
   const place=data.places[key];
   if(!Number.isInteger(key)||!Array.isArray(place)||place.length!==3||typeof place[1]!=='string')throw Error('Invalid city');
   const [city_id,city_name,country_code]=place;
   const row={id,city_id,city_name,country_code,home_id,username,points,house_shape,settings};
   if(!valid(row))throw Error('Invalid linked lot');
   return normalize(row);
  });
 }
 const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 function publicLot(h,city){
  if(!object(h)||Object.keys(h).length!==9||!isUUID(h.id)||
     typeof h.username!=='string'||typeof h.country_code!=='string'||typeof h.city_id!=='string'||!valid(h)||
     typeof h.city_name!=='string'||!/^[^\x00-\x1f\x7f]{1,150}$/u.test(h.city_name)||!h.city_name.trim()||
     h.points>1000000||city!==undefined&&city!==h.city_id||
     h.house_shape!==null&&!['garden','court','urban'].includes(h.house_shape)||
     h.settings!==null&&!object(h.settings))throw Error('Invalid public lot');
  const row=normalize(h);
  // The SQL view permits only public appearance fields. Reuse the gallery's
  // allowlist and reject a partial response before it replaces a good sector.
  const s=h.settings;
  if(s&&(Object.keys(s).length!==Object.keys(row.appearance||{}).length||
     s.garden!==undefined&&(!object(s.garden)||
      Object.keys(s.garden).length!==Object.keys(row.appearance?.garden||{}).length)))throw Error('Invalid public appearance');
  return row;
 }
 async function read(query,city,limit,priority='auto',commit){
  const ticket={city,focused:!!commit};reading.add(ticket);
  let timer;
  try{
   // Share the same seven-second deadline across both attempts, including
   // body decoding. Older mobile WebViews only provide AbortController.
   const options={priority,credentials:'omit',referrerPolicy:'no-referrer'};
   if(typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function')options.signal=AbortSignal.timeout(7000);
   else{
    const controller=new AbortController();
    options.signal=controller.signal;
    timer=setTimeout(()=>controller.abort(),7000);
   }
   // The candidate view uses a fixed local route. Never retry a failed local
   // read against the public project or follow redirects with a player's query.
   if(c23)Object.assign(options,{mode:'same-origin',redirect:'error',cache:'no-store'});
   else options.headers=compact?{apikey:key,'X-MC-Lots':'1'}:{apikey:key};
   const endpoint=c23?'/rest/v1/c23_public_lots':base;
   const url=endpoint+'?select='+fields+'&'+query+'&limit='+limit;
   // A global link or search can be invalidated even by a distant move.
   // Discard the entire answer and read once more from the same registry.
   // Retain the ticket's original order and all newer UUID/lot protections.
   let retry=paired&&city===undefined&&ticket.focused,rows;
   for(;;){
    const r=await fetch(url,options);
    if(!r.ok)throw Error('House registry unavailable');
    rows=await r.json();
    if(options.signal.aborted)throw Error('House registry timeout');
    if(!ticket.changed)break;
    if(!retry)throw Error('Registry changed');
    retry=false;ticket.changed=false;rows=undefined;
    options.cache='no-store';
   }
   if(!compact&&(!Array.isArray(rows)||c23&&rows.length>limit))throw Error('Invalid house registry');
   const data=c23?rows.map(h=>publicLot(h,city)):compact?unpack(rows):rows.filter(valid).map(normalize);
   // Keep focused reads registered through the synchronous cache update.
   return commit?commit(data,ticket):data;
  }finally{
   if(timer!==undefined)clearTimeout(timer);
   reading.delete(ticket);
  }
 }
 // Set iteration follows request order. Keep conflicts only for older
 // outstanding reads, never a permanent history of addresses or links.
 function protect(current,key){
  for(const ticket of reading){
   if(ticket===current)break;
   if(ticket.focused)(ticket.newer??=new Set()).add(key);
  }
 }
 const address=h=>h.city_id+':'+h.home_id;
 const stale=(ticket,h)=>ticket.newer?.has(h.id)||ticket.newer?.has(address(h));
 // A slower, older sector response must not repopulate a vacated lot or
 // replace a resident verified by a more recent, focused request.
 function touched(city,id){
  pending.get(city+':'+Math.floor((id-1)/5000))?.touched.add(id);
 }
 // A 16-bit UUID suffix can only rule out a city. Collisions and old
 // bits fall back to comparing the full ID. The 8 KiB filter disappears
 // with its city, and small caches need no allocation.
 const suffix=id=>parseInt(id.slice(-4),16)|0;
 function mark(bits,id){
  const n=suffix(id);
  bits[n>>>5]|=1<<(n&31);
 }
 function remember(rows,sector=false){
  for(const h of rows){
   if(!sector)touched(h.city_id,h.home_id);
   let store=cities.get(h.city_id);
   if(!store){
    if(cities.size>=6)cities.delete(cities.keys().next().value);
    cities.set(h.city_id,store=new Map());
   }
   store.set(h.home_id,Object.freeze(h));
   if(store.seen)mark(store.seen,h.id);
   else if(store.size>=512){
    store.seen=new Uint32Array(2048);
    for(const entry of store.values())mark(store.seen,entry.id);
   }
   if(store.size>15000){
    const oldest=store.keys().next().value;
    coverage.get(store)?.delete(Math.floor((oldest-1)/5000));
    store.delete(oldest);
   }
  }
 }
 const maximum=new Map();
 const extent=city=>maximum.get(city.id)||0;
 async function latest(city){
  const code=cityKey(city);
  const [last]=await read('city_id=eq.'+encodeURIComponent(code)+'&order=home_id.desc',code,1);
  maximum.delete(code);maximum.set(code,last?.city_id===code?last.home_id:0);
  if(maximum.size>32)maximum.delete(maximum.keys().next().value);
  return maximum.get(code);
 }
 async function byId(id){
  if(!isUUID(id))return;
  id=id.toLowerCase();
  return read('id=eq.'+id,undefined,1,'high',([row],ticket)=>verify(id,row,ticket));
 }
 function verify(id,row,ticket){
  if(ticket.newer?.has(id)||row&&stale(ticket,row))throw Error('Registry changed');
  if(row&&row.id!==id)throw Error('Invalid house link');
  protect(ticket,id);
  if(row)protect(ticket,address(row));
  // An earlier sector or search may be the only source of the old address.
  // Scan the bounded cache only on explicit link opens, without maintaining
  // a second city-wide resident index on the phone.
  const n=suffix(id);
  for(const store of cities.values()){
   if(store.seen&&!(store.seen[n>>>5]&(1<<(n&31))))continue;
   for(const h of store.values()){
    if(h.id!==id||row&&h.city_id===row.city_id&&h.home_id===row.home_id)continue;
    protect(ticket,address(h));
    touched(h.city_id,h.home_id);
    store.delete(h.home_id);
    coverage.get(store)?.delete(Math.floor((h.home_id-1)/5000));
   }
  }
  // A slow first read may still hold the previous address, even when it
  // has never reached the cache. Ignore that UUID only, not its neighbours.
  for(const job of pending.values())job.checked.add(id);
  if(row){remember([row]);return resident(row);}
 }
 async function byKey(city,key){
  if(!isUUID(key))return;
  const code=cityKey(city);
  key=key.toLowerCase();
  return read('city_id=eq.'+encodeURIComponent(code)+'&id=eq.'+key,code,1,'auto',([row],ticket)=>{
   if(row&&row.id===key&&row.city_id===code&&!stale(ticket,row)){remember([row]);return resident(row);}
  });
 }
 async function loadCity(city,page=0){
  if(!Number.isInteger(page)||page<0||page>=6800)throw RangeError('District');
  const code=cityKey(city),id=code+':'+page,start=page*5000,end=start+5000;
  if(pending.has(id))return pending.get(id).task;
  const touched=new Set(),checked=new Set();
  const task=(async()=>{
   const rows=[];
   let cursor=start;
   while(cursor<end){
    const batch=await read('city_id=eq.'+encodeURIComponent(code)+'&home_id=gt.'+cursor+'&home_id=lte.'+end+'&order=home_id',code,1000,'low');
    if(pending.get(id)?.touched!==touched)throw Error('Registry changed');
    if(!batch.length)break;
    const tail=batch.at(-1).home_id;
    if(tail<=cursor||tail>end||batch.some((h,i)=>h.city_id!==code||h.home_id<=(i?batch[i-1].home_id:cursor)||h.home_id>end))throw Error('Invalid registry range');
    rows.push(...batch);cursor=tail;
    if(batch.length<1000)break;
    if(cursor<end&&paired){
     if(window.scheduler?.yield)await window.scheduler.yield();
     else await new Promise(resolve=>setTimeout(resolve,0));
     if(pending.get(id)?.touched!==touched)throw Error('Registry changed');
    }
   }
   const fresh=touched.size||checked.size?rows.filter(h=>!touched.has(h.home_id)&&!checked.has(h.id)):rows;
   // UUIDs are unique within one SQL snapshot. A move across the cursor
   // between two HTTPS reads can nevertheless return one house twice.
   if(c23&&rows.length>1000){
    const seen=new Set();
    for(const h of fresh){
     if(seen.has(h.id))throw Error('Invalid registry snapshot');
     seen.add(h.id);
    }
   }
   const old=cities.get(code);
   if(old)for(const slot of old.keys())if(slot>start&&slot<=end&&!touched.has(slot))old.delete(slot);
   remember(fresh,true);
   const store=cities.get(code);
   if(store){
    let pages=coverage.get(store);
    if(!pages)coverage.set(store,pages=new Set());
    // A competing block may itself have been evicted during this read.
    pages.delete(page);
    if(!touched.size&&fresh.length&&fresh.length===rows.length)pages.add(page);
    if(pages.size>8)pages.delete(pages.values().next().value);
   }
   return fresh;
  })();
  pending.set(id,{task,touched,checked});
  try{return await task;}finally{if(pending.get(id)?.task===task)pending.delete(id);}
 }
 const at=(city,id)=>cities.get(city)?.get(id);
 // Only update the matching local snapshot after the manager RPC. A slow
 // sector, search or block started before the write cannot undo the update.
 function reflectPresentation({city_id,home_id,house_id,settings}){
  const row=at(city_id,home_id);
  if(!paired||!house_id||row?.id!==house_id)return false;
  protect(null,house_id);protect(null,address(row));
  remember([{...row,appearance:window.HouseShowcase.appearance(settings)}]);
  return true;
 }
 async function block(city,lo,hi,lot,uuid,live){
  if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<1||hi>34000000||hi-lo>=16||!Number.isInteger(lot)||lot<lo||lot>hi)throw RangeError('Block');
  if(c23&&Math.floor((lo-1)/5000)!==Math.floor((hi-1)/5000))throw RangeError('Block');
  if(c23&&(!isUUID(uuid)||typeof live!=='function'))return false;
  const code=cityKey(city);
  return read('city_id=eq.'+encodeURIComponent(code)+'&home_id=gt.'+(lo-1)+'&home_id=lte.'+hi+'&order=home_id',code,hi-lo+1,'high',(rows,ticket)=>{
   if(!live()||!rows.some(h=>h.id===uuid&&h.home_id===lot)||
      rows.some((h,i)=>ticket.newer?.has(h.id)||h.city_id!==code||h.home_id<lo||h.home_id>hi||i&&rows[i-1].home_id>=h.home_id))return false;
   // A previous block can omit a new occupant. Protect gaps too.
   if(ticket.newer)for(let id=lo;id<=hi;id++)if(ticket.newer.has(code+':'+id))return false;
   const store=cities.get(code);
   for(let id=lo;id<=hi;id++){touched(code,id);store?.delete(id)}
   remember(rows);return true;
  });
 }
 let basicGarden;
 function style(h){
  const real=at(h.cityId||currentCity.id,h.id);
  if(!real)return null;
  basicGarden??=Object.freeze(Object.fromEntries(GARDEN_CATALOG.map(item=>[item.id,0])));
  return {shape:real.shape,points:real.points,paint:0,lawn:0,premium:false,garden:basicGarden,...real.appearance};
 }
 function resident(h){return {user:h.username,cityId:h.city_id,cityName:h.city_name,countryCode:h.country_code,residentId:h.home_id,houseId:h.id};}
 async function search(query,{preview=false}={}){
  if(typeof query!=='string')return[];
  const q=query.trim().replace(/^@+/,'').toLowerCase();
  if(!/^[a-z0-9._]{2,30}$/.test(q))return[];
  // PostgreSQL ILIKE uses _ for a single wildcard. The compact API instead
  // compares literal prefixes and must receive the original spelling.
  const prefix=c23?q.replace(/_/g,'\\_'):q;
  return read('username=ilike.'+encodeURIComponent(prefix)+'*&order=username',undefined,6,'auto',(rows,ticket)=>{
   if(c23&&rows.some(h=>!h.username.startsWith(q)))throw Error('Invalid registry prefix');
   const fresh=ticket.newer?rows.filter(h=>!stale(ticket,h)):rows;
   // Suggestions can already reflect a moved or reassigned address while
   // the visible sector is still the previous snapshot. Only a selection
   // (byId + focusBlock) may change that snapshot, not typing or Escape.
   if(!paired||!preview)remember(fresh);
   return fresh.map(resident);
  });
 }
 window.CommunityHomes=Object.freeze({loadCity,latest,extent,byKey,byId,at,style,search,resident,block,forget,paired,hasPage,reflectPresentation});
})();

