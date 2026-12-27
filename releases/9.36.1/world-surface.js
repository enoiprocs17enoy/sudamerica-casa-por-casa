/* C6 distant layers. One globe draw, one instanced city layer and a bounded
   label pool. The street renderer shares this WebGL context. */
(function(){
 'use strict';
 const rad=Math.PI/180,pi=Math.PI,wrap=x=>((x+180)%360+360)%360-180;
 function atlasCanvas(w){
  const c=document.createElement('canvas');
  c.width=w;c.height=w/2;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#267faa';ctx.fillRect(0,0,w,w/2);
  ctx.scale(w/360,-w/360);ctx.translate(180,-90);
  ctx.strokeStyle='#89dcd9';ctx.lineWidth=.28;ctx.fillStyle='#9ac77f';ctx.lineJoin='round';
  return ctx;
 }
 function preview(){
  const ctx=atlasCanvas(1024),bytes=atob(window.WorldOutline||'');
  delete window.WorldOutline;
  let at=0;
  function read(){
   let n=0,v,s=0;
   do{v=bytes.charCodeAt(at++);n|=(v&127)<<s;s+=7;}while(v>=128);
   return n;
  }
  function delta(){const n=read();return n>>>1^-(n&1);}
  while(at<bytes.length){
   ctx.beginPath();
   for(let paths=read();paths;paths--){
    let x=0,y=0;
    const count=read();
    for(let i=0;i<count;i++){
     x+=delta();y+=delta();
     if(!i)ctx.moveTo(x/8,y/8);else ctx.lineTo(x/8,y/8);
    }
    ctx.closePath();
   }
   ctx.stroke();ctx.fill('evenodd');
  }
  return ctx.canvas;
 }
 // Draw detailed coastlines in bounded slices. Retain the interactive
 // low-res globe until its full texture is complete.
 const coastPaths=[];
 function coast(){
  const features=window.WORLD_LAND_DETAIL?.features;
  if(!features?.length)return;
  const ctx=atlasCanvas(2048);
  let i=0;
  function step(){
   if(document.hidden){document.addEventListener('visibilitychange',step,{once:true});return;}
   const end=performance.now()+2;
   do{
    const g=features[i++].geometry;
    for(const polygon of g.type==='MultiPolygon'?g.coordinates:[g.coordinates]){
     const path=new Path2D();
     let west=180,east=-180,south=90,north=-90;
     for(const ring of polygon){
      for(let j=0;j<ring.length;j++){
       const [x,y]=ring[j];
       if(j)path.lineTo(x,y);else path.moveTo(x,y);
       west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);
      }
      path.closePath();
     }
     ctx.stroke(path);ctx.fill(path,'evenodd');
     coastPaths.push({west,east,south,north,path});
    }
   }while(i<features.length&&performance.now()<end);
   if(i<features.length){requestAnimationFrame(step);return;}
   const next=new THREE.CanvasTexture(ctx.canvas);
   next.wrapS=THREE.RepeatWrapping;
   uniforms.earth.value.dispose();uniforms.earth.value=next;
   coastReady=true;
   updateView();
  }
  requestAnimationFrame(step);
 }
 // Re-rasterize only intersecting coast paths into one small, reusable
 // texture. Reproject from geodetic coordinates even during a fast pan.
 let patch,patchFrame=0,coastReady=false;
 // Add the river vectors from the same five-degree atlas that
 // the nearby terrain uses. Cache just the latest paths, in degrees.
 let vectors,request='',retry=0;
 function linework(view){
  if(!window.WorldLandscape||view.h>.065||navigator.onLine===false||
     (view.h>=.012&&navigator.connection?.saveData))return;
  const key=Math.floor(view.lat/5)+'/'+Math.floor(view.lng/5);
  if(vectors?.key===key||request||performance.now()<retry)return;
  request=key;
  WorldLandscape.load(view).then(tile=>{
   if(!tile){retry=performance.now()+2400;return;}
   const rivers=new Path2D(),land=[];
   let i=0;
   function step(){
    const until=performance.now()+1.6;
    while(i<tile.records.length){
     const record=tile.records[i++];
     const river=record.type===5||record.type===8;
     if(!river&&record.type>4)continue;
     const path=river?rivers:new Path2D();
     const pts=river?WorldLandscape.riverPath(tile,record):null;
     const n=pts?pts.length/2:record.n;
     for(let k=0;k<n;k++){
      const j=record.i+k*4;
      const x=tile.x+(pts?pts[k*2]:tile.d.getInt16(j,true))/1000;
      const y=tile.y+(pts?pts[k*2+1]:tile.d.getInt16(j+2,true))/1000;
      if(k)path.lineTo(x,y);else path.moveTo(x,y);
     }
     if(!river){path.closePath();land.push({path,dry:record.type===1||record.type===4});}
     if(performance.now()>until){requestAnimationFrame(step);return;}
    }
    request='';vectors={key,rivers,land,x:tile.x,y:tile.y,margin:tile.margin/12};
    if(patch)patch.span=0;
    updateView();
   }
   requestAnimationFrame(step);
  }).finally(()=>{if(retry>performance.now())request='';});
 }
 function refine(view){
  const u=uniforms,h=view.h;
  u.cover.value=0;
  if(!coastReady||h>.42||h<.000005)return;
  linework(view);
  // Choose a patch from the current view, including when a swipe
  // crossed several bands before the pending callback ran.
  const extent=h=>h>.18?32:h>.085?15:h>.042?7:h>.021?3.5:h>.009?1.7:h>.004?.85:h>.0016?.32:.14;
  const span=extent(h);
  if(patch){
   u.cover.value=1-THREE.MathUtils.smoothstep(h,.18,.42);
   if(patch.span===span&&Math.abs(view.lat-patch.lat)<span*.4&&Math.abs(wrap(view.lng-patch.lng))<patch.width*.4)return;
  }
  if(patchFrame)return;
  patchFrame=requestAnimationFrame(()=>{
   patchFrame=0;
   if(view.h>.42||view.h<.000005||document.hidden)return;
   const span=extent(view.h);
   const {lng,lat}=view,width=Math.min(180,span/WorldCamera.cosLat(lat));
   const size=u.coast.value?.image.width||(window.WorldLod?.constrained?768:1024);
   if(!patch){
    const c=document.createElement('canvas');
    c.width=c.height=size;u.coast.value=new THREE.CanvasTexture(c);
   }
   const ctx=u.coast.value.image.getContext('2d');
   ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#267faa';ctx.fillRect(0,0,size,size);
   ctx.scale(size/(2*width),-size/(2*span));ctx.translate(width-lng,-lat-span);
   ctx.fillStyle='#9ac77f';ctx.strokeStyle='#89dcd9';ctx.lineWidth=span*2/size;ctx.lineJoin='round';
   for(const shift of [0,-360,360]){
    if(lng-width>180+shift||lng+width<shift-180)continue;
    ctx.save();ctx.translate(shift,0);
    for(const v of coastPaths)if(v.south<=lat+span&&v.north>=lat-span&&v.west+shift<=lng+width&&v.east+shift>=lng-width){
     ctx.stroke(v.path);ctx.fill(v.path,'evenodd');
    }
    ctx.restore();
   }
   if(vectors&&span<=8){
    // Use the very same shorelines and islands as the regional mesh
    // within the loaded atlas. Outside the tile keep the global outline.
    if(span<=1.7){
     const {x,y,margin}=vectors;
     ctx.save();
     ctx.beginPath();ctx.rect(x-margin,y-.5,5+2*margin,6);ctx.clip();
     ctx.fillStyle='#267faa';ctx.fillRect(x-margin,y-.5,5+2*margin,6);
     for(const {path,dry} of vectors.land){
      ctx.fillStyle=dry?'#9ac77f':'#267faa';ctx.fill(path,'evenodd');
     }
     ctx.restore();
    }
    ctx.lineJoin=ctx.lineCap='round';
    ctx.strokeStyle='#58b1dc';
    ctx.lineWidth=1.6*span*2/size;
    ctx.globalAlpha=.85;
    ctx.stroke(vectors.rivers);
    ctx.globalAlpha=1;
   }
   patch={lng,lat,span,width};
   u.coast.value.needsUpdate=true;
   u.rect.value.set(lng*rad,lat*rad,.5/(width*rad),.5/(span*rad));updateView();
  });
 }
 const labels=document.createElement('div');
 labels.className='c6-labels';
 const buttons=[],positions=new WeakMap();
 function position(city){
  let p=positions.get(city);
  if(!p){
   const lat=city.lat*rad;
   p={cos:Math.cos(lat),sin:Math.sin(lat),lng:city.lng*rad};
   positions.set(city,p);
  }
  return p;
 }
 let mesh,earth,eye,host,atlas,updateView,focus,source=[],loading='',regionTicket=0;
 function lowTerrain(){
  const src=atob(window.WorldRelief||'');
  delete window.WorldRelief;
  const samples=new Uint8Array(180*90);
  for(let i=0,j=0;i<src.length;i++){
   const k=src.charCodeAt(i);
   if(k>127)j+=k-127;else samples[j++]=2*k;
  }
  const texture=new THREE.DataTexture(samples,180,90,THREE.RedFormat);
  texture.flipY=true;texture.magFilter=texture.minFilter=THREE.LinearFilter;
  return texture;
 }
 const uniforms={
  mcLight:WorldCamera.light,mcOffscreen:WorldCamera.offscreen,
  fields:{value:null},fieldOrigin:{value:new THREE.Vector4()},
  earth:{value:new THREE.CanvasTexture(preview())},height:{value:lowTerrain()},stride:{value:2.5},
  axes:{value:new THREE.Vector4()},rect:{value:new THREE.Vector4()},
  coast:{value:null},cover:{value:0},screen:{value:WorldCamera.screen},
  ll:{value:new THREE.Vector3()},alt:{value:1},ratio:{value:1}
 };
 uniforms.earth.value.wrapS=THREE.RepeatWrapping;
 uniforms.height.value.needsUpdate=true;
 function init(invalidate,visit){
  updateView=invalidate;focus=visit;
  GameI18n.onChange(invalidate);
  host=$('threeLayer');host.append(labels);
  if(!earth)globe();
  if(window.WorldRoads)coast();
  else window.addEventListener('world-coasts',coast,{once:true});
  relief();
 }
 function globe(){
  earth=new THREE.Scene();eye=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms,
   depthTest:false,depthWrite:false,toneMapped:false,
   vertexShader:`varying vec2 p;
    void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,
   fragmentShader:`varying vec2 p;
    ${WorldCamera.shadeGLSL}
    uniform sampler2D earth,height,coast,fields;
    uniform vec4 fieldOrigin;
    uniform vec4 axes,rect;
    uniform float cover,screen;
    uniform vec3 ll;
    uniform float alt,ratio,stride;
    void main(){
     vec2 q=p*vec2(ratio,1.)*(.5*screen);
     float r2=dot(q,q),k=axes.z+alt-axes.w*q.y,l=alt*(2.*axes.z+alt);
     float det=k*k-(1.+r2)*l;
     vec3 space=mix(vec3(.125,.054,.29),vec3(.195,.32,.61),.65-.35*p.y);
     float atmosphere=1.-smoothstep(.005,.15,alt);
     vec3 sky=mix(space,mix(vec3(.82,.92,.99),vec3(.47,.73,.92),.5+.5*p.y),atmosphere);
     if(det<=0.||k<=0.){
      gl_FragColor=mcOutput(mcTint(sky+vec3(.15,.55,.72)*(1.-atmosphere)*exp(12.*min(0.,det))));return;
     }
     float t=l/(k+sqrt(det));
     float back=axes.w*(alt-t)-axes.z*q.y*t;
     vec3 n=vec3(axes.xy*(t*q.x)+vec2(axes.y,-axes.x)*back,1.+axes.z*(alt-t)+axes.w*q.y*t);
     float c=ll.y,s=ll.z;
     float lon=ll.x+atan(n.x,c*n.z-s*n.y);
     float lat=asin(clamp(c*n.y+s*n.z,-1.,1.));
     vec2 uv=vec2(fract(.5+lon/6.2831853),.5+lat/3.14159265);
     vec3 base=texture2D(earth,uv).rgb;
     if(cover>0.){
      vec2 local=vec2(mod(lon-rect.x+3.14159265,6.2831853)-3.14159265,lat-rect.y)*rect.zw;
      float blend=1.-smoothstep(.38,.5,max(abs(local.x),abs(local.y)));
      base=mix(base,texture2D(coast,local+.5).rgb,blend*cover);
     }
     float z=texture2D(height,uv).r;
     float slope=z-texture2D(height,uv+stride*vec2(-.000694,.001388)).r;
     float dry=(1.-smoothstep(.08,.27,abs(abs(lat)-.42)))*smoothstep(.01,.14,z);
     vec3 soil=mix(base,vec3(.86,.76,.53),.53*dry);
     soil=mix(soil,vec3(.42,.55,.38),smoothstep(.16,.54,z));
     soil=mix(soil,vec3(.93,.95,.97),max(smoothstep(.57,.84,z),smoothstep(1.05,1.35,abs(lat))));
     float land=smoothstep(-.05,.08,base.g-base.b);
     vec3 water=base*mix(vec3(.71,.83,.94),vec3(1.,1.05,1.08),.5+.5*n.y);
     vec3 color=mix(water,soil+clamp(slope*1.6,-.19,.18),land);
     // The first frames can arrive before the geographic tile. Keep
     // the same world-anchored fields through this interval, on land only.
     if(fieldOrigin.z>0.){
      vec2 xy=fieldOrigin.xy+vec2(n.x/max(.0008,c),-n.y)*(57.29578*fieldOrigin.z);
      vec2 farm=mat2(.96,.28,-.28,.96)*xy;
      vec3 crop=texture2D(fields,farm).rgb;
      float amount=.58*land*(1.-smoothstep(.0008,.003,alt));
      color=mix(color,crop,amount);
     }
     float rim=1.-min(1.,sqrt(det/(1.+r2)));
     color*=.89+.15*max(0.,dot(n,normalize(vec3(-.46,.63,1.))));
     float local=1.-smoothstep(.001,.08,alt);
     vec3 air=mix(vec3(.63,.91,1.),sky,local);
     float haze=mix(rim*rim*.83,smoothstep(1.7,7.8,t/alt),local);
     gl_FragColor=mcOutput(mcTint(mix(color,air,haze)));
    }`}));
  mesh.frustumCulled=false;earth.add(mesh);
 }
 async function elevations(){
  const url='releases/9.36.1/world-height';
  if(typeof DecompressionStream==='function'){
   try{
    const reply=await fetch(url+'-c10.bin.gz',{priority:'low'});
    if(reply.ok){
     let data=await reply.arrayBuffer();
     if(new Uint8Array(data)[0]===31&&data.byteLength!==1440*720)
      data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
     if(data.byteLength===1440*720)return data;
    }
   }catch{/* Old browsers or a partial deployment can still use the raw tiles. */}
  }
  return (await fetch(url+'.bin',{priority:'low'})).arrayBuffer();
 }
 function relief(){
  elevations().then(buf=>{
   if(buf.byteLength!==1440*720)return;
   const t=new THREE.DataTexture(new Uint8Array(buf),1440,720,THREE.RedFormat);
   t.flipY=true;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;
   uniforms.stride.value=1;uniforms.height.value.dispose();uniforms.height.value=t;updateView();
  }).catch(()=>{});
 }
 function anchor(view,next,qx,qy){
  const hit=WorldCamera.point(view,qx,qy);
  const old=view.h;view.h=next;
  WorldCamera.pin(view,hit,qx,qy);
  view.h=old;
 }
 function reset(){atlas=null;loading='';clearTimeout(regionTicket);}
 function cities(view){
  const {lat,lng,h}=view,aspect=uniforms.ratio.value;
  const dy=Math.max(.052,Math.min(180,h*65*Math.max(1,aspect))),dx=Math.max(.07,Math.min(179.99,dy/Math.max(.02,Math.cos(lat*rad))));
  if(!atlas||Math.abs(lat-atlas.lat)>dy*.28||Math.abs(wrap(lng-atlas.lng))>dx*.28||h/atlas.h<.58||h/atlas.h>1.3){
   atlas={lat,lng,h};
   const w=Math.min(179.999,dx*1.6);
   source=h>.13?WorldAtlas.overview.filter(c=>Math.abs(c.lat-lat)<dy*1.6&&Math.abs(wrap(c.lng-lng))<=w).slice(0,380):
    WorldAtlas.visible({getSouth:()=>lat-dy*1.6,getNorth:()=>lat+dy*1.6,getWest:()=>lng-w,getEast:()=>lng+w},380);
  }
  if(h<.13&&navigator.onLine!==false){
   const key=Math.floor(lat*2)+':'+Math.floor(lng*2);
   if(loading!==key){
    loading=key;clearTimeout(regionTicket);
    regionTicket=setTimeout(()=>{
     WorldAtlas.loadRegion({lat,lng},true).then(()=>{atlas=null;updateView();}).catch(()=>{loading='';});
    },180);
   }
  }
  return source;
 }
 function draw(view,r,labelsOnly=false,batch=null){
  const {lat,lng,h}=view;
  if(labels.hidden)labels.hidden=false;
  const w=r.domElement.clientWidth||innerWidth,b=r.domElement.clientHeight||innerHeight;
  uniforms.ratio.value=w/b;uniforms.alt.value=h;uniforms.ll.value.set(lng*rad,Math.cos(lat*rad),Math.sin(lat*rad));
  const sa=Math.sin(view.azimuth),ca=Math.cos(view.azimuth),ce=Math.sin(view.elevation),se=Math.cos(view.elevation);
  uniforms.axes.value.set(ca,sa,ce,se);
  if(!updateView){r.render(earth,eye);return [];}
  const visible=cities(view);
  const regional=h<.012&&window.WorldStream?.enabled&&WorldTerritory.ready;
  if(!labelsOnly){
   refine(view);
   const fields=uniforms.fieldOrigin.value;
   if(regional&&h<.003&&!WorldRegion.active&&window.WorldLandscape){
    uniforms.fields.value=WorldLandscape.cropTexture();
    fields.set((lng*25)%25,(-lat*25)%25,25,0);
   }else fields.z=0;
   if(h>=.012&&h<.019&&navigator.onLine!==false&&!navigator.connection?.saveData)WorldRegion.prime(view,updateView);
   r.render(earth,eye);
  }
  const hits=regional&&!labelsOnly?WorldRegion.draw(view,r,visible,updateView,batch):null;
  const c=uniforms.ll.value.y,s=uniforms.ll.value.z,placed=[],lngRad=lng*rad;
  for(const city of visible){
   if(city===batch)continue;
   const point=hits?.get(city.id);
   let x,y;
   if(point){x=point.x;y=point.y;}
   else{
    const p=position(city),d=p.lng-lngRad;
    const v=p.cos*Math.cos(d),z=c*v+s*p.sin,east=p.cos*Math.sin(d),north=c*p.sin-s*v;
    const back=sa*east-ca*north;
    if(z+h*(se*back+ce*z)<=1)continue;
    const scale=b/((h-se*back-ce*(z-1))*WorldCamera.screen);
    x=w*.5+(ca*east+sa*north)*scale;y=b*.5-(se*(z-1)-ce*back)*scale;
   }
   // As streets become resolvable, move the caption clear of the roofs.
   let opacity=1;
   if(h<.0012&&window.WorldStream){
    const f=WorldStream.ref(city),width=b*rad*f.unit*WorldDistricts.WIDTH/h;
    const marker=width*WorldCamera.miniature(width);
    y-=Math.min(135,25+marker*.46)*THREE.MathUtils.smoothstep(marker,1,16);
    opacity=THREE.MathUtils.smoothstep(h/(rad*f.unit),8700,15500);
    if(!opacity)continue;
   }
   if(x<22||x>w-22||y<80||y>b-106||(y>b*.48&&y<b*.69&&x>w-92))continue;
   const name=GameI18n.city(city),radius=Math.min(82,15+name.length*3.8);
   if(Math.abs(y-b*.5)<46&&x-radius<68)continue;
   if(placed.some(p=>Math.abs(p.y-y)<50&&Math.abs(p.x-x)<p.radius+radius+7))continue;
   placed.push({city,x:Math.max(radius,Math.min(w-radius,x)),y,radius,name,opacity});
   if(placed.length>=Math.min(26,Math.ceil(w*b/36000)))break;
  }
  // Keep the existing DOM node for each city that stays visible.
  // An incoming label should not force every other name to be laid out.
  const spare=[];
  for(const node of buttons){
   const hit=placed.find(p=>p.city===node.place);
   if(hit)hit.node=node;else spare.push(node);
  }
  for(const hit of placed){
   let node=hit.node||spare.pop();
   if(!node){
    node=document.createElement('button');node.type='button';node.dir='auto';node.dataset.i18nSkip='';
    node.addEventListener('pointerdown',()=>{
     if(window.WorldArchitecture&&node.place&&WorldLod.speculative())void WorldLod.load(node.place,true);
    },{passive:true});
    node.onclick=()=>focus(node.dataset.city);
    labels.append(node);buttons.push(node);
   }
   if(node.place!==hit.city){node.place=hit.city;node.dataset.city=hit.city.id;}
   if(node.nameText!==hit.name)node.textContent=node.nameText=hit.name;
   if(node.hidden)node.hidden=false;
   if(node.alpha!==hit.opacity){node.alpha=hit.opacity;node.style.opacity=hit.opacity;}
   const left=Math.round(hit.x),top=Math.round(hit.y);
   if(node.left!==left||node.top!==top){
    node.left=left;node.top=top;
    node.style.transform='translate('+left+'px,'+top+'px) translate(-50%,-50%)';
   }
  }
  for(const node of spare)if(!node.hidden)node.hidden=true;
  return placed;
 }
 let opening;
 // Use one WebGL context and one camera state from the first gesture
 // onward. The full application takes ownership after its scripts arrive.
 function open(){
  const host=document.getElementById('threeLayer');
  if(!host)return;
  let r;
  try{
   r=new THREE.WebGLRenderer({antialias:true,alpha:false});
   const el=r.domElement,view=WorldCamera.create();
   const points=new Map();
   let frame=0;
   const refresh=()=>{frame=0;window.WorldSurface.draw(view,r);};
   function resize(){
    r.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,1.5));
    if(!frame)frame=requestAnimationFrame(refresh);
   }
   function gesture(e){
    if(e.type==='pointerdown'){points.set(e.pointerId,e);el.setPointerCapture(e.pointerId);return;}
    const last=points.get(e.pointerId);
    if(e.type!=='pointermove'){points.delete(e.pointerId);return;}
    if(!last)return;
    const other=points.size>1&&Array.from(points.values()).find(p=>p.pointerId!==e.pointerId);
    if(other){
     const gap=p=>Math.max(1,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
     const angle=p=>Math.atan2(p.clientY-other.clientY,p.clientX-other.clientX);
     const mid=p=>[(p.clientX+other.clientX-innerWidth)*.5/innerHeight,(innerHeight-p.clientY-other.clientY)*.5/innerHeight];
     const hit=WorldCamera.point(view,...mid(last));
     view.h=WorldCamera.zoom(view.h,gap(e)/gap(last));
     view.azimuth+=angle(e)-angle(last);
     view.elevation=Math.max(.22,Math.min(1.55,view.elevation-(e.clientY-last.clientY)*.002));
     WorldCamera.pin(view,hit,...mid(e));
    }else WorldCamera.pan(view,e.clientX-last.clientX,e.clientY-last.clientY,innerHeight);
    points.set(e.pointerId,e);
    if(!frame)frame=requestAnimationFrame(refresh);
   }
   const events=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'];
   el.style.touchAction='none';host.append(el);
   host.classList.add('active');host.style.opacity=1;
   r.setDrawingBufferSize(innerWidth,innerHeight,Math.min(devicePixelRatio,1.5));
   globe();refresh();
   for(const name of events)el.addEventListener(name,gesture);
   window.addEventListener('resize',resize);
   opening=()=>{
    if(frame)cancelAnimationFrame(frame);
    for(const name of events)el.removeEventListener(name,gesture);
    window.removeEventListener('resize',resize);
    opening=null;
    return {renderer:r,view,points,painted:!frame};
   };
  }catch{
   r?.domElement.remove();r?.dispose();host.classList.remove('active');host.style.opacity=0;
  }
 }
 window.WorldSurface={take:()=>opening?.(),init,draw,wrap,anchor,reset,cities,get candidates(){return source},hide(){labels.hidden=true;clearTimeout(regionTicket);loading='';},refresh(){atlas=null;}};
 if(document.currentScript?.hasAttribute('data-first-globe'))open();
})();
