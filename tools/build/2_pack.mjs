// Step 2. Cuts the exported version 4 geometry into compressed map tiles.
// Usage: node build/2_pack.mjs <version-4 Explore.html> <WORK folder> <output data folder>
// No shape is re-drawn. Vertices are only rounded: at most 16 mm sideways and 2 mm in height for the
// tiled layers, and building outlines keep their exact version 4 numbers.
import fs from 'fs';import path from 'path';import zlib from 'zlib';import crypto from 'crypto';
import {MeshoptEncoder as ME} from 'meshoptimizer/encoder';import {MeshoptSimplifier as MS} from 'meshoptimizer/simplifier';
await ME.ready;await MS.ready;MS.useExperimentalFeatures=true;
const [SRC,WORK,OUT]=process.argv.slice(2);
fs.rmSync(OUT,{recursive:true,force:true});for(const d of ['g','h','d','x'])fs.mkdirSync(path.join(OUT,d),{recursive:true});
const meta=JSON.parse(fs.readFileSync(WORK+'/parts/meta.json')),ui=JSON.parse(fs.readFileSync(WORK+'/ui.json'));
const read=(i,e,T)=>{const b=fs.readFileSync(`${WORK}/parts/${i}.${e}`);return new T(b.buffer,b.byteOffset,b.byteLength/4)};
const CELL=800,cellOf=(x,y)=>[Math.round((x+300)/CELL),Math.round((y-30)/CELL)],sec=i=>Math.floor(i/4);
const report={maxShift:{xy:0,z:0},parts:meta.length,triangles:{}};
const palette=[],palIx=new Map();const pal=c=>{const k=c.join();if(!palIx.has(k)){palIx.set(k,palette.length);palette.push(c)}return palIx.get(k)};
/* ---------- container: 'PPT5' + header length + JSON + payload, gzip ---------- */
const files={};
function save(rel,head,blobs){const j=Buffer.from(JSON.stringify(head)),pad=(4-(j.length+8)%4)%4,h=Buffer.alloc(8);h.write('PPT5',0);h.writeUInt32LE(j.length+pad,4);
 const raw=Buffer.concat([h,j,Buffer.alloc(pad,32),...blobs]),z=zlib.gzipSync(raw,{level:9});fs.writeFileSync(path.join(OUT,rel),z);files[rel]=z.length;return z.length}
class Pack{constructor(){this.blobs=[];this.at=0}add(u){const b=Buffer.from(u.buffer,u.byteOffset,u.byteLength),p=(4-b.length%4)%4,o=this.at;this.blobs.push(b);if(p)this.blobs.push(Buffer.alloc(p));this.at+=b.length+p;return [o,b.length]}}
/* ---------- chunks ---------- */
// A chunk collects triangles [part, a, b, c] that share a place, a class and a visibility tag.
const store=new Map();
const put=(cls,tag,key,part,tri)=>{const k=cls+'|'+tag+'|'+key;let c=store.get(k);if(!c)store.set(k,c={cls,tag,key,runs:new Map()});let r=c.runs.get(part);if(!r)c.runs.set(part,r=[]);r.push(tri)};
const V=[],F=[],glob=[];
const count=(k,n)=>report.triangles[k]=(report.triangles[k]||0)+n;
for(const m of meta){
 if(m.tag.startsWith('median')||m.tag==='after'&&m.layer===2)continue; // repeated objects, handled as instances
 const v=V[m.i]=read(m.i,'v',Float32Array),f=F[m.i]=read(m.i,'f',Uint32Array);
 const cut=new Set();if(m.cut)for(const [at,old] of m.cut)at.forEach((t,i)=>{cut.add(t);f.set(old.slice(3*i,3*i+3),3*t)});
 const cls=m.layer===0?'ground':m.layer===2?'struct':m.detail||m.tag?'mark':'road';count(cls,f.length/3);
 for(let t=0;t<f.length/3;t++){
  const a=3*f[3*t],b=3*f[3*t+1],c=3*f[3*t+2];
  if(a===b&&b===c){count('empty in version 4',1);continue}
  const x=(v[a]+v[b]+v[c])/3,y=(v[a+1]+v[b+1]+v[c+1])/3;
  if(cls==='ground'||cls==='road'){const e=Math.max(Math.max(v[a],v[b],v[c])-Math.min(v[a],v[b],v[c]),Math.max(v[a+1],v[b+1],v[c+1])-Math.min(v[a+1],v[b+1],v[c+1]));if(e>800){glob.push([m.i,t]);continue}}
  const [i,j]=cellOf(x,y);let key=i+','+j;
  if(cls==='struct'||cls==='mark')key+=','+Math.floor((x+700-CELL*i)/200)+','+Math.floor((y+370-CELL*j)/200);
  put(cls,m.tag+(cut.has(t)?'+old':''),key,m.i,t);
 }}
