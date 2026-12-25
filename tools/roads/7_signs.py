"""Traffic signs, step 7: draws the signs and finds where they stand.
Usage, from tools/: python3 roads/7_signs.py WORK [SITE ...]     after 5_lights.py; writes WORK/signs.json for 6_lights.mjs.
With SITE (a number in junctionSites) only signs within 150 m of these junctions are made.
Rules, after the sign plans of the city for three crossings (JICA report 12389763_04, figures 5.17 to 5.19 and 7.22):
no stopping before a crossing with lights, keep right on the first barrier in the middle of the road, stop signs only where there are no lights.
The plans also show no U-turn signs. They are left out, because it is not known where else a U-turn is forbidden.
No entry stands at the end of a one-way street that is not half of a divided road."""
import sys,json,glob,io,math,os
import numpy as np,shapely as sh
from shapely import affinity as af
from scipy.spatial import cKDTree
from fontTools.ttLib import TTFont
from PIL import Image,ImageDraw,ImageFont
from roadside import Map,Around
HERE=os.path.dirname(os.path.abspath(__file__));W=sys.argv[1]+'/';S=json.load(open(HERE+'/style.json'))['signs'];C=S['colors'];R=S['size']/2
# ---- pictures: colours that never overlap, so they cannot flicker
disc=lambda r:sh.Point(0,0).buffer(r,quad_segs=8);bar=lambda x,y,X,Y,w:sh.LineString([(x,y),(X,Y)]).buffer(w/2,cap_style='flat')
def text(s,font,width,y,size=160):
    """letters as shapes, from the fonts of the map"""
    f=TTFont(HERE+f'/../../fonts/{font}.woff2');f.flavor=None;b=io.BytesIO();f.save(b);b.seek(0);F=ImageFont.truetype(b,size,layout_engine=ImageFont.Layout.RAQM)
    try:F.set_variation_by_axes([700]+[a['default'] for a in F.get_variation_axes()[1:]])
    except OSError:pass
    x0,y0,x1,y1=F.getbbox(s);im=Image.new('L',(x1-x0+8,y1-y0+8));ImageDraw.Draw(im).text((4-x0,4-y0),s,font=F,fill=255);a=np.asarray(im)>127;k=width/(x1-x0);rows=[]
    for j,row in enumerate(a):
        e=np.flatnonzero(np.diff(np.r_[0,row.astype(int),0]));rows+=[sh.box(p,-j-1,q,-j) for p,q in zip(e[::2],e[1::2])]
    g=sh.union_all(rows).buffer(.7).buffer(-.7).simplify(1.1);c=sh.box(*g.bounds).centroid;return af.scale(af.translate(g,-c.x,-c.y+y/k),k,k,origin=(0,0))
def layers(*l):
    """[colour, shape] from back to front, cut so that only the front one is left"""
    out=[]
    for i,(c,g) in enumerate(l):
        for _,h in l[i+1:]:g=g.difference(h)
        out.append((c,g))
    return out
octagon=lambda r:sh.Polygon([(r/math.cos(math.pi/8)*math.cos(math.pi/8+i*math.pi/4),r/math.cos(math.pi/8)*math.sin(math.pi/8+i*math.pi/4)) for i in range(8)])
def arrow(r,a):return af.rotate(sh.union_all([bar(-r*.62,0,r*.15,0,r*.26),sh.Polygon([(r*.7,0),(r*.05,r*.45),(r*.05,-r*.45)])]),a,origin=(0,0))
ring=R*.8
FACE={
 'no stopping':(disc(R),layers((C['red'],disc(R)),(C['blue'],disc(ring)),(C['red'],sh.union_all([bar(-R,-R,R,R,R*.17),bar(-R,R,R,-R,R*.17)]).intersection(disc(ring))))),
 'keep right':(disc(R),layers((C['white'],disc(R)),(C['blue'],disc(R*.95)),(C['white'],arrow(R,-45)))),
 'stop':(octagon(R),layers((C['white'],octagon(R)),(C['red'],octagon(R*.94)),(C['white'],text('ឈប់','noto-sans-khmer',R*1.2,R*.18)),(C['white'],text('STOP','inter',R*.75,-R*.52)))),
 'no entry':(disc(R),layers((C['white'],disc(R)),(C['red'],disc(R*.95)),(C['white'],sh.box(-R*.68,-R*.16,R*.68,R*.16)))),
}
def model(*faces,low=None):
    """faces from bottom to top on one post"""
    v=[];f=[];low=S['low'] if low is None else low;r=S['post']/2;y=-r-.012
    def put(p,c,flip=False):
        n=len(v)//4
        for q in p:v.extend([round(float(x),4) for x in q]+[c])
        f.extend([n,n+2,n+1] if flip else [n,n+1,n+2])
    def flat(g,z,c,y_,back=False):
        for t in sh.get_parts(sh.constrained_delaunay_triangles(g)):
            p=sh.get_coordinates(t)[:3]
            if t.area<1e-7:continue
            ccw=(p[1,0]-p[0,0])*(p[2,1]-p[0,1])-(p[1,1]-p[0,1])*(p[2,0]-p[0,0])>0
            put([(a,y_,z+b) for a,b in p],c,ccw==back)
    top=low+len(faces)*(S['size']+.05)
    for i in range(6):
        a,b=[(r*math.cos(t),r*math.sin(t)) for t in (i*math.pi/3,(i+1)*math.pi/3)];put([(*a,0),(*b,0),(*b,top)],C['pole']);put([(*a,0),(*b,top),(*a,top)],C['pole'])
    for i,n in enumerate(faces):
        o,l=FACE[n];z=low+R+i*(S['size']+.05)
        for c,g in l:flat(g,z,c,y)
        flat(o,z,C['back'],y+.008,True)
    return dict(v=v,f=f)
