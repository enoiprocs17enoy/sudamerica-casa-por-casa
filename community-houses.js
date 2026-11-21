/* Public, read-only house registry. Instagram IDs and private messages never reach this client. */
(function(){'use strict';
 const base='https://hqcsecqbwaxwmaleapse.supabase.co/rest/v1/community_houses',key='sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI';
 const cities=new Map(),pending=new Map();
 function valid(h){return h&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(h.city_id)&&/^[A-Z]{2}$/.test(h.country_code)&&/^[a-z0-9._]{1,30}$/.test(h.username)&&Number.isInteger(h.home_id)&&h.home_id>=1&&h.home_id<=5000&&Number.isInteger(h.points)&&h.points>=0&&typeof h.id==='string';}
 async function read(query){const r=await fetch(base+'?'+query,{headers:{apikey:key},credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error('House registry unavailable');const rows=await r.json();if(!Array.isArray(rows))throw Error('Invalid house registry');return rows.filter(valid);}
 function remember(rows){for(const h of rows){if(!cities.has(h.city_id))cities.set(h.city_id,new Map());cities.get(h.city_id).set(h.home_id,Object.freeze(h));}}
 async function loadCity(city){if(pending.has(city.id))return pending.get(city.id);const task=(async()=>{const rows=[];for(let offset=0;offset<5000;offset+=1000){const page=await read('city_id=eq.'+encodeURIComponent(city.id)+'&order=home_id&limit=1000&offset='+offset);rows.push(...page);if(page.length<1000)break;}cities.set(city.id,new Map());remember(rows);return rows;})();pending.set(city.id,task);try{return await task;}finally{pending.delete(city.id);}}
 const at=(city,id)=>cities.get(city)?.get(id);
 function style(h){const real=at(h.cityId||currentCity.id,h.id);if(!real)return null;return {points:real.points,paint:0,lawn:0,premium:false,garden:Object.fromEntries(GARDEN_CATALOG.map(item=>[item.id,0]))};}
 function resident(h){return {user:h.username,cityId:h.city_id,cityName:h.city_name,countryCode:h.country_code,residentId:h.home_id,houseId:h.id};}
 async function search(query){const q=query.trim().replace(/^@+/,'').toLowerCase();if(!/^[a-z0-9._]{2,30}$/.test(q))return[];const rows=await read('username=ilike.'+encodeURIComponent(q)+'*&order=username&limit=6');remember(rows);return rows.map(resident);}
 window.CommunityHomes=Object.freeze({loadCity,at,style,search,resident});
})();

