// Shapes of trees, plants and street objects, and the pictures they use. All made here from formulas: no downloaded assets.
// Vertex, 24 bytes: position 3 float | normal and wind weight 4 int8 | picture position 2 uint16 | colour and material 4 uint8
const rng=s=>()=>{s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0;return ((s^s>>>13)>>>0)/4294967296},{PI,cos,sin,sqrt,hypot,min,max}=Math;
const LEAF=[[0,0],[.5,0],[0,.5],[.5,.5]];// broad leaves | small leaves | palm frond, fan leaf | flowers, grass
const SQ=[[0,0],[1,0],[1,1],[0,1]];
class Shape{
  constructor(){this.d=[];this.i=[];this.n=0}
  v(p,n,uv,c,m,w=0){this.d.push([p,n,uv,c,m,w]);return this.n++}
  tri(...a){this.i.push(...a)}
  quad(p,n,uv,c,m,w=[0,0,0,0]){const k=p.map((q,i)=>this.v(q,n,uv[i],c,m,w[i]));this.i.push(k[0],k[1],k[2],k[0],k[2],k[3])}
  /** round stem through points [x,y,z,radius] */
  tube(P,sides,c,m=11,wind=0){
    const rows=P.map((p,j)=>{const a=P[max(0,j-1)],b=P[min(P.length-1,j+1)],t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...t)||1,z=t.map(v=>v/l),x0=Math.abs(z[2])<.9?[-z[1],z[0],0]:[1,0,-z[0]/(z[2]||1)],xl=hypot(...x0),x=x0.map(v=>v/xl),y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
      return Array.from({length:sides},(_,k)=>{const g=k*2*PI/sides,n=[0,1,2].map(q=>x[q]*cos(g)+y[q]*sin(g));return this.v([0,1,2].map(q=>p[q]+n[q]*p[3]),n,[0,0],c,m,wind*j/(P.length-1))})});
    for(let j=0;j<rows.length-1;j++)for(let k=0;k<sides;k++){const a=rows[j][k],b=rows[j][(k+1)%sides],e=rows[j+1][(k+1)%sides],f=rows[j+1][k];this.i.push(a,b,e,a,e,f)}}
  /** flat piece with a leaf picture, turned at random; its normal points away from the middle of the crown */
  card(p,s,tile,n,c,m,w,r,up=0){const a=r()*2*PI,z=up?1:r()*2-1,q=sqrt(max(0,1-z*z)),u=[cos(a),sin(a),0],d=up?[0,0,1]:[-sin(a)*z,cos(a)*z,q],[x0,y0]=LEAF[tile],f=.5;
    const P=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[0,1,2].map(k=>p[k]+(u[k]*i+d[k]*(up?j+1:j))*s));
    this.quad(P,n,[[x0+.01,y0+f-.01],[x0+f-.01,y0+f-.01],[x0+f-.01,y0+.01],[x0+.01,y0+.01]],c,m,up?[0,0,w,w]:[w,w,w,w])}
  /** closed lump, used for distant crowns */
  lump(c0,r,c,m,rnd,lat=4,lon=7){const rows=[];
    for(let j=0;j<=lat;j++){const t=j/lat*PI,row=[];for(let k=0;k<lon;k++){const a=(k+(j&1)*.5)*2*PI/lon,n=[sin(t)*cos(a),sin(t)*sin(a),cos(t)],q=.86+.26*rnd();row.push(this.v([0,1,2].map(i=>c0[i]+n[i]*r[i]*q),n,[0,0],c,m,.4))}rows.push(row)}
    for(let j=0;j<lat;j++)for(let k=0;k<lon;k++){const a=rows[j][k],b=rows[j][(k+1)%lon],e=rows[j+1][(k+1)%lon],f=rows[j+1][k];this.i.push(a,b,e,a,e,f)}}
  box(x0,y0,z0,x1,y1,z1,c,m=0){const F=[[[x0,y0],[x1,y0],[0,-1,0]],[[x1,y0],[x1,y1],[1,0,0]],[[x1,y1],[x0,y1],[0,1,0]],[[x0,y1],[x0,y0],[-1,0,0]]];
    for(const [a,b,n] of F)this.quad([[...a,z0],[...b,z0],[...b,z1],[...a,z1]],n,SQ,c,m);
    for(const [z,n] of [[z1,1],[z0,-1]])this.quad([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],[0,0,n],SQ,c,m)}
  disc(p,axis,r,N,n,c,m){const o=this.v(p,n,[0,0],c,m),k=Array.from({length:N},(_,i)=>{const a=i*2*PI/N,e=r*cos(a),f=r*sin(a);return this.v(axis==='x'?[p[0],p[1]+e,p[2]+f]:[p[0]+e,p[1]+f,p[2]],n,[0,0],c,m)});k.forEach((a,i)=>this.tri(o,a,k[(i+1)%N]))}
  done(){const b=new ArrayBuffer(this.n*24),v=new DataView(b);
    this.d.forEach(([p,n,uv,c,m,w],i)=>{const o=24*i,l=hypot(...n)||1;for(let k=0;k<3;k++){v.setFloat32(o+4*k,p[k],true);v.setInt8(o+12+k,Math.round(n[k]/l*127));v.setUint8(o+20+k,c[k])}
      v.setInt8(o+15,Math.round(min(1,w)*127));v.setUint16(o+16,uv[0]*65535,true);v.setUint16(o+18,uv[1]*65535,true);v.setUint8(o+23,m)});
    return {vert:b,index:new Uint16Array(this.i)}}
}
const BARK=[96,82,68],GREY=[122,114,102],shape=f=>{const s=new Shape();f(s);return s.done()};
/** crown made of leaf cards inside an egg shape */
function crown(s,r,{z,rx,rz,n,size,tile,c,m=10,flat=0,shell=.55}){
  for(let i=0;i<n;i++){const a=r()*2*PI,u=r()*2-1,q=shell+(1-shell)*Math.cbrt(r()),k=sqrt(1-u*u),d=[cos(a)*k,sin(a)*k,u<0&&flat?u*flat:u],p=[d[0]*rx*q,d[1]*rx*q,z+d[2]*rz*q],e=.82+.36*(d[2]*.5+.5)*(.8+.4*r());
    s.card(p,size*(.75+.5*r()),tile,[d[0],d[1],d[2]*rx/rz*.7+.25],c.map(v=>min(255,v*e)),m,.35+.5*q,r)}}
