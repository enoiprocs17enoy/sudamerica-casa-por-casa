'use strict';
// Deliberately narrow scope. This worker never handles accounts, RPCs or the city map.
const prefix='mundocity-games-',release=prefix+'10.2';
const page='mondiali.html';
const prefixURL=new URL('./',self.location.href);
const url=file=>new URL(file,prefixURL).href;
const arcade=['attico','passi','prismi','ponteggi','tetti','borghi','vortice'];
const langFile=lang=>'locales/giochi/'+lang+'.json';
const languages=['ar','de','en','fr','id','es','ja','pt-BR','zh-Hans'];
const shell=[page,'minigiochi.webmanifest','giochi/salone.svg','giochi/offline.js','giochi/premi.js','giochi/coppe.js',
  'assets/brand/mundocity-logo-v18.png','assets/brand/mundocity-icon-v18.png','assets/brand/nunito-latin.woff2',
  'assets/brand/nunito-latin-ext.woff2','locales/giochi/manifest.json','assets/brand/city.svg','assets/mondiali/coperto.svg',
  'sprint/sprint.svg','quartieri-casa.svg','grattacieli.svg','miccia-corta.svg','arcade-city.svg',
  ...arcade.map(id=>'giochi/'+id+'.webp')];
const logic=['prato.js','sfide-logiche.js','deduzioni.js','partite-logiche.js'];
const cups=['lezione-sapori.js',...[1,2,3].map(i=>'assets/mondiali/piatti-'+i+'.webp'),
  ...'it jp mx ar in fr br es pe us gr ma th cn vn tr de at pt kr au ca ph id co eg et za pl hu gb se'.split(' ').map(code=>'assets/mondiali/flags/'+code+'.svg')];
const packs={
  solo:cups,guest:cups,
  prato:[...logic,'lezione-miccia.js','cantieri.js'],
  quartieri:[...logic,'lezione-quartieri.js','quartieri.js'],
  grattacieli:['prato.js','grattacieli.js','grattacieli-ui.js','lezione-grattacieli.js'],
  sprint:['lezione-sprint.js',...['gioco','citta','stile','corsa','disegno','spazio','pezzi','strada','atleta'].map(id=>'sprint/'+id+'.js')]
};
for(const id of arcade)packs[id]=['giochi/arte.js','giochi/sala.js','giochi/traccia.js','giochi/clip.js','giochi/'+id+'.js'];
const meta=url('giochi/saved-packs');
const baseAssets=['owner-access.css','mondiali.css','prato.css','quartieri.css','arcade.css','grattacieli.css','scuola.css',
  'giochi/sala.css','assets/brand/mundocity.css','locale-runtime.js','voce-guida.js','scuola.js','mondiali.js',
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
  const state=await selected(await caches.open(previous));
  if(state.ids.length)await save(await cache(),state);
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==release)await caches.delete(name);
  await self.clients.claim();
})()));
let pending=Promise.resolve(),updateAvailable=false;
self.addEventListener('message',event=>{
  const channel=event.ports[0];
  if(!channel||!event.source?.url.startsWith(url(page)))return;
  pending=pending.then(async()=>{
    const {action,id,lang}=event.data;
    const c=await cache(),state=await selected(c);
    if(['save','remove'].includes(action)&&Object.hasOwn(packs,id)){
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
    if(updateAvailable&&r.mode!=='navigate')return fetch(r).catch(()=>hit);
    // Always check for a new page when online. Versioned scripts must use the
    // network on a new release until the worker has installed the matching pack.
    if(r.mode==='navigate'){
      try{
        const response=await fetch(r);
        if(response.ok&&response.headers.get('content-type')?.includes('text/html')){
          const pageText=await response.clone().text();
          if(pageText.includes('mondiali.js')&&(!pageText.includes('mondiali.js?v=32')||!pageText.includes('giochi/catalogo.js?v=11'))){
            updateAvailable=true;
          }
          if(pageText.includes('mondiali.js')&&!pageText.includes('giochi/salone.js')){
            await self.registration.unregister();
            await caches.delete(release);
          }
        }
        if(response.status<500)return response;
      }catch{}
    }
    return hit;
  })());
});
