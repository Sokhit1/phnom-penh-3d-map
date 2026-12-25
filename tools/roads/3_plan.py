# Main road markings, step 3: plans the new paint of the main streets and picks the old paint that goes.
# Usage: python3 tools/roads/3_plan.py WORK [x0 y0 x1 y1 NAME]     Reads the files of steps 1 and 2. Sizes: style.json
# The whole city: python3 tools/roads/3_plan.py WORK all     (squares of 8 km, three at a time)
import collections,json,math,os,sys,time,numpy as np,shapely as sh
from PIL import Image,ImageDraw
from scipy.ndimage import grey_opening,median_filter,uniform_filter1d
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
if sys.argv[2:]==['all']:
    from concurrent.futures import ThreadPoolExecutor;import subprocess
    def one(b):
        r=subprocess.run([sys.executable,'-W','ignore',__file__,sys.argv[1],*map(str,(b[0],b[1],b[0]+8000,b[1]+8000)),f'{b[0]}_{b[1]}'],capture_output=True,text=True);print(b,(r.stdout.strip().split('\n')[-1] if not r.returncode else r.stderr[-600:]),flush=True);return r.returncode
    with ThreadPoolExecutor(2) as x:sys.exit(any(list(x.map(one,[(i,j) for i in range(-20000,20000,8000) for j in range(-20000,20000,8000)]))))
W=sys.argv[1]+'/';BOX=[float(v) for v in sys.argv[2:6]] or [-4000,-4000,4000,4000];NAME=sys.argv[6] if len(sys.argv)>6 else 'center'
S=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'style.json')));T0=time.time()
log=lambda *a:print(f'{time.time()-T0:5.1f}s',*a,flush=True)
STEP=4.;RES=.2;REACH=30.;TILE=400
# Areas that keep their own plan: the pilot area and the junction drawn from photos (detailJunction.js)
KEEP_BOX=[(130,-1500,1290,-600)];KEEP_ROUND=[(-377,170,45)]
HAND=[(-1005,-565,-698,-272)] # Street 182 x Street 161, drawn by hand in tools/markings/streets.mjs

# ---- what the map shows now
road=np.fromfile(W+'road.f32','f4').reshape(-1,3,3).astype(float);paint=np.fromfile(W+'paint.f32','f4').reshape(-1,3,3).astype(float)
info=np.fromfile(W+'paint.i32','i4').reshape(-1,6);names=json.load(open(W+'names.json'));med=np.fromfile(W+'median.f32','f4').reshape(-1,9).astype(float)
M=60
def near(t,m=M):a=t[...,0];b=t[...,1];return (a.max(1)>BOX[0]-m)&(a.min(1)<BOX[2]+m)&(b.max(1)>BOX[1]-m)&(b.min(1)<BOX[3]+m)
road=road[near(road)];pid=np.where(near(paint))[0];pid=pid if len(pid) else np.array([0]) # a square without old paint still gets lines
P=paint[pid];info=info[pid];tags=np.array([t or '' for t in names['tags']])[info[:,3]]
vr=np.char.startswith(tags.astype(str),'vr:')
def kept(q):
    q=np.asarray(q);r=np.zeros(len(q),bool)
    for a,b,c,d in KEEP_BOX+HAND:r|=(q[:,0]>a)&(q[:,0]<c)&(q[:,1]>b)&(q[:,1]<d)
    for x,y,d in KEEP_ROUND:r|=np.hypot(q[:,0]-x,q[:,1]-y)<d
    return r
# painted pieces: triangles that share corners. A filled bar with a neighbour at its side is part of a zebra
n=len(P);key=np.c_[np.repeat(info[:,0]*4096+info[:,1],3),np.round(P.reshape(-1,3)[:,:2]*50).astype(np.int64)]
v=np.unique(key,axis=0,return_inverse=True)[1].ravel();m=v.max()+1
comp=connected_components(coo_matrix((np.ones(3*n),(np.repeat(np.arange(n),3)+m,v)),shape=(m+n,m+n)),False)[1][m:];comp=np.unique(comp,return_inverse=True)[1];N=comp.max()+1
u,w=P[:,1,:2]-P[:,0,:2],P[:,2,:2]-P[:,0,:2];triS=np.abs(u[:,0]*w[:,1]-u[:,1]*w[:,0])/2;area=np.bincount(comp,triS)
q=P[:,:,:2].reshape(-1,2);c3=np.repeat(comp,3);cnt=np.bincount(c3);cen=np.c_[np.bincount(c3,q[:,0]),np.bincount(c3,q[:,1])]/cnt[:,None];z=q-cen[c3]
sxx,syy,sxy=(np.bincount(c3,z[:,a]*z[:,b]) for a,b in((0,0),(1,1),(0,1)));th=.5*np.arctan2(2*sxy,sxx-syy)
def extent(x):lo=np.full(N,1e9);hi=-lo;np.minimum.at(lo,c3,x);np.maximum.at(hi,c3,x);return lo,hi
# a rectangle of two triangles: its own long side is a better direction than the spread of the corners
e=P[:,[1,2,0],:2]-P[:,:,:2];l=np.hypot(e[...,0],e[...,1]);o=np.sort(l,1);side=np.argsort(l,1)[:,1];d=e[np.arange(n),side];first=np.full(N,-1);first[comp[::-1]]=np.arange(n)[::-1]
two=np.bincount(comp)==2;th[two]=np.arctan2(d[first[two],1],d[first[two],0])
a0,a1=extent(z[:,0]*np.cos(th)[c3]+z[:,1]*np.sin(th)[c3]);b0,b1=extent(z[:,1]*np.cos(th)[c3]-z[:,0]*np.sin(th)[c3]);L,Wd=a1-a0,b1-b0
sw=Wd>L;L,Wd=np.where(sw,Wd,L),np.where(sw,L,Wd);th=np.where(sw,th+np.pi/2,th);short=L<15;col=np.zeros(N,int);col[comp]=info[:,2]
bar=np.isin(col,(12,14))&(L>1.6)&(L<7.5)&(Wd>.3)&(Wd<.95)&(area/(L*Wd)>.85);ib=np.where(bar)[0];t=cKDTree(cen[ib]);zeb=np.zeros(N,bool)
for i,j in t.query_pairs(1.9):
    a,b=ib[i],ib[j];r=cen[b]-cen[a];g=(th[b]-th[a]+np.pi/2)%np.pi-np.pi/2
    if abs(g)<.25 and abs(r[0]*math.cos(th[a])+r[1]*math.sin(th[a]))<1.3 and abs(r[1]*math.cos(th[a])-r[0]*math.sin(th[a]))>.55:zeb[a]=zeb[b]=True
