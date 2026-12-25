# Main road markings, step 3 (zebras): draws the zebras of checked crossings again, all with the same bars and gaps from kerb to kerb.
# Usage, from tools/: python3 roads/3_zebras.py WORK     Run it after 3_plan.py and before 4_bake.mjs, which reads every new-*.json and gone-*.u8.
# Crossings and sizes: style.json, under zebras. Every zebra keeps its place, direction and length of the bars.
import json,math,os,sys,numpy as np,shapely as sh
W=sys.argv[1]+'/';S=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'style.json')));Z=S['zebras']
paint=np.fromfile(W+'paint.f32','f4').reshape(-1,3,3).astype(float);info=np.fromfile(W+'paint.i32','i4').reshape(-1,6);tags=[t or '' for t in json.load(open(W+'names.json'))['tags']]
hidden=np.array([t.startswith('before') or t.endswith('+old') for t in tags])[info[:,3]];gone=np.zeros(len(paint),np.uint8);res=[]
for x,y,r in Z['sites']:
    near=np.where((np.hypot(*(paint[:,:,:2].mean(1)-(x,y)).T)<r)&np.isin(info[:,2],(12,14)))[0]
    # bars: triangles that share corners and make a filled rectangle
    parent={}
    def root(a):
        while parent.setdefault(a,a)!=a:a=parent[a]
        return a
    keys=[[(info[i,0],info[i,1],*np.round(p[:2]*50).astype(int)) for p in paint[i]] for i in near]
    for k in keys:
        for q in k[1:]:parent[root(q)]=root(k[0])
    groups={}
    for i,k in zip(near,keys):groups.setdefault(root(k[0]),[]).append(i)
    bars=[]
    for g in groups.values():
        box=sh.minimum_rotated_rectangle(sh.MultiPoint(paint[g][:,:,:2].reshape(-1,2)))
        if box.geom_type!='Polygon':continue
        v=np.array(box.exterior.coords);e=v[1:3]-v[:2];l=np.hypot(*e.T);j=int(l[1]>l[0])
        fill=sh.union_all(sh.polygons(paint[g][:,:,:2])).area/max(box.area,1e-6)
        if Z['old'][0]<l[j]<Z['old'][1] and .3<l[1-j]<.95 and fill>.85:bars.append((v[:4].mean(0),e[j]/l[j],l[j],paint[g][:,:,2].max(),g,bool(hidden[g[0]])))
    left=[b for b in bars if not b[5]];rows=[]
    while left:
        row=[left.pop()];grow=True
        while grow: # neighbours side by side, also over a hole in the middle of the road
            grow=False
            for b in list(left):
                for a in row:
                    d=b[0]-a[0]
                    if abs(a[1]@b[1])>.98 and abs(d@a[1])<.4 and np.hypot(*d)<Z['hole']:row.append(b);left=[q for q in left if q is not b];grow=True;break
        if len(row)>=5:rows.append(row)
    new=[]
    for row in rows:
        u=row[0][1];a=np.array([b[1]*np.sign(b[1]@u) for b in row]).mean(0);a/=np.hypot(*a);n=np.array([-a[1],a[0]]);c=np.array([b[0] for b in row]);s=np.sort(c@n);long=float(np.median([b[2] for b in row]));z=float(np.median([b[3] for b in row]))
        pitch=Z['bar']+Z['gap'];count=int((s[-1]-s[0]+.05)//pitch)+1;mid=(s[0]+s[-1])/2;out=mid+(np.arange(count)-(count-1)/2)*pitch;k=float(np.median(c@a))
        new.append([sh.Polygon([n*o+a*k+n*i*Z['bar']/2+a*j*long/2 for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]) for o in out]);print('zebra',(n*mid+a*k).round(1),'bars',len(row),'to',count,'largest step',np.diff(s).max().round(2),'to',pitch,'length',round(long,2),'height',round(z,3))
        for b in row:gone[b[4]]=1
        for p in new[-1]:res.append([12,[[round(float(q[0]),3),round(float(q[1]),3),round(z,3)] for q in p.exterior.coords[:4]]])
    # two zebras that meet at a corner: the last bar goes until there is room to stand between them
    cut=set()
    for i in range(len(new)):
        for j in range(i):
            while new[i] and new[j]:
                d=[(p.distance(q),p,q) for p in(new[i][0],new[i][-1]) for q in(new[j][0],new[j][-1])];m=min(d,key=lambda t:t[0])
                if m[0]>=Z['corner']:break
                side,p=(i,m[1]) if len(new[i])>=len(new[j]) else (j,m[2]);new[side]=[q for q in new[side] if q is not p];cut.add(tuple(p.centroid.coords[0]));print('corner bar taken away, was',round(m[0],2),'m from the next zebra')
    res=[q for q in res if not any(np.hypot(np.mean([p[0] for p in q[1]])-a,np.mean([p[1] for p in q[1]])-b)<.05 for a,b in cut)]
    for b in bars: # the hidden older version of the same zebras
        if b[5] and any(np.hypot(*(b[0]-q[0]))<3 for row in rows for q in row):gone[b[4]]=1
gone.tofile(W+'gone-zebras.u8');json.dump(res,open(W+'new-zebras.json','w'));print('old triangles gone',int(gone.sum()),'new bars',len(res))
