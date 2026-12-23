// Camera in local metres. x east, y north, z up. The field names follow version 4 so its saved views still fit:
// w = width of the view in metres at the target, a = heading in radians, e = sine of the camera height angle (1 = straight down).
export const ORIGIN=[8700,1170],LIMIT=[-26400,-18900,16100,18900],MINW=10,MAXW=42000;
const S=2396,co=Math.cos,si=Math.sin;
export const toLatLon=(x,y)=>{const X=(x+ORIGIN[0])/S+12963.5,Y=(y+ORIGIN[1])/S-7662.5+8192;return [Math.atan(Math.sinh(Y*Math.PI/8192))*180/Math.PI,X/16384*360-180]};
export const toLocal=(lat,lon)=>[((lon+180)/360*16384-12963.5)*S-ORIGIN[0],(7662.5-8192+8192/Math.PI*Math.asinh(Math.tan(lat*Math.PI/180)))*S-ORIGIN[1]];
export const FOV3=30*Math.PI/180,FOV2=2.4*Math.PI/180;

export class Camera{
  constructor(){this.x=-90;this.y=-165;this.z=0;this.w=4930;this.a=0;this.e=.69;this.fov=FOV3;this.W=1;this.H=1;this.m=new Float32Array(16)}
  set(p){for(const k of ['x','y','z','w','a','e','fov'])if(p[k]!==undefined)this[k]=p[k];return this.update()}
  get(){const {x,y,z,w,a,e,fov}=this;return {x,y,z,w,a,e,fov}}
  update(){
    if(this.free)return this.loose();
    this.w=Math.min(MAXW,Math.max(MINW,this.w));this.e=Math.min(1,Math.max(.09,this.e));
    this.x=Math.min(LIMIT[2],Math.max(LIMIT[0],this.x));this.y=Math.min(LIMIT[3],Math.max(LIMIT[1],this.y));
    const {a,e}=this,c=Math.sqrt(Math.max(0,1-e*e)),t=Math.tan(this.fov/2),as=this.W/this.H,d=this.w/2/(t*as);
    const f=this.f=[si(a)*c,co(a)*c,-e],r=this.r=[co(a),-si(a),0],u=this.u=[si(a)*e,co(a)*e,c];
    this.d=d;this.eye=[this.x-f[0]*d,this.y-f[1]*d,this.z-f[2]*d];this.t=t;this.as=as;
    const flat=this.fov<.3,N=this.near=flat?Math.max(d*.03,d-this.w*2-700):Math.max(.4,d*.03),F=this.far=flat?d+this.w*2+200:Math.max(d*6,7000);
    const m=this.m;for(let k=0;k<3;k++){m[4*k]=r[k]/(t*as);m[4*k+1]=u[k]/t;m[4*k+2]=f[k]*(F+N)/(F-N);m[4*k+3]=f[k]}
    m[12]=m[13]=0;m[14]=-2*F*N/(F-N);m[15]=0;this.mpp=2*t/this.H;// metres per css pixel at distance 1
    return this}
  /** Drone and street cameras: free = {x,y,z, a heading, p pitch (up is positive), fov} */
  loose(){const q=this.free,s=Math.sin(q.p),c=Math.cos(q.p),a=this.a=q.a,t=Math.tan(q.fov/2),as=this.W/this.H,m=this.m;this.fov=q.fov;this.e=-s;this.t=t;this.as=as;this.eye=[q.x,q.y,q.z];
    const f=this.f=[si(a)*c,co(a)*c,s],r=this.r=[co(a),-si(a),0],u=this.u=[-si(a)*s,-co(a)*s,c],N=this.near=Math.min(1.5,Math.max(.12,q.z*.05)),F=this.far=Math.max(6000,q.z*14);
    this.x=q.x+si(a)*20;this.y=q.y+co(a)*20;this.z=0;this.d=Math.max(60,q.z*2);this.w=Math.max(140,q.z*4);
    for(let k=0;k<3;k++){m[4*k]=r[k]/(t*as);m[4*k+1]=u[k]/t;m[4*k+2]=f[k]*(F+N)/(F-N);m[4*k+3]=f[k]}m[12]=m[13]=0;m[14]=-2*F*N/(F-N);m[15]=0;this.mpp=2*t/this.H;return this}
  /** screen position of a point; third value is the distance along the view */
  project(X,Y,Z=0){const p=[X-this.eye[0],Y-this.eye[1],Z-this.eye[2]],m=this.m,w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2];
    return [(1+(m[0]*p[0]+m[4]*p[1]+m[8]*p[2])/w)*this.W/2,(1-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2])/w)*this.H/2,w]}
  ray(px,py){const u=(2*px/this.W-1)*this.t*this.as,v=(1-2*py/this.H)*this.t;return [0,1,2].map(k=>this.f[k]+u*this.r[k]+v*this.u[k])}
  /** ground point under a screen position, or null above the horizon */
  ground(px,py,z=this.z){const q=this.ray(px,py);if(q[2]>-1e-3)return null;const s=(z-this.eye[2])/q[2];return s>0&&s<this.d*12?[this.eye[0]+q[0]*s,this.eye[1]+q[1]*s]:null}
  /** Moves the target down the line of sight to street level, without changing the picture. */
  settle(){if(this.free||Math.abs(this.z)<.5)return;const s=this.eye[2]/this.e;if(s>0&&s<this.d*2.2&&s>this.d*.3){this.x=this.eye[0]+this.f[0]*s;this.y=this.eye[1]+this.f[1]*s;this.w*=s/this.d;this.z=0;this.update()}}
  /** -1 outside the view, otherwise the distance to the nearest point of the box */
  box(b){const E=this.eye,m=this.m;let l=0,r=0,t=0,o=0,n=0,q=0;
    for(let i=0;i<8;i++){const x=b[i&1?3:0]-E[0],y=b[i&2?4:1]-E[1],z=b[i&4?5:2]-E[2],w=m[3]*x+m[7]*y+m[11]*z,X=m[0]*x+m[4]*y+m[8]*z,Y=m[1]*x+m[5]*y+m[9]*z;
      if(X<-w)l++;if(X>w)r++;if(Y<-w)t++;if(Y>w)o++;if(w<this.near)n++;if(w>this.far)q++}
    if(l===8||r===8||t===8||o===8||n===8||q===8)return -1;
    const x=Math.max(b[0]-E[0],0,E[0]-b[3]),y=Math.max(b[1]-E[1],0,E[1]-b[4]),z=Math.max(b[2]-E[2],0,E[2]-b[5]);return Math.sqrt(x*x+y*y+z*z)}
}
/** Version 4 place row [name,X,Y,Z,width,heading,tilt] -> camera, framed as version 4 framed it */
export function placeView(p,W,H){return {x:p[1]-ORIGIN[0],y:p[2]-ORIGIN[1],z:p[3]*(p[3]>100?.51:.37),w:p[4]*Math.max(1,W/H*.77),a:p[5],e:p[6]}}
export function homeView(W,H){return W<660?{x:-90,y:-165,z:0,w:3630,a:1.46,e:.78}:{x:-90,y:-165,z:0,w:Math.max(4930,2450*W/H),a:0,e:.69}}
