// The realistic view (version 6). Draws the same map tiles as the classic view, with sun, sky, shadows, water, facades and plants.
import {ORIGIN,LIMIT} from '../map/camera.js';import {NEAR_ROADS} from '../map/tiles.js';
import {light,localMinutes} from './env.js';import * as G from './glsl.js';import {PLANTS,PROPS,leafPicture,signPicture,noisePicture} from './models.js';
const S=2048,LAMPS=new Set(['lamp','signal','walk']);
export class World{
  constructor(view){this.v=view;this.r=view.r;this.time=960;this.auto=false;this.near=new Map();this.zones=[];this.t0=performance.now();this.lights=[];this.dark=new Float32Array(16);this.setup();this.sun()}
  /* ---------- graphics memory ---------- */
  setup(){const gl=this.r.gl;this.P={};this.D={};this.aniso=gl.getExtension('EXT_texture_filter_anisotropic');
    for(const k of G.KINDS){this.P[k]=this.program(...G.source(k,false));this.D[k]=this.program(...G.source(k,true))}
    this.P.sky=this.program(G.skyV,G.skyF);this.post={bright:this.program(G.quadV,G.brightF),blur:this.program(G.quadV,G.blurF),add:this.program(G.quadV,G.addF)};
    this.env=new Float32Array(56);this.ubo=gl.createBuffer();gl.bindBuffer(gl.UNIFORM_BUFFER,this.ubo);gl.bufferData(gl.UNIFORM_BUFFER,this.env.byteLength,gl.DYNAMIC_DRAW);
    this.pixel=this.texture(null,1,1,{data:new Uint8Array([0,0,0,0])});this.tex={};for(const k of ['noise','lamp','shore','mirror','leaf','sign'])this.tex[k]=this.pixel;
    const n=noisePicture();this.tex.noise=this.texture(null,n.n,n.n,{data:n.d,repeat:true,mips:true,aniso:8});this.shadowTarget();
    this.shapes={};for(const z of this.zones)z.rows=null;this.near.clear();this.shKey='';this.mir=this.blo=null;this.leafed=this.signed=this.shored=false;this.poolKey='';this.lampBox=null}
  program(v,f){const gl=this.r.gl,p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(p,o)}gl.linkProgram(p);return {p}}
  /** Asks for the compiler result only when a program is first used, so all programs compile side by side */
  ready(q){if(q.u)return q;const gl=this.r.gl,p=q.p;
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error('Shader: '+gl.getProgramInfoLog(p)+gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join(' '));
    q.u={};for(let i=0;i<(gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0);i++){const n=gl.getActiveUniform(p,i).name;q.u[n]=gl.getUniformLocation(p,n)}
    const b=gl.getUniformBlockIndex(p,'Env');if(b!==gl.INVALID_INDEX&&b!==null)gl.uniformBlockBinding(p,b,0);
    gl.useProgram(p);['uPal','uNoise','uShadow','uLamp','uShore','uMirror','uLeaf','uSign'].forEach((n,i)=>q.u[n]&&gl.uniform1i(q.u[n],i));return q}
  texture(src,w,h,{data,repeat,mips,aniso,format}={}){const gl=this.r.gl,t=gl.createTexture(),f=format||[gl.RGBA8,gl.RGBA],T=gl.TEXTURE_2D,edge=repeat?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.activeTexture(gl.TEXTURE8);gl.bindTexture(T,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    if(src)gl.texImage2D(T,0,f[0],f[1],gl.UNSIGNED_BYTE,src);else gl.texImage2D(T,0,f[0],w,h,0,f[1],gl.UNSIGNED_BYTE,data||null);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texParameteri(T,gl.TEXTURE_WRAP_S,edge);gl.texParameteri(T,gl.TEXTURE_WRAP_T,edge);gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(mips)gl.generateMipmap(T);
    if(aniso&&this.aniso)gl.texParameterf(T,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,aniso);gl.activeTexture(gl.TEXTURE0);return t}
  shadowTarget(){const gl=this.r.gl,t=this.shTex=gl.createTexture(),T=gl.TEXTURE_2D;gl.activeTexture(gl.TEXTURE8);gl.bindTexture(T,t);gl.texStorage2D(T,1,gl.DEPTH_COMPONENT24,S,S);
    for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(T,a,b);
    this.shBuf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.shBuf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,T,t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0)}
  shape(name,l){const set=PLANTS[name]||PROPS[name],i=Math.min(l,set.length-1),k=name+i;if(this.shapes[k])return this.shapes[k];
    const r=this.r,gl=r.gl,s=set[i],vao=gl.createVertexArray();gl.bindVertexArray(vao);this.vao=vao;r.buf(gl.ARRAY_BUFFER,s.vert);r.buf(gl.ELEMENT_ARRAY_BUFFER,s.index);
    for(const [a,n,t,q,o] of [[0,3,gl.FLOAT,false,0],[1,4,gl.BYTE,true,12],[2,2,gl.UNSIGNED_SHORT,true,16],[3,4,gl.UNSIGNED_BYTE,true,20]]){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,n,t,q,24,o)}
    return this.shapes[k]={kind:'plant',vao,n:s.index.length}}
  facadeMesh(d){const r=this.r,gl=r.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);const a=r.buf(gl.ARRAY_BUFFER,d.pos);gl.enableVertexAttribArray(0);gl.vertexAttribIPointer(0,4,gl.SHORT,8,0);const b=r.buf(gl.ARRAY_BUFFER,d.uv);gl.enableVertexAttribArray(1);gl.vertexAttribIPointer(1,4,gl.UNSIGNED_SHORT,8,0);
    const i=r.buf(gl.ELEMENT_ARRAY_BUFFER,d.index);gl.bindVertexArray(null);this.vao=null;this.shKey='';return {kind:'facade',vao,bufs:[a,b,i],size:a.size+b.size+i.size,wall:d.wall}}
  /* ---------- sun and time ---------- */
  sun(){this.date=new Date();if(this.auto)this.time=localMinutes(this.date);return this.li=light(this.time,this.date)}
  setTime(min,auto=false){this.auto=auto;this.time=min;this.sun();this.v.emit('time');this.v.draw()}
  /* ---------- what to load ---------- */
  want(cam){const v=this.v,T=v.tiles,o=v.opt,q=v.q,now=performance.now(),flat=cam.fov<.3;
    for(const z of T.ix.zones||[]){let e=this.zones.find(a=>a.id===z.id);if(!e)this.zones.push(e={...z,state:0});const d=e.d=cam.box([z.box[0],z.box[1],0,z.box[2],z.box[3],25]);
      if(e.state===0&&d>=0&&d*cam.mpp<1.6&&q.plants){e.state=1;T.file(z.file,'zone').then(r=>{Object.assign(e,r,{state:2,rows:null});v.draw()}).catch(()=>{e.state=3})}else if(e.state===2&&!e.rows)this.openZone(e)}
    if(this.li.night>.02)this.pools(cam);
    if(!this.shored){this.shored=true;const im=new Image();im.onload=()=>{const gl=this.r.gl;this.tex.shore=this.texture(im,0,0,{format:[gl.R8,gl.RED],mips:true});this.smallShore(im);v.draw()};im.src=v.base+'shore.png?v='+T.ix.v}
    if(!this.leafed&&this.zones.some(z=>z.rows)){this.leafed=true;this.tex.leaf=this.texture(leafPicture(),0,0,{mips:true,aniso:4})}
    if(o.details&&o.buildings&&q.facade&&!flat)for(const t of T.tiles.values()){if(t.set!=='h'||t.state!==3||t.d<0)continue;t.list.forEach((h,i)=>{
        const d=cam.box([h.x-440,h.y-440,0,h.x+440,h.y+440,h.top]);if(d<0||d*cam.mpp>q.facade||d>1500)return;const k=t.id+'/'+i;let e=this.near.get(k);if(!e)this.near.set(k,e={k,state:0,x:h.x,y:h.y,fail:0});e.used=now;e.d=d;
        if(e.state===0&&this.loading()<2){e.state=1;T.file(t.id,'facade',{cell:i,hide:T.ix.hide,hints:(this.hints||[]).filter(p=>Math.abs(p[0]-h.x)<520&&Math.abs(p[1]-h.y)<520)}).then(r=>{e.data=r;e.state=2;v.draw()}).catch(()=>{e.state=++e.fail>3?9:0})}})}
    if(!this.signed&&this.near.size){this.signed=true;signPicture().then(k=>{this.tex.sign=this.texture(k,0,0,{mips:true,aniso:8});v.draw()})}
    for(const e of this.near.values())if(e.state===2){e.mesh=this.facadeMesh(e.data);e.top=e.data.top;e.patches=e.data.patches;e.data=null;e.state=3;v.draw();break}
    const keep=q.budget>300?9:q.budget>150?6:3,old=[...this.near.values()].filter(e=>e.state===3&&now-e.used>1500).sort((a,b)=>a.used-b.used);while(this.near.size>keep&&old.length){const e=old.shift();this.r.free(e.mesh);this.near.delete(e.k);this.shKey=''}}
  loading(){let n=0;for(const e of this.near.values())n+=e.state===1||e.state===2;return n}
  /** Nothing left to load for this view */
  get settled(){return !this.loading()&&!this.zones.some(z=>z.state===1||z.state===2&&!z.rows)}
  /** Places from the interface: temples and government buildings for the facades, bridges and monuments for the night lights */
  places(d){const loc=p=>[p.v[0]-ORIGIN[0],p.v[1]-ORIGIN[1]];this.hints=[];this.lights=[];
    for(const p of d.landmarks){const [x,y]=loc(p),old=['temple','monument','museum'].includes(p.kind);if(p.kind==='temple'&&!/Royal|Silver/.test(p.en))this.hints.push([x,y,85,5]);if(p.kind==='gov')this.hints.push([x,y,110,6]);if(old)this.lights.push([x,y,p.kind==='monument'?42:85,2])}
    for(const p of d.bridges){const [x,y]=loc(p);this.lights.push([x,y,['russey','norea','chroy','prek','monivong'].includes(p.id)?620:330,1])}}
  /** Floodlights that reach a chunk: at most four of [x, y, radius, 1 bridge | 2 monument] */
  glow(k){if(k.glow)return k.glow;const near=this.lights.map(l=>[Math.hypot(Math.max(k.b[0]-l[0],0,l[0]-k.b[3]),Math.max(k.b[1]-l[1],0,l[1]-k.b[4])),l]).filter(([d,l])=>d<l[2]).sort((a,b)=>b[1][3]-a[1][3]||a[0]-b[0]).slice(0,4),g=new Float32Array(16);near.forEach(([,l],i)=>g.set(l,4*i));if(this.lights.length)k.glow=g;return g}
  /** One buffer per kind of object */
  openZone(z){const gl=this.r.gl;z.rows=z.sets.map(s=>this.r.buf(gl.ARRAY_BUFFER,s.rows));this.shKey='';this.poolKey=''}
  /** Picture of the light pools under the lamps near the camera: red = light, green = where lamps are known. Drawn again only after a long move. */
  pools(cam){const R=750,W=1024,G=300,f=cam.free||cam,cx=Math.round(f.x/G)*G,cy=Math.round(f.y/G)*G,X0=cx-R,Y1=cy+R,m=W/(2*R),key=cx+','+cy;if(key===this.poolKey)return;const gl=this.r.gl;
    const near=this.zones.filter(z=>z.rows&&z.box[0]<cx+R&&z.box[2]>X0&&z.box[1]<Y1&&z.box[3]>cy-R);this.poolKey=key;if(!near.length){this.lampBox=null;return}
    const dot=(r,stops)=>{const k=document.createElement('canvas');k.width=k.height=64;const g=k.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);for(const [s,c] of stops)q.addColorStop(s,c);g.fillStyle=q;g.fillRect(0,0,64,64);return [k,r*m]};
    const pool=dot(17,[[0,.52],[.18,.42],[.4,.20],[.7,.05],[1,0]].map(([s,v])=>[s,`rgba(255,0,0,${v})`])),known=dot(40,[[0,'rgba(0,255,0,1)'],[.6,'rgba(0,255,0,1)'],[1,'rgba(0,255,0,0)']]);
    const k=document.createElement('canvas');k.width=k.height=W;const g=k.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,W,W);g.globalCompositeOperation='lighter';
    for(const z of near){if(!z.street){g.fillStyle='#0f0';g.fillRect((z.box[0]-X0)*m,(Y1-z.box[3])*m,(z.box[2]-z.box[0])*m,(z.box[3]-z.box[1])*m)}
      const L=z.sets.find(s=>s.kind==='lamp');if(L)for(let i=0;i<L.n;i++){const a=L.rows[8*i+4]/1000,x=(L.rows[8*i]/32+z.centre[0]+Math.cos(a)*1.9-X0)*m,y=(Y1-(L.rows[8*i+1]/32+z.centre[1]+Math.sin(a)*1.9))*m;for(const [p,r] of z.street?[known,pool]:[pool])g.drawImage(p,x-r,y-r,2*r,2*r)}}
    if(this.tex.lamp!==this.pixel)gl.deleteTexture(this.tex.lamp);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);this.tex.lamp=this.texture(k,0,0,{format:[gl.RG8,gl.RG],mips:true});gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);this.lampBox=[X0,cy-R,cx+R,Y1]}
  /** a small copy of the river picture for the page, to find out whether a river is in view */
  smallShore(im){const k=document.createElement('canvas');k.width=256;k.height=228;const g=k.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,256,228);const d=g.getImageData(0,0,256,228).data;
    this.riverAt=(x,y)=>{const i=Math.floor((x-LIMIT[0])/42500*256),j=Math.floor((y-LIMIT[1])/37800*228);return i<0||j<0||i>255||j>227?0:d[4*(j*256+i)]}}
  riverSeen(c){if(!this.riverAt)return false;for(let i=0;i<7;i++)for(let j=0;j<6;j++){const g=c.ground(c.W*(i+.5)/7,c.H*(j+.5)/6,0);if(g&&Math.hypot(g[0]-c.eye[0],g[1]-c.eye[1])<2600&&this.riverAt(...g)>132)return true}return false}
  /* ---------- drawing tools ---------- */
  fill(cam,o,flat){const e=this.env,l=this.li,t=(performance.now()-this.t0)/1000%3600,put=(i,a,b)=>{e[4*i]=a[0];e[4*i+1]=a[1];e[4*i+2]=a[2];e[4*i+3]=b},h=Math.max(cam.eye[2],2),z=this.lampBox;
    put(0,l.dir,l.night);put(1,l.color,t);put(2,l.sky,l.exposure);put(3,l.ground,flat?0:o.fog?.00009/(1+h/900):1e-7);put(4,l.zenith,.85);put(5,l.horizon,flat?1e9:cam.far*(o.fog?.9:.99));put(6,l.glow,0);put(7,cam.eye,cam.mpp);
    e.set(z||[0,0,1,1],32);e.set([o.materials?1:0,o.water?1:0,z&&o.lamps?1:0,flat?1:0],48);e.set([1,0,0,0],52)}
  push(){const gl=this.r.gl;gl.bindBuffer(gl.UNIFORM_BUFFER,this.ubo);gl.bufferSubData(gl.UNIFORM_BUFFER,0,this.env)}
  hold(unit,t){const gl=this.r.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.activeTexture(gl.TEXTURE0)}
  bind(){const gl=this.r.gl;gl.bindBufferBase(gl.UNIFORM_BUFFER,0,this.ubo);[this.r.palTex,this.tex.noise,this.shTex,this.tex.lamp,this.tex.shore,this.tex.mirror,this.tex.leaf,this.tex.sign].forEach((t,i)=>this.hold(i,t))}
  use(o){const gl=this.r.gl;if(this.cur!==o.kind){const q=this.ready(this.set[o.kind]);gl.useProgram(q.p);if(q.u.uMat)gl.uniformMatrix4fv(q.u.uMat,false,this.v.cam.m);this.u=q.u;this.cur=o.kind}if(this.vao!==o.vao){gl.bindVertexArray(o.vao);this.vao=o.vao}}
  count(n){this.r.stats.calls++;this.r.stats.tris+=n/3}
  part(o,x,y,z,sx,sz,first,count){if(!count)return;this.use(o);const gl=this.r.gl,E=this.v.cam.eye;gl.uniform3f(this.u.uOff,x-E[0],y-E[1],z-E[2]);if(this.u.uScale)gl.uniform2f(this.u.uScale,sx,sz);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,4*first);this.count(count)}
  chunk(m,k,l){this.part(m,k.o[0],k.o[1],k.o[2],k.s[0],k.s[1],l?l[0]:k.first,l?l[1]:k.count)}
  many(o,x,y,first,n){if(!n)return;this.use(o);const gl=this.r.gl,E=this.v.cam.eye;gl.uniform3f(this.u.uOff,x-E[0],y-E[1],-E[2]);gl.bindBuffer(gl.ARRAY_BUFFER,o.rows);for(const [l,c,q] of [[1,4,0],[2,4,16],[3,1,32]])gl.vertexAttribPointer(l,c,gl.FLOAT,false,36,36*first+q);gl.drawElementsInstanced(gl.TRIANGLES,o.m,gl.UNSIGNED_SHORT,0,n);this.count(n*o.m)}
  cls(kind,n,glow=this.dark){this.use(kind);if(this.u.uCls)this.r.gl.uniform1i(this.u.uCls,n);if(this.u['uSpot[0]'])this.r.gl.uniform4fv(this.u['uSpot[0]'],glow)}
  /** Plants and street objects of an area. seen(box) returns a distance, or -1. z.sway: metres per pixel at the nearest tree; from far the map can rest, because the wind is not visible */
  things(seen,shadow){const v=this.v,o=v.opt,k=v.q.plants||0,gl=this.r.gl,E=v.cam.eye;if(!k)return;
    for(const z of this.zones){if(!z.rows||z.d<0&&!shadow)continue;if(!shadow)z.sway=9;z.sets.forEach((s,si)=>{
        const green=s.group!=='props';if(green?!o.plants:!(LAMPS.has(s.kind)?o.lamps:o.details))return;if(shadow&&(s.kind==='tuft'||s.kind==='drain'||s.kind==='cover'))return;
        const [d0,d1,reach]=(s.group==='trees'?[110,420,2600]:s.kind==='tuft'?[16,42,42]:s.group==='plants'?[30,95,300]:LAMPS.has(s.kind)?[60,260,900]:[28,70,s.kind==='bollard'?160:120]).map(d=>d*k/this.lens),tall=s.group==='trees'?14:9;
        for(const [first,n,b,real] of s.cells){const d=seen([b[0]-6,b[1]-6,0,b[2]+6,b[3]+6,tall]);if(d<0||d>reach)continue;if(green&&!shadow)z.sway=Math.min(z.sway,d*v.cam.mpp);const count=green&&!o.plantsEst?real:n;if(!count)continue;
          const far=Math.hypot(Math.max(Math.abs(E[0]-b[0]),Math.abs(E[0]-b[2]))+4,Math.max(Math.abs(E[1]-b[1]),Math.abs(E[1]-b[3]))+4,Math.max(E[2],tall)),bands=shadow?[[d<d0?1:2,0,0]]:[[0,0,d0],[1,d0,d1],[2,d1,reach]].filter(([,a,e])=>d<e&&far>=a);
          for(const [lod,a,e] of bands){const m=this.shape(s.kind,lod);this.use(m);gl.bindBuffer(gl.ARRAY_BUFFER,z.rows[si]);for(const [l,at] of [[4,0],[5,8]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.SHORT,false,16,16*first+at);gl.vertexAttribDivisor(l,1)}
            gl.uniform3f(this.u.uOff,z.centre[0]-E[0],z.centre[1]-E[1],-E[2]);gl.uniform2f(this.u.uFade,a,shadow||d>=a&&far<e?0:e);gl.drawElementsInstanced(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0,count);this.count(count*m.n)}}})}}
  buildings(L,seen,reach){for(const [,m,h,[i,j]] of L.houses)this.part(m,h.x,h.y,0,1,1,i,j-i);for(const e of L.near)this.part(e.mesh,e.x,e.y,0,1,1,0,e.mesh.wall);
    const far=reach*(this.v.q.plants||.6)/this.lens;for(const e of L.near)for(const p of e.patches){const d=seen(p.b);if(d>=0&&d<far)this.part(e.mesh,e.x,e.y,0,1,1,p.first,p.count)}}
  signs(L){for(const [m,g,n] of L.sets)this.many(m,g.x,g.y,g.first,n)}
  solids(list){const night=this.li.night>.02;for(const [,m,k] of list){this.cls(m,1,night?this.glow(k):this.dark);this.chunk(m,k)}}
  /** Lists of everything to draw. Same rules as version 5, plus the detailed facades. */
  collect(c,seen,forShadow){const v=this.v,o=v.opt,q=v.q,flat=c.fov<.3,mpp=c.mpp,L={solid:[],ground:[],road:[],mark:[],houses:[],near:[],sets:[]};
    for(const t of v.tiles.tiles.values()){if(t.state!==3||!forShadow&&t.d<0)continue;
      if(t.set==='h'){if(!o.buildings)continue;t.list.forEach((h,i)=>{const d=seen([h.x-440,h.y-440,0,h.x+440,h.y+440,h.top]);if(d<0)return;const m=d*mpp,e=this.near.get(t.id+'/'+i);
          if(o.details&&!flat&&e?.state===3&&(m<(q.facade||0)*1.15||forShadow)){L.near.push(e);return}
          L.houses.push([d,t.mesh,h,m<q.walls&&!flat?[h.at[0],h.at[4]]:m<q.small?[h.at[0],flat?h.at[2]:h.at[3]]:[h.at[1],flat?h.at[2]:h.at[3]]])})}
      else if(t.set==='o'||t.set==='g'){if(forShadow)continue;const full=t.d*mpp<=NEAR_ROADS&&v.tiles.get('g'+t.id.slice(1));if(!full===(t.set==='g'))continue;
        for(const k of t.list){if(!v.shows(k.tag))continue;const d=seen(k.b);if(d<0)continue;const m=d*mpp;(k.cls==='ground'?L.ground:L.road).push([t.mesh,k,k.far[Math.min(k.far.length-1,m>2.6?2:m>.65?1:0)]])}}
      else if(t.set==='d'){const x=v.tiles.get('x'+t.id.slice(1));for(const k of t.list){if(!v.shows(k.tag)||forShadow&&k.cls==='mark')continue;const d=seen(k.b);if(d<0)continue;const m=d*mpp;
          if(k.cls==='mark'){if(m<q.marks)L.mark.push([t.mesh,k])}else if(m<q.near&&(forShadow||!(k.x&&x&&m<q.full)))L.solid.push([d,t.mesh,k])}}
      else if(!forShadow)for(const k of t.list){const d=seen(k.b);if(d>=0&&d*mpp<q.full&&v.tiles.get('d'+t.id.slice(1)))L.solid.push([d,t.mesh,k])}}
    if(v.far)for(const k of v.far.list){const d=seen(k.b);if(d>=0&&!(d*mpp<q.near&&v.tiles.get(k.cell)))L.solid.push([d,v.far,k])}
    for(const s of v.sets){const med=s.name==='median';if(med?!o.medians:!s.name.startsWith('light')&&!o.paint)continue;for(const g of s.cells){const d=seen(g.b);if(d>=0&&d*mpp<=q.marks)L.sets.push([s.mesh,g,(med?!o.mappedOnly:!o.vrOn)?g.n:g.plain])}}
    L.solid.sort((a,b)=>a[0]-b[0]);L.houses.sort((a,b)=>a[0]-b[0]);L.near.sort((a,b)=>a.d-b.d);return L}
  /* ---------- the passes ---------- */
  /** Sunlight picture of the surroundings. It is only drawn again when the place, the sun or the loaded shapes change. */
  shadow(cam,flat){const o=this.v.opt,q=this.v.q,gl=this.r.gl,e=this.env;e[43]=0;if(!o.shadows||!q.shadowMap)return;
    const free=cam.free,h=Math.max(cam.eye[2],2),c=free?[cam.eye[0]+cam.f[0]*45,cam.eye[1]+cam.f[1]*45]:[cam.x,cam.y],want=free?Math.min(900,Math.max(75,h*2.4)):Math.max(60,cam.w*.62);if(want>q.shadowMap*1.7)return;
    const R=Math.min(q.shadowMap,60*2**(Math.ceil(Math.log2(want/60)*2)/2)),st=R*.16,x=Math.round(c[0]/st)*st,y=Math.round(c[1]/st)*st,s=this.li.dir,l=Math.hypot(s[0],s[1]),r=l>1e-4?[-s[1]/l,s[0]/l,0]:[1,0,0],u=[s[1]*r[2]-s[2]*r[1],s[2]*r[0]-s[0]*r[2],s[0]*r[1]-s[1]*r[0]];
    const put=p=>{e.set([p.x-cam.eye[0],p.y-cam.eye[1],-cam.eye[2],1/p.R],36);e.set([...p.r,1],40);e.set([...p.u,0],44)};
    let ver=0;for(const t of this.v.tiles.tiles.values())if(t.state===3&&(t.set==='h'||t.set==='d'))ver+=t.size;for(const n of this.near.values())if(n.state===3)ver+=n.x*7+n.y+1e6;
    const key=[x,y,R,...s.map(v=>v.toFixed(3)),ver,o.buildings,o.plants,o.plantsEst,o.details,o.lamps,o.paint,o.medians,o.vrOn,o.vrInfra,this.zones.map(z=>!!z.rows)].join();if(key===this.shKey){put(this.shNow);return}
    // while the map moves, an older picture stays in use for a moment
    const now=performance.now();if(this.shNow&&this.v.moving&&now-this.shAt<120){put(this.shNow);this.v.draw();return}
    this.shKey=key;this.shAt=now;put(this.shNow={x,y,R,r,u});this.push();this.hold(2,null);gl.bindFramebuffer(gl.FRAMEBUFFER,this.shBuf);gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);this.set=this.D;this.cur=this.vao=null;
    const E=cam.eye,seen=b=>{const p=[(b[0]+b[3])/2-x,(b[1]+b[4])/2-y,(b[2]+b[5])/2],h=[(b[3]-b[0])/2,(b[4]-b[1])/2,(b[5]-b[2])/2],off=a=>Math.abs(p[0]*a[0]+p[1]*a[1]+p[2]*a[2])-h[0]*Math.abs(a[0])-h[1]*Math.abs(a[1])-h[2]*Math.abs(a[2]);return off(r)>R||off(u)>R?-1:Math.hypot(Math.max(0,b[0]-E[0],E[0]-b[3]),Math.max(0,b[1]-E[1],E[1]-b[4]))};
    const C=this.collect(cam,seen,true);for(const [,m,k] of C.solid)this.chunk(m,k);this.buildings(C,seen,420);this.signs(C);this.things(seen,true);
    gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);this.hold(2,this.shTex);this.r.stats.shadow=1}
  render(width,height){const v=this.v,r=this.r,gl=r.gl,c=v.cam,q=v.q,o=v.opt,flat=c.fov<.3,cv=r.canvas;if(this.auto&&performance.now()-(this.tick||0)>2e4){this.tick=performance.now();this.sun();v.emit('time')}
    // distances for the levels of detail follow the lens and the size of the picture
    this.lens=Math.max(.6,c.t/.268)*900/Math.max(500,Math.min(1200,c.H));if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height}r.stats={calls:0,tris:0};r.cam=c;
    gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.colorMask(true,true,true,true);this.fill(c,o,flat);this.bind();
    const L=this.collect(c,b=>c.box(b),false);this.shadow(c,flat);this.river=o.water&&this.riverSeen(c);if(o.reflect&&q.mirror&&!flat&&c.eye[2]<700&&this.river)this.mirrorPass(L,width,height);
    this.set=this.P;this.cur=this.vao=null;this.push();gl.viewport(0,0,width,height);gl.clearColor(...this.li.horizon,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    this.solids(L.solid);this.buildings(L,b=>c.box(b),320);if(L.sets.length){this.cls(L.sets[0][0],1);this.signs(L)}if(q.aa)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);this.things(b=>c.box(b),false);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-2);if(L.mark.length)this.cls(L.mark[0][0],0);for(const [m,k] of L.mark)this.chunk(m,k);gl.disable(gl.POLYGON_OFFSET_FILL);
    const any=L.road[0]||L.ground[0];if(any)this.cls(any[0],0);for(const l of L.road)this.chunk(...l);for(const l of L.ground)this.chunk(...l);
    if(v.ground){const g=v.ground;this.cls(g,0);gl.drawArrays(gl.TRIANGLES,g.g,g.n-g.g);gl.drawArrays(gl.TRIANGLES,0,g.g);this.count(g.n)}
    this.skyPass(c);if(o.bloom&&q.bloom&&this.li.night>.15&&!flat)this.bloom(width,height);r.cur=r.vao=null;gl.bindVertexArray(null);this.hold(0,r.palTex)}
  skyPass(c){const gl=this.r.gl,{p,u}=this.ready(this.P.sky);gl.useProgram(p);this.cur='sky';gl.uniform3fv(u.uF,c.f);gl.uniform3fv(u.uR,c.r.map(v=>v*c.t*c.as));gl.uniform3fv(u.uU,c.u.map(v=>v*c.t));gl.bindVertexArray(this.r.empty);this.vao=null;gl.drawArrays(gl.TRIANGLES,0,3)}
  target(w,h,depth){const gl=this.r.gl,t=this.texture(null,w,h),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);let d=null;
    if(depth){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}gl.bindFramebuffer(gl.FRAMEBUFFER,null);return {t,f,d,w,h}}
  drop(x){if(!x)return;const gl=this.r.gl;gl.deleteTexture(x.t);gl.deleteFramebuffer(x.f);if(x.d)gl.deleteRenderbuffer(x.d)}
  /** Buildings and bridges upside down, at a third of the size, for the rivers to reflect */
  mirrorPass(L,W,H){const gl=this.r.gl,w=Math.ceil(W/3),h=Math.ceil(H/3),e=this.env;if(!this.mir||Math.abs(this.mir.w-w)>w*.2||Math.abs(this.mir.h-h)>h*.2){this.drop(this.mir);this.mir=this.target(w,h,true)}const m=this.mir;this.hold(5,this.pixel);
    gl.bindFramebuffer(gl.FRAMEBUFFER,m.f);gl.viewport(0,0,m.w,m.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);e.set([-1,2*(.25-this.v.cam.eye[2]),0,0],52);const on=e[43];e[43]=0;this.push();this.set=this.P;this.cur=this.vao=null;
    for(const [d,m,h,[i,j]] of L.houses)if(d<3200)this.part(m,h.x,h.y,0,1,1,i,j-i);for(const n of L.near)this.part(n.mesh,n.x,n.y,0,1,1,0,n.mesh.wall);this.solids(L.solid.filter(s=>s[0]<3200));
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);e[43]=on;e.set([1,0,1/W,1/H],52);this.tex.mirror=m.t;this.hold(5,m.t)}
  /** Soft shine around bright lamps and windows */
  bloom(W,H){const gl=this.r.gl,w=Math.ceil(W/4),h=Math.ceil(H/4);if(this.blo?.W!==W||this.blo?.H!==H){if(this.blo){this.drop(this.blo.a);this.drop(this.blo.b);gl.deleteTexture(this.blo.full)}this.blo={W,H,a:this.target(w,h),b:this.target(w,h),full:this.texture(null,W,H,{format:[gl.RGB8,gl.RGB]})}}
    const b=this.blo,pass=(q,to,tex,x,y)=>{const {p,u}=this.ready(q);gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);gl.viewport(0,0,to?to.w:W,to?to.h:H);gl.useProgram(p);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(u.uTex,0);gl.uniform2f(u.uStep,x,y);gl.drawArrays(gl.TRIANGLES,0,3)};
    this.hold(0,b.full);gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,W,H);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(this.r.empty);this.vao=null;pass(this.post.bright,b.a,b.full,1/W,1/H);
    for(let i=1;i<3;i++){pass(this.post.blur,b.b,b.a.t,i/w,0);pass(this.post.blur,b.a,b.b.t,0,i/h)}gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);pass(this.post.add,null,b.a.t,.62*this.li.night,0);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);this.cur=null}
  /** Moving water and wind keep the picture running while they can be seen */
  get alive(){const o=this.v.opt,c=this.v.cam;return !document.hidden&&(this.river||o.plants&&this.zones.some(z=>z.rows&&z.d>=0&&(z.street?z.sway<.1:z.d*c.mpp<.3)))}
}
