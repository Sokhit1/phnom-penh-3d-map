// plan + the person's saved edits -> final markings and their polygons
import fs from 'fs';import {polygons,SIZES} from './marks.mjs';
const W=process.argv[2]+'/',at=n=>JSON.parse(fs.readFileSync(new URL(n,import.meta.url))),plan=at('plan.json'),e=at('edits.json');
const now=new Map(plan.objs.map(o=>[o.id,o]));let n=0;for(const [id,v] of Object.entries(e.edits)){n++;v?now.set(id,JSON.parse(v)):now.delete(id)}
const objs=[...now.values()];console.log('objects',objs.length,'edits applied',n);
fs.writeFileSync(W+'final.json',JSON.stringify({...plan,objs,polys:objs.map(o=>polygons(o,{...SIZES,...e.sizes}))}));
