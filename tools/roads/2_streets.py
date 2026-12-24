# Main road markings, step 2: middle lines of the main streets, cut at every junction with another street.
# Usage: python3 tools/roads/2_streets.py SEGMENTS.pkl WORK
# SEGMENTS.pkl: list of Overture Maps transportation segments (© OpenStreetMap contributors, Overture Maps Foundation):
# subtype, class, road_flags, access_restrictions, names, connectors, geometry (WKB).
import collections,json,math,pickle,sys,numpy as np,shapely as sh
import shapely.ops
S=2396;X=lambda lon:((lon+180)/360*16384-12963.5)*S-8700
Y=lambda lat:(7662.5-8192+8192/math.pi*np.arcsinh(np.tan(np.radians(lat))))*S-1170
RANK={'motorway':6,'trunk':5,'primary':4,'secondary':3,'tertiary':2,'unclassified':1,'residential':1,'living_street':1}
W=sys.argv[2]+'/';E=[];nodes=collections.defaultdict(list)
for r in pickle.load(open(sys.argv[1],'rb')):
    if r['subtype']!='road' or r['class'] not in RANK:continue
    a=sh.get_coordinates(sh.from_wkb(r['geometry']));p=np.c_[X(a[:,0]),Y(a[:,1])];one=0
    for q in r['access_restrictions'] or []:
        w=q.get('when') or {}
        if q['access_type']=='denied' and w.get('heading') and not w.get('mode') and not w.get('using') and not w.get('vehicle'):one=1 if w['heading']=='backward' else -1
    bridge=any(v in('is_bridge','is_tunnel') for f in(r['road_flags'] or []) for v in f['values'])
    L=sh.LineString(p);E.append(dict(L=L,c=RANK[r['class']],one=one,br=bridge,n=(r['names'] or {}).get('primary') or '',k=[(k['connector_id'],k['at']) for k in r['connectors']]))
cnt=collections.Counter()
for e in E:
    for i,(k,at) in enumerate(e['k']):cnt[k]+=1 if at in(0,1) else 2
out=[];pos={}
for e in E:
    k=[q for q in e['k'] if cnt[q[0]]>2 or q[1] in(0,1)];k.sort(key=lambda q:q[1])
    for (a,s),(b,t) in zip(k,k[1:]):
        if t-s<1e-9:continue
        g=sh.ops.substring(e['L'],s,t,normalized=True) if hasattr(sh,'ops') else None
        c=sh.get_coordinates(g).round(2).tolist()
        if e['one']<0:a,b,c=b,a,c[::-1]
        out.append([a,b,c,e['c'],abs(e['one']),int(e['br']),e['n']]);pos[a]=c[0];pos[b]=c[-1]
json.dump(out,open(W+'streets.json','w'));m=[o for o in out if o[3]>1]
print(len(out),'pieces, main',len(m),'km',round(sum(sh.LineString(o[2]).length for o in m)/1000),'one-way',sum(o[4] for o in m))
