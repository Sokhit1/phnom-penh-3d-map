import fs from 'node:fs';
import assert from 'node:assert/strict';
import {ready,unpack,houses,outlines} from '../../src/map/decode.js';
import {roadBuildings} from '../../src/map/roadBuildings.js';
await ready;
const root=new URL('../../data/h/',import.meta.url);
let removed=0,remaining=0;
for(const name of fs.readdirSync(root)){
 const f=await unpack(fs.readFileSync(new URL(name,root)));
 const mesh=houses(f);
 assert(mesh.index.every(id=>id<mesh.vert.byteLength/8));
 for(let i=0;i<f.head.cells.length;i++){
   const {c,list}=outlines(f,i),excluded=roadBuildings(c);
   assert(list.every(b=>!excluded?.has(b.b)));
   remaining+=list.filter(b=>b.wall&&b.area>=1).length;
   removed+=excluded?.size||0;
 }
}
assert.equal(remaining+removed,479971);
console.log({removed,remaining});