function palm(s,r,{h,fronds,len,seg,bark,lean=.5,c}){
  s.tube([[0,0,-.1,.24],[lean*.15,0,h*.35,.17],[lean*.5,0,h*.72,.15],[lean,0,h,.15]],seg>2?7:5,bark,11);
  for(let i=0;i<fronds;i++){const a=i*2.39996+r()*.3,L=len*(.85+.3*r()),w=.62,dx=cos(a),dy=sin(a);let p=[lean,0,h],pit=.95-1.45*(i/fronds)+r()*.12;const pts=[p];
    for(let k=0;k<seg;k++){const st=L/seg;p=[p[0]+dx*cos(pit)*st,p[1]+dy*cos(pit)*st,p[2]+sin(pit)*st];pit-=1.75/seg;pts.push(p)}
    for(const side of [-1,1])for(let k=0;k<seg;k++){const q=(p,wd)=>[p[0]-dy*wd*side,p[1]+dx*wd*side,p[2]-Math.abs(wd)*.38],w0=w*(k?1:.25),w1=k===seg-1?w*.35:w,t0=k/seg,t1=(k+1)/seg,x=t=>.005+t*.49,edge=side<0?.515:.749;
      s.quad([pts[k],pts[k+1],q(pts[k+1],w1),q(pts[k],w0)],[dx*.25-dy*side*.35,dy*.25+dx*side*.35,.85],[[x(t0),.6325],[x(t1),.6325],[x(t1),edge],[x(t0),edge]],c,10,[t0*.5,t1*.8,t1*.9,t0*.6])}}}
