"""Pilot step 2. Repairs the road surface of the pilot area and works out where trees and street objects can stand.

Usage: python pilot/2_plan.py WORK      (needs shapely 2.1 and numpy)
Reads WORK/shapes.json (step 1) and WORK/map.osm (OpenStreetMap, ODbL). Writes WORK/plan.json.
Road centre lines, junctions and markings are not moved. Filled footpath gaps, lamps and most trees are estimates.
"""
import json,sys,math,random,collections,xml.etree.ElementTree as ET
import numpy as np,shapely as sh
from shapely.geometry import Polygon,Point,box,LineString,MultiPoint
from shapely.strtree import STRtree
W=sys.argv[1];D=json.load(open(W+'/shapes.json'));X0,Y0,X1,Y1=D['box'];BOX=box(X0,Y0,X1,Y1);BIG=BOX.buffer(40,join_style=2);rnd=random.Random(1953)
def tris(l,i=(0,1,3,4,6,7)):
    a=np.array(l,float)
    if a.size==0:return sh.Polygon()
    p=sh.polygons(a[:,list(i)].reshape(-1,3,2));p=p[sh.area(p)>1e-5];c=sh.get_coordinates(sh.centroid(p));k=np.floor(c/60).astype(int);k=k[:,0]*100000+k[:,1];p=sh.buffer(p,.012,join_style='mitre',mitre_limit=2)
    return sh.union_all([sh.union_all(p[k==q]) for q in np.unique(k)]).buffer(0).simplify(.015)
def prep(g):sh.prepare(g);return g
polys=lambda g:[p for p in sh.get_parts(g) if p.geom_type=='Polygon' and not p.is_empty]
flat=lambda g:sh.union_all(polys(g)) if polys(g) else sh.Polygon()
road,ground=D['road'],D['ground'];import pickle,os,time;T0=time.time();lap=lambda k:print('  %5.1fs'%(time.time()-T0),k,flush=True)
NAMES='A main S kerb plaza lawn land water H solid S0'.split();CACHE=W+'/shapes.pickle'
def shapes():
    global A,main,S,kerb,plaza,lawn,land,water,H,solid,S0
    A0=flat(tris(road['4b5961']+D['mark'].get('4b5961',[])+D.get('base',{}).get('4b5961',[])).intersection(BIG));S0=flat(tris(road['b6b6a9']).intersection(BIG))
    H=tris(D['houses']);water=tris(ground.get('679cb3',[]));solid=tris(D['solid'],range(6))
    lap('read')
    # --- asphalt: close hairline gaps and small sideways steps, but keep every island
    islands=[Polygon(r) for p in polys(A0) for r in p.interiors];keep=sh.union_all([i for i in islands if i.area>2])
    A=A0.buffer(1.6,quad_segs=4).buffer(-1.6,quad_segs=4);A=flat(A.difference(keep.buffer(-.02)));A=flat(A.buffer(-.4,quad_segs=3).buffer(.4,quad_segs=3)).simplify(.03)
    main=flat(A.buffer(-2.9,quad_segs=4).buffer(2.9,quad_segs=4).intersection(A))
    # --- footpaths: what version 5 has, plus the missing pieces beside main roads
    band=main.buffer(2.6,join_style='round').difference(A)
    S=flat(S0.union(band).buffer(.5,quad_segs=2).buffer(-.5,quad_segs=2).difference(A.buffer(.01)));S=flat(S.difference(H.buffer(.05)).difference(water.buffer(.1)))
    S=flat(S.buffer(-.25).buffer(.25,join_style='mitre').difference(A)).simplify(.03)
    old=flat(S0.difference(A));print('footpath m2: version 5 %d, now %d, filled %d'%(old.intersection(BOX).area,S.intersection(BOX).area,S.difference(S0.buffer(.3)).intersection(BOX).area))
    plaza=max((Polygon(r) for p in polys(A) for r in p.interiors if Polygon(r).contains(MON)),key=lambda p:p.area)
    kerb=flat(A.buffer(.2).intersection(S.union(plaza)));S=flat(S.difference(kerb));plaza=flat(plaza.difference(kerb).difference(S).difference(water))
    park=flat(tris(ground.get('94b784',[])+ground.get('90b580',[])+ground.get('7ea779',[])+ground.get('82aa75',[])).intersection(BIG));lawn=flat(park.difference(A).difference(S).difference(kerb).difference(water).difference(plaza))
    land=flat(BOX.difference(A.buffer(-.3)).difference(S.buffer(-.3)).difference(park.buffer(-.3)).difference(plaza.buffer(-.3)).difference(water.buffer(-.2)))
    pickle.dump([globals()[n] for n in NAMES],open(CACHE,'wb'))
