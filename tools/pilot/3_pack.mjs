// Pilot step 3. Writes the repaired roads into the map tiles and the street objects into data/p.
// Usage: node pilot/3_pack.mjs <WORK folder> <original data folder> [data folder]
// The original folder must hold the untouched version 5 data (git worktree or backup), so the step can be repeated.
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {MeshoptEncoder as ME} from 'meshoptimizer/encoder';import {MeshoptSimplifier as MS} from 'meshoptimizer/simplifier';
import {open,save,Pack,version} from '../build/container.mjs';import * as D from '../../src/map/decode.js';await D.ready;await ME.ready;await MS.ready;MS.useExperimentalFeatures=true;
const HERE=path.dirname(fileURLToPath(import.meta.url)),[WORK,SRC,OUT=path.resolve(HERE,'../../data')]=process.argv.slice(2),plan=JSON.parse(fs.readFileSync(WORK+'/plan.json')),ix=JSON.parse(fs.readFileSync(SRC+'/index.json')),[X0,Y0,X1,Y1]=plan.box;
/* materials: number per palette colour, read by the version 6 shaders. 0 plain, 1 asphalt, 2 paving, 3 grass, 4 water, 5 road paint, 6 open land, 7 kerb, 8 plaza stone */
const MAT={'4b5961':1,'b6b6a9':2,'dfdacc':6,'fffdf3':5,'ffbd38':5,'fffef5':5,'ffbf21':5,'ffce19':5,'679cb3':4};for(const c of ['a7c090','93b9ac','94b784','7ea779','abc799','90b580','82aa75'])MAT[c]=3;
const extra={asphalt:'4b5962',kerb:'c9c7bc',paving:'b7b1a4',plaza:'cfc2ad',lawn:'94b785',land:'d3ccbb'},EM={asphalt:1,kerb:7,paving:2,plaza:8,lawn:3,land:6};
const pal=c=>{let i=ix.palette.indexOf(c);if(i<0)i=ix.palette.push(c)-1;return i};const EX={};for(const k in extra){EX[k]=pal(extra[k]);MAT[extra[k]]=EM[k]}ix.mat=ix.palette.map(c=>MAT[c]||0);
const inside=(x,y)=>x>X0&&x<X1&&y>Y0&&y<Y1;
function clip(t,out){ // t: three points [x,y,z]; pushes the parts of the triangle outside the box
 let keep=[t];const cut=(P,ax,at,sgn)=>{const a=[],b=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],dp=(p[ax]-at)*sgn,dq=(q[ax]-at)*sgn;if(dp>=0)a.push(p);if(dp<=0)b.push(p);if(dp*dq<0){const s=dp/(dp-dq),m=p.map((v,k)=>v+(q[k]-v)*s);a.push(m);b.push(m)}}return [a,b]};
 let P=t;for(const [ax,at,sgn] of [[0,X0,-1],[0,X1,1],[1,Y0,-1],[1,Y1,1]]){if(P.length<3)break;const [o,i]=cut(P,ax,at,sgn);if(o.length>2)for(let k=1;k<o.length-1;k++)out.push([o[0],o[k],o[k+1]]);P=i}}
