// Street trees and street lights, step 9: writes WORK/trees-ID.json of 8_trees.py as data/p/ID.bin, in the format of the pilot area (pilot/3_pack.mjs).
// Usage, from tools/: node roads/9_trees.mjs WORK ID
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {save,Pack,version} from '../build/container.mjs';
const [WORK,ID]=process.argv.slice(2),OUT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../data'),plan=JSON.parse(fs.readFileSync(`${WORK}/trees-${ID}.json`)),CELL=80,P=new Pack(),sets=[];
const all=[...plan.trees,...plan.props],xs=all.map(e=>e[0]),ys=all.map(e=>e[1]),M=10,box=[Math.floor(Math.min(...xs))-M,Math.floor(Math.min(...ys))-M,Math.ceil(Math.max(...xs))+M,Math.ceil(Math.max(...ys))+M],C=[(box[0]+box[2])/2,(box[1]+box[3])/2];
if(Math.max(box[2]-box[0],box[3]-box[1])>2040)throw Error('The area is too large: places are 16 bit numbers of 1/32 m');
const by=(l,f)=>{const m=new Map();for(const e of l){const k=f(e);if(!m.has(k))m.set(k,[]);m.get(k).push(e)}return m};
for(const group of ['trees','props'])for(const [kind,l] of by(plan[group],e=>e[2])){const rows=[],cells=[];
  for(const [,q] of [...by(l,e=>Math.floor((e[0]-C[0])/CELL)+','+Math.floor((e[1]-C[1])/CELL))].sort()){const X=q.map(e=>e[0]),Y=q.map(e=>e[1]);cells.push([rows.length/8,q.length,[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)].map(v=>+v.toFixed(1)),0]); // last number: mapped trees. These are all estimates
    for(const [x,y,,s,r,z] of q)rows.push(Math.round((x-C[0])*32),Math.round((y-C[1])*32),Math.round(z*100),Math.round(s*1000),Math.round(r*1000),0,Math.floor(Math.abs(Math.sin(x*12.9898+y*78.233)*43758.5453)%1*32767),0)}
  sets.push({group,kind,n:rows.length/8,rows:P.add(new Int16Array(rows)),cells})}
const file=`p/${ID}.bin`,size=save(`${OUT}/${file}`,{id:ID,box,centre:C,scale:32,street:1,sets},P),ix=JSON.parse(fs.readFileSync(OUT+'/index.json'));
ix.zones=[...ix.zones.filter(z=>z.id!==ID),{id:ID,box,file,size}];ix.v=version(OUT);fs.writeFileSync(OUT+'/index.json',JSON.stringify(ix));const f2=OUT+'/2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}
console.log(file,size,'bytes',sets.map(s=>s.kind+' '+s.n).join(', '),'box',box.join(),'version',ix.v);