MON=Point(641,-1052)
if '--again' in sys.argv and os.path.exists(CACHE):globals().update(zip(NAMES,pickle.load(open(CACHE,'rb'))))
else:shapes()
lap('shapes')
# --- heights. The detailed patch lies at 0.12 m, the roads around it at 0.55 m: one level now, with a gentle ramp at the outer edge
def ramp(x,y):
    s=lambda d:max(0,min(1,1-d/36));q=max(s(X1-x),s(y-Y0),s(Y1-y)*max(0,min(1,(x-860)/40)),s(x-X0)*max(0,min(1,(-1270-y)/40)));return q*q*(3-2*q)*.43
grid=[box(x,y,min(x+40,X1),min(y+40,Y1)) for x in np.arange(X0,X1,40) for y in np.arange(Y0,Y1,40)]
cells=[]
for g in grid:
    x0,y0,x1,y1=g.bounds
    if max(ramp(a,b) for a in(x0,x1) for b in(y0,y1))>.001:cells+=[box(a,b,min(a+8,x1),min(b+8,y1)) for a in np.arange(x0,x1,8) for b in np.arange(y0,y1,8)]
    else:cells.append(g)
def mesh(g,z):
    out=[];g=sh.set_precision(g.intersection(BOX),.01);P=polys(g);bx=lambda c:sh.bounds(c)
    for size in(320,80):
        N=[]
        for p in P:
            a,b,c,d=p.bounds
            if c-a<=size and d-b<=size:N.append(p);continue
            for x in np.arange(X0+size*math.floor((a-X0)/size),c,size):
                for y in np.arange(Y0+size*math.floor((b-Y0)/size),d,size):N+=polys(sh.clip_by_rect(p,x,y,x+size,y+size).buffer(0))
        P=N
    t=STRtree(P)
    for c in cells:
        for i in t.query(c,'intersects'):
            for q in polys(sh.clip_by_rect(P[i],*c.bounds).buffer(0)):
                if q.area<1e-4:continue
                for k in sh.get_parts(sh.constrained_delaunay_triangles(q)):
                    e=list(k.exterior.coords)[:3]
                    if not k.exterior.is_ccw:e=e[::-1]
                    out.append([round(v,3) for a in e for v in(a[0],a[1],z+ramp(a[0],a[1]))])
    return out
def skirt(g,top,low):
    out=[]
    for p in polys(g.intersection(BOX)):
        for r in [p.exterior,*p.interiors]:
            c=list(sh.segmentize(r,8).coords)
            for a,b in zip(c,c[1:]):
                if all(min(abs(q[0]-X0),abs(q[0]-X1),abs(q[1]-Y0),abs(q[1]-Y1))<.02 for q in(a,b)):continue
                ra,rb=ramp(*a),ramp(*b);A_,B_,C_,D_=(a[0],a[1],top+ra),(b[0],b[1],top+rb),(b[0],b[1],low+rb),(a[0],a[1],low+ra)
                out+=[[round(v,3) for q in t for v in q] for t in((A_,B_,C_),(A_,C_,D_))]
    return out
raised=flat(S.union(kerb))
surf={'asphalt':mesh(A.buffer(.25).intersection(A.union(raised)),.12),'kerb':mesh(kerb,.28)+skirt(kerb,.28,.1),'paving':mesh(S.buffer(.03).difference(A),.27)+skirt(raised,.27,.05),'plaza':mesh(plaza.buffer(.03).difference(A),.27),'lawn':mesh(lawn,.2),'land':mesh(land,.16)}
lap('surface');print({k:len(v) for k,v in surf.items()})
# --- markings: keep each one where it is, only its height follows the repaired surface
def base(x,y):return .12 if x<900.01 and y>-1280 else None
# --- crossings, from the painted stripes
def stripes():
    m=np.array([t for c in('fffdf3','fffef5') for t in D['mark'].get(c,[])],float);mp=sh.polygons(m[:,[0,1,3,4,6,7]].reshape(-1,3,2));mp=mp[sh.area(mp)>1e-5];mu=polys(sh.unary_union(sh.buffer(mp,.01,join_style='mitre',mitre_limit=2)))
    bars=[]
    for p in mu:
        if not .7<p.area<3.6:continue
        r=sh.minimum_rotated_rectangle(p);c=np.array(r.exterior.coords);l=sorted((np.hypot(*(c[1]-c[0])),np.hypot(*(c[2]-c[1]))))
        if .28<l[0]<.65 and 1.8<l[1]<6 and p.area>.85*l[0]*l[1]:bars.append(p)
    zebra=[z.minimum_rotated_rectangle for z in polys(sh.union_all([b.buffer(.42) for b in bars]).buffer(-.3)) if z.area>8]
    return zebra
