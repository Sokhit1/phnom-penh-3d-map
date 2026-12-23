// Step 1. Opens the version 4 page in Chrome and saves its final, corrected geometry.
// Usage: node build/1_export_v4.mjs <version-4 Explore.html> <WORK folder>
// Nothing is re-modelled here: the buffers are read back from the GPU after every version 4 correction has run.
import {chromium} from 'playwright';import fs from 'fs';import path from 'path';import {pathToFileURL} from 'url';
const [SRC,WORK]=process.argv.slice(2),OUT=path.join(WORK,'parts');fs.mkdirSync(OUT,{recursive:true});
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
await p.goto(pathToFileURL(path.resolve(SRC)).href,{timeout:180000});
await p.waitForFunction(()=>typeof vrMesh!=='undefined'&&vrMesh.length>0&&document.getElementById('status').hidden,null,{timeout:180000});
const meta=await p.evaluate(()=>{
 const full=new Map(),tag=new Map();
 beforePaint.forEach(([q,n])=>{full.set(q,n);tag.set(q,'before')});
 afterPaint.forEach(([q,n])=>{full.set(q,n);tag.set(q,'after')});
 yellowMeshes.forEach(([q,n],i)=>{full.set(q,n);tag.set(q,'yellow')});
 medMeshes.forEach(([q,n,m])=>{full.set(q,n);tag.set(q,'median:'+m)});
 vrMesh.forEach(([q,n,k])=>{full.set(q,n);tag.set(q,'vr:'+k)});
 const cut=new Map();vrEdits.forEach(([q,at,old])=>{const c=cut.get(q)||[];c.push([Array.from(at),Array.from(old)]);cut.set(q,c)});
 return parts.map((q,i)=>({i,layer:q.layer,color:q.color.map(c=>Math.round(c*255)),count:full.get(q)??q.count,shown:q.count,detail:!!q.detail,bounds:q.bounds,tag:tag.get(q)||'',cut:cut.get(q)||null}))});
fs.writeFileSync(OUT+'/meta.json',JSON.stringify(meta));
let bytes=0;
for(const m of meta){const r=await p.evaluate(([i,n])=>{const q=parts[i];gl.bindVertexArray(q.vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING));
 const v=new Uint8Array(gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)),f=new Uint8Array(n*4);gl.getBufferSubData(gl.ARRAY_BUFFER,0,v);gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,f);
 const e=u=>{let s='';for(let k=0;k<u.length;k+=32766)s+=btoa(String.fromCharCode(...u.subarray(k,k+32766)));return s};return [e(v),e(f)]},[m.i,m.count]);
 const v=Buffer.from(r[0],'base64'),f=Buffer.from(r[1],'base64');bytes+=v.length+f.length;fs.writeFileSync(`${OUT}/${m.i}.v`,v);fs.writeFileSync(`${OUT}/${m.i}.f`,f)}
const ui=await p.evaluate(()=>({places,reviewData,roadViews,roadRows,yellowViews,medViews,mappedCount,vrSites,bridgeStart,yellowStart,medStart,vrStart,roadStart,credit:document.querySelector('footer').innerText,ginfo:document.getElementById('ginfo').innerHTML}));
fs.writeFileSync(path.join(WORK,'ui.json'),JSON.stringify(ui));
console.log(meta.length,'parts',(bytes/1e6).toFixed(1),'MB',meta.reduce((s,m)=>s+m.count/3,0),'triangles');await b.close();
