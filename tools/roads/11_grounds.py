"""Building grounds, step 11: makes one full surface of the plots.
Usage, from tools/: python3 roads/11_grounds.py WORK X,Y X,Y X,Y ...     after "grounds.mjs dump"; the points are the outline of the area to change.
The asphalt of the service roads into plots was removed earlier, but their footpath edges stayed and still looked like narrow roads.
This step takes away every footpath that does not belong to a street with asphalt, and closes the gap in the street's own footpath where the service road began.
Streets with asphalt wider than 4.4 m stay. Narrower asphalt inside the area is removed too, with its paint, so check the area for narrow public lanes first. Sizes of the footpath are the ones of the map: 2.0 wide, kerb 0.2 wide."""
import sys,json,collections
import numpy as np,shapely as sh
W=sys.argv[1]+'/';AREA=sh.Polygon([tuple(map(float,a.split(','))) for a in sys.argv[2:]]);KERB,WIDE,LIP=.2,2.,.3;PAVING=10
T=np.fromfile(W+'ground.f32','f4').reshape(-1,3,3).astype(float);I=np.fromfile(W+'ground.i32','i4').reshape(-1,2);files=json.load(open(W+'ground.json'))
b=AREA.buffer(40).bounds;near=np.flatnonzero((T[:,:,0].max(1)>b[0])&(T[:,:,0].min(1)<b[2])&(T[:,:,1].max(1)>b[1])&(T[:,:,1].min(1)<b[3]))
full=np.array([files[k][0]=='g' for k in I[:,0]]);poly=lambda t:sh.make_valid(sh.polygons(t[:,[0,1,2,0],:2]))
asphalt=sh.union_all(poly(T[near][full[near]&(I[near,1]!=PAVING)])).buffer(.02).buffer(-.02)
# streets: what is left of the asphalt without the thin and small leftovers of removed roads
r=2.2;street=asphalt.buffer(-r).buffer(r*1.02).intersection(asphalt);street=sh.union_all([p for p in sh.get_parts(street) if p.area>150])
# the street edge still bends into the plot where a road began: fill these small notches of the plot, but not a real street
plot=AREA.difference(street);close=lambda r:sh.get_parts(plot.buffer(r,quad_segs=32).buffer(-r,quad_segs=32).difference(plot).intersection(AREA).buffer(-.02).buffer(.03))
strips=sh.union_all(poly(T[near][full[near]&(I[near,1]==PAVING)&(T[near][:,:,2].min(1)>.2)])).difference(street.buffer(WIDE+1)).intersection(AREA) # edges of removed roads
notch=[p for r in (9,40) for p in close(r) if .2<p.area<70 and p.distance(strips)<4]
notch+=[p.buffer(.03) for p in sh.get_parts(street.difference(street.buffer(-3).buffer(3.02,quad_segs=16)).intersection(AREA)) if p.area>.1 and p.distance(strips)<5]
street=sh.union_all([p for p in sh.get_parts(street.difference(sh.union_all(notch)) if notch else street) if p.area>150]);sh.prepare(street)
def straight(street,c,R):
    """the street with a straight edge through the circle around c, and what is cut off"""
    out=[]
    for p in sh.get_parts(street):
        if p.distance(c)>R or p.is_empty:continue
        ring=[]
        for r in [p.exterior,*p.interiors]:
            q=sh.get_coordinates(sh.segmentize(r,.4))[:-1];k=sh.distance(sh.points(q),c)>R
            if not k.all() and k.sum()>3:ring.append(sh.make_valid(sh.Polygon(q)).symmetric_difference(sh.make_valid(sh.Polygon(q[k]))))
        for g in ring:out+=[x for x in sh.get_parts(g.intersection(p).buffer(.01)) if x.geom_type=='Polygon']
    return out
def gaps(street):return [g for g in sh.get_parts(street.buffer(WIDE).difference(street).intersection(AREA).difference(paving.buffer(.05)).buffer(-.12).buffer(.12)) if g.area>.6 and g.distance(strips)<6]
paving=sh.union_all(poly(T[near][full[near]&(I[near,1]==PAVING)&(T[near][:,:,2].min(1)>.2)]))
for g in gaps(street):
    c=g.centroid;x0,y0,x1,y1=g.bounds
    for q in straight(street,c,np.hypot(x1-x0,y1-y0)/2+2.5):
        if .02<q.area<16 and street.difference(q.buffer(.02)).buffer(-1).geom_type==street.buffer(-1).geom_type:street=street.difference(q.buffer(.02));notch.append(q)
street=sh.union_all([p for p in sh.get_parts(street) if p.area>150]);sh.prepare(street)
lost=paving.difference(street.buffer(WIDE+.15)).intersection(AREA)
lost=sh.union_all([p for p in sh.get_parts(lost.buffer(-.05).buffer(.05)) if p.area>.5])
# gaps: places at the street edge with leftovers of a removed road on both sides or with no footpath
ring=street.buffer(WIDE).difference(street).intersection(AREA);gap=ring.difference(paving.buffer(.05)).buffer(-.12).buffer(.12);mouths=[]
for g in sh.get_parts(gap):
    if g.area>.6 and (g.distance(lost)<6 or any(g.distance(n)<1 for n in notch)):mouths.append(g.buffer(1.1,join_style='mitre'))