ZF=W+'/zebra.pickle'
if '--again' in sys.argv and os.path.exists(ZF):zebra=pickle.load(open(ZF,'rb'))
else:zebra=stripes();pickle.dump(zebra,open(ZF,'wb'))
Z=sh.union_all(zebra) if zebra else Polygon();print('crossings',len(zebra))
lap('crossings')
# --- OpenStreetMap: trees and signals that people have mapped
S_=2396;loc=lambda la,lo:(((lo+180)/360*16384-12963.5)*S_-8700,(7662.5-8192+8192/math.pi*math.asinh(math.tan(la*math.pi/180)))*S_-1170)
root=ET.parse(W+'/map.osm').getroot();node={n.get('id'):loc(float(n.get('lat')),float(n.get('lon'))) for n in root.findall('node')};tag=lambda e:{k.get('k'):k.get('v') for k in e.findall('tag')}
ways=[(tag(w),[n.get('ref') for n in w.findall('nd')]) for w in root.findall('way')]
block=sh.union_all([A.buffer(.45),H.buffer(1.2),solid.buffer(1.5),water.buffer(.3),Z.buffer(1.5)]);sh.prepare(block)
veri=[]
for n in root.findall('node'):
    t=tag(n)
    if t.get('natural')=='tree':veri.append((*node[n.get('id')],t.get('genus','')+t.get('species','')+t.get('leaf_type','')))
for t,r in ways:
    if t.get('natural')=='tree_row':
        l=LineString([node[i] for i in r if i in node]);veri+=[(*l.interpolate(d).coords[0],'') for d in np.arange(0,l.length+.1,8)]
foot=prep(sh.union_all([S,kerb]));H3=prep(H.buffer(.3));wat8=prep(water.buffer(.8));Z5=prep(Z.buffer(.5));Zp=prep(Z);trees=[];moved=0;spots=[]
def free(x,y,gap):return all((x-a)**2+(y-b)**2>gap*gap for a,b in spots)
for x,y,k in veri:
    p=Point(x,y)
    if not BOX.contains(p):continue
    if block.contains(p):
        q=sh.get_coordinates(sh.shortest_line(p,BOX.difference(sh.union_all([block.intersection(p.buffer(6))])).intersection(p.buffer(6))))
        if len(q)<2 or math.dist(q[0],q[-1])>3.5:moved+=1;continue
        x,y=q[-1]
    if not free(x,y,1.2):continue
    spots.append((x,y));trees.append([x,y,'palm' if 'alm' in k or 'rec' in k.lower() else '',1])
print('mapped trees',len(trees),'left out because a road or building is there',moved)
# --- estimated trees: beside main roads and in the lawns
clear=sh.union_all([H.buffer(2.2),solid.buffer(4),water.buffer(1.2),Z.buffer(3.5),A.buffer(.8)]);sh.prepare(clear);inS=sh.union_all([S,plaza]);sh.prepare(inS)
def along(g,step,off):
    for p in polys(g):
        for h,r in enumerate([p.exterior,*p.interiors]):
            if r.length<step*1.5:continue
            o=1 if r.is_ccw==(h==0) else -1 # positive distance: away from the shape, also inside its holes
            for d in np.arange(step/2,r.length,step):
                a,b=r.interpolate(max(0,d-.4)).coords[0],r.interpolate(min(r.length,d+.4)).coords[0];l=math.dist(a,b) or 1;t=((b[0]-a[0])/l,(b[1]-a[1])/l);q=r.interpolate(d).coords[0]
                yield q[0]+o*t[1]*off,q[1]-o*t[0]*off,t,q
corner=[Point(*c) for p in polys(A.simplify(1)) for r in [p.exterior,*p.interiors] for c in r.coords[:-1]]
lap('mapped trees');bench=prep(sh.union_all([H.buffer(1.6),solid.buffer(3.4),water.buffer(.6),Z.buffer(2.9),A.buffer(.2)]));sh.prepare(lawn);sh.prepare(S);sh.prepare(main);lawnin=lawn.buffer(-1.6);sh.prepare(lawnin)
est=0
for x,y,t,q in along(main,10.5,1.15):
    p=Point(x,y)
    if BOX.contains(p) and inS.contains(p) and not clear.contains(p) and free(x,y,7) and rnd.random()<.82:spots.append((x,y));trees.append([x,y,'street',0]);est+=1
