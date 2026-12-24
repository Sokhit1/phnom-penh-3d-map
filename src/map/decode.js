import {detailJunction} from "./detailJunction.js";
import {roadBuildings} from './roadBuildings.js';
import {accessReady,removeAccess} from './access.js';
import {cleanup} from './cleanup.js';
import {fillets} from './fillets.js';
import {trimDrives,trimLoops} from './drives.js';
import {restrictMarkings} from './junctions.js';
// Turns a downloaded .bin tile into vertex and index buffers. Runs in the web worker and in the data checks.
import {MeshoptDecoder} from '../vendor/meshopt_decoder.js';
export const ready=Promise.all([MeshoptDecoder.ready,accessReady]);

export async function unpack(bytes){
  const raw=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const dv=new DataView(raw.buffer);
  if(raw.length<8||String.fromCharCode(...raw.subarray(0,4))!=='PPT5')throw Error('not a map tile');
  const n=dv.getUint32(4,true);
  return {head:JSON.parse(new TextDecoder().decode(raw.subarray(8,8+n))),raw,at:8+n};
}
const bytesOf=(f,[o,l])=>f.raw.subarray(f.at+o,f.at+o+l);
const typed=(f,r,T)=>new T(f.raw.buffer.slice(f.at+r[0],f.at+r[0]+r[1]));
const joined=(f,r)=>{const b=bytesOf(f,r),n=b.length>>1,o=new Uint16Array(n);for(let i=0;i<n;i++)o[i]=b[i]|b[n+i]<<8;return o};

/** Roads, ground, markings and landmarks: every chunk of the file goes into one vertex and one index buffer. */
export function chunks(f){
  const cs=f.head.chunks,N=cs.reduce((s,c)=>s+c.n,0),M=cs.reduce((s,c)=>s+c.m+(c.l||[]).reduce((q,l)=>q+(l?l[0]:0),0),0);
  const vert=new Uint8Array(N*8),index=new Uint32Array(M),list=[];let v=0,i=0;
  for(const c of cs){
    MeshoptDecoder.decodeVertexBuffer(vert.subarray(v*8,(v+c.n)*8),c.n,8,bytesOf(f,c.v));
    const read=(m,at)=>{const part=new Uint32Array(m);MeshoptDecoder.decodeIndexBuffer(new Uint8Array(part.buffer),m,4,bytesOf(f,at));for(let k=0;k<m;k++)index[i+k]=part[k]+v;i+=m;return [i-m,m]};
    const full=read(c.m,c.i),far=[full];for(const l of c.l||[])far.push(l?read(...l):far[far.length-1]);
    list.push({cls:c.c,tag:c.t,key:c.k,o:c.o,s:c.s,b:c.b,x:c.x||0,plan:c.plan||0,first:full[0],count:c.m,far});v+=c.n;
  }
  if(f.head.done)return {vert:vert.buffer,index,list}; // stored as it is shown: tools/roads/4_bake.mjs
  restrictMarkings(vert.buffer,index,list);
  return detailJunction(removeAccess(cleanup(trimLoops(fillets(trimDrives({vert:vert.buffer,index,list}))))));
}

/** A number that belongs to one building for ever: the same building always gets the same look. */
export const seedOf=(c,b)=>{let h=Math.imul(c.x+40000,73856093)^Math.imul(c.y+40000,19349663)^Math.imul(b+1,83492791);h^=h>>>13;h=Math.imul(h,1274126177);return (h^h>>>16)&65535};
/** Estimated building type from size alone: 0 shophouse, 1 house, 2 commercial, 3 glass tower, 4 flats or hotel */
export const styleOf=(area,h,seed)=>h>38?(seed&256?3:4):h>19?(seed%5===0?3:seed&512?4:2):area>900?2:area<330&&h>6?0:h<6.5?1:seed&1024?0:1;
const BIG=120*1024*2,TALL=1500; // roof area 120 m2 (in 1/32 m units, doubled) and height 15 m (in cm)
/** True where a Blender model replaces this simple building (index.json, hide: [[x,y,radius]]) */
const hidden=(hide,c,xs,ys,n)=>{let x=0,y=0;for(let i=0;i<n;i++){x+=xs[i];y+=ys[i]}x=x/n/32+c.x;y=y/n/32+c.y;return hide.some(h=>Math.hypot(x-h[0],y-h[1])<h[2])};
/** Every building of one cell as plain outlines in metres, for the detailed facades and for walking */
export function outlines(f,i){const c=f.head.cells[i],blocked=roadBuildings(c),nv=joined(f,c.nv),nt=joined(f,c.nt),z=joined(f,c.z),k=bytesOf(f,c.k),dx=joined(f,c.dx),dy=joined(f,c.dy),t=joined(f,c.t),e=typed(f,c.e,Int16Array),o=typed(f,c.o,Int16Array),list=[];let p=0,q=0,x=0,y=0;
  for(let b=0;b<nv.length;b++){const n=nv[b],m=nt[b]*3,xs=[],ys=[];for(let j=0;j<n;j++,p++){x=x+(dx[p]>>1^-(dx[p]&1))<<16>>16;y=y+(dy[p]>>1^-(dy[p]&1))<<16>>16;xs[j]=x/32;ys[j]=y/32}
    const T=Array.from(t.subarray(q,q+m));q+=m;if(blocked?.has(b))continue;if(f.hide?.length&&hidden(f.hide,c,xs.map(v=>v*32),ys.map(v=>v*32),n))continue;let area=0;for(let j=0;j<m;j+=3)area+=Math.abs((xs[T[j+1]]-xs[T[j]])*(ys[T[j+2]]-ys[T[j]])-(xs[T[j+2]]-xs[T[j]])*(ys[T[j+1]]-ys[T[j]]))/2;
    const n2=new Map();for(let j=0;j<m;j++){const a=T[j],d=T[j%3===2?j-2:j+1],id=a<d?a*65536+d:d*65536+a,w=n2.get(id);if(w)w[3]++;else n2.set(id,[a,d,T[j-j%3+(j+2)%3],1])}
    list.push({b,xs,ys,t:T,h:z[b]/100,roof:k[b]&15,wall:k[b]>>4,area,seed:seedOf(c,b),edges:[...n2.values()].filter(w=>w[3]&1)})}
  return {c,list,extra:e,odd:o}}
