// Draws the road markings again for the streets planned in tools/markings/streets.mjs.
// Steps 1 and 4 of tools/roads use it, after the repair steps of decode.js.
import {regions,trimDrives} from '../../src/map/drives.js';
import {areas} from './handData.js';
const STEP=1/160,PAINT=39;
export function redraw(tile){
  // Tile name from its own paint, as in cleanup.js.
  const cell=tile.list.find(c=>c.cls==='mark'&&!c.plan)?.key.split(',').slice(0,2).join(',');
  const area=cell&&areas[cell];
  if(!area)return tile;
  tile=trimDrives(tile,regions(area.wipe),{road:false,paint:true});
  const old=new Uint16Array(tile.vert),v=[],idx=[],[ox,oy,z]=area.origin,at=old.length/4;
  let X0=1e9,Y0=1e9,X1=0,Y1=0;
  for(const [color,...p] of [...area.fill.map(f=>[2,...f]),...area.shapes]){
    const n=at+v.length/4;
    for(let i=0;i<p.length;i+=2){
      v.push(p[i],p[i+1],color===2?0:PAINT,color); // paint lies 4 cm above the asphalt
      X0=Math.min(X0,p[i]);X1=Math.max(X1,p[i]);Y0=Math.min(Y0,p[i+1]);Y1=Math.max(Y1,p[i+1]);
    }
    for(let k=2;k<p.length/2;k++)idx.push(n,n+k-1,n+k);
  }
  // Keep only the ranges that are still drawn.
  const live=[...new Set(tile.list.flatMap(c=>c.far))];
  const index=new Uint32Array(live.reduce((n,r)=>n+r[1],idx.length));
  let i=0;
  for(const r of live){index.set(tile.index.subarray(r[0],r[0]+r[1]),i);r[0]=i;i+=r[1]}
  for(const c of tile.list)[c.first,c.count]=c.far[0];
  index.set(idx,i);
  tile.list.push({cls:'mark',tag:'',key:cell+',redraw',plan:1,x:0,o:[ox,oy,z],s:[STEP,1/1024],
    b:[ox+X0*STEP,oy+Y0*STEP,z,ox+X1*STEP,oy+Y1*STEP,z+.05],first:i,count:idx.length,far:[[i,idx.length]]});
  const vert=new Uint16Array(old.length+v.length);vert.set(old);vert.set(v,old.length);
  return {vert:vert.buffer,index,list:tile.list};
}