/** Each entry: near, middle and far shape */
export const PLANTS={
  rain:[0,1,2].map(l=>shape(s=>{const r=rng(7+l),c=[86,118,52];
    if(l===2){s.tube([[0,0,0,.4],[0,0,5,.3]],4,BARK);s.lump([0,0,7.2],[5.6,5.6,2.3],[58,80,36],20,r,4,8);s.lump([2,1,8.2],[3.4,3.4,1.9],[66,90,40],20,r,3,6);return}
    s.tube([[0,0,-.1,.55],[.1,0,1.6,.40],[.1,.1,3.2,.36]],l?5:8,BARK);
    for(let i=0;i<(l?4:6);i++){const a=i*2*PI/(l?4:6)+.4*r(),q=3.4+r();s.tube([[.1,.1,2.9,.24],[cos(a)*q*.45,sin(a)*q*.45,5.0,.15],[cos(a)*q,sin(a)*q,6.8,.06]],l?3:5,BARK,11,.2)}
    crown(s,r,{z:7.0,rx:5.6,rz:2.5,n:l?34:112,size:l?2.0:1.25,tile:1,c,flat:.35,shell:.45})})),
  mahogany:[0,1,2].map(l=>shape(s=>{const r=rng(31+l),c=[72,108,46];
    if(l===2){s.tube([[0,0,0,.3],[0,0,5,.22]],4,GREY);s.lump([0,0,8],[3.6,3.6,4.1],[48,74,32],20,r,5,8);return}
    s.tube([[0,0,-.1,.42],[0,.05,2.4,.30],[.1,0,5,.24],[0,0,8.5,.10]],l?5:8,GREY);
    for(let i=0;i<(l?3:5);i++){const a=i*2.4;s.tube([[0,0,4.4+i*.5,.14],[cos(a)*2.3,sin(a)*2.3,7+i*.6,.05]],l?3:4,GREY,11,.2)}
    crown(s,r,{z:8,rx:3.7,rz:4.2,n:l?32:104,size:l?1.75:1.12,tile:0,c,flat:.8,shell:.5})})),
  frangipani:[0,1,2].map(l=>shape(s=>{const r=rng(53+l),c=[92,132,62];
    if(l===2){s.tube([[0,0,0,.14],[0,0,1.8,.1]],3,GREY);s.lump([0,0,3],[1.9,1.9,1.25],[70,98,48],20,r,3,6);return}
    s.tube([[0,0,-.1,.17],[.05,0,1.3,.13]],l?4:6,GREY);
    for(let i=0;i<(l?3:6);i++){const a=i*2.4;s.tube([[.05,0,1.2,.09],[cos(a)*.8,sin(a)*.8,2.2,.06],[cos(a)*1.5,sin(a)*1.5,3.0,.035]],l?3:4,GREY,11,.1)}
    crown(s,r,{z:3.05,rx:1.95,rz:1.15,n:l?16:44,size:l?.95:.62,tile:0,c,flat:.3,shell:.6});
    if(!l)crown(s,r,{z:3.35,rx:1.95,rz:1.1,n:16,size:.36,tile:3,c:[250,240,205],flat:.1,shell:.95})})),
  palm:[0,1,2].map(l=>shape(s=>palm(s,rng(71+l),{h:8.4,fronds:[19,13,9][l],len:3.7,seg:[5,3,2][l],bark:[132,120,102],c:[104,136,60]}))),
  // the sugar palm of the Cambodian countryside: tall dark stem, round head of fan leaves
  sugar:[0,1,2].map(l=>shape(s=>{const r=rng(97+l),h=10.6;s.tube([[0,0,-.1,.36],[0,0,1.5,.27],[0,0,h*.6,.21],[0,0,h,.24]],l?5:8,[88,80,72]);
    if(l===2){s.lump([0,0,h+.4],[1.9,1.9,1.75],[62,84,44],20,r,4,7);return}
    const N=l?18:38;for(let i=0;i<N;i++){const u=1-1.55*(i+.5)/N,a=i*2.39996,k=sqrt(max(0,1-u*u)),d=[cos(a)*k,sin(a)*k,u],e=[-sin(a),cos(a),0],g=[d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]],S=l?1.15:.86,o=[d[0],d[1],h+.35+d[2]];
      const P=[[-S,0],[S,0],[S,1.6*S],[-S,1.6*S]].map(([x,y])=>[0,1,2].map(q=>o[q]+e[q]*x+(d[q]*.86+g[q]*.35)*y));s.quad(P,[d[0],d[1],d[2]+.35],[[.01,.99],[.49,.99],[.49,.775],[.01,.775]],[98,124,66],10,[.3,.3,.8,.8])}})),
  bush:[0,1,2].map(l=>shape(s=>{const r=rng(113+l);if(l===2){s.lump([0,0,.42],[.75,.75,.55],[56,84,34],20,r,3,5);return}crown(s,r,{z:.5,rx:.72,rz:.52,n:l?8:20,size:l?.5:.34,tile:l?1:0,c:[78,116,46],flat:.7,shell:.6})})),
  flower:[0,1,2].map(l=>shape(s=>{const r=rng(131+l);if(l===2){s.lump([0,0,.2],[.6,.6,.26],[150,90,70],20,r,2,5);return}
    for(let i=0;i<(l?3:7);i++)s.card([(r()-.5)*.8,(r()-.5)*.8,0],.24,0,[0,0,1],[80,120,48],10,.4,r,1);
    const C=[[236,86,112],[250,196,64],[240,128,60],[252,240,232]];for(let i=0;i<(l?4:10);i++)s.card([(r()-.5)*1.0,(r()-.5)*1.0,.32+.1*r()],.17,3,[0,0,1],C[i%4],10,.5,r)})),
  tuft:[0,1].map(l=>shape(s=>{const r=rng(151);for(let i=0;i<(l?2:4);i++){const a=i*1.1+r(),P=[[-.3,0],[.3,0],[.3,.26],[-.3,.26]].map(([q,z])=>[cos(a)*q+(i-1.5)*.13,sin(a)*q+(i%2-.5)*.2,z]);s.quad(P,[0,0,1],[[.51,.99],[.99,.99],[.99,.77],[.51,.77]],[104,124,68],10,[0,0,.8,.8])}}))};
