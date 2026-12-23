// Small loops around actual occupied blocks. One batch only at street range.
(()=>{
 'use strict';
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 const leftHand=new Set(['GB','IE','JP','AU','NZ','ZA','IN','SG','ID','MY','TH','KE']);
 function carBody(T,code){
  const cab=code==='GB',compact=['JP','IT','FR','GR'].includes(code);
  const height=cab?1.83:compact?1.41:1.55,roof=cab?3.12:compact?2.16:2.52;
  const pos=[],norm=[],colors=[],idx=[],paint=new T.Color(),cube=new T.BoxGeometry();
  function box(x,y,z,w,h,d,c){
   const start=pos.length/3,vertex=cube.attributes.position,normal=cube.attributes.normal;
   paint.setHex(c);
   for(let j=0;j<vertex.count;j++){
    pos.push(x+vertex.getX(j)*w,y+vertex.getY(j)*h,z+vertex.getZ(j)*d);
    norm.push(normal.getX(j),normal.getY(j),normal.getZ(j));
    colors.push(paint.r,paint.g,paint.b);
   }
   for(const i of cube.index.array)idx.push(start+i);
  }
  box(0,.42,0,1.8,.34,4.12,0x29354a);
  box(0,.77,0,1.86,.55,4.06,0xffffff);
  box(0,(height+.94)*.5,-.19,1.66,height-1,roof,0x496b8c);
  box(0,height,-.19,1.71,.12,roof-.08,0xfffcf4);
  for(const a of [-1,1]){
   box(a*.843,(height+.94)*.5,-.33,.06,height-1,.12,0x17293b);
   box(a*.58,.8,2.04,.45,.22,.07,0xfff9c5);
   box(a*.65,.82,-2.04,.4,.22,.07,0xfe3830);
   for(const z of [-1.34,1.34])box(a*.89,.33,z,.18,.65,.68,0x1b1b2b);
  }
  cube.dispose();
  const g=new T.BufferGeometry();
  for(const [key,data] of [['position',pos],['normal',norm],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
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
    const [cx,cz]=turns[j],len=lengths[j];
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
  root.streetTraffic=now=>{
   if(distance>215||!v4.motion||still.matches){mesh.visible=false;previous=0;return}
   if(previous)elapsed+=Math.min(.075,(now-previous)*.001);
   previous=now;
   const x=Math.round(target.x/(2*BLOCK_X))*2,z=Math.round(target.z/(2*BLOCK_Z))*2;
   let count=0;
   for(let i=x-2;i<=x+2;i+=2)for(let k=z-2;k<=z+2;k+=2){
    const loop=loops.get(i*65536+k);if(!loop)continue;
    position(loop,elapsed);
    if(transform.position.distanceToSquared(camera.position)>280*280)continue;
    mesh.setMatrixAt(count,transform.matrix);mesh.setColorAt(count,palette[loop.paint]);count++;
   }
   mesh.count=count;mesh.visible=count>0;
   if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  };
  root.add(mesh);
 }
 // One local point batch, no network weather service, postprocessing or per-frame allocation.
 function atmosphere(T,root,city,sky){
  if(!sky||romanDistrictActive())return;
  let zone;
  try{zone=WorldBiomes.point(city.lat,city.lng)}catch{}
  const flat=zone?.desert||['AE','QA','EG','SA'].includes(city.countryCode);
  const frost=zone?.climate>=25||Math.abs(city.lat)>56;
  const moist=zone?.climate<=3||['GB','IE','NL'].includes(city.countryCode);
  const trees=city.countryCode==='JP'||city.countryCode==='KR';
  const date=new Date(),winter=(date.getMonth()<3||date.getMonth()===11)===(city.lat>=0);
  const haze=sky.material.uniforms.mcWeather;
  const weather=(Math.abs(Math.floor(city.lat*47+city.lng*9))+Math.floor(date.getTime()/3600000))%7;
  const rain=moist&&weather<3,snow=frost&&winter;
  haze.value.y=flat?-.08:rain?.14:moist?.065:snow?.1:0;
  const center=root.userData.plaza;
  if(!center)return;
  const points=new Float32Array(84*3);
  for(let i=0;i<points.length;i++)points[i]=Math.random();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{seconds:{value:0},style:{value:0},amount:{value:0},night:{value:0}},
   vertexShader:`
    uniform float seconds,style,night;
    varying vec3 ink;
    varying float alpha;
    void main(){
     float phase=fract(position.z+seconds*(style==1.? .72:.075+position.x*.06));
     float wave=sin(seconds*1.72+position.x*145.);
     vec3 p=vec3((position.x-.5)*88.,35.*(1.-phase),(position.y-.5)*48.);
     p.x+=phase*9.+wave*(style==1.? .1:1.55);
     vec4 mv=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp(267./max(4.,-mv.z),1.25,8.)*(style==3.?1.6:1.);
     alpha=smoothstep(.0,.13,phase)*(1.-smoothstep(.76,1.,phase));
     ink=style==1.?vec3(.76,.88,1.):style==2.?vec3(.97,.98,1.):
      style==3.?mix(vec3(1.,.32,.68),vec3(1.,.86,.18),step(.52,position.z)):
      mix(vec3(1.,.79,.65),vec3(.99,.52,.78),position.x);
     ink=mix(ink,vec3(1.,.85,.3),night*.8);
    }`,
   fragmentShader:`
    uniform float amount,style;
    varying vec3 ink;
    varying float alpha;
    void main(){
     vec2 q=gl_PointCoord-.5;
     q.x+=q.y*.28;
     if(style==1.)q.x*=3.;
     float a=1.-smoothstep(.10,.25,dot(q,q));
     gl_FragColor=vec4(ink,alpha*amount*a);
    }`
  });
  const drift=new T.Points(geo,mat);
  drift.name='square-breeze';drift.frustumCulled=false;drift.visible=false;
  drift.position.set(center.x,1,center.z);drift.raycast=()=>{};root.add(drift);
  const offset=Math.random()*52;
  let elapsed=0,prev=0;
  root.weather=now=>{
   if(!v4.motion||still.matches){drift.visible=false;prev=0;return}
   if(prev)elapsed+=Math.min(.1,(now-prev)*.001);
   prev=now;haze.value.x=elapsed*.009;
   if(distance>178||camera.position.distanceToSquared(drift.position)>204*204){drift.visible=false;return}
   const festival=(elapsed+offset)%55,night=CityLight.weights.value.y;
   const event=festival<11,mode=event?3:rain?1:snow?2:0;
   drift.visible=event||rain||snow||trees||night>.5;
   if(!drift.visible)return;
   const u=mat.uniforms;
   u.seconds.value=elapsed;u.style.value=mode;u.night.value=night;
   u.amount.value=Math.max(0,Math.min(1,(178-distance)/34))*(event?Math.min(1,festival,11-festival):rain?.58:.83);
  };
 }

 window.CityStreets={prepare,atmosphere};
})();