mouth=sh.union_all(mouths) if mouths else sh.Polygon();mouth=mouth.intersection(AREA)
gone=sh.union_all([AREA.difference(street.buffer(WIDE+.15)),mouth.intersection(sh.union_all([street.buffer(WIDE+.3).difference(street)]))]);sh.prepare(gone);spare=AREA.difference(street.buffer(.01));sh.prepare(spare)
G=1/64;snap=lambda g:sh.set_precision(g,G)
def faces(g):return [sh.get_coordinates(t)[:3] for t in sh.get_parts(sh.constrained_delaunay_triangles(snap(g))) if t.area>1e-5]
def cut(t,zone):
    """the parts of the triangle t outside the zone, or None when nothing changes"""
    p=t[:,:2];n=np.cross(t[1]-t[0],t[2]-t[0]);s=sh.Polygon(p)
    if abs(n[2])>1e-4*max(1e-9,np.abs(n).max()) and s.area>1e-5:
        if not zone.intersects(s):return None
        left=s.difference(zone)
        if left.area>s.area-1e-4:return None
        out=[]
        for q in faces(left):
            z=t[0,2]-(n[0]*(q[:,0]-p[0,0])+n[1]*(q[:,1]-p[0,1]))/n[2];o=np.c_[q,np.clip(z,t[:,2].min(),t[:,2].max())]
            if ((o[1,0]-o[0,0])*(o[2,1]-o[0,1])-(o[1,1]-o[0,1])*(o[2,0]-o[0,0])>0)!=(n[2]>0):o=o[::-1]
            out.append(o)
        return out
    i,j=max(((0,1),(1,2),(2,0)),key=lambda e:np.hypot(*(p[e[0]]-p[e[1]])));L=np.hypot(*(p[j]-p[i])) # a wall: cut along its length
    if L<1e-6:return [] if zone.contains(sh.Point(p[0])) else None
    line=sh.LineString([p[i],p[j]])
    if not zone.intersects(line):return None
    left=line.difference(zone)
    if left.length>L-1e-3:return None
    d=(p[j]-p[i])/L;w=np.c_[(p-p[i])@d,t[:,2]];wall=sh.Polygon(w);out=[]
    if wall.area<1e-7:return []
    for s in sh.get_parts(left):
        if s.length<.01:continue
        u=(sh.get_coordinates(s)-p[i])@d;q=wall.intersection(sh.box(u.min(),-9,u.max(),9))
        for f in sh.get_parts(sh.constrained_delaunay_triangles(q)):
            c=sh.get_coordinates(f)[:3];o=np.c_[p[i]+c[:,:1]*d,c[:,1]]
            if np.dot(np.cross(o[1]-o[0],o[2]-o[0]),n)<0:o=o[::-1]
            out.append(o)
    return out
swap=[];count=collections.Counter()
for i in near:
    paint=11<I[i,1]<17;c=cut(T[i],gone if I[i,1]==PAVING else spare)
    if c is not None:swap.append([int(i),[np.round(q,4).tolist() for q in c]]);count['paint' if paint else 'paving' if I[i,1]==PAVING else 'asphalt']+=1
# new footpath in the gaps, with the same shape as the old one
new={'g':[],'o':[]};flat=lambda g,z:[np.c_[q if (q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[1,1]-q[0,1])*(q[2,0]-q[0,0])>0 else q[::-1],[z]*3] for q in faces(g)] if g.area>1e-3 else []
def wall(d,z0,z1,side):
    """upright face along the line at the distance d from the street"""
    out=[]
    for l in sh.get_parts(sh.line_merge(street.buffer(d).boundary.intersection(mouth)) if d else sh.line_merge(street.boundary.intersection(mouth))):
        c=sh.get_coordinates(l)
        for p,q in zip(c,c[1:]):
            if np.hypot(*(q-p))<.01:continue
            m=(p+q)/2;u=(q-p)/np.hypot(*(q-p));n=np.array([-u[1],u[0]])*.03;out_=street.distance(sh.Point(m+n))>street.distance(sh.Point(m-n));p_,q_=(p,q) if out_==(side<0) else (q,p) # faces the street (side -1) or the plot (1)
            a,b,e,f=[*p_,z0],[*q_,z0],[*q_,z1],[*p_,z1];out+=[np.array([a,b,e]),np.array([a,e,f])]
    return out
band=lambda a,b:(street.buffer(b).difference(street.buffer(a) if a else street)).intersection(mouth)
if not mouth.is_empty:
    top=flat(band(KERB,WIDE),.265)+flat(band(0,KERB),.3);lip=flat(street.difference(street.buffer(-LIP)).intersection(mouth.buffer(LIP+.2)).intersection(street).intersection(mouth.buffer(LIP)),.128)
    new['g']=top+lip+wall(0,.1,.3,-1)+wall(KERB,.265,.3,1)+wall(WIDE,-.1,.265,1);new['o']=top
add=collections.defaultdict(list)
for s in 'go':
    ids=[i for i in near if files[I[i,0]][0]==s];home=collections.Counter(I[ids,0].tolist()).most_common(1)[0][0]
    for q in new[s]:add[home].append([PAVING,np.round(q,4).tolist()])
json.dump(dict(swap=swap,add=add),open(W+'grounds.json','w'))
print('footpath edges removed m2',round(lost.area),'gaps closed',len(mouths),'changed triangles',dict(count),'new',{s:len(l) for s,l in new.items()},'small notches filled',len(notch),'narrow asphalt removed m2',round(asphalt.intersection(spare).area))
