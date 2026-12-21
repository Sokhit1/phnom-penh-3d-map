// The interface around the map. Works with MapView (3D) and FlatMap (2D pictures).
import {t,lang,setLang,nameOf,otherName,kindName} from './i18n.js';import {icon} from './icons.js';import {Labels} from './labels.js';import {Search} from './search.js';
import {ORIGIN,toLatLon,toLocal,placeView,LIMIT} from '../map/camera.js';
const $=(s,r=document)=>r.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{return JSON.parse(localStorage.getItem('c3d.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('c3d.'+k,JSON.stringify(v))}catch{}}};
const REPO='https://github.com/Sokhit1/phnom-penh-3d-map';
const SECTIONS=['explore','landmarks','bridges','roads','universities','buildings','layers','saved'];
const small=()=>innerWidth<760;

export class App{
  constructor(view,data,base,{flat=false,reason=''}={}){
    this.v=view;this.d=data;this.flat=flat;this.base=base;this.saved=store.get('saved',[]);this.recent=store.get('recent',[]);this.tab='checked';this.section=null;this.place=null;
    const spot=(type,l)=>l.map((p,i)=>({...p,type,i}));
    this.lists={landmark:spot('landmark',data.landmarks),bridge:spot('bridge',data.bridges),itc:spot('itc',data.itc),road:spot('road',data.roads),site:spot('site',data.sites),
      uni:data.universities.map((p,i)=>({...p,type:'poi',kindLabel:'University',X:p.x,Y:p.y,i})),building:data.buildings.map((p,i)=>({...p,type:'poi',kindLabel:p.k,X:p.x,Y:p.y,i})),
      median:data.medians.map((m,i)=>({type:'median',i,en:m[0],v:m.slice(1,7),len:m[7],mapped:m[8]})),yellow:[]};
    for(const l of [this.lists.uni,this.lists.building])for(const p of l){delete p.x;delete p.y}
    const L=this.lists,main={id:'itc-main',en:'Institute of Technology of Cambodia',km:'វិទ្យាស្ថានបច្ចេកវិទ្យាកម្ពុជា',type:'itc',v:L.itc[2].v,kind:'school'};this.itcMain=main;view.world?.places(data);
    this.search=new Search(base,[...L.landmark,main,...L.itc,...L.bridge,...L.road,...L.site]);
    this.labels=new Labels(view,[...L.landmark.filter(p=>p.kind!=='view'),{...main,p:[6041,1690,18],rank:2,min:500},...L.itc.filter(p=>!/Campus|campus|Garden|Entrance|Building A$/.test(p.en)).map(p=>({...p,p:[p.v[0],p.v[1],p.v[2]],max:620,rank:3})),...L.bridge.map(p=>({...p,kind:'bridge',p:[p.v[0],p.v[1],p.v[2]],rank:4,max:9000}))],p=>this.open(this.find(p)));
    this.labels.avoid=['#top','#right-top','#side','#panel','#card','#controls','#foot'];this.build();this.bind();this.text();if(reason)this.toast(reason,7000)}
  find(p){return (this.lists[p.type]||[]).find(q=>q.id===p.id)||(p.id==='itc-main'?this.itcMain:p)}
  /* ---------- fixed parts ---------- */
  build(){
    const b=(id,i,k,extra='')=>`<button type="button" id="${id}" class="tool" data-t="${k}" ${extra}>${icon(i)}</button>`;
    $('#ui').innerHTML=`
<div id="top"><header id="bar" role="search"><button type="button" id="menu" class="tool" data-t="menu" aria-expanded="false" aria-controls="side">${icon('menu')}</button>
 <a id="brand" href="./" aria-label="Cambodia 3D Map"><svg width="34" height="34" aria-hidden="true"><use href="#logo"/></svg><span><b>CAMBODIA 3D MAP</b><small lang="km">ផែនទីកម្ពុជា 3D</small></span></a>
 <div id="find">${icon('search',20)}<input id="q" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="hits" aria-autocomplete="list" enterkeyhint="search"><button type="button" id="qx" class="tool" data-t="clear" hidden>${icon('close',18)}</button></div></header>
 <ul id="hits" role="listbox" hidden></ul></div>
<div id="right-top" class="group">${`<button type="button" id="lang" class="tool wide" data-t="language"></button>`}${this.flat?'':b('night','night','night')}${b('settings','settings','settings')}${b('full','fullscreen','fullscreen')}${b('share','share','share')}</div>
<nav id="side" aria-label="Menu">${SECTIONS.map(s=>`<button type="button" data-s="${s}" aria-expanded="false">${icon(s)}<span></span></button>`).join('')}<button type="button" id="fold">${icon('right')}<span></span></button></nav>
<section id="panel" hidden aria-live="polite"></section>
<section id="card" hidden></section>
<div id="controls">${this.flat?'':`<button type="button" id="compass" class="tool" data-t="north"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><g id="needle"><path d="M22 7l5 15H17z" fill="#d64533"/><path d="M22 37l5-15H17z" fill="currentColor" opacity=".45"/><text x="22" y="6.500" text-anchor="middle" font-size="0">N</text></g></svg></button>`}
 <div class="group col">${b('zin','plus','zoomin')}${b('zout','minus','zoomout')}</div>
 <div class="group col">${this.flat?'':`<button type="button" id="dim" class="tool" data-t="to2d"><b>2D</b></button>${b('tilt','tilt','tilt')}`}${b('locate','locate','locate')}${b('home','home','home')}</div></div>
<footer id="foot"><div id="scale" aria-hidden="true"><i></i><span></span></div><button type="button" id="coord" data-t="coords"></button><button type="button" id="credit"><em>© OpenStreetMap contributors</em><span>· <span data-x="credits"></span></span></button>
 <span class="grow"></span><button type="button" id="report" class="foot">${icon('report',18)}<span data-x="report"></span></button><button type="button" id="shot" class="foot">${icon('shot',18)}<span data-x="shot"></span></button></footer>
<dialog id="dlg"></dialog><div id="toast" role="status" hidden></div>`;
  }
  text(){for(const e of document.querySelectorAll('[data-t]')){const s=t(e.dataset.t);e.title=s;e.setAttribute('aria-label',s)}for(const e of document.querySelectorAll('[data-x]'))e.textContent=t(e.dataset.x);
    for(const e of $('#side').children){const k=e.dataset.s;const s=k?t(k):t(document.body.classList.contains('open')?'collapse':'expand');e.lastElementChild.textContent=s;e.title=s;e.setAttribute('aria-label',s)}
    $('#q').placeholder=t('search');$('#q').setAttribute('aria-label',t('search'));$('#lang').textContent=t('language');$('#lang').lang=lang==='km'?'en':'km';
    this.labels.refresh();if(this.section)this.show(this.section,true);if(this.place)this.card();this.status()}
  bind(){const v=this.v,on=(s,f)=>{const e=$(s);if(e)e.onclick=f};
    on('#menu',()=>this.menu());on('#fold',()=>{document.body.classList.toggle('open');this.text();store.set('side',document.body.classList.contains('open'))});
    if(store.get('side',false)&&innerWidth>1100)document.body.classList.add('open');
    $('#side').addEventListener('click',e=>{const s=e.target.closest('[data-s]')?.dataset.s;if(s)this.show(s)});
    on('#lang',()=>{setLang(lang==='km'?'en':'km');this.text()});on('#night',()=>this.night(!v.opt.night));on('#settings',()=>this.settings());on('#share',()=>this.share());
    on('#full',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{}));if(!document.documentElement.requestFullscreen)$('#full').hidden=true;
    on('#zin',()=>v.zoom(.6,undefined,undefined,true));on('#zout',()=>v.zoom(1/.6,undefined,undefined,true));on('#dim',()=>v.mode(!v.is3D));on('#tilt',()=>{const step=async()=>{if(!v.is3D)await v.mode(true);const e=v.cam.e;v.fly({e:e>.9?.62:e>.5?.34:.94},{ms:500})};step()});
    on('#home',()=>{this.close();v.fly(v.home())});on('#locate',()=>this.locate());on('#report',()=>this.report());on('#shot',()=>this.shot());on('#credit',()=>this.credits());
    on('#coord',()=>this.copy($('#coord').textContent.trim()));
    const c=$('#compass');if(c){let s=null;c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);const b=c.getBoundingClientRect(),g=e=>Math.atan2(e.clientX-b.left-b.width/2,-(e.clientY-b.top-b.height/2));s={g,last:g(e),sum:0}};
      c.onpointermove=e=>{if(!s)return;let d=s.g(e)-s.last;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;s.last=s.g(e);s.sum+=Math.abs(d);if(s.sum>.12)v.turn(-d)};c.onpointerup=()=>{if(s&&s.sum<=.12)v.fly({a:0},{ms:500});s=null};c.onpointercancel=()=>s=null;c.onclick=e=>{if(e.detail===0)v.fly({a:0},{ms:500})}}
    v.addEventListener('frame',()=>this.tick());v.addEventListener('move',()=>{clearTimeout(this.ht);this.ht=setTimeout(()=>this.hash(),500)});v.addEventListener('mode',()=>this.status());
    this.bindSearch();addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)){e.preventDefault();$('#q').focus()}if(e.key==='Escape'&&!$('#dlg').open){if(!$('#hits').hidden)this.hits(null);else if(this.section)this.hidePanel();else this.close()}});
    addEventListener('hashchange',()=>{if(location.hash!==this.mine)this.route()});addEventListener('resize',()=>this.status());
    $('#dlg').addEventListener('click',e=>{if(e.target===e.currentTarget||e.target.closest('[data-close]'))$('#dlg').close()})}
  menu(){const b=document.body,o=!b.classList.contains('drawer');b.classList.toggle('drawer',o);$('#menu').setAttribute('aria-expanded',o);if(!o)this.hidePanel()}
  night(on){this.v.set('night',on);document.documentElement.dataset.theme=on?'night':'day';store.set('night',on);const b=$('#night');b.innerHTML=icon(on?'day':'night');b.dataset.t=on?'day':'night';b.title=t(b.dataset.t);b.setAttribute('aria-label',b.title)}
  status(){const c=this.v.cam,n=$('#needle');if(n)n.setAttribute('transform',`rotate(${-c.a*180/Math.PI} 22 22)`);const d=$('#dim');if(d&&d.dataset.m!==String(this.v.is3D)){d.dataset.m=this.v.is3D;d.firstChild.textContent=this.v.is3D?'2D':'3D';d.dataset.t=this.v.is3D?'to2d':'to3d';d.title=t(d.dataset.t);d.setAttribute('aria-label',d.title)}
    const px=c.w/c.W,max=(small()?70:110)*px,p=10**Math.floor(Math.log10(max)),m=[5,2,1].map(k=>k*p).find(k=>k<=max)||p;$('#scale i').style.width=m/px+'px';$('#scale span').textContent=m>=1000?m/1000+' km':m+' m';
    const [la,lo]=toLatLon(c.x,c.y);$('#coord').textContent=la.toFixed(5)+'° N, '+lo.toFixed(5)+'° E'}
  /** The scale, compass and position text follow the map ten times a second */
  tick(){if(this.wait)return;this.wait=setTimeout(()=>{this.wait=0;this.status()},100)}
  toast(s,ms=2600,button){const e=$('#toast');e.textContent=s;if(button){const b=document.createElement('button');b.type='button';b.textContent=button[0];b.onclick=()=>{e.hidden=true;button[1]()};e.append(b)}e.hidden=false;clearTimeout(this.tt);if(ms)this.tt=setTimeout(()=>e.hidden=true,ms)}
  /* ---------- search ---------- */
  bindSearch(){const q=$('#q'),h=$('#hits');let at=-1;
    const run=()=>{at=-1;$('#qx').hidden=!q.value;if(!q.value.trim())return this.hits(this.recent,true);this.hits(this.search.find(q.value))};
    q.onfocus=()=>{this.search.load().then(()=>{if(document.activeElement===q&&q.value)run()}).catch(()=>{});run()};q.oninput=run;
    q.onkeydown=e=>{const li=[...h.querySelectorAll('[role=option]')];if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!li.length)return;at=(at+(e.key==='ArrowDown'?1:li.length+(at<0?1:0)-1))%li.length;li.forEach((l,i)=>l.setAttribute('aria-selected',i===at));q.setAttribute('aria-activedescendant',li[at].id);li[at].scrollIntoView({block:'nearest'})}
      else if(e.key==='Enter'){e.preventDefault();li[Math.max(0,at)]?.click()}};
    $('#qx').onclick=()=>{q.value='';q.focus();run()};
    document.addEventListener('pointerdown',e=>{if(!e.target.closest('#top'))this.hits(null)});
    h.onclick=e=>{if(e.target.closest('[data-clear]')){this.recent=[];store.set('recent',[]);this.hits(null);return}const li=e.target.closest('[role=option]');if(!li)return;const p=this.shown[+li.dataset.i];this.recent=[this.slim(p),...this.recent.filter(r=>r.en!==p.en||r.km!==p.km)].slice(0,6);store.set('recent',this.recent);this.hits(null);q.value=nameOf(p);$('#qx').hidden=false;q.blur();this.open(this.find(p))}}
  slim(p){const {id,en,km,type,kindLabel,X,Y,i,kind}=p;return {id,en,km,type,kindLabel,X,Y,i,kind}}
  hits(list,recent){const h=$('#hits');$('#q').setAttribute('aria-expanded',!!list);if(!list||recent&&!list.length){h.hidden=true;return}this.shown=list;
    h.innerHTML=(recent?`<li class="head"><span>${t('recent')}</span><button type="button" data-clear>${t('clear')}</button></li>`:'')+(list.length?list.map((p,i)=>`<li role="option" id="hit${i}" data-i="${i}" aria-selected="false">${icon(recent?'clock':this.iconOf(p),20)}<span><b>${esc(nameOf(p))}</b><small>${esc([otherName(p),this.kindOf(p)].filter(Boolean).join(' · '))}</small></span></li>`).join(''):`<li class="none">${t('noresult')}</li>`);h.hidden=false}
  iconOf(p){return p.type==='bridge'?'bridges':p.type==='site'||p.type==='road'||p.kindLabel==='Road'?'roads':p.type==='itc'||p.kindLabel==='University'?'universities':p.type==='landmark'?(['tower','hotel','mall'].includes(p.kind)?'buildings':'landmarks'):'pin'}
  kindOf(p){return p.type==='bridge'?t('bridges'):p.type==='site'?t('g_checked'):p.type==='road'?t('streets3d'):p.type==='itc'?t('campus'):p.type==='yellow'?t('l_yellow'):p.type==='median'?t('l_medians'):p.type==='view'?t('saved'):p.kindLabel?kindName(p.kindLabel):p.kind?t(['hall','station','gov','school','hospital','post'].includes(p.kind)?'k_hall':'k_'+p.kind):''}
  /* ---------- side panel ---------- */
  hidePanel(){$('#panel').hidden=true;this.section=null;document.body.classList.remove('drawer');$('#menu').setAttribute('aria-expanded','false');for(const b of $('#side').querySelectorAll('[data-s]'))b.setAttribute('aria-expanded','false')}
  row(p,sub){return `<button type="button" class="row" data-type="${p.type}" data-i="${p.i??''}" data-id="${esc(p.id||'')}">${icon(this.iconOf(p),20)}<span><b>${esc(nameOf(p))}</b><small>${esc(sub??otherName(p))}</small></span></button>`}
  show(s,keep){if(this.section===s&&!keep){this.hidePanel();return}this.section=s;const el=$('#panel'),L=this.lists,scroll=keep?el.querySelector('.body')?.scrollTop:0;for(const b of $('#side').querySelectorAll('[data-s]'))b.setAttribute('aria-expanded',b.dataset.s===s);
    let body='',head='';const sec=(k,rows)=>rows.length?`<h3>${t(k)}</h3>${rows.join('')}`:'';this.long=null;
    if(s==='explore')body=`<button type="button" class="row" data-home>${icon('home',20)}<span><b>${t('overview')}</b></span></button>`+L.landmark.filter(p=>p.kind==='view').map(p=>this.row(p)).join('')+sec('popular',L.landmark.filter(p=>p.rank===1).map(p=>this.row(p)))+sec('streets3d',L.road.map(p=>this.row(p)));
    if(s==='landmarks'){const g=[['k_temple',['temple']],['k_monument',['monument']],['k_museum',['museum']],['k_market',['market']],['k_stadium',['stadium']],['k_mall',['mall']],['k_hall',['hall','station','gov','school','hospital','post']],['k_hotel',['hotel']],['k_tower',['tower']]];body=g.map(([k,ks])=>sec(k,L.landmark.filter(p=>ks.includes(p.kind)).map(p=>this.row(p)))).join('')}
    if(s==='bridges')body=L.bridge.map(p=>this.row(p)).join('');
    if(s==='universities')body=sec('campus',[this.row(this.itcMain),...L.itc.filter(p=>p.en!=='ITC · Campus').map(p=>this.row(p))])+sec('alluni',L.uni.map(p=>this.row(p)));
    if(s==='buildings'){body=sec('towers',L.landmark.filter(p=>['tower','hotel','mall'].includes(p.kind)).map(p=>this.row(p)))+`<h3>${t('named')}</h3>`;this.long=[L.building,p=>this.row(p,[otherName(p),kindName(p.kindLabel)].filter(Boolean).join(' · '))]}
    if(s==='roads'){head=`<div class="tabs" role="tablist">${['checked','yellow','medians','streets'].map(k=>`<button type="button" role="tab" data-tab="${k}" aria-selected="${this.tab===k}">${t(k)}</button>`).join('')}</div>`;
      if(this.tab==='checked')body=`<p class="note"><i class="dot ok"></i>${t('verified')} <i class="dot est"></i>${t('estimated')}</p>`+L.site.map(p=>this.row(p,p.photo)).join('');
      if(this.tab==='medians'){this.long=[this.v.opt.mappedOnly?L.median.filter(m=>m.mapped):L.median,p=>this.row(p,p.len+' m · '+t(p.mapped?'mapped':'estloc'))]}
      if(this.tab==='yellow'||this.tab==='streets'){if(!this.search.all){body='<p class="note">…</p>';this.search.load().then(()=>this.section==='roads'&&this.show('roads',true)).catch(()=>{const n=$('#panel .note');if(n)n.textContent=t('nostart')})}
        else if(this.tab==='yellow'){if(!L.yellow.length)L.yellow=this.search.yellow.map((y,i)=>({type:'yellow',i,id:'box-'+y[5],en:y[0].replaceAll(' × ',' × '),v:[y[1],y[2],1.9,y[3],y[4],.7]}));this.long=[L.yellow,p=>this.row(p,t('estimated'))]}else this.long=[this.streets||=this.search.all.filter(p=>p.kindLabel==='Road').sort((a,b)=>nameOf(a).localeCompare(nameOf(b),undefined,{numeric:true})).map((p,i)=>({...p,i,type:'street'})),p=>this.row(p)]}}
    if(s==='layers')body=this.layers();
    if(s==='saved')body=`<button type="button" class="wide-btn" data-saveview>${icon('saved',20)}${t('saveview')}</button>`+(this.saved.length?this.saved.map((p,i)=>`<div class="pair"><button type="button" class="row" data-saved="${i}">${icon('pin',20)}<span><b>${esc(nameOf(p))}</b><small>${esc(p.type==='view'?p.when:otherName(p))}</small></span></button><button type="button" class="tool" data-del="${i}" title="${t('remove')}" aria-label="${t('remove')} ${esc(nameOf(p))}">${icon('trash',18)}</button></div>`).join(''):`<p class="note">${t('empty')}</p>`);
    if(this.long)head+=`<input id="filter" type="search" placeholder="${t('filter')}" aria-label="${t('filter')}" value="${keep?esc($('#filter')?.value||''):''}">`;
    el.innerHTML=`<header><h2>${t(s)}</h2><button type="button" class="tool" data-hide title="${t('close')}" aria-label="${t('close')}">${icon('close')}</button></header>${head}<div class="body">${body}<div id="long"></div></div>`;el.hidden=false;document.body.classList.remove('drawer');if(small())this.close(true);
    if(this.long){this.limit=80;this.fill();$('#filter').oninput=()=>{this.limit=80;this.fill()}}el.querySelector('.body').scrollTop=scroll||0;
    el.onclick=e=>this.click(e);el.onchange=e=>{const k=e.target.dataset.opt;if(k)this.option(k,e.target.checked)}}
  fill(){const [list,row]=this.long,q=($('#filter')?.value||'').trim().toLowerCase(),r=q?list.filter(p=>((p.en||'')+' '+(p.km||'')).toLowerCase().includes(q)):list;$('#long').innerHTML=r.slice(0,this.limit).map(row).join('')+(r.length>this.limit?`<button type="button" class="wide-btn" data-more>${t('more')} (${r.length-this.limit})</button>`:r.length?'':`<p class="note">${t('noresult')}</p>`)}
  click(e){const b=e.target.closest('button');if(!b)return;const d=b.dataset;
    if('hide' in d)return this.hidePanel();if('home' in d){this.close();this.v.fly(this.v.home());if(small())this.hidePanel();return}if('more' in d){this.limit+=200;return this.fill()}
    if(d.tab){this.tab=d.tab;return this.show('roads',true)}
    if(d.vr){this.option('vrOn',d.vr==='1');return}
    if('saveview' in d){const c=this.v.cam.get(),w=new Date().toLocaleString(lang==='km'?'km-KH':'en-GB',{dateStyle:'medium',timeStyle:'short'}),[la,lo]=this.v.center?.()||[];this.saved.unshift({type:'view',en:la.toFixed(5)+', '+lo.toFixed(5),when:w,cam:c});store.set('saved',this.saved);this.toast(t('saved_ok'));return this.show('saved',true)}
    if(d.del!==undefined){this.saved.splice(+d.del,1);store.set('saved',this.saved);return this.show('saved',true)}
    if(d.saved!==undefined){const p=this.saved[+d.saved];if(p.type==='view'){this.close();this.v.fly(p.cam)}else this.open(this.find(p));if(small())this.hidePanel();return}
    if(d.type){const L=this.lists,p=d.id==='itc-main'?this.itcMain:d.type==='street'?this.streets[+d.i]:d.type==='poi'?(this.section==='universities'?L.uni:L.building)[+d.i]:L[d.type][+d.i];this.open(p);if(small())this.hidePanel()}}
  layers(){const o=this.v.opt,sw=(k,l,dot='')=>`<label class="switch"><span>${dot}${t(l)}</span><input type="checkbox" role="switch" data-opt="${k}" ${o[k]?'checked':''}></label>`;if(this.flat)return sw('labels','l_labels').replace('data-opt="labels" ',`data-opt="labels" ${this.labels.on?'checked':''} `);
    return `<h3>${t('g_city')}</h3>${sw('buildings','l_buildings')}${sw('shadows','l_shadows')}${sw('labels','l_labels').replace('data-opt="labels" ',`data-opt="labels" ${this.labels.on?'checked':''} `)}<h3>${t('g_roads')}</h3>${sw('paint','l_paint')}${sw('yellow','l_yellow')}${sw('medians','l_medians')}${sw('mappedOnly','l_mapped')}<h3>${t('g_checked')}</h3>${this.compare()}`}
  compare(){const o=this.v.opt,sw=(k,l,c)=>`<label class="switch"><span><i class="dot ${c}"></i>${t(l)}</span><input type="checkbox" role="switch" data-opt="${k}" ${o[k]?'checked':''} ${o.vrOn?'':'disabled'}></label>`;return `<div class="seg"><button type="button" data-vr="0" aria-pressed="${!o.vrOn}">${t('before')}</button><button type="button" data-vr="1" aria-pressed="${o.vrOn}">${t('after')}</button></div>${sw('vrMarks','l_marks','ok')}${sw('vrInfra','l_infra','ok')}${sw('vrEst','l_est','est')}`}
  option(k,on){if(k==='labels'){this.labels.on=on;this.v.draw()}else this.v.set(k,on);if(this.section==='layers'||k==='mappedOnly'&&this.section==='roads')this.show(this.section,true);if(this.place?.type==='site')this.card()}
  /* ---------- places ---------- */
  camOf(p){const c=this.v.cam;if(p.v)return {...placeView([0,...p.v],c.W,c.H)};return {x:p.X-ORIGIN[0],y:p.Y-ORIGIN[1],z:0,w:Math.max(p.kindLabel==='Road'?420:260,(p.kindLabel==='Road'?420:260)*c.W/c.H*.77),a:this.v.cam.a,e:.62}}
  spot(p){return p.p?[p.p[0]-ORIGIN[0],p.p[1]-ORIGIN[1]]:p.v?[p.v[0]-ORIGIN[0],p.v[1]-ORIGIN[1]]:[p.X-ORIGIN[0],p.Y-ORIGIN[1]]}
  open(p,{instant,fly=true}={}){if(!p)return;this.place=p;this.shot_=0;this.card();document.body.classList.add('placed');if(small())this.hidePanel();if(fly)this.v.fly(this.offset(this.camOf(p)),{instant})}
  /** keeps the place clear of the bottom sheet on phones */
  offset(c){if(!small())return c;const v=this.v.cam,e=this.flat||!this.v.is3D?1:c.e,a=this.flat?0:c.a,s=.19*v.H*c.w/v.W/Math.max(.35,e);return {...c,x:c.x-Math.sin(a)*s,y:c.y-Math.cos(a)*s}}
  close(quiet){if(!this.place)return;this.place=null;$('#card').hidden=true;document.body.classList.remove('placed');if(!quiet)this.hash()}
  key(p){return p.type+':'+(p.id||p.en||p.km)}
  token(p){return p.type==='median'?'median-'+(p.i+1):p.type==='yellow'||p.type==='site'||p.type==='bridge'||p.type==='landmark'||p.type==='itc'||p.type==='road'?p.id:''}
  card(){const p=this.place,el=$('#card'),[la,lo]=toLatLon(...this.spot(p)),L=this.lists,on=this.saved.some(s=>this.key(s)===this.key(p)),tour={bridge:L.bridge,site:L.site,median:this.v.opt.mappedOnly?L.median.filter(m=>m.mapped):L.median,yellow:L.yellow,road:L.road,itc:L.itc}[p.type],n=tour?tour.findIndex(q=>q.i===p.i&&q.id===p.id):-1;
    const link=(u,s)=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(s)}${icon('link',16)}</a>`;let info='';
    if(p.type==='bridge')info=`<p>${esc(p.note)}</p><p class="fine">${t('bridgeNote')}</p><p>${t(p.by==='OpenStreetMap'?'reference':'source')}: ${link(p.link,p.by)}</p>`;
    if(p.type==='site')info=`<p><i class="dot ok"></i><b>${t('seen')}:</b> ${esc(p.seen)}.</p><p><b>${t('accuracy')}:</b> ${esc(p.accuracy)}. ${t('open')}: ${p.open}.</p><p>${esc(p.source)}, ${esc(p.photo)}. ${link(p.link,t('photo'))}</p>${this.flat?'':this.compare()}`;
    if(p.type==='median')info=`<p><i class="dot ${p.mapped?'ok':'est'}"></i>${t(p.mapped?'mapped':'estloc')} · ${t('length')} ${p.len} m</p>`;
    if(p.type==='yellow')info=`<p><i class="dot est"></i>${t('yellowNote')}</p>`;if(p.type==='road')info=`<p><i class="dot est"></i>${t('roadNote')}</p>`;
    if(/Main Hall/.test(p.en||'')&&p.type==='itc')info=`<p>Approximate centre 11.57047° N, 104.89878° E. ITC lists a hall in G. The site plan gives no letter.</p><p>${link('https://camtesol.org/Upload_s/ITC%202.jpg','Photo')} ${link('https://app.camtesol.org/Upload_s/Program%20and%20Floor%20Plan%202025.pdf?browser=1&v=202502111632#page=7','Plan')} ${link('https://itc.edu.kh/wp-content/uploads/2023/06/CA-2023_Report-of-Director.pdf#page=271','ITC report')}</p>`;
    el.innerHTML=`<header><div><small>${esc(this.kindOf(p))}${tour&&n>=0&&tour.length>1?' · '+(n+1)+' / '+tour.length:''}</small><h2>${esc(nameOf(p))}</h2>${otherName(p)?`<p class="alt">${esc(otherName(p))}</p>`:''}</div><button type="button" class="tool" data-a="close" title="${t('close')}" aria-label="${t('close')}">${icon('close')}</button></header><div class="body">${info}<p class="fine">${la.toFixed(5)}° N, ${lo.toFixed(5)}° E</p></div>