/* ---------- quantise, weld, order and encode one chunk ---------- */
function build(c,tris){ // tris: Map(part -> triangle list) or {pos,idx,col} for simplified meshes
 let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
 const each=fn=>{for(const [p,ts] of tris){const v=V[p],f=F[p];for(const t of ts)for(let k=0;k<3;k++)fn(v,3*f[3*t+k],p)}};
 each((v,o)=>{for(let k=0;k<3;k++){const q=v[o+k];if(q<lo[k])lo[k]=q;if(q>hi[k])hi[k]=q}});
 const span=Math.max(hi[0]-lo[0],hi[1]-lo[1])+.1,s=[1/512,1/256,1/128,1/64,1/32].find(s=>span/s<65000),zs=[1/1024,1/512,1/256].find(s=>(hi[2]-lo[2]+.1)/s<65000);
 if(!s||!zs)throw Error('chunk too large '+c.key+' '+span);
 const o=[Math.floor(lo[0]/s)*s,Math.floor(lo[1]/s)*s,Math.floor(lo[2]/zs)*zs];
 const map=new Map(),vert=[],idx=[];let run=[];const runs=[];let last=-1;
 for(const [p,ts] of tris){const v=V[p],f=F[p],col=pal(meta[p].color);run=[];
  for(const t of ts)for(let k=0;k<3;k++){const q=3*f[3*t+k],X=Math.round((v[q]-o[0])/s),Y=Math.round((v[q+1]-o[1])/s),Z=Math.round((v[q+2]-o[2])/zs);
   const dx=Math.max(Math.abs(o[0]+X*s-v[q]),Math.abs(o[1]+Y*s-v[q+1])),dz=Math.abs(o[2]+Z*zs-v[q+2]);if(dx>report.maxShift.xy)report.maxShift.xy=dx;if(dz>report.maxShift.z)report.maxShift.z=dz;
   const key=X+','+Y+','+Z+','+col;let i=map.get(key);if(i===undefined){i=vert.length/4;map.set(key,i);vert.push(X,Y,Z,col)}run.push(i)}
  runs.push(run)}
 // triangle order between version 4 parts decides which paint wins where two lie at the same height, so it is kept
 let I=new Uint32Array(runs.reduce((s,r)=>s+r.length,0)),at=0;const nv=vert.length/4;
 for(const r of runs){const u=new Uint32Array(r);I.set(r.length>30?opt(u,nv):u,at);at+=r.length}
 const [re,un]=ME.reorderMesh(new Uint32Array(I),false,false);// remap only
 return {I,vert:new Uint16Array(vert),nv,o,s,zs,lo,hi}}
function opt(u,nv){const c=new Uint32Array(u);ME.reorderMesh(c,true,true);// c now holds reordered+remapped ids; recover original ids through the remap
 const d=new Uint32Array(u),[remap]=ME.reorderMesh(d,true,true);const inv=new Map();remap.forEach((n,i)=>{if(n!==0xffffffff)inv.set(n,i)});return d.map(i=>inv.get(i))}
// Far copies of roads and ground: the same vertices with fewer triangles, within 0.5 m and 2 m of the full outline.
function farLods(I,v,n,q){const pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[3*i]=v[4*i]*q.s;pos[3*i+1]=v[4*i+1]*q.s;pos[3*i+2]=v[4*i+2]*q.zs}
 const runs=[];for(let a=0;a<I.length;){let b=a;const c=v[4*I[a]+3];while(b<I.length&&v[4*I[b]+3]===c)b+=3;runs.push([a,b]);a=b}
 return [.5,2].map(e=>{const out=[];for(const [a,b] of runs){const part=I.slice(a,b);if(part.length<60){out.push(...part);continue}for(const i of MS.simplify(part,pos,3,0,e,['ErrorAbsolute','Prune'])[0])out.push(i)}return new Uint32Array(out)})}
function encode(P,q,far){ // vertex fetch order follows first use
 const remap=new Int32Array(q.nv).fill(-1),v=new Uint16Array(q.vert.length);let n=0;const I=q.I.map(i=>{if(remap[i]<0){v.set(q.vert.subarray(4*i,4*i+4),4*n);remap[i]=n++}return remap[i]});
 const ev=ME.encodeVertexBuffer(new Uint8Array(v.buffer,0,n*8),n,8),ei=ME.encodeIndexBuffer(new Uint8Array(I.buffer),I.length,4);
 const r={n,m:I.length,v:P.add(ev),i:P.add(ei)};
 if(far&&I.length>300){r.l=[];let last=I.length;for(const L of farLods(I,v,n,q)){if(L.length>last*.8||!L.length){r.l.push(null);continue}last=L.length;r.l.push([L.length,P.add(ME.encodeIndexBuffer(new Uint8Array(L.buffer),L.length,4))])}far[0]+=I.length/3;far[1]+=(r.l[0]?.[0]??I.length)/3;far[2]+=last/3}
 return r}
