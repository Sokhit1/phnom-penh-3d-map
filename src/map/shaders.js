// All drawing programs. Colours, wall patterns and the simple shadow direction come from version 4.
const head='#version 300 es\nprecision highp float;precision highp int;precision highp usampler2D;\n';
export const vertex=kind=>head+`
uniform mat4 uMat;uniform vec3 uOff,uEye;uniform vec2 uScale;uniform bool uShadow;uniform sampler2D uPal;
${kind==='house'?`layout(location=0) in ivec4 aPos;flat out int vKind;out vec3 vLocal;`:
  kind==='inst'?`layout(location=0) in vec4 aPos;layout(location=1) in vec4 iA;layout(location=2) in vec4 iB;layout(location=3) in float iZ;`:
  kind==='float'?`layout(location=0) in vec3 aPos;layout(location=1) in uint aCol;`:`layout(location=0) in uvec4 aPos;`}
flat out vec3 vColor;out vec3 vPos;
void main(){vec3 p;
${kind==='house'?`vec3 l=vec3(vec2(aPos.xy)/32.,float(aPos.z)*.01);p=uOff+l;vKind=aPos.w&15;vLocal=l;vColor=vec3(1.);`:
  kind==='inst'?`p=vec3(mix(iA.xy+iA.zw*aPos.y,iB.xy+iB.zw*aPos.y,aPos.x),aPos.z+iZ)+uOff;vColor=texelFetch(uPal,ivec2(int(aPos.w),0),0).rgb;`:
  kind==='float'?`p=(aPos-uEye);vColor=texelFetch(uPal,ivec2(int(aCol),0),0).rgb;`:
  `p=uOff+vec3(vec2(aPos.xy)*uScale.x,float(aPos.z)*uScale.y);vColor=texelFetch(uPal,ivec2(int(aPos.w),0),0).rgb;`}
if(uShadow){float h=max(0.,p.z+uEye.z-.58);p.xy+=vec2(.46,-.36)*h;p.z=.58-uEye.z;}
vPos=p;gl_Position=uMat*vec4(p,1.);}`;
export const fragment=kind=>head+`
in vec3 vPos;flat in vec3 vColor;${kind==='house'?'flat in int vKind;in vec3 vLocal;':''}
uniform bool uShadow,uLit;uniform float uNight,uFar,uPx;uniform vec3 uHaze;out vec4 rgba;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 float dist=length(vPos),fog=smoothstep(.45,1.,dist/uFar);
 if(uShadow){rgba=vec4(.095,.17,.22,.29*(1.-fog)*(1.-.5*uNight));return;}
 vec3 base=vColor,glow=vec3(0.);vec3 lit=vec3(1.);
 if(uLit){vec3 N=normalize(cross(dFdx(vPos),dFdy(vPos)));float d=max(0.,dot(N,normalize(vec3(-.46,.36,1.))));
  lit=vec3(.60,.65,.72)+d*vec3(.58,.53,.45)+.1*abs(N.y);
${kind==='house'?`
  const vec3 paint[8]=vec3[8](vec3(.77,.52,.405),vec3(.52,.65,.71),vec3(.78,.755,.71),vec3(.62,.65,.66),vec3(.94,.86,.736),vec3(.81,.853,.838),vec3(.96,.93,.83),vec3(.72,.80,.83));
  base=paint[clamp(vKind,0,7)];float near=1.-smoothstep(.3,.75,dist*uPx);
  if(vKind>=4&&near>0.){vec2 uv=vec2(dot(vLocal.xy,vec2(-N.y,N.x))/3.25,vLocal.z/3.3);vec2 p=abs(fract(uv)-.5);
   float f=(1.-smoothstep(.27,.33,p.x))*(1.-smoothstep(.25,.31,p.y))*near;base=mix(base,vec3(.23,.37,.435),f*.82);
   glow=vec3(1.,.74,.36)*f*step(.62,hash(floor(uv)+floor(N.xy*7.)))*uNight*.85;}`:''}
 }
 vec3 c=base*lit;c=mix(c,c*vec3(.20,.26,.40)+vec3(.012,.02,.04),uNight)+glow;
 rgba=vec4(mix(c,uHaze,fog),1.);}`;
export const skyVertex=head+`out vec2 vUv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUv=p;gl_Position=vec4(p,.99999,1.);}`;
export const skyFragment=head+`in vec2 vUv;uniform vec3 uF,uR,uU,uHaze,uTop;out vec4 rgba;void main(){vec3 d=normalize(uF+vUv.x*uR+vUv.y*uU);rgba=vec4(mix(uHaze,uTop,smoothstep(0.,.45,d.z)),1.);}`;

/* place names: a picture placed on the screen */
export const spriteVertex=`#version 300 es
uniform vec4 uRect;out vec2 uv;void main(){uv=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(uRect.xy+uv*uRect.zw,0,1);}`;
export const spriteFragment=`#version 300 es
precision mediump float;uniform sampler2D uTex;in vec2 uv;out vec4 rgba;void main(){rgba=texture(uTex,uv);}`;
