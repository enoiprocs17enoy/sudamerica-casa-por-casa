/* Country-first search keeps the worldwide catalogue out of the initial DOM. */
(function(){'use strict';const atlas=window.WorldAtlas,root=document.getElementById('worldDirectory');if(!atlas||!root)return;
const make=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
const region=make('select'),country=make('select'),input=make('input'),status=make('p'),all=make('button','🌐 Vedi tutto il mondo');
region.id='worldContinent';country.id='worldCountry';input.id='worldCitySearch';input.type='search';input.placeholder='Nome città o regione';input.autocomplete='off';status.className='small';status.setAttribute('aria-live','polite');all.type='button';
for(const [value,label]of [['','Tutti i continenti'],['AF','Africa'],['AN','Antartide'],['AS','Asia'],['EU','Europa'],['NA','America del Nord e centrale'],['OC','Oceania'],['SA','America del Sud']]){const o=make('option',label);o.value=value;region.append(o);}
for(const [label,node]of [['Continente',region],['Paese o territorio',country],['Cerca una località',input]]){const l=make('label',label);l.htmlFor=node.id;root.append(l,node);}root.append(status,all);
map.attributionControl?.addAttribution('Località: <a href="https://www.geonames.org/">GeoNames</a> · Terre: Natural Earth');
const connectRoads=()=>WorldRoads.attach({map,L,atlas,getIs3D:()=>active,getCity:()=>currentCity,getCells:()=>worldCityCells(),zoomLevel:cityZoomLevel,getVisibleCities:()=>[...cityMarkers.keys()].map(id=>atlas.byId.get(id)).filter(Boolean)});
if(window.WorldRoads)connectRoads();else window.addEventListener('world-coasts',connectRoads,{once:true});
let sequence=0,timer;
let searchVersion=0;
async function render(enter=false){
 const version=++searchVersion,code=country.value,query=input.value.trim();
 const picker=document.getElementById('citySelect');
 const local=atlas.search(code,query,120);
 let translated=[];
 if(query&&window.WorldSearch){
  try{translated=await WorldSearch.searchCities(query,120,code);}catch{/* Local names and regions remain usable offline. */}
 }
 if(version!==searchVersion||code!==country.value||query!==input.value.trim())return;
 const byId=new Map();
 for(const hit of translated){
  const city=atlas.byId.get(hit.id);
  if(city?.countryCode===code)byId.set(city.id,city);
 }
 for(const city of local)if(!byId.has(city.id))byId.set(city.id,city);
 const items=[...byId.values()].slice(0,120);
 picker.replaceChildren();for(const c of items){const area=GameI18n.region(c.countryCode,c.regionName,c.adminCode);const option=make('option',GameI18n.city(c)+(area?' · '+area:''));option.value=c.id;picker.append(option);}if(items.some(c=>c.id===currentCity.id))picker.value=currentCity.id;else{const opt=make('option',window.GameI18n?.t('Seleziona una città…')||'Seleziona una città…');opt.value='';opt.selected=true;picker.prepend(opt);}status.textContent=items.length?items.length+' risultati mostrati'+(items.length===120?' · scrivi per restringere la ricerca':''):'Nessuna località trovata in questo paese';refreshCityMarkers();window.WorldRoads?.refresh();
 if(enter){
  const exact=translated.filter(c=>WorldSearch.cityExact(c,query)&&byId.has(c.id));
  if(exact.length===1)selectCity(exact[0].id,true);
  else if(items.length===1)selectCity(items[0].id,true);
 }
}
function fillCountries(){country.replaceChildren();for(const c of [...atlas.countries.values()].filter(c=>!region.value||c.continent===region.value).sort((a,b)=>(window.GameI18n?.country(a.code,a.name)||a.name).localeCompare(window.GameI18n?.country(b.code,b.name)||b.name,window.GameI18n?.locale||'it'))){const o=make('option',(window.GameI18n?.country(c.code,c.name)||c.name)+' · '+c.count.toLocaleString(window.GameI18n?.locale||'it-IT'));o.value=c.code;country.append(o);}}
async function load(fly=true){const token=++sequence,code=country.value;if(!code)return;status.textContent='Caricamento delle località…';country.setAttribute('aria-busy','true');const loading=!document.documentElement.hasAttribute("data-continuous")&&window.CityLoading?.begin({phase:'catalog',priority:10,title:'Esploriamo nuovi luoghi.',place:window.GameI18n?.country(code,atlas.countries.get(code)?.name)||atlas.countries.get(code)?.name,detail:'Prepariamo le località e la mappa della regione.'});try{await atlas.loadCountry(code);if(token!==sequence)return;render();if(fly&&window.WorldStream?.enabled){await window.WorldSearch?.showCountry(code);}else if(fly){const c=atlas.countries.get(code);manualCityNavigation=true;map.setView(c.center,5);manualCityNavigation=false;}}catch(e){if(token===sequence)status.textContent='Catalogo non caricato. Controlla la connessione e riseleziona il paese.';}finally{if(token===sequence)country.removeAttribute('aria-busy');if(loading)void window.CityLoading.end(loading);}}
region.onchange=()=>{fillCountries();input.value='';void load();};country.onchange=()=>{input.value='';void load();};input.oninput=()=>{clearTimeout(timer);timer=setTimeout(render,120);};input.onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){e.preventDefault();clearTimeout(timer);void render(true);}
};
all.onclick=()=>{if(active)back();manualCityNavigation=true;map.setView([15,0],2);manualCityNavigation=false;};
const veneto=make('button','📍 Conegliano e dintorni · Veneto');veneto.type='button';veneto.onclick=async()=>{region.value='EU';fillCountries();country.value='IT';input.value='';await load(false);manualCityNavigation=true;map.setView([45.91,12.26],10);manualCityNavigation=false;};root.append(veneto);
window.WorldDirectory={selectCountry:async code=>{if(!atlas.countries.has(code))throw Error('Paese non disponibile');region.value='';fillCountries();country.value=code;input.value='';await load(false);}};
fillCountries();country.value=currentCity.countryCode||'AR';void load(false);
window.GameI18n?.onPlaces?.(()=>{
 // No new search here. A pending Enter must still select its result.
 for(const option of document.getElementById('citySelect').options){
  const c=atlas.byId.get(option.value);if(!c)continue;
  const area=GameI18n.region(c.countryCode,c.regionName,c.adminCode);
  option.textContent=GameI18n.city(c)+(area?' · '+area:'');
 }
});
window.GameI18n?.onChange(()=>{const code=country.value;fillCountries();country.value=code;render();});
})();
