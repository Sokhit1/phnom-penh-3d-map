// Drone and street-level cameras. The page only calls enter(), leave() and the few settings below.
// Movement is kept apart from the picture, so that vehicles or characters can later drive the same camera (see api.js).
import {Camera,FOV3,LIMIT} from '../map/camera.js';import {Solids} from './collide.js';
const EYE=1.70,ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),near=(a,b)=>a-Math.round((a-b)/(2*Math.PI))*2*Math.PI;
const FOV={drone:58*Math.PI/180,street:68*Math.PI/180};
export class Cameras{
  constructor(view){this.v=view;this.mode='map';this.speed={drone:30,street:2.2};this.axis={x:0,y:0,z:0};this.keys=new Set();this.solids=new Solids();this.asked=new Map();this.vel=[0,0,0];this.bind()}
  get on(){return this.mode!=='map'}
  bind(){const el=this.v.canvas;let look=null;
    el.addEventListener('pointerdown',e=>{if(!this.on)return;look={id:e.pointerId,x:e.clientX,y:e.clientY};el.setPointerCapture(e.pointerId);el.focus({preventScroll:true})});
    el.addEventListener('pointermove',e=>{if(!this.on)return;const lock=document.pointerLockElement===el;if(!lock&&(!look||look.id!==e.pointerId))return;const dx=lock?e.movementX:e.clientX-look.x,dy=lock?e.movementY:e.clientY-look.y;if(!lock){look.x=e.clientX;look.y=e.clientY}this.look(dx*(lock?.0022:.0045),-dy*(lock?.0022:.0045))});
    for(const k of ['pointerup','pointercancel'])el.addEventListener(k,e=>{if(look?.id===e.pointerId)look=null});
    el.addEventListener('dblclick',()=>{if(this.on&&matchMedia('(pointer:fine)').matches)el.requestPointerLock?.()});
    el.addEventListener('wheel',e=>{if(this.on)this.setSpeed(this.speed[this.mode]*Math.exp(-clamp(e.deltaY,-120,120)*.0018))},{passive:true});
    const typing=e=>e.target.closest?.('input,textarea,select,[contenteditable]');
    addEventListener('keydown',e=>{if(!this.on||typing(e)||e.ctrlKey||e.metaKey||e.altKey)return;if(e.code==='Escape'){if(document.pointerLockElement!==el)this.leave();return}if(/^(Key[WASDQE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space)$/.test(e.code)&&!(e.code==='Space'&&e.target.closest?.('button'))){this.keys.add(e.code);this.v.draw();if(!e.code.startsWith('Shift'))e.preventDefault()}});
    addEventListener('keyup',e=>this.keys.delete(e.code));addEventListener('blur',()=>{this.keys.clear();this.axis={x:0,y:0,z:0}})}
  setSpeed(s){const [a,b]=this.mode==='drone'?[3,250]:[.8,12];this.speed[this.mode]=clamp(s,a,b);this.v.emit('speed',this.speed[this.mode])}
  look(da,dp){const f=this.v.cam.free;if(!f||this.go)return;f.a+=da;f.p=clamp(f.p+dp,-1.5,1.35);this.v.moved()}
  /** Walls and ground around a point are fetched once and kept for the last few squares */
  need(x,y,wide=70){const T=this.v.tiles;if(!T?.ix)return;const todo=[];
    for(const [i,j] of [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]]){const cx=Math.floor((x+i*wide+700)/800),cy=Math.floor((y+j*wide+370)/800),id=cx+'_'+cy;if(this.asked.has(id)){todo.push(this.asked.get(id));continue}
      const s=Math.floor(cx/4)+'_'+Math.floor(cy/4),has=(k,n)=>T.ix.tiles[k]?.[n]?T.url(k+'/'+n):null,urls=[has('h',s),has('g',s),has('d',id)],p=T.file('solids '+id,'solids',{urls,cell:[cx*800-700,cy*800-370],hide:T.ix.hide}).then(r=>{this.solids.add(r);this.v.draw()}).catch(()=>{this.asked.delete(id)});
      this.asked.set(id,p);todo.push(p);if(this.asked.size>9){const old=this.asked.keys().next().value,[a,b]=old.split('_');this.asked.delete(old);this.solids.cells.delete((a*800-700)+','+(b*800-370))}}
    return Promise.all(todo)}
  /** nearest place on the street, outside of buildings */
  open(x,y){const S=this.solids,ok=(a,b)=>{if(S.inside(a,b))return false;const h=S.floor(a,b,.3,1);if(h!==null&&h>1.2)return false;return !S.push(a,b,h??.12)[2]};if(ok(x,y))return [x,y];for(let r=3;r<160;r+=3)for(let k=0;k<16;k++){const a=x+r*Math.cos(k*Math.PI/8),b=y+r*Math.sin(k*Math.PI/8);if(ok(a,b))return [a,b]}return [x,y]}
  /** keeps the wanted direction if there is room to see, otherwise turns to the most open one */
  clear(x,y,a){const S=this.solids,see=d=>{let r=1;for(;r<60;r+=1.5)if(S.inside(x+Math.sin(d)*r,y+Math.cos(d)*r))break;return r};if(see(a)>14)return a;let best=a,m=0;for(let k=0;k<24;k++){const d=a+k*Math.PI/12,v=see(d)+4*Math.cos(d-a);if(v>m){m=v;best=d}}return best}
  /** mode 'drone' or 'street'. at: {x,y,a} in local metres; without it the middle of the map is used */
  async enter(mode,at){const v=this.v,c=v.cam;if(mode==='map')return this.leave();if(!v.is3D)await v.mode(true);if(!c.free)c.settle();v.stop();
    const now=c.free||{x:c.eye[0],y:c.eye[1],z:c.eye[2],a:c.a,p:-Math.asin(c.e),fov:c.fov},from={...now};let to;const X=at?.x??(c.free?now.x:c.x),Y=at?.y??(c.free?now.y:c.y),ticket=this.ticket=(this.ticket||0)+1;
    this.v.emit('busy',true);await Promise.race([this.need(X,Y),new Promise(o=>setTimeout(o,6000))]);this.v.emit('busy',false);if(ticket!==this.ticket)return;
    if(mode==='street'){const [x,y]=this.open(X,Y),h=this.solids.floor(x,y,3)??.12;to={x,y,z:h+EYE,a:this.clear(x,y,at?.a??now.a),p:.02}}
    else to=c.free?{...now,z:Math.max(now.z,45),p:-.28}:{x:c.eye[0]*.35+c.x*.65,y:c.eye[1]*.35+c.y*.65,z:clamp(c.eye[2]*.35,45,400),a:now.a,p:-.42};
    to.a=near(to.a,from.a);to.fov=FOV[mode];this.mode=mode;this.vel=[0,0,0];const dist=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);
    c.free=from;this.go={from,to,T:matchMedia('(prefers-reduced-motion:reduce)').matches?1:clamp(700+300*Math.log2(1+dist/20),900,2600)};v.emit('camera',mode);v.moved()}
  /** Back to the normal map, looking at the same place */
  leave(){const v=this.v,c=v.cam,f=c.free;this.ticket=(this.ticket||0)+1;if(document.pointerLockElement)document.exitPointerLock();if(!f)return;this.keys.clear();
    const T=new Camera();T.W=c.W;T.H=c.H;const ahead=Math.min(160,40+f.z);T.set({x:f.x+Math.sin(f.a)*ahead,y:f.y+Math.cos(f.a)*ahead,z:0,w:clamp(380+f.z*3,420,4000),a:f.a,e:.62,fov:FOV3});this.back=T.get();
    this.mode='map';this.go={from:{...f},to:{x:T.eye[0],y:T.eye[1],z:T.eye[2],a:T.a,p:-Math.asin(T.e),fov:FOV3},T:matchMedia('(prefers-reduced-motion:reduce)').matches?1:1300,end:()=>{c.free=null;c.set(this.back)}};v.emit('camera','map');v.moved()}
  /** Gives the camera back at once, when something else (search, a saved view) moves the map */
  release(){const c=this.v.cam,f=c.free;if(!f)return;this.ticket=(this.ticket||0)+1;if(document.pointerLockElement)document.exitPointerLock();this.keys.clear();this.mode='map';this.go=null;c.free=null;const e=clamp(-Math.sin(f.p),.3,.95),d=Math.max(f.z,30)/e,s=Math.sqrt(1-e*e);c.fov=FOV3;c.set({x:f.x+Math.sin(f.a)*s*d,y:f.y+Math.cos(f.a)*s*d,z:0,a:f.a,e,w:2*d*Math.tan(FOV3/2)*c.W/c.H});this.v.emit('camera','map')}
  /** One step. Returns true while the picture has to keep moving. */
  tick(now){const v=this.v,f=v.cam.free,dt=clamp((now-(this.t||now))/1000,0,.1);this.t=now;if(!f)return false;
    if(this.go){const g=this.go;g.t0??=now;const t=Math.min(1,(now-g.t0)/g.T),s=ease(t);for(const k of ['x','y','z','a','p','fov'])f[k]=g.from[k]+(g.to[k]-g.from[k])*s;if(t>=1){this.go=null;g.end?.()}v.emit('move');return true}
    const K=this.keys,on=(...k)=>k.some(c=>K.has(c))?1:0,turn=on('ArrowRight')-on('ArrowLeft'),drone=this.mode==='drone';let fw=on('KeyW','ArrowUp')-on('KeyS','ArrowDown')+this.axis.y,sd=on('KeyD')-on('KeyA')+this.axis.x,up=drone?on('KeyE','Space')-on('KeyQ')+this.axis.z:0;
    const l=Math.hypot(fw,sd);if(l>1){fw/=l;sd/=l}const sp=this.speed[this.mode]*(on('ShiftLeft','ShiftRight')?2.5:1),sa=Math.sin(f.a),ca=Math.cos(f.a),want=[(sa*fw+ca*sd)*sp,(ca*fw-sa*sd)*sp,up*sp*.6],k=1-Math.exp(-dt*(drone?4:11));
    f.a+=turn*dt*1.5;for(let i=0;i<3;i++)this.vel[i]+=(want[i]-this.vel[i])*k;const V=this.vel,go=Math.hypot(...V)>.02||turn!==0;if(!go){V.fill(0);return this.rise(f,dt)}
    this.need(f.x,f.y);const S=this.solids,n=Math.max(1,Math.ceil(Math.hypot(V[0],V[1])*dt/.25));
    for(let i=0;i<n;i++){let x=clamp(f.x+V[0]*dt/n,LIMIT[0]+50,LIMIT[2]-50),y=clamp(f.y+V[1]*dt/n,LIMIT[1]+50,LIMIT[3]-50);const foot=drone?f.z-1:f.z-EYE,r=drone?1.1:.38,tall=drone?2:1.75;[x,y]=S.push(x,y,foot,r,tall);if(S.crosses(f.x,f.y,x,y,foot,tall))break;
      if(!drone){const h=S.floor(x,y,foot),old=S.floor(f.x,f.y,foot);if(h!==null&&old!==null&&h<old-1.1)break;/* no walking off a bridge or a roof */}
      f.x=x;f.y=y}
    if(drone){const h=S.floor(f.x,f.y,f.z,.8)??0;f.z=clamp(f.z+V[2]*dt,h+2,1500)}else this.rise(f,dt);v.last=performance.now();v.emit('move');return true}
  /** the eye follows kerbs and ramps softly */
  rise(f,dt){if(this.mode!=='street')return false;const h=this.solids.floor(f.x,f.y,f.z-EYE);if(h===null)return false;const d=h+EYE-f.z;if(Math.abs(d)<.004)return false;f.z+=d*Math.min(1,dt*9);this.v.last=performance.now();return true}
}
