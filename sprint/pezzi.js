import {Mesh} from './spazio.js?v=9';
import {ROOF,CLIMB,EDGE,TRAM,rampHeight} from './corsa.js?v=28';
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

// The underpass has only 2.4 m of headroom. One mirrored streetcar
// serves both tracks. Its arrow always points towards the middle lane.
export function express(contrast){
  const m=new Mesh(),red='#cc2446',navy='#151637',gold='#ffb329';
  const face=(c,x,y,w,h,z)=>m.quad(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  m.floor('#1e172c',0,.055,1.22,1.35,2.52);
  m.box(navy,0,.24,1.2,1.13,.34,2.23);
  m.box(red,0,1.18,1.22,1.31,1.82,2.44);
  m.box('#ffcf7e',0,1.69,1.22,1.33,.75,2.46);
  m.box(navy,0,2.11,1.22,1.39,.13,2.54);
  m.box(red,0,2.21,1.22,1.21,.1,2.37);
  m.box(gold,0,1.2,1.22,1.34,.073,2.46);
  m.box(navy,0,.285,0,1.36,.16,.17);
  for(const s of [-1,1]){
    for(const z of [.43,1.22,2.01])m.box('#226388',.668*s,1.69,z,.035,.61,.65);
    const x=s*.307;
    face(navy,x,1.69,.583,.656,-.019);
    face('#288cbb',x,1.69,.507,.58,-.026);
    m.quad('#99f7ee',[x-.244,1.57,-.03],[x-.244,1.76,-.03],[x+.244,1.94,-.03],[x+.244,1.75,-.03]);
    face(gold,s*.514,.61,.23,.27,-.036);
    face('#ffffde',s*.514,.61,.16,.19,-.04);
    face('#ffc958',s*.52,1.07,.2,.08,-.034);
  }
  face(cream,0,.84,.784,.814,-.046);
  face(navy,0,.84,.704,.727,-.056);
  chevron(m,0,.84,-.071,-Math.PI/2,1.06,contrast);
  return m;
}
export function track(){
  const m=new Mesh(),start=5,end=TRAM+5;
  // Short sleepers and rail sections follow the shader's bends.
  for(let z=start;z<end;z+=2){
    const len=Math.min(2,end-z);
    m.floor('#2e244e',0,.041,z+len/2,1.15,len);
    for(const s of [-1,1])m.floor('#fff1bd',s*.39,.051,z+len/2,.081,len);
  }
  for(let z=start+.6;z<end;z+=1.3)m.floor('#8f6763',0,.046,z,1.14,.28);
  for(const s of [-1,1]){
    for(const z of [20.2,21.6,23]){
      const x=.1,w=.32;
      m.quad('#fff27b',[x-w,.058,z+s*.47],[x,.058,z+s*.47],[x+.4,.058,z],[x+.4-w,.058,z]);
    }
  }
  return m;
}
// A faceted lightning bolt inside a hollow diamond. A single mesh at all
// detail levels, with the same silhouette as the choice below the road.
export function railBolt(contrast=false){
  const m=new Mesh(),navy=contrast?'#09051c':'#2e114c';
  const diamond=(r,z)=>[[0,r,z],[r*.79,0,z],[0,-r,z],[-r*.79,0,z]];
  const edge=(c,ra,rb,a,b)=>{
    const outer=diamond(ra,a),inner=diamond(rb,b);
    for(let i=0;i<4;i++){
      const n=(i+1)%4;
      m.quad(c,outer[i],outer[n],inner[n],inner[i]);
    }
  };
  edge(navy,.758,.758,.085,0);
  edge(navy,.758,.612,0,0);
  edge('#85fff3',.714,.656,-.01,-.01);
  const corners=[[-.01,.57],[.28,.57],[.062,.116],[.31,.116],[-.26,-.59],[-.044,-.075],[-.303,-.075]];
  for(const [scale,z,top,bottom] of [[1.14,-.024,navy,navy],[1,-.052,'#fff686','#ffb019']]){
    const p=corners.map(([x,y])=>[x*scale,y*scale,z]);
    m.quad(top,p[0],p[1],p[2],p[6]);
    m.quad('#ffdd18',p[6],p[2],p[3],p[5]);
    m.triangle(bottom,p[3],p[4],p[5]);
  }
  return m;
}
export function ticket(){
  const m=star();
  const point=(i,r,z)=>[Math.cos(i*Math.PI/8)*r,Math.sin(i*Math.PI/8)*r,z];
  for(let i=0;i<16;i++){
    m.triangle('#124169',[0,0,.07],point(i,.48,.07),point(i+1,.48,.07));
    m.quad(i%2?'#73f9ef':'#fffbc8',point(i,.438,.066),point(i,.51,.066),
      point(i+1,.51,.066),point(i+1,.438,.066));
  }
  return m;
}

// A ribbon floats at waist height between two pavement bollards. The
// yellow top chevron and blue bottom chevron remain distinct in monochrome.
// Bake both choices into one draw, repeated only in the occupied lanes.
// One hollow, bevelled gold hoop for both gates. The open centre
// keeps the next gesture and the skyline visible on a small display.
export function roofRing(contrast=false){
  const m=new Mesh(),n=20;
  const point=(i,r,z)=>[.66*r*Math.cos(2*Math.PI*i/n),r*Math.sin(2*Math.PI*i/n),z];
  for(let i=0;i<n;i++){
    const band=(outer,front,inner,back,color)=>m.quad(color,
      point(i,outer,front),point(i+1,outer,front),point(i+1,inner,back),point(i,inner,back));
    const edge=contrast?'#090620':'#54235b';
    band(1,.05,.956,-.018,edge);
    band(.956,-.018,.86,-.05,contrast?'#ffeb18':i%5===1?'#fffbd1':i<10?'#ffdf40':'#ff9b0a');
    band(.86,-.05,.816,-.025,'#ffffe4');
    band(.816,-.025,.816,.05,edge);
  }
  for(const s of [-1,1]){
    const x=s*.587;
    m.quad(ink,[x-.115,0,-.06],[x,.20,-.06],[x+.115,0,-.06],[x,-.20,-.06]);
    m.quad('#69fff8',[x-.075,0,-.07],[x,.135,-.07],[x+.075,0,-.07],[x,-.135,-.07]);
  }
  return m;
}
export function ribbonPanel(contrast=false){
  const m=new Mesh(),rim=contrast?'#0c0622':ink;
  const panel=(color,x,y,w,h,z)=>m.quad(color,[x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z]);
  m.floor('#443757',0,.042,0,1.4,.29);
  for(const s of [-1,1]){
    const x=.66*s;
    m.box(rim,x,.54,0,.086,1.08,.115);
    panel('#ffb435',x,.55,.0285,.50,-.076);
    m.box(rim,x,.076,0,.14,.15,.25);
    panel('#ffea8b',x,1.095,.059,.0615,-.076);
  }
  panel(rim,0,.955,.685,.1225,-.045);
  panel('#e32158',0,.955,.677,.092,-.055);
  for(const s of [-1,1]){
    for(const x of [.33,.53]){
      const p=(u,v)=>[s*(x+u),.955+v,-.067];
      m.quad('#ffe571',p(-.086,-.091),p(.017,-.091),p(.086,.091),p(-.017,.091));
    }
    const y=.955+.29*s;
    // The points face away from the band, toward their respective routes.
    const tip=(x,d,z)=>[x,y+s*d,z];
    for(const [w,h,z,col] of [[.35,.245,-.078,rim],[.309,.202,-.086,s>0?'#ffcd32':'#56edf7']]){
      m.quad(col,tip(-w,-h,z),tip(w,-h,z),tip(w,.05,z),tip(-w,.05,z));
      m.triangle(col,tip(-w,.05,z),tip(w,.05,z),tip(0,h+.062,z));
    }
    for(const q of [-1,1])m.quad(rim,tip(0,.15,-.096),tip(.226*q,.027,-.096),
      tip(.226*q,-.103,-.096),tip(0,.014,-.096));
  }
  return m;
}

// One strip of inlaid tiles on the open lane. Leave space between the
// bands for the asphalt, the runner's shadow and the blue ghost marks.
export function launchTiles(contrast=false){
  const m=new Mesh(),rim=contrast?'#0c0622':'#4b236d';
  for(let i=0;i<8;i++){
    const z=-1.42*i;
    for(const side of [-1,1]){
      const x=side*.51;
      m.floor(rim,x,.016,z,.163,1.34);
      m.floor(contrast?'#ffeb33':i%2?'#ffbd26':'#ffee85',x,.02,z,.095,1.23);
      m.floor('#fffde5',x,.023,z+.45,.095,.15);
    }
    const diamond=(color,y,w)=>m.quad(color,[0,y,z+.38],[w,y,z],[0,y,z-.38],[-w,y,z]);
    diamond(rim,.018,.25);
    diamond(contrast?'#fff':i%2?'#90fffa':'#ffce2d',.022,.15);
  }
  return m;
}

// A single indexed mesh per direction, shared by all 24 cities. The
// feathers and the arrow stay readable with colour and motion disabled.
export function wingStar(up,contrast=false){
  const m=star(),rim=contrast?'#110629':'#441058';
  for(let i=0;i<16;i++){
    const p=(n,r,z)=>[Math.cos(n*Math.PI/8)*r,Math.sin(n*Math.PI/8)*r,z];
    m.triangle(rim,[0,0,.092],p(i,.46,.092),p(i+1,.46,.092));
    m.quad(i%2?'#ff8b37':'#fff895',p(i,.403,.081),p(i,.441,.081),p(i+1,.441,.081),p(i+1,.403,.081));
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const y=.18-i*.148,x=.68-i*.061,z=.12+i*.018;
      const p=(u,v,d=0)=>[s*u,y+v,z-d];
      m.quad(rim,p(.28,.067),p(x,.237),p(x-.093,-.012),p(.28,-.152));
      m.quad(i%2?'#8ff5ff':'#fffdeb',p(.3,.03,.01),p(x-.057,.17,.01),
        p(x-.117,.019,.01),p(.30,-.108,.01));
    }
  }
  chevron(m,0,up?-.79:.79,-.08,up?0:Math.PI,1.05,contrast);
  return m;
}

