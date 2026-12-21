// Step 4. Writes data/places.json (lists shown in the menus) and data/search.json (search index).
// Usage: node build/4_places.mjs <output data folder>
// Sources: v4_views.json = every saved view of version 4. places_source.js = names from OpenStreetMap, collected for "Realistic map 5".
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const D=path.dirname(fileURLToPath(import.meta.url)),OUT=process.argv[2],ui=JSON.parse(fs.readFileSync(D+'/v4_views.json','utf8')),src=fs.readFileSync(D+'/places_source.js','utf8'),PP={};
for(const m of src.matchAll(/PP\.(\w+)=(.*?);\r?\n/gs))PP[m[1]]=JSON.parse(m[2]);
const r=(x,n=2)=>+(+x).toFixed(n),slug=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const view=p=>p.slice(1,7).map((x,i)=>r(x,i>3?3:2)); // X, Y, Z, width, heading, tilt as saved in version 4
const KM={'Chaktomuk Conference Hall':'សាលសន្និសីទចតុមុខ','Phnom Penh Railway Station':'ស្ថានីយរថភ្លើងភ្នំពេញ'};
const v4=Object.fromEntries(ui.places.slice(0,19).map(p=>[p[0],p])),alias={'National Olympic Stadium':'Olympic Stadium','Chaktomuk Conference Hall':'Chaktomuk Hall','King Father Norodom Sihanouk Memorial':'Sihanouk Memorial'};
const used=new Set();
const landmarks=PP.landmarks.map(([kind,en,km,x,y,h,span,brg,rank])=>{const p=v4[alias[en]||en];if(p)used.add(p[0]);return {id:slug(en),en,km:km||KM[en]||'',kind,p:[x,y,h],v:p?view(p):[x,y,r(h*.4),span,r(brg*Math.PI/180,3),.57],rank}});
for(const p of ui.places.slice(0,19))if(!used.has(p[0]))landmarks.push({id:slug(p[0]),en:p[0],km:p[0]==='Koh Pich skyline'?'ទិដ្ឋភាពកោះពេជ្រ':'',kind:'view',p:p.slice(1,4),v:view(p),rank:9});
const BK={techno:'ស្ពានអាកាសតិចណូ · ៥មករា',chroy:'ស្ពានជ្រោយចង្វារ',norea:'ស្ពានកោះពេជ្រ – កោះនរា',monivong:'ស្ពានព្រះមុនីវង្ស',prek:'ស្ពានព្រែកព្នៅ',russey:'ស្ពានឫស្សីកែវ','russey-flyover':'ស្ពានអាកាសឫស្សីកែវ',kbal:'ស្ពានអាកាសក្បាលថ្នល់',makara:'ស្ពានអាកាស៧មករា',steung:'ស្ពានអាកាសស្ទឹងមានជ័យ',chom:'ស្ពានអាកាសចោមចៅ'};
const bridges=ui.reviewData.map(b=>({id:b.slug,en:b.name,km:BK[b.slug]||'',v:view(b.view),note:b.note,link:b.link,by:b.by}));
const itc=ui.places.slice(19,ui.bridgeStart).map(p=>({id:slug(p[0]),en:p[0],v:view(p)}));
const roads=ui.roadViews.map(([id,name,across])=>{const [px,py,ux,uy]=ui.roadRows[id];return {id:'road-'+slug(name),en:name,v:[r(8700+px-5*ux-across*uy),r(1170+py-5*uy+across*ux),2.5,32,r(Math.atan2(ux,uy)-.24,3),.51]}});
const sites=ui.vrSites.map((s,i)=>({id:s.id,en:s.name,v:[r(s.x+(i?0:-9)),r(s.y-(i?0:3)),r(s.z/.37),s.w,[-.35,.35,-.5][i]||0,.55],photo:s.photo,source:s.source,link:s.link,seen:s.seen,accuracy:s.accuracy,open:s.open}));
const medians=ui.medViews.map(m=>[m[0].replace(/\s+\/\s+\d+$/,''),...view(m),m[8],m[9]==='Mapped barrier'?1:0]);
const yellow=ui.yellowViews.map(y=>[y[0],r(y[1],1),r(y[2],1),y[4],r(y[5]),y[8]]);
// Private homes are left out of the search on purpose.
const DROP=new Set(['House','Residential','Yes','Garage','Shed','Roof','Hut','Construction']),seen=new Set(),search=[];
for(const [en,km,k,x,y] of PP.search){if(DROP.has(k))continue;const key=(en||km).toLowerCase()+Math.round(x/150)+','+Math.round(y/150);if(seen.has(key))continue;seen.add(key);search.push([en,km,k,x,y])}
const uni=search.filter(s=>s[2]==='University'&&!/^(Building|Conference Hall|Business|ICT Tech|CADT - Inn|AUPP$|Samdech Akka|RUA's|National University of Managment)/.test(s[0])).map(s=>({en:s[0],km:s[1],x:s[3],y:s[4]})).sort((a,b)=>(a.en||a.km).localeCompare(b.en||b.km));
const buildings=search.filter(s=>['Building','Apartments','Apartment','Office','Mall','Hotel'].includes(s[2])&&s[0]).map(s=>({en:s[0],km:s[1],k:s[2],x:s[3],y:s[4]})).sort((a,b)=>a.en.localeCompare(b.en));
fs.writeFileSync(OUT+'/places.json',JSON.stringify({landmarks,bridges,itc,roads,sites,medians,universities:uni,buildings}));
fs.writeFileSync(OUT+'/search.json',JSON.stringify({places:search,yellow}));
console.log({landmarks:landmarks.length,bridges:bridges.length,itc:itc.length,roads:roads.length,sites:sites.length,medians:medians.length,yellow:yellow.length,universities:uni.length,buildings:buildings.length,search:search.length,withKhmer:search.filter(s=>s[1]).length});
