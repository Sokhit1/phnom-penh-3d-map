// Drawing programs of version 6: physically based light, sky, water, facades and plants.
const head=`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;precision highp sampler2DShadow;
layout(std140) uniform Env{vec4 e_dir,e_sun,e_sky,e_gnd,e_zen,e_hor,e_glow,e_eye,e_zone,e_sc,e_sr,e_su,e_opt,e_mir;};
#define NIGHT e_dir.w
#define TIME e_sun.w
#define DETAIL e_opt.x
`;
/* e_dir: to the sun, night | e_sun: light, seconds | e_sky: light from above, exposure | e_gnd: light from below, haze per metre | e_zen, cloud | e_hor, view limit | e_glow, -
   e_eye: camera, metres per pixel at 1 m | e_zone: area with lamp light x0 y0 x1 y1 | e_sc, e_sr, e_su: shadow picture | e_opt: detail, reflections, lamp light, 2D | e_mir: mirror pass */
const vert=(kind,shadow)=>head+`
uniform mat4 uMat;uniform vec3 uOff;uniform vec2 uScale;uniform sampler2D uPal;
out vec3 vPos;
${{tile:`layout(location=0) in uvec4 aPos;flat out vec4 vCol;`,
 float:`layout(location=0) in vec3 aPos;layout(location=1) in uint aCol;flat out vec4 vCol;`,
 inst:`layout(location=0) in vec4 aPos;layout(location=1) in vec4 iA;layout(location=2) in vec4 iB;layout(location=3) in float iZ;flat out vec4 vCol;`,
 house:`layout(location=0) in ivec4 aPos;flat out int vKind;out vec3 vLoc;`,
 facade:`layout(location=0) in ivec4 aPos;layout(location=1) in uvec4 aUv;flat out ivec2 vKind;out vec2 vUv;flat out vec2 vDim;out float vZ;`,
 plant:`layout(location=0) in vec3 aPos;layout(location=1) in vec4 aNrm;layout(location=2) in vec2 aUv;layout(location=3) in vec4 aCol;layout(location=4) in vec4 iPos;layout(location=5) in vec4 iVar;uniform vec2 uFade;out vec3 vN;out vec2 vUv;out vec4 vC;flat out vec2 vI;`}[kind]}
void main(){vec3 p;
${{tile:`p=uOff+vec3(vec2(aPos.xy)*uScale.x,float(aPos.z)*uScale.y);vCol=texelFetch(uPal,ivec2(int(aPos.w),0),0);`,
 float:`p=aPos-e_eye.xyz;vCol=texelFetch(uPal,ivec2(int(aCol),0),0);`,
 inst:`p=vec3(mix(iA.xy+iA.zw*aPos.y,iB.xy+iB.zw*aPos.y,aPos.x),aPos.z+iZ)+uOff;vCol=texelFetch(uPal,ivec2(int(aPos.w),0),0);`,
 house:`vec3 l=vec3(vec2(aPos.xy)/32.,float(aPos.z)*.01);p=uOff+l;vKind=aPos.w;vLoc=l;`,
 facade:`vec3 l=vec3(vec2(aPos.xy)/32.,float(aPos.z)*.01);p=uOff+l;vKind=ivec2(aPos.w,int(aUv.w));vUv=vec2(aUv.xy)*.01;vDim=vec2(float(aUv.y),float(aUv.z))*.01;vUv.y=l.z;vZ=l.z;`,
 plant:`float s=iPos.w*.001,r=iVar.x*.001,c=cos(r),n=sin(r);vec3 q=aPos*s;q.xy=mat2(c,n,-n,c)*q.xy;vec3 b=vec3(iPos.xy/32.,iPos.z*.01)+uOff;
  float w=aNrm.w*s,ph=TIME*1.15+iPos.x*.011+iPos.y*.007;q.xy+=vec2(sin(ph),cos(ph*.83+aPos.z))*w*.16+vec2(sin(TIME*3.7+aPos.x*2.+iPos.x),cos(TIME*3.1+aPos.y*2.))*w*.035;
  p=b+q;vN=vec3(mat2(c,n,-n,c)*aNrm.xy,aNrm.z);vUv=aUv;vC=aCol;vI=vec2(iVar.z/32767.,iVar.y<.5?0.:(abs(c)>abs(n)?1.:2.));
  if(uFade.y>0.){float d=length(b);if(d<uFade.x||d>=uFade.y)p=vec3(0.,0.,1e7);}`}[kind]}
${shadow?`vec3 k=p-e_sc.xyz;vPos=p;gl_Position=vec4(dot(k,e_sr.xyz)*e_sc.w,dot(k,e_su.xyz)*e_sc.w,-dot(k,e_dir.xyz)*e_sc.w*.5,1.);`:`if(e_mir.x<0.)p.z=e_mir.y-p.z;vPos=p;gl_Position=uMat*vec4(p,1.);`}}`;
const common=`
uniform sampler2D uPal,uNoise,uLamp,uShore,uMirror,uLeaf,uSign;uniform sampler2DShadow uShadow;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
vec3 lin(vec3 c){return c*c*(.32*c+.68);}
vec3 sky(vec3 d){float h=max(d.z,0.);vec3 c=mix(e_hor.rgb,e_zen.rgb,1.-exp(-h*3.4));float s=max(dot(d,e_dir.xyz),0.);return c+e_glow.rgb*(1.-NIGHT)*(pow(s,5.)*.30+pow(s,48.)*.55)*(1.-.6*h);}
vec3 film(vec3 c){c*=e_sky.w;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}
vec3 haze(vec3 c,vec3 p){if(e_opt.w>.5)return c;float d=length(p);vec3 v=p/max(d,.01);float f=1.-exp(-d*e_gnd.w*(1.-.35*clamp(v.z*3.,-1.,1.)));f=max(f,smoothstep(.55,.98,d/e_hor.w));return mix(c,sky(normalize(vec3(v.xy,.03))),f);}
/** share of sunlight that reaches a point; the edge is softened with nine samples */
float sunlit(vec3 p,vec3 N){if(e_sr.w<=0.)return 1.;vec3 q=p-e_sc.xyz+N*(1.3/(e_sc.w*2048.)+.03);vec2 u=vec2(dot(q,e_sr.xyz),dot(q,e_su.xyz))*e_sc.w;float m=max(abs(u.x),abs(u.y));if(m>.985)return 1.;
 vec3 s=vec3(u*.5+.5,.5-dot(q,e_dir.xyz)*e_sc.w*.25-.0006);const float t=1.15/2048.;
 float l=texture(uShadow,s)*2.+texture(uShadow,s+vec3(t,t*.4,0.))+texture(uShadow,s+vec3(-t*.4,t,0.))+texture(uShadow,s+vec3(-t,-t*.4,0.))+texture(uShadow,s+vec3(t*.4,-t,0.));
 return mix(l/6.,1.,smoothstep(.86,.985,m));}
/** light of the street lamps: a picture of all light pools in the detailed area, an even faint glow elsewhere */
vec3 lamps(vec3 w,vec3 N,float road){if(NIGHT<.02)return vec3(0.);vec2 u=(w.xy-e_zone.xy)/(e_zone.zw-e_zone.xy);vec2 b=step(vec2(0.),u)*step(u,vec2(1.));float in_=b.x*b.y*e_opt.z,l=in_>0.?texture(uLamp,u).r*1.9:0.;l=mix(.16*road,l,in_);
 return vec3(1.,.62,.27)*l*NIGHT*(.35+.65*max(N.z,.25))*exp(-max(w.z-3.5,0.)*.30);}
vec3 lit(vec3 a,vec3 N,vec3 p,vec3 w,float ao,float s,float road){return a*(e_sun.rgb*max(dot(N,e_dir.xyz),0.)*s+mix(e_gnd.rgb,e_sky.rgb,N.z*.5+.5)*ao+lamps(w,N,road));}
float glint(vec3 N,vec3 v,float k){vec3 h=normalize(e_dir.xyz-v);return pow(max(dot(N,h),0.),k);}
`;
const surface=`
vec4 nz(vec2 u){return texture(uNoise,u);}
/** ground materials; m is the material number from data/index.json */
vec3 ground(int m,vec3 col,vec3 p,vec3 w,float dist,inout vec3 N,inout float gloss){
 float near=DETAIL*(1.-smoothstep(25.,140.,dist)),mid=DETAIL*(1.-smoothstep(200.,1500.,dist));vec4 a=nz(w.xy*.0117),b=nz(w.xy*.19),big=nz(w.xy*.0013+.31);
 if(m==1){float v=.066+.020*(a.g-.5)*mid*2.+.016*(big.g-.5)*mid*2.;v*=1.+near*(.55*(nz(w.xy*.9).r-.5)+.25*(b.r-.5));
  vec2 q=floor(w.xy/vec2(5.3,3.1));float h=hash(q);vec2 f=abs(fract(w.xy/vec2(5.3,3.1))-.5);if(h>.955)v*=1.-.22*mid*step(max(f.x,f.y),.43);
  v*=1.-.35*near*smoothstep(.60,.66,a.b)*smoothstep(.45,.6,b.g);gloss=.10+.25*smoothstep(.55,.8,a.g);N=normalize(N+vec3(nz(w.xy*.7).ba-.5,0.)*.16*near);return vec3(v,v*1.015,v*1.05);}
 // Staggered concrete pavers, with mortar and a sun-facing bevel at close range.
 if(m==2){
  vec2 g=w.xy*vec2(2.5,5.);
  vec2 px=max(fwidth(g),vec2(.001));
  g.x+=.5*mod(floor(g.y),2.);
  vec2 cell=floor(g),uv=fract(g);
  vec2 edge=min(uv,1.-uv);
  float j=near*(1.-smoothstep(.2,.75,max(px.x,px.y)));
  vec2 joint=1.-smoothstep(vec2(.006,.012),vec2(.018,.036)+px*.5,edge);
  vec3 slab=mix(lin(col)*.76,vec3(.34,.215,.155),.38*step(.74,hash(floor(w.xy/4.))));
  vec3 c=mix(lin(col)*.72,slab*(.93+.14*hash(cell)),j);
  c*=1.-.46*j*max(joint.x,joint.y);
  N=normalize(N+vec3(sign(uv-.5)*joint,0.)*.24*j);
  return c*(.87+.26*b.g);
 }
 if(m==8){vec3 c=lin(col);vec2 d=w.xy-vec2(641.,-1052.);float r=length(d),t=atan(d.y,d.x);vec2 g=vec2(r*.8,t*floor(r)*.45),f=abs(fract(g)-.5);float j=near;c*=.90+.18*a.g+.10*j*hash(floor(g));c*=1.-.30*j*smoothstep(.46,.485,f.x);float ring=smoothstep(.12,.0,abs(fract(r/6.)-.5)-.38);return mix(c,vec3(.34,.17,.11),.55*ring*mid);}
 if(m==3){float g=a.g*.5+b.g*.3+big.g*.35;vec3 c=mix(vec3(.062,.096,.030),vec3(.150,.172,.066),smoothstep(.3,.85,g));c=mix(c,vec3(.23,.19,.095),.45*smoothstep(.66,.85,a.b)*mid);c*=1.+near*.7*(nz(w.xy*1.3).r-.5);return mix(lin(col)*.62,c,.35+.65*DETAIL);}
 if(m==6){vec3 c=mix(lin(col)*vec3(.60,.585,.54),vec3(.33,.27,.19),.5*smoothstep(.45,.75,a.g)*mid);c*=.86+.30*b.g*mid+.30*near*(nz(w.xy*.8).r-.5);return mix(c,vec3(.30,.29,.27),.6*smoothstep(.52,.60,big.b)*mid);}
 if(m==7){return vec3(.52,.505,.465)*(.80+.30*b.g*near+.12*a.g);}
 // Preserve the mapped paint colours and coverage as thin lines recede.
 if(m==5){
  float grain=nz(w.xy*.74).r;
  float chip=smoothstep(.61,.78,.48*grain+.32*b.g+.20*a.g);
  float dirt=mid*smoothstep(.35,.8,a.g);
  vec3 stripe=lin(col)*(.94-.14*dirt+.12*near*(grain-.5));
  gloss=.16+.22*near*(1.-chip);
  return mix(stripe,vec3(.067,.068,.071),chip*.78*near);
 }
 return lin(col);}
/** rivers and ponds: moving ripples, sky and sun reflection, muddy shallows near the bank */
vec3 water(vec3 p,vec3 w,float dist){vec2 u0=(w.xy-vec2(-26400.,-18900.))/vec2(42500.,37800.);float sh=texture(uShore,u0).r;bool river=sh>.42;vec3 v=p/dist;float t=TIME*e_opt.y;
 vec2 s=vec2(0.);float n=1.-smoothstep(80.,900.,dist),far=1.-smoothstep(600.,6000.,dist);
 mat2 R1=mat2(.80,.60,-.60,.80),R2=mat2(.28,-.96,.96,.28);
 s+=(nz(R1*w.xy*.021+vec2(.010,.013)*t).ba-.5)*.9*far;s+=(nz(R2*w.xy*.077-vec2(.021,-.012)*t).ab-.5)*.75*n;s+=(nz(R2*w.xy*.0031+vec2(-.0016,.002)*t).ba-.5)*.6*(1.-.75*smoothstep(900.,5000.,dist));
 vec3 N=normalize(vec3(s*(river?.13:.07),1.));float bank=1.;if(river)bank=clamp((sh-.5)*2.,0.,1.);
 vec3 deep=river?mix(vec3(.150,.120,.066),vec3(.070,.078,.055),smoothstep(0.,.75,bank)):vec3(.030,.105,.115);
 vec3 r=reflect(v,N);r.z=abs(r.z);float f=.025+.975*pow(1.-max(dot(-v,N),0.),5.);f=min(f,.78);
 vec3 c=deep*(e_sky.rgb*1.15+e_sun.rgb*.30*max(e_dir.z,0.)),m=sky(normalize(r+vec3(0.,0.,.04)));
 if(e_mir.z>0.){vec4 q=texture(uMirror,gl_FragCoord.xy*e_mir.zw+N.xy*.055*vec2(1.,-1.));m=mix(m,q.rgb*q.rgb/max(e_sky.w,.2)*1.1,q.a);}
 c=mix(c,m,f);c+=e_sun.rgb*glint(N,v,river?190.:320.)*(1.-NIGHT*.6)*2.2*sunlit(p,vec3(0.,0.,1.));
 // city lights drawn out on the ripples close to the banks
 if(river&&NIGHT>.02){float k=smoothstep(.34,.03,bank)*smoothstep(.0,.04,bank);c+=vec3(1.,.55,.22)*NIGHT*k*.22*pow(nz(vec2(w.x*.006+w.y*.002,w.y*.0013+t*.004)).g,3.)*(1.+2.*s.x)*1.5;}
 return c+lamps(w,vec3(0.,0.,1.),0.)*.10;}
`;
const fragTile=head+`in vec3 vPos;flat in vec4 vCol;uniform vec4 uSpot[4];uniform int uCls;out vec4 rgba;`+common+surface+`
void main(){float dist=length(vPos);vec3 w=vPos+e_eye.xyz,N=normalize(cross(dFdx(vPos),dFdy(vPos)));float uGlow=0.;for(int i=0;i<4;i++)if(distance(w.xy,uSpot[i].xy)<uSpot[i].z)uGlow=max(uGlow,uSpot[i].w);if(e_mir.x<0.){w.z=e_mir.y-vPos.z+e_eye.z;}
 int m=int(vCol.a*255.+.5);bool up=N.z>.92;vec3 v=vPos/dist,c;float gloss=0.,s;
 if(uCls==0&&m==4){c=water(vPos,w,dist);rgba=vec4(film(haze(c,vPos)),1.);return;}
 if(uCls==0||uCls==1&&m==1&&up){if(!up&&m!=7&&N.z>.5){N=vec3(0.,0.,1.);}s=sunlit(vPos,N);vec3 M=N;vec3 a=m>0&&(up||m==7||m==2)?ground(m,vCol.rgb,vPos,w,dist,M,gloss):lin(vCol.rgb)*.9;
  c=lit(a,M,vPos,w,1.,s,m==1||m==5?1.:.45);if(gloss>0.){float f=pow(1.-max(dot(-v,M),0.),5.);c+=sky(reflect(v,M))*f*gloss*.55+e_sun.rgb*glint(M,v,24.)*gloss*.05*s;}
  if(m==5&&NIGHT>.02)c+=a*NIGHT*.05;}
 else{ // landmarks, bridges, signs
  vec3 a=lin(vCol.rgb),raw=a;float g0=dot(a,vec3(.3,.59,.11)),gild=smoothstep(.10,.34,a.r-a.b)*smoothstep(.45,.62,a.g/max(a.r,.01));a=mix(a,vec3(g0)*vec3(1.06,.97,.90),.42*smoothstep(.0,.25,a.r-a.b))*mix(1.,.80,smoothstep(.05,.30,a.r-a.b)*step(uCls==1?0.:1.,.5));a=mix(a,raw,gild);s=sunlit(vPos,N);float lum=dot(a,vec3(.3,.6,.1)),gold=smoothstep(.10,.34,a.r-a.b)*smoothstep(.22,.42,a.r),glass=smoothstep(.05,.0,lum)*step(abs(N.z),.3)*step(12.,w.z)*DETAIL*step(uGlow,1.5);
  float n=texture(uNoise,vec2(w.x+w.y,w.z*.7)*.05).g;a*=.88+.24*n*DETAIL;
  c=lit(a,N,vPos,w,.72+.28*smoothstep(0.,5.,w.z),s,.4);float f=pow(1.-max(dot(-v,N),0.),5.);vec3 r=sky(reflect(v,N)*vec3(1.,1.,sign(reflect(v,N).z)));
  c+=r*(glass*(.12+.75*f)+gold*a*.55+f*.05);c+=e_sun.rgb*s*(gold*a*1.3*glint(N,v,18.)+glass*glint(N,v,120.));
  if(NIGHT>.02){vec3 warm=vec3(1.,.66,.34);float h=w.z;
   // floodlights: bright at the foot, fading upwards; bridges keep their towers and cables lit to the top
   float fl=uGlow>1.5?.58*exp(-h/24.)+.24:uGlow>.5?.30+.22*exp(-abs(h-14.)/18.):.07;c+=(a*.85+.03)*warm*fl*NIGHT*(1.15-.55*N.z)*1.5;
   if(glass>0.||uGlow<.5&&h>14.&&abs(N.z)<.2&&gold<.5){vec2 q=vec2(dot(w.xy,vec2(-N.y,N.x))/2.6,h/3.4),i=floor(q),g=abs(fract(q)-.5);float o=step(.66,hash(i+floor(N.xy*9.)))*step(g.x,.36)*step(g.y,.30)*(1.-smoothstep(.35,.9,dist*e_eye.w));c+=mix(vec3(1.,.70,.36),vec3(.75,.85,1.),step(.7,hash(i+3.)))*o*NIGHT*.55;c+=warm*.030*NIGHT*smoothstep(.35,.9,dist*e_eye.w);}}}
 rgba=vec4(film(haze(c,vPos)),1.);}`;
