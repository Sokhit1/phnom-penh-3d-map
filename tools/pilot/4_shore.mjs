// Writes all water triangles of the map (far ground and full sectors) for 4_shore.py:  node 4_shore.mjs base.json [data]
import fs from 'fs';import * as D from '../../src/map/decode.js';await D.ready;const [out,data='data']=process.argv.slice(2),ix=JSON.parse(fs.readFileSync(data+'/index.json')),rd=async n=>D.unpack(new Uint8Array(fs.readFileSync(`${data}/${n}.bin`))),b=D.base(await rd('base')),o=[],r=v=>Math.round(v*10)/10;
for(let i=0;i<b.n;i+=3)if(ix.mat[b.col[i]]===4)o.push([0,1,2].flatMap(k=>[r(b.pos[3*(i+k)]),r(b.pos[3*(i+k)+1])]));
for(const k of Object.keys(ix.tiles.g)){const m=D.chunks(await rd('g/'+k)),V=new Uint16Array(m.vert);for(const c of m.list){if(c.cls!=='ground')continue;for(let i=c.first;i<c.first+c.count;i+=3)if(ix.mat[V[4*m.index[i]+3]]===4)o.push([0,1,2].flatMap(q=>{const v=4*m.index[i+q];return [r(V[v]*c.s[0]+c.o[0]),r(V[v+1]*c.s[0]+c.o[1])]}))}}
fs.writeFileSync(out,JSON.stringify(o));console.log(o.length,'triangles');
