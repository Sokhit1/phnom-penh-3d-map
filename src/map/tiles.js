// Decides which tiles are needed for the camera, loads the nearest first and frees the ones left behind.
/** Closer than this (metres per pixel) roads and ground use the full sector; farther away the small overview copy. */
export const NEAR_ROADS=1.6;
export class Tiles{
  constructor(base,index,renderer,onchange){
    this.base=base;this.ix=index;this.r=renderer;this.onchange=onchange;this.tiles=new Map();this.jobs=new Map();this.queue=[];this.failed=new Map();this.nid=1;this.received=0;this.ready=[];
    const n=Math.min(3,Math.max(1,(navigator.hardwareConcurrency||4)-2));
    this.workers=Array.from({length:n},()=>{const w=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});w.onmessage=e=>this.reply(e.data);w.onerror=e=>{e.preventDefault();this.dead=e.message||'worker';this.onchange('error')};w.load=0;return w});
    for(const [set,list] of Object.entries(index.tiles))for(const [k,size] of Object.entries(list)){const [i,j]=k.split('_').map(Number),big=set==='g'||set==='h'||set==='o',s=big?3200:800,x=big?i*3200-700:i*800-700,y=big?j*3200-370:j*800-370;
      this.tiles.set(set+'/'+k,{id:set+'/'+k,set,kind:set==='h'?'houses':'chunks',size,b:[x-60,y-60,-1,x+s+60,y+s+60,set==='g'||set==='o'?5:60],state:0,used:0})}
    addEventListener('online',()=>this.retry())}
  async file(name,kind,x){return new Promise((ok,no)=>this.send({id:name,url:name,kind,ok,no,x}))}
  /** full address of a data file, with the data version */
  url(id){return new URL(this.base+id+(id.endsWith('.bin')?'':'.bin')+'?v='+this.ix.v,document.baseURI).href}
  send(t){const w=this.workers.reduce((a,b)=>b.load<a.load?b:a),id=this.nid++;w.load++;t.job=id;this.jobs.set(id,{t,w});w.postMessage({id,kind:t.kind,url:this.url(t.id),x:t.x||(t.kind==='houses'&&this.ix.hide?{hide:this.ix.hide}:undefined)})}
  reply(m){const j=this.jobs.get(m.id);if(!j)return;
    if(m.bytes){this.received+=m.bytes;this.onchange('bytes');return}
    if(m.retry){this.onchange('retry');return}
    this.jobs.delete(m.id);j.w.load--;const t=j.t;
    if(t.ok){m.ok?t.ok(m.ok):t.no(Error(m.fail));return}
    if(m.ok){t.state=2;this.ready.push([t,m.ok])}
    else if(m.aborted)t.state=0;else{t.state=4;t.error=m.fail;this.failed.set(t.id,t);this.onchange('failed')}
    this.onchange('tile')}
  retry(){for(const t of this.failed.values())t.state=0;this.failed.clear();this.onchange('tile')}
  /** Uploads finished tiles, a few milliseconds at a time so movement stays smooth. */
  upload(ms){const t0=performance.now();let n=0;while(this.ready.length&&(n===0||performance.now()-t0<ms)){const [t,d]=this.ready.shift();t.mesh=this.r.mesh(t.kind==='houses'?'house':'tile',d.vert,d.index);t.list=d.list||d.cells;t.state=3;t.used=performance.now();n++}return n}
  want(cam,q,opt){
    const now=performance.now(),need=[];const flat=cam.fov<.3;
    for(const t of this.tiles.values()){
      const d=cam.box(t.b);t.d=d;if(d<0)continue;const m=d*cam.mpp;let p;
      if(t.set==='o')p=m*.4;else if(t.set==='g'){if(m>NEAR_ROADS)continue;p=m}else if(t.set==='h'){if(!opt.buildings||m>14)continue;p=m*1.6+.4}
      else if(t.set==='d'){if(m>q.near)continue;p=m*1.2+.2}else{if(m>q.full||flat)continue;p=m+.6}
      t.used=now;if(t.state===0){t.p=p;need.push(t)}}
    need.sort((a,b)=>a.p-b.p);
    const wanted=new Set(need);
    // stop downloads that are no longer in view
    for(const {t,w} of this.jobs.values())if(!t.ok&&t.state===1&&t.d<0&&now-t.used>1500)w.postMessage({abort:t.job});
    let busy=0;for(const {t} of this.jobs.values())if(!t.ok)busy++;
    for(const t of need){if(busy>=q.jobs)break;t.state=1;busy++;this.send(t)}
    this.pending=wanted.size;this.busy=busy+this.ready.length;
    if(this.r.bytes>q.budget*1e6){const old=[...this.tiles.values()].filter(t=>t.state===3&&now-t.used>800).sort((a,b)=>a.used-b.used||b.d-a.d);for(const t of old){if(this.r.bytes<q.budget*.8e6)break;this.drop(t)}}
  }
  drop(t){if(t.mesh)this.r.free(t.mesh);t.mesh=t.list=null;t.state=0}
  lost(){for(const t of this.tiles.values()){t.mesh=t.list=null;if(t.state===3)t.state=0}this.ready=[]}
  get(id){const t=this.tiles.get(id);return t&&t.state===3?t:null}
}
