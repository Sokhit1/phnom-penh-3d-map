// Step 7. Puts Blender models (.glb) on the map. Usage: node build/7_models.mjs [data folder] [models folder]
// Reads models/models.json: [{"id","file","lat","lon","heading","scale","base"}]. Running it again replaces the
// models it added before, and removes those no longer listed. It never touches the version 4 shapes.
import fs from 'fs';import path from 'path';import {MeshoptEncoder as ME} from 'meshoptimizer/encoder';import {MeshoptSimplifier as MS} from 'meshoptimizer/simplifier';
import {open,save,Pack,version} from './container.mjs';import {toLocal,ORIGIN,LIMIT} from '../../src/map/camera.js';
await ME.ready;await MS.ready;MS.useExperimentalFeatures=true;
const [OUT='../data',DIR='../models']=process.argv.slice(2),ix=JSON.parse(fs.readFileSync(OUT+'/index.json')),rows=JSON.parse(fs.readFileSync(DIR+'/models.json'));
const stop=s=>{console.error('Stopped, nothing was changed: '+s);process.exit(1)};
/* ---------- read .glb: positions and plain material colours ---------- */
const mul=(a,b)=>{const o=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[4*c+r]+=a[4*k+r]*b[4*c+k];return o};
const local=n=>{if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation||[0,0,0,1],[a,b,c]=n.scale||[1,1,1],[p,q,r]=n.translation||[0,0,0];return [(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,2*(x*y-z*w)*b,(1-2*(x*x+z*z))*b,2*(y*z+x*w)*b,0,2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,p,q,r,1]};
function glb(file){const b=fs.readFileSync(file);if(b.toString('latin1',0,4)!=='glTF')stop(file+' is not a .glb file');const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n),out=[];
  if((j.extensionsRequired||[]).length)stop(`${file} uses ${j.extensionsRequired}. Export again with compression switched off.`);
  const read=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],w={SCALAR:1,VEC3:3}[a.type],[size,get]={5126:[4,'readFloatLE'],5123:[2,'readUInt16LE'],5125:[4,'readUInt32LE'],5121:[1,'readUInt8']}[a.componentType],step=v.byteStride||size*w,at=(v.byteOffset||0)+(a.byteOffset||0),o=[];for(let k=0;k<a.count;k++)for(let c=0;c<w;c++)o.push(bin[get](at+k*step+c*size));return o};
  const hex=m=>{const c=j.materials?.[m]?.pbrMetallicRoughness?.baseColorFactor||[.8,.8,.8],s=x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));if(j.materials?.[m]?.pbrMetallicRoughness?.baseColorTexture)console.log('note:',path.basename(file),'material',j.materials[m].name,'has a picture texture; only its plain colour is used');return c.slice(0,3).map(x=>s(x).toString(16).padStart(2,'0')).join('')};
  const walk=(i,M)=>{const q=j.nodes[i],T=mul(M,local(q));if(q.mesh!==undefined)for(const p of j.meshes[q.mesh].primitives){if((p.mode??4)!==4)continue;const v=read(p.attributes.POSITION),I=p.indices===undefined?v.slice(0,v.length/3).map((_,k)=>k):read(p.indices),color=hex(p.material);
      const P=[];for(let k=0;k<v.length;k+=3){const g=r=>T[r]*v[k]+T[4+r]*v[k+1]+T[8+r]*v[k+2]+T[12+r];P.push([g(0),-g(2),g(1)])}out.push({color,P,I})}for(const c of q.children||[])walk(c,T)};
  for(const i of j.scenes[j.scene||0].nodes)walk(i,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);return out}
/* ---------- place, colour and cut into map cells ---------- */
const pal=c=>{let i=ix.palette.indexOf(c);if(i<0)i=ix.palette.push(c)-1;return i},CELL=800,cells=new Map();
for(const r of rows){if(!/^[a-z0-9-]+$/.test(r.id||''))stop('every model needs an id with small letters, digits and hyphens');const [X,Y]=toLocal(r.lat,r.lon);if(!(X>LIMIT[0]&&X<LIMIT[2]&&Y>LIMIT[1]&&Y<LIMIT[3]))stop(r.id+' lies outside the map');
  const h=(r.heading||0)*Math.PI/180,s=r.scale||1,z0=r.base||0;let n=0,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for(const m of glb(path.join(DIR,r.file))){const color=pal(m.color),P=m.P.map(([x,y,z])=>{const p=[X+ORIGIN[0]+s*(x*Math.cos(h)+y*Math.sin(h)),Y+ORIGIN[1]+s*(y*Math.cos(h)-x*Math.sin(h)),z0+s*z];p.forEach((q,k)=>{lo[k]=Math.min(lo[k],q);hi[k]=Math.max(hi[k],q)});return p});
    for(let k=0;k<m.I.length;k+=3){const t=[P[m.I[k]],P[m.I[k+1]],P[m.I[k+2]]],x=(t[0][0]+t[1][0]+t[2][0])/3-ORIGIN[0],y=(t[0][1]+t[1][1]+t[2][1])/3-ORIGIN[1],i=Math.round((x+300)/CELL),j=Math.round((y-30)/CELL),key=[i,j,Math.floor((x+700-CELL*i)/200),Math.floor((y+370-CELL*j)/200)].join(),id=r.id+'|'+key;
      if(!cells.has(id))cells.set(id,{u:r.id,key,tris:[]});cells.get(id).tris.push([color,t]);n++}}
  console.log(r.id,n,'triangles, size',hi.map((q,k)=>(q-lo[k]).toFixed(1)).join(' x '),'m');if(n>60000)console.log('  note: over 60,000 triangles is heavy for phones');if(hi[2]-lo[2]>400)console.log('  note: taller than 400 m, check the scale')}
