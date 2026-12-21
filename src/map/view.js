// The 3D map: camera, streaming, drawing. The interface only talks to this class (and to the 2D fallback, which has the same methods).
import {Camera,FOV2,FOV3,toLatLon,homeView,LIMIT} from './camera.js';
import {Renderer} from './renderer.js';import {Tiles} from './tiles.js';import {LEVELS,deviceTier} from './quality.js';import {bindInput} from './input.js';
const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,near=(a,b)=>a-Math.round((a-b)/(2*Math.PI))*2*Math.PI;
const DAY={haze:[.86,.895,.91],sky:[.50,.70,.84],night:0},NIGHT={haze:[.055,.085,.13],sky:[.015,.03,.065],night:1};
export class MapView extends EventTarget{
  constructor(canvas,base,quality='auto'){super();this.canvas=canvas;this.base=base;this.cam=new Camera();this.is3D=true;
    this.opt={buildings:true,shadows:true,paint:true,yellow:true,medians:true,mappedOnly:false,vrOn:true,vrMarks:true,vrInfra:true,vrEst:true,night:false};
    this.choice=quality;this.tier=quality==='auto'?deviceTier():quality;this.q=LEVELS[this.tier];this.scale=1;this.env={...DAY};this.sets=[];this.fps=0;
    this.r=new Renderer(canvas,{antialias:this.q.aa});this.resize();
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.off=true;this.emit('lost')});
    canvas.addEventListener('webglcontextrestored',async()=>{this.r.bytes=0;this.r.setup();this.tiles.lost();await this.common();this.off=false;this.emit('restored');this.draw()});
    new ResizeObserver(()=>{this.resize();this.draw()}).observe(canvas.parentElement);
    document.addEventListener('visibilitychange',()=>!document.hidden&&this.draw());bindInput(this)}
  emit(type,detail){this.dispatchEvent(new CustomEvent(type,{detail}))}
  async start(view){this.cam.set(view||this.home());
    const res=await fetch(this.base+'index.json');if(!res.ok)throw Error('HTTP '+res.status);this.index=await res.json();this.r.palette(this.index.palette);
    this.tiles=new Tiles(this.base,this.index,this.r,k=>{this.emit('load',k);if(k!=='bytes')this.draw()});
    const first=this.common();this.draw();await first;this.draw()}
  /** Files used everywhere: far ground, distant landmarks, signs and medians */
  async common(){const T=this.tiles,one=(id,kind)=>T.file(id,kind);
    const b=one('base.bin','base').then(d=>{this.ground=this.r.floats(d.pos,d.col);this.ground.n=d.n;this.ground.g=d.ground;this.draw()});
    const l=one('landmarks.bin','chunks').then(d=>{this.far=this.r.mesh('tile',d.vert,d.index);this.far.list=d.list;for(const c of d.list){const [i,j]=c.key.split(',');c.cell='d/'+i+'_'+j}this.draw()});
    const s=one('instances.bin','instances').then(list=>{this.sets=list.map(s=>this.group(s));this.draw()});
    await b;await Promise.all([l,s])}
  group(s){const rows=Array.from({length:s.count},(_,i)=>{const o=9*i,x=s.inst[o],y=s.inst[o+1];return {i,k:Math.floor(x/800)+','+Math.floor(y/800),x,y,f:s.flag[i]}}).sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:a.f-b.f),data=new Float32Array(9*s.count),cells=[];
    rows.forEach((r,n)=>{let c=cells[cells.length-1];if(!c||c.k!==r.k)cells.push(c={k:r.k,x:Math.floor(r.x/800)*800,y:Math.floor(r.y/800)*800,first:n,n:0,plain:0,b:[1e9,1e9,0,-1e9,-1e9,6]});c.n++;if(!r.f)c.plain++;
      c.b[0]=Math.min(c.b[0],r.x-4);c.b[1]=Math.min(c.b[1],r.y-4);c.b[3]=Math.max(c.b[3],r.x+4);c.b[4]=Math.max(c.b[4],r.y+4);
      const o=9*r.i;for(let k=0;k<9;k++)data[9*n+k]=s.inst[o+k];data[9*n]-=c.x;data[9*n+4]-=c.x;data[9*n+1]-=c.y;data[9*n+5]-=c.y});
    return {name:s.name,mesh:this.r.instanced(s,data),cells}}
  shows(tag){const o=this.opt;if(!tag)return true;const old=tag.endsWith('+old');if(old){if(o.vrOn)return false;tag=tag.slice(0,-4)}
    switch(tag){case '':return true;case 'before':return !o.paint;case 'after':return o.paint;case 'yellow':return o.yellow;
      case 'vr:markings':return o.vrOn&&o.vrMarks;case 'vr:infrastructure':return o.vrOn&&o.vrInfra;case 'vr:estimated':return o.vrOn&&o.vrEst;default:return !tag.startsWith('vr:')||o.vrOn}}
  set(k,v){this.opt[k]=v;if(k==='night')Object.assign(this.env,v?NIGHT:DAY);this.emit('option',k);this.draw()}
  quality(choice){this.choice=choice;this.tier=choice==='auto'?deviceTier():choice;this.q=LEVELS[this.tier];this.scale=1;this.resize();this.draw()}
  resize(){const p=this.canvas.parentElement;this.cam.W=Math.max(1,p.clientWidth);this.cam.H=Math.max(1,p.clientHeight);this.dpr=Math.min(devicePixelRatio||1,this.q.dpr);this.cam.update()}
  home(){return {...homeView(this.canvas.parentElement.clientWidth,this.canvas.parentElement.clientHeight),fov:FOV3}}
  draw(){if(!this.pending){this.pending=true;requestAnimationFrame(t=>this.frame(t))}}
  /** Smooth flight to a camera. Zooms out in the middle when the target is far away. */
  fly(to,{ms,instant}={}){this.stop();const c=this.cam,A=c.get(),B={...A,...to};if(to.fov===undefined)B.fov=this.is3D?FOV3:FOV2;if(!this.is3D){B.e=1;B.fov=FOV2}else if(B.e>.995&&to.e===undefined)B.e=.69;
    B.a=near(B.a,A.a);const dist=Math.hypot(B.x-A.x,B.y-A.y),peak=Math.max(A.w,B.w,Math.min(9000,dist*1.15)),hump=Math.log(peak/Math.max(A.w,B.w));
    if(instant||document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches){c.set(B);this.moved();return Promise.resolve()}
    const T=ms||Math.min(2600,700+320*Math.log2(1+dist/Math.max(60,B.w))+180*Math.abs(Math.log2(B.w/A.w)));
    return new Promise(done=>{this.anim={t0:0,T,step:t=>{const s=ease(t),L=(p,q)=>p+(q-p)*s;c.set({x:L(A.x,B.x),y:L(A.y,B.y),z:L(A.z,B.z),a:L(A.a,B.a),e:L(A.e,B.e),w:Math.exp(L(Math.log(A.w),Math.log(B.w))+hump*4*t*(1-t)),fov:Math.exp(L(Math.log(A.fov),Math.log(B.fov)))})},done};this.draw()})}
  stop(){if(this.anim){const d=this.anim.done;this.anim=null;d()}}
  moved(){this.last=performance.now();this.emit('move');this.draw()}
  mode(is3D){if(is3D===this.is3D)return;this.is3D=is3D;const c=this.cam;c.settle();this.emit('mode');return this.fly(is3D?{e:this.keep??.69,fov:FOV3}:(this.keep=c.e>.98?.69:c.e,{e:1,fov:FOV2}),{ms:900})}
  zoom(f,px,py,smooth){const c=this.cam;if(px===undefined){px=c.W/2;py=c.H/2}if(smooth){const g=c.ground(px,py)||[c.x,c.y],k=Math.min(42000/c.w,Math.max(10/c.w,f));return this.fly({x:g[0]+(c.x-g[0])*k,y:g[1]+(c.y-g[1])*k,w:c.w*k},{ms:320})}
    c.settle();const g=c.ground(px,py);c.set({w:c.w*f});if(g){const h=c.ground(px,py);if(h)c.set({x:c.x+g[0]-h[0],y:c.y+g[1]-h[1]})}this.moved()}
  pan(x0,y0,x1,y1){const c=this.cam;let a=c.ground(x0,y0),b=c.ground(x1,y1);const lim=c.d*4;if(a&&b&&Math.hypot(a[0]-c.eye[0],a[1]-c.eye[1])<lim&&Math.hypot(b[0]-c.eye[0],b[1]-c.eye[1])<lim)c.set({x:c.x+a[0]-b[0],y:c.y+a[1]-b[1]});
    else{const k=c.w/c.W,u=-(x1-x0)*k,v=(y1-y0)*k/Math.max(.25,c.e);c.set({x:c.x+u*c.r[0]+v*Math.sin(c.a),y:c.y+u*c.r[1]+v*Math.cos(c.a)})}this.moved()}
  turn(da,de=0,smooth){const c=this.cam;if(smooth)return this.fly({a:c.a+da,e:this.is3D?Math.min(1,Math.max(.17,c.e+de)):1},{ms:350});c.set({a:c.a+da,e:this.is3D?Math.min(1,Math.max(.17,c.e+de)):1});this.moved()}
  center(){const c=this.cam;return toLatLon(c.x,c.y)}
  frame(now){this.pending=false;if(this.off||document.hidden)return;
    let live=false;if(this.anim){const n=this.anim;if(!n.t0)n.t0=now-8;const t=Math.min(1,(now-n.t0)/n.T);n.step(t);if(t>=1){this.anim=null;n.done()}live=true;this.last=performance.now();this.emit('move')}
    const c=this.cam.update(),moving=live||performance.now()-(this.last||0)<180;
    if(moving&&this.was){const dt=now-this.was;if(dt<250){this.avg=(this.avg||16)*.9+dt*.1;this.fps=1000/this.avg;if(this.choice==='auto'||this.tier!=='high'){if(this.avg>19.5&&now-(this.adj||0)>300){this.scale=Math.max(.55,this.scale*.86);this.adj=now;this.avg=17}else if(this.avg<17.2&&this.scale<1&&now-(this.adj||0)>6000){this.scale=Math.min(1,this.scale*1.1);this.adj=now}}}}
    this.was=moving?now:0;
    if(this.tiles){this.tiles.upload(moving?4:14);this.tiles.want(c,this.q,this.opt)}
    const s=this.dpr*(moving?this.scale:1);this.render(Math.round(c.W*s),Math.round(c.H*s));
    this.emit('frame');if(this.anim||moving||this.tiles?.ready.length)this.draw();
    else if(this.tiles&&!this.tiles.busy&&!this.idle){this.idle=true;this.emit('idle')}
    if(this.tiles?.busy)this.idle=false}
  render(width,height){const r=this.r,c=this.cam,q=this.q,o=this.opt,flat=c.fov<.3;r.begin(c,this.env,width,height);if(!this.tiles)return;
    const solid=[],ground=[],road=[],mark=[],houses=[],mpp=c.mpp;
    for(const t of this.tiles.tiles.values()){if(t.state!==3||t.d<0)continue;
      if(t.set==='h'){if(!o.buildings)continue;for(const h of t.list){const d=c.box([h.x-440,h.y-440,0,h.x+440,h.y+440,h.top]);if(d<0)continue;const m=d*mpp;houses.push([d,t.mesh,h,m<q.walls&&!flat?[h.at[0],h.at[4]]:m<q.small?[h.at[0],flat?h.at[2]:h.at[3]]:[h.at[1],flat?h.at[2]:h.at[3]],m])}}
      else if(t.set==='g')for(const k of t.list){if(!this.shows(k.tag))continue;const d=c.box(k.b);if(d<0)continue;const m=d*mpp;(k.cls==='ground'?ground:road).push([t.mesh,k,k.far[Math.min(k.far.length-1,m>2.6?2:m>.65?1:0)]])}
      else if(t.set==='d'){const x=this.tiles.get('x'+t.id.slice(1));for(const k of t.list){if(!this.shows(k.tag))continue;const d=c.box(k.b);if(d<0)continue;const m=d*mpp;
          if(k.cls==='mark'){if(m<q.marks)mark.push([t.mesh,k])}else if(m<q.near&&!(k.x&&x&&m<q.full))solid.push([d,t.mesh,k])}}
      else for(const k of t.list){const d=c.box(k.b);if(d>=0&&d*mpp<q.full&&this.tiles.get('d'+t.id.slice(1)))solid.push([d,t.mesh,k])}}
    if(this.far)for(const k of this.far.list){const d=c.box(k.b);if(d<0)continue;if(d*mpp<q.near&&this.tiles.get(k.cell))continue;solid.push([d,this.far,k])}
    solid.sort((a,b)=>a[0]-b[0]);houses.sort((a,b)=>a[0]-b[0]);
    const chunk=(m,k,l)=>r.part(m,k.o[0],k.o[1],k.o[2],k.s[0],k.s[1],l?l[0]:k.first,l?l[1]:k.count);
    const things=()=>{for(const s of this.sets){const med=s.name==='median';if(med?!o.medians:!o.paint)continue;for(const g of s.cells){const d=c.box(g.b);if(d<0||d*mpp>q.marks)continue;const all=med?!o.mappedOnly:!o.vrOn;r.many(s.mesh,g.x,g.y,g.first,all?g.n:g.plain)}}};
    r.mode(false,true);for(const [,m,k] of solid)chunk(m,k);for(const [,m,h,[i,j]] of houses)r.part(m,h.x,h.y,0,1,1,i,j-i);things();
    r.mode(false,false);for(const [m,k] of mark)chunk(m,k);for(const l of road)chunk(...l);for(const l of ground)chunk(...l);if(this.ground){r.raw(this.ground,this.ground.g,this.ground.n-this.ground.g);r.raw(this.ground,0,this.ground.g)}
    if(o.shadows&&q.shadow&&!flat){r.shadows(true);r.mode(true,false);for(const [d,m,k] of solid)if(d*mpp<q.shadow*2)chunk(m,k);for(const [,m,h,[i,j],p] of houses)if(p<q.shadow)r.part(m,h.x,h.y,0,1,1,i,j-i);things();r.shadows(false)}
    r.sky()}
  /** Picture of the current map at full resolution */
  async picture(paint){const c=this.cam,s=Math.min(2,Math.max(1,devicePixelRatio||1));this.render(Math.round(c.W*s),Math.round(c.H*s));const k=document.createElement('canvas');k.width=this.canvas.width;k.height=this.canvas.height;const g=k.getContext('2d');g.drawImage(this.canvas,0,0);paint?.(g,s,k.width,k.height);this.draw();return new Promise(ok=>k.toBlob(ok,'image/png'))}
}
export {FOV2,FOV3,LIMIT};
