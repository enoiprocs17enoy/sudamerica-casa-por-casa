import {Mesh,tone} from './spazio.js?v=9';
import {cities} from './citta.js?v=4';

export const LENGTH=9, LANE=1.42, ROAD=2.33;
const cream='#fff0ce',ink='#333050';

function palm(m,x,z,simple){
  m.box('#9a5945',x,1.93,z,.19,2.77,.19);
  for(let i=0;i<7;i++){
    const a=2*Math.PI*i/7,dx=.94*Math.cos(a),dz=.94*Math.sin(a),h=3.63-(i%3)*.18;
    const center=[x,3.21,z],end=[x+dx,h-.77,z+dz];
    const left=[x+dx*.6+dz*.23,h,z+dz*.6-dx*.23];
    const right=[x+dx*.6-dz*.23,h,z+dz*.6+dx*.23];
    m.triangle(i%2?'#41af83':'#7fc35c',center,left,right);
    m.triangle(i%2?'#167d67':'#46a552',left,end,right);
  }
  if(!simple)m.orb('#895239',x,3.12,z,.23,.22,.21,5,3);
}

function pavement(m,c,s,simple){
  const stone=c.night?'#958ab9':'#e9ccaa';
  m.box(stone,s*3.35,.04,0,2.04,.22,LENGTH);
  if(!simple)for(let i=0;i<6;i++){
    const z=i*1.5-3.75;
    m.box(i%2?stone:cream,s*2.445,.1,z,.23,.17,1.49);
    m.floor(tone(stone,.83),s*3.4,.155,z+.73,1.7,.032);
  }
  m.floor(tone(stone,.74),s*4,.157,0,.7,LENGTH);
}
function furniture(m,c,s,id,simple){
  if(id%2===0&&!simple){
    // Lamp on a fluted base, with a warm glass lantern.
    const x=s*2.95,z=-2.5;
    m.box(ink,x,.41,z,.24,.62,.24);
    m.box(ink,x,1.65,z,.1,2.6,.1);
    m.box('#ffa945',x,2.8,z,.18,.12,.18);
    m.box(ink,x,2.97,z,.47,.12,.47);
    m.box('#fff2a1',x,3.24,z,.34,.45,.34);
    m.box(ink,x,3.5,z,.49,.11,.49);
    m.shape(ink,[[3.53,.39,.39,x,z],[3.82,0,0,x,z]],4);
    for(const dir of [-1,1])m.box(ink,x-s*.17,3.25,z+dir*.17,.038,.49,.038);
  }
  if(id!==2){
    const x=s*3.05,z=id%2?-1.28:2.26;
    m.disc('#977688',x,.162,z,.66,.68);
    m.box('#a55742',x,.38,z,.8,.42,.8);
    m.box('#ef9656',x,.58,z,.88,.13,.88);
    if(c.palm){palm(m,x,z,simple);return;}
    m.box('#754152',x,1.3,z,.18,1.55,.18);
    const leaf=c.leaf;
    m.orb(leaf,x,2.39,z,.84,1.07,.83,6,4);
    if(simple)return;
    m.orb(tone(leaf,1.2),x-.18,2.9,z+.34,.68,.78,.76,6,4);
    m.orb(tone(leaf,1.06),x+.14,2.25,z-.58,.52,.62,.53,6,4);
  }
}
function house(m,c,s,id,simple){
  const {style,night,high,roof}=c;
  const italian=style==='italy',temple=style==='temple',island=style==='island';
  const courtyard=style==='riad'||style==='gulf';
  const wall=c.walls[id],trim=night?'#ada9ec':island?roof:cream;
  const base=4.18+(id===2?.52:0),b=(d,y,z,w,h,l,color)=>m.box(color,s*(base+d),y,z,w,h,l);
  const levels=high?4+id:style==='gulf'?3+id:temple||island?1+(id%2):2+(id%2),height=3.24+levels*2.42;
  const length=id===2?7.8:8.94;
  b(2,height*.5,0,4,height,length,wall);
  b(1.94,height,0,4.27,.23,length+.22,trim);
  b(1.94,3.05,0,4.31,.25,length+.12,trim);
  b(1.98,.31,0,4.1,.38,length+.05,tone(wall,.71));
  if(courtyard||island){
    b(-.08,height+.25,0,.26,.24,length,roof);
    if(!simple&&courtyard)for(let k=-5;k<=5;k++)b(0,height+.5,k*.68,.32,.54,.38,trim);
    if(island)b(.92,height+.45,1.9,1.87,.96,2.92,cream);
  }else if(!high&&!simple){
    const z=length/2+.24;
    const a=s*(base-.26),b1=s*(base+2),v=height+.12;
    const r=italian?1.13:1.88;
    m.quad(roof,[a,v,-z],[a,v,z],[b1,v+r,z],[b1,v+r,-z]);
    m.triangle(tone(wall,.91),[a,v,-z],[b1,v+r,-z],[s*(base+4.26),v,-z]);
    b(1.23,height+1.39,2.3,.65,2.2,.72,tone(wall,.78));
    b(1.23,height+2.55,2.3,.78,.16,.88,roof);
    if(style==='mansard')for(let k=-1;k<=1;k++){
      b(.49,height+.55,k*2.46,1.14,1.06,.93,cream);
      b(-.12,height+.54,k*2.46,.11,.8,.62,ink);
      b(.38,height+1.12,k*2.46,1.27,.14,1.2,roof);
    }
  }else if(high){
    b(2,height+.64,1,2.1,1.25,3,roof);
    b(1.85,height+2.3,1,.08,4,.08,ink);
    b(1.85,height+4.37,1,.19,.19,.19,'#ff553b');
  }
  const shop=island?roof:courtyard?'#148778':style==='plaza'?'#4ea7e2':
    ['#df4b53','#138b8d','#804898','#e87538'][id];
  const frame=night?'#482c68':'#3a4166';
  b(-.055,1.66,0,.13,2.59,length-.55,frame);
  for(const z of [-2.46,0,2.46]){
    b(-.14,1.63,z,.08,2.21,z?2.16:1.72,night?'#ffbf6a':'#5cb2ca');
    if(!simple){
      b(-.19,1.42,z,.055,1.59,z?2.16:1.72,night?'#f57c83':'#467aa0');
      b(-.22,1.56,z,.055,2.21,.084,frame);
      b(-.23,1.99,z,.055,.08,z?2.22:1.79,frame);
    }
  }
  for(const z of [-1.23,1.23])b(-.23,1.55,z,.22,2.76,.28,trim);
  for(let j=0;j<levels;j++){
    const y=4.42+j*2.42;
    const glass=night?(j%2?'#ffbc61':'#89e3ff'):style==='loft'?'#603d6b':temple?'#f5cb92':'#426089';
    if(temple)b(-.34,y-.97,0,.83,.21,length+.18,roof);
    if(style==='glass'||style==='bay')b(-.14,y-1.08,0,.38,.16,length,'#74dcff');
    for(let k=-1;k<=1;k++){
      const z=2.45*k;
      const casing=italian||island||style==='brick'?trim:tone(wall,.71);
      if(!simple)b(-.055,y,z,.135,1.77,1.38,casing);
      b(-.137,y,z,.058,1.48,1.12,glass);
      if(simple)continue;
      b(-.17,y+.34,z,.025,.66,1.08,night?'#ffe9a6':'#7ec0d2');
      b(-.185,y,z,.05,1.5,.075,trim);
      b(-.19,y-.78,z,.41,.13,1.61,trim);
      if(italian||island||style==='brick'){
        for(const d of [-1,1])b(-.12,y,z+.84*d,.17,1.53,.35,italian?'#207e78':roof);
      }
      if(courtyard){
        const x=s*(base-.18);
        for(let l=0;l<6;l++){
          const a=Math.PI*l/6,q=Math.PI*(l+1)/6;
          m.triangle(roof,[x,y+.42,z],[x,y+.42+.8*Math.sin(a),z+.68*Math.cos(a)],
            [x,y+.42+.8*Math.sin(q),z+.68*Math.cos(q)]);
        }
        b(-.22,y-.79,z,.32,.14,1.52,roof);
      }
      if(!high&&!temple&&!courtyard&&((j===0&&id%2===0)||k===0||style==='victorian')){
        b(-.39,y-.82,z,.7,.14,1.94,trim);
        b(-.68,y-.23,z,.08,.08,1.9,ink);
        for(let l=-2;l<=2;l++)b(-.66,y-.51,z+l*.44,.069,.6,.05,ink);
        b(-.62,y-.59,z,.23,.21,1.43,'#cc5e41');
        b(-.62,y-.43,z,.27,.15,1.48,'#249574');
        for(const d of [-1,1])b(-.67,y-.34,z+d*.44,.2,.17,.22,'#ff5362');
      }
    }
  }
  if(temple||style==='glass'){
    b(-.45,2.82,0,1.1,.22,length,roof);
    for(const z of [-3,-1,1,3]){
      b(-.82,2.51,z,.37,.69,.38,'#da3731');
      b(-.82,2.43,z,.4,.12,.41,'#ffc347');
    }
    for(const z of [-3.6,3.6])b(-.61,1.53,z,.28,2.82,.31,'#89342a');
  }else if(night){
    b(-.34,2.77,0,.72,.28,7.83,id%2?'#ff5890':'#59e8ef');
    b(-.54,4.52,3,.94,2.9,.26,'#341d5a');
    for(let j=0;j<3;j++)b(-.57,3.69+j*.82,2.84,.53,.55,.09,j===1?'#ffbd39':'#fb5daa');
  }else{
    const n=simple?1:13;
    for(let k=0;k<n;k++){
      const color=k%2?cream:shop;
      const end=length*.44,lo=-end+2*end*k/n,hi=lo+2*end/n;
      const x=s*(base-.2),u=s*(base-1);
      m.quad(color,[x,2.99,lo],[x,2.99,hi],[u,2.54,hi],[u,2.54,lo]);
      m.quad(tone(color,.85),[u,2.54,lo],[u,2.54,hi],[u,2.35,hi],[u,2.35,lo]);
    }
  }
}

