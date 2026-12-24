"""Main road markings, step 3b: cuts the outer corner of every sharp bend out of the asphalt.
Usage, from tools/: python3 roads/3_bends.py WORK     after "3_plan.py WORK all"; writes WORK/bends.json for step 4.
Every touched piece of asphalt is joined, cut and split into triangles again as one shape. Cutting triangle by
triangle leaves corners in the middle of a neighbour's edge, and the ground shows there as hairline gaps."""
import sys,json,glob
import numpy as np,shapely as sh
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
W=sys.argv[1]+'/'
cell=np.fromfile(W+'road.i32','i4').reshape(-1,3);road=np.fromfile(W+'road.f32','f4').reshape(-1,3,3)[:len(cell)].astype(float)
cuts=np.array([q for f in sorted(glob.glob(W+'cut-*.json')) for q in json.load(open(f))],float).reshape(-1,4,2)
tri=sh.polygons(road[:,[0,1,2,0],:2]);cut=sh.polygons(cuts[:,[0,1,2,3,0]]);tree=sh.STRtree(cut)
a,b=tree.query(tri,'intersects');ok=sh.is_valid(tri[a])&(sh.area(tri[a])>1e-4);a,b=a[ok],b[ok]
hit=sh.area(sh.intersection(tri[a],cut[b]))>1e-4;a,b=a[hit],b[hit];ids=np.unique(a)
flat=np.ptp(road[ids,:,2],1)<.02;level=np.where(flat,np.round(road[ids,:,2].mean(1)*50),-1)
_,kind=np.unique(np.c_[cell[ids],level],axis=0,return_inverse=True);kind=kind.ravel()
p,q=sh.STRtree(tri[ids]).query(tri[ids],'intersects');same=kind[p]==kind[q]
_,part=connected_components(coo_matrix((np.ones(same.sum()),(p[same],q[same])),(len(ids),)*2),False)
at=dict(zip(ids.tolist(),part));mine={}
for i,j in zip(a.tolist(),b.tolist()):mine.setdefault(at[i],set()).add(j)
every=sh.STRtree(tri);seams=0
order=np.argsort(part,kind='stable');out=[];lost=0.;want=0.;made=0
for g in np.split(ids[order],np.flatnonzero(np.diff(part[order]))+1):
    T=road[g];old=sh.union_all(tri[g]);c=sh.union_all(cut[list(mine[at[int(g[0])]])]);left=sh.set_precision(sh.difference(old,c),1/32) # the map stores corners in steps of 1/32 m
    faces=[t for t in sh.get_parts(sh.constrained_delaunay_triangles(left)) if t.area>0]
    V=T.reshape(-1,3);k=cKDTree(V[:,:2]);new=[]
    n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);tg=sh.STRtree(tri[g])
    def lift(x,y):
        d,i=k.query((x,y))
        if d<.002:return V[i].tolist()
        i=tg.nearest(sh.Point(x,y));return [x,y,float(np.clip(T[i,0,2]-(n[i,0]*(x-T[i,0,0])+n[i,1]*(y-T[i,0,1]))/n[i,2],T[i,:,2].min(),T[i,:,2].max()))]
    for t in faces:
        r=[lift(x,y) for x,y in sh.get_coordinates(t)[:3]]
        s=(r[1][0]-r[0][0])*(r[2][1]-r[0][1])-(r[1][1]-r[0][1])*(r[2][0]-r[0][0])
        if s==0:continue
        new.append([[round(v,5) for v in w] for w in (r if s>0 else r[::-1])])
    # a narrow strip just under each joint with the next piece of asphalt, so rounding of the corners cannot show the ground
    strips=[]
    for ring in sh.get_rings(sh.get_parts(left)):
        xy=sh.get_coordinates(ring);d=np.diff(xy,axis=0);l=np.hypot(*d.T);keep=l>.02;p0,p1,u=xy[:-1][keep],xy[1:][keep],d[keep]/l[keep,None];m=np.c_[-u[:,1],u[:,0]];mid=(p0+p1)/2
        got=[np.isin(np.arange(len(mid)),every.query(sh.points(mid+w*.05*m),'intersects')[0]) for w in (1,-1)]
        inside=[sh.contains_xy(left,*(mid+w*.05*m).T) for w in (1,-1)]
        for i in np.flatnonzero(got[0]&got[1]&~(inside[0]&inside[1])):
            if any(sh.intersects_xy(cut[j],*(mid[i]+w*.05*m[i])) for j in mine[at[int(g[0])]] for w in (1,-1)):continue
            e=.12*m[i];strips.append(sh.Polygon([p0[i]-e,p1[i]-e,p1[i]+e,p0[i]+e]));seams+=1
    if strips:
        strip=sh.union_all(strips);strip=sh.intersection(strip,sh.difference(sh.union_all(tri[every.query(strip,'intersects')]).buffer(.01),c)) # never past the road edge
        for t in sh.get_parts(sh.constrained_delaunay_triangles(sh.set_precision(strip,1/32))):
            r=[lift(x,y) for x,y in sh.get_coordinates(t)[:3]];s=(r[1][0]-r[0][0])*(r[2][1]-r[0][1])-(r[1][1]-r[0][1])*(r[2][0]-r[0][0])
            if s:new.append([[round(v[0],5),round(v[1],5),round(v[2]-.006,5)] for v in (r if s>0 else r[::-1])])
    want+=left.area;made+=sum(t.area for t in faces);lost+=old.area-left.area
    out.append([g.tolist(),new])
json.dump(out,open(W+'bends.json','w'))
print('cuts',len(cuts),'asphalt triangles',len(ids),'to',sum(len(n) for _,n in out),'in',len(out),'shapes; joints',seams,'cut m2',round(lost),'left m2',round(want),round(made))
