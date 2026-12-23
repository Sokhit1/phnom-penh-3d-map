# Zebras at crosswalk signs, step 2: finds the signs without a zebra, fits one from kerb to kerb and writes src/map/crossings.js.
# Usage, from the repository folder: python3 tools/crossings/2_fit.py WORK      Needs numpy and shapely 2.1.
import sys
import json,math,collections,numpy as np,shapely as sh,time
t0=time.time();D=json.load(open(sys.argv[1]+'/dump.json'));S=np.array(D['signs'])
R=np.array(D['road']).reshape(-1,3,3);RP=sh.polygons(np.concatenate([R[:,:,:2],R[:,:1,:2]],1));RP=sh.make_valid(RP);RT=sh.STRtree(RP)
def bars(rows):
    out={}
    P=np.array([r[0] for r in rows]).reshape(-1,3,3)
    for i,t in enumerate(P):
        p=t[:,:2];d=[np.hypot(*(p[(k+1)%3]-p[k])) for k in range(3)];k=int(np.argmax(d));sh_=min(d)
        if not(.25<=sh_<=.68 and 1.75<=d[k]<=6.2):continue
        a,b,c=p[k],p[(k+1)%3],p[(k+2)%3];e=a if np.hypot(*(a-c))>np.hypot(*(b-c)) else b;L=np.hypot(*(e-c))
        if abs(d[k]**2-sh_**2-L*L)>.12:continue
        m=(a+b)/2;out[(round(m[0],1),round(m[1],1))]=(m[0],m[1],math.atan2(e[1]-c[1],e[0]-c[0])%math.pi,L,t[:,2].max(),i)
    return np.array(list(out.values())),P
def groups(B):
    T=sh.STRtree(sh.points(B[:,:2]));par=list(range(len(B)))
    def f(i):
        while par[i]!=i:par[i]=par[par[i]];i=par[i]
        return i
    for i,j in T.query(sh.points(B[:,:2]),'dwithin',1.3).T:
        if j<i:
            d=B[i,:2]-B[j,:2];da=abs(B[i,2]-B[j,2]);da=min(da,math.pi-da)
            if da<.1 and abs(d@[math.cos(B[i,2]),math.sin(B[i,2])])<.35 and abs(B[i,3]-B[j,3])<.5:par[f(i)]=f(j)
    G=collections.defaultdict(list)
    for i in range(len(B)):G[f(i)].append(i)
    out=[]
    for g in G.values():
        if len(g)<3:continue
        c=B[g];a=math.atan2(np.sin(2*c[:,2]).sum(),np.cos(2*c[:,2]).sum())/2;u=np.array([math.cos(a),math.sin(a)]);n=np.array([-u[1],u[0]]);T=c[:,:2]@n
        p=n*(T.min()+T.max())/2+u*np.median(c[:,:2]@u);out.append(dict(p=p,a=a,len=T.max()-T.min()+.5,w=float(np.median(c[:,3])),z=float(np.median(c[:,4]))))
    return out
def rect(p,a,L,w,g=0):
    u=np.array([math.cos(a),math.sin(a)]);n=np.array([-u[1],u[0]])*L/2;u=u*(w/2+g);return sh.Polygon([p+u+n,p+u-n,p-u-n,p-u+n])
SB,_=bars([r for r in D['shown'] if r[3] in(12,14)]);SG=groups(SB);RB,_=bars(D['raw']);RG=groups(RB);print('shown zebras',len(SG),'raw',len(RG))
Sr=[rect(g['p'],g['a'],g['len'],g['w']) for g in SG];Rr=[rect(g['p'],g['a'],g['len'],g['w']) for g in RG];ST=sh.STRtree(Sr);RTg=sh.STRtree(Rr)
def nearest(T,rs,p,r=30,a=None,gs=None):
    c=T.query(p,'dwithin',r)
    if a is not None:c=[i for i in c if abs(math.sin(gs[i]['a']-a))<.42]
    return min(((rs[i].distance(p),i) for i in c),default=(99,-1))
have=[];miss=[]
for k,s in enumerate(S):
    d,_=nearest(ST,Sr,sh.Point(s[:2]),30,math.atan2(s[3],s[2]),SG);(have if d<6 else miss).append(k)
print('signs',len(S),'with zebra',len(have),'without',len(miss))
def road(p,r=36):
    c=RT.query(p,'dwithin',r);return sh.union_all(RP[c],grid_size=.01).buffer(.05) if len(c) else sh.Polygon()
def zroad(p):
    # Top road surface, but not a bridge above it.
    c=RT.query(p,'dwithin',.3)
    if not len(c):return None
    v=R[c][:,:,2].max(1);return float(v[v<v.min()+1.5].max())
def span(A,p,a,reach=26):
    n=np.array([-math.sin(a),math.cos(a)]);g=[x for x in sh.get_parts(sh.LineString([p-n*reach,p+n*reach]).intersection(A)) if x.geom_type=='LineString' and x.length>2.5]
    return [sorted([(np.array(q)-p)@n for q in (x.coords[0],x.coords[-1])]) for x in g]
