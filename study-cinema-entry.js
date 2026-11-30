/* Private regional cinemas: architectural support follows native bulb locations. */
(()=>{'use strict';
function build(T,parent,{style,shop,parts,box,part,mat,palette:P,local}){
 const premium=Boolean(shop.progress.premium),source=parts.find(p=>p.kind===(premium?'cinemaPremiereCanopy':'cinemaMarquee'));if(!source)return null;
 const ma=style==='marrakech',jp=style==='kyoto',s=premium?source.h/.44:1,g=new T.Group();parent.add(g);
 const c={x:source.x-shop.x,y:source.y,z:source.z-shop.z,w:source.w,h:source.h,d:source.d},front=c.z+c.d/2,under=c.y-c.h/2;
 g.name='regional-cinema-entrance';g.userData.cinemaEntry={style,premium,canopy:c,text:ma?'CINÉMA · سينما':jp?'映画館 · CINEMA':'CINEMA'};
 const accent=ma?0x256d63:jp?0x664b36:0x813748;
 const slab=box(g,jp?P.wood:P.stone,c.x,c.y,c.z,c.w,c.h,c.d,jp?'wood':'stone');slab.userData.cinemaCanopySupport=true;
 box(g,accent,c.x,c.y,front+.04*s,c.w,c.h*.66,.12*s,jp?'wood':'metal');
 if(premium){
  const columns=parts.filter(p=>p.kind==='cinemaPremiereColumn'),base=columns.length?Math.min(...columns.map(p=>p.y-p.h/2)):0;
  box(g,P.stone,c.x,base/2,c.z,c.w+.36*s,base,c.d+.28*s,'stone');
  for(const column of columns){const x=column.x-shop.x,z=column.z-shop.z,height=under-base;
   box(g,jp?P.wood:P.stone,x,base+height/2,z,column.w,height,column.d,jp?'wood':'stone');
   box(g,P.stone,x,base+.07*s,z,.43*s,.14*s,.43*s,'stone');
   box(g,jp?P.wood:P.stone,x,under-.08*s,z,.46*s,.16*s,.46*s,jp?'wood':'stone');
   if(jp)for(const side of [-1,1])box(g,P.wood,x+side*.16*s,under-.26*s,z,.40*s,.14*s,.18*s,'wood');
   if(ma)for(let i=0;i<5;i++)box(g,P.tile,x,base+.34*s+i*.48*s,z+column.d/2+.015*s,column.w*.72,.12*s,.04*s,'clay');
  }
  if(ma){
   const wall=new T.Group();wall.position.set(c.x,base,front-.22*s);g.add(wall);const n=c.w>6*s?3:1,bay=c.w/n,height=under-base;
   local.wall(wall,{w:c.w,h:height,depth:.20*s,color:P.stone,holes:Array.from({length:n},(_,i)=>({x:(i+.5-n/2)*bay,bottom:.03*s,w:bay-.36*s,h:height-.10*s,arch:true}))});
  }
  // Short posts sit on the real canopy slab; the larger sign is exclusive.
  for(const side of [-1,1])box(g,P.metal,c.x+side*c.w*.32,c.y+c.h/2+.22*s,front-.02*s,.07*s,.44*s,.07*s,'metal');
 }else{
  // Standard is a modest wall-mounted marquee with two return brackets.
  for(const side of [-1,1])box(g,P.metal,c.x+side*c.w*.35,under-.10,c.z-c.d*.28,.065,.20,Math.max(.16,c.d*.42),'metal');
 }
 const h=premium?1.0*s:c.h*.82,w=c.w*(premium?.76:.86),y=premium?c.y+c.h/2+.88*s:c.y,z=front+.12*s;
 const sign=box(g,accent,c.x,y,z,w,h,.09*s,jp?'wood':'metal');sign.userData.cinemaSignBacking=true;
 for(const side of [-1,1])box(g,ma?P.tile:0xd1ae6b,c.x,y+side*(h/2-.025*s),z+.05*s,w,.035*s,.035*s,'metal');
 let texture;
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=192;const ctx=canvas.getContext('2d');ctx.fillStyle='#'+accent.toString(16).padStart(6,'0');ctx.fillRect(0,0,1536,192);ctx.fillStyle='#fff0ca';ctx.font='bold '+(jp||ma?114:132)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(g.userData.cinemaEntry.text,768,102,1450);texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 }else{texture=new T.DataTexture(new Uint8Array([255,240,202,255]),1,1);texture.needsUpdate=true;}
 const face=new T.Mesh(new T.PlaneGeometry(w*.93,h*.80),new T.MeshStandardMaterial({map:texture,roughness:.58,emissive:0x261a0b,emissiveIntensity:.10,side:T.DoubleSide}));face.position.set(c.x,y,z+.055*s);face.castShadow=false;face.userData.cinemaReadableSign={text:g.userData.cinemaEntry.text};g.add(face);
 return g;
}
window.MundoStudyCinemaEntry=Object.freeze({build});
})();
