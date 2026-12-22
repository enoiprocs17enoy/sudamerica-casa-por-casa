'use strict';
// Deliberately narrow scope. This worker never handles accounts, RPCs or the city map.
const prefix='mundocity-games-',version='94.1',release=prefix+version;
const marker='name="mc-games-release" content="'+version+'"';
const page='mondiali.html';
const prefixURL=new URL('./',self.location.href);
const url=file=>new URL(file,prefixURL).href;
const arcade=['attico','passi','prismi','ponteggi','tetti','borghi','vortice'];
const langFile=lang=>'locales/giochi/'+lang+'.json';
const languages=['ar','de','en','fr','id','es','ja','pt-BR','zh-Hans'];
const shell=[page,'giochi/prova.js','minigiochi.webmanifest','giochi/salone.svg','giochi/offline.js','giochi/premi.js','giochi/coppe.js',
  'assets/brand/mundocity-logo-v18.png','assets/brand/mundocity-icon-v18.png','assets/brand/nunito-latin.woff2',
  'assets/brand/nunito-latin-ext.woff2','locales/giochi/manifest.json','assets/brand/city.svg','assets/mondiali/coperto.svg',
  'quartieri-casa.svg','grattacieli.svg','miccia-corta.svg','arcade-city.svg',
  ...arcade.map(id=>'giochi/'+id+'.webp')];
const logic=['prato.js','sfide-logiche.js','deduzioni.js','partite-logiche.js'];
const cups=['lezione-sapori.js',...[1,2,3].map(i=>'assets/mondiali/piatti-'+i+'.webp'),
  ...'it jp mx ar in fr br es pe us gr ma th cn vn tr de at pt kr au ca ph id co eg et za pl hu gb se'.split(' ').map(code=>'assets/mondiali/flags/'+code+'.svg')];
const packs={
  solo:[...cups,'giochi/confronto.js'],guest:[...cups,'giochi/albo.js'],
  prato:[...logic,'lezione-miccia.js','cantieri.js'],
  quartieri:[...logic,'lezione-quartieri.js','quartieri.js'],
  grattacieli:['prato.js','grattacieli.js','grattacieli-ui.js','lezione-grattacieli.js'],
};
// The seven canvas games have a built-in guide. Keep the board lesson
// player only for installed puzzles and tournaments, including shared files.
for(const id of Object.keys(packs))packs[id].push('prato.css','arcade.css','scuola.js','scuola.css');
packs.quartieri.push('quartieri.css');
packs.grattacieli.push('grattacieli.css');
for(const id of arcade)packs[id]=['giochi/fluidita.js','giochi/arte.js','giochi/sala.js','giochi/traccia.js','giochi/clip.js','giochi/'+id+'.js'];
packs.attico.push('giochi/torre.js');
const meta=url('giochi/saved-packs');
const baseAssets=['owner-access.css','mondiali.css',
  'giochi/sala.css','assets/brand/mundocity.css','locale-runtime.js','voce-guida.js','mondiali.js',
  ...['fine-partita','circuito','catalogo','festa','salone'].map(id=>'giochi/'+id+'.js')];
