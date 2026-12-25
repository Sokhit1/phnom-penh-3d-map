"""Places beside the road for lights and signs, from the files of 1_dump.mjs. Used by 5_lights.py and 7_signs.py."""
import json
import numpy as np,shapely as sh
poly=lambda t:sh.polygons(t[:,[0,1,2,0],:2])
class Map:
    def __init__(m,W):
        tri=lambda n:np.fromfile(W+n,'f4').reshape(-1,3,3).astype(float)
        m.road,m.slab=tri('road.f32'),tri('slab.f32');m.roof=np.array(json.load(open(W+'roofs.json')),float).reshape(-1,3,2)
        m.roads,m.slabs,m.roofs=(sh.STRtree(poly(v)) for v in(m.road,m.slab,m.roof))
class Around:
    """the map within some metres of a point"""
    def __init__(a,m,j,reach=90):
        box=lambda d:sh.box(*(np.array(j)-d),*(np.array(j)+d));near=m.road[np.sort(m.roads.query(box(reach)))];near=near[near[:,:,2].max(1)<1.5];a.asphalt=sh.union_all(sh.make_valid(poly(near)));sh.prepare(a.asphalt)
        a.sl=m.slab[np.sort(m.slabs.query(box(reach)))];a.st=sh.STRtree(poly(a.sl));a.z0=float(np.median(near[:,:,2])) if len(near) else .12
        a.full=sh.union_all([a.asphalt.buffer(.3),sh.union_all(sh.make_valid(poly(m.roof[np.sort(m.roofs.query(box(reach+10)))]))).buffer(.25)]);sh.prepare(a.full)
    def height(a,p):
        i=a.st.query(sh.Point(p),'intersects');return float(a.sl[i][:,:,2].max()) if len(i) else a.z0
    def edge(a,p,r,far=14.):
        """metres from p to the road edge on the right"""
        d=np.arange(0,far,.1);on=sh.contains_xy(a.asphalt,*(p+r*d[:,None]).T);i=np.flatnonzero(~on);return d[i[0]] if on[0] and len(i) else None
    def free(a,p,r,t,e):
        """the nearest place that is not on asphalt or in a building, e metres to the right of p"""
        l=[(abs(o)+abs(u),q) for o in np.arange(0,3.1,.3) for u in np.arange(-4,4.1,.5) if not sh.contains_xy(a.full,*(q:=p+r*(e+o)+t*u))]
        return min(l,key=lambda v:v[0])[1] if l else None
