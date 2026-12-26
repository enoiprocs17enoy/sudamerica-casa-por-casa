/* Shared geographic land mask. Natural Earth coastlines; local axes east +X, north -Z. */
(function(){'use strict';
const N=1024,REGION_EXTENT=50000,DETAIL_EXTENT=6500,DETAIL_START=5900,DETAIL_END=6300,cache=new Map();
function makeRegion(city,bounds,extent=REGION_EXTENT,detail=true){
 const neighbors=(bounds.neighbors||[]).map(n=>[n.city.id,n.x,n.z,n.radius]).sort();
 const key=JSON.stringify([city.id,city.lat,city.lng,extent,detail,bounds.spaceScale,bounds.minX,bounds.maxX,bounds.minZ,bounds.maxZ,neighbors]);
 const result=cache.get(key)||buildRegion(city,bounds,extent,detail);
 cache.delete(key);
 cache.set(key,result);
 while(cache.size>2){
  const [oldKey,old]=cache.entries().next().value;
  old.dispose();
  cache.delete(oldKey);
 }
 return result;
}
function fillGeographicLand(land,city,extent,step,xScale,zScale){
 const longitudeSpan=extent/xScale,latitudeSpan=extent/zScale;
 for(const polygon of WorldRoads.landPolygons){
  if(polygon.maxY<city.lat-latitudeSpan||polygon.minY>city.lat+latitudeSpan)continue;
  let {minX,maxX}=polygon;
  if(!Number.isFinite(minX)||!Number.isFinite(maxX)){
   minX=Infinity;
   maxX=-Infinity;
   for(const [lng] of polygon.rings[0]){minX=Math.min(minX,lng);maxX=Math.max(maxX,lng);}
  }
  // Shift whole rings together. Wrapping individual vertices can close a
  // distant coastline across the current viewport at the antimeridian.
  const firstCopy=Math.ceil((city.lng-longitudeSpan-maxX)/360);
  const lastCopy=Math.floor((city.lng+longitudeSpan-minX)/360);
  for(let copy=firstCopy;copy<=lastCopy;copy++){
   const origin=city.lng-copy*360;
   for(let ri=0;ri<polygon.rings.length;ri++){
    const ring=polygon.rings[ri],rows=new Array(N);
    let [lng,lat]=ring.at(-1),ax=(lng-origin)*xScale,az=(city.lat-lat)*zScale;
    // Visit only the scanlines each coastline edge actually crosses.
    for(const [lng,lat] of ring){
     const bx=(lng-origin)*xScale,bz=(city.lat-lat)*zScale;
     const first=Math.max(0,Math.ceil((Math.min(az,bz)+extent)/step-.5));
     const last=Math.min(N,Math.ceil((Math.max(az,bz)+extent)/step-.5));
     for(let row=first;row<last;row++){
      const z=-extent+(row+.5)*step;
      (rows[row]??=[]).push(ax+(z-az)*(bx-ax)/(bz-az));
     }
     ax=bx;
     az=bz;
    }
    for(let row=0;row<N;row++){
     const hits=rows[row];
     if(!hits)continue;
     hits.sort((a,b)=>a-b);
     for(let i=0;i+1<hits.length;i+=2){
      const start=Math.max(0,Math.ceil((hits[i]+extent)/step-.5));
      const end=Math.min(N-1,Math.floor((hits[i+1]+extent)/step-.5));
      if(end>=start)land.fill(ri?0:1,row*N+start,row*N+end+1);
     }
    }
   }
  }
 }
}
function detailBlend(x,z){
 const amount=Math.max(0,Math.min(1,(Math.max(Math.abs(x),Math.abs(z))-DETAIL_START)/(DETAIL_END-DETAIL_START)));
 return amount*amount*(3-2*amount);
}
function textureDistance(value){return Math.max(-2048,Math.min(2048,value));}
// The signed raster and its RG encoding are authoritative. Store a bounded
// sub-cell visual correction in the spare B byte. No changes to routing,
// masks, island tests, dry parcels or sampling from JavaScript.
function coastByte(d,i,step){
 const centre=d[i];
 if(Math.abs(centre)>2.6*step||i<2*N||i>=d.length-2*N||i%N<2||i%N>N-3)return 128;
 let sum=0;
 for(let r=-2;r<=2;r++){
  const t=i+r*N;
  sum+=(r===0?6:Math.abs(r)===1?4:1)*(d[t-2]+4*d[t-1]+6*d[t]+4*d[t+1]+d[t+2]);
 }
 const delta=(sum/256-centre)*Math.min(1,2.6-Math.abs(centre)/step);
 // Stay below the 15-unit road margin even on the coarse outer grid.
 const limit=Math.min(.435*step,8);
 return 128+Math.round(Math.max(-limit,Math.min(limit,delta))*4);
}
// Regional palette weights, not a local survey of geology or water depth.
function climateWeights(region){
 const latitude=Math.abs(region.city?.lat||0);
 const b=region.biomeAt?.(0,0)||0;
 const dry=region.aridity?.(0,0)||0;
 const cool=Math.max(region.coldness?.(0,0)||0,b===6?.82:Math.min(1,Math.max(0,(latitude-44)/21)));
 const warm=Math.max(dry,Math.min(1,Math.max(0,(36-latitude)/13)))*(1-cool);
 return new THREE.Vector3(warm,dry,cool);
}
// Shared, seamless detail at three scales. One 128² texture including mips,
// allocated only when the first region is rendered and reused on city changes.
let landscapeTile;
function terrainTile(){
 if(landscapeTile)return landscapeTile;
 const side=128,bytes=new Uint8Array(side*side*4);
 function value(x,y,n){
  let h=Math.imul(x%n+73,73856093)^Math.imul(y%n+19,19349663)^n;
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  return ((h^(h>>>16))>>>0)/4294967296;
 }
 function noise(x,y,n){
  const u=x*n/side,v=y*n/side,a=Math.floor(u),b=Math.floor(v),s=u-a,t=v-b;
  const sx=s*s*(3-2*s),sy=t*t*(3-2*t);
  return (value(a,b,n)*(1-sx)+value(a+1,b,n)*sx)*(1-sy)
        +(value(a,b+1,n)*(1-sx)+value(a+1,b+1,n)*sx)*sy;
 }
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  const k=4*(y*side+x);
  bytes[k]=255*(.72*noise(x,y,7)+.28*noise(x,y,17));
  bytes[k+1]=255*noise(x,y,31);
  bytes[k+2]=255*value(x,y,side);
  bytes[k+3]=255;
 }
 const t=landscapeTile=new THREE.DataTexture(bytes,side,side,THREE.RGBAFormat);
 t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
 t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;
 return t;
}

function buildRegion(city,bounds,extent,detail){
const EXTENT=extent,STEP=2*EXTENT/N,spaceScale=bounds.spaceScale||1;
const land=new Uint8Array(N*N),cos=Math.max(.02,Math.cos(city.lat*Math.PI/180));
fillGeographicLand(land,city,EXTENT,STEP,111320*cos*spaceScale,111320*spaceScale);
// The compact simulated city needs a dry apron; preserve geography outside that parcel.
for(let row=Math.max(0,Math.floor((bounds.minZ-260+EXTENT)/STEP));row<Math.min(N,Math.ceil((bounds.maxZ+260+EXTENT)/STEP));row++){const z=-EXTENT+(row+.5)*STEP;for(let col=Math.max(0,Math.floor((bounds.minX-260+EXTENT)/STEP));col<Math.min(N,Math.ceil((bounds.maxX+260+EXTENT)/STEP));col++){const x=-EXTENT+(col+.5)*STEP,dx=Math.max(bounds.minX-x,0,x-bounds.maxX),dz=Math.max(bounds.minZ-z,0,z-bounds.maxZ);if(Math.hypot(dx,dz)<180)land[row*N+col]=1;}}
for(const neighbor of bounds.neighbors||[]){const radius=neighbor.radius||220;for(let row=Math.max(0,Math.floor((neighbor.z-radius+EXTENT)/STEP));row<Math.min(N,Math.ceil((neighbor.z+radius+EXTENT)/STEP));row++)for(let col=Math.max(0,Math.floor((neighbor.x-radius+EXTENT)/STEP));col<Math.min(N,Math.ceil((neighbor.x+radius+EXTENT)/STEP));col++){const x=-EXTENT+(col+.5)*STEP,z=-EXTENT+(row+.5)*STEP;if(Math.hypot(x-neighbor.x,z-neighbor.z)<radius)land[row*N+col]=1;}}
function transform(value){const d=new Float32Array(N*N);for(let i=0;i<d.length;i++)d[i]=land[i]===value?30000:0;for(let z=0;z<N;z++)for(let x=0;x<N;x++){const i=z*N+x;let v=d[i];if(x)v=Math.min(v,d[i-1]+1);if(z){v=Math.min(v,d[i-N]+1);if(x)v=Math.min(v,d[i-N-1]+1.414214);if(x<N-1)v=Math.min(v,d[i-N+1]+1.414214);}d[i]=v;}for(let z=N-1;z>=0;z--)for(let x=N-1;x>=0;x--){const i=z*N+x;let v=d[i];if(x<N-1)v=Math.min(v,d[i+1]+1);if(z<N-1){v=Math.min(v,d[i+N]+1);if(x)v=Math.min(v,d[i+N-1]+1.414214);if(x<N-1)v=Math.min(v,d[i+N+1]+1.414214);}d[i]=v;}return d;}
const biome=window.WorldBiomes?WorldBiomes.raster(city,N,EXTENT/spaceScale):{arid:new Uint8Array(1),cold:new Uint8Array(1),size:1};
const signed=new Float32Array(N*N),bytes=new Uint8Array(N*N*4);
const water=land.reduce((count,cell)=>count+1-cell,0);
if(water===0||water===land.length)signed.fill(water===0?30000:-30000);
else{
 const inside=transform(1),outside=transform(0);
 for(let i=0;i<signed.length;i++)signed[i]=(land[i]?inside[i]-.5:.5-outside[i])*STEP;
}
for(let i=0;i<signed.length;i++){
 const value=Math.round((.5+textureDistance(signed[i])/4096)*65535);
 bytes[i*4]=value>>8;
 bytes[i*4+1]=value&255;
 bytes[i*4+2]=water?coastByte(signed,i,STEP):128;
 bytes[i*4+3]=255;
}
const biomeTexture=new THREE.DataTexture(biome.tint||new Uint8Array(N*N*4),biome.size||N,biome.size||N,THREE.RGBAFormat);biomeTexture.minFilter=biomeTexture.magFilter=THREE.LinearFilter;biomeTexture.wrapS=biomeTexture.wrapT=THREE.ClampToEdgeWrapping;biomeTexture.generateMipmaps=false;biomeTexture.needsUpdate=true;
let nearRegion=null;
function distance(x,z){
 const blend=nearRegion?detailBlend(x,z):1;
 if(blend===0)return nearRegion.landDistance(x,z);
 const px=(x+EXTENT)/STEP-.5,pz=(z+EXTENT)/STEP-.5;
 if(px<0||pz<0||px>N-1||pz>N-1)return WorldRoads.onLand(city.lat-z/(111320*spaceScale),city.lng+x/(111320*cos*spaceScale))?1000:-1000;
 const ix=Math.floor(px),iz=Math.floor(pz),fx=px-ix,fz=pz-iz,x1=Math.min(N-1,ix+1),z1=Math.min(N-1,iz+1);
 const d=textureDistance(signed[iz*N+ix])*(1-fx)*(1-fz)+textureDistance(signed[iz*N+x1])*fx*(1-fz)+textureDistance(signed[z1*N+ix])*(1-fx)*fz+textureDistance(signed[z1*N+x1])*fx*fz;
 if(blend===1)return d;
 return nearRegion.landDistance(x,z)*(1-blend)+d*blend;
}
const texture=new THREE.DataTexture(bytes,N,N,THREE.RGBAFormat);texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;texture.generateMipmaps=false;texture.needsUpdate=true;
let reachable=null,edgeReached=false;function flood(){if(reachable)return;reachable=new Uint8Array(N*N);if(!water){reachable.fill(1);edgeReached=true;return;}const queue=new Int32Array(N*N);let first=0,last=0;const sx=Math.max(0,Math.min(N-1,Math.floor(((bounds.minX+bounds.maxX)/2+EXTENT)/STEP))),sz=Math.max(0,Math.min(N-1,Math.floor(((bounds.minZ+bounds.maxZ)/2+EXTENT)/STEP))),start=sz*N+sx;queue[last++]=start;reachable[start]=1;while(first<last){const id=queue[first++],x=id%N,z=Math.floor(id/N);if(x===0||z===0||x===N-1||z===N-1)edgeReached=true;for(let direction=0;direction<4;direction++){const next=id+(direction===0?-1:direction===1?1:direction===2?-N:N);if(next<0||next>=N*N||Math.abs(next%N-x)>1||reachable[next]||signed[next]<45)continue;reachable[next]=1;queue[last++]=next;}}}
function goal(start,end){flood();const dx=end.x-start.x,dz=end.z-start.z,len=Math.hypot(dx,dz)||1;let best=null,score=-Infinity;for(let z=2;z<N-2;z+=4)for(let x=2;x<N-2;x+=4){const id=z*N+x;if(!reachable[id]||signed[id]<130)continue;const px=-EXTENT+(x+.5)*STEP,pz=-EXTENT+(z+.5)*STEP,d=Math.hypot(px-start.x,pz-start.z);if(d<500||d>44000)continue;const along=((px-start.x)*dx+(pz-start.z)*dz)/len,side=Math.abs((px-start.x)*dz-(pz-start.z)*dx)/len,s=along-side*.28+d*.12;if(s>score){score=s;best={x:px,z:pz};}}return best||start;}
function islandTargets(){flood();if(edgeReached)return null;const result=[];for(let k=0;k<8;k++){const a=k*Math.PI/4,start={x:(bounds.minX+bounds.maxX)/2,z:(bounds.minZ+bounds.maxZ)/2};result.push(goal(start,{x:start.x+Math.sin(a)*44000,z:start.z+Math.cos(a)*44000}));}return result;}
function biomeAt(x,z){
 if(nearRegion&&Math.max(Math.abs(x),Math.abs(z))<DETAIL_START)return nearRegion.biomeAt(x,z);
 const n=biome.size||1;
 const cell=v=>Math.max(0,Math.min(n-1,Math.floor((v+EXTENT)*n/(2*EXTENT))));
 return biome.classes?.[cell(z)*n+cell(x)]||0;
}
function biomeValue(field,x,z){
 const blend=nearRegion?detailBlend(x,z):1;
 if(blend===0)return nearRegion.sampleBiome(field,x,z);
 const data=biome[field];if(!data)return field==='vegetation'?1:0;
 const size=biome.size||N,px=Math.max(0,Math.min(size-1,(x+EXTENT)/(EXTENT*2)*size-.5)),pz=Math.max(0,Math.min(size-1,(z+EXTENT)/(EXTENT*2)*size-.5)),ix=Math.floor(px),iz=Math.floor(pz),fx=px-ix,fz=pz-iz,x1=Math.min(size-1,ix+1),z1=Math.min(size-1,iz+1);
 const value=(data[iz*size+ix]*(1-fx)*(1-fz)+data[iz*size+x1]*fx*(1-fz)+data[z1*size+ix]*(1-fx)*fz+data[z1*size+x1]*fx*fz)/255;
 return blend===1?value:nearRegion.sampleBiome(field,x,z)*(1-blend)+value*blend;
}
if(detail&&EXTENT>DETAIL_EXTENT)nearRegion=buildRegion(city,bounds,DETAIL_EXTENT,false);
return {city,bounds,texture,biomeTexture,nearBiomeTexture:nearRegion?.biomeTexture,nearTexture:nearRegion?.texture,nearExtent:nearRegion?.extent,biome,biomeAt,sampleBiome:biomeValue,vegetation:(x,z)=>biomeValue('vegetation',x,z),aridity:(x,z)=>biomeValue('arid',x,z),coldness:(x,z)=>biomeValue('cold',x,z),signed,land,extent:EXTENT,size:N,step:STEP,landDistance:distance,goal,islandTargets,hasWater:water>0||!!nearRegion?.hasWater,
 dispose(){texture.dispose();biomeTexture.dispose();nearRegion?.dispose();}};
}
function clipMaterial(material,region,mode='ground',sand=0xd4bd88){
 const uniforms=material.userData.regionUniforms;
 if(uniforms){
  uniforms.regionLand.value=region.texture;
  uniforms.regionNearLand.value=region.nearTexture||region.texture;
  uniforms.regionBiome.value=region.biomeTexture;
  uniforms.regionNearBiome.value=region.nearBiomeTexture||region.biomeTexture;
  uniforms.regionExtent.value=region.extent;
  uniforms.regionNearExtent.value=region.nearExtent||region.extent;
  uniforms.regionSand.value.setHex(sand);
  uniforms.regionClimate.value.copy(climateWeights(region));
 }
 const prior=material.userData.regionOriginalCompile||material.onBeforeCompile;material.userData.regionOriginalCompile=prior;
 material.onBeforeCompile=(shader,renderer)=>{
 if(prior)prior.call(material,shader,renderer);
 shader.uniforms.regionLand={value:region.texture};
 shader.uniforms.regionNearLand={value:region.nearTexture||region.texture};
 shader.uniforms.regionBiome={value:region.biomeTexture};
 shader.uniforms.regionNearBiome={value:region.nearBiomeTexture||region.biomeTexture};
 shader.uniforms.regionExtent={value:region.extent};
 shader.uniforms.regionNearExtent={value:region.nearExtent||region.extent};
 shader.uniforms.regionSand={value:new THREE.Color(sand)};
 material.userData.regionUniforms=shader.uniforms;
 shader.vertexShader='varying vec3 regionPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nregionPosition=(modelMatrix*vec4(position,1.)).xyz;');
 shader.fragmentShader='uniform sampler2D regionLand; uniform sampler2D regionNearLand; uniform sampler2D regionBiome; uniform sampler2D regionNearBiome; uniform float regionExtent; uniform float regionNearExtent; uniform vec3 regionSand; varying vec3 regionPosition;\n'+shader.fragmentShader;
 const altitude=mode==='mountain'?'1.-smoothstep(25.,420.,regionPosition.y)':'1.';
 const code=`vec2 regionXZ=regionPosition.xz;
float regionBlend=regionNearExtent<regionExtent?smoothstep(${DETAIL_START}.0,${DETAIL_END}.0,max(abs(regionXZ.x),abs(regionXZ.y))):1.;
vec2 regionNearUV=.5+regionXZ/(2.*regionNearExtent);
vec2 regionUV=.5+regionXZ/(2.*regionExtent);
vec3 coastSample=mix(texture2D(regionNearLand,regionNearUV).rgb,texture2D(regionLand,regionUV).rgb,regionBlend);
float regionDistance=(dot(coastSample.rg,vec2(256.,1.))/257.-.5)*4096.+(coastSample.b*255.-128.)*.25;
vec3 broad=texture2D(terrainTileMap,regionXZ/1381.).rgb-.5;
vec3 localGrain=texture2D(terrainTileMap,mat2(.8,.6,-.6,.8)*regionXZ/76.).rgb-.5;
float warm=regionClimate.x,dry=regionClimate.y,cool=regionClimate.z;
float regionalDepth=vViewPosition.z;
#ifdef REGIONAL_WATER
 if(regionDistance>0.)discard;
#else
 if(regionDistance<=0.)discard;
 vec4 terrainTint=mix(texture2D(regionNearBiome,regionNearUV),texture2D(regionBiome,regionUV),regionBlend);
 vec3 linearTint=pow(terrainTint.rgb,vec3(2.2));
 float biomeInfluence=${altitude};
 float dapple=dot(broad,vec3(.39,.18,.08))+dot(localGrain,vec3(.14,.08,.05));
 vec3 earth=linearTint*(1.+dapple)+vec3(.039,.017,-.014)*broad.r;
 // At altitude the small-scale grass and tree textures fall below one
 // pixel. Reuse the mipmapped noise map at the scale of hills and fields.
 float aerial=smoothstep(1300.,6200.,regionalDepth);
 if(aerial>0.){
  vec2 hills=texture2D(terrainTileMap,regionXZ/24000.).rg-.5;
  vec2 valley=texture2D(terrainTileMap,mat2(.71,-.70,.70,.71)*regionXZ/10470.+hills*.037).rg-.5;
  float canopy=smoothstep(-.065,.08,hills.x+.48*valley.x+.18*hills.y+.15*broad.r);
  vec3 meadow=mix(vec3(1.15,1.04,.89),vec3(.31,.60,.70),canopy);
  float pasture=smoothstep(-.19,.13,valley.x+.30*hills.y-.16*valley.y);
  meadow+=vec3(.43,.11,.015)*pasture*(1.-canopy);
  meadow*=1.+.25*valley.y+.24*valley.x+.18*hills.y;
  earth*=mix(vec3(1.),meadow,aerial*(1.-.78*dry)*(1.-.76*cool));
 }
 diffuseColor.rgb=mix(diffuseColor.rgb,earth,terrainTint.a*biomeInfluence);
 diffuseColor.rgb*=1.+(1.-biomeInfluence)*dapple*.63;
 float width=(19.+10.*dry-11.*cool)*(1.+broad.r*.66+localGrain.r*.24);
 float beach=1.-smoothstep(width*.18,width,regionDistance);
 vec3 bank=mix(regionSand,vec3(.79,.613,.35),dry);
 bank=mix(bank,vec3(.26,.26,.23),cool);
 float wet=1.-smoothstep(.2,2.5+localGrain.r*2.4,regionDistance);
 bank*=1.+dapple*.71+.19*localGrain.b-.38*wet;
 bank=mix(bank,vec3(.91,.776,.53),.19*warm*(1.-wet));
 diffuseColor.rgb=mix(diffuseColor.rgb,bank,beach*biomeInfluence);
#endif
`;
 shader.uniforms.regionClimate={value:climateWeights(region)};
 shader.uniforms.terrainTileMap={value:terrainTile()};
 shader.fragmentShader=(mode==='water'?'#define REGIONAL_WATER\n':'')+
  'uniform vec3 regionClimate; uniform sampler2D terrainTileMap;\n'+
  shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+code)
   .replace('#include <fog_fragment>',`#include <fog_fragment>
    #ifdef USE_FOG
    // Fade distant ground and water together, before the edge of the
    // regional plane. Preserve nearby coastlines when panning off centre.
    float rim=max(abs(regionXZ.x),abs(regionXZ.y))/regionExtent;
    float air=smoothstep(13000.,50000.,regionalDepth);
    float edgeMist=smoothstep(.58,.994,rim)*smoothstep(2600.,12500.,regionalDepth);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,max(air,edgeMist));
    #endif`);
 };material.customProgramCacheKey=()=> 'landscape-v4-'+mode;material.needsUpdate=true;
}
function heightSampler(terrain,ax,az,edge){const a=terrain.attributes.position,nx=240,nz=112;return(x,z)=>{const u=az*x-ax*z,inland=ax*x+az*z-edge-160;if(Math.abs(u)>50000||inland<0||inland>48000)return 0;const au=Math.abs(u),oldU=au<=9600?u:Math.sign(u)*(9600+(au-9600)/40400*2400),t=inland<=8400?inland/8400*.7:.7+(inland-8400)/39600*.3,px=(oldU/24000+.5)*nx,pz=t*nz,ix=Math.min(nx-1,Math.max(0,Math.floor(px))),iz=Math.min(nz-1,Math.max(0,Math.floor(pz))),fx=px-ix,fz=pz-iz,id=iz*(nx+1)+ix,A=a.getY(id),B=a.getY(id+nx+1),C=a.getY(id+nx+2),D=a.getY(id+1);return Math.max(0,fx+fz<=1?A+fx*(D-A)+fz*(B-A):C+(1-fx)*(B-C)+(1-fz)*(D-C));};}
window.WorldGeography={makeRegion,clipMaterial,heightSampler};
})();