/* ---------- write one chunk in the map format ---------- */
function chunk(c,tris,P){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const [,t] of tris)for(const p of t)p.forEach((q,k)=>{const v=q-(k<2?ORIGIN[k]:0);lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)});
  const span=Math.max(hi[0]-lo[0],hi[1]-lo[1])+.1,s=[1/512,1/256,1/128,1/64,1/32].find(s=>span/s<65000),zs=[1/1024,1/512,1/256].find(s=>(hi[2]-lo[2]+.1)/s<65000);if(!s||!zs)stop(c.u+' is too large for one map cell');const o=[Math.floor(lo[0]/s)*s,Math.floor(lo[1]/s)*s,Math.floor(lo[2]/zs)*zs];
  const map=new Map(),v=[],I=[];for(const [color,t] of tris)for(const p of t){const q=[Math.round((p[0]-ORIGIN[0]-o[0])/s),Math.round((p[1]-ORIGIN[1]-o[1])/s),Math.round((p[2]-o[2])/zs),color],k=q.join();let i=map.get(k);if(i===undefined){map.set(k,i=v.length/4);v.push(...q)}I.push(i)}
  const n=v.length/4,f=a=>a.map(x=>+x.toFixed(2));return {c:'struct',t:'',k:c.key,u:c.u,o,s:[s,zs],b:[...f(lo),...f(hi)],n,m:I.length,v:P.add(ME.encodeVertexBuffer(new Uint8Array(new Uint16Array(v).buffer),n,8)),i:P.add(ME.encodeIndexBuffer(new Uint8Array(new Uint32Array(I).buffer),I.length,4))}}
function far(tris){const by=new Map();for(const [c,t] of tris){if(!by.has(c))by.set(c,[]);by.get(c).push(t)}const out=[];for(const [c,ts] of by){const pos=[],I=[],map=new Map();for(const t of ts)for(const p of t){const k=p.map(x=>x.toFixed(3)).join();let i=map.get(k);if(i===undefined){map.set(k,i=pos.length/3);pos.push(p[0]-ORIGIN[0],p[1]-ORIGIN[1],p[2])}I.push(i)}
  const R=I.length>90?MS.simplify(new Uint32Array(I),new Float32Array(pos),3,0,.6,['ErrorAbsolute','Prune'])[0]:I;for(let k=0;k<R.length;k+=3)out.push([c,[0,1,2].map(q=>[pos[3*R[k+q]]+ORIGIN[0],pos[3*R[k+q]+1]+ORIGIN[1],pos[3*R[k+q]+2]])])}return out}
/* ---------- rewrite only the files that change ---------- */
function rewrite(file,add){const old=fs.existsSync(file)?open(file):{head:{chunks:[]},data:Buffer.alloc(0)},P=new Pack(),copy=([o,l])=>P.add(old.data.subarray(o,o+l)),chunks=old.head.chunks.filter(c=>!c.u).map(c=>({...c,v:copy(c.v),i:copy(c.i),...(c.l?{l:c.l.map(l=>l&&[l[0],copy(l[1])])}:{})}));for(const [c,t] of add)if(t.length)chunks.push(chunk(c,t,P));return chunks.length?save(file,{...old.head,chunks},P):0}
const want=new Map();for(const c of cells.values()){const k=c.key.split(',').slice(0,2).join('_');if(!want.has(k))want.set(k,[]);want.get(k).push(c)}
const had=new Set((ix.models||[]).flatMap(m=>m.cells));for(const k of new Set([...had,...want.keys()])){const n=rewrite(`${OUT}/d/${k}.bin`,(want.get(k)||[]).map(c=>[c,c.tris]));if(n)ix.tiles.d[k]=n;else{delete ix.tiles.d[k];fs.rmSync(`${OUT}/d/${k}.bin`,{force:true})}}
rewrite(OUT+'/landmarks.bin',[...cells.values()].map(c=>[c,far(c.tris)]));
if(rows.length)ix.models=rows.map(r=>({id:r.id,cells:[...want].filter(([,cs])=>cs.some(c=>c.u===r.id)).map(([k])=>k)}));else delete ix.models;
ix.v=version(OUT);fs.writeFileSync(OUT+'/index.json',JSON.stringify(ix));const f2=OUT+'/2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}
console.log(rows.length,'model(s) on the map, data version',ix.v);
