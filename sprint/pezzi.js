import {Mesh} from './spazio.js?v=5';
const ink='#381951',cream='#fff5d5';
function chevron(m,x,y,z,turn,scale,contrast){
  if(contrast){
    // Bake a solid arrow into the existing obstacle mesh. No new draw calls.
    const a=Math.cos(turn)*scale,b=Math.sin(turn)*scale;
    const point=(u,v,d)=>[x+a*u-b*v,y+b*u+a*v,z-d];
    for(const [w,d,color] of [[.346,.022,'#fffdf4'],[.312,.029,'#100e24']]){
      m.quad(color,point(-w,-w,d),point(w,-w,d),point(w,w,d),point(-w,w,d));
    }
    const arrow=(u,v)=>point(u,v,.042);
    m.triangle('#ffef4f',arrow(0,.27),arrow(-.25,.01),arrow(.25,.01));
    m.quad('#ffef4f',arrow(-.102,-.238),arrow(.102,-.238),arrow(.102,.02),arrow(-.102,.02));
    return;
  }
  for(const [t,col] of [[.14,ink],[.089,cream]]){
    const point=(u,v)=>[x+(Math.cos(turn)*u-Math.sin(turn)*v)*scale,y+(Math.sin(turn)*u+Math.cos(turn)*v)*scale,z+t*.06];
    for(const s of [-1,1]){
      m.quad(col,point(0,.132+t),point(.246*s,-.073+t),point(.246*s,-.073-t),point(0,.132-t));
    }
  }
}
function barrier(side,contrast){
  const m=new Mesh();
  m.box(ink,0,1.12,0,1.32,2.24,.63);
  m.box('#8339c6',0,1.12,-.05,1.22,2.11,.63);
  for(const x of [-.57,.57]){
    m.box('#b472ed',x,1.12,-.37,.053,2.06,.049);
    m.box(ink,x,.095,0,.24,.19,.91);
  }
  for(const y of [.35,1.91]){
    m.box('#f57b32',0,y,-.395,1.26,.24,.052);
    for(let i=-1;i<=1;i++){
      const x=i*.41;
      m.quad('#ffdf56',[x-.18,y-.115,-.43],[x+.04,y-.115,-.43],[x+.18,y+.115,-.43],[x-.04,y+.115,-.43]);
    }
  }
  m.box(ink,0,1.1,-.41,.84,.83,.078);
  m.box('#ffb018',0,1.1,-.46,.75,.73,.041);
  chevron(m,0,1.1,-.496,side*Math.PI/2,1.16,contrast);
  return m;
}
function planter(contrast){
  const m=new Mesh();
  m.box('#963454',0,.32,0,1.21,.64,.65);
  m.box('#fc6637',0,.35,-.044,1.15,.5,.65);
  m.box('#ffb644',0,.625,0,1.33,.11,.73);
  for(let i=-2;i<=2;i++){
    m.orb(i%2?'#19a785':'#58c245',i*.23,.727,0,.211,.185,.23,6,3);
    if(!(i%2))m.orb('#ff4855',i*.22,.83,-.12,.12,.1,.112,5,3);
  }
  chevron(m,0,.334,-.398,0,.94,contrast);
  return m;
}
function market(contrast){
  const m=new Mesh();
  m.box(ink,0,.4,0,1.28,.8,.68);
  m.box('#cc5344',0,.405,-.03,1.2,.72,.69);
  for(const y of [.12,.66])m.box('#ffb949',0,y,-.4,1.28,.075,.09);
  for(let i=-2;i<=2;i++)m.orb(i%2?'#ffbf2f':'#e83a54',i*.22,.8,0,.145,.143,.135,6,3);
  chevron(m,0,.39,-.44,0,1,contrast);
  return m;
}
function arch(festival,contrast){
  const m=new Mesh();
  for(const x of [-.666,.666]){
    m.box(ink,x,1.06,0,.081,2.12,.166);
    m.box('#ff9d26',x,.13,0,.115,.26,.23);
  }
  m.box(ink,0,1.62,0,1.41,.97,.43);
  m.box(festival?'#79238d':'#06778a',0,1.64,-.03,1.38,.915,.45);
  for(let j=0;j<7;j++){
    const c=j%2?cream:festival?'#ff5971':'#0bcaba';
    m.box(c,j*.202-.606,2.13,0,.202,.16,.68);
    m.box(c,j*.202-.606,2.025,-.28,.202,.19,.133);
  }
  chevron(m,0,1.55,-.28,Math.PI,1.15,contrast);
  return m;
}
function trace(){
  const m=new Mesh();
  for(const s of [-1,1]){
    const x=s*.133,z=s*.12;
    m.disc('#0a596c',x,.031,z,.10,.197);
    m.disc('#67fff0',x,.036,z,.076,.155);
    m.disc('#72fcff',x,.036,z-.24,.075,.047);
  }
  return m;
}
function gem(){
  const m=new Mesh();
  const rim=[[0,0,-.35],[.36,0,0],[0,0,.35],[-.36,0,0]];
  for(let i=0;i<4;i++){
    const a=rim[i],b=rim[(i+1)%4];
    m.triangle(i%2?'#ffffff':'#50fffe',a,b,[0,.44,0]);
    m.triangle(i%2?'#259dfd':'#5636dd',a,b,[0,-.42,0]);
  }
  return m;
}
function lantern(contrast){
  const m=arch(true,contrast);
  for(const x of [-.49,.49]){
    m.orb('#ff4729',x,1.58,-.34,.14,.22,.11,8,5);
    for(const y of [1.36,1.81])m.box('#ffce4d',x,y,-.34,.17,.055,.18);
  }
  return m;
}
function star(){
  const m=new Mesh();
  function tip(i,z,r){
    const a=i*Math.PI/5,k=(i%2?.54:1)*r;
    return [k*Math.sin(a),k*Math.cos(a),z];
  }
  for(let i=0;i<10;i++){
    const j=i+1;
    m.quad('#d96109',tip(i,-.06,.412),tip(j,-.06,.412),tip(j,.06,.412),tip(i,.06,.412));
    m.quad(i%2?'#ffa311':'#fff79c',tip(i,-.06,.412),tip(j,-.06,.412),tip(j,-.112,.32),tip(i,-.112,.32));
    m.triangle(i%2?'#ffbf05':'#ffe329',tip(i,-.112,.32),tip(j,-.112,.32),[0,0,-.196]);
  }
  return m;
}
// Three original gateways, each batched into a single static mesh.
function gateway(style){
  const m=new Mesh(),body=['#ffe2b1','#c23930','#30a19d'][style],trim=['#aa662d','#332044','#174668'][style];
  for(const side of [-1,1]){
    const x=side*2.7;
    m.box(body,x,2.4,0,.62,4.8,.94);
    m.box(trim,x,.39,0,.81,.78,1.14);
    m.box('#ffca49',x,4.2,0,.93,.24,1.1);
    m.box(trim,x,2.48,-.48,.24,2.87,.06);
    m.box('#fff2ad',x,2.48,-.53,.1,2.42,.05);
    if(style===1)m.box(trim,x,5.25,0,.38,.9,.51);
    else if(style===2)m.orb('#ffca49',x,5.12,0,.45,.62,.45,8,4);
    else for(let j=0;j<4;j++)m.box(body,side*(2.37-j*.11),4.12+j*.19,0,.27,.25,.85);
  }
  m.box(body,0,4.92,0,6.45,.68,.85);
  m.box(trim,0,5.28,0,style===1?7.04:6.62,.21,1.12);
  m.box('#ffcd45',0,4.68,-.46,6.49,.14,.08);
  if(style===1)m.box(body,0,4.1,0,6.6,.24,.46);
  if(style===2)m.orb('#20beb8',0,5.4,0,1.26,.78,.62,10,4);
  m.quad('#ffad17',[0,5.64,-.52],[.46,5.12,-.52],[0,4.58,-.52],[-.46,5.12,-.52]);
  return m;
}
export function props(stage,contrast=false){
  const shine=new Mesh(),shadow=new Mesh();
  shine.orb('#fff798',0,0,0,.045,.086,.045,4,3);
  shadow.disc('#4c395e',0,0,0,.49,.35);
  return {
    gates:[0,1,2].map(n=>stage.add(gateway(n))),lantern:stage.add(lantern(contrast)),
    gem:stage.add(gem()),trace:stage.add(trace()),market:stage.add(market(contrast)),
    festival:stage.add(arch(true,contrast)),pot:stage.add(planter(contrast)),awning:stage.add(arch(false,contrast)),
    left:stage.add(barrier(1,contrast)),right:stage.add(barrier(-1,contrast)),
    star:stage.add(star()),spark:stage.add(shine),shadow:stage.add(shadow)
  };
}
