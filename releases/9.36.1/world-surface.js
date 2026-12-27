/* C6 distant layers. One globe draw, one instanced city layer and a bounded
   label pool. The street renderer shares this WebGL context. */
(function(){
 'use strict';
 const rad=Math.PI/180,pi=Math.PI,wrap=x=>((x+180)%360+360)%360-180;
 const land=document.createElement('canvas');
 land.width=2048;land.height=1024;
 const ctx=land.getContext('2d');
 ctx.fillStyle='#267faa';ctx.fillRect(0,0,2048,1024);
 ctx.scale(2048/360,-1024/180);ctx.translate(180,-90);
 ctx.strokeStyle='#89dcd9';ctx.lineWidth=.28;ctx.fillStyle='#9ac77f';ctx.lineJoin='round';
 for(const f of WORLD_LAND_DETAIL.features){
  const g=f.geometry;
  for(const polygon of g.type==='MultiPolygon'?g.coordinates:[g.coordinates]){
   ctx.beginPath();
   for(const ring of polygon){
    ctx.moveTo(...ring[0]);
    for(let i=1;i<ring.length;i++)ctx.lineTo(...ring[i]);
    ctx.closePath();
   }
   ctx.stroke();ctx.fill('evenodd');
  }
 }
 const labels=document.createElement('div');
 labels.className='c6-labels';
 const buttons=[];
 let mesh,earth,eye,host,atlas,updateView,focus,source=[],loading='',regionTicket=0;
 const uniforms={
  earth:{value:new THREE.CanvasTexture(land)},height:{value:new THREE.DataTexture(new Uint8Array(1),1,1,THREE.RedFormat)},
  ll:{value:new THREE.Vector2()},alt:{value:1},ratio:{value:1}
 };
 uniforms.earth.value.wrapS=THREE.RepeatWrapping;
 uniforms.height.value.needsUpdate=true;
 function init(invalidate,visit){
  updateView=invalidate;focus=visit;
  host=$('threeLayer');host.append(labels);
  earth=new THREE.Scene();eye=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms,
   depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 p;
    void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,
   fragmentShader:`varying vec2 p;
    uniform sampler2D earth,height;
    uniform vec2 ll;
    uniform float alt,ratio;
    void main(){
     vec2 q=p*vec2(ratio,1.)*.5;
     float r2=dot(q,q),h=1.+alt;
     float det=1.-r2*alt*(2.+alt);
     vec3 sky=mix(vec3(.125,.054,.29),vec3(.195,.32,.61),.65-.35*p.y);
     if(det<=0.){
      gl_FragColor=vec4(sky+vec3(.15,.55,.72)*exp(12.*det),1.);return;
     }
     float t=alt*(2.+alt)/(h+sqrt(det));
     vec3 n=normalize(vec3(t*q,h-t));
     float c=cos(ll.y),s=sin(ll.y);
     float lon=ll.x+atan(n.x,c*n.z-s*n.y);
     float lat=asin(clamp(c*n.y+s*n.z,-1.,1.));
     vec2 uv=vec2(fract(.5+lon/6.2831853),.5+lat/3.14159265);
     vec3 base=texture2D(earth,uv).rgb;
     float z=texture2D(height,uv).r;
     float slope=z-texture2D(height,uv+vec2(-.000694,.001388)).r;
     float dry=(1.-smoothstep(.08,.27,abs(abs(lat)-.42)))*smoothstep(.01,.14,z);
     vec3 soil=mix(base,vec3(.86,.76,.53),.53*dry);
     soil=mix(soil,vec3(.42,.55,.38),smoothstep(.16,.54,z));
     soil=mix(soil,vec3(.93,.95,.97),max(smoothstep(.57,.84,z),smoothstep(1.05,1.35,abs(lat))));
     vec3 color=mix(base,soil+clamp(slope*1.6,-.19,.18),smoothstep(-.05,.08,base.g-base.b));
     float rim=1.-sqrt(det/(1.+r2));
     color*=.89+.15*max(0.,dot(n,normalize(vec3(-.46,.63,1.))));
     gl_FragColor=vec4(mix(color,vec3(.63,.91,1.),rim*rim*.83),1.);
    }`}));
  mesh.frustumCulled=false;earth.add(mesh);
  fetch('releases/9.36.1/world-height.bin').then(r=>r.arrayBuffer()).then(buf=>{
   if(buf.byteLength!==1440*720)return;
   const t=new THREE.DataTexture(new Uint8Array(buf),1440,720,THREE.RedFormat);
   t.flipY=true;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;
   uniforms.height.value.dispose();uniforms.height.value=t;updateView();
  }).catch(()=>{});
 }
 function cities(view){
  const {lat,lng,h}=view,aspect=uniforms.ratio.value;
  const dy=Math.max(.052,Math.min(180,h*65*Math.max(1,aspect))),dx=Math.max(.07,Math.min(179.99,dy/Math.max(.02,Math.cos(lat*rad))));
  if(!atlas||Math.abs(lat-atlas.lat)>dy*.28||Math.abs(wrap(lng-atlas.lng))>dx*.28||h/atlas.h<.58||h/atlas.h>1.3){
   atlas={lat,lng,h};
   const w=Math.min(179.999,dx*1.6);
   source=h>.13?WorldAtlas.overview.filter(c=>Math.abs(c.lat-lat)<dy*1.6&&Math.abs(wrap(c.lng-lng))<=w).slice(0,380):
    WorldAtlas.visible({getSouth:()=>lat-dy*1.6,getNorth:()=>lat+dy*1.6,getWest:()=>lng-w,getEast:()=>lng+w}).filter(c=>c.geoVerified!==false).slice(0,380);
  }
  if(h<.13){
   const key=Math.floor(lat*2)+':'+Math.floor(lng*2);
   if(loading!==key){
    loading=key;clearTimeout(regionTicket);
    regionTicket=setTimeout(()=>{
     WorldAtlas.loadRegion({lat,lng,countryCode:source[0]?.countryCode},true).then(()=>{atlas=null;updateView();}).catch(()=>{loading='';});
    },180);
   }
  }
  return source;
 }
 function draw(view,r){
  const {lat,lng,h}=view;
  labels.hidden=false;
  const w=r.domElement.clientWidth||innerWidth,b=r.domElement.clientHeight||innerHeight;
  uniforms.ratio.value=w/b;uniforms.alt.value=h;uniforms.ll.value.set(lng*rad,lat*rad);
  const visible=cities(view);
  const hits=h<.0048&&window.WorldStream?.enabled?WorldRegion.draw(view,r,visible,updateView):null;
  if(!hits)r.render(earth,eye);
  const c=Math.cos(lat*rad),s=Math.sin(lat*rad),placed=[];
  for(const city of visible){
   const a=city.lat*rad,d=wrap(city.lng-lng)*rad,ca=Math.cos(a),sa=Math.sin(a);
   const v=ca*Math.cos(d),z=c*v+s*sa;
   if(z*(1+h)<=1)continue;
   const point=hits?.get(city.id);
   if(hits&&!point)continue;
   const scale=b/(1+h-z),x=point?.x??(w*.5+ca*Math.sin(d)*scale),y=point?point.y-37:(b*.5-(c*sa-s*v)*scale);
   if(x<22||x>w-22||y<80||y>b-106||(y>b*.48&&y<b*.69&&x>w-92))continue;
   const name=GameI18n.city(city),radius=Math.min(82,15+name.length*3.8);
   if(placed.some(p=>Math.abs(p.y-y)<50&&Math.abs(p.x-x)<p.radius+radius+7))continue;
   const i=placed.length;
   let node=buttons[i];
   if(!node){
    node=document.createElement('button');node.type='button';node.dir='auto';node.dataset.i18nSkip='';
    node.onclick=()=>focus(node.dataset.city);
    labels.append(node);buttons.push(node);
   }
   if(node.textContent!==name)node.textContent=name;
   if(node.dataset.city!==city.id)node.dataset.city=city.id;
   if(node.hidden)node.hidden=false;
   node.style.transform='translate('+Math.round(Math.max(radius,Math.min(w-radius,x)))+'px,'+Math.round(y)+'px) translate(-50%,-50%)';
   placed.push({city,x:Math.max(radius,Math.min(w-radius,x)),y,radius});
   if(placed.length>=Math.min(26,Math.ceil(w*b/36000)))break;
  }
  for(let i=placed.length;i<buttons.length;i++)if(!buttons[i].hidden)buttons[i].hidden=true;
  return placed;
 }
 window.WorldSurface={init,draw,wrap,hide(){labels.hidden=true},refresh(){atlas=null;}};
})();
