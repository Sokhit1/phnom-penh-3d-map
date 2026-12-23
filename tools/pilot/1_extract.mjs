// Pilot step 1. Reads the ground shapes and building outlines of the pilot area from the map tiles.
// Usage: node pilot/1_extract.mjs <WORK folder> [data folder]
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import * as D from '../../src/map/decode.js';await D.ready;
const HERE=path.dirname(fileURLToPath(import.meta.url)),[WORK,DATA=path.resolve(HERE,'../../data')]=process.argv.slice(2),zone=JSON.parse(fs.readFileSync(HERE+'/zone.json')),[X0,Y0,X1,Y1]=zone.box,M=60;
fs.mkdirSync(WORK,{recursive:true});const ix=JSON.parse(fs.readFileSync(DATA+'/index.json')),read=async n=>D.unpack(new Uint8Array(fs.readFileSync(`${DATA}/${n}.bin`))),out={box:zone.box,road:{},ground:{},mark:{},solid:[],houses:[]};
const near=(a)=>Math.max(a[0],a[3],a[6])>X0-M&&Math.min(a[0],a[3],a[6])<X1+M&&Math.max(a[1],a[4],a[7])>Y0-M&&Math.min(a[1],a[4],a[7])<Y1+M,round=a=>a.map(v=>+v.toFixed(3));
const cells=(s,o)=>{const r=[];for(let i=Math.floor((X0-M+700)/s);i<=Math.floor((X1+M+700)/s);i++)for(let j=Math.floor((Y0-M+370)/s);j<=Math.floor((Y1+M+370)/s);j++)if(ix.tiles[o][`${i}_${j}`])r.push(`${i}_${j}`);return r};
for(const [set,size] of [['g',3200],['d',800]])for(const k of cells(size,set)){const f=D.chunks(await read(set+'/'+k)),V=new Uint16Array(f.vert);
 for(const c of f.list){if(c.tag==='before'||c.tag.endsWith('+old'))continue;for(let i=c.first;i<c.first+c.count;i+=3){const t=[];for(let q=0;q<3;q++){const v=4*f.index[i+q];t.push(V[v]*c.s[0]+c.o[0],V[v+1]*c.s[0]+c.o[1],V[v+2]*c.s[1]+c.o[2])}if(!near(t))continue;const col=ix.palette[V[4*f.index[i]+3]];
   if(c.cls==='struct'||c.cls==='solid'){if(Math.min(t[2],t[5],t[8])<3)out.solid.push(round([t[0],t[1],t[3],t[4],t[6],t[7]]))}else ((out[c.cls]||={})[col]||=[]).push(round(t))}}}
for(const k of cells(3200,'h')){const f=await read('h/'+k),h=D.houses(f),V=new Int16Array(h.vert);for(const c of h.cells){for(let i=c.at[0];i<c.at[2];i+=3){const t=[];for(let q=0;q<3;q++){const v=4*h.index[i+q];t.push(V[v]/32+c.x,V[v+1]/32+c.y,V[v+2]/100)}if(near(t))out.houses.push(round(t))}}}
const b=D.base(await read('base'));for(let i=0;i<b.n;i+=3){const t=[...b.pos.subarray(3*i,3*i+9)];if(near(t))((out.base||={})[ix.palette[b.col[i]]]||=[]).push(round(t))}
fs.writeFileSync(WORK+'/shapes.json',JSON.stringify(out));for(const k in out)console.log(k,Array.isArray(out[k])?out[k].length:Object.entries(out[k]).map(([c,l])=>c+':'+l.length).join(' '));
