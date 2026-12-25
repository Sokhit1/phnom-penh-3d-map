"""Street trees and street lights, step 8: finds where they stand along one street.
Usage, from tools/: python3 roads/8_trees.py WORK ID NAME X0 Y0 X1 Y1     writes WORK/trees-ID.json for 9_trees.mjs.
NAME is a part of the street name in WORK/streets.json; the box (local metres) limits the part of the street. The pilot area keeps its own trees.
A big tree stands where its crown is free of buildings, a small one where there is less room, and none where there is no room.
No tree stands close to a traffic light or a sign, so that these stay in view."""
import sys,json,math,random
import numpy as np,shapely as sh
from roadside import Map,Around
W=sys.argv[1]+'/';ID,NAME=sys.argv[2:4];BOX=[float(v) for v in sys.argv[4:8]];HERE=__file__.replace('8_trees.py','');S=json.load(open(HERE+'style.json'))['trees']
PILOT=json.load(open(HERE+'../pilot/zone.json'))['box'];K=S['kinds'];M=Map(W);rnd=random.Random(ID)
inside=lambda p,b:b[0]<p[0]<b[2] and b[1]<p[1]<b[3]
poles=np.array([o[2:4] for o in json.load(open(W+'lights.json'))]+[o[1:3] for o in json.load(open(W+'signs.json'))['places']]+np.fromfile(W+'zebrasigns.f32','f4').reshape(-1,2).tolist())
lines=sh.get_parts(sh.line_merge(sh.union_all([sh.LineString(e[2]) for e in json.load(open(W+'streets.json')) if NAME in e[6] and e[3]>1 and not e[5]])))
trees,lamps=[],[]
def rows(step,shift=0):
    """points along both sides of the street: middle of the road, direction to the kerb, direction of travel; shift moves the left side along the street"""
    for l in lines:
        for s in (1,-1):
            for d in np.arange(step/2+(shift if s<0 else 0),l.length,step):
                p,a,b=(sh.get_coordinates(l.interpolate(v))[0] for v in (d,max(0,d-1),min(l.length,d+1)));t=(b-a)/np.hypot(*(b-a))
                if inside(p,BOX) and not inside(p,PILOT):yield p,np.array([t[1],-t[0]])*s,t*s
far=lambda p,l,d:not len(l) or np.hypot(*(np.asarray(l)[:,:2].astype(float)-p).T).min()>d
def place(p,r,t,off,ok):
    """nearest place beside the road for which ok(point, map) holds"""
    A=Around(M,p,45)
    for u in (0,1.5,-1.5,3,-3):
        e=A.edge(p+t*u,r,20)
        if e is None:continue
        q=p+t*u+r*(e+off)
        if A.asphalt.distance(sh.Point(q))>off-.15 and ok(q,A):return q,A # not beside a side street
    return None,A
for p,r,t in rows(S['lampStep'],S['lampStep']/2):
    q,A=place(p,r,t,S['lampFromKerb'],lambda q,A:not sh.contains_xy(A.full,*q) and far(q,poles,S['lampFromPole']) and far(q,lamps,S['lampStep']*.3))
    if q is not None:lamps.append([*np.round(q,2).tolist(),'lamp',1,round(math.atan2(-r[1],-r[0]),3),round(A.height(q),3)])
for p,r,t in rows(S['treeStep']):
    if rnd.random()<S['gaps']:continue
    q,A=place(p,r,t,S['treeFromKerb'],lambda q,A:far(q,poles,S['treeFromPole']) and far(q,lamps,S['lampFromTree']) and far(q,trees,7) and A.house(q)>K['frangipani']['crown']*.85)
    if q is None:continue
    room=A.house(q);k='mahogany' if room>K['mahogany']['crown']*K['mahogany']['size'][0] else 'frangipani';a,b=K[k]['size'];trees.append([*np.round(q,2).tolist(),k,round(rnd.uniform(a,max(a,min(b,room/K[k]['crown']))),2),round(rnd.uniform(0,6.28),2),round(A.height(q),3)])
json.dump(dict(id=ID,trees=trees,props=lamps),open(W+f'trees-{ID}.json','w'));print('street',round(sum(l.length for l in lines)),'m; trees',{k:sum(o[2]==k for o in trees) for k in K},'lamps',len(lamps))