<div class="acts">${tour&&n>=0?`<button type="button" data-a="prev" title="${t('prev')}" aria-label="${t('prev')}">${icon('left',20)}</button><button type="button" data-a="next" title="${t('next')}" aria-label="${t('next')}">${icon('right',20)}</button>`:''}${p.v&&!this.flat?`<button type="button" data-a="plan">${t(this.shot_===1?'angle':'plan')}</button>`:`<button type="button" data-a="fly">${t('fly')}</button>`}${['bridge','median'].includes(p.type)&&!this.flat?`<button type="button" data-a="detail">${t('detail')}</button>`:''}<button type="button" data-a="save" aria-pressed="${on}">${icon(on?'savedOn':'saved',18)}${t(on?'unsave':'save')}</button><button type="button" data-a="share" title="${t('share')}" aria-label="${t('share')}">${icon('share',18)}</button></div>`;el.hidden=false;
    el.onchange=e=>{const k=e.target.dataset.opt;if(k)this.option(k,e.target.checked)};
    el.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.vr)return this.option('vrOn',b.dataset.vr==='1');const a=b.dataset.a;if(a==='close')return this.close();if(a==='fly')return this.v.fly(this.offset(this.camOf(p)));
      if(a==='prev'||a==='next')return this.open(tour[(n+(a==='next'?1:-1)+tour.length)%tour.length]);
      if(a==='plan'){this.shot_=this.shot_===1?0:1;this.v.fly(this.offset(this.shot_?{...this.camOf(p),a:0,e:.985}:this.camOf(p)));return this.card()}
      if(a==='detail'){this.shot_=2;return this.v.fly(this.offset(this.closeUp(p)))}if(a==='share')return this.share(p);
      if(a==='save'){if(on)this.saved=this.saved.filter(s=>this.key(s)!==this.key(p));else this.saved.unshift(this.slim(p));store.set('saved',this.saved);this.card();if(this.section==='saved')this.show('saved',true)}}}
  /** The close-up views of version 4 */
  closeUp(p){const c=this.camOf(p),W=this.v.cam.W,H=this.v.cam.H;if(p.type==='median'){const k=Math.min(175,Math.max(46,p.len*.88));return {...c,w:k*Math.max(1,W/H*.77),a:c.a-.44,e:.58}}
    const j=p.i;if(j>=5){const o={...c,w:Math.max(44,Math.min(200,c.w*.48)),e:.38,a:c.a+.36,z:c.z+3};if(j===5)Object.assign(o,{x:o.x+53,y:o.y+8,z:20});if(j===12)Object.assign(o,{x:o.x+60,y:o.y+42,e:.62});return o}
    const [dx,dy,z,a,e,w]=[[0,0,4,2.78,.29,137],[-50,-19,13,-.92,.235,142],[87,-22,30,3.74,.255,156],[-11,14,9,-.52,.126,231],[-108,-78,9,-1.11,.142,162]][j];return {x:c.x+dx,y:c.y+dy,z,a,e,w:w*Math.max(1,W/H*.7)}}
  /* ---------- links ---------- */
  viewToken(){const c=this.v.cam,[la,lo]=toLatLon(c.x,c.y);return `@${la.toFixed(6)},${lo.toFixed(6)},${Math.round(c.w)}m,${Math.round(((c.a*180/Math.PI)%360+360)%360)}h,${Math.round(Math.asin(Math.min(1,c.e))*180/Math.PI)}t${Math.abs(c.z)>1?','+Math.round(c.z)+'z':''}${this.v.is3D||this.flat?'':',2d'}`}
  hash(){const k=this.place&&this.token(this.place);this.mine='#'+(k?k+'/':'')+this.viewToken();history.replaceState(null,'',this.mine)}
  parse(s){const m=/@(-?[\d.]+),(-?[\d.]+),(\d+)m(?:,(\d+)h)?(?:,(\d+)t)?(?:,(-?\d+)z)?(,2d)?/.exec(s);if(!m)return null;const [x,y]=toLocal(+m[1],+m[2]);if(!(x>LIMIT[0]-1&&x<LIMIT[2]+1&&y>LIMIT[1]-1&&y<LIMIT[3]+1))return null;return {x,y,w:+m[3],a:(+m[4]||0)*Math.PI/180,e:m[7]?1:Math.sin((+m[5]||44)*Math.PI/180),z:+m[6]||0,flat2d:!!m[7]}}
  /** Reads the address. Links made for version 4 (#techno, #median-12, #box-123, #sihanouk-sothearos) still work. */
  async route(instant){const raw=decodeURIComponent(location.hash.slice(1)),cam=this.parse(raw);let id=raw.split('/')[0].replace(/@.*/,''),L=this.lists,close=/-detail$/.test(id);id=id.replace(/-detail$/,'');let p=null;
    if(id==='yellow'||id.startsWith('box-')){try{await this.search.load();if(!L.yellow.length){L.yellow=this.search.yellow.map((y,i)=>({type:'yellow',i,id:'box-'+y[5],en:y[0],v:[y[1],y[2],1.9,y[3],y[4],.7]}))}p=L.yellow.find(q=>q.id===id)||L.yellow[0]}catch{}}
    else if(/^median(-\d+)?$/.test(id))p=L.median[Math.max(0,(+id.slice(7)||1)-1)];else if(id==='roads'||id==='sign')p=L.road[0];else if(id)p=[...L.landmark,...L.bridge,...L.site,...L.itc,...L.road].find(q=>q.id===id)||(id==='itc-main'?this.itcMain:null);
    if(p)this.open(p,{instant,fly:!cam});if(cam){if(cam.flat2d)this.v.mode(false);await this.v.fly(cam,{instant})}else if(close&&p)this.v.fly(this.closeUp(p),{instant});return !!(p||cam)}
  async copy(s){try{await navigator.clipboard.writeText(s);this.toast(t('copied'));return true}catch{this.toast(t('copyfail')+' '+s,9000)}}
  async share(p){this.hash();const url=location.href,title=p?nameOf(p)+' · Cambodia 3D Map':'Cambodia 3D Map';if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title,url});return}catch(e){if(e.name==='AbortError')return}}this.copy(url)}
  locate(){if(!navigator.geolocation)return this.toast(t('nolocate'),5000);navigator.geolocation.getCurrentPosition(g=>{const [x,y]=toLocal(g.coords.latitude,g.coords.longitude);if(x<LIMIT[0]||x>LIMIT[2]||y<LIMIT[1]||y>LIMIT[3])return this.toast(t('outside'),4500);this.me=[x,y];let m=$('#me');if(!m){m=document.createElement('div');m.id='me';$('#labels').append(m);this.v.addEventListener('frame',()=>{const c=this.v.cam,[a,b,d]=c.project(...this.me,0);m.style.display=d>c.near?'':'none';m.style.transform=`translate(${a}px,${b}px)`})}this.v.fly({x,y,z:0,w:Math.max(300,g.coords.accuracy*4)})},()=>this.toast(t('nolocate'),5000),{enableHighAccuracy:true,timeout:12000,maximumAge:30000})}
  async shot(){const text='© OpenStreetMap contributors (ODbL) · OpenFreeMap · Microsoft · Google Open Buildings · Copernicus Sentinel 2025 · MiniWorld3D · Cambodia 3D Map';const blob=await this.v.picture((g,s,W,H)=>{const f=Math.max(9,11*s);g.font=`600 ${f}px Inter, sans-serif`;const w=Math.min(W,g.measureText(text).width+16*s);g.fillStyle='rgba(16,47,64,.82)';g.fillRect(W-w,H-f*2,w,f*2);g.fillStyle='#fff';g.fillText(text,W-w+8*s,H-f*.65,w-16*s)});if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='cambodia-3d-map.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);this.toast(t('shot_ok'))}
  /* ---------- dialogs ---------- */
  dialog(title,html){const d=$('#dlg');d.innerHTML=`<header><h2>${title}</h2><button type="button" class="tool" data-close title="${t('close')}" aria-label="${t('close')}">${icon('close')}</button></header>${html}`;if(!d.open)d.showModal();return d}
  settings(){const v=this.v,d=this.dialog(t('settings'),`${this.flat?'':`<h3>${t('quality')}</h3><div class="seg four">${['auto','low','medium','high'].map(q=>`<button type="button" data-q="${q}" aria-pressed="${v.choice===q}">${t('q_'+q)}</button>`).join('')}</div><p class="fine">${t('q_note')}${t('q_'+v.tier)}</p>`}