export function street(city,variant,simple){
  const job=streetLayers(city,variant,simple);
  let frame=job.next();
  while(!frame.done)frame=job.next();
  return frame.value;
}
// Keep each detailed side and the upload in separate slices. The simpler
// distant buildings are small enough to finish in a single pass.
export function* streetLayers(city,variant,simple){
  const m=new Mesh();m.street=true;
  const c=cities[city],asphalt=c.road,line=c.night?'#fb93de':'#fff1c8';
  // The ground is always visible. Keep it in the middle so trimming
  // either edge still leaves one contiguous range of triangle indices.
  const left=(variant+1)%4;
  house(m,c,-1,left,simple);
  const cuts=m.cuts={ground:m.indices.length};
  m.floor(asphalt,0,0,0,9,LENGTH+.01);
  for(const s of [-1,1]){
    m.floor(tone(asphalt,.69),s*2.22,.006,0,.22,LENGTH);
    m.floor(line,s*2.08,.009,0,.061,LENGTH);
    for(const z of [-3,0,3])m.floor(line,s*LANE/2,.006,z,.052,1.44);
  }
  pavement(m,c,-1,simple);
  // Sunlight from the left. Long shadows reach into the road at an angle.
  m.quad(tone(asphalt,.87),[-2.1,.003,-4.5],[-.96,.003,-4.5],[-1.81,.003,.43],[-2.1,.003,.43]);
  if(c.night){
    // Coloured light pools follow the windows without real-time shadow maps.
    for(const side of [-1,1]){
      const light=side>0?'#e984b5':'#58d8eb';
      m.floor(light,side*1.96,.012,0,.07,2.4);
      m.floor(light,side*1.81,.012,-.24,.04,1.4);
    }
  }else if(variant===1){
    m.quad(tone(asphalt,.91),[.43,.004,3.8],[2,.004,2.3],[2,.004,3.3],[1.39,.004,3.8]);
  }
  if(variant===2){
    for(let j=-4;j<=4;j++)m.floor(tone(asphalt,1.27),j*.464,.012,.82,.248,1.12);
  }
  // The tree shadows have to follow the pavement at equal depth.
  cuts.leftFurniture=m.indices.length;
  furniture(m,c,-1,left,simple);
  if(!simple)yield;
  cuts.rightHouse=m.indices.length;
  house(m,c,1,variant,simple);
  pavement(m,c,1,simple);
  cuts.rightFurniture=m.indices.length;
  furniture(m,c,1,variant,simple);
  // Only planter 0 is in front of the centre of its block.
  cuts.leftDepth=left===0?3.5:0;
  cuts.rightDepth=variant===0?3.5:0;
  if(!simple)yield;
  return m;
}
