// Coordinates are in metres. X points right, Y up, Z along the course.
const colors=new Map();
export function rgb(hex){
  if(!colors.has(hex)){
    const c=parseInt(hex.slice(1),16);
    colors.set(hex,[((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255]);
  }
  return colors.get(hex);
}
export function tone(color,f){
  const c=typeof color==='string'?rgb(color):color;
  return [c[0]*f,c[1]*f,c[2]*(.15+.85*f)];
}

// The same small rings are used on hundreds of windows, trees and props.
// Cache unit angles only, never per-city vertices or WebGL objects.
const circles=new Map();
function circle(n){
  let ring=circles.get(n);
  if(!ring){
    ring=[];
    for(let i=0;i<=n;i++){
      const a=i*2*Math.PI/n;
      ring.push({sin:Math.sin(a),cos:Math.cos(a),light:.27*Math.cos((i+.5)*2*Math.PI/n+.9)});
    }
    if(n<=32)circles.set(n,ring);
  }
  return ring;
}

export class Mesh {
  // The two triangles of a face share four vertices. Keep separate faces
  // split so the lighting of adjacent walls and roofs stays sharp.
  constructor(){this.data=[];this.indices=[];}
  point(p,c){
    this.data.push(p[0],p[1],p[2],c[0],c[1],c[2]);
  }
  triangle(c,a,b,d){
    const color=typeof c==='string'?rgb(c):c,i=this.data.length/6;
    this.point(a,color);this.point(b,color);this.point(d,color);
    this.indices.push(i,i+1,i+2);
  }
  quad(c,a,b,d,e){
    const color=typeof c==='string'?rgb(c):c,i=this.data.length/6;
    this.point(a,color);this.point(b,color);this.point(d,color);this.point(e,color);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  // Axis-aligned faces account for most of a city. Write them directly
  // to the vertex list without allocating four points and a tinted colour.
  face(c,light,x0,y0,z0,x1,y1,z1,x2,y2,z2,x3,y3,z3){
    const r=c[0]*light,g=c[1]*light,b=c[2]*(.15+.85*light),i=this.data.length/6;
    this.data.push(x0,y0,z0,r,g,b,x1,y1,z1,r,g,b,x2,y2,z2,r,g,b,x3,y3,z3,r,g,b);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  box(c,x,y,z,width,height,depth){
    if(typeof c==='string')c=rgb(c);
    const a=x-width/2,b=x+width/2,u=y-height/2,v=y+height/2,k=z-depth/2,l=z+depth/2;
    // On either side of the street, only the faces looking into the road
    // and towards the camera can be seen. Skip tiny returns on wall trims.
    const relief=!this.street||width>.25||depth<.3;
    if(relief)this.face(c,1,a,u,k,b,u,k,b,v,k,a,v,k);
    if(!this.street||y<4&&relief)this.face(c,1.1,a,v,k,b,v,k,b,v,l,a,v,l);
    if(!this.street||x>0)this.face(c,1.04,a,u,k,a,v,k,a,v,l,a,u,l);
    if(!this.street||x<0)this.face(c,.79,b,u,k,b,v,k,b,v,l,b,u,l);
    if(!this.street||y>2.8&&width>.32)this.face(c,.64,a,u,k,b,u,k,b,u,l,a,u,l);
    if(!this.street)this.face(c,1,a,u,l,b,u,l,b,v,l,a,v,l);
  }
  floor(c,x,y,z,w,d){
    const a=x-w/2,b=x+w/2,k=z-d/2,l=z+d/2;
    this.quad(c,[a,y,k],[a,y,l],[b,y,l],[b,y,k]);
  }
  // Loft an elliptical section through a sequence of [height,rx,rz,x,z] rings.
  shape(c,rings,n=10){
    let prev,previousRadius;
    const points=circle(n);
    for(const [y,rx,rz=rx,x=0,z=0] of rings){
      const ring=[];
      for(let j=0;j<n;j++){
        ring.push([x+rx*points[j].sin,y,z-rz*points[j].cos]);
      }
      if(prev){
        const slope=(prev[0][1]-y),tilt=(ring[0][2]-prev[0][2])/(Math.abs(slope)+.001);
        for(let j=0;j<n;j++){
          const k=(j+1)%n;
          const light=(points[j].light+.32*tilt)/Math.sqrt(1+tilt*tilt);
          const shade=tone(c,.86+light);
          if(previousRadius>.0001&&rx>.0001)this.quad(shade,prev[j],prev[k],ring[k],ring[j]);
          else if(previousRadius>.0001)this.triangle(shade,prev[j],prev[k],ring[k]);
          else if(rx>.0001)this.triangle(shade,prev[j],ring[k],ring[j]);
        }
      }
      prev=ring;previousRadius=rx;
    }
  }
  orb(c,x,y,z,w,h=w,d=w,n=7,r=5){
    const rings=[];
    for(let i=0;i<=r;i++){
      const a=i*Math.PI/r,k=Math.sin(a);
      rings.push([y-h*Math.cos(a),w*k,d*k,x,z]);
    }
    this.shape(c,rings,n);
  }
  disc(c,x,y,z,w,d,n=12){
    const center=this.data.length/6,color=typeof c==='string'?rgb(c):c,points=circle(n);
    this.point([x,y,z],color);
    for(let i=0;i<=n;i++){
      this.point([x+w*points[i].sin,y,z+d*points[i].cos],color);
      if(i)this.indices.push(center,center+i,center+i+1);
    }
  }
}

// A frame is a 3x4 rigid transform in column order. Reuse a scratch pool
// while posing the skeleton to keep frame-by-frame garbage to a minimum.
const pool=[];
let cursor=0;
export function beginPoses(){cursor=0;}
export function pose(x,y,z,pitch=0,yaw=0,roll=0,parent){
  const a=Math.cos(pitch),b=Math.sin(pitch),c=Math.cos(yaw),d=Math.sin(yaw);
  const e=Math.cos(roll),f=Math.sin(roll);
  const m=pool[cursor]||(pool[cursor]=new Float32Array(16));
  cursor++;
  m[0]=c*e+d*b*f;m[1]=a*f;m[2]=-d*e+c*b*f;
  m[4]=-c*f+d*b*e;m[5]=a*e;m[6]=d*f+c*b*e;
  m[8]=d*a;m[9]=-b;m[10]=c*a;
  m[12]=x;m[13]=y;m[14]=z;m[15]=1;
  if(parent){
    for(let i=0;i<16;i+=4){
      const u=m[i],v=m[i+1],w=m[i+2];
      for(let j=0;j<3;j++)m[i+j]=parent[j]*u+parent[j+4]*v+parent[j+8]*w+(i===12?parent[12+j]:0);
    }
  }
  return m;
}

// Flat colours and lighting baked into the vertices. Only one program and
// no texture sampling, shadow maps or per-frame mesh uploads.
const vertex=`
attribute vec3 position;
attribute vec4 color;
uniform mat4 model;
uniform vec4 camera;
uniform vec4 projection;
uniform vec3 fog;
uniform float grade;
varying lowp vec3 lit;
void main(){
  vec3 p=(model*vec4(position,1.)).xyz;
  float z=p.z+camera.z;
  float curve=max(0.,p.z-4.);
  float x=p.x-camera.x+curve*curve*camera.w;
  // Road, buildings, gates and pickups share the same world-space grade.
  float y=p.y-camera.y+grade*curve*curve;
  vec2 clip=vec2(x,y)*projection.xy;
  gl_Position=vec4(clip.x,clip.y+z*projection.z,1.004*z-.4,z);
  float veil=smoothstep(8.,74.,p.z);
  float light=clamp(.95+.019*p.y+.009*p.x,.91,1.06);
  lit=mix(color.rgb*((1.+color.a)*light*projection.w),fog,veil);
}`;
const fragment=`
precision mediump float;
varying lowp vec3 lit;
void main(){ gl_FragColor=vec4(lit,1.); }`;

// Three floats keep positions identical across neighbouring chunks. Store
// RGB plus a range flag in the fourth word. Ordinary 8-bit colours round
// trip exactly. Sunlit faces can exceed 1 before fog and shading, so a
// second range prevents clipping white highlights during the upload.
export function vertices(data){
  const bytes=new Uint8Array(data.length/6*16);
  const position=new Float32Array(bytes.buffer);
  for(let i=0,j=0;i<data.length;i+=6,j+=4){
    position[j]=data[i];position[j+1]=data[i+1];position[j+2]=data[i+2];
    const r=data[i+3],g=data[i+4],b=data[i+5];
    const bright=r>1||g>1||b>1,scale=bright?127.5:255,k=j*4+12;
    bytes[k]=Math.round(r*scale);
    bytes[k+1]=Math.round(g*scale);
    bytes[k+2]=Math.round(b*scale);
    bytes[k+3]=bright?255:0;
  }
  return bytes;
}

export class Stage {
  constructor(canvas){
    const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:true,powerPreference:'low-power'});
    if(!gl)throw new Error('WebGL');
    this.gl=gl;
    this.shapes=new Set();
    this.init();
  }
  init(){
    const gl=this.gl,program=gl.createProgram();
    const attach=(type,source)=>{
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    };
    attach(gl.VERTEX_SHADER,vertex);attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);this.program=program;
    for(const name of ['model','camera','projection','fog','grade'])this[name]=gl.getUniformLocation(program,name);
    for(const name of ['position','color']){
      this[name]=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(this[name]);
    }
    this.vao=gl.getExtension('OES_vertex_array_object');
    gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    for(const s of this.shapes)this.upload(s);
  }
  upload(s){
    const gl=this.gl;
    s.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,s.data,gl.STATIC_DRAW);
    // ELEMENT_ARRAY_BUFFER belongs to the current VAO. Never replace
    // the indices of a previously drawn mesh during a lazy upload.
    this.vao?.bindVertexArrayOES(null);
    this.last=null;
    s.elements=gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,s.indices,gl.STATIC_DRAW);
    // Cache the vertex layout once per mesh. Context restoration also runs
    // through upload, so no handles survive a WebGL context loss.
    s.layout=this.vao?.createVertexArrayOES();
    if(s.layout){
      this.vao.bindVertexArrayOES(s.layout);
      gl.enableVertexAttribArray(this.position);gl.enableVertexAttribArray(this.color);
      this.bind(s);
      this.vao.bindVertexArrayOES(null);
    }
  }
  bind(shape){
    const gl=this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER,shape.buffer);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,shape.elements);
    gl.vertexAttribPointer(this.position,3,gl.FLOAT,false,16,0);
    gl.vertexAttribPointer(this.color,4,gl.UNSIGNED_BYTE,true,16,12);
  }
  add(mesh){
    if(mesh.data.length/6>65535)throw new RangeError('WebGL index limit');
    const s={data:vertices(mesh.data),indices:new Uint16Array(mesh.indices)};
    if(mesh.cuts)s.cuts=mesh.cuts;
    this.upload(s);this.shapes.add(s);
    return s;
  }
  drop(s){
    if(!this.shapes.delete(s))return;
    if(s.layout)this.vao.deleteVertexArrayOES(s.layout);
    this.gl.deleteBuffer(s.buffer);
    this.gl.deleteBuffer(s.elements);
  }
  begin(w,h,f,horizon,eyeX,eyeY,distance,curve,fog,grade=0){
    beginPoses();
    const gl=this.gl;
    gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(this.camera,eyeX,eyeY,distance,curve);
    gl.uniform4f(this.projection,2*f/w,2*f/h,1-2*horizon,1);
    gl.uniform3fv(this.fog,fog);gl.uniform1f(this.grade,grade);
    this.last=null;
  }
  draw(shape,transform,first=0,end=shape.indices.length){
    const gl=this.gl;
    if(this.last!==shape){
      if(shape.layout)this.vao.bindVertexArrayOES(shape.layout);
      else{
        this.vao?.bindVertexArrayOES(null);
        this.bind(shape);
      }
      this.last=shape;
    }
    gl.uniformMatrix4fv(this.model,false,transform);
    gl.drawElements(gl.TRIANGLES,end-first,gl.UNSIGNED_SHORT,first*2);
  }
  destroy(){
    for(const s of this.shapes)this.drop(s);
    this.gl.deleteProgram(this.program);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
