# Main road markings, step 3 (zebras): closes holes in zebras where the road has asphalt, and parts zebras that touch at a corner.
# Usage, from tools/: python3 roads/3_zebras.py WORK     Run it after 3_plan.py and before 4_bake.mjs, which reads every new-*.json and gone-*.u8.
# Sizes: style.json, under zebras. A zebra keeps its place, direction and length. A hole at a raised island stays, because no asphalt is there.
import json,os,sys,numpy as np,shapely as sh
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
W=sys.argv[1]+'/';Z=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'style.json')))['zebras']
paint=np.fromfile(W+'paint.f32','f4').reshape(-1,3,3).astype(float);info=np.fromfile(W+'paint.i32','i4').reshape(-1,6);tags=[t or '' for t in json.load(open(W+'names.json'))['tags']]
road=np.fromfile(W+'road.f32','f4').reshape(-1,3,3)[:,:,:2].astype(float);RT=sh.STRtree(sh.polygons(road));asphalt=lambda q:len(RT.query(sh.Point(q),'intersects'))>0
groups=lambda n,a,b:connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(n,n)),False)[1]

# ---- bars: triangles that share corners and make a filled rectangle
hidden=np.array([t.startswith('before') or t.endswith('+old') for t in tags])[info[:,3]];I=np.where(np.isin(info[:,2],(12,14)))[0];P=paint[I];n=len(I)
k=np.c_[np.repeat(info[I,0]*4096+info[I,1],3),np.round(P.reshape(-1,3)[:,:2]*50).astype(np.int64)];v=np.unique(k,axis=0,return_inverse=True)[1].ravel();c=groups(n+v.max()+1,np.repeat(np.arange(n),3),n+v)[:n]
o=np.argsort(c,kind='stable');mid=[];way=[];size=[];top=[];tri=[];old=[]
for g in np.split(o,np.flatnonzero(np.diff(c[o]))+1):
    q=P[g][:,:,:2].reshape(-1,2);span=np.ptp(q,0).max()
    if not 1.4<span<8:continue
    box=sh.minimum_rotated_rectangle(sh.MultiPoint(q))
    if box.geom_type!='Polygon':continue
    w=np.array(box.exterior.coords);e=w[1:3]-w[:2];l=np.hypot(*e.T);j=int(l[1]>l[0])
    if 1.6<l[j]<7.5 and .3<l[1-j]<.95 and sh.union_all(sh.polygons(P[g][:,:,:2])).area>.85*box.area:mid.append(w[:4].mean(0));way.append(e[j]/l[j]);size.append((l[j],l[1-j]));top.append(P[g][:,:,2].max());tri.append(I[g]);old.append(hidden[I[g[0]]])
mid,way,size,top,old=map(np.array,(mid,way,size,top,old))

# ---- zebras: bars side by side
seen=np.where(~old)[0];T=cKDTree(mid[seen]);p=seen[T.query_pairs(1.5,output_type='ndarray')];d=mid[p[:,1]]-mid[p[:,0]];a=way[p[:,0]]
al=(d*a).sum(1);ac=abs(d[:,1]*a[:,0]-d[:,0]*a[:,1]);p=p[(abs((a*way[p[:,1]]).sum(1))>.98)&(abs(al)<.6)&(ac>.55)&(ac<1.3)]
r=groups(len(mid),p[:,0],p[:,1]);rows=[g for g in np.split(np.argsort(r,kind='stable'),np.flatnonzero(np.diff(np.sort(r)))+1) if len(g)>=3 and not old[g[0]]]
def order(g):a=way[g[0]];nrm=np.array([-a[1],a[0]]);return g[np.argsort(mid[g]@nrm)]
rows=[order(g) for g in rows];end=np.array([mid[g[i]] for g in rows for i in(0,-1)]);print('bars',len(mid),'zebras',len(rows))
join=[]
for i,j in cKDTree(end).query_pairs(Z['hole']):
    x,y=rows[i//2],rows[j//2]
    if i//2==j//2:continue
    a=way[x[0]];d=end[j]-end[i];D=np.hypot(*d)
    if abs(a@way[y[0]])>.98 and abs(d@a)<.4 and D>1.6 and all(asphalt(end[i]+d*f) for f in np.linspace(.2,.8,7)):join.append((i//2,j//2));print('hole',(end[i]+d/2).round(1),'of',D.round(2),'m closed')
g=groups(len(rows),np.array([q[0] for q in join],int),np.array([q[1] for q in join],int));gone=np.zeros(len(paint),np.uint8);bars=[] # a zebra: its bars as [middle, way, length, width, height, colour, old bar or -1]
for k in range(g.max()+1):
    m=np.where(g==k)[0];b=order(np.concatenate([rows[i] for i in m]))
    if len(m)==1:bars.append([[mid[i],way[i],*size[i],top[i],i] for i in b]);continue
    a=way[b]*np.sign(way[b]@way[b[0]])[:,None];a=a.mean(0)/np.hypot(*a.mean(0));nrm=np.array([-a[1],a[0]]);s=mid[b]@nrm;pitch=Z['bar']+Z['gap'];count=int((s.max()-s.min()+.05)//pitch)+1;out=(s.max()+s.min())/2+(np.arange(count)-(count-1)/2)*pitch
    bars.append([[nrm*q+a*np.median(mid[b]@a),a,float(np.median(size[b,0])),Z['bar'],float(np.median(top[b])),-1] for q in out])
    for i in b:gone[tri[i]]=1
    for i in np.where(old)[0]: # the hidden older version of the same zebra
        if np.hypot(*(mid[b]-mid[i]).T).min()<3:gone[tri[i]]=1

# ---- two zebras that meet at a corner: the last bar of the longer one goes until there is room between them
def shape(b):m,a,l,w=b[:4];nrm=np.array([-a[1],a[0]]);return sh.Polygon([m+a*i*l/2+nrm*j*w/2 for i,j in((-1,-1),(1,-1),(1,1),(-1,1))])
end=[(k,e) for k,b in enumerate(bars) for e in(0,-1)];taken=0
for i,j in sorted(cKDTree(np.array([bars[k][e][0] for k,e in end])).query_pairs(6)):
    (x,e),(y,f)=end[i],end[j]
    if x==y or abs(bars[x][e][1]@bars[y][f][1])>.9:continue
    for _ in range(2):
        if shape(bars[x][e]).distance(shape(bars[y][f]))>=Z['corner']:break
        q,s=(x,e) if len(bars[x])>=len(bars[y]) else (y,f)
        if len(bars[q])<=Z['least']:break
        b=bars[q].pop(s);taken+=1
        if b[5]>=0:gone[tri[b[5]]]=1
res=[[12,[[round(float(u),3),round(float(w),3),round(b[4],3)] for u,w in shape(b).exterior.coords[:4]]] for z in bars for b in z if b[5]<0]
gone.tofile(W+'gone-zebras.u8');json.dump(res,open(W+'new-zebras.json','w'));print('corner bars taken away',taken,'old triangles gone',int(gone.sum()),'new bars',len(res))
