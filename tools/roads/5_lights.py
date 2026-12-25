"""Traffic lights, step 5: where every light stands.
Usage, from tools/: python3 roads/5_lights.py WORK [SITE ...]     after "3_plan.py WORK all"; writes WORK/lights.json for 6_lights.mjs.
SITE is a number in junctionSites (src/map/junctions.js); without it all junctions with traffic lights are done.
Each approach gets two lights, as in the JICA design for Phnom Penh (report 12184925, 3-2-2(5), figure 13):
a post beside the stop line and a mast with an arm over the road on the far side. The mast also has lights on its back for the traffic that comes from the other side.
Without a road ahead the mast stands at the stop line.
No light stands on asphalt or in a building: it moves back or sideways to the nearest free place, or is left out."""
import sys,json,glob
import numpy as np,shapely as sh
W=sys.argv[1]+'/';S=json.load(open(__file__.replace('5_lights.py','style.json')))['lights']
sites=np.array(json.load(open(W+'names.json'))['sites'],float)[:,:2];todo=[int(v) for v in sys.argv[2:]] or range(len(sites))
stops=np.array([s for f in sorted(glob.glob(W+'stops-*.json')) for s in json.load(open(f)) if s[4]==2],float)
road=np.fromfile(W+'road.f32','f4').reshape(-1,3,3).astype(float);slab=np.fromfile(W+'slab.f32','f4').reshape(-1,3,3).astype(float)
rc,sc=road.mean(1),slab.mean(1);mid=(stops[:,:2]+stops[:,2:4])/2;out=[];odd=[];lost=[]
roof=np.array(json.load(open(W+'roofs.json')),float).reshape(-1,3,2)
d_=np.hypot(*(mid[:,None]-sites[None]).transpose(2,0,1));ahead_=((sites[None]-mid[:,None])*np.stack([-(stops[:,3]-stops[:,1]),stops[:,2]-stops[:,0]],1)[:,None]).sum(2)>0;own=np.where(ahead_,d_,1e9).argmin(1) # the next junction with lights ahead
poly=lambda t:sh.polygons(t[:,[0,1,2,0],:2])
for k in todo:
    if k in S['skip']:continue
    j=sites[k];near=road[((road[:,:,:2].min(1)<j+90)&(road[:,:,:2].max(1)>j-90)).all(1)];near=near[near[:,:,2].max(1)<1.5];asphalt=sh.union_all(sh.make_valid(poly(near)));sh.prepare(asphalt)
    sl=slab[(abs(sc[:,:2]-j)<90).all(1)];st=sh.STRtree(poly(sl));z0=float(np.median(near[:,:,2]));full=sh.union_all([asphalt.buffer(.3),sh.union_all(sh.make_valid(sh.polygons(roof[(abs(roof[:,0]-j)<130).all(1)][:,[0,1,2,0]]))).buffer(.25)]);sh.prepare(full)
    def height(p):
        i=st.query(sh.Point(p),'intersects');return float(sl[i][:,:,2].max()) if len(i) else z0
    def edge(p,r,far=14.):
        """metres from p to the road edge on the right"""
        d=np.arange(0,far,.1);on=sh.contains_xy(asphalt,*(p+r*d[:,None]).T);i=np.flatnonzero(~on);return d[i[0]] if on[0] and len(i) else None
    for i in np.flatnonzero(np.hypot(*(mid-j).T)<S['reach']):
        a,b=stops[i,:2],stops[i,2:4];w=np.hypot(*(b-a));r=(b-a)/w;t=np.array([-r[1],r[0]])
        if (j-mid[i])@t<4 or own[i]!=k:continue # leaves this junction, or belongs to the next one
        def put(kind,p,e):
            if kind=='mast':kind='short' if w<S['narrow'] else 'wide' if w>=S['wide'] else 'mast'
            free=[(abs(o)+abs(u),q) for o in np.arange(0,3.1,.3) for u in np.arange(-4,4.1,.5) if not sh.contains_xy(full,*(q:=p+r*(e+S['fromEdge']+o)+t*u))]
            if not free:lost.append((kind,int(k),p.round(1).tolist()));return False
            q=min(free,key=lambda v:v[0])[1]
            if any(o[0]==kind and np.hypot(o[2]-q[0],o[3]-q[1])<2.5 and o[4]*t[0]+o[5]*t[1]>.7 for o in out):return True # two lines of one road
            out.append([kind,int(k),*np.round(q,2).tolist(),*np.round(t,4).tolist(),round(height(q),3)]);return True
        e=edge(mid[i],r);here=e is not None and e<w/2+4
        ahead=None
        for s in np.arange((j-mid[i])@t,S['reach']+25,.5):
            p=mid[i]+t*s;f=[edge(p+t*u,r) for u in(0,2,4)]
            if all(v is not None and v<w/2+4 for v in f):ahead=(p+t*S['pastCorner'],edge(p+t*S['pastCorner'],r));break
        if ahead and ahead[1] is not None:
            far=put('mast',*ahead)
            if here:put('post' if far else 'mast',mid[i],e)
        elif here:put('mast',mid[i],e)
        else:odd.append((int(k),mid[i].round(1).tolist()))
# parallel roads show green, crossing roads red. A camera pole goes on top of the first masts, with a turning camera where the JICA map has one
done=[]
for k in sorted({o[1] for o in out}):
    l=[o for o in out if o[1]==k];a=l[0];cams=S['cameras']['perCrossing']
    for o in sorted(l,key=lambda o:('wide','mast','short','post').index(o[0])):
        go=abs(o[4]*a[4]+o[5]*a[5])>.7;done.append([o[0]+(' green' if go else ' red'),*o[1:]])
        if o[0]!='post' and cams:
            done.append(['dome' if cams==S['cameras']['perCrossing'] and k in S['cameras']['turningAt'] else 'camera',*o[1:]]);cams-=1
out=done
json.dump(out,open(W+'lights.json','w'));print('junctions',len({o[1] for o in out}),*[f'{n}: {sum(o[0]==n for o in out)}' for n in sorted({o[0] for o in out})],'no place found',odd,'no free place',lost)
