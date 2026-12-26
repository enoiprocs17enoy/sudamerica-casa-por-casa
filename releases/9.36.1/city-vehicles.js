/* Vehicle catalog. Coordinates are metres, +Z is the nose, Y=0 is the road.
   The traffic solver knows nothing about bodywork, paint or architecture. */
(()=>{
 'use strict';
 const bodies={
  bus:{length:4.60,width:1.88,top:2.22,back:-2.19,front:2.02,slope:.17,bus:true},
  ambulance:{length:4.52,width:1.87,top:2.06,back:-2.12,front:1.60,slope:.36,delivery:true,rescue:true},
  scooter:{length:2.02,width:.70,top:1.65,rider:true,scooter:true},
  bike:{length:1.91,width:.60,top:1.72,rider:true},
  hatch: {length:3.72,width:1.75,top:1.47,back:-1.55,front:1.02,slope:.53},
  saloon:{length:4.54,width:1.86,top:1.49,back:-1.53,front:1.23,slope:.63},
  estate:{length:4.55,width:1.87,top:1.73,back:-2.06,front:1.28,slope:.52},
  van:   {length:4.39,width:1.86,top:2.06,back:-2.10,front:1.64,slope:.35,delivery:true},
  kei:   {length:3.39,width:1.48,top:1.79,back:-1.61,front:1.35,slope:.25},
  cab:   {length:4.58,width:1.87,top:1.84,back:-2.02,front:1.20,slope:.33,sign:true},
  taxi:  {length:4.45,width:1.82,top:1.54,back:-1.54,front:1.21,slope:.58,sign:true}
 };
 const city=[0xfaf5e9,0xc64741,0x3371a6,0xc8d4dc,0xf5ae43,0x478f86,0x535e77];
 const coast=[0xfff4de,0x288ba4,0xfdb046,0xe27560,0x72a794,0xe3e9ee];
 const cool=[0x35435c,0x628db5,0xfaf5ef,0xad3743,0x9ba5ae,0x4a7266];
 const light=[0xfaf9ed,0xdedbc8,0xb7d4ee,0x4b698f,0x9d4544,0x72787f];
 const fleet=(main,paint,other,accent,percent=27)=>[
  {body:main,colors:paint,weight:100-percent},{body:other,colors:accent,weight:percent}
 ];
 // Keys are exactly the same ones used for houses. Cities without an
 // override inherit the common fleet. Driving side is always independent.
 const standard=fleet('hatch',city,'van',light,20);
 const profiles={
  mediterranean:fleet('hatch',coast,'van',light),
  italy:fleet('hatch',city,'taxi',[0xfffcf4],18),
  iberian:fleet('hatch',coast,'estate',cool),
  maghreb:fleet('saloon',light,'taxi',[0xe65342],32),
  argentina:fleet('hatch',cool,'taxi',[0xffce36]),
  brazil:fleet('hatch',coast,'taxi',[0xffcc18]),
  andean:fleet('saloon',city,'van',light),
  british:fleet('hatch',cool,'cab',[0x262b38,0x33394c],32),
  french:fleet('hatch',city,'estate',cool),
  central:fleet('estate',cool,'hatch',city,43),
  nordic:fleet('estate',cool,'van',light,18),
  northamerican:fleet('saloon',cool,'taxi',[0xffbd19],24),
  mexican:fleet('saloon',coast,'van',light),
  chinese:fleet('saloon',light,'taxi',[0x3c9f96,0x4365aa]),
  japanese:fleet('kei',light,'taxi',[0x287a61,0x273c51]),
  korean:fleet('saloon',light,'hatch',cool),
  southeastasian:fleet('hatch',light,'van',coast),
  indian:fleet('hatch',city,'taxi',[0xffc740,0xfdf6e3]),
  gulf:fleet('estate',light,'taxi',[0xf7dfb0]),
  african:fleet('saloon',city,'van',coast),
  southernafrican:fleet('estate',light,'hatch',city),
  eastern:fleet('saloon',cool,'van',light),
  oceanic:fleet('estate',coast,'taxi',[0xffdb50],19)
 };
 function forCity(city){
  return profiles[window.WorldArchitecture?.forCity(city)?.id]||standard;
 }
 // Assign service vehicles once on entry. The same city profile and id
 // choose the base body in the solver and all three render distances.
 function selector(city){
  const specs=forCity(city),total=specs.reduce((sum,s)=>sum+s.weight,0);
  return id=>{
   // Spread special vehicles across small night fleets as well as rush hour.
   const duty=(id*93+17)%100;
   if(duty===0)return 'ambulance';
   if(duty<5)return 'bus';
   if(duty<11)return 'bike';
   if(duty<17)return 'scooter';
   if(duty<20)return 'van';
   if(duty<24)return 'taxi';
   let pick=id*61%total;
   for(const spec of specs){
    if((pick-=spec.weight)>=0)continue;
    const model=bodies[spec.body];
    return model?.sign?'taxi':model?.delivery?'van':'car';
   }
   return 'car';
  };
 }
 function body(T,model,medium=false){
  const {length:L,width:W,top:H,back:B,front:F,slope:S}=model;
  const pos=[],norm=[],colors=[],signals=[],paints=[],idx=[],paint=new T.Color(),cube=new T.BoxGeometry();
  // Emit just the visible faces. Paint applies only to body panels, never
  // to windows, lights, grilles or tyres.
  function part(x,y,z,w,h,d,c,faces='012345',glow=0,cabin=false){
   const start=pos.length/3,vertex=cube.attributes.position,normal=cube.attributes.normal;
   paint.setHex(c===null?0xffffff:c);
   for(let k=0;k<faces.length;k++){
    const face=Number(faces[k]),offset=start+4*k;
    for(let i=0;i<4;i++){
     const j=face*4+i,top=cabin&&vertex.getY(j)>0;
     pos.push(x+vertex.getX(j)*(w-(top?.15:0)),y+vertex.getY(j)*h,z+vertex.getZ(j)*d+
      (top?(vertex.getZ(j)>0?-S:.17):0));
     norm.push(normal.getX(j),normal.getY(j),normal.getZ(j));
     colors.push(paint.r,paint.g,paint.b);signals.push(glow);paints.push(c===null?1:0);
    }
    idx.push(offset,offset+2,offset+1,offset+2,offset+3,offset+1);
   }
  }
  const w=W/2,l=L/2,ink=0x202c40,glass=0x496884;
  // The wheel pivot is stored on the wheel vertices only. A single
  // sine/cosine pair per near vehicle rotates all its wheels together.
  function wheel(a,z,inner,outer,hub){
   const base=pos.length/3;
   for(const [x,r,col] of [[inner,.32,0x20232b],[outer,.32,0x20232b],[outer+.002,hub,0xc1cedc]]){
    paint.setHex(col);
    for(let j=0;j<8;j++){
     const t=(j+.5)*Math.PI/4;
     pos.push(a*x,.322+Math.cos(t)*r,z+Math.sin(t)*r);
     const spoke=r===hub&&j%2===0?.37:1;
     norm.push(a,0,0);colors.push(paint.r*spoke,paint.g*spoke,paint.b*spoke);
     signals.push(-3);paints.push(z);
    }
   }
   for(let j=0;j<8;j++){
    const i=base+j,k=base+(j+1)%8;
    if(a>0)idx.push(i,k,i+8,k,k+8,i+8);
    else idx.push(i,i+8,k,k,i+8,k+8);
   }
   for(let j=1;j<7;j++)for(const ring of [8,16]){
    const i=base+ring;
    idx.push(i,i+j+(a<0?1:0),i+j+(a<0?0:1));
   }
  }
  function bar(x,y,z,toY,toZ,size,c,faces='0145'){
   const length=Math.hypot(toY-y,toZ-z),cs=(toY-y)/length,sn=(toZ-z)/length;
   const start=pos.length;
   part(x,0,0,size,length,size,c,faces);
   for(let j=start+1;j<pos.length;j+=3){
    const v=pos[j],u=pos[j+1],ny=norm[j],nz=norm[j+1];
    pos[j]=y+cs*(v+length/2)-sn*u;pos[j+1]=z+sn*(v+length/2)+cs*u;
    norm[j]=cs*ny-sn*nz;norm[j+1]=sn*ny+cs*nz;
   }
  }
  // A two-wheeler has one exposed tyre per axle. Share the tread across
  // both sides and keep a bright centre even in the smaller street model.
  function riderWheel(z,halfWidth,rim){
   const n=medium?8:12;
   function vertex(x,y,d,side,col){
    paint.setHex(col);
    pos.push(x,.322+y,z+d);norm.push(side,0,0);
    colors.push(paint.r,paint.g,paint.b);signals.push(-3);paints.push(z);
   }
   function ring(side,radius,x,count,col){
    const first=pos.length/3;
    for(let i=0;i<count;i++){
     const t=i*Math.PI*2/count;
     const shade=col===null?(i%2?0x8fa9c1:0xf6fafc):col;
     vertex(side*x,radius*Math.cos(t),side*radius*Math.sin(t),side,shade);
    }
    return first;
   }
   const front=ring(1,.32,halfWidth,n,0x151925);
   const back=ring(-1,.32,halfWidth,n,0x151925);
   for(let j=0;j<n;j++){
    const a=front+j,b=front+(j+1)%n,c=back+(n-j)%n,d=back+n-1-j;
    idx.push(c,d,a,d,b,a);
   }
   for(const side of [-1,1]){
    const face=side>0?front:back;
    if(medium){
     const centre=pos.length/3;
     vertex(side*halfWidth,0,0,side,0xc0d2e5);
     for(let j=0;j<n;j++)idx.push(centre,face+j,face+(j+1)%n);
    }else{
     const hub=ring(side,rim,halfWidth+.004,6,null),centre=pos.length/3;
     vertex(side*(halfWidth+.01),0,0,side,0x263346);
     for(let j=1;j<n-1;j++)idx.push(face,face+j,face+j+1);
     for(let j=0;j<6;j++)idx.push(centre,hub+j,hub+(j+1)%6);
    }
   }
  }
  if(model.rider){
   const motor=model.scooter,axle=L*.32;
   for(const end of [-1,1])riderWheel(end*axle,motor?.115:.056,motor?.195:.235);
   part(0,.01,0,.49,0,L-.3,0x343945,'2');
   if(motor){
    // Leave the tyres clear beneath the cowling and the narrow fork.
    part(0,.663,-.415,.45,.245,.74,null,'01245');
    if(!medium){
     part(0,.37,.025,.42,.092,.80,ink,'0145');
     bar(0,.386,.36,.91,.455,.264,null);
     part(0,.663,axle,.25,.057,.405,null,'01245');
    }
   }else{
    bar(0,.32,-axle,.80,-.21,.085,null,medium?'01':'0145');
    bar(0,.37,0,.79,.42,.086,null,medium?'01':'0145');
    if(!medium){
     bar(0,.32,-axle,.37,0,.085,ink);
     part(0,.754,-.53,.21,.065,.51,ink,'0125');
    }
   }
   bar(0,.322,axle,.99,.43,motor&&medium?.19:.093,ink);
   part(0,.816,-.26,.34,.12,.43,ink,medium?'2':'01245');
   part(0,1.01,.44,.62,.06,.06,ink,medium?'2':'01245');
   bar(0,.91,-.22,1.36,.018,.35,null);
   part(0,1.52,.092,.35,.34,.39,0xffcf46,'01245');
   part(0,1.52,.237,.362,.134,.167,ink,medium?'4':'014');
   for(const side of [-1,1]){
    const face=side>0?'0':'1';
    if(medium)bar(.174*side,.86,-.2,.43,.11,.14,ink,face);
    else{
     bar(.17*side,.86,-.2,.735,.155,.14,0x29354c);
     bar(.17*side,.735,.155,.44,.086,.13,ink);
     part(.17*side,.447,.15,.157,.088,.236,0xe3e9ee,face+'24');
    }
    bar(.19*side,1.31,0,1.01,.44,.106,0x344564,medium?face:'0145');
   }
   part(0,.89,motor?.596:.52,.18,.135,.094,0xfff6df,medium?'4':'24',1);
   part(0,.737,motor?-.792:-.51,.19,.084,.085,0xcd2c29,medium?'5':'25',-1);
  }else{
   // A contact patch in the same mesh keeps tyres grounded on bright roads.
   part(0,.008,0,W+.13,0,L-.10,0x393e4a,'2');
   part(0,.013,0,W-.09,0,L-.37,0x272d3b,'2');
   part(0,.39,0,W-.06,.24,L,ink,medium?'0145':'01345');
   part(0,.752,0,W,.55,L-.06,null,'01245');
   part(0,(H+1)/2,(F+B)/2,W-.10,H-1,F-B,glass,'0145',0,true);
   part(0,H,(F+B+.17-S)/2,W-.2,.105,F-B-S-.09,null,'01245');
   if(!medium){
    part(0,.74,l-.012,W*.45,.22,.025,ink,'4');
    part(0,.52,l,.48,.12,.02,0xfffcf4,'4');
    for(const end of [-1,1])part(0,.46,end*l,W*.90,.065,.028,0xa7b0be,end===1?'4':'5');
    part(0,.69,-l+.02,.49,.16,.03,0xfff1d0,'5');
   }
   if(model.sign)part(0,H+.155,.10,.68,.21,.36,0xffb521,'01245',.48);
   if(model.rescue)part(0,H+.14,.77,1.28,.17,.28,0x278eef,medium?'245':'01245',5);
   if(model.bus)part(0,H-.22,F-.03,.93,.24,.14,ink,'24');
   for(const end of [-1,1]){
    for(const side of [-1,1])
     part(side*(w-.315),1.032,end*(l-.125),.31,0,.15,end>0?0xfff6e2:0xde352e,'2',end*.78);
   }
   for(const a of [-1,1]){
    const side=a===1?'0':'1';
    part(a*(w-.045),(H+1)/2,-.25,.04,H-1,.095,ink,medium?side:side+'45');
    if(model.bus){
     for(const z of [-1.26,.81,1.49])part(a*(w-.055),(H+1)/2,z,.05,H-1,.073,ink,side);
     part(a*(w+.006),.64,0,.02,.13,L-.1,0xffc634,side);
    }
    if(model.rescue){
     part(a*(w+.01),.78,0,.03,.19,L-.06,0xee4e26,side);
     if(!medium)for(const j of [0,1])part(a*(w+.014),1.53,-1,.02,j?.28:.74,j?.74:.28,0x2681b8,side);
    }
    if(model.delivery)part(a*(w-.09),(H+1)/2,(B-.31)/2,.16,H-1,-B-.31,null,side+'2');
    part(a*(w-.31),.81,l,.32,.205,.05,0xfff6e2,'4',1);
    part(a*(w-.27),.84,-l+.012,.27,.226,.04,0xeb322b,'5',-1);
    // Wraparound amber corners. Local +X is the driver's left.
    for(const end of [-1,1])
     part(a*(w-.064),.86,end*(l-.055),.138,.22,.164,0xb97730,(end>0?'4':'5')+side,a*2);
    if(medium){
     for(const z of [-L*.31,L*.31])part(a*(w-.07),.32,z,.18,.57,.60,0x20232b,side+'45');
     continue;
    }
    part(a*(w-.26),.8,-l,.14,.08,.04,0xffe6bc,'5');
    part(a*(w+.006),.53,0,.02,.055,L*.42,0x2d3440,side);
    part(a*(w+.008),.85,-l+.14,.02,.15,.22,0xc53836,side,-1);
    part(a*(w+.04),1.04,F-.26,.15,.115,.20,ink,side+'245');
    part(a*(w+.005),.935,.02,.02,.044,.18,0xd1dbe5,side);
    for(const z of [-L*.31,L*.31])wheel(a,z,w-.17,w+.025,.164);
   }
  }
  cube.dispose();
  const g=new T.BufferGeometry();
  for(const [key,data] of [['position',pos],['normal',norm],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  g.setAttribute('signal',new T.Float32BufferAttribute(signals,1));
  g.setAttribute('tint',new T.Float32BufferAttribute(paints,1));
  g.setIndex(idx);return g;
 }
 // One shared distant mesh with per-model dimensions. Only four small
 // corner patches emit light, even when the windscreen occupies one pixel.
 function silhouette(T){
  const pos=[],rgb=[],tint=[],signal=[],indices=[];
  function quad(a,b,c,d,shade,paint=0,lamp=0){
   const n=tint.length;
   for(const v of [a,b,c,d]){
    pos.push(...v);rgb.push(...shade);tint.push(paint);signal.push(lamp);
   }
   indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  const enamel=[1,1,1],glass=[.066,.118,.185];
  for(const s of [-1,1]){
   const x=.94*s,z=2.12*s;
   quad([x,.11,z],[x,.11,-z],[x,1,-z],[x,1,z],enamel,1);
   quad([-x,.11,z],[x,.11,z],[x,1,z],[-x,1,z],enamel,1);
   quad([x,1,z],[x,1,-z],[.82*s,1.52,-1.27*s],[.82*s,1.52,1.27*s],glass);
   quad([-x,1,z],[x,1,z],[x,1,1.64*s],[-x,1,1.64*s],enamel,1);
   quad([-x,1,1.64*s],[x,1,1.64*s],[.82*s,1.52,1.27*s],[-.82*s,1.52,1.27*s],glass);
   for(const a of [-1,1]){
    const p=(a*.6-.21)*s,q=(a*.6+.21)*s;
    quad([p,.735,2.205*s],[q,.735,2.205*s],[q,1.04,2.11*s],[p,1.04,2.11*s],
     s>0?[1,.92,.78]:[.82,.044,.035],0,s*.54);
   }
  }
  // Retract this patch inside unmarked roofs in the vertex shader.
  quad([-.57,1.60,.5],[.57,1.60,.5],[.57,1.60,-.41],[-.57,1.60,-.41],[1,.47,.02],0,4);
  quad([-.82,1.52,1.27],[.82,1.52,1.27],[.82,1.52,-1.27],[-.82,1.52,-1.27],enamel,1);
  const g=new T.BufferGeometry();
  for(const [name,values,size] of [['position',pos,3],['color',rgb,3],['tint',tint,1],['signal',signal,1]])
   g.setAttribute(name,new T.Float32BufferAttribute(values,size));
  g.setIndex(indices);g.computeVertexNormals();return g;
 }
 function build(T,city,capacity){
  const lamps={value:0},lag={value:0},flash={value:0},gloss={value:0},mat=new T.MeshLambertMaterial({vertexColors:true});
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{streetLamps:lamps,mcLag:lag,mcBeacon:flash,mcGloss:gloss});
   shader.vertexShader=`uniform float streetLamps,mcLag,mcBeacon,mcGloss;
    attribute float signal,tint,brake;
    attribute vec4 movement;
    varying vec3 bulb;
    `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     if(signal==-3.){
      vec2 pivot=vec2(.322,tint);
      transformed.yz=pivot+mat2(movement.x,movement.y,-movement.y,movement.x)*(position.yz-pivot);
     }
     if(signal==4.&&brake<16.)transformed=vec3(0.);
     transformed.xz-=movement.zw*mcLag;
    `).replace('#include <color_vertex>',`#include <color_vertex>
     bool enamel=tint==1.&&signal!=-3.;
     vColor.xyz=color*(enamel?instanceColor:vec3(1.));
     bulb=vec3(0.);
     float state=mod(brake,16.);
     if(enamel){
      float shine=mcGloss*(.38+.62*max(normal.y,0.));
      vColor.xyz+=shine*(vec3(.48,.66,1.)-vColor.xyz);
      bulb=streetLamps*(.008+.038*instanceColor);
     }else if(signal==5.||(signal==4.&&brake>=32.)){
      vColor.xyz=vec3(.02,.23,.7);
      bulb=vec3(.04,.65,2.4)*mcBeacon;
     }else if(signal==4.||signal==.48){
      bulb=(signal==4.?.8:1.)*(vec3(.41,.165,.003)+streetLamps*vec3(.89,.38,.012));
     }else if(state<8.&&abs(signal)<=2.&&signal!=0.){
      if(abs(signal)>1.5){
       if(floor(state*.5)==(signal>0.?1.:2.))bulb=vec3(4.,.88,.015);
      }else if(signal>0.)bulb=streetLamps*signal*vec3(2.4,2.2,1.91);
      else bulb=(streetLamps*.67+mod(state,2.)*1.72)*(-signal)*vec3(3.35,.032,.009);
     }`);
   shader.fragmentShader='varying vec3 bulb;\n'+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=bulb;');
  };
  function batch(geo,name,palette){
   const mesh=new T.InstancedMesh(geo,mat,capacity);
   const brake=new T.InstancedBufferAttribute(new Float32Array(capacity),1);
   const motion=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
   geo.setAttribute('brake',brake.setUsage(T.DynamicDrawUsage));
   geo.setAttribute('movement',motion.setUsage(T.DynamicDrawUsage));
   mesh.name=name;mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;mesh.raycast=()=>{};
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.setColorAt(0,palette[0]);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
   return {mesh,brake,motion,palette,count:0,colors:new Int16Array(capacity).fill(-1),changed:false,stops:false};
  }
  let total=0;
  const colors=[],styles=[],services={};
  function pair(spec){
   const model=bodies[spec.body]||bodies.hatch;
   const geo=spec.build?spec.build(T):body(T,model);
   const b=batch(geo,'neighborhood-cars',spec.colors.map(c=>new T.Color(c)));
   b.mid=batch(body(T,model,true),'district-cars',b.palette);
   b.mesh.userData.vehicle=b.mid.mesh.userData.vehicle=spec.body;
   b.sx=model.width/1.88;b.sz=model.length/4.24;b.sy=model.top/1.52;
   b.roof=model.sign?16:model.rescue?32:0;
   b.offset=colors.length;colors.push(...b.palette);
   b.index=styles.length;styles.push(b);
   return b;
  }
  const batches=forCity(city).map(spec=>{
   const b=pair(spec);
   if(b.roof===16)services.taxi=b;
   if(spec.body==='van')services.van=b;
   total+=spec.weight;b.limit=total;
   return b;
  });
  const special={
   taxi:[0xffbd19],van:light,bus:[0x228881,0x4c60a4,0xbe4945],ambulance:[0xfffbf1],
   bike:[0x2479aa,0xea6434,0x378559],scooter:[0xc93833,0x4d6096,0x168785]
  };
  for(const key in special)services[key]??=pair({body:key,colors:special[key]});
  const distant=batch(silhouette(T),'panorama-cars',colors);
  const all=[...styles,...styles.map(b=>b.mid),distant],matrix=new T.Matrix4();
  function draw(car,y,scale=0,medium=false,interpolate=false){
   let style=services[car.kind];
   if(!style){
    const choice=car.id*61%total;
    style=choice<batches[0].limit?batches[0]:batches[1];
   }
   const batch=scale?distant:medium?style.mid:style,i=batch.count++;
   // Pick once per driver, independent of zoom, sorting and mesh slot.
   const n=style.palette.length;
   if(car.initial!==undefined&&car.paint===undefined){
    let paint=car.initial%n;
    for(let j=0;j<2&&(paint===style.last||n>2&&paint===style.penultimate);j++)paint=(paint+1)%n;
    style.penultimate=style.last;style.last=paint;car.paint=paint;
   }
   const index=(car.paint??(car.id*17+style.index)%n)+(scale?style.offset:0);
   const {dx,dz}=car,sx=scale?scale*style.sx:1,sz=scale?scale*style.sz:1;
   matrix.set(dz*sx,0,dx*sz,car.x,0,scale?style.sy:1,0,y,-dx*sx,0,dz*sz,car.z,0,0,0,1);
   batch.mesh.setMatrixAt(i,matrix);
   if(batch.colors[i]!==index){
    batch.colors[i]=index;batch.mesh.setColorAt(i,batch.palette[index]);batch.changed=true;
   }
   const brake=(scale?style.roof:0)+(car.parked?8:(car.braking?1:0)+(car.blink>0?2:car.blink<0?4:0));
   if(batch.brake.array[i]!==brake){batch.brake.array[i]=brake;batch.stops=true}
   const roll=scale||medium?0:(car.travel||0)/.32;
   const x=interpolate?car.x-car.prevX:0,z=interpolate?car.z-car.prevZ:0;
   batch.motion.setXYZW(i,roll?Math.cos(roll):1,roll?Math.sin(roll):0,(x*dz-z*dx)/sx,(x*dx+z*dz)/sz);
  }
  function finish(){
   for(const batch of all){
    const {mesh,count}=batch;
    mesh.count=count;mesh.visible=count>0;
    if(!count)continue;
    mesh.instanceMatrix.updateRange.count=count*16;mesh.instanceMatrix.needsUpdate=true;
    batch.motion.updateRange.count=count*4;batch.motion.needsUpdate=true;
    if(batch.changed){mesh.instanceColor.updateRange.count=count*3;mesh.instanceColor.needsUpdate=true;batch.changed=false}
    if(batch.stops){batch.brake.updateRange.count=count;batch.brake.needsUpdate=true;batch.stops=false}
   }
  }
  return {lamps,lag,flash,gloss,batches,all,draw,finish};
 }
 window.WorldVehicles=Object.freeze({forCity,selector,build});
})();
