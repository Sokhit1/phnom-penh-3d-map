// Traffic lights and signs, step 6: draws every light and camera model once, takes the signs of 7_signs.py and writes all places into data/instances.bin.
// Usage, from tools/: node roads/6_lights.mjs WORK SOURCE     run it after 4_bake.mjs. The map repeats each model on the graphics card.
import fs from 'fs';import {open,save,Pack,version} from '../build/container.mjs';
const [W,SRC]=process.argv.slice(2),OUT=new URL('../../data/',import.meta.url).pathname,S=JSON.parse(fs.readFileSync(new URL('style.json',import.meta.url))).lights,places=JSON.parse(fs.readFileSync(W+'/lights.json'));
const {pole:GREY,case:CASE,off:OFF,box:DARK,red:RED,amber:AMBER,green:GREEN,camera:WHITE}=S.colors;
/** One model. x: to the right of the driver, y: ahead, z: up, in metres */
function model(){
  const v=[],f=[],face=(p,c)=>{const n=v.length/4;for(const q of p)v.push(...q,c);for(let k=2;k<p.length;k++)f.push(n,n+k-1,n+k)};
  const m={v,f,
    tube(a,b,r0,r1,c=GREY,sides=8){const d=b.map((q,k)=>q-a[k]),l=Math.hypot(...d),u=d.map(q=>q/l),s=Math.abs(u[2])>.9?[1,0,0]:[0,0,1],x=[u[1]*s[2]-u[2]*s[1],u[2]*s[0]-u[0]*s[2],u[0]*s[1]-u[1]*s[0]],h=Math.hypot(...x),X=x.map(q=>q/h),Y=[u[1]*X[2]-u[2]*X[1],u[2]*X[0]-u[0]*X[2],u[0]*X[1]-u[1]*X[0]],
        ring=(o,r)=>Array.from({length:sides},(_,i)=>{const t=2*Math.PI*i/sides;return o.map((q,k)=>q+r*(X[k]*Math.cos(t)+Y[k]*Math.sin(t)))}),A=ring(a,r0),B=ring(b,r1);
      for(let i=0;i<sides;i++){const j=(i+1)%sides;face([A[i],A[j],B[j],B[i]],c)}face(B,c)},
    block([x,y,z],[X,Y,Z],c){face([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]],c);face([[X,Y,z],[x,Y,z],[x,Y,Z],[X,Y,Z]],c);face([[x,Y,z],[x,y,z],[x,y,Z],[x,Y,Z]],c);face([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]],c);face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],c);face([[x,Y,z],[X,Y,z],[X,y,z],[x,y,z]],c)},
    /** a disc and a small hood. look: which way it faces, as a turn of the driver's side: 0 back to the driver, 1 to the left, 2 ahead */
    lamp(x,y,z,d,c,look=0,arrow=false){const at=(a,o,h)=>look===1?[x-o,y-a,h]:look===2?[x-a,y+o,h]:[x+a,y-o,h],r=d/2,disc=(n,c,o)=>face(Array.from({length:n},(_,i)=>at(r*Math.cos(2*Math.PI*i/n),o,z+r*Math.sin(2*Math.PI*i/n))),c);
      disc(12,arrow?OFF:c,.012);if(arrow&&c!==OFF){const p=(a,h)=>at(a*r,.02,z+h*r);face([p(-.8,0),p(-.1,-.65),p(-.1,.65)],c);face([p(-.1,-.2),p(.75,-.2),p(.75,.2),p(-.1,.2)],c)}
      const e=[0,1,2,3,4].map(i=>{const t=Math.PI*i/4;return [(r+.015)*Math.cos(t),z+(r+.015)*Math.sin(t)]});for(let i=0;i<4;i++)face([at(e[i][0],0,e[i][1]),at(e[i][0],d*.6,e[i][1]),at(e[i+1][0],d*.6,e[i+1][1]),at(e[i+1][0],0,e[i+1][1])],CASE)},
    /** a lying head of three round cans with red nearest to the middle of the road, for the traffic of side look */
    head(x,look,on,arrow){const d=S.mastLamp,g=d+.05,z=S.mastClear+d/2+.05,s=look?1:-1;for(let i=0;i<3;i++){const c=x+g*(i+.5);m.tube(s<0?[c,-.09,z]:[c,.09,z],[c,s*.26,z],d/2+.035,d/2+.035,CASE,10);const k=look?2-i:i;m.lamp(c,s*.26,z,d,k===on?[RED,AMBER,GREEN][k]:OFF,look,arrow)}},
    /** red and green person for the zebra, on the left side of the pole */
    walk(r,go){const z=S.walkAt,h=.52,w=.3,x=-r-.05;m.block([x-.16,-w/2,z],[x,w/2,z+h],CASE);m.lamp(x-.16,0,z+h-.14,.2,go?OFF:RED,1);m.lamp(x-.16,0,z+.14,.2,go?GREEN:OFF,1)}};
  return m}
