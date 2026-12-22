// Markings step 3. Puts the new markings and the repaired ground (WORK/bake.json from step 2) into the map tiles.
// Usage: node markings/3_pack.mjs <WORK folder> <original data folder> [data folder]     The original folder holds the data from before this change, so the step can be repeated.
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {open,save,Pack,version} from '../build/container.mjs';import {triangles,chunk} from './tiles.mjs';
const [WORK,SRC,OUT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../data')]=process.argv.slice(2),B=JSON.parse(fs.readFileSync(WORK+'/bake.json')),[X0,Y0,X1,Y1]=B.box,ix=JSON.parse(fs.readFileSync(SRC+'/index.json'));
const pts=t=>[[t[0],t[1],t[2]],[t[3],t[4],t[5]],[t[6],t[7],t[8]]],mid=t=>[(t[0][0]+t[1][0]+t[2][0])/3,(t[0][1]+t[1][1]+t[2][1])/3];
function rewrite(rel,change,add){const f=open(`${SRC}/${rel}.bin`),P=new Pack(),copy=([o,l])=>P.add(f.data.subarray(o,o+l)),out=[];let n=0;
  f.head.chunks.forEach((c,k)=>{const t=change(c,k,f.data);if(!t){out.push({...c,v:copy(c.v),i:copy(c.i),...(c.l?{l:c.l.map(l=>l&&[l[0],copy(l[1])])}:{})});return}n++;if(!t.length)return;const {o,s,b,n:_,m,v,i,l,...head}=c;out.push(chunk(head,t,P,c.c!=='mark'))});
  for(const [head,t] of add)out.push(chunk(head,t,P,head.c!=='mark'));const size=save(`${OUT}/${rel}.bin`,{...f.head,chunks:out},P);ix.tiles[rel[0]][rel.slice(2)]=size;console.log(rel,'chunks changed',n,'added',add.length,'bytes',size)}
const group=(l,f)=>{const m=new Map();for(const e of l){const k=f(e);if(!m.has(k))m.set(k,[]);m.get(k).push(e)}return [...m]};
/* ground: cut the patch out of the old triangles, then add the repaired pieces */
const drop=new Map(B.drop.map(([k,l])=>[k,new Set(l)])),keep=new Map(B.keep);
rewrite('g/0_-1',(c,k,d)=>drop.has(k)?[...triangles(d,c).filter((_,i)=>!drop.get(k).has(i)),...(keep.get(k)||[]).map(([col,t])=>[col,pts(t)])].sort((a,b)=>a[0]-b[0]):null,
  group(Object.entries(B.surf).flatMap(([col,l])=>l.map(t=>[+col,pts(t)])),([col,t])=>{const [x,y]=mid(t);return (col>357?'ground':'road')+'|'+Math.round((x+300)/800)+','+Math.round((y-30)/800)}).map(([k,t])=>{const [c,key]=k.split('|');return [{c,t:'',k:key},t.sort((a,b)=>a[0]-b[0])]}));
/* markings: every painted triangle of the area goes, except the asphalt and footpath pieces of the checked junction */
const PAINT=new Set([12,13,14,15,16]),old=(c,col)=>!c.t.startsWith('vr:')||PAINT.has(col);
const news=new Map(group(B.marks.map(([tag,col,t])=>[tag,col,pts(t)]),e=>{const [x,y]=mid(e[2]);return `d/${Math.round((x+300)/800)}_${Math.round((y-30)/800)}`}));
for(let i=Math.round((X0+300)/800);i<=Math.round((X1+300)/800);i++)for(let j=Math.round((Y0-30)/800);j<=Math.round((Y1-30)/800);j++){const rel=`d/${i}_${j}`;if(!ix.tiles.d[`${i}_${j}`])continue;
  rewrite(rel,(c,k,d)=>{if(c.c!=='mark'||c.b[0]>X1||c.b[3]<X0||c.b[1]>Y1||c.b[4]<Y0)return null;const t=triangles(d,c),r=t.filter(([col,p])=>{const [x,y]=mid(p);return !(x>X0&&x<X1&&y>Y0&&y<Y1&&old(c,col))});return r.length<t.length?r:null},
    group(news.get(rel)||[],([tag,,t])=>{const [x,y]=mid(t);return tag+'|'+Math.floor(x/200)+','+Math.floor(y/200)}).map(([k,t])=>{const [tag,key]=k.split('|');return [{c:'mark',t:tag,k:'plan '+key,plan:1},t.map(([,c,p])=>[c,p]).sort((a,b)=>a[0]-b[0])]}))}
/* drains and covers that stood on a removed lane */
const inside=(x,y)=>B.gone.some(p=>p.reduce((s,r)=>{for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][1]>y!==r[j][1]>y&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])s=!s;return s},false));
{const f=open(SRC+'/p/independence.bin'),P=new Pack(),[cx,cy]=f.head.centre;let gone=0;const sets=f.head.sets.map(s=>{const a=new Int16Array(f.data.buffer.slice(f.data.byteOffset+s.rows[0],f.data.byteOffset+s.rows[0]+s.rows[1])),rows=[],cells=[];
  for(const [at,n,b,near] of s.cells){const start=rows.length/8;let m=0,q=0;for(let i=at;i<at+n;i++){const r=a.subarray(8*i,8*i+8),x=r[0]/32+cx,y=r[1]/32+cy;if(/drain|cover/.test(s.kind)&&inside(x,y)){gone++;continue}m++;if(i<at+near)q++;rows.push(...r)}if(m)cells.push([start,m,b,q])}
  return {...s,n:rows.length/8,rows:P.add(new Int16Array(rows)),cells}});const size=save(OUT+'/p/independence.bin',{...f.head,sets},P);ix.zones[0].size=size;console.log('drains and covers removed',gone)}
/* the coarse main roads for far views (base.bin) lay 0.4 m above some streets here and hid their markings: put them below the detailed road */
{const f=open(SRC+'/base.bin'),d=Buffer.from(f.data),P=new Pack(),h=f.head,z=i=>h.pos[0]+12*i,at=(i,k)=>d.readFloatLE(z(i)+4*k);let n=0;
  for(let i=h.ground;i<h.n;i+=3){const x=[0,1,2].map(k=>at(i+k,0)),y=[0,1,2].map(k=>at(i+k,1));if(Math.max(...x)<X0||Math.min(...x)>X1||Math.max(...y)<Y0||Math.min(...y)>Y1)continue;n++;for(let k=0;k<3;k++)if(at(i+k,2)>.05)d.writeFloatLE(.05,z(i+k)+8)}
  P.add(d);save(OUT+'/base.bin',h,P);console.log('coarse road triangles lowered',n)}
ix.v=version(OUT);fs.writeFileSync(OUT+'/index.json',JSON.stringify(ix));const f2=OUT+'/2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}console.log('version',ix.v);