new=[];why=collections.Counter();fail=[]
for k in miss:
    s=S[k];P=sh.Point(s[:2]);A=road(P)
    if A.is_empty:why['no road']+=1;fail.append((round(s[0]),round(s[1]),'no road'));continue
    a0=math.atan2(s[3],s[2]);d,i=nearest(RTg,Rr,P,8,a0,RG);cand=[]
    if d<7:
        g=RG[i];cand=[(g['p'],g['a'],'traced',g['z'])]
    else:
        for o in(0,2,-2,4,-4,6,-6,8,-8):cand.append((s[:2]+o*np.array([math.cos(a0),math.sin(a0)]),a0,'fitted',None))
    ok=None
    for p,a,src,z in cand:
        sp=span(A,p,a);n=np.array([-math.sin(a),math.cos(a)])
        if not sp:continue
        sp.sort(key=lambda q:max(q[0],-q[1],0));q=sp[0]
        if max(q[0],-q[1],0)>5:continue
        if src=='traced' and q[1]-q[0]>RG[i]['len']+6:q=[-RG[i]['len']/2,RG[i]['len']/2]
        if q[1]-q[0]>24 and src=='fitted':continue
        parts=[q]+[x for x in sp[1:] if 0<max(x[0]-q[1],q[0]-x[1])<4.5 and x[1]-x[0]<16]
        ok=[(p+n*(x[0]+x[1])/2,a,x[1]-x[0]-.5,src,z) for x in parts];break
    if not ok:why['no clear span']+=1;fail.append((round(s[0]),round(s[1]),'no span'));continue
    for c,a,L,src,z in ok:
        if L<2.5:continue
        r=rect(c,a,L,3)
        if any(r.intersection(Sr[j]).area>.5 for j in ST.query(r)):why['part overlaps shown']+=1;continue
        if any((r.intersection(q['r']).area>.4 or (r.distance(q['r'])<1.0 and abs(math.sin(a-q['a']))<.3)) for q in new if abs(q['c'][0]-c[0])<40 and abs(q['c'][1]-c[1])<40):why['shared with other sign']+=1;continue
        zr=zroad(sh.Point(c));new.append(dict(c=c,a=a,L=L,src=src,z=zr,zm=z,r=r,k=k));why[src]+=1
print(dict(why));print('new rows',len(new));
print('fail',len(fail),fail[:20]);print('len',np.percentile([q['L'] for q in new],[0,10,50,90,100]))
print('z road vs traced paint',collections.Counter((round(q['z'],2) if q['z'] else None,round(q['zm'],2)) for q in new if q['zm']).most_common(12))
cov=collections.Counter()
for k in miss:
    p=sh.Point(S[k][:2]);cov['ok' if any(q['r'].distance(p)<8 for q in new if abs(q['c'][0]-p.x)<40) else 'far']+=1
print('signs whose own zebra is missing',len(miss));print('missing signs now covered',cov,round(time.time()-t0,1),'s')
P=np.array([r[0] for r in D['shown']]).reshape(-1,3,3)[:,:,:2];g=sh.make_valid(sh.polygons(np.concatenate([P,P[:,:1]],1)));T=sh.STRtree(g)
R=R[:,:,:2];rp=sh.make_valid(sh.polygons(np.concatenate([R,R[:,:1]],1)));RT=sh.STRtree(rp)
def rect(c,a,L,w=3):
    u=np.array([math.cos(a),math.sin(a)]);n=np.array([-u[1],u[0]])*L/2;u=u*w/2;return sh.Polygon([c+u+n,c+u-n,c-u-n,c-u+n])
conf=lambda r:sum(g[j].intersection(r).area for j in T.query(r,'intersects'))
off=lambda r:r.difference(sh.union_all(rp[RT.query(r,'intersects')]).buffer(.05)).area
rows=[];moved=drop=0;bad=0;allr=[]
for q in new:
    n=int(q['L']+.5+1e-6);L=n-.5;c=np.array(q['c'],float);a=q['a'];u=np.array([math.cos(a),math.sin(a)]);r=rect(c,a,L)
    if conf(r)>.3:
        o=next((o for o in(1.5,-1.5,3,-3,4.5,-4.5,6,-6) if conf(rect(c+u*o,a,L))<=.3 and off(rect(c+u*o,a,L))<.4),None)
        if o is None:drop+=1;print('dropped',c.round(),round(conf(r),1));continue
        c=c+u*o;moved+=1;r=rect(c,a,L)
    while n>2 and off(r)>.8:n-=1;L=n-.5;r=rect(c,a,L)
    if off(r)>.8:bad+=1;print('off road',c.round(),round(off(r),1));continue
    z=q['zm'] or q['z']+.025;rows.append([round(float(c[0]),2),round(float(c[1]),2),round(math.cos(a),4),round(math.sin(a),4),n,round(z,3)])
rows.sort();print(len(rows),'moved',moved,'dropped',drop,'off',bad)
open('src/map/crossings.js','w').write('// Zebras at crosswalk signs that had none: centre, traffic direction, stripe count and surface height, in local metres.\n// Fitted from kerb to kerb at the crossing beside each sign. Signs whose road is not in the model are left out.\nexport const crossings=[\n'+',\n'.join('['+','.join(f'{v:g}' if abs(v)<1 or isinstance(v,int) else f'{v:.2f}'.rstrip('0').rstrip('.') for v in r)+']' for r in rows)+'\n];\n')