/** Street objects. +x points towards the road. Materials: 0 painted metal, 1 lamp, 2 red 3 amber 4 green light, 9 stone */
const POLE=[78,84,86],DARK=[34,38,40],GOLD=[176,138,58],STONE=[186,180,166],SEAT=[202,196,182],LIGHT=[255,236,200],stem=(s,x,y,z0,z1,r0,r1,c,m=0,n=8)=>s.tube([[x,y,z0,r0],[x,y,z1,r1]],n,c,m);
export const PROPS={
  lamp:[0,1,2].map(l=>shape(s=>{const n=l?4:8;
    if(!l){stem(s,0,0,0,.55,.20,.17,DARK);stem(s,0,0,.55,.68,.20,.10,GOLD)}
    s.tube([[0,0,0,.085],[0,0,7.6,.055]],n,POLE,0);s.tube([[0,0,7.5,.05],[.55,0,8.25,.045],[1.75,0,8.5,.04]],l?3:6,POLE,0);s.box(1.45,-.13,8.44,2.25,.13,8.56,DARK);
    s.quad([[1.5,-.11,8.43],[2.2,-.11,8.43],[2.2,.11,8.43],[1.5,.11,8.43]],[0,0,-1],SQ,LIGHT,1);
    if(l<2){s.tube([[0,0,6.0,.04],[-.75,0,6.35,.035]],l?3:5,POLE,0);s.box(-1.1,-.09,6.30,-.62,.09,6.39,DARK);s.quad([[-1.06,-.08,6.29],[-.66,-.08,6.29],[-.66,.08,6.29],[-1.06,.08,6.29]],[0,0,-1],SQ,LIGHT,1)}})),
  signal:[0,1,2].map(l=>shape(s=>{const head=(x,y,z)=>{s.box(x-.10,y-.17,z,x+.10,y+.17,z+1.02,DARK);[[.80,[232,40,28],2],[.50,[242,166,30],3],[.20,[36,206,110],4]].forEach(([h,c,m])=>s.disc([x+.112,y,z+h],'x',.115,l?5:10,[1,0,0],c,m))};
    s.tube([[0,0,0,.10],[0,0,5.6,.07]],l?4:8,POLE,0);s.tube([[0,0,5.4,.06],[0,1.6,5.75,.05],[0,3.9,5.85,.045]],l?3:6,POLE,0);head(.12,0,2.5);head(.12,3.7,4.78)})),
  walk:[0,1].map(l=>shape(s=>{stem(s,0,0,0,3.0,.055,.05,POLE,0,l?4:8);s.box(-.09,-.15,2.25,.09,.15,2.85,DARK);
    s.quad([[.095,-.10,2.58],[.095,.10,2.58],[.095,.10,2.78],[.095,-.10,2.78]],[1,0,0],SQ,[232,40,28],2);s.quad([[.095,-.10,2.32],[.095,.10,2.32],[.095,.10,2.52],[.095,-.10,2.52]],[1,0,0],SQ,[36,206,110],4)})),
  bollard:[0,1].map(l=>shape(s=>{stem(s,0,0,0,.72,.075,.065,[206,200,186],9,l?5:9);s.lump([0,0,.75],[.085,.085,.07],[206,200,186],9,()=>.5,l?2:3,l?5:8);stem(s,0,0,.52,.60,.079,.078,[176,42,34],0,l?5:9)})),
  drain:[shape(s=>{s.quad([[-.34,-.17,0],[.34,-.17,0],[.34,.17,0],[-.34,.17,0]],[0,0,1],SQ,[62,64,66],0);for(let i=0;i<7;i++){const x=-.27+i*.09;s.quad([[x-.018,-.13,.004],[x+.018,-.13,.004],[x+.018,.13,.004],[x-.018,.13,.004]],[0,0,1],SQ,[12,12,13],9)}})],
  cover:[shape(s=>s.disc([0,0,.004],'z',.33,16,[0,0,1],[60,61,63],0))],
  bench:[0,1].map(l=>shape(s=>{for(const y of [-.62,.62])s.box(-.20,y-.09,0,.20,y+.09,.40,STONE,9);s.box(-.25,-.85,.40,.25,.85,.48,SEAT,9);if(!l)s.box(-.27,-.85,.48,-.20,.85,.84,SEAT,9)})),
  bin:[0,1].map(l=>shape(s=>{stem(s,0,0,.05,.80,.21,.25,[42,96,62],0,l?5:10);stem(s,0,0,.80,.88,.27,.20,[34,72,48],0,l?5:10)}))};
