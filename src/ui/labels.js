// Place names. They are drawn into the map picture itself: separate page elements cost a third of the frame rate.
// Names never overlap: important ones are placed first and the rest wait for room.
import {nameOf} from './i18n.js';import {ORIGIN} from '../map/camera.js';
const PAD=5,TIP=5;// room for the shadow, height of the pointer
export class Labels{
  constructor(view,places,open){this.v=view;this.on=true;this.open=open;this.shown=[];this.items=places.map(p=>({p,x:p.p[0]-ORIGIN[0],y:p.p[1]-ORIGIN[1],z:p.p[2]||0,rank:p.rank??3,max:p.max??1e9,min:p.min??0}));
    view.addEventListener('frame',()=>this.draw());view.addEventListener('restored',()=>this.refresh(true));
    view.addEventListener('tap',e=>{const i=this.hit(e.detail.x,e.detail.y,e.detail.touch?8:0);if(i)this.open(i.p)});
    view.canvas.addEventListener('pointermove',e=>{if(!e.buttons&&e.pointerType==='mouse')view.canvas.style.cursor=this.hit(e.clientX,e.clientY)?'pointer':''});
    this.refresh()}
  /** Draws the names again, after a language change or when a font has arrived */
  refresh(lost){for(const i of this.items){if(i.s&&!lost)this.v.freeSprite(i.s);i.s=null}this.v.draw();
    const text=this.items.map(i=>nameOf(i.p)).join('');Promise.all(['Inter',"'Noto Sans Khmer'"].map(f=>document.fonts.load('600 12px '+f,text))).then(r=>{const key=nameOf(this.items[0].p);if(r.some(x=>x.length)&&this.fonts!==key){this.fonts=key;for(const i of this.items){if(i.s)this.v.freeSprite(i.s);i.s=null}this.v.draw()}}).catch(()=>{})}
  sprite(i){if(i.s)return i.s;const s=Math.min(2,devicePixelRatio||1),k=document.createElement('canvas'),g=k.getContext('2d'),font=`600 12px Inter,'Noto Sans Khmer',sans-serif`,name=nameOf(i.p);g.font=font;
    const w=Math.ceil(g.measureText(name).width)+18,h=/[\u1780-\u17ff]/.test(name)?28:24,W=w+2*PAD,H=h+TIP+2*PAD;k.width=Math.ceil(W*s);k.height=Math.ceil(H*s);g.scale(s,s);g.font=font;
    const dark=i.rank===1,gold=i.p.kind==='bridge';g.shadowColor='rgba(16,47,64,.35)';g.shadowBlur=4*s;g.shadowOffsetY=s;g.fillStyle=dark?'#102F40':gold?'#FFCE19':'#fff';
    g.beginPath();g.roundRect?.(PAD,PAD,w,h,7);if(!g.roundRect)g.rect(PAD,PAD,w,h);g.moveTo(W/2-6,PAD+h-1);g.lineTo(W/2,PAD+h+TIP);g.lineTo(W/2+6,PAD+h-1);g.closePath();g.fill();
    g.shadowColor='transparent';g.fillStyle=dark?'#fff':'#102F40';g.textBaseline='middle';g.textAlign='center';g.fillText(name,W/2,PAD+h/2+.5);
    i.w=w;i.h=h;return i.s=this.v.makeSprite(k,W,H)}
  hit(x,y,m=0){return this.shown.findLast(i=>x>=i.px-m&&x<=i.px+i.w+m&&y>=i.py-m&&y<=i.py+i.h+TIP+m)}
  /** areas covered by the interface */
  taken(){const n=performance.now();if(!this.cover||n-this.at>500){this.at=n;this.cover=(this.avoid||[]).map(s=>document.querySelector(s)).filter(e=>e&&e.offsetWidth).map(e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})}return [...this.cover]}
  draw(){const c=this.v.cam,was=new Set(this.shown);this.shown=[];if(!this.on)return;const used=this.taken(),list=[];
    for(const i of this.items){if(c.w>i.max||c.w<i.min||i.rank>=4&&c.w>2600||i.rank===3&&c.w>5200||i.rank===2&&c.w>11000)continue;const [x,y,d]=c.project(i.x,i.y,c.fov<.3?0:i.z);if(d<c.near||c.free&&d>(c.free.z<12?450:2500)||c.fov>.3&&d>c.far*.6||x<0||y<0||x>c.W||y>c.H)continue;i.sx=x;i.sy=y;i.o=i.rank*1e5+(was.has(i)?-4e4:0)+d*(c.fov<.3?0:1);list.push(i)}
    list.sort((a,b)=>a.o-b.o);const max=c.W<600?9:26;
    for(const i of list){if(this.shown.length>=max)break;this.sprite(i);const x=Math.round(i.sx-i.w/2),y=Math.round(i.sy-i.h-8);if(x<4||x+i.w>c.W-4||y<4||y+i.h>c.H-30)continue;if(used.some(u=>x<u[2]+6&&x+i.w+6>u[0]&&y<u[3]+4&&y+i.h+12>u[1]))continue;used.push([x,y,x+i.w,y+i.h+8]);i.px=x;i.py=y;this.shown.push(i)}
    this.v.sprites(this.shown.map(i=>[i.s,i.px-PAD,i.py-PAD]))}
}