/* ---------- buildings ---------- */
const paint=`
vec3 paintOf(int s,int style){int i=s&15;const vec3 P[16]=vec3[16](vec3(.70,.60,.42),vec3(.74,.69,.57),vec3(.66,.50,.29),vec3(.72,.71,.67),vec3(.55,.62,.58),vec3(.76,.72,.62),vec3(.62,.44,.33),vec3(.70,.65,.50),vec3(.50,.58,.64),vec3(.74,.64,.50),vec3(.66,.66,.62),vec3(.72,.57,.47),vec3(.60,.62,.48),vec3(.76,.74,.70),vec3(.68,.55,.36),vec3(.58,.57,.54));
 vec3 c=P[i]*.82;if(style==3)c=mix(vec3(.10,.14,.17),vec3(.20,.24,.25),float((s>>4)&3)/3.);if(style==2)c=mix(c,vec3(.52,.53,.52),.55);if(style==5)c=vec3(.72,.58,.27);if(style==6)c=vec3(.70,.56,.30);return c;}
vec3 roofOf(int k,int s,vec2 u,float near){float t=float((s>>4)&15)/15.;vec3 n=texture(uNoise,u*.021).rgb;vec3 c;
 if(k==0){c=mix(vec3(.36,.125,.062),vec3(.27,.115,.075),t);float r=abs(fract((u.x+u.y*.03)*2.2)-.5);c*=1.-.28*near*smoothstep(.2,.5,r);c*=.72+.5*n.g;}
 else if(k==1){c=mix(vec3(.09,.19,.29),vec3(.13,.25,.27),t);c*=1.-.30*near*smoothstep(.36,.5,abs(fract(u.x*1.6)-.5));c=mix(c,vec3(.22,.12,.07),.45*smoothstep(.58,.75,n.b));}
 else if(k==3){c=mix(vec3(.30,.31,.31),vec3(.38,.36,.33),t);c*=1.-.30*near*smoothstep(.36,.5,abs(fract(u.y*1.6)-.5));c=mix(c,vec3(.25,.13,.07),.5*smoothstep(.55,.72,n.b));}
 else{c=mix(vec3(.40,.385,.35),vec3(.31,.305,.29),t);c*=.66+.62*n.g;c=mix(c,vec3(.13,.125,.11),.40*smoothstep(.56,.74,n.b));}return c;}
float bx(vec2 p,vec2 h,vec2 e){vec2 q=clamp((h-abs(p))/max(e,1e-4)+.5,0.,1.);return q.x*q.y;}
vec3 glassy(vec3 v,vec3 N,float dark,float s){vec3 r=reflect(v,N);r.z=abs(r.z)+.02;float f=.09+.80*pow(1.-max(dot(-v,N),0.),4.);return mix(vec3(.022,.030,.034)*dark*(e_sky.rgb*2.+.2),sky(r),f)+e_sun.rgb*glint(N,v,260.)*s*1.6;}
vec3 room(float h){return h<.55?vec3(1.,.66,.33):h<.85?vec3(1.,.83,.58):vec3(.72,.86,1.);}
`;
const fragHouse=head+`in vec3 vPos,vLoc;flat in int vKind;out vec4 rgba;`+common+paint+`
void main(){float dist=length(vPos);vec3 w=vPos+e_eye.xyz,N=normalize(cross(dFdx(vPos),dFdy(vPos))),v=vPos/dist;int k=vKind&15,style=(vKind>>4)&7,sd=vKind>>7;float s=sunlit(vPos,N),px=dist*e_eye.w;vec3 c;
 if(k<4||N.z>.7){c=lit(roofOf(k&3,sd,vLoc.xy,1.-smoothstep(.1,.3,px)),N,vPos,w,1.,s,0.);}
 else{vec3 a=paintOf(sd,style);float ao=.62+.38*smoothstep(0.,9.,vLoc.z);a*=.86+.28*texture(uNoise,vec2((vLoc.x+vLoc.y)*.03,vLoc.z*.008)).g;
  vec2 q=vec2(dot(vLoc.xy,vec2(-N.y,N.x))/3.3,vLoc.z/3.4),i=floor(q),e=fwidth(q);float n=(1.-smoothstep(.35,.95,px))*DETAIL,h=hash(i+floor(N.xy*7.)+float(sd));vec2 hw=style==3?vec2(.47,.42):vec2(.29,.27);float o=bx(fract(q)-.5,hw,e);float cover=mix(style==3?.80:.32,o,n);
  c=mix(lit(a,N,vPos,w,ao,s,.3),glassy(v,N,1.,s),cover);if(NIGHT>.02)c+=room(hash(i+5.))*NIGHT*mix(.045,o*step(style==3?.62:.58,h)*.75,n)*step(1.,vLoc.z);}
 rgba=vec4(film(haze(c,vPos)),1.);}`;