const R=S.pole;
/** post beside the stop line; go: its road has green, so the people who cross it have red */
const post=go=>{const m=model(),d=S.postLamp,g=d+.05,z=S.postClear,h=3*g+.03,w=d+.08;m.tube([0,0,0],[0,0,z+h-.1],.057,.057);m.tube([0,0,0],[0,0,.25],.11,.1);
  m.block([-w/2,-.26,z],[w/2,-.12,z+h],CASE);for(const q of [z+.12,z+h-.12])m.block([-.03,-.13,q-.03],[.03,0,q+.03],GREY);[GREEN,AMBER,RED].forEach((c,i)=>m.lamp(0,-.26,z+.015+g*(i+.5),d,(go?i===0:i===2)?c:OFF));m.walk(.057,!go);return m};
/** straight pole with a lying arm; two: a second head with left arrows, for wide roads */
const mast=(L,go,two)=>{const m=model(),z=S.mastClear+S.mastLamp/2+.05,l=3*(S.mastLamp+.05);m.tube([0,0,0],[0,0,z+.55],R,R);m.block([-.2,-.2,0],[.2,.2,.05],GREY);m.tube([-R+.02,0,z],[-R-.1,0,z],.09,.09,GREY,6);m.tube([0,0,z],[-L,0,z],.04,.04,GREY,6);
  const on=go?2:0;for(const look of [0,2]){if(two)m.head(-L,look,0,true);m.head(two?-L+l+.35:-L,look,on,false)}m.walk(R,!go);return m};
/** the pole goes up to a second arm with a fixed camera at its end, and with a turning 360 degree camera under it */
const camera=turning=>{const m=model(),b=S.mastClear+S.mastLamp/2+.6,C=S.cameras.height,L=S.cameras.arm;m.tube([0,0,b],[0,0,C+.3],R,R);m.tube([-R+.02,0,C],[-R-.1,0,C],.08,.08,GREY,6);m.tube([0,0,C],[-L,0,C],.035,.035,GREY,6);
  const x=-L+.08;m.tube([x,0,C],[x,0,C+.16],.02,.02,GREY,4);m.block([x-.06,-.26,C+.15],[x+.06,.1,C+.27],WHITE);m.block([x-.08,-.33,C+.27],[x+.08,.12,C+.285],WHITE);m.block([x-.045,-.275,C+.165],[x+.045,-.26,C+.255],DARK);
  if(turning){const q=-L+.5;m.tube([q,0,C],[q,0,C-.14],.035,.05,WHITE);m.tube([q,0,C-.14],[q,0,C-.3],.1,.13,WHITE);m.tube([q,0,C-.3],[q,0,C-.38],.115,.1,DARK);m.tube([q,0,C-.38],[q,0,C-.44],.1,.045,DARK)}return m};
const models={'wide red':mast(S.arm,false,true),'wide green':mast(S.arm,true,true),'mast red':mast(S.arm,false),'mast green':mast(S.arm,true),'short red':mast(S.armShort,false),'short green':mast(S.armShort,true),'post red':post(false),'post green':post(true),camera:camera(false),dome:camera(true)};
const signs=fs.existsSync(W+'/signs.json')?JSON.parse(fs.readFileSync(W+'/signs.json')):{models:{},places:[]};for(const [n,m] of Object.entries(signs.models)){models['sign '+n]=m;places.push(...signs.places.filter(p=>p[0]===n).map(p=>['sign '+n,0,...p.slice(1)]))}
const old=open(SRC+'/instances.bin'),P=new Pack(),copy=([o,l])=>P.add(old.data.subarray(o,o+l));
const sets=old.head.sets.filter(s=>!s.name.startsWith('light')).map(s=>({...s,v:copy(s.v),i:copy(s.i),inst:copy(s.inst),flag:copy(s.flag)}));
for(const [name,m] of Object.entries(models)){const l=places.filter(p=>p[0]===name);if(!l.length)continue;
  sets.push({name:'light '+name,tag:'light',n:m.v.length/4,m:m.f.length,v:P.add(new Float32Array(m.v)),i:P.add(new Uint16Array(m.f)),inst:P.add(new Float32Array(l.flatMap(([,,x,y,u,w,z])=>[x,y,u,w,x+w,y-u,u,w,z]))),count:l.length,flag:P.add(new Uint8Array(l.length))});console.log(name,l.length,'places,',m.f.length/3,'triangles each')}
const {chunks:_,...head}=old.head,size=save(OUT+'instances.bin',{...head,sets},P),ix=JSON.parse(fs.readFileSync(OUT+'index.json'));
if(ix.tiles['instances.bin'])ix.tiles['instances.bin']=size;ix.v=version(OUT);fs.writeFileSync(OUT+'index.json',JSON.stringify(ix));const f2=OUT+'2d/index.json';if(fs.existsSync(f2)){const d=JSON.parse(fs.readFileSync(f2));d.v=ix.v;fs.writeFileSync(f2,JSON.stringify(d))}
console.log('instances.bin',fs.statSync(SRC+'/instances.bin').size,'to',size,'bytes; version',ix.v);
