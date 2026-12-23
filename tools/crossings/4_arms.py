# Zebras at crosswalk signs, step 4: at every junction with a crosswalk sign, a zebra on each street arm that shows none.
# Appends to src/map/crossings.js. Run step 1 again first, with the rows of step 2 in place, so that WORK/dump.json holds them.
# Usage, from the repository folder: python3 tools/crossings/4_arms.py WORK      Needs numpy and shapely 2.1.
import json,math,re,sys
W0=sys.argv[1];FIT=open('tools/crossings/2_fit.py').read();FILE='src/map/crossings.js'
# Only paint that visitors see by default counts.
D=json.load(open(W0+'/dump.json'));D['shown']=[r for r in D['shown'] if not r[1].startswith('before') and not r[1].endswith('+old')]
have0=json.loads('['+re.search(r'crossings=\[(.*)\n\];',open(FILE).read(),re.S).group(1)+']')
# First the signs themselves, with the code of step 2 (its last line, which writes the file, is left out).
FIT=FIT.replace("D=json.load(open(sys.argv[1]+'/dump.json'));","");exec(FIT[:FIT.rindex("open('src/map/crossings.js','w')")])
signs=[r for r in rows if not any(abs(r[0]-o[0])+abs(r[1]-o[1])<3 for o in have0)]
def rect(p,a,L,w,g=0):
    u=np.array([math.cos(a),math.sin(a)]);n=np.array([-u[1],u[0]])*L/2;u=u*(w/2+g);return sh.Polygon([p+u+n,p+u-n,p-u-n,p-u+n])
R=np.array(D['road']).reshape(-1,3,3);RP=sh.make_valid(sh.polygons(np.concatenate([R[:,:,:2],R[:,:1,:2]],1)));RT=sh.STRtree(RP)
for r in signs:
    a=math.atan2(r[3],r[2]);SG.append(dict(p=np.array(r[:2]),a=a,len=r[4]-.5,w=3.,z=r[5]));Sr.append(rect(np.array(r[:2]),a,r[4]-.5,3))
ST=sh.STRtree(Sr);ed=[(a,b,np.array(p),c,t) for a,b,p,c,t in json.load(open(W0+'/roads.json'))]
from shapely import LineString as LS,Point as Pt
par={}
def f(q):
    par.setdefault(q,q)
    while par[q]!=q:par[q]=par[par[q]];q=par[q]
    return q
deg=collections.Counter(q for e in ed for q in e[:2]);pos={}
for e in ed:pos[e[0]]=e[2][0];pos[e[1]]=e[2][-1]
Ln=[LS(e[2]).length for e in ed]
for e,l in zip(ed,Ln):
    if l<16 and deg[e[0]]>2 and deg[e[1]]>2:par[f(e[0])]=f(e[1])
cl=collections.defaultdict(list);arm=collections.defaultdict(list)
for q in pos:cl[f(q)].append(q)
for e,l in zip(ed,Ln):
    if e[4]:continue
    a,b=f(e[0]),f(e[1])
    if a==b and l<40:continue
    arm[a].append((e[2],l,e[3]));arm[b].append((e[2][::-1],l,e[3]))
J=[c for c in arm if len(arm[c])>=3];NP=np.array([pos[q] for c in J for q in cl[c]]);NC=[c for c in J for q in cl[c]]
sig=collections.defaultdict(list)
for k,s in enumerate(S):
    d=np.hypot(*(NP-s[:2]).T)
    for i in np.where(d<40)[0]:sig[NC[i]].append(k)
planned=lambda p:130<p[0]<1290 and -1500<p[1]<-600
P=np.array([r[0] for r in D['shown']]).reshape(-1,3,3)[:,:,:2];PG=sh.make_valid(sh.polygons(np.concatenate([P,P[:,:1]],1)));PT=sh.STRtree(PG)
MC=np.array([r[3] for r in D['shown']]);
conf=lambda r:sum(PG[j].intersection(r).area for j in PT.query(r,'intersects'))
yel=lambda r:sum(PG[j].intersection(r).area for j in PT.query(r,'intersects') if MC[j] in YC)
YC={13,15,16}
def dup(r,a,c):
    u=np.array([math.cos(a),math.sin(a)]);R2=sh.Polygon(sh.get_coordinates(r)[:4]);big=sh.union_all([sh.transform(r,lambda q,o=o:q+u*o) for o in range(-5,6,1)])
    return any(abs(math.sin(SG[j]['a']-a))<.4 and Sr[j].intersection(big).area>.35*min(Sr[j].area,r.area) for j in ST.query(big)) or any(abs(math.sin(t['a']-a))<.4 and t['r'].intersection(big).area>.35*min(t['r'].area,r.area) for t in new if abs(t['c'][0]-c[0])<45 and abs(t['c'][1]-c[1])<45)
