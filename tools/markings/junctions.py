# Last step of the plan: junctions follow the picture the owner sent on 2026-12-23. On every approach a solid stop line, then the
# zebra; at the junctions with traffic lights a yellow box from corner to corner. Ids that exist keep their name.
# Usage: python3 junction.py plan.json edits.json     (changes plan.json)
import json,sys,math,numpy as np,shapely as sh
P,EF=sys.argv[1:3];d=json.load(open(P));ed={k:json.loads(v) for k,v in json.load(open(EF))['edits'].items() if v};O={o['id']:o for o in d['objs']};now=lambda i:ed.get(i,O[i]);r2=lambda v:round(float(v),2)
def put(id,**o):
    assert id not in ed;O[id]=dict(o,id=id)
def rect(o):
    u=np.array([math.cos(o['a']),math.sin(o['a'])]);n=np.array([-u[1],u[0]])*o['len']/2;u=u*o['w']/2;p=np.array([o['x'],o['y']]);return [p+u+n,p-u+n,p-u-n,p+u-n]
line=lambda id,s,*p:put(id,k='line',s=s,p=[[r2(x),r2(y)] for x,y in p])
arrow=lambda id,x,y,a,t:put(id,k='arrow',x=r2(x),y=r2(y),a=round(a,4),t=t)
# 1. Norodom, west arm: the stop line stood 36 m before the zebra. Now at the zebra, with the lines and a third lane up to it
z=now('c10');u=np.array([math.cos(z['a']),math.sin(z['a'])]);n=np.array([-u[1],u[0]]);q=np.array([z['x'],z['y']])-u*3.4;h=4.95
put('rs331',k='stop',x=r2(q[0]),y=r2(q[1]),a=round(z['a']+math.pi/2,4),len=2*h);t=lambda f,b=.2:q+n*h*f-u*b
m0=O['rl33m']['p'][:3];line('rl33m','centre2',*m0,t(1.05));line('rl33s1','lane',O['rl33d1']['p'][-1],(353.95,-1103.59),(366.13,-1103.55),(378,-1103.75));line('rl33s3','solid',(378,-1103.75),t(.33));line('rl33s4','solid',(384,-1107.4),t(-.33))
line('rl33d0','lane',*O['rl33d0']['p'][:-1],(366,-1097.17),(383,-1094.6),(399.6,-1091.9))
for i in('ra3310b','ra3311b'):O.pop(i,None)
# three lanes between centre line, two lane lines and kerb; each arrow in the middle of its lane, 6.5 m before the stop line
ln=[O['rl33m']['p'][-2:],O['rl33s3']['p'],O['rl33s4']['p'],[t(-1.02)-[20,-.3],t(-1.02)]]
for k,ty in enumerate(('s','s','sr')):
    x=t(.67-.67*k)[0]-6.5;A_,B_=[np.array([x,np.interp(x,[p[0][0],p[1][0]],[p[0][1],p[1][1]])]) for p in ln[k:k+2]];sl=[math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]) for p in ln[k:k+2]]
    arrow(f'ra331{k}c',*(A_+B_)/2,sum(sl)/2,ty)
# 2. Sothearos, west arm (the zebra the owner moved): stop line and lane arrows, their two lane lines stay
z=now('c0');x=z['x']-3.4;l0,l1=now('rl112d0')['p'][-1][1],now('rl112d1')['p'][-1][1];top,bot=-1070.9,-1087.9
put('rs112w',k='stop',x=r2(x),y=r2((top+bot)/2),a=round(math.pi/2+z['a'],4),len=r2(top-bot))
for k,(y,ty) in enumerate(((-1074.6,'l'),((l0+l1)/2,'s'),(-1083.6,'sr'))):
    arrow(f'ra112w{k}',x-7,y,0,ty);arrow(f'ra112w{k}b',x-27,y,0,ty)
# 3. Sothearos, south arm: the stop line stood askew
z=now('rc1201');y=z['y']-3.4;c=1178.;line('rl120mb','centre1',(1172.76,-1107.63),(1174.4,-1101.6),(1176.2,-1098),(c,y+.2));put('rs1201',k='stop',x=r2((c+.15+1187.7)/2),y=r2(y),a=.028,len=r2(1187.7-c-.15))
# 4. Sothearos, north side of the park: the approach from the north had no stop line
z=now('c2');y=z['y']+3.4;put('rs121n',k='stop',x=r2((1173.9+1183.35)/2),y=r2(y+.2),a=round(z['a']-math.pi/2,4),len=9.4);line('rl121n','centre1',(1183.93,-962.85),(1183.5,y+.2))
# 5. yellow boxes at the lights, each corner between two zebras
for b,ids in(('b287',['c10','rc540','rc550','rc530','rc521','c12']),('b288',['rc461','rc651','rc660','rc670']),('b289',['rc611','rc781','rc851','rc870'])):
    Z=[now(i) for i in ids];C=np.mean([[o['x'],o['y']] for o in Z],0);Z.sort(key=lambda o:math.atan2(o['y']-C[1],o['x']-C[0]));inn=[]
    for o in Z: # the two corners of the zebra on the junction side, in turning order
        e=sorted(rect(o),key=lambda p:np.hypot(*(p-C)));u=np.array([math.cos(o['a']),math.sin(o['a'])]);R=rect(o);s=R[:1]+R[3:] if u@(C-[o['x'],o['y']])>0 else R[1:3]
        s=sorted(s,key=lambda p:math.remainder(math.atan2(p[1]-C[1],p[0]-C[0])-math.atan2(o['y']-C[1],o['x']-C[0]),2*math.pi));inn.append(s)
    K=[(inn[i][1]+inn[(i+1)%len(Z)][0])/2 for i in range(len(Z))]
    if len(K)>4: # five or six arms: the four corners that hold the largest box
        import itertools;K=[list(k) for k in max(itertools.combinations([tuple(k) for k in K],4),key=lambda k:sh.Polygon(k).area)];K=[np.array(k) for k in K]
    G=sh.union_all([sh.Polygon(rect(o)) for o in Z]);g=1.
    while sh.Polygon([C+(k-C)*g for k in K]).distance(G)<.7:g-=.01
    O[b]=dict(O[b],p=[[r2(v) for v in C+(k-C)*g] for k in K]);print(b,'scale',round(g,2),'area',round(sh.Polygon(O[b]['p']).area),O[b]['p'])
A=sh.union_all([sh.Polygon(p[0],p[1:]) for p in d['road']]).buffer(.15);Z=[sh.Polygon(rect(now(i))) for i,o in O.items() if o['k']=='cross']
old={o['id']:o for o in d['objs']}
for i,o in O.items():
    if old.get(i)==o:continue
    g=sh.LineString(o['p']) if o['k']=='line' else sh.Polygon(o['p']) if o['k']=='box' else sh.Polygon(rect(dict(o,w=.4,a=o['a']+math.pi/2))) if o['k']=='stop' else sh.Point(o['x'],o['y']).buffer(1)
    if not A.covers(g):print('OFF ROAD',i,round(g.difference(A).length,1))
    if any(g.intersects(z) for z in Z):print('ON ZEBRA',i)
d['objs']=list(O.values());json.dump(d,open(P,'w'),separators=(',',':'),ensure_ascii=False);print('objects',len(O))