/** Buildings: walls are raised from the roof outlines. Index order: small roofs, big roofs, tall walls, short walls. */
export function houses(f){
  const cells=[];let NV=0,NI=0;const parts=f.head.cells.map(c=>{
    const nv=joined(f,c.nv),nt=joined(f,c.nt),z=joined(f,c.z),k=bytesOf(f,c.k),dx=joined(f,c.dx),dy=joined(f,c.dy),t=joined(f,c.t),e=typed(f,c.e,Int16Array),o=typed(f,c.o,Int16Array);
    let V=0,T=0;for(let b=0;b<nv.length;b++){V+=nv[b]*(k[b]>>4?3:1);T+=nt[b]}
    const vert=new Int16Array(4*(V+e.length/6*4+o.length/4)),g=[[],[],[],[]];let v=0,p=0,q=0,x=0,y=0;
    const put=(a,b,c,d)=>{vert[4*v]=a;vert[4*v+1]=b;vert[4*v+2]=c;vert[4*v+3]=d;return v++};
    const xs=[],ys=[],hide=f.hide||[],blocked=roadBuildings(c);
    for(let b=0;b<nv.length;b++){
      const n=nv[b],m=nt[b]*3,h=z[b],v0=v,sd=seedOf(c,b);let rk=k[b]&15,wk=k[b]>>4,area=0;
      for(let i=0;i<n;i++,p++){x=x+(dx[p]>>1^-(dx[p]&1))<<16>>16;y=y+(dy[p]>>1^-(dy[p]&1))<<16>>16;xs[i]=x;ys[i]=y}
      for(let i=0;i<m;i+=3){const a=t[q+i],c=t[q+i+1],d=t[q+i+2];area+=Math.abs((xs[c]-xs[a])*(ys[d]-ys[a])-(xs[d]-xs[a])*(ys[c]-ys[a]))}
      if(blocked?.has(b)||(hide.length&&hidden(hide,c,xs,ys,n))){q+=m;continue}
      const look=styleOf(area/2048,h/100,sd)<<4|(sd&255)<<7;rk|=look;if(wk)wk|=look;for(let i=0;i<n;i++)put(xs[i],ys[i],h,rk);
      const roof=g[area>BIG||h>TALL?1:0];for(let i=0;i<m;i++)roof.push(v0+t[q+i]);
      if(wk){
        const w=g[h>TALL?2:3],top=v;for(let i=0;i<n;i++)put(xs[i],ys[i],h,wk);for(let i=0;i<n;i++)put(xs[i],ys[i],0,wk);
        const wall=(a,c)=>w.push(top+a,top+c,top+n+c,top+a,top+n+c,top+n+a);
        if(m<=60){for(let i=0;i<m;i++){const a=t[q+i],c=t[q+(i%3===2?i-2:i+1)];let n2=0,first=true;
            for(let j=0;j<m;j++){const d=t[q+j],r=t[q+(j%3===2?j-2:j+1)];if(d===a&&r===c||d===c&&r===a){n2++;if(j<i)first=false}}
            if(first&&n2&1)wall(a,c)}}
        else{const s=new Map();for(let i=0;i<m;i++){const a=t[q+i],c=t[q+(i%3===2?i-2:i+1)],id=a<c?a*65536+c:c*65536+a;s.set(id,(s.get(id)||0)+1)}for(const [id,r] of s)if(r%2)wall(Math.floor(id/65536),id%65536)}
      }
      q+=m;
    }
    for(let i=0;i<e.length;i+=6){const a=put(e[i],e[i+1],e[i+4],e[i+5]),b=put(e[i+2],e[i+3],e[i+4],e[i+5]),c2=put(e[i+2],e[i+3],0,e[i+5]),d=put(e[i],e[i+1],0,e[i+5]);g[e[i+4]>TALL?2:3].push(a,b,c2,a,c2,d)}
    for(let i=0;i<o.length;i+=4)g[2].push(put(o[i],o[i+1],o[i+2],o[i+3]));
    NV+=v;NI+=g[0].length+g[1].length+g[2].length+g[3].length;return {c,vert,v,g};
  });
  const vert=new Int16Array(NV*4),index=new Uint32Array(NI);let v=0,i=0;
  for(const {c,vert:a,v:n,g} of parts){
    vert.set(a.subarray(0,4*n),4*v);const at=[];for(const s of g){at.push(i);for(let k=0;k<s.length;k++)index[i++]=s[k]+v}
    cells.push({x:c.x,y:c.y,top:c.top,n:c.b,at:[...at,i]});v+=n;
  }
  return {vert:vert.buffer,index,cells};
}
export {bytesOf,typed};
export function base(f){return {pos:typed(f,f.head.pos,Float32Array),col:typed(f,f.head.col,Uint16Array),n:f.head.n,ground:f.head.ground}}
function originalInstances(f){return f.head.sets.map(s=>({name:s.name,tag:s.tag,n:s.n,m:s.m,count:s.count,v:typed(f,s.v,Float32Array),i:typed(f,s.i,Uint16Array),inst:typed(f,s.inst,Float32Array),flag:typed(f,s.flag,Uint8Array)}))}