for p in polys(lawnin):
    if p.area<30:continue
    a,b,c,d=p.bounds;big=p.area>9000
    for _ in range(int(p.area/(150 if big else 70))+2):
        x,y=rnd.uniform(a,c),rnd.uniform(b,d);q=Point(x,y)
        # the wide memorial lawn stays open in the middle, as in the real park
        if not p.contains(q) or clear.contains(q) or big and p.exterior.distance(q)>17:continue
        if BOX.contains(q) and free(x,y,6.5):spots.append((x,y));trees.append([x,y,'park',0]);est+=1
print('estimated trees',est)
KIND={'':['rain','mahogany','palm','sugar'],'street':['mahogany','mahogany','rain','frangipani','palm'],'park':['rain','palm','sugar','palm','frangipani','mahogany'],'palm':['palm']}
out=[]
for x,y,k,v in trees:
    h=random.Random(f'{x:.1f},{y:.1f}');out.append([round(x,2),round(y,2),h.choice(KIND[k]),round(h.uniform(.78,1.22),2),round(h.uniform(0,6.28),2),v])
lap('trees')
# --- bushes and flower beds
plants=[]
for x,y,t,q in along(lawnin.buffer(1),2.4,-.6):
    p=Point(x,y)
    if BOX.contains(p) and not clear.contains(p) and lawn.contains(p):plants.append([round(x,2),round(y,2),'flower' if rnd.random()<.35 else 'bush',round(rnd.uniform(.7,1.15),2),round(rnd.uniform(0,6.28),2),0])
ring=sh.get_coordinates(sh.segmentize(max(polys(plaza),key=lambda p:p.area).buffer(-1.6).simplify(.2).exterior if len(polys(plaza.buffer(-1.6)))==1 else max(polys(plaza.buffer(-1.6)),key=lambda p:p.area).exterior,1.6))
for x,y in ring:
    if not wat8.contains(Point(x,y)):plants.append([round(x,2),round(y,2),'flower',round(rnd.uniform(.8,1.1),2),round(rnd.uniform(0,6.28),2),0])
tuft=[]
for p in polys(lawn.buffer(-.4)):
    a,b,c,d=p.bounds
    g=np.random.default_rng(int(p.area));n=int((c-a)*(d-b)/3.2);xy=g.uniform((a,b),(c,d),(n,2))
    for x,y in xy[sh.contains_xy(p,xy[:,0],xy[:,1])].tolist():
        if X0<x<X1 and Y0<y<Y1:tuft.append([round(x,2),round(y,2),'tuft',round(rnd.uniform(.6,1.2),2),round(rnd.uniform(0,6.28),2),0])
lap('plants')
# --- street objects. Angles point from the object towards the road
props=[];taken=[]
def add(kind,x,y,a,v=0,gap=1.5):
    if not BOX.contains(Point(x,y)) or any((x-i)**2+(y-j)**2<gap*gap for i,j in taken):return False
    taken.append((x,y));props.append([round(x,2),round(y,2),kind,1,round(a,3),v]);return True
bad=sh.union_all([H.buffer(.5),Z.buffer(1),solid.buffer(.6),water]);sh.prepare(bad)
near=lambda x,y,g:any((x-a)**2+(y-b)**2<g*g for a,b in spots)
for k,(x,y,t,q) in enumerate(along(main,27,.55)):
    for s in(0,2.5,-2.5,5,-5):
        X,Y=x+t[0]*s,y+t[1]*s;p=Point(X,Y)
        if (inS.contains(p) or kerb.contains(p)) and not bad.contains(p) and not near(X,Y,1.6):add('lamp',X,Y,math.atan2(q[1]-y,q[0]-x),0,14);break
one={'yes','1','true'};junction=collections.Counter(i for t,r in ways if 'highway' in t and t['highway'] not in('footway','service','steps','pedestrian','path') for i in set(r));sig=0
checked=[(1174,-1080),(1184,-1004)]
for n in root.findall('node'):
    if tag(n).get('highway')!='traffic_signals':continue
    i=n.get('id');c=node[i]
    if not BOX.contains(Point(c)) or any(math.dist(c,q)<32 for q in checked):continue
    for t,r in ways:
        if i not in r or t.get('highway') in(None,'footway','service'):continue
        k=r.index(i);nb=[r[k-1]] if k>0 else []
        if t.get('oneway') not in one and k<len(r)-1:nb.append(r[k+1])
        if t.get('oneway')=='-1':nb=[r[k+1]] if k<len(r)-1 else []
        for j in nb:
            a=node[j];l=math.dist(a,c) or 1;dx,dy=(c[0]-a[0])/l,(c[1]-a[1])/l;hit=None
            for back in(4,7,10,2):
                for s in np.arange(1.5,20,.4):
                    p=Point(c[0]-dx*back+dy*s,c[1]-dy*back-dx*s)
                    if foot.contains(p):hit=(p.x+dy*.35,p.y-dx*.35);break
                if hit:break
            if hit and not H.contains(Point(hit)) and add('signal',*hit,math.atan2(-dy,-dx),1,5):sig+=1
