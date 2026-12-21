// Measures version 5 in the same way as bench_v4.mjs.
// Usage: node test/bench_v5.mjs <address | local> <out.json> [desktop|phone] [Mbit/s, local only] [screens folder]
import {chromium} from 'playwright';import fs from 'fs';import {serve} from './serve.mjs';
const [url,out,kind='desktop',mbit=0,shots='']=process.argv.slice(2),phone=kind==='phone',own=url==='local'?await serve(8400,null,+mbit):null,at=own?'http://127.0.0.1:8400/':url;
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-precise-memory-info']});
const ctx=await b.newContext(phone?{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'}:{viewport:{width:1600,height:900}}),p=await ctx.newPage();
if(phone){const c=await ctx.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:4})}
const bytes=()=>p.evaluate(()=>+((map.tiles.received+performance.getEntriesByType('navigation')[0].transferSize+performance.getEntriesByType('resource').reduce((s,r)=>s+(/\.bin/.test(r.name)?0:r.transferSize),0))/1e6).toFixed(2));
const t0=Date.now();await p.goto(at,{waitUntil:'commit',timeout:60000});await p.waitForFunction(()=>document.body?.classList.contains('ready'),null,{timeout:90000,polling:30});
const res={url,kind,mbit:+mbit||undefined,first_map_ms:Date.now()-t0,first_map_MB:await bytes()};await p.waitForFunction(()=>!map.tiles.busy&&!map.tiles.pending,null,{timeout:90000});res.complete_ms=Date.now()-t0;res.complete_MB=await bytes();
res.tier=await p.evaluate(()=>map.tier);res.gpu=await p.evaluate(()=>{const g=map.r.gl,e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)});
const view={street:[1183.4,-1079.7,.2,84,-.35,.55],skyline:[1720,-1498,105,740,-.44,.52],overview:[-90,-165,0,4930,0,.69],widest:[-90,-165,0,7000,0,.69]};res.views={};
if(!+mbit)for(const k in view){await p.evaluate(([x,y,z,w,a,e])=>map.fly({x,y,z,w,a,e},{instant:true}),view[k]);await p.waitForTimeout(300);await p.waitForFunction(()=>!map.tiles.busy&&!map.tiles.pending,null,{timeout:60000});await p.waitForTimeout(400);if(shots)await p.screenshot({path:`${shots}/v5_${kind}_${k}.png`});
 res.views[k]=await p.evaluate(()=>new Promise(ok=>{const ts=[],px=new Uint8Array(4),g=map.r.gl;const step=t=>{ts.push(t);map.turn(.004);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(t-ts[0]<4000)requestAnimationFrame(step);else{const d=ts.slice(1).map((v,i)=>v-ts[i]).sort((a,b)=>a-b);ok({fps:+(1000*d.length/(t-ts[0])).toFixed(1),p95_ms:+d[Math.floor(d.length*.95)].toFixed(1),scale:+map.scale.toFixed(2)})}};requestAnimationFrame(step)}))}
res.heap_MB=await p.evaluate(()=>Math.round(performance.memory.usedJSHeapSize/1e6));res.graphics_MB=await p.evaluate(()=>Math.round(map.r.bytes/1e6));
if(!+mbit){const t=Date.now();await p.reload();await p.waitForFunction(()=>document.body?.classList.contains('ready'),null,{polling:30});res.second_visit_ms=Date.now()-t}
fs.writeFileSync(out,JSON.stringify(res,null,1));console.log(JSON.stringify(res));await b.close();own?.close();process.exit();
