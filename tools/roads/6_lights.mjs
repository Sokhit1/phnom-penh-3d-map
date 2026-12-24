// Traffic lights, step 6: draws the two light models once and writes all places into data/instances.bin.
// Usage, from tools/: node roads/6_lights.mjs WORK SOURCE     run it after 4_bake.mjs. The map repeats each model on the graphics card.
import fs from 'fs';import {open,save,Pack,version} from '../build/container.mjs';
const [W,SRC]=process.argv.slice(2),OUT=new URL('../../data/',import.meta.url).pathname,S=JSON.parse(fs.readFileSync(new URL('style.json',import.meta.url))).lights,places=JSON.parse(fs.readFileSync(W+'/lights.json'));
const {pole:GREY,box:DARK,red:RED,amber:AMBER,green:GREEN}=S.colors;
/** One model. x: to the right of the driver, y: ahead, z: up, in metres */
function model(){
  const v=[],f=[],face=(p,c)=>{const n=v.length/4;for(const q of p)v.push(...q,c);for(let k=2;k<p.length;k++)f.push(n,n+k-1,n+k)};
  const m={v,f,
    tube(a,b,r0,r1,c=GREY,sides=8){const d=b.map((q,k)=>q-a[k]),l=Math.hypot(...d),u=d.map(q=>q/l),s=Math.abs(u[2])>.9?[1,0,0]:[0,0,1],x=[u[1]*s[2]-u[2]*s[1],u[2]*s[0]-u[0]*s[2],u[0]*s[1]-u[1]*s[0]],h=Math.hypot(...x),X=x.map(q=>q/h),Y=[u[1]*X[2]-u[2]*X[1],u[2]*X[0]-u[0]*X[2],u[0]*X[1]-u[1]*X[0]],
        ring=(o,r)=>Array.from({length:sides},(_,i)=>{const t=2*Math.PI*i/sides;return o.map((q,k)=>q+r*(X[k]*Math.cos(t)+Y[k]*Math.sin(t)))}),A=ring(a,r0),B=ring(b,r1);
      for(let i=0;i<sides;i++){const j=(i+1)%sides;face([A[i],A[j],B[j],B[i]],c)}face(B,c)},
    block([x,y,z],[X,Y,Z],c){face([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]],c);face([[X,Y,z],[x,Y,z],[x,Y,Z],[X,Y,Z]],c);face([[x,Y,z],[x,y,z],[x,y,Z],[x,Y,Z]],c);face([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],c);face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],c);face([[x,Y,z],[X,Y,z],[X,y,z],[x,y,z]],c)},
    /** lamp that faces the driver (side 0) or the people who cross on the left (side 1), with a small hood */
    lamp(x,y,z,d,c,side=0){const at=(a,o,h)=>side?[x-o,y-a,h]:[x+a,y-o,h],r=d/2;face(Array.from({length:12},(_,i)=>at(r*Math.cos(i*Math.PI/6),.012,z+r*Math.sin(i*Math.PI/6))),c);
      const e=[0,1,2,3,4].map(i=>{const t=Math.PI*i/4;return [(r+.015)*Math.cos(t),z+(r+.015)*Math.sin(t)]});for(let i=0;i<4;i++)face([at(e[i][0],0,e[i][1]),at(e[i][0],d*.6,e[i][1]),at(e[i+1][0],d*.6,e[i+1][1]),at(e[i+1][0],0,e[i+1][1])],DARK)},
    /** red and green person for the zebra, on the left side of the pole */
    walk(r){const z=S.walkAt,h=.52,w=.3,x=-r-.05;m.block([x-.16,-w/2,z],[x,w/2,z+h],DARK);m.lamp(x-.16,0,z+h-.14,.2,RED,1);m.lamp(x-.16,0,z+.14,.2,GREEN,1)}};
  return m}
const post=model();{const d=S.postLamp,g=d+.05,z=S.postClear,h=3*g+.03,w=d+.08;post.tube([0,0,0],[0,0,z+h-.1],.057,.057);post.tube([0,0,0],[0,0,.25],.11,.1);
  post.block([-w/2,-.26,z],[w/2,-.12,z+h],DARK);for(const q of [z+.12,z+h-.12])post.block([-.03,-.13,q-.03],[.03,0,q+.03],GREY);[GREEN,AMBER,RED].forEach((c,i)=>post.lamp(0,-.26,z+.015+g*(i+.5),d,c));post.walk(.057)}
const mast=model();{const d=S.mastLamp,g=d+.06,z=S.mastClear,h=d+.1,l=3*g+.04,L=S.arm,a=z+h/2,x=-L;mast.tube([0,0,0],[0,0,a+.35],.11,.085);mast.block([-.22,-.22,0],[.22,.22,.06],GREY);mast.tube([0,0,a-.15],[x+.1,0,a+.12],.065,.038,GREY,6);
  mast.block([x,-.3,z],[x+l,-.14,z+h],DARK);for(const q of [x+.25,x+l-.25])mast.block([q-.03,-.15,z+h/2-.05],[q+.03,0,z+h/2+.2],GREY);
  [RED,AMBER,GREEN].forEach((c,i)=>mast.lamp(x+.02+g*(i+.5),-.3,z+h/2,d,c));mast.walk(.1)} // red is nearest to the middle of the road
const old=open(SRC+'/instances.bin'),P=new Pack(),copy=([o,l])=>P.add(old.data.subarray(o,o+l));
const sets=old.head.sets.filter(s=>!s.name.startsWith('light')).map(s=>({...s,v:copy(s.v),i:copy(s.i),inst:copy(s.inst),flag:copy(s.flag)}));
for(const [name,m] of [['mast',mast],['post',post]]){const l=places.filter(p=>p[0]===name);if(!l.length)continue;
  sets.push({name:'light '+name,tag:'light',n:m.v.length/4,m:m.f.length,v:P.add(new Float32Array(m.v)),i:P.add(new Uint16Array(m.f)),inst:P.add(new Float32Array(l.flatMap(([,,x,y,u,w,z])=>[x,y,u,w,x+w,y-u,u,w,z]))),count:l.length,flag:P.add(new Uint8Array(l.length))});console.log(name,l.length,'places,',m.f.length/3,'triangles each')}
const {chunks:_,...head}=old.head,size=save(OUT+'instances.bin',{...head,sets},P),ix=JSON.parse(fs.readFileSync(OUT+'index.json'));
if(ix.tiles['instances.bin'])ix.tiles['instances.bin']=size;ix.v=version(OUT);fs.writeFileSync(OUT+'index.json',JSON.stringify(ix));const f2=OUT+'2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}
console.log('instances.bin',fs.statSync(SRC+'/instances.bin').size,'to',size,'bytes; version',ix.v);