const fragFacade=head+`in vec3 vPos;flat in ivec2 vKind;in vec2 vUv;flat in vec2 vDim;in float vZ;out vec4 rgba;`+common+paint+`
void main(){float dist=length(vPos);vec3 w=vPos+e_eye.xyz,N=normalize(cross(dFdx(vPos),dFdy(vPos))),v=vPos/dist;int type=vKind.x&15,sd=vKind.y;bool front=(vKind.x&16)!=0,party=(vKind.x&32)!=0;float s=sunlit(vPos,N),px=dist*e_eye.w,near=1.-smoothstep(.12,.45,px);vec3 c,emi=vec3(0.);
 vec3 n4=texture(uNoise,w.xy*.03+w.z*.05).rgb;
 if(type==15){int k=int(vUv.x*100.+.5)&3;c=lit(roofOf(k,sd,w.xy,near),N,vPos,w,1.,s,0.);}
 else if(type>=8){vec3 a=vec3(.5);float g=0.;
  if(type==8)a=paintOf(sd,0)*.88*(.8+.35*n4.g);
  else if(type==9){vec2 u=vec2(vUv.x*8.,vUv.y);float bar=step(.5,abs(fract(u.x)-.5)*2.),t=(vZ-vDim.y);if(px<.06&&bar<.5&&t<-.09&&t>-.88)discard;a=((sd>>5)&3)==0?vec3(.55,.42,.18):((sd>>5)&3)==1?vec3(.12):vec3(.62);if(px>=.06)a*=.8;}
  else if(type==10){a=vec3(.60,.60,.57)*(.75+.4*n4.g);vec2 u=fract(vUv*1.0);a*=1.-.4*near*step(.5,fract(vZ*9.));}
  else if(type==11){a=vec3(.55,.57,.58);g=.55;}
  else if(type==12){int t=(sd>>3)&3;vec3 q=t==0?vec3(.09,.27,.16):t==1?vec3(.46,.09,.07):t==2?vec3(.08,.18,.36):vec3(.55,.38,.10);a=mix(q,vec3(.70,.68,.62),step(.5,fract(vUv.x*1.4))*.85);}
  else if(type==13){vec2 u=vec2(vUv.x,1.-(vDim.y-vZ)/.9);int i=(sd>>2)&31;vec2 cell=vec2(float(i&3),float(i>>2));a=lin(texture(uSign,(cell+vec2(clamp(vUv.x/max(vDim.x,.1),.004,.996),1.-clamp((vZ-vDim.y+1.)/1.,.01,.99)))/vec2(4.,8.)).rgb)*.9;emi=a*NIGHT*(((sd>>8)&3)==0?.15:.95);}
  else a=paintOf(sd>>3,0)*.9;
  c=lit(a,N,vPos,w,.85,s,.5);if(g>0.){vec3 r=reflect(v,N);c+=sky(vec3(r.xy,abs(r.z)))*g*.35;}}
 else{float H=vDim.y,L=max(vDim.x,.2),u=vUv.x,z=vZ;vec3 a=paintOf(sd,type);float st=texture(uNoise,vec2(u*.11+float(sd&63)*.13,z*.012)).g,gr=texture(uNoise,vec2(u*.35,z*.31)).g;
  float dirt=smoothstep(.48,.85,st)*(.35+.65*smoothstep(0.,1.,z/H))+.55*smoothstep(1.1,0.,z)*gr;a*=.97-.42*dirt*DETAIL;a*=.93+.14*gr*near;
  float ao=.66+.34*smoothstep(0.,7.,z),gh=min(4.1,H),fh=type==3?3.7:3.35;
  if(party||L<1.3||DETAIL<.5&&px>.4){a=mix(a,vec3(.40,.37,.33),party?.45:0.);c=lit(a,N,vPos,w,ao,s,.3);}
  else{float bw=type==3?1.7:type==2?3.0+float(sd&3)*.4:2.6+float((sd>>2)&3)*.45,nb=max(1.,floor(L/bw+.5)),B=L/nb,cx=(fract(u/B)-.5)*B,bi=floor(u/B);bool gf=front&&type!=1&&H>3.2&&z<gh;
   float nf=max(1.,floor((H-gh-.7)/fh+.5)),F=(H-gh-.7)/nf,fz=z-gh,fi=floor(fz/F),cz=(fract(fz/F)-.5)*F;if(H-gh<2.4){nf=1.;F=max(H-.9,2.);fi=z<.5?-1.:0.;cz=z-.5-F*.5;gf=front&&type!=1&&H>3.2&&z<min(3.3,H-.5);}else if(z<gh){fi=-1.;cz=z-gh*.55;}
   vec2 e=vec2(fwidth(u),fwidth(z))+.004;float h=hash(vec2(bi,fi)+float(sd&1023)*.37),top=step(H-.72,z);vec3 wall=lit(a,N,vPos,w,ao,s,.5);
   if(gf){ // shop front: roller shutter, open shop or glass
    float zt=min(2.9,H-.8),o=bx(vec2(cx,z-zt*.5-.1),vec2(B*.5-.16,zt*.5),e),m=hash(vec2(bi,float(sd)));vec3 sh;
    if(m<.34){float r=.5+.5*sin(z*34.);sh=lit(mix(vec3(.34,.38,.40),vec3(.42,.40,.36),hash(vec2(float(sd),3.)))*(1.-.30*r*near)*(1.-.3*dirt),N,vPos,w,.7,s,.8);}
    else{vec3 in_=vec3(.055,.045,.036)*(1.+2.*texture(uNoise,vec2(u*.23,z*.21)).g);sh=m<.68?in_*(e_sky.rgb*1.6+.1)+in_*e_sun.rgb*s*.3:glassy(v,N,1.2,s);float fr=1.-bx(vec2(mod(cx,1.15)-.57,z-1.4),vec2(.53,1.25),e);if(m>=.68)sh=mix(sh,lit(vec3(.30),N,vPos,w,.8,s,.5),fr*.8);emi+=room(m)*NIGHT*o*(.22+.42*texture(uNoise,vec2(u*.5,z*.6)).r)*step(.40,m);}
    c=mix(wall,sh,o);}
   else if(type==3){vec2 q=vec2(fract(u/B)-.5,fract(z/F)-.5);float o=bx(q,vec2(.47,.46),e/vec2(B,F)),sp=step(.32,q.y);vec3 gl=glassy(v,normalize(N+.012*vec3(hash(vec2(bi,fi))-.5,hash(vec2(fi,bi))-.5,0.)),1.3,s);gl=mix(gl,gl*.55+wall*.25,sp*near);c=mix(wall,gl,mix(.88,o,near));emi+=room(h)*NIGHT*mix(.12,o*step(.52,h)*(1.-sp),near)*.62;}
   else{int f=(sd>>6)&3;vec2 hw=type==2?vec2(B*.44,.72):f==0?vec2(.62,.68):f==1?vec2(.95,.62):f==2?vec2(.48,.86):vec2(.78,.78);hw.x=min(hw.x,B*.42);hw.y=min(hw.y,F*.36);if(fi<0.)hw=vec2(min(.5,B*.3),.5);
    vec2 q=vec2(cx,cz+(fi<0.?-.2:.05));float o=bx(q,hw,e),fr=bx(q,hw+.09,e)-o,mu=o*(1.-bx(vec2(abs(q.x)-hw.x*.5,q.y),vec2(hw.x*.5-.03,hw.y-.03),e));o*=1.-top;fr*=1.-top;
    vec3 gl=glassy(v,N,1.,s);float cu=step(.55,hash(vec2(bi+3.,fi)));gl=mix(gl,lit(mix(vec3(.55,.50,.42),vec3(.30,.36,.40),h),N,vPos,w,.5,s,.2),cu*.35);gl*=1.-.55*smoothstep(hw.y-.35,hw.y,q.y); // shade under the lintel
    vec3 fc=lit(((sd>>8)&1)==0?vec3(.62):vec3(.16,.11,.07),N,vPos,w,.9,s,.4);float cov=mix(4.*hw.x*hw.y/(B*F)*(1.-top),o,near);c=mix(wall,gl,cov);c=mix(c,fc,(fr+mu)*near);
    float ledge=smoothstep(.10,.0,abs(cz+hw.y+.13))*step(abs(cx),hw.x+.12)*near*(1.-top);c=mix(c,wall*1.12,ledge);float sill=smoothstep(.45,.0,-(cz+hw.y+.18))*step(cz,-hw.y-.18)*step(abs(cx),hw.x)*near;c*=1.-.12*sill;
    emi+=room(hash(vec2(bi,fi*3.)+float(sd&255)))*NIGHT*mix(.07,o*step(.60,h)*(cu>.5?.55:.95),near)*.75*(1.-top);
    float band=smoothstep(.09,.03,abs(cz+F*.5))*step(0.,fi);c*=1.-.24*band*near;}
   c*=1.-.35*smoothstep(.05,.0,abs(z-H+.75))*near;}}
 c+=emi;rgba=vec4(film(haze(c,vPos)),1.);}`;
