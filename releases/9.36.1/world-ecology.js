/* Drop-in environment provider for streamed scenes. */
(function(){
 'use strict';
 if(!window.Worker)return;
 const cache=new Map(),pending=new Map();
 const keyFor=(lat,lng)=>lat+':'+lng;
 let worker,broken=false;
 function fail(){
  worker?.terminate();worker=null;broken=true;
  for(const entry of pending.values())entry.reject();
  pending.clear();
 }
 function request(city){
  const key=keyFor(city.lat,city.lng);
  if(cache.has(key))return Promise.resolve();
  if(pending.has(key))return pending.get(key).promise;
  if(!worker){
   worker=new Worker('c6-ecology.js?v=c6worker1');
   worker.onerror=fail;
   worker.onmessage=({data})=>{
    if(data.error){fail();return;}
    cache.set(data.key,data);
    if(cache.size>3)cache.delete(cache.keys().next().value);
    pending.get(data.key)?.resolve();pending.delete(data.key);
   };
  }
  const task={};
  task.promise=new Promise((resolve,reject)=>{task.resolve=resolve;task.reject=reject;});
  pending.set(key,task);
  worker.postMessage({lat:city.lat,lng:city.lng,key});
  return task.promise;
 }
 window.installWorldEcology=()=>{
  const local=window.WorldBiomes;
  if(!local)return;
  window.WorldBiomes={...local,
   async load(city){
    if(!broken)try{return await request(city)}catch{fail()}
    return local.load(city);
   },
   raster(city,n,extent){
    const layer=cache.get(keyFor(city.lat,city.lng))?.layers[extent===6500?1:0];
    return layer||local.raster(city,n,extent);
   },
   point(lat,lng){return cache.get(keyFor(lat,lng))?.center||local.point(lat,lng);}
  };
 };
})();
