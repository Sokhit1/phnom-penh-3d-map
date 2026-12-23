// Zebras at crosswalk signs, step 1: roads and paint near every sign, as the map shows them and before the display filter.
// Usage, from the repository folder, with src/map/crossings.js emptied to `export const crossings=[];`: node tools/crossings/1_dump.mjs WORK
import fs from 'fs';const ROOT=process.cwd(),WORK=process.argv[2];const D=await import(ROOT+'/src/map/decode.js');await D.ready;
const src=fs.readFileSync(ROOT+'/src/map/decode.js','utf8').replace("restrictMarkings(vert.buffer,index,list);","").replace("return cleanup(trimLoops(fillets(trimDrives({vert:vert.buffer,index,list}))));","return {vert:vert.buffer,index,list};");
fs.writeFileSync(ROOT+'/src/map/_raw.js',src);const W=await import(ROOT+'/src/map/_raw.js');await W.ready;fs.unlinkSync(ROOT+'/src/map/_raw.js');
const get=f=>new Uint8Array(fs.readFileSync(ROOT+'/data/'+f));
const sign=D.instances(await D.unpack(get('instances.bin'))).find(s=>s.name==='sign'),S=[];for(let i=0;i<sign.count;i++)S.push([...sign.inst.subarray(9*i,9*i+9)]);
const G=new Map();S.forEach((s,i)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=(Math.floor(s[0]/40)+a)+','+(Math.floor(s[1]/40)+b);if(!G.has(k))G.set(k,1)}});
const near=(x,y)=>G.has(Math.floor(x/40)+','+Math.floor(y/40));
const out={signs:S,road:[],shown:[],raw:[],all:[]};
const tris=(t,cls,f)=>{const v=new Uint16Array(t.vert);for(const c of t.list)if(c.cls===cls)for(let j=c.first;j<c.first+c.count;j+=3){const p=[0,1,2].map(q=>{const i=4*t.index[j+q];return [c.o[0]+v[i]*c.s[0],c.o[1]+v[i+1]*c.s[0],c.o[2]+v[i+2]*c.s[1]]});if(near((p[0][0]+p[1][0]+p[2][0])/3,(p[0][1]+p[1][1]+p[2][1])/3)||p.some(q=>near(q[0],q[1])))f(p.flat().map(n=>+n.toFixed(3)),v[4*t.index[j]+3],c)}};
const C={};
for(const f of fs.readdirSync(ROOT+'/data/g'))tris(D.chunks(await D.unpack(get('g/'+f))),'road',(p,m)=>{C[m]=(C[m]||0)+1;if(m===2||m===354)out.road.push(p)});
// The widest boulevards are drawn in the far ground file, not in the road tiles.
const B=D.base(await D.unpack(get('base.bin')));for(let j=0;j<B.n;j+=3)if(B.col[j]===2||B.col[j]===354){const p=[...B.pos.subarray(3*j,3*j+9)];if(Math.min(p[0],p[3],p[6])<4000&&Math.max(p[0],p[3],p[6])>-4000&&Math.min(p[1],p[4],p[7])<3500&&Math.max(p[1],p[4],p[7])>-3500)out.road.push(p.map(n=>+n.toFixed(3)))}
for(const f of fs.readdirSync(ROOT+'/data/d')){tris(D.chunks(await D.unpack(get('d/'+f))),'mark',(p,m,c)=>{if(m>=12&&m<=16)out.shown.push([p,c.tag,c.plan||0,m])});tris(W.chunks(await W.unpack(get('d/'+f))),'mark',(p,m,c)=>{if(m===12||m===14)out.raw.push([p,c.tag,c.key,c.plan||0])})}
console.log(S.length,out.road.length,out.shown.length,out.raw.length,JSON.stringify(C),S[0],S[S.length-1]);fs.writeFileSync(WORK+'/dump.json',JSON.stringify(out));
