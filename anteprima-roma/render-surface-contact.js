/* View-normal contact shading for the private art sample. Colour, normals and
   depth share one scene draw; native rendering remains the unsupported fallback. */
(()=>{'use strict';
function create(renderer,options={}){
 if(!renderer.capabilities.isWebGL2)return null;
 const T=THREE,size=new T.Vector2(),held=new Map();
 const contactSamples=options.compact?10:16;
 const target=new T.WebGLMultipleRenderTargets(1,1,2,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,type:T.UnsignedByteType,depthBuffer:true,stencilBuffer:false});
 target.texture[0].colorSpace=T.LinearSRGBColorSpace;
 target.texture[1].colorSpace=T.NoColorSpace;target.texture[1].minFilter=target.texture[1].magFilter=T.NearestFilter;
 target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
 target.samples=Math.min(2,renderer.capabilities.maxSamples||0);
 const light=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false});
 const uniforms={colour:{value:target.texture[0]},normals:{value:target.texture[1]},depth:{value:target.depthTexture},inverseProjection:{value:new T.Matrix4()},depthScale:{value:new T.Vector2()},resolution:{value:new T.Vector2()},fogRange:{value:new T.Vector2(1e6,1e7)},strength:{value:.80},radius:{value:options.radius??1.20}};
 function prepareMaterial(m){
  if(!m||m.isRawShaderMaterial)return;
  const installed=held.get(m);
  if(installed){
   if(m.onBeforeCompile===installed.compile&&m.customProgramCacheKey===installed.cacheKey)return;
   // A reused region material can acquire a different coastline shader between visits.
   // Preserve the replacement hooks when releasing the previous contact wrapper.
   installed.release();
  }
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey,programKey=key.call(m);
  const cacheKey=()=>programKey+'|surface-contact-normal-v1';
  function release(){
   if(m.onBeforeCompile===compile)m.onBeforeCompile=previous;
   if(m.customProgramCacheKey===cacheKey)m.customProgramCacheKey=key;
   m.removeEventListener('dispose',release);
   held.delete(m);
  }
  function compile(shader,device){
   previous.call(this,shader,device);
   // A late tint batch can inherit an already prepared material hook.
   // Its previous hook has written this attachment; never declare it twice.
   if(shader.fragmentShader.includes('layout(location = 1) out highp vec4 citySurfaceNormal;'))return;
   const hasNormal=!this.transparent&&shader.fragmentShader.includes('#include <normal_fragment_begin>');
   shader.fragmentShader='layout(location = 1) out highp vec4 citySurfaceNormal;\n'+shader.fragmentShader;
   if(hasNormal)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nvec3 cityGeometryNormal=normal;');
   const output=hasNormal?'citySurfaceNormal=vec4(normalize(cityGeometryNormal)*.5+.5,1.);':'citySurfaceNormal=vec4(0.);';
   shader.fragmentShader=shader.fragmentShader.replace(/}\s*$/,output+'\n}');
  }
  held.set(m,{compile,cacheKey,release});
  m.addEventListener('dispose',release);
  m.onBeforeCompile=compile;m.customProgramCacheKey=cacheKey;m.needsUpdate=true;
 }
 const vertex='varying vec2 screenUV;void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:vertex,fragmentShader:`
 precision highp float;
 varying vec2 screenUV;
 uniform sampler2D depth,normals;
 uniform mat4 inverseProjection;
 uniform vec2 resolution,depthScale,fogRange;
 uniform float radius;
 vec3 pointAt(vec2 uv,float z){float d=depthScale.x/max(.0000001,1.-depthScale.y*z);return vec3((uv*2.-1.)*vec2(inverseProjection[0][0],inverseProjection[1][1]),-1.)*d;}
 void main(){
  float z=textureLod(depth,screenUV,0.).r;vec4 normalSample=textureLod(normals,screenUV,0.);
  if(z>=1.||normalSample.a<.5){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec3 p=pointAt(screenUV,z),n=normalize(normalSample.rgb*2.-1.);if(dot(n,-p)<0.)n=-n;
  float pixels=radius*resolution.y/(max(.001,inverseProjection[1][1])*2.*max(.01,-p.z)),ao=0.;
  if(pixels>2.){
   vec2 footprint=vec2(clamp(pixels,2.,36.))/resolution;
   for(int i=0;i<${contactSamples};i++){
    float fi=float(i),angle=fi*2.39996323,ring=.24+.76*fract(fi*.618033988+.17);
    vec2 uv=screenUV+vec2(cos(angle),sin(angle))*footprint*ring;
    float valid=step(0.,uv.x)*step(0.,uv.y)*step(uv.x,1.)*step(uv.y,1.);
    float sz=textureLod(depth,clamp(uv,0.,1.),0.).r;valid*=1.-step(1.,sz);
    vec3 delta=pointAt(uv,sz)-p;float distance=length(delta);
    float angleWeight=max(0.,dot(n,delta/max(.001,distance))-.12);
    ao+=angleWeight*(1.-smoothstep(radius*.18,radius*1.15,distance))*valid;
   }
   // Screen-space detail, rather than camera distance, controls the fade.
   // Subpixel architectural cavities must merge into the native shadow/fog
   // treatment, rather than puncturing distant haze with dark dots.
   ao=clamp(ao/${contactSamples}.0*3.,0.,.42)*smoothstep(2.,7.,pixels)*(1.-smoothstep(fogRange.x,fogRange.y,-p.z));
  }
  gl_FragColor=vec4(ao,0.,0.,1.);
 }`});
 const grade=options.colourGrade||{},gradeValue=new T.Vector2(T.MathUtils.clamp(Number.isFinite(grade.vibrance)?grade.vibrance:0,0,.30),T.MathUtils.clamp(Number.isFinite(grade.warmth)?grade.warmth:0,-.05,.05));
 const compositeUniforms={colourGrade:{value:gradeValue},colour:uniforms.colour,depth:uniforms.depth,normals:uniforms.normals,depthScale:uniforms.depthScale,strength:uniforms.strength,contact:{value:light.texture},lightResolution:{value:new T.Vector2()},linearBackground:{value:Boolean(options.linearBackground)}};
 const composite=new T.ShaderMaterial({uniforms:compositeUniforms,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:vertex,fragmentShader:`
 precision highp float;
 varying vec2 screenUV;
 uniform sampler2D colour,depth,contact,normals;
 uniform vec2 depthScale,lightResolution,colourGrade;
 uniform float strength;
 uniform bool linearBackground;
 float distanceAt(float z){return depthScale.x/max(.0000001,1.-depthScale.y*z);}
 vec3 displayColour(vec3 c){c=max(c,vec3(0.));return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
 vec3 gradeDisplay(vec3 c){
  float high=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b));
  float saturation=(high-low)/max(.001,high),luma=dot(c,vec3(.2126,.7152,.0722));
  vec3 result=mix(vec3(luma),c,1.+colourGrade.x*(1.-saturation));
  float light=smoothstep(.25,.85,luma);
  return clamp(result*vec3(1.+colourGrade.y*light,1.,1.-colourGrade.y*light),0.,1.);
 }
 void main(){
  vec3 c=texture2D(colour,screenUV).rgb;float z=textureLod(depth,screenUV,0.).r;
  if(z>=1.){gl_FragColor=vec4(gradeDisplay(linearBackground?displayColour(c):c),1.);return;}
  float centre=distanceAt(z),sum=0.,weightSum=0.;
  vec4 centreNormal=textureLod(normals,screenUV,0.);
  if(centreNormal.a>.5)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   ${options.compact?'if(x!=0&&y!=0)continue;':''}
   vec2 uv=clamp(screenUV+vec2(float(x),float(y))/lightResolution,0.,1.);
   float dz=textureLod(depth,uv,0.).r;vec4 neighbour=textureLod(normals,uv,0.);
   float normalWeight=smoothstep(.65,.95,dot(centreNormal.rgb*2.-1.,neighbour.rgb*2.-1.));
   float w=(x==0?2.:1.)*(y==0?2.:1.)*normalWeight*step(.5,neighbour.a)*(1.-step(1.,dz))*max(0.,1.-abs(distanceAt(dz)-centre)/max(.10,centre*.002));
   sum+=textureLod(contact,uv,0.).r*w;weightSum+=w;
  }
  c*=1.-strength*sum/max(.001,weightSum);gl_FragColor=vec4(gradeDisplay(displayColour(c)),1.);
 }`});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2),material);quad.frustumCulled=false;scene.add(quad);
 let enabled=true,disposed=false,checkTarget=true;
 function render(world,view,review){
  if(!enabled)return null;renderer.getDrawingBufferSize(size);if(size.x<1||size.y<1)return null;
  if(target.width!==size.x||target.height!==size.y){target.setSize(size.x,size.y);uniforms.resolution.value.copy(size);const w=Math.ceil(size.x/2),h=Math.ceil(size.y/2);light.setSize(w,h);compositeUniforms.lightResolution.value.set(w,h);checkTarget=true;}
  uniforms.inverseProjection.value.copy(view.projectionMatrixInverse);uniforms.depthScale.value.set(view.near,1-view.near/view.far);
  uniforms.fogRange.value.set(world.fog?.isFog?world.fog.near:1e6,world.fog?.isFog?world.fog.far:1e7);
  renderer.setRenderTarget(target);
  if(checkTarget){
   const gl=renderer.getContext?.();
   const complete=!gl||gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
   const depthBits=complete&&options.minimumDepthBits&&gl?.getFramebufferAttachmentParameter
    ?gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_DEPTH_SIZE)
    :null;
   if(!complete||(Number.isInteger(depthBits)&&depthBits<options.minimumDepthBits)){
    renderer.setRenderTarget(null);dispose();return null;
   }
   checkTarget=false;
  }
  let started=review?performance.now():0;
  // Only teach submitted materials to emit the contact attachment. Hidden
  // detail and offscreen buildings are prepared when they first come into view.
  const draw=renderer.renderBufferDirect;
  renderer.renderBufferDirect=function(camera,scene,geometry,material,object,range){
   const source=object.material;
   if(source===material||Array.isArray(source)&&source.includes(material))prepareMaterial(material);
   return draw.call(this,camera,scene,geometry,material,object,range);
  };
  const skyOutput=world.userData?.contactSkyLinear;
  const previousOutput=skyOutput?.value;
  compositeUniforms.linearBackground.value=Boolean(skyOutput||options.linearBackground);
  if(skyOutput)skyOutput.value=true;
  try{renderer.render(world,view);}finally{
   renderer.renderBufferDirect=draw;
   if(skyOutput)skyOutput.value=previousOutput;
  }
  const metrics={calls:renderer.info.render.calls+2,triangles:renderer.info.render.triangles+4};
  if(review)review.recordStage('Scena 3D Roma',performance.now()-started);
  started=review?performance.now():0;
  quad.material=material;renderer.setRenderTarget(light);renderer.render(scene,camera);
  if(review)review.recordStage('Calcolo contatto Roma',performance.now()-started);
  started=review?performance.now():0;
  quad.material=composite;renderer.setRenderTarget(null);renderer.render(scene,camera);
  if(review)review.recordStage('Composizione Roma',performance.now()-started);
  return metrics;
 }
 function dispose(){if(disposed)return;disposed=true;enabled=false;for(const [m,saved]of held){saved.release();m.needsUpdate=true;}held.clear();target.dispose();target.depthTexture.dispose();light.dispose();material.dispose();composite.dispose();quad.geometry.dispose();}
 return {render,setEnabled(v){if(!disposed)enabled=Boolean(v);},get enabled(){return enabled;},get available(){return !disposed;},dispose};
}
window.CitySurfaceContactPass=Object.freeze({create});
})();
