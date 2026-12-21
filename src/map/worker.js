// Downloads and decodes map tiles away from the page, with retries for each file.
import * as D from './decode.js';import {facade} from '../world/facade.js';import {solids} from '../world/collide.js';
const jobs=new Map(),wait=(ms,signal)=>new Promise((ok,no)=>{const t=setTimeout(ok,ms);signal.addEventListener('abort',()=>{clearTimeout(t);no(signal.reason)},{once:true})});
async function download(url,signal,id){
  for(let attempt=0;;attempt++){
    const ctl=new AbortController(),stop=()=>ctl.abort(signal.reason);signal.addEventListener('abort',stop,{once:true});
    let timer;const alive=()=>{clearTimeout(timer);timer=setTimeout(()=>ctl.abort(Error('stalled')),20000)};
    try{
      alive();const res=await fetch(url,{signal:ctl.signal,cache:attempt?'reload':'default'});
      if(!res.ok)throw Object.assign(Error('HTTP '+res.status),{gone:res.status===404});
      const read=res.body.getReader(),bits=[];let n=0;
      for(;;){const {done,value}=await read.read();if(done)break;alive();bits.push(value);n+=value.length;postMessage({id,bytes:value.length})}
      const all=new Uint8Array(n);let at=0;for(const b of bits){all.set(b,at);at+=b.length}
      return await D.unpack(all); // a cut-off or wrong file fails here and is downloaded again
    }catch(e){
      if(signal.aborted)throw e;
      if(attempt>=3||e.gone)throw e;
      postMessage({id,retry:attempt+1});await wait(500*3**attempt*(.8+Math.random()*.4),signal);
    }finally{clearTimeout(timer);signal.removeEventListener('abort',stop)}
  }
}
onmessage=async({data:{id,kind,url,abort,x}})=>{
  if(abort){jobs.get(abort)?.abort();return}
  const ctl=new AbortController();jobs.set(id,ctl);
  try{
    if(kind==='solids'){await D.ready;const [h,g,d]=await Promise.all(x.urls.map(u=>u?download(u,ctl.signal,id):null));if(h)h.hide=x.hide;const r=solids({h,g,d},x.cell,x.hc??(h?h.head.cells.findIndex(c=>c.x===x.cell[0]+400&&c.y===x.cell[1]+400):-1));postMessage({id,ok:r},[r.S.buffer,r.F.buffer,r.O.buffer]);jobs.delete(id);return}
    const [f]=await Promise.all([download(url,ctl.signal,id),D.ready]);let r,move;if(x?.hide)f.hide=x.hide;
    if(kind==='chunks'){r=D.chunks(f);move=[r.vert,r.index.buffer]}
    else if(kind==='houses'){r=D.houses(f);move=[r.vert,r.index.buffer]}
    else if(kind==='facade'){r=facade(f,x.cell,x.hints);move=[r.pos.buffer,r.uv.buffer,r.index.buffer]}
    else if(kind==='zone'){r={...f.head,sets:f.head.sets.map(s=>({...s,rows:D.typed(f,s.rows,Int16Array)}))};move=r.sets.map(s=>s.rows.buffer)}
    else if(kind==='base'){r=D.base(f);move=[r.pos.buffer,r.col.buffer]}
    else{r=D.instances(f);move=r.flatMap(s=>[s.v.buffer,s.i.buffer,s.inst.buffer,s.flag.buffer])}
    postMessage({id,ok:r},move);
  }catch(e){postMessage({id,fail:String(e&&e.message||e),aborted:ctl.signal.aborted})}
  jobs.delete(id);
};
