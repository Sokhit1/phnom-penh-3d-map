"""Street trees and street lights, step 8: finds where they stand along the big boulevards of the centre.
Usage, from tools/: python3 roads/8_trees.py WORK     writes WORK/trees.json for 9_trees.mjs.
Boulevards are the named main roads in the area of style.json that are long enough. The pilot area keeps its own trees.
Footpaths get big trees where the crown is free of buildings, and small ones where there is less room. A wide strip between two carriageways gets small trees.
Nothing stands under a bridge or in water, and no tree stands close to a traffic light or a sign, so that these stay in view."""
import sys,json,math,random,collections,time
import numpy as np,shapely as sh
from roadside import Map,Around
T0=time.time();W=sys.argv[1]+'/';HERE=__file__.replace('8_trees.py','');S=json.load(open(HERE+'style.json'))['trees'];AREA=sh.box(*S['area'])
PILOT=json.load(open(HERE+'../pilot/zone.json'))['box'];K=S['kinds'];M=Map(W);rnd=random.Random(8)
inside=lambda p,b:b[0]<p[0]<b[2] and b[1]<p[1]<b[3]
poles=np.array([o[2:4] for o in json.load(open(W+'lights.json'))]+[o[1:3] for o in json.load(open(W+'signs.json'))['places']]+np.fromfile(W+'zebrasigns.f32','f4').reshape(-1,2).tolist())
streets=json.load(open(W+'streets.json'));name=collections.defaultdict(list);decks=[]
for e in streets:
    l=sh.LineString(e[2])
    if not l.intersects(AREA):continue
    if e[5]:decks.append(l.buffer(10))
    elif e[3]>=S['minRank'] and e[6]:name[e[6]].append((l.intersection(AREA),e[4]))
deck=sh.union_all(decks);sh.prepare(deck);lines=[];names=[]
for n,l in name.items():
    if sum(g.length for g,_ in l)<S['minLength']:continue
    names.append(n)
    for one in (0,1):
        g=[g for g,o in l if o==one and not g.is_empty]
        if g:lines+=[(q,one) for q in sh.get_parts(sh.line_merge(sh.union_all(g),directed=bool(one))) if q.geom_type=='LineString']
ones=[l for l,o in lines if o];tree1=sh.STRtree(ones)
class Seen:
    """places so far, in squares, to find the nearest quickly"""
    def __init__(s,l=()):
        s.m=collections.defaultdict(list)
        for p in l:s.add(p)
    def add(s,p):s.m[int(p[0]//30),int(p[1]//30)].append((p[0],p[1]))
    def free(s,p,d):
        i,j=int(p[0]//30),int(p[1]//30);return all((x-p[0])**2+(y-p[1])**2>d*d for a in(-1,0,1) for b in(-1,0,1) for x,y in s.m.get((i+a,j+b),()))
poles,treeAt,lampAt=Seen(poles),Seen(),Seen();trees,lamps=[],[]
def way(l,d):
    p,a,b=(sh.get_coordinates(l.interpolate(v))[0] for v in (d,max(0,d-1),min(l.length,d+1)));return p,(b-a)/max(1e-9,np.hypot(*(b-a)))
def twin(p,t,r):
    """is there a carriageway in the other direction on the side r?"""
    for i in tree1.query(sh.Point(p+r*15),'dwithin',distance=14):
        l=ones[i];d=l.project(sh.Point(p));q,u=way(l,d)
        if u@t<-.8 and (q-p)@r>3:return True
    return False
def rows(step,shift=0):
    """points along the street: middle, direction to the side, direction along it, 1 if this side is the middle strip; shift moves the left side along the street"""
    for l,one in lines:
        for s in (1,-1):
            for d in np.arange(step/2+(shift if s<0 else 0),l.length,step):
                p,t=way(l,d)
                if inside(p,PILOT):continue
                r=np.array([t[1],-t[0]])*s;yield p,r,t*s,int(one and s<0 and twin(p,t,r))
cache={}
def around(p):
    k=(round(p[0]/40),round(p[1]/40))
    if k not in cache:
        if len(cache)>40:cache.clear()
        cache[k]=Around(M,np.array(k)*40.,78)
    return cache[k]
def place(p,r,t,off,ok):
    """nearest place beside the road for which ok(point, map) holds"""
    A=around(p)
    for u in (0,1.5,-1.5,3,-3):
        e=A.edge(p+t*u,r,24)
        if e is None:continue
        q=p+t*u+r*(e+off)
        if inside(q,PILOT) or deck.contains(sh.Point(q)) or A.height(q)<-.5:continue
        if ok(q,A) and A.asphalt.distance(sh.Point(q))>off-.15:return q,A # not beside a side street
    return None,A
def strip(p,r,A):
    """middle of the strip between two carriageways, or nothing"""
    d=np.arange(0,40,.1);on=sh.contains_xy(A.asphalt,*(p+r*d[:,None]).T);i=np.flatnonzero(~on)
    if not on[0] or not len(i):return None
    j=np.flatnonzero(on[i[0]:]);w=j[0]*.1 if len(j) else 99
    return p+r*(d[i[0]]+w/2) if S['medianWidth'][0]<=w<=S['medianWidth'][1] else None
for p,r,t,mid in rows(S['lampStep'],S['lampStep']/2):
    if mid:continue
    q,A=place(p,r,t,S['lampFromKerb'],lambda q,A:not sh.contains_xy(A.full,*q) and poles.free(q,S['lampFromPole']) and lampAt.free(q,S['lampStep']*.3))
    if q is not None:lampAt.add(q);lamps.append([*np.round(q,2).tolist(),'lamp',1,round(math.atan2(-r[1],-r[0]),3),round(A.height(q),3)])
print(f'{time.time()-T0:.0f} s, lamps',len(lamps),flush=True)
def tree(q,A,room,only=None):
    k=only or('mahogany' if room>K['mahogany']['crown']*K['mahogany']['size'][0] else 'frangipani');a,b=K[k]['size']
    treeAt.add(q);trees.append([*np.round(q,2).tolist(),k,round(rnd.uniform(a,max(a,min(b,room/K[k]['crown']))),2),round(rnd.uniform(0,6.28),2),round(A.height(q),3)])
small=K['frangipani']['crown']*.85;inMiddle=0
for p,r,t,mid in rows(S['treeStep']):
    if rnd.random()<S['gaps']:continue
    free=lambda q,A:poles.free(q,S['treeFromPole']) and lampAt.free(q,S['lampFromTree']) and treeAt.free(q,7) and A.house(q)>small
    if mid:
        A=around(p);q=strip(p,r,A)
        if q is not None and not inside(q,PILOT) and not deck.contains(sh.Point(q)) and A.height(q)>-.5 and free(q,A):tree(q,A,A.house(q),'frangipani');inMiddle+=1
        continue
    q,A=place(p,r,t,S['treeFromKerb'],free)
    if q is not None:tree(q,A,A.house(q))
json.dump(dict(trees=trees,props=lamps),open(W+'trees.json','w'));print(f'{time.time()-T0:.0f} s, boulevards',len(names),'km',round(sum(l.length for l,_ in lines)/1000,1),'trees',{k:sum(o[2]==k for o in trees) for k in K},'in the middle',inMiddle,'lamps',len(lamps));print(', '.join(names))
