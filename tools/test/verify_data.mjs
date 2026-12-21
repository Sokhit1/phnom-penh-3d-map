// Proves that the tiles still hold the version 4 map. Decodes every tile with the code the website uses and
// compares it with version 4: node test/verify_data.mjs <version-4 Explore.html> <WORK> <data> [houses|shapes]
import fs from 'fs';import zlib from 'zlib';import {splitTile} from '../build/houses.mjs';import * as D from '../../src/map/decode.js';
await D.ready;const [SRC,WORK,DATA,only]=process.argv.slice(2);let bad=0;const say=(ok,...t)=>{if(!ok)bad++;console.log(ok?'PASS':'FAIL',...t)};
const load=async p=>D.unpack(fs.readFileSync(DATA+'/'+p));
if(only!=='shapes'){
 const src=fs.readFileSync(SRC,'latin1'),v4=new Map();for(const m of src.matchAll(/class="houses" data-x="(-?\d+)" data-y="(-?\d+)">([^<]+)</g))v4.set(m[1]+','+m[2],m[3]);
 let roofs=0,walls=0,odd=0,miss=0,extra=0,tiles=0,ms=0;
 for(const fn of fs.readdirSync(DATA+'/h')){const f=await load('h/'+fn),t0=performance.now(),h=D.houses(f);ms+=performance.now()-t0;const all=new Int16Array(h.vert);
  for(const c of h.cells){tiles++;const d=zlib.gunzipSync(Buffer.from(v4.get(c.x+','+c.y),'base64')),a=new Int16Array(d.buffer.slice(d.byteOffset,d.byteOffset+d.length));v4.delete(c.x+','+c.y);
   const flat=new Int16Array(4*(c.at[4]-c.at[0]));for(let i=c.at[0],o=0;i<c.at[4];i++,o+=4)flat.set(all.subarray(4*h.index[i],4*h.index[i]+4),o);
   const ids=q=>{const s=splitTile(q),r=new Set(s.roofs.map(t=>[0,4,8].map(o=>q[t+o]+','+q[t+o+1]).sort().join('|')+'|'+q[t+2]+'|'+q[t+3]));const o=new Set();for(let i=0;i<s.odd.length;i+=12)o.add(s.odd.slice(i,i+12).join());return [r,new Set(s.walls.keys()),o]};
   const A=ids(a),B=ids(flat);roofs+=A[0].size;walls+=A[1].size;odd+=A[2].size;for(let k=0;k<3;k++){for(const q of A[k])if(!B[k].has(q))miss++;for(const q of B[k])if(!A[k].has(q))extra++}}}
 say(v4.size===0,'building tiles',tiles,'left out',v4.size);say(miss===0&&extra===0,'building surfaces identical:',roofs,'roof triangles,',walls,'walls,',odd,'other; missing',miss,'added',extra);console.log('decode time for the whole city',Math.round(ms),'ms');
}
if(only!=='houses'){
 const meta=JSON.parse(fs.readFileSync(WORK+'/parts/meta.json')),ix=JSON.parse(fs.readFileSync(DATA+'/index.json')),col=ix.palette;
 const hex=c=>c.map(x=>x.toString(16).padStart(2,'0')).join('');
 // every non-instanced version 4 triangle -> centroid on a 5 cm grid, looked up in the tiles with its colour, class and tag
 const cls=m=>m.layer===0?'ground':m.layer===2?'struct':m.detail||m.tag?'mark':'road';
 const have=new Map(),S=8,add=(k,x,y,z,ar)=>{let g=have.get(k);if(!g)have.set(k,g=new Map());const q=Math.round(x*S)+','+Math.round(y*S)+','+Math.round(z*S);const e=g.get(q);if(e){e[0]++;e[1]+=ar}else g.set(q,[1,ar])};
 const area=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2};
 const near={};const files=[...fs.readdirSync(DATA+'/g').map(f=>'g/'+f),...fs.readdirSync(DATA+'/d').map(f=>'d/'+f),...fs.readdirSync(DATA+'/x').map(f=>'x/'+f)];
 for(const fn of files){const r=D.chunks(await load(fn)),v=new Uint16Array(r.vert);for(const c of r.list){if(c.x)continue;/* simplified copy, the full one is in x/ */const P=i=>[c.o[0]+v[4*i]*c.s[0],c.o[1]+v[4*i+1]*c.s[0],c.o[2]+v[4*i+2]*c.s[1]];
  for(let i=c.first;i<c.first+c.count;i+=3){const a=P(r.index[i]),b=P(r.index[i+1]),d=P(r.index[i+2]);add(c.cls+'|'+c.tag+'|'+col[v[4*r.index[i]+3]],(a[0]+b[0]+d[0])/3,(a[1]+b[1]+d[1])/3,(a[2]+b[2]+d[2])/3,area(a,b,d))}}}
 {const b=D.base(await load('base.bin'));for(let i=0;i<b.n;i+=3){const P=k=>[...b.pos.subarray(3*(i+k),3*(i+k)+3)],a=P(0),c=P(1),d=P(2);add((i<b.ground?'ground':'road')+'||'+col[b.col[i]],(a[0]+c[0]+d[0])/3,(a[1]+c[1]+d[1])/3,(a[2]+c[2]+d[2])/3,area(a,c,d))}}
 let n=0,miss=0,A=0,B=0,sampleMiss=[];for(const g of have.values())for(const e of g.values())B+=e[1];
 for(const m of meta){if(m.tag.startsWith('median')||m.tag==='after'&&m.layer===2)continue;const rd=(e,T)=>{const b=fs.readFileSync(`${WORK}/parts/${m.i}.${e}`);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))},v=rd('v',Float32Array),f=rd('f',Uint32Array),cut=new Set();
  if(m.cut)for(const [at,old] of m.cut)at.forEach((t,i)=>{cut.add(t);f.set(old.slice(3*i,3*i+3),3*t)});
  for(let t=0;t<f.length/3;t++){const [i,j,k]=f.subarray(3*t,3*t+3);if(i===j&&j===k)continue;n++;const P=q=>[v[3*q],v[3*q+1],v[3*q+2]],a=P(i),b=P(j),c=P(k);A+=area(a,b,c);
   const g=have.get(cls(m)+'|'+m.tag+(cut.has(t)?'+old':'')+'|'+hex(m.color)),q=[0,1,2].map(d=>(a[d]+b[d]+c[d])/3*S),r=q.map(Math.round),o=q.map((x,d)=>x>r[d]?1:-1);let ok=false;
   if(g)for(let s=0;s<8&&!ok;s++)ok=g.has((r[0]+(s&1?o[0]:0))+','+(r[1]+(s&2?o[1]:0))+','+(r[2]+(s&4?o[2]:0)));if(!ok){miss++;if(sampleMiss.length<5)sampleMiss.push([m.i,t,...q.map(x=>x/S)])}}}
 let N=0;for(const g of have.values())for(const e of g.values())N+=e[0];
 say(miss===0,'version 4 shapes found in the tiles:',n-miss,'of',n,sampleMiss);say(N===n,'triangle count: tiles',N,'version 4',n);say(Math.abs(A-B)/A<1e-4,'total surface area km2: version 4',(A/1e6).toFixed(4),'tiles',(B/1e6).toFixed(4));
 const I=D.instances(await load('instances.bin'));say(I[0].count===1955&&I[1].count===5483,'signs',I[0].count,'median modules',I[1].count);
}
console.log(bad?bad+' checks failed':'All data checks passed');process.exit(bad?1:0);
