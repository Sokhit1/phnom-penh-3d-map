"""Places beside the road for lights and signs, from the files of 1_dump.mjs. Used by 5_lights.py, 7_signs.py and 8_trees.py."""
import numpy as np,shapely as sh
poly=lambda t:sh.polygons(t[:,[0,1,2,0],:2])
class Map:
    def __init__(m,W):
        tri=lambda n:np.fromfile(W+n,'f4').reshape(-1,3,3).astype(float)
        m.road,m.land=tri('road.f32'),tri('land.f32');m.roof=np.fromfile(W+'roofs.f32','f4').reshape(-1,3,2).astype(float)
        m.roads,m.lands,m.roofs=(sh.STRtree(poly(v)) for v in(m.road,m.land,m.roof))
class Around:
    """the map within some metres of a point"""
    def __init__(a,m,j,reach=90):
        box=lambda d:sh.box(*(np.array(j)-d),*(np.array(j)+d));near=m.road[np.sort(m.roads.query(box(reach)))];near=near[near[:,:,2].max(1)<1.5];a.asphalt=sh.union_all(sh.make_valid(poly(near)));sh.prepare(a.asphalt)
        a.map=m
        a.houses=sh.union_all(sh.make_valid(poly(m.roof[np.sort(m.roofs.query(box(reach+10)))])));a.full=sh.union_all([a.asphalt.buffer(.3),a.houses.buffer(.25)]);sh.prepare(a.full)
    def height(a,p):
        """the ground that is seen at p"""
        z=[]
        for t in a.map.land[a.map.lands.query(sh.Point(p),'intersects')]:
            u,v=np.linalg.lstsq(np.stack([t[1,:2]-t[0,:2],t[2,:2]-t[0,:2]],1),p-t[0,:2],rcond=None)[0];z.append(t[0,2]+u*(t[1,2]-t[0,2])+v*(t[2,2]-t[0,2]))
        return float(max(z,default=-9))
    def house(a,p):return a.houses.distance(sh.Point(p)) if not a.houses.is_empty else 99.
    def edge(a,p,r,far=14.):
        """metres from p to the road edge on the right"""
        d=np.arange(0,far,.1);on=sh.contains_xy(a.asphalt,*(p+r*d[:,None]).T);i=np.flatnonzero(~on);return d[i[0]] if on[0] and len(i) else None
    def free(a,p,r,t,e):
        """the nearest place that is not on asphalt or in a building, e metres to the right of p"""
        l=[(abs(o)+abs(u),q) for o in np.arange(0,3.1,.3) for u in np.arange(-4,4.1,.5) if not sh.contains_xy(a.full,*(q:=p+r*(e+o)+t*u))]
        return min(l,key=lambda v:v[0])[1] if l else None
