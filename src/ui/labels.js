// Place names on the map. Names never overlap: important ones are placed first and the rest wait for room.
import {nameOf} from './i18n.js';import {ORIGIN} from '../map/camera.js';
export class Labels{
  constructor(root,view,places,open){this.root=root;this.v=view;this.on=true;this.size=new Map();this.open=open;this.items=places.map(p=>({p,x:p.x??p.p[0]-ORIGIN[0],y:p.y??p.p[1]-ORIGIN[1],z:p.p?p.p[2]:0,rank:p.rank??3,max:p.max??1e9,min:p.min??0}));view.addEventListener('frame',()=>this.draw())}
  refresh(){for(const i of this.items)if(i.el){i.el.remove();i.el=null}this.draw()}
  el(i){if(!i.el){const b=i.el=document.createElement('button');b.className='label r'+Math.min(4,i.rank)+(i.p.kind==='bridge'?' br':'');b.type='button';b.tabIndex=-1;b.innerHTML='<i></i><span></span>';b.lastChild.textContent=nameOf(i.p);b.onclick=()=>this.open(i.p);this.root.append(b);i.w=b.offsetWidth;i.h=b.offsetHeight}return i.el}
  /** areas covered by the interface */
  taken(){const n=performance.now();if(!this.cover||n-this.at>250){this.at=n;this.cover=(this.avoid||[]).map(s=>document.querySelector(s)).filter(e=>e&&e.offsetWidth).map(e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})}return [...this.cover]}
  draw(){const c=this.v.cam,used=this.taken(),hide=i=>{if(i.el&&i.vis){i.el.style.visibility='hidden';i.vis=false}};
    if(!this.on){for(const i of this.items)hide(i);return}
    const list=[];for(const i of this.items){i.show=false;if(c.w>i.max||c.w<i.min||i.rank>=4&&c.w>2600||i.rank===3&&c.w>5200||i.rank===2&&c.w>11000)continue;const [x,y,d]=c.project(i.x,i.y,c.fov<.3?0:i.z);if(d<c.near||d>c.far*.6||x<0||y<0||x>c.W||y>c.H)continue;i.sx=x;i.sy=y;i.s=i.rank*1e5+(i.vis?-4e4:0)+d*(c.fov<.3?0:1);list.push(i)}
    list.sort((a,b)=>a.s-b.s);let n=0;const max=c.W<600?9:26;
    for(const i of list){if(n>=max)break;this.el(i);const x=Math.round(i.sx-i.w/2),y=Math.round(i.sy-i.h-8);if(x<4||x+i.w>c.W-4||y<4||y+i.h>c.H-30)continue;if(used.some(u=>x<u[2]+6&&x+i.w+6>u[0]&&y<u[3]+4&&y+i.h+12>u[1]))continue;used.push([x,y,x+i.w,y+i.h+8]);i.show=true;n++;i.el.style.transform=`translate(${x}px,${y}px)`;if(!i.vis){i.el.style.visibility='visible';i.vis=true}}
    for(const i of this.items)if(!i.show)hide(i)}
}
