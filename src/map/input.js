// Mouse, touch and keyboard. One finger moves the map; two fingers zoom around their middle, turn and tilt.
export function bindInput(v){
  const el=v.canvas,P=new Map();let two=null,down=null,glide=null;
  const at=e=>{const b=el.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('wheel',e=>{e.preventDefault();if(v.cam.free)return;v.stop();const p=at(e),k=e.deltaMode===1?18:e.deltaMode===2?200:1;v.zoom(Math.exp(Math.max(-240,Math.min(240,e.deltaY*k))*(e.ctrlKey?.008:.0014)),...p)},{passive:false});
  el.addEventListener('pointerdown',e=>{if(v.cam.free)return;el.setPointerCapture(e.pointerId);v.stop();glide=null;v.cam.settle();P.set(e.pointerId,at(e));down=P.size===1?{p:at(e),t:performance.now(),moved:0,alt:e.button===2||e.shiftKey||e.ctrlKey}:null;two=null;el.classList.add('drag');el.focus({preventScroll:true})});
  el.addEventListener('pointermove',e=>{const old=P.get(e.pointerId);if(!old)return;const p=at(e);
    if(P.size===1){if(down){down.moved+=Math.hypot(p[0]-old[0],p[1]-old[1]);if(down.moved<4&&e.pointerType!=='mouse')return}
      if(down?.alt)v.turn((p[0]-old[0])*.006,(p[1]-old[1])*.004);else{v.pan(...old,...p);const t=performance.now();glide={vx:(p[0]-old[0]),vy:(p[1]-old[1]),dt:Math.max(4,t-(glide?.t||t-16)),t}}
      P.set(e.pointerId,p);return}
    P.set(e.pointerId,p);if(P.size!==2)return;
    const [a,b]=[...P.values()],now={m:[(a[0]+b[0])/2,(a[1]+b[1])/2],d:Math.hypot(a[0]-b[0],a[1]-b[1]),g:Math.atan2(b[1]-a[1],b[0]-a[0]),a:[...a],b:[...b]};
    if(!two){two={...now,start:now,mode:null};return}
    if(!two.mode){const s=two.start,da=a[1]-s.a[1],db=b[1]-s.b[1],pinch=Math.abs(now.d-s.d),turn=Math.abs(((now.g-s.g+9.425)%6.283)-3.1416)*now.d;
      if(Math.abs(da)>9&&Math.abs(db)>9&&da*db>0&&pinch<14&&turn<18)two.mode='tilt';else if(pinch>10||turn>14||Math.hypot(now.m[0]-s.m[0],now.m[1]-s.m[1])>24)two.mode='free';else return;Object.assign(two,now)}
    if(two.mode==='tilt')v.turn(0,(now.m[1]-two.m[1])*.0045);
    else{let r=now.g-two.g;if(r>Math.PI)r-=2*Math.PI;if(r<-Math.PI)r+=2*Math.PI;
      v.pan(...two.m,...now.m);if(now.d>8)v.zoom(two.d/now.d,...now.m);
      if(Math.abs(r)>1e-4){const c=v.cam,g=c.ground(...now.m);c.set({a:c.a-r});if(g){const h=c.ground(...now.m);if(h)c.set({x:c.x+g[0]-h[0],y:c.y+g[1]-h[1]})}v.moved()}}
    Object.assign(two,now)});
  const up=e=>{if(!P.delete(e.pointerId))return;two=null;if(P.size)return;el.classList.remove('drag');
    if(down&&down.moved<6&&performance.now()-down.t<450&&e.type==='pointerup'&&!down.alt){v.emit('tap',{x:down.p[0],y:down.p[1]});const n=performance.now();if(v.lastTap&&n-v.lastTap<320){v.zoom(.5,...down.p,true);v.lastTap=0}else v.lastTap=n}
    else if(glide&&performance.now()-glide.t<60&&!down?.alt&&!matchMedia('(prefers-reduced-motion:reduce)').matches){let {vx,vy,dt}=glide;vx*=16/dt;vy*=16/dt;if(Math.hypot(vx,vy)>3){const me=glide,run=()=>{if(glide!==me||v.anim)return;vx*=.92;vy*=.92;if(Math.hypot(vx,vy)<.4)return;const c=v.cam;v.pan(c.W/2,c.H*.6,c.W/2+vx,c.H*.6+vy);requestAnimationFrame(run)};requestAnimationFrame(run)}}
    down=null};
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  el.addEventListener('keydown',e=>{if(v.cam.free||e.metaKey||e.ctrlKey||e.altKey)return;const c=v.cam,s=c.W*.12,m=[c.W/2,c.H/2],k={ArrowLeft:[s,0],ArrowRight:[-s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];
    if(k){if(e.shiftKey)v.turn(k[0]/s*.12,k[1]/s*.05);else{c.settle();v.pan(...m,m[0]+k[0],m[1]+k[1])}}else if(e.key==='+'||e.key==='=')v.zoom(.68,undefined,undefined,true);else if(e.key==='-')v.zoom(1.48,undefined,undefined,true);else if(e.key.toLowerCase()==='n')v.fly({a:0},{ms:450});else return;e.preventDefault()});
}
