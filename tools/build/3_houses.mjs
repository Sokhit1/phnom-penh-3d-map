// Step 3. Packs the building tiles, repeated objects and place lists, then writes data/index.json.
// Usage: node build/3_houses.mjs <version-4 Explore.html> <WORK folder> <output data folder>
import fs from 'fs';import path from 'path';import zlib from 'zlib';import {splitTile,components} from './houses.mjs';
const [SRC,WORK,OUT]=process.argv.slice(2),st=JSON.parse(fs.readFileSync(WORK+'/pack_state.json')),ui=JSON.parse(fs.readFileSync(WORK+'/ui.json')),meta=JSON.parse(fs.readFileSync(WORK+'/parts/meta.json'));
const {palette,ix,report}=st,src=fs.readFileSync(SRC,'latin1');
fs.mkdirSync(OUT+'/h',{recursive:true});
function save(rel,head,blobs){const j=Buffer.from(JSON.stringify(head)),pad=(4-(j.length+8)%4)%4,h=Buffer.alloc(8);h.write('PPT5',0);h.writeUInt32LE(j.length+pad,4);const z=zlib.gzipSync(Buffer.concat([h,j,Buffer.alloc(pad,32),...blobs]),{level:9});fs.writeFileSync(path.join(OUT,rel),z);return z.length}
class Pack{constructor(){this.blobs=[];this.at=0}add(u){const b=Buffer.from(u.buffer,u.byteOffset,u.byteLength),p=(4-b.length%4)%4,o=this.at;this.blobs.push(b);if(p)this.blobs.push(Buffer.alloc(p));this.at+=b.length+p;return [o,b.length]}}
/* ---------- buildings ---------- */
const sectors=new Map();let nB=0,nExtra=0,nSkip=0,nOdd=0,nWall=0,nRoof=0;
const split=u=>{const b=new Uint8Array(u.length*2);u.forEach((v,i)=>{b[i]=v&255;b[u.length+i]=v>>8&255});return b},zz=e=>{const d=e<<16>>16;return (d<<1^d>>31)&0xffff};
for(const m of src.matchAll(/class="houses" data-x="(-?\d+)" data-y="(-?\d+)">([^<]+)</g)){
 const X=+m[1],Y=+m[2],d=zlib.gunzipSync(Buffer.from(m[3],'base64')),a=new Int16Array(d.buffer.slice(d.byteOffset,d.byteOffset+d.length));
 const {roofs,walls,odd}=splitTile(a),left=new Map(walls),byEdge=new Map();nWall+=walls.size;nOdd+=odd.length/12;
 for(const [k,w] of walls){const e=k.slice(0,k.lastIndexOf('|'));if(!byEdge.has(e))byEdge.set(e,[]);byEdge.get(e).push(w[3])}
 const B=components(a,roofs).map(ts=>{
  const id=new Map(),v=[],tri=[],z=a[ts[0]+2],kind=a[ts[0]+3],cnt=new Map();nRoof+=ts.length;
  for(const t of ts){const q=[0,4,8].map(o=>{const s=a[t+o]+','+a[t+o+1];if(!id.has(s)){id.set(s,v.length);v.push([a[t+o],a[t+o+1]])}return s});tri.push(...q.map(s=>id.get(s)));
   for(let e=0;e<3;e++){const p=q[e],r=q[(e+1)%3],s=p<r?p+'|'+r:r+'|'+p;cnt.set(s,(cnt.get(s)||0)+1)}}
  const rim=[...cnt].filter(e=>e[1]%2).map(e=>e[0]),vote={};for(const e of rim)for(const k of byEdge.get(e+'|'+z)||[])vote[k]=(vote[k]||0)+1;
  const wk=+(Object.entries(vote).sort((p,q)=>q[1]-p[1])[0]||[0])[0];
  if(wk)for(const e of rim){const k=e+'|'+z+'|'+wk;if(walls.has(k))left.delete(k);else nSkip++}
  return {v,tri,z,kind,wk,rim}});
 // Walls the outline would add but version 4 does not have (inner edges of doubled outlines) would be hidden, so they are switched off exactly.
 const skip=new Set();B.forEach((b,i)=>{b.skip=b.wk?b.rim.some(e=>!walls.has(e+'|'+b.z+'|'+b.wk)):false;if(b.skip){for(const e of b.rim)if(walls.has(e+'|'+b.z+'|'+b.wk))left.set(e+'|'+b.z+'|'+b.wk,walls.get(e+'|'+b.z+'|'+b.wk));b.wk=0}});
 const mort=b=>{let x=b.v[0][0]+32768>>4,y=b.v[0][1]+32768>>4,r=0;for(let i=0;i<12;i++)r+=((x>>i&1)+2*(y>>i&1))*4**i;return r};B.sort((p,q)=>mort(p)-mort(q));nB+=B.length;nExtra+=left.size;
 const nv=[],nt=[],Z=[],K=[],xy=[],T=[];let px=0,py=0;
 for(const b of B){nv.push(b.v.length);nt.push(b.tri.length/3);Z.push(b.z);K.push(b.kind|b.wk<<4);for(const [x,y] of b.v){xy.push(x-px,y-py);px=x;py=y}T.push(...b.tri)}
 const E=[...left.values()].flatMap(([p,q,z,k])=>[...p.split(',').map(Number),...q.split(',').map(Number),z,k]);
 const [i,j]=[Math.round((X+300)/800),Math.round((Y-30)/800)],k=Math.floor(i/4)+'_'+Math.floor(j/4);
 if(!sectors.has(k))sectors.set(k,{P:new Pack(),cells:[]});const {P,cells}=sectors.get(k);let hi=0;for(let q=2;q<a.length;q+=4)if(a[q]>hi)hi=a[q];
 cells.push({x:X,y:Y,b:B.length,nv:P.add(split(nv)),nt:P.add(split(nt)),z:P.add(split(Z)),k:P.add(Uint8Array.from(K)),dx:P.add(split(xy.filter((_,q)=>!(q&1)).map(zz))),dy:P.add(split(xy.filter((_,q)=>q&1).map(zz))),t:P.add(split(T)),e:P.add(new Int16Array(E)),o:P.add(Int16Array.from(odd)),top:hi/100});
}
ix.h={};let hs=0;for(const [k,{P,cells}] of sectors)hs+=ix.h[k]=save(`h/${k}.bin`,{cells},P.blobs);
console.log({buildings:nB,roofTriangles:nRoof,walls:nWall,listedWalls:nExtra,oddTriangles:nOdd,skipped:nSkip,files:sectors.size,MB:+(hs/1e6).toFixed(2),largestKB:Math.round(Math.max(...Object.values(ix.h))/1e3)});
/* ---------- repeated objects ---------- */
const rd=(i,e,T)=>{const b=fs.readFileSync(`${WORK}/parts/${i}.${e}`);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const P=new Pack(),sets=[],palOf=c=>{let i=palette.findIndex(p=>p.join()===c.join());if(i<0){i=palette.length;palette.push(c)}return i};let worst=0;
{ // crossing signs
 const g=new Map();for(const r of ui.roadRows){const k=Math.floor(r[0]/850)+','+Math.floor(r[1]/850);if(!g.has(k))g.set(k,[]);g.get(k).push(r)}const rows=[...g.values()];
 const ps=meta.filter(m=>m.tag==='after'&&m.layer===2),types=ps.length/rows.length,vs=[],fs_=[];let base=0;const bad=new Set();
 for(let j=0;j<types;j++){let n=0;rows.forEach((g,gi)=>{const m=ps[j*rows.length+gi],v=rd(m.i,'v',Float32Array),f=rd(m.i,'f',Uint32Array);const N=v.length/3/g.length,M=f.length/g.length;
   if(gi===0){const [px,py,ux,uy]=g[0];for(let k=0;k<N;k++){const dx=v[3*k]-px,dy=v[3*k+1]-py;vs.push(dx*uy-dy*ux,dx*ux+dy*uy,v[3*k+2],palOf(m.color))}
    const fu=Array.from(f.subarray(0,M));if(fu.every(q=>!q))throw Error('first sign is cut');fs_.push(...fu.map(q=>q+base));n=N;sets.cur=vs.slice(4*base)}
   const b=sets.cur;g.forEach(([px,py,ux,uy],q)=>{for(let k=0;k<N;k++){const lx=b[4*k],ly=b[4*k+1],X=px+lx*uy+ly*ux,Y=py-lx*ux+ly*uy,o=3*(q*N+k);worst=Math.max(worst,Math.abs(v[o]-X),Math.abs(v[o+1]-Y),Math.abs(v[o+2]-b[4*k+2]))}});
   if(m.cut)for(const [at] of m.cut)for(const t of at)bad.add(g[Math.floor(t/(M/3))])});base+=n}
 const all=rows.flat();sets.push({name:'sign',tag:'after',n:base,m:fs_.length,v:P.add(new Float32Array(vs)),i:P.add(new Uint16Array(fs_)),inst:P.add(new Float32Array(all.flatMap(([x,y,ux,uy])=>[x,y,ux,uy,x+uy,y-ux,ux,uy,0]))),count:all.length,flag:P.add(Uint8Array.from(all,r=>bad.has(r)?1:0))});
 console.log('signs',all.length,'hidden by photo checks',bad.size,'max error m',worst.toFixed(4))}
{ // Striped median modules, 2 m each. A module is bent between its two ends A and B, so curves stay continuous:
 // point = mix(A + Na*y, B + Nb*y, x). Signs use the same formula with a straight frame.
 const D=meta.filter(m=>m.tag.startsWith('median')).map(m=>[m,rd(m.i,'v',Float32Array),rd(m.i,'f',Uint32Array)]);const pave=D[3][1],N=pave.length/3/8;let w=0;
 const mid=(o,p)=>[(pave[o]+pave[p])/2,(pave[o+1]+pave[p+1])/2],nor=(o,p)=>[(pave[p]-pave[o])/2.3,(pave[p+1]-pave[o+1])/2.3];
 const mods=[...Array(N).keys()].map(q=>{const o=24*q;return [...mid(o,o+6),...nor(o,o+6),...mid(o+12,o+18),...nor(o+12,o+18),pave[o+2]+.01]});
 const at=(p,x,y)=>[0,1].map(k=>(p[k]+p[2+k]*y)*(1-x)+(p[4+k]+p[6+k]*y)*x),p0=mods[0],vs=[],is=[];let base=0;
 const inv=(X,Y)=>{let x=.5,y=0;const dx=p0[4]-p0[0],dy=p0[5]-p0[1],L=dx*dx+dy*dy;for(let k=0;k<30;k++){const [a,b]=at(p0,x,y);x+=((X-a)*dx+(Y-b)*dy)/L;y+=(X-a)*p0[2]+(Y-b)*p0[3]}return [+x.toFixed(3),+y.toFixed(3)]};
 for(const [m,v,f] of D){const n=v.length/3/N,c=f.length/N;if(n%1||c%1)throw Error('median layout');
  for(let k=0;k<n;k++)vs.push(...inv(v[3*k],v[3*k+1]),+(v[3*k+2]-p0[8]).toFixed(3),palOf(m.color));for(let k=0;k<c;k++)is.push(f[k]+base);
  mods.forEach((p,q)=>{for(let k=0;k<n;k++){const b=4*(base+k),[X,Y]=at(p,vs[b],vs[b+1]),o=3*(q*n+k);w=Math.max(w,Math.abs(v[o]-X),Math.abs(v[o+1]-Y),Math.abs(v[o+2]-p[8]-vs[b+2]))}for(let k=0;k<c;k++)if(f[q*c+k]-q*n!==f[k])w=NaN});base+=n}
 const mapped=+D[0][0].tag.split(':')[1]/(D[0][2].length/N);
 console.log('median modules',N,'mapped',mapped,'max error m',w.toFixed(4));if(!(w<.03))throw Error('median modules are not identical');
 sets.push({name:'median',tag:'median',n:base,m:is.length,v:P.add(new Float32Array(vs)),i:P.add(new Uint16Array(is)),inst:P.add(new Float32Array(mods.flat())),count:N,flag:P.add(Uint8Array.from(mods,(_,q)=>q<mapped?0:1))})}
delete sets.cur;console.log('instances.bin',save('instances.bin',{sets},P.blobs));
fs.writeFileSync(OUT+'/index.json',JSON.stringify({format:5,origin:[8700,1170],cell:800,palette:palette.map(c=>c.map(x=>x.toString(16).padStart(2,'0')).join('')),tiles:ix}));
report.buildings={count:nB,roofTriangles:nRoof,walls:nWall};fs.writeFileSync(WORK+'/report.json',JSON.stringify(report));
