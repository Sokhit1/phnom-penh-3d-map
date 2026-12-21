// Search in English and Khmer. The index (about 270 KB compressed) is only downloaded when someone uses the search box.
const fold=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200d\u2060]/g,'').replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
const digits=s=>s.replace(/[០-៩]/g,d=>d.charCodeAt(0)-0x17e0);
const ALIAS=[[/\bst\b/g,'street'],[/\bblvd\b/g,'boulevard'],[/\bave\b/g,'avenue'],[/\bbldg\b/g,'building'],[/\bhtl\b/g,'hotel'],[/\bpsar\b|\bphsar\b/g,'phsar']];
export class Search{
  constructor(base,core){this.base=base;this.core=core.map(e=>this.entry(e,1))}
  entry(e,boost=0){return {...e,boost,a:fold(e.en||''),b:digits(fold(e.km||''))}}
  load(){return this.ready||=fetch(this.base+'search.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{this.yellow=d.yellow;const have=new Set(this.core.map(e=>e.a));this.all=[...this.core,...d.places.filter(p=>!have.has(fold(p[0])||'-')).map(([en,km,k,x,y])=>this.entry({en,km,kindLabel:k,X:x,Y:y,type:'poi'},k==='Road'||k==='University'?.4:0))]}).catch(e=>{this.ready=null;throw e})}
  find(text,limit=12){let q=digits(fold(text));for(const [a,b] of ALIAS)q=q.replace(a,b);if(!q)return [];const w=q.split(' '),out=[];
    for(const e of this.all||this.core){let s=0;for(const h of [e.a,e.b]){if(!h||!w.every(k=>h.includes(k)))continue;let v=h===q?10:h.startsWith(q)?6:(' '+h).includes(' '+q)?4:w.every(k=>(' '+h).includes(' '+k))?3:1;v-=Math.min(1.5,h.length/60);s=Math.max(s,v)}if(s)out.push([s+e.boost*2.5,e])}
    return out.sort((a,b)=>b[0]-a[0]).slice(0,limit).map(r=>r[1])}
}
