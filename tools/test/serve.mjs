// Small local web server: node test/serve.mjs [port]. Uses the same cache and security headers as the _headers file.
import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),T={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',bin:'application/octet-stream',svg:'image/svg+xml',webp:'image/webp',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2',webmanifest:'application/manifest+json',txt:'text/plain'};
// One shared line of the given speed with 40 ms delay, to imitate a real connection
let free=0;const slow=async(f,r,mbit)=>{const d=fs.readFileSync(f);await new Promise(o=>setTimeout(o,40));for(let i=0;i<d.length;i+=16384){const now=performance.now();free=Math.max(free,now)+16384*8/mbit/1000;await new Promise(o=>setTimeout(o,free-now));r.write(d.subarray(i,i+16384))}r.end()};
/** trouble(path) may return a status code to simulate a failing server */
export const serve=(port,trouble,mbit=0)=>new Promise(ok=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);const bad=trouble?.(p);if(bad){r.writeHead(bad);return r.end()}if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('not found')}
 r.writeHead(200,{'content-type':T[path.extname(f).slice(1)]||'text/plain','cache-control':'no-cache'});if(mbit)slow(f,r,mbit);else fs.createReadStream(f).pipe(r)}).listen(port,'127.0.0.1',()=>ok(s))});
if(process.argv[1]===fileURLToPath(import.meta.url)){const p=+process.argv[2]||8080;await serve(p);console.log('http://127.0.0.1:'+p)}
