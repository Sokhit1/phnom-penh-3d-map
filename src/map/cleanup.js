import {clearInteriors} from './drives.js';
import {crossings} from './crossings.js';
// Signed crossings with a clear road-width span, in local metres.
// Centre, traffic direction, stripe count and surface height.
const rows=
[[917.183, -1083.7889, 0.9997, 0.0241, 11, 0.1481], [977.197, -1082.2705, 0.9997, 0.024, 11, 0.1481], [1045.3987, -1080.5577, 0.9997, 0.0227, 11, 0.1481], [1681.0689, -1058.6553, 0.9997, 0.0245, 10, 0.5778], [1687.9638, -1002.3292, -0.0217, 0.9998, 10, 0.5778], [1423.2964, -1387.9624, 0.0081, 1.0, 8, 0.5778], [1404.502, -1377.0032, 0.0244, -0.9997, 8, 0.5778], [1081.581, -996.1332, -0.9944, 0.1053, 11, 0.1481], [989.8278, -987.4009, -0.9962, 0.0874, 11, 0.1481], [944.5316, -990.1605, -0.9972, -0.0745, 11, 0.1481], [1417.9601, -1170.1504, -0.0244, 0.9997, 8, 0.5778], [1396.2554, -1118.7134, 0.2523, -0.9677, 8, 0.5778], [1400.3194, -1195.9819, 0.0244, -0.9997, 8, 0.5778], [1401.2797, -1237.5436, 0.0244, -0.9997, 8, 0.5778], [320.8068, 1212.8267, -0.0136, -0.9999, 7, 0.4284], [1777.7294, -991.9385, -0.9997, -0.0266, 10, 0.5778], [1767.3384, -1056.5448, 0.9997, 0.024, 10, 0.5778], [1984.9304, -1051.3137, 1.0, -0.0092, 10, 0.5778], [2194.4692, -1111.4173, 0.0081, 1.0, 10, 0.5778], [2194.8288, -1082.1441, 0.0163, 0.9999, 10, 0.5778], [-2534.191, -2165.5775, -0.4964, 0.8681, 10, 0.5778], [-2501.9509, -2214.9682, -0.5984, 0.8012, 10, 0.5778], [-2468.0736, -2255.9947, -0.6717, 0.7409, 10, 0.5778], [-1819.729, -1873.9094, 0.773, -0.6344, 8, 0.5778], [-2404.0814, -1770.5234, -0.716, -0.6981, 10, 0.5778], [-2087.6626, -1462.0541, -0.7139, -0.7003, 10, 0.5778], [-2086.3021, -1478.9514, 0.7159, 0.6982, 10, 0.5778], [-2131.2326, -1522.8059, 0.7159, 0.6982, 10, 0.5778], [-1901.1607, -1298.2443, 0.7152, 0.6989, 10, 0.5778], [-2207.975, -1360.338, -0.1139, 0.9935, 8, 0.5778], [-2034.7371, -1410.4569, -0.72, -0.6939, 10, 0.5778], [-2263.5668, -1633.5437, -0.7185, -0.6955, 10, 0.5778], [-1991.8025, -1386.7152, 0.7159, 0.6982, 10, 0.5778], [-1946.3124, -1342.3146, 0.7159, 0.6982, 10, 0.5778], [-1535.7483, -2107.0922, 0.7723, -0.6352, 8, 0.5778], [-1688.0922, -1981.9993, 0.7708, -0.6371, 8, 0.5778], [-2344.6955, -158.359, -0.1085, 0.9941, 8, 0.5778], [-2367.8467, -74.9755, 0.1085, -0.9941, 8, 0.5778], [-2343.2486, -295.2067, 0.1098, -0.994, 8, 0.5778], [-2356.241, -182.4286, 0.1031, -0.9947, 8, 0.5778], [-2352.8077, -83.5577, -0.1085, 0.9941, 8, 0.5778], [-2371.4355, -41.7481, 0.1085, -0.9941, 8, 0.5778], [-2359.6804, -150.5845, 0.1139, -0.9935, 8, 0.5778], [-2399.7606, 346.9102, -0.1099, 0.994, 8, 0.5778], [-2383.7462, 199.7126, -0.1099, 0.994, 8, 0.5778], [-2364.2396, 21.8534, -0.1085, 0.9941, 8, 0.5778], [-2368.1188, 58.3941, -0.1085, 0.9941, 8, 0.5778], [-2414.5634, 356.0002, 0.1139, -0.9935, 8, 0.5778], [-2398.4432, 209.2732, 0.1085, -0.9941, 8, 0.5778], [1393.6257, -573.599, 0.0027, -1.0, 8, 0.5778], [1374.9982, -652.4127, -0.3717, -0.9284, 7, 0.4284], [-2481.2286, 1116.1122, 0.1139, 0.9935, 8, 0.5778], [924.1596, 98.2234, 0.9395, 0.3425, 7, 0.4284]];
// The edited plan (tools/markings) already has a zebra at every sign in its area.
const planned=(x,y)=>x>130&&x<1290&&y>-1500&&y<-600;
function addRows(tile){
  const cell=tile.list.find(c=>c.cls==='mark'&&!c.plan)?.key.split(',').slice(0,2).join(',');
  if(!cell)return;
  // crossings.js was fitted around the plan's paint, so only the older rows skip the plan area.
  const local=rows.filter(([x,y])=>!planned(x,y)).concat(crossings).filter(([x,y])=>cell===Math.floor((x+700)/800)+','+Math.floor((y+370)/800));
  if(!local.length)return;
  const src=new Uint16Array(tile.vert),v=[],idx=[];
  for(const [x,y,u,w,n,z] of local){
    const first=tile.index.length+idx.length,count=n*6;
    for(let k=0;k<n;k++){
      const i=(src.length+v.length)/4;
      for(const [a,b] of [[-1.5,-.25],[1.5,-.25],[1.5,.25],[-1.5,.25]]){
        const side=k-(n-1)/2+b;
        v.push(Math.round((20+a*u-side*w)*1024),Math.round((20+a*w+side*u)*1024),0,12);
      }
      idx.push(i,i+1,i+2,i,i+2,i+3);
    }
    tile.list.push({cls:'mark',tag:'after',key:cell+',signed',o:[x-20,y-20,z],s:[1/1024,1/1024],
      b:[x-16,y-16,z,x+16,y+16,z+.01],x:0,first,count,far:[[first,count]]});
  }
  const vert=new Uint16Array(src.length+v.length),index=new Uint32Array(tile.index.length+idx.length);
  vert.set(src);vert.set(v,src.length);index.set(tile.index);index.set(idx,tile.index.length);
  tile.vert=vert.buffer;tile.index=index;
}

