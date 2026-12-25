// Main road markings, step 1: asphalt, medians and paint as the map shows them now.
// Usage, from tools/: node roads/1_dump.mjs WORK SOURCE_DATA     SOURCE_DATA is data/ from before step 4 (commit 0338887).
import fs from 'fs';import * as D from '../../src/map/decode.js';import {redraw} from './hand.js';await D.ready;
const W=process.argv[2]+'/',DATA=process.argv[3],get=async f=>D.unpack(fs.readFileSync(DATA+'/'+f));
const ASPHALT=new Set([2,354]),road=[],cell=[],slab=[],land=[],paint=[],info=[],names=[];
const each=(t,f)=>{const v=new Uint16Array(t.vert);t.list.forEach((c,k)=>{for(let j=c.first;j<c.first+c.count;j+=3){const p=[];for(let q=0;q<3;q++){const i=4*t.index[j+q];p.push(c.o[0]+v[i]*c.s[0],c.o[1]+v[i+1]*c.s[0],c.o[2]+v[i+2]*c.s[1])}f(p,v[4*t.index[j]+3],c,k)}})};
const flat=p=>{const z=[p[2],p[5],p[8]];return Math.min(...z)>-1&&Math.max(...z)<1.2&&Math.max(...z)-Math.min(...z)<.1}; // ground that a post can stand on
let tile=0;for(const f of fs.readdirSync(DATA+'/g')){each(D.chunks(await get('g/'+f)),(p,m,c,k)=>{if(c.cls==='road'&&ASPHALT.has(m)){for(const n of p)road.push(n);cell.push(tile,k,m)}if(m===10&&p[2]>.2&&p[2]<.4&&Math.abs(p[2]-p[5])<.02&&Math.abs(p[2]-p[8])<.02)slab.push(...p);if(!ASPHALT.has(m)&&flat(p))land.push(...p)});tile++}
const B=D.base(await get('base.bin'));for(let j=0;j<B.n;j+=3){if(ASPHALT.has(B.col[j]))for(let k=0;k<9;k++)road.push(B.pos[3*j+k]);else if(flat(B.pos.subarray(3*j,3*j+9)))land.push(...B.pos.subarray(3*j,3*j+9))}
const tags=[];
for(const f of fs.readdirSync(DATA+'/d')){const t=names.push(f.slice(0,-4))-1;each(redraw(D.chunks(await get('d/'+f))),(p,m,c,k)=>{if(c.cls==='mark'&&ASPHALT.has(m)&&!c.tag.startsWith('before'))for(const n of p)road.push(n); // new asphalt laid over old lines
  if(c.cls!=='mark'||m<12||m>16)return;let g=tags.indexOf(c.tag);if(g<0)g=tags.push(c.tag)-1;for(const n of p)paint.push(n);info.push(t,k,m,g,c.plan?1:0,c.key.endsWith(',signed')?1:0)})}
const all=D.instances(await get('instances.bin')),zs=all.find(s=>s.name==='sign');fs.writeFileSync(W+'zebrasigns.f32',new Float32Array(Array.from({length:zs.count},(_,i)=>[zs.inst[9*i],zs.inst[9*i+1]]).flat()));
const med=all.find(s=>s.name==='median');
fs.writeFileSync(W+'slab.f32',new Float32Array(slab));fs.writeFileSync(W+'road.f32',new Float32Array(road));fs.writeFileSync(W+'road.i32',new Int32Array(cell));fs.writeFileSync(W+'paint.f32',new Float32Array(paint));fs.writeFileSync(W+'paint.i32',new Int32Array(info));fs.writeFileSync(W+'median.f32',med.inst);
const {junctionSites}=await import('../../src/map/junctions.js');
// all roofs, so that no light or sign stands in a building
const roofs=[];for(const f of fs.readdirSync(DATA+'/h')){const r=D.houses(await get('h/'+f)),v=new Int16Array(r.vert);for(const c of r.cells)for(let j=c.at[0];j<c.at[2];j+=3)for(let q=0;q<3;q++){const i=4*r.index[j+q];roofs.push(c.x+v[i]/32,c.y+v[i+1]/32)}}
fs.writeFileSync(W+'roofs.f32',new Float32Array(roofs));fs.writeFileSync(W+'land.f32',new Float32Array(land));console.log(roofs.length/6,'roof',land.length/9,'ground');
fs.writeFileSync(W+'names.json',JSON.stringify({names,tags,sites:junctionSites}));console.log(road.length/9,'asphalt',paint.length/9,'paint',med.count,'medians',tags);
