// Street objects, step 10: takes older objects of the pilot area away where step 6 put a newer one, so that nothing stands twice.
// Usage, from tools/: node roads/10_doubles.mjs     run it after 6_lights.mjs. It can be repeated.
// Gone: all old traffic lights and walk lights (every crossing there has new ones), and lamps and bollards that a new pole stands on.
import fs from 'fs';import {open,save,Pack,version} from '../build/container.mjs';import * as D from '../../src/map/decode.js';
await D.ready;const OUT=new URL('../../data/',import.meta.url).pathname,FILE='p/independence.bin',ALL=new Set(['signal','walk']),NEAR={lamp:.7,bollard:.6};
const poles=D.instances(await D.unpack(fs.readFileSync(OUT+'instances.bin'))).filter(s=>s.name.startsWith('light')).flatMap(s=>Array.from({length:s.count},(_,i)=>[s.inst[9*i],s.inst[9*i+1]]));
const {head,data}=open(OUT+FILE),P=new Pack(),[cx,cy]=head.centre,gone={};
const sets=head.sets.map(s=>{const [at,size]=s.rows,rows=new Int16Array(data.buffer.slice(data.byteOffset+at,data.byteOffset+at+size)),out=[],cells=[],reach=NEAR[s.kind]||0;
  for(const [first,n,box,mapped] of s.cells){const start=out.length/8;let m=0; // the first ones of a cell are the mapped ones
    for(let i=0;i<n;i++){const r=rows.subarray(8*(first+i),8*(first+i)+8),x=cx+r[0]/head.scale,y=cy+r[1]/head.scale;
      if(s.group==='props'&&(ALL.has(s.kind)||reach&&poles.some(p=>Math.hypot(p[0]-x,p[1]-y)<reach))){gone[s.kind]=(gone[s.kind]||0)+1;continue}
      out.push(...r);if(i<mapped)m++}
    if(out.length/8>start)cells.push([start,out.length/8-start,box,m])}
  return out.length&&{...s,n:out.length/8,rows:P.add(new Int16Array(out)),cells}}).filter(Boolean);
const size=save(OUT+FILE,{...head,sets},P),ix=JSON.parse(fs.readFileSync(OUT+'index.json'));ix.zones.find(z=>z.file===FILE).size=size;ix.v=version(OUT);fs.writeFileSync(OUT+'index.json',JSON.stringify(ix));
const f2=OUT+'2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}
console.log('taken away',gone,'bytes',size,'version',ix.v);
