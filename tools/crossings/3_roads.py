# Zebras at crosswalk signs, step 3: street centre lines of central Phnom Penh, cut at every junction, for step 4.
# Usage: python3 tools/crossings/3_roads.py SEGMENTS.pkl WORK
# SEGMENTS.pkl: list of Overture Maps transportation segments (keys subtype, class, road_flags and w = WKT in degrees).
import collections,json,math,pickle,sys,numpy as np,shapely as sh
S=2396;X=lambda lon:((lon+180)/360*16384-12963.5)*S-8700
Y=lambda lat:(7662.5-8192+8192/math.pi*np.arcsinh(np.tan(np.radians(lat))))*S-1170
SKIP={'footway','pedestrian','steps','path','track','service','cycleway','bridleway','unknown',None}
E=[]
for r in pickle.load(open(sys.argv[1],'rb')):
    if r['subtype']!='road' or r['class'] in SKIP:continue
    g=sh.from_wkt(r['w'])
    if g.geom_type!='LineString':continue
    a=sh.get_coordinates(g);flags=[v for f in(r['road_flags'] or []) for v in f['values']]
    E.append(([tuple(p) for p in a.round(7)],np.c_[X(a[:,0]),Y(a[:,1])].round(2).tolist(),r['class'],any(f in('is_bridge','is_tunnel') for f in flags)))
seen=collections.Counter(p for e in E for p in e[0]);nodes={p for p in seen if seen[p]>1}|{q for e in E for q in(e[0][0],e[0][-1])}
name={p:i for i,p in enumerate(sorted(nodes))};out=[]
for ll,p,cls,bridge in E:
    i=0
    for j in range(1,len(ll)):
        if ll[j] in nodes:out.append([name[ll[i]],name[ll[j]],p[i:j+1],cls,bridge]);i=j
json.dump(out,open(sys.argv[2]+'/roads.json','w'));print(len(out),'street pieces')
