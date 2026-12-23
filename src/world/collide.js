// Walls and walkable surfaces around the camera. The worker builds them from the map tiles; walking uses them now, driving can use them later.
import * as D from '../map/decode.js';
export const GRID=8,SIZE=100; // squares of 8 m, 100 x 100 of them in one 800 m cell
/** Worker side. files: {h, g, d, x}: unpacked tiles or null; cell: [x, y] of the lower left corner; hc: index of the building cell */
export function solids({h,g,d},[X,Y],hc){
  const seg=[],flo=[],roof=[];const inb=(a,b,c,e)=>a<X+800&&c>X&&b<Y+800&&e>Y;
  const tri=(p,q,r,ground)=>{const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);if(l<1e-4)return;const x0=Math.min(p[0],q[0],r[0]),x1=Math.max(p[0],q[0],r[0]),y0=Math.min(p[1],q[1],r[1]),y1=Math.max(p[1],q[1],r[1]);if(!inb(x0,y0,x1,y1))return;
    if(Math.abs(nz)/l>.62){flo.push(...p,...q,...r);return}if(ground)return;
    // a steep face becomes a line on the ground with a lower and an upper height
    const P=[p,q,r];let a=p,b=q,m=-1;for(let i=0;i<3;i++){const u=P[i],v=P[(i+1)%3],s=Math.hypot(u[0]-v[0],u[1]-v[1]);if(s>m){m=s;a=u;b=v}}if(m<.05)return;const z0=Math.min(p[2],q[2],r[2]),z1=Math.max(p[2],q[2],r[2]);if(z1-z0>.35)seg.push(a[0],a[1],b[0],b[1],z0,z1)};
  if(h&&hc>=0){const {c,list}=D.outlines(h,hc);for(const b of list){if(b.wall)for(const [i,j] of b.edges)seg.push(b.xs[i]+c.x,b.ys[i]+c.y,b.xs[j]+c.x,b.ys[j]+c.y,0,b.h);for(let i=0;i<b.t.length;i+=3){roof.push(b.xs[b.t[i]]+c.x,b.ys[b.t[i]]+c.y,b.xs[b.t[i+1]]+c.x,b.ys[b.t[i+1]]+c.y,b.xs[b.t[i+2]]+c.x,b.ys[b.t[i+2]]+c.y);flo.push(b.xs[b.t[i]]+c.x,b.ys[b.t[i]]+c.y,b.h,b.xs[b.t[i+1]]+c.x,b.ys[b.t[i+1]]+c.y,b.h,b.xs[b.t[i+2]]+c.x,b.ys[b.t[i+2]]+c.y,b.h)}}}
  for(const [f,ground] of [[g,true],[d,false]]){if(!f)continue;const m=D.chunks(f),V=new Uint16Array(m.vert);for(const k of m.list){if(k.cls==='mark'||k.tag.endsWith('+old')||!inb(k.b[0],k.b[1],k.b[3],k.b[4]))continue;const p=i=>{const v=4*m.index[i];return [V[v]*k.s[0]+k.o[0],V[v+1]*k.s[0]+k.o[1],V[v+2]*k.s[1]+k.o[2]]};for(let i=k.first;i<k.first+k.count;i+=3)tri(p(i),p(i+1),p(i+2),ground)}}
  /* squares: start of the list of each square, then the numbers in it */
  const bin=(n,box)=>{const cnt=new Uint32Array(SIZE*SIZE+1),each=fn=>{for(let i=0;i<n;i++){const [a,b,c,e]=box(i),x0=Math.max(0,Math.floor((a-X)/GRID)),x1=Math.min(SIZE-1,Math.floor((c-X)/GRID)),y0=Math.max(0,Math.floor((b-Y)/GRID)),y1=Math.min(SIZE-1,Math.floor((e-Y)/GRID));for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)fn(y*SIZE+x,i)}};each(k=>cnt[k+1]++);for(let i=0;i<SIZE*SIZE;i++)cnt[i+1]+=cnt[i];const at=cnt.slice(),ids=new Uint32Array(cnt[SIZE*SIZE]);each((k,i)=>{ids[at[k]++]=i});return [cnt,ids]};
  const S=new Float32Array(seg),F=new Float32Array(flo),O=new Float32Array(roof),bb=(A,o,k,n)=>{let a=1e9,b=1e9,c=-1e9,e=-1e9;for(let i=0;i<n;i++){const x=A[o+i*k],y=A[o+i*k+1];a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);e=Math.max(e,y)}return [a,b,c,e]};
  return {X,Y,S,F,O,sg:bin(S.length/6,i=>{const [a,b,c,e]=bb(S,6*i,2,2);return [a-.6,b-.6,c+.6,e+.6]}),fg:bin(F.length/9,i=>bb(F,9*i,3,3)),og:bin(O.length/6,i=>bb(O,6*i,2,3))}}
