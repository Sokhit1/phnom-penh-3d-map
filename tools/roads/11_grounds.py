"""Building grounds, step 11: makes one full surface of the plots.
Usage, from tools/: python3 roads/11_grounds.py WORK SEGMENTS.pkl     after "grounds.mjs dump"; the area and the rules are in style.json, under grounds.
The asphalt of most service roads into plots was removed earlier, but their footpath edges stayed and still looked like narrow roads.
This step takes these edges away and closes the gap in the street's own footpath where the service road began.
Service roads that still have asphalt go too when they have no name, are no alley and touch the streets at one place only. Every other road stays.
WORK/grounds-roads.json lists what was removed and the service roads that stay, to check by hand."""
import sys,json,os,pickle,collections,multiprocessing as mp
import numpy as np,shapely as sh
W=sys.argv[1]+'/';HERE=os.path.dirname(os.path.abspath(__file__))+'/';S=json.load(open(HERE+'style.json'))['grounds'];KERB,WIDE,LIP=.2,2.,.3;PAVING=10;NONE=sh.Polygon()
keepOut=sh.union_all([sh.box(*b) for b in S['keepOut']]+[sh.Point(x,y).buffer(r) for x,y,r in S['keepOutRound']]);AREA=sh.union_all([sh.box(*b) for b in S['area']]).difference(keepOut);FOOT=sh.box(*S['footpaths']).difference(keepOut);sh.prepare(AREA)
T=np.fromfile(W+'ground.f32','f4').reshape(-1,3,3).astype(float);I=np.fromfile(W+'ground.i32','i4').reshape(-1,2);files=json.load(open(W+'ground.json'));kind=np.array([f[0] for f in files])[I[:,0]]
lo,hi=T.min(1),T.max(1);b=AREA.buffer(400).bounds;near=(hi[:,0]>b[0])&(lo[:,0]<b[2])&(hi[:,1]>b[1])&(lo[:,1]<b[3])
def part(k):
    p=sh.polygons(T[k][:,[0,1,2,0],:2]);return sh.union_all(sh.make_valid(p[sh.area(p)>1e-6]),grid_size=1/1024)
def merged(mask,pool):
    k=np.flatnonzero(mask);k=k[np.lexsort((lo[k,1],np.floor(lo[k,0]/150)))];return sh.union_all(pool.map(part,np.array_split(k,32),chunksize=1),grid_size=1/1024)
pieces=lambda g:[p for p in sh.get_parts(g) if p.geom_type=='Polygon'];union=lambda l:sh.union_all(list(l)) if len(l) else NONE
# local metres of the map, from longitude and latitude
px=lambda a:np.c_[((a[:,0]+180)/360*16384-12963.5)*2396-8700,(7662.5-8192+8192/np.pi*np.arcsinh(np.tan(np.radians(a[:,1]))))*2396-1170]
STREET={'motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street'}
G=1/64;snap=lambda g:sh.set_precision(g,G)
def faces(g):return [sh.get_coordinates(t)[:3] for t in sh.get_parts(sh.constrained_delaunay_triangles(snap(g))) if t.area>1e-5]
def cut(t,zone):
    """the parts of the triangle t outside the zone, or None when nothing changes"""
    p=t[:,:2];n=np.cross(t[1]-t[0],t[2]-t[0]);s=sh.Polygon(p)
    if abs(n[2])>1e-4*max(1e-9,np.abs(n).max()) and s.area>1e-5:
        if not zone.intersects(s):return None
        left=s.difference(zone)
        if left.area>s.area-1e-4:return None
        out=[]
        for q in faces(left):
            z=t[0,2]-(n[0]*(q[:,0]-p[0,0])+n[1]*(q[:,1]-p[0,1]))/n[2];o=np.c_[q,np.clip(z,t[:,2].min(),t[:,2].max())]
            if ((o[1,0]-o[0,0])*(o[2,1]-o[0,1])-(o[1,1]-o[0,1])*(o[2,0]-o[0,0])>0)!=(n[2]>0):o=o[::-1]
            out.append(o)
        return out
    i,j=max(((0,1),(1,2),(2,0)),key=lambda e:np.hypot(*(p[e[0]]-p[e[1]])));L=np.hypot(*(p[j]-p[i])) # a wall: cut along its length
    if L<1e-6:return [] if zone.contains(sh.Point(p[0])) else None
    line=sh.LineString([p[i],p[j]])
    if not zone.intersects(line):return None
    left=line.difference(zone)
    if left.length>L-1e-3:return None
    d=(p[j]-p[i])/L;w=np.c_[(p-p[i])@d,t[:,2]];wall=sh.Polygon(w);out=[]
    if wall.area<1e-7:return []
    for s in sh.get_parts(left):
        if s.length<.01:continue
        u=(sh.get_coordinates(s)-p[i])@d;q=wall.intersection(sh.box(u.min(),-9,u.max(),9))
        for f in sh.get_parts(sh.constrained_delaunay_triangles(q)):
            c=sh.get_coordinates(f)[:3];o=np.c_[p[i]+c[:,:1]*d,c[:,1]]
            if np.dot(np.cross(o[1]-o[0],o[2]-o[0]),n)<0:o=o[::-1]
            out.append(o)
    return out