MODELS={'stop':model('stop'),'no stopping':model('no stopping'),'keep right':model('keep right',low=S['lowMiddle']),'no entry':model('no entry')}
# ---- places
M=Map(W);sites=np.array(json.load(open(W+'names.json'))['sites'],float)[:,:2];only=sites[[int(a) for a in sys.argv[2:]]] if sys.argv[2:] else None
wanted=lambda p:only is None or np.hypot(*(only-p).T).min()<150
stops=np.array([s for f in sorted(glob.glob(W+'stops-*.json')) for s in json.load(open(f))],float);mid=(stops[:,:2]+stops[:,2:4])/2
poles=[o[2:4] for o in json.load(open(W+'lights.json'))]+np.fromfile(W+'zebrasigns.f32','f4').reshape(-1,2).tolist();out=[];lost=[]
def add(kind,p,r,t,far,room=0):
    """right of p at the road edge; room: how many metres it may move back to stay clear of other posts"""
    if any(o[0]==kind and np.hypot(*(o[1:3]-p))<S['same'] and np.dot(o[3:5],t)>.7 for o in out):return # one sign is enough for this road
    A=Around(M,p,35)
    for back in np.arange(0,room+.1,2):
        q=p-t*back;e=A.edge(q,r)
        if e is None or e>far:continue
        s=A.free(q,r,t,e+S['fromEdge'])
        if s is None or np.hypot(*(np.array(poles+[o[1:3] for o in out])-s).T).min()<S['apart']:continue
        out.append([kind,*np.round(s,2).tolist(),*np.round(t,4).tolist(),round(A.height(s),3)]);return
    lost.append((kind,p.round().tolist()))
for a,m in zip(stops,mid):
    if not wanted(m):continue
    w=np.hypot(*(a[2:4]-a[:2]));r=(a[2:4]-a[:2])/w;t=np.array([-r[1],r[0]])
    if a[4]==2:add('no stopping',m-t*S['before'],r,t,w/2+4,20)
    elif a[5]:add('stop',m,r,t,w/2+4,6)
md=np.fromfile(W+'median.f32','f4').reshape(-1,9)
P,Q=md[:,:2],md[:,4:6];ends=np.concatenate([P,Q]);E=cKDTree(ends);lit=stops[stops[:,4]==2];litT=cKDTree((lit[:,:2]+lit[:,2:4])/2)
for k in range(len(ends)):
    i=k%len(md);p,q=(P[i],Q[i]) if k<len(md) else (Q[i],P[i]) # p: the free end, q: further into the barrier
    if not wanted(p) or len(E.query_ball_point(p,.6))>1 or litT.query(p)[0]>45:continue
    t=(q-p)/np.hypot(*(q-p));d,j=litT.query(p)
    if (sites[np.hypot(*(sites-p).T).argmin()]-p)@t>0:continue # the other end of a short barrier
    s=p+t*.5
    if np.hypot(*(np.array([o[1:3] for o in out if o[0]=='keep right'] or [[1e9,1e9]])-s).T).min()<6:continue
    out.append(['keep right',*np.round(s,2).tolist(),*np.round(t,4).tolist(),round(float(md[i,8]),3)])
st=json.load(open(W+'streets.json'));node={}
for e in st:
    if not e[5]:node.setdefault(e[0],[]).append((e,1));node.setdefault(e[1],[]).append((e,-1))
def way(e,s,far=12):l=sh.LineString(e[2]);n=l.length;p,q=[sh.get_coordinates(l.interpolate(x))[0] for x in ((0,min(far,n)) if s>0 else (n,max(0,n-far)))];return (q-p)/max(1e-9,np.hypot(*(q-p)))
one=[e for e in st if e[4] and not e[5]];oneL=[sh.LineString(e[2]) for e in one];oneT=sh.STRtree(oneL)
for e in one:
    p=np.array(e[2][-1])
    if not wanted(p) or sh.length(sh.LineString(e[2]))<25 or len(node[e[1]])<3:continue
    t=way(e,-1) # a driver who would go in the wrong way
    if any(o is not e and o[4] and s>0 and way(o,1)@t<-.7 for o,s in node[e[1]]):continue
    near=oneT.query(sh.Point(p+t*20),'dwithin',distance=30)
    if any(one[i] is not e and way(one[i],1)@t>.8 for i in near):continue # half of a divided road
    add('no entry',p+t*10,np.array([t[1],-t[0]]),t,9,4)
json.dump(dict(models=MODELS,places=out),open(W+'signs.json','w'));print({n:(sum(o[0]==n for o in out),len(m['f'])//3) for n,m in MODELS.items()},'(places, triangles) no place',len(lost),lost[:6])