const inTri=(x,y,a,b,c,d,e,f)=>{const s=(c-a)*(y-b)-(x-a)*(d-b),t=(e-c)*(y-d)-(x-c)*(f-d),u=(a-e)*(y-f)-(x-e)*(b-f);return s>=0&&t>=0&&u>=0||s<=0&&t<=0&&u<=0};
/** Page side: the loaded cells. All questions are answered in local metres. */
export class Solids{
  constructor(){this.cells=new Map()}
  add(c){this.cells.set(c.X+','+c.Y,c)}
  at(x,y){return this.cells.get(Math.floor((x+700)/800)*800-700+','+(Math.floor((y+370)/800)*800-370))}
  *near(x,y,g){const c=this.at(x,y);if(!c)return;const k=Math.floor((y-c.Y)/GRID)*SIZE+Math.floor((x-c.X)/GRID),[at,ids]=c[g];for(let i=at[k];i<at[k+1];i++)yield [c,ids[i]]}
  /** highest surface that can be stood on from height z (one step up at most), or null when nothing is known there */
  floor(x,y,z,step=.55){let h=null;for(const [c,i] of this.near(x,y,'fg')){const F=c.F,o=9*i;if(!inTri(x,y,F[o],F[o+1],F[o+3],F[o+4],F[o+6],F[o+7]))continue;const ux=F[o+3]-F[o],uy=F[o+4]-F[o+1],uz=F[o+5]-F[o+2],vx=F[o+6]-F[o],vy=F[o+7]-F[o+1],vz=F[o+8]-F[o+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;if(Math.abs(nz)<1e-6)continue;const q=F[o+2]-(nx*(x-F[o])+ny*(y-F[o+1]))/nz;if(q<=z+step&&(h===null||q>h))h=q}return h}
  inside(x,y){for(const [c,i] of this.near(x,y,'og')){const O=c.O,o=6*i;if(inTri(x,y,O[o],O[o+1],O[o+2],O[o+3],O[o+4],O[o+5]))return true}return false}
  /** pushes a round body out of the walls between its knees and its head */
  push(x,y,z,r=.38,tall=1.75){let hit=false;for(let n=0;n<4;n++){let best=null,bd=r;for(const [c,i] of this.near(x,y,'sg')){const S=c.S,o=6*i;if(S[o+4]>z+tall||S[o+5]<z+.5)continue;const dx=S[o+2]-S[o],dy=S[o+3]-S[o+1],l=dx*dx+dy*dy||1e-9,t=Math.min(1,Math.max(0,((x-S[o])*dx+(y-S[o+1])*dy)/l)),px=S[o]+dx*t,py=S[o+1]+dy*t,d=Math.hypot(x-px,y-py);if(d<bd){bd=d;best=[px,py]}}if(!best)break;hit=true;const d=bd||1e-3;x=best[0]+(x-best[0])/d*(r+.002);y=best[1]+(y-best[1])/d*(r+.002)}return [x,y,hit]}
  crosses(x0,y0,x1,y1,z,tall=1.75){for(const [c,i] of this.near(x1,y1,'sg')){const S=c.S,o=6*i;if(S[o+4]>z+tall||S[o+5]<z+.5)continue;const s=(a,b,c,d,e,f)=>(c-a)*(f-b)-(e-a)*(d-b);if(s(x0,y0,x1,y1,S[o],S[o+1])*s(x0,y0,x1,y1,S[o+2],S[o+3])<0&&s(S[o],S[o+1],S[o+2],S[o+3],x0,y0)*s(S[o],S[o+1],S[o+2],S[o+3],x1,y1)<0)return true}return false}
}