// A hanging street bell. The clapper just clears the head on a normal
// stride. Bake the enamel and the double rim into a single small mesh.
export function streetBell(contrast=false){
  const m=new Mesh(),rim=contrast?'#0c0622':ink;
  const gold=contrast?'#ffeb35':'#ffb00e',shine='#fff3a2';
  // Pivot at the top so the body swings away on contact.
  m.shape(rim,[[-1.05,0],[-1.05,.14],[-.92,.17],[-.83,.11]],8);
  m.shape('#ff6243',[[-1.03,.095],[-.95,.148],[-.89,.129]],8);
  m.shape(rim,[[-.91,0],[-.91,.54],[-.78,.57],[-.74,.50]],12);
  m.shape(gold,[[-.88,.56],[-.81,.57],[-.76,.49],[-.62,.415],[-.36,.38],[-.19,.297],[-.115,.15]],12);
  m.shape(shine,[[-.83,.577],[-.785,.55]],12);
  m.shape(rim,[[-.69,.46],[-.66,.443]],12);
  m.shape(shine,[[-.19,.30],[-.13,.248],[-.10,.14]],12);
  m.shape(rim,[[-.105,.18],[-.05,.18],[-.05,.075],[.024,.075]],8);
  m.orb('#15d2c8',0,.024,0,.123,.12,.1,8,4);
  // A star instead of a barrier chevron. Passing underneath is safe.
  m.orb(rim,0,-.441,-.375,.265,.265,.068,10,3);
  const point=i=>{
    const angle=Math.PI*i/5,r=i%2?.1:.22;
    return [Math.sin(angle)*r,-.441+Math.cos(angle)*r,-.454];
  };
  for(let i=0;i<10;i++)m.triangle('#fff674',[0,-.441,-.454],point(i),point(i+1));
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
// The opposite gesture lives on a gold-trimmed market stall. The
// three enamel stars and the lane stripe are part of the same mesh.
export function prizeStall(slide,contrast=false){
  const m=new Mesh(),night=contrast?'#110e2d':'#40165e';
  const gold='#ffc331',badge=slide?2.54:.986,depth=slide?0:-.43;
  if(slide){
    for(const x of [-.65,.65]){
      m.box(night,x,1.08,0,.1,2.16,.19);
      m.box(gold,x,1.06,-.113,.047,2.08,.025);
      m.box('#804427',x,.13,0,.15,.26,.24);
    }
    m.box(night,0,1.62,0,1.4,.95,.46);
    m.box('#107776',0,1.62,-.226,1.26,.78,.045);
    for(let i=-3;i<=3;i++){
      const x=i*.2,c=i%2?gold:cream;
      m.quad(c,[x-.1,1.98,-.49],[x+.1,1.98,-.49],[x+.1,2.35,.17],[x-.1,2.35,.17]);
      m.triangle(c,[x-.1,1.98,-.49],[x,1.89,-.49],[x+.1,1.98,-.49]);
    }
    m.box(gold,0,1.18,-.265,1.31,.074,.054);
    chevron(m,0,1.565,-.31,Math.PI,1.21,contrast);
  }else{
    m.box(night,0,.42,0,1.32,.81,.77);
    m.box('#a73463',0,.42,-.39,1.21,.66,.048);
    for(const y of [.099,.746])m.box(gold,0,y,-.436,1.32,.074,.065);
    for(const x of [-.51,.51])m.box('#16daca',x,.4,-.426,.073,.55,.033);
    chevron(m,0,.39,-.49,0,1.04,contrast);
  }
  if(slide)for(const s of [-1,1])m.box(night,s*.53,2.2,0,.046,.62,.06);
  m.box(gold,0,badge,depth,1.39,.55,.115);
  m.box(night,0,badge,depth-.06,1.32,.48,.052);
  for(const x of [-.425,0,.425]){
    const tip=i=>{
      const a=i*Math.PI/5,k=(i%2?.5:1)*(x?.19:.228);
      return [x+k*Math.sin(a),badge+k*Math.cos(a),depth-.102];
    };
    for(let i=0;i<10;i++)m.triangle(i%2?'#ffbf05':'#fff79c',tip(i),tip(i+1),[x,badge,depth-.156]);
  }
  for(const side of [-.55,.55])m.floor(gold,side,.024,-2.62,.071,5.24);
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
// A single static model per fork. The inlaid diamonds belong to the
// street. Leave the centre of the obstacle clear for the gesture sign.
function crystalPath(){
  const m=new Mesh();
  const strip=(x,w,y,near,far,color)=>m.quad(color,[x-w,y,near],[x+w,y,near],[x+w,y,far],[x-w,y,far]);
  strip(0,.62,.016,-6.7,0,'#083052');
  strip(0,.53,.022,-6.7,0,'#04667a');
  for(const side of [-.56,.56])strip(side,.035,.027,-6.7,0,'#51ffef');
  for(const z of [-5.8,-3.85,-1.9]){
    m.quad('#a2fffe',[-.31,.029,z],[0,.029,z+.62],[.31,.029,z],[0,.029,z-.62]);
    m.quad('#075678',[-.17,.034,z],[0,.034,z+.34],[.17,.034,z],[0,.034,z-.34]);
  }
  return m;
}
function crystalSign(){
  const m=new Mesh(),y=0;
  const top=[0,y+.58,0],bottom=[0,y-.58,0],left=[-.47,y,0],right=[.47,y,0],mid=[0,y,-.06];
  m.quad(ink,[0,y+.72,.035],[.62,y,.035],[0,y-.72,.035],[-.62,y,.035]);
  m.triangle('#fffdeb',left,top,mid);
  m.triangle('#53ffff',top,right,mid);
  m.triangle('#00c9ff',left,bottom,mid);
  m.triangle('#5842dc',bottom,right,mid);
  return m;
}
// The last arch changes only after both pickups. Lights stay on its
// outside edges to keep the lanes and the last hazard unobstructed.
function crownGate(){
  const m=new Mesh();
  // These lights face the runner for the entire approach. Draw one face
  // per bulb, with a small depth offset from the trim.
  function light(c,x,y,z,w){
    m.quad(c,[x-w,y-w,z],[x+w,y-w,z],[x+w,y+w,z],[x-w,y+w,z]);
  }
  for(const s of [-1,1]){
    const x=2.69*s;
    m.box('#361365',x,2.4,-.625,.4,4.68,.06);
    for(let i=0;i<8;i++)light(i%2?'#ffcd22':'#fff79d',x,.37+i*.54,-.693,.115);
  }
  m.box('#321555',0,4.97,-.72,6.12,.65,.1);
  m.box('#ffb324',0,4.97,-.786,5.95,.49,.032);
  for(let i=-5;i<=5;i++)if(Math.abs(i)>1)light('#fffac2',i*.515,4.98,-.833,.105);
  for(const [w,z,c] of [[1.17,-.87,ink],[1,-.89,'#ffb318'],[.82,-.91,'#ffe85c']]){
    const p=(x,y)=>[x*w,5+y*w,z];
    m.quad(c,p(-.77,-.72),p(.77,-.72),p(.91,.18),p(-.91,.18));
    m.triangle(c,p(-.64,.15),p(.64,.15),p(0,1.05));
    for(const s of [-1,1])m.triangle(c,p(s*.12,0),p(s*.86,-.25),p(s*1.12,.83));
  }
  m.quad('#1c406b',[0,5.52,-.96],[.36,5,-.96],[0,4.48,-.96],[-.36,5,-.96]);
  m.quad('#52ffed',[0,5.32,-.99],[.22,5,-.99],[0,4.68,-.99],[-.22,5,-.99]);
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
// Two banks of light around the runner's feet. One small mesh, no
// post-processing or transparent particle pass on the phone.
function halo(){
  const m=new Mesh();
  const point=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
    if(i%8===7)continue;
    const r=.68;
    m.quad('#153a91',point(a,r-.085,0),point(a,r+.06,0),point(b,r+.06,0),point(b,r-.085,0));
    m.quad(i%8===0?'#fffad1':'#4cfff8',point(a,r-.06,.009),point(a,r+.035,.009),point(b,r+.035,.009),point(b,r-.06,.009));
    if(i%2!==0)m.quad('#fffef6',point(a,r+.125,.006),point(a,r+.15,.006),point(b,r+.15,.006),point(b,r+.125,.006));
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
// The smaller star stays attached to the collectible. A single mesh
// keeps the draw count unchanged on low-power WebGL devices.
export function twinStar(){
  const m=star(),center=[.27,.23,-.196];
  const tip=(i,r,z)=>{
    const a=i*Math.PI/5,k=(i%2?.54:1)*r;
    return [.27+k*Math.sin(a),.23+k*Math.cos(a),z];
  };
  for(let i=0;i<10;i++){
    m.quad(ink,tip(i,.26,-.151),tip(i+1,.26,-.151),tip(i+1,.196,-.172),tip(i,.196,-.172));
    m.triangle(i%2?'#59fff2':'#edffff',tip(i,.196,-.172),tip(i+1,.196,-.172),center);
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
// The three pieces share the simulation's local Z units. The facade and
// the floor of the upper road leave the camera free under the arches.
function incline(){
  const m=new Mesh();
  const line=(x,t,h=0)=>[x,.026+rampHeight(t)+h,t];
  for(let i=0;i<CLIMB;i++){
    const strip=(a,b,h,c)=>m.quad(c,line(a,i,h),line(b,i,h),line(b,i+1,h),line(a,i+1,h));
    strip(-.69,.69,0,i%2?'#069194':'#087b86');
    for(const s of [-1,1]){
      const x=s*.69;
      m.quad(i%2?'#482464':'#553472',line(x,i),line(x,i+1),[x,0,i+1],[x,0,i]);
      strip(s*.58,x,.018,i%2?'#ffcd32':'#fff0a5');
      if(i===1||i===3||i===5||i===7){
        m.quad('#ffffdb',line(0,i+.38,.038),line(.43*s,i,.038),
          line(.43*s,i+.39,.038),line(0,i+.82,.038));
      }
    }
  }
  return m;
}
function arcadeTop(style){
  const m=new Mesh();
  const n=EDGE-CLIMB,mid=CLIMB+n/2;
  m.floor('#076473',0,ROOF,mid,4.6,n);
  for(let j=CLIMB;j<EDGE;j++){
    const shade=style===1?['#77395d','#903d60']:style===2?['#225694','#2564a7']:['#12908e','#159b96'];
    m.floor(shade[j%2],0,ROOF+.017,j+.5,4.28,.97);
    for(const s of [-1,1]){
      if(j%2)m.floor('#afffe7',s*.71,ROOF+.031,j+.47,.051,.77);
      m.floor(j%2?'#ffc42d':'#fff0ac',s*2.15,ROOF+.036,j+.5,.18,1);
    }
  }
  for(const s of [-1,1]){
    m.box('#244365',2.24*s,ROOF+.13,mid,.13,.28,n);
    m.box('#ffac2d',2.24*s,ROOF+.31,mid,.14,.08,n);
    for(const t of [CLIMB+.16,mid,EDGE-.16]){
      m.box(ink,2.24*s,ROOF+.55,t,.14,.75,.22);
      const x=2.24*s,y=ROOF+.98;
      if(style===1){
        // Squat silk lantern with a gilt band on either end.
        m.box('#ff5349',x,y,t,.32,.4,.32);
        for(const off of [-.21,.21])m.box('#ffcc42',x,y+off,t,.23,.05,.22);
        m.box('#ffefad',x,y,t-.17,.048,.29,.02);
      }else if(style===2){
        // Faceted blue tile finial.
        m.shape('#49f6e1',[[y-.21,.065,.09,x,t],[y,.22,.21,x,t],[y+.28,0,0,x,t]],5);
        m.box('#ffc546',x,y-.22,t,.32,.09,.26);
      }else{
        m.box('#fff27b',x,y,t,.186,.31,.25);
        m.box(ink,x,y+.18,t,.24,.055,.29);
      }
    }
  }
  return m;
}
function arcadeBase(){
  const m=new Mesh();
  const body='#ffc879',edge='#ad5360',blue='#362065',mid=(EDGE+CLIMB)/2;
  for(let t=CLIMB;t<EDGE;t++)m.floor('#484058',0,.024,t+.5,4.6,1);
  for(const s of [-1,1]){
    m.floor('#ffcc6d',s*2,.031,mid,.072,EDGE-CLIMB);
    for(let i=CLIMB+1;i<EDGE;i+=2)m.floor('#a9a0ba',s*.71,.032,i,.041,1);
    for(const t of [CLIMB+.25,mid,EDGE-.25]){
      const x=s*2.22;
      m.box(body,x,1.34,t,.34,2.68,.54);
      m.box(edge,x,.29,t,.42,.58,.7);
      m.box(blue,x,2.17,t,.47,.22,.71);
      m.box('#fff396',x,1.47,t-.292,.102,1.03,.024);
      m.quad(body,[x,1.92,t-.26],[x,2.67,t-.26],[s*1.52,2.65,t-.26],[s*1.91,2.39,t-.26]);
    }
    m.box('#ffa341',s*2.235,ROOF-.18,mid,.35,.36,EDGE-CLIMB);
  }
  return m;
}
function cornice(){
  const m=new Mesh();
  m.box('#47265e',0,ROOF-.2,0,4.63,.40,.32);
  m.box('#ffd15c',0,ROOF-.05,-.18,4.65,.105,.065);
  for(let i=-6;i<=6;i++){
    const x=i*.34,y=ROOF-.25;
    m.quad(i%2?'#ff9251':'#fff6b8',[x-.118,y,-.178],[x,y+.11,-.178],[x+.118,y,-.178],[x,y-.11,-.178]);
  }
  return m;
}
export function props(stage,contrast=false){
  const shine=new Mesh(),shadow=new Mesh(),cue=new Mesh();
  // Keep the sight line to the crystal clear between the two markers.
  for(const s of [-1,1]){
    const x=s*.48;
    cue.box('#ffb438',x,.89,0,.066,.52,.064);
    cue.box(ink,x,1.28,0,.47,.47,.082);
    chevron(cue,x,1.28,-.049,0,.70,contrast);
  }
  shine.orb('#fff798',0,0,0,.045,.086,.045,4,3);
  shadow.disc('#4c395e',0,0,0,.49,.35);
  return {
    jumpSign:stage.add(cue),ramp:stage.add(incline()),upper:[0,1,2].map(n=>stage.add(arcadeTop(n))),lower:stage.add(arcadeBase()),rim:stage.add(cornice()),
    trams:[1,-1].map(n=>stage.add(tram(n,contrast))),
    flags:stage.add(bunting()),fans:[0,1].map(n=>stage.add(supporters(n))),
    gates:[0,1,2].map(n=>stage.add(gateway(n))),lantern:stage.add(lantern(contrast)),
    fork:stage.add(crystalPath()),marker:stage.add(crystalSign()),crown:stage.add(crownGate()),
    halo:stage.add(halo()),gem:stage.add(gem()),trace:stage.add(trace()),market:stage.add(market(contrast)),
    festival:stage.add(arch(true,contrast)),pot:stage.add(planter(contrast)),awning:stage.add(arch(false,contrast)),
    left:stage.add(barrier(1,contrast)),right:stage.add(barrier(-1,contrast)),
    star:stage.add(star()),spark:stage.add(shine),shadow:stage.add(shadow)
  };
}

// A low stripe and two outward-facing pennants leave all three lanes open.
// The whole finish is a single mesh, shared by every run and every city.
export function finishLine(ramp=false){
  const m=new Mesh(),night='#241436',white='#fffcf4',gold='#ffd328',sea='#10ded1';
  if(ramp){
    m.floor(night,0,.026,0,1.34,.9);
    for(let i=0;i<4;i++)m.floor(white,(i-1.5)*.33,.032,(i%2?1:-1)*.215,.33,.43);
    return m;
  }
  m.floor(night,0,.026,0,4.68,.96);
  for(const s of [-1,1])m.floor(gold,0,.030,s*.443,4.68,.058);
  for(let i=0;i<12;i++){
    const x=(i-5.5)*.39;
    m.floor(white,x,.032,(i%2?1:-1)*.201,.39,.402);
  }
  for(const side of [-1,1]){
    const x=side*2.39;
    m.box(night,x,1.86,0,.095,3.69,.095);
    m.box(gold,x,3.73,0,.155,.13,.155);
    const flag=(x,y,w,h,z,color)=>m.quad(color,[x,y,z],[x+side*w,y,z],[x+side*w,y+h,z],[x,y+h,z]);
    flag(x,2.91,1.055,.75,-.049,night);
    flag(x,2.91,1.055,.085,-.055,sea);
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)if((i+j)%2===0)flag(x+side*(.064+i*.232),3.015+j*.196,.232,.196,-.06,white);
    m.box(gold,x,.36,0,.12,.43,.12);
    m.box(sea,x,.69,0,.12,.12,.12);
  }
  return m;
}
