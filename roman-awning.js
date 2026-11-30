/* Closed curved cloth panels with a sewn scalloped edge, in a unit envelope. */
(()=>{'use strict';
const profile=t=>.5-.9*t+.08*Math.sin(Math.PI*t);
const height=depth=>Math.min(.72,Math.max(.28,depth*.18));
function canopyGeometry(T){
 const positions=[],normals=[],uvs=[],indices=[],segments=10;
 for(const side of [1,-1])for(let i=0;i<=segments;i++){
  const t=i/segments,y=profile(t)-(side===-1?.10:0),n=new T.Vector3(0,side,-side*(-.9+.08*Math.PI*Math.cos(Math.PI*t))).normalize();
  for(const x of [-.5,.5]){positions.push(x,y,t-.5);normals.push(n.x,n.y,n.z);uvs.push(x+.5,t);}
 }
 const layer=(segments+1)*2;
 for(let i=0;i<segments;i++){const a=i*2,b=a+1,c=a+2,d=a+3;indices.push(a,c,b,b,c,d,a+layer,b+layer,c+layer,b+layer,d+layer,c+layer);}
 function face(a,b,c,d,normal){const offset=positions.length/3,points=[a,b,c,d],cross=new T.Vector3().subVectors(new T.Vector3(...b),new T.Vector3(...a)).cross(new T.Vector3().subVectors(new T.Vector3(...c),new T.Vector3(...a)));if(cross.dot(new T.Vector3(...normal))<0)points.reverse();for(const p of points){positions.push(...p);normals.push(...normal);uvs.push(p[0]+.5,p[2]+.5);}indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);}
 for(let i=0;i<segments;i++){const t=i/segments,u=(i+1)/segments;for(const x of [-.5,.5])face([x,profile(t),t-.5],[x,profile(t)-.1,t-.5],[x,profile(u)-.1,u-.5],[x,profile(u),u-.5],[Math.sign(x),0,0]);}
 for(const t of [0,1])face([-.5,profile(t),t-.5],[.5,profile(t),t-.5],[.5,profile(t)-.1,t-.5],[-.5,profile(t)-.1,t-.5],[0,0,t===0?-1:1]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeBoundingBox();return g;
}
function valanceGeometry(T){const s=new T.Shape();s.moveTo(-.5,.5);s.lineTo(.5,.5);s.lineTo(.5,-.4);s.quadraticCurveTo(0,-.6,-.5,-.4);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:1,steps:1,bevelEnabled:false,curveSegments:12});g.translate(0,0,-.5);g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));g.computeBoundingBox();return g;}
window.MundoRomanAwning=Object.freeze({profile,height,canopyGeometry,valanceGeometry});
})();
