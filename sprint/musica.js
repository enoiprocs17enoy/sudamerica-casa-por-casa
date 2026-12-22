import {Mesh} from './spazio.js?v=9';

const dark='#34204c',gold='#ffd352',ivory='#fff6cd',sea='#13b9c3';
const styles=[0,1,2,3,4,3,1,4,2,5,5,0,2,1,5,3,4,3,1,4,0,2,5,0];
// The three beats share a rhythm and a key with their city. No audio files.
const phrases=[[0,4,7],[0,2,7],[7,4,9],[0,3,7],[7,2,4],[0,5,9]];
export function pitchFor(city,n,course){
  // Echo the first stop in reverse. The middle note stays in key even
  // when the player takes the alternate chord, with no extra oscillators.
  if((course==='risposta'||course==='campane')&&city>=12){city-=12;n=2-n;}
  return 523.25*Math.pow(2,(phrases[styles[city]][n]+city%4-2)/12);
}
// Each city gets one small model in the same three-city cache as the street.
// The full width of the road stays open at every height the runner can reach.
export function monument(city){
  const m=new Mesh(),type=styles[city],second=city>=12;
  const wall=[second?'#cc5039':'#75424a','#f7a55f','#fff0c0','#cf3044',city===19?'#e0482b':'#dfb89d',ivory][type];
  const trim=[second?'#ffbb36':'#ffa666',second?'#046e9a':'#00868b','#bb554a',
    second?'#124561':'#331e50',city===19?'#933939':'#24678d',second?'#4b79b5':'#147f9f'][type];
  // The camera never goes behind the gate. Paint relief on its front
  // as two triangles, leaving volume only for the structural parts.
  function face(c,x,y,z,w,h){
    m.quad(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }
  function beam(c,x,y,u,v,w,z=-.55){
    const l=w*.5/Math.hypot(u-x,v-y),a=(y-v)*l,b=(u-x)*l;
    m.quad(c,[x+a,y+b,z],[u+a,v+b,z],[u-a,v-b,z],[x-a,y-b,z]);
  }
  function bar(c,y,w,h,d=1.04){m.box(c,0,y,0,w,h,d);}
  const arch=(c,rx,ry,y,width,z)=>{
    for(let i=0;i<16;i++){
      const point=(k,w)=>[Math.cos(k*Math.PI/16)*(rx+w),y+Math.sin(k*Math.PI/16)*(ry+w),z];
      m.quad(c,point(i,0),point(i+1,0),point(i+1,width),point(i,width));
    }
  };
  if(type===0){
    // Four lattice legs supporting a lookout, with a clear passage below.
    for(const s of [-1,1]){
      const foot=s*2.82;
      m.box(dark,foot,.26,0,1,.52,1.66);
      m.box(trim,foot,.55,0,.94,.13,1.58);
      for(const z of [-.61,.61]){
        const point=(i,edge)=>s*(2.76-.075*i-.022*i*i+edge*(.40-.023*i));
        for(let i=0;i<8;i++){
          const y=.62+i*.88;
          for(const d of [-1,1]){
            beam(wall,point(i,d),y,point(i+1,d),y+.88,.164,z);
            beam(trim,point(i,d),y,point(i+1,-d),y+.88,.068,z-.03);
          }
          if(z<0)beam(wall,point(i,1),y,point(i,-1),y,.096,z-.04);
        }
      }
    }
    arch(wall,2.38,1.92,2.4,.32,-.68);
    arch(trim,2.37,1.91,2.4,.08,-.70);
    bar(wall,4.78,5.45,.54,1.55);bar(trim,4.6,5.69,.13,1.66);
    bar(wall,7.58,2.43,.44);bar(trim,7.82,2.56,.09,1.18);
    m.shape(wall,[[7.74,.81,.65],[9.2,.43,.42],[12.6,.15,.15],[13,0,0]],4);
    bar(wall,12.1,.71,.24,.63);bar(gold,12.26,.68,.07,.63);
  }else{
    for(const s of [-1,1]){
      const x=2.77*s;
      m.box(wall,x,2.31,0,.82,4.62,.92);
      m.box(trim,x,.33,0,.94,.66,1.18);
      m.box(gold,x,.69,0,.94,.08,1.18);
      m.box(trim,x,4.07,0,.99,.29,1.11);
      for(let j=-1;j<=1;j++)face(type===5?'#eab989':trim,x+j*.19,2.35,-.497,.075,2.9);
      if(type===1||type===4){
        m.box(wall,x,5.15,0,1.24,2.08,1.17);
        face(trim,x,5.24,-.665,.61,1.35);
        for(const d of [-1,1])face(ivory,x+d*.138,5.25,-.705,.112,1.04);
        m.box(trim,x,6.18,0,1.4,.2,1.26);
        m.shape(type===1?sea:trim,[[6.25,.78,.70,x,0],[6.68,.58,.55,x,0],[type===1?7.04:7.78,0,0,x,0]],type===1?10:4);
        m.box(gold,x,type===1?7.09:7.81,0,.08,.51,.08);
      }
    }
    bar(trim,4.35,6.72,.24,1.07);bar(wall,4.78,6.42,.73);
    bar(gold,4.49,6.47,.085,1.16);
    if(type===1||type===2){
      arch(wall,2.37,1.29,3.1,.43,-.56);arch(trim,2.36,1.3,3.1,.12,-.59);
      arch(ivory,2.38,1.28,3.1,.035,-.60);
      for(let j=-5;j<=5;j++){
        face(type===1?trim:wall,j*.54,5.34,-.41,.28,.45);
        if(type===1)face(gold,j*.54,5.59,-.435,.32,.073);
      }
      if(type===2)bar(trim,5.61,6.51,.19,1.12);
    }else if(type===3){
      bar(trim,4.97,6.72,.17);
      for(const s of [-1,1]){
        beam(trim,0,5.68,s*2.9,5.19,.67,-.63);
        beam(trim,s*2.84,5.19,s*3.74,5.48,.5,-.63);
        beam(gold,0,5.39,s*2.9,4.9,.089,-.72);
        beam(gold,s*2.89,4.9,s*3.74,5.23,.089,-.72);
        for(const x of [1.73,2.28]){
          m.orb('#ff5931',x*s,3.79,0,.22,.38,.22,6,4);
          m.box(gold,x*s,3.35,0,.095,.24,.1);
        }
      }
    }else if(type===4){
      for(const s of [-1,1]){
        beam(trim,0,4.85,2.73*s,6.1,.13,-.68);
        for(let j=1;j<=5;j++)beam(trim,s*.43*j,4.87,s*.43*j,4.87+j*.194,.051,-.67);
      }
    }else{
      m.triangle(trim,[-3.38,5.12,-.58],[0,6.27,-.58],[3.38,5.12,-.58]);
      for(const s of [-1,1])beam(wall,0,6.27,s*3.56,5.13,.22,-.65);
      bar(wall,5.12,7.1,.17,1.36);
    }
  }
  for(let i=-5;i<=5;i++)if(i)face(i%2?gold:ivory,i*.407,4.83,-.855,.143,.143);
  // A small winged staff on each arch ties the route to its notes.
  const teal='#087385';
  m.box(dark,0,4.85,-.83,.77,.77,.18);
  face(teal,0,4.85,-.975,.69,.69);
  glyph(m,gold,.75,4.85,-1);
  return m;
}
function glyph(m,c,k,y,z){
  const point=(x,h)=>[k*x,y+k*h,z];
  const center=point(-.094,-.155);
  const ring=i=>point(-.094+.152*Math.cos(i*Math.PI/6),-.155+.112*Math.sin(i*Math.PI/6)+.036*Math.cos(i*Math.PI/6));
  for(let i=0;i<12;i++)m.triangle(c,center,ring(i),ring(i+1));
  m.quad(c,point(-.029,-.163),point(.06,-.163),point(.06,.301),point(-.029,.301));
  m.quad(c,point(.05,.301),point(.239,.212),point(.239,.065),point(.05,.162));
}
// A parade bass drum, seen head-on. Reflecting the model in X reverses
// the arrow as well, so every city shares a single vertex/index buffer.
export function paradeDrum(contrast=false){
  const m=new Mesh(),navy='#23163a',brass='#ffb82e',sun='#fff194',red='#dd2343';
  const face=(c,x,y,w,h,z)=>m.quad(c,[x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z]);
  const ring=(r,k,z)=>[r*Math.cos(k*Math.PI/8),1.285+r*Math.sin(k*Math.PI/8),z];
  m.disc('#533d55',0,.022,.38,.69,.62,8);
  m.box(navy,0,.255,.37,1.28,.21,.78);
  m.box(red,0,.525,.36,1.18,.43,.68);
  face(navy,0,.51,.603,.175,-.018);
  face(red,0,.51,.587,.142,-.034);
  for(let i=-1;i<=1;i++){
    const x=i*.362;
    m.quad(sun,[x-.16,.373,-.049],[x,.373,-.049],[x+.16,.648,-.049],[x,.648,-.049]);
  }
  face(brass,0,.307,.635,.032,-.032);
  for(const s of [-1,1]){
    m.box(navy,s*.458,.122,.42,.202,.24,.39);
    m.box(brass,s*.482,.83,.42,.098,.89,.16);
    const x=s*.48;
    m.quad(navy,[-s*.20,1.615,.4],[-s*.085,1.615,.4],[x+s*.055,2.24,.4],[x-s*.06,2.24,.4]);
    m.quad(brass,[-s*.15,1.615,.36],[-s*.08,1.615,.36],[x+s*.036,2.24,.36],[x-s*.03,2.24,.36]);
    m.orb(red,x,2.24,.385,.157,.157,.157,7,4);
    face(sun,x-.035,2.30,.046,.026,.23);
    for(let i=0;i<3;i++){
      const a=s*(.10+i*.18);
      m.triangle(i===1?'#36ecdd':sun,[a-.073,.235,-.043],[a+.073,.235,-.043],[a,.109,-.043]);
    }
  }
  for(let i=0;i<16;i++){
    const band=(color,r,t,z,k)=>m.quad(color,ring(r,i,z),ring(t,i,k),ring(t,i+1,k),ring(r,i+1,z));
    band(navy,.651,.663,.845,.76);
    band(i%2?'#ec2f50':'#a71647',.623,.623,.76,.116);
    m.triangle(brass,ring(.635,i,.716),ring(.635,i+.84,.121),ring(.635,i+1.02,.121));
    band(navy,.667,.667,.144,.045);
    band(i<8?sun:brass,.667,.602,.044,-.021);
    band(contrast?'#fff':red,.602,.503,-.021,-.021);
    m.triangle(contrast?'#0c0918':'#7b1131',[0,1.285,-.021],ring(.503,i,-.021),ring(.503,i+1,-.021));
  }
  const yellow=contrast?'#fff': '#ffdf35';
  face(yellow,-.141,1.285,.238,.116,-.036);
  m.triangle(yellow,[.42,1.285,-.037],[.012,1.665,-.037],[.012,.905,-.037]);
  return m;
}

export function token(bis=false){
  const m=new Mesh();
  const circle=(r,i,z)=>[r*Math.cos(i*Math.PI/8),r*Math.sin(i*Math.PI/8),z];
  for(let i=0;i<16;i++){
    const band=(c,r,k,z,t)=>m.quad(c,circle(r,i,z),circle(k,i,t),circle(k,i+1,t),circle(r,i+1,z));
    band(dark,.545,.545,.09,-.07);
    band(bis?(i<8?'#fff':'#52ffee'):i<8?'#fff5b9':gold,.545,.48,-.07,-.12);
    band(bis?'#003c57':'#3a1568',.48,.395,-.12,-.12);
    m.triangle(bis?'#065662':'#6027a8',[0,0,-.12],circle(.398,i,-.12),circle(.398,i+1,-.12));
  }
  glyph(m,'#fff78b',1.18,0,-.13);
  // Two gold chevrons distinguish the optional jump by shape as well
  // as colour. They are part of the third note's existing draw call.
  if(bis)for(const y of [.51,.91]){
    for(const side of [-1,1]){
      const x=side*.51;
      m.quad(dark,[0,y+.61,-.14],[x,y+.25,-.14],[x,y-.08,-.14],[0,y+.28,-.14]);
      m.quad(gold,[0,y+.54,-.15],[x*.89,y+.22,-.15],[x*.89,y+.04,-.15],[0,y+.36,-.15]);
    }
  }
  m.disc('#452379',0,-.924,0,.58,.64);
  m.disc('#ffc82f',0,-.913,0,.5,.56);
  m.disc('#582694',0,-.90,0,.365,.4);
  return m;
}

// A low, octagonal brass medallion. The joined notes and down arrow
// stay readable even without colour. One mesh for all cities.
export function doubleNote(){
  const m=new Mesh(),ink='#28133f';
  const point=(r,i,z)=>[r*Math.cos((i+.5)*Math.PI/4),r*Math.sin((i+.5)*Math.PI/4),z];
  for(let i=0;i<8;i++){
    const band=(c,r,z,k,d)=>m.quad(c,point(r,i,z),point(k,i,d),point(k,i+1,d),point(r,i+1,z));
    band(ink,.61,.09,.61,-.08);
    band(i<4?'#fffbd7':'#ffa111',.61,-.08,.54,-.13);
    band(ink,.54,-.13,.48,-.13);
    m.triangle(gold,[0,0,-.13],point(.48,i,-.13),point(.48,i+1,-.13));
  }
  const p=(x,y)=>[x,y,-.15];
  for(const a of [-.135,.24]){
    const y=a<0?-.195:-.12;
    const ring=i=>p(a-.105+.149*Math.cos(i*Math.PI/5),y+.116*Math.sin(i*Math.PI/5)+.028*Math.cos(i*Math.PI/5));
    for(let i=0;i<10;i++)m.triangle(ink,p(a-.105,y),ring(i),ring(i+1));
    m.quad(ink,p(a-.065,y),p(a+.043,y),p(a+.043,y+.42),p(a-.065,y+.42));
  }
  m.quad(ink,p(-.2,.09),p(.283,.165),p(.283,.303),p(-.2,.228));
  for(const s of [-1,1]){
    m.quad(ink,p(0,.52),p(s*.46,.84),p(s*.46,1.22),p(0,.92));
    m.quad('#fff473',[0,.62,-.166],[s*.38,.89,-.166],[s*.38,1.08,-.166],[0,.82,-.166]);
  }
  m.disc(ink,0,-.648,0,.62,.6,10);
  m.disc(gold,0,-.638,0,.52,.5,10);
  return m;
}

// One unit of road. The renderer stretches the same strip between
// successive beats, including the uneven rhythms in later cities.
export function melodyPath(chord=false){
  const m=new Mesh();
  const strip=(a,b,c)=>m.quad(c,[a,.019,0],[b,.019,0],[b,.019,1],[a,.019,1]);
  // Adjacent faces instead of decals to avoid flicker at low depth precision.
  const violet=chord?'#ffb608':'#56218a';
  strip(-.395,-.32,gold);
  strip(-.32,-.235,violet);
  strip(.235,.32,violet);
  strip(.32,.395,gold);
  for(const x of [-.235,.235]){
    let start=0,edge=0;
    function segment(color,end,side){
      m.quad(color,[0,.019,start],[x,.019,edge],[x,.019,side],[0,.019,end]);
      start=end;edge=side;
    }
    for(const z of [.24,.49,.74]){
      segment(violet,z,z-.08);
      segment(chord?dark:'#fff694',z+.065,z-.015);
    }
    segment(violet,1,1);
  }
  return m;
}
