// Small loops around actual occupied blocks. One batch only at street range.
(()=>{
 'use strict';
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 const leftHand=new Set(['GB','IE','JP','AU','NZ','ZA','IN','SG','ID','MY','TH','KE']);
 function carBody(T,code){
  const cab=code==='GB',compact=['JP','IT','FR','GR'].includes(code);
  const height=cab?1.83:compact?1.41:1.55,roof=cab?3.12:compact?2.16:2.52;
  const pos=[],norm=[],colors=[],signals=[],idx=[],paint=new T.Color(),cube=new T.BoxGeometry();
  // Keep the outside faces only. Trim and lights use one quad each.
  function box(x,y,z,w,h,d,c,faces='012345',glow=0){
   const start=pos.length/3,vertex=cube.attributes.position,normal=cube.attributes.normal;
   paint.setHex(c);
   for(let k=0;k<faces.length;k++){
    const face=Number(faces[k]),offset=start+4*k;
    for(let i=0;i<4;i++){
     const j=face*4+i;
     pos.push(x+vertex.getX(j)*w,y+vertex.getY(j)*h,z+vertex.getZ(j)*d);
     norm.push(normal.getX(j),normal.getY(j),normal.getZ(j));
     colors.push(paint.r,paint.g,paint.b);
     signals.push(glow);
    }
    idx.push(offset,offset+2,offset+1,offset+2,offset+3,offset+1);
   }
  }
  box(0,.42,0,1.8,.34,4.12,0x29354a,'01345');
  box(0,.77,0,1.86,.55,4.06,0xffffff,'01245');
  box(0,(height+1)*.5,-.19,1.66,height-1,roof,0x496b8c,'0145');
  box(0,height,-.19,1.71,.12,roof+.05,0xfffcf4,'01245');
  box(0,.73,2.04,.63,.24,0,0x222940,'4');
  box(0,.72,-2.04,.54,.19,0,0xfff0cc,'5');
  if(cab||code==='US')box(0,height+.15,.28,.7,.2,.26,0xffc543,'01245',.65);
  for(const a of [-1,1]){
   const side=a===1?'0':'1';
   box(a*.836,(height+1)*.5,-.33,0,height-1,.12,0x17293b,side);
   box(a*.58,.81,2.041,.46,.24,0,0xfff6d2,'4',1);
   box(a*.65,.84,-2.041,.42,.27,0,0xfe3830,'5',-1);
   box(a*.878,.98,1.81,.12,.08,.42,0xffefd7,side+'2',.65);
   box(a*.94,.98,-1.89,0,.12,.25,0xfe3830,side,-1);
   for(const z of [-1.34,1.34]){
    box(a*.89,.33,z,.18,.65,.68,0x1b1b2b,side+'245');
    box(a*.984,.33,z,0,.29,.29,0xb7c7d7,side);
   }
  }
  cube.dispose();
  const g=new T.BufferGeometry();
  for(const [key,data] of [['position',pos],['normal',norm],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  g.setAttribute('signal',new T.Float32BufferAttribute(signals,1));
  g.setIndex(idx);return g;
 }
 function prepare(T,root,cells,code){
  const loops=new Map(),left=leftHand.has(code);
  for(const [x,z] of cells){
   // Nonadjacent routes keep cars on separate junctions and sidewalks free.
   if((x&1)||(z&1))continue;
   loops.set(x*65536+z,{x:x*BLOCK_X,z:z*BLOCK_Z,phase:Math.abs(41*x+71*z+17)%125,paint:Math.abs(7*x+z+3)%6});
  }
  if(!loops.size)return;
  const mesh=new T.InstancedMesh(carBody(T,code),new T.MeshLambertMaterial({vertexColors:true}),9);
  // The bulbs emit colour in the existing traffic pass without dynamic
  // lights, transparency, reflection targets or additional draw calls.
  const lamps={value:0};
  mesh.material.onBeforeCompile=shader=>{
   shader.uniforms.streetLamps=lamps;
   shader.vertexShader='attribute float signal; varying float bulb;\n'+shader.vertexShader.replace(
    '#include <color_vertex>','#include <color_vertex>\n bulb=signal;');
   shader.fragmentShader='uniform float streetLamps; varying float bulb;\n'+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
     totalEmissiveRadiance+=streetLamps*(max(bulb,0.)*vec3(2.6,2.14,1.42)+max(-bulb,0.)*vec3(3.35,.032,.009));`);
  };
  mesh.name='neighborhood-cars';mesh.frustumCulled=false;mesh.visible=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.raycast=()=>{};
  const taxi={GB:0x424357,US:0xffbb15,BR:0xffcf28,AR:0xffd848,MA:0xf85b42,JP:0x4ab589,FR:0x528bb2,IT:0xfff9f0,AE:0xf4dda3,AU:0xffe681}[code];
  const palette=[taxi||0xff8375,0xaed1ff,taxi||0xffde74,0xfff7f0,0x67d2af,0xe7beff].map(c=>new T.Color(c));
  const transform=new T.Object3D();
  const halfX=BLOCK_X*.5-1.72,halfZ=BLOCK_Z*.5-1.72,R=4.4;
  const lengths=[(halfX-R)*2,(halfZ-R)*2];
  const arc=Math.PI*R/2,total=2*(lengths[0]+lengths[1])+4*arc;
  const turns=[[halfX-R,-halfZ+R],[halfX-R,halfZ-R],[-halfX+R,halfZ-R],[-halfX+R,-halfZ+R]];
  const dir=[[1,0],[0,1],[-1,0],[0,-1]];
  function position(loop,time){
   // Smooth periodic acceleration and gradual cornering. Direction follows
   // the local driving side, using the inside lane in both directions.
   const phase=time+loop.phase;
   let s=(phase*6.4+3.1*Math.sin(.53*phase))%total;
   if(left)s=total-s;
   for(let j=0;j<4;j++){
    const [cx,cz]=turns[j],len=lengths[j%2];
    if(s<=len+arc||j===3){
     const theta=j*Math.PI/2+Math.max(0,s-len)/R;
     const back=Math.min(0,s-len);
     transform.position.set(loop.x+cx+R*Math.sin(theta)+dir[j][0]*back,CITY_STREET_TOP+.01,
      loop.z+cz-R*Math.cos(theta)+dir[j][1]*back);
     transform.rotation.y=Math.PI/2-theta+(left?Math.PI:0);
     transform.updateMatrix();return;
    }
    s-=len+arc;
   }
  }
  let elapsed=0,previous=0;
  const paints=new Int8Array(9).fill(-1);
  root.streetTraffic=now=>{
   if(distance>215||!v4.motion||still.matches){mesh.visible=false;previous=0;return}
   const light=window.CityLight?.weights.value;
   lamps.value=light?Math.min(1.35,light.y*1.14+.58*light.x+weather.precipitation*.9+weather.dark*.44+fog*.8):0;
   if(previous)elapsed+=Math.min(.075,(now-previous)*.001);
   previous=now;
   const x=Math.round(target.x/(2*BLOCK_X))*2,z=Math.round(target.z/(2*BLOCK_Z))*2;
   let count=0,changed=false;
   for(let i=x-2;i<=x+2;i+=2)for(let k=z-2;k<=z+2;k+=2){
    const loop=loops.get(i*65536+k);if(!loop)continue;
    position(loop,elapsed);
    if(transform.position.distanceToSquared(camera.position)>280*280)continue;
    mesh.setMatrixAt(count,transform.matrix);
    if(paints[count]!==loop.paint){
     paints[count]=loop.paint;changed=true;mesh.setColorAt(count,palette[loop.paint]);
    }
    count++;
   }
   mesh.count=count;mesh.visible=count>0;
   if(count)mesh.instanceMatrix.needsUpdate=true;
   if(changed)mesh.instanceColor.needsUpdate=true;
  };
  root.add(mesh);
 }
 // A preference for this browser. Automatic follows the city on each visit.
 const modes=['auto','clear','cloudy','rain','snow','storm','fog'];
 const icons={auto:'🔄',clear:'🌤️',cloudy:'☁️',rain:'🌧️',snow:'❄️',storm:'⛈️',fog:'🌫️'};
 // Keep the native menu legible with emoji and draw the current conditions in the city sheet.
 const cloud='<path fill="#d4edff" d="M7 18a5 5 0 0 1-.4-10A7.6 7.6 0 0 1 21 9a4.5 4.5 0 0 1 0 9Z"/><path d="M10 9a4.3 4.3 0 0 1 4-3" stroke="#fff" stroke-width="2.4"/>';
 const glyphs={
  moon:'<path fill="#ffc92d" d="M22 18A11 11 0 0 1 11 4a11 11 0 1 0 11 14Z"/><path d="M20 3v8m-4-4h8m0 5v4m-2-2h4" stroke="#7433c7" stroke-width="2.1"/>',
  storm:cloud+'<path fill="#ffc114" d="m14 11-6 10h5l-1 6 8-11h-5l2-5Z"/>',
  fog:'<path stroke="#607992" stroke-width="2.6" d="M3 6h12m4 0h5M6 11h20M2 16h6m4 0h10M5 21h19"/>',
  clear:'<g stroke="#d56d04" fill="#ffcd26"><circle cx="11" cy="11" r="6.1"/><path d="M11 1v2m-7 1 1.4 1.4M1 11h2m1 7 1.4-1.4M18 4l-1.4 1.4M11 19v2m8-10h2"/></g><g transform="translate(6 9) scale(.8)" stroke-width="2">'+cloud+'</g>',
  cloudy:'<path fill="#adbefa" d="M5 14a5 5 0 0 1 3-9 5 5 0 0 1 9 2l2 7Z"/><g transform="translate(1 6) scale(.96)">'+cloud+'</g>',
  rain:cloud+'<path stroke="#1660cb" stroke-width="2.5" d="m8 21-1 2.5m7-1-1 3m7-4.5-1 2.5"/>',
  snow:'<g stroke="#2550af" stroke-width="2"><path d="M14 2v24M4 8l20 12M4 20 24 8M11 4l3 3 3-3M11 24l3-3 3 3M4 12l4-1-1-4M21 21l-1-4 4-1M4 16l4 1-1 4M21 7l-1 4 4 1"/><circle cx="14" cy="14" r="3" fill="#91ebff"/></g>'
 };
 const labels={
  it:['Meteo','Automatico','Sereno','Nuvoloso','Pioggia','Neve','Temporale','Nebbia'],
  en:['Weather','Automatic','Clear','Cloudy','Rain','Snow','Thunderstorm','Fog'],
  es:['Clima','Automático','Despejado','Nublado','Lluvia','Nieve','Tormenta','Niebla'],
  fr:['Météo','Automatique','Ciel dégagé','Nuageux','Pluie','Neige','Orage','Brouillard'],
  de:['Wetter','Automatisch','Klar','Bewölkt','Regen','Schnee','Gewitter','Nebel'],
  pt:['Clima','Automático','Céu limpo','Nublado','Chuva','Neve','Trovoada','Nevoeiro'],
  ar:['الطقس','تلقائي','صافٍ','غائم','مطر','ثلج','عاصفة رعدية','ضباب'],
  id:['Cuaca','Otomatis','Cerah','Berawan','Hujan','Salju','Badai petir','Kabut'],
  ja:['天気','自動','晴れ','曇り','雨','雪','雷雨','霧'],
  zh:['天气','自动','晴天','多云','下雨','下雪','雷雨','雾']
 };
 const simulated={it:'simulato',en:'simulated',es:'simulado',fr:'simulé',pt:'simulado',de:'simuliert',ar:'محاكاة',ja:'シミュレーション',zh:'模拟',id:'simulasi'};
 let mode='auto',forecast='clear',source='',refreshPicker,live;
 let notify;
 const iconsSvg=key=>'<svg aria-hidden="true" viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="#492287" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+glyphs[key]+'</svg>';
 function currentConditions(){
  const auto=mode==='auto';
  return {auto,condition:auto?forecast:mode,entry:auto&&live?.hour===Math.floor(Date.now()/hourMs)?live:null,
   simulated:!auto||source==='fallback',loading:auto&&source==='loading'};
 }
 try{const saved=localStorage.getItem('mc.weather');if(modes.includes(saved))mode=saved}catch{}
 function mountWeather({icon,caption,value,select}){
  let words,fallbackText;
  select.onchange=()=>{
   mode=select.value;
   try{localStorage.setItem('mc.weather',mode)}catch{}
   syncWeather?.();
   refreshPicker();
  };
  refreshPicker=()=>{
   select.setAttribute('aria-label',words[0]);
   const current=words[modes.indexOf(forecast)+1];
   const degrees=Number.isFinite(live?.temperature)?' · '+Math.round(live.temperature)+'\u00a0°C':'';
   const detail=source==='live'?current+degrees:source==='fallback'?current+' · '+fallbackText:'…';
   select.replaceChildren(...modes.map((key,i)=>new Option(icons[key]+' '+words[i+1]+(i===0&&mode==='auto'?' ('+detail+')':''),key)));
   select.value=mode;
   caption.textContent=words[0];
   caption.parentNode.parentNode.classList.toggle('mc-auto',mode==='auto');
   value.textContent=mode==='auto'?detail:words[modes.indexOf(mode)+1];
   const key=mode==='auto'?forecast:mode;
   icon.innerHTML=iconsSvg(key==='clear'&&CityLight.sunPath?.value.y<-.025?'moon':key);
   icon.dataset.sky=key;
   notify?.();
  };
  return lang=>{words=labels[lang]||labels.it;fallbackText=simulated[lang]||simulated.it;refreshPicker()};
 }

 // Only rounded city coordinates leave the browser. No device location,
 // accounts or cookies. Hold at most one hour of reports in this tab.
 const hourly=new Map(),hourMs=3600000;
 const endpoint='https://hqcsecqbwaxwmaleapse.supabase.co/functions/v1/city-weather?';
 const weatherKey='sb_publishable_mO8srQB6CO1U8XQkBqK75Q_psYUHrvI';
 let syncWeather,request,queued;
 function cancelRequest(){
  clearTimeout(queued);
  request?.abort();request=null;
 }
 async function report(point,receive){
  const controller=request=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  let entry=null;
  try{
   const response=await fetch(endpoint+point,{
    headers:{apikey:weatherKey},signal:controller.signal,credentials:'omit',
    referrerPolicy:'no-referrer',cache:'no-store',priority:'low'
   });
   if(response.ok){
    const data=await response.json();
    if(data?.hour===Math.floor(Date.now()/hourMs)&&modes.indexOf(data.condition)>0){
     const effect=data.phenomenon;
     entry={hour:data.hour,condition:effect==='storm'||effect==='fog'?effect:data.condition};
     if(Number.isFinite(data.updated)&&data.updated>0&&data.updated<=Date.now()+60000)entry.updated=data.updated;
     for(const field of ['temperature','wind','direction','precipitation','humidity']){
      if(Number.isFinite(data[field]))entry[field]=data[field];
     }
    }
   }
  }catch{}finally{clearTimeout(timer)}
  if(request!==controller)return;
  request=null;
  if(entry){
   if(hourly.size>=24)hourly.delete(hourly.keys().next().value);
   hourly.set(point,entry);
  }
  receive(entry);
 }
 window.addEventListener('online',()=>{if(mode==='auto'&&source==='fallback')syncWeather?.()});

 // Shared across all materials. RGB is reflected light, W is snow depth.
 // Water is independent so thawing snow can leave a wet road.
 // Compute the local season once at build time. Keep palms green near the equator.
 function foliage(city){
  const month=(new Date().getUTCMonth()+(city.lat<0?6:0))%12;
  const strength=Math.min(1,Math.max(0,(Math.abs(city.lat)-22)/19));
  const spring=month>=2&&month<=4,winter=month===11||month<2;
  const autumn=month>=8&&month<=10;
  return {spring,tint(color,seed,deciduous){
   const f=strength*(.5+.5*seed)*(deciduous?1:.53);
   if(autumn){color.r*=1+f*2.7;color.g*=1-f*.41;color.b*=1-f*.49}
   else if(winter){color.r*=1+.30*f;color.g*=1-.32*f;color.b*=1+.23*f}
   else if(spring){color.r*=1+.13*f;color.g*=1+.22*f}
  }};
 }
 const climate={value:{x:0,y:0,z:0,w:0}},wetness={value:0},cloudShadow={value:{x:0,y:0,z:0}};
 const ripple={value:{x:0,y:0}};
 let surfaceCity,shade=0,fog=0,flash=0,mist=0;
 const wind={x:0,z:0};
 // Uniforms and scalar state are shared by all vehicles, windows and jets.
 const air={value:{x:0,y:0}},weather={storm:0,precipitation:0,dark:0};
 const sparkle={value:{x:0,y:0}};
 function surface(shader,kind){
  if(shader.uniforms.mcClimate)return;
  shader.uniforms.mcClimate=climate;
  shader.uniforms.mcWet=wetness;
  shader.uniforms.mcCloudShadow=cloudShadow;
  const header='uniform vec4 mcClimate;uniform float mcWet;uniform vec3 mcCloudShadow;\n';
  if(kind==='grove'){
   // The distant forest is a pair of cutout layers without lit normals.
   shader.fragmentShader=header+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    if(mcWet>0.)diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.65,.76),mcWet);
    if(mcClimate.w>0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.82,.94),mcClimate.w*(.48+.38*vMapUv.y));
   `);
   return;
  }
  const road=kind==='road',terrain=kind==='terrain',house=kind==='house',tree=kind==='tree';
  // Reuse material grain already sampled for paving, tiles and soil.
  const texture=road?'.42*surfaceTone*broadDetail':terrain?'terrainGrain+1.6*(diffuseColor.g-.51)':house?'relief':'0.';
  const deposit=road?'.42+.2*mcGrainValue+.39*bank-.30*tracks':tree?'.73*mcSlope+.18':
   house?'(.72+.26*mcTop)*mcAccess':terrain?'.9+.09*mcGrainValue':'.86';
  const mask=house?'*(1.-step(.5,mcWindow.x))':'';
  const pooling=road?'.55+.44*mcGrainValue+.18*bank+.12*tracks':tree?'.08':terrain?'.12':house?'.42*mcAccess':'.56';
  // Soft ground and tiles collect snow before traffic lanes. Reverse the
  // same mask during a thaw so the last patches stay by the kerbs.
  const settle=road?'-.96+1.6*bank-.89*tracks+mcGrainValue':terrain?'.56+2.8*mcGrainValue':
   house?'1.25+4.*mcGrainValue-1.6*(1.-mcTop)':tree?'.45+mcSlope': '-.18';
  // Signed lane position from the unit road box. Junctions and external
  // ribbons have no artificial tyre marks, and subpixel tracks fade away.
  if(road){
   shader.uniforms.mcRipple=ripple;
   shader.fragmentShader='uniform vec2 mcRipple;\n'+shader.fragmentShader;
   const across='varying float mcAcross;\n';
   shader.vertexShader=across+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    mcAcross=2.;
    #ifdef USE_INSTANCING
     if(instanceMatrix[0].x>1.8*instanceMatrix[2].z)mcAcross=position.z;
     if(instanceMatrix[2].z>1.8*instanceMatrix[0].x)mcAcross=position.x;
    #endif`);
   shader.fragmentShader=across+shader.fragmentShader;
  }
  shader.fragmentShader=header+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   float mcFilmLight=0.;
   if(mcCloudShadow.y>0.){
    vec2 p=cameraPosition.xz-(vViewPosition*mat3(viewMatrix)).xz;
    vec2 band=fract(p*vec2(.0021,.0033)+p.yx*vec2(.0013,-.0017)+mcCloudShadow.xz)-.5;
    diffuseColor.rgb*=1.-mcCloudShadow.y*(1.-smoothstep(.017,.168,dot(band,band)));
   }
   ${road?`
    float lane=abs(mcAcross);
    float bank=smoothstep(.35,.5,lane)*(1.-step(.6,lane))*broadDetail;
    diffuseColor.rgb*=1.-.24*bank;`:''}
   if(mcClimate.w>0.||mcWet>0.){
    // View-space normal projected onto world up. Includes instancing and roof pitch.
    float mcSlope=dot(normal,viewMatrix[1].xyz);
    float mcTop=smoothstep(${tree?'-.08,.68':'.22,.84'},mcSlope)${mask};
    float mcGrainValue=${texture};
    ${road?`
     float tracks=(1.-smoothstep(.014,.059,abs(abs(lane-.24)-.076)))*(1.-smoothstep(.2,1.3,streetPixel));`:''}
    float snow=mcClimate.w;
    if(snow>0.&&snow<1.)snow=clamp(snow+snow*(1.-snow)*(${settle}),0.,1.);
    if(mcWet>0.){
     float damp=mcWet*mcTop*(1.-snow);
     float mcWater=damp*(${pooling});
     diffuseColor.rgb*=1.-damp*${road?'.62':'.43'};
     float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
     mcFilmLight=mcWater*(.05+.77*grazing*grazing*grazing);
     ${road?`
     // Shallow hollows between tyre tracks. Fade the small rings before they alias.
     if(damp>.04&&streetPixel<.95){
      // Interpolate four heights across the asphalt. Unlike a tiled disk,
      // a hollow can branch, cross a tile boundary and shrink as the street dries.
      vec2 q=citySurface*vec2(.36,.43)+citySurface.yx*vec2(.12,-.17)+surfaceTone*.32;
      vec2 f=fract(q);f=f*f*(3.-2.*f);
      vec4 h=fract(dot(floor(q),vec2(.163,.237))+vec4(0.,.163,.237,.4));
      h=fract(h*(h+17.27)*9.13);
      vec2 rows=mix(h.xz,h.yw,f.x);
      float depth=mix(rows.x,rows.y,f.y)+.38*mcGrainValue+.16*bank-.13*tracks;
      float pool=smoothstep(.78,.93,depth+.19*mcWet);
      pool*=damp*(1.-smoothstep(.26,.95,streetPixel));
      mcFilmLight+=pool*(.16+.42*grazing);
      // Existing lamp colour in wet hollows, without sampling a second camera.
      if(mcClimate.x<.34){
       float glint=smoothstep(.35,.91,abs(surfaceTone))*pool*clamp((.34-mcClimate.x)*3.,0.,1.);
       diffuseColor.rgb+=glint*vec3(.38,.17,.052);
       mcFilmLight+=glint*.29;
      }
      mcWater=mix(mcWater,.92,pool);
      if(mcRipple.y>.0&&streetPixel<.21){
       vec2 grid=citySurface*.62;
       float seed=fract(dot(floor(grid),vec2(.6781,.3174)));
       float age=fract(mcRipple.x+seed*3.86);
       vec2 p=fract(grid)-.5-.39*(fract(seed*vec2(4.,13.))-.5);
       float ring=abs(dot(p,p)-age*.076);
       float hit=(1.-smoothstep(.002,.008+streetPixel*.11,ring))*(1.-age);
       mcFilmLight+=hit*mcRipple.y*(.24+.52*pool)*(1.-smoothstep(.07,.21,streetPixel));
      }
     }`:''}
     #ifdef STANDARD
      roughnessFactor=mix(roughnessFactor,.55,mcWater);
     #endif
    }
    if(snow>0.){
     vec3 snowColor=vec3(.745,.848,.965)*(1.+.26*clamp(mcGrainValue,-.5,.5));
     diffuseColor.rgb=mix(diffuseColor.rgb,snowColor,snow*mcTop*(${deposit}));
    }
   }
   #include <emissivemap_fragment>`).replace('#include <output_fragment>',`
   outgoingLight+=mcClimate.rgb*mcFilmLight;
   #include <output_fragment>`);
 }

 // Seconds for a full transition. Short showers leave less water to dry.
 const snowIn=12,thaw=16,rainIn=5,dryOut=9;
 // One recycled volume in front of the camera, in both town and open terrain.
 // Positions wrap along world axes, so turning the camera never turns the rain.
 function atmosphere(T,root,city,sky){
  if(!sky)return;
  let zone;
  try{zone=WorldBiomes.point(city.lat,city.lng)}catch{}
  const flat=zone?.desert||['AE','QA','EG','SA'].includes(city.countryCode);
  const frost=zone?.climate>=25||Math.abs(city.lat)>56;
  const moist=zone?.climate<=3||['GB','IE','NL'].includes(city.countryCode);
  const trees=(city.countryCode==='JP'||city.countryCode==='KR')&&foliage(city).spring;
  const haze=sky.material.uniforms.mcWeather;
  const fx=sky.material.uniforms.mcSkyFx?.value||new T.Vector4();
  fx.set(0,0,0,0);
  mist=fog=flash=wind.x=wind.z=cloudShadow.value.x=cloudShadow.value.z=0;
  air.value.x=air.value.y=sparkle.value.x=sparkle.value.y=0;
  weather.storm=weather.precipitation=weather.dark=0;
  const key=city.id??(city.lat+','+city.lng);
  if(surfaceCity!==key){
   surfaceCity=key;climate.value.w=0;wetness.value=0;shade=0;
  }
  const point='lat='+Number(city.lat).toFixed(2)+'&lon='+Number(city.lng).toFixed(2);
  let nextForecast=Infinity,failures=0;
  function simulatedWeather(){
   const date=new Date(),month=date.getMonth(),ms=date.getTime();
   const winter=city.lat>=0?month===11||month<3:month>=5&&month<9;
   const weather=(Math.abs(Math.floor(city.lat*47+city.lng*9))+Math.floor(ms/3600000))%7;
   return frost&&winter?'snow':moist&&weather<3?'rain':moist?'cloudy':'clear';
  }
  function receive(entry){
   if(mode!=='auto'||syncWeather!==sync)return;
   live=entry;
   forecast=entry?entry.condition:simulatedWeather();
   source=entry?'live':'fallback';
   failures=entry?0:failures+1;
   const remaining=hourMs-Date.now()%hourMs;
   nextForecast=performance.now()+(entry?remaining:Math.min(remaining,failures===1?300000:900000));
   applied=null;refreshPicker?.();
  }
  function sync(){
   cancelRequest();
   nextForecast=Infinity;live=null;
   if(mode!=='auto')return;
   const saved=hourly.get(point);
   if(saved?.hour===Math.floor(Date.now()/hourMs)){receive(saved);return}
   source='loading';refreshPicker?.();
   // Wait for a visible frame and let the scene finish loading first.
   nextForecast=performance.now()+450;
  }
  function checkWeather(){
   if(mode!=='auto'||syncWeather!==sync)return;
   if(document.hidden||!document.body.classList.contains('city-view')||window.CityLoading?.isBusy?.()){
    nextForecast=performance.now()+500;return;
   }
   if(navigator.onLine===false){receive(null);return}
   report(point,receive);
  }
  const cover={clear:-.46,cloudy:.36,rain:.42,snow:.33,storm:.62,fog:.45};
  // Keep the same buffer and program when switching between presets.
  const points=new Float32Array(720*3);
  for(let i=0;i<points.length;i++)points[i]=Math.random();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  const shift=new T.Vector3(),delta=new T.Vector3();
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{
    seconds:{value:0},style:{value:0},amount:{value:0},night:{value:0},
    air:{value:new T.Vector2()},shift:{value:shift},span:{value:1},pixels:{value:1}
   },
   vertexShader:`
    uniform float seconds,style,night,span,pixels;
    uniform vec3 shift;
    uniform vec2 air;
    varying vec3 ink;
    varying vec2 axis;
    varying float alpha;
    void main(){
     bool rain=style==1.;
     bool snow=style==2.;
     float wave=sin(seconds*1.72+position.x*145.);
     float fall=rain?-.54:-.071-position.x*.039;
     if(style==0.)fall=mix(fall,.008,night);
     vec3 p=fract(position-shift+vec3(wave*(rain?.001:.022),fall*seconds,0.))-.5;
     vec4 mv=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     float depth=max(.01,-mv.z/span);
     float edge=max(max(abs(p.x),abs(p.y)),abs(p.z));
     alpha=(1.-smoothstep(.42,.5,edge))*smoothstep(.12,.29,depth);
     axis=vec2(0.,1.);
     float size=clamp(2.1/depth,1.8,5.6);
     if(rain){
      vec3 velocity=mat3(viewMatrix)*vec3(air.x,fall,air.y);
      vec2 projected=velocity.xy+mv.xy*velocity.z/max(.01,-mv.z);
      float speed=length(projected);
      if(speed>.001)axis=vec2(projected.x,-projected.y)/speed;
      size=clamp(12.*speed/depth,3.8,14.);
      ink=mix(vec3(.78,.89,1.),vec3(.65,.79,.98),night);
     }else if(snow){
      ink=vec3(.96,.98,1.);
      size*=.56+position.y*position.y*.94;
      alpha*=.63+.37*position.y;
     }else{
      ink=mix(vec3(1.,.75,.82),vec3(1.,.9,.45),night);
      alpha*=.76+.24*wave;
     }
     gl_PointSize=size*pixels;
    }`,
   fragmentShader:`
    uniform float amount,style;
    varying vec3 ink;
    varying vec2 axis;
    varying float alpha;
    void main(){
     vec2 q=gl_PointCoord-.5;
     if(style==1.)q=vec2(dot(q,vec2(axis.y,-axis.x))*5.,dot(q,axis));
     float a=1.-smoothstep(.035,.25,dot(q,q));
     gl_FragColor=vec4(ink,alpha*amount*a);
    }`
  });
  const drift=new T.Points(geo,mat);
  drift.name='city-weather';drift.frustumCulled=false;drift.visible=false;
  drift.raycast=()=>{};root.add(drift);
  const u=mat.uniforms;
  let pendingStyle=0,opacity=1;
  let elapsed=0,prev=0,applied,rain,snow,changing,started;
  let startSnow,startWet,startShade,startCover,endShade,endCover;
  let humidity=0,humidHaze=0,stormFrom=0,rainFrom=0;
  let storm,foggy,startFog,gustX,gustZ,rate,nextFlash=Infinity,bolt=-Infinity;
  let rainbow=-Infinity,lastBow=-Infinity,quality=1,sampleMs=0,budget=0;
  function configure(){
   if(mode==='auto'&&source==='loading'&&applied){
    // Keep the manual scene until the report arrives, even during a thaw.
    applied=mode;return;
   }
   applied=mode;
   const chosen=mode==='auto'?forecast:mode;
   if(rain&&chosen==='clear'&&elapsed-lastBow>90&&CityLight.weights.value.y<.16){
    rainbow=lastBow=elapsed;
   }
   if(chosen!=='clear')rainbow=-Infinity;
   stormFrom=weather.storm;rainFrom=weather.precipitation;
   const wasStorm=storm;
   storm=chosen==='storm';foggy=chosen==='fog';startFog=fog;
   if(storm&&!wasStorm)nextFlash=elapsed+3.5;
   if(!storm)bolt=-Infinity;
   rain=chosen==='rain'||storm;snow=chosen==='snow';
   // MET wind bearings point to the source. World north is negative Z.
   const data=mode==='auto'?live:null;
   const strength=Number.isFinite(data?.wind)?Math.min(1.9,.12+data.wind*.14):storm?1.8:rain?1.05:snow?.67:foggy?.18:.48;
   // Weak valley mist only on calm, humid mornings. Explicit fog stays independent.
   humidity=data&&!rain&&!snow&&!foggy?Math.max(0,Math.min(1,((data.humidity||0)-84)/14))*
    Math.max(0,1-(data.wind??5)/5):0;
   humidHaze=data?Math.max(0,Math.min(.18,((data.humidity||0)-68)*.006)):0;
   const bearing=(data?.direction??245)*Math.PI/180;
   gustX=-Math.sin(bearing)*strength;gustZ=Math.cos(bearing)*strength;
   rate=Number.isFinite(data?.precipitation)?Math.min(1,.43+.37*Math.sqrt(Math.max(0,data.precipitation))):storm?1:.86;
   startSnow=climate.value.w;startWet=wetness.value;
   startShade=shade;startCover=haze.value.y;
   const fallback=mode==='auto'&&source==='fallback';
   endShade=storm?.72:foggy?.56:rain?.48:snow?.2:chosen==='cloudy'&&!fallback?.36:0;
   endCover=!fallback?cover[chosen]:flat?-.08:rain?.14:snow?.1:moist?.065:0;
   changing=true;started=null;
   pendingStyle=rain?1:snow?2:0;
   if(!prev)u.style.value=pendingStyle;
  }
  // Sample the current levels on every change, including a reversal halfway
  // through a thaw. The render clock drives the whole city at any frame rate.
  function transition(now,instant){
   if(started===null)started=now;
   const seconds=instant?Infinity:Math.max(0,now-started)*.001;
   const t=Math.min(1,seconds/1.5),blend=t*t*(3-2*t);
   fog=startFog+((foggy?1:0)-startFog)*blend;
   weather.storm=stormFrom+((storm?1:0)-stormFrom)*blend;
   weather.precipitation=rainFrom+((rain||snow?1:0)-rainFrom)*blend;
   shade=startShade+(endShade-startShade)*blend;
   weather.dark=Math.min(1,Math.max(0,(shade-.44)*3.58));
   haze.value.y=startCover+(endCover-startCover)*blend;
   const depth=snow?Math.min(1,startSnow+seconds/snowIn):Math.max(0,startSnow-seconds/thaw);
   climate.value.w=depth;
   if(rain)wetness.value=Math.min(1,startWet+seconds/rainIn);
   else if(snow)wetness.value=Math.max(0,startWet-seconds/snowIn);
   else{
    const meltWater=(1-startWet)*.65*(startSnow-depth);
    const drying=Math.max(0,seconds-startSnow*thaw);
    wetness.value=Math.max(0,startWet+meltWater-drying/dryOut);
   }
   changing=t<1||depth!==(snow?1:0)||wetness.value!==(rain?1:0);
  }
  syncWeather=sync;
  forecast='clear';
  sync();
  refreshPicker?.();
  geo.addEventListener('dispose',()=>{
   if(syncWeather===sync){cancelRequest();syncWeather=null}
  });
  configure();
  root.weather=(now,interval=1000/60)=>{
   // Start networking after the frame, never inside a slow WebGL draw.
   if(now>=nextForecast){
    nextForecast=Infinity;
    queued=setTimeout(checkWeather,0);
   }
   if(applied!==mode)configure();
   const instant=!v4.motion||still.matches;
   if(changing)transition(now,instant);
   const limited=root.panorama?.limited;
   const dt=prev?Math.max(0,now-prev):0;
   const step=instant?0:Math.min(.1,dt*.001);
   elapsed+=step;
   // Ignore intentionally spaced idle frames and time in background tabs.
   if(interval<=34&&dt>0&&dt<250){
    sampleMs+=dt;budget+=interval;
    if(sampleMs>1500){
     if(sampleMs>budget*1.52)quality=Math.max(.5,quality-.125);
     else if(sampleMs<budget*1.16)quality=Math.min(1,quality+.0625);
     sampleMs=budget=0;
    }
   }else sampleMs=budget=0;
   // Short gusts, separated by calmer intervals, stay inside the flight envelopes.
   const surge=Math.max(0,Math.sin(.61*elapsed)+.35*Math.sin(1.97*elapsed)-.64);
   const gust=instant?.85:Math.min(1,.79+.09*Math.sin(.82*elapsed)+.32*surge);
   const wave=.5+.5*Math.sin(elapsed*.43+.76*Math.sin(.27*elapsed));
   const pull=instant||!prev?1:step*2.4;
   wind.x+=(gustX*gust-wind.x)*pull;wind.z+=(gustZ*gust-wind.z)*pull;
   const night=CityLight.weights.value.y;
   cloudShadow.value.x-=step*.021*wind.x;
   cloudShadow.value.z-=step*.021*wind.z;
   air.value.x=instant?0:wind.x;air.value.y=instant?0:wind.z;
   const targetMist=humidHaze+humidity*(CityLight.morningMist||0);
   mist+=(targetMist-mist)*(instant||!prev?1:step*.6);
   ripple.value.x=(elapsed*1.52)%1;
   sparkle.value.x=instant||limited||quality<.75?0:elapsed;
   ripple.value.y=!instant&&rain&&!limited&&quality>=.75?rate*(.47+.53*wave):0;
   cloudShadow.value.y=shade*(limited?.23:.39)*(1-night);
   // One gentle pulse, never a sequence of rapid flashes or a white overlay.
   if(!instant&&storm&&elapsed>=nextFlash){
    bolt=elapsed;nextFlash=elapsed+9+Math.random()*7;
    sparkle.value.y=Math.atan2(target.x-camera.position.x,target.z-camera.position.z)+(Math.random()-.5)*.24;
   }
   const age=elapsed-bolt,arc=elapsed-rainbow;
   flash=instant||age>1.1?0:Math.min(1,age*5)*(1-age/1.1);
   const bow=instant||arc>23?0:Math.min(1,arc*.36,(23-arc)*.18)*(1-night);
   fx.set(Math.max(fog,mist),flash,bow,shade);
   const density=rain?rate*(storm?.79+.21*wave:.42+.58*wave):snow?rate*(.78+.22*wave):1;
   const total=8*Math.round((rain?90:snow?60:18)*density*quality*(limited?.67:1));
   if(geo.drawRange.count!==total)geo.setDrawRange(0,total);
   if(wetness.value>0){
    const light=CityLight.weights.value,sky=climate.value;
    sky.x=.37+.54*light.x-.29*light.y;
    sky.y=.55-.27*light.x-.45*light.y;
    sky.z=.79-.38*light.x-.55*light.y;
   }
   if(instant){drift.visible=false;prev=0;opacity=1;u.style.value=pendingStyle;return}
   if(dt>900){u.style.value=pendingStyle;opacity=1}
   else if(u.style.value!==pendingStyle){
    opacity=Math.max(0,opacity-step*3.5);
    if(opacity===0)u.style.value=pendingStyle;
   }else opacity=Math.min(1,opacity+step*1.6);
   prev=now;haze.value.x-=step*.014*wind.x;
   if(sky.material.uniforms.mcCloudZ)sky.material.uniforms.mcCloudZ.value-=step*.014*wind.z;
   // Petals and fireflies stay close to the ground. Precipitation also covers panoramas.
   const eye=camera.position.distanceTo(target);
   const detail=Math.max(0,Math.min(1,(178-eye)/55));
   u.amount.value=opacity*(u.style.value===1?(storm?.69+.14*wave:.36+.31*wave):u.style.value===2?.86:foggy?0:detail*(trees?.77:Math.max(0,night-.5)*1.24));
   drift.visible=u.amount.value>0;
   if(!drift.visible)return;
   // Scale with the clipped orbit and near plane, keeping density stable at every zoom.
   const span=Math.max(14,Math.min(62,eye*.94),camera.near*5);
   delta.copy(drift.position);
   drift.position.copy(camera.position).lerp(target,span*.57/Math.max(.01,eye));
   drift.scale.setScalar(span);
   // Accumulate small deltas, avoiding jitter and texture-like sliding far from the origin.
   delta.sub(drift.position);
   shift.addScaledVector(delta,-1/span);
   const speed=rain?.104:.054;
   u.air.value.set(speed*wind.x,speed*wind.z);
   shift.x-=u.air.value.x*step;shift.z-=u.air.value.y*step;
   shift.set(shift.x%1,shift.y%1,shift.z%1);
   u.span.value=span;u.seconds.value=elapsed;u.night.value=night;
   u.pixels.value=Math.min(2,renderer.getPixelRatio());
  };
 }

 window.CityStreets={prepare,atmosphere,mountWeather,surface,foliage,
  currentConditions,iconsSvg,observeWeather(fn){notify=fn},
  weatherName(key,lang){return (labels[lang]||labels.it)[modes.indexOf(key)+1]},
  wind,weather,air,sparkle,get flash(){return flash},get fog(){return Math.max(fog,mist)},get shade(){return shade}
 };
})();
