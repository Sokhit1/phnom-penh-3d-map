import {junctionIds} from '../map/junctions.js';
// Search in English and Khmer. The index (about 270 KB compressed) is only downloaded when someone uses the search box.
// Order of work: exact words first, then a tolerant search that accepts one or two wrong letters.
import {NAMES} from './km.js';
const digits=s=>s.replace(/[០-៩]/g,d=>d.charCodeAt(0)-0x17e0);
/** One spelling for the many ways the same Khmer word is typed: invisible breaks, silent signs, look-alike subscripts and the silent ending of ឯករាជ្យ */
const khmer=s=>s.replace(/[\u17c9-\u17d1\u17d3\u17dd]/g,'').replace(/\u17d2\u178a/g,'\u17d2\u178f').replace(/\u17c1\u17b8/g,'\u17be').replace(/\u17c1\u17b6/g,'\u17c4').replace(/\u17ab|\u17ac/g,'\u179a\u17b9').replace(/\u1787\u17d2\u1799/g,'\u1787');
const fold=s=>khmer(s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200d\u2060]/g,'')).replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
const ALIAS=[[/\bst\b/g,'street'],[/\bblvd\b/g,'boulevard'],[/\bave\b/g,'avenue'],[/\bbldg\b/g,'building'],[/\bhtl\b/g,'hotel'],[/\bpsar\b|\bphsar\b/g,'phsar'],[/\buni\b/g,'university'],[/\brd\b/g,'road']];
const small=new Set(['bridge','flyover','the','of','road','street','boulevard','preah','and','samdech']),words=s=>s.split(' ').filter(w=>w&&!small.has(w)&&!/^\d+$/.test(w));
const inside=(a,b)=>a.length>0&&a.every(w=>b.includes(w));
/** Fewest wrong letters between q and any part of text that starts at the beginning of a word (Khmer: anywhere) */
function distance(q,text,limit){const n=q.length,kh=/[\u1780-\u17ff]/.test(q);let row=new Uint8Array(n+1),old=new Uint8Array(n+1),older=new Uint8Array(n+1),best=99;for(let i=0;i<=n;i++)old[i]=i;
  for(let j=1;j<=text.length;j++){row[0]=kh||text[j-1]===' '?0:Math.min(9,old[0]+1);let low=row[0];for(let i=1;i<=n;i++){const same=q[i-1]===text[j-1];let v=Math.min(old[i-1]+(same?0:1),old[i]+1,row[i-1]+1);if(i>1&&j>1&&q[i-1]===text[j-2]&&q[i-2]===text[j-1])v=Math.min(v,older[i-2]+1);row[i]=v;if(v<low)low=v}
    if(row[n]<best){best=row[n];if(!best)return 0}const t=older;older=old;old=row;row=t}
  return best<=limit?best:99}
export class Search{
  constructor(base,core){this.base=base;this.core=core.map(e=>this.entry(e,1))}
  entry(e,boost=0){const more=(NAMES[e.id]||[]).filter(Boolean),names=[e.en,e.km,...more].filter(Boolean).map(s=>digits(fold(s)));return {...e,boost,names:[...new Set(names)],a:names[0]||''}}
  spot(e){return e.p?[e.p[0],e.p[1]]:e.v?[e.v[0],e.v[1]]:[e.X,e.Y]}
  load(){return this.ready||=fetch(this.base+'search.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{this.yellow=d.yellow.filter(y=>junctionIds.has(y[5]));
      /* a place that the map already lists under the same name becomes another spelling of that entry, not a second result */
      const cells=new Map(),key=(x,y)=>Math.floor(x/400)+','+Math.floor(y/400);for(const e of this.core){if(e.kind==='view')continue;const [x,y]=this.spot(e),k=key(x,y);if(!cells.has(k))cells.set(k,[]);cells.get(k).push([x,y,e])}
      const twin=p=>{const [en,km,k,x,y]=p,names=[en,km].filter(Boolean).map(s=>digits(fold(s))),w=names.map(words);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const [X,Y,e] of cells.get(key(x+i*400,y+j*400))||[]){const d=Math.hypot(x-X,y-Y),bridge=e.type==='bridge';
            if(d<(bridge?320:130)&&names.some(n=>e.names.includes(n)))return e;if(bridge&&(k==='Bridge'||k==='Road'&&/bridge|flyover|ស្ពាន/i.test(en+km))&&(d<25||d<320&&w.some(a=>e.names.some(n=>{const b=words(n);return inside(a,b)||inside(b,a)}))))return e}return null};
      const list=[];for(const p of d.places){const e=twin(p);if(e){for(const s of [p[0],p[1]])if(s){const n=digits(fold(s));if(!e.names.includes(n))e.names.push(n)}continue}const [en,km,k,x,y]=p;list.push(this.entry({en,km:km||undefined,kindLabel:k,X:x,Y:y,type:'poi'},k==='Road'||k==='University'?.4:0))}
      this.all=[...this.core,...list]}).catch(e=>{this.ready=null;throw e})}
  find(text,limit=12){let q=digits(fold(text));for(const [a,b] of ALIAS)q=q.replace(a,b);if(!q)return [];const w=q.split(' '),all=this.all||this.core,out=[],done=new Set();
    for(const e of all){let s=0;for(const h of e.names){if(!w.every(k=>h.includes(k)))continue;let v=h===q?10:h.startsWith(q)?6:(' '+h).includes(' '+q)?4:w.every(k=>(' '+h).includes(' '+k))?3:1;v-=Math.min(1.5,h.length/60);s=Math.max(s,v)}if(s){out.push([s+e.boost*2.5,e]);done.add(e)}}
    if(q.length>=4&&out.filter(r=>r[0]>2).length<4){const max=q.length>=9?2:1,tight=q.replaceAll(' ',''),each=h=>{let s=0;for(const k of w){const d=distance(k,h,k.length>6?2:k.length>3?1:0);if(d>2)return 99;s+=d}return s||.5};for(const e of all){if(done.has(e))continue;let m=99;for(const h of e.names){m=Math.min(m,distance(q,h,max));if(m&&tight.length>5)m=Math.min(m,distance(tight,h.replaceAll(' ',''),max));if(m>max&&w.length>1&&each(h)<=2)m=Math.min(m,max)}if(m<=max)out.push([1.9-m*.7+e.boost*2.5,e])}}
    out.sort((a,b)=>b[0]-a[0]);
    const kept=[];for(const [,e] of out){const [x,y]=this.spot(e);if(kept.some(k=>k.a===e.a&&k.kindLabel===e.kindLabel&&Math.hypot(this.spot(k)[0]-x,this.spot(k)[1]-y)<(e.kindLabel==='Road'?4000:400)))continue;kept.push(e);if(kept.length>=limit)break}return kept}
}
