// Step 6. Pictures for the 2D fallback, drawn by the map itself looking straight down.
// Usage: node build/6_flat.mjs [level ...]   (needs Chrome; run after steps 1 to 5)
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {chromium} from 'playwright';import {serve} from '../test/serve.mjs';
const OUT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../data/2d'),N=512,LEVELS=[{m:20.48,box:[-26400,-18900,16100,18900],q:.8},{m:5.12,box:[-26400,-18900,16100,18900],q:.72},{m:1.28,box:[-4600,-4900,4500,3900],q:.68}];
const ix={v:JSON.parse(fs.readFileSync(OUT+'/../index.json')).v,size:N,levels:LEVELS.map(({m,box:[a,b,c,d]})=>({m,i0:Math.floor(a/m/N),j0:Math.floor(b/m/N),i1:Math.floor(c/m/N),j1:Math.floor(d/m/N)}))};
fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(OUT+'/index.json',JSON.stringify(ix));
const PORT=8131+(+process.argv[2]||0),s=await serve(PORT),b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1024,height:1024}});p.on('pageerror',e=>console.log(e.message));
await p.goto('http://127.0.0.1:'+PORT+'/tools/build/flat.html');await p.waitForFunction(()=>window.ok);
const pick=process.argv.slice(2).map(Number);let total=0;
for(let l=0;l<LEVELS.length;l++){if(pick.length&&!pick.includes(l))continue;const v=ix.levels[l];fs.mkdirSync(`${OUT}/${l}`,{recursive:true});let n=0;
  for(let i=v.i0;i<=v.i1;i+=2)for(let j=v.j0;j<=v.j1;j+=2){const r=await p.evaluate(a=>shoot(...a),[v.m,i,j,LEVELS[l].q]);r.forEach((d,k)=>{const x=i+k%2,y=j+(k>>1);if(x>v.i1||y>v.j1||!d)return;const f=Buffer.from(d,'base64');total+=f.length;n++;fs.writeFileSync(`${OUT}/${l}/${x}_${y}.webp`,f)})}
  console.log('level',l,n,'pictures',(total/1e6).toFixed(2),'MB so far')}
await b.close();s.close();