const canvas=(w,h)=>{const k=document.createElement('canvas');k.width=w;k.height=h;return k};
/** Leaf pictures: light shapes with a clear background; the plant gives the colour */
export function leafPicture(size=512){const k=canvas(size,size),g=k.getContext('2d'),r=rng(5),h=size/2;
  const leaf=(x,y,a,L,w,v)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(L*.45,-w,L,0);g.quadraticCurveTo(L*.45,w,0,0);g.fillStyle=`rgb(${v|0},${v|0},${v*.92|0})`;g.fill();g.strokeStyle='rgba(255,255,255,.20)';g.lineWidth=1;g.beginPath();g.moveTo(0,0);g.lineTo(L,0);g.stroke();g.restore()};
  const tile=(x,y,f)=>{g.save();g.beginPath();g.rect(x,y,h,h);g.clip();g.translate(x,y);f();g.restore()};
  tile(0,0,()=>{for(let i=0;i<78;i++){const a=r()*2*PI,q=sqrt(r())*h*.36;leaf(h/2+cos(a)*q,h/2+sin(a)*q,a+(r()-.5)*1.6,h*.15*(.8+r()*.5),h*.034,95+r()*105)}});
  tile(h,0,()=>{for(let i=0;i<300;i++){const a=r()*2*PI,q=sqrt(r())*h*.42;leaf(h/2+cos(a)*q,h/2+sin(a)*q,r()*2*PI,h*.062,h*.016,85+r()*120)}});
  tile(0,h,()=>{const y=h*.265;for(let i=0;i<64;i++){const t=i/64,L=h*.21*(1-.55*Math.abs(t-.35)-.35*t*t);for(const s of [-1,1])leaf(h*.02+t*h*.94,y,s*(1.05-.35*t),L*1.05,h*.0085,105+r()*95)}
    g.fillStyle='rgb(200,196,150)';g.fillRect(h*.01,y-h*.006,h*.96,h*.012);g.save();g.translate(h/2,h*.985);for(let i=0;i<27;i++)leaf(0,0,-PI/2+(i-13)*.105,h*.42*(1-.018*Math.abs(i-13)),h*.017,100+r()*95);g.restore()});
  tile(h,h,()=>{for(let i=0;i<13;i++){const x=h*(.12+.76*r()),y=h*(.08+.36*r()),a=r()*6;for(let p=0;p<5;p++)leaf(x,y,a+p*1.2566,h*.075,h*.030,205+r()*50);g.fillStyle='rgb(255,214,96)';g.beginPath();g.arc(x,y,h*.014,0,7);g.fill()}
    for(let i=0;i<80;i++)leaf(h*(.04+.92*r()),h*.995,-PI/2+(r()-.5)*.7,h*(.20+.24*r()),h*.010,105+r()*120)});
  return k}
