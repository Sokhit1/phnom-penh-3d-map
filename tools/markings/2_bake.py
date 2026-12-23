"""Markings plan, step 1. Turns the edited plan into flat triangles, and repairs the ground where lanes were removed.
Usage: python 2_bake.py WORK   -> WORK/bake.json     (surf.pkl: old ground by colour, q2.pkl: asphalt that stays, rm.pkl: lanes removed)"""
import json,pickle,math,sys,numpy as np,shapely as sh
import os
H=os.path.dirname(os.path.abspath(__file__))+'/';W=sys.argv[1]+'/';d=json.load(open(W+'final.json'));S=pickle.load(open(H+'surf.pkl','rb'));NA=pickle.load(open(H+'q2.pkl','rb'))[0];R,_=pickle.load(open(H+'rm.pkl','rb'))
X0,Y0,X1,Y1=d['box'];BOX=sh.box(X0,Y0,X1,Y1);polys=lambda g:[p for p in sh.get_parts(g) if p.geom_type=='Polygon' and p.area>1e-3];flat=lambda g:sh.union_all(polys(g)) if polys(g) else sh.Polygon()
c1=lambda v:max(0,min(1,v))
def ramp(x,y): # same rule as pilot/2_plan.py
    s=lambda v:c1(1-v/36);q=max(s(X1-x),s(y-Y0),s(Y1-y)*c1((x-860)/40),s(x-X0)*c1((-1270-y)/40));return q*q*(3-2*q)*.43
def cells(g):
    a,b,c,e=g.bounds;out=[]
    for x in np.arange(X0+8*math.floor((a-X0)/8),c,8):
        for y in np.arange(Y0+8*math.floor((b-Y0)/8),e,8):
            k=sh.box(x,y,x+8,y+8)
            if k.intersects(g):out.append(k)
    return out
def flatz(g):
    a,b,c,e=g.bounds;return max(ramp(x,y) for x in(a,c,(a+c)/2) for y in(b,e,(b+e)/2))<=0
def tri(g,z):
    out=[]
    for p in polys(g):
        for q in ([p] if flatz(p) else [t for k in cells(p) for t in polys(p.intersection(k))]):
            for k in sh.get_parts(sh.constrained_delaunay_triangles(q)):
                e=list(k.exterior.coords)[:3]
                if k.area<1e-4:continue
                if not k.exterior.is_ccw:e=e[::-1]
                out.append([round(v,3) for a in e for v in(a[0],a[1],z+ramp(a[0],a[1]))])
    return out
def skirt(g,top,low):
    out=[];edge=Zc.boundary;sh.prepare(edge) # vertical sides, but not along the outer edge of the patch
    for p in polys(g):
        for r in [p.exterior,*p.interiors]:
            c=list(sh.segmentize(r,8).coords)
            for a,b in zip(c,c[1:]):
                if edge.distance(sh.Point((a[0]+b[0])/2,(a[1]+b[1])/2))<.02:continue
                A,B,C,D=[(q[0],q[1],z+ramp(*q)) for q,z in((a,top),(b,top),(b,low),(a,low))];out+=[[round(v,3) for q in t for v in q] for t in((A,B,C),(A,C,D))]
    return out
def straight(N,O,tol=1.):
    # where a lane was cut off, the new road edge runs straight between the points that lie on the old edge
    b=O.boundary;sh.prepare(b);out=[]
    def ring(r):
        c=np.array(r.coords)[:-1];on=sh.distance(b,sh.points(c))<.06
        if on.all() or not on.any():return c
        # a short touch of the old edge (under 6 m) does not count: it would leave a step
        k=int(np.argmax(~on));c=np.roll(c,-k,0);on=np.roll(on,-k);i=0
        while i<len(c):
            j=i
            while j<len(c) and on[j]:j+=1
            if j>i and np.hypot(*np.diff(c[i:j],axis=0).T).sum()<6:on[i:j]=False
            i=j+1
        if not on.any():return c
        k=int(np.argmax(on));c=np.roll(c,-k,0);on=np.roll(on,-k);new=[c[0]];i=1;c=np.vstack([c,c[:1]]);on=np.append(on,True)
        while i<len(c):
            j=i
            while not on[j]:j+=1
            if j>i:new+=list(sh.get_coordinates(sh.LineString(c[i-1:j+1]).simplify(tol))[1:])
            else:new.append(c[i])
            i=j+1
        return np.array(new[:-1])
    for p in polys(N):
        g=sh.Polygon(ring(p.exterior)).buffer(0)
        for h in p.interiors:
            q=ring(h)
            if len(q)>2:g=g.difference(sh.Polygon(q).buffer(0))
        out.append(g)
    return flat(sh.union_all(out))
