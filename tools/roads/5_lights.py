"""Traffic lights, step 5: where every light stands.
Usage, from tools/: python3 roads/5_lights.py WORK [SITE ...]     after "3_plan.py WORK all"; writes WORK/lights.json for 6_lights.mjs.
SITE is a number in junctionSites (src/map/junctions.js); without it all junctions with traffic lights are done.
Each approach gets two lights, as in the JICA design for Phnom Penh (report 12184925, 3-2-2(5), figure 13):
a post beside the stop line and a mast with an arm over the road on the far side. Without a road ahead the mast stands at the stop line."""
import sys,json,glob
import numpy as np,shapely as sh
W=sys.argv[1]+'/';S=json.load(open(__file__.replace('5_lights.py','style.json')))['lights']
sites=np.array(json.load(open(W+'names.json'))['sites'],float)[:,:2];todo=[int(v) for v in sys.argv[2:]] or range(len(sites))
stops=np.array([s for f in sorted(glob.glob(W+'stops-*.json')) for s in json.load(open(f)) if s[4]==2],float)
road=np.fromfile(W+'road.f32','f4').reshape(-1,3,3).astype(float);slab=np.fromfile(W+'slab.f32','f4').reshape(-1,3,3).astype(float)
rc,sc=road.mean(1),slab.mean(1);mid=(stops[:,:2]+stops[:,2:4])/2;out=[];odd=[]
poly=lambda t:sh.polygons(t[:,[0,1,2,0],:2])
for k in todo:
    j=sites[k];near=road[(abs(road[:,:,:2]-j).min(1)<90).all(1)];near=near[near[:,:,2].max(1)<1.5];asphalt=sh.union_all(sh.make_valid(poly(near)));sh.prepare(asphalt)
    sl=slab[(abs(sc[:,:2]-j)<90).all(1)];st=sh.STRtree(poly(sl));z0=float(np.median(near[:,:,2]))
    def height(p):
        i=st.query(sh.Point(p),'intersects');return float(sl[i][:,:,2].max()) if len(i) else z0
    def edge(p,r,far=14.):
        """metres from p to the road edge on the right"""
        d=np.arange(0,far,.1);on=sh.contains_xy(asphalt,*(p+r*d[:,None]).T);i=np.flatnonzero(~on);return d[i[0]] if on[0] and len(i) else None
    for i in np.flatnonzero(np.hypot(*(mid-j).T)<S['reach']):
        a,b=stops[i,:2],stops[i,2:4];w=np.hypot(*(b-a));r=(b-a)/w;t=np.array([-r[1],r[0]])
        if (j-mid[i])@t<4:continue # leaves this junction, or belongs to the next one
        def put(kind,p,e):q=p+r*(e+S['fromEdge']);out.append([kind,int(k),*np.round(q,2).tolist(),*np.round(t,4).tolist(),round(height(q),3)])
        e=edge(mid[i],r);here=e is not None and e<w/2+4
        ahead=None
        for s in np.arange((j-mid[i])@t,S['reach']+25,.5):
            p=mid[i]+t*s;f=[edge(p+t*u,r) for u in(0,2,4)]
            if all(v is not None and v<w/2+4 for v in f):ahead=(p+t*S['pastCorner'],edge(p+t*S['pastCorner'],r));break
        if ahead and ahead[1] is not None:
            put('mast',*ahead)
            if here:put('post',mid[i],e)
        elif here:put('mast',mid[i],e)
        else:odd.append((int(k),mid[i].round(1).tolist()))
json.dump(out,open(W+'lights.json','w'));print('junctions',len({o[1] for o in out}),'masts',sum(o[0]=='mast' for o in out),'posts',sum(o[0]=='post' for o in out),'no place found',odd[:10],len(odd))