const r3=a=>a.map(x=>+x.toFixed(2));
function chunkHead(c,q,e){return {c:c.cls,t:c.tag,k:c.key,o:q.o,s:[q.s,q.zs],b:[...r3(q.lo),...r3(q.hi)],...e}}
/* ---------- landmark levels of detail ---------- */
let vid=1e6;
function simplify(c,err){ // returns a new triangle source with simplified indices per colour
 const out=new Map();
 for(const [p,ts] of c.runs){const v=V[p],f=F[p],map=new Map(),pos=[],idx=[];
  for(const t of ts)for(let k=0;k<3;k++){const q=3*f[3*t+k],key=v[q].toFixed(3)+','+v[q+1].toFixed(3)+','+v[q+2].toFixed(3);let i=map.get(key);if(i===undefined){i=pos.length/3;map.set(key,i);pos.push(v[q],v[q+1],v[q+2])}idx.push(i)}
  const P=new Float32Array(pos),I=new Uint32Array(idx);let R=I;
  if(I.length>90){R=MS.simplify(I,P,3,0,err,['ErrorAbsolute','Prune'])[0];
   if(R.length>I.length*.3&&I.length>3000){const e=MS.getScale(P,3);const S=MS.simplifySloppy(I,P,3,null,Math.max(36,3*Math.floor(I.length*.04)),err*1.6/e)[0];if(S.length&&S.length<R.length)R=S}}
  if(!R.length)continue;const id=vid++;V[id]=P;F[id]=R;meta[id]=meta[p];out.set(id,Array.from({length:R.length/3},(_,i)=>i))}
 return out}
const tri=m=>{let n=0;for(const t of m.values())n+=t.length;return n};
/* ---------- write tiles ---------- */
const group=(cls,by)=>{const g=new Map();for(const c of store.values())if(cls.includes(c.cls)){const [i,j]=c.key.split(',').map(Number),k=by(i,j);if(!g.has(k))g.set(k,[]);g.get(k).push(c)}return g};
const farStat=[0,0,0],ix={g:{},h:{},d:{},x:{}};
for(const [k,cs] of group(['ground','road'],(i,j)=>sec(i)+'_'+sec(j))){const P=new Pack(),ch=cs.map(c=>{const q=build(c,c.runs);return chunkHead(c,q,encode(P,q,farStat))});ix.g[k]=save(`g/${k}.bin`,{chunks:ch},P.blobs)}
{const P=new Pack(),pos=[],col=[];glob.sort((a,b)=>a[0]-b[0]);for(const [p,t] of glob)for(let k=0;k<3;k++){const q=3*F[p][3*t+k];pos.push(V[p][q],V[p][q+1],V[p][q+2]);col.push(pal(meta[p].color))}
 const layer0=glob.filter(g=>meta[g[0]].layer===0).length*3;save('base.bin',{n:pos.length/3,ground:layer0,pos:P.add(new Float32Array(pos)),col:P.add(new Uint16Array(col))},P.blobs);count('large (stored in base)',glob.length)}
const lodStats=[0,0,0],far=new Pack(),farHead=[];
const S=group(['struct'],(i,j)=>i+'_'+j),M=group(['mark'],(i,j)=>i+'_'+j);
for(const k of new Set([...S.keys(),...M.keys()])){
 const P=new Pack(),X=new Pack(),ch=[],xh=[];
 for(const c of M.get(k)||[]){const q=build(c,c.runs);ch.push(chunkHead(c,q,encode(P,q)))}
 for(const c of S.get(k)||[]){const n0=tri(c.runs),L1=simplify(c,.12),L2=simplify(c,.6);let near=c.runs;lodStats[0]+=n0;
  if(tri(L1)<n0*.75&&n0>600){const q=build(c,c.runs);xh.push(chunkHead(c,q,encode(X,q)));near=L1}
  const q=build(c,near),h=chunkHead(c,q,encode(P,q));if(near===L1)h.x=1;ch.push(h);lodStats[1]+=tri(near);
  if(L2.size){const q=build(c,L2);farHead.push(chunkHead(c,q,encode(far,q)));lodStats[2]+=tri(L2)}}
 ix.d[k]=save(`d/${k}.bin`,{chunks:ch},P.blobs);if(xh.length)ix.x[k]=save(`x/${k}.bin`,{chunks:xh},X.blobs)}
save('landmarks.bin',{chunks:farHead},far.blobs);report.landmarkTriangles={full:lodStats[0],near:lodStats[1],far:lodStats[2]};
fs.writeFileSync(WORK+'/pack_state.json',JSON.stringify({palette,ix,report,files}));
report.roadGroundTriangles={full:farStat[0],far:farStat[1],farthest:farStat[2]};console.log(report,palette.length,'colours');const sum=d=>Object.entries(files).filter(([k])=>k.startsWith(d)).map(x=>x[1]);
for(const d of ['g/','d/','x/','base','landmarks']){const a=sum(d);console.log(d,a.length,'files',(a.reduce((s,x)=>s+x,0)/1e6).toFixed(2),'MB, largest',(Math.max(...a)/1e3).toFixed(0),'KB')}
