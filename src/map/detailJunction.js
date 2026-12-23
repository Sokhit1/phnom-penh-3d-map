// Offset intersection at 11.567422, 104.918853. All positions in local metres.
// Outward direction, right and left edges, centre lines, lanes entering / leaving.
const X=-377.3,Y=170.3;
const arms=[[-.14,.99015,-11,11.2,-.23,3,3],[.14,-.99015,-10.9,11.35,-.09,3,3],
  [.764,.645,-11.25,11.9,.82,2,2],[-.764,-.645,-12.6,11.35,-.38,3,3]];
export function detailJunction(tile){
  if(!tile.list.some(c=>c.key==='0,0,1,2'&&c.cls==='mark'))return tile;
  const old=new Uint16Array(tile.vert),extra=[],indices=[];
  // Clip existing paint at the four approach limits. Keep the underlying asphalt.
  for(const c of tile.list){
    if(c.cls!=='mark'||!['0,0,1,2','0,0,1,3'].includes(c.key))continue;
    const [ox,oy]=c.o,s=c.s[0],start=indices.length;
    const point=id=>[ox+old[id*4]*s-X,oy+old[id*4+1]*s-Y,old[id*4+2],id];
    for(let j=c.first;j<c.first+c.count;j+=3){
      const a=tile.index[j],b=tile.index[j+1],d=tile.index[j+2],color=old[4*a+3];
      if(color<12||color>16){indices.push(a,b,d);continue}
      let face=[point(a),point(b),point(d)];
      if(arms.some(([x,y])=>face.every(p=>p[0]*x+p[1]*y>34))){indices.push(a,b,d);continue}
      const keep=[];
      for(const [x,y] of arms){
        const inside=[],outside=[];
        let p=face.at(-1),h=p[0]*x+p[1]*y-34;
        for(const q of face){
          const k=q[0]*x+q[1]*y-34;
          if(h*k<0){
            const r=p.slice(0,3).map((v,l)=>v+h/(h-k)*(q[l]-v));
            inside.push(r);outside.push(r);
          }
          if(k>=0)outside.push(q);
          if(k<=0)inside.push(q);
          p=q;h=k;
        }
        if(outside.length>=3)keep.push(outside);
        if(inside.length<3)break;
        face=inside;
      }
      for(const f of keep){
        const ids=f.map(p=>{
          if(p[3]!=null)return p[3];
          p[3]=(old.length+extra.length)/4;
          extra.push(Math.round((p[0]+X-ox)/s),Math.round((p[1]+Y-oy)/s),Math.round(p[2]),color);
          return p[3];
        });
        for(let k=2;k<ids.length;k++)indices.push(ids[0],ids[k-1],ids[k]);
      }
    }
    c.first=tile.index.length+start;c.count=indices.length-start;c.far=[[c.first,c.count]];
  }
  let start=indices.length;
  function finish(tag){
    const first=tile.index.length+start,count=indices.length-start;
    tile.list.push({key:'0,0,detail',cls:'mark',tag,first,count,far:[[first,count]],x:0,
      o:[X-48,Y-48,.155],s:[1/512,1/1024],b:[X-40,Y-40,.14,X+40,Y+40,.17]});
    start=indices.length;
  }
  function polygon(points,color){
    const base=(old.length+extra.length)/4;
    for(const [x,y] of points)extra.push(Math.round((48+x)*512),Math.round((48+y)*512),0,color);
    for(let k=2;k<points.length;k++)indices.push(base,base+k-1,base+k);
  }
  function line([x,y],[u,v],width,color=12){
    const r=width/(2*Math.hypot(u-x,v-y)),a=(y-v)*r,b=(u-x)*r;
    polygon([[x-a,y-b],[u-a,v-b],[u+a,v+b],[x+a,y+b]],color);
  }
  for(const [x,y,lo,hi,m,incoming,outgoing] of arms){
    const P=(a,b)=>[a*x-b*y,a*y+b*x];
    const n=Math.floor(hi-lo-.2),start=(lo+hi-n+1)/2;
    for(let i=0;i<n;i++)line(P(23.4,start+i),P(27,start+i),.5);
    line(P(28.4,m+.3),P(28.4,hi),.38);
    for(const d of [-.15,.15])line(P(27.7,m+d),P(34,m+d),.14,13);
    for(let i=1;i<outgoing;i++){
      const side=m+(lo-m)*i/outgoing;
      for(const t of [28,31.5])line(P(t,side),P(t+1.5,side),.14);
    }
    const width=(hi-m)/incoming;
    for(let i=0;i<incoming;i++){
      const side=m+width*(i+.5);
      if(i)line(P(28.6,side-width/2),P(34,side-width/2),.14);
      line(P(33.6,side),P(30.5,side),.2);
      polygon([P(29.45,side),P(30.85,side-.48),P(30.85,side+.48)],12);
      if(i===0||i===incoming-1){
        const dir=i===0?-1:1;
        line(P(32.6,side),P(31.8,side+.58*dir),.18);
        polygon([P(31.8,side+1.27*dir),P(31.8-.4*dir,side+.42*dir),P(31.8+.4*dir,side+.42*dir)],12);
      }
    }
  }
  finish('after');
  // A single perimeter with both sets of diagonals clipped to its sides.
  const box=(a,b)=>[-4.4+14.4*a-3.3*b,-17.1+11.7*a+22.5*b];
  for(const d of [0,1]){
    line(box(d,0),box(d,1),.18,16);line(box(0,d),box(1,d),.18,16);
  }
  for(let k=-3;k<=3;k++){
    const low=Math.max(0,-k/4),high=Math.min(1,1-k/4);
    for(const f of [a=>a,a=>1-a])line(box(low,f(low+k/4)),box(high,f(high+k/4)),.115,16);
  }
  finish('yellow');
  const v=new Uint16Array(old.length+extra.length),idx=new Uint32Array(tile.index.length+indices.length);
  v.set(old);v.set(extra,old.length);idx.set(tile.index);idx.set(indices,tile.index.length);
  // Discard the superseded draw ranges before uploading this tile.
  const compact=new Uint32Array(idx.length);
  let cursor=0;
  for(const c of tile.list){
    for(const range of new Set(c.far)){
      const [offset,count]=range;
      compact.set(idx.subarray(offset,offset+count),cursor);
      range[0]=cursor;cursor+=count;
    }
    [c.first,c.count]=c.far[0];
  }
  return {vert:v.buffer,index:compact.slice(0,cursor),list:tile.list};
}
