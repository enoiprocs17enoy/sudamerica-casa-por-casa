// A small stylized relief for the OSM point 8176574723, attributed to Jorge Marín.
// Geometry authored for the game. The width, height and pose are approximate.
(()=>{
'use strict';
function build(T){
 const root=new T.Group();root.name='burj-plaza-bronze';
 const pos=[],rgb=[],tint=new T.Color(),point=new T.Vector3();
 function merge(geo,color,x,y,z){
  const p=geo.attributes.position,index=geo.index;
  tint.setHex(color);
  for(let i=0;i<(index?.count??p.count);i++){
   point.fromBufferAttribute(p,index?index.getX(i):i);
   pos.push(point.x+x,point.y+y,point.z+z);
   rgb.push(tint.r,tint.g,tint.b);
  }
  geo.dispose();
 }
 const box=(c,x,y,z,w,h,d)=>merge(new T.BoxGeometry(w,h,d),c,x,y,z);
 const dark=0x493122,edge=0xa16a39;
 for(let j=0;j<3;j++)box(j===2?0xcebc99:0xb6a789,0,.085+j*.17,.30-j*.165,3.25-.022*j,.17,2.1-.35*j);
 for(const side of [-1,1]){
  box(dark,side*1.52,2.12,-.205,.134,3.22,.155);
  box(edge,side*1.52,.62,-.205,.245,.22,.28);
 }
 box(dark,0,3.81,-.205,3.174,.16,.155);
 // Layered tapered primaries and two shorter rows of bronze coverts.
 for(const side of [-1,1]){
  for(let row=0;row<3;row++){
   const count=11-row*2;
   for(let i=0;i<count;i++){
    const u=i/(count-1),x=.13+u*.36,y=1.83+.73*u;
    const dx=(.38+.96*Math.sin(u*1.94))*(1-row*.204);
    const dy=(2.18*u-.73)*(1-row*.26)+row*.07;
    const length=Math.hypot(dx,dy),nx=-dy/length,ny=dx/length;
    const shape=new T.Shape();
    const pt=(t,w)=>[side*(x+t*dx+nx*w),y+t*dy+ny*w+.23*t*(1-t)];
    shape.moveTo(...pt(0,-.045));
    shape.quadraticCurveTo(...pt(.6,-.19),...pt(1,0));
    shape.quadraticCurveTo(...pt(.66,.21),...pt(0,.045));
    shape.closePath();
    const feather=new T.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:true,bevelSegments:1,bevelSize:.014,bevelThickness:.018,curveSegments:4});
    merge(feather,[0x986135,0xc68a46,0xb2783c,0x875332][(row+i)%4],0,0,-.11+row*.081+i*.009);
   }
  }
  box(dark,side*1.03,3.8,-.064,.15,.13,.21);
  box(dark,side*.12,2.19,-.06,.185,.68,.22);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.45}));
 mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return root;
}
window.BurjArtwork=Object.freeze({build});
})();
