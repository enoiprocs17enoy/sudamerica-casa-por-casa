// Read the same catalogue, aliases and local IDs used on the live map.
const fs=require('node:fs'),vm=require('node:vm');
async function catalog(){
 const site={Response,Blob,DecompressionStream,atob,fetch:async file=>new Response(fs.readFileSync(file))};
 site.window=site;
 const read=f=>fs.readFileSync(f+'.js','utf8');
 for(const f of ['world-atlas-data','world-city-aliases','veneto-cities','releases/9.36.1/world-atlas'])
  vm.runInNewContext(read(f),site);
 const code=read('releases/9.36.1/app');
 vm.runInNewContext(code.slice(code.indexOf('const CITY_CATALOG=['),code.indexOf('let currentCity='))+';window.arr=CITY_CATALOG;',site);
 const atlas=site.WorldAtlas;
 for(const cc of atlas.countries.keys())await atlas.loadCountry(cc);
 return site.arr.filter(c=>c.geoVerified!==false).map(c=>[c.id,c.lat,c.lng,c.countryCode,c.pop]);
}
if(require.main===module)catalog().then(c=>console.log(JSON.stringify(c)));
module.exports=catalog;
