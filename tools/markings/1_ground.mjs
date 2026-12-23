// Markings step 1. Writes every ground and road triangle of the pilot area to WORK/ground.json: [chunk, number in chunk, colour, x,y,z, x,y,z, x,y,z]
// Usage: node markings/1_ground.mjs <WORK folder> <original data folder>
import fs from 'fs';import {open} from '../build/container.mjs';import {triangles} from './tiles.mjs';
const [WORK,SRC]=process.argv.slice(2),[X0,Y0,X1,Y1]=JSON.parse(fs.readFileSync(new URL('../pilot/zone.json',import.meta.url))).box,f=open(SRC+'/g/0_-1.bin'),out=[];
f.head.chunks.forEach((c,k)=>{if(c.b[0]>X1||c.b[3]<X0||c.b[1]>Y1||c.b[4]<Y0)return;triangles(f.data,c).forEach(([col,t],i)=>{const x=(t[0][0]+t[1][0]+t[2][0])/3,y=(t[0][1]+t[1][1]+t[2][1])/3;if(x>X0&&x<X1&&y>Y0&&y<Y1)out.push([k,i,col,...t.flat().map(v=>+v.toFixed(4))])})});
fs.writeFileSync(WORK+'/ground.json',JSON.stringify(out));console.log('ground triangles',out.length);