ped=0
for z in zebra:
    c=np.array(z.exterior.coords)[:4];e=sorted([(np.hypot(*(c[(i+1)%4]-c[i])),i) for i in range(4)])
    # stripes run along the traffic, so people walk along the longer side of the crossing
    for _,i in e[:2]:
        a,b=c[i],c[(i+1)%4];mid=(a+b)/2;u=mid-c.mean(0);u/=np.hypot(*u) or 1;v=(b-a)/(np.hypot(*(b-a)) or 1)
        end=next((mid+u*s for s in np.arange(0,4,.2) if S.contains(Point(mid+u*s))),None)
        if end is None:continue
        end=end+u*.45;w=np.hypot(*(b-a))/2
        for s in(-w-.3,-w+1.1,w-1.1,w+.3):
            q=end+v*s
            if S.contains(Point(q)) and not H3.contains(Point(q)):add('bollard',*q,0,0,.9)
        if any(p[2]=='signal' and math.dist(p[:2],end)<28 for p in props):
            q=end+v*(w+.9)+u*.3
            if S.contains(Point(q)) and add('walk',*q,math.atan2(-u[1],-u[0]),0,.45):ped+=1
for x,y,t,q in along(main,24,-.32):
    if not Z5.contains(Point(x,y)):add('drain',x,y,math.atan2(t[1],t[0]),0,8)
cen=[p for p in(main.buffer(-3.2),)]
for x,y,t,q in along(main,61,-3.1):
    if main.contains(Point(x,y)) and not Z.contains(Point(x,y)):add('cover',x,y,math.atan2(t[1],t[0]),0,14)
for x,y,t,q in along(lawn.buffer(-1.2),21,0):
    if not near(x,y,1.5) and not bench.contains(Point(x,y)):add('bench',x,y,math.atan2(t[1],t[0])+1.5708,0,6)
for x,y,t,q in along(main,74,1.9):
    if S.contains(Point(x,y)) and not bad.contains(Point(x,y)) and not near(x,y,1.2):add('bin',x,y,0,0,2)
print('signals',sig,'walk lights',ped,collections.Counter(p[2] for p in props),collections.Counter(p[2] for p in out))
lap('objects');json.dump({'box':D['box'],'surf':surf,'trees':out,'plants':plants,'tufts':tuft,'props':props},open(W+'/plan.json','w'));print('plants',len(plants),'tufts',len(tuft))
# --- a picture to check by eye
from PIL import Image,ImageDraw
s=1.7;im=Image.new('RGB',(int((X1-X0)*s),int((Y1-Y0)*s)),(225,220,205));g=ImageDraw.Draw(im);q=lambda x,y:((x-X0)*s,(Y1-y)*s)
for k,c in(('land',(222,214,198)),('lawn',(150,190,120)),('asphalt',(70,72,80)),('paving',(190,186,172)),('plaza',(214,200,180)),('kerb',(245,245,240))):
    for t in surf[k]:g.polygon([q(t[i],t[i+1]) for i in(0,3,6)],fill=c)
for t in D['houses']:g.polygon([q(t[i],t[i+1]) for i in(0,3,6)],fill=(205,170,150))
for z in zebra:g.polygon([q(*c) for c in z.exterior.coords],outline=(255,255,255))
for x,y,k,_,_,v in out:a,b=q(x,y);g.ellipse((a-3,b-3,a+3,b+3),fill=(20,110,40) if v else (90,170,60))
C={'lamp':(255,200,0),'signal':(255,0,0),'bollard':(0,0,255),'walk':(255,0,255),'bench':(120,70,20),'drain':(0,200,200),'cover':(0,120,120),'bin':(0,0,0)}
for x,y,k,*_ in props:a,b=q(x,y);g.rectangle((a-1.5,b-1.5,a+1.5,b+1.5),fill=C[k])
im.save(W+'/plan.png')
