import {line,poly,oval,rect} from './citta.js';
import {FLIGHT,DUCK} from './corsa.js';
const ink='#361943',orange='#fa641b',cream='#fff4cc',teal='#05c6be',gold='#ffcd25';
function blob(g,x,y,w,h,c,b=2.2){
  oval(g,ink,x,y,w+b,h+b);oval(g,c,x,y,w,h);
}
function limb(g,color,w,...points){
  line(g,ink,w+4,...points);line(g,color,w,...points);
}
function wing(g,tilt){
  poly(g,ink,0,-10,99,15+tilt,33,26,25,39,0,31);
  poly(g,cream,0,-7,91,15+tilt,31,23,0,11);
  poly(g,'#f9b85f',0,-7,31,23,24,34,0,15);
  poly(g,'#e36245',0,10,24,34,0,26);
  poly(g,teal,42,6+tilt*.46,54,10+tilt*.58,70,17+tilt*.7,57,19+tilt*.64);
}
const hair='#362055',lilac='#6242a0',indigo='#30246a';
function shoe(g,x,y,side,back){
  g.save();g.translate(x,y);g.rotate(side*(.15+back*.25));
  blob(g,0,-4,7,9,'#ff553c',2);
  line(g,gold,2.4,-5,-9,4,-9);
  blob(g,0,0,8,4+back*4,cream,1.8);
  line(g,'#f28a48',2,-4,-1,4,-1);
  if(back>.4)line(g,'#f28a48',1.8,-3,3,3,3);
  g.restore();
}
function bag(g){
  // The golden post bag carries the roof emblem of MundoCity.
  g.lineJoin='round';
  line(g,ink,6,-5,-30,-5,-35,5,-35,5,-30);
  limb(g,'#b24229',7,-15,-24,-17,-3,16,-3,15,-26);
  blob(g,0,-24,16,10,gold);
  rect(g,ink,-18,-24,36,24);
  rect(g,orange,-15,-24,30,22);
  rect(g,'#ffac1d',-14,-26,24,21);
  rect(g,gold,-15,-26,30,10);
  line(g,'#fff2a1',2,-12,-27,6,-27);
  line(g,'#b83a30',2.4,-15,-17,0,-11,15,-17);
  rect(g,indigo,-7,-16,14,9);
  poly(g,cream,-10,-15,0,-23,10,-15,7,-15,7,-8,-7,-8,-7,-15);
  line(g,indigo,2.6,-10,-15,0,-23,10,-15);
  rect(g,'#7c34cf',-2,-14,4,6);
}
function head(g,clock,stride,leap){
  blob(g,0,-2,21,21,hair);
  for(const s of [-1,1]){
    blob(g,18*s,5,5,7,'#c26541');
    blob(g,20*s,3,5,9,teal);
    line(g,'#fff4ac',2,21*s,0,21*s,6);
  }
  // Headset and a swinging, tied ponytail.
  g.beginPath();g.arc(0,0,21,Math.PI,2*Math.PI);
  g.strokeStyle=ink;g.lineWidth=8;g.stroke();
  g.strokeStyle=teal;g.lineWidth=4;g.stroke();
  line(g,'#d7ffec',2,-17,-12,-13,-16,-7,-19);
  oval(g,lilac,-6,-7,11,7);oval(g,hair,-4,-3,12,8);
  line(g,'#7047ae',2,5,-13,13,-8,15,-3);
  line(g,'#ff6234',6,-16,10,0,13,16,10);
  g.save();
  g.translate(-7,-3);g.rotate(.26*stride+Math.sin(clock*5)*.09+.38*leap);
  g.beginPath();g.moveTo(-2,-6);
  g.bezierCurveTo(-24,-16,-22,11,-37,6);
  g.bezierCurveTo(-35,14,-30,18,-25,18);
  g.lineTo(-29,21);g.bezierCurveTo(-7,24,-14,5,4,4);
  g.closePath();g.strokeStyle=ink;g.lineWidth=4;g.stroke();g.fillStyle=hair;g.fill();
  g.beginPath();g.moveTo(-7,-3);g.bezierCurveTo(-22,-7,-20,11,-31,10);
  g.strokeStyle=lilac;g.lineWidth=3;g.stroke();
  limb(g,'#ffbd12',4,0,-6,3,4);
  g.restore();
}
export function courier(g,r,clock,idle){
  const phase=r.distance*1.93,leap=Math.min(1,r.height*2),
    glide=Math.max(0,Math.min(1,r.flight*3,(FLIGHT-r.flight)*3)),
    crouch=Math.min(1,r.duck*10,(DUCK-r.duck)*11),
    step=idle?0:Math.sin(phase)*(1-leap)*(1-crouch),
    bob=idle?Math.sin(clock*2.7)*1.6:4*(1-Math.abs(step)),
    hip=-47+crouch*33+bob;
  g.lineJoin=g.lineCap='round';
  g.save();g.rotate(r.lean*.18);
  if(glide){
    g.save();g.translate(0,-54);g.scale(glide,glide);
    for(const side of [-1,1]){
      g.save();g.scale(side,1);wing(g,Math.sin(clock*4)*6);g.restore();
    }
    g.restore();
  }
  for(const s of [-1,1]){
    const back=Math.max(0,-s*step),lift=idle?0:Math.max(0,-s*Math.cos(phase))*(1-leap)*(1-crouch);
    const x=s*(10+4*back+(s===1?10:4)*leap+10*crouch);
    const y=-6-22*back-9*lift-(s===1?25:10)*leap-crouch*6;
    const kneeX=x+s*(4*leap+2*back),kneeY=Math.min(hip+15,(hip+y)*.5)-3*back;
    limb(g,indigo,10,s*7,hip,kneeX,kneeY,x,y-6);
    line(g,lilac,2,s*11,hip+3,kneeX+s*3,kneeY,x+s*3,y-10);
    line(g,teal,4,x-4,y-11,x+4,y-11);
    shoe(g,x,y,s,back);
  }
  g.translate(0,hip);g.rotate(-.07*step+crouch*.4);
  for(const s of [-1,1]){
    const swing=s*step,x=s*(24+13*leap+5*crouch),y=-9+16*swing-27*leap-6*crouch;
    limb(g,'#7435d5',10,13*s,-24+11*crouch,x,-13+swing*5,x+4*s,y);
    line(g,'#b892ff',2,16*s,-25+12*crouch,x,-15+swing*5);
    blob(g,x+4*s,y,5,6,'#ffbb77');
    line(g,teal,4,x+s,y-5,x+7*s,y-5);
  }
  g.translate(0,12*crouch);
  blob(g,0,-14,17,21,'#6631a9');
  limb(g,teal,4,-14,0,0,2,14,0);
  const flutter=Math.sin(clock*12)*3;
  poly(g,ink,9,-35,36,-38+flutter,48,-36+flutter,41,-30+flutter,48,-25+flutter,26,-24,6,-26);
  poly(g,'#f94839',9,-33,36,-36+flutter,43,-35+flutter,37,-30+flutter,43,-27+flutter,26,-26,6,-28);
  blob(g,0,-35,18,6,'#ff5636');
  bag(g);
  g.translate(0,-55+crouch*15+bob*.35);g.rotate(.04*step);
  head(g,clock,step,leap);
  g.restore();
}
