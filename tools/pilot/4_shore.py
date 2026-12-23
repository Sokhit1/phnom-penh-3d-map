"""Picture of the distance to the river bank: 128 = bank, brighter = towards the middle of the river, darker = land.
   python 4_shore.py base.json data/shore.png   (base.json: water triangles, written by 4_shore.mjs)"""
import json,sys
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import distance_transform_edt as edt,label
X0,Y0,X1,Y1=-26400,-18900,16100,18900
W,H=2125,1890;S=2;im=Image.new('L',(W*S,H*S),0);d=ImageDraw.Draw(im);k=W*S/(X1-X0)
for p in json.load(open(sys.argv[1])):
    d.polygon([((p[i]-X0)*k,(p[i+1]-Y0)*k) for i in (0,2,4)],fill=255)
a=np.asarray(im)>127;m=20/S
L,n=label(a,np.ones((3,3)));area=np.bincount(L.ravel())*m*m;keep=area>6e5;keep[0]=False;a=keep[L]  # rivers and lakes; ponds are drawn as still water
print(n,'waters,',keep.sum(),'large')
D=edt(a)*m-edt(~a)*m            # metres, positive in the river
D=D.reshape(H,S,W,S).mean((1,3));v=np.clip(128+D*127/160,0,255).astype('uint8')  # 160 m from the bank = full scale
Image.fromarray(v).save(sys.argv[2],optimize=True);print(v.shape,a.mean())
