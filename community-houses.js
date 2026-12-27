/* Public, read-only house registry. Instagram IDs and private messages never reach this client. */
(function(){'use strict';
 const base='https://hqcsecqbwaxwmaleapse.supabase.co/rest/v1/community_houses',key='sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI';
 const cities=new Map(),pending=new Map();
 function valid(h){return h&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(h.city_id)&&/^[A-Z]{2}$/.test(h.country_code)&&/^[a-z0-9._]{1,30}$/.test(h.username)&&Number.isInteger(h.home_id)&&h.home_id>=1&&h.home_id<=34000000&&Number.isInteger(h.points)&&h.points>=0&&typeof h.id==='string';}
 async function read(query){const r=await fetch(base+'?'+query,{headers:{apikey:key},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error('House registry unavailable');const rows=await r.json();if(!Array.isArray(rows))throw Error('Invalid house registry');return rows.filter(valid);}
 function remember(rows){for(const h of rows){if(!cities.has(h.city_id))cities.set(h.city_id,new Map());cities.get(h.city_id).set(h.home_id,Object.freeze(h));}}
 const maximum=new Map();
 const extent=city=>maximum.get(city.id)||0;
 async function latest(city){
  const [last]=await read('city_id=eq.'+encodeURIComponent(city.id)+'&order=home_id.desc&limit=1');
  maximum.set(city.id,last?.city_id===city.id?last.home_id:0);
  return extent(city);
 }
 async function byKey(city,key){
  if(!/^[a-f0-9-]{36}$/i.test(key))return;
  const [row]=await read('city_id=eq.'+encodeURIComponent(city.id)+'&id=eq.'+encodeURIComponent(key)+'&limit=1');
  if(row&&row.id===key&&row.city_id===city.id){remember([row]);return resident(row);}
 }
 async function loadCity(city,page=0){
  if(!Number.isInteger(page)||page<0||page>=6800)throw RangeError('District');
  const id=city.id+':'+page,start=page*5000,end=start+5000;
  if(pending.has(id))return pending.get(id);
  const task=(async()=>{
   const rows=[];
   let cursor=start;
   while(cursor<end){
    const batch=await read('city_id=eq.'+encodeURIComponent(city.id)+'&home_id=gt.'+cursor+'&home_id=lte.'+end+'&order=home_id&limit=1000');
    if(!batch.length)break;
    const tail=batch.at(-1).home_id;
    if(tail<=cursor||tail>end||batch.some(h=>h.city_id!==city.id||h.home_id<=cursor||h.home_id>end))throw Error('Invalid registry range');
    rows.push(...batch);cursor=tail;
    if(batch.length<1000)break;
   }
   const old=cities.get(city.id);
   if(old)for(const slot of old.keys())if(slot>start&&slot<=end)cities.get(city.id).delete(slot);
   remember(rows);
   // Limit memory even on a trip through thousands of neighbourhoods.
   const store=cities.get(city.id);
   if(store)while(store.size>15000)store.delete(store.keys().next().value);
   while(cities.size>6)cities.delete(cities.keys().next().value);
   return rows;
  })();
  pending.set(id,task);
  try{return await task;}finally{pending.delete(id);}
 }
 const at=(city,id)=>cities.get(city)?.get(id);
 function style(h){const real=at(h.cityId||currentCity.id,h.id);if(!real)return null;return {points:real.points,paint:0,lawn:0,premium:false,garden:Object.fromEntries(GARDEN_CATALOG.map(item=>[item.id,0]))};}
 function resident(h){return {user:h.username,cityId:h.city_id,cityName:h.city_name,countryCode:h.country_code,residentId:h.home_id,houseId:h.id};}
 async function search(query){const q=query.trim().replace(/^@+/,'').toLowerCase();if(!/^[a-z0-9._]{2,30}$/.test(q))return[];const rows=await read('username=ilike.'+encodeURIComponent(q)+'*&order=username&limit=6');remember(rows);return rows.map(resident);}
 window.CommunityHomes=Object.freeze({loadCity,latest,extent,byKey,at,style,search,resident});
})();