// Front of the blue crossing sign faces local -Y. Draw one shared symbol
// for all instances, using the existing white and dark palette entries.
export function instances(f){
  const sets=originalInstances(f),sign=sets.find(s=>s.name==='sign');
  if(!sign)return sets;
  const vertices=Array.from(sign.v),faces=Array.from(sign.i);
  function polygon(points,color=328){
    const n=vertices.length/4;
    for(const [x,z] of points)vertices.push(x,color===14?-.139:-.145,z,color);
    for(let k=2;k<points.length;k++)faces.push(n,n+k-1,n+k);
  }
  polygon([[-.46,2.31],[.46,2.31],[0,3.15]],14);
  for(let i=-2;i<=2;i++){
    const x=i*.145;
    polygon([[x-.047,2.34],[x+.047,2.34],[x*.85+.034,2.413],[x*.85-.034,2.413]]);
  }
  const line=(x,z,X,Z,width)=>{
    const r=width/(2*Math.hypot(X-x,Z-z)),a=(z-Z)*r,b=(X-x)*r;
    polygon([[x-a,z-b],[X-a,Z-b],[X+a,Z+b],[x+a,z+b]]);
  };
  polygon(Array.from({length:16},(_,i)=>[-.051+.052*Math.cos(i*Math.PI/8),2.88+.052*Math.sin(i*Math.PI/8)]));
  line(-.034,2.811,.025,2.626,.081);
  line(-.038,2.773,-.116,2.652,.038);
  line(-.116,2.652,-.21,2.606,.038);
  line(-.01,2.788,.116,2.716,.04);
  line(.108,2.732,.144,2.61,.04);
  line(.016,2.65,-.108,2.531,.055);
  line(-.1,2.548,-.18,2.447,.05);
  line(.016,2.65,.088,2.54,.056);
  line(.074,2.55,.213,2.444,.05);
  sign.v=new Float32Array(vertices);sign.i=new Uint16Array(faces);
  sign.n=vertices.length/4;sign.m=faces.length;

  // Estimated right-side approach positions at City Center Blvd × 102 and 82.
  // Each row is a roadside point and the incoming vehicle direction.
  const approaches=[
    [-1276,789,-.08,1],[-1305,828,.08,-1],[-1314,797,1,.08],[-1267,821,-1,-.08],
    [-1348,1654,-.08,1],[-1366,1687,.08,-1],[-1377,1659,1,.08],[-1340,1679,-1,-.08]
  ];
  const data=Array.from(sign.inst);
  for(const [x,y,dx,dy] of approaches){
    const length=Math.hypot(dx,dy),u=dx/length,w=dy/length;
    data.push(x,y,u,w,x+w,y-u,u,w,0);
  }
  sign.inst=new Float32Array(data);
  sign.count=data.length/9;
  const flags=new Uint8Array(sign.count);flags.set(sign.flag);sign.flag=flags;
  return sets;
}
