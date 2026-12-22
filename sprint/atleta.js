import {Mesh,pose} from './spazio.js?v=9';
import {LANE} from './strada.js?v=11';
const hair='#362052',lilac='#603795',skin='#ffad69',teal='#08e1cd',yellow='#ffbd17';
const white='#fff6d6',coral='#ff4d36',purple='#7d32ce',navy='#392779';
const pi=Math.PI,sin=Math.sin,cos=Math.cos;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};

// Choose once at upload time. Keep the jacket emblem and the outer
// silhouette of the head, spend fewer triangles on the smaller curves.
class LightMesh extends Mesh {
  orb(color,x,y,z,w,h=w,d=w,n=7,r=5){
    const small=Math.max(w,h,d)<.15;
    super.orb(color,x,y,z,w,h,d,Math.min(n,small?6:12),Math.min(r,small?4:7));
  }
  shape(color,rings,n=10){
    super.shape(color,rings,n<=10?Math.min(n,8):Math.min(n,12));
  }
}
// The jacket, headphones, soles and crest share one uniform. No texture
// downloads and no new draw calls. Only one set of meshes lives on the GPU.
export const colours=[
  {top:purple,trim:teal,hood:coral,belt:yellow,pants:navy,cuff:lilac},
  {top:'#ec3046',trim:'#ffef99',hood:'#69216a',belt:'#ffbe24',pants:'#491848',cuff:'#fa6a31'},
  {top:'#0367c4',trim:'#43ffcd',hood:'#01c6bc',belt:'#ffe275',pants:'#182e64',cuff:'#20dfcd'},
  {top:'#322161',trim:'#ffbf25',hood:'#dc2769',belt:'#ffc519',pants:'#241747',cuff:'#bf256d'}
];
function head(m,{trim:teal,belt:yellow},style){
  m.orb(skin,0,.005,.046,.255,.273,.245,14,9);
  m.orb(hair,0,.082,-.034,.292,.293,.277,16,10);
  m.orb(lilac,-.064,.244,-.1,.195,.122,.18,12,7);
  m.orb(hair,-.075,.218,-.141,.19,.128,.165,12,7);
  for(const s of [-1,1]){
    m.orb(skin,s*.25,-.035,.035,.065,.09,.052);
    m.orb(hair,s*.265,.003,-.012,.094,.143,.133);
    m.orb(teal,s*.302,.003,-.025,.08,.115,.114);
    m.orb(white,s*.347,.002,-.02,.043,.071,.07);
    m.orb('#12b1bb',s*.373,.005,-.018,.022,.054,.052);
    m.orb(hair,s*.11,-.004,.26,.024,.038,.019);
    m.orb(white,s*.11+.005,.008,.278,.008,.009,.005,4,2);
    m.orb('#f08062',s*.143,-.06,.233,.035,.017,.013,6,3);
  }
  for(let i=0;i<14;i++){
    const a=pi*i/14,b=a+pi/14;
    const ring=(t,z)=>[.31*cos(t),.012+.383*sin(t),z];
    m.quad(teal,ring(a,-.08),ring(b,-.08),ring(b,.035),ring(a,.035));
    m.quad('#0990a3',ring(a,-.08),ring(b,-.08),[.28*cos(b),.36*sin(b),-.079],[.28*cos(a),.36*sin(a),-.079]);
  }
  m.orb(yellow,-.04,.148,-.285,.113,.099,.097);
  // A smile and coloured headphone cups are visible in the fitting mirror.
  for(const s of [-1,1]){
    m.quad('#902d46',[0,-.116,.271],[s*.049,-.096,.269],[s*.049,-.108,.269],[0,-.132,.265]);
    if(style)m.orb(yellow,s*.377,.005,-.018,.021,.045,.045,6,3);
  }
  if(style===1){
    m.orb('#f62c41',0,.116,.216,.318,.053,.213,10,4);
    m.orb(yellow,0,.108,.306,.295,.032,.15,9,3);
  }else if(style===2){
    for(const s of [-1,1])for(let i=0;i<2;i++){
      const x=s*.34;
      m.triangle(i?white:teal,[x,.025-i*.086,-.072],[x,.198-i*.083,-.236],[x,.129-i*.086,.014]);
    }
  }else if(style===3){
    for(let i=0;i<10;i++){
      const p=(j,y,r)=>[r*sin(j*pi/5),y,r*cos(j*pi/5)];
      m.quad('#f29a19',p(i,.297,.226),p(i+1,.297,.226),p(i+1,.37,.242),p(i,.37,.242));
      m.triangle(i%2?'#ffcd21':'#ffed65',p(i,.37,.242),p(i+1,.37,.242),p(i+.5,.502,.257));
    }
    for(const s of [-1,1])m.orb('#0deacb',0,.362,s*.24,.039,.056,.02,6,3);
  }
  return m;
}
function jersey(m,{top:purple,trim:teal,hood:coral,belt:yellow},style){
  m.shape(purple,[[0,.165,.129],[.098,.177,.142],[.21,.154,.138],[.377,.204,.149],[.445,.206,.118],[.5,.1,.086]],14);
  m.shape(teal,[[.04,.173,.141],[.073,.181,.144]],14);
  m.orb(skin,0,.52,0,.102,.136,.092);
  m.orb(coral,0,.46,-.032,.218,.088,.148,12,6);
  m.orb(style?teal:'#ff7a28',0,.478,-.102,.184,.059,.093);
  // Raised gold M and roof on the running jacket.
  const path=(c,x,y,u,v,r)=>{
    const a=Math.atan2(v-y,u-x),dx=sin(a)*r,dy=-cos(a)*r;
    m.quad(c,[x+dx,y+dy,-.16],[x-dx,y-dy,-.16],[u-dx,v-dy,-.16],[u+dx,v+dy,-.16]);
  };
  for(const s of [-1,1]){
    if(style===1){
      for(let j=0;j<4;j++){
        const a=pi*(j+.5)/4;
        path(yellow,s*.098*sin(a),.28+.098*cos(a),s*.137*sin(a),.28+.137*cos(a),.014);
      }
    }else if(style===2){
      for(let j=0;j<3;j++){
        const h=.214+j*.074;
        path(j===1?white:teal,0,h-.038,s*.127,h+.032,.021);
      }
    }else if(style===3){
      m.triangle('#ffe970',[s*.096,.205,-.16],[s*.146,.373,-.16],[0,.21,-.16]);
      m.triangle(yellow,[s*.072,.205,-.161],[0,.403,-.161],[0,.205,-.161]);
      path('#ff9835',0,.19,s*.094,.19,.018);
    }else{
      path(yellow,0,.255,.079*s,.322,.023);
      path(yellow,.079*s,.339,.079*s,.188,.024);
      path(white,0,.392,.136*s,.296,.016);
    }
    if(style)m.triangle(teal,[0,.236,.153],[s*.106,.353,.152],[0,.306,.153]);
  }
  if(style===1)m.orb('#fff7ab',0,.28,-.163,.075,.075,.01,8,4);
  return m;
}
function kit(Model,style){
  const palette=colours[style];
  const {top:purple,trim:teal,hood:coral,belt:yellow,pants:navy,cuff}=palette;
  const pieces={head:head(new Model(),palette,style),body:jersey(new Model(),palette,style)};
  const make=name=>(pieces[name]=new Model());
  const waist=make('waist');
  waist.orb(navy,0,.009,0,.191,.122,.155,12,6);
  const thigh=make('thigh');
  thigh.shape(navy,[[-.446,.066,.076],[-.335,.076,.085],[-.136,.097,.113],[0,.087,.107]],10);
  thigh.orb(navy,0,-.418,0,.073,.085,.076);
  thigh.box(cuff,0,-.285,-.092,.039,.19,.01);
  const calf=make('calf');
  calf.shape(navy,[[-.42,.046],[-.34,.052],[-.187,.076],[-.08,.068],[0,.064]],10);
  calf.shape(teal,[[-.36,.055],[-.306,.06]],10);
  calf.shape(white,[[-.385,.057],[-.356,.057]],10);
  const foot=make('foot');
  foot.orb(white,0,-.058,.064,.094,.043,.17,10,5);
  foot.orb(coral,0,-.023,.067,.088,.061,.16,10,6);
  foot.orb(coral,0,.016,-.009,.087,.068,.084);
  foot.box(yellow,0,.012,-.093,.102,.04,.018);
  foot.orb('#e4773e',0,-.092,.069,.076,.012,.14,9,3);
  const upper=make('arm');
  upper.orb(purple,0,-.035,0,.084,.093,.092);
  upper.shape(purple,[[-.286,.054],[-.095,.079],[0,.082]],9);
  upper.shape(teal,[[-.202,.069],[-.136,.079]],9);
  upper.orb(purple,0,-.28,0,.058,.068,.059);
  const hand=make('wrist');
  hand.shape(cuff,[[-.227,.047],[-.084,.062],[0,.057]],9);
  hand.shape(yellow,[[-.23,.052],[-.18,.058]],9);
  hand.orb(skin,0,-.285,.013,.055,.086,.059);
  hand.orb(skin,-.034,-.267,.046,.034,.054,.035);
  const tail=make('tail');
  tail.shape(hair,[[.035,0,0],[0,.11,.102],[-.114,.134,.128,-.04],[-.242,.103,.119,-.062],[-.32,.08,.084,-.108],[-.37,0,0,-.205]],10);
  tail.orb(lilac,-.081,-.115,-.09,.064,.12,.04);
  return pieces;
}

