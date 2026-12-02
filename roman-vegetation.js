/* Soft organic crown shared by the Roma art sample and real urban trees. */
(()=>{'use strict';
function crownGeometry(T,radius=.5){
 const geometry=new T.IcosahedronGeometry(radius,2),p=geometry.attributes.position,n=geometry.attributes.normal,colours=[];
 const v=new T.Vector3();
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).normalize();
  const contour=.94+.045*Math.sin(v.x*9+v.y*3)*Math.sin(v.z*8-v.y*4)+.012*Math.sin(v.y*19);
  p.setXYZ(i,v.x*radius*contour,v.y*radius*contour,v.z*radius*contour);
  // Smooth shared radial normals avoid hard triangular patches at duplicated vertices.
  n.setXYZ(i,v.x,v.y,v.z);
  const light=.78+.22*T.MathUtils.clamp((v.y+.35)/1.35,0,1);
  colours.push(light,light,light);
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.userData.softFoliage=true;
 return geometry;
}
// Higher fidelity leaf mass for the sample. Keep the existing game primitive
// intact until the art direction is approved and ready for integration.
function clusterGeometry(T,radius=.5,detail=3){
 const geometry=new T.IcosahedronGeometry(radius,detail),p=geometry.attributes.position,n=geometry.attributes.normal,colours=[];
 const centres=[];
 for(let i=0;i<11;i++){const y=1-2*(i+.5)/11,r=Math.sqrt(1-y*y),a=i*2.399963;centres.push(new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r));}
 function contour(v){let field=0;for(const c of centres)field+=Math.exp(19*(v.dot(c)-1));return .83+.16*(1-Math.exp(-field*2.7));}
 function surface(v,out){return out.copy(v).multiplyScalar(radius*contour(v));}
 const v=new T.Vector3(),t=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3(),a1=new T.Vector3(),a2=new T.Vector3(),b1=new T.Vector3(),b2=new T.Vector3(),sample=new T.Vector3(),normal=new T.Vector3();
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).normalize();axis.set(Math.abs(v.y)<.9?0:1,Math.abs(v.y)<.9?1:0,0);t.crossVectors(axis,v).normalize();b.crossVectors(v,t).normalize();
  surface(sample.copy(v).addScaledVector(t,.002).normalize(),a1);surface(sample.copy(v).addScaledVector(t,-.002).normalize(),a2);
  surface(sample.copy(v).addScaledVector(b,.002).normalize(),b1);surface(sample.copy(v).addScaledVector(b,-.002).normalize(),b2);
  normal.crossVectors(a1.sub(a2),b1.sub(b2)).normalize();if(normal.dot(v)<0)normal.negate();
  const r=contour(v);p.setXYZ(i,v.x*radius*r,v.y*radius*r,v.z*radius*r);n.setXYZ(i,normal.x,normal.y,normal.z);
  const shade=.74+.16*T.MathUtils.clamp((v.y+.5)/1.5,0,1)+.10*T.MathUtils.clamp((r-.83)/.16,0,1);colours.push(shade,shade,shade);
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.userData.softFoliage=true;geometry.userData.sculptedLeafMass=true;return geometry;
}
// Compact Italian cypress: continuous pointed crown, gently irregular surface.
function distantCanopyGeometry(T){
 // Five overlapping low-resolution organic lobes replace two smooth balloons.
 // 80 triangles per lobe keeps the full woodland cheaper than the old spheres.
 const g=clusterGeometry(T,.5,1);g.userData.distantCanopy=true;return g;
}function cypressGeometry(T){
 const profile=[[0,.35],[.28,.35],[.42,.65],[.55,1.5],[.60,2.4],[.54,3.7],[.42,5.1],[.29,6.25],[.13,7.4],[0,8]].map(([r,y])=>new T.Vector2(r,y));
 const g=new T.LatheGeometry(profile,16),p=g.attributes.position,colours=[];
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,z),fold=1+.055*Math.sin(a*5+y*2.1)+.025*Math.sin(a*9-y*3.3);p.setXYZ(i,x*fold,y,z*fold);const shade=.74+.23*T.MathUtils.clamp(y/8,0,1);colours.push(shade,shade,shade);}
 g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.userData.italianCypress=true;return g;
}
// Five rounded, closed leaves on one twig. Thin convex blades remain readable
// from both sides without alpha or double-sidedness.
function sprayGeometry(T){
 const positions=[],colours=[],indices=[];
 const vertex=(p,shade)=>{const i=positions.length/3;positions.push(...p.toArray());colours.push(shade,shade,shade);return i;},face=(a,b,c)=>indices.push(a,b,c);
 const start=new T.Vector3(0,-.16,0),end=new T.Vector3(.045,.34,.02),rings=[];
 for(const [p,r]of [[start,.021],[end,.009]]){const ring=[];for(let i=0;i<3;i++){const a=i*Math.PI*2/3;ring.push(vertex(p.clone().add(new T.Vector3(Math.cos(a)*r,0,Math.sin(a)*r)),.8));}rings.push(ring);}
 for(let i=0;i<3;i++){const j=(i+1)%3;face(rings[0][i],rings[1][i],rings[1][j]);face(rings[0][i],rings[1][j],rings[0][j]);}
 face(...rings[0]);face(rings[1][0],rings[1][2],rings[1][1]);
 for(let leaf=0;leaf<5;leaf++){
  const a=leaf*2.39996,base=start.clone().lerp(end,.24+leaf*.14),tip=base.clone().add(new T.Vector3(Math.cos(a)*.36,.11,Math.sin(a)*.36)),axis=tip.clone().sub(base),side=new T.Vector3().crossVectors(axis,new T.Vector3(0,1,0)).normalize().multiplyScalar(.105),mid=base.clone().lerp(tip,.47),normal=new T.Vector3().crossVectors(side,axis).normalize().multiplyScalar(.022);
  const outline=[base,base.clone().lerp(tip,.22).addScaledVector(side,.70),base.clone().lerp(tip,.52).add(side),base.clone().lerp(tip,.80).addScaledVector(side,.66),tip,base.clone().lerp(tip,.80).addScaledVector(side,-.66),base.clone().lerp(tip,.52).sub(side),base.clone().lerp(tip,.22).addScaledVector(side,-.70)];
  const ring=outline.map((point,i)=>vertex(point,i===4?.96:.88)),top=vertex(mid.clone().addScaledVector(normal,.65),1),bottom=vertex(mid.clone().addScaledVector(normal,-.65),.76);
  for(let i=0;i<8;i++){const j=(i+1)%8;face(ring[i],ring[j],top);face(ring[j],ring[i],bottom);}

 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.userData.leafSpray=true;return g;
}
// Bounded art-directed transmission for the private sample. Existing AO runs
// afterwards, so leaf intersections retain their contact shading. No extra pass.
function finishMaterial(T,material,{sunDirection=new T.Vector3(-155,252,115),strength=.20,leafDetail=false}={}){
 if(material.userData.romanLeafTransmission)return material;
 if(!Number.isFinite(strength)||strength<0||strength>.35)throw Error('Invalid foliage transmission');
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 const uniforms={romanLeafSun:{value:sunDirection.clone().normalize()},romanLeafStrength:{value:strength}};
 material.onBeforeCompile=function(shader,renderer){previous.call(this,shader,renderer);Object.assign(shader.uniforms,uniforms);shader.fragmentShader='uniform vec3 romanLeafSun;\n uniform float romanLeafStrength;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nvec3 romanLeafSunView=normalize((viewMatrix*vec4(romanLeafSun,0.)).xyz);\nfloat romanLeafBacklight=pow(max(dot(-normal,romanLeafSunView),0.),2.);\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.88,.64)*romanLeafBacklight*romanLeafStrength;');};
 if(leafDetail){
  material.extensions={...material.extensions,derivatives:true};
  const transmissionHook=material.onBeforeCompile;
  material.onBeforeCompile=function(shader,renderer){
   transmissionHook.call(this,shader,renderer);
   if(renderer?.capabilities?.isWebGL2===false&&renderer.extensions?.has&&!renderer.extensions.has('OES_standard_derivatives'))return;
   shader.vertexShader='varying vec3 romanLeafPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 leafPoint=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    leafPoint=instanceMatrix*leafPoint;
    #endif
    romanLeafPosition=(modelMatrix*leafPoint).xyz;
   `);
   shader.fragmentShader='varying vec3 romanLeafPosition;\nfloat leafSurfaceHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}\nfloat leafSurfaceNoise(vec3 p){vec3 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(leafSurfaceHash(a),leafSurfaceHash(a+vec3(1,0,0)),f.x),mix(leafSurfaceHash(a+vec3(0,1,0)),leafSurfaceHash(a+vec3(1,1,0)),f.x),f.y),mix(mix(leafSurfaceHash(a+vec3(0,0,1)),leafSurfaceHash(a+vec3(1,0,1)),f.x),mix(leafSurfaceHash(a+vec3(0,1,1)),leafSurfaceHash(a+vec3(1,1,1)),f.x),f.y),f.z);}\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float leafFootprint=max(length(dFdx(romanLeafPosition)),length(dFdy(romanLeafPosition)));
    float leafDetailFade=1.-smoothstep(.025,.10,leafFootprint);
    float leafMass=2.*leafSurfaceNoise(romanLeafPosition*7.5)-1.;
    diffuseColor.rgb*=1.+leafMass*.11*leafDetailFade;
    float leafDetailHeight=leafMass*.006*leafDetailFade;
   `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 leafDx=dFdx(-vViewPosition),leafDy=dFdy(-vViewPosition),leafR1=cross(leafDy,normal),leafR2=cross(normal,leafDx);
    float leafDet=dot(leafDx,leafR1);
    vec3 leafGradient=sign(leafDet)*(dFdx(leafDetailHeight)*leafR1+dFdy(leafDetailHeight)*leafR2);
    normal=normalize(abs(leafDet)*normal-leafGradient+normal*1.e-12);
   `);
  };
 }
 material.customProgramCacheKey=()=>key+'|roman-leaf-transmission-v1'+(leafDetail?'|leaf-surface-v1':'');material.userData.romanLeafTransmission=true;material.needsUpdate=true;return material;
}
window.MundoRomanVegetation=Object.freeze({crownGeometry,clusterGeometry,sprayGeometry,cypressGeometry,distantCanopyGeometry,finishMaterial});
})();