const area=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[2][0]-t[0][0])*(t[1][1]-t[0][1]));
/** one chunk in the map format; tris: [colour index, [p,p,p]] */
function chunk(head,tris,P,far){let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const [,t] of tris)for(const p of t)p.forEach((v,k)=>{lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)});
 const span=Math.max(hi[0]-lo[0],hi[1]-lo[1])+.1,s=[1/512,1/256,1/128,1/64,1/32].find(s=>span/s<65000),zs=1/1024,o=[Math.floor(lo[0]/s)*s,Math.floor(lo[1]/s)*s,Math.floor(lo[2]/zs)*zs],map=new Map(),v=[];let I=[];
 for(const [c,t] of tris){const T=t.map(p=>{const q=[Math.round((p[0]-o[0])/s),Math.round((p[1]-o[1])/s),Math.round((p[2]-o[2])/zs),c],k=q.join();let i=map.get(k);if(i===undefined){map.set(k,i=v.length/4);v.push(...q)}return i});if(T[0]!==T[1]&&T[1]!==T[2]&&T[0]!==T[2])I.push(...T)}
 const n=v.length/4,f=a=>a.map(x=>+x.toFixed(2)),enc=I=>P.add(ME.encodeIndexBuffer(new Uint8Array(new Uint32Array(I).buffer),I.length,4)),r={...head,o,s:[s,zs],b:[...f(lo),...f(hi)],n,m:I.length,v:P.add(ME.encodeVertexBuffer(new Uint8Array(new Uint16Array(v).buffer),n,8)),i:enc(I)};
 if(far&&I.length>300){const pos=new Float32Array(3*n);for(let i=0;i<n;i++){pos[3*i]=v[4*i]*s;pos[3*i+1]=v[4*i+1]*s;pos[3*i+2]=v[4*i+2]*zs}let last=I.length;r.l=[.5,2].map(e=>{const out=[];for(let a=0;a<I.length;){let b=a;const c=v[4*I[a]+3];while(b<I.length&&v[4*I[b]+3]===c)b+=3;const part=new Uint32Array(I.slice(a,b));if(part.length<60)out.push(...part);else for(const i of MS.simplify(part,pos,3,0,e,['ErrorAbsolute','Prune'])[0])out.push(i);a=b}if(!out.length||out.length>last*.8)return null;last=out.length;return [out.length,enc(out)]})}
 return r}
const read=async f=>D.unpack(new Uint8Array(fs.readFileSync(f)));
async function redo(rel,change,add=()=>[]){const old=open(`${SRC}/${rel}.bin`),dec=D.chunks(await read(`${SRC}/${rel}.bin`)),V=new Uint16Array(dec.vert),P=new Pack(),out=[],copy=([o,l])=>P.add(old.data.subarray(o,o+l));let touched=0;
 old.head.chunks.forEach((c,k)=>{const d=dec.list[k],hit=c.b[0]<X1&&c.b[3]>X0&&c.b[1]<Y1&&c.b[4]>Y0,keep={...c,v:null,i:null};let tris=null;
  if(hit){tris=[];for(let i=d.first;i<d.first+d.count;i+=3){const t=[0,1,2].map(q=>{const v=4*dec.index[i+q];return [V[v]*d.s[0]+d.o[0],V[v+1]*d.s[0]+d.o[1],V[v+2]*d.s[1]+d.o[2]]});tris.push([V[4*dec.index[i]+3],t])}const n=change(c,tris);if(n===tris)tris=null;else tris=n}
  if(!tris){out.push({...c,v:copy(c.v),i:copy(c.i),...(c.l?{l:c.l.map(l=>l&&[l[0],copy(l[1])])}:{})});return}
  touched++;if(!tris.length)return;const {o,s,b,n,m,v,i,l,...head}=c;out.push(chunk(head,tris,P,c.c==='road'||c.c==='ground'))});
 for(const [head,t] of add())out.push(chunk(head,t,P,head.c!=='mark'));ix.tiles[rel[0]][rel.slice(2)]=save(`${OUT}/${rel}.bin`,{...old.head,chunks:out},P);console.log(rel,'chunks rewritten',touched,'of',old.head.chunks.length,'bytes',ix.tiles[rel[0]][rel.slice(2)])}
