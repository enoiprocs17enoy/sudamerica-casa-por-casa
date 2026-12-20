import {line,poly,oval,rect,surface} from './citta.js';

function arrow(g,x,y,angle){
  g.save();g.translate(x,y);g.rotate(angle);g.lineJoin=g.lineCap='round';
  line(g,'#421954',15,-15,6,0,-7,15,6);
  line(g,'#fffada',9,-15,6,0,-7,15,6);
  g.restore();
}
export function prop(kind){
  const c=surface(224,360),g=c.getContext('2d');
  g.scale(2,2);g.translate(56,180);
  const dark='#472250',light='#ffdf6e';
  if(kind==='mail'){
    const glow=g.createRadialGradient(0,-38,0,0,-38,37);
    glow.addColorStop(0,'#ffb200db');glow.addColorStop(1,'#ffb20000');
    oval(g,glow,0,-38,37);
    g.translate(0,-38);g.rotate(-.08);g.lineJoin='round';
    for(const s of [-1,1]){
      g.save();g.scale(s,1);
      poly(g,'#c4671b',16,-9,34,-14,31,-6,26,-3,31,-5,25,5,14,7);
      poly(g,'#fffce7',16,-11,33,-15,28,-8,21,-4,28,-6,24,1,16,4);
      g.restore();
    }
    rect(g,'#7f361a',-21,-16,42,33);
    rect(g,'#ffc01b',-19,-14,38,28);
    poly(g,'#fff9c6',-18,12,0,-3,18,12);
    poly(g,'#e6860b',-19,-10,0,6,19,-10,19,-14,-19,-14);
    poly(g,'#fffdea',-19,-14,0,0,19,-14);
    oval(g,'#c42934',0,1.5,5);oval(g,'#ff5c46',0,0,4);oval(g,light,-1,-1,1.5);
  }else if(kind==='pot'){
    for(let i=0;i<7;i++){
      const x=i*12-36,top=-52-(i%3)*3;
      oval(g,'#115167',x,top,12);oval(g,'#19aa83',x,top-5,10);
      oval(g,'#78d34c',x-3,top-9,6);
      if(i%2){oval(g,'#f64053',x,top-9,7);oval(g,light,x,top-11,4);}
    }
    poly(g,dark,-46,-50,46,-50,39,0,-39,0);
    poly(g,'#bb392f',-42,-46,42,-46,36,-4,-36,-4);
    poly(g,'#ff7935',-42,-46,30,-46,25,-8,-35,-8);
    rect(g,dark,-48,-54,96,14);rect(g,'#ffad38',-45,-51,90,8);
    rect(g,light,-44,-51,87,3);
    arrow(g,0,-24,0);
  }else if(kind==='awning'){
    for(let x of [-50,44]){
      rect(g,dark,x,-124,7,124);rect(g,'#007991',x+2,-124,3,121);
    }
    rect(g,dark,-51,-137,102,72);rect(g,'#087a95',-47,-134,94,64);
    rect(g,'#0b5379',-49,-121,98,13);
    for(let i=0;i<7;i++){
      const x=-52.5+i*15;
      rect(g,i%2?'#fff5cf':'#31c8c0',x,-140,15,18);
      oval(g,i%2?'#f8cb93':'#05969e',x+7.5,-122,7.5,6);
    }
    rect(g,dark,-53,-145,106,5);rect(g,light,-50,-144,100,3);
    arrow(g,0,-91,Math.PI);
  }else{
    rect(g,dark,-44,-144,88,144);rect(g,'#572487',-40,-139,80,135);
    rect(g,'#8044b8',-40,-133,63,128);
    rect(g,'#bf7bdf',-40,-134,6,123);
    for(let i=-110;i<-5;i+=24)rect(g,'#3b1b653e',-40,i,80,3);
    rect(g,dark,-49,-154,98,25);rect(g,'#ed7951',-45,-150,90,15);
    rect(g,light,-45,-150,90,6);
    rect(g,dark,-47,-21,94,21);rect(g,'#a070be',-44,-17,88,7);
    for(let x=-32;x<40;x+=21)poly(g,light,x-9,-17,x+1,-17,x+8,-7,x-2,-7);
    oval(g,dark,0,-76,32);oval(g,'#ffad0f',0,-76,28);
    arrow(g,0,-76,kind==='right'?Math.PI/2:-Math.PI/2);
  }
  return c;
}
