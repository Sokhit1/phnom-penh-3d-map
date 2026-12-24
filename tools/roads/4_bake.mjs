// Main road markings, step 4: writes the planned paint (every WORK/new-*.json and gone-*.u8) into the map tiles in data/d.
// Usage, from tools/: node roads/4_bake.mjs WORK SOURCE_DATA     SOURCE_DATA is data/ from before this step, so it can be repeated.
// A changed tile is stored as the map finally shows it, with done:1, so decode.js skips the repair steps for it.
import fs from 'fs';import * as D from '../../src/map/decode.js';import {chunk} from '../markings/tiles.mjs';import {open,save,Pack,version} from '../build/container.mjs';
import {redraw} from './hand.js';
await D.ready;const [W,SRC]=process.argv.slice(2),OUT=process.argv[4]||new URL('../../data/',import.meta.url).pathname;
const plans=fs.readdirSync(W).filter(f=>/^new-.*json$/.test(f)).map(f=>f.slice(4,-5)),gones=plans.map(p=>fs.readFileSync(`${W}/gone-${p}.u8`)),gone=gones[0].map((_,i)=>gones.some(g=>g[i])?1:0),ix=JSON.parse(fs.readFileSync(SRC+'/index.json')),news=new Map();let at=0,before=0,after=0,tiles=0,ms=[0,0];
for(const plan of plans)for(const [c,p] of JSON.parse(fs.readFileSync(`${W}/new-${plan}.json`))){const n=p.length,x=p.reduce((s,q)=>s+q[0],0)/n,y=p.reduce((s,q)=>s+q[1],0)/n,k=`${Math.round((x+300)/800)}_${Math.round((y-30)/800)}`;
  if(!news.has(k))news.set(k,new Map());const m=news.get(k),g=Math.floor(x/200)+','+Math.floor(y/200);if(!m.has(g))m.set(g,[]);for(let i=2;i<n;i++)m.get(g).push([c,[p[0],p[i-1],p[i]]])}
for(const f of fs.readdirSync(SRC+'/d')){
  const id=f.slice(0,-4),bytes=fs.readFileSync(`${SRC}/d/${f}`),t0=performance.now(),t=redraw(D.chunks(await D.unpack(bytes))),t1=performance.now(),v=new Uint16Array(t.vert),out=[];let cut=0;
  for(const c of t.list){const tri=[];for(let j=c.first;j<c.first+c.count;j+=3){const m=v[4*t.index[j]+3];if(c.cls==='mark'&&m>=12&&m<=16&&gone[at++]){cut++;continue}
      tri.push([m,[0,1,2].map(q=>{const i=4*t.index[j+q];return [c.o[0]+v[i]*c.s[0],c.o[1]+v[i+1]*c.s[0],c.o[2]+v[i+2]*c.s[1]]})])}
    if(tri.length)out.push([{c:c.cls,t:c.tag,k:c.key,...(c.x?{x:c.x}:{}),...(c.plan?{plan:c.plan}:{})},tri])}
  const add=news.get(id);news.delete(id);if(!cut&&!add){if(fs.existsSync(OUT+'d/'+f)&&!fs.readFileSync(OUT+'d/'+f).equals(bytes))fs.copyFileSync(`${SRC}/d/${f}`,OUT+'d/'+f);continue}
  for(const [k,l] of add||[])out.push([{c:'mark',t:'',k:'roads '+k,plan:1},l.sort((a,b)=>a[0]-b[0])]);
  const P=new Pack(),{chunks:_,...head}=open(`${SRC}/d/${f}`).head,cs=out.map(([h,l])=>chunk(h,l,P,h.c!=='mark')).filter(c=>c.m),size=save(OUT+'d/'+f,{...head,done:1,chunks:cs},P);ix.tiles.d[id]=size;before+=bytes.length;after+=size;tiles++;
  const t2=performance.now();D.chunks(await D.unpack(fs.readFileSync(OUT+'d/'+f)));ms[0]+=t1-t0;ms[1]+=performance.now()-t2}
for(const [id,add] of news){const P=new Pack(),size=save(OUT+'d/'+id+'.bin',{done:1,chunks:[...add].map(([k,l])=>chunk({c:'mark',t:'',k:'roads '+k,plan:1},l.sort((a,b)=>a[0]-b[0]),P,false))},P);ix.tiles.d[id]=size;console.log('new tile',id,size)} // places that had no paint yet
// roads: asphalt around a sharp bend, cut to an arc by 3_bends.py
const bends=JSON.parse(fs.readFileSync(W+'/bends.json')),swap=new Map();for(const [old,l] of bends)old.forEach((i,k)=>swap.set(i,k?[]:l));let ri=0,bent=0,used=0;
for(const f of fs.readdirSync(SRC+'/g')){
  const id=f.slice(0,-4),bytes=fs.readFileSync(`${SRC}/g/${f}`),t=D.chunks(await D.unpack(bytes)),v=new Uint16Array(t.vert),out=[],was=used;
  for(const c of t.list){const tri=[];for(let j=c.first;j<c.first+c.count;j+=3){const m=v[4*t.index[j]+3];
      if(c.cls==='road'&&(m===2||m===354)){const l=swap.get(ri++);if(l){used++;for(const p of l)tri.push([m,p]);continue}}
      tri.push([m,[0,1,2].map(q=>{const i=4*t.index[j+q];return [c.o[0]+v[i]*c.s[0],c.o[1]+v[i+1]*c.s[0],c.o[2]+v[i+2]*c.s[1]]})])}
    if(tri.length)out.push([{c:c.cls,t:c.tag,k:c.key,...(c.x?{x:c.x}:{}),...(c.plan?{plan:c.plan}:{})},tri])}
  if(used===was){fs.copyFileSync(`${SRC}/g/${f}`,OUT+'g/'+f);ix.tiles.g[id]=bytes.length;continue}
  const P=new Pack(),{chunks:_,...head}=open(`${SRC}/g/${f}`).head,cs=out.map(([h,l])=>chunk(h,l,P,true)).filter(c=>c.m);ix.tiles.g[id]=save(OUT+'g/'+f,{...head,done:1,chunks:cs},P);bent++}
if(used!==swap.size)throw Error('bends.json does not fit these tiles: run steps 1 to 3 again');
console.log('road tiles with rounded bends',bent);
if(at!==gone.length)throw Error('the paint list does not fit these tiles: run steps 1 to 3 again');
ix.v=version(OUT);fs.writeFileSync(OUT+'index.json',JSON.stringify(ix));const f2=OUT+'2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}
console.log('tiles',tiles,'bytes',before,'to',after,'decode ms a tile',(ms[0]/tiles).toFixed(1),'to',(ms[1]/tiles).toFixed(1),'version',ix.v);
