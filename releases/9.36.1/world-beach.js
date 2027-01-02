/* C16 private waterfront. Work in short-block units, where the road ends at
   zero and the tide line is four. The geographic datum never follows zoom.
   One small lookup per visible frontage, shared by every terrain LOD. */
(function(){
 'use strict';
 const lanes=23*WorldDistricts.SIDE,slots=3,pitchTex=2**Math.ceil(Math.log2(lanes));
 const expansion=lanes/253;
 // Depths in street units. One short block for stalls and decking, one
 // for sunshades, then one long block of open sand down to the sea.
 const block=92,waterline=4,walk=.73,diameter=3.54;
 // Distances in short blocks. Both mesh generation and the distant
 // coverage shader read this layout. A gap separates pairs of rows.
 const first=.102,pitch=.085,aisle=.54,rowStart=1.21,rowPitch=.11,rowGap=.41;
 const seedFor=k=>Math.imul(k+71,0x6292e3b1)>>>0;
 const hueFor=(k,section,seed)=>hues[(k*2+section+(seed>>>29))%hues.length];
 const skipThird=seed=>(seed>>>18&3)===0;
 // Each occupied coastal sector can light up at most 23 lanes. Cache its
 // bit mask on the immutable ledger, shared by terrain, picking and furniture.
 const sparseCoasts=new WeakMap();
 function sparseCoast(p,ledger){
  let coast=sparseCoasts.get(ledger);
  if(coast?.profile!==p||coast.growth!==window.WorldGrowth){
   coast={profile:p,growth:window.WorldGrowth,rows:new Int32Array(WorldDistricts.SIDE).fill(-1)};
   sparseCoasts.set(ledger,coast);
  }
  return coast;
 }
 function sparseLane(p,city,ledger,i){
  const D=WorldDistricts,slot=Math.floor(i/23),coast=sparseCoast(p,ledger);
  if(coast.rows[slot]<0){
   const band=Math.round((i-p.home)/23);
   const page=band?(p.xAxis?D.index(0,band,city):D.index(band,0,city)):0;
   const n=page<0?0:ledger.size(page);
   let mask=0;
   if(n===D.SIZE)mask=0x7fffff;
   else if(n>=12&&typeof ensurePlots==='function'){
    const address=ledger.at(ledger.rank((page+1)*D.SIZE));
    const last=ensurePlots('house',D.local(address)-1).block;
    for(let k=0;k<=last;k++){
     const cell=page?D.gridBlock(page,k,city):WorldTerritory.block(city,k,legacyCell,retainedBlocks,true);
     if(p.sign*(p.xAxis?cell.col:cell.row)===11&&D.shoreOccupied(ledger,page,k))
      mask|=1<<(11+(p.xAxis?cell.row:cell.col));
    }
   }
   coast.rows[slot]=mask;
  }
  return !!(coast.rows[slot]&(1<<(i%23)));
 }
 function developed(p,city,count,i){
  if(i<0||i>=lanes||!p.depths[i])return false;
  const band=Math.round((i-p.home)/23),D=WorldDistricts;
  const ledger=D.plots(city);
  if(ledger)return sparseLane(p,city,ledger,i);
  if(!band&&count>=D.SIZE)return true;
  if(count<=0||band&&count<=D.SIZE)return false;
  const page=band?(p.xAxis?D.index(0,band,city):D.index(band,0,city)):0;
  if(page<0)return false;
  const occupied=D.length(count,page);
  if(occupied===D.SIZE)return true;
  if(page||occupied<12||typeof ensurePlots!=='function')return false;
  if(p.lastCount!==count){
   p.lastCount=count;
   p.built=new Set();
   for(let j=0,last=ensurePlots('house',occupied-1).block;j<=last;j++){
    const cell=WorldTerritory.block(city,j,legacyCell,retainedBlocks,true);
    if(p.sign*(p.xAxis?cell.col:cell.row)===11)p.built.add(p.home+(p.xAxis?cell.row:cell.col));
   }
  }
  return p.built.has(i);
 }
 const reach=[0,5,8,12,16,24,32,48,64,80,96,112,128,160,192,224,255];
 // Art direction, not a geological survey. Keep stable even before a
 // climate tile arrives. Use bounds for islands, not entire countries.
 const shores={
  gold:{sand:[.98,.787,.491],water:[.012,.405,.49],grain:0},
  pearl:{sand:[1,.929,.758],water:[.012,.61,.536],grain:0},
  lava:{sand:[.148,.137,.15],water:[.012,.286,.362],grain:.54},
  shingle:{sand:[.615,.555,.471],water:[.022,.324,.41],grain:1}
 };
 function region(city){
  const {lat:n,lng:e,countryCode:cc}=city;
  const canary=n>27.5&&n<29.5&&e>-18.3&&e< -15.9;
  const hawaii=n>18.8&&n<20.35&&e>-156.1&&e< -155;
  if(cc==='IS'||canary||hawaii||(n> -21.4&&n< -20.83&&e>55.2&&e<55.85))return 'lava';
  if(city.id==='gn-3176219'||(cc==='IT'&&n>43.72&&n<44.58&&e>7.5&&e<9.96)||
     (cc==='FR'&&n>43.62&&n<43.81&&e>7.05&&e<7.45)||cc==='HR'||Math.abs(n)>54)return 'shingle';
  if((n>10.9&&n<27.4&&e> -87.6&&e< -58.3)||cc==='MV'||cc==='SC'||cc==='BS'||
     (cc==='AU'&&n< -30&&n> -36&&e>149)||cc==='MU'||cc==='PF')return 'pearl';
  return 'gold';
 }
 const cache=new Map(),cutoffs=new WeakMap();
 function profile(city){
  const D=WorldDistricts,entry=D.front(city),code=entry?.[7];
  if(!code)return null;
  let p=cache.get(entry);
  if(p)return p;
  const edge=entry[5],xAxis=Math.abs(edge)===1,sign=Math.sign(edge);
  const shift=D.shift(city),curve=D.curve(city);
  const home=((lanes-1)/2)-(xAxis?shift.z:shift.x)*23;
  const step=xAxis?1:2,front=xAxis?23:11.5;
  const offsets=new Uint16Array(lanes),depths=new Uint16Array(lanes);
  for(let i=0;i<lanes;i++)offsets[i]=curve?Math.abs(curve.values[i])*(xAxis?2:1):0;
  let max=0,k=0;
  for(let i=0;i<code.length;i+=3){
   const depth=Math.floor(reach[parseInt(code[i],17)]*expansion);
   const end=i+1===code.length?lanes:Math.round(parseInt(code.slice(i+1,i+3),16)*expansion);
   depths.fill(depth,k,end);k=end;
  }
  for(let i=0;i<lanes;i++)max=Math.max(max,offsets[i]+depths[i]);
  const ends=entry[8]?.map(v=>v*expansion)||[0,0,0,0,0,0];
  max=Math.max(max,ends[2]+offsets[0],ends[5]+offsets[lanes-1]);
  const style=region(city);
  p={xAxis,sign,home,step,front,offsets,depths,max,ends,style,interrupted:depths.includes(0),
   palms:Math.abs(city.lat)<32&&style!=='shingle'};
  if(cache.size>=16)cache.delete(cache.keys().next().value);
  cache.set(entry,p);
  cutoffs.set(entry,2.7*Math.max(4,max*.11));
  return p;
 }
 // The road edge remains square. Blend from the middle of one block
 // to the next, favouring the protruding side to clear its corner.
 // At a step of two short blocks even the inside of the boardwalk
 // stays outside the building reserve. mcShore uses the same polynomial.
 function curve(p,lane){
  const i=Math.max(0,Math.min(lanes-1,Math.round(lane)));
  const dir=lane<i?-1:1,base=p.offsets[i];
  const delta=(p.offsets[i+dir]??base)-base;
  const u=Math.min(.5,Math.abs(lane-i)),v=u*u*(3-2*u);
  const bias=.96*Math.abs(delta);
  // A wider quadratic spline on the water side lets two small
  // consecutive steps form one inlet. Its tangent is continuous.
  const t=lane-i+.5,left=p.offsets[i-1]??base,right=p.offsets[i+1]??base;
  // Filter the control points, never the addresses. Adjacent spans
  // share both their endpoint and tangent, including at the last lane.
  const a=((p.offsets[i-2]??left)+2*left+base)*.25;
  const b=(left+2*base+right)*.25;
  const c=(base+2*right+(p.offsets[i+2]??right))*.25;
  return {edge:base+v*(delta+bias*(1-v)),
   water:b+.5*((a-b)*(1-t)*(1-t)+(c-b)*t*t),
   slope:dir*6*u*(1-u)*(delta+bias*(1-2*v))/p.step};
 }
 function point(p,lane,depth){
  const c=curve(p,lane);
  const fraction=Math.max(0,Math.min(1,(depth-2)/(waterline-2)));
  const edge=p.sign*block*(p.front+c.edge+(c.water-c.edge)*fraction+depth);
  const along=(lane-p.home)*block*p.step;
  return p.xAxis?{x:edge,z:along}:{x:along,z:edge};
 }
 // Optional overhead bookmark for checking a real, inhabited bend.
 function corner(p,city,count){
  let nearest=null;
  for(let i=1;i<lanes;i++){
   if(p.offsets[i]===p.offsets[i-1]||!developed(p,city,count,i)||!developed(p,city,count,i-1))continue;
   if(nearest===null||Math.abs(i-.5-p.home)<Math.abs(nearest-p.home))nearest=i-.5;
  }
  if(nearest===null)return null;
  const a=point(p,nearest-.5,1.82),b=point(p,nearest+.5,1.82);
  return {x:(a.x+b.x)*.5,z:(a.z+b.z)*.5};
 }
 // A beach belongs to its actual inhabited frontage. This is a UI
 // address only, never an extra building sector or a camera target.
 function frontagePage(city,x,z,count){
  const b=profile(city);
  if(!b)return -1;
  const lane=(b.xAxis?z:x)/(block*b.step)+b.home;
  const i=Math.round(lane);
  if(i<0||i>=lanes||!b.depths[i])return -1;
  const normal=(b.xAxis?x:z)*b.sign/block-b.front;
  if(normal<b.offsets[i]||normal>b.offsets[i]+waterline+2)return -1;
  if(normal>curve(b,lane).water+waterline)return -1;
  const band=Math.round((i-b.home)/23);
  const page=b.xAxis?WorldDistricts.index(0,band,city):WorldDistricts.index(band,0,city);
  return page>=0&&WorldDistricts.pageSize(city,count,page)>0&&developed(b,city,count,i)?page:-1;
 }
 function uniforms(){
  const vectors=()=>({value:Array.from({length:slots},()=>new THREE.Vector4())});
  // Four immutable rows in the existing nearest-filtered texture.
  // Two colours per short block, plus the availability of row three.
  const data=new Uint8Array(pitchTex*(slots+4)*4);
  for(let k=0;k<lanes*2;k++)for(let section=0;section<2;section++){
   const i=(pitchTex*slots+k*2+section)*4,seed=seedFor(k),hue=hueFor(k,section,seed);
   data[i]=hue>>16;data[i+1]=hue>>8;data[i+2]=hue;data[i+3]=skipThird(seed)?0:255;
  }
  const tex=new THREE.DataTexture(data,pitchTex,slots+4);
  tex.magFilter=tex.minFilter=THREE.NearestFilter;
  tex.needsUpdate=true;
  return {mcShoreEye:{value:new THREE.Vector3()},mcShoreSun:window.CityLight.sunPath,
   mcSand:vectors(),mcShallows:vectors(),mcSeaProfile:{value:tex},mcSeaRows:vectors(),mcSeaLeft:vectors(),mcSeaRight:vectors(),mcSeaAxes:vectors(),mcSeaCount:{value:0},mcTide:{value:0}};
 }
 function update(fields,view,source,pixels){
  const tex=fields.mcSeaProfile.value;
  const active=tex.userData.active??=[];
  const dist=view.h*6378137,flat=dist*Math.cos(view.elevation);
  fields.mcShoreEye.value.set(flat*Math.sin(view.azimuth),dist*Math.sin(view.elevation),flat*Math.cos(view.azimuth));
  let n=0;
  for(const city of source){
   const entry=WorldDistricts.front(city);
   if(!entry?.[7])continue;
   // Reservation width in metres divided by its long blocks.
   const unit=entry[2]/(2*lanes);
   const range=view.h*6378137/unit;
   // Include the offshore blend while it still covers pixels. At
   // orbital scales avoid decoding profiles for unseen stretches.
   if(range>pixels*(cutoffs.get(entry)??106*expansion))continue;
   const f=WorldStream.ref(city),loc=WorldCamera.local(view,f);
   // Reject remote cells before expanding the shoreline into individual blocks.
   if(Math.max(Math.abs(loc.x),Math.abs(loc.z))>range*6+lanes*368)continue;
   const p=profile(city);
   if(range>pixels*cutoffs.get(entry))continue;
   // At an enclosed harbour the local coast occupies a very small
   // area. Fade it as a whole when its width falls below a pixel.
   // Using fragment depth here would expose a second coast at grazing angles.
   const closed=!p.ends[0]&&!p.ends[3];
   const level=closed?Math.max(0,(range/pixels-1.2)/2.8):0;
   if(level>=1)continue;
   const along=(p.xAxis?loc.z:loc.x)/92/p.step+p.home+.5;
   const outward=p.sign*(p.xAxis?loc.x:loc.z)/92-p.front;
   const dx=Math.max(0,-along*p.step-p.ends[0],(along-lanes)*p.step-p.ends[3]),dz=Math.max(0,-outward,outward-p.max);
   const gap=(dx*dx+dz*dz)/(range*range);
   if(gap>25)continue;
   let j=n;
   if(n===slots){
    j=0;
    for(let i=1;i<slots;i++)if(active[i].gap>active[j].gap)j=i;
    if(gap>=active[j].gap)continue;
   }else n++;
   const item=active[j]??={};
   item.p=p;item.gap=gap;item.city=city;item.fade=1-level*level*(3-2*level);
   const c=(f.c??1)/unit,s=(f.s||0)/unit;
   const aspect=WorldCamera.cosLat(f.lat)/WorldCamera.cosLat(view.lat);
   const k=p.sign;
   const axes=fields.mcSeaAxes.value[j];
   if(p.xAxis)axes.set(-s*aspect,c,k*c*aspect,k*s);
   else axes.set(c*aspect/2,s/2,-k*s*aspect,k*c);
   fields.mcSeaRows.value[j].set(along,outward,p.step,p.max);
  }
  fields.mcSeaCount.value=n;
  for(let j=0;j<n;j++){
   const row=active[j],p=row.p;
   const count=WorldDistricts.population(row.city);
   // The fourth right component holds the footprint fade on continuous
   // coasts and the last inhabited lane on interrupted ones.
   if(!p.interrupted)fields.mcSeaRight.value[j].w=row.fade;
   // While the first district is filling, another row may reach the sea
   // long before the sector count changes. Match the prop cache key.
   const pages=count<WorldDistricts.SIZE?count-WorldDistricts.SIZE:Math.floor(count/WorldDistricts.SIZE);
   // Keep only the small lane mask here. A retired city ledger can be released.
   const ledger=WorldDistricts.plots(row.city),mask=ledger&&sparseCoast(p,ledger);
   if(row.loaded===p&&row.pages===pages&&row.mask===mask&&row.growth===window.WorldGrowth)continue;
   row.pages=pages;row.mask=mask;row.growth=window.WorldGrowth;
   const palette=shores[p.style];
   fields.mcSand.value[j].set(...palette.sand,palette.grain);
   fields.mcShallows.value[j].set(...palette.water,p.palms?1:0);
   const bytes=tex.image.data;
   let firstLane=p.home,lastLane=p.home;
   for(let i=0;i<lanes;i++){
    // Two 11-bit distances, four signed steps and one occupancy bit.
    // Nearest sampling keeps the 34M grid in a single 56 KiB texture.
    const a=4*(pitchTex*j+i),height=p.offsets[i],reach=p.depths[i];
    bytes[a]=height;bytes[a+1]=reach;
    const occupied=developed(p,row.city,count,i);
    if(occupied){firstLane=Math.min(firstLane,i);lastLane=Math.max(lastLane,i)}
    bytes[a+2]=(height>>8)+8*(reach>>8)+(occupied?128:0);
    // The address raster limits each step to -1, 0 or 1 block.
    // Two bits per step fit the wider water spline in the same byte.
    const left=p.offsets[i-1]??height,right=p.offsets[i+1]??height;
    const unit=p.xAxis?2:1;
    bytes[a+3]=85+((left-height)+4*(right-height)+16*((p.offsets[i-2]??left)-left)+64*((p.offsets[i+2]??right)-right))/unit;
   }
   // Keep the apron centred on the developed waterfront, not the
   // rectangular reservation for millions of future plots.
   fields.mcSeaLeft.value[j].set(p.ends[0],p.ends[1],p.ends[2],p.interrupted?firstLane*p.step:-1);
   fields.mcSeaRight.value[j].set(p.ends[3],p.ends[4],p.ends[5],p.interrupted?(lastLane+1)*p.step:row.fade);
   row.loaded=p;tex.needsUpdate=true;
  }
 }
 const shader=`
 uniform sampler2D mcSeaProfile;
 uniform vec4 mcSeaRows[3], mcSeaAxes[3],mcSeaLeft[3],mcSeaRight[3];
 uniform int mcSeaCount;
 uniform float mcTide;
 uniform vec4 mcSand[3],mcShallows[3];
 uniform vec3 mcShoreEye,mcShoreSun;
 // Same celestial direction as the sky. A broken highlight on the
 // projected ray, not a reflection map or a second camera.
 vec3 mcGleam(vec2 xy,float wave,float sparkle){
  vec3 ray=normalize(vec3(xy.x,0.,xy.y)-mcShoreEye);
  float facing=dot(ray,mcShoreSun*vec3(1.,-1.,1.));
  float lit=smoothstep(-.085,.012,mcShoreSun.y)*(1.-mcSky.y)*(1.-mcSky.z);
  // Raking light makes a long path broken up by the short waves.
  // The cross product narrows it sideways even at the horizon.
  float crossSun=ray.x*mcShoreSun.z-ray.z*mcShoreSun.x;
  float glancing=1.-smoothstep(.03,.34,mcShoreSun.y);
  float reflected=facing-(1.4+5.4*glancing)*crossSun*crossSun;
  float band=smoothstep(.88-.09*glancing,1.,reflected);
  float seam=smoothstep(.961-.08*glancing,1.,reflected+.086*wave);
  float flecks=smoothstep(.11,.35,sparkle+.52*wave);
  vec3 sun=mix(vec3(.94,.976,1.),vec3(1.,.51,.155),mcSky.x);
  return sun*lit*(band*(.062+.51*flecks)+seam*(.15+1.48*flecks))*(.43+1.52*mcSky.x);
 }
 // One sky reflection for the entire water column. Keep the sky tint
 // in linear space here, before the terrain's time-of-day correction.
 vec3 mcSeaAir(vec3 water,vec2 xy,float chop){
  float distanceToEye=length(xy-mcShoreEye.xz);
  float grazing=distanceToEye/(distanceToEye+abs(mcShoreEye.y)+.001);
  float sky=smoothstep(.57,.995,grazing+.042*chop);
  vec3 air=mix(vec3(.163,.426,.733),vec3(.864,.36,.225),mcSky.x);
  return mix(water,air,sky*(.128+.342*sky+.19*chop));
 }
 // Sand ripples, wind streaks and broken wave crests all sample the
 // terrain's existing mipmapped grain. No second sea or reflection pass.
 vec3 mcShore(vec3 ground, vec2 xy, float grain, vec3 offshoreInk){
  if(mcSeaCount==0)return ground;
  for(int j=0;j<3;j++){
   if(j>=mcSeaCount)break;
   vec4 row=mcSeaRows[j],axes=mcSeaAxes[j];
   float lane=row.x+dot(xy,axes.xy);
   float seaward=row.y+dot(xy,axes.zw);
   float side=min(lane,${lanes}.-lane)*row.z;
   vec3 tip=lane<${lanes>>1}.?mcSeaLeft[j].xyz:mcSeaRight[j].xyz;
   if(side< -tip.x||seaward< -1.6||seaward>row.w)continue;
   float x=lane*row.z;
   lane=clamp(lane,0.,${lanes-1}.9999);
   vec4 profile=floor(texture2D(mcSeaProfile,vec2((floor(lane)+.5)/${pitchTex}.,(float(j)+.5)/${slots+4}.))*255.+.5);
   bool occupied=profile.b>=128. && side>=0.;
   profile.rg+=256.*mod(vec2(profile.b,floor(profile.b/8.)),8.);
   vec4 steps=(mod(floor(profile.a*vec4(1.,.25,.0625,.015625)),4.)-1.)*(3.-row.z);
   float q=seaward-profile.r;
   if(side<0.)profile.g=tip.z;
   if(q<(occupied?-.035:-1.6)||q>=profile.g||profile.g<4.)continue;

   float pixel=max(.0004,mcPixel/gl_FragCoord.w*length(axes.zw));
   float nearView=1.-smoothstep(.09,.55,pixel);
   float t=fract(lane);
   float delta=mix(steps.x,steps.y,step(.5,t));
   float u=abs(t-.5),v=smoothstep(0.,1.,u);
   float bias=.96*abs(delta);
   float arc=v*(delta+bias*(1.-v));
   float promenade=q-arc;
   float turn=smoothstep(0.,max(1.,tip.x),-side);
   // Same relative controls as curve(). Evaluate in local units to
   // retain precision even at the edge of a large reservation.
   float mid=.25*(steps.x+steps.y);
   vec2 ends=.25*(3.*steps.xy+steps.zw)-mid;
   float waterArc=mid+.5*dot(ends,vec2((1.-t)*(1.-t),t*t));
   float tideLine=mix(${waterline}.+waterArc,tip.y,turn);
   float depth=q-tideLine;
   float taper=tip.x>0.?1.-smoothstep(.72,1.,turn):smoothstep(0.,1.2,side);
   // Follow a closed headland back to the mapped shelf. A smooth
   // minimum rounds the foam at the inside of the corner. Keep the
   // full dry strip, even when the first row is already occupied.
   if(tip.x==0.&&side<32.&&depth>0.){
    float corner=max(0.,1.-abs(side-depth)/12.);
    float edge=min(depth,side)-3.*corner*corner;
    float arm=1.-smoothstep(48.,86.,depth);
    depth=mix(depth,edge,arm*(1.-smoothstep(18.,32.,side)));
   }
   float fadeAt=max(4.,row.w*.11);
   // A partial frontage abuts a headland. Smoothly return the outlying
   // area to its surveyed coast. Continuous beaches instead have to
   // cover the entire mapped shelf to avoid exposing a second beach.
   float apron=mcSeaRight[j].w;
   if(mcSeaLeft[j].w>=0.){
    float beyond=max(0.,max(mcSeaLeft[j].w-x,x-mcSeaRight[j].w));
    apron=(1.-smoothstep(27.,126.,length(vec2(beyond,max(0.,depth)))))
         *(1.-smoothstep(.19,1.14,pixel));
    if(apron<=.001)continue;
    if(tip.x==0.)taper*=smoothstep(-.4,1.2+max(0.,depth)*.62,side);
   }
   float join=clamp(tideLine+.28,profile.g-5.,profile.g-.45);
   float mixWater=smoothstep(join,profile.g,q);
   float coverage=apron*(1.-mixWater)*taper*(1.-smoothstep(fadeAt,fadeAt*2.7,pixel));
   if(side<0.)coverage*=smoothstep(-6.,-2.95,depth);
   if(coverage<=.001)continue;
   vec4 sandProfile=mcSand[j],shallows=mcShallows[j];
   // At sub-block resolution a filtered sand/water boundary suffices.
   vec3 farShore=vec3(0.);
   if(pixel>.36){
    float blend=smoothstep(-pixel*.6,pixel*.6,depth);
    // Match the geographic ocean at subpixel resolution. Preserve
    // the water cover across pale shelf pixels, never expose sand twice.
    // At altitude let the shelf follow the filtered profile too. A
    // subpixel row of white surf would otherwise draw a second outline.
    float reach=max(10.4,pixel*2.7);
    vec3 blue=mix(shallows.rgb,offshoreInk,smoothstep(.6,reach,depth));
    farShore=mix(sandProfile.rgb,blue,blend);
    if(!occupied)farShore=mix(ground,farShore,smoothstep(-3.9,max(-2.36,pixel*.48-3.9),depth));
    if(pixel>=.7)return mix(ground,farShore,coverage);
   }
   vec2 st=vec2(x,seaward);
   // Low ridges of wind across open water. Their energy fades before
   // the last strip blends into the geographic ocean.
   float swellLod=(1.-smoothstep(.08,.58,pixel))*smoothstep(3.,11.,depth);
   float current=grain;
   if(swellLod>0.){
    vec3 streaks=texture2D(mcGrain,st*vec2(.019,.15)+vec2(.0,.005)*mcTide).rgb-.5;
    current+=swellLod*(streaks.g+streaks.x*.38);
   }
   vec3 offshore=vec3(.004,.064,.209)*(1.+current*.54);
   offshore+=vec3(.093,.27,.39)*smoothstep(.41,.78,current)*swellLod;
   float shoreLod=smoothstep(.36,.7,pixel);
   if(depth>13.){
    vec3 surface=mcSeaAir(offshore,xy,current)+mcGleam(xy,current,current)*nearView;
    return mix(ground,mix(surface,farShore,shoreLod),coverage);
   }
   vec3 drift=texture2D(mcGrain,st*vec2(.014,.019)).rgb-.5;
   vec3 ripple=texture2D(mcGrain,st*vec2(.051,.138)+.012*drift.rg).rgb-.5;
   vec3 grit=texture2D(mcGrain,st*vec2(.73,1.42)).rgb-.5;
   vec3 speck=texture2D(mcGrain,st*vec2(3.9,5.6)).rgb-.5;
   float swash=depth-.19*drift.r-.085*ripple.y-.024*grit.b-.009*speck.g;
   float fine=dot(grit,vec3(.11,.08,.04))+.23*speck.r;
   float crest=sin(x*1.72+drift.g*3.+mcTide*1.42);
   swash+=.032*crest*nearView;
   float aa=clamp(pixel*.6,.003,1.3);
   float wet=smoothstep(-.38,-.085,depth-.22*drift.r+.062*ripple.z+.018*grit.g);
   // Sun-dried sand, then a darker damp strip with a thin sky reflection.
   // The colour boundary follows the occupied strip, not the road grid.
   vec3 dry=sandProfile.rgb*mix(vec3(.927,.815,.746),vec3(1.,1.05,1.116),smoothstep(1.86,2.14,(occupied?promenade:depth+4.)+drift.z*.21));
   // Keep the entire inland fade outside the sand lighting. Otherwise
   // every undeveloped block draws a dark rectangle over the grass.
   float duneLine=depth+drift.g*.78+grit.r*.24+ripple.b*.29;
   float openSand=occupied?1.:smoothstep(-3.9,-2.36,duneLine);
   if(sandProfile.a>0.&&pixel<.0026&&depth<.3){
    // The existing mipmapped grain scatters pebble centres, sizes
    // and highlights. A regular array of discs reads as paving.
    vec2 stoneUV=st*vec2(587.,745.)+speck.rg*1.8;
    vec3 n=texture2D(mcGrain,stoneUV*.0037).rgb-.5;
    vec2 cell=fract(stoneUV+n.rg*.76)-.5;
    float r=dot(cell,cell)+n.g*.19;
    float stone=1.-smoothstep(.053,.21,r);
    float relief=stone*(.24+.52*cell.y+n.b*.57)-.107+.29*n.r;
    dry*=1.+sandProfile.a*(1.-smoothstep(.00037,.0016,pixel))*relief;
   }
   if(occupied&&promenade<.59&&q>.04){
    float laneGap=abs(fract(x)-.5);
    float cover=smoothstep(.11,.24,laneGap)*smoothstep(.07,.19,q)*(1.-smoothstep(.36,.57,promenade));
    float dune=smoothstep(-.21,.19,ripple.r+drift.g*.63+grit.r*.22);
    dry*=1.+cover*(dune-.5)*.24;
    float marram=smoothstep(.32,.79,dune*.51+drift.b+.31*grit.g+.17*speck.b);
    vec3 grasses=mix(vec3(.207,.271,.071),vec3(.052,.265,.094),shallows.w);
    dry=mix(dry,grasses*(1.+.42*grit.r+.27*speck.g),cover*marram*.82);
   }
   dry*=1.+dot(drift,vec3(.11,.07,.07))+ripple.g*.097+fine;
   float wind=sin(seaward*115.+x*23.+6.*ripple.z+2.7*grit.b);
   float trail=1.-smoothstep(.0,.017,pixel);
   if(occupied)dry*=.80+.20*smoothstep(0.,.22,promenade);
   dry*=1.+.042*wind*trail+.124*drift.b;
   dry=mix(dry,dry*vec3(.97,.79,.64),.33*smoothstep(-.91,-.33,swash));
   // Planks and access paths share the terrain surface. The slope
   // compensates for the length of the normal on a tight bend.
   if(occupied&&promenade<2.1&&pixel<.16){
    float slope=6.*u*(1.-u)*(delta+bias*(1.-2.*v))/row.z;
    float across=abs(promenade-${walk})*inversesqrt(1.+slope*slope);
    float approach=1.-smoothstep(.0,.68,promenade);
    float access=abs(fract(x+approach*.072*sin(x*3.1))-.5);
    float trunk=across-.024;
    float branch=max(access-.012,promenade-1.87);
    float deck=min(trunk,branch);
    float blur=max(.001,pixel*.62);
    float visibility=1.-smoothstep(.032,.16,pixel);
    float edge=1.-smoothstep(.006-blur,.006+blur,deck);
    float boards=1.-smoothstep(-blur,blur,deck);
    float axis=trunk<branch?x:seaward;
    float seam=1.-smoothstep(.012,.076,abs(fract(axis*184.)-.5));
    vec3 wood=vec3(.69,.374,.158)*(1.+ripple.r*.18+grit.r*.12);
    wood*=1.-.36*seam*(1.-smoothstep(.0006,.002,pixel));
    dry=mix(dry,vec3(.352,.178,.095),visibility*edge);
    dry=mix(dry,wood,visibility*boards);
    // When the fabric becomes a few pixels, integrate its colour on
    // the same sand. No sprites, additional draw calls or larger props.
    if(pixel>.004&&promenade>1.1&&promenade<1.85){
     float section=step(.5,fract(x));
     float index=2.*floor(x)+section;
     vec4 hue=texture2D(mcSeaProfile,vec2((mod(index,${pitchTex}.)+.5)/${pitchTex}.,(${slots}.5+floor(index/${pitchTex}.))/${slots+4}.));
     float dx=fract(x)-section*${aisle}-${first};
     dx-=${pitch}*clamp(floor(dx/${pitch}+.5),0.,3.);
     float rear=step(${rowStart+(rowGap+rowPitch)/2},promenade);
     float dy=promenade-${rowStart}-rear*${rowGap};
     float second=step(${rowPitch*.5},dy);
     dy-=second*${rowPitch};
     float activeRow=1.-rear*(1.-second)*(1.-hue.a);
     float radius=${diameter/(2*block)};
     float dist=length(vec2(dx,dy));
     float spread=min(.06,.64*pixel);
     float disc=1.-smoothstep(radius-spread,radius+spread,dist);
     float integrated=(1.-smoothstep(.032,.084,abs(dy)))*(1.-smoothstep(.038,.081,abs(dx)));
     float cover=mix(disc,.17*integrated,smoothstep(.02,.07,pixel));
     vec3 textile=mix(hue.rgb,vec3(.98,.94,.88),.24);
     dry=mix(dry,textile,cover*activeRow*visibility*smoothstep(.004,.012,pixel));
    }
   }
   if(depth<-.65)return mix(ground,mix(mix(ground,dry,openSand),farShore,shoreLod),coverage);
   // Work in unwrapped coastal coordinates. Only the ripples move,
   // so the beach, dunes and patches of clear sand stay put.
   vec2 waterUV=vec2(x,depth);
   // Perturb the parallel fronts along the shore as well as across it.
   float swell=sin(.94*x+.57*depth+.58*mcTide+1.88*drift.b);
   vec4 ripples=texture2D(mcGrain,waterUV*vec2(.185,.81)+.024*ripple.rg+
                      vec2(.003,.028)*mcTide);
   vec3 wave=ripples.rgb-.5;
   float chop=dot(wave,vec3(.7,.47,.23))+.24*grit.g;
   float film=smoothstep(-.31,-.049,swash+.033*grit.g);
   vec3 damp=sandProfile.rgb*vec3(.435,.37,.295)*(1.+ripple.x*.153+fine*.57);
   vec3 sand=mix(dry,damp,wet);
   sand=mix(sand,mcSeaAir(damp+.073,xy,chop),film);
   // Sandbars stay fixed below the moving surface. Light only reaches
   // the bottom in shallow water. Fade the bars into the deep blue.
   float bed=swash+smoothstep(.12,2.1,swash)*(drift.b*3.47+drift.g*1.21+.53*ripple.r);
   vec3 shallowsTint=shallows.rgb*vec3(.65,.847,.947);
   float pool=smoothstep(.12,1.25,bed+.47*ripple.g);
   vec3 lagoon=mix(vec3(.174,.609,.514),shallowsTint,pool);
   float reach=smoothstep(.82,7.63,bed);
   vec3 sea=mix(lagoon,offshore,reach);
   float glow=1.-smoothstep(1.,6.8,swash);
   float chopLod=nearView*(1.-smoothstep(5.,13.,depth));
   sea*=1.+glow*(drift.g*.48+ripple.z*.32+fine*.32)+chopLod*.39*chop;
   // Intersect two perturbed sets of caustics. Their alpha is baked in
   // the shared grain tile, with hardware filtering below pixel size.
   if(pixel<.041&&glow>0.){
    vec2 grid=mat2(.8,.6,-.6,.8)*waterUV*vec2(.44,.55)+.016*wave.xy+.066*ripple.xy;
    float net=texture2D(mcGrain,grid+vec2(.006,-.012)*mcTide).a;
    float focus=net*(.28+.67*ripples.a);
    sea+=vec3(.186,.317,.231)*focus*glow*(1.-smoothstep(.006,.041,pixel));
   }
   float lace=ripple.r+.67*grit.b+.37*drift.b+.76*speck.g;
   float rim=1.-smoothstep(.014,.064+aa,abs(swash-.022+.031*lace));
   // Broad curved wave fronts, a shaded advancing face and a trailing
   // broken veil. Filter all three before the high LOD is retired.
   float phase=swash*1.14+drift.r*.91+.136*ripple.g+.27*swell+mcTide*.214;
   float peak=fract(phase)-.5+.048*wave.x;
   float breaker=smoothstep(-.18,.34,lace+.12*crest+.19*chop+.39*swell);
   float bank=smoothstep(.058,.39,swash)*(1.-smoothstep(.58,4.92,bed));
   float roll=(1.-smoothstep(.016,.095+aa,abs(peak)))*bank;
   float wake=smoothstep(-.09,.025,peak)*(1.-smoothstep(.04,.31,peak))*bank;
   sea*=1.+bank*chopLod*(.34-.82*smoothstep(-.11,.1,peak))*(1.-smoothstep(.11,.38,abs(peak)));
   float filigree=1.-smoothstep(.0,.123,abs(grit.b+speck.r*.43+wave.g*.62));
   // A narrow bright lip with separated bubbles behind it. The film on
   // the sand is transparent between bubbles instead of a white sheet.
   float foam=rim*(.53+.47*lace+.38*filigree)+chopLod*(roll*(.031+.74*breaker)+
    wake*(.14+.68*filigree)*breaker+filigree*(1.-smoothstep(.0,.26,abs(swash-.085)))*.30);
   float flash=smoothstep(.391,.546,chop+.21*speck.g+.14*crest);
   sea+=vec3(.66,.918,1.)*flash*chopLod*.57;
   float distant=smoothstep(6.5,13.,depth);
   sea=mcSeaAir(sea,xy,mix(chop,current,distant));
   if(swash>-.28){
    vec3 gleam=mcGleam(xy,mix(chop+.31*drift.g,current,distant),
                       mix(grit.r+.37*speck.b+.12*crest,current,distant));
    sea+=gleam*nearView*(1.-.53*glow);
    sand+=gleam*film*.36;
   }
   vec3 shore=mix(sand,sea,smoothstep(-aa,aa,swash));
   shore=mix(shore,vec3(.946,1.,1.),clamp(foam,0.,1.)*(1.-smoothstep(.08,.58,pixel)));
   return mix(ground,mix(mix(ground,shore,openSand),farShore,shoreLod),coverage);
  }
  return ground;
 }`;
 // Catalogue dimensions use the same metre-like street units as app.js
 // (shop terrace shade) and city-vehicles.js. No distance scaling.
 const hues=[0xe7463f,0x208cc6,0xffac21,0x00a999,0xee6188,0x296ad0];
 const meshes=new Map(),kits=new WeakMap();
 let cloth,transform,tone;
 function model(type,b){
  const key=type+'/'+b.style+'/'+Number(b.palms);
  if(meshes.has(key))return meshes.get(key);
  const vertices=[],swatches=[];
  function tri(a,b,c,rgb,dye=0){
   vertices.push(...a,...b,...c);
   for(let i=0;i<3;i++)swatches.push(...rgb,dye);
  }
  function face(a,b,c,d,rgb,dye=0){
   tri(a,b,c,rgb,dye);tri(a,c,d,rgb,dye);
  }
  function panel(x,z,w,d,y,h,rgb,dye=0){
   face([x-w/2,y,z],[x+w/2,y,z],[x+w/2,h,z+d],[x-w/2,h,z+d],rgb,dye);
  }
  function front(x,y,z,w,h,rgb,dye=0){
   face([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],rgb,dye);
  }
  function side(x,y,z,d,h,rgb,dye=0){
   face([x,y,z],[x,y,z+d],[x,y+h,z+d],[x,y+h,z],rgb,dye);
  }
  const ivory=[1,.98,.89],dark=[.48,.315,.18],shadow=shores[b.style].sand.map((v,i)=>Math.sqrt(v)*[.72,.59,.49][i]);
  const wood=[.72,.42,.19],cream=[.99,.86,.64],slate=[.14,.20,.25];
  const high=type==='pair';
  if(high||type==='shade'){
   // Two recliners, each 0.78 by 2.08. Their centres stay on the
   // same coordinates even when only the textile and canopy resolve.
   for(const x of [-.78,.78]){
    if(!high){
     panel(x,-.20,.78,2.08,.41,.27,ivory);
     continue;
    }
    panel(x+.15,-.14,.83,2.12,.025,.025,shadow);
    panel(x,-.2,.78,2.08,.24,.24,dark);
    panel(x,.43,.78,1.45,.28,.28,ivory);
    panel(x,-.2,.78,.63,.77,.28,ivory);
    panel(x,-.184,.68,.622,.77,.29,ivory,.82);
    panel(x,1.17,.68,.35,.29,.29,ivory,.79);
    for(const z of [.48,1.68])front(x,0,z,.74,.24,dark);
   }
   if(high){
    for(const k of [-.04,.04]){
     side(k,0,-.29,.08,2.61,dark);
     front(0,0,k-.25,.08,2.61,ivory);
    }
   }
   const rim=(a,r,h)=>[Math.cos(a)*r,h,Math.sin(a)*r-.25];
   const shadeAt=t=>[.75+1.74*Math.cos(t),.046,.34+1.54*Math.sin(t)];
   const n=high?12:8;
   for(let i=0;i<n;i++){
    const a=2*i*Math.PI/n,b=2*(i+1)*Math.PI/n;
    const fabric=ivory.map(v=>v*(.94+.10*Math.cos(a+.54)));
    const u=rim(a,diameter/2,2.35),v=rim(b,diameter/2,2.35);
    tri([0,2.92,-.25],u,v,fabric,i%2);
    if(high){
     tri(u,v,rim((a+b)*.5,1.74,2.16),fabric.map(v=>v*.82),i%2);
     tri([0,2.97,-.25],rim(a,.16,2.88),rim(b,.16,2.88),ivory);
    }
    if(high||i%2===0)tri([.75,.046,.34],shadeAt(a),shadeAt(high?b:a+Math.PI/2),shadow);
   }
  }else if(type==='lookout'||type==='post'){
   // An open timber platform facing the swimming area. The coarse
   // version retains the pitched canopy, legs and the pennant.
   const deep=type==='lookout',orange=[.99,.23,.062];
   panel(.8,-.52,4.35,3.54,.032,.032,shadow);
   for(const s of [-1,1]){
    for(const z of [-1.1,1.1]){
     front(1.43*s,0,z,.21,4.58,wood);
     side(1.43*s,0,z-.1,.22,4.58,dark);
    }
    side(1.49*s,2.4,-1.23,2.56,.72,ivory,.82);
    panel(.94*s,-1.68,1.92,3.53,4.71,4.39,ivory,.91);
    front(1.48*s,4.27,1.83,.78,.12,cream);
    if(deep){
     side(1.48*s,3.44,-1.19,2.64,.1,dark);
     side(1.5*s,2.76,-1.22,2.54,.12,ivory);
     face([1.51*s,.2,-1.2],[1.51*s,.49,-1.2],[1.51*s,2.4,1.24],[1.51*s,2.14,1.24],wood);
    }
   }
   panel(0,-1.46,3.82,3.08,2.4,2.4,cream);
   front(0,2.17,1.62,3.82,.24,dark);
   front(0,2.4,-1.24,2.9,1.44,ivory);
   front(0,2.4,1.37,2.92,.8,ivory);
   front(0,2.51,1.39,.19,.59,orange);
   front(0,2.71,1.40,.61,.18,orange);
   front(1.76,2.4,-.92,.086,4.3,slate);
   tri([1.76,6.65,-.92],[3.32,6.21,-.78],[1.76,5.75,-.92],orange);
   if(deep){
    for(let i=0;i<10;i++)panel(-.68,-3.96+i*.255,.92,.26,.24*(i+1),.24*(i+1),wood);
    for(const s of [-1,1]){
     const x=-.68+.46*s;
     face([x,0,-4],[x,.22,-4],[x,2.55,-1.44],[x,2.33,-1.44],dark);
    }
    // A long red rescue board against the front post.
    const tip=[-1.11,2.86,1.82],tail=[-.71,.05,1.82];
    face(tail,[-1.21,.57,1.82],tip,[-.62,2.25,1.82],orange);
    front(-.95,1.1,1.85,.31,.22,ivory);
   }
  }else if(type==='buoy'){
   const at=(i,r,h)=>[Math.cos(i*Math.PI/3)*r,h,Math.sin(i*Math.PI/3)*r];
   for(let i=0;i<6;i++){
    face(at(i,.44,.03),at(i+1,.44,.03),at(i+1,.31,.5),at(i,.31,.5),ivory,1);
    tri(at(i,.31,.5),at(i+1,.31,.5),[0,.69,0],ivory);
   }
   front(0,.63,0,.09,.63,slate);
   tri([0,1.23,0],[.54,1.04,.01],[0,.87,0],ivory,1);
  }else if(type==='sail'||type==='skiff'){
   const deep=type==='sail';
   const white=[.93,.98,1.],teal=[.012,.259,.31];
   // A narrow waterline, flared bow, deck, cockpit and two curved sails.
   const rim=[[-1.22,-3.52],[1.22,-3.52],[1.58,-.8],[1.03,2.53],[0,4.41],[-1.03,2.53],[-1.58,-.8]];
   const at=(i,y,s)=>[rim[i][0]*s,y,rim[i][1]*s];
   for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length;
    tri([.23,.03,0],at(i,.03,.98),at(j,.03,.98),teal);
    face(at(i,.04,.74),at(j,.04,.74),at(j,.72,1),at(i,.72,1),white,.73);
    tri([0,.72,0],at(i,.72,1),at(j,.72,1),white);
    if(deep)face(at(i,.56,.956),at(j,.56,.956),at(j,.68,1.01),at(i,.68,1.01),white);
   }
   panel(0,-2.89,1.87,1.94,.76,.76,slate);
   front(0,.75,-.87,1.63,.67,cream);
   panel(0,-.96,1.86,2.43,1.44,1.11,white);
   if(deep)for(const s of [-1,1])side(s*.8,.79,-.85,1.92,.39,slate);
   side(0,1.,.51,.112,8.74,dark);
   front(0,1.,.52,.092,8.74,slate);
   const top=[0,9.44,.52],clew=[-1.52,2.32,-3.27],tack=[0,2.32,.52],bow=[0,1.33,4.06];
   const fold=[-.33,4.31,-.96];
   tri(top,clew,fold,white);
   tri(fold,clew,tack,white,.94);
   tri(tack,top,fold,cream);
   tri([0,8.67,.66],[-.65,1.77,.68],bow,white,.12);
   if(deep){
    tri([-.25,6.21,-.7],[-.73,5.53,-1.84],[-.69,5.91,-1.71],white,.91);
    tri([0,9.7,.54],[-.41,9.52,-.65],[0,9.17,.54],white,1);
   }
  }else if(type==='dune'||type==='bank'){
   const deep=type==='dune';
   // Wind-built ridges stay in the landward service strip. The same
   // corners are used when the fine blades and stems are culled.
   const rim=i=>[10.6*Math.cos(Math.PI*i/5),.016,6.8*Math.sin(Math.PI*i/5)];
   for(let i=0;i<10;i++){
    const f=.91+.115*Math.sin(i*Math.PI/5+.79);
    tri([1.7,1.19,.47],rim(i),rim(i+1),[f,.97*f,.92*f],1);
   }
   crown(-3.52,.60,.63,2.24,1.31,[.28,.431,.16]);
   crown(-.28,1.03,-.39,1.58,1.16,[.40,.535,.184]);
   if(deep)for(let i=0;i<22;i++){
    const x=Math.sin(23.9*i)*6.46,z=Math.cos(5.42*i)*3.42;
    const h=.55+.47*Math.sin(i*1.72);
    for(let k=-1;k<=1;k++)tri([x-.21,.19,z],[x+.19,.19,z],[x+.55*k,1.07+h-.14*k*k,z+.31*k],k?[.66,.711,.30]:[.86,.809,.41]);
   }
  }else if(type==='bench'){
   // A resting spot on the landward side of the path. Backrest,
   // raised slats and a planted seat edge are visible at walking scale.
   panel(0,-.28,2.95,1.35,.021,.021,shadow);
   panel(0,-.41,2.64,.77,.49,.49,wood);
   front(0,.39,.36,2.64,.1,dark);
   for(const y of [.66,.89])front(0,y,-.4,2.64,.19,wood);
   for(const sign of [-1,1]){
    side(sign*1.13,.02,-.38,.69,.47,slate);
    front(sign*1.13,.41,-.43,.09,.66,slate);
   }
   palm(-2.87,-1.23,.87,false);
   palm(3.91,-2.62,1.13,false);
  }else{
   const detail=type!=='hut',w=6.4;
   // Painted timber stalls, open seaward, with a terrace and palm.
   panel(.8,-1.62,8.35,6.6,.02,.02,shadow);
   panel(0,-2.63,8.4,8.18,.075,.075,wood);
   front(0,0,2,w,1.03,ivory,.91);
   front(0,0,-2,w,3.05,cream,.86);
   front(0,1.03,1.16,w,2.02,slate);
   for(const s of [-1,1])side(s*3.2,0,-2,4,3.05,cream,.91);
   panel(0,-2.48,7.36,5.04,3.54,3.32,ivory,.9);
   front(0,3.06,2.56,7.36,.26,ivory);
   for(const s of [-1,1])side(s*3.68,3.04,-2.48,5.04,.50,dark);
   front(0,3.04,-2.48,7.36,.50,ivory);
   if(detail){
    for(let i=0;i<12;i++)panel((i-5.5)*.64,-2.45,.06,7.96,.084,.084,dark);
    for(let i=0;i<9;i++){
     const x=(i-4)*.79;
     panel(x,1.78,.79,1.66,3.19,2.76,ivory,i%2);
     front(x,2.5,3.44,.79,.26,ivory,i%2);
    }
    for(const s of [-1,1]){
     front(3.08*s,.94,2.05,.24,2.14,ivory);
     front(2.27*s,.22,2.02,1.44,.62,cream);
    }
    panel(0,1.6,6.8,1.23,1.05,1.05,cream);
    front(0,.92,2.83,6.8,.13,dark);
    for(let i=0;i<6;i++)front(-2.2+i*.34,1.05,1.22,.21,.33+(i%3)*.10,i%2?ivory:wood,i%3?.8:0);
    for(const x of [-1.6,0,1.6]){
     front(x,.08,3.82,.16,.63,slate);
     panel(x,3.49,.73,.68,.72,.72,ivory,.65);
     front(x,.58,4.17,.73,.14,dark);
    }
    // Distinct silhouettes for the gelateria, fruit bar and surf rental.
    function disc(x,y,z,r,color){
     const at=i=>[x+Math.cos(i*Math.PI/6)*r,y+Math.sin(i*Math.PI/6)*r,z];
     for(let i=0;i<12;i++)tri([x,y,z],at(i),at(i+1),color);
    }
    if(type==='gelato'){
     tri([0,3.39,.12],[-.65,4.74,.12],[.65,4.74,.12],[.93,.62,.27]);
     disc(-.32,4.8,.14,.46,[1,.52,.62]);disc(.32,4.8,.15,.46,ivory);
     disc(0,5.34,.16,.43,[.62,.86,.61]);
    }else if(type==='juice'){
     disc(0,4.31,.1,.95,ivory);disc(0,4.31,.11,.84,[1,.57,.055]);
     for(let k=0;k<6;k++){
      const c=Math.cos(k*Math.PI/3),s=Math.sin(k*Math.PI/3);
      tri([0,4.31,.13],[c*.82+s*.045,4.31+s*.82-c*.045,.13],[c*.82-s*.045,4.31+s*.82+c*.045,.13],ivory);
     }
     tri([0,5.17,.13],[.52,5.7,.13],[1.08,5.59,.13],[.12,.65,.31]);
    }else{
     for(let i=0;i<3;i++){
      const x=-1.24+i*1.07,h=5.75-i*.3;
      face([x,3.39,0],[x-.25,4.57,0],[x+.54,h,0],[x+.68,4.57,0],i===0?ivory:i===1?[1,.74,.17]:[.06,.77,.77]);
     }
    }
   }else panel(0,2,7.2,1.44,3.16,2.76,cream);
   palm(5.8,-1.2,1,detail);
  }
  function crown(x,y,z,r,h,tint){
   const rim=i=>[x+r*Math.cos(i*Math.PI/3),y+.32*h,z+r*.76*Math.sin(i*Math.PI/3)];
   for(let i=0;i<6;i++){
    const a=rim(i),d=rim(i+1);
    tri(a,d,[x+.23*r,y+h,z],tint.map(c=>c*(.77+.34*Math.cos(i+.58))));
    tri(a,d,[x,y-.27*h,z],tint.map(c=>c*.59));
   }
  }
  function palm(x,z,scale,detail){
   if(!b.palms){
    panel(x+.65,z-.92,2.52,3.54,.039,.039,shadow);
    front(x,0,z,.31,3.2*scale,dark);
    side(x,0,z-.16,.32,3.2*scale,wood);
    crown(x,2.84*scale,z,2.37*scale,1.98*scale,[.18,.44,.231]);
    if(detail)crown(x+1.23,3.57*scale,z+.41,1.46*scale,1.31*scale,[.34,.546,.20]);
    return;
   }
   // Folded fronds keep their silhouette from above and from the
   // street without any transparent sprites.
   const h=6*scale;
   panel(x+.67,z-.81,1.8,3.98,.039,.039,shadow);
   face([x-.20,0,z],[x+.20,0,z],[x+1,h,z],[x+.7,h,z],wood);
   face([x,0,z-.2],[x,0,z+.2],[x+.85,h,z+.14],[x+.85,h,z-.14],dark);
   const count=detail?10:6;
   for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count,c=Math.cos(a),s=Math.sin(a);
    const leaf=(l,k,y)=>[x+.85+(l*c+k*s)*scale,y*scale,z+(l*s-k*c)*scale];
    const y=6.87-i%3*.29,r=3.33-(i%3)*.27;
    const left=leaf(1.33,-.56,y),right=leaf(1.33,.56,y);
    const green=i%2?[.27,.61,.29]:[.46,.72,.24];
    tri(leaf(0,0,5.87),left,right,green);
    tri(left,right,leaf(r,0,y-1.42),i%2?[.21,.51,.25]:[.32,.62,.28]);
    if(detail)tri(leaf(.36,0,6.22),leaf(1.54,-.54,y-.07),leaf(r-.2,0,y-1.52),green);
   }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('fabric',new THREE.Float32BufferAttribute(swatches,4));
  meshes.set(key,geo);
  return geo;
 }
 function initMaterial(){
  transform=new THREE.Matrix4();tone=new THREE.Color();
  cloth=new THREE.ShaderMaterial({
   side:THREE.DoubleSide,uniforms:{mcLight:WorldCamera.light},
   vertexShader:`attribute vec4 fabric;
    varying vec3 colorRgb;
    void main(){
     colorRgb=fabric.rgb*mix(vec3(1.),instanceColor,fabric.a);
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
   fragmentShader:WorldCamera.shadeGLSL+`
    varying vec3 colorRgb;
    void main(){gl_FragColor=mcOutput(mcTint(colorRgb));}`
  });
 }
 function add(batch,x,z,turn,hue){
  const c=Math.cos(turn),s=Math.sin(turn);
  transform.set(c,0,s,x, 0,1,0,0, -s,0,c,z, 0,0,0,1);
  batch.setMatrixAt(batch.count,transform);
  batch.setColorAt(batch.count++,tone.setRGB((hue>>16)/255,(hue>>8&255)/255,(hue&255)/255));
 }
 const shops=['gelato','juice','surf'];
 // Stable anchors in the same short-block coordinate system as the
 // shader. Never place a hull where the shoreline feathers into a map.
 function site(b,k,kind){
  const i=Math.floor(k/b.step),seed=seedFor(k);
  if(i<0||i>=lanes||!b.depths[i])return null;
  const rel=k-Math.floor((b.home+.5)*b.step);
  let lateral,depth;
  if(kind==='dune'){
   if(b.offsets[i-1]!==b.offsets[i]||b.offsets[i+1]!==b.offsets[i])return null;
   lateral=(seed&1) ? .205 : .795;
   depth=.275+(seed>>>12&7)*.008;
  }else if(kind==='lookout'){
   if(rel%4)return null;
   lateral=.27;depth=1.966;
  }else if(kind==='buoy'){
   if(rel%2)return null;
   lateral=.66;depth=waterline+.58+(seed>>>17&3)*.035;
  }else if(kind==='sail'){
   if(rel%7)return null;
   lateral=.39;depth=waterline+2.18+(seed>>>14&7)*.21;
  }else return null;
  const lane=(k+lateral)/b.step-.5,path=curve(b,lane);
  if(depth>waterline&&path.water-b.offsets[i]+depth+.36>=b.depths[i])return null;
  if(kind==='lookout'&&Math.abs(path.slope)>1.35)return null;
  const spot=point(b,lane,depth);
  const bearing=b.xAxis?Math.PI*.5*b.sign:b.sign<0?Math.PI:0;
  const direction=b.xAxis?b.sign:-b.sign;
  spot.angle=bearing+(kind==='sail' ? .89+(seed>>>22&7)*.17 : direction*Math.atan(path.slope));
  return spot;
 }
 const siteKinds=['dune','lookout','buoy','sail'];
 const simple=['bank','post','buoy','skiff'];
 const paints=[0xfff0cc,0xf84227,0xff950d,0x148ada];
 function furnish(view,record){
  const D=WorldDistricts,{city,x,z,distance,count}=record;
  let group=kits.get(view);
  if(group)group.visible=false;
  if(distance>=2600||count<12)return;
  const b=profile(city);
  if(!b)return;
  const lateral=(b.xAxis?z:x)/block+(b.home+.5)*b.step;
  const normal=(b.xAxis?x:z)*b.sign/block-b.front;
  const span=distance/block*2.7;
  if(lateral< -span||lateral>lanes*b.step+span||normal< -span||normal>b.max+span)return;
  const mid=Math.floor(lateral),compact=WorldLod.constrained;
  // Bound the visible frontage, independent of total coastline and
  // population. Address-space matrices stay resident while panning.
  const limit=compact?8:12;
  const radius=Math.min(limit,Math.ceil(span)+1);
  const close=distance<(group?.userData.close?235:206);
  const pages=count<D.SIZE?count-D.SIZE:Math.floor(count/D.SIZE);
  // A low camera sees much more beach in front than behind. Shift
  // the bounded window, then reject invisible sections in two bands.
  const heading=azimuth-view.rotation.y,sn=Math.sin(heading),cs=Math.cos(heading);
  const flat=Math.cos(elevation),up=Math.sin(elevation);
  const aspect=WorldCamera.world().camera.aspect;
  const ahead=-(b.xAxis?cs:sn)*flat;
  const anchor=mid+Math.round(.54*radius*ahead);
  const lo=Math.max(0,anchor-radius),hi=Math.min(lanes*b.step-1,anchor+radius);
  function visible(lateralDelta,min,max){
   const out=b.sign*((min+max)*.5-normal)*block;
   const dx=b.xAxis?out:lateralDelta,dz=b.xAxis?lateralDelta:out;
   const across=(max-min)*.5*block;
   const ex=b.xAxis?across:58,ez=b.xAxis?58:across;
   const front=-dx*sn-dz*cs,reach=Math.abs(sn)*ex+Math.abs(cs)*ez;
   const far=distance+(front+reach)*flat+12;
   return far>0&&Math.abs(dx*cs-dz*sn)<far*aspect*.53+Math.abs(cs)*ex+Math.abs(sn)*ez
    &&(Math.abs(front)-reach)*up<far*.53+12;
  }
  const marine=distance<1550,plants=distance<1190;
  let chairs=0,stalls=0,green=0,rescue=0,water=0;
  for(let k=lo;k<=hi;k++){
   const i=Math.floor(k/b.step),bit=1<<(k-lo);
   if(!developed(b,city,count,i))continue;
   const height=b.offsets[i];
   // The curve is monotone on each half block, so endpoints and
   // centre bound the entire bend, including a one-block headland.
   const a=curve(b,k/b.step-.5).edge,d=curve(b,(k+1)/b.step-.5).edge;
   const min=Math.min(a,d,height),max=Math.max(a,d,height);
   const shift=(k+.5-lateral)*block;
   if(visible(shift,min+1.09,max+1.9))chairs|=bit;
   if(visible(shift,min+.49,max+.87))stalls|=bit;
   if(plants&&visible(shift,min+.14,max+.47))green|=bit;
   if(visible(shift,min+1.91,max+2.05))rescue|=bit;
   if(marine&&visible(shift,min+3.46,max+8.8))water|=bit;
  }
  if(!(chairs|stalls|green|rescue|water))return;
  if(!group){
   if(!cloth)initMaterial();
   group=new THREE.Group();
   group.name='beach-furniture';
   view.add(group);kits.set(view,group);
  }
  group.position.set(-x/distance,0,-z/distance);
  group.scale.setScalar(1/distance);
  group.visible=true;
  const prev=group.userData;
  if(prev.city===city&&prev.mid===mid&&prev.lo===lo&&prev.chairs===chairs&&prev.stalls===stalls&&prev.green===green&&prev.rescue===rescue&&prev.water===water&&prev.close===close&&prev.pages===pages)return;
  const changed=prev.city!==city;
  prev.green=green;prev.rescue=rescue;prev.water=water;
  prev.city=city;prev.mid=mid;prev.lo=lo;prev.chairs=chairs;prev.stalls=stalls;prev.close=close;prev.pages=pages;
  for(const item of group.children){
   if(changed)item.geometry=model(item.userData.kind,b);
   item.visible=false;item.count=0;
  }
  function batch(type){
   if(prev[type])return prev[type];
   const cap=type==='pair'?96:type==='shade'?32*(limit*2+1):shops.includes(type)?3:limit*2+1;
   const item=new THREE.InstancedMesh(model(type,b),cloth,cap);
   item.userData.kind=type;
   item.count=0;item.frustumCulled=false;
   item.name=type==='shade'?'beach-parasols':'beach-'+type;
   item.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   group.add(item);prev[type]=item;return item;
  }
  // The axes of a stall are tangent and normal to the same arc as
  // the painted path. Each short block has a free access down its centre.
  const bearing=b.xAxis?Math.PI*.5*b.sign:b.sign<0?Math.PI:0;
  const direction=b.xAxis?b.sign:-b.sign;
  const masks=[green,rescue,water,water];
  const sand=shores[b.style].sand;
  const base=(Math.round(Math.sqrt(sand[0])*250)<<16)|(Math.round(Math.sqrt(sand[1])*246)<<8)|Math.round(Math.sqrt(sand[2])*234);
  for(let k=lo;k<=hi;k++){
   const bit=1<<(k-lo);
   if(!((chairs|stalls|green|rescue|water)&bit))continue;
   const detail=close&&Math.abs(k-mid)<=1;
   const seed=seedFor(k);
   for(let a=0;a<siteKinds.length;a++){
    if(!(masks[a]&bit))continue;
    const pos=site(b,k,siteKinds[a]);
    if(!pos)continue;
    const tint=a===0?base:a===3?hues[seed%hues.length]:paints[a];
    add(batch(detail?siteKinds[a]:simple[a]),pos.x,pos.z,pos.angle,tint);
   }
   const style=(k+Math.floor(k/4))%3;
   // Measure setbacks perpendicular to the walkway. A fixed world-axis
   // offset would put a kiosk in the middle of a tight turn.
   if(stalls&bit)for(let j=0;j<2;j++){
    const stand=j===((seed>>>5)&1);
    const lane=(k+.25+.5*j)/b.step-.5;
    const path=curve(b,lane),spot=point(b,lane,walk);
    const angle=bearing+direction*Math.atan(path.slope);
    const setback=stand?7.95:4.05;
    const type=stand?(detail?shops[style]:'hut'):'bench';
    add(batch(type),spot.x-setback*Math.sin(angle),spot.z-setback*Math.cos(angle),angle,hues[style*2]);
   }
   if(!(chairs&bit))continue;
   const umbrellas=batch(detail?'pair':'shade');
   for(let j=0;j<8;j++){
    const section=j<4?0:1;
    const hue=hueFor(k,section,seed);
    const a=(k+first+(j%4)*pitch+section*aisle)/b.step-.5;
    const c=curve(b,a),angle=bearing+direction*Math.atan(c.slope);
    const along=(a-b.home)*block*b.step;
    for(let row=0;row<4;row++){
     if(row===2&&skipThird(seed))continue;
     const depth=rowStart+(row%2)*rowPitch+(row>=2?rowGap:0);
     const outward=b.sign*block*(b.front+c.edge+depth);
     add(umbrellas,b.xAxis?outward:along,b.xAxis?along:outward,angle,hue);
    }
   }
  }
  for(const item of group.children)if(item.count){
   item.visible=true;
   for(const attr of [item.instanceMatrix,item.instanceColor]){
    attr.updateRange.offset=0;attr.updateRange.count=item.count*attr.itemSize;attr.needsUpdate=true;
   }
  }
 }
 window.WorldBeach={region,frontagePage,profile,site,point,curve,corner,uniforms,update,shader,furnish,waterline,walk,diameter};
})();