new=[];why=collections.Counter()
for c in J:
    if c not in sig:continue
    ctr=np.mean([pos[q] for q in cl[c]],0)
    if planned(ctr):continue
    why['junctions']+=1
    for pl,l,k in arm[c]:
        why['arms']+=1;L=LS(pl);smax=min(34,l*.5 if l<60 else 34)
        m=L.interpolate(min(l,14));m2=L.interpolate(min(l,22))
        A=road(m,45)
        if A.is_empty or min(A.distance(m),A.distance(m2))>1.2:why['arm not in model']+=1;continue
        def at(s):
            p=np.array(L.interpolate(s).coords[0]);q=np.array(L.interpolate(max(0,s-2)).coords[0]);r=np.array(L.interpolate(min(l,s+2)).coords[0]);d=r-q;return p,math.atan2(d[1],d[0])
        seg=LS([at(s)[0] for s in np.arange(0,min(l,36)+.1,1)]).buffer(1.5,cap_style='flat')
        hit=False
        for rs,gs,tr in((Sr,SG,ST),):
            for i in tr.query(seg,'intersects'):
                s=L.project(Pt(gs[i]['p']));a=at(min(s,l))[1]
                if abs(math.sin(gs[i]['a']-a))<.5:hit=True
        if hit:why['has']+=1;continue
        # clear width along the arm
        W={}
        for s in np.arange(2,min(l-1,34),.5):
            p,a=at(s);sp=[q for q in span(A,p,a) if q[0]<1.5 and q[1]>-1.5]
            if sp:W[s]=(max(sp,key=lambda q:q[1]-q[0]),p,a)
        if len(W)<4:why['no width']+=1;continue
        wd={s:v[0][1]-v[0][0] for s,v in W.items()};ref=np.percentile(list(wd.values()),30)
        ok=[s for s in wd if wd[s]<=ref*1.12+.3 and s<=max(smax,6)]
        done=None;isdup=False
        for lim,far in((.3,14),(1.2,14),(.3,20)):
          for s in ok:
            if s+1.7>far:continue
            cs=s+1.7
            if cs+1.6>l-1.5 or cs not in wd and round(cs*2)/2 not in wd:continue
            z=round(cs*2)/2;q,p,a=W.get(z,(None,)*3)
            if q is None or wd[z]>ref*1.15+.4:continue
            n=np.array([-math.sin(a),math.cos(a)]);w=q[1]-q[0]
            if w>26:continue
            cc=p+n*(q[0]+q[1])/2;N=int(w+1e-6);
            if N<3:continue
            r=rect(cc,a,N-.5,3)
            if conf(r)>lim or lim>1 and yel(r)>.1:continue
            if dup(r,a,cc):isdup=True;break
            if any(t['r'].distance(r)<.8 for t in new if abs(t['c'][0]-cc[0])<40 and abs(t['c'][1]-cc[1])<40):continue
            if any(Sr[j].distance(r)<.8 for j in ST.query(r.buffer(1))):continue
            if A.buffer(.05).intersection(r).area<r.area-.8:continue
            done=(cc,a,N,r,z);break
          if done or isdup:break
        if isdup:why['same road already has']+=1;continue
        if not done:why['blocked']+=1;continue
        zr=zroad(Pt(done[0]));new.append(dict(c=done[0],a=done[1],N=done[2],r=done[3],s=done[4],z=zr,k=k,j=ctr));why['new']+=1
print(dict(why));
arms=[[round(float(q['c'][0]),2),round(float(q['c'][1]),2),round(math.cos(q['a']),4),round(math.sin(q['a']),4),int(q['N']),round(q['z']+.025,3)] for q in new]
f=lambda v:f'{v:g}' if abs(v)<1 or isinstance(v,int) else f'{v:.2f}'.rstrip('0').rstrip('.')
print('at signs',len(signs),'on other arms',len(arms));text=open(FILE).read().rstrip()
open(FILE,'w').write(text[:-3]+',\n// Signs on the widest boulevards, then the other arms of junctions with a sign.\n'+',\n'.join('['+','.join(map(f,r))+']' for r in signs+arms)+'\n];\n')