// The foot travels back at road speed during ground contact, then curls
// up behind the knee. Periodic cubic interpolation keeps velocity continuous.
const heights=[.104,.104,.158,.36,.53,.49,.33,.15];
const depth=[.36,-.18,-.59,-.615,-.48,-.242,.049,.415];
const footAngle=[-.17,0,.47,.95,1.08,.75,.22,-.13];
function cycle(values,t){
  const u=t*8,i=Math.floor(u),s=u-i;
  const a=values[(i+7)%8],b=values[i],c=values[(i+1)%8],d=values[(i+2)%8];
  return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
}
export class Athlete {
  constructor(stage,light=false,style=0){
    this.stage=stage;
    this.Model=light?LightMesh:Mesh;
    this.wear(style);
  }
  wear(style){
    if(!Number.isInteger(style)||!colours[style])style=0;
    if(this.style===style)return;
    for(const [name,mesh] of Object.entries(kit(this.Model,style))){
      if(this[name])this.stage.drop(this[name]);
      this[name]=this.stage.add(mesh);
    }
    this.style=style;
  }
  draw(run,clock,reduced=false,pivot){
    const g=this.stage,phase=run.stride;
    const slide=ease(run.slide);
    const jump=ease(run.height*2.35+(run.drop?sin(pi*Math.min(1,run.drop/.56)):0));
    const move=ease(run.motion);
    const stride=move*(1-slide)*(1-jump),swing=cos(phase+.37)*stride;
    const breathing=sin(clock*3)*.011;
    const hipHeight=mix(.916+breathing,.867-.056*sin(phase*2+.44),stride);
    const y=run.height+mix(hipHeight,.18,slide),x=run.x*LANE;
    const sway=.022*sin(phase)*stride+.032*cos(clock*1.9)*(1-move);
    const rise=run.elevation||0,grade=Math.atan(run.slope||0)*stride;
    const hips=pose(x+sway,y+rise,0,0,.135*swing+.13*run.lean,0,pivot);
    g.draw(this.waist,hips);
    for(const s of [-1,1]){
      const t=(phase/(2*pi)+(s===1?.5:0))%1;
      // Two links of equal length solve the knee position in the leg's plane.
      let forward=mix(.03*s,cycle(depth,t),move);
      let up=mix(.104,cycle(heights,t),move);
      forward=mix(forward,s>0?.25:-.54,jump);
      up=mix(up,s>0?.62:.44,jump);
      forward=mix(forward,s===1?.82:.61,slide);
      up=mix(up,s===1?.128:.115,slide);
      // Allow the sole to roll from heel to toe without cutting into the road.
      const toe=cycle(footAngle,t)*stride+.39*jump-slide*.78-grade;
      const base=.11*cos(toe)+(toe>0?.219:-.106)*sin(toe);
      up=Math.max(up,base-run.height)+forward*grade;
      const down=y-run.height-up;
      const bend=Math.acos(Math.min(1,Math.hypot(forward,down)/.84));
      const pitch=bend+Math.atan2(forward,down);
      const thigh=pose(.098*s,0,0,-pitch,0,.046*s,hips);
      const shin=pose(0,-.42,0,2*bend,0,0,thigh);
      const shoe=pose(0,-.42,0,pitch-2*bend+toe,0,0,shin);
      g.draw(this.thigh,thigh);g.draw(this.calf,shin);g.draw(this.foot,shoe);
    }
    const absorb=sin(pi*(run.landing||0));
    // A clipped shoulder dips and the outside arm braces for one step.
    // Keep feet, camera and the collision path independent of this pose.
    const side=run.brushSide||0, age=run.clock-run.dodgeAt;
    const flinch=!reduced&&side&&age>=0&&age<.45?
      sin(pi*age/.45)*(1-slide)*(1-jump):0;
    const bank=-run.lean*.32-.21*flinch*side+.042*sin(phase)*stride+.037*sin(run.distance/29)*move;
    // The shoulders settle after the feet on landing.
    const chest=pose(x+sway,y+rise,0,.21*grade+.19*move+.095*jump-slide*1.28+.135*absorb+.32*flinch+.018*stride*sin(phase*2-.48),-.225*swing+.17*run.lean,bank,pivot);
    g.draw(this.body,chest);
    for(const s of [-1,1]){
      const angle=.19+.36*move-.99*s*swing+(.64*s-.4)*jump+.84*slide+breathing*3;
      const arm=pose(.207*s,.41,0,angle,0,s*(.164+.25*jump+.56*slide+flinch*(s===side ? .88 : .2)),chest);
      g.draw(this.arm,arm);
      const wrist=pose(0,-.28,0,-.64-.76*move+.15*s*swing+.68*slide,0,-.18*s,arm);
      g.draw(this.wrist,wrist);
    }
    const neck=pose(0,.762,.012,-.14*move+.64*slide+.035*stride*cos(phase*2),.16*swing+.18*cos(clock*2.4)*(1-move),-.42*bank,chest);
    g.draw(this.head,neck);
    const tail=pose(-.043,.161,-.325,.2+.8*move+.22*sin(phase*2-.6)*stride+.42*jump-.58*slide-.24*absorb,0,
      -.48+.45*stride*sin(phase-.65)+.13*sin(clock*3)+.69*run.lean,neck);
    g.draw(this.tail,tail);
  }
}
