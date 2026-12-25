// Building grounds, steps 10 and 12: reads the road tiles, and writes them back with the changes of 11_grounds.py.
// Usage, from tools/: node roads/grounds.mjs dump WORK SOURCE_DATA   |   node roads/grounds.mjs bake WORK SOURCE_DATA
// SOURCE_DATA is a copy of data/ from before this step, so it can be repeated. g: full roads, o: the simpler copy for far views, d: markings.
import fs from 'fs';import * as D from '../../src/map/decode.js';import {chunk} from '../markings/tiles.mjs';import {open,save,Pack,version} from '../build/container.mjs';
await D.ready;const [mode,W,SRC]=process.argv.slice(2),OUT=new URL('../../data/',import.meta.url).pathname,ROAD=new Set([2,354,10]),PAINT=new Set([12,13,14,15,16]),mine=(c,m)=>c.cls==='road'?ROAD.has(m):c.cls==='mark'&&PAINT.has(m);
const files=['g','o','d'].flatMap(s=>fs.readdirSync(`${SRC}/${s}`).sort().map(f=>[s,f.slice(0,-4)])),read=async(s,id)=>D.chunks(await D.unpack(fs.readFileSync(`${SRC}/${s}/${id}.bin`)));
const each=(t,f)=>{const v=new Uint16Array(t.vert);for(const c of t.list)for(let j=c.first;j<c.first+c.count;j+=3)f(c,v[4*t.index[j]+3],[0,1,2].map(q=>{const i=4*t.index[j+q];return [c.o[0]+v[i]*c.s[0],c.o[1]+v[i+1]*c.s[0],c.o[2]+v[i+2]*c.s[1]]}))};
if(mode==='dump'){const pos=[],info=[];for(const [k,[s,id]] of files.entries())each(await read(s,id),(c,m,p)=>{if(mine(c,m)){for(const q of p)pos.push(q[0],q[1],q[2]);info.push(k,m)}});
  // the ground file has asphalt too, for example in the middle of some boulevards; it is only read, never changed
  const B=D.base(await D.unpack(fs.readFileSync(SRC+'/base.bin'))),low=[];for(let j=0;j<B.n;j+=3)if(B.col[j]===2||B.col[j]===354)for(let k=0;k<9;k++)low.push(B.pos[3*j+k]);fs.writeFileSync(W+'/ground-base.f32',new Float32Array(low));
  fs.writeFileSync(W+'/ground.f32',new Float32Array(pos));fs.writeFileSync(W+'/ground.i32',new Int32Array(info));fs.writeFileSync(W+'/ground.json',JSON.stringify(files));console.log(info.length/2,'triangles in',files.length,'tiles')}
else{const plan=JSON.parse(fs.readFileSync(W+'/grounds.json')),swap=new Map(plan.swap),ix=JSON.parse(fs.readFileSync(OUT+'index.json'));let n=0,used=0,before=0,after=0;
  for(const [k,[s,id]] of files.entries()){const t=await read(s,id),groups=new Map(),was=used;each(t,(c,m,p)=>{if(!groups.has(c))groups.set(c,[]);const g=groups.get(c);if(mine(c,m)){const l=swap.get(n++);if(l){used++;for(const q of l)g.push([m,q]);return}}g.push([m,p])});
    const add=plan.add[k];if(used===was&&!add)continue;
    const P=new Pack(),{chunks:_,...head}=open(`${SRC}/${s}/${id}.bin`).head,out=[...groups].filter(([,l])=>l.length).map(([c,l])=>[{c:c.cls,t:c.tag,k:c.key,...(c.x?{x:c.x}:{}),...(c.plan?{plan:c.plan}:{})},l]);if(add)out.push([{c:'road',t:'',k:'grounds'},add.sort((a,b)=>a[0]-b[0])]);
    before+=fs.statSync(`${SRC}/${s}/${id}.bin`).size;after+=ix.tiles[s][id]=save(`${OUT}${s}/${id}.bin`,{...head,done:1,chunks:out.map(([h,l])=>chunk(h,l,P,h.c!=='mark')).filter(c=>c.m)},P);console.log(s,id)}
  if(n*2!==fs.statSync(W+'/ground.i32').size/4||used!==swap.size)throw Error('grounds.json does not fit these tiles: run the steps again');
  ix.v=version(OUT);fs.writeFileSync(OUT+'index.json',JSON.stringify(ix));const f2=OUT+'2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}console.log('changed triangles',used,'bytes',before,'to',after,'version',ix.v)}