/* ---------- roads and ground ---------- */
const water=pal('679cb3'),sec=i=>Math.floor(i/3200);
const parts=new Map();for(const [k,list] of Object.entries(plan.surf))for(const t of list){const x=(t[0]+t[3]+t[6])/3,y=(t[1]+t[4]+t[7])/3,i=Math.round((x+300)/800),j=Math.round((y-30)/800),cls=k==='land'||k==='lawn'?'ground':'road',key=cls+'|'+i+','+j;if(!parts.has(key))parts.set(key,[]);parts.get(key).push([EX[k],[[t[0],t[1],t[2]],[t[3],t[4],t[5]],[t[6],t[7],t[8]]]])}
await redo('g/0_-1',(c,tris)=>{const out=[];let n=0;for(const e of tris){const [col,t]=e;if(col===water||t.every(p=>p[0]<=X0)||t.every(p=>p[0]>=X1)||t.every(p=>p[1]<=Y0)||t.every(p=>p[1]>=Y1)){out.push(e);continue}n++;const b=[];clip(t,b);for(const q of b)if(area(q)>1e-4)out.push([col,q])}return n?out:tris},()=>[...parts].map(([k,t])=>{const [c,key]=k.split('|');t.sort((a,b)=>a[0]-b[0]);return [{c,t:'',k:key},t]}));
/* ---------- markings follow the new surface ---------- */
const ramp=(x,y)=>{const c=(v)=>Math.max(0,Math.min(1,v)),s=d=>c(1-d/36),q=Math.max(s(X1-x),s(y-Y0),s(Y1-y)*c((x-860)/40),s(x-X0)*c((-1270-y)/40));return q*q*(3-2*q)*.43};
const seen={};const settle=(c,tris)=>{let n=0;const out=tris.map(e=>{const [col,t]=e,x=(t[0][0]+t[1][0]+t[2][0])/3,y=(t[0][1]+t[1][1]+t[2][1])/3;if(!inside(x,y)||Math.max(...t.map(p=>p[2]))>1.2)return e;n++;const z=Math.min(...t.map(p=>p[2])),b=z<.3?.12:z<.5?.4:.55;seen[(z).toFixed(2)]=(seen[z.toFixed(2)]||0)+1;return [col,t.map(p=>[p[0],p[1],.12+ramp(p[0],p[1])+Math.max(.012,Math.min(.075,p[2]-b))])]});return n?out:tris};
for(let i=Math.round((X0+300)/800);i<=Math.round((X1+300)/800);i++)for(let j=Math.round((Y0-30)/800);j<=Math.round((Y1-30)/800);j++)if(ix.tiles.d[`${i}_${j}`])await redo(`d/${i}_${j}`,(c,t)=>c.c==='mark'?settle(c,t):t);
console.log('marking heights in version 5',seen);
/* ---------- street objects: 8 numbers of 16 bits each, sorted by 80 m cell and kind ---------- */
fs.mkdirSync(OUT+'/p',{recursive:true});const C=[(X0+X1)/2,(Y0+Y1)/2],P=new Pack(),sets=[],CELL=80,groupBy=(l,f)=>{const m=new Map();for(const e of l){const k=f(e);if(!m.has(k))m.set(k,[]);m.get(k).push(e)}return m};
for(const [name,list] of Object.entries({trees:plan.trees,plants:plan.plants,tufts:plan.tufts,props:plan.props}))for(const [kind,l] of groupBy(list,e=>e[2])){const rows=[],cells=[];for(const [k,q] of [...groupBy(l,e=>Math.floor((e[0]-C[0])/CELL)+','+Math.floor((e[1]-C[1])/CELL))].sort()){const b=[1e9,1e9,-1e9,-1e9];cells.push([rows.length/8,q.length,b]);q.sort((a,b)=>b[5]-a[5]);cells[cells.length-1].push(q.filter(e=>e[5]).length);
  for(const [x,y,,s,r,v] of q){b[0]=Math.min(b[0],x);b[1]=Math.min(b[1],y);b[2]=Math.max(b[2],x);b[3]=Math.max(b[3],y);const z=(name==='tufts'||name==='plants'?.2:/drain|cover/.test(kind)?.122:.27)+ramp(x,y);rows.push(Math.round((x-C[0])*32),Math.round((y-C[1])*32),Math.round(z*100),Math.round(s*1000),Math.round(r*1000),v,Math.floor(Math.abs(Math.sin(x*12.9898+y*78.233)*43758.5453)%1*32767),0)}for(let k=0;k<4;k++)b[k]=+b[k].toFixed(1)}
 sets.push({group:name,kind,n:rows.length/8,rows:P.add(new Int16Array(rows)),cells})}
const size=save(OUT+'/p/independence.bin',{id:'independence',box:plan.box,centre:C,scale:32,sets},P);ix.zones=[{id:'independence',box:plan.box,file:'p/independence.bin',size}];
ix.v=version(OUT);fs.writeFileSync(OUT+'/index.json',JSON.stringify(ix));const f2=OUT+'/2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}
console.log('street objects',size,'bytes,',sets.map(s=>s.kind+' '+s.n).join(', '),'version',ix.v);
