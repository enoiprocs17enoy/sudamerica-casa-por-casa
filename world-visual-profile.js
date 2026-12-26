/* Shared visual foundation for the actual game. No resident or save-state access. */
(()=>{'use strict';
const id='world-daylight-2';
function applyScene(T,scene){
 if(scene.userData.renderProfile)return false;
 const lights=[];scene.traverse(o=>{if(o.isLight)lights.push(o);});
 for(const light of lights)if(light.isHemisphereLight){light.color.set(0xe0efff);light.groundColor.set(0xffdebf);light.intensity=.94;}
 const sun=lights.find(o=>o.isDirectionalLight&&!o.userData.mundoBounce);
 if(sun){sun.color.set(0xffe8c5);sun.intensity=3.14;}
 if(!lights.some(o=>o.userData.mundoBounce)){
  const bounce=new T.DirectionalLight(0xe4edff,.28);bounce.position.set(35,18,-45);bounce.userData.mundoBounce=true;scene.add(bounce);
 }
 scene.userData.renderProfile={mundoProfileId:id,shadowRadius:3.0,romanShadowRadius:7.25,detailShadowRadius:2.5,detailShadows:false,romanNearShadows:true,romanDiffuseIntensity:1.04,romanDaylight:{sun:0xffd49d,sky:0xe9f1ff,ground:0xcaa783,exposure:1.06,sunOffsetX:155,sunHeight:205},outdoorEnvironment:true,surfaceContact:true,contactShading:false,romanSurfaceContact:true,contactRadius:.70,colourGrade:{vibrance:.12,warmth:.008}};
 return true;
}
window.MundoVisualProfile=Object.freeze({id,applyScene});
})();