<h3>${this.flat?t('full3d'):t('lite')}</h3><button type="button" class="wide-btn" data-lite>${this.flat?t('full3d'):t('lite')}</button>${this.flat?'':`<p class="fine">${t('lite_note')}</p>`}<h3>${t('controls')}</h3><p class="fine">${t('help')}</p>`);
    d.onclick=e=>{const q=e.target.dataset?.q;if(q){store.set('quality',q);v.quality(q);this.settings()}if('lite' in (e.target.dataset||{})){const u=new URL(location.href);this.flat?u.searchParams.delete('lite'):u.searchParams.set('lite','1');location.href=u.href}}}
  credits(){this.dialog(t('credits'),`<p>${t('c_note')}</p><ul class="fine"><li>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, ODbL 1.0. Tiles by OpenFreeMap, schema © OpenMapTiles.</li><li>Buildings: Google Open Buildings, Microsoft, Copernicus Sentinel 2025.</li><li>Six landmark models by MiniWorld3D.</li><li>Marking evidence: Mapillary images by kaart_2, ThailandCambodia and vteck for SERVIR Global Collaborative, CC BY-SA 4.0.</li><li>Fonts: Inter and Noto Sans Khmer, SIL OFL 1.1. Tile codec: meshoptimizer, MIT.</li><li>No Google Maps imagery is used.</li></ul>`)}
  report(){const where=location.origin+location.pathname+'#'+this.viewToken(),d=this.dialog(t('r_title'),`<label for="rt">${t('r_text')}</label><textarea id="rt" rows="4" maxlength="1200" placeholder="${t('r_ph')}"></textarea><p class="fine">${t('r_note')}</p><div class="acts"><button type="button" data-r="copy">${t('r_copy')}</button><button type="button" class="main" data-r="go">${t('r_send')}</button></div>`);
    const text=()=>`${$('#rt').value.trim()||'(no description)'}\n\nPlace: ${this.place?this.place.en||this.place.km:'-'}\nPosition: ${$('#coord').textContent}\nView: ${where}`;
    d.onclick=e=>{const a=e.target.dataset?.r;if(a==='copy')navigator.clipboard.writeText(text()).then(()=>this.toast(t('r_copied')),()=>{});if(a==='go'){window.open(`${REPO}/issues/new?title=${encodeURIComponent('Map error: '+(this.place?.en||$('#coord').textContent))}&body=${encodeURIComponent(text())}`,'_blank','noopener');d.close()}}}
}
export {store};
