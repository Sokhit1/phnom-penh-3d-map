// The 3D map: camera, streaming, drawing. The interface only talks to this class (and to the 2D fallback, which has the same methods).
import {Camera,FOV2,FOV3,LIMIT} from './camera.js';import {Motion} from './motion.js';
import {Renderer} from './renderer.js';import {Tiles,NEAR_ROADS} from './tiles.js';import {LEVELS,deviceTier} from './quality.js';import {bindInput} from './input.js';
import {World} from '../world/world.js';import {Cameras} from '../world/cameras.js';import {Modules} from '../world/api.js';
const DAY={haze:[.86,.895,.91],sky:[.50,.70,.84],night:0},NIGHT={haze:[.055,.085,.13],sky:[.015,.03,.065],night:1};
/** Cuts the far ground into triangles of at most 1 km. Whole, some are 43 km wide: seen from eye level their depth is so
 *  inexact that they cover the streets. */
function fine(d,max=1000){const pos=[],col=[];let ground=0;const cut=(a,b,c,k)=>{const l=[[a,b,c],[b,c,a],[c,a,b]].map(([p,q,r])=>[Math.hypot(p[0]-q[0],p[1]-q[1]),p,q,r]).sort((x,y)=>y[0]-x[0])[0];
    if(l[0]<=max){pos.push(...a,...b,...c);col.push(k,k,k);return}const [,p,q,r]=l,m=[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2];cut(p,m,r,k);cut(m,q,r,k)};
  for(let i=0;i<d.n;i+=3){if(i===d.ground)ground=col.length;const v=j=>[d.pos[3*j],d.pos[3*j+1],d.pos[3*j+2]];cut(v(i),v(i+1),v(i+2),d.col[i])}
  return {pos:new Float32Array(pos),col:new Uint16Array(col),n:col.length,ground:d.ground>=d.n?col.length:ground}}
