/* Private sample outdoor radiance. One small linear HDR map, baked once. */
(()=>{'use strict';
const sun=[-155,252,115],length=Math.hypot(...sun),axis=sun.map(v=>v/length);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function radiance(direction){
 const l=Math.hypot(...direction);if(!Number.isFinite(l)||l===0)throw Error('Invalid sky direction');
 const [x,y,z]=direction.map(v=>v/l),horizon=[.80,.91,1.02],zenith=[.24,.49,.86],ground=[.30,.28,.20];
 let colour=y>=0?mix(horizon,zenith,Math.pow(y,.48)):mix(horizon,ground,Math.min(1,-y*5));
 const cosine=x*axis[0]+y*axis[1]+z*axis[2],halo=Math.pow(Math.max(0,cosine),48)*.18,disk=Math.max(0,Math.min(1,(cosine-.997)/.002))*3.2;
 colour=colour.map((v,i)=>v+(halo+disk)*[1.,.83,.57][i]);return colour;
}
function create(T,renderer){
 const width=128,height=64,data=new Float32Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const longitude=((x+.5)/width-.5)*Math.PI*2,latitude=((y+.5)/height-.5)*Math.PI,c=Math.cos(latitude),rgb=radiance([c*Math.cos(longitude),Math.sin(latitude),c*Math.sin(longitude)]),offset=(y*width+x)*4;
  data.set([...rgb,1],offset);
 }
 const source=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType);source.mapping=T.EquirectangularReflectionMapping;source.colorSpace=T.LinearSRGBColorSpace;source.needsUpdate=true;
 const generator=new T.PMREMGenerator(renderer);try{const result=generator.fromEquirectangular(source);result.texture.userData.romanOutdoorEnvironment={width,height,sunDirection:axis.slice()};return result;}finally{generator.dispose();source.dispose();}
}
window.MundoRomanEnvironment=Object.freeze({radiance,create});
})();