/* ---------- plants and street objects ---------- */
const fragPlant=head+`in vec3 vPos,vN;in vec2 vUv;in vec4 vC;flat in vec2 vI;uniform float uEst;out vec4 rgba;`+common+`
void main(){int m=int(vC.a*255.+.5);float dist=length(vPos);vec3 w=vPos+e_eye.xyz,v=vPos/dist,a=lin(vC.rgb),N=normalize(vN),c;float A=1.;
 if(m>=10){if(m<20){vec4 t=texture(uLeaf,vUv);float px=dist*e_eye.w;if(t.a<.12)discard;a*=t.rgb*1.30;A=clamp((t.a-mix(.42,.22,smoothstep(.03,.2,px)))/max(fwidth(t.a),.02)+.5,0.,1.);}else{vec3 q=w*.9;float n=texture(uNoise,q.xy*.31+q.z*.23).g*.6+texture(uNoise,q.xy*.9-q.z*.7).b*.4;a*=.30+1.35*n;N=normalize(N+vec3(texture(uNoise,q.xy*.4+q.z*.3).ba-.5,.25)*1.1);}
  a=mix(a,a*vec3(1.35,1.12,.62),vI.x*.55)*(.80+.40*fract(vI.x*7.3));float s=sunlit(vPos,vec3(0.,0.,1.)*.4),d=dot(N,e_dir.xyz),wrap=max(d*.62+.38,0.),back=pow(max(dot(v,e_dir.xyz),0.),4.)*.55*max(-dot(N,v),0.3);
  c=a*(e_sun.rgb*(wrap*.72+back)*(.18+.82*s)+mix(e_gnd.rgb,e_sky.rgb,N.z*.5+.5)*(.70+.45*max(N.z,0.))+lamps(w,vec3(0.,0.,1.),0.)*.8);}
 else{N=normalize(N);if(dot(N,v)>0.)N=-N;float s=sunlit(vPos,N);if(m==9)a*=.6+.8*texture(uNoise,vec2(w.x+w.y,w.z*.4)*.6).g;c=lit(a,N,vPos,w,.9,s,.5);
  if(m==1){c=mix(a*.6,vec3(1.,.72,.40)*2.6,NIGHT);}else if(m==2||m==3||m==4){
// Illustrative 72 s cycle. Opposing approaches share an axis. Walk heads
    // (variant 0) have an exclusive interval and a clearance before restart.
    float t=mod(TIME,72.);
    float phase=t-(vI.y-1.)*28.;
    int lamp=2;
    if(vI.y<.5){if(t>=56.&&t<68.)lamp=4;}
    else if(phase>=0.&&phase<26.)lamp=phase<23.?4:3;
    c=m==lamp?a*(2.4+1.1*NIGHT)+vec3(.045):a*.055+vec3(.009);
  }else if(m==0){vec3 r=reflect(v,N);c+=sky(vec3(r.xy,abs(r.z)))*.07;}}
 rgba=vec4(film(haze(c,vPos)),A);}`;
