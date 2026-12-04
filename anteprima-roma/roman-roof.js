/* Continuous four-pitch Roman terracotta roof. Reusable by the quarter and game. */
(()=>{'use strict';
function finish(material,filteredClay=true){
 material.extensions={...material.extensions,derivatives:true};
 material.onBeforeCompile=(shader,renderer)=>{
  if(renderer?.capabilities?.isWebGL2===false&&!renderer.extensions?.has?.('OES_standard_derivatives'))return;
  shader.vertexShader='varying vec2 romanTileUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nromanTileUV=uv;');
  shader.fragmentShader='varying vec2 romanTileUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',filteredClay?`#include <color_fragment>
   // Exact box-filtered coverage of periodic mortar bands. Distant tiles
   // converge to their average instead of darkening as fwidth increases.
   vec2 footprint=max(fwidth(romanTileUV),vec2(.0001));
   vec2 lower=romanTileUV-footprint*.5,upper=romanTileUV+footprint*.5;
   vec2 band=vec2(.035,.045);
   vec2 integralLower=floor(lower)*band+min(fract(lower),band);
   vec2 integralUpper=floor(upper)*band+min(fract(upper),band);
   vec2 joints=clamp((integralUpper-integralLower)/footprint,0.,1.);
   float cavity=1.-(1.-joints.x)*(1.-joints.y);
   float detailFade=1.-smoothstep(.18,.75,max(footprint.x,footprint.y));
   // The color on either side of a joint converges to the same mean as
   // the pixel starts sampling its neighbour.
   vec2 local=fract(romanTileUV);
   vec2 tintWeight=smoothstep(vec2(0.),footprint*.7,min(local,1.-local));
   float tileTint=fract(sin(dot(floor(romanTileUV),vec2(37.1,71.9)))*43758.5453);
   float clayLight=mix(.98,.96+.04*sin(fract(romanTileUV.x)*3.14159265),detailFade);
   diffuseColor.rgb*=(1.-cavity*.18)*clayLight*mix(1.,.94+.12*tileTint,detailFade*tintWeight.x*tintWeight.y);
  `:`#include <color_fragment>
   vec2 tile=fract(romanTileUV);
   vec2 antialias=max(fwidth(romanTileUV),vec2(.006));
   float channel=smoothstep(0.,.035+antialias.x,tile.x);
   float course=smoothstep(0.,.045+antialias.y,tile.y);
   float clayLight=.95+.05*sin(tile.x*3.14159265);
   diffuseColor.rgb*=mix(.78,1.,min(channel,course))*clayLight;
  `);
  // Pixel-scale coppi relief complements the bounded silhouette mesh. Fade it
  // before one tile becomes subpixel, so distant roofs cannot shimmer.
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 coppiDx=dFdx(romanTileUV),coppiDy=dFdy(romanTileUV);
   vec2 coppiFootprint=abs(coppiDx)+abs(coppiDy);
   float coppiFade=1.-smoothstep(.15,.5,max(coppiFootprint.x,coppiFootprint.y));
   vec3 coppiX=dFdx(-vViewPosition),coppiY=dFdy(-vViewPosition);
   if(coppiFade>0.){
    // Average each profile slope over the pixel, including across tile edges.
    vec2 width=max(coppiFootprint,vec2(.0001));
    vec2 lo=fract(romanTileUV-.5*width),hi=fract(romanTileUV+.5*width);
    float rollSlope=.030*(sin(hi.x*3.14159265)-sin(lo.x*3.14159265))/width.x;
    float lowLip=lo.y-smoothstep(.74,1.,lo.y),highLip=hi.y-smoothstep(.74,1.,hi.y);
    float courseSlope=.012*(highLip-lowLip)/width.y;
    courseSlope*=1.-smoothstep(.08,.26,coppiFootprint.y);
    vec2 slope=vec2(rollSlope,courseSlope)*coppiFade;
    vec3 r1=cross(coppiY,normal),r2=cross(normal,coppiX);
    float det=dot(coppiX,r1)*faceDirection;
    if(abs(det)>1.e-10){
     vec3 gradient=sign(det)*(dot(slope,coppiDx)*r1+dot(slope,coppiDy)*r2);
     normal=normalize(abs(det)*normal-gradient);
    }
   }
  `);
 };
 material.customProgramCacheKey=()=> filteredClay?'roman-continuous-coppi-v6-filtered':'roman-continuous-coppi-v6';
}
function finishHip(material,bakedLength=false){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.extensions={...material.extensions,derivatives:true};
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  if(renderer?.capabilities?.isWebGL2===false&&!renderer.extensions?.has?.('OES_standard_derivatives'))return;
  const length=bakedLength?'1.':`length(modelMatrix[1].xyz)
   #ifdef USE_INSTANCING
   *length(instanceMatrix[1].xyz)
   #endif
  `;
  shader.vertexShader='varying float romanHipCourse;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   romanHipCourse=uv.y*(${length})/.42;
  `);
  shader.fragmentShader='varying float romanHipCourse;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float width=max(fwidth(romanHipCourse),.0001);
   float lo=romanHipCourse-width*.5,hi=romanHipCourse+width*.5;
   float coverage=clamp(((floor(hi)*.045+min(fract(hi),.045))-(floor(lo)*.045+min(fract(lo),.045)))/width,0.,1.);
   diffuseColor.rgb*=1.-coverage*.22;
  `);
 };
 material.customProgramCacheKey=()=>key+'|roman-hip-courses-v3-'+bakedLength;
}
function* buildStages(T,{w,d,base,rise,color,seed=1,hipped=true,ridgeFraction=.5,tileWidth=.28,tileLength=.46,step=.085,reliefHeight=.068,maxTriangles=0,filteredClay=false}){
 if(![w,d,base,rise,step,tileWidth,tileLength,ridgeFraction,reliefHeight].every(Number.isFinite)||w<=0||d<=0||rise<=0||step<=0||tileWidth<=0||tileLength<=0||ridgeFraction<=0||ridgeFraction>=1||reliefHeight<0)throw Error('Invalid Roman roof dimensions');
 const halfW=w/2,halfD=d/2,run=halfD*(1-ridgeFraction),ridge=halfD*ridgeFraction;
 function estimate(s){let total=0;for(const kind of hipped?['side','end']:['side']){const rows=Math.ceil((kind==='side'?halfW:run)/s);let previous=0;for(let row=0;row<=rows;row++){const t=row/rows,bound=kind==='side'?(hipped?halfD-run*t:halfD):halfW*(1-t),columns=kind==='end'&&row===rows?0:Math.max(1,Math.ceil(2*bound/s));if(row)total+=previous+columns;previous=columns;}}return total*2;}
 if(maxTriangles){if(!(maxTriangles>=64))throw Error('Roman roof budget too small');for(let i=0;i<12&&estimate(step)>maxTriangles;i++)step*=Math.sqrt(estimate(step)/maxTriangles)*1.015;}
 const nx=Math.ceil(w/step),nz=Math.ceil(d/step),positions=[],colours=[],uvs=[],indices=[],planes=[];
 const tint=new T.Color(color),c=new T.Color();
 const fraction=v=>v-Math.floor(v);
 function vertex(x,z,t,side,bound){
  const across=side?z:x,along=side?Math.abs(x):Math.max(0,Math.abs(z)-ridge);
  const slope=Math.atan2(rise,side?halfW:run),row=along/Math.cos(slope)/tileLength;
  const channel=fraction((across+20)/tileWidth),arc=Math.sqrt(Math.max(0,1-Math.pow(channel*2-1,2)));
  let edge=Math.min(1,(halfW-Math.abs(x))/.11,(halfD-Math.abs(z))/.11,(side?Math.abs(x):Math.abs(z)-ridge)/.11);
  if(hipped){const hip=(bound-Math.abs(across))/Math.sqrt(1+Math.pow(side?run/halfW:halfW/run,2));edge=Math.min(edge,hip/.11);}
  const lip=Math.max(0,1-fraction(row)/.16)*.022;
  const relief=(arc*reliefHeight+lip)*Math.max(0,edge);
  const index=positions.length/3;positions.push(x,base+rise*t+.018+relief,z);
  uvs.push((across+20)/tileWidth,row);
  const tileX=Math.floor((across+20)/tileWidth),tileY=Math.floor(row);
  const variation=Math.sin(tileX*37.1+tileY*71.9+seed)*.035;
  c.copy(tint).multiplyScalar(.97+variation);colours.push(c.r,c.g,c.b);
  return index;
 }
 function triangle(a,b,c){const ax=positions[a*3],az=positions[a*3+2],bx=positions[b*3],bz=positions[b*3+2],cx=positions[c*3],cz=positions[c*3+2],up=(bz-az)*(cx-ax)-(bx-ax)*(cz-az);if(Math.abs(up)<1e-10)return;indices.push(a,up>0?b:c,up>0?c:b);}
 function join(lower,upper){if(upper.length===1){for(let i=0;i<lower.length-1;i++)triangle(lower[i],lower[i+1],upper[0]);return;}let i=0,j=0;while(i<lower.length-1||j<upper.length-1){if(j===upper.length-1||i<lower.length-1&&(i+1)/(lower.length-1)<=(j+1)/(upper.length-1)){triangle(lower[i],lower[i+1],upper[j]);i++;}else{triangle(lower[i],upper[j+1],upper[j]);j++;}}}
 // Each strip belongs to one affine pitch. No triangle crosses a hip/ridge,
 // so interpolation cannot dip beneath the complete support roof.
 let workRows=0;
 for(const side of hipped?[true,false]:[true])for(const sign of [-1,1]){
  const vertexStart=positions.length/3,indexStart=indices.length,rows=Math.ceil((side?halfW:run)/step);let previous=null;
  for(let row=0;row<=rows;row++){
   const t=row/rows,bound=side?(hipped?halfD-run*t:halfD):halfW*(1-t),columns=!side&&row===rows?0:Math.max(1,Math.ceil(2*bound/step)),current=[];
   for(let column=0;column<=columns;column++){const across=columns?bound*(column/columns*2-1):0,x=side?sign*halfW*(1-t):across,z=side?across:sign*(halfD-run*t);current.push(vertex(x,z,t,side,bound));}
   if(previous)join(previous,current);previous=current;
   if(++workRows%8===0)yield;
  }
  planes.push({side,sign,vertexStart,vertexCount:positions.length/3-vertexStart,indexStart,indexCount:indices.length-indexStart});
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82});
 finish(material,filteredClay);
 const mesh=new T.Mesh(geometry,material);
 mesh.castShadow=mesh.receiveShadow=true;mesh.userData.ownedGeometry=true;mesh.userData.continuousRoof={w,d,base,rise,nx,nz,hipped,ridgeFraction,step,tileWidth,tileLength,reliefHeight,planes,creaseSafe:true};
 return mesh;
}
function build(T,options){const steps=buildStages(T,options);let result;do{result=steps.next();}while(!result.done);return result.value;}
window.MundoRomanRoof=Object.freeze({build,buildStages,finish,finishHip});
})();
