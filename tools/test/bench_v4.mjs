// Measures version 4: node test/bench_v4.mjs <url> <out.json> [screens folder]
import {chromium} from 'playwright';import fs from 'fs';
const [url,out,shots]=process.argv.slice(2);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-precise-memory-info']});
const ctx=await b.newContext({viewport:{width:1600,height:900}});const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);await cdp.send('Network.enable');
let bytes=0;cdp.on('Network.loadingFinished',e=>bytes+=e.encodedDataLength);
const t0=Date.now();await p.goto(url,{waitUntil:'commit',timeout:120000});
let f;for(;;){f=p.frames().find(f=>f.url().startsWith('blob:'));if(f&&await f.evaluate(()=>typeof vrMesh!=='undefined'&&vrMesh.length>0&&document.getElementById('status').hidden).catch(()=>0))break;await p.waitForTimeout(50);if(Date.now()-t0>200000)throw Error('timeout')}
const ready=Date.now()-t0;const res={url,ready_ms:ready,download_MB:+(bytes/1e6).toFixed(1)};
res.gpu=await f.evaluate(()=>{const e=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)});
const view={street:[1183.4,-1079.7,.2,84,-.35,.55],skyline:[1720,-1498,105,740,-.44,.52],overview:[-90,-165,0,4930,0,.69],widest:[-90,-165,0,7000,0,.69]};
res.views={};
for(const k in view){await f.evaluate(v=>{[x,y,z,w,a,e]=v;chosen=-1;requestDraw()},view[k]);
 const t=Date.now();await f.waitForFunction(()=>!loading,null,{timeout:60000});await p.waitForTimeout(700);await f.waitForFunction(()=>!loading);
 if(shots){fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:`${shots}/v4_${k}.png`})}
 res.views[k]=await f.evaluate(()=>new Promise(ok=>{const ts=[];let n=0;const step=t=>{ts.push(t);a+=.004;requestDraw();const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  if(ts[ts.length-1]-ts[0]<4000)requestAnimationFrame(step);else{const d=ts.slice(1).map((v,i)=>v-ts[i]).sort((a,b)=>a-b);ok({fps:+(1000*d.length/(ts[ts.length-1]-ts[0])).toFixed(1),p95_ms:+d[Math.floor(d.length*.95)].toFixed(1)})}};requestAnimationFrame(step)}))}
res.heap_MB=await f.evaluate(()=>Math.round(performance.memory.usedJSHeapSize/1e6));
fs.writeFileSync(out,JSON.stringify(res,null,1));console.log(res);await b.close();