export const depthOnly=`#version 300 es
precision mediump float;void main(){}`;
const depthLeaf=`#version 300 es
precision mediump float;uniform sampler2D uLeaf;in vec2 vUv;in vec4 vC;void main(){int m=int(vC.a*255.+.5);if(m>=10&&m<20&&texture(uLeaf,vUv).a<.35)discard;}`;
export const skyV=head+`out vec2 vUv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUv=p;gl_Position=vec4(p,.999999,1.);}`;
export const skyF=head+`in vec2 vUv;uniform vec3 uF,uR,uU;out vec4 rgba;`+common+`
void main(){vec3 d=normalize(uF+vUv.x*uR+vUv.y*uU);vec3 c=sky(d);float s=dot(d,e_dir.xyz);
 if(NIGHT<.9){c+=e_sun.rgb*(smoothstep(.99985,.99996,s)*6.+pow(max(s,0.),900.)*.8)*(1.-NIGHT)*step(-.02,d.z);}
 else{c+=vec3(.80,.86,1.)*smoothstep(.99975,.99985,s)*.9*step(0.,d.z);vec2 g=d.xy/(1.+d.z)*170.;vec2 i=floor(g);float h=hash(i);c+=vec3(.7,.8,1.)*step(.988,h)*smoothstep(.22,.02,length(fract(g)-.5+.3*(vec2(hash(i+1.),hash(i+2.))-.5)))*.35*smoothstep(.02,.3,d.z);}
 if(e_zen.w>0.&&d.z>.012){vec2 u=d.xy/(d.z+.09)*.055+vec2(TIME*.00035,TIME*.0002);float n=texture(uNoise,u).g*.62+texture(uNoise,u*2.7+.3).g*.27+texture(uNoise,u*7.1).g*.11,k=smoothstep(.53,.76,n)*smoothstep(.012,.14,d.z)*e_zen.w;
  float th=smoothstep(.55,.9,n);vec3 lightc=e_sun.rgb*(.24+.30*pow(max(s,0.),6.))+e_sky.rgb*1.1,dark=e_sky.rgb*.95+e_sun.rgb*.09;c=mix(c,mix(lightc,dark,th),k*.86);}
 rgba=vec4(film(c)+(hash(gl_FragCoord.xy)-.5)/255.,1.);}`;
