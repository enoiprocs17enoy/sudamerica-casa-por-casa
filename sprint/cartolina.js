import {cities,skyLayers,surface} from './citta.js?v=4';

// Render only while the collectible is open. The exported picture contains
// both skylines, their names and a series number, never a house identifier.
const cream='#fff8dc',ink='#301057',gold='#ffd250';
const series=cities.length/2;
function* illustration({first,second},t){
  const paper=surface(900,1200),g=paper.getContext('2d',{alpha:false});
  const rect=(x,y,w,h,r,fill)=>{
    g.beginPath();
    g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);
    g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();
    if(fill){g.fillStyle=fill;g.fill();}
  };
  function disc(x,y,r,fill){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();
  }
  function star(x,y,r,n,fill){
    g.beginPath();
    for(let i=0;i<2*n;i++){
      const a=i*Math.PI/n,b=i%2?r*(n===5?.49:.27):r;
      g.lineTo(x+b*Math.sin(a),y-b*Math.cos(a));
    }
    g.closePath();g.fillStyle=fill;g.fill();
  }
  function label(name,x,y,width,size,color){
    g.textAlign='center';g.textBaseline='middle';
    g.font='1000 '+size+'px Nunito, sans-serif';
    const scale=Math.min(1,width/Math.max(1,g.measureText(name).width));
    if(scale<1)g.font='1000 '+Math.floor(size*scale)+'px Nunito, sans-serif';
    g.fillStyle=color;g.fillText(name,x,y,width);
  }
  const tone=g.createLinearGradient(0,0,900,1200);
  tone.addColorStop(0,'#7425c3');tone.addColorStop(.52,'#34135c');tone.addColorStop(1,'#5815b1');
  g.fillStyle=tone;g.fillRect(0,0,900,1200);
  for(let y=20;y<1200;y+=40)for(let x=10;x<900;x+=40)disc(x+(y%80===20?20:0),y,2,'#ffffff28');
  rect(20,20,860,1160,48);g.strokeStyle=gold;g.lineWidth=5;g.stroke();
  rect(31,31,838,1138,39);g.strokeStyle='#ffefa787';g.lineWidth=2;g.stroke();
  for(const x of [100,800]){
    star(x,113,29,4,gold);star(x-22,84,10,4,cream);star(x+21,137,8,4,cream);
  }
  label('MUNDO SPRINT',450,73,520,34,cream);
  label(t(cities[first].country),450,146,622,79,gold);
  yield;
  for(const [city,top] of [[first,210],[second,663]]){
    const art=yield* skyLayers(city,752,389);
    rect(60,top+9,780,417,30,'#1d0d48');
    rect(60,top,780,417,30,cream);
    g.save();rect(74,top+14,752,389,20);g.clip();
    g.drawImage(art,74,top+14);
    g.restore();
    // Two different postmarks link the two parts of the trip.
    const side=city===first?1:-1,x=450+side*305,y=top+80;
    disc(x,y+5,57,ink);disc(x,y,56,gold);disc(x,y,47,'#d26513');
    disc(x,y,43,'#ffb025');star(x,y,34,5,ink);star(x,y-3,30,5,cream);
    rect(195,top+323,510,77,38,cream);
    rect(202,top+330,496,63,31,ink);
    label(t(cities[city].name),450,top+364,458,41,cream);
    yield;
  }
  for(const x of [120,780]){
    rect(x-12,588,24,114,12,ink);rect(x-7,593,14,104,7,gold);
  }
  label('MundoCity',233,1126,290,38,cream);
  label(String(first+1).padStart(2,'0')+' / '+series,711,1126,186,34,gold);
  for(let i=0;i<series;i++)disc(405+17*i,1126,i===first?7:4,i===first?gold:'#b799f5');
  return paper;
}

export function postcard(host,pair,t){
  const job=illustration(pair,t);
  const slot=host.querySelector('[role=status]');
  let frame,url;
  function show(blob){
    if(!host.open)return;
    if(!blob){slot.textContent=t('Riprova tra poco.');return;}
    const picture=document.createElement('img');
    picture.alt=[pair.first,pair.second].map(i=>t(cities[i].name)).join(' · ');
    url=URL.createObjectURL(blob);
    picture.src=url;
    const link=document.createElement('a');
    link.download='Mundo-Sprint-'+String(pair.first+1).padStart(2,'0')+'.png';
    link.href=url;link.textContent=t('Salva immagine');
    slot.replaceChildren(picture);host.append(link);
  }
  function advance(){
    if(!host.open)return;
    const layer=job.next();
    if(!layer.done)frame=requestAnimationFrame(advance);
    else layer.value.toBlob(show,'image/png');
  }
  frame=requestAnimationFrame(advance);
  return ()=>{
    cancelAnimationFrame(frame);
    if(url)URL.revokeObjectURL(url);
  };
}