box=col==16;log(len(road),'asphalt',N,'painted pieces, zebra bars',zeb.sum())
Z=np.where(zeb)[0];
# ---- asphalt as a picture, 0.2 m a dot: 1 asphalt, 2 median, 4 zebra or yellow box
nx,ny=int((BOX[2]-BOX[0]+2*M+80)//TILE+1),int((BOX[3]-BOX[1]+2*M+80)//TILE+1);OX,OY=BOX[0]-M-40,BOX[1]-M-40;K=int(TILE/RES);G=np.zeros((nx,ny,K,K),np.uint8)
def draw(polys,bit):
    a=np.array([p.min(0) for p in polys]) if not isinstance(polys,np.ndarray) else polys.min(1);b=np.array([p.max(0) for p in polys]) if not isinstance(polys,np.ndarray) else polys.max(1)
    i0,j0=((a[:,0]-OX)//TILE).astype(int).clip(0,nx-1),((a[:,1]-OY)//TILE).astype(int).clip(0,ny-1);i1,j1=((b[:,0]-OX)//TILE).astype(int).clip(0,nx-1),((b[:,1]-OY)//TILE).astype(int).clip(0,ny-1)
    by=collections.defaultdict(list)
    for k in range(len(polys)):
        for i in range(i0[k],i1[k]+1):
            for j in range(j0[k],j1[k]+1):by[i,j].append(k)
    for (i,j),l in by.items():
        im=Image.new('1',(K,K));D=ImageDraw.Draw(im);o=np.array([OX+i*TILE,OY+j*TILE])
        for k in l:D.polygon(((polys[k]-o)/RES-.5).ravel().tolist(),fill=1)
        G[i,j]|=np.asarray(im).astype(np.uint8)*bit
draw(road[:,:,:2],1)
if len(med):
    a,b=med[:,0:2],med[:,4:6]
    k=(a[:,0]>BOX[0]-M)&(a[:,0]<BOX[2]+M)&(a[:,1]>BOX[1]-M)&(a[:,1]<BOX[3]+M)&(np.hypot(*(b-a).T)<6);a,b=a[k],b[k]
    f=(b-a)/np.maximum(np.hypot(*(b-a).T),1e-6)[:,None];s=np.c_[-f[:,1],f[:,0]]*.3
    if len(a):draw(np.stack([a+s,b+s,b-s,a-s],1),2)
draw(P[zeb[comp]][:,:,:2],4)
def look(q):
    x,y=(q[...,0]-OX)/RES,(q[...,1]-OY)/RES;i=x.astype(int);j=y.astype(int);ok=(x>=0)&(y>=0)&(i<nx*K)&(j<ny*K);i=np.where(ok,i,0);j=np.where(ok,j,0);return np.where(ok,G[i//K,j//K,j%K,i%K],0)
log('picture',G.nbytes>>20,'MB')

# ---- main streets as long lines
E=[];node=collections.defaultdict(list)
for a,b,c,rank,one,br,name in json.load(open(W+'streets.json')):
    c=np.array(c)
    if c[:,0].max()<BOX[0]-M or c[:,0].min()>BOX[2]+M or c[:,1].max()<BOX[1]-M or c[:,1].min()>BOX[3]+M:continue
    k=len(E);E.append(dict(a=a,b=b,c=c,r=rank,one=one,br=br,n=name));node[a].append((k,1));node[b].append((k,-1))
turn=lambda a:(a+math.pi)%(2*math.pi)-math.pi
# ---- sharp bends: an arc instead of a corner, on the middle line and on both road edges
def arc(p,q,w,T,m=8):
    """points of the arc that touches p-q and q-w, T metres from the corner q"""
    a=(p-q)/np.hypot(*(p-q));b=(w-q)/np.hypot(*(w-q));t=np.linspace(0,1,m+1)[:,None];g=math.acos(np.clip(-(a@b),-1,1))/2;k=math.cos(g);u=t*t;v=(1-t)**2;h=2*k*t*(1-t)
    return (v*(q+a*T)+h*q+u*(q+b*T))/(v+h+u) # exact circle, as a rational curve
slab=np.fromfile(W+'slab.f32','f4').reshape(-1,3,3).astype(float);slab=slab[near(slab)]
if len(slab):draw(slab[:,:,:2],16)
draw(P[np.isin(info[:,2],(12,14))&~zeb[comp]][:,:,:2],32)
halts=[];cuts=[];fills=[];corners=[];WS=np.arange(0,30.01,RES);bends=collections.Counter()
r2=road[:,:,:2];w_=abs((r2[:,1,0]-r2[:,0,0])*(r2[:,2,1]-r2[:,0,1])-(r2[:,1,1]-r2[:,0,1])*(r2[:,2,0]-r2[:,0,0]))>1e-3;tp=sh.polygons(r2[w_][:,[0,1,2,0]]);TT=sh.STRtree(tp);tz=road[w_][:,:,2].max(1)
def reach(p,n_):
    """exact distance from p to the road edge along n_"""
    l=sh.LineString([p,p+n_*30]);g=sh.intersection(l,tp[TT.query(l,'intersects')]);iv=sorted((min(d),max(d)) for d in (((sh.get_coordinates(x)-p)@n_).tolist() for x in g) if d);e=0.
    for a_,b_ in iv:
        if a_>e+.05:break
        e=max(e,b_)
    return e
def cross2(p,u,q,v):d=u[0]*v[1]-u[1]*v[0];r=q-p;return p+u*((r[0]*v[1]-r[1]*v[0])/d)
for e_ in E:
    if e_['r']<2 or e_['br'] or len(e_['c'])<3:continue
    c=e_['c'];o=[c[:1]]
    for p,q,w in zip(c,c[1:],c[2:]):
        a,b=q-p,w-q;la,lb=np.hypot(*a),np.hypot(*b)
        if min(la,lb)<4:o.append(q[None]);continue
        a,b=a/la,b/lb;g=turn(math.atan2(b[1],b[0])-math.atan2(a[1],a[0]))
        if not .07<abs(g)<1.3:o.append(q[None]);continue
        T=min(18,.48*la,.48*lb);o.append(arc(p,q,w,T));bends['bend']+=1;na,nb=np.array([-a[1],a[0]]),np.array([-b[1],b[0]])
        if T<3 or abs(g)<.1:continue
        for sd in(1,-1):
            # width beside both legs, a little away from the corner
            m=look(np.stack([q-a*T*.9+na*sd*WS[:,None],q+b*T*.9+nb*sd*WS[:,None]]));k=(m&1)>0;k[:,:4]|=k[:,4:5]
            if k.all(1).any() or not k[:,0].all():bends['wide']+=1;continue
            l1,l2=reach(q-a*T*.9,na*sd),reach(q+b*T*.9,nb*sd)
            if abs(l1-l2)>.8 or min(l1,l2)<1.5:bends['uneven']+=1;continue
            if (sd>0)==(g>0):l1-=.04;l2-=.04
            Kc=cross2(q+na*sd*l1,a,q+nb*sd*l2,b);out_=(sd>0)!=(g>0);A_,B_=Kc-a*T,Kc+b*T;bis=(b-a);bis/=np.hypot(*bis) # points into the bend
            if any(np.hypot(*(Kc-x))<8 for x in corners[-60:]) or kept(Kc[None])[0]:continue
            ar=arc(A_,Kc,B_,T);edge_=np.concatenate([A_+(Kc-A_)*np.linspace(0,1,9)[:,None],Kc+(B_-Kc)*np.linspace(0,1,9)[1:,None]]);nn_=np.r_[np.repeat([na*sd],9,0),np.repeat([nb*sd],8,0)];outside=look(edge_+nn_*.9);inside=look(edge_-nn_*.6)
            if ((outside&1)>0).any() or ((inside&1)==0).any() or ((outside&48)>0).any() or ((inside&32)>0).any():bends['busy']+=1;continue
            at_=TT.query(sh.Point(q),'intersects')
            if len(at_) and tz[at_].max()>1.5:bends['bridge']+=1;continue
            corners.append(Kc);bends['outer' if out_ else 'inner']+=1
            if out_:
                L_=np.concatenate([A_+(Kc-A_)*np.linspace(0,1,5)[:,None],Kc+(B_-Kc)*np.linspace(0,1,5)[1:,None]]);far_=L_-bis*.5
                for i in range(8):
                    Q=np.array([ar[i],ar[i+1],far_[i+1],far_[i]]);x,y=Q[:,0],Q[:,1]
                    if (x*np.roll(y,-1)-np.roll(x,-1)*y).sum()<0:Q=Q[::-1]
                    cuts.append(Q)
            else:fills.append((Kc,ar,Kc-bis*1.2))
    o.append(c[-1:]);o=np.concatenate(o);e_['c']=o
if fills:draw([np.concatenate([ar,k[None]]) for k,ar,_ in fills],1)
if cuts:
    save_=G.copy();G[:]=0;draw(np.array(cuts),1);save_[G>0]&=254;G[:]=save_;del save_
print('bends',dict(bends))
def heading(e,s,far=12):
    c=E[e]['c'] if s>0 else E[e]['c'][::-1];l=sh.LineString(c);p=sh.get_coordinates(l.interpolate(min(far,l.length)))[0]-c[0];return math.atan2(p[1],p[0])
def build(sel):
    main=[k for k,e in enumerate(E) if sel(e['r'])];link={}
    for nd,l in node.items():
        l=[(k,s) for k,s in l if sel(E[k]['r']) and not E[k]['br']];c=[]
        for i,(k,s) in enumerate(l):
            for j,(k2,s2) in enumerate(l[:i]):
                if k==k2 or E[k]['one']!=E[k2]['one'] or E[k]['one'] and s==s2:continue
                d=abs(abs(turn(heading(k,s)-heading(k2,s2)))-math.pi)
                if d<.75:c.append((d+.35*(E[k]['r']!=E[k2]['r'])+.2*(E[k]['n']!=E[k2]['n']),(k,s),(k2,s2)))
        for _,p,r in sorted(c):
            if (nd,p) not in link and (nd,r) not in link:link[nd,p]=r;link[nd,r]=p
    seen=set();chains=[]
    for k0 in main:
        if k0 in seen or E[k0]['br']:continue
        # walk back to the start, then forward
        k,s=k0,1;been={k0}
        while True:
            nd=E[k]['a' if s>0 else 'b'];r=link.get((nd,(k,s)))
            if not r or r[0] in been:break
            k,s=r[0],-r[1];been.add(k)
        ch=[(k,s)];been={k}
        while True:
            nd=E[k]['b' if s>0 else 'a'];r=link.get((nd,(k,-s)))
            if not r or r[0] in been:break
            k,s=r;ch.append((k,s));been.add(k)
        seen|=been;chains.append(ch)
    C=[]
    for ch in chains:
        if E[ch[0][0]]['one'] and ch[0][1]<0:ch=[(k,-s) for k,s in ch[::-1]]
        p=[];nd=[];at=0.
        for k,s in ch:
            c=E[k]['c'][::s];nd.append((E[k]['a' if s>0 else 'b'],at));at+=np.hypot(*np.diff(c,axis=0).T).sum();p.append(c if not p else c[1:])
        nd.append((E[k]['b' if s>0 else 'a'],at));p=np.concatenate(p);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
        if at<8:continue
        m=max(3,int(round(at/STEP))+1);st=np.linspace(0,at,m);q=np.c_[np.interp(st,d,p[:,0]),np.interp(st,d,p[:,1])]
        if m>6:
            for _ in range(2):q[1:-1]=.25*q[:-2]+.5*q[1:-1]+.25*q[2:]
        t=np.gradient(q,axis=0);t/=np.maximum(np.hypot(*t.T),1e-9)[:,None]
        C.append(dict(ch=ch,nd=nd,len=at,s=st,p=q,t=t,n=np.c_[-t[:,1],t[:,0]],one=E[ch[0][0]]['one'],r=max(E[k]['r'] for k,_ in ch),own={k for k,_ in ch},rk=np.interp(st,[x[1] for x in nd[:-1]],[E[k]['r'] for k,_ in ch])))
    return C
C=build(lambda r:r>1)
log(len(C),'long lines',round(sum(c['len'] for c in C)/1000),'km')

# ---- width at every station: look sideways until the asphalt ends or a median starts
off=np.arange(-REACH,REACH+.01,RES);mid=len(off)//2
def span(p,nrm):
    g=look(p[:,None]+nrm[:,None]*off[None,:,None]);ok=(g&3)==1;R=np.full(len(p),np.nan);Lf=R.copy()
    for i in range(len(p)):
        o=ok[i]
        if not o[mid]:
            a=np.where(o[mid-15:mid+16])[0]
            if not len(a):continue
            j=mid-15+a[np.argmin(abs(a-15))]
        else:j=mid
        x=np.where(~o[j:])[0];y=np.where(~o[:j+1][::-1])[0]
        if len(x):Lf[i]=off[j+x[0]]-RES/2
        if len(y):R[i]=off[j-y[0]]+RES/2
    return R,Lf
lines=sh.linestrings([sh.LineString(c['p']) for c in C]) if 0 else np.array([sh.LineString(c['p']) for c in C]);LT=sh.STRtree(lines)
for ci,c in enumerate(C):
    R,Lf=span(c['p'],c['n']);c['raw']=(R.copy(),Lf.copy());m=len(R);c['edge']=[[None]*m,[None]*m]
    ray=sh.linestrings(np.stack([c['p']-c['n']*REACH,c['p']+c['n']*REACH],1));a,b=LT.query(ray,'intersects');k=b!=ci;a,b=a[k],b[k];lat=[[] for _ in range(m)]
    if len(a):
        x=sh.intersection(ray[a],lines[b])
        for i,j,g in zip(a,b,x):
            for q in sh.get_coordinates(g)[:1]:
                h=float((q-c['p'][i])@c['n'][i]);o=C[j];f=np.argmin(np.hypot(*(o['p']-q).T));co=float(o['t'][f]@c['t'][i])
                if abs(co)>.9 and abs(h)>1.5:lat[i].append((h,j,co))
    for i,l in enumerate(lat):
        l=[x for x in l if (np.isnan(Lf[i]) or x[0]<Lf[i]) and (np.isnan(R[i]) or x[0]>R[i])];up=min([x for x in l if x[0]>0],default=None);dn=max([x for x in l if x[0]<0],default=None);r0,l0=R[i],Lf[i]
        for w_,sd in ((up,1),(dn,0)):
            if not w_:continue
            h=w_[0];b=h/2
            if len(l)==1 and not np.isnan(r0) and not np.isnan(l0) and C[w_[1]]['one']==c['one']:b=np.clip((r0+l0)/2,min(.3*h,.7*h),max(.3*h,.7*h))
            (Lf if sd else R)[i]=b;c['edge'][sd][i]=(w_[1],w_[2])
    c['R'],c['L']=R,Lf
def fill(a):
    k=~np.isnan(a);return np.interp(np.arange(len(a)),np.where(k)[0],a[k]) if k.any() else a
ehw={}
for c in C:
    for k,(e,_) in enumerate(c['ch']):
        a,b=c['nd'][k][1],c['nd'][k+1][1];i=(c['s']>=a)&(c['s']<=b);w=(c['raw'][1]-c['raw'][0])[i];w=w[~np.isnan(w)];x=(c['L']-c['R'])[i];x=x[~np.isnan(x)]
        ehw[e]=(np.percentile(x,40)/2 if len(x) else 4,)
        # a short piece inside a crossing sees the other street; the street around it tells the real width
        y=(c['L']-c['R'])[(c['s']>=a-60)&(c['s']<=b+60)];y=y[~np.isnan(y)]
        if len(y):ehw[e]=(min(ehw[e][0],np.percentile(y,40)/2),)
log('widths')
sites=np.array(names['sites'],float)[:,:2];siteT=cKDTree(sites)
xy=lambda nd:E[node[nd][0][0]]['c'][0 if node[nd][0][1]>0 else -1]
def hw(e):
    if e not in ehw:
        l=sh.LineString(E[e]['c']);m=l.length;d=np.linspace(m*.3,m*.7,5);p=sh.get_coordinates(sh.line_interpolate_point(l,d));t=sh.get_coordinates(sh.line_interpolate_point(l,np.minimum(d+1,m)))-p;t/=np.maximum(np.hypot(*t.T),1e-9)[:,None];R,Lf=span(p,np.c_[-t[:,1],t[:,0]]);w=(Lf-R);w=w[~np.isnan(w)];ehw[e]=(min(np.percentile(w,40)/2,8) if len(w) else 3,)
    return ehw[e][0]
# ---- crossings on every line, as pieces [from, to]
Zc,Zth,ZL=cen[Z],th[Z],L[Z]
def local(c,q):
    d,i=c['kd'].query(q,distance_upper_bound=40);ok=np.isfinite(d);i=np.where(ok,i,0);r=q-c['p'][i];return np.where(ok,c['s'][i]+(r*c['t'][i]).sum(1),np.nan),(r*c['n'][i]).sum(1),i
for ci,c in enumerate(C):
    c['kd']=cKDTree(c['p']);c['mid']=fill((c['L']+c['R'])/2);c['hw']=fill((c['L']-c['R'])/2)
    if np.isnan(c['hw']).any():c['dead']=1;continue
    X=[]
    for ni,(nd,at) in enumerate(c['nd']):
        p=xy(nd);lit=siteT.query(p)[0]<28;end=ni in(0,len(c['nd'])-1);i=min(int(round(at/STEP)),len(c['s'])-1);u=c['t'][i];h0=np.median(c['hw'][max(0,i-6):i+7]);sp=0;top=0;small=0
        for e,s in node[nd]:
            if e in c['own'] or E[e]['br'] and E[e]['r']<2:continue
            if E[e]['r']<2 and not lit:continue
            a=heading(e,s);g=abs(math.sin(a-math.atan2(u[1],u[0])));co=abs(math.cos(a-math.atan2(u[1],u[0])))
            if g<.42:small=max(small,10);continue
            sp=max(sp,min((hw(e)+(h0*co if end else h0*co))/g,35)+2.5);top=max(top,E[e]['r'])
        if sp:X.append([at-sp,at+sp,dict(lit=lit,top=top,end=end,at=at)])
        elif small:X.append([at-small,at+small,dict(lit=False,top=0,end=end,at=at)])
        elif end:X.append([at-.5,at+.5,dict(lit=False,top=0,end=end,at=at,cut=1)])
    def merge(X,gap):
        X.sort(key=lambda x:x[0]);o=[]
        for x in X:
            if o and x[0]<o[-1][1]+gap:
                y=o[-1];y[1]=max(y[1],x[1]);y[2]=dict(lit=y[2]['lit'] or x[2]['lit'],top=max(y[2]['top'],x[2]['top']),end=y[2]['end'] or x[2]['end'],at=(y[2]['at']+x[2]['at'])/2,zebra=y[2].get('zebra',0) and x[2].get('zebra',0),cut=y[2].get('cut',0) and x[2].get('cut',0))
            else:o.append(x)
        return o
    X=merge(X,14)
    # zebras and yellow boxes push the ends outwards; a zebra on its own is a crossing too
    b=sh.bounds(lines[ci]);near_=np.where((Zc[:,0]>b[0]-30)&(Zc[:,0]<b[2]+30)&(Zc[:,1]>b[1]-30)&(Zc[:,1]<b[3]+30))[0]
    if len(near_):
        s,lt,i=local(c,Zc[near_]);k=~np.isnan(s)&(abs(lt-c['mid'][i])<c['hw'][i]+.3);k&=abs(np.sin(Zth[near_]-np.arctan2(c['t'][i,1],c['t'][i,0])))<.62;k&=(s>-20)&(s<c['len']+20)
        zs,zl,zh=s[k],lt[k],ZL[near_][k]/2;o=np.argsort(zs);zs,zl,zh=zs[o],zl[o],zh[o];grp=np.split(np.arange(len(zs)),np.where(np.diff(zs)>2.5)[0]+1) if len(zs) else []
        for g in grp:
            if len(g)<4:continue
            lo,hi=(zs[g]-zh[g]).min(),(zs[g]+zh[g]).max();b_=0
            if np.ptp(zl[g])>3:b_=float(np.clip(np.polyfit(zl[g],zs[g],1)[0],-.8,.8));r=zs[g]-b_*zl[g];lo,hi=(r-zh[g]).min(),(r+zh[g]).max()
            hit=[x for x in X if x[0]-16<hi and x[1]+16>lo]
            if hit:
                x=min(hit,key=lambda x:max(0,lo-x[1],x[0]-hi))
                if (lo+hi)/2<x[2]['at'] and (not x[2].get('z0') and lo<x[0]+14 or lo<x[0]):x[0]=lo;x[2]['b0']=b_;x[2]['z0']=1
                if (lo+hi)/2>x[2]['at'] and (not x[2].get('z1') and hi>x[1]-14 or hi>x[1]):x[1]=hi;x[2]['b1']=b_;x[2]['z1']=1
            else:X.append([lo,hi,dict(lit=False,top=0,end=False,at=(lo+hi)/2,zebra=1,b0=b_,b1=b_,z0=1,z1=1)])
    X.sort(key=lambda x:x[0]);Y=[]
    for x in X:
        if Y and x[0]<Y[-1][1]+5:
            y=Y[-1];keep={k:v for k,v in x[2].items() if k in('b1','z1')};old=y[2]
            y[2]={**old,'lit':old['lit'] or x[2]['lit'],'top':max(old['top'],x[2]['top']),'end':old['end'] or x[2]['end'],'zebra':old.get('zebra',0) and x[2].get('zebra',0),'cut':old.get('cut',0) and x[2].get('cut',0),**(keep if x[1]>y[1] else {})};y[1]=max(y[1],x[1])
        else:Y.append(x)
    c['X']=Y
log('crossings',sum(len(c.get('X',[])) for c in C))

# ---- new paint
out=[];stat=collections.Counter()  # colour, corners, line id
corr=[];cown=[]
for ci,c in enumerate(C):
    if 'X' not in c:continue
    for k,(e,_) in enumerate(c['ch']):
        a,b=c['nd'][k][1],c['nd'][k+1][1];i=np.where((c['s']>=a-STEP)&(c['s']<=b+STEP))[0]
        if len(i)>1:corr.append(sh.LineString(c['p'][i]+c['n'][i]*c['mid'][i][:,None]).buffer(max(.5,ehw[e][0]*.92),cap_style='flat'));cown.append((ci,e))
CT=sh.STRtree(corr)
# ---- yellow boxes: every crossing that has one gets a box over the whole crossing, up to the zebras
NK=list(node);NT=cKDTree([xy(k) for k in NK]);cluster=lambda q,r:[NK[i] for i in NT.query_ball_point(q,r)]
zg=connected_components(coo_matrix((np.ones(len(zp:=cKDTree(Zc).query_pairs(1.9,output_type='ndarray')) if len(Zc) else 0),(zp[:,0],zp[:,1]) if len(Zc) else ([],[])),shape=(len(Zc),)*2),False)[1] if len(Zc) else np.zeros(0,int)
WIDE=np.arange(-32,32.01,RES)
def kerbs(q,u):
    """kerb to kerb at points q across direction u; a median or a thin gap does not end the road"""
    nrm=np.array([-u[1],u[0]]);g=(look(q[:,None]+nrm*WIDE[None,:,None])&1)>0;o=[]
    for row in g:
        k=np.where(np.diff(np.r_[0,row.astype(int),0]))[0].reshape(-1,2).tolist();m=[]
        for a,b in k:
            if m and a-m[-1][1]<3.5/RES:m[-1][1]=b
            else:m.append([a,b])
        c=len(WIDE)//2;m=[x for x in m if x[0]-25<=c<=x[1]+25 and x[0]>0 and x[1]<len(WIDE)];o.append((WIDE[m[0][0]],WIDE[m[0][1]-1]+RES) if len(m)==1 else (np.nan,np.nan))
    return np.array(o)
def crossing(c0):
    N_=set(cluster(c0,28));arms=[]
    for nd in sorted(N_,reverse=True):
        for e,s in node[nd]:
            if E[e]['b' if s>0 else 'a'] in N_:continue
            c=E[e]['c'][::s];l=sh.LineString(c);p=sh.get_coordinates(sh.line_interpolate_point(l,min(l.length,30)))[0]-c0;a=heading(e,s,40)
            if np.hypot(*p)<12 or hw(e)<2:continue
            for m in arms:
                if abs(turn(a-m[0]))<.45:m[1].append(((math.cos(a),math.sin(a)),E[e]['r']));m[0]=math.atan2(*np.mean([q for q,_ in m[1]],0)[::-1]);break
            else:arms.append([a,[((math.cos(a),math.sin(a)),E[e]['r'])]])
    A=[]
    for a,l in arms:
        u=np.array([math.cos(a),math.sin(a)]);d=np.arange(16,41,2.);k=kerbs(c0+u*d[:,None],u);w=k[:,1]-k[:,0];ok=~np.isnan(w)
        if ok.sum()<4:continue
        ok&=w<np.percentile(w[ok],35)+1.2
        if ok.sum()<3:continue
        n_=np.array([-u[1],u[0]]);f=[]
        for sd in(0,1):
            b,a0_=np.polyfit(d[ok],k[ok,sd],1) if np.ptp(d[ok])>8 else (0,np.median(k[ok,sd]));b=float(np.clip(b,-.3,.3));a0_=float(np.median(k[ok,sd]-b*d[ok]));f.append((a0_,b))
        pt=lambda x,u=u,n_=n_,f=f:[c0+u*x+n_*(f[sd][0]+f[sd][1]*x) for sd in(0,1)];A.append(dict(a=a,r=max(x[1] for x in l),w=np.median(w[ok]),pt=pt))
    axes=[];used=set()
    for i in range(len(A)):
        for j in range(i):
            if i in used or j in used or abs(abs(turn(A[i]['a']-A[j]['a']))-math.pi)>.6:continue
            used|={i,j};axes.append((A[i]['a'],max(A[i]['w'],A[j]['w']),2,sh.MultiPoint(A[i]['pt'](24)+A[j]['pt'](24)).convex_hull))
    for i in range(len(A)):
        if i not in used:axes.append((A[i]['a'],A[i]['w'],1,sh.MultiPoint(A[i]['pt'](30)+A[i]['pt'](-30)).convex_hull))
    axes.sort(key=lambda x:(-x[2],-x[1]))
    for x in axes[1:]:
        if abs(math.sin(x[0]-axes[0][0]))>.5:break
    else:return None
    B=axes[0][3].intersection(x[3])
    if B.geom_type!='Polygon' or B.is_empty:return None
    B=B.buffer(-S['boxKerb'],join_style='mitre');mid_=np.array(B.centroid.coords[0]) if not B.is_empty else c0
    # a zebra that reaches into the crossing cuts the box straight along its inner side
    near_=[i for i in range(len(Zc)) if abs(Zc[i,0]-c0[0])<45 and abs(Zc[i,1]-c0[1])<45];rows=collections.defaultdict(list)
    for i in near_:rows[zg[i]].append(i)
    for l in rows.values():
        if len(l)<4:continue
        l=np.array(l);d=np.c_[np.cos(Zth[l]),np.sin(Zth[l])]*ZL[l,None]/2;p=np.where((np.hypot(*(Zc[l]+d-mid_).T)<np.hypot(*(Zc[l]-d-mid_).T))[:,None],Zc[l]+d,Zc[l]-d);m=p.mean(0);v=np.linalg.svd(p-m)[2][0];o=np.array([-v[1],v[0]])
        if (m-mid_)@o<0:o=-o
        if (m-mid_)@o<3 or abs((m-mid_)@v)>(np.ptp((p-m)@v)/2+6):continue
        h=((p-mid_)@o).min()-S['boxZebra'];q=mid_+o*h;half=sh.Polygon([q+v*200,q-v*200,q-v*200-o*400,q+v*200-o*400]);B=B.intersection(half)
        if B.is_empty or B.geom_type!='Polygon':return None
    B=B.simplify(.4);x,y=B.minimum_rotated_rectangle.exterior.coords.xy;sd=sorted([math.hypot(x[1]-x[0],y[1]-y[0]),math.hypot(x[2]-x[1],y[2]-y[1])])
    if sd[0]<4 or sd[1]>70:return None
    a,b,c,d=B.bounds;g=np.random.default_rng(1).uniform((a,b),(c,d),(900,2));g=g[sh.contains_xy(B,g)];return B if len(g) and ((look(g)&1)>0).mean()>.93 else None
def boxlines(B):
    p=np.array(B.exterior.coords)[:-1];R=[];seg_=lambda a,b,w:R.append((a,b,w))
    I=B.buffer(-S['boxEdge']/2,join_style='mitre');q=np.array(I.exterior.coords)
    for a,b in zip(q,q[1:]):
        u=(b-a)/max(np.hypot(*(b-a)),1e-6)*S['boxEdge']/2;seg_(a-u,b+u,S['boxEdge'])
    # the four main corners give the two directions
    r=np.array(B.minimum_rotated_rectangle.exterior.coords)[:4];k=[p[np.argmin(np.hypot(*(p-x).T))] for x in r];c=np.array(B.centroid.coords[0])
    for a,b in((k[0],k[2]),(k[1],k[3])):
        u=(b-a)/np.hypot(*(b-a));n_=np.array([-u[1],u[0]]);h=(p-a)@n_;t=(p-a)@u;m=int(math.ceil(max(abs(h))/S['boxGrid']))
        for j in range(-m,m+1):
            o=a+n_*j*S['boxGrid'];l=sh.LineString([o+u*(t.min()-5),o+u*(t.max()+5)]).intersection(I)
            if l.geom_type=='LineString' and l.length>1.2:x=np.array(l.coords);seg_(x[0],x[-1],S['boxLine'])
    F=[]
    for a,b,w in R:
        l=np.hypot(*(b-a));m=max(1,int(math.ceil(l/8)));u=(b-a)/l;n_=np.array([-u[1],u[0]])*w/2
        for j in range(m):x,y=a+u*l*j/m,a+u*l*(j+1)/m;F.append([tuple(x-n_),tuple(y-n_),tuple(y+n_),tuple(x+n_)])
    return F
# boxes and lines drawn from photos (tags vr:) are replaced too, or they show a second time beside the new ones
bx=np.where(box&(np.bincount(comp,info[:,4])==0))[0];boxes=[];dropbox=[]
if len(bx):
    g=connected_components(coo_matrix((np.ones(len(e:=cKDTree(cen[bx]).query_pairs(9,output_type='ndarray'))),(e[:,0],e[:,1])),shape=(len(bx),)*2),False)[1]
    for k in range(g.max()+1):
        m=bx[g==k];c0=np.average(cen[m],axis=0,weights=area[m]+1e-6)
        if kept(c0[None])[0] or not(BOX[0]<=c0[0]<BOX[2] and BOX[1]<=c0[1]<BOX[3]):continue
        B=crossing(c0);old=sh.MultiPoint(P[np.isin(comp,m)][:,:,:2].reshape(-1,2)).convex_hull.area
        if B is not None and sh.contains_xy(B.buffer(-1),cen[zeb]).sum()>3: # a zebra runs through it: no box at all
            dropbox.append(m);stat['box on zebra']+=1;print('box on zebra',c0.round());continue
        if B is None or B.area<old*.9:stat['box kept']+=1;print('box kept',c0.round(),round(old),B and round(B.area));continue
        dropbox.append(m)
        if any(B.intersection(b).area>.3*min(B.area,b.area) for b,_ in boxes):stat['same box']+=1;print('same box',c0.round());continue # two old boxes at one crossing
        boxes.append((B,k));stat['box']+=1
        i0,j0,i1,j1=[int(v) for v in((B.bounds[0]-OX)//TILE,(B.bounds[1]-OY)//TILE,(B.bounds[2]-OX)//TILE,(B.bounds[3]-OY)//TILE)]
        draw([np.array(B.buffer(.3,join_style='mitre').exterior.coords)[:-1]],4);out.append((S['boxColor'],boxlines(B),-1))
def arrow(t,x,y,a):
    k=S['arrowL']/5;R=[];co,si=math.cos(a),math.sin(a)
    poly=lambda l:R.append([(x+co*u*k-si*v,y+si*u*k+co*v) for u,v in l]);h=.11;s='s' in t;l='l' in t;r='r' in t
    cc=-.5 if s else 1.65;b=cc-1.35;zz=.68 if s else .85;y0=0 if s or l==r else (-.38 if l else .38);f=.85 if s else b+.02
    poly([(-2.5,y0-h),(f,y0-h),(f,y0+h),(-2.5,y0+h)])
    if s:poly([(.8,-.42),(2.5,0),(.8,.42)])
    for on,m in((l,1),(r,-1)):
        if not on:continue
        w=.32;n_=4;e_=.46;O=[];I=[]
        for i in range(n_+1):
            q=i/n_*math.pi/2;X_,Y_=math.sin(q),1-math.cos(q);O.append((b+(cc+w/2-b)*X_,y0+m*(-h+(e_+h)*Y_)));I.append((b+(cc-w/2-b)*X_,y0+m*(h+(e_-h)*Y_)))
        for i in range(n_):poly([O[i],O[i+1],I[i+1],I[i]])
        poly([(cc-zz,y0+m*(e_-.03)),(cc+zz,y0+m*(e_-.03)),(cc,y0+m*1.02)])
    return R
def ways(c,x,fwd):
    """directions a car can take after the stop line: l, s, r"""
    q=np.array([np.interp(max(0,min(c['len'],(x[0]+x[1])/2)),c['s'],c['p'][:,k]) for k in(0,1)]);r=max(12,(min(x[1],c['len'])-max(x[0],0))/2+4);i=np.searchsorted(c['s'],x[0] if fwd else x[1]).clip(0,len(c['s'])-1);u=c['t'][i]*(1 if fwd else -1);a0=math.atan2(u[1],u[0]);S_=set();N_={nd for nd in cluster(q,r)}
    for nd in sorted(N_,reverse=True):
        for e,s in node[nd]:
            if E[e]['b' if s>0 else 'a'] in N_ or E[e]['one'] and s<0 or E[e]['r']<2 and hw(e)<2.6:continue
            g=turn(heading(e,s,20)-a0)
            if abs(g)<.6:S_.add('s')
            elif abs(g)<2.6:S_.add('l' if g>0 else 'r')
    return S_
def lanes_t(n,w):
    s='s' in w
    if n==1:return [''.join(k for k in 'lsr' if k in w)]
    r=['s' if s else '' for _ in range(n)]
    if not s:
        for k in range(n):r[k]=('l' if 'l' in w and (k<n/2 or 'r' not in w) else 'r' if 'r' in w else '')
        return r
    if 'l' in w:r[0]='ls' if n==2 else 'l'
    if 'r' in w:r[-1]='sr'
    return r
for ci,c in enumerate(C):
    if 'X' not in c:continue
    s=c['s'];at=lambda v,x:np.interp(x,s,v);P2=lambda x,o:np.c_[at(c['p'][:,0],x)+at(c['n'][:,0],x)*o,at(c['p'][:,1],x)+at(c['n'][:,1],x)*o]
    def put(color,poly,kind):out.append((color,poly,ci));stat[kind]+=1
    def strip(color,f,a,b,kind,w=S['lineW']):
        """band from a to b along the street; f gives its place across the street"""
        if b-a<.4:return
        x=np.unique(np.r_[a,s[(s>a+.3)&(s<b-.3)],b]);q=P2(x,f(x));i=0
        while i<len(x)-1:
            j=min(len(x)-1,i+4)
            while j>i+1:
                d=q[j]-q[i];l=math.hypot(*d)
                if np.abs((q[i+1:j]-q[i])@np.array([-d[1],d[0]])/l).max()<.035:break
                j-=1
            seg.append((color,i==0,j==len(x)-1,q[i],q[j],w,kind));i=j
    def dashes(color,f,a,b,d,g,kind):
        n=int((b-a+g)//(d+g))
        if n<1:return
        a+=(b-a-(n*(d+g)-g))/2
        for k in range(n):x=np.array([a+k*(d+g),a+k*(d+g)+d]);q=P2(x,f(x));seg.append((color,1,1,q[0],q[1],S['lineW'],kind))
    X=c['X'];seg=[]
    for x0,x1 in zip(X,X[1:]):
        a,b=max(x0[1],0),min(x1[0],c['len'])
        if b-a<13:continue
        i=np.where((s>=a-1)&(s<=b+1))[0]
        if len(i)<3 or np.isnan((c['L']-c['R'])[i]).mean()>.5:stat['no width']+=1;continue
        m=min(11,len(i)//2*2+1);h=uniform_filter1d(median_filter(c['hw'][i],m,mode='nearest'),min(5,m),mode='nearest');mm=uniform_filter1d(median_filter(c['mid'][i],m,mode='nearest'),min(5,m),mode='nearest');si=s[i];ff=lambda v:(lambda x:np.interp(x,si,v))
        if b-a<30:mm=np.full(len(i),np.median(mm));h=np.full(len(i),np.percentile(h,30))
        # which ends make traffic wait?
        def stops(x,end):
            t=x[2]
            if t.get('cut'):return 0
            if t['lit']:return 2
            if t.get('zebra'):return 1 if 1 else 0
            if not t['top']:return 0
            r=at(c['rk'],b if end else a);return 1 if t['top']>r or t['end'] and t['top']>=r or (t.get('z0' if end else 'z1')) else 0
        sa,sb=stops(x0,0),stops(x1,1);bl=b-a;zone=lambda k:min({2:S['solidLights'],1:S['solidStop'],0:0}[k],bl*.4)
        # at checked crossings (style.json, zebras) stopGap counts to the edge of the stop line, elsewhere to its middle
        gap=lambda v:S['stopGap']+(S['stopW']/2 if any(math.hypot(np.interp(v,c['s'],c['p'][:,0])-x,np.interp(v,c['s'],c['p'][:,1])-y)<d for x,y,d in S['zebras']['sites']) else 0)
        ba,bb=x0[2].get('b1',0),x1[2].get('b0',0);ga=gap(a) if x0[2].get('z1') else 0;gb=gap(b) if x1[2].get('z0') else 0;A=a+ga;B=b-gb
        lo=lambda o:A+ba*o;hi=lambda o:B+bb*o;one=c['one'];kb=S['kerb']
        use=(2*h if one else h)-kb-(kb if one else 0);n=np.clip(np.floor(use/S['minLane']),1,S['maxLanes']).astype(int);n=grey_opening(n,min(17,len(i)),mode='nearest')
        if b-a<30 and not one:n[:]=1
        wl=uniform_filter1d(np.minimum(S['lane'],use/n),min(5,m),mode='nearest')
        if (h*2).max()<S['plainBelow'] and not one:stat['plain']+=1;continue
        za,zb=zone(sa if not one else 0),zone(sb);sides=[1] if one else [1,-1] # 1: traffic along the line, keeps right (negative offsets)
        base=(lambda x:np.interp(x,si,mm+h-kb)) if one else ff(mm)
        def runs(ok):
            k=np.where(np.diff(np.r_[0,ok.astype(int),0]))[0]
            for p,q in zip(k[::2],k[1::2]):yield (si[p] if p else -1e9),(si[q-1] if q<len(si) else 1e9)
        if not one:
            o=float(np.mean(mm));l0,l1=lo(o),hi(o)
            for r0,r1 in runs(h*2>=S['plainBelow']):
                l0_,l1_=max(l0,r0),min(l1,r1)
                for u0,u1 in runs(n>=2):
                    for d in(1,-1):strip(S['yellow'],lambda x,d=d:base(x)+d*S['double'],max(l0_,u0),min(l1_,u1),'double')
                for u0,u1 in runs(n<2):
                    p,q=max(l0_,u0),min(l1_,u1)
                    if q-p<3:continue
                    k0=max(p,min(q,l0+za));k1=min(q,max(p,l1-zb));strip(S['yellow'],base,p,k0,'solid middle');strip(S['yellow'],base,k1,q,'solid middle');dashes(S['yellow'],base,k0+(S['centreGap'] if k0>p else 0),k1-(S['centreGap'] if k1<q else 0),S['centreDash'],S['centreGap'],'dashed middle')
        else:
            # edge shared with the opposite direction: double yellow, drawn once
            u=c['t'][i].mean(0);first_=u[1]>abs(u[0])*.01 if abs(u[1])>.02 else u[0]>0 # the two directions of one street never both draw it
            for sd in(1,0):
                sh_=[c['edge'][sd][j] for j in i];ok=np.array([bool(t) and t[1]<0 and first_ for t in sh_]);same=np.array([bool(t) and t[1]>0 and ci<t[0] for t in sh_]);f=ff(mm+(h if sd else -h))
                if ok.mean()>.3:
                    for u0,u1 in runs(grey_opening(ok.astype(int),3,mode='nearest')>0):
                        for d in(1,-1):strip(S['yellow'],lambda x,d=d:f(x)+d*S['double'],max(lo(float(np.mean(mm+h))),u0),min(hi(float(np.mean(mm+h))),u1),'double')
                if same.mean()>.3:
                    for u0,u1 in runs(same):strip(S['white'],f,max(A,u0),min(B,u1),'edge')
        for d in sides:
            z0,z1=(0 if one else 0,zb) if d>0 else (za,0);stop=sb if d>0 else sa
            for k in range(1,int(n.max())):
                f=lambda x,k=k,d=d:base(x)-d*k*np.interp(x,si,wl);o=float(np.mean(mm))-d*k*float(np.mean(wl)) if not one else float(np.mean(mm+h))-k*float(np.mean(wl))
                for u0,u1 in runs(n>k):
                    p,q=max(lo(o),u0),min(hi(o),u1)
                    if q-p<4:continue
                    k0=max(p,min(q,lo(o)+z0));k1=min(q,max(p,hi(o)-z1))
                    strip(S['white'],f,p,k0,'solid lane');strip(S['white'],f,k1,q,'solid lane');dashes(S['white'],f,k0+(3 if k0>p else 1),k1-(3 if k1<q else 1),S['laneDash'],S['laneGap'],'lane')
            e=B if d>0 else A;bs=bb if d>0 else ba;g=lambda f,x:float(f(np.array([x]))[0]);H=float(np.interp(e,si,h));Mx=float(np.interp(e,si,mm));w0=float(np.interp(e,si,wl));ne=int(n[np.abs(si-e).argmin()])
            if one:o0,o1=Mx+H-kb,Mx-H+kb
            else:o0,o1=Mx-d*.25,Mx-d*(H-kb)
            if stop and abs(o1-o0)>1.8:
                q0=P2(np.array([e+bs*o0]),np.array([o0]))[0];q1=P2(np.array([e+bs*o1]),np.array([o1]))[0];seg.append((S['white'],1,1,q0,q1,S['stopW'],'stop'));halts.append([*q0.tolist(),*q1.tolist(),int(stop),int((x1 if d>0 else x0)[2]['top']>np.interp(e,s,c['rk']))])
            if stop and bl>=20 and not (x1 if d>0 else x0)[2].get('zebra'):
                for dist in [S['arrowAt']]+([S['arrowAgain']] if stop==2 and bl>90 else []):
                    for j,t in enumerate(lanes_t(ne,ways(c,x1 if d>0 else x0,d>0))):
                        if not t:continue
                        top=g(base,e-d*dist);wj=float(np.interp(e-d*dist,si,wl));last=(Mx-H+kb) if one else Mx-d*(H-kb);o=top-d*(j+.5)*wj
                        if j==ne-1:o=(top-d*j*wj+last)/2;o=np.clip(o,top-d*(j+.5)*wj-.5,top-d*(j+.5)*wj+.5)
                        x=e+bs*o-d*dist;q=P2(np.array([x]),np.array([o]))[0];v=np.array([at(c['t'][:,0],x),at(c['t'][:,1],x)])*d;stat['arrow']+=1
                        out.append((S['white'],arrow(t,q[0],q[1],math.atan2(v[1],v[0])),ci))
            if one and bl>60:
                x=A+14
                for j in range(int(n[np.abs(si-x).argmin()])):o=g(base,x)-(j+.5)*float(np.interp(x,si,wl));q=P2(np.array([x]),np.array([o]))[0];v=np.array([at(c['t'][:,0],x),at(c['t'][:,1],x)]);out.append((S['white'],arrow('s',q[0],q[1],math.atan2(v[1],v[0])),ci));stat['arrow']+=1
    for color,_,_,p,q,w,kind in seg:
        d=q-p;l=math.hypot(*d);r=np.array([-d[1],d[0]])/l*w/2;out.append((color,[[tuple(p-r),tuple(q-r),tuple(q+r),tuple(p+r)]],ci));stat[kind]+=1
log(dict(stat))

# ---- old paint that goes: everything inside the width of a planned street, except zebras, boxes and kerb lines
quads=[]
for c in C:
    if 'X' not in c:continue
    m=c['mid'];h=median_filter(c['hw'],min(11,len(m)//2*2+1),mode='nearest')-.5
    A=c['p']+c['n']*(m+h)[:,None];B=c['p']+c['n']*(m-h)[:,None];k=np.where((h[1:]>.8)&(h[:-1]>.8)&((median_filter(np.isnan(c['L']-c['R']).astype(int),11,mode='nearest')<1)|np.any([(c['s']>x[0])&(c['s']<x[1]) for x in c['X']]+[np.zeros(len(c['s']),bool)],0))[1:])[0];quads.append(np.stack([A[k],A[k+1],B[k+1],B[k],A[k]],1))
quads=np.concatenate(quads);QT=sh.STRtree(sh.buffer(sh.make_valid(sh.polygons(quads)),.3));mc=P[:,:,:2].mean(1);cand=np.where(~zeb[comp]&(info[:,2]<16)&(info[:,4]==0))[0];hit=np.unique(QT.query(sh.points(mc[cand]),'intersects')[0]);cand=cand[hit]
r=np.arange(8)*np.pi/4;inner=((look(mc[cand][:,None]+.6*np.c_[np.cos(r),np.sin(r)][None])&1)>0).all(1);cand=cand[inner&~kept(mc[cand])]
# a short piece goes as a whole: half an old arrow or hatch line would stay behind as a spike
most=np.bincount(comp[cand],triS[cand],len(area))>.3*area;cand=np.union1d(cand,np.where((most&short&~zeb)[comp]&(info[:,2]<16)&(info[:,4]==0)&~kept(mc))[0])
left=np.setdiff1d(np.where(~np.char.startswith(tags.astype(str),"before")&~zeb[comp]&(info[:,2]<16)&kept(mc))[0],cand);draw(P[left][:,:,:2],8)
# ---- drop paint that is off the asphalt, on a zebra, in a kept area or across another main street
ctr=np.array([np.mean([p for f in o[1] for p in f],0) for o in out]);bad=kept(ctr)
bad|=(ctr[:,0]<BOX[0])|(ctr[:,0]>BOX[2])|(ctr[:,1]<BOX[1])|(ctr[:,1]>BOX[3])
pts=[np.array([p for f in o[1] for p in f]+[np.mean(f,0) for f in o[1]]) for o in out];k=np.repeat(np.arange(len(out)),[len(p) for p in pts]);g=look(np.concatenate(pts));off_=np.bincount(k,(g&1)==0,len(out))/np.bincount(k);bad|=off_>.26;isbox=np.array([o[2]<0 for o in out]);bad&=~isbox;hit=np.bincount(k,(g&12)>0,len(out))>0;bad|=hit&~isbox
a,b=CT.query(sh.points(ctr),'within')
for i,j in zip(a,b):
    ci,e=cown[j]
    if ci==out[i][2] or bad[i] or isbox[i]:continue
    o=C[ci];f=o['kd'].query(ctr[i])[1];c=C[out[i][2]];f2=c['kd'].query(ctr[i])[1]
    if abs(o['t'][f]@c['t'][f2])<.9:bad[i]=1
out=[o for o,x in zip(out,bad) if not x];log('kept',len(out),'dropped',int(bad.sum()),'zebra',int(hit.sum()))
# height of the asphalt under every corner; paint lies 3 cm above it
V=np.array([p for o in out for f in o[1] for p in f]);tri=road[:,:,:2];triA=(tri[:,1,0]-tri[:,0,0])*(tri[:,2,1]-tri[:,0,1])-(tri[:,1,1]-tri[:,0,1])*(tri[:,2,0]-tri[:,0,0]);good=abs(triA)>1e-4;R3=road[good];triA=triA[good];RT=sh.STRtree(sh.polygons(R3[:,[0,1,2,0],:2]))
def ground(V):
    a,b=RT.query(sh.points(V),'intersects');t=R3[b];x=V[a];w1=((x[:,0]-t[:,0,0])*(t[:,2,1]-t[:,0,1])-(x[:,1]-t[:,0,1])*(t[:,2,0]-t[:,0,0]))/triA[b];w2=((t[:,1,0]-t[:,0,0])*(x[:,1]-t[:,0,1])-(t[:,1,1]-t[:,0,1])*(x[:,0]-t[:,0,0]))/triA[b]
    zz=t[:,0,2]+w1*(t[:,1,2]-t[:,0,2])+w2*(t[:,2,2]-t[:,0,2]);H=np.full(len(V),-9.);np.maximum.at(H,a,zz)
    return H
H=ground(V)
# thin asphalt covers lie on top of some old lines: look along every piece too, not only at its corners
qs=[f for o in out for f in o[1]];Q4=np.array([k for k,f in enumerate(qs) if len(f)==4]);F4=np.array([qs[k] for k in Q4]);aa=(F4[:,0]+F4[:,3])/2;bb=(F4[:,1]+F4[:,2])/2;tt=np.linspace(0,1,17)[None,:,None];AL=ground((aa[:,None]*(1-tt)+bb[:,None]*tt).reshape(-1,2)).reshape(len(F4),-1).max(1);along=np.full(len(qs),-9.);along[Q4]=AL
no=np.repeat(np.arange(len(out)),[len(o[1]) for o in out]);bt=np.full(len(out),-9.);np.maximum.at(bt,no,along);ib_=np.array([o[2]<0 for o in out])[no];along=np.where(ib_,bt[no],along);fi=0
i=0;res=[]
for color,fs,ci in out:
    for f in fs:
        h=H[i:i+len(f)];i+=len(f);al=along[fi];fi+=1;h=np.where((al>h)&(al<h+.12),al,h);top=h.max()
        if top<-5:continue
        h=np.where(h<top-.25,top,h) if len(f)<9 else h;res.append([color,[[round(p[0],3),round(p[1],3),round(float(v)+.03,3)] for p,v in zip(f,h)]])
# ---- small bumps in a straight kerb, where a driveway was taken away: the footpath and the kerb go straight on
fix=[];wipe=[];M1=61
for c in C+build(lambda r:r==1):
    m=int(c['len']/.5)+1
    if m<M1:continue
    x=np.linspace(0,c['len'],m);q=np.c_[np.interp(x,c['s'],c['p'][:,0]),np.interp(x,c['s'],c['p'][:,1])];t=np.c_[np.interp(x,c['s'],c['t'][:,0]),np.interp(x,c['s'],c['t'][:,1])];t/=np.hypot(*t.T)[:,None];nn=np.c_[-t[:,1],t[:,0]];w=np.arange(0,30.01,RES)
    for sd in(1,-1):
        n_=nn*sd;g=(look(q[:,None]+n_[:,None]*w[None,:,None])&1)>0;g[:,:8]|=g[:,8:9];e=np.where(g.all(1),np.nan,np.argmin(g,1)*RES);far=np.isnan(e)|~g[:,0];e2=np.where(far,1e3,e)
        base=median_filter(e2,61,mode='nearest');ok=(base<29)&(base>1.6);base=uniform_filter1d(base,9,mode='nearest');up=ok&(e2-base>.3);k=np.where(np.diff(np.r_[0,up.astype(int),0]))[0].reshape(-1,2).tolist();j_=[]
        for a,b in k:
            if j_ and a-j_[-1][1]<8:j_[-1][1]=b
            else:j_.append([a,b])
        for a,b in j_:
            dep=(e2-base)[a:b].max()
            if b-a>40 or dep>7 or a<4 or b>m-5:continue
            a-=3;b=min(b+3,m-1);a=max(a,0);base=base-(RES if not c.get('sh%d'%sd) else 0);c['sh%d'%sd]=1;J=np.arange(a,b+1);cc=q[J]+n_[J]*base[J,None]
            u_=np.arange(max(2.2,dep+.6),9,.4);bey=(look(cc[:,None]+n_[J][:,None]*u_[None,:,None])&1)>0
            if bey.mean()>.03 or np.abs(np.diff(base[J])).max()>.12:stat['open']+=1;continue
            # only where the street has a footpath on both sides of the bump
            sides=[look(q[i]+n_[i]*(base[i]+1.1)) for i in(max(a-4,0),min(b+4,m-1))]
            if not all(v&16 for v in sides) or kept(cc).any():stat['no footpath']+=1;continue
            stat['bump']+=1;d_=1.95 if dep<1.6 else dep+.45;i=J[::6].tolist()
            if i[-1]!=b:i.append(b)
            for f_,g_ in zip(i,i[1:]):
                pt=lambda i_,o:q[i_]+n_[i_]*(base[i_]+o);side_=lambda o0,o1,z0,z1,col:fix.append([col,[(*pt(f_,o0),z0),(*pt(g_,o0),z0),(*pt(g_,o1),z1),(*pt(f_,o1),z1)]])
                side_(-.24,0,.132,.132,10);side_(0,.2,.305,.305,10);side_(.2,d_,.27,.27,10);side_(0,0,.05,.305,10);wipe.append(np.array([pt(f_,-.6),pt(g_,-.6),pt(g_,d_+.3),pt(f_,d_+.3)]));l_=np.array([pt(f_,-S['edgeAt']-.075),pt(g_,-S['edgeAt']-.075),pt(g_,-S['edgeAt']+.075),pt(f_,-S['edgeAt']+.075)]);fix.append([S['white'],[(*v,None) for v in l_]])
for k,ark,inn in fills:
    z_=float(ground(inn[None])[0])
    if z_<-5:continue
    k=(k+inn)/2 # start a little inside the old asphalt, so no gap shows along the old edge
    for x,y in zip(ark,ark[1:]):
        f_=[k,x,y] if (x[0]-k[0])*(y[1]-k[1])-(x[1]-k[1])*(y[0]-k[0])>0 else [k,y,x];res.append([2,[[round(float(v[0]),3),round(float(v[1]),3),round(z_+.004,3)] for v in f_]])
json.dump([[round(float(v),3) for v in c_.ravel()] for c_ in cuts],open(W+f'cut-{NAME}.json','w'))
for col_,p_ in fix:
    if p_[0][2] is None:h=ground(np.array([v[:2] for v in p_])).max();p_=[(v[0],v[1],h+.03) for v in p_]
    a2=sum(p_[i][0]*p_[(i+1)%4][1]-p_[(i+1)%4][0]*p_[i][1] for i in range(4));p_=p_ if a2>=0 else p_[::-1];res.append([col_,[[round(float(v),3) for v in v_] for v_ in p_]])
log(dict(stat))
json.dump(halts,open(W+f'stops-{NAME}.json','w')) # stop lines, from the middle of the road to the kerb; 2: at traffic lights; then 1: this road meets a bigger one. Used by 5_lights.py and 7_signs.py
gone=np.zeros(len(paint),np.uint8);gone[pid[cand]]=1
if wipe:
    e_=np.where((info[:,2]<16)&~zeb[comp]&(info[:,4]==0))[0];gone[pid[e_[np.unique(sh.STRtree(sh.make_valid(sh.polygons(np.array(wipe)))).query(sh.points(mc[e_]),'intersects')[0])]]]=1
if dropbox:gone[pid[np.isin(comp,np.concatenate(dropbox))]]=1
# old lines and boxes that still lie under a new one, whatever area they came from: they would show twice
if res:
    NT=sh.STRtree(sh.make_valid(np.array([sh.Polygon([q[:2] for q in f]) for _,f in res])))
    o_=np.where((gone[pid]==0)&~zeb[comp]&(triS>1e-3)&~np.char.startswith(tags.astype(str),'before'))[0];t_=sh.polygons(P[o_][:,:,:2]);a,b=NT.query(t_,'intersects');cov=np.minimum(np.bincount(a,sh.area(sh.intersection(t_[a],NT.geometries[b])),len(o_)),triS[o_])
    twice=np.bincount(comp[o_],cov,len(area))>.3*np.maximum(np.bincount(comp[o_],triS[o_],len(area)),1e-6)
    for B,_ in boxes:twice|=box&sh.contains_xy(B.buffer(1),cen)
    twice&=~zeb;gone[pid[twice[comp]]]=1;log('under new paint',int(twice.sum()),'pieces')
gone.tofile(W+f'gone-{NAME}.u8');json.dump(res,open(W+f'new-{NAME}.json','w'));log('old triangles gone',int(gone.sum()),'new pieces',len(res),'triangles',sum(len(f)-2 for _,f in res))
