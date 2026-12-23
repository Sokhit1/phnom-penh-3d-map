// WebGL 2 drawing. Holds GPU buffers and draws the lists that view.js prepares.
import {vertex,fragment,skyVertex,skyFragment,spriteVertex,spriteFragment} from './shaders.js';
export class Renderer{
  constructor(canvas,{antialias=true}={}){
    const gl=this.gl=canvas.getContext('webgl2',{antialias,alpha:false,stencil:true,depth:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
    if(!gl)throw Error('WebGL 2 is not available');this.canvas=canvas;this.bytes=0;this.setup()}
  setup(){const gl=this.gl;this.prog={};this.stats={calls:0,tris:0};
    const make=(v,f)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(p,o);p.log=()=>gl.getShaderInfoLog(o)}gl.linkProgram(p);return p};
    for(const k of ['tile','house','inst','float'])this.prog[k]=make(vertex(k),fragment(k));this.prog.sky=make(skyVertex,skyFragment);this.prog.sprite=make(spriteVertex,spriteFragment);
    for(const [k,p] of Object.entries(this.prog)){if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error('Shader '+k+': '+gl.getProgramInfoLog(p)+gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)));
      const u={};for(let i=0;i<(gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}this.prog[k]={p,u}}
    this.empty=gl.createVertexArray();if(this.pal)this.palette(this.pal)}
  palette(hex,mat=this.mat||[]){this.pal=hex;this.mat=mat;const gl=this.gl,d=new Uint8Array(hex.length*4);hex.forEach((c,i)=>{d.set([0,2,4].map(k=>parseInt(c.substr(k,2),16)),4*i);d[4*i+3]=mat[i]||0});
    const t=this.palTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,hex.length,1,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)}
  buf(target,data){const gl=this.gl,b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);b.size=data.byteLength;this.bytes+=b.size;return b}
  /** kind 'tile' or 'house': one shared vertex and index buffer for the whole file */
  mesh(kind,vert,index){const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);const v=this.buf(gl.ARRAY_BUFFER,vert),i=this.buf(gl.ELEMENT_ARRAY_BUFFER,index);
    gl.enableVertexAttribArray(0);gl.vertexAttribIPointer(0,4,kind==='house'?gl.SHORT:gl.UNSIGNED_SHORT,8,0);gl.bindVertexArray(null);return {kind,vao,bufs:[v,i],size:v.size+i.size}}
  floats(pos,col){const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);const a=this.buf(gl.ARRAY_BUFFER,pos);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    const b=this.buf(gl.ARRAY_BUFFER,col);gl.enableVertexAttribArray(1);gl.vertexAttribIPointer(1,1,gl.UNSIGNED_SHORT,0,0);gl.bindVertexArray(null);return {kind:'float',vao,bufs:[a,b],size:a.size+b.size}}
  /** One object drawn many times: signs and median modules */
  instanced(s,rows){const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);const v=this.buf(gl.ARRAY_BUFFER,s.v);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
    const i=this.buf(gl.ELEMENT_ARRAY_BUFFER,s.i),r=this.buf(gl.ARRAY_BUFFER,rows);[[1,4,0],[2,4,16],[3,1,32]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,36,o);gl.vertexAttribDivisor(l,1)});
    gl.bindVertexArray(null);return {kind:'inst',vao,bufs:[v,i,r],size:v.size+i.size+r.size,rows:r,m:s.m}}
  free(o){for(const b of o.bufs){this.bytes-=b.size;this.gl.deleteBuffer(b)}this.gl.deleteVertexArray(o.vao)}
  begin(cam,env,width,height){const gl=this.gl,c=this.canvas;if(c.width!==width||c.height!==height){c.width=width;c.height=height}
    this.cam=cam;this.env=env;this.stats.calls=this.stats.tris=0;gl.viewport(0,0,width,height);gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST);gl.depthMask(true);gl.colorMask(true,true,true,true);gl.clearColor(...env.haze,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);this.cur=null;this.vao=null;
    for(const k of ['tile','house','inst','float']){const {p,u}=this.prog[k];gl.useProgram(p);gl.uniformMatrix4fv(u.uMat,false,cam.m);gl.uniform3fv(u.uEye,cam.eye);gl.uniform1f(u.uNight,env.night);gl.uniform1f(u.uFar,cam.fov<.3?1e9:cam.far);gl.uniform1f(u.uPx,cam.mpp);gl.uniform3fv(u.uHaze,env.haze);gl.uniform1i(u.uPal,0)}}
  mode(shadow,lit){this.shadow=shadow;this.lit=lit;this.cur=null}
  use(o){const gl=this.gl;if(this.cur!==o.kind){const {p,u}=this.prog[o.kind];gl.useProgram(p);gl.uniform1i(u.uShadow,this.shadow);gl.uniform1i(u.uLit,this.lit);this.u=u;this.cur=o.kind}if(this.vao!==o.vao){gl.bindVertexArray(o.vao);this.vao=o.vao}}
  part(o,x,y,z,sx,sz,first,count){if(!count)return;this.use(o);const gl=this.gl,E=this.cam.eye;gl.uniform3f(this.u.uOff,x-E[0],y-E[1],z-E[2]);if(this.u.uScale)gl.uniform2f(this.u.uScale,sx,sz);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,4*first);this.stats.calls++;this.stats.tris+=count/3}
  raw(o,first,count){if(!count)return;this.use(o);this.gl.drawArrays(this.gl.TRIANGLES,first,count);this.stats.calls++;this.stats.tris+=count/3}
  many(o,x,y,first,n){if(!n)return;this.use(o);const gl=this.gl,E=this.cam.eye;gl.uniform3f(this.u.uOff,x-E[0],y-E[1],-E[2]);gl.bindBuffer(gl.ARRAY_BUFFER,o.rows);[[1,4,0],[2,4,16],[3,1,32]].forEach(([l,c,q])=>gl.vertexAttribPointer(l,c,gl.FLOAT,false,36,36*first+q));
    gl.drawElementsInstanced(gl.TRIANGLES,o.m,gl.UNSIGNED_SHORT,0,n);this.stats.calls++;this.stats.tris+=n*o.m/3}
  shadows(on){const gl=this.gl;if(on){gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}else{gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);gl.depthMask(true)}}
  sprite(k,w,h){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,k);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);gl.bindTexture(gl.TEXTURE_2D,this.palTex);return {t,w,h}}
  sprites(list){if(!list.length)return;const gl=this.gl,{p,u}=this.prog.sprite,c=this.cam,s=this.canvas.width/c.W,W=this.canvas.width,H=this.canvas.height;gl.useProgram(p);this.cur=null;gl.bindVertexArray(this.empty);this.vao=null;gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1i(u.uTex,0);
    for(const [q,x,y] of list){const X=Math.round(x*s),Y=Math.round(y*s);gl.bindTexture(gl.TEXTURE_2D,q.t);gl.uniform4f(u.uRect,X/W*2-1,1-Y/H*2,q.w*s/W*2,-q.h*s/H*2);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
    gl.bindTexture(gl.TEXTURE_2D,this.palTex);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST)}
  sky(){const gl=this.gl,{p,u}=this.prog.sky,c=this.cam;gl.useProgram(p);this.cur=null;gl.uniform3fv(u.uF,c.f);gl.uniform3fv(u.uR,c.r.map(v=>v*c.t*c.as));gl.uniform3fv(u.uU,c.u.map(v=>v*c.t));gl.uniform3fv(u.uHaze,this.env.haze);gl.uniform3fv(u.uTop,this.env.sky);gl.bindVertexArray(this.empty);this.vao=null;gl.drawArrays(gl.TRIANGLES,0,3)}
}
