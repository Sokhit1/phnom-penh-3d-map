import assert from 'node:assert/strict';
import {restrictMarkings,junctionIds} from '../../src/map/junctions.js';
import fs from 'node:fs';
const entries=JSON.parse(fs.readFileSync(new URL('../../data/search.json',import.meta.url))).yellow;
const matched=entries.filter(y=>junctionIds.has(y[5]));
assert.equal(matched.length,177);
const [,x,y]=matched[0];
function test(at,offsets,color=12,tag='',plan=0){
  const v=[],indices=[];
  for(const offset of offsets){
    const n=v.length/4;
    for(const [a,b] of [[0,0],[40,0],[40,360],[0,360]])v.push(a+offset,b,0,color);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  const c={cls:'mark',tag,plan,o:at,s:[.01],first:0,count:indices.length,far:[[0,indices.length]],b:[...at,0,at[0]+10,at[1]+5,0]};
  const points=new Uint16Array(v),idx=new Uint32Array(indices);
  restrictMarkings(points.buffer,idx,[c]);
  if(at===junction){
    const edges=Array.from({length:c.count/6},(_,i)=>[points[4*idx[i*6]],points[4*idx[i*6+1]]]).sort((a,b)=>a[0]-b[0]);
    edges.forEach(([left,right],i)=>{assert.equal(right-left,50);if(i)assert.equal(left-edges[i-1][1],50)});
  }
  assert.equal(c.count,c.far[0][1]);
  return c.count;
}
const street=[-21000,-17000],junction=[x-8700,y-1170],bars=[0,80,160,240];
assert.equal(test(street,bars),0);
assert.equal(test(junction,bars),18);
assert.equal(test(street,[0]),6);
assert.equal(test(street,bars,13),24);
assert.equal(test(street,bars,16,'yellow'),0);
// markings of the edited plan stay everywhere
assert.equal(test(street,bars,12,'',1),24);
assert.equal(test(street,bars,16,'yellow',1),24);
console.log('Junction, crossing, lane dash and colour checks passed');

// Two staggered carriageways with different original stripe phases.
{
  const verts=[],tri=[];
  for(const offset of [0,80,160,240,400,480,560,640]){
    const n=verts.length/4;
    for(const [a,b] of [[0,0],[40,0],[40,400],[0,400]])
      verts.push(100+a+offset,100+b+(offset>=400?120:0),0,12);
    tri.push(n,n+1,n+2,n,n+2,n+3);
  }
  const points=new Uint16Array(verts),idx=new Uint32Array(tri);
  const c={cls:'mark',tag:'',o:junction,s:[.01],first:0,count:tri.length,far:[[0,tri.length]],b:[...junction,0,junction[0]+10,junction[1]+10,0]};
  restrictMarkings(points.buffer,idx,[c]);
  assert.equal(c.count,42);
  const edges=[];
  for(let j=0;j<c.count;j+=6){
    const i=4*idx[j];
    assert.equal(points[i+1],160);
    assert.equal(points[i+9],560);
    assert.equal(points[i+4]-points[i],50);
    edges.push(points[i]);
  }
  edges.sort((a,b)=>a-b);
  assert.ok(edges.slice(1).every((x,i)=>x-edges[i]===100));
}