// Compact only edited buffers. Preserve separate visibility and distance ranges.
export function cleanup(tile){
  addRows(tile);
  tile=clearInteriors(tile);
  const ranges=tile.list.flatMap(c=>[...new Set(c.far)]);
  if(ranges.reduce((n,r)=>n+r[1],0)===tile.index.length)return tile;
  const src=new Uint16Array(tile.vert),remap=new Uint32Array(src.length/4);
  const v=new Uint16Array(src.length),idx=new Uint32Array(tile.index.length);
  let i=0,j=0;
  for(const c of tile.list){
    const vertices=new Uint32Array(2**Math.ceil(Math.log2(2+2*c.far.reduce((sum,r)=>sum+r[1],0))));
    const mask=vertices.length-1;
    for(const range of new Set(c.far)){
      const [start,count]=range,seen=new Uint32Array(2**Math.ceil(Math.log2(2+count)));
      range[0]=j;
      for(let k=start;k<start+count;k+=3){
        for(let h=k;h<k+3;h++){
          const id=tile.index[h],p=4*id;
          if(!remap[id]){
            let slot=(Math.imul(src[p],73856093)^Math.imul(src[p+1],19349663)^Math.imul(src[p+2],83492791)^src[p+3])&mask;
            while(vertices[slot]){
              const q=4*(vertices[slot]-1);
              if(v[q]===src[p]&&v[q+1]===src[p+1]&&v[q+2]===src[p+2]&&v[q+3]===src[p+3])break;
              slot=(slot+1)&mask;
            }
            if(!vertices[slot]){
              vertices[slot]=i/4+1;
              v[i++]=src[p];v[i++]=src[p+1];v[i++]=src[p+2];v[i++]=src[p+3];
            }
            remap[id]=vertices[slot];
          }
          idx[j++]=remap[id]-1;
        }
        const a=idx[j-3],b=idx[j-2],d=idx[j-1];
        if(a===b||a===d||b===d){j-=3;continue}
        let slot=(Math.imul(a,73856093)^Math.imul(b,73856093)^Math.imul(d,73856093))&(seen.length-1);
        while(seen[slot]){
          const q=seen[slot]-1,x=idx[q],y=idx[q+1],z=idx[q+2];
          if((x===a&&y===b&&z===d)||(y===a&&z===b&&x===d)||(z===a&&x===b&&y===d))break;
          slot=(slot+1)&(seen.length-1);
        }
        if(seen[slot])j-=3;
        else seen[slot]=j-2;
      }
      range[1]=j-range[0];
    }
    [c.first,c.count]=c.far[0];
  }
  return {vert:v.buffer.slice(0,i*2),index:idx.slice(0,j),list:tile.list};
}
