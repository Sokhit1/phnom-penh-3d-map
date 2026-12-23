// Detailed buildings for the streets close to the camera. Runs in the web worker.
// The outline and the height come from the map data. Everything added here (balconies, shops, roofs, tanks, signs)
// is an estimate, chosen from a number that belongs to the building, so it looks the same on every visit.
import {outlines,styleOf} from '../map/decode.js';
const PATCH=100,FRONT=16,PARTY=32,R={slab:8,rail:9,ac:10,tank:11,awning:12,sign:13,hut:14,roof:15};
/** hints: [x, y, radius, 5 temple | 6 government] in local metres */
export function facade(f,cell,hints=[]){
  const {c,list,extra,odd}=outlines(f,cell),V=[],U=[],wall=[],patches=new Map();let n=0;
  const vert=(x,y,z,w,u,len,H,sd)=>{V.push(Math.round(x*32),Math.round(y*32),Math.round(z*100),w);U.push(Math.max(0,Math.min(65535,Math.round(u*100))),Math.min(65535,Math.round(len*100)),Math.max(0,Math.min(65535,Math.round(H*100))),sd);return n++};
  const quad=(I,a,b,z0,z1,w,len,H,sd)=>{const p=vert(a[0],a[1],z1,w,0,len,H,sd),q=vert(b[0],b[1],z1,w,len,len,H,sd),r=vert(b[0],b[1],z0,w,len,len,H,sd),s=vert(a[0],a[1],z0,w,0,len,H,sd);I.push(p,q,r,p,r,s)};
  const poly=(I,pts,w,len,H,sd)=>{const v=pts.map(p=>vert(p[0],p[1],p[2],w,p[3]||0,len,H,sd));for(let i=1;i<v.length-1;i++)I.push(v[0],v[i],v[i+1])};
  /* a box along direction t with outward direction o: used for slabs, tanks, air conditioners and signs */
  const box=(I,x,y,t,o,w,d,z0,z1,code,sd,H=0,bottom=true)=>{const P=(a,b)=>[x+t[0]*a+o[0]*b,y+t[1]*a+o[1]*b],a=P(-w/2,0),b=P(w/2,0),e=P(w/2,d),g=P(-w/2,d);
    quad(I,g,e,z0,z1,code,w,H||z1,sd);quad(I,a,g,z0,z1,code,d,H||z1,sd);quad(I,e,b,z0,z1,code,d,H||z1,sd);poly(I,[[...a,z1],[...b,z1],[...e,z1],[...g,z1]],code,w,H||z1,sd);if(bottom)poly(I,[[...a,z0],[...b,z0],[...e,z0],[...g,z0]],code,w,H||z1,sd)};
  /* where are other buildings? */
  const G=8,grid=new Map(),key=(x,y)=>Math.floor(x/G)*4096+Math.floor(y/G);
  for(const b of list)for(let i=0;i<b.t.length;i+=3){const [p,q,r]=[b.t[i],b.t[i+1],b.t[i+2]],X=[b.xs[p],b.xs[q],b.xs[r]],Y=[b.ys[p],b.ys[q],b.ys[r]],T=[b,...X,...Y];for(let x=Math.floor(Math.min(...X)/G);x<=Math.floor(Math.max(...X)/G);x++)for(let y=Math.floor(Math.min(...Y)/G);y<=Math.floor(Math.max(...Y)/G);y++){const k=x*4096+y;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(T)}}
  const heightAt=(x,y,me)=>{let h=0;for(const [b,x0,x1,x2,y0,y1,y2] of grid.get(key(x,y))||[]){if(b===me||b.h<=h)continue;const s=(x1-x0)*(y-y0)-(x-x0)*(y1-y0),u=(x2-x1)*(y-y1)-(x-x1)*(y2-y1),v=(x0-x2)*(y-y2)-(x-x2)*(y0-y2);if(s>=0&&u>=0&&v>=0||s<=0&&u<=0&&v<=0)h=b.h}return h};
  for(const b of list){const {xs,ys,seed:sd,h}=b,m=xs.length;let cx=0,cy=0;for(let i=0;i<m;i++){cx+=xs[i]/m;cy+=ys[i]/m}
    let style=styleOf(b.area,h,sd);for(const [x,y,r,k] of hints)if(Math.hypot(cx+c.x-x,cy+c.y-y)<r&&h<26)style=k;
    const pk=Math.floor(cx/PATCH)+','+Math.floor(cy/PATCH);let D=patches.get(pk);if(!D)patches.set(pk,D={I:[],b:[1e9,1e9,-1e9,-1e9],top:0});D.b[0]=Math.min(D.b[0],...xs);D.b[1]=Math.min(D.b[1],...ys);D.b[2]=Math.max(D.b[2],...xs);D.b[3]=Math.max(D.b[3],...ys);D.top=Math.max(D.top,h+6);
    let o=sd;const rnd=()=>{o=Math.imul(o^o>>>7,1597334677)+12345|0;return ((o>>>9)&65535)/65536};
    /* roof */
    const four=m===4&&b.edges.length===4,flatRoof=(b.roof&3)>1||h>17||b.area>750,pitched=four&&!flatRoof&&h<17||four&&style>=5,parapet=flatRoof&&h>5&&!pitched?.75:0,rk=R.roof;
    const roofZ=h-parapet,kind=style===5?0:style===6?0:b.roof&3;
    if(pitched){ // hip roof over the four corners; two tiers with a steep top for temple halls
      const e=b.edges,ring=[e[0][0],e[0][1]];for(let g=0;g<2;g++){const last=ring[ring.length-1],nx=e.find(q=>(q[0]===last||q[1]===last)&&!(ring.includes(q[0])&&ring.includes(q[1])));if(nx)ring.push(nx[0]===last?nx[1]:nx[0])}
      if(ring.length===4){const P=ring.map(i=>[xs[i],ys[i]]),len=(i,j)=>Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1]);if(len(0,1)+len(2,3)<len(1,2)+len(3,0))P.push(P.shift());
        const wide=(Math.hypot(P[1][0]-P[2][0],P[1][1]-P[2][1])+Math.hypot(P[3][0]-P[0][0],P[3][1]-P[0][1]))/2,long=Math.hypot(P[0][0]-P[1][0],P[0][1]-P[1][1]),mid=(a,q,s)=>[a[0]+(q[0]-a[0])*s,a[1]+(q[1]-a[1])*s],over=.55/Math.max(wide,3);
        const E=P.map(p=>[cx+(p[0]-cx)*(1+over),cy+(p[1]-cy)*(1+over)]),tier=(E,z,rise,cut)=>{const a=mid(E[0],E[3],.5),q=mid(E[1],E[2],.5),r1=mid(a,q,cut),r2=mid(a,q,1-cut),k=kind/100;for(const f of [[E[0],E[1],r2,r1],[E[2],E[3],r1,r2],[E[3],E[0],r1],[E[1],E[2],r2]])poly(D.I,f.map(p=>[p[0],p[1],p===r1||p===r2?z+rise:z,k]),rk,1,1,sd)};
        const hip=Math.min(.48,wide*.5/Math.max(long,1));
        if(style===5){tier(E,h-.2,wide*.34,.06);const S=P.map(p=>[cx+(p[0]-cx)*.66,cy+(p[1]-cy)*.66]);tier(S,h+wide*.20,wide*.42,.03)}
        else tier(E,h-.15,Math.min(3.6,wide*(b.roof&1?.12:.26)),hip);poly(wall,P.map(p=>[p[0],p[1],h-.2,kind/100]),rk,1,1,sd)}
      else for(let i=0;i<b.t.length;i+=3)poly(wall,[0,1,2].map(q=>[xs[b.t[i+q]],ys[b.t[i+q]],h,kind/100]),rk,1,1,sd)}
    else for(let i=0;i<b.t.length;i+=3)poly(wall,[0,1,2].map(q=>[xs[b.t[i+q]],ys[b.t[i+q]],roofZ,kind/100]),rk,1,1,sd);
    /* walls */
    const fronts=[];for(const [i,j,k] of b.edges){let A=[xs[i],ys[i]],B=[xs[j],ys[j]];const L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<.02)continue;let t=[(B[0]-A[0])/L,(B[1]-A[1])/L],o=[t[1],-t[0]];if((xs[k]-A[0])*o[0]+(ys[k]-A[1])*o[1]>0){[A,B]=[B,A];t=[-t[0],-t[1]];o=[-o[0],-o[1]]}
      if(!b.wall)continue;const X=(A[0]+B[0])/2,Y=(A[1]+B[1])/2,near=Math.max(heightAt(X+o[0]*.8,Y+o[1]*.8,b),heightAt(X+o[0]*1.8,Y+o[1]*1.8,b)),open=!near&&!heightAt(X+o[0]*3.6,Y+o[1]*3.6,b)&&!heightAt(X+o[0]*6.5,Y+o[1]*6.5,b),front=open&&L>2.6;
      const code=style|(front?FRONT:0)|(near>h*.45?PARTY:0);quad(wall,A,B,0,h,code,L,h,sd);if(front)fronts.push({A,B,t,o,L,X,Y});else if(!near&&L>2.5&&h>5&&style<3&&rnd()<.5){const s=(rnd()-.5)*(L-1.5),z=4.6+3.35*Math.floor(rnd()*Math.max(1,(h-5)/3.35));if(z<h-1)box(D.I,X+t[0]*s,Y+t[1]*s,t,o,.85,.32,z,z+.6,R.ac,sd)}}
    /* street side */
    const shop=style===0||style===2&&h<20,gh=Math.min(4.1,h),floors=Math.max(0,Math.round((h-gh-.7)/3.35)),F=floors?(h-gh-.7)/floors:0;fronts.sort((a,b)=>b.L-a.L);
    fronts.slice(0,b.area>600?6:3).forEach((w,q)=>{const {t,o,L,X,Y}=w,at=(s,d=0)=>[X+t[0]*s+o[0]*d,Y+t[1]*s+o[1]*d];
      if(shop&&h>4){const bays=Math.max(1,Math.round(L/4.4)),B=L/bays;for(let i=0;i<bays&&i<14;i++){const s=(i+.5)*B-L/2,k=rnd(),[x,y]=at(s);
          if(k<.52&&h>5.2){const z=Math.min(3.35,h-1.4),W=Math.min(B-.3,4.6);box(D.I,x,y,t,o,W,.14,z,z+1,R.sign,(sd+i*37)&65535,z+1)}
          if(k>.36&&k<.80){const a=at(s-B/2+.1,.03),e=at(s+B/2-.1,.03),g=at(s+B/2-.1,1.7),d=at(s-B/2+.1,1.7),z=Math.min(3.2,h-.6);poly(D.I,[[...a,z,0],[...e,z,B],[...g,z-.62,B],[...d,z-.62,0]],R.awning,B,z,(sd+i*29)&65535);quad(D.I,d,g,z-.85,z-.62,R.awning,B,z,(sd+i*29)&65535)}}}
      if(floors&&style!==3&&style!==2&&style<5){const p=style===0?.72:style===4?.8:.35,deep=style===4?1.25:.95;if(rnd()<p){const bays=Math.max(1,Math.round(L/(style===4?6.5:L<9?L:4.6))),B=L/bays,skip=style===4?2:1;for(let j=0;j<floors&&j<40;j++)for(let i=0;i<bays&&i<16;i++){if(style===4&&(i%skip))continue;const z=gh+j*F,W=Math.min(B-.25,style===4?B*.9:B),[x,y]=at((i+.5)*B-L/2);
            box(D.I,x,y,t,o,W,deep,z-.12,z+.03,R.slab,sd);const rail=(s0,d0,s1,d1)=>{const a=at((i+.5)*B-L/2+s0,d0),e=at((i+.5)*B-L/2+s1,d1);quad(D.I,a,e,z+.03,z+1,R.rail,Math.hypot(s1-s0,d1-d0),z+1,sd)};rail(-W/2,deep-.04,W/2,deep-.04);rail(-W/2,0,-W/2,deep-.04);rail(W/2,0,W/2,deep-.04)}}
        else if(style<2&&q===0)for(let j=0;j<Math.min(floors,6);j++)if(rnd()<.6){const s=(rnd()-.5)*(L-1.4),[x,y]=at(s),z=gh+j*F+.25;box(D.I,x,y,t,o,.85,.32,z,z+.6,R.ac,sd)}}});
    /* roof top */
    if(!pitched&&h>5.5&&b.area>28){const T=[];for(let i=0;i<b.t.length;i+=3){const p=[b.t[i],b.t[i+1],b.t[i+2]],a=Math.abs((xs[p[1]]-xs[p[0]])*(ys[p[2]]-ys[p[0]])-(xs[p[2]]-xs[p[0]])*(ys[p[1]]-ys[p[0]]))/2;T.push([a,p])}T.sort((a,b)=>b[0]-a[0]);const spot=()=>{const [,p]=T[Math.floor(rnd()*Math.min(2,T.length))],g=[xs[p[0]]+xs[p[1]]+xs[p[2]],ys[p[0]]+ys[p[1]]+ys[p[2]]].map(v=>v/3);return g};
      const e=b.edges[0],L=Math.hypot(xs[e[1]]-xs[e[0]],ys[e[1]]-ys[e[0]])||1,t=[(xs[e[1]]-xs[e[0]])/L,(ys[e[1]]-ys[e[0]])/L],o=[t[1],-t[0]];
      if(b.area>45&&h<45&&rnd()<.6){const [x,y]=spot(),w=2.3+rnd()*1.2;box(D.I,x-o[0]*w/2,y-o[1]*w/2,t,o,w,w,roofZ,roofZ+2.4,R.hut,sd,0,false)}
      const tanks=h>22?2:rnd()<.72?1:0;for(let i=0;i<tanks;i++){const [x0,y0]=spot(),x=x0+t[0]*(1.7+i*1.7),y=y0+t[1]*(1.7+i*1.7),r=.55+rnd()*.25,z=roofZ+.9,H=1.3+rnd()*.7,N=8;if(!heightInside(b,x,y,r+.3))continue;for(let k=0;k<N;k++){const a=k*Math.PI*2/N,g=(k+1)*Math.PI*2/N;quad(D.I,[x+r*Math.cos(a),y+r*Math.sin(a)],[x+r*Math.cos(g),y+r*Math.sin(g)],z,z+H,R.tank,1,1,sd)}
        poly(D.I,Array.from({length:N},(_,k)=>[x+r*Math.cos(k*Math.PI*2/N),y+r*Math.sin(k*Math.PI*2/N),z+H]),R.tank,1,1,sd);for(const [a,g] of [[-1,-1],[1,1],[-1,1],[1,-1]])box(D.I,x+a*r*.6,y+g*r*.6,[1,0],[0,1],.09,.09,roofZ,z,R.ac,sd,0,false)}
      if(b.area>500)for(let i=0;i<Math.min(5,b.area/400);i++){const [x0,y0]=spot(),x=x0+t[0]*(i*2.6-4),y=y0+t[1]*(i*2.6-4);if(heightInside(b,x,y,1.4))box(D.I,x,y,t,o,1.7,1.3,roofZ,roofZ+1.3,R.ac,sd,0,false)}}}
  for(let i=0;i<extra.length;i+=6)quad(wall,[extra[i]/32,extra[i+1]/32],[extra[i+2]/32,extra[i+3]/32],0,extra[i+4]/100,1|PARTY,Math.hypot(extra[i+2]-extra[i],extra[i+3]-extra[i+1])/32,extra[i+4]/100,i*7&65535);
  for(let i=0;i<odd.length;i+=4){V.push(odd[i],odd[i+1],odd[i+2],1|PARTY);U.push(0,300,Math.max(0,odd[i+2]),i&65535);wall.push(n++)}
  const index=new Uint32Array(wall.length+[...patches.values()].reduce((s,p)=>s+p.I.length,0)),out=[];index.set(wall);let at=wall.length;
  for(const p of patches.values())if(p.I.length){for(let i=0;i<p.I.length;i++)index[at+i]=p.I[i];out.push({first:at,count:p.I.length,b:[p.b[0]+c.x-2,p.b[1]+c.y-2,0,p.b[2]+c.x+2,p.b[3]+c.y+2,p.top]});at+=p.I.length}
  const pos=new Int16Array(V),uv=new Uint16Array(U);return {pos,uv,index,wall:wall.length,patches:out,x:c.x,y:c.y,top:c.top,n:list.length}}
function heightInside(b,x,y,r){return [[-r,0],[r,0],[0,-r],[0,r]].every(([a,e])=>{const X=x+a,Y=y+e;for(let i=0;i<b.t.length;i+=3){const [p,q,g]=[b.t[i],b.t[i+1],b.t[i+2]],f=(u,v)=>(b.xs[v]-b.xs[u])*(Y-b.ys[u])-(X-b.xs[u])*(b.ys[v]-b.ys[u]),s=f(p,q),t=f(q,g),w=f(g,p);if(s>=0&&t>=0&&w>=0||s<=0&&t<=0&&w<=0)return true}return false})}
