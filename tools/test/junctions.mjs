import assert from 'node:assert/strict';
import {restrictMarkings,junctionIds} from '../../src/map/junctions.js';
import fs from 'node:fs';
const entries=JSON.parse(fs.readFileSync(new URL('../../data/search.json',import.meta.url))).yellow;
const matched=entries.filter(y=>junctionIds.has(y[5]));
assert.equal(matched.length,177);
const [,x,y]=matched[0];
function test(at,offsets,color=12,tag=''){
  const v=[],indices=[];
  for(const offset of offsets){
    const n=v.length/4;
    for(const [a,b] of [[0,0],[40,0],[40,360],[0,360]])v.push(a+offset,b,0,color);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  const c={cls:'mark',tag,o:at,s:[.01],first:0,count:indices.length,far:[[0,indices.length]],b:[...at,0,at[0]+10,at[1]+5,0]};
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
console.log('Junction, crossing, lane dash and colour checks passed');