def grid(g,step=40):
    """the zone in small pieces, so that each triangle meets only a few of them"""
    out=[];todo=pieces(g)
    while todo:
        p=todo.pop();x0,y0,x1,y1=p.bounds
        if max(x1-x0,y1-y0)<=step:out.append(p);continue
        x,y=((x0+x1)/2,y1) if x1-x0>y1-y0 else (x1,(y0+y1)/2);todo+=pieces(sh.clip_by_rect(p,x0,y0,x,y))+(pieces(sh.clip_by_rect(p,x,y0,x1,y1)) if x<x1 else pieces(sh.clip_by_rect(p,x0,y,x1,y1)))
    return out
def cuts(ids):
    out=[]
    for i in ids:
        g=I[i,1]==PAVING;l=(goneL if g else spareL)[(goneT if g else spareT).query(sh.box(*lo[i,:2],*hi[i,:2]))]
        c=cut(T[i],sh.union_all(l)) if len(l) else None
        if c is not None:out.append([int(i),[np.round(q,4).tolist() for q in c]])
    return out
def straight(street,c,R):
    """what is cut off when the street gets a straight edge through the circle around c"""
    x,y=c.x,c.y;out=[];local=sh.make_valid(sh.clip_by_rect(street,x-R-15,y-R-15,x+R+15,y+R+15))
    for p in pieces(local):
        if p.distance(c)>R:continue
        for r in [p.exterior,*p.interiors]:
            q=sh.get_coordinates(sh.segmentize(r,.4))[:-1];k=sh.distance(sh.points(q),c)>R
            if not k.all() and k.sum()>3:out+=pieces(sh.make_valid(sh.Polygon(q)).symmetric_difference(sh.make_valid(sh.Polygon(q[k]))).intersection(p).buffer(.01))
    whole=lambda g:len([q for q in pieces(g.buffer(-1)) if q.area>1])
    return [q for q in out if .02<q.area<16 and whole(local.difference(q.buffer(.02)))==whole(local)]
def halfWidth(line,j,side,asphalt):
    """from the middle line to the edge of the asphalt on the side of the point `side`, next to the junction j"""
    d=line.project(j);w=[]
    for e in (-26,-22,-18,-14,14,18,22,26):
        if not 1<d+e<line.length-1:continue
        p,q=(np.array(line.interpolate(d+e+f).coords[0]) for f in (-.5,.5));u=(q-p)/np.hypot(*(q-p));n=np.array([-u[1],u[0]]);m=(p+q)/2
        if n@(np.array(side.coords[0])-m)<0:n=-n
        ray=sh.LineString([m,m+n*30]).intersection(asphalt)
        w+=[r.length for r in sh.get_parts(ray) if r.distance(sh.Point(m))<.5]
    return float(np.percentile(w,35)) if w else 4.
def wall(street,mouth,d,z0,z1,side):
    """upright face along the line at the distance d from the street"""
    out=[]
    for l in sh.get_parts(sh.line_merge(street.buffer(d).boundary.intersection(mouth)) if d else sh.line_merge(street.boundary.intersection(mouth))):
        c=sh.get_coordinates(l)
        for p,q in zip(c,c[1:]):
            if np.hypot(*(q-p))<.01:continue
            m=(p+q)/2;u=(q-p)/np.hypot(*(q-p));n=np.array([-u[1],u[0]])*.03;out_=street.distance(sh.Point(m+n))>street.distance(sh.Point(m-n));p_,q_=(p,q) if out_==(side<0) else (q,p) # faces the street (side -1) or the plot (1)
            a,b,e,f=[*p_,z0],[*q_,z0],[*q_,z1],[*p_,z1];out+=[np.array([a,b,e]),np.array([a,e,f])]
    return out