export const KINDS=['tile','float','inst','house','facade','plant'];
export const source=(kind,shadow)=>[vert(kind,shadow),shadow?(kind==='plant'?depthLeaf:depthOnly):kind==='house'?fragHouse:kind==='facade'?fragFacade:kind==='plant'?fragPlant:fragTile];
/* ---------- bloom: only the bright parts, small and soft ---------- */
export const quadV=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
export const brightF=`#version 300 es
precision mediump float;uniform sampler2D uTex;uniform vec2 uStep;in vec2 uv;out vec4 o;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 q=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*uStep;c+=texture(uTex,uv+q).rgb;}c*=.25;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(.62,.98,l),1.);}`;
export const blurF=`#version 300 es
precision mediump float;uniform sampler2D uTex;uniform vec2 uStep;in vec2 uv;out vec4 o;void main(){vec3 c=texture(uTex,uv).rgb*.227;c+=(texture(uTex,uv+uStep*1.385).rgb+texture(uTex,uv-uStep*1.385).rgb)*.316;c+=(texture(uTex,uv+uStep*3.231).rgb+texture(uTex,uv-uStep*3.231).rgb)*.0703;o=vec4(c,1.);}`;
export const addF=`#version 300 es
precision mediump float;uniform sampler2D uTex;uniform vec2 uStep;in vec2 uv;out vec4 o;void main(){o=vec4(texture(uTex,uv).rgb*uStep.x,1.);}`;
