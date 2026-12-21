// Step 5. Small overview copies of the road and ground sectors, for views from far away.
// Usage: node build/5_overview.mjs <data folder>
// Takes the far detail level (within 2 m) that step 2 stored in g/ and keeps only the vertices it uses.
import fs from 'fs';import path from 'path';import crypto from 'crypto';import zlib from 'zlib';import {MeshoptEncoder as ME} from 'meshoptimizer/encoder';import * as D from '../../src/map/decode.js';
await ME.ready;await D.ready;const OUT=process.argv[2];fs.rmSync(OUT+'/o',{recursive:true,force:true});fs.mkdirSync(OUT+'/o');
const ix=JSON.parse(fs.readFileSync(OUT+'/index.json')),o={};let full=0,tris=0;
for(const k of Object.keys(ix.tiles.g)){
  const m=D.chunks(await D.unpack(fs.readFileSync(`${OUT}/g/${k}.bin`))),V=new Uint32Array(m.vert),blobs=[],chunks=[];let at=0;
  const add=u=>{const b=Buffer.from(u.buffer,u.byteOffset,u.byteLength),p=(4-b.length%4)%4,q=at;blobs.push(b,Buffer.alloc(p));at+=b.length+p;return [q,b.length]};
  for(const c of m.list){const [a,n]=c.far[c.far.length-1],map=new Map(),v=[],I=new Uint32Array(n);full+=c.count/3;tris+=n/3;
    for(let i=0;i<n;i++){const q=m.index[a+i];let r=map.get(q);if(r===undefined){map.set(q,r=v.length/2);v.push(V[2*q],V[2*q+1])}I[i]=r}
    const vb=new Uint8Array(Uint32Array.from(v).buffer);chunks.push({c:c.cls,t:c.tag,k:c.key,o:c.o,s:c.s,b:c.b,n:v.length/2,m:n,v:add(ME.encodeVertexBuffer(vb,v.length/2,8)),i:add(ME.encodeIndexBuffer(new Uint8Array(I.buffer),n,4))})}
  const j=Buffer.from(JSON.stringify({chunks})),pad=(4-(j.length+8)%4)%4,h=Buffer.alloc(8);h.write('PPT5',0);h.writeUInt32LE(j.length+pad,4);
  const z=zlib.gzipSync(Buffer.concat([h,j,Buffer.alloc(pad,32),...blobs]),{level:9});fs.writeFileSync(`${OUT}/o/${k}.bin`,z);o[k]=z.length}
const {g,...rest}=ix.tiles;delete rest.o;ix.tiles={o,g,...rest};
// version of the map data: part of every tile address, so browsers can keep tiles for a year and still get updates at once
const sha=crypto.createHash('sha256');for(const d of ['','g','h','d','x','o'])for(const f of fs.readdirSync(path.join(OUT,d)).sort())if(f.endsWith('.bin'))sha.update(f).update(fs.readFileSync(path.join(OUT,d,f)));ix.v=sha.digest('hex').slice(0,10);fs.writeFileSync(OUT+'/index.json',JSON.stringify(ix));
const s=Object.values(o);console.log('overview',s.length,'files',(s.reduce((a,b)=>a+b,0)/1e6).toFixed(2),'MB, largest',Math.max(...s)/1e3|0,'KB, triangles',tris,'of',full);
