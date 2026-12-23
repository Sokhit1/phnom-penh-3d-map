// Shared by the packer, the checker and the browser worker format: buildings are stored as roof outlines.
// Every version 4 wall is a vertical quad from the ground to a roof edge, so walls are rebuilt from the roof
// outline. The few walls that do not follow that rule are listed one by one, and any other triangle is kept as it is.
export function splitTile(a){ // a: Int16Array x,y,z,kind per vertex, 3 vertices per triangle
 const roofs=[],walls=new Map(),odd=[];
 for(let t=0;t<a.length;t+=12){const z0=a[t+2],z1=a[t+6],z2=a[t+10];
  if(z0===z1&&z1===z2){roofs.push(t);continue}
  const zt=Math.max(z0,z1,z2);let p=null,q=null;for(let k=0;k<12;k+=4){const s=a[t+k]+','+a[t+k+1];if(p===null)p=s;else if(s!==p&&q===null)q=s;else if(s!==p&&s!==q)p=NaN}
  if(p!==p||Math.min(z0,z1,z2)!==0){odd.push(...a.subarray(t,t+12));continue}
  if(q===null)continue;const e=p<q?p+'|'+q:q+'|'+p;walls.set(e+'|'+zt+'|'+a[t+3],[p,q,zt,a[t+3]])}
 return {roofs,walls,odd}}
export function components(a,roofs){ // roofs that share an edge at one height and colour form one building
 const edge=new Map(),par=roofs.map((_,i)=>i),find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
 const seen=new Set(),keep=[];
 roofs.forEach((t,i)=>{const z=a[t+2],k=a[t+3],P=[0,4,8].map(o=>a[t+o]+','+a[t+o+1]),id=[...P].sort().join('|')+'|'+z+'|'+k;if(seen.has(id))return;seen.add(id);keep.push(i);
  for(let e=0;e<3;e++){const p=P[e],q=P[(e+1)%3],s=(p<q?p+'|'+q:q+'|'+p)+'|'+z+'|'+k;if(edge.has(s))par[find(i)]=find(edge.get(s));else edge.set(s,i)}});
 const g=new Map();for(const i of keep){const r=find(i);if(!g.has(r))g.set(r,[]);g.get(r).push(roofs[i])}
 return [...g.values()]}
