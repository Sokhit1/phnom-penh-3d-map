// Redraws the markings of single streets outside the pilot area. Writes src/map/redrawData.js.
// Usage: node markings/streets.mjs            (zebras, yellow boxes and kerb lines are not touched)
// A street is a list of stations on its middle line: [x, y, half of the road width], in local metres.
import fs from 'fs';import {polygons} from './marks.mjs';
const KERB=.2,ORIGIN=[-1010,-570,.118],STEP=1/160,COLOR={'#fffdf3':12,'#ffbd38':13,'#ffce19':16};
const smooth=(p,n=2)=>{for(;n--;){const q=[p[0]];for(let i=0;i<p.length-1;i++){const [a,b]=[p[i],p[i+1]],m=t=>a.map((v,k)=>v+(b[k]-v)*t);if(i)q.push(m(.25));if(i<p.length-2)q.push(m(.75))}q.push(p[p.length-1]);p=q}return p};
const wipe=[],objs=[];
/** normal to the left of the line at station i */
const left=(p,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [-(b[1]-a[1])/l,(b[0]-a[0])/l]};
const side=(p,off)=>p.map((q,i)=>{const n=left(p,i),d=typeof off==='function'?off(q):off;return [q[0]+n[0]*d,q[1]+n[1]*d]});
function clear(p){const L=side(p,q=>q[2]-KERB),R=side(p,q=>KERB-q[2]);for(let i=1;i<p.length;i++)wipe.push([...R[i-1],...R[i],...L[i],...L[i-1]])}
/** the piece of a line between two distances from its start; negative counts from the end */
function cut(p,a,b){const at=[0];for(let i=1;i<p.length;i++)at.push(at[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const len=at[at.length-1];if(a<0)a+=len;if(b<=0)b+=len;
  const pt=d=>{let i=1;while(i<p.length-1&&at[i]<d)i++;const t=(d-at[i-1])/(at[i]-at[i-1]);return p[i-1].map((v,k)=>v+(p[i][k]-v)*t)};return [pt(a),...p.filter((_,i)=>at[i]>a+.01&&at[i]<b-.01),pt(b)]}
const line=(s,p)=>objs.push({k:'line',s,p:p.map(q=>q.slice(0,2))});
const angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
/** Signalled approach. p runs from the stop line outwards; traffic keeps right, so arriving cars are on its left side.
 *  stop: ends of a stop line that is parallel to a slanted zebra; the old line there is cleared
 *  full: length with two lanes each way, turn: length of the unbroken lines */
function approach(p,full,turn,gap,stop){
  const body=cut(p,0,full),near=cut(p,0,turn),half=q=>q[2]/2;
  line('centre2',body);line('solid',side(near,half));if(full>turn+4)line('lane',side(cut(p,turn+2,full),half));
  line('lane',side(cut(p,3,full),q=>-half(q)));
  const a=near[0],n=left(near,0),w=a[2]-.45-.2,to=angle(near[1],near[0]);
  if(stop){const [f,g]=stop,l=Math.hypot(g[0]-f[0],g[1]-f[1]),u=[(g[0]-f[0])/l,(g[1]-f[1])/l],m=[-u[1]*.32,u[0]*.32],e=[u[0]*.4,u[1]*.4];
    wipe.push([f[0]-e[0]-m[0],f[1]-e[1]-m[1],g[0]+e[0]-m[0],g[1]+e[1]-m[1],g[0]+e[0]+m[0],g[1]+e[1]+m[1],f[0]-e[0]+m[0],f[1]-e[1]+m[1]]);
    objs.push({k:'stop',x:(f[0]+g[0])/2,y:(f[1]+g[1])/2,a:Math.atan2(u[1],u[0]),len:l})}
  else objs.push({k:'stop',x:a[0]+n[0]*(w/2+.2),y:a[1]+n[1]*(w/2+.2),a:to+Math.PI/2,len:w});
  /* old line ends on the leaving side, between here and the zebra */
  if(gap){const P=(d,f)=>[a[0]+Math.cos(to)*d-n[0]*a[2]*f,a[1]+Math.sin(to)*d-n[1]*a[2]*f];wipe.push([...P(0,.3),...P(0,.7),...P(gap,.7),...P(gap,.3)])}
  const c=cut(p,6.5,7.5)[0];for(const [f,t] of [[.27,'ls'],[.73,'sr']])objs.push({k:'arrow',t,x:c[0]+n[0]*c[2]*f,y:c[1]+n[1]*c[2]*f,a:to});
}
/** Two-way street, one lane each way: unbroken near its ends, dashes between */
function twoWay(p,s0,s1){if(s0)line('centre1',cut(p,0,s0));if(s1)line('centre1',cut(p,-s1,0));line('centre',cut(p,s0?s0+3:0,s1?-s1-3:0))}
/** Side street that ends at a main street. p starts at the main street */
function ending(p,t){twoWay(p,12,0);const a=p[0],n=left(p,0),w=a[2]-.5,to=angle(p[1],p[0]);
  objs.push({k:'stop',x:a[0]+n[0]*(w/2+.1),y:a[1]+n[1]*(w/2+.1),a:to+Math.PI/2,len:w});const c=cut(p,6,7)[0];objs.push({k:'arrow',t,x:c[0]+n[0]*c[2]/2,y:c[1]+n[1]*c[2]/2,a:to})}

/* Street 182, west of the junction with Street 161 */
const west=smooth([[-889,-411.35,10.6],[-912,-411.35,10.6],[-930.3,-411.8,5.3],[-1002,-411.35,5.4]],1);
clear(west);approach(west,22,16,2.4);twoWay(cut(west,40,0),9,0);line('centre1',cut(west,22,40));
/* Street 182, east */
const east=smooth([[-854.8,-411.05,10.6],[-838.7,-411.2,10.6],[-820.6,-410.1,5.4],[-700,-410.35,5.4]],1);
clear(east);approach(east,15,15,2.4);line('centre1',cut(east,15,34));twoWay(cut(east,34,0),9,0);
/* Street 161, north, up to the bend and on to the boulevard */
const north=smooth([[-870,-394.5,8.7],[-866.6,-376,9],[-865.4,-366.5,7.4],[-864,-360.5,5.6],[-861.05,-337.5,5.3],[-861.4,-325,5.2],[-880,-300.8,5.2],[-900.4,-274.4,5.2]],2);
clear(north);approach(north,19,14,0,[[-878.1,-392.75],[-869.3,-394.25]]);line('centre1',cut(north,19,26));twoWay(cut(north,39,0),9,15);
{const p=[...north].reverse(),a=p[0],n=left(p,0),w=a[2]-.7,to=angle(p[1],p[0]);objs.push({k:'stop',x:a[0]+n[0]*(w/2+.1),y:a[1]+n[1]*(w/2+.1),a:to+Math.PI/2,len:w});const c=cut(p,6,7)[0];objs.push({k:'arrow',t:'s',x:c[0]+n[0]*c[2]/2,y:c[1]+n[1]*c[2]/2,a:to})}
/* Street 161, south */
const south=smooth([[-874.7,-429.2,9.6],[-875.1,-448,9.4],[-875.6,-463.2,5.3],[-874.9,-500,5.2],[-874.3,-560,5.2]],1);
clear(south);approach(south,20,14,2.4,[[-874.6,-427.95],[-865.3,-429.2]]);line('centre1',cut(south,20,43.5));line('centre1',cut(south,56,66));line('centre1',cut(south,92,102.5));line('centre',cut(south,69,89));line('centre1',cut(south,115,0));
/* the two side streets east of Street 161 */
const s1=[[-864,-479,3.65],[-700,-476.2,3.65]],s2=[[-863.5,-537.8,3.7],[-728,-532.2,3.7]];
clear([[-870,-479.1,3.65],...s1]);ending(s1,'lr');clear([[-870,-538,3.7],...s2]);ending(s2,'lr');

/* Asphalt that is stored in the next tile and is missing on close views of Street 182. A little larger, so no seam shows */
const fill=[[[-926,-406.9],[-699.9,-410.1],[-699.9,-405.35],[-926,-406.2]]];
const out={},q=(v,k)=>Math.round((v-ORIGIN[k])/STEP),r=v=>+v.toFixed(2);
for(const o of objs)for(const [c,p] of polygons(o)){
  // long lines come as one ring; cut them into four-sided pieces, which are always convex
  const n=p.length/2,pieces=o.k==='line'&&p.length>4?Array.from({length:n-1},(_,i)=>[p[i],p[i+1],p[2*n-2-i],p[2*n-1-i]]):[p];
  for(const f of pieces){const y=f.reduce((s,v)=>s+v[1],0)/f.length,cell='-1,'+(y>-370?0:-1);(out[cell]??={origin:ORIGIN,wipe:[],fill:[],shapes:[]}).shapes.push([COLOR[c],...f.flatMap(([x,y])=>[q(x,0),q(y,1)])])}
}
out['-1,-1'].fill=fill.map(f=>f.flatMap(([x,y])=>[q(x,0),q(y,1)]));
for(const cell in out)out[cell].wipe=wipe.map(w=>{let a=0;for(let i=0;i<8;i+=2)a+=w[i]*w[(i+3)%8]-w[(i+2)%8]*w[i+1];return (a>0?w:[6,4,2,0].flatMap(i=>[w[i],w[i+1]])).map(r)}); // counter-clockwise, as drives.js needs
fs.writeFileSync(new URL('../../src/map/redrawData.js',import.meta.url),'// Made by tools/markings/streets.mjs. Do not edit by hand.\nexport const areas='+JSON.stringify(out)+';\n');
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({objs,polys:objs.map(o=>polygons(o)),wipe}));
console.log('markings',objs.length,'shapes',Object.values(out).reduce((s,a)=>s+a.shapes.length,0));
