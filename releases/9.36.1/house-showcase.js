/* Read-only gallery for visitors. Publishing is reserved to the existing verified manager. */
(function(){'use strict';
 const base='https://hqcsecqbwaxwmaleapse.supabase.co',key='sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI',cities=new Map(),pending=new Map();
 const t=k=>ShowcaseCopy.t(k),gt=s=>window.GameI18n?.t(s)||s,idFor=h=>(h.cityId||currentCity.id)+':'+h.id;
 const lawnColors=[0x84ac82,0x72a56b,0x91ad70,0x65936b];
 function clean(s){if(!s||typeof s!=='object'||Array.isArray(s))return{};const out={};for(const [key,max]of [['paint',7],['lawn',3],['points',1000000]])if(Number.isInteger(s[key])&&s[key]>=0&&s[key]<=max)out[key]=s[key];if(typeof s.premium==='boolean')out.premium=s.premium;if(s.garden&&typeof s.garden==='object'){const garden={};for(const item of GARDEN_CATALOG)if(Number.isInteger(s.garden[item.id])&&s.garden[item.id]>=0&&s.garden[item.id]<4)garden[item.id]=s.garden[item.id];out.garden=Object.freeze(garden);}return Object.freeze(out);}
 function presentationRow(row){
  const settings=clean(row.settings);
  return founded||'house_id' in row?{house:row.house_id,settings}:settings;
 }
 function styleFor(h){
  if(window.CommunityHomes?.paired)return CommunityHomes.style(h);
  const city=h.cityId||currentCity.id;
  const entry=cities.get(city+':'+Math.floor((h.id-1)/5000))?.styles.get(h.id);
  const real=window.CommunityHomes?.style(h);
  const saved=entry?.settings?(entry.house===(window.CommunityHomes?.at(city,h.id)?.id??null)&&(!founded||entry.house)?entry.settings:null):entry;
  return real?{...real,...saved}:saved;
 }
 function syncPoints(){
  for(const h of homes){
   const real=window.CommunityHomes?.at(h.cityId,h.id);
   if(real){h.user=real.username;h.verifiedHouseId=real.id;}
   else if(founded){h.user='';delete h.verifiedHouseId;}
   h.points=scoreOverrides.get(scoreOverrideKey(h.cityId,h.id))??styleFor(h)?.points??demoResidentPoints(h.id-1,h.cityId);
  }
  window.WorldSearch?.rememberResidents(currentCity,homes);
 }
 // Read only the requested block before flying to the house. The regular
 // streamed sector can populate the remaining plots on its own schedule.
 async function focusBlock(city,lot,uuid,live){
  const page=Math.floor((lot-1)/5000),first=page*5000;
  const block=i=>ensurePlots('house',i-first-1).block;
  const target=block(lot);
  let lo=lot,hi=lot;
  while(lo>first+1&&block(lo-1)===target)lo--;
  while(hi<first+5000&&block(hi+1)===target)hi++;
  if(CommunityHomes.paired)return CommunityHomes.block(city,lo,hi,lot,uuid,live);
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),1400);
  try{
   const url=base+'/rest/v1/house_presentations?city_id=eq.'+encodeURIComponent(city.id)+'&home_id=gt.'+(lo-1)+'&home_id=lte.'+hi+'&select=home_id,settings&order=home_id&limit='+(hi-lo+1);
   const [valid,styles]=await Promise.all([
    CommunityHomes.block(city,lo,hi,lot,uuid,live),
    fetch(url,{headers:{apikey:key},credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal})
      .then(r=>r.ok?r.json():[]).catch(()=>[])
   ]);
   if(!valid||!live()||CommunityHomes.at(city.id,lot)?.id!==uuid)return false;
   const cacheKey=city.id+':'+page;
   const entry=cities.get(cacheKey)||{styles:new Map()};
   for(let id=lo;id<=hi;id++)entry.styles.delete(id);
   if(Array.isArray(styles))for(const row of styles){
    if(Number.isInteger(row?.home_id)&&row.home_id>=lo&&row.home_id<=hi)entry.styles.set(row.home_id,presentationRow(row));
   }
   // A partial block must never satisfy a subsequent full-sector lookup.
   cities.set(cacheKey,{at:0,styles:entry.styles});
   if(cities.size>8)cities.delete(cities.keys().next().value);
   return true;
  }finally{clearTimeout(timeout);}
 }
 function forget(city){
  for(const data of [cities,pending])for(const key of data.keys())if(key.startsWith(city+':'))data.delete(key);
 }
 async function loadCity(city,page=city?.id===currentCity.id?districtPage:0){
  if(!city||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(city.id)||!Number.isInteger(page)||page<0||page>=6800)return;
  const id=city.id+':'+page,start=page*5000,end=start+5000;
  const here=()=>city.id===currentCity.id&&page===districtPage;
  const stored=cities.get(id);
  if(stored&&Date.now()-stored.at<30000&&(!window.CommunityHomes?.paired||CommunityHomes.hasPage(city.id,page))){
   if(here())syncPoints();return;
  }
  if(pending.has(id))return pending.get(id);
  const task=(async()=>{
   const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),7000);
   try{
    const styles=new Map();
    const gallery=async()=>{
     let cursor=start;
     while(cursor<end){
      const response=await fetch(base+'/rest/v1/house_presentations?city_id=eq.'+encodeURIComponent(city.id)+'&home_id=gt.'+cursor+'&home_id=lte.'+end+'&select=home_id,settings&order=home_id&limit=1000',{headers:{apikey:key},credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal});
      if(!response.ok)throw Error('Gallery unavailable');
      const rows=await response.json();
      if(!Array.isArray(rows))throw Error('Invalid gallery');
      for(const row of rows){
       if(!Number.isInteger(row.home_id)||row.home_id<=cursor||row.home_id>end)throw Error('Invalid range');
       styles.set(row.home_id,presentationRow(row));cursor=row.home_id;
      }
      if(rows.length<1000)break;
     }
    };
    // The preview registry binds the public style to the same UUID in a
    // single snapshot. Its address index already supplies the upper bound.
    const paired=window.CommunityHomes?.paired;
    const [registry,presentation,last]=await Promise.allSettled([window.CommunityHomes?.loadCity(city,page),paired?null:gallery(),paired?null:window.CommunityHomes?.latest(city)]);
    if(pending.get(id)!==task)return;
    const required=Math.max(last.value||0,registry.value?.at(-1)?.home_id||0);
    const state=cityStates.get(city.id);
    if(!founded&&state&&required>state.count){
     if(city.id===currentCity.id)setCountNow(required,()=>{});
     else state.count=required;
    }
    cities.set(id,{at:registry.status==='fulfilled'&&presentation.status==='fulfilled'&&last.status==='fulfilled'?Date.now():0,styles});
    if(cities.size>8)cities.delete(cities.keys().next().value);
    if(here())syncPoints();
   }finally{clearTimeout(timeout);if(pending.get(id)===task)pending.delete(id);}
  })();
  pending.set(id,task);return task;
 }
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const button=(text,action,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=action;return b;};
 const dialog=el('dialog','hub-dialog showcase-dialog');dialog.id='showcaseDialog';dialog.dataset.i18nSkip='true';document.body.append(dialog);let current=null,returnFocus=null;
 function close(){if(dialog.open)dialog.close();}
 dialog.addEventListener('close',()=>{
  current=null;
  const trigger=returnFocus;
  returnFocus=null;
  if(trigger?.isConnected)trigger.focus();
 });
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const rect=dialog.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
 });
 function open(kind,title,trigger=document.activeElement){
  if(!dialog.open)returnFocus=trigger;
  current=kind;
  dialog.replaceChildren();
  const exit=button('✕',close,'hub-close');
  exit.setAttribute('aria-label',gt('Chiudi'));
  const heading=el('h2','',title);
  heading.id='showcaseDialogTitle';
  dialog.append(exit,el('p','hub-kicker',t('preview')),heading);
  dialog.setAttribute('aria-labelledby',heading.id);
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  exit.focus();
 }
 function officialProfile(){const handle=window.CommunityContact?.instagram;return typeof handle==='string'&&/^[a-zA-Z0-9._]{1,30}$/.test(handle)?'https://www.instagram.com/'+handle+'/':null;}
 function showReference(home){
  const reference=el('div','showcase-reference');
  const handle='@'+home.user;
  const city=GameI18n.city(home)||GameI18n.city(currentCity);
  const code='#'+String(home.id).padStart(5,'0');
  const details=[handle,city,code].join(' · ');
  const property=el('p','showcase-property');
  property.append(el('bdi','',handle),el('span','',' · '),el('bdi','',city),el('span','',' · '),el('bdi','',code));
  const status=el('span','showcase-copy-status');
  status.setAttribute('role','status');
  const fallback=el('textarea','showcase-copy-field');
  fallback.hidden=true;
  fallback.readOnly=true;
  fallback.value=details;
  fallback.setAttribute('dir','auto');
  fallback.setAttribute('aria-label',t('copy'));
  const copy=button(t('copy'),async()=>{
   try{
    await navigator.clipboard.writeText(details);
    status.textContent=t('copied');
   }catch{
    if(!fallback.isConnected)reference.append(fallback);
    fallback.hidden=false;
    fallback.focus();
    fallback.select();
   }
  },'showcase-copy-button');
  reference.append(property,copy,status);
  dialog.append(reference);
 }
 function openRequest(h=null,trigger){
  open({kind:'request',home:h},t('request_title'),trigger);
  const profile=officialProfile();
  if(!profile){
   const status=el('section','showcase-pending');
   status.append(el('strong','',t('pending')),el('p','',t('pending_note')));
   dialog.append(status);
  }else{
   dialog.append(el('p','',t('request_intro')));
   const steps=el('ol','showcase-steps');
   for(const key of ['step1','step2','step3'])steps.append(el('li','',t(key)));
   dialog.append(steps);
   const link=el('a','showcase-primary',t('instagram'));
   link.href=profile;
   link.target='_blank';
   link.rel='noopener noreferrer';
   dialog.append(link);
  }
  if(h)showReference(h);
  dialog.append(button(gt('Chiudi'),close,'showcase-secondary'));
 }
 function openInfo(){
  open({kind:'info'},SitePrivacy.ui('title'));
  SitePrivacy.render(dialog);
  const link=el('a','showcase-privacy-page-link',SitePrivacy.ui('title'));
  link.href='./privacy.html?lang='+encodeURIComponent(window.GameI18n?.locale||'it');
  const actions=el('div','showcase-actions');
  actions.append(link,button(gt('Chiudi'),close,'showcase-secondary'));
  dialog.append(actions);
 }
 function inputField(form,text,node){const label=el('label','showcase-field');label.append(el('span','',text),node);form.append(label);return node;}
 function managerTarget(h){
  const cityId=h.cityId,homeId=h.id,user=h.user;
  const row=window.CommunityHomes?.at(cityId,homeId);
  const expectedHouse=h.verifiedHouseId??row?.id??null;
  // Capture identity when the card appears, before a refresh can mutate
  // h in place. A missing registry row cannot authorize a founded lot.
  function matches(home){
   if(!home||home.cityId!==cityId||home.id!==homeId||home.user!==user||
      (home.verifiedHouseId!=null&&home.verifiedHouseId!==expectedHouse))return false;
   const resident=window.CommunityHomes?.at(cityId,homeId);
   if(expectedHouse===null)return !founded&&!window.CommunityHomes?.paired&&!resident;
   return !!resident&&resident.id===expectedHouse&&resident.username===user;
  }
  const live=()=>currentCity.id===cityId&&matches(h)&&matches(localHome(homeId));
  return {cityId,homeId,expectedHouse,live};
 }
 function openManager(h,target,trigger){
  if(!window.OwnerAccess?.isOwner()||!trigger.isConnected)return;
  const sheet={kind:'manager',home:h};
  open(sheet,t('manage'),trigger);
  const live=()=>current===sheet&&dialog.open&&trigger.isConnected&&target.live();
  if(!live()){dialog.append(el('p','showcase-status',t('changed')));return;}
  dialog.append(el('p','showcase-property','@'+h.user+' · '+GameI18n.city(currentCity)+' · #'+String(h.id).padStart(5,'0')),el('p','',t('manager_note')));const form=el('form','showcase-editor');form.onsubmit=e=>e.preventDefault();dialog.append(form);const paint=el('select');HOUSE_PAINTS.forEach((p,i)=>paint.add(new Option(gt(p.name),i)));paint.value=housePaintIndex(h);inputField(form,gt('Colore della casa'),paint);const lawn=el('select');lawnColors.forEach((n,i)=>lawn.add(new Option((i+1)+' · #'+n.toString(16).padStart(6,'0'),i)));lawn.value=styleFor(h)?.lawn??simulatedChoice(h,'house','lawn',4);inputField(form,gt('Giardino'),lawn);const points=el('input');points.type='number';points.min='0';points.max='1000000';points.step='1';points.value=h.points;inputField(form,gt('Punti esatti per questa casa'),points);const premium=el('input');premium.type='checkbox';premium.checked=isPremiumHouse(h);inputField(form,'Premium',premium);const garden={};for(const item of GARDEN_CATALOG){const picker=el('select');item.options.forEach((name,i)=>picker.add(new Option(gt(name),i)));picker.value=gardenChoice(h,item.id);garden[item.id]=picker;if(!h.architectureLot)inputField(form,gt(item.label),picker);}const check=el('input');check.type='checkbox';inputField(form,t('verify'),check);const note=el('p','showcase-status');note.setAttribute('role','status');note.setAttribute('aria-live','polite');const save=button(t('save'),()=>void publish(false),'showcase-primary'),reset=button(t('reset'),()=>void publish(true));save.disabled=reset.disabled=true;form.append(note,save,reset);
  let publishing=false,finished=false;
  function enable(){
   for(const field of form.elements)field.disabled=finished||publishing;
   save.disabled=reset.disabled=finished||publishing||!check.checked;
  }
  function expire(){finished=true;note.textContent=t('changed');enable();}
  check.onchange=enable;
  async function publish(restore){
   if(publishing||finished||!check.checked)return;
   if(!live()||!window.OwnerAccess?.isOwner())return expire();
   const value=Number(points.value);
   if(!restore&&(points.value.trim()===''||!Number.isInteger(value)||value<0||value>1000000)){points.reportValidity();return;}
   const settings=restore?{}:{paint:Number(paint.value),lawn:Number(lawn.value),points:value,premium:premium.checked,
    garden:h.architectureLot?(styleFor(h)?.garden||{}):Object.fromEntries(Object.entries(garden).map(([key,field])=>[key,Number(field.value)]))};
   publishing=true;enable();note.textContent='…';
   const {cityId,homeId,expectedHouse}=target;
   try{
    const result=await window.OwnerAccess.savePresentation({cityId,homeId,expectedHouse,settings},live);
    if(!live()||!window.OwnerAccess.isOwner()||result?.city_id!==cityId||result.home_id!==homeId||result.house_id!==expectedHouse)return expire();
    const district=cityId+':'+Math.floor((homeId-1)/5000);
    if(window.CommunityHomes?.paired){
     if(!CommunityHomes.reflectPresentation(result))return expire();
    }else{
     // Keep the response bound to the identity that the database locked.
     pending.delete(district);
     if(!cities.has(district))cities.set(district,{at:0,styles:new Map()});
     cities.get(district).styles.set(homeId,presentationRow(result));
    }
    const recordKey=scoreOverrideKey(cityId,homeId);
    scoreOverrides.delete(recordKey);colorOverrides.delete(recordKey);designOverrides.delete(recordKey);
    for(const item of GARDEN_CATALOG)gardenChoices.delete(recordKey+':'+item.id);
    syncPoints();
    if(active)await rebuild();
    if(!live()||!window.OwnerAccess.isOwner())return expire();
    note.textContent=t('saved');
    finished=true;check.checked=false;
    // Redraw the same card only. Do not reopen an old selection after a move.
    showOwnerCard(localHome(homeId),'casa');
   }catch(error){
    if(!live()||!window.OwnerAccess?.isOwner()||error.status===409)return expire();
    check.checked=false;note.textContent=t('save_error');
   }finally{publishing=false;enable();}
  }
 }
 function mountCard(h,kind,target){
  if(kind!=='casa')return;
  const profile=officialProfile();
  const section=el('section','showcase-request-card');
  section.dataset.i18nSkip='true';
  section.append(el('strong','',t(profile?'request_title':'pending')),el('p','',t(profile?'request_intro':'pending_note')));
  const actions=el('div','showcase-actions');
  actions.append(button(t('request'),event=>openRequest(h,event?.currentTarget),profile?'showcase-primary':'showcase-copy-button'));
  if(window.OwnerAccess?.isOwner()){
   const target=managerTarget(h);
   actions.append(button(t('manage'),event=>openManager(h,target,event.currentTarget),'showcase-manager'));
  }
  section.append(actions);
  target.append(section);
 }
 window.HouseShowcase=Object.freeze({appearance:clean,loadCity,styleFor,focusBlock,mountCard,forget});window.ShowcaseUI=Object.freeze({t,openRequest,openInfo});
 window.GameI18n?.onChange(()=>{const next=current;if(next?.kind==='request')openRequest(next.home);else if(next?.kind==='info')openInfo();});
 if(typeof active!=='undefined'&&active)void loadCity(currentCity).then(()=>rebuild());
})();

