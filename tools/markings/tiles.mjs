// Reads and rewrites single chunks of a map tile, without the display filter of src/map/junctions.js.
import {MeshoptDecoder as MD} from '../../src/vendor/meshopt_decoder.js';import {MeshoptEncoder as ME} from 'meshoptimizer/encoder';import {MeshoptSimplifier as MS} from 'meshoptimizer/simplifier';
await MD.ready;await ME.ready;await MS.ready;MS.useExperimentalFeatures=true;
/** every triangle of a chunk as [colour, [[x,y,z],[x,y,z],[x,y,z]]] in metres */
export function triangles(data,c){const V=new Uint8Array(c.n*8),I=new Uint32Array(c.m),sub=([o,l])=>data.subarray(o,o+l);MD.decodeVertexBuffer(V,c.n,8,sub(c.v));MD.decodeIndexBuffer(new Uint8Array(I.buffer),c.m,4,sub(c.i));const v=new Uint16Array(V.buffer),out=[];
  for(let i=0;i<I.length;i+=3)out.push([v[4*I[i]+3],[0,1,2].map(q=>{const w=4*I[i+q];return [v[w]*c.s[0]+c.o[0],v[w+1]*c.s[0]+c.o[1],v[w+2]*c.s[1]+c.o[2]]})]);return out}
/** one chunk in the map format, from the same kind of list; far: also make the simpler versions for distant views */
export function chunk(head,tris,P,far){let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const [,t] of tris)for(const p of t)p.forEach((v,k)=>{lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)});
  const span=Math.max(hi[0]-lo[0],hi[1]-lo[1])+.1,s=[1/512,1/256,1/128,1/64,1/32].find(s=>span/s<65000),zs=1/1024,o=[Math.floor(lo[0]/s)*s,Math.floor(lo[1]/s)*s,Math.floor(lo[2]/zs)*zs],map=new Map(),v=[],I=[];
  for(const [c,t] of tris){const T=t.map(p=>{const q=[Math.round((p[0]-o[0])/s),Math.round((p[1]-o[1])/s),Math.round((p[2]-o[2])/zs),c],k=q.join();let i=map.get(k);if(i===undefined){map.set(k,i=v.length/4);v.push(...q)}return i});if(T[0]!==T[1]&&T[1]!==T[2]&&T[0]!==T[2])I.push(...T)}
  const n=v.length/4,f=a=>a.map(x=>+x.toFixed(2)),enc=I=>P.add(ME.encodeIndexBuffer(new Uint8Array(new Uint32Array(I).buffer),I.length,4)),r={...head,o,s:[s,zs],b:[...f(lo),...f(hi)],n,m:I.length,v:P.add(ME.encodeVertexBuffer(new Uint8Array(new Uint16Array(v).buffer),n,8)),i:enc(I)};
  if(far&&I.length>300){const pos=new Float32Array(3*n);for(let i=0;i<n;i++){pos[3*i]=v[4*i]*s;pos[3*i+1]=v[4*i+1]*s;pos[3*i+2]=v[4*i+2]*zs}let last=I.length;
    r.l=[.5,2].map(e=>{const out=[];for(let a=0;a<I.length;){let b=a;const c=v[4*I[a]+3];while(b<I.length&&v[4*I[b]+3]===c)b+=3;const part=new Uint32Array(I.slice(a,b));if(part.length<60)out.push(...part);else for(const i of MS.simplify(part,pos,3,0,e,['ErrorAbsolute','Prune'])[0])out.push(i);a=b}if(!out.length||out.length>last*.8)return null;last=out.length;return [out.length,enc(out)]})}
  return r}
