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
// Enamel streetcar. Its front stays on the marked collision line.
// A single static model per direction includes wheels, lamps and route sign.
function tram(side,contrast){
  const m=new Mesh(),red='#cc2845',gold='#ffd063',glass='#2186a7';
  const face=(c,x,y,w,h,z)=>m.quad(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  m.floor('#403955',0,.02,1.08,1.37,2.38);
  m.box(ink,0,.24,1.08,1.24,.39,2.12);
  m.box(red,0,1.12,1.08,1.32,1.83,2.16);
  m.box('#fbe0a4',0,1.66,1.09,1.34,.83,2.19);
  m.box('#163059',0,2.13,1.09,1.4,.15,2.23);
  m.box('#4284a6',0,2.23,1.09,1.21,.11,2.1);
  m.box(gold,0,1.2,1.08,1.354,.08,2.2);
  m.box(ink,0,.28,-.04,1.38,.13,.14);
  for(const s of [-1,1]){
    for(const z of [.38,1.075,1.77])m.box('#203c5a',.667*s,1.67,z,.04,.62,.56);
    face(ink,s*.30,1.65,.55,.69,-.023);
    face(glass,s*.30,1.65,.49,.59,-.031);
    const x=s*.30;
    m.quad('#78d9dc',[x-.22,1.51,-.04],[x-.22,1.74,-.04],[x+.22,1.93,-.04],[x+.22,1.83,-.04]);
    face(gold,s*.515,.51,.19,.19,-.032);
    face('#ffffc4',s*.515,.51,.135,.13,-.04);
    // Folding pantograph above the roofline.
    m.quad(ink,[0,2.26,.48],[.055*s,2.26,.48],[.44*s,2.62,.48],[.375*s,2.62,.48]);
    m.quad(ink,[.375*s,2.62,.48],[.44*s,2.62,.48],[.065*s,2.89,.48],[0,2.89,.48]);
  }
  m.box(ink,0,2.9,.48,.8,.046,.048);
  face(cream,0,.79,.81,.76,-.044);
  face('#331951',0,.79,.74,.695,-.049);
  chevron(m,0,.79,-.063,side*Math.PI/2,1.08,contrast);
  return m;
}

// The string is high over the pavements, outside the runner's playable space.
function bunting(){
  const m=new Mesh(),palette=['#ff4353','#ffbd24','#08ccb5','#7943dc','#fff2c2'];
  const height=x=>4.64+.055*x*x;
  for(let i=0;i<15;i++){
    const x=(i-7)*.56,l=x-.28,r=x+.28;
    m.quad(ink,[l,height(l),0],[r,height(r),0],[r,height(r)+.036,0],[l,height(l)+.036,0]);
    m.triangle(palette[i%5],[l+.04,height(l),0],[r-.04,height(r),0],[x,height(x)-.56,.04]);
    if(i%3===0)m.triangle('#fffeda',[l+.18,height(l)-.08,-.012],[r-.18,height(r)-.08,-.012],[x,height(x)-.32,0]);
  }
  return m;
}
function supporters(variant){
  const m=new Mesh();
  for(let i=0;i<2;i++){
    const x=i?.34:-.34,skin=(i^variant)?'#ac6044':'#ffc487',top=(i^variant)?'#ff5573':'#18c4bb';
    const y=i?1.38:1.55,hair=i?'#39254f':'#7e3943';
    m.disc('#9c7783',x,.007,0,.32,.2,6);
    for(const side of [-1,1]){
      const foot=x+side*.105;
      m.box(ink,foot,.35,0,.15,.65,.16);
      m.box(cream,foot,.082,-.048,.165,.14,.245);
      const hand=x+side*.31,h=(side===1||!i)?y+.1:.78;
      m.quad(top,[x+side*.135,y-.33,0],[hand+.059,h,0],[hand-.059,h,0],[x+side*.186,y-.5,0]);
      m.box(skin,hand,h,0,.126,.14,.118);
    }
    m.box(top,x,(y+.31)*.5,0,.446,y-.87,.31);
    m.box(skin,x,y,0,.36,.404,.345);
    m.box(hair,x,y+.178,.008,.406,.164,.4);
    for(const a of [-.08,.08])m.box(ink,x+a,y,-.177,.043,.065,.016);
    m.box(cream,x,y-.092,-.177,.1,.036,.013);
    if(i)m.box(hair,x,y+.31,.02,.218,.2,.24);
    else m.box('#ffca21',x,y+.12,-.2,.43,.066,.24);
  }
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
    trams:[1,-1].map(n=>stage.add(tram(n,contrast))),
    flags:stage.add(bunting()),fans:[0,1].map(n=>stage.add(supporters(n))),
    gates:[0,1,2].map(n=>stage.add(gateway(n))),lantern:stage.add(lantern(contrast)),
    gem:stage.add(gem()),trace:stage.add(trace()),market:stage.add(market(contrast)),
    festival:stage.add(arch(true,contrast)),pot:stage.add(planter(contrast)),awning:stage.add(arch(false,contrast)),
    left:stage.add(barrier(1,contrast)),right:stage.add(barrier(-1,contrast)),
    star:stage.add(star()),spark:stage.add(shine),shadow:stage.add(shadow)
  };
}