# --- ground: only inside Z, a strip round every removed lane
A=S[354];foot=S[356];kerb=S[355];land=S[359];lawn=S[358];plaza=S[357]
R=flat(R.intersection(A.buffer(.05)).buffer(.3));Rn=flat(R.difference(NA.buffer(.02)));Z=flat(R.buffer(5.5)).intersection(BOX)
# the road also lies under its old kerb: the visible road ends at the kerb
A=flat(A.difference(kerb.union(foot).buffer(.01)));NA=flat(NA.intersection(A.buffer(.02)));
# the cut also shaved thin strips off the streets that stay: give those back, only whole lanes go
cut=A.difference(NA);NA=flat(NA.union(cut.difference(cut.buffer(-.9).buffer(.95)).buffer(.02)).buffer(-1).buffer(1,join_style='mitre').intersection(A.buffer(.02)));NA=straight(NA,A);street=NA.buffer(2.9)
walk=flat(foot.union(kerb).intersection(Z).difference(R.buffer(4.2)).union(foot.union(kerb).intersection(Z).intersection(street)).union(NA.buffer(2.6).intersection(Z).intersection(R.buffer(5.5))).difference(NA))
walk=flat(walk.buffer(-.3).buffer(.3,join_style='mitre').difference(NA))
nk=flat(NA.buffer(.2).intersection(walk.buffer(.05)).difference(NA).intersection(Z));nf=flat(walk.difference(nk))
green=flat(lawn.intersection(Z).difference(NA).difference(walk));rest=flat(Z.difference(NA.buffer(-.05)).difference(walk.buffer(-.3)).difference(green.buffer(-.2)).difference(plaza).difference(S[0]))
Zc=flat(Z.difference(plaza).difference(S[0]))
surf={354:tri(NA.buffer(.25).intersection(NA.union(walk)).intersection(Zc),.12),355:tri(nk.intersection(Zc),.28)+skirt(nk.intersection(Zc),.28,.1),356:tri(nf.intersection(Zc),.27)+skirt(flat(walk.intersection(Zc)),.27,.05),358:tri(green.intersection(Zc),.2),359:tri(rest.intersection(Zc),.16)}
print({k:len(v) for k,v in surf.items()},'patch m2',round(Zc.area),'removed asphalt',round(Rn.area),'road',round(NA.area))
# --- markings
COL={'#fffdf3':12,'#ffbd38':13,'#ffce19':16};marks=[]
for o,P in zip(d['objs'],d['polys']):
    parts={}
    for c,p in P:parts.setdefault(COL[c],[]).append(sh.Polygon(p).buffer(0))
    for c,g in parts.items():
        for t in tri(sh.union_all(g).simplify(.004).intersection(BOX),.17 if o['k']!='box' else .165):marks.append(['yellow' if o['k']=='box' else '',c,t])
print('mark triangles',len(marks))
# --- old ground triangles: which go, and what is left of those on the edge of the patch
G=json.load(open(W+'ground.json'));a=np.array(G,float);T=sh.polygons(a[:,[3,4,6,7,9,10]].reshape(-1,3,2));sh.prepare(Zc);hit=np.nonzero((a[:,2]!=0)&(a[:,2]!=357)&sh.intersects(Zc,T))[0];drop={};keep={}
Zi=Zc.buffer(-.01);sh.prepare(Zi);xy=a[:,[3,4,6,7,9,10]].reshape(-1,3,2);inz=sh.contains(Zi,sh.points((xy.min(1)+xy.max(1))/2));whole=sh.covers(Zc,T);loc=sh.STRtree(sh.get_parts(Zc));ZP=sh.get_parts(Zc)
for n in hit:
    k,i,c,*v=G[n];p=np.array(v).reshape(3,3);t=T[n]
    if t.area<1e-3: # a kerb side: it goes when its middle is in the patch
        if inz[n]:drop.setdefault(k,[]).append(i)
        continue
    if whole[n]:drop.setdefault(k,[]).append(i);continue
    zz=sh.union_all([sh.clip_by_rect(ZP[m],*t.buffer(.1).bounds) for m in loc.query(t)])
    if t.intersection(zz).area<1e-4:continue
    drop.setdefault(k,[]).append(i);M=np.linalg.pinv(np.c_[p[:,:2]-p[0,:2],np.ones(3)])@p[:,2]
    for q in polys(t.difference(zz)):
        for e in sh.get_parts(sh.constrained_delaunay_triangles(q)):
            if e.area<1e-3:continue
            r=list(e.exterior.coords)[:3];r=r if e.exterior.is_ccw else r[::-1];keep.setdefault(k,[]).append([c,[round(float(w),3) for x,y in r for w in(x,y,M@[x-p[0,0],y-p[0,1],1])]])
print('old ground triangles cut',sum(map(len,drop.values())),'edge pieces',sum(map(len,keep.values())))
json.dump({'box':d['box'],'surf':surf,'drop':list(drop.items()),'keep':list(keep.items()),'marks':marks,'gone':[[list(map(list,r.coords)) for r in [p.exterior,*p.interiors]] for p in polys(Rn)]},open(W+'bake.json','w'))
pickle.dump((Zc,NA,nk,nf,green,rest),open(W+'patch.pkl','wb'))
