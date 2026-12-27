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
     ctx.beginPath();
     for(const ring of polygon){
      ctx.moveTo(...ring[0]);
      for(let j=1;j<ring.length;j++)ctx.lineTo(...ring[j]);
      ctx.closePath();
     }
     ctx.stroke();ctx.fill('evenodd');
    }
   }while(i<features.length&&performance.now()<end);
   if(i<features.length){requestAnimationFrame(step);return;}
   const next=new THREE.CanvasTexture(ctx.canvas);
   next.wrapS=THREE.RepeatWrapping;
   uniforms.earth.value.dispose();uniforms.earth.value=next;
   updateView();
  }
  requestAnimationFrame(step);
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
  earth:{value:new THREE.CanvasTexture(preview())},height:{value:lowTerrain()},stride:{value:2.5},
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
    uniform sampler2D earth,height;
    uniform vec3 ll;
    uniform float alt,ratio,stride;
    void main(){
     vec2 q=p*vec2(ratio,1.)*.5;
     float r2=dot(q,q),h=1.+alt;
     float det=1.-r2*alt*(2.+alt);
     vec3 sky=mix(vec3(.125,.054,.29),vec3(.195,.32,.61),.65-.35*p.y);
     if(det<=0.){
      gl_FragColor=vec4(sky+vec3(.15,.55,.72)*exp(12.*det),1.);return;
     }
     float t=alt*(2.+alt)/(h+sqrt(det));
     vec3 n=vec3(t*q,h-t);
     float c=ll.y,s=ll.z;
     float lon=ll.x+atan(n.x,c*n.z-s*n.y);
     float lat=asin(clamp(c*n.y+s*n.z,-1.,1.));
     vec2 uv=vec2(fract(.5+lon/6.2831853),.5+lat/3.14159265);
     vec3 base=texture2D(earth,uv).rgb;
     float z=texture2D(height,uv).r;
     float slope=z-texture2D(height,uv+stride*vec2(-.000694,.001388)).r;
     float dry=(1.-smoothstep(.08,.27,abs(abs(lat)-.42)))*smoothstep(.01,.14,z);
     vec3 soil=mix(base,vec3(.86,.76,.53),.53*dry);
     soil=mix(soil,vec3(.42,.55,.38),smoothstep(.16,.54,z));
     soil=mix(soil,vec3(.93,.95,.97),max(smoothstep(.57,.84,z),smoothstep(1.05,1.35,abs(lat))));
     float land=smoothstep(-.05,.08,base.g-base.b);
     vec3 water=base*mix(vec3(.71,.83,.94),vec3(1.,1.05,1.08),.5+.5*n.y);
     vec3 color=mix(water,soil+clamp(slope*1.6,-.19,.18),land);
     float rim=1.-sqrt(det/(1.+r2));
     color*=.89+.15*max(0.,dot(n,normalize(vec3(-.46,.63,1.))));
     gl_FragColor=vec4(mix(color,vec3(.63,.91,1.),rim*rim*.83),1.);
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
 // Invert the sphere shader at the finger. Regional terrain uses its tilted tangent plane.
 function anchor(view,next,qx,qy){
  const vector=h=>{
   const t=1-(qx*qx+qy*qy)*h*(2+h);
   if(t<0)return null;
   const d=h*(2+h)/(1+h+Math.sqrt(t));
   return [d*qx,d*qy,1+h-d];
  };
  if(view.h<.0048&&next<.0048&&window.WorldRegion?.active){
   const f=Math.cos(.59)-qy*Math.sin(.59);
   const shift=(view.h-next)/(f*rad);
   view.lat+=qy*shift;
   view.lng=wrap(view.lng+qx*Math.cos(.59)*shift/Math.max(.02,Math.cos(view.lat*rad)));
   return;
  }
  const a=vector(view.h),b=vector(next);
  if(!a||!b)return;
  const lat=view.lat*rad,s=Math.sin(lat),c=Math.cos(lat);
  const target=Math.atan2(a[0],c*a[2]-s*a[1]);
  const v=(c*a[1]+s*a[2])/Math.hypot(b[1],b[2]);
  const angle=Math.asin(Math.max(-1,Math.min(1,v)))-Math.atan2(b[1],b[2]);
  view.lat=angle/rad;
  view.lng=wrap(view.lng+(target-Math.atan2(b[0],Math.cos(angle)*b[2]-Math.sin(angle)*b[1]))/rad);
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
 function draw(view,r,labelsOnly=false){
  const {lat,lng,h}=view;
  if(labels.hidden)labels.hidden=false;
  const w=r.domElement.clientWidth||innerWidth,b=r.domElement.clientHeight||innerHeight;
  uniforms.ratio.value=w/b;uniforms.alt.value=h;uniforms.ll.value.set(lng*rad,Math.cos(lat*rad),Math.sin(lat*rad));
  if(!updateView){r.render(earth,eye);return [];}
  const visible=cities(view);
  if(h>=.0048&&h<.007&&navigator.onLine!==false&&!navigator.connection?.saveData)WorldRegion.prime(view,updateView);
  const hits=h<.0048&&window.WorldStream?.enabled&&WorldTerritory.ready?WorldRegion.draw(view,r,visible,updateView):null;
  if(!hits&&!labelsOnly)r.render(earth,eye);
  const c=uniforms.ll.value.y,s=uniforms.ll.value.z,placed=[],lngRad=lng*rad;
  for(const city of visible){
   const p=position(city),d=p.lng-lngRad,ca=p.cos,sa=p.sin;
   const v=ca*Math.cos(d),z=c*v+s*sa;
   if(z*(1+h)<=1)continue;
   const point=hits?.get(city.id);
   if(hits&&!point)continue;
   const scale=b/(1+h-z),x=point?.x??(w*.5+ca*Math.sin(d)*scale),y=point?point.y-37:(b*.5-(c*sa-s*v)*scale);
   if(x<22||x>w-22||y<80||y>b-106||(y>b*.48&&y<b*.69&&x>w-92))continue;
   const name=GameI18n.city(city),radius=Math.min(82,15+name.length*3.8);
   if(placed.some(p=>Math.abs(p.y-y)<50&&Math.abs(p.x-x)<p.radius+radius+7))continue;
   placed.push({city,x:Math.max(radius,Math.min(w-radius,x)),y,radius,name});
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
   const el=r.domElement,view={lat:32,lng:11,h:1.65};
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
    const scale=view.h/(rad*innerHeight);
    if(other){
     const gap=p=>Math.max(1,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
     const next=Math.max(.005,Math.min(3.8,view.h*Math.pow(gap(last)/gap(e),1.8)));
     anchor(view,next,((e.clientX+other.clientX)-innerWidth)*.5/innerHeight,(innerHeight-e.clientY-other.clientY)*.5/innerHeight);
     view.h=next;
    }else{
     view.lng=wrap(view.lng-(e.clientX-last.clientX)*scale/Math.max(.02,Math.cos(view.lat*rad)));
     view.lat+=(e.clientY-last.clientY)*scale;
    }
    view.lat=Math.max(-89.95,Math.min(89.95,view.lat));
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
 window.WorldSurface={take:()=>opening?.(),init,draw,wrap,anchor,reset,get candidates(){return source},hide(){labels.hidden=true;clearTimeout(regionTicket);loading='';},refresh(){atlas=null;}};
 if(document.currentScript?.hasAttribute('data-first-globe'))open();
})();
