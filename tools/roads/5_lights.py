"""Traffic lights, step 5: where every light stands.
Usage, from tools/: python3 roads/5_lights.py WORK [SITE ...]     after "3_plan.py WORK all"; writes WORK/lights.json for 6_lights.mjs.
SITE is a number in junctionSites (src/map/junctions.js); without it all junctions with traffic lights are done.
Each approach gets two lights, as in the JICA design for Phnom Penh (report 12184925, 3-2-2(5), figure 13):
a post beside the stop line and a mast with an arm over the road on the far side. The mast also has lights on its back for the traffic that comes from the other side.
Without a road ahead the mast stands at the stop line.
No light stands on asphalt or in a building: it moves back or sideways to the nearest free place, or is left out."""
import sys,json,glob
import numpy as np
from roadside import Map,Around
W=sys.argv[1]+'/';S=json.load(open(__file__.replace('5_lights.py','style.json')))['lights']
sites=np.array(json.load(open(W+'names.json'))['sites'],float)[:,:2];todo=[int(v) for v in sys.argv[2:]] or range(len(sites))
stops=np.array([s for f in sorted(glob.glob(W+'stops-*.json')) for s in json.load(open(f)) if s[4]==2],float)
M=Map(W);mid=(stops[:,:2]+stops[:,2:4])/2;out=[];odd=[];lost=[]
d_=np.hypot(*(mid[:,None]-sites[None]).transpose(2,0,1));ahead_=((sites[None]-mid[:,None])*np.stack([-(stops[:,3]-stops[:,1]),stops[:,2]-stops[:,0]],1)[:,None]).sum(2)>0;own=np.where(ahead_,d_,1e9).argmin(1) # the next junction with lights ahead
for k in todo:
    if k in S['skip']:continue
    j=sites[k];A=Around(M,j);edge=A.edge
    for i in np.flatnonzero(np.hypot(*(mid-j).T)<S['reach']):
        a,b=stops[i,:2],stops[i,2:4];w=np.hypot(*(b-a));r=(b-a)/w;t=np.array([-r[1],r[0]])
        if (j-mid[i])@t<4 or own[i]!=k:continue # leaves this junction, or belongs to the next one
        def put(kind,p,e):
            if kind=='mast':kind='short' if w<S['narrow'] else 'wide' if w>=S['wide'] else 'mast'
            q=A.free(p,r,t,e+S['fromEdge'])
            if q is None:lost.append((kind,int(k),p.round(1).tolist()));return False
            if any(o[0]==kind and np.hypot(o[2]-q[0],o[3]-q[1])<2.5 and o[4]*t[0]+o[5]*t[1]>.7 for o in out):return True # two lines of one road
            out.append([kind,int(k),*np.round(q,2).tolist(),*np.round(t,4).tolist(),round(A.height(q),3)]);return True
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