/** Shop signs with ordinary Khmer words. No real shop or brand is copied. */
export const WORDS=[['កាហ្វេ','COFFEE'],['ហាងបាយ','RICE SHOP'],['ឱសថស្ថាន','PHARMACY'],['កាត់សក់','BARBER'],['ហាងទូរស័ព្ទ','PHONES'],['គុយទាវ','NOODLES'],['ហាងនំប៉័ង','BAKERY'],['សៀវភៅ','BOOKS'],['ហាងមាស','JEWELLERY'],['ជួសជុលម៉ូតូ','MOTO REPAIR'],['ផ្ទះសំណាក់','GUESTHOUSE'],['គ្លីនិកធ្មេញ','DENTAL'],['ហាងផ្កា','FLOWERS'],['សម្លៀកបំពាក់','CLOTHING'],['បោកអ៊ុត','LAUNDRY'],['ទឹកក្រឡុក','SMOOTHIES'],['គ្រឿងសំណង់','HARDWARE'],['ហាងវ៉ែនតា','OPTICS'],['ថតរូប','PHOTO'],['ម៉ាស្សា','MASSAGE'],['បាយ សម្ល','KHMER FOOD'],['គ្រឿងទេស','GROCERY'],['កុំព្យូទ័រ','COMPUTERS'],['ហាងតែ','TEA HOUSE'],['កាត់ដេរ','TAILOR'],['គ្រឿងអគ្គិសនី','ELECTRIC'],['ផ្លែឈើ','FRUIT'],['ម្ហូបសមុទ្រ','SEAFOOD'],['ហាងស្បែកជើង','SHOES'],['សាលាភាសា','LANGUAGES'],['ហាងកង់','BICYCLES'],['ការិយាល័យ','OFFICE']];
export async function signPicture(){
  await Promise.all(["700 34px 'Noto Sans Khmer'",'600 18px Inter'].map(f=>document.fonts.load(f,'កA').catch(()=>{})));
  const k=canvas(1024,512),g=k.getContext('2d'),C=[['#0d3b66','#fff'],['#8c1c13','#ffe9a8'],['#f4f1e8','#1b4d3e'],['#ffc72c','#4a1c10'],['#14532d','#fdf6d8'],['#fdfdfb','#a4161a'],['#5b2a86','#fff'],['#1d1d1f','#ffd166']];
  WORDS.forEach(([km,en],i)=>{const x=(i%4)*256,y=Math.floor(i/4)*64,[b,f]=C[(i*5+(i>>2))%8];g.fillStyle=b;g.fillRect(x,y,256,64);g.strokeStyle=f;g.globalAlpha=.5;g.strokeRect(x+3.5,y+3.5,249,57);g.globalAlpha=1;g.fillStyle=f;g.textAlign='center';g.textBaseline='middle';g.font="700 25px 'Noto Sans Khmer',sans-serif";g.fillText(km,x+128,y+25,236);g.font='600 12px Inter,sans-serif';g.fillText(en,x+128,y+51,236)});
  return k}
/** Repeating noise: r fine grain | g soft clouds | b, a other clouds */
export function noisePicture(n=256){
  const r=rng(99),d=new Uint8Array(n*n*4),layer=f=>{const G=Array.from({length:f*f},r);return (x,y)=>{const u=x/n*f,v=y/n*f,i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j,a=s*s*(3-2*s),b=t*t*(3-2*t),q=(p,o)=>G[((j+o)%f)*f+(i+p)%f];return (q(0,0)*(1-a)+q(1,0)*a)*(1-b)+(q(0,1)*(1-a)+q(1,1)*a)*b}};
  const sum=l=>{const F=l.map(([f,w])=>[layer(f),w]);return (x,y)=>{let s=0;for(const [q,w] of F)s+=q(x,y)*w;return s}},C=[sum([[4,.40],[8,.27],[16,.16],[32,.10],[64,.07]]),sum([[5,.38],[11,.28],[23,.18],[47,.10],[90,.06]]),sum([[6,.40],[13,.30],[27,.20],[50,.10]])],st=v=>max(0,min(255,(v-.5)*1.75*255+128));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const o=4*(y*n+x);d[o]=r()*255;d[o+1]=st(C[0](x,y));d[o+2]=st(C[1](x,y));d[o+3]=st(C[2](x,y))}
  return {d,n}}
