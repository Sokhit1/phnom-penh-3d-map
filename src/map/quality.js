// Picks graphics settings for the device. "auto" also adapts the drawing resolution while the map moves.
/** Built-in Intel graphics are much slower than the processor suggests */
const basic=(()=>{let r;return ()=>r??=(()=>{try{const g=document.createElement('canvas').getContext('webgl2'),e=g?.getExtension('WEBGL_debug_renderer_info'),n=e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'';g?.getExtension('WEBGL_lose_context')?.loseContext();return /Intel.*(HD|UHD) Graphics|SwiftShader|llvmpipe|Basic Render/i.test(n)}catch{return false}})()})();
export function deviceTier(){
  const n=navigator,mobile=n.userAgentData?.mobile??(/Android|iPhone|iPad|Mobile/i.test(n.userAgent)||n.maxTouchPoints>1&&/Mac/.test(n.platform)),mem=n.deviceMemory||4,cores=n.hardwareConcurrency||4;
  const save=n.connection?.saveData||/(^|-)2g$/.test(n.connection?.effectiveType||'');
  if(save||mem<=2||cores<=2)return 'low';
  return mobile?(mem>=6&&cores>=8?'medium':'low'):(mem>=8&&cores>=8&&!basic()?'high':'medium');
}
/** marks, near, full: largest metres-per-pixel at which each detail is drawn; budget: MB of tiles kept on the GPU.
    Realistic view: facade = same measure for detailed buildings; plants = distance factor for trees and street objects;
    shadowMap = largest half-width of the shadow picture in metres (0 = none); mirror, bloom = extra passes. */
export const LEVELS={
  low:{dpr:1,aa:false,shadow:0,marks:.45,near:.45,full:.05,walls:.7,small:4,budget:110,jobs:4,facade:.12,plants:.45,shadowMap:0,mirror:false,bloom:false},
  medium:{dpr:1.5,aa:true,shadow:.9,marks:.75,near:.75,full:.09,walls:1.1,small:7,budget:220,jobs:6,facade:.24,plants:.75,shadowMap:480,mirror:false,bloom:true},
  high:{dpr:2,aa:true,shadow:1.4,marks:.95,near:.95,full:.14,walls:1.7,small:9,budget:420,jobs:10,facade:.36,plants:1,shadowMap:960,mirror:true,bloom:true},
  ultra:{dpr:2.5,aa:true,shadow:2,marks:1.3,near:1.3,full:.28,walls:2.4,small:14,budget:800,jobs:12,facade:.7,plants:1.7,shadowMap:1920,mirror:true,bloom:true}};
