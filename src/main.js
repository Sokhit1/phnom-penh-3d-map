// Start-up: check the device, load the first view, then hand over to the interface.
import {t,setLang,lang} from './ui/i18n.js';import {App,store} from './ui/app.js';
const $=s=>document.querySelector(s),BASE='data/',p=new URLSearchParams(location.search);
setLang(lang);
const load=$('#load'),bar=$('#load i'),pct=$('#load b'),stage=$('#load .stage'),again=$('#load .again');
let shown=0;const progress=(f,s)=>{shown=Math.max(shown,Math.min(1,f));bar.style.transform=`scaleX(${shown})`;pct.textContent=Math.round(shown*100)+'%';if(s)stage.textContent=t(s)};
/** WebGL 2 is tested on a small canvas before any map data is requested. */
function webgl2(){try{const g=document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:p.get('soft')?false:undefined});if(!g)return false;g.getExtension('WEBGL_lose_context')?.loseContext();return typeof DecompressionStream==='function'}catch{return false}}
async function json(u){for(let n=0;;n++)try{const r=await fetch(u);if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}catch(e){if(n>=3)throw e;stage.textContent=t('retrying');await new Promise(o=>setTimeout(o,600*2**n))}}
async function start(){
  again.hidden=true;progress(.02,'s_check');const lite=p.has('lite'),gl=!lite&&!p.has('no3d')&&webgl2(),flat=!gl;
  document.documentElement.dataset.mode=flat?'flat':'3d';const places=json(BASE+'places.json');
  let view;const canvas=$('#map');
  if(flat){const {FlatMap}=await import('./map/flat.js');view=new FlatMap(canvas,BASE)}else{const {MapView}=await import('./map/view.js');view=new MapView(canvas,BASE,store.get('quality','auto'))}
  window.map=view;progress(.06,'s_index');
  const done=new Promise(ok=>{
    // The real share of bytes for the tiles in the first view
    const tick=()=>{if(load.hidden)return ok();const T=view.tiles;if(T?.tiles){let all=6e5,got=0,ground=0,wait=0;for(const q of T.tiles.values()){if(q.d<0||q.d===undefined||!(q.state||q.p))continue;all+=q.size;if(q.state>=2)got+=q.size;if(q.set==='o'){wait++;if(q.state===3)ground++}}
        progress(.06+.94*Math.min(1,Math.max(got,Math.min(T.received,all))/all),ground<wait||!wait?'s_ground':'s_build');if(view.ground&&wait&&ground>=Math.min(wait,Math.ceil(wait*.6))){ok();return}}else if(flat&&view.shown){ok();return}
      setTimeout(tick,60)};tick()});
  const thin=$('#thin');view.addEventListener('load',e=>{if(e.detail==='failed'||e.detail==='error')app?.toast(t('failed'),0,[t('retry'),()=>view.tiles.retry()]);if(e.detail==='retry')stage.textContent=t('retrying')});view.addEventListener('frame',()=>{thin.hidden=!(view.tiles?.pending>1&&load.hidden)});view.addEventListener('lost',()=>app?.toast(t('lost'),0));view.addEventListener('restored',()=>{$('#toast').hidden=true});
  let app;const go=view.start(view.home());const data=await places;
  app=window.app=new App(view,data,BASE,{flat,reason:flat&&!lite?t('nogl'):''});if(!flat&&!view.real&&store.get('night',false))app.theme(true);
  await app.route(true);await Promise.race([go.then(()=>done),done]);await Promise.race([go,new Promise(o=>setTimeout(o,1))]);
  progress(1);performance.mark('map-visible');load.classList.add('gone');setTimeout(()=>load.hidden=true,450);document.body.classList.add('ready');go.catch(fail)}
function fail(e){console.error(e);load.hidden=false;load.classList.remove('gone');stage.textContent=t('nostart');again.hidden=false;again.textContent=t('retry')}
again.onclick=()=>location.reload();const liteLink=$('#load .lite');liteLink.textContent=t('lite');if(p.has('lite'))liteLink.hidden=true;
start().catch(fail);