def parallel(a,b,j):
    """True when the two lines have the same direction near the point j"""
    u=[]
    for l in (a,b):
        d=l.project(j);p,q=(np.array(l.interpolate(v).coords[0]) for v in (max(0,d-8),min(l.length,d+8)));u.append((q-p)/max(1e-6,np.hypot(*(q-p))))
    return abs(u[0]@u[1])>.82
def main():
    global goneL,goneT,spareL,spareT
    B=np.fromfile(W+'ground-base.f32','f4').reshape(-1,3,3)[:,[0,1,2,0],:2].astype(float);B=sh.polygons(B[(B[:,:,0].max(1)>b[0])&(B[:,:,0].min(1)<b[2])&(B[:,:,1].max(1)>b[1])&(B[:,:,1].min(1)<b[3])]);low=sh.union_all(sh.make_valid(B[sh.area(B)>1e-6]),grid_size=1/1024)
    with mp.get_context('fork').Pool(4) as pool:
        asphalt=sh.union_all([merged(near&(kind=='g')&(I[:,1]!=PAVING),pool),low.buffer(0)],grid_size=1/1024).buffer(.02).buffer(-.02);paving=merged(near&(kind=='g')&(I[:,1]==PAVING)&(lo[:,2]>.2),pool)
    sh.prepare(asphalt);lines=[];at=collections.defaultdict(set);box=sh.box(*b)
    for e in pickle.load(open(sys.argv[2],'rb')):
        l=sh.LineString(px(sh.get_coordinates(sh.from_wkb(e['geometry']))))
        if e['subtype']!='road' or not l.intersects(box) or e['class'] not in STREET|{'service'}:continue
        for c in e['connectors']:at[c['connector_id']].add(len(lines))
        p=sh.points(sh.get_coordinates(sh.segmentize(l,2)));lines.append(dict(l=l,street=e['class'] in STREET,name=(e['names'] or {}).get('primary'),alley=e.get('subclass')=='alley',closed=any(x['access_type']=='denied' for x in e['access_restrictions'] or []),con=[c['connector_id'] for c in e['connectors']],p=p,on=asphalt.contains(p),inside=AREA.contains(l.interpolate(l.length/2))))
    tree=sh.STRtree([l['l'] for l in lines if l['street']])
    for l in lines:
        if l['street']:l['black']=True;continue
        far=np.array([len(tree.query(q,'dwithin',8))==0 for q in l['p']]);l['black']=(far&l['on']).sum()*2>max(10,(.4 if l['name'] else .75)*2*far.sum())
    also,keep=([sh.Point(q) for q in S[k]] for k in ('alsoRemove','alsoKeep'))
    for l in lines:l['go']=not l['street'] and l['inside'] and l['black'] and (any(l['l'].distance(q)<3 for q in also) or not (l['name'] or l['alley'] or any(l['l'].distance(q)<3 for q in keep)))
    # groups of these roads: gone when they touch the other streets at one place only
    seen=set();unclear=[]
    for i,l in enumerate(lines):
        if not l['go'] or i in seen:continue
        group,todo=[],[i];seen.add(i)
        while todo:
            k=todo.pop();group.append(k)
            for c in lines[k]['con']:
                for q in at[c]:
                    if lines[q]['go'] and q not in seen:seen.add(q);todo.append(q)
        touch={c for k in group for c in lines[k]['con'] if any(lines[q]['black'] and not lines[q]['go'] for q in at[c])}
        if len(touch)>1 and not any(lines[k]['l'].distance(q)<3 for k in group for q in also):
            for k in group:lines[k]['go']=False;unclear.append(k)
    removed=[l for l in lines if l['go']];kept=[l for l in lines if l['black'] and not l['go']];keptT=sh.STRtree([l['l'] for l in kept])
    r=2.2;street=asphalt.buffer(-r).buffer(r*1.02).intersection(asphalt);street=union([p for p in pieces(street) if p.area>150]+[asphalt.intersection(union([l['l'].buffer(6) for l in kept]))])
    cutOff=[]
    for l in removed:
        body=[];road=l['l'].buffer(9);ahead=set() # ahead: streets that go straight on into this road; the street across gives the edge
        for c in l['con']:
            own=[q for q in at[c] if lines[q]['black'] and not lines[q]['go']]
            if not own:continue
            j=min((sh.Point(p) for p in l['l'].coords),key=lambda p:sum(lines[q]['l'].distance(p) for q in own));across=[]
            for k in [kept[k] for k in keptT.query(j,'dwithin',15)]:
                if parallel(k['l'],l['l'],j):ahead.add(id(k))
                else:across.append(k)
            onward=[k for k in keptT.query(j,'dwithin',15) if id(kept[k]) in ahead]
            if not across:across=[lines[q] for q in own];ahead-={id(k) for k in across};onward=[]
            far=max((l['l'].interpolate(v) for v in (0,min(25,l['l'].length),max(0,l['l'].length-25),l['l'].length)),key=lambda p:min(p.distance(j),24))
            x=min((k['l'].interpolate(k['l'].project(j)) for k in across),key=j.distance)
            for k in onward: # the same street on the other side of the junction stays
                q=sh.get_coordinates(sh.segmentize(kept[k]['l'].intersection(j.buffer(45)),1));body+=[sh.LineString((u,v)).buffer(7,cap_style='flat') for u,v in zip(q,q[1:]) if 0<np.hypot(*(v-u))<1.5 and far.distance(sh.Point((u+v)/2))>far.distance(x)]
            for k in across:body.append(k['l'].intersection(j.buffer(45)).buffer(halfWidth(k['l'],k['l'].interpolate(k['l'].project(j)),far,asphalt)+.05))
        body+=[kept[k]['l'].difference(l['l'].buffer(1)).buffer(3.2) for k in keptT.query(l['l'],'dwithin',14) if id(kept[k]) not in ahead]
        cutOff.append(road.intersection(asphalt).difference(union(body)))
    cutOff=union(cutOff).buffer(-.1).buffer(.12) if cutOff else NONE
    street=union([p for p in pieces(street.difference(cutOff)) if p.area>30])
    # pieces of lanes that no longer touch any street go too
    body=sh.STRtree([l['l'] for l in kept if l['street'] or l['name']]);loose=[p for p in pieces(street) if p.area<3000 and AREA.contains(p) and not len(body.query(p,'intersects'))]
    if loose:
        loose=union(loose).buffer(.05);cutOff=union([cutOff,loose]);street=street.difference(loose)
        for l in lines:
            if not l['street'] and not l['name'] and l['black'] and not l['go'] and l['l'].intersection(loose).length>.5*l['l'].length:l['go']=True;removed.append(l)
        unclear=[k for k in unclear if not lines[k]['go']];kept=[l for l in kept if not l['go']]
    # middle lines of roads into plots without asphalt, now or after this step
    bareOf=lambda stays,over:sh.get_parts(union([l['l'].intersection(AREA) for l in lines if not l['street'] and (l['black'] and not l['go'])==stays]).difference(over))
    dead=union([d for d in [*bareOf(False,street),*bareOf(True,union([street,asphalt.buffer(.5)]))] if d.length>2]);bare=union([l['l'] for l in lines if l['street'] and not l['on'].all()]).difference(asphalt.buffer(3)).buffer(12)
    lost=paving.difference(street.buffer(WIDE+.15)).buffer(-.05).buffer(.05).intersection(dead.buffer(12)).difference(bare).intersection(AREA);lost=[p for p in pieces(lost) if p.area>.5];strips=union(lost);sh.prepare(strips)
    print('roads with asphalt removed',len(removed),'edges to remove m2',round(strips.area))
    # the street edge still bends into the plot where a road began: fill these small notches, but not a real street
    plot=AREA.difference(street);where=dead.buffer(16);notch=[]
    for R in (9,40):notch+=[p for p in pieces(plot.intersection(dead.buffer(60)).buffer(R,quad_segs=32).buffer(-R,quad_segs=32).difference(plot).intersection(AREA).intersection(where).buffer(-.02).buffer(.03)) if .2<p.area<(70 if R<20 else 30) and p.distance(strips)<4]
    notch+=[p.buffer(.03) for p in pieces(street.difference(street.buffer(-3).buffer(3.02,quad_segs=16)).intersection(where).intersection(AREA)) if p.area>.1 and p.distance(strips)<5]
    lanes=union([l['l'].buffer(2.6) for l in kept]);close=strips.buffer(14);notch=[q for p in notch for q in pieces(p.intersection(close).buffer(-.04).buffer(.05)) if q.area>.15 and q.intersection(lanes).area<.1*q.area]
    street=street.difference(union(notch))
    gaps=lambda s:[g for g in pieces(s.buffer(WIDE).difference(s).intersection(FOOT).intersection(where).difference(paving.buffer(.05)).buffer(-.12).buffer(.12)) if g.area>.6]
    bend=[]
    for g in gaps(street):
        if g.distance(strips)<6:
            x0,y0,x1,y1=g.bounds;q=[q for q in straight(street,g.centroid,np.hypot(x1-x0,y1-y0)/2+2.5) if q.intersection(lanes).area<.1*q.area];notch+=q;bend+=q
    street=union([p for p in pieces(street.difference(union(bend).buffer(.02))) if p.area>30]);sh.prepare(street);notchT=sh.STRtree(notch)
    mouth=union([g.buffer(1.1,join_style='mitre') for g in gaps(street) if g.distance(strips)<6 or len(notchT.query(g,'dwithin',1))]).intersection(FOOT);sh.prepare(mouth)
    line=dead.buffer(7).difference(bare).intersection(AREA);ring=street.buffer(WIDE+.3).difference(street)
    gone=union([line,strips.buffer(.3)]).difference(street.buffer(WIDE+.15)).union(mouth.intersection(ring))
    spare=union([line,cutOff,*[p.buffer(.05) for p in notch]]).intersection(AREA).difference(street.buffer(.01))
    if len(sys.argv)>3:pickle.dump(dict(asphalt=asphalt,paving=paving,street=street,mouth=mouth,gone=gone,spare=spare,strips=strips,dead=dead,removed=[l['l'] for l in removed],unclear=[lines[k]['l'] for k in unclear]),open(sys.argv[3],'wb'))
    goneL,spareL=(np.array(grid(z),dtype=object) for z in (gone,spare));goneT,spareT=sh.STRtree(goneL),sh.STRtree(spareL)
    boxes=sh.box(lo[:,0],lo[:,1],hi[:,0],hi[:,1]);hit=np.zeros(len(T),bool);pav=I[:,1]==PAVING;k=np.flatnonzero(near)
    for t,m in ((goneT,pav),(spareT,~pav)):
        q=k[m[k]];hit[q[np.unique(t.query(boxes[q],'intersects')[0])]]=True
    with mp.get_context('fork').Pool(4) as pool:swap=[c for l in pool.map(cuts,np.array_split(np.flatnonzero(hit),64),chunksize=1) for c in l]
    count=collections.Counter('paving' if I[i,1]==PAVING else 'paint' if 11<I[i,1]<17 else 'asphalt' for i,_ in swap)
    # new footpath in the gaps, with the same shape as the old one; each piece goes into the tile that has the footpath next to it
    add=collections.defaultdict(list);flat=lambda g,z:[np.c_[q if (q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[1,1]-q[0,1])*(q[2,0]-q[0,0])>0 else q[::-1],[z]*3] for q in faces(g)] if g.area>1e-3 else []
    mid=T.mean(1);home={s:np.flatnonzero(near&pav&(kind==s)) for s in 'go'};whole=street;n=0
    for m in pieces(mouth):
        x0,y0,x1,y1=m.bounds;st=sh.make_valid(sh.clip_by_rect(whole,x0-9,y0-9,x1+9,y1+9));n+=1
        band=lambda a,c:st.buffer(c).difference(st.buffer(a) if a else st).intersection(m)
        top=flat(band(KERB,WIDE),.265)+flat(band(0,KERB),.3);lip=flat(st.difference(st.buffer(-LIP)).intersection(m.buffer(LIP)),.128)
        new=dict(g=top+lip+wall(st,m,0,.1,.3,-1)+wall(st,m,KERB,.265,.3,1)+wall(st,m,WIDE,-.1,.265,1),o=top)
        for s in 'go':
            h=home[s];c=m.centroid;h=h[np.argsort(np.hypot(mid[h,0]-c.x,mid[h,1]-c.y))[:30]];f=collections.Counter(I[h,0].tolist()).most_common(1)[0][0]
            for q in new[s]:add[f].append([PAVING,np.round(q,4).tolist()])
    json.dump(dict(swap=swap,add=add),open(W+'grounds.json','w'))
    row=lambda l:dict(name=l['name'],metres=round(l['l'].length),closed=l['closed'],alley=l['alley'],at=[round(v) for v in l['l'].interpolate(l['l'].length/2).coords[0]])
    stay=[l for l in lines if l['black'] and not l['go'] and not l['street'] and l['inside']]
    json.dump(dict(removed=[row(l) for l in removed],twoEntrances=[row(lines[k]) for k in unclear],named=[row(l) for l in stay if l['name']],alleys=[row(l) for l in stay if l['alley'] and not l['name']]),open(W+'grounds-roads.json','w'),ensure_ascii=False,indent=1)
    print('gaps closed',n,'changed triangles',dict(count),'asphalt removed m2',round(asphalt.intersection(spare).area),'roads that stay: two entrances',len(unclear),'named',sum(bool(l['name']) for l in stay),'alleys',sum(l['alley'] and not l['name'] for l in stay))
if __name__=='__main__':main()
