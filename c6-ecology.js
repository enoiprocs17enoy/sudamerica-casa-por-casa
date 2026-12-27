/* Same environmental rules as the original renderer, away from touch events.
   Transfer only the two local rasters. Never send account data to this worker. */
self.window=self;
importScripts('releases/9.36.1/world-biomes.js?v=c6worker1');
let queue=Promise.resolve();
self.onmessage=({data})=>{
 queue=queue.then(async()=>{
  const {key,lat,lng}=data;
  try{
   await WorldBiomes.load({lat,lng});
   const layers=[50000,6500].map(extent=>WorldBiomes.raster({lat,lng},256,extent));
   const buffers=layers.flatMap(layer=>Object.values(layer).filter(ArrayBuffer.isView).map(a=>a.buffer));
   self.postMessage({key,layers,center:WorldBiomes.point(lat,lng)},[...new Set(buffers)]);
  }catch{self.postMessage({key,error:true});}
 });
};
