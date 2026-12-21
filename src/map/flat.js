// Lightweight 2D map for devices without WebGL 2 and for slow connections. Shows ready-made pictures of the same map.
import {Camera,FOV2,LIMIT} from './camera.js';import {Motion} from './motion.js';import {bindInput} from './input.js';
export class FlatMap extends Motion{
  constructor(canvas,base){super();this.canvas=canvas;this.base=base;this.cam=new Camera();this.is3D=false;this.tier=this.choice='flat';this.opt={};this.g=canvas.getContext('2d',{alpha:false});this.img=new Map();this.resize();
    new ResizeObserver(()=>{this.resize();this.draw()}).observe(canvas.parentElement);document.addEventListener('visibilitychange',()=>!document.hidden&&this.draw());addEventListener('online',()=>{for(const [k,t] of this.img)if(t.bad)this.img.delete(k);this.draw()});bindInput(this)}
  resize(){const p=this.canvas.parentElement;this.cam.W=Math.max(1,p.clientWidth);this.cam.H=Math.max(1,p.clientHeight);this.cam.update()}
  home(){return {...super.home(),a:0,e:1,fov:FOV2,w:Math.max(2600,super.home().w*.8)}}
  fly(to,o){return super.fly({...to,a:0,e:1,z:0,fov:FOV2},o)}
  turn(){}mode(){}set(k,v){this.opt[k]=v}quality(){}
  async start(view){this.cam.set({...(view||this.home()),a:0,e:1,z:0,fov:FOV2});const r=await fetch(this.base+'2d/index.json');if(!r.ok)throw Error('HTTP '+r.status);this.ix=await r.json();this.draw();return new Promise(ok=>this.first=ok)}
  tile(l,i,j){const k=l+'/'+i+'_'+j;let t=this.img.get(k);if(!t){const im=new Image();t={im,ok:false,n:0};this.img.set(k,t);im.decoding='async';im.onload=()=>{t.ok=true;this.draw()};im.onerror=()=>{if(++t.n<4)setTimeout(()=>im.src=url+'&r='+t.n,600*3**t.n);else{t.bad=true;this.emit('load','failed')}};const url=this.base+'2d/'+k+'.webp?v='+this.ix.v;im.src=url}t.used=performance.now();return t}
  frame(now){this.pending=false;if(document.hidden)return;const live=this.step(now),c=this.cam;if(c.a){c.a=0;c.update()}this.paint(this.canvas,Math.min(2,devicePixelRatio||1));this.emit('frame');if(live)this.draw()}
  paint(cv,s){const c=this.cam,g=cv===this.canvas?this.g:cv.getContext('2d'),W=Math.round(c.W*s),H=Math.round(c.H*s);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
    g.setTransform(1,0,0,1,0,0);g.fillStyle='#dfd9c8';g.fillRect(0,0,W,H);if(!this.ix)return;const mpp=c.w/c.W/s,k=1/mpp,L=this.ix.levels;let best=0;while(best<L.length-1&&L[best].m>mpp*1.35)best++;
    let need=0,have=0;for(let l=0;l<=best;l++){const v=L[l],S=v.m*this.ix.size,x0=c.x-W*mpp/2,x1=c.x+W*mpp/2,y0=c.y-H*mpp/2,y1=c.y+H*mpp/2;if(l&&l<best-1)continue;
      for(let i=Math.max(v.i0,Math.floor(x0/S));i<=Math.min(v.i1,Math.floor(x1/S));i++)for(let j=Math.max(v.j0,Math.floor(y0/S));j<=Math.min(v.j1,Math.floor(y1/S));j++){const t=this.tile(l,i,j);need++;if(t.ok||t.bad)have++;if(!t.ok)continue;const X=Math.round((i*S-x0)*k),Y=Math.round((y1-(j+1)*S)*k);g.drawImage(t.im,X,Y,Math.round(((i+1)*S-x0)*k)-X,Math.round((y1-j*S)*k)-Y)}}
    if(!this.shown&&need&&have===need){this.shown=true;this.first?.()}
    if(this.img.size>220){const old=[...this.img].filter(([,t])=>performance.now()-t.used>3000).sort((a,b)=>a[1].used-b[1].used);for(const [k] of old.slice(0,80))this.img.delete(k)}}
  makeSprite(k,w,h){return {k,w,h}}freeSprite(){}
  sprites(list){const s=this.canvas.width/this.cam.W;for(const [q,x,y] of list)this.g.drawImage(q.k,x*s,y*s,q.w*s,q.h*s)}
  async picture(paint){const k=document.createElement('canvas'),s=Math.min(2,devicePixelRatio||1);this.paint(k,s);paint?.(k.getContext('2d'),s,k.width,k.height);return new Promise(ok=>k.toBlob(ok,'image/png'))}
}
export {LIMIT};
