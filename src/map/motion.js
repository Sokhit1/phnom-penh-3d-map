// Movement shared by the 3D map and the 2D picture map: flights, zoom, pan and the view centre.
import {FOV2,FOV3,toLatLon,homeView} from './camera.js';
const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,near=(a,b)=>a-Math.round((a-b)/(2*Math.PI))*2*Math.PI;
export class Motion extends EventTarget{
  emit(type,detail){this.dispatchEvent(new CustomEvent(type,{detail}))}
  home(){return {...homeView(this.canvas.parentElement.clientWidth,this.canvas.parentElement.clientHeight),fov:FOV3}}
  draw(){if(!this.pending){this.pending=true;requestAnimationFrame(t=>this.frame(t))}}
  /** Smooth flight to a camera. Zooms out in the middle when the target is far away. */
  fly(to,{ms,instant}={}){this.cams?.release();this.stop();const c=this.cam,A=c.get(),B={...A,...to};if(to.fov===undefined)B.fov=this.is3D?FOV3:FOV2;if(!this.is3D){B.e=1;B.fov=FOV2}else if(B.e>.995&&to.e===undefined)B.e=.69;
    B.a=near(B.a,A.a);const dist=Math.hypot(B.x-A.x,B.y-A.y),peak=Math.max(A.w,B.w,Math.min(9000,dist*1.15)),hump=Math.log(peak/Math.max(A.w,B.w));
    if(instant||document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches){c.set(B);this.moved();return Promise.resolve()}
    const T=ms||Math.min(2600,700+320*Math.log2(1+dist/Math.max(60,B.w))+180*Math.abs(Math.log2(B.w/A.w)));
    return new Promise(done=>{this.anim={t0:0,T,step:t=>{const s=ease(t),L=(p,q)=>p+(q-p)*s;c.set({x:L(A.x,B.x),y:L(A.y,B.y),z:L(A.z,B.z),a:L(A.a,B.a),e:L(A.e,B.e),w:Math.exp(L(Math.log(A.w),Math.log(B.w))+hump*4*t*(1-t)),fov:Math.exp(L(Math.log(A.fov),Math.log(B.fov)))})},done};this.draw()})}
  stop(){if(this.anim){const d=this.anim.done;this.anim=null;d()}}
  moved(){this.last=performance.now();this.emit('move');this.draw()}
  zoom(f,px,py,smooth){const c=this.cam;if(px===undefined){px=c.W/2;py=c.H/2}if(smooth){const g=c.ground(px,py)||[c.x,c.y],k=Math.min(42000/c.w,Math.max(10/c.w,f));return this.fly({x:g[0]+(c.x-g[0])*k,y:g[1]+(c.y-g[1])*k,w:c.w*k},{ms:320})}
    c.settle();const g=c.ground(px,py);c.set({w:c.w*f});if(g){const h=c.ground(px,py);if(h)c.set({x:c.x+g[0]-h[0],y:c.y+g[1]-h[1]})}this.moved()}
  pan(x0,y0,x1,y1){const c=this.cam;let a=c.ground(x0,y0),b=c.ground(x1,y1);const lim=c.d*4;if(a&&b&&Math.hypot(a[0]-c.eye[0],a[1]-c.eye[1])<lim&&Math.hypot(b[0]-c.eye[0],b[1]-c.eye[1])<lim)c.set({x:c.x+a[0]-b[0],y:c.y+a[1]-b[1]});
    else{const k=c.w/c.W,u=-(x1-x0)*k,v=(y1-y0)*k/Math.max(.25,c.e);c.set({x:c.x+u*c.r[0]+v*Math.sin(c.a),y:c.y+u*c.r[1]+v*Math.cos(c.a)})}this.moved()}
  center(){const c=this.cam;return toLatLon(c.x,c.y)}
  /** Runs the flight for this frame; returns true while one is active */
  step(now){const n=this.anim;if(!n)return false;if(!n.t0)n.t0=now-8;const t=Math.min(1,(now-n.t0)/n.T);n.step(t);if(t>=1){this.anim=null;n.done()}this.last=performance.now();this.emit('move');return true}
}
