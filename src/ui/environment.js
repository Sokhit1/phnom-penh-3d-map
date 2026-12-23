// The Environment section of the menu, and the controls of the drone and street cameras.
import {t} from './i18n.js';import {icon} from './icons.js';import {deviceTier} from '../map/quality.js';
const $=(s,r=document)=>r.querySelector(s),clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(Math.floor(m%60)).padStart(2,'0');
const TIMES=[[360,'t_sunrise'],[540,'t_morning'],[720,'t_noon'],[960,'t_afternoon'],[1050,'t_golden'],[1110,'t_evening'],[1260,'t_night']];
/** Switches that belong to the realistic view; the value is the starting state */
const START={real:true,details:true,materials:true,trees:false,plants:true,plantsEst:true,shadows:true,water:true,reflect:true,lamps:true,fog:true,bloom:true};
export class Environment{
  constructor(app,store){this.app=app;this.v=app.v;this.store=store;const v=this.v,s=this.saved=store.get('env',{});this.fps=!!s.fps;
    for(const k in START)if(typeof s[k]==='boolean')v.opt[k]=s[k];if(!v.world)v.opt.real=false;if(s.reach)v.distance(s.reach);this.day=s.day||960;v.world?.setTime(s.time??960,!!s.auto);
    this.hud();v.addEventListener('time',()=>this.follow());v.addEventListener('camera',e=>this.camera(e.detail));v.addEventListener('speed',()=>this.showSpeed());v.addEventListener('busy',e=>document.body.classList.toggle('busy',e.detail));
    v.addEventListener('option',e=>{if(e.detail==='real'&&app.section==='environment')app.show('environment',true)});v.addEventListener('frame',()=>this.meter());this.follow(true)}
  keep(){const o=this.v.opt,w=this.v.world,s={fps:this.fps,reach:this.v.reach,day:this.day,time:w?.time??960,auto:!!w?.auto};for(const k in START)s[k]=o[k];this.store.set('env',s)}
  /** Dark interface and evening lights follow the sun */
  follow(first){const w=this.v.world;if(!w)return;const dark=w.li.night>.5;if(!dark&&!w.auto)this.day=w.time;if(first||dark!==this.v.opt.night)this.app.theme(dark);const r=$('#time');if(r&&document.activeElement!==r)r.value=Math.round(w.time);this.clock()}
  clock(){const w=this.v.world,e=$('#clock');if(e)e.textContent=clock(w.time);for(const b of document.querySelectorAll('[data-min]'))b.setAttribute('aria-pressed',!w.auto&&Math.abs(+b.dataset.min-w.time)<3)}
  night(on){this.v.world.setTime(on?1260:this.day);this.keep()}
  /* ---------- the section in the menu ---------- */
  html(){const v=this.v,o=v.opt,w=v.world,on=o.real,sw=(k,l,need=on,dot='')=>`<label class="switch"><span>${dot}${t(l)}</span><input type="checkbox" role="switch" data-env="${k}" ${o[k]?'checked':''} ${need?'':'disabled'}></label>`;
    if(!w)return `<p class="note">${t('e_none')}</p>`;
    return `<h3>${t('e_time')}</h3><div class="time"><output id="clock" for="time">${clock(w.time)}</output><input type="range" id="time" min="0" max="1439" step="5" value="${Math.round(w.time)}" aria-label="${t('e_time')}" ${on&&!w.auto?'':'disabled'}></div>
<div class="chips">${TIMES.map(([m,k])=>`<button type="button" data-min="${m}" ${on?'':'disabled'} aria-pressed="${!w.auto&&Math.abs(m-w.time)<3}"><b>${clock(m)}</b>${t(k)}</button>`).join('')}</div>
<label class="switch"><span>${t('e_auto')}<small>${t('e_auto_note')}</small></span><input type="checkbox" role="switch" data-env="auto" ${w.auto?'checked':''} ${on?'':'disabled'}></label>
<h3>${t('e_camera')}</h3><div class="seg">${['map','drone','street'].map(m=>`<button type="button" data-cam="${m}" aria-pressed="${v.cams.mode===m}">${t('c_'+m)}</button>`).join('')}</div>
<h3>${t('quality')}</h3><div class="field"><select id="level" aria-label="${t('quality')}">${['auto','low','medium','high','ultra'].map(q=>`<option value="${q}" ${v.choice===q?'selected':''}>${t('q_'+q)}${q==='auto'?' · '+t('q_'+deviceTier()):''}</option>`).join('')}</select></div>
<div class="field"><span>${t('e_reach')}</span><input type="range" id="reach" min="0.5" max="2" step="0.25" value="${v.reach}" aria-label="${t('e_reach')}"></div>
<h3>${t('e_look')}</h3>${sw('real','e_real',true)}${sw('details','e_details')}${sw('materials','e_materials')}
<h3>${t('e_plants')}</h3>${sw('trees','e_trees')}${sw('plants','e_plants_on')}${sw('plantsEst','e_plants_est',on&&(o.plants||o.trees),'<i class="dot est"></i>')}<p class="fine pad">${t('e_plants_note')}</p>
<h3>${t('e_light')}</h3>${sw('shadows','l_shadows',true)}${sw('lamps','e_lamps')}${sw('bloom','e_bloom')}${sw('fog','e_fog')}
<h3>${t('e_water')}</h3>${sw('water','e_water_on')}${sw('reflect','e_reflect')}
<h3>${t('e_speed')}</h3><label class="switch"><span>${t('e_fps')}</span><input type="checkbox" role="switch" data-env="fps" ${this.fps?'checked':''}></label><button type="button" class="wide-btn" data-reset>${t('e_reset')}</button><p class="fine pad">${t('e_note')}</p>`}
  /** true when the click or change was for this section */
  change(e){const el=e.target,v=this.v;if(el.id==='time'){this.clock();this.keep();return true}if(el.id==='level'){this.store.set('quality',el.value);v.quality(el.value);return true}if(el.id==='reach'){v.distance(+el.value);this.keep();return true}
    const k=el.dataset.env;if(!k)return false;if(k==='fps'){this.fps=el.checked;this.meter(true)}else if(k==='auto')v.world.setTime(v.world.time,el.checked);else v.set(k,el.checked);
    if(k==='real'&&!el.checked)v.set('night',v.opt.night);this.keep();if(['real','trees','plants','auto'].includes(k))this.app.show('environment',true);return true}
  input(e){if(e.target.id==='time'){this.v.world.setTime(+e.target.value);return true}if(e.target.id==='reach'){this.v.distance(+e.target.value);return true}return false}
  click(b){const v=this.v;if(b.dataset.min){v.world.setTime(+b.dataset.min);const r=$('#time');if(r){r.value=b.dataset.min;r.disabled=false}const a=$('[data-env=auto]');if(a)a.checked=false;this.keep();return true}if(b.dataset.cam){v.cams.enter(b.dataset.cam);return true}
    if('reset' in b.dataset){for(const k in START)v.opt[k]=START[k]&&!!v.world;this.fps=false;this.meter(true);v.distance(1);this.store.set('quality','auto');v.quality('auto');v.world?.setTime(960);this.keep();this.app.show('environment',true);return true}return false}
  /* ---------- drone and street controls ---------- */
  hud(){const e=document.createElement('div');e.id='fly';e.hidden=true;e.innerHTML=`<div id="stick" aria-hidden="true"><i></i></div><div class="bar"><span class="who">${icon('drone',20)}<b></b></span><label><span data-x="c_speed"></span><input type="range" id="pace" min="0" max="1" step="0.01"><output></output></label><button type="button" id="back" class="gold">${icon('map',18)}<span data-x="c_back"></span></button><p class="hint"></p></div><div id="lift"><button type="button" data-z="1" data-t="c_up">${icon('plus')}</button><button type="button" data-z="-1" data-t="c_down">${icon('minus')}</button></div>`;$('#ui').append(e);
    const v=this.v,c=v.cams;$('#back').onclick=()=>c.leave();$('#pace').oninput=x=>{const [a,b]=this.range();c.setSpeed(a*(b/a)**+x.target.value)};
    const s=$('#stick'),k=s.firstChild;let id=null;const move=x=>{const r=s.getBoundingClientRect(),R=r.width/2;let dx=(x.clientX-r.left-R)/R,dy=(x.clientY-r.top-R)/R;const l=Math.max(1,Math.hypot(dx,dy));dx/=l;dy/=l;k.style.transform=`translate(${dx*R*.55}px,${dy*R*.55}px)`;c.axis.x=dx;c.axis.y=-dy;v.draw()};
    s.onpointerdown=x=>{id=x.pointerId;s.setPointerCapture(id);move(x)};s.onpointermove=x=>{if(x.pointerId===id)move(x)};s.onpointerup=s.onpointercancel=()=>{id=null;k.style.transform='';c.axis.x=c.axis.y=0};
    for(const b of $('#lift').children){b.onpointerdown=x=>{b.setPointerCapture(x.pointerId);c.axis.z=+b.dataset.z;v.draw()};b.onpointerup=b.onpointercancel=()=>{c.axis.z=0}}
    const m=document.createElement('div');m.id='fps';m.hidden=true;$('#ui').append(m)}
  range(){return this.v.cams.mode==='drone'?[3,250]:[.8,12]}
  showSpeed(){const s=this.v.cams.speed[this.v.cams.mode];if(!s)return;const [a,b]=this.range();$('#pace').value=Math.log(s/a)/Math.log(b/a);$('#fly output').textContent=s<10?s.toFixed(1)+' m/s':Math.round(s)+' m/s'}
  camera(mode){const free=mode!=='map',b=document.body;b.classList.toggle('free',free);b.classList.toggle('street',mode==='street');$('#fly').hidden=!free;if(free){this.app.close(true);if(innerWidth<760)this.app.hidePanel();this.text();this.showSpeed();this.v.canvas.focus({preventScroll:true})}else this.v.cams.axis={x:0,y:0,z:0};
    for(const x of document.querySelectorAll('[data-cam]'))x.setAttribute('aria-pressed',x.dataset.cam===mode)}
  text(){const m=this.v.cams.mode;if(m==='map')return;$('#fly .who b').textContent=t('c_'+m);$('#fly .who').firstChild.outerHTML=icon(m,20);$('#fly .hint').textContent=t((matchMedia('(pointer:coarse)').matches?'c_hint_touch_':'c_hint_')+m)}
  meter(now){const e=$('#fps');e.hidden=!this.fps;if(!this.fps)return;const n=performance.now();this.n=(this.n||0)+1;if(!now&&n-(this.at||0)<500)return;const f=this.at?this.n*1000/(n-this.at):0;this.at=n;this.n=0;const s=this.v.r.stats,c=this.v.canvas;e.textContent=`${Math.round(f)} FPS · ${(s.tris/1e6).toFixed(2)} M △ · ${s.calls} · ${c.width}×${c.height} · ${Math.round(this.v.r.bytes/1e6)} MB`}
}
