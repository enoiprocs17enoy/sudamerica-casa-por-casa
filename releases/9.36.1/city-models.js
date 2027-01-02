/* Indexed, reusable models. No editor or data for other countries is loaded. */
(() => {
 'use strict';
 const revisions={"argentina":"67c74690618ca50c","indian":"fcec2a64c8809c4b","northamerican":"6d840f55e1364f5d","mexican":"e94ea06d9bd82904","french":"d4474afcef220720","korean":"3a8c540c1837d1fb","gulf":"94862675e3c23fc9","central":"c70cd2648c398f45","southeastasian":"1c66fa321592561b","eastern":"f5669fa7e6311093","nordic":"5f9cecf512f1cc7c","african":"c78b609646dc91e3","southernafrican":"87489c8adbd1304f","oceanic":"1a73cd838a5a2738"};
 let current,request;
 function decode(bytes){
  const length=new DataView(bytes).getUint32(0,true);
  const {id,models,palettes,sizes,n}=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,length)));
  let start=4+Math.ceil(length/4)*4,which=0;
  function take(){
   const block=new Int32Array(bytes,start,sizes[which++]);start+=block.byteLength;return block;
  }
  // This is a private inflated buffer, never the download kept in cache.
  // Interleave the 16 columns using temporary row storage only. The
  // positions, normals, face indices and model references can stay where
  // they are. All of these views then cross the worker boundary together.
  const count=sizes[0],rows=new Float32Array(bytes,start,count*16);
  const columns=new Int32Array(bytes,start,rows.length).slice();
  for(let col=0;col<16;col++){
   if(take().length!==count)throw Error('Colonne del modello incomplete');
   const offset=col*count,scale=col>=3?.0001:1;
   for(let j=0;j<count;j++)rows[j*16+col]=columns[offset+j]*scale;
  }
  function vectors(scale){
   const ints=take(),out=new Float32Array(bytes,ints.byteOffset,ints.length);
   for(let i=0;i<ints.length;i++)out[i]=ints[i]*scale;
   return out;
  }
  const geometries=[];
  for(let j=0;j<n;j++){
   const p=vectors(.0001),norm=vectors(.001),ix=take();
   geometries.push([p,norm,ix.length?ix:null]);
  }
  for(const model of Object.values(models))model.r=take();
  if(start!==bytes.byteLength||which!==sizes.length)throw Error('Modelli incompleti');
  return {id,models,palettes,rows,geometries};
 }
 // The worker shares this exact decoder with the compatibility path.
 function inflate(input){
  return input[0]===31&&input[1]===139?
   new Response(new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():
   input.buffer;
 }
 if(typeof document==='undefined'&&typeof importScripts==='function'){
  self.onmessage=async({data})=>{
   try{
    const bytes=await inflate(new Uint8Array(data));
    self.postMessage(decode(bytes),[bytes]);
   }catch{self.postMessage(null)}
  };
  return;
 }
 async function unpack(input){
  if(window.Worker&&window.WorldStream?.enabled){
   let worker;
   try{
    worker=new Worker('releases/9.36.1/city-models.js?v=c28.36');
    const packet=await new Promise((resolve,reject)=>{
     worker.onmessage=e=>resolve(e.data);worker.onerror=reject;worker.onmessageerror=reject;
     const bytes=input.slice().buffer;
     worker.postMessage(bytes,[bytes]);
    });
    if(packet)return packet;
   }catch{/* Standalone browser or embedded webview without worker support. */}
   finally{worker?.terminate()}
  }
  // A server can also return data it has already decompressed. Copy
  // that path before modifying any bytes shared with another request.
  const bytes=await inflate(input);
  return decode(bytes===input.buffer?input.slice().buffer:bytes);
 }
 // Only the active profile owns decoded geometry. A speculative fetch
 // may retain compressed bytes, but never changes the active architecture.
 const saved=new Map(),fetches=new Map();
 const budget=(window.navigator?.deviceMemory<=4?10:20)*1048576;
 let size=0,speculative;
 const downloads=new Map();
 function stopOtherDownloads(keep){
  for(const [id,controller] of downloads)if(id!==keep){
   controller.abort();downloads.delete(id);fetches.delete(id);
  }
 }
 function cancelWarm(keep){
  if(speculative&&speculative.id!==keep){
   speculative.controller.abort();
   fetches.delete(speculative.id);speculative=null;
  }
 }
 function cancelLoad(keep){
  cancelWarm(keep);stopOtherDownloads(keep);
  if(request&&request.id!==keep)request=null;
 }
 function profile(id,warm){
  cancelWarm(id);
  if(saved.has(id)){
   const value=saved.get(id);
   saved.delete(id);saved.set(id,value);return Promise.resolve(value);
  }
  if(fetches.has(id)){
   if(!warm&&speculative?.id===id)speculative=null;
   return fetches.get(id);
  }
  const controller=new AbortController(),root='releases/9.36.1/models/'+id;
  downloads.set(id,controller);
  if(warm)speculative={id,controller};
  const options={signal:controller.signal,priority:warm?'low':'auto'};
  const read=window.WorldLod?.asset||fetch;
  const task=Promise.all([read(root+'.bin.gz?v='+(window.CityLodIndex?.[id]?.source||revisions[id]||'profili-20261213-6'),options),
    fetch(root+'.courts.json?v=profili-20261213-10',options)])
   .then(async([response,art])=>{
    if(!response.ok||!art.ok)throw Error('HTTP '+(!response.ok?response.status:art.status));
    const [bytes,courts]=await Promise.all([response.arrayBuffer(),art.text()]);
    const value={input:new Uint8Array(bytes),courts,cost:bytes.byteLength+courts.length*2};
    if(value.cost<=budget&&!controller.signal.aborted){
     while(size+value.cost>budget||saved.size>=3)forget(saved.keys().next().value);
     saved.set(id,value);size+=value.cost;
    }
    return value;
   }).finally(()=>{
    if(downloads.get(id)===controller)downloads.delete(id);
    if(fetches.get(id)===task)fetches.delete(id);
    if(speculative?.controller===controller)speculative=null;
   });
  fetches.set(id,task);return task;
 }
 function forget(id){if(saved.has(id)){size-=saved.get(id).cost;saved.delete(id);}}
 function warm(city){
  const net=navigator.connection;
  if(request||document.hidden||navigator.onLine===false||net?.saveData||/2g|3g/.test(net?.effectiveType))return;
  const id=WorldArchitecture.forCity(city).id;
  if(current?.id!==id)void profile(id,true).catch(()=>{});
 }
 function load(city){
  const id=WorldArchitecture.forCity(city).id;
  if(request?.id===id)return request.ready;
  stopOtherDownloads(id);
  cancelWarm(id);
  if(current?.id===id){request=null;return Promise.resolve()}
  const job={id};request=job;
  return job.ready=(async()=>{
   try{
    const pack=await profile(id,false);
    if(request!==job)return;
    const data=await unpack(pack.input);
    data.courts=JSON.parse(pack.courts);
    if(data.id!==id||!data.models['h/garden/1/0']||!data.rows?.length)throw Error('Invalid pack '+id);
    if(request===job)current=data;
   }catch(error){
    if(request===job){
     forget(id);
     const hash=window.CityLodIndex?.[id]?.source;
     if(hash)window.WorldLod?.forget('releases/9.36.1/models/'+id+'.bin.gz?v='+hash);
     throw error;
    }
   }
   finally{if(request===job)request=null}
  })();
 }
 function active(city){return !!current&&current.id===WorldArchitecture.forCity(city).id}
 function fit(T,b,parcel,angle,base){
   const w=parcel.right-parcel.left,d=parcel.bottom-parcel.top;
   // The plot already includes street and neighbour clearances. Fit the entire profile site.
   const sx=w/(b[3]-b[0]),sz=d/(b[5]-b[2]),sy=Math.min(sx,sz);
   const cx=(parcel.left+parcel.right)/2,cz=(parcel.top+parcel.bottom)/2;
   const sign=angle?-1:1;
   const x=cx-sign*(b[0]+b[3])*.5*sx,z=cz-sign*(b[2]+b[5])*.5*sz;
   const transform=new T.Matrix4().makeScale(sign*sx,sy,sign*sz).setPosition(x,base,z);
   return {w,d,cx,cz,sx,sy,sz,x,z,sign,transform};
 }
 // One repeatable, mip-filtered atlas per scene. Red is fired clay, green
 // fine render and blue mineral ground. No image download or extra geometry.
 function surfaceGrain(T){
  const n=128,bytes=new Uint8Array(n*n*4);
  let seed=217;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  function grid(side){
   const data=Array.from({length:side*side},noise);
   const at=(x,y)=>data[(y%side)*side+x%side];
   return (x,y)=>{
    x*=side/n;y*=side/n;
    const i=x|0,j=y|0,a=x-i,b=y-j;
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
   };
  }
  const coarse=grid(5),fine=grid(21),tiles=Array.from({length:64},noise);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=(y*n+x)*4,grain=noise(),broad=coarse(x,y),mid=fine(x,y);
   const u=x%16,v=y%16,chip=tiles[(y>>4)*8+(x>>4)];
   const roll=42*Math.cos((u-6)*Math.PI/8);
   bytes[k]=Math.round(130+roll+chip*49+(v===0?-77:v===1?35:v>13?-17:0)+(u===15?-32:0)+grain*9);
   bytes[k+1]=Math.round(128+grain*39+mid*26+broad*30);
   bytes[k+2]=Math.round(128+grain*48+mid*26+broad*36);
   bytes[k+3]=Math.round(128+grain*72+mid*47+broad*37);
  }
  const map=new T.DataTexture(bytes,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
 }
 // Shared contract for every LOD, including street rendering. Resolve
 // the original sequence from the start of the page, even on a reverse pan.
 const layouts=[['garden','court','urban'],['urban','garden','court'],['court','urban','garden'],
  ['garden','urban','court'],['urban','court','garden'],['court','garden','urban']];
 const choices=Object.fromEntries(['garden','court','urban'].map(shape=>[shape,layouts.filter(a=>a[0]!==shape)]));
 function lotSequence(){
  const shapes=[];
  let previous,order;
  return h=>{
   const index=(h.id-1)%5000;
   for(let i=shapes.length;i<=index;i++){
    const id=h.id-index+i,slot=(id-1)%3;
    if(!order||slot===0){
     const valid=choices[previous]||layouts;
     order=valid[Math.floor(simulatedRandom(h.cityId,id,'house','lot-order')*valid.length)];
    }
    previous=order[slot];shapes.push(previous);
   }
   return shapes[index];
  };
 }
 function houseSpec(h,layout){
  const custom=window.HouseShowcase?.styleFor(h);
  const garden=Number.isInteger(custom?.lawn)||Object.keys(custom?.garden||{}).length>0||
   (gardenChoices.size&&GARDEN_CATALOG.some(c=>gardenChoices.has(scoreOverrideKey(h.cityId,h.id)+':'+c.id)));
  const shape=custom?.shape||(garden?'garden':layout);
  const key=['h',shape,houseTier(h.points)+1,+isPremiumHouse(h)].join('/');
  const paint=housePaint(h);
  return {key,shape,paint:paint.explicit?paint:null,lawn:shape==='garden'?houseLawnColor(h):null};
 }
 function shopSpec(s){
  const state=shopProgressFor(s),type=s.lease?.model??(s.id%24===14?14:s.id%shopStyles.length);
  const key=['s',type,houseTier(state.points)+1,+state.premium].join('/');
  const paint=shopProgress.get(scoreOverrideKey(s.cityId,s.id))?.paintIndex;
  return {key,paint:HOUSE_PAINTS[paint],paving:state.pavingIndex};
 }
 function variant(models,key,ref){
  return models[key+'/b']&&simulatedChoice(ref,key[0]==='h'?'house':'shop','fittings',2)?key+'/b':key;
 }
 function makePaint(T,pack,paintBytes){
  const rgb=new T.Color();
  function writePaint(texel){
   const offset=texel*4;
   paintBytes[offset]=Math.round(rgb.r*255);paintBytes[offset+1]=Math.round(rgb.g*255);
   paintBytes[offset+2]=Math.round(rgb.b*255);paintBytes[offset+3]=255;
  }
  // A subtle city finish for generated roofs. Explicit owner palettes take precedence.
  const tileTone=({italy:0xc7693d,brazil:0xc66540,japanese:0x354c63,maghreb:0xd9a36d,
   british:0x594550,french:0x5c6781,chinese:0x685044,northamerican:0x64748b,gulf:0xe5cc9d})[pack.id];
  const localTile=tileTone?new T.Color(tileTone):null;
  // Neighbouring blocks share a restrained accent, baked into the existing
  // palette texture. Never recolour an owner's paint or a civic building.
  const districtInks=[0xf1bd82,0xabbed4,0xd58466,0xe9ddb2,0x98beba,0xd3998b].map(hex=>new T.Color(hex));
  function swatches(batch){
   const {kind,key,model}=batch,slots=new Map();
   if(kind==='c')return slots;
   const [,type,,premium]=key.split('/'),pal=pack.palettes;
   const colors=(kind==='h'?pal.house||pal[type+premium]:pal.shop||pal[type])||{};
   for(const [field,values] of Object.entries(colors)){
    const index=model.choices[field];
    const main=field==='wall'||field==='plaster'||field==='facade';
    if(index==null&&!main&&field!=='roof')continue;
    const source=values[index??0];
    if(source==null||slots.has(source)||slots.size>=14)continue;
    const slot=slots.size+1;slots.set(source,slot);
    // Reserve bit 4 for pitched cotto, separate from the tint index.
    if(field==='roof'&&(pack.id==='italy'||pack.id==='brazil'))batch.clay=slot;
    // Tile highlights and shadow courses are part of the same Japanese roof.
    // Bind both to the owner's selected colour, including alternate floor plans.
    let courses;
    if(pack.id==='japanese'&&field==='roof'&&slots.size<=12){
     const shade=kind==='h'?.86:.82,light=kind==='h'?.105:.23;
     const glaze=new T.Color(kind==='h'?0xacafaa:0x9ca5a5);
     const original=new T.Color(key.endsWith('/b')?values[0]:source);
     const first=slots.size+1;
     slots.set(original.clone().lerp(glaze,light).getHex(),first);
     slots.set(original.multiplyScalar(shade).getHex(),first+1);
     courses={glaze,light,shade,first};
    }
    for(const item of batch.items){
     const choice=simulatedChoice(item.ref,kind==='h'?'house':'shop','finish:'+field,values.length);
     let hex=values[index==null?0:choice];
     if(item.paint&&main)hex=item.paint.wall;
     if(item.paint&&field==='roof')hex=item.paint.roof;
     if(item.paving!=null&&(field==='tile'||field==='paving'))hex=values[item.paving%values.length];
     rgb.setHex(hex);
     if(field==='roof'&&localTile&&!item.paint)rgb.lerp(localTile,.16);
     if(kind==='h'&&!item.paint&&(main||field==='roof')){
      const {x,z}=item.ref;
      const district=Math.floor((x+92)/368)*7+Math.floor((z+46)/184)*5;
      const ink=districtInks[Math.abs(district)%districtInks.length];
      rgb.lerp(ink,main ? .105 : .043);
     }
     if(main)item.ref.architecturePaint=rgb.getHex();
     if(field==='roof')item.ref.architectureRoof=rgb.getHex();
     writePaint(item.row+slot);
     if(courses){
      rgb.lerp(courses.glaze,courses.light);writePaint(item.row+courses.first);
      rgb.setHex(hex).multiplyScalar(courses.shade);writePaint(item.row+courses.first+1);
     }
    }
   }
   for(const item of batch.items)if(item.lawn!=null){
    rgb.setHex(item.lawn);
    writePaint(item.row+15);
   }
   return slots;
  }
  return swatches;
 }
 function start(T,group,city){
  const cityName=city?.name?.trim().toUpperCase();
  // Sports markings and civic plates belong to the city being viewed.
  const civicTitle=text=>cityName?text.replace(/\b(CHICAGO|MUMBAI|DUBAI|LONDON|PARIS)\b/g,()=>cityName):text;
  const pack=current,{models,rows,geometries}=pack;
  const batches=new Map(),layers=[],signs=new Map(),districts=new Map();
  const surface=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  surface.shadowSide=T.BackSide;
  const glass=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide});
  // One lookup table for all personalised materials, independent of geometry.
  const height=Math.max(1,Math.ceil((homes.length+shopPurchases.length+1)/64));
  const paintBytes=new Uint8Array(1024*height*4);
  const finishes=new T.DataTexture(paintBytes,1024,height);
  finishes.needsUpdate=true;
  const grain=surfaceGrain(T);
  const clock=window.CityLight?.lamps||window.CityLight?.weights||{value:{x:0,y:0}};
  // Window colours omitted by older packs' editable swatches. Match a
  // vertical, thin panel as well as a source finish, never the owner's tint.
  const panes=new Set([0x567985,0x537480,0x78979a,0x779699,0x688c94,0x738f92,0x668187,
    0x5c8484,0x5c8489,0x557582,0x5d8073,0x9b7856,0x536e91,0x789196,0x88a4a8,
    0x91b2b1,0x779394,0xc2c3ad,0x547784,0xa3774b,0x4c8276,0x57595e,0xa6abad]);
  for(const palette of Object.values(pack.palettes))
   for(const field of ['glass','shoji','panes'])
    for(const value of palette[field]||[])panes.add(value);
  function paneType(i,hex,kind,g){
   if(!panes.has(hex)||rows[i+14]<.58||Math.abs(rows[i+8])<.39)return 0;
   const w=Math.hypot(rows[i+4],rows[i+6]),d=Math.hypot(rows[i+10],rows[i+12]);
   const plane=g[0].length===12;
   if(!plane&&(Math.min(w,d)>.235||Math.max(w,d)<.24))return 0;
   // Stable per pane, including when instances change order in the frustum.
   const seed=Math.abs(Math.round(rows[i+13]*17+rows[i+14]*53+rows[i+15]*71))%61;
   return (kind==='h'?1:kind==='s'?65:129)+seed;
  }
  // Local occlusion only. Direct light is evaluated in world space.
  const mask=new Uint8Array(1024*1024*4),yards=new T.DataTexture(mask,1024,1024);
  yards.magFilter=yards.minFilter=T.LinearFilter;
  const tiles=new Map();
  // Add small fixtures to the template, never a mesh per lamp or per resident.
  // Reserve only clear, grounded corners. Do not put posts in garage entrances.
  function dress(batch){
   const {r,b,t}=batch.model;
   const boxes=[],panels=t.map(v=>v.slice()),edits=new Map();
   batch.dress={boxes,panels,edits};
   function box(x,y,z,w,h,d,color,lit=false){
    boxes.push({x,y,z,w,h,d,color,lit});
   }
   function bollard(x,z){
    let floor=-1;
    for(const row of r){
     const i=row*16;
     if(Math.abs(x-rows[i+13])>.38+.5*(Math.abs(rows[i+4])+Math.abs(rows[i+7])+Math.abs(rows[i+10]))||
        Math.abs(z-rows[i+15])>.38+.5*(Math.abs(rows[i+6])+Math.abs(rows[i+9])+Math.abs(rows[i+12])))continue;
     const h=(Math.abs(rows[i+5])+Math.abs(rows[i+8])+Math.abs(rows[i+11]))*.5,y=rows[i+14];
     if(y-h>1.75)continue;
     if(y+h>.21)return;
     // Only use broad horizontal plot surfaces, never a step or bed border.
     if(geometries[rows[i]][0].length!==72||Math.abs(rows[i+4])<3||Math.abs(rows[i+12])<3)return;
     floor=Math.max(floor,y+h);
    }
    if(floor<0)return;
    box(x,floor+.37,z,.19,.74,.19,0x423930);
    box(x,floor+.84,z,.21,.20,.21,0xffdb94,true);
    box(x,floor+.97,z,.26,.06,.26,0x403936);
   }
   if((batch.kind==='s'||batch.key.startsWith('h/garden/'))&&b[3]-b[0]>11&&b[5]-b[2]>10){
    const gap=batch.kind==='h'?3.25:2;
    for(const side of [-1,1])bollard(side<0?b[0]+gap:b[3]-gap,b[5]-2.35);
   }
   // The portico fascia and its lettering share their top edge.
   if(pack.id==='italy'&&batch.kind==='s')for(const a of panels){
    if(Math.abs(a[6]-.51)>.01||Math.abs(a[15])<13.9)continue;
    for(const row of r){
     const i=row*16;
     if(Math.abs(rows[i+13]-a[13])>.01||Math.abs(rows[i+14]-a[14])>.01||
        Math.abs(rows[i+15]-a[15])>.17||Math.abs(rows[i+8]-.63)>.01||
        Math.abs(rows[i+4]-Math.abs(a[1])-.14)>.015)continue;
     edits.set(i,[0,-.116,0,1.37]);a[6]*=1.37;a[14]-=.116;break;
    }
   }
   if(pack.id==='italy'&&batch.key==='c/clinic'&&panels[1]?.[0]==='ACCETTAZIONE'){
    // Keep the Italian clinic sign above the canopy. Its small information
    // board and the entire tree move as units, including both supports.
    // Fit both sets of columns to the actual roof planes. The four
    // columns in each set previously had equal heights despite the pitch.
    const porch=z=>3.77-.875*(z-5.69)/8.72-.09;
    const shelter=z=>3.12-.251*(z-30.82)/2.75-.065;
    function upright(i,top){
     const base=.08,h=top-base;
     edits.set(i,[0,base+h*.5-rows[i+14],0,h/rows[i+8]]);
    }
    const boardShift=-6.66; // clear the street tree on the oblique approach
    for(const row of r){
     const i=row*16,x=rows[i+13],z=rows[i+15];
     const w=rows[i+4],h=rows[i+8],t=rows[i+12];
     if(rows[i+1]===0x55676b){
      if(Math.abs(h-3.54)<.01&&Math.abs(w-.20)<.01)upright(i,porch(z)+.029);
      if(z>29&&z<32.2&&x>3&&x<10.5){
       const rail=shelter(z)-.198;
       if(Math.abs(h-2.64)<.01)upright(i,rail);
       if(Math.abs(w-6.4)<.01)edits.set(i,[0,rail-rows[i+14],0,1]);
       if(Math.abs(h-.38)<.01)edits.set(i,[0,rail-2.79,0,1]);
      }
     }
     if(Math.abs(z-30.82)<.01&&Math.abs(t-2.49)<.01&&Math.abs(w-.13)<.01)
      edits.set(i,[0,shelter(z)-.061-rows[i+14],0,1,-.251*t/2.75]);
     if(x < -12.3 && x > -17.25 && z>29 && z<33.2 && rows[i+14]>1.45)edits.set(i,[-3.12,0,0,1]);
     if(Math.abs(z-3.8)<.01&&Math.abs(rows[i+4]-5)<.01)edits.set(i,[boardShift,0,34.2,1]);
    }
    const [main,desk,wing]=panels;
    main[14]=8.115;main[15]=.62;main[6]=.89;
    desk[13]+=boardShift;desk[15]+=34.2;
    wing[14]=3.63;wing[15]=21.655;
    for(const side of [-1,1])box(desk[13]+side*1.94,.58,38,.14,1.01,.14,0x3e4646);
    for(const x of [-7.75,-1.75,4.25])for(const z of [3.2,8.2]){
     const y=porch(z)-.045;
     box(x,y,z,1.3,.12,.19,0xffdb94,true);
    }
    // Mount below the shelter beams, between crosspieces.
    for(const x of [6.05,7.75])box(x,shelter(30.82)-.067,30.82,1.08,.16,.17,0xffdb94,true);
    for(const [x,z] of [[-10.75,23],[-2.75,23]])bollard(x,z);
    batch.dress.posts=[[13.25,17],[-17.75,24],[3.25,24],[12.25,33],[-2.25,35],[13.25,-28],[-12.75,-30]];
   }
  }
  // Collect light positions once from the same dressed geometry and transforms
  // used by the renderer. Group adjacent mullions into a single window source.
  function sources(batch){
   if(!window.CityLight?.source)return;
   const lamps=[],seen=new Set();
   for(const a of batch.dress.boxes)if(a.lit)lamps.push([a.x,a.y,a.z,a.y<1.6?0:1,0]);
   for(const a of batch.dress.panels)if(a[14]<5.5)lamps.push([a[13],a[14],a[15],3,0]);
   for(const row of batch.model.r){
    const i=row*16,x=rows[i+13],y=rows[i+14],z=rows[i+15];
    if(y<.6||y>4)continue;
    const seed=paneType(i,rows[i+1],batch.kind,geometries[rows[i]]);
    if(!seed)continue;
    const cell=Math.round(x/2.5)+','+Math.round(z/2.5);
    if(seen.has(cell))continue;
    seen.add(cell);lamps.push([x,y,z,seed<=64?4:5,seed]);
   }
   for(const {transform} of batch.items){
    const m=transform.elements;
    if(batch.dress.posts)group.courtLamps?.(batch.dress.posts.map(([x,z])=>({
     x:x*m[0]+m[12],z:z*m[10]+m[14]
    })),m[13]+.08*m[5],batch.items[0].ref);
    for(const [x,y,z,kind,seed] of lamps){
     const u=seed*.015625+m[12]*.073+m[14]*.037;
     if(kind===4&&u-Math.floor(u)<.36)continue;
     window.CityLight.source(group,x*m[0]+m[12],(y-(kind===1?.085:0))*m[5]+m[13],z*m[10]+m[14],kind);
    }
   }
  }
  // The atlas stays at 4 MiB. Reserve its last 384 rows for up to 40
  // larger civic templates. Thin columns need a finer footprint there.
  let civicTile=0,smallTile=1;
  function courtyard(batch){
   if(tiles.has(batch.key))return tiles.get(batch.key);
   const large=batch.kind==='c',id=large?civicTile++:smallTile++;
   if(id>=(large?40:640))throw Error('Courtyard atlas capacity: '+batch.key);
   const {b,r}=batch.model,size=large?96:32,columns=large?10:32;
   const x0=id%columns*size,z0=(large?640:0)+Math.floor(id/columns)*size;
   const sx=(size-2)/(b[3]-b[0]),sz=(size-2)/(b[5]-b[2]),tx=x0+1-b[0]*sx,tz=z0+1-b[2]*sz;
   const shelves=[],coords=[sx,sz,tx,tz,shelves],heights=new Float32Array(size*size);
   tiles.set(batch.key,coords);
   function stamp(x,z,width,depth,reach,strength,lane){
    const u=x*sx+tx-.5,v=z*sz+tz-.5,rx=(width+reach)*sx,rz=(depth+reach)*sz;
    for(let j=Math.max(z0,Math.ceil(v-rz));j<=Math.min(z0+size-1,v+rz);j++){
     const dz=Math.max(0,Math.abs(j-v)/sz-depth)/reach;
     for(let q=Math.max(x0,Math.ceil(u-rx));q<=Math.min(x0+size-1,u+rx);q++){
      const dx=Math.max(0,Math.abs(q-u)/sx-width)/reach;
      const weight=Math.max(0,1-dx*dx-dz*dz),at=(j*1024+q)*4+lane;
      mask[at]=Math.max(mask[at],Math.round(strength*weight*weight));
     }
    }
   }
   for(const row of r){
    const i=row*16,y=rows[i+14];
    if(y<.15||rows[i+3]<.95||geometries[rows[i]][0].length!==72)continue;
    const edit=batch.dress.edits.get(i);
    const x=rows[i+13]+(edit?.[0]||0),z=rows[i+15]+(edit?.[2]||0);
    const h=Math.abs(rows[i+8]),bottom=y-h*.5;
    const w=(Math.abs(rows[i+4])+Math.abs(rows[i+10]))*.5,d=(Math.abs(rows[i+12])+Math.abs(rows[i+6]))*.5;
    const area=w*d;
    // Slabs, galleries and sloping awnings reduce the visible sky. Only
    // horizontal projectors contribute. Skip rotating blades and glazing.
    if(h<.55&&Math.min(w,d)>.32&&area>.49&&bottom>1.7&&
       Math.abs(rows[i+5])+Math.abs(rows[i+11])<Math.max(w,d)*.48){
     shelves.push([x-w,x+w,z-d,z+d,bottom]);
     if(bottom<10){
      const radius=.56*bottom;
      const cover=area/(area+.28*bottom*bottom);
      stamp(x,z,Math.max(0,w-radius*.44),Math.max(0,d-radius*.44),radius+Math.min(.7,w,d),240*cover,2);
     }
    }
    if(bottom<1.6&&area>.026&&area<20&&h>.065&&y<1.85){
     // Soft contact under seating, low planters and parked vehicles.
     const lift=Math.max(0,bottom-.1);
     stamp(x,z,w,d,.59+.72*lift,154/(1+lift*1.35),3);
    }
    if(bottom>3||h<.48)continue;
    if(h>1.3&&w*d>.095){
     const u=x*sx+tx-x0-.5,v=z*sz+tz-z0-.5,rx=Math.max(.5,w*sx),rz=Math.max(.5,d*sz);
     for(let j=Math.max(0,Math.ceil(v-rz));j<=Math.min(size-1,v+rz);j++)
      for(let q=Math.max(0,Math.ceil(u-rx));q<=Math.min(size-1,u+rx);q++)
       heights[j*size+q]=Math.max(heights[j*size+q],y+h*.5);
    }
    if(y-h*.5<=.58&&w*d>.02&&w*d<(b[3]-b[0])*(b[5]-b[2])*.23)
     stamp(x,z,w,d,Math.min(1.7,.74+h*.11),211,0);
   }
   for(const a of batch.dress.boxes)if(a.y-a.h*.5<.19)
    stamp(a.x,a.z,a.w*.5,a.d*.5,.71,168,3);
   for(const [x,z] of batch.dress.posts||[])stamp(x,z,.17,.17,.79,190,3);
   // Estimate ground sky visibility from the local skyline, not a second
   // shadow mesh. The same template works for every owner and rotation.
   for(let j=0;j<size;j++)for(let q=0;q<size;q++){
    let obscured=0;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
     if(!dx&&!dz)continue;
     let slope=0;
     for(let step=1;step<=8;step++){
      const u=q+step*dx,v=j+step*dz;
      if(u<0||u>=size||v<0||v>=size)break;
      slope=Math.max(slope,heights[size*v+u]/step);
     }
     const d2=dx*dx/(sx*sx)+dz*dz/(sz*sz);
     obscured+=slope*slope/(slope*slope+d2);
    }
    mask[4*((z0+j)*1024+x0+q)+1]=Math.round(255*obscured/8);
   }
   yards.needsUpdate=true;
   return coords;
  }
  function lightPanes(shader){
   const varying='varying vec4 mcWindow;\n';
   shader.uniforms.mcHour=clock;
   shader.uniforms.mcSleep=window.CityLight?.residents||{value:0};
   shader.vertexShader=varying+'attribute vec3 mcPane;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    mcWindow=vec4(0.,0.,mcPane.y*.0625,mcPane.z/255.);
    if(mcPane.x>254.)mcWindow.x=3.;
    else if(mcPane.x>.5){
     float seed=fract(mcPane.x*.015625+dot(instanceMatrix[3].xz,vec2(.073,.037)));
     float energy=mcPane.x>64.?(mcPane.x>128.?.79:1.):smoothstep(.38,.51,fract(seed*7.37));
     mcWindow=vec4(1.+seed,energy,mcPane.yz/255.);
    }`);
   shader.fragmentShader=varying+'uniform vec2 mcHour;uniform float mcSleep;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(mcWindow.x>2.5)totalEmissiveRadiance+=vec3(4.,2.,.65)*dot(mcHour,vec2(.34,1.));
    else if(mcWindow.x>.5){
     float seed=mcWindow.x-1.,u=mcWindow.z,v=mcWindow.w;
     float edge=min(min(u,1.-u),min(v,1.-v));
     float frame=smoothstep(.002,.063,edge);
     float split=1.-smoothstep(.009,.025,abs(u-.5));
     float detail=1.-smoothstep(.045,.17,max(fwidth(u),fwidth(v)));
     float shade=mix(.81,frame*(1.-.84*split),detail);
     vec3 view=normalize(vViewPosition);
     // Use the glass normal, not a screen-space streak. The horizon
     // reflection stays horizontal as the camera turns along a street.
     float glancing=1.-abs(dot(view,normal));
     float altitude=dot(viewMatrix[1].xyz,view);
     float skyline=v+.17*u-.24*altitude+.23*(seed-.5);
     float ref=smoothstep(.31,.74,skyline);
     ref+=detail*(1.-smoothstep(.0,.084,abs(skyline-.56)))*.57;
     vec3 tint=mix(vec3(.286,.673,1.),vec3(1.,.53,.252),mcHour.x);
     float warm=step(.51,fract(seed*7.));
     float curtain=mix(1.,.51+.49*smoothstep(.17,.28,min(u,1.-u)),warm*detail);
     float slats=1.+.13*cos(38.*u)*detail*warm;
     vec3 temp=mix(vec3(1.44,.55,.13),vec3(1.09,.84,.59),seed);
     // Unlit windows still reflect the sky. Each facade keeps its own pattern at dusk.
     float awake=1.-.94*smoothstep(.05+.9*seed,.26+.9*seed,mcSleep)*step(.16,seed);
     float glow=awake*(smoothstep(.04+.46*seed,.34+.53*seed,mcHour.y)*(.13+.87*step(.10,seed))+mcHour.x*(.10+.37*warm));
     float skyLight=(.023+.31*ref+.18*glancing*glancing)*(.67+.48*seed);
     totalEmissiveRadiance+=shade*(tint*skyLight*(1.-.91*mcHour.y)
       +temp*glow*mcWindow.y*(.52+.96*v)*curtain*slats);
     diffuseColor.rgb*=.21+.53*shade;
    }`);
  }
  glass.onBeforeCompile=lightPanes;
  surface.onBeforeCompile=shader=>{
   lightPanes(shader);
   const varying='varying vec4 mcSurface;varying vec2 mcYard;\n';
   shader.uniforms.mcYards={value:yards};
   shader.uniforms.mcGrain={value:grain};
   shader.uniforms.mcPaint={value:finishes};
   shader.uniforms.mcHeight={value:height};
   shader.vertexShader=varying+'attribute vec2 mcYardUV;attribute float mcSlot;attribute float mcRow;uniform sampler2D mcPaint;uniform float mcHeight;\n'+
    shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
     // Use the same template coordinates when the parcel turns or the camera moves.
     mcYard=mcYardUV;
     float slope=abs(normal.y);
     float tile=step(15.5,mcSlot)*step(.60,slope)*(1.-step(.996,slope));
     float slot=mcSlot-16.*step(15.5,mcSlot);
     vec2 plan=position.xz;
     vec2 face=vec2(abs(normal.x)>abs(normal.z)?position.z:position.x,position.y);
     vec2 pitch=abs(normal.x)>abs(normal.z)?position.zx:position.xz;
     vec2 uv=mix(face,plan,step(.6,slope))*.32;
     mcSurface=vec4(mix(uv,pitch*vec2(.39,.27),tile),tile,position.y);
     if(slot>0.5){
      float i=mcRow+slot;
      vColor.rgb=texture2D(mcPaint,vec2((mod(i,1024.)+.5)/1024.,(floor(i/1024.)+.5)/mcHeight)).rgb;
     }`);
   shader.fragmentShader=varying+'uniform sampler2D mcYards,mcGrain;\n'+
    shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec4 grain=texture2D(mcGrain,mcSurface.xy)-vec4(.502);
     float nearGround=1.-smoothstep(.15,.95,mcSurface.w);
     float mineral=mix(grain.g,grain.b,nearGround);
     float planted=step(diffuseColor.r*1.35,diffuseColor.g)*step(diffuseColor.b*1.35,diffuseColor.g);
     float relief=mix(mix(mineral,grain.a*1.17,planted),grain.r,mcSurface.z);
     // Keep the original coloured finish. A cooler foot and a narrow
     // contact at each measured overhang give the facade depth.
     diffuseColor.rgb*=(1.+relief*1.23)*(1.-vec3(.16,.108,.054)*nearGround);
     float reveal=mcWindow.x<.5?mcWindow.w*(1.-smoothstep(.0,1.08,mcWindow.z)):0.;
     float mcAccess=1.-.61*reveal;
     diffuseColor.rgb*=1.-vec3(.285,.224,.15)*reveal;
     if(mcSurface.w<5.){
      vec4 yard=texture2D(mcYards,mcYard);
      float covered=yard.b*(1.-smoothstep(.25,3.8,mcSurface.w));
      float enclosure=yard.g*(1.-smoothstep(.15,5.,mcSurface.w));
      mcAccess*=(1.-.70*enclosure)*(1.-.81*covered);
      diffuseColor.rgb*=1.-nearGround*max(.61*yard.r,.76*yard.a);
      diffuseColor.rgb*=1.-vec3(.29,.215,.126)*max(covered,enclosure);
     }`);
   window.CityLight?.illuminate(shader,true);
  };
  let released=false;
  function releaseMaps(){
   if(released)return;
   released=true;finishes.dispose();grain.dispose();yards.dispose();
  }
  surface.addEventListener('dispose',releaseMaps);
  // Screen coverage varies continuously for the trim only. An ordered
  // 4x4 coverage mask avoids sorting transparent walls and works without MSAA.
  // Keep the original material sort order on coplanar details. The two
  // unmasked finishes share their GPU programs and textures with the body.
  const plainTrim=surface.clone(),trim=surface.clone();
  plainTrim.onBeforeCompile=surface.onBeforeCompile;
  trim.onBeforeCompile=shader=>{
   surface.onBeforeCompile(shader);
   shader.vertexShader='attribute float mcCover;varying float mcVisible;\n'+
    shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     mcVisible=mcCover;`);
   shader.fragmentShader='varying float mcVisible;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    if(mcVisible<1.){
     vec2 cell=mod(floor(gl_FragCoord.xy),4.);
     vec2 a=mod(cell,2.),b=floor(cell*.5);
     float lo=2.*abs(a.x-a.y)+a.y;
     float hi=2.*abs(b.x-b.y)+b.y;
     if(mcVisible*16.<4.*lo+hi+.5)discard;
    }`);
  };
  // Only cull a whole batch when every source solid has outward winding
  // and a reverse edge for each edge. Camera-facing sheets, hollow meshes
  // and transparent panels keep both sides. Cache by source geometry.
  const closed=new Map();
  function isSolid(g){
   if(closed.has(g))return closed.get(g);
   const [p,,ix]=g,edges=new Set(),ids=new Map(),vertices=[];
   const count=ix?.length||p.length/3;
   closed.set(g,false);
   if(count<12||count>3072)return false;
   for(let i=0;i<p.length;i+=3){
    const key=p[i]+','+p[i+1]+','+p[i+2];
    if(!ids.has(key))ids.set(key,ids.size);
    vertices.push(ids.get(key));
   }
   const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
   let volume=0;
   for(let j=0;j<count;j+=3){
    const u=ix?ix[j]:j,v=ix?ix[j+1]:j+1,w=ix?ix[j+2]:j+2;
    a.fromArray(p,u*3);b.fromArray(p,v*3);c.fromArray(p,w*3);
    volume+=a.dot(b.cross(c));
    for(let k=0;k<3;k++){
     const x=vertices[k===0?u:k===1?v:w],y=vertices[k===0?v:k===1?w:u];
     if(x===y||edges.has(x*ids.size+y))return false;
     edges.add(x*ids.size+y);
    }
   }
   if(volume<=0)return false;
   for(const e of edges)if(!edges.has(e%ids.size*ids.size+Math.floor(e/ids.size)))return false;
   closed.set(g,true);return true;
  }
  const solidBody=surface.clone(),plainSolidTrim=surface.clone(),solidTrim=trim.clone();
  solidBody.side=plainSolidTrim.side=solidTrim.side=T.FrontSide;
  solidBody.onBeforeCompile=plainSolidTrim.onBeforeCompile=surface.onBeforeCompile;
  solidTrim.onBeforeCompile=trim.onBeforeCompile;
  solidBody.addEventListener('dispose',releaseMaps);
  let owners=0;
  const swatches=makePaint(T,pack,paintBytes);
  const stats={id:pack.id,h:0,s:0,c:0,lots:{garden:0,court:0,urban:0}};
  const matrix=new T.Matrix4(),normal=new T.Matrix3(),point=new T.Vector3(),rgb=new T.Color();
  const tile=new T.BoxGeometry(1,1,1);tile.computeBoundingBox();
  const cameraBuildings=group.userData.cameraBuildings=new Map();
  group.userData.architecture=stats;

  // Paint only the sports surfaces present in this city. Drawing coordinates
  // are in metres, with the original profile transform and texture orientation.
  const courts=new Map();
  function paintCourt(batch,[ref,id,dims,uv]){
   if(!courts.has(id)){
    const [width,height,commands]=pack.courts.paint[id];
    const c=document.createElement('canvas'),s=Math.min(1,1280/Math.max(width,height));
    c.width=Math.round(width*s);c.height=Math.round(height*s);
    const ctx=c.getContext('2d');
    for(const [op,...values] of commands){
     switch(op){
      case 'setTransform':ctx.setTransform(...values.map((v,i)=>v*(i%2?c.height/height:c.width/width)));break;
      case 'fillStyle':case 'strokeStyle':case 'font':case 'textAlign':
      case 'lineWidth':case 'lineCap':case 'lineJoin':ctx[op]=values[0];break;
      case 'beginPath':case 'closePath':case 'moveTo':case 'lineTo':case 'arc':
      case 'quadraticCurveTo':case 'ellipse':case 'setLineDash':case 'scale':
      case 'fillRect':case 'strokeRect':case 'fill':case 'stroke':
      case 'save':case 'restore':case 'rotate':case 'translate':ctx[op](...values);break;
      case 'fillText':
       if(values[0]==='CHICAGO')ctx.fillText(civicTitle(values[0]),values[1],values[2],43);
       else ctx.fillText(...values);
       break;
      case 'roundRect':(ctx.roundRect||ctx.rect).call(ctx,...values);break;
      default:throw Error('Unknown civic paint command '+op);
     }
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    courts.set(id,new T.MeshLambertMaterial({map}));
    window.CityLight?.paving(courts.get(id));
   }
   const geo=dims.length===2?new T.PlaneGeometry(...dims):new T.BoxGeometry(...dims);
   if(uv)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   if(ref<0)matrix.fromArray([...batch.model.t[-ref-1].slice(1),1]);
   else rowMatrix(batch.model.r[ref]*16);
   geo.applyMatrix4(matrix);
   addMesh(batch,geo,courts.get(id),4);
  }
  function rowMatrix(i){
   return matrix.set(rows[i+4],rows[i+7],rows[i+10],rows[i+13],
    rows[i+5],rows[i+8],rows[i+11],rows[i+14],
    rows[i+6],rows[i+9],rows[i+12],rows[i+15],0,0,0,1);
  }
  // Rasterising the underside of paving into the sun map creates diagonal
  // bands at grazing angles. Keep the receiver, exclude only low geometry.
  function lowSurface(i,p){
   if(rows[i+14]>.34)return false;
   for(let q=0;q<p.length;q+=3)
    if(rows[i+5]*p[q]+rows[i+8]*p[q+1]+rows[i+11]*p[q+2]+rows[i+14]>.34)return false;
   return true;
  }

  // Keep the broad faces of thin rectangular panels at every distance.
  // Partition the original indices so near views never draw a face twice.
  // A row with painted vertices must retain its original vertex order.
  const panels=new Map();
  function panel(i,g){
   const [p,n,f]=g;
   if(p.length!==72||f?.length!==36)return;
   const x=Math.hypot(rows[i+4],rows[i+5],rows[i+6]);
   const y=Math.hypot(rows[i+7],rows[i+8],rows[i+9]);
   const z=Math.hypot(rows[i+10],rows[i+11],rows[i+12]);
   const thin=Math.min(x,y,z),long=Math.max(x,y,z),middle=x+y+z-thin-long;
   if(thin>.21||middle<.37||thin*2.35>middle||long*middle<.6)return;
   const axis=thin===x?0:thin===y?1:2;
   let variants=panels.get(g);
   if(!variants)panels.set(g,variants=[]);
   if(variants[axis])return variants[axis];
   const wide=[[],[],[]],edge=[[],[],[]];
   for(let j=0;j<24;j+=4){
    const target=Math.abs(n[3*j+axis])===1?wide:edge;
    const start=target[0].length/3;
    for(let v=j*3;v<j*3+12;v++){
     if(Math.abs(p[v])!==.5)return;
     target[0].push(p[v]);target[1].push(n[v]);
    }
    for(let v=j*1.5;v<j*1.5+6;v++){
     if(f[v]<j||f[v]>=j+4)return;
     target[2].push(f[v]-j+start);
    }
   }
   if(wide[2].length!==12)return;
   return variants[axis]={wide,edge};
  }

  // Combine a template only once, keeping identity and transforms per owner.
  // The sun cache spans the whole city, including owners outside the
  // current frustum. Keep its immutable transforms separate from picking.
  const casters=[],depth=new T.MeshBasicMaterial();
  depth.shadowSide=T.BackSide;
  function solarBatch(batch,vertices,faces){
   if(!faces.length)return;
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geo.setIndex(faces);
   const mesh=new T.InstancedMesh(geo,depth,batch.items.length);
   for(let i=0;i<batch.items.length;i++)mesh.setMatrixAt(i,batch.items[i].transform);
   mesh.castShadow=true;mesh.visible=false;mesh.frustumCulled=false;
   mesh.userData.architectureKey=batch.key;mesh.userData.part=6;
   mesh.raycast=()=>{};casters.push(mesh);group.add(mesh);
  }
  function sunPass(draw){
   for(const mesh of casters)mesh.visible=true;
   try{return draw()}finally{for(const mesh of casters)mesh.visible=false}
  }
  // The wide view uses a second index range, never a second set of lots,
  // materials or vertices. Build the short index lists once per source shape.
  const compactShapes=new Map(),panoramaRanges=[];
  function compactShape(g){
   if(compactShapes.has(g))return compactShapes.get(g);
   const [p,,f]=g;
   let shape=null;
   if(p.length===72&&f?.length===36&&p.every(x=>Math.abs(x)===.5)){
    shape='box';
   }else if(!f&&p.length===720){
    // Each face of the subdivided icosahedron has three original corners
    // and three edge midpoints. Check the topology before using the corners.
    const corners=[];
    for(let i=0;i<240;i+=12){
     const same=(a,b)=>[0,1,2].every(k=>p[(i+a)*3+k]===p[(i+b)*3+k]);
     if(!same(0,3)||!same(0,8)||!same(1,5)||!same(1,11)||!same(4,7)||!same(4,9))break;
     corners.push(i+2,i+6,i+10);
    }
    if(corners.length===60)shape=corners;
   }else if(p.length===156&&f?.length===96&&f[1]===9&&f[48]===26&&f[95]===42){
    // Eight-sided slim posts. Keep four sides and both caps.
    shape=[];
    for(let i=0;i<8;i+=2)shape.push(i,i+9,i+2,i+9,i+11,i+2,26+i,28+i,18+i,45+i,43+i,35+i);
   }
   compactShapes.set(g,shape);
   return shape;
  }
  function widePart(out,g,base,ix,start,end,scale){
   const shape=compactShape(g);
   if(shape){
    const e=matrix.elements;
    const w=Math.hypot(e[0]*scale.x,e[1]*scale.y,e[2]*scale.z);
    const h=Math.hypot(e[4]*scale.x,e[5]*scale.y,e[6]*scale.z);
    const d=Math.hypot(e[8]*scale.x,e[9]*scale.y,e[10]*scale.z);
    if(shape==='box'){
     // Subpixel edges on thin panels. Retain the broad faces,
     // their original UVs, per-owner paint and window lighting.
     const thin=Math.min(w,h,d),mid=w+h+d-thin-Math.max(w,h,d);
     const axis=thin<=.18&&mid>thin*2.35?(thin===w?0:thin===h?1:2):-1;
     const normals=g[1];
     for(let q=start;q<end;q+=3){
      const offset=(ix[q]-base)*3;
      if(axis>=0&&Math.abs(normals[offset+axis])<.999)continue;
      if(e[1]===0&&e[9]===0&&e[4]===0&&e[6]===0&&normals[offset+1]*e[5]<0)continue;
      out.push(ix[q],ix[q+1],ix[q+2]);
     }
     return;
    }
    const small=shape.length===60?Math.max(w,h,d)<=2.4:Math.max(w,d)<=.2;
    if(small){
     for(const q of shape)out.push(base+q);
     return;
    }
   }
   for(let q=start;q<end;q++)out.push(ix[q]);
  }
  // At the horizon the visible width of a plot can be less than ten
  // pixels. Keep the actual walls, roof, windows, courtyard and palette,
  // but leave out narrow edge strips and fittings smaller than a pixel.
  function horizonPart(out,g,wide,start,base,scale,lit){
   const e=matrix.elements;
   const w=Math.hypot(e[0]*scale.x,e[1]*scale.y,e[2]*scale.z);
   const h=Math.hypot(e[4]*scale.x,e[5]*scale.y,e[6]*scale.z);
   const d=Math.hypot(e[8]*scale.x,e[9]*scale.y,e[10]*scale.z);
   const plane=g[0].length===12,box=compactShape(g)==='box';
   const small=plane?0:Math.min(w,h,d),large=plane?Math.max(w,h):Math.max(w,h,d);
   const mid=plane?Math.min(w,h):w+h+d-small-large;
   if(!lit&&large<5&&(mid<.52||large*mid<1.25))return;
   if(!box&&!plane&&!lit&&large<1.05)return;
   const axis=box&&small<.72?(small===w?0:small===h?1:2):-1;
   for(let q=start;q<wide.length;q+=3){
    if(axis>=0&&Math.abs(g[1][(wide[q]-base)*3+axis])<.999)continue;
    out.push(wide[q],wide[q+1],wide[q+2]);
   }
  }
  // One compact, indexed mesh per template, not one per house. Both
  // original layers use the same material attributes, including mcPane.
  function horizonMesh(batch,parts){
   let count=0;
   const indices=[];
   for(const part of parts){
    const map=new Int32Array(part.geo.attributes.position.count).fill(-1);
    part.vertices=[];
    for(const v of part.indices){
     if(map[v]<0){map[v]=count++;part.vertices.push(v)}
     indices.push(map[v]);
    }
   }
   if(!count)return;
   const geo=new T.BufferGeometry();
   geo.setIndex(indices);
   for(const [name,attr] of Object.entries(parts[0].geo.attributes)){
    if(name==='mcRow')continue;
    const size=attr.itemSize,packed=new attr.array.constructor(count*size);
    let at=0;
    for(const part of parts){
     const a=part.geo.attributes[name].array;
     for(const v of part.vertices)for(let k=0;k<size;k++)packed[at++]=a[v*size+k];
    }
    geo.setAttribute(name,new T.BufferAttribute(packed,size,attr.normalized));
   }
   geo.setAttribute('mcRow',new T.InstancedBufferAttribute(new Float32Array(batch.items.length),1).setUsage(T.DynamicDrawUsage));
   batch.items.hasHorizon=true;
   addMesh(batch,geo,surface,6);
  }
  // The actual, opaque structural box from the final street model.
  // Never treat a lot, a roof, a courtyard or a glass pane as a wall.
  function rememberWall(batch,g,e){
   if(e[1]||e[2]||e[4]||e[6]||e[8]||e[9]||compactShape(g)!=='box')return;
   const w=Math.abs(e[0]),h=Math.abs(e[5]),d=Math.abs(e[10]),score=h*Math.max(w,d);
   if(w<.4||d<.4||h<2||score<18||score<=(batch.wall?.score||0))return;
   batch.wall={x:e[12],y:e[13],z:e[14],w,h,d,score};
  }
  function compile(batch){
   const slots=swatches(batch),{model,lawn}=batch,parts=[[],[],[],[],[]],sizes=[0,0,0,0,0],indices=[0,0,0,0,0];
   const compact=group.panorama&&(batch.kind==='h'||batch.kind==='s')&&!batch.trial;
   const scale=new T.Vector3();
   if(compact)for(const {transform} of batch.items){
    const e=transform.elements;
    scale.x=Math.max(scale.x,Math.abs(e[0]));
    scale.y=Math.max(scale.y,e[5]);
    scale.z=Math.max(scale.z,Math.abs(e[10]));
   }
   const drawings=pack.courts?.models[batch.key];
   const vertexPaint=pack.courts?.vertexPaint,refs=vertexPaint?.refs[batch.key];
   const replaced=drawings&&new Set(drawings.map(d=>d[0]));

   dress(batch);if(!batch.trial)sources(batch);
   const {boxes,panels,edits}=batch.dress;
   const [us,vs,uo,vo,shelves]=courtyard(batch);
   const panelsByRow=new Map();
   for(let r=0;r<model.r.length;r++){
    if(replaced?.has(r))continue;
    const i=model.r[r]*16,g=geometries[rows[i]];
    let k=rows[i+3]<1?3:rows[i+2]===0&&lowSurface(i,g[0])?4:rows[i+2];
    if(k===1){
     const split=refs?.[r]==null&&panel(i,g);
     if(g[0].length===12&&g[2]?.length===6)k=4;
     else if(split){
      panelsByRow.set(r,split);
      parts[4].push(r);sizes[4]+=24;indices[4]+=12;
      parts[1].push(r);sizes[1]+=48;indices[1]+=24;
      continue;
     }
    }
    parts[k].push(r);sizes[k]+=g[0].length;indices[k]+=g[2]?.length??g[0].length/3;
   }
   // Unusual profiles with separate glass, signs or painted courts keep
   // all their original layers. Shadow maps always use the full city.
   const horizon=compact&&batch.kind==='h'&&!parts[3].length&&!drawings&&!model.t.length&&parts[0].length?[]:null;
   // Append boxes to the solid pass, using one indexed cube for all profiles.
   const cube=boxes.length?new T.BoxGeometry(1,1,1):null;
   sizes[0]+=boxes.length*72;indices[0]+=boxes.length*36;
   for(let k=0;k<parts.length;k++){
    const len=sizes[k];if(!len)continue;
    const pane=new Uint8Array(len),uv=k===3?null:new Uint16Array(len/3*2),channels=new Uint8Array(len/3),pos=new Float32Array(len),norm=new Int8Array(len),colors=new Uint8Array(len);
    const ix=len/3>65535?new Uint32Array(indices[k]):new Uint16Array(indices[k]);
    const wide=compact&&(k===0||k===4)?[]:null;
    const skyline=wide&&horizon?[]:null;
    let offset=0,index=0,solid=k!==3;
    const sunVertices=[],sunFaces=[];
    for(const row of parts[k]){
     const i=model.r[row]*16;
     const split=panelsByRow.get(row);
     const [p,n,f]=split?(k===4?split.wide:split.edge):geometries[rows[i]],hex=rows[i+1];
     rowMatrix(i);
     const edit=edits.get(i);
     if(edit){
      matrix.elements[12]+=edit[0];matrix.elements[13]+=edit[1];matrix.elements[14]+=edit[2];
      matrix.elements[5]*=edit[3];
      if(edit[4]!==undefined)matrix.elements[9]=edit[4];
     }
     if(solid&&(!isSolid(geometries[rows[i]])||matrix.determinant()<=0))solid=false;
     normal.getNormalMatrix(matrix);
     rgb.setHex(hex);
     const channel=lawn!=null&&rows[i+14]<.35&&rgb.g>rgb.r*1.1&&rgb.g>rgb.b*1.2?15:slots.get(hex)||0;
     const r=Math.round(rgb.r*255),green=Math.round(rgb.g*255),b=Math.round(rgb.b*255);
     const base=offset/3;
     const lamp=paneType(i,hex,batch.kind,geometries[rows[i]]);
     const lit=lamp&&refs?.[row]==null;
     // Store distance to a real overhanging slab in otherwise unused pane
     // channels. The contact remains stable through orbit and instancing.
     let overhead=Infinity;
     const wall=!lit&&k!==3&&p.length===72&&Math.abs(rows[i+8])>=1.55;
     if(wall&&k===0&&!batch.trial&&batch.kind==='h')rememberWall(batch,geometries[rows[i]],matrix.elements);
     if(wall){
      const x=rows[i+13],z=rows[i+15],top=rows[i+14]+.5*Math.abs(rows[i+8]);
      const w=.5*(Math.abs(rows[i+4])+Math.abs(rows[i+10])),d=.5*(Math.abs(rows[i+6])+Math.abs(rows[i+12]));
      for(const [l,r,t,b,y] of shelves)if(y<overhead&&y>top-.32&&y<top+.65&&l<=x-w+.08&&r>=x+w-.08&&t<=z-d+.08&&b>=z+d-.08)
       overhead=Math.max(top,y);
     }
     const useX=Math.abs(rows[i+4])+Math.abs(rows[i+6])>=Math.abs(rows[i+10])+Math.abs(rows[i+12]);
     for(let q=0;q<p.length;q+=3){
      point.fromArray(p,q).applyMatrix4(matrix).toArray(pos,offset);
      if(uv){
       const j=offset/3*2;
       uv[j]=Math.round(64*(us*pos[offset]+uo));
       uv[j+1]=Math.round(64*(vs*pos[offset+2]+vo));
      }
      if(lit){
       pane[offset]=lamp;
       pane[offset+1]=Math.round(255*Math.max(0,Math.min(1,.5+p[q+(useX?0:2)])));
       pane[offset+2]=Math.round(255*Math.max(0,Math.min(1,.5+p[q+1])));
      }
      point.fromArray(n,q).applyNormalMatrix(normal);
      if(overhead!==Infinity&&Math.abs(point.y)<.22){
       pane[offset+1]=Math.min(255,Math.round(16*Math.max(0,overhead-pos[offset+1])));
       pane[offset+2]=255;
      }
      norm[offset]=Math.round(127*point.x);norm[offset+1]=Math.round(127*point.y);norm[offset+2]=Math.round(127*point.z);
      channels[offset/3]=channel===batch.clay?channel+16:channel;colors[offset]=r;colors[offset+1]=green;colors[offset+2]=b;offset+=3;
     }
     // Runs are expanded once per template into the same instanced buffers.
     if(refs?.[row]!=null){
      const runs=vertexPaint.patterns[refs[row]];
      let v=base;
      for(let j=0;j<runs.length;j+=2){
       const end=v+runs[j],value=runs[j+1],slot=slots.get(value)||0;
       rgb.setHex(value);
       const red=Math.round(rgb.r*255),green=Math.round(rgb.g*255),blue=Math.round(rgb.b*255);
       for(;v<end;v++){
        channels[v]=slot;
        colors[v*3]=red;colors[v*3+1]=green;colors[v*3+2]=blue;
       }
      }
      if(v*3!==offset)throw Error('Vertex paint mismatch '+batch.key);
     }
     // Keep complete structural pieces, not individual triangles. Tiny
     // ornaments are smaller than a texel of the city-wide depth map.
     if(k===0&&!batch.trial){
      const w=Math.abs(rows[i+4])+Math.abs(rows[i+7])+Math.abs(rows[i+10]);
      const h=Math.abs(rows[i+5])+Math.abs(rows[i+8])+Math.abs(rows[i+11]);
      const d=Math.abs(rows[i+6])+Math.abs(rows[i+9])+Math.abs(rows[i+12]);
      const area=Math.max(w*h,w*d,d*h);
      if(!lamp&&(area>=5||w*d>=2.4&&h>.65||h>=2.8&&Math.min(w,d)>.3)){
       const start=sunVertices.length/3;
       for(let q=base*3;q<offset;q++)sunVertices.push(pos[q]);
       if(f){for(let q=0;q<f.length;q++)sunFaces.push(start+f[q])}
       else for(let q=0;q<p.length/3;q++)sunFaces.push(start+q);
      }
     }
     const first=index;
     if(f){for(let q=0;q<f.length;q++)ix[index++]=base+f[q]}
     else for(let q=0;q<p.length/3;q++)ix[index++]=base+q;
     if(wide){
      const from=wide.length;
      if(split||refs?.[row]!=null)for(let q=first;q<index;q++)wide.push(ix[q]);
      else widePart(wide,geometries[rows[i]],base,ix,first,index,scale);
      if(skyline)horizonPart(skyline,geometries[rows[i]],wide,from,base,scale,lit);
     }
    }
    if(k===0&&!batch.trial)solarBatch(batch,sunVertices,sunFaces);
    if(k===0&&cube){
     const p=cube.attributes.position,n=cube.attributes.normal;
     for(const a of boxes){
      const base=offset/3;rgb.setHex(a.color);
      for(const q of cube.index.array)ix[index++]=base+q;
      if(wide)for(const q of cube.index.array)wide.push(base+q);
      if(skyline&&(a.lit||Math.max(a.w,a.d,a.h)>=2))for(const q of cube.index.array)skyline.push(base+q);
      for(let q=0;q<24;q++){
       const x=a.x+p.getX(q)*a.w,z=a.z+p.getZ(q)*a.d;
       pos[offset]=x;pos[offset+1]=a.y+p.getY(q)*a.h;pos[offset+2]=z;
       norm[offset]=127*n.getX(q);norm[offset+1]=127*n.getY(q);norm[offset+2]=127*n.getZ(q);
       colors[offset]=255*rgb.r;colors[offset+1]=255*rgb.g;colors[offset+2]=255*rgb.b;
       if(a.lit)pane[offset]=255;
       uv[(base+q)*2]=Math.round(64*(us*x+uo));uv[(base+q)*2+1]=Math.round(64*(vs*z+vo));
       offset+=3;
      }
     }
     cube.dispose();
    }
    const geo=new T.BufferGeometry();
    if(wide?.length&&wide.length<ix.length*.92){
     const both=new ix.constructor(ix.length+wide.length);
     both.set(ix);both.set(wide,ix.length);
     geo.setIndex(new T.BufferAttribute(both,1));
     geo.setDrawRange(0,ix.length);
     panoramaRanges.push({geo,full:ix.length,short:wide.length});
    }else geo.setIndex(new T.BufferAttribute(ix,1));
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.BufferAttribute(norm,3,true));
    geo.setAttribute('color',new T.BufferAttribute(colors,3,true));
    geo.setAttribute('mcPane',new T.BufferAttribute(pane,3));
    if(k!==3){
     geo.setAttribute('mcYardUV',new T.BufferAttribute(uv,2,true));
     geo.setAttribute('mcSlot',new T.BufferAttribute(channels,1));
     geo.setAttribute('mcRow',new T.InstancedBufferAttribute(new Float32Array(batch.items.length),1).setUsage(T.DynamicDrawUsage));
    }
    const fine=k===1||k===2;
    if(fine)geo.setAttribute('mcCover',new T.InstancedBufferAttribute(new Float32Array(batch.items.length),1).setUsage(T.DynamicDrawUsage));
    // At full coverage the trim mask is a no-op, including in previews.
    // Keep its instance data independent for the first distance fade.
    const mat=fine?(solid?plainSolidTrim:plainTrim):(solid?solidBody:surface);
    addMesh(batch,geo,k===3?glass:mat,k);
    if(skyline)horizon.push({geo,indices:skyline});
   }
   if(horizon)horizonMesh(batch,horizon);
   if(drawings)for(const d of drawings)paintCourt(batch,d);
   for(let r=0;r<model.t.length;r++){
    if(replaced?.has(-r-1))continue;
    const [label,...a]=panels[r];
    const text=batch.kind==='c'?civicTitle(label):label;
    // A tall backing bitmap on a long fascia selects illegibly small mip levels.
    // Quantise aspect ratios so repeated labels continue to share the same texture.
    const ratio=Math.hypot(a[0],a[1],a[2])/Math.max(.01,Math.hypot(a[4],a[5],a[6]));
    const w=ratio>9?1024:512,h=ratio>16?64:ratio>9?80:ratio>5?80:128;
    const signKey=text+'/'+w+'x'+h;
    if(!signs.has(signKey)){
     const c=document.createElement('canvas');c.width=w;c.height=h;
     const ctx=c.getContext('2d');ctx.fillStyle='#10363b';ctx.fillRect(0,0,w,h);
     ctx.strokeStyle='#e2bc83';ctx.lineWidth=2;ctx.strokeRect(2,2,w-4,h-4);
     ctx.fillStyle='#fff9e6';ctx.textAlign='center';ctx.textBaseline='middle';
     ctx.font='bold '+Math.floor(h*.88)+'px Arial, sans-serif';ctx.fillText(text,w/2,h*.54,w-18);
     const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
     const print=new T.MeshBasicMaterial({map,side:T.DoubleSide});
     print.onBeforeCompile=s=>{
      s.uniforms.mcHour=clock;
      s.fragmentShader='uniform vec2 mcHour;\n'+s.fragmentShader.replace('#include <map_fragment>',`
       vec2 faceUV=vec2(gl_FrontFacing?vMapUv.x:1.-vMapUv.x,vMapUv.y);
       diffuseColor*=texture2D(map,faceUV);
       diffuseColor.rgb*=1.+.44*dot(mcHour,vec2(.34,1.));`);
     };
     signs.set(signKey,print);
    }
    const geo=new T.PlaneGeometry(1,1);
    matrix.fromArray([...a,1]);geo.applyMatrix4(matrix);
    addMesh(batch,geo,signs.get(signKey),5);
   }
  }
  function addMesh(batch,geo,mat,k){
   const mesh=new T.InstancedMesh(geo,mat,batch.items.length);
   mesh.castShadow=false;mesh.receiveShadow=k!==3;mesh.frustumCulled=false;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.userData.architectureKey=batch.key;mesh.userData.part=k;
   if(batch.trial){
    const item=batch.items[0];
    mesh.setMatrixAt(0,item.transform);
    geo.attributes.mcRow?.setX(0,item.row);
    geo.attributes.mcCover?.setX(0,1);
    mesh.raycast=()=>{};batch.trial.push(mesh);group.add(mesh);
    return;
   }
   if(batch.kind==='c')mesh.userData.publicZone=batch.items[0].ref;
   else if(batch.kind==='s')mesh.userData.shops=[];
   else{mesh.userData.homes=[];houseMeshes.push(mesh)}
   mesh.visible=false;group.add(mesh);
   // Permanent layers share the identical ordered lot list. Fine trim
   // has its own distance mask and must keep independent instance IDs.
   const shared=k!==6&&!geo.attributes.mcCover&&batch.baseLayer&&
    (!geo.attributes.mcRow||batch.baseLayer.mesh.geometry.attributes.mcRow)?batch.baseLayer:null;
   if(shared){
    mesh.instanceMatrix=shared.mesh.instanceMatrix;
    if(geo.attributes.mcRow&&shared.mesh.geometry.attributes.mcRow)
     geo.setAttribute('mcRow',shared.mesh.geometry.attributes.mcRow);
    if(mesh.userData.homes)mesh.userData.homes=shared.mesh.userData.homes;
    if(mesh.userData.shops)mesh.userData.shops=shared.mesh.userData.shops;
    shared.followers.push(mesh);
   }else{
    const layer={mesh,items:batch.items,k,followers:[]};
    if(!geo.attributes.mcCover&&!batch.baseLayer)batch.baseLayer=layer;
    layers.push(layer);
   }
  }
  const volumes=new Map();
  function place(key,ref,parcel,angle,paint,lawn,paving){
   key=variant(models,key,ref);
   const model=models[key];if(!model)throw Error('Missing model '+pack.id+' '+key);
   const kind=key[0],b=model.b;
   const base=kind==='c'?.145:.08;
   const {w,d,cx,cz,sx,sy,sz,x,z,sign,transform}=fit(T,b,parcel,angle,base);
   const height=sy*b[4];
   // Use the entire verified parcel and vertical extent. A tall thin
   // building's bounding sphere can span several adjacent streets.
   const bounds=new T.Box3(new T.Vector3(parcel.left,base+sy*b[1],parcel.top),
    new T.Vector3(parcel.right,base+height,parcel.bottom)).expandByScalar(.04);
   group.userData.solarHeight=Math.max(group.userData.solarHeight||0,bounds.max.y);
   const item={ref,transform,paint,lawn,paving,bounds,range:0,row:kind==='c'?0:16*owners++,sphere:new T.Sphere(new T.Vector3(cx,height/2,cz),Math.hypot(w,d,height)/2+1)};
   // The exact lot check below is needed only in districts that can
   // intersect the camera. Include the whole footprint of borderline lots.
   const district=window.WorldDistricts?WorldDistricts.micro(Math.round(cx/184),Math.round(cz/92)):
     Math.floor(cx/144)*65536+Math.floor(cz/144);
   if(!districts.has(district))districts.set(district,{bounds:new T.Box3(),visible:false});
   item.district=districts.get(district);item.district.bounds.union(bounds);
   const code=kind==='c'?key+'/'+ref.block:key;
   if(kind!=='c')ref.architectureModel=key;
   if(!batches.has(code))batches.set(code,{model,key,kind,lawn,items:[]});
   const items=batches.get(code).items;
   items.push(item);stats[kind]++;
   if(!items.tiles)items.tiles=new Map();
   if(!items.tiles.has(item.district))items.tiles.set(item.district,[]);
   items.tiles.get(item.district).push(item);
   if(kind!=='c'){
    ref[kind==='h'?'_romanHeight':'_romanBusinessHeight']=height;
    // Use individual solid volumes so that the camera can still enter open courts.
    let indices=volumes.get(model);
    if(!indices){
     indices=[];
     for(const j of model.r){
      const i=j*16;
      if(!rows[i+2]&&rows[i+3]>=1&&geometries[rows[i]][0].length===72)indices.push(i);
     }
     volumes.set(model,indices);
    }
    for(const i of indices){
     const width=Math.abs(rows[i+4])*sx,depth=Math.abs(rows[i+12])*sz,h=Math.abs(rows[i+8])*sy;
     if(h<1.7||width<1.4||depth<1.4)continue;
     recordCameraBuilding(cameraBuildings,tile.boundingBox,{x:x+sign*rows[i+13]*sx,z:z+sign*rows[i+15]*sz,
      y:base+rows[i+14]*sy,w:width,d:depth,height:h,rotation:0});
    }
   }
   return true;
  }
  function* flush(){
   let stamp=performance.now();
   // Lot sequence, paint rows and evolution are already fixed. Only change
   // the order in which the independent street templates are prepared.
   const work=Array.from(batches.values());
   if(typeof target!=='undefined'&&target&&work.length>1){
    const {x,z}=target;
    for(const b of work){
     b.gap=Infinity;
     for(const tile of b.items.tiles.keys()){
      const {min,max}=tile.bounds;
      const gap=Math.max(0,min.x-x,x-max.x)**2+Math.max(0,min.z-z,z-max.z)**2;
      if(gap<b.gap)b.gap=gap;
      if(!gap)break;
     }
    }
    work.sort((a,b)=>a.gap-b.gap);
   }
   const budget=window.WorldLod?.constrained?2.4:4;
   for(const b of work){
    compile(b);
    if(b.wall)for(const item of b.items){
     item.wall=b.wall;
     (item.district.walls??=[]).push(item);
    }
    if(performance.now()-stamp>budget){yield;stamp=performance.now()}
   }
   batches.clear();
  }
  function* houses(list){
   const select=lotSequence();
   for(const h of list){
    if(h.id%48===0)yield;
    const {key,shape,paint,lawn}=houseSpec(h,select(h));
    stats.lots[shape]++;h.architectureLot=shape;
    place(key,h,h,facadeAngle(h),paint,lawn);
   }
   yield* flush();
  }
  // Distance from the back lot line to the first piece above the slab,
  // measured on the selected level, premium variant and orientation.
  function serviceDepth(shop){
   const model=models[shop.architectureModel];
   if(!model)return 0;
   // The ratio belongs to the decoded template, not to an individual lot.
   if(model.courtRatio!==undefined)return (shop.bottom-shop.top)*model.courtRatio;
   let first=model.b[5];
   for(const row of model.r){
    const i=row*16,p=geometries[rows[i]][0];
    let top=-Infinity,rear=Infinity;
    for(let n=0;n<p.length;n+=3){
     top=Math.max(top,rows[i+14]+p[n]*rows[i+5]+p[n+1]*rows[i+8]+p[n+2]*rows[i+11]);
     rear=Math.min(rear,rows[i+15]+p[n]*rows[i+6]+p[n+1]*rows[i+9]+p[n+2]*rows[i+12]);
    }
    if(top>.01)first=Math.min(first,rear);
   }
   model.courtRatio=Math.max(0,(first-model.b[2])/(model.b[5]-model.b[2]));
   return (shop.bottom-shop.top)*model.courtRatio;
  }
  function shops(){
   for(const s of shopPurchases){
    const {key,paint,paving}=shopSpec(s);
    place(key,s,s,facadeAngle(s),paint,null,paving);
   }
  }
  const frustum=new T.Frustum(),vp=new T.Matrix4(),last=new T.Matrix4();
  const visible=[];
  // From a low angle, test whether an entire house fits inside the cone
  // behind one solid face. A partial overlap always stays in the scene.
  const screens=Array.from({length:4},()=>({}));
  let screenCount=0;
  function collectWalls(camera){
   screenCount=0;
   const eye=camera.position;
   if(panorama||eye.y>Math.min(90,(group.userData.solarHeight||0)*1.3)||!camera.isPerspectiveCamera)return;
   const proj=camera.projectionMatrix.elements;
   const near=camera.near*Math.hypot(1,1/proj[0],1/proj[5])+.2;
   for(const tile of districts.values()){
    if(!tile.visible||!tile.walls||tile.bounds.distanceToPoint(eye)>130)continue;
    for(const item of tile.walls){
     if(item.ref===hiddenLot||!frustum.intersectsBox(item.bounds))continue;
     const a=item.wall,e=item.transform.elements;
     const x=e[12]+a.x*e[0]-eye.x,z=e[14]+a.z*e[10]-eye.z;
     const y=e[13]+a.y*e[5]-eye.y;
     const w=Math.abs(e[0])*a.w*.5,d=Math.abs(e[10])*a.d*.5,h=a.h*e[5]*.5;
     const ax=Math.abs(x)-w,az=Math.abs(z)-d;
     // Pick the broader front face. Inset each edge to exclude grazing rays.
     const alongX=ax*d>az*w,depth=alongX?ax:az;
     if(depth<near||depth>125||h<1.1)continue;
     const half=(alongX?d:w)-.1,side=alongX?z:x;
     const weight=half*(h-.1)/(x*x+y*y+z*z);
     if(weight<.003||half<=0)continue;
     let i=screenCount;
     if(i===screens.length){
      i=0;
      for(let j=1;j<screens.length;j++)if(screens[j].weight<screens[i].weight)i=j;
      if(screens[i].weight>=weight)continue;
     }else screenCount++;
     const r=screens[i];
     r.weight=weight;r.axis=alongX?'x':'z';r.side=alongX?'z':'x';
     r.sign=(alongX?x:z)>0?1:-1;r.depth=depth;
     r.left=(side-half)/depth;r.right=(side+half)/depth;
     r.bottom=(y-h+.1)/depth;r.top=(y+h-.1)/depth;
    }
   }
  }
  function behindWall({min,max},eye,r){
   const axis=r.axis,side=r.side;
   const a=(r.sign>0?min[axis]-eye[axis]:eye[axis]-max[axis])-1;
   if(a<=r.depth)return false;
   const b=a+max[axis]-min[axis]+2;
   return min[side]-eye[side]-1>r.left*(r.left>0?b:a)&&
    max[side]-eye[side]+1<r.right*(r.right>0?a:b)&&
    min.y-eye.y-1>r.bottom*(r.bottom>0?b:a)&&
    max.y-eye.y+1<r.top*(r.top>0?a:b);
  }
  let dirty=true,panorama=false,reduced=false,photo=false;
  // Compile one temporary lot using the spare palette row. Never insert it into
  // the city catalogue, picking arrays, street lights or static shadow cache.
  let hiddenLot=null,trialBatch=null,pausedLot=null;
  const trial=[];
  function clearTrial(){
   for(const mesh of trial){group.remove(mesh);mesh.geometry.dispose();mesh.dispose()}
   trial.length=0;hiddenLot=trialBatch=pausedLot=null;dirty=true;
  }
  // Only for the lifetime of an open comparison. Keep at most one
  // small alternate, never a cache per house. Ordinary previews still
  // release immediately. A hidden trial has no draw or picking pass.
  function pausePreview(owner){
   if(!owner||hiddenLot!==owner||!trial.length)return false;
   let bytes=0;
   for(const mesh of trial){
    const g=mesh.geometry;
    bytes+=mesh.instanceMatrix.array.byteLength+(g.index?.array.byteLength||0);
    for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;
   }
   if(bytes>1280*1024)return false;
   for(const mesh of trial)mesh.visible=false;
   hiddenLot=null;pausedLot=owner;dirty=true;
   return true;
  }
  function preview(owner,tier,paint,garden,premium){
   if(!owner)return clearTrial();
   const key=owner.architectureModel.split('/');
   key[2]=String(tier+1);
   if(typeof premium==='boolean')key[3]=String(+premium);
   if(garden)key[1]='garden';
   if(!models[key.join('/')])key.length=4;
   const model=models[key.join('/')];
   if(!model||owners*16+15>=paintBytes.length/4)throw Error('Preview unavailable');
   const {transform,sy}=fit(T,model.b,owner,facadeAngle(owner),.08);
   const chosen=housePaint(owner),lawn=key[1]==='garden'?houseLawnColor(owner):null;
   const finish=paint||(chosen.explicit?chosen:null);
   if(pausedLot===owner&&trialBatch?.model===model&&trialBatch.items[0].transform.equals(transform)&&
      trialBatch.items[0].lawn===lawn&&trialBatch.items[0].paint?.wall===finish?.wall&&
      trialBatch.items[0].paint?.roof===finish?.roof&&trial.every(mesh=>mesh.parent===group)){
    for(const mesh of trial)mesh.visible=true;
    pausedLot=null;hiddenLot=owner;dirty=true;
    return model.b[4]*sy;
   }
   if(hiddenLot===owner&&trialBatch?.model===model){
    // Repainting only changes the palette. Keep every vertex and buffer.
    trialBatch.items[0].paint=finish;swatches(trialBatch);
   }else{
    clearTrial();
    const item={ref:{...owner},row:16*owners,transform,lawn,paint:finish};
    trialBatch={kind:'h',key:key.join('/'),model,lawn,items:[item],trial};
    try{compile(trialBatch)}
    catch(error){clearTrial();throw error}
   }
   finishes.needsUpdate=true;hiddenLot=owner;
   return model.b[4]*sy;
  }
  function changedRange(attribute,from,to){
   attribute.updateRange.offset=from*attribute.itemSize;
   attribute.updateRange.count=(to-from)*attribute.itemSize;
   attribute.needsUpdate=true;
  }
  function update(camera){
   // A slow frame can change the range even when the camera is stationary.
   const low=!!group.panorama?.active&&camera.position.y>(group.userData.solarHeight||0);
   if(low!==panorama){
    panorama=low;dirty=true;
    // A single transparent pass avoids re-binding the two sides of each
    // tiny shop window separately. Keep sorted faces for the street view.
    glass.forceSinglePass=low;
    for(const {geo,full,short} of panoramaRanges)geo.setDrawRange(low?full:0,low?short:full);
   }
   const moving=low&&group.panorama.moving&&group.panorama.limited;
   if(moving!==reduced){reduced=moving;dirty=true;}
   vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   const still=!!window.WorldStream?.shooting&&!WorldStream.moving;
   if(still!==photo){photo=still;dirty=true;}
   if(!dirty&&vp.equals(last))return;
   dirty=false;last.copy(vp);frustum.setFromProjectionMatrix(vp);
   // All layers of one template share the same ordered set of owners.
   // Test the frustum and compute the range once per owner, not once per layer.
   for(const district of districts.values())district.visible=frustum.intersectsBox(district.bounds);
   collectWalls(camera);
   const view=camera.matrixWorldInverse.elements;
   // One owner, one silhouette. Select the geometry for every visible
   // building by depth, even when the foreground is at street height.
   const pixels=window.WorldStream?.enabled&&group.panorama;
   const projection=innerHeight*Math.abs(camera.projectionMatrix.elements[5])*.5;
   const boost=photo?(WorldLod.constrained?1.08:1.18):1;
   const farDepth=pixels?Math.max(145,projection*(WorldLod.constrained?.38:.55))*(reduced?.88:boost):
    Math.max(700,innerHeight*.94)*(reduced?.87:1);
   let previous,inside=0;
   for(const {mesh,items,k,followers} of layers){
    if(previous!==items){
     previous=items;inside=0;
     for(const [tile,lots] of items.tiles)if(tile.visible)lotsInView:for(const item of lots)if(frustum.intersectsBox(item.bounds)){
      if(screenCount&&item.wall)for(let i=0;i<screenCount;i++)
       if(behindWall(item.bounds,camera.position,screens[i]))continue lotsInView;
      if(item.ref===hiddenLot)continue;
      const sphere=item.sphere,p=sphere.center;
      if(items.hasHorizon){
       // Choose just one representation per owner, with hysteresis so
       // a slow orbit does not toggle the same roof at the boundary.
       const z=-(p.x*view[2]+p.y*view[6]+p.z*view[10]+view[14]);
       const height=item.bounds.max.y-item.bounds.min.y;
       const weight=pixels?Math.min(WorldLod.constrained?1.14:1.32,Math.max(.88,(height*.65+13)/24)):1;
       item.far=(pixels||low)&&z-sphere.radius>farDepth*weight*(item.far ? .91 : 1);
      }
      // Distant lots cannot contribute to either of the detail fades.
      if(!item.far){
       const d2=p.distanceToSquared(camera.position),cut=460*boost+sphere.radius;
       item.range=d2>=cut*cut?Infinity:Math.sqrt(d2)-sphere.radius;
      }
      visible[inside++]=item;
     }
    }
    const refs=mesh.userData.homes||mesh.userData.shops;
    const cover=mesh.geometry.attributes.mcCover;
    const end=(k===2?124:460)*boost,span=k===2?28:80;
    let count=0,firstChange=Infinity,lastChange=0,firstCover=Infinity,lastCover=0,fading=false;
    for(let n=0;n<inside;n++){
     const item=visible[n];
     if(items.hasHorizon&&item.far!==(k===6))continue;
     if(cover){
      const range=item.range;
      if(range>=end)continue;
      const t=Math.min(1,(end-range)/span),alpha=Math.fround(t*t*(3-2*t));
      if(alpha<1)fading=true;
      if(cover.array[count]!==alpha){cover.array[count]=alpha;firstCover=Math.min(firstCover,count);lastCover=count+1}
     }
     if(refs?refs[count]!==item.ref:mesh.instanceMatrix.version===0){
      if(refs)refs[count]=item.ref;
      mesh.setMatrixAt(count,item.transform);
      mesh.geometry.attributes.mcRow?.setX(count,item.row);
      firstChange=Math.min(firstChange,count);lastChange=count+1;
     }
     count++;
    }
    const oldCount=mesh.count;
    mesh.count=count;mesh.visible=count>0;
    if(cover){
     // One partially visible instance requires the original mask for this
     // entire draw. Preserve the winding test used to choose the body.
     const solid=mesh.material.side===T.FrontSide;
     mesh.material=fading?(solid?solidTrim:trim):(solid?plainSolidTrim:plainTrim);
     if(lastCover)changedRange(cover,firstCover,lastCover);
    }
    if(lastChange){
     changedRange(mesh.instanceMatrix,firstChange,lastChange);
     const row=mesh.geometry.attributes.mcRow;
     if(row)changedRange(row,firstChange,lastChange);
    }
    const boundsChanged=lastChange||mesh.count!==oldCount;
    if(boundsChanged)mesh.boundingSphere=null;
    for(const follower of followers){
     follower.count=count;follower.visible=count>0;
     if(boundsChanged)follower.boundingSphere=null;
    }
   }
  }
  return {houses,shops,flush,update,sunPass,serviceDepth,preview,pausePreview,materials:[surface,solidBody,trim,solidTrim,glass,plainTrim,plainSolidTrim],
   civic:(zone,b)=>place('c/'+zone.kind,zone,b,0)};
 }
 window.CityModels={lod:Object.freeze({lotSequence,houseSpec,shopSpec,makePaint,variant,fit}),load,active,start,warm,cancelWarm,cancelLoad,get cachedBytes(){return size},release(){if(!request)current=null}};
})();