const allow=new Set([...shell,...baseAssets,...Object.values(packs).flat(),...languages.map(langFile)].map(url));
const cache=()=>caches.open(release);
const selected=async c=>(await (await c.match(meta))?.json())||{ids:[],langs:[]};
const needed=state=>new Set(state.ids.length?[...shell,...baseAssets,...state.ids.flatMap(k=>packs[k]),...state.langs.map(langFile)].map(url):[]);
async function save(c,state){
  const files=needed(state);
  const old=await c.keys(),have=new Set(old.map(r=>r.url));
  // addAll is atomic. A failed transfer cannot mark a partial download as installed.
  const missing=[...files].filter(path=>!have.has(path));
  if(missing.length)await c.addAll(missing.map(path=>new Request(path,{cache:'reload',credentials:'omit',referrerPolicy:'no-referrer'})));
  await c.put(meta,new Response(JSON.stringify(state)));
  await Promise.all(old.filter(key=>key.url!==meta&&!files.has(key.url)).map(key=>c.delete(key)));
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  // When upgrading an existing installation, retain just the explicitly saved games.
  // Leave the previous worker active if the replacement download fails.
  const previous=(await caches.keys()).find(k=>k.startsWith(prefix)&&k!==release);
  if(!previous)return;
  // Never reuse a partially installed cache on retry.
  await caches.delete(release);
  const state=await selected(await caches.open(previous));
  // A retired game may still be listed in a previous download.
  // Never request removed files or lose the other saved games on upgrade.
  state.ids=state.ids.filter(id=>Object.prototype.hasOwnProperty.call(packs,id));
  if(!state.ids.length)return;
  try{
    const c=await cache();
    await save(c,state);
    const html=await (await c.match(url(page))).text();
    if(!html.includes(marker))throw Error('Release pending');
  }catch(error){
    await caches.delete(release);
    throw error;
  }
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==release)await caches.delete(name);
  await self.clients.claim();
})()));
let pending=Promise.resolve(),updateAvailable=false;
self.addEventListener('message',event=>{
  const channel=event.ports[0];
  if(!channel||!event.source?.url)return;
  const source=new URL(event.source.url);source.search='';source.hash='';
  if(source.href!==url(page))return;
  pending=pending.then(async()=>{
    const {action,id,lang}=event.data;
    if(action==='activate'){
      // An in-progress game in another tab must keep its own assets.
      const windows=await self.clients.matchAll({includeUncontrolled:true,type:'window'});
      if(windows.some(w=>w.id!==event.source.id&&new URL(w.url).pathname===source.pathname)){
        channel.postMessage({busy:true});return;
      }
      await self.skipWaiting();
      channel.postMessage({ready:true});return;
    }
    const c=await cache(),state=await selected(c);
    if(action==='language'&&state.ids.length&&languages.includes(lang)&&!state.langs.includes(lang)){
      state.langs.push(lang);await save(c,state);
    }
    if(['save','remove'].includes(action)&&Object.prototype.hasOwnProperty.call(packs,id)){
      if(self.registration.waiting||self.registration.installing){
        channel.postMessage({update:true});return;
      }
      state.ids=state.ids.filter(k=>k!==id);
      if(action==='save'){
        state.ids.push(id);
        if(languages.includes(lang)&&!state.langs.includes(lang))state.langs.push(lang);
      }
      if(!state.ids.length)state.langs=[];
      await save(c,state);
    }
    channel.postMessage(state.ids);
  }).catch(()=>channel.postMessage({error:true}));
  event.waitUntil(pending);
});
self.addEventListener('fetch',event=>{
  const r=event.request;
  if(r.method!=='GET')return;
  const u=new URL(r.url);u.search='';u.hash='';
  if(!allow.has(u.href))return;
  event.respondWith((async()=>{
    const hit=await caches.match(u.href,{cacheName:release});
    if(!hit)return fetch(r);
    if(updateAvailable&&r.mode!=='navigate')return fetch(r).then(res=>res.ok?res:hit).catch(()=>hit);
    // Always check for a new page when online. Versioned scripts must use the
    // network on a new release until the worker has installed the matching pack.
    if(r.mode==='navigate'){
      // A downloaded game should also start when mobile data looks connected
      // but no bytes arrive. Bound both the header and the release check.
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),1600);
      try{
        const response=await fetch(r,{signal:controller.signal});
        if(response.ok&&response.headers.get('content-type')?.includes('text/html')){
          const pageText=await response.clone().text();
          // While an update is installing, keep the page and its cached scripts
          // from one release together, including on an intermittent connection.
          if(pageText.includes('name="mc-games-release"')&&!pageText.includes(marker))return hit;
          updateAvailable=pageText.includes('mondiali.js')&&!pageText.includes(marker);
          if(pageText.includes('mondiali.js')&&!pageText.includes('giochi/salone.js')){
            await self.registration.unregister();
            await caches.delete(release);
          }
        }
        if(response.status<500)return response;
      }catch{}finally{clearTimeout(timeout);}
    }
    return hit;
  })());
});
