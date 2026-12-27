// First globe only. The original C9 vectors remain authoritative for roads
// and close zooms. Quantize the preview vertices to 1/8 degree.
const fs=require('node:fs'),vm=require('node:vm');
const root='releases/9.36.1/',map={window:{},atob};
for(const file of [root+fs.readdirSync(root).find(f=>/^world-coast-.+\.js$/.test(f)),'world-island-detail.js'])
 vm.runInNewContext(fs.readFileSync(file,'utf8'),map);
const data=[];
function put(n){while(n>=128){data.push(128|(n&127));n>>>=7;}data.push(n);}
function delta(n){put(n<<1^n>>31);}
function reduce(ring){
 const out=[ring[0]];
 function trace(i,j){
  const [x,y]=ring[i],dx=ring[j][0]-x,dy=ring[j][1]-y,d=dx*dx+dy*dy||1;
  let best=.18**2,index;
  for(let k=i+1;k<j;k++){
   const u=ring[k][0]-x,v=ring[k][1]-y,t=Math.min(1,Math.max(0,(u*dx+v*dy)/d));
   const e=(u-t*dx)**2+(v-t*dy)**2;
   if(e>best){best=e;index=k;}
  }
  if(index){trace(i,index);trace(index,j);}else out.push(ring[j]);
 }
 trace(0,ring.length-1);
 return out;
}
for(const {geometry:g} of map.window.WORLD_LAND_DETAIL.features){
 for(const area of g.type==='Polygon'?[g.coordinates]:g.coordinates){
  const rings=area.map(reduce).filter(r=>r.length>=4);
  if(!rings.length)continue;
  put(rings.length);
  for(const ring of rings){
   put(ring.length);
   let x=0,y=0;
   for(const [lng,lat] of ring){
    const u=Math.round(lng*8),v=Math.round(lat*8);
    delta(u-x);delta(v-y);x=u;y=v;
   }
  }
 }
}
console.log('Preview bytes',data.length);
// Binary assets may arrive without HTTP compression on static hosting.
const height=fs.readFileSync(root+'world-height.bin');
fs.writeFileSync(root+'world-height-c10.bin.gz',require('node:zlib').gzipSync(height,{level:9}));
// The terrain is the mean of the same 8x8 source cells. Encode the
// empty ocean runs and two-unit steps in one byte per sample.
const relief=[];
let zeros=0;
function flush(){while(zeros){const run=Math.min(128,zeros);relief.push(127+run);zeros-=run;}}
for(let y=0;y<720;y+=8)for(let x=0;x<1440;x+=8){
 let sum=0;
 for(let j=0;j<8;j++)for(let i=0;i<8;i++)sum+=height[(y+j)*1440+x+i];
 const value=Math.min(127,Math.round(sum/128));
 if(!value){zeros++;continue;}
 flush();relief.push(value);
}
flush();
fs.writeFileSync(root+'world-outline.js','/* Natural Earth preview from tools/build-c10-globe.cjs */\nwindow.WorldOutline="'+Buffer.from(data).toString('base64')+'";\nwindow.WorldRelief="'+Buffer.from(relief).toString('base64')+'";\n');