/* One clock for the active game. The map and the model packs stay independent. */
;window.CityLight=(()=>{
 'use strict';
 const names={
  it:['Orario e meteo','Orario','Alba','Pomeriggio','Notte'],en:['Time and weather','Time of day','Dawn','Afternoon','Night'],
  es:['Hora y clima','Hora del día','Amanecer','Tarde','Noche'],fr:['Heure et météo','Heure','Aube','Après-midi','Nuit'],
  de:['Tageszeit und Wetter','Tageszeit','Morgendämmerung','Nachmittag','Nacht'],pt:['Horário e clima','Horário','Amanhecer','Tarde','Noite'],
  ar:['الوقت والطقس','وقت اليوم','الفجر','بعد الظهر','الليل'],id:['Waktu dan cuaca','Waktu','Fajar','Siang','Malam'],
  ja:['時間帯と天気','時間帯','夜明け','午後','夜'],zh:['时段和天气','时段','黎明','下午','夜晚']
 };
 const hours=['dawn','morning','noon','day','golden','sunset','night','custom'];
 const icons=['🌅','🌤️','☀️','☀️','🌆','🌇','🌙','🕘'];
 const words={
  it:['Automatico','Mattina','Mezzogiorno','Ora dorata','Tramonto','Ora simulata','Ora locale','Ripristina orario e meteo reali','Sole di mezzanotte','Notte polare'],
  en:['Automatic','Morning','Noon','Golden hour','Sunset','Simulated time','Local time','Restore real time and weather','Midnight sun','Polar night'],
  es:['Automático','Mañana','Mediodía','Hora dorada','Atardecer','Hora simulada','Hora local','Restaurar hora y clima reales','Sol de medianoche','Noche polar'],
  fr:['Automatique','Matin','Midi','Heure dorée','Coucher du soleil','Heure simulée','Heure locale','Rétablir l’heure et la météo réelles','Soleil de minuit','Nuit polaire'],
  de:['Automatisch','Morgen','Mittag','Goldene Stunde','Sonnenuntergang','Simulierte Zeit','Ortszeit','Aktuelle Ortszeit und Wetter übernehmen','Mitternachtssonne','Polarnacht'],
  pt:['Automático','Manhã','Meio-dia','Hora dourada','Pôr do sol','Hora simulada','Hora local','Restaurar hora e clima reais','Sol da meia-noite','Noite polar'],
  ar:['تلقائي','الصباح','الظهر','الساعة الذهبية','الغروب','وقت المحاكاة','التوقيت المحلي','استعادة الوقت والطقس الفعليين','شمس منتصف الليل','الليل القطبي'],
  id:['Otomatis','Pagi','Tengah hari','Jam keemasan','Matahari terbenam','Waktu simulasi','Waktu setempat','Pulihkan waktu dan cuaca aktual','Matahari tengah malam','Malam kutub'],
  ja:['自動','朝','正午','夕方','夕暮れ','指定時刻','現地時刻','実際の時刻と天気に戻す','白夜','極夜'],
  zh:['自动','早晨','正午','黄金时刻','日落','模拟时间','当地时间','恢复实际时间和天气','极昼','极夜']
 };
 const phase={value:0};
 let hour='day',control,clock,lights,oldScene,oldCity,lastPhase,lastEvening;
 const halos=new WeakMap(),environment=new Map(),weights={value:{x:0,y:0}},wind={value:{x:0,y:0}};
 let fromX=0,fromY=0,toX=0,toY=0,started=-Infinity,motion;
 function tick(){
  const time=performance.now(),w=weights.value;
  const still=motion?.matches||(typeof v4!=='undefined'&&!v4.motion);
  const u=still?1:Math.min(1,(time-started)/920),t=u*u*(3-2*u);
  w.x=fromX*(1-t)+toX*t;
  w.y=fromY*(1-t)+toY*t;
  const a=still?0:time*.001,breeze=window.CityStreets?.wind;
  const sway=.73*Math.sin(1.72*a)+.27*Math.sin(3*a);
  wind.value.x=sway*.56+(breeze?.x||0)*(.62+.38*sway);
  wind.value.y=.34*Math.sin(2.35*a)+(breeze?.z||0)*(.62+.38*sway);
 }
 // Sample once per minute, outside the draw loop. Find the local transit
 // closest to civil noon, then refine both horizon crossings separately.
 const rad=Math.PI/180,turn=Math.PI*2,dayMs=86400000,horizon=Math.sin(-.833*rad);
 const wrap=m=>(m%1440+1440)%1440;
 const display=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 function sunAt(now){
  const days=now/dayMs-10957.5,anomaly=(357.528+.9856003*days)*rad;
  const longitude=(280.46+.9856474*days+1.915*Math.sin(anomaly)+.020*Math.sin(2*anomaly))*rad;
  const tilt=(23.439-.0000004*days)*rad;
  const ascension=Math.atan2(Math.cos(tilt)*Math.sin(longitude),Math.cos(longitude));
  const declination=Math.asin(Math.sin(tilt)*Math.sin(longitude));
  const angle=(280.46061837+360.98564736629*days+place.lng)*rad-ascension;
  const lat=place.lat*rad;
  const mid=Math.sin(lat)*Math.sin(declination),swing=Math.cos(lat)*Math.cos(declination);
  return {mid,swing,angle:Math.atan2(Math.sin(angle),Math.cos(angle))};
 }
 function daylight(now,minute){
  const noon=now+(720-minute)*60000;
  const transit=noon-sunAt(noon).angle/turn*dayMs;
  const {mid,swing}=sunAt(transit);
  const polar=mid-swing>=horizon?1:mid+swing<=horizon?-1:0;
  function crossing(sign){
   let at=transit;
   for(let i=0;i<2;i++){
    const s=sunAt(at);
    const arc=Math.acos(Math.max(-1,Math.min(1,(horizon-s.mid)/s.swing)));
    at+=Math.atan2(Math.sin(sign*arc-s.angle),Math.cos(sign*arc-s.angle))/turn*dayMs;
   }
   return Math.round(at/60000)*60000;
  }
  const localPeak=localTime(Math.round(transit/60000)*60000);
  return {mid,swing,polar,peak:localPeak?toMinutes(localPeak):720,
   rise:polar?null:crossing(-1),set:polar?null:crossing(1)};
 }
 const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
 function lightAt(s){
  const height=s.mid+s.swing*Math.cos(s.angle),morning=Math.sin(s.angle)<0;
  const night=1-smooth(-.147,.075,height);
  const warmth=(1-night)*(1-smooth(.045,.5,height));
  const name=height<-.12?'night':height<.06?(morning?'dawn':'sunset'):
   !morning&&height<.23?'golden':Math.cos(s.angle)>.94?'noon':morning?'morning':'day';
  return [name,warmth,night];
 }
 const presets={dawn:[1,0,360],morning:[.24,0,540],noon:[0,0,720],day:[0,0,900],
  golden:[.88,0,1050],sunset:[.73,.27,1080],night:[0,1,1320]};
 let preference='auto',place,minuteTimer,zones,loadingZones,formatter,calendar,custom=720,ui;
 let copy=words.it,parts,localMinute=720;
 try{
  const saved=localStorage.getItem('mc.light'),n=Number(localStorage.getItem('mc.minute')??720);
  if(Number.isInteger(n)&&n>=0&&n<1440)custom=n;
  if(hours.includes(saved)&&(saved!=='custom'||window.MundoExplore))preference=saved;
 }catch{}
 function localTime(now){
  const area=zones?.[place?.countryCode];
  const zone=typeof area==='string'?area:area?.[place?.id]||area?.[place?.adminCode]||area?.['*'];
  const locale=document.documentElement.lang||'it';
  if(!formatter||formatter.zone!==zone||formatter.locale!==locale){
   formatter={zone,locale};
   const aliases={'Europe/Kyiv':'Europe/Kiev','America/Coyhaique':'America/Punta_Arenas','Pacific/Kanton':'Pacific/Enderbury','America/Ciudad_Juarez':'America/Denver'};
   for(const timeZone of [zone,aliases[zone]]){
    if(!timeZone)continue;
    try{
     formatter.time=new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
     formatter.date=new Intl.DateTimeFormat(locale,{timeZone,day:'numeric',month:'short',weekday:'short'});
     break;
    }catch{/* Leave the civil clock blank if no zone is supported. */}
   }
  }
  return formatter.time?.format(now)||'';
 }
 function loadZones(){
  if(zones||loadingZones)return;
  loadingZones=fetch('releases/9.36.1/city-zones-v1.json')
   .then(response=>response.ok?response.json():null)
   .then(data=>{if(data){zones=data;updateHour()}})
   .catch(()=>{}).finally(()=>{loadingZones=null});
 }
 function makePanel(fields,weather){
  const info=document.createElement('div'),timeline=document.createElement('div');
  info.className='mc-local';
  info.innerHTML='<div><strong><span></span><bdi></bdi></strong><span></span></div><div class="mc-sun-times"><span></span><span></span></div>';
  const [city,times]=info.children;
  const arc='<svg width="20" height="18" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 17h20M6 17a6 6 0 0 1 12 0" fill="#ffbd26"/><path d="M12 1v7m-3 -4 3 -3 3 3"';
  times.firstChild.innerHTML=arc+'/></svg><bdi></bdi>';
  times.lastChild.innerHTML=arc+' transform="translate(0 9) scale(1 -1)"/></svg><bdi></bdi>';
  timeline.className='mc-timeline';
  timeline.innerHTML='<div><span></span><bdi></bdi></div><input id="mcMinutes" type="range" dir="ltr" min="0" max="1439" step="1">';
  const slider=timeline.lastChild,reset=document.createElement('button');
  reset.type='button';reset.className='mc-real';
  fields.prepend(info);fields.append(timeline,reset);
  slider.oninput=()=>{
   custom=slider.valueAsNumber;preference='custom';
   updateHour(false,true);
  };
  slider.onchange=()=>{try{localStorage.setItem('mc.minute',custom);localStorage.setItem('mc.light','custom')}catch{}};
  reset.onclick=()=>{
   for(const select of [control,weather])if(select.value!=='auto'){
    select.value='auto';select.dispatchEvent(new Event('change',{bubbles:true}));
   }
  };
  return {fields,city,times,timeline,slider,reset};
 }
 const toMinutes=s=>Number(s.slice(0,2))%24*60+Number(s.slice(-2));
 function atMinute(m){
  return lightAt({mid:calendar.mid,swing:calendar.swing,angle:(m-calendar.peak)*turn/1440});
 }
 // Sample the real length of daylight for the native range track, including
 // seasons where sunset is after midnight. No work during a drag or frame.
 function skyTrack(){
  const stops=[];
  for(let m=0;m<=1440;m+=30){
   const [,warm,night]=atMinute(m),day=1-warm-night;
   const channel=(d,w,n)=>Math.round(day*d+warm*w+night*n);
   stops.push('rgb('+channel(255,255,41)+','+channel(222,141,37)+','+channel(99,80,103)+')');
  }
  return 'linear-gradient(90deg,'+stops.join(',')+')';
 }
 function showHour(time,sliding){
  const changed=control.value!==preference;
  if(changed)control.value=preference;
  const i=hours.indexOf(hour),part=parts[i],manual=preference==='custom';
  if(!clock){
   const label=preference==='auto'?copy[0]+' · '+part:part;
   control.parentNode.firstChild.textContent=icons[i];control.parentNode.title=label;return;
  }
  if(ui.fields.hidden)return;
  const {city,times,timeline,slider,reset}=ui;
  if(clock.value.textContent!==part)clock.value.textContent=part;
  if(!sliding||changed){
   clock.caption.textContent=control.getAttribute('aria-label')+(preference==='auto'?' · '+copy[0]:'');
   timeline.firstChild.firstChild.textContent=preference==='auto'&&time?copy[6]:copy[5];
   const auto='🔄 '+copy[0]+' ('+[time,part].filter(Boolean).join(' · ')+')';
   control.options[0].textContent=preference==='auto'?auto:'🔄 '+copy[0];
  }
  if(!sliding){
   if(ui.calendar!==calendar){
    slider.style.setProperty('--sky',skyTrack());
    ui.calendar=calendar;
   }
   const header=city.firstChild,code=place?.countryCode;
   if(header.dataset.code!==code){
    header.firstChild.replaceChildren();
    if(code&&window.WorldAtlas?.flag)header.firstChild.append(WorldAtlas.flag(code));
    header.dataset.code=code||'';
   }
   header.lastChild.textContent=place&&(window.GameI18n?.city?.(place)||place.name)||'';
   city.lastChild.textContent=time?time+' · '+calendar.date:'';
   city.lastChild.setAttribute('aria-label',copy[6]+' '+city.lastChild.textContent);
   times.hidden=!time||!calendar;
   if(!times.hidden){
    const polar=calendar.polar;
    const rise=polar?copy[polar>0?8:9]:localTime(calendar.rise);
    const set=polar?'':localTime(calendar.set);
    times.firstChild.lastChild.textContent=rise;times.lastChild.lastChild.textContent=set;
    times.lastChild.hidden=!!polar;
    times.firstChild.firstChild.style.display=polar?'none':'';
    for(const [el,text] of [[times.firstChild,polar?rise:parts[0]+' '+rise],[times.lastChild,copy[4]+' '+set]]){
     el.title=text;el.setAttribute('aria-label',text);
    }
   }
   reset.textContent=copy[7];
   slider.setAttribute('aria-label',copy[5]);
  }
  let m=manual?custom:preference==='auto'?localMinute:presets[preference][2];
  if(time&&calendar&&!calendar.polar&&presets[preference]){
   const rise=toMinutes(localTime(calendar.rise)),set=toMinutes(localTime(calendar.set));
   const peak=calendar.peak;
   m={dawn:rise,morning:wrap(peak-Math.round(wrap(peak-rise)/2)),noon:peak,day:wrap(peak+Math.round(wrap(set-peak)/2)),
    golden:wrap(set-40),sunset:set,night:wrap(set+180)}[preference];
  }
  if(!sliding)slider.value=m;
  slider.setAttribute('aria-valuetext',display(m)+' · '+part);
  timeline.firstChild.lastChild.textContent=display(m);
 }
 function updateHour(instant=false,sliding=false){
  if(!control||!parts)return;
  const now=Date.now(),auto=preference==='auto';
  const located=Number.isFinite(place?.lat)&&Number.isFinite(place?.lng);
  const time=sliding?'':localTime(now);
  if(!sliding){
   const minute=now-now%60000;
   localMinute=time?toMinutes(time):located?wrap(Math.round(720+sunAt(minute).angle*1440/turn)):720;
   const date=time?formatter.date.format(now):'';
   if(!calendar||calendar.place!==place||calendar.date!==date||calendar.zone!==formatter.zone||calendar.year!==new Date(now).getUTCFullYear()){
    calendar={place,date,zone:formatter.zone,year:new Date(now).getUTCFullYear(),
     ...(located?daylight(minute,localMinute):{mid:0,swing:1,peak:720,polar:0})};
   }
  }
  const [next,x,y]=auto?(located?lightAt(sunAt(now)):['day',0,0]):
   preference==='custom'?atMinute(custom):
   [preference,...presets[preference]];
  // A drag follows the thumb exactly, even when input is faster than drawing.
  if(instant||sliding)started=-Infinity;
  else if(x!==toX||y!==toY){
   fromX=weights.value.x;fromY=weights.value.y;started=performance.now();
  }
  toX=x;toY=y;hour=next;phase.value=next==='night'?1:x>.5?-1:0;
  showHour(time,sliding);
  if(sliding)return;
  clearTimeout(minuteTimer);
  if((auto||ui&&!ui.fields.hidden)&&place&&!document.hidden){
   minuteTimer=setTimeout(()=>{
    if(document.body.classList.contains('city-view'))updateHour();
   },60000-now%60000+15);
  }
 }
 function mount(){
  if(control)return;
  motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const combined=window.MundoExplore?.page&&window.CityStreets?.mountWeather;
  const box=document.createElement(combined?'div':'label');
  box.id='mcLighting';box.dataset.i18nSkip='';
  let weatherLanguage,trigger,fields;
  if(combined){
   box.className='mc-climate';
   trigger=document.createElement('button');trigger.type='button';
   trigger.setAttribute('aria-haspopup','dialog');
   trigger.innerHTML='<svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="#dc7400" stroke-linecap="round"><path stroke-width="2.7" d="M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2.2 2.2m15.6 15.6L26 26M6 26l2.2-2.2M23.8 8.2 26 6"/><circle cx="16" cy="16" r="8" fill="#ffca16" stroke-width="1.8"/><path d="M11 15q1-4 5-4" stroke="#fff4b1" stroke-width="2.3"/></svg>';
   fields=document.createElement('div');fields.className='mc-climate-fields';fields.hidden=true;
   box.append(trigger,fields);
   function field(id){
    const row=document.createElement('label'),icon=document.createElement('span'),text=document.createElement('span');
    const caption=document.createElement('strong'),value=document.createElement('span'),select=document.createElement('select');
    icon.className='mc-climate-icon';icon.setAttribute('aria-hidden','true');
    select.id=id;text.append(caption,value);row.append(icon,text,select);fields.append(row);
    return {icon,caption,value,select};
   }
   clock=field('mcHour');control=clock.select;
   clock.icon.innerHTML='<svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="#50228b" stroke-width="2" stroke-linecap="round"><circle cx="14" cy="14" r="11" fill="#fffaf0"/><path d="M14 7v7l5 3"/><circle cx="14" cy="14" r="1.5" fill="#ffca16" stroke-width="1.3"/></svg>';
   const weather=field('mcWeather');
   weatherLanguage=window.CityStreets.mountWeather(weather);
   ui=makePanel(fields,weather.select);
   // Reuse the city sheet, its Back gesture and the same two native pickers.
   trigger.onclick=()=>{
    const page=MundoExplore.page(trigger.title,'climate');
    page.append(fields);fields.hidden=false;updateHour();loadZones();
    page.closest('dialog').addEventListener('close',()=>{
     fields.hidden=true;box.append(fields);updateHour();
    },{once:true});
   };
  }else{
   // The lighting-only viewer has no weather module or city sheet.
   control=document.createElement('select');control.id='mcHour';
   box.append(document.createElement('span'),control);
  }
  function language(){
   const lang=document.documentElement.lang.split('-')[0];
   weatherLanguage?.(lang);
   const [heading,label,dawn,day,night]=names[lang]||names.it;
   copy=words[lang]||words.it;
   parts=[dawn,copy[1],copy[2],day,copy[3],copy[4],night,copy[5]];
   if(trigger){
    trigger.setAttribute('aria-label',heading);trigger.title=heading;
    clock.caption.textContent=label;
    const title=fields.closest('dialog')?.querySelector('#xpTitle');
    if(title)title.textContent=heading;
   }
   control.setAttribute('aria-label',label);
   const auto=copy[0];
   const first=new Option('🔄 '+auto,'auto');first.dataset.name=auto;
   control.replaceChildren(first,...parts.slice(0,clock?8:7).map((v,i)=>{
    return new Option(icons[i]+' '+v,hours[i]);
   }));
   updateHour();
  }
  language();
  new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)clearTimeout(minuteTimer);
   else if(document.body.classList.contains('city-view'))updateHour(true);
  });
  control.onchange=()=>{
   preference=control.value;
   if(preference==='auto'||preference==='custom')loadZones();
   else control.options[0].textContent='🔄 '+control.options[0].dataset.name;
   updateHour();
   try{localStorage.setItem('mc.light',preference)}catch{}
  };
  const style=document.createElement('style');
  style.textContent='#mcLighting{display:none}body.city-view #mcLighting{display:grid;place-items:center;position:absolute;z-index:805;inset-inline-end:max(12px,env(safe-area-inset-right));top:46%;width:44px;height:44px;border-radius:50%;background:#fffdf5;box-shadow:0 2px 6px #30233444;border:1px solid #392e3021;font-size:21px}#mcLighting:focus-within{outline:3px solid #7715ba}#mcLighting select{cursor:pointer;position:absolute;inset:0;width:100%;height:100%;opacity:0;font:16px system-ui} @media(min-width:721px){body.city-view #mcLighting{inset-inline-end:auto;inset-inline-start:18px}}';
  document.head.append(style);document.getElementById('threeLayer').parentNode.append(box);
 }
 function apply(scene,sun,sky,key,fill,city){
  if(!sky||!sun)return;
  if(oldScene!==scene){
   oldScene=scene;oldCity=null;lastPhase=null;
   lights={sun:sun.color.clone(),sky:sky.color.clone(),ground:sky.groundColor.clone(),fog:scene.fog?.color.clone(),bounce:scene.children.find(o=>o.userData.mundoBounce)};
   lights.temp=sun.color.clone();
   mount();
  }
  if(city&&oldCity!==city){
   place=window.WorldAtlas?.byId.get(city.userData.cityId)??(typeof currentCity!=='undefined'?currentCity:city);
   updateHour(true);
   if(preference==='custom')loadZones();
  }
  // The shadow camera switches direction once, at the midpoint of the fade.
  tick();
  const {x:dawn,y:night}=weights.value,day=1-dawn-night;
  const ambient=day+.68*dawn+.065*night;
  const evening=hour==='sunset'||hour==='golden'||hour==='day';
  if(oldCity!==city||lastPhase!==ambient||lastEvening!==evening){
   if(oldCity!==city){
    environment.clear();
    const add=mat=>{
     if(mat?.isMeshStandardMaterial)environment.set(mat,mat.userData.environmentIntensity??.22);
    };
    scene.traverse(o=>Array.isArray(o.material)?o.material.forEach(add):add(o.material));
    install(city);oldCity=city;
   }
   for(const [mat,intensity] of environment)mat.envMapIntensity=intensity*ambient;
   lastPhase=ambient;
   for(const halo of halos.get(city)||[])halo.visible=day<1;
   function tint(target,base,morning,dark){
    target.copy(base).multiplyScalar(day);
    if(dawn)target.add(lights.temp.setHex(morning).multiplyScalar(dawn));
    if(night)target.add(lights.temp.setHex(dark).multiplyScalar(night));
   }
   lastEvening=evening;
   tint(sun.color,lights.sun,evening?0xffa251:0xffb77c,0xb5ccff);
   if(hour==='day')sun.color.lerp(lights.temp.setHex(0xffbf80),.11*day);
   tint(sky.color,lights.sky,evening?0xf0dcff:0xffe3dc,0xb4beff);
   tint(sky.groundColor,lights.ground,evening?0xf0a180:0xf9aa8b,0x967ea7);
   if(lights.fog)tint(scene.fog.color,lights.fog,evening?0xffad86:0xffceac,0x33396b);
  }
  // One cached shadow map. Preserve the key during long spells of low sun.
  const blend=.94+.06*Math.min(1,Math.abs(dawn-.5)*5);
  const flash=window.CityStreets?.flash||0;
  if(scene.fog?.isFogExp2&&scene.fog.mcBase!=null){
   scene.fog.density=scene.fog.mcBase*(1+4.4*(window.CityStreets?.fog||0));
  }
  const shade=window.CityStreets?.shade||0;
  sun.intensity=key*(1.58*day+2.09*dawn+.024*night)*blend*(1-shade)+flash*.50;
  sky.intensity=fill*(day+.78*dawn+.42*night)*(1+shade*.4)+flash*.58;
  if(lights.bounce)lights.bounce.intensity=.05*day+.038*dawn+.018*night;
 }
 function streets(T,group,batches,top,style){
  const centers=[];
  const h=style==='disc'?3.59:style==='globe'?3.68:3.80;
  for(const {tree,points} of batches.values())if(!tree)for(const {x,z} of points)
   {source(group,x,top+h,z,2);centers.push(x,top+h,z)}
  // One additive draw, occluded by real buildings. Never pick or cast shadows.
  if(centers.length){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(centers,3));
   const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{mcHour:weights},
    vertexShader:`varying float strength;
    void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     p.xyz-=normalize(p.xyz)*.34;
     gl_Position=projectionMatrix*p;
     float size=1200./max(1.,-p.z);
     gl_PointSize=clamp(size,1.,112.);
     strength=smoothstep(1.,7.,size);
    }`,
    fragmentShader:`uniform vec2 mcHour;varying float strength;
    void main(){
     vec2 v=gl_PointCoord-.5;
     float r=dot(v,v),f=max(0.,1.-4.*r);
     float a=strength*dot(mcHour,vec2(.38,1.))*f*f*(.17+.65*exp(-r*64.));
     gl_FragColor=vec4(1.,.53,.16,a);
    }`
   });
   const halo=new T.Points(geo,mat);
   halo.visible=false;halo.raycast=()=>{};halo.renderOrder=2;
   group.add(halo);if(!halos.has(group))halos.set(group,[]);halos.get(group).push(halo);
  }
 }
 // The grid indexes sources, not brightness. Every fragment, including kerbs
 // and road markings, evaluates the same continuous falloff in world metres.
 const fields=new WeakMap(),data={value:null},grid={value:{x:0,y:0,z:0,w:0}},scale={value:1};
 const radii=[3.5,7,9,5.75,5,5];
 function source(group,x,y,z,kind){
  if(!(y>0&&y<radii[kind]+1))return;
  let f=fields.get(group);
  if(!f)fields.set(group,f={points:[]});
  f.points.push(Math.round(x*8)/8,Math.round(y*8)/8,Math.round(z*8)/8,kind);
 }
 function install(group){
  const f=fields.get(group);
  if(!f){data.value=null;grid.value={x:0,y:0,z:0,w:0};return}
  if(!f.map){
   const start=performance.now(),p=f.points;
   let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
   for(let i=0;i<p.length;i+=4){
    x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);
    z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2]);
   }
   x0=Math.floor((x0-9)/6);z0=Math.floor((z0-9)/6);
   const w=Math.floor((x1+9)/6)-x0+1,h=Math.floor((z1+9)/6)-z0+1;
   const cursor=new Uint32Array(w*h);
   function scan(bytes){
    for(let i=0;i<p.length;i+=4){
     const x=p[i],z=p[i+2],kind=p[i+3],r=radii[kind];
     for(let v=Math.floor((z-r)/6);v<=Math.floor((z+r)/6);v++){
      const dz=z-(6*v+3),b=Math.max(0,Math.abs(dz)-3);
      for(let u=Math.floor((x-r)/6);u<=Math.floor((x+r)/6);u++){
       const dx=x-(6*u+3),a=Math.max(0,Math.abs(dx)-3);
       if(a*a+b*b>=r*r)continue;
       const cell=(v-z0)*w+u-x0,at=cursor[cell]++*4;
       if(bytes){
        bytes[at]=128+8*dx;bytes[at+1]=8*p[i+1];bytes[at+2]=128+8*dz;bytes[at+3]=kind;
       }
      }
     }
    }
   }
   scan(null);
   let count=w*h,max=0;
   for(const n of cursor){count+=n;max=Math.max(n,max)}
   const height=Math.ceil(count/2048),bytes=new Uint8Array(8192*height);
   let offset=w*h;
   for(let i=0;i<w*h;i++){
    const n=cursor[i];
    bytes[4*i]=offset;bytes[4*i+1]=offset>>8;bytes[4*i+2]=offset>>16;bytes[4*i+3]=n;
    cursor[i]=offset;offset+=n;
   }
   scan(bytes);
   f.map=new THREE.DataTexture(bytes,2048,height);
   f.map.needsUpdate=true;
   f.bounds={x:x0,y:z0,z:w,w:h};
   group.userData.mcFieldMetrics={sources:p.length/4,max,bytes:bytes.length,ms:Math.round(performance.now()-start)};
   f.points=null;
  }
  grid.value=f.bounds;data.value=f.map;scale.value=1/f.map.image.height;
 }
 function illuminate(s,architecture=false,finish='paving'){
  Object.assign(s.uniforms,{mcGrid:grid,mcLights:data,mcTexel:scale,mcLightPhase:weights});
  const v='varying highp vec3 mcWorld;\n';
  s.vertexShader=v+s.vertexShader.replace('#include <project_vertex>',`
   vec4 lampVertex=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    lampVertex=instanceMatrix*lampVertex;
   #endif
   mcWorld=(modelMatrix*lampVertex).xyz;
   #include <project_vertex>`);
  s.fragmentShader=v+`uniform highp sampler2D mcLights;
   uniform highp vec4 mcGrid;
   uniform highp float mcTexel;
   uniform vec2 mcLightPhase;
   vec4 mcRecord(highp float i){
    return floor(texture2D(mcLights,vec2((mod(i,2048.)+.5)/2048.,(floor(i/2048.)+.5)*mcTexel))*255.+.5);
   }
   float mcRadiance(vec3 n){
    highp vec2 cell=floor(mcWorld.xz/6.);
    highp vec2 slot=cell-mcGrid.xy;
    if(any(lessThan(slot,vec2(0.)))||any(greaterThanEqual(slot,mcGrid.zw)))return 0.;
    vec4 head=mcRecord(slot.y*mcGrid.z+slot.x);
    highp float indexLight=dot(head.rgb,vec3(1.,256.,65536.));
    vec3 local=vec3(mcWorld.xz-cell*6.-3.,mcWorld.y).xzy;
    float sum=0.;
    for(int k=0;k<48;k++){
     if(float(k)>=head.a)break;
     vec4 lamp=mcRecord(indexLight+float(k));
     vec3 toLight=(lamp.xyz-vec3(128.,0.,128.))*.125-local;
     float r=dot(toLight,toLight);
     float incidence=max(0.,dot(n,toLight))*inversesqrt(max(.002,r));
     float power=lamp.w<.5?1.64:lamp.w<1.5?12.:lamp.w<2.5?18.:lamp.w<3.5?4.7:lamp.w<4.5?1.45:2.9;
     float radius2=lamp.w<.5?12.:lamp.w<1.5?49.:lamp.w<2.5?81.:lamp.w<3.5?33.:25.;
     float fade=max(0.,1.-r/radius2);
     if(lamp.w>.5&&lamp.w<3.5)fade*=fade;
     if(lamp.w==1.)fade*=smoothstep(0.,.45,toLight.y);
     if(lamp.w>=4.)fade*=smoothstep(-.15,.85,toLight.y);
     sum+=incidence*power*fade/(r+(lamp.w<.5?1.:lamp.w<2.5?3.:1.9));
    }
    return sum;
   }\n`+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float mcPower=dot(mcLightPhase,vec2(.34,1.));
    if(mcPower>0.&&mcWorld.y<14.){
     float light=mcRadiance(inverseTransformDirection(normal,viewMatrix));
     totalEmissiveRadiance+=vec3(2.86,1.48,.57)*mcPower*light*(.018+diffuseColor.rgb);
    }`);
  // Cortili irradiance and response, with the game's cached directional
  // shadow replacing the fixed diorama's precomputed sun visibility.
  s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   float access=${architecture?'mcAccess':'1.'};
   float openness=.106+.894*access;
   vec3 midSky=vec3(.37,.45,.65)*openness+vec3(.119,.067,.039);
   vec3 earlySky=vec3(.30,.28,.52)*openness+vec3(.093,.046,.039);
   vec3 lateSky=vec3(.053,.102,.287)*openness+vec3(.011,.015,.048);
   vec3 mcSky=midSky+(earlySky-midSky)*mcLightPhase.x+(lateSky-midSky)*mcLightPhase.y;
   float up=inverseTransformDirection(normal,viewMatrix).y;
   reflectedLight.indirectDiffuse=diffuseColor.rgb*mcSky*(.69+.31*up);
   reflectedLight.directDiffuse*=.76+.24*access;
  `).replace('#include <tonemapping_fragment>',`
   vec3 mcRadiant=max(gl_FragColor.rgb,vec3(0.));
   vec3 mcFilm=sqrt(mcRadiant*1.22/(mcRadiant*.61+vec3(.86)));
   gl_FragColor.rgb=mcFilm;
  `).replace('#include <encodings_fragment>','');
  if(finish)window.CityStreets?.surface?.(s,architecture?'house':finish);
 }
 function paving(mat,finish='paving'){
  if(mat.userData.mcStreet)return;
  mat.userData.mcStreet=true;
  const compile=mat.onBeforeCompile,prior=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>prior+'-light2-'+finish;
  mat.onBeforeCompile=function(s,r){compile.call(this,s,r);illuminate(s,false,finish)};
 }
 function fixture(T,tree){
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  if(tree){
   mat.onBeforeCompile=s=>{
    s.uniforms.mcWind=wind;
    const v='varying vec3 mcLeaf;\n';
    s.vertexShader=v+'uniform vec2 mcWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float seed=fract(dot(instanceMatrix[3].xz,vec2(.031,.041)));
     #ifdef USE_COLOR
      if(position.y>2.65)vColor.rgb*=mix(vec3(.82,.98,1.10),vec3(1.13,1.06,.81),seed);
     #endif
     mcLeaf=vec3(position.x+.43*position.y,position.z+.63*position.y,seed);
     if(position.y>2.65){
      float crown=smoothstep(2.65,4.2,position.y);
      transformed.xz+=crown*(seed-.5)*vec2(.31,-.23);
      transformed.y+=crown*.18*sin(seed*19.+position.z*2.);
     }
     transformed.xz+=mcWind*clamp(.015*(position.y-2.),0.,.077)*(.72+.28*seed);`);
    s.fragmentShader=v+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     if(diffuseColor.g>diffuseColor.r*1.14){
      vec2 uv=mcLeaf.xy*14.;
      float grain=fract(52.982*fract(dot(floor(uv),vec2(.06711,.00584))));
      float near=1.-smoothstep(.38,1.42,length(fwidth(uv)));
      float fleck=fract(52.982*fract(dot(floor(uv*.31),vec2(.06711,.00584))));
      diffuseColor.rgb*=1.+(fleck-.5)*.49*(1.-smoothstep(.8,2.5,length(fwidth(uv))));
      diffuseColor.rgb*=1.+near*(grain-.5)*.81;
      if(mcLeaf.z>.83)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.56,.117),near*smoothstep(.92,.98,grain));
     }`);
   };
  }else mat.onBeforeCompile=s=>{
   s.uniforms.mcHour=weights;
   s.fragmentShader='uniform vec2 mcHour;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(4.2,2.38,.85)*smoothstep(.72,.96,vColor.r)*(.045+dot(mcHour,vec2(.48,1.)));');
  };
  paving(mat,tree?'tree':null);
  return mat;
 }
 function clear(group){
  if(group===oldCity){clearTimeout(minuteTimer);place=null}
  const map=fields.get(group)?.map;
  if(map&&map===data.value)install(null);
  map?.dispose();fields.delete(group);
  environment.clear();oldCity=null;
 }
 return {phase,weights,apply,fixture,streets,paving,clear,source,illuminate};
})();