export class MapView extends Motion{
  constructor(canvas,base,quality='auto'){super();this.canvas=canvas;this.base=base;this.cam=new Camera();this.is3D=true;
    this.opt={buildings:true,shadows:true,paint:true,yellow:true,medians:true,mappedOnly:false,vrOn:true,vrMarks:true,vrInfra:true,vrEst:true,night:false,
      real:true,details:true,materials:true,plants:true,plantsEst:true,lamps:true,water:true,reflect:true,fog:true,bloom:true};
    this.choice=quality;this.tier=quality==='auto'?deviceTier():quality;this.q=LEVELS[this.tier];this.scale=1;this.env={...DAY};this.sets=[];this.fps=0;
    this.r=new Renderer(canvas,{antialias:this.q.aa});this.resize();this.reach=1;
    this.cams=new Cameras(this);this.modules=new Modules(this);try{this.world=new World(this)}catch(e){console.warn('The realistic view is not available:',e.message);this.opt.real=false}
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.off=true;this.emit('lost')});
    canvas.addEventListener('webglcontextrestored',async()=>{this.r.bytes=0;this.r.setup();this.world?.setup();this.tiles.lost();await this.common();this.off=false;this.emit('restored');this.draw()});
    new ResizeObserver(()=>{this.resize();this.draw()}).observe(canvas.parentElement);
    document.addEventListener('visibilitychange',()=>!document.hidden&&this.draw());bindInput(this)}
  async start(view){this.cam.set(view||this.home());
    const res=await fetch(this.base+'index.json');if(!res.ok)throw Error('HTTP '+res.status);this.index=await res.json();this.r.palette(this.index.palette,this.index.mat);
    this.tiles=new Tiles(this.base,this.index,this.r,k=>{this.emit('load',k);if(k!=='bytes')this.draw()});
    const first=this.common();this.draw();await first;this.draw()}
  /** Files used everywhere: far ground, distant landmarks, signs, traffic lights and medians */
  async common(){const T=this.tiles,one=(id,kind)=>T.file(id,kind);
    const b=one('base.bin','base').then(d=>{const g=fine(d);this.ground=this.r.floats(g.pos,g.col);this.ground.n=g.n;this.ground.g=g.ground;this.draw()});
    const l=one('landmarks.bin','chunks').then(d=>{this.far=this.r.mesh('tile',d.vert,d.index);this.far.list=d.list;for(const c of d.list){const [i,j]=c.key.split(',');c.cell='d/'+i+'_'+j}this.draw()});
    const s=one('instances.bin','instances').then(list=>{this.sets=list.map(s=>this.group(s));this.draw()});
    await b;await Promise.all([l,s])}
  group(s){const rows=Array.from({length:s.count},(_,i)=>{const o=9*i,x=s.inst[o],y=s.inst[o+1];return {i,k:Math.floor(x/800)+','+Math.floor(y/800),x,y,f:s.flag[i]}}).sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:a.f-b.f),data=new Float32Array(9*s.count),cells=[];
    rows.forEach((r,n)=>{let c=cells[cells.length-1];if(!c||c.k!==r.k)cells.push(c={k:r.k,x:Math.floor(r.x/800)*800,y:Math.floor(r.y/800)*800,first:n,n:0,plain:0,b:[1e9,1e9,0,-1e9,-1e9,8.5]});c.n++;if(!r.f)c.plain++;
      c.b[0]=Math.min(c.b[0],r.x-7);c.b[1]=Math.min(c.b[1],r.y-7);c.b[3]=Math.max(c.b[3],r.x+7);c.b[4]=Math.max(c.b[4],r.y+7);
      const o=9*r.i;for(let k=0;k<9;k++)data[9*n+k]=s.inst[o+k];data[9*n]-=c.x;data[9*n+4]-=c.x;data[9*n+1]-=c.y;data[9*n+5]-=c.y});
    return {name:s.name,mesh:this.r.instanced(s,data),cells}}
  shows(tag){const o=this.opt;if(!tag)return true;const old=tag.endsWith('+old');if(old){if(o.vrOn)return false;tag=tag.slice(0,-4)}
    switch(tag){case '':return true;case 'before':return !o.paint;case 'after':return o.paint;case 'yellow':return o.yellow;
      case 'vr:markings':return o.vrOn&&o.vrMarks;case 'vr:infrastructure':return o.vrOn&&o.vrInfra;case 'vr:estimated':return o.vrOn&&o.vrEst;default:return !tag.startsWith('vr:')||o.vrOn}}
  set(k,v){this.opt[k]=v;if(k==='night')Object.assign(this.env,v?NIGHT:DAY);this.emit('option',k);this.draw()}
  /** 0.5 to 2: how far detail is drawn, on top of the quality level */
  distance(f){this.reach=f;this.q=this.level();this.draw()}
  level(){const q={...LEVELS[this.tier]},f=this.reach||1;for(const k of ['marks','near','full','walls','facade','plants'])q[k]*=f;q.facade*=this.ease??1;q.plants*=this.ease??1;return q}
  quality(choice){this.choice=choice;this.ease=1;this.tier=choice==='auto'?deviceTier():choice;this.q=this.level();this.scale=1;this.resize();this.draw()}
  resize(){const p=this.canvas.parentElement;this.cam.W=Math.max(1,p.clientWidth);this.cam.H=Math.max(1,p.clientHeight);this.dpr=Math.min(devicePixelRatio||1,this.q.dpr);this.cam.update()}
  mode(is3D){if(is3D===this.is3D)return;this.is3D=is3D;const c=this.cam;c.settle();this.emit('mode');return this.fly(is3D?{e:this.keep??.69,fov:FOV3}:(this.keep=c.e>.98?.69:c.e,{e:1,fov:FOV2}),{ms:900})}
  turn(da,de=0,smooth){const c=this.cam;if(smooth)return this.fly({a:c.a+da,e:this.is3D?Math.min(1,Math.max(.17,c.e+de)):1},{ms:350});c.set({a:c.a+da,e:this.is3D?Math.min(1,Math.max(.17,c.e+de)):1});this.moved()}
  frame(now){this.pending=false;if(this.off||document.hidden)return;
    const live=this.step(now)|this.cams.tick(now)|this.modules.step(Math.min(.1,(now-(this.at||now))/1000));this.at=now;clearTimeout(this.beat);
    const c=this.cam.update(),moving=live||performance.now()-(this.last||0)<180;
    if(moving&&this.was){const dt=now-this.was;if(dt<250){this.avg=(this.avg||16)*.9+dt*.1;this.fps=1000/this.avg;if(this.choice==='auto'||this.tier!=='high'){if(this.avg>19.5&&now-(this.adj||0)>300){this.scale=Math.max(.55,this.scale*.86);if(this.choice==='auto'&&this.scale<=.56&&(this.ease??1)>.42){this.ease=(this.ease??1)*.88;this.q=this.level()}this.adj=now;this.avg=17}else if(this.avg<17.2&&this.scale<1&&now-(this.adj||0)>6000){this.scale=Math.min(1,this.scale*1.1);this.adj=now}}}}
    this.was=moving?now:0;
    if(this.tiles){this.tiles.upload(moving?4:14);this.tiles.want(c,this.q,this.opt);if(this.real)this.world.want(c)}
    const alive=this.real&&this.world.alive,s=this.dpr*(moving||alive?this.scale:1);this.render(Math.round(c.W*s),Math.round(c.H*s));
    this.emit('frame');if(this.anim||moving||this.tiles?.ready.length)this.draw();
    else if(this.tiles&&!this.tiles.busy&&!this.idle){this.idle=true;this.emit('idle')}
    if(this.tiles?.busy)this.idle=false;
    if(alive&&!this.pending)this.beat=setTimeout(()=>this.draw(),40)}
  get real(){return !!(this.opt.real&&this.world&&this.tiles)}
  /* place names, drawn on top of the finished picture */
  makeSprite(k,w,h){return this.r.sprite(k,w,h)}
  freeSprite(s){this.r.gl.deleteTexture(s.t)}
  sprites(list){if(!this.off)this.r.sprites(list)}
  render(width,height){const r=this.r,c=this.cam,q=this.q,o=this.opt,flat=c.fov<.3;
    if(this.real)try{return this.world.render(width,height)}catch(e){console.error(e);this.opt.real=false;this.emit('option','real')}
    r.begin(c,this.env,width,height);if(!this.tiles)return;
    const solid=[],ground=[],road=[],mark=[],houses=[],mpp=c.mpp;
    for(const t of this.tiles.tiles.values()){if(t.state!==3||t.d<0)continue;
      if(t.set==='h'){if(!o.buildings)continue;for(const h of t.list){const d=c.box([h.x-440,h.y-440,0,h.x+440,h.y+440,h.top]);if(d<0)continue;const m=d*mpp;houses.push([d,t.mesh,h,m<q.walls&&!flat?[h.at[0],h.at[4]]:m<q.small?[h.at[0],flat?h.at[2]:h.at[3]]:[h.at[1],flat?h.at[2]:h.at[3]],m])}}
      else if(t.set==='o'||t.set==='g'){const full=t.d*mpp<=NEAR_ROADS&&this.tiles.get('g'+t.id.slice(1));if(!full===(t.set==='g'))continue;for(const k of t.list){if(!this.shows(k.tag))continue;const d=c.box(k.b);if(d<0)continue;const m=d*mpp;(k.cls==='ground'?ground:road).push([t.mesh,k,k.far[Math.min(k.far.length-1,m>2.6?2:m>.65?1:0)]])}}
      else if(t.set==='d'){const x=this.tiles.get('x'+t.id.slice(1));for(const k of t.list){if(!this.shows(k.tag))continue;const d=c.box(k.b);if(d<0)continue;const m=d*mpp;
          if(k.cls==='mark'){if(m<q.marks)mark.push([t.mesh,k])}else if(m<q.near&&!(k.x&&x&&m<q.full))solid.push([d,t.mesh,k])}}
      else for(const k of t.list){const d=c.box(k.b);if(d>=0&&d*mpp<q.full&&this.tiles.get('d'+t.id.slice(1)))solid.push([d,t.mesh,k])}}
    if(this.far)for(const k of this.far.list){const d=c.box(k.b);if(d<0)continue;if(d*mpp<q.near&&this.tiles.get(k.cell))continue;solid.push([d,this.far,k])}
    solid.sort((a,b)=>a[0]-b[0]);houses.sort((a,b)=>a[0]-b[0]);
    const chunk=(m,k,l)=>r.part(m,k.o[0],k.o[1],k.o[2],k.s[0],k.s[1],l?l[0]:k.first,l?l[1]:k.count);
    const things=()=>{for(const s of this.sets){const med=s.name==='median';if(med?!o.medians:!s.name.startsWith('light')&&!o.paint)continue;for(const g of s.cells){const d=c.box(g.b);if(d<0||d*mpp>q.marks)continue;const all=med?!o.mappedOnly:!o.vrOn;r.many(s.mesh,g.x,g.y,g.first,all?g.n:g.plain)}}};
    r.mode(false,true);for(const [,m,k] of solid)chunk(m,k);for(const [,m,h,[i,j]] of houses)r.part(m,h.x,h.y,0,1,1,i,j-i);things();
    r.mode(false,false);for(const [m,k] of mark)chunk(m,k);for(const l of road)chunk(...l);for(const l of ground)chunk(...l);if(this.ground){r.raw(this.ground,this.ground.g,this.ground.n-this.ground.g);r.raw(this.ground,0,this.ground.g)}
    if(o.shadows&&q.shadow&&!flat){r.shadows(true);r.mode(true,false);for(const [d,m,k] of solid)if(d*mpp<q.shadow*2)chunk(m,k);for(const [,m,h,[i,j],p] of houses)if(p<q.shadow)r.part(m,h.x,h.y,0,1,1,i,j-i);things();r.shadows(false)}
    r.sky()}
  /** Picture of the current map at full resolution */
  async picture(paint){const c=this.cam,s=Math.min(2,Math.max(1,devicePixelRatio||1));this.render(Math.round(c.W*s),Math.round(c.H*s));const k=document.createElement('canvas');k.width=this.canvas.width;k.height=this.canvas.height;const g=k.getContext('2d');g.drawImage(this.canvas,0,0);paint?.(g,s,k.width,k.height);this.draw();return new Promise(ok=>k.toBlob(ok,'image/png'))}
}
export {FOV2,FOV3,LIMIT};
