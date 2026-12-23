// Standard road markings: turns one marking into flat polygons, in metres. Used by the editor and later by the 3D map.
export const SIZES={lineW:.15,laneDash:3,laneGap:6,centreDash:3,centreGap:3,bar:.5,barGap:.5,crossW:4,stopW:.4,arrowL:5};
const WHITE='#fffdf3',AMBER='#ffbd38',YELLOW='#ffce19';
export const COLOR={lane:WHITE,solid:WHITE,centre:AMBER,centre1:AMBER,centre2:AMBER,edge:WHITE};
/** Point and direction at distance d along a line */
function walker(p){const at=[0];for(let i=1;i<p.length;i++)at.push(at[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));return {at,len:at[at.length-1],pt(d){let i=1;while(i<p.length-1&&at[i]<d)i++;const l=at[i]-at[i-1]||1,t=(d-at[i-1])/l;return [p[i-1][0]+(p[i][0]-p[i-1][0])*t,p[i-1][1]+(p[i][1]-p[i-1][1])*t]}}}
/** The part of a line from a to b, as a band of width w, moved sideways by off */
function band(p,W,a,b,w,off){const q=[W.pt(a)];for(let i=1;i<p.length-1;i++)if(W.at[i]>a+.01&&W.at[i]<b-.01)q.push(p[i]);q.push(W.pt(b));const L=[],R=[];
  q.forEach((c,i)=>{const e=q[Math.max(0,i-1)],f=q[Math.min(q.length-1,i+1)],n=(u,v)=>{const l=Math.hypot(v[0]-u[0],v[1]-u[1])||1;return [-(v[1]-u[1])/l,(v[0]-u[0])/l]},m=i&&i<q.length-1?(([a,b],[c,d])=>{const s=1+a*c+b*d;return s<.3?[a,b]:[(a+c)/s,(b+d)/s]})(n(e,c),n(c,f)):n(e,f);
    L.push([c[0]+m[0]*(off+w/2),c[1]+m[1]*(off+w/2)]);R.push([c[0]+m[0]*(off-w/2),c[1]+m[1]*(off-w/2)])});return [...L,...R.reverse()]}
export function polygons(o,S=SIZES){
  if(o.k==='line'){const W=walker(o.p),c=COLOR[o.s],out=[];if(W.len<.2)return out;
    if(o.s==='lane'||o.s==='centre'){const d=o.s==='lane'?S.laneDash:S.centreDash,g=o.s==='lane'?S.laneGap:S.centreGap,n=Math.max(1,Math.round((W.len+g)/(d+g))),s=(W.len+g)/n;// whole dashes only, so both ends look finished
      for(let i=0;i<n;i++)out.push([c,band(o.p,W,i*s,Math.min(W.len,i*s+Math.max(.5,s-g)),S.lineW,0)])}
    else for(const off of o.s==='centre2'?[S.lineW,-S.lineW]:[0])out.push([c,band(o.p,W,0,W.len,S.lineW,off)]);
    return out}
  if(o.k==='box'){const p=o.p,out=[],loop=[...p,p[0]];for(let i=0;i<4;i++)out.push([YELLOW,seg(loop[i],loop[i+1],.3,.15)]);return [...out,[YELLOW,seg(p[0],p[2],.3)],[YELLOW,seg(p[1],p[3],.3)]]}
  const u=[Math.cos(o.a),Math.sin(o.a)],T=(x,y)=>[o.x+u[0]*x-u[1]*y,o.y+u[1]*x+u[0]*y],rect=(x,y,w,h)=>[T(x-w/2,y-h/2),T(x+w/2,y-h/2),T(x+w/2,y+h/2),T(x-w/2,y+h/2)];
  if(o.k==='stop')return [[WHITE,rect(0,0,o.len,S.stopW)]];
  if(o.k==='cross'){const n=Math.max(2,Math.floor((o.len+S.barGap)/(S.bar+S.barGap))),s=S.bar+S.barGap;return Array.from({length:n},(_,i)=>[WHITE,rect(0,(i-(n-1)/2)*s,o.w||S.crossW,S.bar)])}
  // arrow: x runs along the traffic, y to its left. Long, slim heads, because drivers see them at a flat angle
  const k=S.arrowL/5,out=[],poly=l=>{const p=l.map(([x,y])=>T(x*k,y));let q=0;p.forEach((c,i)=>{const d=p[(i+1)%p.length];q+=(c[0]-o.x)*(d[1]-o.y)-(d[0]-o.x)*(c[1]-o.y)});out.push([WHITE,q<0?p.reverse():p])}/* all parts turn the same way, so overlaps stay filled */,has=c=>o.t.includes(c),h=.11,both=has('l')&&has('r'),s=has('s'),turn=has('l')||has('r');
  const c=s?-.5:1.65,b=c-1.35,z=s?.68:.85,y0=!s&&turn&&!both?(has('l')?-.38:.38):0;// c: middle of the side heads, b: where the stem starts to bend, y0: a single turn is centred as a whole
  poly([[-2.5,y0-h],[s?.85:b+.02,y0-h],[s?.85:b+.02,y0+h],[-2.5,y0+h]]);
  if(s)poly([[.8,-.42],[2.5,0],[.8,.42]]);
  for(const [t,m] of [['l',1],['r',-1]])if(has(t)){const w=.32,I=[],O=[],n=10,e=.46;// quarter turn from the stem into the side head
    for(let i=0;i<=n;i++){const q=i/n*Math.PI/2,x=Math.sin(q),y=1-Math.cos(q);O.push([b+(c+w/2-b)*x,y0+m*(-h+(e+h)*y)]);I.push([b+(c-w/2-b)*x,y0+m*(h+(e-h)*y)])}
    for(let i=0;i<n;i++)poly([O[i],O[i+1],I[i+1],I[i]]);
    poly([[c-z,y0+m*(e-.03)],[c+z,y0+m*(e-.03)],[c,y0+m*1.02]])}
  return out}
function seg(a,b,w,ext=0){const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,x=(b[0]-a[0])/l,y=(b[1]-a[1])/l,n=[-y*w/2,x*w/2];a=[a[0]-x*ext,a[1]-y*ext];b=[b[0]+x*ext,b[1]+y*ext];return [[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]]}
