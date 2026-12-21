// Turns a downloaded .bin tile into vertex and index buffers. Runs in the web worker and in the data checks.
import {MeshoptDecoder} from '../vendor/meshopt_decoder.js';
export const ready=MeshoptDecoder.ready;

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
    list.push({cls:c.c,tag:c.t,key:c.k,o:c.o,s:c.s,b:c.b,x:c.x||0,first:full[0],count:c.m,far});v+=c.n;
  }
  return {vert:vert.buffer,index,list};
}

const BIG=120*1024*2,TALL=1500; // roof area 120 m2 (in 1/32 m units, doubled) and height 15 m (in cm)
/** Buildings: walls are raised from the roof outlines. Index order: small roofs, big roofs, tall walls, short walls. */
export function houses(f){
  const cells=[];let NV=0,NI=0;const parts=f.head.cells.map(c=>{
    const nv=joined(f,c.nv),nt=joined(f,c.nt),z=joined(f,c.z),k=bytesOf(f,c.k),dx=joined(f,c.dx),dy=joined(f,c.dy),t=joined(f,c.t),e=typed(f,c.e,Int16Array),o=typed(f,c.o,Int16Array);
    let V=0,T=0;for(let b=0;b<nv.length;b++){V+=nv[b]*(k[b]>>4?3:1);T+=nt[b]}
    const vert=new Int16Array(4*(V+e.length/6*4+o.length/4)),g=[[],[],[],[]];let v=0,p=0,q=0,x=0,y=0;
    const put=(a,b,c,d)=>{vert[4*v]=a;vert[4*v+1]=b;vert[4*v+2]=c;vert[4*v+3]=d;return v++};
    const xs=[],ys=[];
    for(let b=0;b<nv.length;b++){
      const n=nv[b],m=nt[b]*3,h=z[b],rk=k[b]&15,wk=k[b]>>4,v0=v;
      for(let i=0;i<n;i++,p++){x=x+(dx[p]>>1^-(dx[p]&1))<<16>>16;y=y+(dy[p]>>1^-(dy[p]&1))<<16>>16;xs[i]=x;ys[i]=y;put(x,y,h,rk)}
      let area=0;for(let i=0;i<m;i+=3){const a=t[q+i],c=t[q+i+1],d=t[q+i+2];area+=Math.abs((xs[c]-xs[a])*(ys[d]-ys[a])-(xs[d]-xs[a])*(ys[c]-ys[a]))}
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
export function base(f){return {pos:typed(f,f.head.pos,Float32Array),col:typed(f,f.head.col,Uint16Array),n:f.head.n,ground:f.head.ground}}
export function instances(f){return f.head.sets.map(s=>({name:s.name,tag:s.tag,n:s.n,m:s.m,count:s.count,v:typed(f,s.v,Float32Array),i:typed(f,s.i,Uint16Array),inst:typed(f,s.inst,Float32Array),flag:typed(f,s.flag,Uint8Array)}))}
