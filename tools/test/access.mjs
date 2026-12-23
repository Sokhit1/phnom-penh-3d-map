import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ready,unpack,chunks} from '../../src/map/decode.js';
await ready;
for(const level of ['g','o']){
  const tiles=await Promise.all(['-1_0','0_0'].map(async id=>
    chunks(await unpack(fs.readFileSync(new URL('../../data/'+level+'/'+id+'.bin',import.meta.url))))));
  function road(x,y){
    for(const {list,vert,index} of tiles){
      const v=new Uint16Array(vert);
      for(const c of list){
        if(c.cls!=='road'||x<c.b[0]||x>c.b[3]||y<c.b[1]||y>c.b[4])continue;
        const X=(x-c.o[0])/c.s[0],Y=(y-c.o[1])/c.s[0];
        const edge=(a,b)=>(v[b]-v[a])*(Y-v[a+1])-(v[b+1]-v[a+1])*(X-v[a]);
        for(let j=c.first;j<c.first+c.count;j+=3){
          const a=index[j]*4,b=index[j+1]*4,d=index[j+2]*4;
          if(v[a+3]!==2)continue;
          const p=edge(a,b),q=edge(b,d),r=edge(d,a);
          if(p+q+r!==0&&(Math.min(p,q,r)>=0||Math.max(p,q,r)<=0))return true;
        }
      }
    }
    return false;
  }
  for(const p of [[-803,1535],[-795,1485],[-793,1460],[-792,1450],[-780,1495]]){
    assert(road(...p),level+' main street '+p);
  }
  for(const p of [[-866,1488],[-826,1490],[-813,1491],[-707,1375],[-602,1398],[-612,1464],[-764,1490]]){
    assert(!road(...p),level+' internal road '+p);
  }
}
console.log('Access and through street checks passed');
