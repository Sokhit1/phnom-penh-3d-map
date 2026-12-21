// Small local web server: node test/serve.mjs [port]. Uses the same cache and security headers as the _headers file.
import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),T={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',bin:'application/octet-stream',svg:'image/svg+xml',webp:'image/webp',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2',webmanifest:'application/manifest+json',txt:'text/plain'};
/** trouble(path) may return a status code to simulate a failing server */
export const serve=(port,trouble)=>new Promise(ok=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);const bad=trouble?.(p);if(bad){r.writeHead(bad);return r.end()}if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('not found')}
 r.writeHead(200,{'content-type':T[path.extname(f).slice(1)]||'text/plain','cache-control':'no-cache'});fs.createReadStream(f).pipe(r)}).listen(port,'127.0.0.1',()=>ok(s))});
if(process.argv[1]===fileURLToPath(import.meta.url)){const p=+process.argv[2]||8080;await serve(p);console.log('http://127.0.0.1:'+p)}
